/* Everything you see. The rules are in core.js, the names and prices in config.js. */
"use strict";
// Starts the game in this tab. Returns stop(): saves and stops it (when another tab takes the game over).
function startDawnClicker() {
  let stopped = false;
  const $ = id => document.getElementById(id);
  const C = Core, G = GAME, fmt = C.fmt;
  const boardEl = document.getElementById("board");   // the leaderboard (a Hub screen now: it moves into the page when it opens)
  const set = (el, text) => { text = title(String(text)); if (el.textContent !== text) el.textContent = text; };
  const setPlain = (el, text) => { if (el.textContent !== text) el.textContent = text; };   // for explanations
  const calmMotion = matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- saving ---------- */
  // Saves. Besides the main save there's a backup (only ever replaced by a save that's at least as far along)
  // and a copy taken right before the Dawnos fight. A save that won't load is kept aside, never replaced by a new game.
  const SAVES = { main: G.saveKey, backup: G.saveKey + "-backup", prefight: G.saveKey + "-prefight", broken: G.saveKey + "-broken" };
  const read = key => {
    let raw = null;
    try { raw = localStorage.getItem(key); } catch { return null; }
    if (!raw) return null;
    try { return { raw, d: JSON.parse(raw) }; } catch { return { raw, d: null }; }   // broken: still kept aside below
  };
  const keep = (key, data) => { try { localStorage.setItem(key, typeof data === "string" ? data : JSON.stringify(data)); } catch { /* full or private */ } };
  let backupBest = 0, restored = false;
  {
    const main = read(SAVES.main), backup = read(SAVES.backup), pre = read(SAVES.prefight);
    const best = x => x && x.d && typeof x.d.best === "number" ? x.d.best : 0;
    if (main && !main.d) keep(SAVES.broken, main.raw);   // a save that won't even read is kept aside, untouched
    // use the main save, unless it's missing or broken, or it's far behind the backup (it was wiped somehow)
    // ONE-TIME FIX (Dec 2026): the level-cap update lowered some saved levels (the backup still has them), so use the backup if it's further along
    const lowered = main && main.d && main.d.fix2 !== true && best(backup) > best(main);
    const order = main && !lowered && best(main) + 10 >= best(backup) ? [main, backup, pre] : [backup, main, pre];
    for (const got of order) {
      if (!got) continue;
      try { if (!got.d) throw 0; C.load(got.d); if (got !== main) restored = true; break; }
      catch { keep(SAVES.broken, got.raw); C.load(null); }
    }
    C.s.fix2 = true;
    if (C.s.rollNote || C.repairedNow) keep(SAVES.backup, C.s);   // one-time fixes replace the backup too   // the one-time rollback replaces the backup too
    backupBest = best(read(SAVES.backup));
  }
  function save() {
    if (stopped) return;   // another tab has the game now (or a game from another device is being put here)
    const raw = JSON.stringify(C.s);
    keep(SAVES.main, raw); keep(G.saveKey + "-at", String(Date.now()));
    if (C.s.best >= backupBest) { keep(SAVES.backup, raw); backupBest = C.s.best; }   // never back up a step backwards
  }

  // A pop-up with a title, text and buttons: [[label, what it does, main?], ...]
  function popup(title, text, buttons, image) {
    const row = h("div", { class: "row" }, buttons.map(([label, fn, main]) => h("button", { class: main ? "main" : null, onclick: settled(() => { $("ask").close(); fn?.(); }) }, label)));
    $("ask").replaceChildren(...[image && h("img", { src: image, alt: "" }), h("h2", null, title), text && h("p", null, plain(text)), row].filter(Boolean));
    $("ask").oncancel = e => e.preventDefault();
    $("ask").showModal();
  }

  C.onBadge = b => { C.say(`Badge earned: ${b.name}!`); Music.sfx("slot", 3); };
  C.say = text => {
    const el = h("div", null, plain(text));
    $("toasts").append(el);
    setTimeout(() => el.remove(), 4500);
  };

  /* ---------- pictures ---------- */
  // Shows the image if there is one, or the fallback if it is empty or can't load.
  function putImage(box, src, fallback) {
    box.replaceChildren();
    if (!src) return fallback(box, false);
    const img = new Image();
    img.alt = ""; img.draggable = false;
    img.onerror = () => { box.replaceChildren(); fallback(box, true); };
    img.src = src;
    box.append(img);
  }
  // A form's photo, or its name if the photo is missing.
  function photo(f) {
    const el = h("span", { class: "photo" });
    putImage(el, f.image, (box, broken) => box.append(h("b", null, broken ? "Can't find " + f.image : f.name)));
    return el;
  }
  const VS = G.dawnverse.stages;
  const formOf = a => G.forms.find(f => f.name === a.form) || (a.form === G.dawnku.name ? { name: G.dawnku.name, image: G.dawnku.image, accent: G.dawnku.accent }
    : VS.find(x => x.name === a.form) || V2S.find(x => x.name === a.form) || null);
  // Words that change once Dawn evolves into Dawnku.
  const D = G.dawnku, ku = () => C.s.evolved;
  const words = () => ku() ? { product: D.dust.name, army: D.armyName, dist: D.distributor }
    : { product: G.product.name, army: G.tabs.army, dist: "distributor" };
  const plural = (n, w) => `${fmt(n)} ${w}${n === 1 ? "" : "s"}`;

  /* ---------- Dawn: the next form slowly fades in over the current one ----------
     If the next form has "first" pieces (like glasses, then a hat), each one gets
     an equal share of the time, and the full picture fades in last. */
  let shown = -1, layers = [];
  const aura = h("img", { class: "aura", alt: "", hidden: true }), sparks = h("img", { class: "aura sparks", alt: "", hidden: true });
  $("pad").prepend(aura); $("pad").append(sparks);
  // The aura animations are bigger than her picture, so they're lined up with it here.
  function placeAura() {
    const c = $("clicker"), k = 520 / 270, w = c.offsetWidth * k;
    for (const el of [aura, sparks]) Object.assign(el.style, { width: w + "px", height: w + "px",
      left: c.offsetLeft + c.offsetWidth / 2 - w / 2 + "px", top: c.offsetTop - 6 + c.offsetHeight / 2 - w / 2 + "px" });
  }
  new ResizeObserver(placeAura).observe($("clicker"));
  /* The colours follow Dawn: each form has its own accent colour, and once she's
     Dawnku the game goes dark and takes on her aura's colour. */
  let themeKey = "";
  function theme(accent, dark) {
    if (themeKey === accent + dark) return;
    themeKey = accent + dark;
    const [r, g, b] = [1, 3, 5].map(k => parseInt(accent.slice(k, k + 2), 16) / 255);
    const light = .2126 * r + .7152 * g + .0722 * b > .55;   // bright colours get dark text on them
    document.documentElement.style.setProperty("--accent", accent);
    document.documentElement.style.setProperty("--on-accent", light ? "#15171c" : "#ffffff");
    document.body.classList.toggle("dark", dark);
    // the browser tab's picture: the same mark as in the top bar, in the same colour
    const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${accent}"/><stop offset=".5" stop-color="#f2b100"/><stop offset="1" stop-color="${accent}"/></linearGradient></defs><rect x="1" y="1" width="30" height="30" rx="9" fill="#131722" stroke="${accent}" stroke-width="2.5"/><rect x="8" y="8" width="16" height="16" rx="3.5" fill="url(#g)"/></svg>`;
    const link = document.querySelector('link[rel="icon"]');
    if (link) link.href = "data:image/svg+xml," + encodeURIComponent(icon);
  }
  // The Dawn who beat Soldier Dawn: while she's the one being clicked, Dawn's pane fills with bubbly blue Compound D
  let serumOn = null;
  function serumScene(on) {
    if (on === serumOn) return;
    serumOn = on;
    const scene = $("scene");
    scene.classList.toggle("serum", on);
    let fx = scene.querySelector(".serumfx");
    if (on && !fx) {
      fx = h("div", { class: "serumfx" }, h("i", { class: "wave w1" }), h("i", { class: "wave w2" }), h("i", { class: "wave w3" }));
      fx.append(h("i", { class: "caustic" }));
      for (let k = 0; k < 42; k++) {
        const b = h("i", { class: "bub" });
        b.style.cssText = `--x:${(k * 37 % 100)}%;--s:${8 + (k * 13 % 26)}px;--d:${4 + (k * 7 % 7)}s;--w:${(k % 2 ? 1 : -1) * (10 + k % 14)}px;animation-delay:-${(k * 1.3) % 10}s`;
        fx.append(b);
      }
      scene.append(fx);
    }
    if (fx) fx.hidden = !on;
  }
  // the bubbly blue Compound D behind the boosted Dawn's card in the Dawn Force
  function cardSerum() {
    const fx = h("div", { class: "cardserum", "aria-hidden": "true" }, h("i", { class: "caustic" }), h("i", { class: "wave" }));
    for (let k = 0; k < 16; k++) {
      const b = h("i", { class: "bub" });
      b.style.cssText = `--x:${(k * 41 % 100)}%;--s:${5 + (k * 11 % 12)}px;--d:${2.5 + (k * 7 % 5) * .6}s;--w:${(k % 2 ? 1 : -1) * (4 + k % 7)}px;animation-delay:-${(k * .9) % 5}s`;
      fx.append(b);
    }
    return fx;
  }
  // After Dawnos: the Dawnverse. Dawn's stage is bought with Stage Up; the picture is the Dawn equipped in My Dawns.
  const V2S = G.verse2.stages.map(x => ({ ...x, image: x.image || G.verse2.placeholder }));
  const EGG = G.egg, HOGS = G.army.servants.filter(a => a.resist);
  const stg = (k = 0) => C.v2() ? V2S[C.s.v2.stage + k] : VS[C.s.verse.stage + k];   // Dawn's stage now (k = 1: the next one)
  const stages = () => C.v2() ? V2S : VS;
  function drawMulti() {
    const st = stg(), who = C.shownDawn(), disp = C.displayDawn(), next = stg(1);
    theme(st.accent, true);
    if (shown !== "verse:" + disp.id + ":" + st.name) {
      const first = typeof shown !== "string";
      shown = "verse:" + disp.id + ":" + st.name;
      const pic = photo({ image: disp.image, name: disp.name }), fade = !first && !calmMotion.matches;
      if (fade) pic.classList.add("newhair");
      // the old picture stays under the new one only while it fades in, then it's taken away (so no other Dawn shows through)
      $("clicker").replaceChildren(...(fade ? [$("clicker").lastChild] : []), pic);
      if (fade) pic.addEventListener("animationend", () => { for (const c of [...$("clicker").children]) if (c !== pic && c.classList.contains("photo")) c.remove(); }, { once: true });
      $("clicker").style.setProperty("--slide", "0%");
      aura.hidden = sparks.hidden = true;
      for (const [k, v] of [["--a", st.sky[0]], ["--b", st.sky[1]], ["--land", st.land]]) $("scene").style.setProperty(k, v);
      $("scene").style.setProperty("--glow", "transparent"); $("scene").classList.remove("powered");
    }
    serumScene(C.boostedDawn(who));
    // the big name is the Dawn you're clicking as; when that isn't the phase's own Dawn, the phase shows in the small line above it
    const other = (C.s.mine.on || disp.id !== who.id) && disp.id !== C.stageDawn()?.id;
    set($("stageName"), other ? disp.name : st.name);
    set($("stageOf"), C.v2() ? `Phase ${C.s.v2.stage + 1} of ${V2S.length}` : `Phase ${C.s.verse.stage + 1} of ${VS.length}`);
    set($("phaseLabel"), other ? `Phase: ${st.name}` : "Dawn's Phase");
    // the chip on her card: a Dawn overcharging in the Power Chamber, or the Dawn boosted by Compound D
    // (only when the Dawn you're clicking as is the one overcharged; then her scene crackles with energy too)
    const hot = C.v2() && G.mydawns.dawns.some(x => x.id === who.id) && C.chargeState(who) === "on" ? who : null, chip = $("cardChip");
    $("scene").classList.toggle("overcharged", !!hot);
    if (hot) { const st = C.s.v2.stations[C.stationOf(hot)], left = st.left; chip.hidden = false; chip.className = "cchip hot"; set(chip, st.e > 0 ? `${hot.name} Powered ${Math.round(C.chargeLv(hot) * 100)}% · ${clock(left)}` : `${hot.name} in a Station · no energy`); }
    else if (C.boostedDawn(who)) { chip.hidden = false; chip.className = "cchip serum"; set(chip, `Boosted by ${G.compound.name}`); }
    else if (C.crafting() && C.s.v2.craft.waiting.some(w => !w.dig)) { const n = C.s.v2.craft.waiting.filter(w => !w.dig).length; chip.hidden = false; chip.className = "cchip ore"; set(chip, `${n} Ore${n > 1 ? "s" : ""} to Dig Out`); }
    else chip.hidden = true;
    dressUp();
    // the Phase Up button sits in the "next" row, with what it costs under the bar
    const btn = $("stageUp"), cost = $("nextCost"); btn.hidden = !next; cost.hidden = !next;
    if (C.dragonAt() && !C.s.v2.craft.won) {   // the end of Dawncraft: the Ender Dragdawn
      const won = C.s.v2.craft.won, wait = C.dragonWait(), st = C.dragonStats();
      btn.hidden = won; cost.hidden = false; btn.classList.add("gate"); btn.classList.toggle("ready", !wait); btn.setAttribute("aria-disabled", String(!!wait));
      set($("nextLabel"), won ? `${DCR.name} Cleared` : `Boss: ${DRG.name}`);
      set($("nextPct"), won ? "Beaten" : wait ? clock(wait) : "Ready");
      $("nextBar").style.width = (won ? 100 : wait ? 100 - wait / DRG.rest * 100 : 100) + "%";
      setPlain(cost, won ? "More of Verse 2 is coming soon" : `Your health: ${st.hearts} hearts · ${st.armor} armor · ${fmt(st.melee)} sword damage`);
      setPlain(btn, wait ? "Resting" : "Fight");
      return;
    }
    if (C.hogsStage() && (!next || C.s.v2.egg.due) && !C.s.v2.egg.won) {   // the end of The Dawnhogs: Dr. Egg Dawn
      const e = C.s.v2.egg; btn.hidden = !e.due; cost.hidden = false; btn.classList.add("gate"); btn.classList.toggle("ready", e.due); btn.removeAttribute("aria-disabled");
      set($("nextLabel"), `Boss: ${EGG.name}`); set($("nextPct"), e.due ? "Here!" : `${Math.floor(e.power * 100)}% Power`);
      $("nextBar").style.width = (e.due ? 100 : (1 - e.power) * 100) + "%";
      setPlain(cost, e.due ? "She's coming to destroy the Dawnverse!" : `She comes when your ${G.chamber.name} runs dry · ${hms(C.eggLeft())}`);
      setPlain(btn, "Fight");
      return;
    }
    if (!next) { set($("nextLabel"), C.v2() ? "Every Verse 2 Phase Reached" : "Every Dawnverse Phase Reached"); set($("nextPct"), "Final Phase"); $("nextBar").style.width = "100%";
      if (C.v2()) setPlain(cost, "More of Verse 2 is coming soon"), cost.hidden = false; return; }
    set($("nextLabel"), `Next Dawn Phase: ${next.name}`);
    if (C.atGate()) {   // Dawnlander is in the way (after a loss, she rests for a while first)
      const wait = C.gateWait(), mmss = `${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, "0")}`;
      set($("nextPct"), wait ? mmss : "Fight!");
      $("nextBar").style.width = (wait ? 100 - wait / G.dawnverse.gate.cooldown * 100 : 100) + "%";
      setPlain(cost, wait ? `${G.dawnverse.gate.name} is resting · ${mmss}` : `Beat ${G.dawnverse.gate.name} to move on`);
      setPlain(btn, wait ? "Resting" : "Fight");
      btn.classList.toggle("ready", !wait); btn.classList.add("gate"); btn.setAttribute("aria-disabled", String(!!wait));
      return;
    }
    btn.classList.remove("gate");
    // progress is what you've EARNED since this phase began, so spending never takes it back
    const c = C.stageCost(), part = C.stagePart(), can = C.canStageUp(), pg = C.s.verse.prog;
    set($("nextPct"), Math.floor(part * 100) + "%");
    $("nextBar").style.width = part * 100 + "%";
    // in Dawncraft the mine has to keep up: if it's below the level this phase needs, that's what the button says
    const needMine = C.shaftNeed() > C.shaftLevel();
    const oreBits = c.ores ? Object.entries(c.ores).map(([o, n]) => `${Math.min(C.s.v2.craft.ores[o] || 0, n)} / ${n} ${G.dawncraft.ores.find(x => x.id === o).name}`) : [`${fmt(Math.min(pg.cd, c.cd))} / ${fmt(c.cd)} ${G.compound.name}`];
    setPlain(cost, [`${fmt(Math.min(pg.dawns, c.dawns))} / ${fmt(c.dawns)} ${G.currency}`, ...oreBits,
      ...((C.crafting() && C.shaftNeed()) || needMine ? [`Dawn Mine Lv ${Math.min(C.shaftLevel(), C.shaftNeed())} / ${C.shaftNeed()}`] : [])].join(" · "));
    setPlain(btn, needMine && part >= 1 ? "Upgrade Dawn Mine" : "Phase Up");
    const go = can || (needMine && part >= 1);   // (Upgrade Mine takes you to the Mine)
    btn.classList.toggle("ready", go); btn.setAttribute("aria-disabled", !go);
  }
  // The store looks (after Dawnos): color style and border on her picture, and the site's background.
  let dressed = "";
  function dressUp() {
    const e = C.s.look.equip, won = C.s.dawnos.won, key = won ? JSON.stringify(e) : "";
    if (key === dressed) return;
    dressed = key;
    const clicker = $("clicker"), root = document.documentElement;
    for (const c of [...clicker.classList]) if (/^(style|border)-/.test(c)) clicker.classList.remove(c);
    for (const c of [...root.classList]) if (/^(bg|font)-/.test(c)) root.classList.remove(c);   // (font-: from an older version)
    if (!won) return;
    if (e.style !== "style-none") clicker.classList.add(e.style);
    if (e.border !== "border-none") clicker.classList.add(e.border);
    if (e.bg !== "bg-none") root.classList.add(e.bg);
    const cur = COSMETICS.get(e.cursor);
    root.classList.toggle("cursored", !!cur?.svg);
    if (cur?.svg) root.style.setProperty("--cur", `url("data:image/svg+xml,${encodeURIComponent(cur.svg)}") ${cur.hot[0]} ${cur.hot[1]}, auto`);
    trail = cur?.trail || null;
  }
  // David Store cursors leave a sparkly trail behind the mouse
  // (kept light: a few sparks at a time, so it never gets in the way of clicking)
  let trail = null, lastSpark = 0;
  const trailBits = [];
  addEventListener("pointermove", ev => {
    if (!trail || ev.pointerType !== "mouse" || calmMotion.matches || !C.s.dawnos.won) return;
    const t = performance.now(); if (t - lastSpark < 45) return; lastSpark = t;
    const p = trailBits.length >= 14 ? trailBits.shift() : h("i", { class: "spark", "aria-hidden": "true" });   // reuse old sparks
    p.getAnimations().forEach(a => a.cancel());
    const c = trail[Math.floor(Math.random() * trail.length)];
    Object.assign(p.style, { left: ev.clientX + "px", top: ev.clientY + "px", background: `radial-gradient(circle, #fff 0 20%, ${c} 35%, transparent 72%)` });
    p.style.setProperty("--dx", (Math.random() * 24 - 12) + "px"); p.style.setProperty("--dy", (Math.random() * 18 + 6) + "px");
    if (!p.isConnected) document.body.append(p);
    p.style.animation = "none"; void p.offsetWidth; p.style.animation = "";
    trailBits.push(p);
  }, { passive: true });
  // what flies out of Dawn when you click her (the equipped click effect)
  function clickFx(x, y) {
    const fx = C.s.dawnos.won && COSMETICS.get(C.s.look.equip.fx);
    if (!fx?.glyphs || calmMotion.matches) return;
    const pad = $("pad"), alive = pad.querySelectorAll(".cfx");
    for (let i = 0; i < alive.length - 24; i++) alive[i].remove();   // fast clicking: never more than about 30 pieces at once
    for (let i = 0; i < 5; i++) {
      const p = h("span", { class: "cfx", "aria-hidden": "true" }, fx.glyphs[i % fx.glyphs.length]);
      const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 60;
      Object.assign(p.style, { left: x + "px", top: y + "px", color: fx.colors[i % fx.colors.length] });
      p.style.setProperty("--dx", Math.cos(a) * d + "px"); p.style.setProperty("--dy", Math.sin(a) * d - 30 + "px");
      p.style.setProperty("--r", (Math.random() * 360 - 180) + "deg"); p.style.setProperty("--s", .7 + Math.random() * .8);
      pad.append(p); setTimeout(() => p.remove(), 800);
    }
  }
  function drawKu() {
    if (C.s.dawnos.won) return drawMulti();
    const i = C.auraAt(C.s.level), a = D.auras[i], next = D.auras[i + 1], key = "ku" + i;
    theme(a ? a.color : D.accent, true);
    if (shown !== key) {
      const first = typeof shown !== "string";
      shown = key;
      const pic = photo({ image: a ? a.image : D.image, name: D.name });
      if (!first && !calmMotion.matches) pic.classList.add("newhair");
      $("clicker").replaceChildren(...(first ? [] : [$("clicker").lastChild]), pic);
      $("clicker").style.setProperty("--slide", "0%");
      aura.hidden = !a; sparks.hidden = !a?.sparks;
      if (a) { aura.src = a.aura; if (a.sparks) sparks.src = a.sparks; }
      for (const [k, v] of [["--a", D.sky[0]], ["--b", D.sky[1]], ["--land", D.land]]) $("scene").style.setProperty(k, v);
      $("scene").style.setProperty("--glow", a ? a.color : "transparent");
      $("scene").classList.toggle("powered", !!a);   // a dark sky so the aura stands out
      placeAura();
    }
    const from = a ? a.level : G.temu.level, part = next ? Math.min(1, (C.s.level - from + C.s.xp / C.needXp(C.s.level)) / (next.level - from)) : 1;
    set($("stageName"), a ? a.name : D.name);
    set($("stageOf"), `Phase ${G.forms.length + 2 + i} of ${G.forms.length + 1 + D.auras.length}`);
    $("cardChip").hidden = true; set($("phaseLabel"), "Dawn's Phase");
    if (!next && !C.s.dawnos.won && C.s.level >= G.dawnos.start) {   // after Ultra Dawn: the countdown to Dawnos's snap
      const X = G.dawnos, p = Math.min(1, (C.s.level - X.start + C.s.xp / C.needXp(C.s.level)) / (X.level - X.start));
      set($("nextLabel"), C.mustFight() ? `${X.name} is ready to snap!` : `Next: ${X.name} (level ${X.level})`);
      set($("nextPct"), Math.floor(p * 100) + "%");
      $("nextBar").style.width = p * 100 + "%";
      return;
    }
    set($("nextLabel"), next ? `Next: ${next.name} (level ${next.level})` : "Every aura unlocked");
    set($("nextPct"), next ? Math.floor(part * 100) + "%" : "Final form");
    $("nextBar").style.width = part * 100 + "%";
  }
  function drawLevel() {
    const maxed = C.s.level >= C.maxLevel(), chip = $("verseChip"), need = C.needXp(C.s.level);
    chip.hidden = !C.s.dawnos.won; if (!chip.hidden) setPlain(chip, `VERSE ${C.s.vn}`);
    set($("levelNum"), C.s.level.toLocaleString("en-US"));   // the full number, with commas
    $("levelBar").style.width = (maxed ? 1 : C.s.xp / need) * 100 + "%";
    // (the numbers are bold, like the design: "166Qi / 268Qi XP" and "102Qi XP to Go")
    const xpKey = maxed ? "max" : fmt(C.s.xp) + "|" + fmt(need) + "|" + fmt(Math.max(0, need - C.s.xp));
    if ($("levelXp").dataset.k !== xpKey) {
      $("levelXp").dataset.k = xpKey;
      if (maxed) { $("levelXp").replaceChildren(h("b", null, "Max Level")); $("levelToGo").replaceChildren(); }
      else {
        $("levelXp").replaceChildren(h("b", null, fmt(C.s.xp)), ` / ${fmt(need)} XP`);
        $("levelToGo").replaceChildren(h("b", null, `${fmt(Math.max(0, need - C.s.xp))} XP`), " to Go");
      }
    }
  }
  // After beating Dawnos (back on the main screen), the multiverse message shows once.
  // Players who beat her before this update see it the next time they play.
  let peaceSoon = false;
  // (now the Dawnverse message, shown once to everyone past Dawnos)
  function checkPeace() {
    if (peaceSoon || C.s.verse.intro || !ku() || !C.s.dawnos.won) return;
    peaceSoon = true;
    setTimeout(function tryNow() {
      if (document.querySelector("dialog[open]") || !$("cine").hidden || !$("arena").hidden || C.fighting) return setTimeout(tryNow, 1000);
      C.s.multi = C.s.peace = C.s.verse.intro = true; save();
      Music.sfx("notice");
      popup(plain(G.dawnverse.title), G.dawnverse.message, [["Okay", null, true]], VS[0].image);
      draw();
    }, 1200);
  }
  // players who beat Soldier Dawn before this update: once, a popup sending them to the Compound D tab (waits for any other popup or fight to finish)
  function tellCd() {
    if (!C.s.verse.beaten || C.s.verse.told) return;
    setTimeout(function tryNow() {
      if (C.s.verse.told) return;
      if (document.querySelector("dialog[open]") || !$("cine").hidden || C.fighting) return setTimeout(tryNow, 1000);
      C.s.verse.told = true; save(); Music.sfx("notice");
      popup(plain(CDC.again.told), CDC.again.toldText, [["Later"], ["Go to Compound D", () => open("balls"), true]], VS[V_LAST()].image);
    }, 600);
  }
  const V_LAST = () => Math.max(0, VS.length - 1);
  // after Soldier Dawn: the syringe is full again
  C.onRefill = () => setTimeout(function tryNow() {
    if (document.querySelector("dialog[open]") || !$("cine").hidden || C.fighting) return setTimeout(tryNow, 1000);
    Music.sfx("notice"); save();
    popup(plain(CDC.again.refill), CDC.again.refillText, [["Later"], ["Go to Compound D", () => open("balls"), true]], VS[VS.length - 1].image);
  }, 300);
  // the syringe is full: Soldier Dawn is pissed off
  C.onAngry = () => setTimeout(function tryNow() {
    if (document.querySelector("dialog[open]") || !$("cine").hidden || C.fighting) return setTimeout(tryNow, 1000);
    Music.sfx("notice"); save();
    popup(plain(G.compound.angry), G.compound.angryText, [["Later"], ["Go to Compound D", () => open("balls"), true]], G.soldier.image);
  }, 300);
  function drawDawn() {
    drawLevel(); dressUp();
    if (!C.s.dawnos.won) { $("nextCost").hidden = true; $("stageUp").hidden = true; }
    if (ku()) return drawKu();
    aura.hidden = sparks.hidden = true; $("scene").style.setProperty("--glow", "transparent"); $("scene").classList.remove("powered");
    const f = C.form();
    theme(f.now.accent, false);
    if (typeof shown === "string") shown = -1;
    if (shown !== f.i) {
      shown = f.i;
      layers = f.next ? [...(f.next.first || []).map(image => { const el = photo({ image, name: "" }); el.classList.add("piece"); return el; }), photo(f.next)] : [];
      $("clicker").replaceChildren(photo(f.now), ...layers);
      for (const [k, v] of [["--a", f.now.sky[0]], ["--b", f.now.sky[1]], ["--land", f.now.land]]) $("scene").style.setProperty(k, v);
    }
    // With a slide, the first tenth of the time is for lining the faces up.
    const slide = f.next?.slide || 0, wait = slide ? .1 : 0, share = (1 - wait) / layers.length;
    layers.forEach((el, i) => { el.style.opacity = Math.max(0, Math.min(1, (f.part - wait - i * share) / share)).toFixed(4); });
    $("clicker").style.setProperty("--slide", (slide * Math.min(1, f.part * 10)).toFixed(2) + "%");
    // Three separate boxes: Dawn's stage, her level, and how close the next Dawn is.
    set($("stageName"), f.now.name);
    set($("stageOf"), `Phase ${f.i + 1} of ${G.forms.length + 1 + D.auras.length}`);
    $("cardChip").hidden = true; set($("phaseLabel"), "Dawn's Phase");
    if (f.next) {
      set($("nextLabel"), `Next: ${f.next.name} (${f.next.how}, level ${f.next.level})`);
      set($("nextPct"), Math.floor(f.part * 100) + "%");
      $("nextBar").style.width = f.part * 100 + "%";
    } else {                                   // Dawnsenberg: beat Temu Dawn, then evolve
      const ready = C.s.temu === "beaten", part = Math.min(1, (C.s.level - f.now.level) / (G.temu.level - f.now.level));
      set($("nextLabel"), `Next: ${D.name} (${ready ? "press Evolve" : C.s.level >= G.temu.level ? `beat ${G.temu.name}` : `beat ${G.temu.name} at level ${G.temu.level}`})`);
      set($("nextPct"), ready ? "Ready" : Math.floor(part * 100) + "%");
      $("nextBar").style.width = (ready ? 1 : part) * 100 + "%";
    }
  }
  C.onForm = () => {
    if (calmMotion.matches) return;
    const p = $("pad"); p.classList.remove("formed"); void p.offsetWidth; p.classList.add("formed");
  };

  /* ---------- clicking ---------- */
  $("clicker").onclick = e => {
    const n = C.click(), box = $("pad").getBoundingClientRect(), real = e.detail;   // 0 for keyboard clicks
    const el = h("span", { class: "pop", "aria-hidden": "true" }, "+" + fmt(n));
    el.style.left = (real ? e.clientX - box.left : box.width / 2) + "px";
    el.style.top = (real ? e.clientY - box.top - 20 : box.height / 2) + "px";
    const pops = $("pad").querySelectorAll(".pop");
    for (let i = 0; i < pops.length - 12; i++) pops[i].remove();
    $("pad").append(el);
    clickFx(real ? e.clientX - box.left : box.width / 2, real ? e.clientY - box.top : box.height / 2);
    setTimeout(() => el.remove(), 800);
    draw();
  };
  // Holding Enter would click non-stop, so only the first press counts.
  $("clicker").onkeydown = e => { if (e.repeat) e.preventDefault(); };

  /* ---------- upgrades: each tab returns [elements, draw function] ---------- */
  const helperName = id => G.helpers.find(x => x.id === id)?.name || id;
  const pct1 = n => `${+(n * 100).toFixed(1)}%`;
  const what = {
    click: u => u.share ? `Each level: clicks also earn ${pct1(u.share)} of your per second` : `+${fmt(u.adds)} per click`,
    helpers: u => u.support ? `Each level: the ${D.armyName} and its Compound D +${pct1(u.support)} · now x${(+C.support().toFixed(2))}` : `+${fmt(u.perSecond * (C.rate.each[u.id] || 1) * C.rate.all)} per second each`,
    boosts: u => u.type === "click" ? `Clicks earn x${u.amount}` : u.type === "all" ? `Everything earns x${u.amount}`
      : u.type === "share" ? `Clicks also earn ${Math.round(u.amount * 100)}% of your per second`
      : u.type === "force" ? `The ${D.armyName} and its ${CDC.name} x${u.amount}` : u.type === "cd" ? `Collectors find x${u.amount} ${CDC.name}` : `${helperName(u.target)} earns x${u.amount}`,
  };
  // Right before Dawnos (level 198+), a big purchase first reminds you that your Dawns are your health in her fight.
  // Shown once per play session; "Buy anyway" goes ahead.
  let warnedSpend = false;
  function careful(cost, go) {
    const close = C.s.evolved && !C.s.dawnos.won && C.s.level >= G.dawnos.level - 2 && C.s.level <= G.dawnos.level;
    if (!close || warnedSpend || cost < C.s.points * 0.1 || cost > C.s.points) return go();
    warnedSpend = true;
    popup(plain("Save your Dawns?"), `The Dawns you have when you face ${G.dawnos.name} are your health in the fight, so it might be a good idea to save them.`,
      [["Keep my Dawns"], ["Buy anyway", go, true]], G.dawnos.image);
  }
  function purchase(u) { careful(C.costOf(u), () => { if (C.buy(u)) { draw(); save(); } }); }

  function upgrades(name) {
    const dav = (name === "click" || name === "helpers") && C.s.dawnos.won ? G.davidUps.filter(u => u.type === name && C.unlocked(u)) : [];
    if (name === "boosts") return boostsView();
    const davRows = dav.map(u => {
      const w = h("span", { class: "up-what" }), price = h("b"), info = h("span", { class: "up-lv" });
      const el = h("div", { class: "up-row david" }, h("span", { class: "up-pic" }, icon(u.icon)), h("div", { class: "up-mid" }, h("div", { class: "up-title" }, h("b", { class: "up-name" }, u.name), info), w),
        h("button", { type: "button", class: "up-buy", onclick: () => { if (C.davidMaxed(u)) return C.say(`${u.name} is at its highest level`); if (C.buyDavid(u)) { Music.sfx("slot", 3); save(); draw(); } else C.say(`You need ${fmt(C.davidCost(u))} ${G.currency}`); } }, h("small", null, "Level Up"), price));
      return { u, el, w, price, info };
    });
    return upgradeRows(name, dav, davRows);
  }
  // the top of a tab: its name, an optional tag in the middle and controls on the right
  const tabHead = (title, tag, right) => h("div", { class: "tabhead" }, h("h2", null, title), tag || h("span"), right || h("span"));
  // x1 / x10 / Max: how many levels a Click or Helpers button buys
  let buyAmt = 1;
  function amountPicker(redraw) {
    const btns = [[1, "x1"], [10, "x10"], ["max", "Max"]].map(([n, label]) => h("button", { type: "button", "aria-pressed": String(buyAmt === n), onclick: () => { buyAmt = n; btns.forEach((b, i) => b.setAttribute("aria-pressed", String([1, 10, "max"][i] === n))); redraw(); } }, label));
    return h("div", { class: "seg", role: "group", "aria-label": "How many to buy" }, ...btns);
  }
  const howMany = u => buyAmt === "max" ? Math.max(1, C.affordable(u)) : buyAmt;
  function buyRow(u) {
    if (buyAmt === 1) return purchase(u);
    const n = howMany(u), cost = C.costFor(u, n);
    if (cost > C.s.points || !C.canBuy(u)) return C.say(`You need ${fmt(cost)} ${G.currency}`);
    careful(cost, () => { if (C.buyMany(u, n)) { draw(); save(); } });
  }
  /* CLICK, HELPERS and BOOSTS: a row of numbers on top, then one clean row per upgrade: its picture, name and level, what it does,
     a thin bar showing how close you are to affording it, and its buy button. Boosts are cards in a grid instead. */
  function upgradeRows(name, dav = [], davRows = []) {
    const many = name === "click" || name === "helpers", grid = name === "boosts";
    const rows = G[name].map(u => {
      const pic = h("span", { class: "up-pic" }), w = h("span", { class: "up-what" }), price = h("b"), info = h("span", { class: "up-lv" }), count = info, near = h("i");
      putImage(pic, u.image, b => b.append(icon(u.icon)));
      const btn = h("button", { type: "button", class: "up-buy", onclick: () => many ? buyRow(u) : purchase(u) }, h("small", null, name === "helpers" ? "Hire" : name === "boosts" ? "Buy" : "Upgrade"), price);
      const el = grid
        ? h("div", { class: "up-card " + name }, h("div", { class: "up-ctop" }, pic, h("span", { class: "up-check", "aria-hidden": "true" }, "✓")), h("b", { class: "up-name" }, u.name), w, h("span", { class: "up-near" }, near), btn)
        : h("div", { class: "up-row " + name }, pic, h("div", { class: "up-mid" }, h("div", { class: "up-title" }, h("b", { class: "up-name" }, u.name), info), w, h("span", { class: "up-near" }, near)), btn);
      return { u, el, w, price, info, count, near, btn };
    });
    let filter = "all";
    const redraw = () => drawRows();
    const filters = name === "boosts" ? h("div", { class: "seg", role: "group", "aria-label": "Show" }, ...[["all", "All"], ["can", "Can Buy"], ["owned", "Owned"]].map(([id, label]) =>
      h("button", { type: "button", "aria-pressed": String(id === "all"), onclick: e => { filter = id; [...e.currentTarget.parentNode.children].forEach(b => b.setAttribute("aria-pressed", String(b === e.currentTarget))); redraw(); } }, label))) : null;
    const top = tabHead(tabName(name), null, many ? amountPicker(redraw) : filters);
    const stats = h("div", { class: "up-stats" });
    const body = h("div", { class: grid ? "up-grid" : "up-list" }, ...rows.map(r => r.el));
    const empty = h("p", { class: "up-empty", hidden: true });
    function drawRows() {
      for (const { u, el, w, price, info } of davRows) {
        const ok = C.canBuyDavid(u), lvl = C.lv(u.id);
        setPlain(w, `${name === "click" ? "Clicks" : "Helpers and their support"} +${+((u.times - 1) * 100).toFixed(1)}% per level · now +${+((u.times - 1) * lvl * 100).toFixed(1)}%`);
        if (C.davidMaxed(u)) { set(price, "Max"); set(info, `Lv ${G.davidMax}/${G.davidMax}`); }
        else { set(price, fmt(C.davidCost(u))); set(info, `Lv ${lvl.toLocaleString("en-US")}/${G.davidMax}`); }
        el.classList.toggle("no", !ok); el.querySelector(".up-buy").setAttribute("aria-disabled", String(!ok));
      }
      let have = 0, shownN = 0, levels = 0;
      for (const { u, el, w, price, info, near, btn } of rows) {
        const done = C.owned(u), reached = C.reached(u);
        if (done) have++;
        levels += C.lv(u.id);
        el.hidden = !reached || (filter === "can" && (done || !C.canBuy(u))) || (filter === "owned" && !done);   // Dawnverse and Verse 2 upgrades show up at their phase
        if (el.hidden) continue;
        shownN++;
        const n = many ? howMany(u) : 1, cost = many ? C.costFor(u, n) : C.costOf(u), ok = done ? false : C.canBuy(u) && cost <= C.s.points;
        setPlain(w, what[name](u));
        set(price, done ? "Owned" : `${n > 1 ? `x${n} · ` : ""}${fmt(cost)}`);
        if (many) set(info, `Lv ${C.lv(u.id).toLocaleString("en-US")}`);
        near.style.width = done ? "100%" : Math.min(100, C.s.points / Math.max(1, cost) * 100).toFixed(1) + "%";
        el.classList.toggle("no", !ok && !done); el.classList.toggle("done", done); el.classList.toggle("ok", ok);
        btn.setAttribute("aria-disabled", String(!ok));
      }
      const tot = G[name].filter(C.reached).length;
      stats.replaceChildren(...(name === "click" ? [
          h("div", null, h("b", { class: "gold" }, fmt(C.rate.click)), h("small", null, "Per Click")),
          h("div", null, h("b", null, fmt(levels)), h("small", null, "Upgrade Levels")),
          h("div", null, h("b", null, `${tot}`), h("small", null, "Upgrades"))]
        : name === "helpers" ? [
          h("div", null, h("b", { class: "gold" }, fmt(Math.max(0, C.rate.sec - C.rate.army))), h("small", null, "Helpers Earn per Second")),
          h("div", null, h("b", null, fmt(levels)), h("small", null, "Helpers Hired")),
          h("div", null, h("b", null, `x${+(C.s.dawnos.won ? C.support() : C.rate.all).toFixed(2)}`), h("small", null, C.s.dawnos.won ? `${D.armyName} Backing` : "Everything Earns"))]
        : [h("div", null, h("b", { class: "gold" }, `${have} / ${tot}`), h("small", null, "Boosts Owned")),
          h("div", null, h("b", null, `${G.boosts.filter(u => C.reached(u) && !C.owned(u) && C.canBuy(u)).length}`), h("small", null, "Ready to Buy"))]));
      empty.hidden = !!shownN;
      setPlain(empty, filter === "owned" ? "No boosts owned yet." : filter === "can" ? "Nothing you can buy right now." : "Nothing here yet.");
    }
    const els = [top, stats, body, empty, ...(davRows.length ? [h("h3", { class: "up-sec" }, "David's Power", h("small", null, plain(`From the David Store, leveled up with ${G.currency}`))), h("div", { class: "up-list" }, ...davRows.map(r => r.el))] : [])].filter(Boolean);
    return [els, drawRows];
  }

  // the Boosts tab: the usual boosts, then David's Boosts you bought in the David Store (after Dawnos)
  const dbText = u => u.type === "click" ? `Clicks earn x${u.amount}` : u.type === "all" ? `Everything earns x${u.amount}` : u.type === "helpers" ? `Helpers and their support x${u.amount}`
    : u.type === "force" ? `The ${D.armyName} and its ${CDC.name} x${u.amount}` : `Clicks also earn ${Math.round(u.amount * 100)}% of your per second`;
  function boostsView() {
    const [els, upd] = upgradeRows("boosts"), extra = h("div");
    let key = "";
    return [[...els, extra], () => {
      upd();
      const got = C.s.dawnos.won ? G.davidBoosts.filter(u => C.unlocked(u)) : [], k = got.map(u => u.id).join() + "|" + C.s.dawnos.won;
      if (k === key) return;
      key = k;
      extra.replaceChildren(...(!C.s.dawnos.won || !G.davidBoosts.length ? [] : [h("h3", { class: "up-sec" }, "David's Boosts", h("small", null, plain(got.length ? `${got.length} of ${G.davidBoosts.length} from the David Store` : "Buy more boosts in the David Store with David Dust"))),
        h("div", { class: "up-grid" }, ...got.map(u => h("div", { class: "up-card david done" }, h("div", { class: "up-ctop" }, h("span", { class: "up-pic" }, icon(u.icon)), h("span", { class: "up-check", "aria-hidden": "true" }, "✓")),
          h("b", { class: "up-name" }, u.name), h("span", { class: "up-what" }, plain(dbText(u))))),
          ...(got.length < G.davidBoosts.length ? [h("button", { type: "button", class: "up-card more", onclick: () => open("store") }, h("div", { class: "up-ctop" }, h("span", { class: "up-pic" }, icon("star"))), h("b", { class: "up-name" }, "Get More Boosts"), h("span", { class: "up-what" }, plain("Open the David Store")))] : [])),
      ]));
    }];
  }

  function army() {
    const title = h("h2"), field = h("div", { class: "field" }), extra = h("p");
    const cards = G.army.servants.filter(a => C.clearedAt(a.form) < Infinity).map(a => {
      const shot = h("span", { class: "shot" }), name = h("b"), info = h("span"), more = h("span", { class: "dist" });
      const get = h("button", { onclick: () => purchase(a) }), up = h("button", { onclick: () => careful(C.distCost(a), () => { if (C.promote(a)) { draw(); save(); } }) });
      const acts = h("div", { class: "acts" }, get, up);
      return { a, shot, name, info, more, get, up, acts, open: null, el: h("li", null, shot, h("div", null, name, info, more), acts) };
    });
    let drawn = null;
    const astats = h("div", { class: "tabstats force" });
    return [[title, astats, field, extra, h("ul", { class: "servants" }, cards.map(c => c.el))], () => {
      const size = C.armySize(), key = G.army.servants.map(a => C.lv(a.id) + "/" + C.dist(a)).join();
      set(title, words().army);
      astats.replaceChildren(
        h("div", null, h("small", null, "Dawn Servants"), h("b", null, fmt(size))),
        h("div", null, h("small", null, `${words().dist}s`), h("b", { class: "blue" }, fmt(G.army.servants.reduce((t, a) => t + C.dist(a), 0)))),
        h("div", { class: "wide" }, h("small", null, "Earning"), h("b", { class: "gold" }, `${fmt(C.rate.army)} per Second`)));
      if (key !== drawn) {                  // shows up to 60 faces, in proportion to the real army
        drawn = key;
        const scale = Math.min(1, 60 / Math.max(1, size));
        field.replaceChildren(...G.army.servants.flatMap(a => Array.from({ length: Math.ceil(C.lv(a.id) * scale) }, (_, i) => h("span", { class: i < Math.ceil(C.dist(a) * scale) ? "troop seller" : "troop" }, photo(formOf(a))))));
        if (!size) field.append(h("b", null, "Recruit your first Dawn Servant"));
        extra.hidden = scale === 1;
        set(extra, `Showing ${field.children.length} of ${fmt(size)}`);
      }
      for (const c of cards) {
        const a = c.a, open = C.canServe(a), vix = VS.findIndex(x => x.name === a.form), known = vix >= 0 ? C.s.dawnos.won && (C.v2() ? C.s.v2.stage >= C.v2At(vix) : C.s.verse.stage >= vix) : C.s.best >= formOf(a).level;
        if (c.open !== open) { c.open = open; c.shot.replaceChildren(open ? photo(formOf(a)) : icon("lock")); c.acts.hidden = !open; c.el.className = open ? "" : "locked"; }
        set(c.name, open ? `${a.form}: ${fmt(C.lv(a.id))}` : known ? a.form : "???");
        const slot = C.farmSlot(a), boosted = slot >= 0 ? ` (x${D.auras[slot].boost} in ${D.auras[slot].name}, ${clock(C.s.farm[slot].left)})` : "";
        const vi = VS.findIndex(x => x.name === a.form);
        set(c.info, open ? `Each earns ${fmt(a.perSecond * C.rate.all * C.farmBoost(a) * (C.s.dawnos.won ? G.dawnverse.forceTimes * C.ab("force") : 1))} per second${boosted}`
          : vi >= 0 ? `Can join after Dawn phases up past ${a.form}` : `Can join at level ${C.clearedAt(a.form)}, after Dawn moves on`);
        if (!open) continue;
        const ok = C.canBuy(a);
        set(c.get, `Recruit for ${fmt(C.costOf(a))}`); c.get.className = ok ? "main" : ""; c.get.setAttribute("aria-disabled", !ok);
        const sells = C.making() && !!a.distributor, n = C.dist(a), free = C.lv(a.id) - n, can = C.canPromote(a);
        c.more.hidden = c.up.hidden = !sells;
        if (!sells) continue;
        const w = words().dist;
        const out = C.away(a) ? ` (${fmt(C.away(a))} out searching)` : "";
        set(c.more, `${plural(n, w)}${out}, each earns ${fmt(a.perSecond * C.rate.all * G.distributors.times * C.farmBoost(a) * (C.s.dawnos.won ? G.dawnverse.forceTimes * C.ab("force") : 1))} per second${ku() ? ` and ${fmt(a.dust * C.farmBoost(a))} ${C.s.dawnos.won ? G.compound.name : D.dust.name}` : ""}`);
        set(c.up, free ? `Make a ${w} for ${fmt(C.distCost(a))}` : C.lv(a.id) ? `All are ${w}s` : "Recruit one first");
        c.up.className = can ? "blue" : ""; c.up.setAttribute("aria-disabled", !can);
      }
    }];
  }

  /* ---------- Temu Dawn ---------- */
  const T = G.temu, share = n => (n * 100).toFixed(1).replace(".0", "") + "%";
  const temuPic = () => calmMotion.matches ? T.still : T.image;
  function fight() {
    C.fighting = true;
    temuFight($("fight"), won => {
      C.fighting = false;
      const before = C.s.temu === "on" ? C.s.share : T.start;
      C.fightOver(won); save(); draw();
      if (won) popup(`You beat ${T.name}!`, "The whole market is yours again, and Dawn can evolve.", [["Evolve", evolve, true], ["Not yet"]]);
      else if (C.s.temu === "on") popup(`${T.name} won the fight`, `She went from ${share(before)} to ${share(C.s.share)} of your ${words().product} market.`, [["Keep Producing", null, true]], T.still);
    });
  }
  /* ---------- evolving into Dawnku ----------
     Dawnsenberg powers up (shaking, energy rings, a burst of light) and Dawnku
     appears. With reduced motion it's a plain fade. */
  function evolve() {
    if (C.s.temu !== "beaten" || C.s.evolved || !$("cine").hidden) return;
    const last = G.forms[G.forms.length - 1], calm = calmMotion.matches;
    const before = photo(last), after = photo({ image: D.image, name: D.name }), title = h("h2"), go = h("button", { class: "main", hidden: true }, "Continue");
    const cine = $("cine");
    cine.className = "cine" + (calm ? " calm" : "");
    cine.replaceChildren(h("div", { class: "rings" }, h("i"), h("i"), h("i")), h("div", { class: "who" }, before, after), title, h("div", { class: "flash" }), go);
    cine.hidden = false; set(title, "Dawn is evolving…");
    const finish = () => { cine.hidden = true; cine.replaceChildren(); };
    setTimeout(() => {
      C.evolve(); save(); open(tab);
      cine.classList.add("done"); set(title, `Dawn evolved into ${D.name}!`);
      go.hidden = false; go.onclick = finish; go.focus();
    }, calm ? 1200 : 3600);
  }
  // Every 10 levels after evolving, a new aura (and hair color).
  C.onAura = i => {
    const a = D.auras[i];
    C.say(`${a.name}! Dawn's aura powered up`);
    Music.powerUp(i);
    if (calmMotion.matches) return;
    const p = $("pad"), tag = h("b", { class: "powtag" }, a.name);
    tag.style.setProperty("--c", a.color);
    p.append(tag); setTimeout(() => tag.remove(), 2600);
    p.classList.remove("powerup"); void p.offsetWidth; p.classList.add("powerup");
  };
  C.onTakeover = lost => {
    save(); open(tab);
    const f = C.form();
    popup(`${T.name} took over the whole market!`, `Dawn devolved back into ${f.now.name} and lost all of her ${G.product.name}. ${lost ? `The ${fmt(lost)} servant${lost === 1 ? " who was a distributor" : "s who were distributors"} left the army. ` : ""}You keep your Dawns, upgrades and the rest of your army. Reach ${G.product.form} again to start your market back up.`, [["Rebuild", null, true]], T.still);
  };
  function drawTemu() {
    const on = C.s.temu === "on";
    const ready = C.s.temu === "beaten" && !C.s.evolved;
    $("market").hidden = !on; $("evolve").hidden = !ready;
    document.querySelector(".stage").classList.toggle("war", on || ready);
    if (on) {
      set($("marketText"), `${T.name}'s Share of the Market`); set($("marketShare"), share(C.s.share));
      $("marketBar").style.width = C.s.share * 100 + "%";
    }
    if (C.temuArrives() && !C.fighting && !document.querySelector("dialog[open]"))
      popup(`Your product market is being overtaken by ${T.name}!`, "", [[`Fight ${T.name}`, () => { C.temuStarts(); save(); fight(); }, true], ["Keep Producing", () => { C.temuStarts(); save(); draw(); }]], temuPic());
  }
  set($("fightBtn"), `FIGHT ${T.name.toUpperCase()}`);
  $("fightBtn").onclick = fight;
  $("evolve").onclick = evolve;

  /* ---------- the Aura Farm ----------
     One card per aura. Put a kind of Dawn from the Dawn Force in a ready aura
     to boost every Dawn of that kind for 2 minutes; then it regenerates. */
  const hms = sec => { sec = Math.max(0, Math.ceil(sec)); const hh = Math.floor(sec / 3600), mm = Math.floor(sec % 3600 / 60), ss = sec % 60; return hh ? `${hh}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${mm}:${String(ss).padStart(2, "0")}`; };
  const clock = sec => { sec = Math.max(0, Math.ceil(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; };
  const servant = id => G.army.servants.find(a => a.id === id);
  /* ---------- Store (after Dawnos) ---------- */
  // a small picture of an item: a skin's photo, a border, a style, an effect, a background, a font or a soundtrack
  function itemArt(c) {
    const box = h("span", { class: "rart" });
    if (c.kind === "skin") box.append(photo({ image: c.image, name: c.name }));
    else if (c.kind === "style") box.append(h("span", { class: "clicker swatch " + c.id }, photo({ image: G.multiverse.image, name: "" })));
    else if (c.kind === "border") { box.classList.add("borderart"); box.append(h("span", { class: "bdpic " + c.id }, photo({ image: G.multiverse.image, name: "" }))); }   // (the frame goes on the picture, so it shows around it)
    else if (c.kind === "fx") box.append(h("b", { class: "fxart", style: `color:${c.colors?.[0] || "#fff"}` }, c.glyphs ? c.glyphs.join("") : "+1"));
    else if (c.kind === "bg") { box.classList.add("bgart"); box.dataset.bg = c.id; }
    else if (c.kind === "banner") { box.classList.add("bnart"); box.append(banner(c.id)); }
    else if (c.kind === "gif") { box.classList.add("gifart"); box.append(h("img", { src: `images/gifs/${c.gif}.gif`, alt: "", loading: "lazy" })); }
    else if (c.kind === "cursor") { box.classList.add("curart"); box.append(c.svg ? h("img", { src: "data:image/svg+xml," + encodeURIComponent(c.svg), alt: "" }) : h("b", null, "↖")); }
    else if (c.kind === "music") { box.classList.add("musicart"); box.append(h("b", null, "♫")); }
    else if (c.kind === "hand" || c.kind === "handacc") { box.classList.add("handart"); box.append(h("img", { src: `images/hands/${c.id}.png`, alt: "", loading: "lazy" })); }
    return box;
  }
  // A leaderboard banner: the art on the right, fading across the whole row (used in the store and on the leaderboard)
  function banner(id, ...kids) {
    const c = COSMETICS.get(id);
    const el = h("span", { class: "banner" + (c?.anim ? " bn-" + c.anim : "") + (c && c.id !== "banner-none" ? " on" : ""), "aria-hidden": "true" });
    if (c?.bg) el.style.setProperty("--bn", c.bg);
    if (c?.emoji) el.style.setProperty("--bnemoji", `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='46' height='40'><text x='4' y='28' font-size='22'>${c.emoji}</text></svg>`)}")`);
    if (c?.img) el.style.setProperty("--bnimg", `url("${c.img}")`);
    if (c?.text) el.append(h("span", { class: "bntext" }, c.text));   // banners with words on them
    el.append(...kids);
    return el;
  }
  /* ---------- the Store (buy) and the Locker (equip), after Dawnos ---------- */
  const KINDS = Object.entries(COSMETICS.kinds);   // [kind, label] in order
  const curName = p => p.cur === "coupon" ? "Shop Coupons" : p.cur === "dust" ? D.dust.name : G.currency;
  // after buying, equipping or taking something off: save, and a new banner goes to the leaderboard right away
  function lookChanged(c) { save(); draw(); if (c.kind === "banner") sendScore(me.name, true).then(() => boardEl.open && loadBoard()); }
  // soundtracks: tap the note to hear a bit
  let preview = null;
  function listen(c) {
    if (!c.song) return;
    clearTimeout(preview); Music.hold(c.song, .2); C.say(`Playing ${c.name}…`);
    preview = setTimeout(() => Music.release(.5), 8000);
  }
  // a row of category chips: All, Skins, Borders... (only the ones that have something in them)
  function chips(kinds, now, pickKind, lead = [["all", "All"]]) {
    const row = h("div", { class: "chips", role: "tablist", "aria-label": "Categories" });
    for (const [k, label] of [...lead, ...KINDS.filter(([k]) => kinds.has(k))])
      row.append(h("button", { type: "button", role: "tab", "aria-selected": String(now === k), class: now === k ? "on" : "", onclick: () => pickKind(k) }, label));
    return row;
  }
  const section = (label, items, card, extra) => items.length ? h("section", { class: "ssec" }, h("h3", { class: "shead" }, label, extra || ""), h("div", { class: "lgrid" }, ...items.map(card))) : null;

  /* THE STORE: a side menu on the left (your money, the three stores and their categories with counts), and the shelf on the right:
     today's pick as a big card, then product cards (the item's picture, then its kind, name and price under it). */
  const WHAT = { border: "A frame for Dawn's picture", style: "A color effect for Dawn", fx: "Flies out when you click", bg: "A background for Dawn's pane", cursor: "A new mouse pointer",
    banner: "Your row on the leaderboard", gif: "Drop it in Global Chat", music: "A new soundtrack for the game", hand: "Your hands in AR Poker", handacc: "Something to wear in AR Poker" };
  const KIND1 = { border: "Border", style: "Color Style", fx: "Click Effect", bg: "Background", cursor: "Cursor", banner: "Banner", gif: "Chat GIF", music: "Soundtrack", hand: "Hand Model", handacc: "Hand Accessory" };
  const coin = dust => h("i", { class: "coinicon" + (dust ? " dustc" : ""), "aria-hidden": "true" });
  const playBtn = (c, cls) => h("button", { type: "button", class: cls, "aria-label": `Play ${c.name}`, title: "Hear it", onclick: e => { e.stopPropagation(); listen(c); } }, "▶");
  function storeView() {
    const S = G.store, side = h("aside", { class: "sx-side" }), main = h("div", { class: "sx-main" }), wrap = h("div", { class: "sx" }, side, main);
    let shop = storeStart || "shop", kind = storeStart ? "all" : "featured", hide = false, key = ""; storeStart = "";
    const SHOPS = [["shop", "Shop", () => "Buy with " + G.currency, "bag"], ["david", "David Store", () => "Buy with " + D.dust.name, "star"], ["seasonal", "Seasonal", () => "This time of year", "sun"]];
    function buy(c) {
      const owned = C.owns(c.id) || c.free, p = C.priceOf(c);
      if (owned) return C.say(c.kind === "gif" ? "It's already in your chat GIFs" : "You own this. Put it on in your Locker");
      if (!COSMETICS.inSeason(c)) return;
      if (!C.buyLook(c.id)) return C.say(`Not enough ${curName(p)}`);
      Music.sfx("slot", 3); C.say(c.kind === "gif" ? `You got ${c.name}! It's in your chat GIFs now` : `You got ${c.name}! Put it on in your Locker`); lookChanged(c);
    }
    const stateOf = c => { const owned = C.owns(c.id) || c.free; return owned ? "own" : !COSMETICS.inSeason(c) ? "gone" : C.canBuyLook(c.id) ? "can" : "cant"; };
    function priceTag(c) {
      const st = stateOf(c), p = C.priceOf(c);
      return st === "own" ? h("span", { class: "sx-own" }, c.kind === "gif" ? "✓ In Your Chat" : "✓ Owned")
        : st === "gone" ? h("span", { class: "sx-own gone" }, "Out of Season")
        : p.cur === "coupon" ? h("span", { class: "sx-price coupon" }, ticket(), `${p.n} Coupon${p.n === 1 ? "" : "s"}`)
        : h("span", { class: "sx-price" + (p.cur === "dust" ? " dust" : "") }, coin(p.cur === "dust"), fmt(p.n), C.evOff() ? h("i", { class: "sx-offtag" }, `-${Math.round(C.evOff() * 100)}%`) : "");
    }
    function card(c) {
      const st = stateOf(c), p = C.priceOf(c);
      return h("div", { class: `sx-card ${st}${c.kind === "banner" ? " wide" : ""}${p.cur === "dust" ? " dust" : ""}` },
        h("button", { type: "button", class: "sx-hit", "aria-disabled": String(st === "cant" || st === "gone"),
          "aria-label": st === "own" ? `${c.name}, owned` : `${c.name}, ${fmt(p.n)} ${curName(p)}${st === "can" ? "" : ", not enough yet"}`,
          title: st === "own" ? "You own this" : st === "gone" ? "Out of season" : st === "can" ? `Buy for ${fmt(p.n)} ${curName(p)}` : `You need ${fmt(p.n)} ${curName(p)}`, onclick: () => buy(c) },
          h("span", { class: "sx-art" }, itemArt(c)),
          h("span", { class: "sx-info" }, h("small", null, KIND1[c.kind] || ""), h("b", null, c.name), priceTag(c))),
        c.kind === "music" ? playBtn(c, "sx-play") : "");
    }
    function picks(list) {
      const day = new Date().toDateString() + shop, fresh = list.filter(c => !C.owns(c.id) && COSMETICS.inSeason(c)), pool = fresh.length >= 4 ? fresh : list;
      let x = 0; for (const ch of day) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
      const rnd = () => (x = (x * 1103515245 + 12345) >>> 0) / 4294967296;
      return pool.map(c => [rnd(), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c).slice(0, 9);
    }
    function hero(c) {
      const st = stateOf(c), p = C.priceOf(c);
      return h("div", { class: "sx-hero " + shop },
        h("div", { class: "sx-hart" + (c.kind === "banner" ? " wide" : "") }, itemArt(c), c.kind === "music" ? playBtn(c, "sx-play big") : ""),
        h("div", { class: "sx-htext" }, h("span", { class: "sx-tag" }, "Today's Pick"), h("b", null, c.name), h("p", null, plain(WHAT[c.kind] || "")),
          st === "own" || st === "gone" ? priceTag(c)
            : h("button", { type: "button", class: "sx-buy" + (p.cur === "dust" ? " dust" : "") + (st === "can" ? "" : " cant"), "aria-disabled": String(st !== "can"), onclick: () => buy(c) },
              p.cur === "coupon" ? ticket() : coin(p.cur === "dust"), h("span", null, p.cur === "coupon" ? `Get for ${p.n} Coupon${p.n === 1 ? "" : "s"}` : `Buy for ${fmt(p.n)}`))));
    }
    const shelf = (label, items, note) => items.length ? h("section", { class: "sx-sec" }, h("h3", null, label, note ? h("small", null, plain(note)) : ""), h("div", { class: "sx-grid" }, ...items.map(card))) : null;
    return [[wrap], () => {
      const k = [shop, kind, hide, C.s.look.owned.length, C.evOn() ? C.couponsOf(C.evOn().id) : 0, C.evOff(), C.s.verse.stage, C.s.verse.gate, C.s.verse.beaten, C.s.v2?.stage, C.s.v2?.craft?.won, C.s.stocks?.trades > 0, Math.floor(Math.log10(Math.max(1, C.s.points)) * 4), Math.floor(Math.log10(Math.max(1, C.s.product)) * 4), new Date().getDate()].join("|");
      if (k === key) return;
      key = k;
      const seasonal = shop === "seasonal", now = COSMETICS.seasonsNow();
      const inShop = id => COSMETICS.list.filter(c => !c.free && !c.gift && c.kind !== "skin" && (C.lookOpen(c) || C.owns(c.id)) && (id === "seasonal" ? c.season && now.some(s => s.id === c.season) : !c.season && !!c.david === (id === "david")));
      const all = inShop(shop), list = hide ? all.filter(c => !C.owns(c.id)) : all;
      if (kind !== "all" && kind !== "featured" && !all.some(c => c.kind === kind)) kind = "featured";
      const pick = (k2, label, n) => h("button", { type: "button", class: "sx-cat" + (kind === k2 ? " on" : ""), "aria-pressed": String(kind === k2), onclick: () => { kind = k2; key = ""; draw(); } },
        h("span", null, label), n != null ? h("small", null, String(n)) : "");
      side.replaceChildren(
        h("div", { class: "sx-wallet" },
          h("div", { class: "sx-coin" }, coin(false), h("b", null, fmt(C.s.points)), h("small", null, G.currency)),
          h("div", { class: "sx-coin dust" }, coin(true), h("b", null, fmt(C.s.product)), h("small", null, D.dust.name)),
          C.evOn() ? h("button", { type: "button", class: "sx-coin coupon", onclick: () => open("event"), title: "Earn more on the event page" }, ticket(), h("b", null, String(C.couponsOf(C.evOn().id))), h("small", null, "Shop Coupons")) : "",
          offBox(() => { key = ""; })),
        h("div", { role: "group", class: "sx-shops", "aria-label": "Stores" }, SHOPS.map(([id, label, sub, ic]) => {
          const n = inShop(id), left = n.filter(c => !C.owns(c.id)).length;
          return h("button", { type: "button", class: `sx-shop ${id}${shop === id ? " on" : ""}`, "aria-pressed": String(shop === id), onclick: () => { shop = id; kind = "featured"; key = ""; draw(); } },
            h("span", { class: "sx-sic" }, icon(ic)), h("span", { class: "sx-stext" }, h("b", null, label), h("small", null, plain(sub()))), left ? h("span", { class: "sx-left" }, String(left)) : "");
        })),
        h("div", { role: "group", class: "sx-cats", "aria-label": "Categories" }, pick("featured", "Today's Picks"), pick("all", "Everything", list.length),
          ...KINDS.filter(([k2]) => all.some(c => c.kind === k2)).map(([k2, label]) => pick(k2, label, list.filter(c => c.kind === k2).length))));
      const title = SHOPS.find(x => x[0] === shop)[1];
      const head = h("div", { class: "sx-head" }, h("div", null, h("h2", null, title), h("small", null, plain(seasonal ? "Only sold this time of year, but you keep them forever" : "New picks every day"))),
        h("label", { class: "sx-hide" }, h("input", { type: "checkbox", checked: hide, onchange: e => { hide = e.target.checked; key = ""; draw(); } }), h("span", null, "Hide Owned")));
      let parts;
      if (kind === "featured") {
        const f = picks(all);
        parts = f.length ? [hero(f[0]), shelf("More Picks Today", (hide ? f.slice(1).filter(c => !C.owns(c.id)) : f.slice(1)))] : [];
      } else {
        const shown = list.filter(c => kind === "all" || c.kind === kind);
        const until = s => new Date(2000, s.to[0] - 1, s.to[1]).toLocaleDateString("en-US", { month: "long", day: "numeric" });
        parts = seasonal ? now.map(s => shelf(s.name, shown.filter(c => c.season === s.id), `Until ${until(s)}`))
          : [...(shop === "david" && kind === "all" ? [davidUpgrades()] : []), ...KINDS.map(([k2, label]) => shelf(label, shown.filter(c => c.kind === k2)))];
      }
      parts = parts.filter(Boolean);
      main.replaceChildren(head, ...(parts.length ? parts : [h("p", { class: "sx-empty" }, plain(hide && all.length ? "You own everything here!" : "Nothing here right now."))]));
    }];
  }

  // David Store upgrades: Click and Helper power, bought with David Dust again and again
  // David Store upgrades: unlock one here, then level it up in the Click or Helpers tab (with David Dust)
  function davidUpgrades() {
    // a card each: the icon and name, what it does, and one button (unlock / buy, or go to the tab it's in)
    const up = (u, got, can, cost, what, go, act, done) => h("button", { type: "button", class: "sx-up" + (got ? " got" : can ? " can" : ""), "aria-disabled": String(!can && !got), onclick: () => got ? open(go) : act() },
      h("span", { class: "sx-upic" }, icon(u.icon)), h("b", null, u.name), h("span", { class: "sx-upw" }, plain(what)),
      got ? h("span", { class: "sx-upgo" }, `✓ ${done}`) : h("span", { class: "sx-upbuy" }, coin(true), fmt(cost)));
    const ups = type => G.davidUps.filter(u => u.type === type).map(u => {
      const got = C.unlocked(u), where = type === "click" ? "Click" : "Helpers";
      return up(u, got, C.canUnlock(u), u.unlock, `${type === "click" ? "Clicks" : "Helpers and their support"} +${+((u.times - 1) * 100).toFixed(1)}% per level`, type, () => {
        if (!C.unlockDavid(u)) return C.say(`You need ${fmt(u.unlock)} ${D.dust.name}`);
        Music.sfx("slot", 3); save(); draw(); C.say(`${u.name} is in your ${where} tab now!`);
      }, `In ${where}`);
    });
    const boosts = G.davidBoosts.map(u => { const got = C.unlocked(u); return up(u, got, !got && C.s.product >= u.cost, u.cost, dbText(u), "boosts", () => {
      if (!C.unlockDavid(u)) return C.say(`You need ${fmt(u.cost)} ${D.dust.name}`);
      Music.sfx("slot", 3); save(); draw(); C.say(`${u.name} is on! It's in your Boosts tab.`);
    }, "In Boosts"); });
    const sec = (label, note, cards) => cards.length ? h("section", { class: "sx-sec" }, h("h3", null, label, h("small", null, plain(note))), h("div", { class: "sx-ups" }, ...cards)) : null;
    return h("div", { class: "sx-david" }, sec("David's Clicks", `Unlock here, level up to ${G.davidMax} in the Click tab`, ups("click")),
      sec("David's Helpers", `Unlock here, level up to ${G.davidMax} in the Helpers tab`, ups("helpers")), sec("David's Boosts", "Buy once, they stay on in your Boosts tab", boosts));
  }
  /* ---------- NEW DAWNYEARS: the event page (from the button in the top bar, while the event is on) ----------
     The countdown and the boost on top, your Shop Coupons, the challenges (only the ones you can do yet), and the Coupon Shop. */
  const ticket = () => h("i", { class: "tkicon", "aria-hidden": "true" });
  let storeStart = "";
  // the Store discount: spend a coupon for more % off (shown in the Store and on the event page)
  function offBox(after) {
    const e = C.evOn(), q = e?.discount; if (!q) return "";
    const pct = Math.round(C.evOff() * 100), max = pct >= q.most;
    return h("div", { class: "ev-off" + (pct ? " on" : "") },
      h("div", { class: "ev-offtext" }, h("b", null, plain(pct ? `${pct}% off the Store` : "Store discount")), h("small", null, plain(max ? "The biggest discount there is, until the event ends" : `${q.cost} coupon${q.cost > 1 ? "s" : ""} for ${q.step}% more off, up to ${q.most}%. Ends with the event`))),
      h("span", { class: "lx-bar" }, h("i", { style: `width:${pct / q.most * 100}%` })),
      max ? "" : h("button", { type: "button", class: "ev-offbuy", disabled: !C.canBuyOff(), onclick: () => {
        if (!C.buyOff()) return C.say("You need a Shop Coupon");
        Music.sfx("slot", 3); save(); C.say(`${Math.round(C.evOff() * 100)}% off everything in the Store!`); after?.(); draw();
      } }, ticket(), `+${q.step}% Off`));
  }   // (the event page can open the Store on its Seasonal shelf)
  function eventView() {
    const wrap = h("div", { class: "ev" });
    let key = "", t = 0;
    const left = e => { const ms = Math.max(0, Date.parse(e.to) - Date.now()), d = Math.floor(ms / 864e5), hr = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, sec = Math.floor(ms / 1e3) % 60;
      return d ? `${d}d ${hr}h ${m}m` : hr ? `${hr}h ${m}m ${sec}s` : `${m}m ${sec}s`; };
    const clock = h("b", { class: "ev-clock" });
    function claim(c) {
      const n = C.evClaim(c.id); if (!n) return;
      const pd = c.dawn && G.mydawns.dawns.find(x => x.id === c.dawn);
      Music.sfx("slot", 3); save(); C.say(pd ? `${pd.name} joined your Dawn Force! Click as her from My Dawns` : `${c.name}: +${n} Shop Coupon${n > 1 ? "s" : ""}!`); key = ""; draw();
    }
    function coupon(c) {
      const owned = C.owns(c.id), can = C.canBuyLook(c.id);
      return h("div", { class: `sx-card ev-item ${owned ? "own" : can ? "can" : "cant"}${c.kind === "banner" ? " wide" : ""}` },
        h("button", { type: "button", class: "sx-hit", "aria-disabled": String(!can && !owned), "aria-label": owned ? `${c.name}, owned` : `${c.name}, ${c.coupons} Shop Coupons`, onclick: () => {
          if (owned) return C.say(c.kind === "gif" ? "It's already in your chat GIFs" : C.s.dawnos.won ? "You own this. Put it on in your Locker" : "You own this. You can put it on once you unlock the Locker");
          if (!C.buyLook(c.id)) return C.say(`You need ${c.coupons} Shop Coupons`);
          Music.sfx("slot", 3); C.say(`You got ${c.name}!`); lookChanged(c); key = ""; draw();
        } }, h("span", { class: "sx-art" }, itemArt(c)),
          h("span", { class: "sx-info" }, h("small", null, KIND1[c.kind] || ""), h("b", null, c.name),
            owned ? h("span", { class: "sx-own" }, "✓ Owned") : h("span", { class: "sx-price coupon" }, ticket(), String(c.coupons)))),
        c.kind === "music" ? playBtn(c, "sx-play") : "");
    }
    return [[wrap], () => {
      const e = C.evOn();
      if (!e) return;
      if ((t = (t + 1) % 4) === 0) clock.textContent = left(e);
      const d = C.evData(e.id), seen = e.challenges.filter(C.evCanSee);
      const k = [JSON.stringify(d.st), d.claimed.length, d.coupons, d.off, e.challenges.filter(c => C.evIsOpen(e, c)).length, C.s.look.owned.length, seen.length, C.s.dawnos.won].join("|");
      if (k === key) return;
      key = k; clock.textContent = left(e);
      const done = seen.filter(c => C.evClaimed(e, c)).length, ready = C.evReady(e), hidden = e.challenges.length - seen.length;
      const x = `${e.times}x`;
      const boosts = [["Dawns", true], ["David Dust", C.s.evolved || C.s.dawnos.won], ["Compound D", C.v2() || C.s.verse?.cd > 0 || C.s.verse?.stage > 0], ["XP", true]].filter(b => b[1]).map(([n]) => h("span", { class: "ev-boost" }, h("b", null, x), n));
      const hero = h("section", { class: "ev-hero" },
        h("div", { class: "ev-sky", "aria-hidden": "true" }, ...[0, 1, 2, 3, 4].map(i => h("i", { class: "ev-fw f" + i }))),
        h("div", { class: "ev-htext" }, h("span", { class: "ev-kicker" }, "Limited-Time Event"), h("h2", null, e.name), h("p", null, plain(e.blurb)),
          h("div", { class: "ev-boosts" }, ...boosts)),
        h("div", { class: "ev-ends" }, h("small", null, "Ends In"), clock, h("span", null, plain(new Date(e.to).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })))));
      const wallet = h("section", { class: "ev-wallet" },
        h("div", { class: "ev-coupons" }, h("span", { class: "ev-tk" }, ticket()), h("div", null, h("b", null, String(d.coupons)), h("small", null, `Shop Coupon${d.coupons === 1 ? "" : "s"}`))),
        h("div", { class: "ev-wtext" }, h("b", null, plain(`${done} of ${seen.length} challenges claimed`)), h("span", { class: "lx-bar" }, h("i", { style: `width:${seen.length ? done / seen.length * 100 : 0}%` })),
          h("small", null, plain("Earn coupons from challenges. Spend them in the Coupon Shop or on a Store discount before the event ends."))),
        ready ? h("span", { class: "ev-ready" }, plain(`${ready} ready to claim`)) : "");
      // the challenges, by part of the game
      const areas = [...new Set(seen.map(c => c.area))];
      const row = c => {
        const goal = C.evGoal(e, c), p = C.evProg(e, c), got = C.evClaimed(e, c), ok = C.evDone(e, c), pd = c.dawn && G.mydawns.dawns.find(x => x.id === c.dawn);
        if (!c.final && !C.evIsOpen(e, c)) {   // opens later in the event
          const at = new Date(C.evOpensAt(e, c));
          return h("div", { class: "ev-ch locked" }, h("div", { class: "ev-chtext" }, h("b", null, c.name), h("span", null, plain(c.desc))),
            h("span", { class: "ev-rw" }, ticket(), `${c.coupons}`),
            h("span", { class: "ev-opens" }, h("small", null, "Opens"), h("b", null, at.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" }))));
        }
        return h("div", { class: "ev-ch" + (got ? " got" : ok ? " ready" : "") + (pd ? " final" : "") },
          pd ? h("span", { class: "ev-prize" }, photo(pd)) : "",
          h("div", { class: "ev-chtext" }, h("b", null, c.name), h("span", null, plain(c.desc)),
            h("div", { class: "ev-prog" }, h("span", { class: "lx-bar" }, h("i", { style: `width:${goal ? p / goal * 100 : 0}%` })), h("small", null, c.daily ? plain(`${p} / ${goal} days`) : c.stat === "time" ? plain(`${Math.floor(p / 60)} / ${goal / 60} min`) : `${p.toLocaleString("en-US")} / ${goal.toLocaleString("en-US")}`))),
          pd ? h("span", { class: "ev-rw dawn" }, pd.name) : h("span", { class: "ev-rw" }, ticket(), `${c.coupons}`),
          got ? h("span", { class: "ev-claimed" }, "✓ Claimed") : h("button", { type: "button", class: "ev-claim", disabled: !ok, onclick: () => claim(c) }, ok ? "Claim" : "In Progress"));
      };
      const chal = h("section", { class: "ev-sec" }, h("h3", null, "Challenges", h("small", null, plain(hidden ? `${hidden} more show up as you unlock more of the game` : "Every challenge is open to you"))),
        h("div", { class: "ev-areas" }, ...areas.map(a => h("div", { class: "ev-area" }, h("h4", null, a), ...seen.filter(c => c.area === a).map(row)))));
      const items = COSMETICS.list.filter(c => c.season === e.id && c.coupons).sort((a, b) => a.coupons - b.coupons);
      const shop = h("section", { class: "ev-sec" }, h("h3", null, "Coupon Shop", h("small", null, plain(C.s.dawnos.won ? "Only here, only during the event" : "Only during the event. You can wear them once you unlock the Locker"))),
        h("div", { class: "sx-grid" }, ...items.map(coupon)),
        C.s.dawnos.won ? h("button", { type: "button", class: "ev-more", onclick: () => { storeStart = "seasonal"; goTo("store"); } }, "More New Dawnyears Items in the Seasonal Store →") : "");
      wrap.replaceChildren(hero, wallet, offBox(() => { key = ""; }), chal, shop);
    }];
  }
  /* THE LOCKER: on the left, how you look right now (Dawn with your border, style and background, your leaderboard banner with your name,
     and the rest of your gear), how much of the collection you have, and one row per slot; on the right, what you own for that slot. */
  function lockerView() {
    const side = h("aside", { class: "lx-side" }), main = h("div", { class: "lx-main" }), wrap = h("div", { class: "lx" }, side, main);
    let kind = "all", key = "";
    const slots = KINDS.filter(([k]) => k !== "gif" && k !== "skin");
    const worn = k2 => COSMETICS.get(C.s.look.equip[k2]) || COSMETICS.get(C.plainLook(k2));
    function card(c) {
      const gif = c.kind === "gif", on = !gif && C.s.look.equip[c.kind] === c.id, plainOne = c.id === C.plainLook(c.kind);
      return h("div", { class: `lx-card${on ? " on" : ""}${c.kind === "banner" ? " wide" : ""}${gif ? " gif" : ""}` },
        h("button", { type: "button", class: "lx-hit", "aria-pressed": gif ? null : String(on), "aria-label": `${c.name}${gif ? ", in your chat" : on ? ", equipped" : ""}`,
          title: gif ? "Send it from the chat" : on ? (plainOne ? "Equipped" : "Tap to take it off") : "Tap to put it on",
          onclick: () => { if (gif || (on && plainOne)) return; if (on) C.unequip(c.kind); else C.equip(c.id); lookChanged(c); } },
          h("span", { class: "lx-art" }, itemArt(c)),
          h("span", { class: "lx-info" }, h("b", null, c.name),
            gif ? h("span", { class: "lx-st chat" }, "In Your Chat")
              : on ? h("span", { class: "lx-st on" }, h("span", { class: "lx-yes" }, "✓ Equipped"), plainOne ? "" : h("span", { class: "lx-off" }, "Take Off"))
              : h("span", { class: "lx-st" }, "Equip"))),
        c.kind === "music" ? playBtn(c, "sx-play") : "");
    }
    return [[wrap], () => {
      const k = [kind, C.s.look.owned.length, JSON.stringify(C.s.look.equip), C.displayDawn().id].join("|");
      if (k === key) return;
      key = k;
      const mine = COSMETICS.list.filter(c => (c.free || C.owns(c.id)) && c.kind !== "skin");
      if (kind !== "all" && !mine.some(c => c.kind === kind)) kind = "all";
      const sellable = COSMETICS.list.filter(c => !c.free && !c.gift && c.kind !== "skin" && (C.lookOpen(c) || C.owns(c.id)));
      const got = sellable.filter(c => C.owns(c.id)).length, pct = sellable.length ? got / sellable.length : 0;
      const d = C.displayDawn(), bn = worn("banner"), cur = worn("cursor"), fx = worn("fx"), mus = worn("music");
      // the preview: Dawn on your background, with your border and color style
      const preview = h("div", { class: "lx-prev" },
        h("span", { class: "rart bgart lx-bg", "data-bg": worn("bg")?.id || "bg-none" },
          h("span", { class: `lx-pic clicker ${worn("style")?.id || ""} ${worn("border")?.id || ""}` }, photo({ image: d.image || G.multiverse.image, name: d.name }))),
        h("div", { class: "lx-bnrow" }, banner(myBanner()), h("b", { class: "lx-bnname" }, raw(me.name || "You")), h("small", null, bn && bn.id !== "banner-none" ? bn.name : "No Banner")),
        h("div", { class: "lx-gear" }, [[cur, "Cursor"], [fx, "Effect"], [mus, "Music"]].map(([c, label]) => h("span", null, h("small", null, label), h("b", null, c?.name || "None")))));
      const slotBtn = (k2, label, c) => h("button", { type: "button", class: "lx-slot" + (kind === k2 ? " on" : ""), "aria-pressed": String(kind === k2), onclick: () => { kind = kind === k2 ? "all" : k2; key = ""; draw(); } },
        c ? h("span", { class: "lx-sart" }, itemArt(c)) : h("span", { class: "lx-sart all" }, icon("grid")),
        h("span", { class: "lx-stext" }, h("small", null, label.replace("Leaderboard ", "")), h("b", null, c ? c.name : `${mine.length} items`)),
        h("i", { class: "lx-n" }, String(mine.filter(x => k2 === "all" || x.kind === k2).length)));
      side.replaceChildren(h("h3", { class: "lx-title" }, "Your Look"), preview,
        h("div", { class: "lx-coll" }, h("div", null, h("b", null, "Collection"), h("span", null, `${got} of ${sellable.length}`)), h("span", { class: "lx-bar" }, h("i", { style: `width:${(pct * 100).toFixed(1)}%` }))),
        h("div", { role: "group", class: "lx-slots", "aria-label": "Slots" }, slotBtn("all", "Everything", null), ...slots.filter(([k2]) => mine.some(c => c.kind === k2)).map(([k2, label]) => slotBtn(k2, label, worn(k2))),
          mine.some(c => c.kind === "gif") ? slotBtn("gif", "Chat GIFs", null) : ""));
      const shown = mine.filter(c => kind === "all" || c.kind === kind);
      const label = kind === "all" ? "Locker" : (KINDS.find(([k2]) => k2 === kind)?.[1] || "Locker");
      main.replaceChildren(h("div", { class: "sx-head" }, h("div", null, h("h2", null, label), h("small", null, plain(kind === "gif" ? "Send these from Global Chat" : "Tap an item to put it on, tap again to take it off")))),
        ...KINDS.map(([k2, l2]) => shown.some(c => c.kind === k2) ? h("section", { class: "sx-sec" }, kind === "all" ? h("h3", null, l2) : "", h("div", { class: "sx-grid lx-grid" }, ...shown.filter(c => c.kind === k2).map(card))) : null).filter(Boolean),
        got ? "" : h("p", { class: "sx-empty" }, plain("You haven't bought anything yet. Find things to wear in the Store.")));
    }];
  }

  function farmView() {
    /* THE AURA FARM: at the top, how many auras are farming or ready; then "Your Dawns", a strip of round Dawn chips; then each aura
       as a card: its aura GIF in a round portal (a ring around it shows the time left), its name, its boost and its state.
       Drag a Dawn from the strip onto a ready aura (mouse or finger), or tap a Dawn, then tap an aura. */
    const F = D.farm, title = h("h2"), sub = h("p", { class: "af-sub" }), stats = h("div", { class: "af-stats" }), tray = h("div", { class: "af-tray" }), hint = h("p", { class: "af-hint" });
    let picked = null, drag = null, trayKey = null;
    const zones = D.auras.map((au, i) => {
      const glow = h("img", { class: "af-glow", alt: "", src: au.aura, draggable: "false" });
      const zap = au.sparks ? h("img", { class: "af-glow af-zap", alt: "", src: au.sparks, draggable: "false" }) : null;
      const core = h("span", { class: "af-core" }), price = h("span", { class: "af-price" }), ring = h("span", { class: "af-ring" });
      const zone = h("button", { class: "fzone af-portal", onclick: () => { if (picked) place(i, picked); } }, ring, glow, core, zap);
      zone.dataset.aura = i;
      const name = h("b", { class: "af-name" }), boost = h("span", { class: "af-boost" }), state = h("span", { class: "af-state" }), lvl = h("small", { class: "af-lvl" });
      const card = h("li", { class: "af-card" }, h("div", { class: "af-top" }, state), zone, price, name, boost);
      card.style.setProperty("--c", au.color);
      return { i, au, zone, core, price, name, boost, state, ring, lvl, key: null, el: card };
    });
    function place(i, a) {
      if (C.canFarm(i, a) && !warnedSpend && C.farmCost(i, a) >= C.s.points * 0.1) return careful(C.farmCost(i, a), () => { if (C.farm(i, a)) { picked = null; save(); draw(); } });
      if (C.farm(i, a)) { picked = null; save(); draw(); Music.sfx("chip"); return; }
      const st = C.farmState(i), busy = C.farmSlot(a);
      C.say(st === "locked" ? `${D.auras[i].name} hasn't opened yet` : st !== "ready" ? `${D.auras[i].name} isn't ready yet`
        : busy >= 0 ? `${a.form}s are already in ${D.auras[busy].name}` : `You need ${fmt(C.farmCost(i, a))} ${G.currency}`);
    }
    // dragging: a copy of the Dawn's picture follows the pointer; letting go over an aura places it
    const zoneAt = (x, y) => document.elementFromPoint(x, y)?.closest(".fzone");
    function startDrag(e, a, chip) {
      if (e.button > 0) return;
      drag = { a, chip, x: e.clientX, y: e.clientY, moved: false, ghost: null, over: null };
      chip.setPointerCapture(e.pointerId);
    }
    function moveDrag(e) {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      if (!drag.moved) {
        drag.moved = true; picked = drag.a;
        drag.ghost = h("span", { class: "fghost" }, photo(formOf(drag.a)));
        document.body.append(drag.ghost); document.body.classList.add("dragging");
        draw();
      }
      drag.ghost.style.transform = `translate(${e.clientX - 32}px, ${e.clientY - 32}px)`;
      const z = zoneAt(e.clientX, e.clientY);
      if (z !== drag.over) { drag.over?.classList.remove("over"); drag.over = z; z?.classList.add("over"); }
    }
    function endDrag(e) {
      if (!drag) return;
      const d = drag; drag = null;
      d.ghost?.remove(); d.over?.classList.remove("over"); document.body.classList.remove("dragging");
      if (d.moved) { const z = zoneAt(e.clientX, e.clientY); picked = null; if (z) place(+z.dataset.aura, d.a); }
      else picked = picked === d.a ? null : d.a;      // a tap picks the Dawn (tap again to put it back)
      trayKey = null; draw();
    }
    function cancelDrag() { if (drag) { drag.ghost?.remove(); drag.over?.classList.remove("over"); document.body.classList.remove("dragging"); drag = null; } }

    return [[title, sub, stats, h("div", { class: "af-traybox" }, h("div", { class: "af-trayhead" }, h("h3", null, "Your Dawns"), hint), tray), h("ul", { class: "af-grid" }, zones.map(z => z.el))], () => {
      set(title, F.name);
      setPlain(sub, `Put a Dawn from your ${D.armyName} in an aura: every Dawn of that kind is boosted for ${F.seconds / 60} minutes, then the aura regenerates for ${F.rest / 60} minute.`);
      const owned = G.army.servants.filter(a => C.lv(a.id) > 0);
      const shown = G.army.servants.filter(a => C.lv(a.id) > 0 || C.canServe(a)).sort((a, b) => (C.lv(b.id) > 0) - (C.lv(a.id) > 0));   // every Dawn you've passed, recruited ones first; the rest are dimmed
      if (picked && (!C.lv(picked.id) || C.farmSlot(picked) >= 0)) picked = null;
      // the numbers
      const states = D.auras.map((_, i) => C.farmState(i)), open = states.filter(x => x !== "locked").length;
      const rests = C.s.farm.filter((f, i) => states[i] === "resting").map(f => f.rest);
      stats.replaceChildren(
        h("div", null, h("b", { class: "farming" }, `${states.filter(x => x === "farming").length}`), h("small", null, "Farming")),
        h("div", null, h("b", { class: "ready" }, `${states.filter(x => x === "ready").length}`), h("small", null, "Ready")),
        h("div", null, h("b", null, rests.length ? clock(Math.min(...rests)) : "—"), h("small", null, "Next Ready")),
        h("div", null, h("b", null, `${open} / ${D.auras.length}`), h("small", null, "Auras Open")));
      setPlain(hint, !owned.length ? `Recruit Dawns in the ${D.armyName} first.` : drag?.moved ? `Drop the ${drag.a.form}s on a ready aura.` : picked ? `Now tap a ready aura for the ${picked.form}s (or tap her again to cancel).` : "Drag a Dawn onto a ready aura, or tap a Dawn, then an aura.");
      // the strip of Dawns
      const tk = shown.map(a => a.id + C.lv(a.id) + "/" + C.farmSlot(a)).join() + "|" + picked?.id;
      if (tk !== trayKey && !drag) {
        trayKey = tk;
        tray.replaceChildren(...shown.map(a => {
          const busy = C.farmSlot(a), none = !C.lv(a.id);
          const chip = h("button", { type: "button", class: `af-chip${busy >= 0 ? " busy" : ""}${none ? " none" : ""}${picked === a ? " picked" : ""}`, "aria-pressed": String(picked === a), "aria-disabled": String(busy >= 0 || none),
            title: none ? `Recruit ${a.form} in the ${D.armyName}` : busy >= 0 ? `In ${D.auras[busy].name}` : `${fmt(C.lv(a.id))} ${a.form}s` },
            h("span", { class: "af-cpic" }, photo(formOf(a)), busy >= 0 ? h("img", { class: "af-cglow", alt: "", src: D.auras[busy].aura, draggable: "false" }) : ""),
            h("b", null, a.form), h("small", null, plain(none ? "Recruit first" : busy >= 0 ? D.auras[busy].name : `x${fmt(C.lv(a.id))}`)));
          if (none) chip.onclick = () => { C.say(`Recruit ${a.form} in the ${D.armyName} first`); open("army"); };
          else if (busy >= 0) chip.onclick = () => C.say(`${a.form}s are already in ${D.auras[busy].name}`);
          else {
            chip.onpointerdown = e => startDrag(e, a, chip);
            chip.onpointermove = moveDrag; chip.onpointerup = endDrag; chip.onpointercancel = cancelDrag;
            chip.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); picked = picked === a ? null : a; trayKey = null; draw(); } };
          }
          return chip;
        }));
      }
      // the auras
      const holding = picked;
      for (const z of zones) {
        const { i, au } = z, st = states[i], f = C.s.farm[i], known = C.s.best >= au.level;
        const key = st + "|" + (st === "farming" ? f.who : "");
        if (z.key !== key) {
          z.key = key; z.el.className = "af-card " + st;
          z.core.replaceChildren(st === "locked" ? icon("lock") : st === "farming" ? photo(formOf(servant(f.who))) : h("span", { class: "af-plus" }, st === "ready" ? "+" : ""));
          z.zone.setAttribute("aria-label", st === "ready" ? `Put the picked Dawn in ${au.name}` : au.name);
        }
        const can = holding && C.canFarm(i, holding);
        z.el.classList.toggle("can", !!can);
        z.el.classList.toggle("cant", !!holding && !can);
        const fill = st === "farming" ? f.left / F.seconds : st === "resting" ? 1 - f.rest / F.rest : st === "ready" ? 1 : 0;
        z.ring.style.setProperty("--p", (fill * 100).toFixed(2));
        setPlain(z.state, { locked: "Locked", farming: `${clock(f.left)} left`, resting: `Ready in ${clock(f.rest)}`, ready: "Ready" }[st]);
        set(z.name, st === "locked" && !known ? "???" : au.name);
        setPlain(z.boost, st === "farming" ? `${servant(f.who).form}s · x${fmt(au.boost * C.ab("farm"))} ${G.currency} and ${C.s.dawnos.won ? G.compound.name : D.dust.name}`
          : st === "locked" ? `Opens after Dawn goes beyond ${known ? au.name : "???"}` : `x${fmt(au.boost * C.ab("farm"))} ${G.currency} and ${C.s.dawnos.won ? G.compound.name : D.dust.name}`);
        set(z.price, st === "ready" ? (holding ? (C.farmSlot(holding) >= 0 ? "In use" : `Costs ${fmt(C.farmCost(i, holding))}`) : "Drop a Dawn here") : "");
        z.price.hidden = st !== "ready";
      }
    }];
  }

  /* ---------- MY DAWNS (after Dawnos, replaces Boosts) ----------
     Every Dawn you've collected levels up with My Dawns XP and has an ability that grows with her level.
     The one you equip is the Dawn you click, and she gets the XP from your clicks. */
  const MDS = G.mydawns;
  const pct = k => `${Math.round(k * 100)}%`;
  const dur = secs => secs < 90 ? `${Math.max(1, Math.round(secs))} seconds` : secs < 5400 ? `${Math.round(secs / 60)} minutes` : `${(secs / 3600).toFixed(1)} hours`;
  function abilityText(x, lvl) {
    const k = x.per * C.effLv(lvl) * (C.boostedDawn(x) ? G.mydawns.boosted : 1) * C.chargeLv(x);   // (Verse 2: held back, unless overcharged)   // (high levels count less; Compound D boosts the Dawn who beat Soldier Dawn)
    return { click: `Dawns per click +${pct(k)}`, helpers: `Helpers +${pct(k)}`, force: `${D.armyName} earns +${pct(k)}`, xp: `XP and Dawn Level XP +${pct(k)}`,
      cd: `${G.compound.name} +${pct(k)}`, dust: `${D.dust.name} +${pct(k)}`, all: `Everything earns +${pct(k)}`, stage: `Phase Ups ${pct(1 - 1 / (1 + k))} cheaper`,
      syringe: `The syringe fills +${pct(k)} faster`, lucky: `${G.lucky.name} shows up +${pct(k)} more`, luckyPower: `${G.lucky.name}'s boosts +${pct(k)}`,
      farm: `Auras +${pct(k)} stronger`, farmCost: `Auras ${pct(Math.min(.75, k))} cheaper`,
      farmTime: `Auras last +${pct(k)} longer`, collectCost: `Collectors ${pct(Math.min(.6, k))} cheaper` }[x.ability];
  }
  /* ---------- THE DAWN FORCE after Dawnos: recruiting, collectors, and every Dawn's level ----------
     Every Dawn you've collected has a level and an ability; she levels up by herself as she gets XP.
     The one you equip is the Dawn you click, and only she gets XP from your clicks. */
  /* ---------- THE DAWN FORCE (after Dawnos) ----------
     At the top, your loadout: the Dawn you're clicking as (her level, ability and XP) and the Dawn you're displayed as (a gift Dawn,
     or the same one), with the Force's numbers under them. Then tabs: Servants (Dawns you can recruit into the Force), My Dawns
     (your other Dawns), The Dawnhogs (Verse 2, Stage 2: they go to the Resistance Force) and Gifts (gift Dawns, only for show).
     Each Dawn is a tile. */
  let forceTab = "servants";
  function forceView() {
    const title = h("h2"), sub = h("p", { class: "tabsub" }), load = h("div", { class: "df-load" }), nums = h("div", { class: "df-nums" });
    const tabs = h("div", { class: "df-tabs", role: "tablist", "aria-label": `${D.armyName} sections` }), grid = h("ul", { class: "df-grid" }), info = h("p", { class: "df-info" });
    const phaseBox = h("section", { class: "df-phasebox" });   // the current phase's Dawn, always at the top
    let key = "";
    const servantOf = x => G.army.servants.find(a => a.form === x.name && C.clearedAt(a.form) < Infinity);
    const redraw = () => { key = ""; draw(); };
    const equip = x => { C.equipDawn(x.id); save(); shown = -2; redraw(); C.say(`Clicking as ${x.name}`); };
    const tile = (cls, pic, ...rest) => h("li", { class: "df-tile " + cls }, h("div", { class: "df-pic" }, photo(pic)), ...rest);
    const pill = (cls, text) => h("span", { class: "df-pill " + cls }, plain(text));
    // a Dawn of yours: her level, ability and XP; if she can serve in the Force, how many there are and the buttons to recruit and make collectors
    function dawnTile(x) {
      const a = servantOf(x), lvl = C.mineLv(x.id), need = C.mineNeed(x.id), xp = C.s.mine.xp[x.id], on = C.shownDawn().id === x.id, phase = C.stageDawn()?.id === x.id;
      const e = a && C.lv(a.id) ? C.kindEarns(a) : null, fs = a ? C.farmSlot(a) : -1, xps = e ? C.mineRate(a, e) : 0, boosted = C.boostedDawn(x);
      const tags = [phase ? pill("phase", "This Phase") : "", boosted ? pill("serum", G.compound.name) : "", C.v2() && C.charged(x) ? pill("power", `Powered ${Math.round(C.chargeLv(x) * 100)}%`) : "",
        fs >= 0 ? pill("farm", D.auras[fs].name) : ""].filter(Boolean);
      const body = h("div", { class: "df-body" },
        h("div", { class: "df-head" }, h("b", null, x.name), h("span", { class: "df-lv" }, `Lv ${lvl}`)),
        tags.length ? h("div", { class: "df-tags" }, ...tags) : "",
        h("p", { class: "df-ab" }, plain(abilityText(x, Math.max(1, lvl)) + (lvl ? "" : " at Lv 1"))),
        h("div", { class: "df-xp", title: `${fmt(Math.floor(xp))} / ${fmt(need)} XP` }, h("i", { style: `width:${Math.min(100, xp / need * 100)}%` })),
        h("small", { class: "df-xpt" }, plain(`${fmt(Math.floor(xp))} / ${fmt(need)} XP${on ? ` · +${G.mydawns.clickXp} a click` : ""}${xps ? ` · +${xps < 1 ? xps.toFixed(2) : xps.toFixed(1)}/s` : ""}`)));
      const acts = h("div", { class: "df-acts" });
      if (a) {
        const n = C.dist(a), free = C.lv(a.id) - n, okR = C.canBuy(a), okC = C.canPromote(a);
        const each = a.perSecond * C.rate.all * C.farmBoost(a) * G.dawnverse.forceTimes * C.ab("force");
        body.append(h("div", { class: "df-stat" }, h("span", null, h("b", null, fmt(C.lv(a.id))), plain(" in the Force")), h("span", null, h("b", null, fmt(each)), plain("/s each"))));
        if (a.distributor && n) body.append(h("div", { class: "df-stat blue" }, h("span", null, h("b", null, fmt(n)), plain(` ${distWord()}${n === 1 ? "" : "s"}`)), h("span", null, h("b", null, fmt(a.dust * C.farmBoost(a) * C.ab("cd"))), plain(` ${G.compound.name}/s each`))));
        acts.append(h("button", { type: "button", class: "df-buy" + (okR ? " ok" : ""), "aria-disabled": String(!okR), onclick: () => purchase(a) }, h("small", null, "Recruit"), h("b", null, fmt(C.costOf(a)))));
        if (a.distributor) acts.append(h("button", { type: "button", class: "df-buy blue" + (okC ? " ok" : ""), "aria-disabled": String(!okC), onclick: () => careful(C.distCost(a), () => { if (C.promote(a)) { redraw(); save(); } }) },
          h("small", null, free ? `Make ${distWord()}` : C.lv(a.id) ? `All ${distWord()}s` : "Recruit First"), h("b", null, free ? fmt(C.distCost(a)) : "—")));
      }
      acts.append(h("button", { type: "button", class: "df-equip" + (on ? " on" : ""), "aria-pressed": String(on), onclick: () => on ? null : equip(x) }, on ? "✓ Clicking" : "Click as Her"));
      const t = tile("dawn" + (on ? " on" : "") + (boosted ? " serumcard" : ""), { image: x.image, name: x.name }, body, acts);
      if (boosted) t.prepend(cardSerum());
      return t;
    }
    // a Dawnhog: recruit her, then add her to the Resistance Force
    function hogTile(a) {
      const n = C.lv(a.id), inRes = C.resOf(a), free = n - inRes, ok = C.canBuy(a);
      const add = () => { const got = C.setResist(a.id, n); save(); redraw(); if (got > inRes) { Music.sfx("chip"); C.say(`${plural(got - inRes, a.form)} joined the Resistance Force`); } };
      return tile("hog", formOf(a),
        h("div", { class: "df-body" }, h("div", { class: "df-head" }, h("b", null, a.form), h("span", { class: "df-lv hog" }, `+${a.resist} each`)),
          h("p", { class: "df-ab" }, plain(`Each one in the Resistance Force slows ${EGG.name} down.`)),
          h("div", { class: "df-stat" }, h("span", null, h("b", null, fmt(n)), plain(" recruited")), h("span", null, h("b", null, fmt(inRes)), plain(" in the Resistance"))),
          h("div", { class: "df-stat" }, h("span", null, h("b", null, fmt(a.perSecond * C.rate.all * G.dawnverse.forceTimes * C.ab("force"))), plain("/s each outside it")))),
        h("div", { class: "df-acts" },
          h("button", { type: "button", class: "df-buy" + (ok ? " ok" : ""), "aria-disabled": String(!ok), onclick: () => purchase(a) }, h("small", null, "Recruit"), h("b", null, fmt(C.costOf(a)))),
          h("button", { type: "button", class: "df-buy blue" + (free > 0 ? " ok" : ""), "aria-disabled": String(!(free > 0)), onclick: () => free > 0 ? add() : C.say(n ? `All your ${a.form}s are in the Resistance Force` : `Recruit a ${a.form} first`) },
            h("small", null, "Resistance"), h("b", null, free > 0 ? `Add ${fmt(free)}` : n ? "All In" : "—"))));
    }
    // a gift Dawn: display her as your Dawn while you click as any Dawn
    function giftTile(x) {
      const on = C.displayDawn().id === x.id;
      return tile("gift" + (on ? " on" : ""), { image: x.image, name: x.name },
        h("div", { class: "df-body" }, h("div", { class: "df-head" }, h("b", null, x.name), h("span", { class: "df-lv gift" }, "Gift")),
          h("p", { class: "df-ab" }, plain(on ? `Displayed as your Dawn on the clicker and your profile. You're still clicking as ${C.shownDawn().name}.` : "A one-of-a-kind gift from the developer. Display her as your Dawn."))),
        h("div", { class: "df-acts" }, h("button", { type: "button", class: "df-equip gift" + (on ? " on" : ""), "aria-pressed": String(on),
          onclick: () => { C.displayGift(on ? "" : x.id); save(); shown = -2; redraw(); profileSoon(); C.say(on ? `${x.name} isn't displayed anymore` : `${x.name} is displayed as your Dawn`); } }, on ? "✓ Displayed" : "Display Her")));
    }
    return [[title, sub, load, nums, phaseBox, tabs, info, grid], () => {
      set(title, D.armyName);
      const size = C.armySize(), me = C.shownDawn(), disp = C.displayDawn(), sd = C.stageDawn();
      const gifts = G.mydawns.dawns.filter(x => x.gift && C.mineHas(x));
      const mine = G.mydawns.dawns.filter(x => C.mineHas(x) && !x.gift);
      const servants = mine.filter(x => servantOf(x) && x !== sd), others = mine.filter(x => !servantOf(x) && x !== sd);
      const hogs = C.hogsStage() ? HOGS.filter(a => C.canServe(a) || C.lv(a.id)) : [];
      const T = [["servants", "Servants", servants.length], ["mine", "My Dawns", others.length], ...(hogs.length ? [["hogs", "The Dawnhogs", hogs.length]] : []), ...(gifts.length ? [["gifts", "Gifts", gifts.length]] : [])];
      if (!T.some(([k]) => k === forceTab)) forceTab = "servants";
      const k = [forceTab, me.id, disp.id, sd?.id, size, C.v2() && C.s.v2.stage, JSON.stringify(C.s.v2?.res || {}), Math.floor(Math.log10(1 + C.rate.army) * 5), Math.floor(Math.log10(1 + C.s.points) * 4),
        G.mydawns.dawns.map(x => [C.mineHas(x), C.mineLv(x.id), Math.floor(C.s.mine.xp[x.id] / C.mineNeed(x.id) * 25), C.v2() && C.charged(x)].join()).join("|"),
        G.army.servants.map(a => [C.lv(a.id), C.dist(a), C.canBuy(a), C.canPromote(a), C.farmSlot(a)].join()).join()].join("#");
      if (k === key) return;
      key = k;
      setPlain(sub, C.crafting() ? `Recruit your Dawns to earn for you, and make ${DCR.miner}s: they bring in ${G.compound.name} or dig in the Dawn Mine.` : `Recruit your Dawns to earn for you, and make ${distWord()}s to bring in ${G.compound.name}.`);
      // the loadout: who you click as, and who you're displayed as
      const back = C.v2() && !me.v2 ? h("button", { type: "button", class: "df-mini", onclick: () => { C.equipDawn("v2-"); save(); shown = -2; redraw(); C.say(`Clicking as ${C.shownDawn().name}`); } }, `Back to ${sd.name}`) : "";
      const slot = (label, x, extra, ...more) => h("div", { class: "df-slot" }, h("div", { class: "df-spic" }, photo({ image: x.image, name: x.name })),
        h("div", { class: "df-sinfo" }, h("small", null, label), h("b", null, x.name), extra ? h("span", null, plain(extra)) : "", ...more));
      load.replaceChildren(
        slot("Clicking As", me, me.v2 ? "This phase's Dawn" : `Lv ${C.mineLv(me.id)} · ${abilityText(me, Math.max(1, C.mineLv(me.id)))}`, back),
        ...(disp.gift ? [slot("Displayed As", disp, "A gift Dawn: on the clicker and your profile")] : []));   // (only with a gift Dawn displayed)
      load.classList.toggle("one", !disp.gift);
      // the current phase's Dawn, at the top
      const phaseOk = sd && (sd.v2 || C.mineHas(sd));
      phaseBox.hidden = !phaseOk;
      if (phaseOk) phaseBox.replaceChildren(h("h3", { class: "fsec" }, plain(`This Phase's Dawn: ${sd.name}`)), h("ul", { class: "df-grid" }, sd.v2 ? phaseTile(sd) : dawnTile(sd)));
      load.classList.toggle("serumcard", C.boostedDawn(me));
      const resist = C.hogsStage() && !C.s.v2.egg.won ? C.resistance() : null;
      nums.replaceChildren(
        h("div", null, h("b", null, fmt(size)), h("small", null, "Dawn Servants")),
        h("div", null, h("b", { class: "blue" }, fmt(G.army.servants.reduce((t, a) => t + C.dist(a), 0))), h("small", null, `${distWord()}s`)),
        h("div", null, h("b", { class: "gold" }, fmt(C.rate.army)), h("small", null, "Earned per Second")),
        ...(resist != null ? [h("div", null, h("b", { class: "pink" }, fmt(resist)), h("small", null, "Resistance Strength"))] : []));
      tabs.replaceChildren(...T.map(([id, label, n]) => h("button", { type: "button", role: "tab", class: "df-tab" + (id === forceTab ? " on" : ""), "aria-selected": String(id === forceTab),
        onclick: () => { forceTab = id; redraw(); } }, plain(label), h("span", null, String(n)))));
      setPlain(info, forceTab === "servants" ? "Recruit Dawn Servants to earn Dawns for you. Each Dawn levels up from her part in your progress."
        : forceTab === "mine" ? "Your Dawns that don't serve in the Force. Click as any of them: the one you click as earns XP from your clicks."
        : forceTab === "hogs" ? `Recruit Dawnhogs, then add them to the Resistance Force to slow ${EGG.name} down. They don't earn while they're in it.`
        : "Gift Dawns are only for show: display one as your Dawn while you click as any Dawn.");
      const list = forceTab === "servants" ? servants.map(dawnTile)
        : forceTab === "mine" ? others.map(dawnTile)
        : forceTab === "hogs" ? hogs.map(hogTile) : gifts.map(giftTile);
      grid.replaceChildren(...(list.length ? list : [h("li", { class: "df-empty" }, plain(forceTab === "servants" ? "No Dawn Servants yet." : "Nothing here yet."))]));
    }];
    // the phase's own Dawn in Verse 2 (not one of your Dawns): click as her
    function phaseTile(x) {
      const on = C.shownDawn().id === x.id;
      return tile("dawn" + (on ? " on" : ""), { image: x.image, name: x.name }, h("div", { class: "df-body" }, h("div", { class: "df-head" }, h("b", null, x.name)), h("div", { class: "df-tags" }, pill("phase", "This Phase")),
        h("p", { class: "df-ab" }, plain("This phase's Dawn."))), h("div", { class: "df-acts" }, h("button", { type: "button", class: "df-equip" + (on ? " on" : ""), "aria-pressed": String(on), onclick: () => on ? null : (C.equipDawn("v2-"), save(), shown = -2, redraw(), C.say(`Clicking as ${x.name}`)) }, on ? "✓ Clicking" : "Click as Her")));
    }
  }

  /* ---------- COMPOUND D (after Dawnos, replaces David Balls) ----------
     The syringe fills with blue serum as collectors bring in Compound D (faster with every stage).
     Once it's full, Soldier Dawn is pissed off: inject a Dawnverse Dawn to face her. */
  const CDC = G.compound, SD = G.soldier;
  function compoundView() {
    const fightBtn = h("button", { type: "button", class: "stageup sdgo", onclick: () => startFight() }, `Fight ${SD.name}`);
    const head = h("div", { class: "storetop" }), syr = h("div", { class: "syringe", role: "img" }), serum = h("i", { class: "serum" }), info = h("p", { class: "syrinfo" }), list = h("div", { class: "lgrid tiles injects" });
    syr.append(h("span", { class: "plunger" }), h("span", { class: "barrel" }, serum, h("span", { class: "ticks" })), h("span", { class: "tip" }), h("span", { class: "needle" }));
    let key = "";
    const vcard = h("div", { class: "breakcard" });   // after Soldier Dawn: the way into Verse 2
    return [[vcard, head, syr, info, fightBtn, list], () => {
      drawBreak(vcard);
      const v = C.s.verse, full = C.syringeFull(), all = v.boosted.length >= VS.length, AG = CDC.again;
      const part = v.beaten ? (v.pending ? 1 : all ? 0 : v.syr / CDC.syringe) : v.injected ? 1 : v.syr / CDC.syringe;
      fightBtn.hidden = !C.canFight();
      syr.hidden = v.beaten && all;
      serum.style.width = part * 100 + "%";
      syr.classList.toggle("full", full || (v.beaten ? !!v.pending : !!v.injected));
      syr.setAttribute("aria-label", `Syringe ${Math.floor(part * 100)}% full of ${CDC.name}`);
      const k = [v.stage, !!v.injected, full, Math.floor(Math.log10(1 + v.cd) * 10), v.cap, v.boosted.join(), v.pending].join();
      setPlain(info, v.beaten ? (v.pending ? `${v.pending} is being injected, and ${SD.name} is waiting for you! Beat her to finish the injection. If you lose, the injection is lost.`
          : all ? `Every Dawnverse Dawn is boosted by ${CDC.name}. Collectors bring in ${fmt(C.cdRate())} a second.`
          : full ? `The syringe is full again! Pick a Dawn to inject. There's a ${Math.round(C.madChance() * 100)}% chance ${SD.name} gets mad and comes for you.`
          : `${Math.floor(part * 100)}% full · collectors bring in ${fmt(C.cdRate())} ${CDC.name} a second`)
        : v.injected ? `${v.injected} has been injected. ${SD.name} is waiting for you! If you lose, you lose all your ${CDC.name} and half your collectors.`
        : full ? `The syringe is full! Pick a Dawn to inject. You have ${fmt(Math.floor(v.cd))} ${CDC.name}.`
        : `${Math.floor(part * 100)}% full`);
      if (k === key) return;
      key = k;
      head.replaceChildren(h("div", { class: "shophead" }, h("h2", null, CDC.name), h("small", { class: "lcount cdcount" }, plain(`${fmt(Math.floor(v.cd))} ${CDC.name}`))),
        ...(v.beaten ? [
          h("ul", { class: "cdperks" },
            h("li", null, plain(`Inject more Dawns to boost them forever`)),
            h("li", null, plain(`Ability x${G.mydawns.boosted} stronger`)),
            h("li", null, plain(`Her kind in the ${D.armyName} earns x${AG.force} (Dawns and ${CDC.name})`)),
            h("li", null, plain(`x${AG.xp} Dawn Level XP`)),
            h("li", null, plain(`Each injection takes longer to fill and costs more ${CDC.name}`)),
            h("li", null, plain(`${SD.name} gets more likely to get mad. If she does, beat her to finish the injection`))),
          h("p", { class: "cdwarn" }, plain("Boost your Dawns while you can! Once you Verse-Up, Compound D starts over."))]
        : [h("p", { class: "storeintro" }, plain(`Your collectors search for ${CDC.name}, the blue serum. It multiplies your XP and makes ${G.lucky.name} show up more often. When the syringe is full, ${SD.name} gets angry.`))]));
      list.hidden = v.beaten ? !full || !!v.pending || all : !full || !!v.injected;
      if (list.hidden) return list.replaceChildren();
      list.replaceChildren(h("h3", { class: "injhead" }, v.beaten ? `Inject Another Dawn · ${Math.round(C.madChance() * 100)}% chance ${SD.name} gets mad` : "Inject a Dawn"), ...VS.map((st, i) => {
        if (v.boosted.includes(st.name)) return h("div", { class: "tile mine serumcard" }, cardSerum(), h("span", { class: "rart" }, photo({ image: st.image, name: st.name })), h("span", { class: "strip" }, h("b", null, st.name), h("span", { class: "lstate" }, "Boosted")));
        const reached = i <= v.stage, capped = v.cap >= 0 && i > v.cap, cost = C.injectCost(i), can = C.canInject(i);
        if (!reached) return h("div", { class: "tile mine locked" }, h("span", { class: "rart" }, icon("lock")), h("span", { class: "strip" }, h("b", null, "???"), h("span", { class: "lstate" }, "Not reached yet")));
        return h("button", { type: "button", class: "tile" + (can ? " can" : " cant"), "aria-disabled": !can, onclick: () => tryInject(i) },
          h("span", { class: "rart" }, photo({ image: st.image, name: st.name })),
          h("span", { class: "strip" }, h("b", null, st.name), h("span", { class: "flvl" }, `Lv ${C.soldierStats(i).level} · ${C.soldierStats(i).hp} health`), capped ? h("span", { class: "lstate" }, "Can't be injected") : h("span", { class: "tprice" }, h("i", { class: "cdicon small", "aria-hidden": "true" }), h("span", { class: "price" }, fmt(cost)))));
      }));
    }];
  }
  /* ---------- VERSE 1's finish line: the three goals and the Verse-Up button (Compound D tab, after Soldier Dawn) ---------- */
  const VU = G.verseUp;
  let breakKey = "";
  function drawBreak(card) {
    card.hidden = !C.verseOpen();
    if (card.hidden) return;
    const goals = C.verseGoals(), ready = C.verseReady();
    if (ready && typeof Dawnverse !== "undefined") Dawnverse.warm();   // the Verse-Up's soundtrack gets made ahead, so it starts right away
    const k = goals.map(g => Math.floor(Math.min(1, g.have / g.need) * 200)).join() + ready;
    if (k === breakKey && card.firstChild) return;
    breakKey = k;
    const show = g => g.id === "level" ? `${Math.floor(g.have).toLocaleString("en-US")} / ${g.need.toLocaleString("en-US")}` : `${fmt(g.have)} / ${fmt(g.need)}`;
    const btn = h("button", { type: "button", class: "versebtn" + (ready ? " ready" : ""), "aria-disabled": String(!ready), onclick: e => askVerseUp(e.currentTarget) }, ready ? VU.button : "Not Ready Yet");
    card.replaceChildren(h("div", { class: "bcrack", "aria-hidden": "true" }), h("h3", null, VU.cardTitle), h("p", null, plain(VU.cardText)),
      ...goals.map(g => h("div", { class: "req" + (g.have >= g.need ? " done" : "") }, h("div", { class: "rtop" }, h("b", null, g.id === "level" ? `Level ${g.need.toLocaleString("en-US")}` : g.name), h("span", null, show(g))),
        h("div", { class: "rb" }, h("i", { style: `width:${Math.min(100, g.have / g.need * 100)}%` })))),
      btn, h("p", { class: "stay" }, plain("You can keep playing and levelling up in Verse 1 as long as you like.")));
  }
  // ready for Verse 2: once, a popup that takes them to the Compound D tab
  C.onVerseReady = () => setTimeout(function tryNow() {
    if (document.querySelector("dialog[open]") || !$("cine").hidden || C.fighting) return setTimeout(tryNow, 1000);
    Music.sfx("notice"); save();
    popup(plain(VU.readyTitle), VU.readyText, [["Later"], ["Go to Compound D", () => goTo("balls"), true]], VS[VS.length - 1].image);
  }, 300);
  // the Verse-Up button: what comes with it, then the event (cracking from the button) and Verse 2
  function askVerseUp(btn) {
    if (!C.verseReady()) return C.say("Reach all three goals to Verse-Up");
    const got = C.verseGives();
    const list = h("ul", { class: "vperks" }, ...VU.perks.map(t => h("li", null, plain(t))));
    const sums = h("p", { class: "vsums" }, plain(`You'll get ${fmt(got.dust)} ${D.dust.name}, and ${fmt(got.energy)} energy goes into the ${G.chamber.name}.`));
    popup(plain(VU.askTitle), "", [["Not yet"], ["Move On", () => doVerseUp(btn), true]], G.verse2.placeholder);
    $("ask").querySelector(".row").before(h("div", { class: "vask" }, h("p", null, plain(VU.askText)), list, sums));
  }
  // the level each verse a player finished ended at, shown on their profile
  const verseLevels = () => C.s.vn >= 2 ? (C.s.lvHist || []).slice(0, C.s.vn - 1) : [];
  function doVerseUp(btn) {
    const r = btn.isConnected ? btn.getBoundingClientRect() : null, from = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
    if (!C.verseUp()) return;
    holdDraw = true; save(); sendScore(me.name, true);
    // the event plays, cracking out of the button they pressed; going into the light takes them into the next verse
    const ready = typeof Dawnverse !== "undefined" ? Dawnverse.verseUp(from, () => { holdDraw = false; shown = -2; open("click"); }) : Promise.resolve();
    ready.then(() => {
      holdDraw = false; shown = -2; open("click"); Music.release(3);
      C.s.v2.intro = true; save();
      setTimeout(() => { Music.sfx("notice"); popup(plain(G.verse2.title), G.verse2.message, [["Let's Go", null, true]], G.verse2.placeholder); }, 400);
    });
  }

  /* ---------- THE POWER CHAMBER (Verse 2, replaces the Compound D tab) ---------- */
  const CH = G.chamber;
  const powerPct = k => Math.round((C.held() + (CH.power - C.held()) * k) * 100);   // (her ability, against a Dawn who isn't held back)
  function chamberView() {
    const head = h("div", { class: "storetop chtop" }), list = h("div", { class: "chgrid" });
    const mmss = secs => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, "0")}`;
    let picked = null, energyPicked = false, pickFor = null, pickPart = 0.5;   // (tap to pick, then tap a station: for touch screens and keyboards)
    // THE ENERGY: drag it into a station
    const cell = h("div", { class: "chcell", role: "button", tabindex: "0", draggable: "true", "aria-label": "Energy: drag it into a station" });
    cell.ondragstart = e => { if (!(C.s.v2.energy > 0)) return e.preventDefault(); e.dataTransfer.setData("text/energy", "1"); e.dataTransfer.effectAllowed = "copy"; stationRow.classList.add("dragging", "energy"); };
    cell.ondragend = () => stationRow.classList.remove("dragging", "energy");
    cell.onclick = cell.onkeydown = e => { if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return; if (e.type === "keydown") e.preventDefault();
      if (!(C.s.v2.energy > 0)) return C.say("You have no energy. Make some from the silo"); energyPicked = !energyPicked; picked = null; key = ""; draw(); };
    // THE STATIONS
    const stationRow = h("div", { class: "chslots chstations" });
    const openPick = i => { const room = Math.min(C.s.v2.energy, C.stationMax() - C.s.v2.stations[i].e); if (!(room > 0)) return C.say(C.s.v2.energy > 0 ? "That station is full" : "You have no energy. Make some from the silo"); pickFor = i; pickPart = 0.5; energyPicked = false; key = ""; draw(); };
    const stEls = CH.slots.map((at, i) => {
      const el = h("div", { class: "chslot chstation", "data-slot": i });
      el.ondragover = e => { if (!el.classList.contains("locked")) { e.preventDefault(); el.classList.add("hover"); } };
      el.ondragleave = () => el.classList.remove("hover");
      el.ondrop = e => { e.preventDefault(); el.classList.remove("hover");
        if (e.dataTransfer.types.includes("text/energy")) return openPick(i);
        const x = G.mydawns.dawns.find(y => y.id === e.dataTransfer.getData("text/dawn")); if (x) tryCharge(x, i); };
      el.onclick = e => {
        if (e.target.closest("button, input")) return;
        if (el.classList.contains("locked")) return C.say(`This station opens at Phase ${at + 1}`);
        if (energyPicked) return openPick(i);
        if (picked) { tryCharge(picked, i); picked = null; key = ""; return; }
      };
      return el;
    });
    stationRow.append(...stEls);
    // THE SILO: Compound D flows in as you earn it; Make Energy turns it into energy
    const liquid = h("i", { class: "siloliquid" }, h("i", { class: "silowave" }), h("i", { class: "silowave b" }));
    const silo = h("div", { class: "silo", role: "img" }, h("span", { class: "silotank" }, liquid, h("span", { class: "siloglass" })), h("span", { class: "silolid" }));
    const siloText = h("div", { class: "silotext" });
    const makeBtn = h("button", { type: "button", class: "small blue makeen", onclick: () => {
      const n = C.makeEnergy(); if (!n) return C.say(`The silo is empty. It fills with the ${CDC.name} you earn`);
      Music.sfx("inject", .6); silo.classList.remove("zap"); void silo.offsetWidth; silo.classList.add("zap");
      cell.classList.remove("zap"); void cell.offsetWidth; cell.classList.add("zap");
      C.say(`+${fmt(n)} energy`); save(); key = ""; draw();
    } }, h("i", { class: "bolt", "aria-hidden": "true" }), "Make Energy");
    const siloBox = h("div", { class: "chpour chsilo" }, silo, h("div", { class: "silocol" }, siloText, makeBtn), cell);
    const hint = h("p", { class: "chhint" });
    let key = "";
    function station(el, i) {
      const st = C.s.v2.stations[i], max = C.stationMax(), k = Math.min(1, st.e / max), x = st.dawn ? G.mydawns.dawns.find(y => y.id === st.dawn) : null;
      const gauge = h("span", { class: "chgauge", "aria-hidden": "true" }, h("i", { style: `height:${(k * 100).toFixed(1)}%` }));
      const left = x ? st.left : 0;
      const stats = h("span", { class: "chstats" }, h("b", null, `${fmt(Math.floor(st.e))} / ${fmt(max)} energy`), h("small", null, `${Math.round(k * 100)}% · power ${powerPct(k)}% · her kind x${(1 + (CH.force - 1) * k).toFixed(2)}`));
      const who = x ? h("span", { class: "chwho" }, h("span", { class: "rart" }, photo({ image: x.image, name: x.name })), h("span", null, h("b", null, x.name), h("small", null, `Powered ${Math.round(k * 100)}% · ${mmss(left)} left`)))
        : h("span", { class: "chwho empty" }, h("span", { class: "chplus", "aria-hidden": "true" }, "+"), h("span", null, h("b", null, picked ? `Put ${picked.name} Here` : "Drop a Dawn Here"), h("small", null, st.e > 0 ? `${Math.round(k * 100)}% powered and ready` : "Put energy in first")));
      const btns = h("span", { class: "chbtns" },
        h("button", { type: "button", class: "small", onclick: () => openPick(i) }, "Add Energy"),
        x ? h("button", { type: "button", class: "small", onclick: () => popup(plain(`Take ${x.name} out early?`), `Her station's energy is used up either way, and she cools down for ${CH.cooldown} minutes.`, [["Keep Her In"], ["Take Her Out", () => { C.unstation(i); save(); key = ""; draw(); C.say(`${x.name} came out of the station. She's cooling down`); }, true]]) }, "Take Her Out")
          : st.e > 0 ? h("button", { type: "button", class: "small", onclick: () => { const n = C.emptyStation(i); save(); key = ""; draw(); C.say(`${fmt(n)} energy back`); } }, "Take Energy Out") : "");
      let pick = "";
      if (pickFor === i) {
        const room = Math.min(C.s.v2.energy, max - st.e), amt = h("b", { class: "chamt" }), after = h("small", { class: "chafter" });
        const set = () => { const n = Math.max(1, Math.floor(room * pickPart)), kk = Math.min(1, (st.e + n) / max); amt.textContent = `${fmt(n)} energy`; after.textContent = `Station ${Math.round(kk * 100)}% full · power ${powerPct(kk)}%`; };
        const slider = h("input", { type: "range", min: 1, max: 1000, value: Math.round(pickPart * 1000), "aria-label": "How much energy", oninput: e => { pickPart = e.target.value / 1000; set(); } });
        const pre = (t, f) => h("button", { type: "button", class: "small", onclick: () => { pickPart = f; slider.value = Math.round(f * 1000); set(); } }, t);
        set();
        pick = h("span", { class: "chpick" }, amt, slider, h("span", { class: "chpre" }, pre("10%", .1), pre("25%", .25), pre("50%", .5), pre("All", 1)), after,
          h("span", { class: "chbtns" }, h("button", { type: "button", class: "small", onclick: () => { pickFor = null; key = ""; draw(); } }, "Cancel"),
            h("button", { type: "button", class: "small blue", onclick: () => { const n = C.fillStation(i, Math.max(1, Math.floor(room * pickPart))); pickFor = null; if (n) { Music.sfx("inject", .5); el.classList.remove("zap"); void el.offsetWidth; el.classList.add("zap"); save(); } key = ""; draw(); } }, "Put It In")));
      }
      el.className = "chslot chstation open" + (x ? " on" : "") + (st.e > 0 ? " powered" : "") + ((picked && !x) || energyPicked ? " ready" : "") + (pickFor === i ? " picking" : "");
      el.setAttribute("aria-label", `Station ${i + 1}: ${Math.round(k * 100)}% full${x ? `, ${x.name} in it` : ""}`);
      el.replaceChildren(gauge, h("span", { class: "chstbody" }, stats, who, pick || btns));
    }
    // THE DAWNHOGS: Dr. Egg Dawn's takeover (how much power is left, the Resistance Force, pouring in Compound D)
    const eggBox = h("section", { class: "eggbox", hidden: true }), eggMeter = h("i", { class: "eggfill" }), eggText = h("div", { class: "eggtext" }), resBox = h("div", { class: "resbox" });
    eggBox.append(h("div", { class: "egghead" }, h("span", { class: "rart eggpic" }, photo({ image: EGG.image, name: EGG.name })), eggText),
      h("div", { class: "eggmeter", role: "img" }, eggMeter, h("span", { class: "eggaura", "aria-hidden": "true" })), resBox);
    let eggKey = "";
    function drawEgg() {
      const e = C.s.v2.egg, on = C.eggHolds(); eggBox.hidden = !C.hogsStage();
      if (eggBox.hidden) return;
      eggMeter.style.width = (e.power * 100).toFixed(2) + "%";
      eggBox.querySelector(".eggmeter").setAttribute("aria-label", `${G.chamber.name} power ${Math.floor(e.power * 100)}%`);
      eggBox.classList.toggle("low", e.power < .2); eggBox.classList.toggle("won", e.won); eggBox.classList.toggle("due", e.due);
      const k = [on, e.won, e.due, Math.floor(e.power * 1000), Math.floor(C.eggLeft() / 10), e.vials, JSON.stringify(C.s.v2.res), HOGS.map(a => C.lv(a.id)).join()].join("|");
      if (k === eggKey) return; eggKey = k;
      const it = G.dawncraft.items.find(i => i.kind === "cd");
      eggText.replaceChildren(...(e.won ? [h("b", null, "You saved the Dawnverse!"), h("small", null, plain(`${EGG.name} is beaten. The ${G.chamber.name} is yours again.`))]
        : e.due ? [h("b", null, plain(`${EGG.name}'s aura is complete!`)), h("small", null, "She's coming to destroy the Dawnverse."), h("button", { type: "button", class: "main", onclick: () => startEgg() }, plain(`Fight ${EGG.name}`))]
        : [h("b", null, plain(`${EGG.name} is draining your ${G.chamber.name}`)), h("small", null, plain(`${Math.floor(e.power * 100)}% power left · drained in ${hms(C.eggLeft())} · the Resistance slows her x${C.eggSlow().toFixed(2)}`)),
          h("span", { class: "eggacts" }, h("button", { type: "button", class: e.vials && e.power < 1 ? "small blue" : "small", "aria-disabled": String(!(e.vials && e.power < 1)), onclick: () => {
            const got = C.pourCD(); if (!got) return C.say(!e.vials ? `Craft ${it.name} from Dawnium at the Crafting Table` : `The ${G.chamber.name} is full`);
            Music.sfx("inject", .7); C.say(`+${Math.round(got * 100)}% power`); save(); eggKey = ""; draw();
          } }, plain(`Pour In ${it.name} (${e.vials})`)))]));
      resBox.hidden = e.won;
      resBox.replaceChildren(h("h3", { class: "fsec" }, plain(`Resistance Force · Strength ${fmt(C.resistance())}`)), h("div", { class: "reslist" }, ...HOGS.map(a => {
        const n = C.lv(a.id), r = C.resOf(a), can = C.canServe(a) || n;
        const set = v => { C.setResist(a.id, v); save(); eggKey = ""; draw(); };
        return h("div", { class: "resrow" + (can ? "" : " locked") }, h("span", { class: "rart" }, can ? photo(formOf(a)) : h("span", { class: "chlock", "aria-hidden": "true" })),
          h("span", { class: "resname" }, h("b", null, can ? a.form : "???"), h("small", null, can ? plain(`${fmt(r)} of ${fmt(n)} · +${a.resist} each`) : "Joins in a later phase")),
          can ? h("span", { class: "resbtns" }, h("button", { type: "button", class: "small", "aria-label": `One less ${a.form}`, "aria-disabled": String(!r), onclick: () => set(r - 1) }, "−"),
            h("button", { type: "button", class: "small", "aria-label": `One more ${a.form}`, "aria-disabled": String(r >= n), onclick: () => r < n ? set(r + 1) : C.say(n ? `All your ${a.form}s are in` : `Recruit ${a.form} in the ${D.armyName}`) }, "+"),
            h("button", { type: "button", class: "small blue", "aria-disabled": String(r >= n), onclick: () => r < n ? set(n) : C.say(n ? `All your ${a.form}s are in` : `Recruit ${a.form} in the ${D.armyName}`) }, "All")) : "");
      })));
    }
    return [[head, eggBox, h("div", { class: "chrow chrow2" }, siloBox, stationRow), hint, list], () => {
      drawEgg();
      const en = C.s.v2.energy, slots = C.chargeSlots(), max = C.stationMax();
      // the silo and the energy
      { const cap = C.siloCap(), sv = C.s.v2.silo, part = Math.min(1, sv / cap), full = sv >= cap;
        liquid.style.height = (part * 100).toFixed(1) + "%"; silo.classList.toggle("full", full);
        silo.setAttribute("aria-label", `Silo ${Math.floor(part * 100)}% full`);
        const rate = C.cdRate(), sk = [Math.floor(part * 200), full, Math.floor(Math.log10(1 + rate) * 10), C.eggHolds()].join();
        if (siloText.dataset.k !== sk) { siloText.dataset.k = sk;
          siloText.replaceChildren(h("small", null, `Silo of ${CDC.name}`), h("b", null, `${fmt(Math.floor(sv))} / ${fmt(cap)}`),
            h("span", { class: "gsub" }, plain(full ? `Full. Make energy to make room` : `Filling at ${fmt(rate)} per second`)),
            ...(C.eggHolds() && sv >= 1 ? [h("span", { class: "gsub eggwarn" }, plain(`Each press makes one station's worth and drains ${(C.energyDrainFor(Math.min(sv * CH.energyPer, C.stationMax())) * 100).toFixed(1)}% of the chamber`))] : [])); }
        makeBtn.setAttribute("aria-disabled", String(sv < 1));
        const ck = [Math.floor(Math.log10(1 + en) * 40), energyPicked].join();
        if (cell.dataset.k !== ck) { cell.dataset.k = ck; cell.classList.toggle("picked", energyPicked); cell.classList.toggle("none", !(en > 0));
          cell.replaceChildren(h("i", { class: "bolt big", "aria-hidden": "true" }), h("b", null, `${fmt(Math.floor(en))}`), h("small", null, en > 0 ? (energyPicked ? "Now tap a station" : "Energy · drag into a station") : "No energy yet")); } }
      // the stations (worked out again as they drain)
      stEls.forEach((el, i) => {
        const st = C.s.v2.stations[i];
        const sk = i >= slots ? "L" : [st.dawn, Math.floor(st.e / max * 400), st.dawn ? Math.floor(st.left) : 0, picked?.id, energyPicked, pickFor === i, Math.floor(Math.log10(1 + en) * 20), Math.floor(Math.log10(max) * 20)].join("|");
        if (el.dataset.k === sk && pickFor !== i) return;
        if (el.dataset.k === sk) return;
        el.dataset.k = sk;
        if (i >= slots) { el.className = "chslot chstation locked"; el.setAttribute("aria-label", `Locked station: opens at Phase ${CH.slots[i] + 1}`); el.replaceChildren(h("span", { class: "chlock", "aria-hidden": "true" }), h("b", null, "Locked"), h("small", null, `Opens at Phase ${CH.slots[i] + 1}`)); return; }
        station(el, i);
      });
      const have = G.mydawns.dawns.filter(x => C.mineHas(x) && !x.gift);
      const k = [slots, picked?.id, Math.floor(Math.log10(max) * 20), ...have.map(x => C.chargeState(x) + C.mineLv(x.id) + ":" + Math.ceil((C.s.v2.charges[x.id]?.cool || 0) / 5))].join("|");
      if (k === key) return;
      key = k;
      head.replaceChildren(tabHead(CH.name, null, h("b", { class: "energy" }, `${fmt(Math.floor(en))} Energy`)),
        h("p", { class: "tabsub" }, plain(`Drag energy into a station, then drag a Dawn in. The more energy, the bigger her boost. She stays ${CH.minutes} minutes, then cools down for ${CH.cooldown}.`)));
      setPlain(hint, energyPicked ? "Energy picked: tap a station to put some in" : picked ? `${picked.name} is picked: tap a station to put her in it (or tap her again to put her back)` : "Your Dawn Force · drag a Dawn up into a station");
      list.replaceChildren(...have.map(x => {
        const st = C.chargeState(x), c = C.s.v2.charges[x.id], si = C.stationOf(x);
        const state = st === "on" ? h("span", { class: "chstate on" }, `In Station ${si + 1}`) : st === "cooling" ? h("span", { class: "chstate cool" }, `Cooling · ${mmss(c.cool)}`)
          : h("span", { class: "chstate" }, "Ready");
        const card = h("button", { type: "button", class: `chcard ${st}${st === "ready" ? " can" : ""}${picked === x ? " picked" : ""}`, draggable: st === "ready" ? "true" : "false", "aria-pressed": String(picked === x),
          onclick: () => { if (st !== "ready") return tryCharge(x); picked = picked === x ? null : x; energyPicked = false; key = ""; draw(); } },
          h("span", { class: "rart" }, photo({ image: x.image, name: x.name })),
          h("span", { class: "strip" }, h("b", null, x.name), h("span", { class: "flvl" }, `Lv ${C.mineLv(x.id)} · ${abilityText(x, Math.max(1, C.mineLv(x.id)))}`), state));
        card.ondragstart = e => { if (st !== "ready") return e.preventDefault(); e.dataTransfer.setData("text/dawn", x.id); e.dataTransfer.effectAllowed = "move"; stationRow.classList.add("dragging"); card.classList.add("lifted"); };
        card.ondragend = () => { stationRow.classList.remove("dragging"); card.classList.remove("lifted"); };
        return card;
      }));
    }];
  }
  function tryCharge(x, slot) {
    const st = C.chargeState(x);
    if (st === "on") return C.say(`${x.name} is already in Station ${C.stationOf(x) + 1}`);
    if (st === "cooling") return C.say(`${x.name} is cooling down`);
    if (slot == null) return C.say(`Drag ${x.name} into a station`);
    if (slot >= C.chargeSlots()) return C.say(`That station opens at Phase ${CH.slots[slot] + 1}`);
    const sst = C.s.v2.stations[slot];
    if (sst.dawn) return C.say(`Station ${slot + 1} already has a Dawn in it`);
    if (!(sst.e > 0)) return C.say(`Put some energy in Station ${slot + 1} first`);
    if (!C.charge(x.id, slot)) return;
    const k = C.chargeK(x);
    Music.sfx("arrive"); save(); draw(); C.say(`${x.name} is powered: ${powerPct(k)}% power for ${CH.minutes} minutes`);
  }

  function tryInject(i) {
    if (C.s.verse.beaten) return tryInjectMore(i);
    const st = VS[i], cost = C.injectCost(i);
    if (!C.canInject(i)) return C.say(C.s.verse.cd < cost ? `Injecting ${st.name} takes ${fmt(cost)} ${CDC.name}` : `${st.name} can't be injected`);
    const me = C.soldierStats(i);
    const go = () => popup(plain(`Inject ${st.name}?`), `It takes ${fmt(cost)} ${CDC.name}. Once she's injected, ${SD.name} comes for you. ${st.name} is level ${me.level}, so she'll fight with ${me.hp} health and hit for ${fmt(Math.round(me.hit * 10) / 10)} per click. Higher levels make the fight much easier.`, [["Not yet"], ["Inject", () => {
      if (!C.inject(i)) return;
      save(); draw();
      Music.hold(null, 2.5);   // the music fades away, like when Dawnos's gauntlet appears
      Verse.inject({ dawn: st, soldier: SD, sound: Music.sfx, music: Music }).then(() => startFight());
    }, true]], st.image);
    if (C.injectEarly()) return popup(plain(CDC.early), CDC.earlyText, [["Keep looking"], ["Inject anyway", go, true]], VS[VS.length - 1].image);
    go();
  }

  // ANOTHER INJECTION (after Soldier Dawn is beaten): she might get mad, and then it's a fight to finish it
  function tryInjectMore(i) {
    const st = VS[i], cost = C.injectCost(i), AG = CDC.again, chance = Math.round(C.madChance() * 100), me = C.soldierStats(i);
    if (!C.canInjectMore(i)) return C.say(C.s.verse.cd < cost ? `Injecting ${st.name} takes ${fmt(cost)} ${CDC.name}` : `${st.name} can't be injected`);
    popup(plain(`Inject ${st.name}?`), `It takes ${fmt(cost)} ${CDC.name}. She'll be boosted forever: ability x${G.mydawns.boosted}, her ${D.armyName} kind x${AG.force}, Dawn Level XP x${AG.xp}. There's a ${chance}% chance ${SD.name} gets mad. If she does, you fight her as ${st.name} (level ${me.level}, ${me.hp} health) to finish the injection, and losing means the injection is lost.`,
      [["Not yet"], ["Inject", () => {
        const r = C.injectMore(i); if (!r) return;
        save(); draw(); Music.sfx("inject", 1.2);
        if (r === "boosted") return popup(plain(`${st.name} is boosted!`), `${SD.name} didn't notice. ${st.name} is boosted by ${CDC.name} forever. The syringe has started filling up again.`, [["Awesome!", null, true]], st.image);
        Music.sfx("notice");
        popup(plain(AG.mad), AG.madText, [["Fight!", () => startFight(), true]], SD.image);
      }, true]], st.image);
  }

  // SOLDIER DAWN'S FIGHT (soldier.js). Leaving in the middle of it counts as a loss.
  let inFight = false;
  function startFight() {
    if (!C.canFight() || inFight) return;
    const again = C.s.verse.beaten, st = VS.find(x => x.name === (again ? C.s.verse.pending : C.s.verse.injected));
    inFight = true; C.s.verse.fight = true; save();
    C.fighting = true; foe = SD.name; draw();
    const me = C.soldierStats();
    Soldier.fight({ soldier: SD, dawn: st, hit: me.hit, playerHp: me.hp, level: me.level, pissed: true, onImpact: () => setTimeout(() => Music.release(.3), 450), sound: Music.sfx, fmt, quitText: again ? `Giving up counts as a loss: the injection is lost.` : `Giving up counts as a loss: you lose all your ${CDC.name} and half your collectors.` }).then(won => {
      inFight = false; C.fighting = false; foe = "";
      C.soldierOver(won); save(); draw();
      if (again) {
        if (won) popup(plain(`You beat ${SD.name} again!`), `The injection is finished: ${st.name} is boosted by ${CDC.name} forever.`, [["Awesome!", null, true]], st.image);
        else popup(plain(SD.loseTitle), `The injection didn't finish, so the ${CDC.name} it took is gone. Refill the syringe and try again.`, [["Okay"], ["Go to Compound D", () => open("balls"), true]], SD.image);
        return;
      }
      // the win alert also points to the Compound D tab, so the separate Compound D popup isn't needed after it
      // first: the win and its rewards; then: where Compound D stands now (so the separate Compound D popup isn't needed)
      if (won) {
        C.s.verse.told = true; save();
        popup(plain(SD.winTitle), SD.winText, [["Awesome!", () => setTimeout(() =>
          popup(plain(SD.nextTitle), SD.nextText, [["Later"], ["Go to Compound D", () => open("balls"), true]], VS[VS.length - 1].image), 60), true]], st.image);
        const pic = r => r.icon === "dust" ? h("i", { class: "wpic coinicon dustc", "aria-hidden": "true" })
          : h("img", { class: "wpic" + (r.icon === "badge" ? " wround" : ""), alt: "", src: r.icon === "badge" ? G.badges.find(b => b.id === "soldier").image : r.icon === "cps" ? G.lucky.image : st.image });
        $("ask").querySelector(".row").before(h("ul", { class: "winlist" }, ...SD.winRewards.map(r => h("li", null, pic(r), h("span", null, plain(r.text))))));
      }
      else popup(plain(SD.loseTitle), SD.loseText, [["Okay"], ["Go to Compound D", () => open("balls"), true]], SD.image);
    });
  }
  // THE DAWNLANDER FIGHT (a mini fight before Dawn can move on from Donny Butcher). Losing costs nothing.
  // the Ender Dragdawn (after Dawncraft's last phase): first a look at how ready you are, then the fight
  function tryDragon() {
    if (C.s.v2.craft.won) return C.say(`You already beat the ${DRG.name}`);
    const wait = C.dragonWait();
    if (wait) return C.say(`The ${DRG.name} is resting · ${clock(wait)}`);
    if (!C.canFightDragon()) return;
    const st = C.dragonStats();
    popup(plain(`Fight the ${DRG.name}?`), `Your health: ${st.hearts} hearts and ${st.armor} armor. Your sword: ${st.sword ? st.sword.name : "your fists"}. Glawn Apples: ${st.apples}. Better gear from the Crafting Table makes this a lot easier. If you lose, you lose ${Math.round(DRG.loseDawns * 100)}% of your Dawns and she rests for ${Math.round(DRG.rest / 60)} minutes.`,
      [["Not Yet"], ["Craft Gear", () => open("mine")], ["Fight!", startDragon, true]], DRG.image);
  }
  // DR. EGG DAWN'S FIGHT (egg.js): win, she's beaten for good; lose, Verse 2 starts over (unless a wish gives you another chance)
  let eggOn = false;
  function startEgg() {
    if (eggOn || !C.canFightEgg()) return;
    eggOn = true; C.fighting = true; foe = EGG.name; draw();
    const st = C.dragonStats(), e = C.s.v2.egg;
    const hogs = HOGS.filter(a => C.resOf(a) > 0).map(a => ({ name: a.form, image: formOf(a).image, n: C.resOf(a) }));
    Egg.fight({ egg: EGG, dawn: C.displayDawn(), stats: st, hogs, wish: e.wish, sound: Music.sfx, fmt, eatApple: () => { const ok = C.eatApple(); if (ok) save(); return ok; } }).then(won => {
      eggOn = false; C.fighting = false; foe = "";
      const r = C.eggOver(won); save(); draw();
      if (r === "won") { Music.sfx("win"); popup(plain(EGG.winTitle), EGG.winText, [["Awesome!", null, true]], EGG.image); }
      else if (r === "again") popup("A second chance!", plain(`Your wish holds the Dawnverse together. Fight ${EGG.name} again!`), [["Fight Again", () => startEgg(), true]], EGG.image);
      else popup(plain(EGG.loseTitle), EGG.loseText, [["Start Over", () => location.reload(), true]], EGG.image);
    });
  }
  function startDragon() {
    C.fighting = true; foe = DRG.name; draw();
    Dragon.fight({ dragon: DRG, dawn: C.displayDawn(), stats: C.dragonStats(), sound: Music.sfx, fmt,
      eatApple: () => { const ok = C.eatApple(); if (ok) save(); return ok; } }).then(won => {
      C.fighting = false; foe = "";
      C.dragonOver(won); save(); draw();
      if (won) {
        popup(plain(DRG.winTitle), DRG.winText, [["Awesome!", null, true]], DRG.image);
        $("ask").querySelector(".row").before(h("ul", { class: "winlist" }, ...DRG.winRewards.map((r, i) => h("li", null,
          i === 1 ? h("img", { class: "wpic wround", alt: "", src: G.badges.find(b => b.id === "dragon").image }) : h("img", { class: "wpic", alt: "", src: DRG.image }), h("span", null, plain(r))))));
      } else popup(plain(DRG.loseTitle), DRG.loseText, [["Okay"], ["Go to the Crafting Table", () => open("mine"), true]], DRG.image);
    });
  }
  function tryGate() {
    if (!C.atGate() || inFight) return;
    const GT = G.dawnverse.gate, me = C.gateStats(), wait = C.gateWait();
    if (wait) return C.say(`${GT.name} is resting. Try again in ${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, "0")}`);
    if (!C.gateStart()) return;
    inFight = true; save();   // leaving the page mid-fight counts as a loss
    Mini.fight({ boss: GT, dawn: me.dawn || VS[C.s.verse.stage], level: me.level, hearts: me.hearts, dmg: me.dmg, sound: Music.sfx,
      stakes: `Lose, and you lose ${pct(GT.loseCd)} of your ${CDC.name} and ${pct(GT.loseDawns)} of your ${G.currency}, and she rests for ${Math.round(GT.cooldown / 60)} minutes.` }).then(won => {
      inFight = false;
      const r = C.gateOver(won); save(); draw();
      if (won) C.say(`You beat ${GT.name}! Phase Up when you're ready.`);
      else if (r) popup(plain(`${GT.name} won`), `You lost ${fmt(r.cd)} ${CDC.name} and ${fmt(r.dawns)} ${G.currency}. She's resting now: you can fight her again in ${Math.round(GT.cooldown / 60)} minutes. Level up your Dawn for more hearts and damage.`, [["Okay", null, true]], GT.image);
    });
  }
  function leftGate() {   // the page closed in the middle of the Dawnlander fight
    if (!C.s.verse.gateTry) return;
    const GT = G.dawnverse.gate, r = C.gateOver(false); save();
    if (r) popup(plain(`${GT.name} won`), `You left in the middle of the fight, so it counts as a loss. You lost ${fmt(r.cd)} ${CDC.name} and ${fmt(r.dawns)} ${G.currency}, and she's resting for ${Math.round(GT.cooldown / 60)} minutes.`, [["Okay", null, true]], GT.image);
  }
  setTimeout(leftGate, 1600);
  function leftFight() {   // the page closed in the middle of the fight
    if (!C.s.verse.fight || !C.canFight()) return;
    const again = C.s.verse.beaten;
    C.soldierOver(false); save();
    popup(plain(SD.loseTitle), `You left in the middle of the fight, so it counts as a loss. ${again ? `The injection didn't finish, so the ${CDC.name} it took is gone.` : SD.loseText}`, [["Okay", null, true]], SD.image);
  }
  setTimeout(leftFight, 1500);

  /* ---------- Dawnos and the David Balls ----------
     From level 160 Dawnos collects the five David Stones; at 200 she snaps the
     David Gauntlet unless Dawn fights her off. Before then, Dawn can (if she
     wants) find the 7 David Balls, summon David and make one wish. */
  const X = G.dawnos, B = G.balls, DV = G.david, M = G.multiverse;
  let foe = "";   // who Dawn is fighting, for the music
  let flying = 0; // stones still on their way to the ROAD TO DAWNOS button
  const shownStones = () => Math.max(0, C.stones() - flying);
  const many = (n, word) => `${fmt(n)} ${word}${n === 1 ? "" : "s"}`;
  const whose = name => name.endsWith("s") ? `${name}'` : `${name}'s`;   // "Dawnos' David Gauntlet"
  function drawDawnos() {
    const on = ku() && C.s.level >= X.start && !C.s.dawnos.won, el = $("dawnosBox");
    el.hidden = !on;
    if (!on) return;
    const n = shownStones();
    if (el.dataset.n !== String(n)) {
      el.dataset.n = n;
      el.classList.toggle("all", n >= X.stones.length);
      el.replaceChildren(h("img", { src: X.face, alt: "" }),
        h("div", { class: "dtext" }, h("small", null, plain(`${whose(X.name)} ${X.gauntlet}`)), h("b", null, n >= X.stones.length ? `All ${X.stones.length} David Stones!` : `${n} of ${X.stones.length} David Stones`)),
        h("div", { class: "gems" }, ...X.stones.map((st, i) => { const g = h("span", { class: i < n ? "got" : "", title: st.name }); g.append(stoneIcon(st.color)); return g; })));
    }
  }
  /* A new stone: a flash and burst in the stone's colour with a sound, then the
     stone floats to the ROAD TO DAWNOS button and drops into the gauntlet. */
  C.onStone = k => {
    const st = X.stones[k - 1], fx = $("stonefx");
    C.say(`${X.name} collected the ${st.name}! (${k} of ${X.stones.length})`);
    Music.sfx("stone");
    if (calmMotion.matches) return;
    const last = k === X.stones.length;
    if (last) Dust.load().catch(() => {});
    flying++;
    const gem = h("div", { class: "fxgem" }); gem.append(stoneIcon(st.color));
    const burst = h("div", { class: "fxburst" }, h("i"), h("i"), h("i")), label = h("div", { class: "fxlabel" }, h("small", null, plain(`${X.name} collected the`)), h("b", null, st.name));
    const flash = h("div", { class: "fxflash" });
    fx.style.setProperty("--c", st.color);
    fx.append(flash, burst, gem, label);
    setTimeout(() => {
      label.remove(); burst.remove();
      const slot = $("dawnosBox").querySelectorAll(".gems span")[k - 1], to = (slot || $("dawnosBox")).getBoundingClientRect(), from = gem.getBoundingClientRect();
      const x = Math.min(innerWidth - 30, Math.max(30, to.left + to.width / 2)), y = Math.min(innerHeight - 30, Math.max(30, to.top + to.height / 2));
      const fly = gem.animate([{ transform: "translate(-50%, -50%) scale(1)" },
        { transform: `translate(calc(-50% + ${x - (from.left + from.width / 2)}px), calc(-50% + ${y - (from.top + from.height / 2)}px)) scale(${Math.max(.1, to.width / from.width)})`, opacity: 1 }],
        { duration: 900, easing: "cubic-bezier(.5, 0, .9, .4)", fill: "forwards" });
      fly.onfinish = () => {
        gem.remove(); flash.remove(); flying = Math.max(0, flying - 1);
        if (last) snapping = true;
        const box = $("dawnosBox"); box.classList.remove("newstone"); void box.offsetWidth; box.classList.add("newstone");
        draw();
        const landed = box.querySelectorAll(".gems span")[k - 1]; landed?.classList.add("landed");
        // the last stone: everything turns to dust and Dawnos forms out of it
        if (last) return setTimeout(() => snapGauntlet(() => Dust.snap({ image: X.image, title: "The Gauntlet Is Complete", sound: Music.sfx,
          dark: () => $("gauntletfx")?.classList.add("settle"),      // the dim behind it gives way to the dark
          placed: gloveToHand,                                        // it glides into her hand while she forms
          formed: () => $("gauntletfx")?.classList.add("gone") },     // and becomes the gauntlet in her picture
          () => { $("gauntletfx")?.remove(); snapping = false; checkDawnos(); })), 1000);
      };
    }, 1700);
  };
  // The gauntlet rises, the five stones fly from the tracker into its sockets, it powers up and snaps.
  function snapGauntlet(then) {
    const cr = X.crop, fx = h("div", { id: "gauntletfx", class: "gauntletfx" });
    const sockets = X.stones.map(st => {
      const s = st.socket, g = h("span", { class: "gsocket" });
      g.style.cssText = `left:${(s[0] * cr.of / 100 - cr.x) / cr.w * 100}%;top:${(s[1] * cr.of / 100 - cr.y) / cr.h * 100}%;width:${s[2] * cr.of / cr.w}%;height:${s[3] * cr.of / cr.h}%;--c:${st.color}`;
      return g;
    });
    const glove = h("div", { class: "glove" }, h("img", { src: X.gauntletImage, alt: X.gauntlet }), ...sockets);
    fx.append(h("div", { class: "gflash" }), glove);
    document.body.append(fx);
    Music.hold(null, 3);   // the music fades away as the gauntlet appears
    Music.sfx("gauntlet");
    requestAnimationFrame(() => fx.classList.add("in"));
    const gems = [...$("dawnosBox").querySelectorAll(".gems span")];
    setTimeout(() => X.stones.forEach((st, i) => setTimeout(() => {
      const from = (gems[i] || $("dawnosBox")).getBoundingClientRect(), to = sockets[i].getBoundingClientRect();
      const gem = h("div", { class: "gfly" }); gem.append(stoneIcon(st.color)); gem.style.setProperty("--c", st.color);
      const fx0 = from.left + from.width / 2, fy0 = from.top + from.height / 2, fx1 = to.left + to.width / 2, fy1 = to.top + to.height / 2, size = Math.max(from.width, 18);
      Object.assign(gem.style, { left: fx0 + "px", top: fy0 + "px", width: size + "px", height: size + "px" });
      fx.append(gem);
      gems[i]?.classList.add("out");   // it leaves the tracker
      document.body.classList.add("gemsout");
      const scale = to.width / size, mx = (fx0 + fx1) / 2 - fx0, my = Math.min(fy0, fy1) - 120 - fy0;   // it arcs up, then drops into the socket
      gem.animate([
        { transform: "translate(-50%, -50%) scale(1)" },
        { transform: `translate(calc(-50% + ${mx}px), calc(-50% + ${my}px)) scale(${(1 + scale) / 2 * 1.3})`, offset: .5 },
        { transform: `translate(calc(-50% + ${fx1 - fx0}px), calc(-50% + ${fy1 - fy0}px)) scale(${scale})` },
      ], { duration: 750, easing: "cubic-bezier(.35, 0, .85, .6)", fill: "forwards" }).onfinish = () => {   // it speeds up into the socket and lands on the click
        gem.remove(); sockets[i].append(stoneIcon(st.color)); sockets[i].classList.add("in"); Music.sfx("slot", i);
      };
    }, i * 380)), 1000);
    // all in: it powers up, then snaps
    const charged = 1000 + 4 * 380 + 750 + 300;
    setTimeout(() => { fx.classList.add("charged"); Music.sfx("charge"); }, charged);
    setTimeout(() => { fx.classList.add("snap"); Music.sfx("fingersnap"); }, charged + 1600);
    setTimeout(then, charged + 1600 + 350);
  }

  // Moves the gauntlet onto the spot where it sits in Dawnos's picture ("box"), shrinking it to fit.
  function gloveToHand(box) {
    const glove = $("gauntletfx")?.querySelector(".glove");
    if (!glove) return;
    const cr = X.crop, r = box.getBoundingClientRect();
    glove.style.animation = "none"; glove.style.transform = "none";
    const g = glove.getBoundingClientRect(), w = cr.w / cr.of * r.width;
    const dx = r.left + cr.x / cr.of * r.width - g.left, dy = r.top + cr.y / cr.of * r.height - g.top;
    glove.style.transformOrigin = "0 0";
    glove.animate([{ transform: "none" }, { transform: `translate(${dx}px, ${dy}px) scale(${w / g.width})` }],
      { duration: 1500, easing: "cubic-bezier(.6, 0, .25, 1)", fill: "forwards" });
    return 1900;   // Dawnos starts forming once it has settled
  }

  // The warning at 160 (after Ultra Dawn's power-up), Dawnos at 165, and the fight Dawn can't avoid at 200.
  let warnSoon = false, snapping = false;
  function checkDawnos() {
    if (!ku() || C.fighting || document.querySelector("dialog[open]") || !$("cine").hidden || !$("arena").hidden || flying || snapping) return;
    if (C.canWish()) return summon();   // David comes as soon as the 7th ball is found
    if (C.mustFight())
      return popup(plain(`${X.name} has all five David Stones!`), `She's about to snap the ${X.gauntlet}, wiping out half of everything and sending you back to level ${X.back}. Go to ${X.name} and stop her to save the universe!`,
        [[`Go to ${X.name}`, () => { Dust.clear(); dawnosFight(); }, true]], X.image);
    if (C.s.level >= X.warnAt && C.s.level < X.start && !C.s.dawnos.warned && !C.s.dawnos.seen && !warnSoon) {
      warnSoon = true;   // let the power-up animation finish first
      return setTimeout(() => { warnSoon = false; if (document.querySelector("dialog[open]") || C.s.dawnos.warned) return; C.s.dawnos.warned = true; save(); popup("Danger ahead", X.warning, [["Okay", null, true]]); }, calmMotion.matches ? 300 : 3000);
    }
    if (C.s.level >= X.start && !C.s.dawnos.seen) {
      C.s.dawnos.seen = true; C.s.dawnos.warned = true; save();
      Music.sfx("notice");   // a soft heads-up chime, not an alarm
      popup(`${X.name} has begun collecting the David Stones!`, "Once Dawnos collects all five David stones, she'll snap and erase half of the everything, including half of all your progress! You must keep powering up to stand a chance against her and save the universe. To gain even more power, you can summon David by sending collectors out to search for the David balls or craft them with your David dust.",
        [["Okay", null, true]], X.image);
    }
  }

  // multi: the David Balls tab after Dawnos (no Dawnos card; chance-based trips; wishes are timed boosts)
  function roadView(multi = false) {
    const head = h("h2", { class: "roadhead" }), sub = h("p"), orbs = h("div", { class: "orbs" }), cards = h("div", { class: "bcards" });
    // Dawnos's picture, with the stones she has sitting in the gauntlet
    const sockets = X.stones.map(st => { const g = h("span", { class: "socket", title: st.name }); g.style.cssText = `--c:${st.color};left:${st.socket[0]}%;top:${st.socket[1]}%;width:${st.socket[2]}%;height:${st.socket[3]}%`; return g; });
    const photoBox = h("div", { class: "gauntletpic" }, h("img", { src: X.empty, alt: `${X.name} holding the ${X.gauntlet}` }), ...sockets);
    const stoneLine = h("b");
    const dawnosCard = h("div", { class: "dcard" }, photoBox, h("div", { class: "dinfo" }, h("small", null, plain(`${whose(X.name)} ${X.gauntlet}`)), stoneLine));
    const ballHead = h("h3"), ballSub = h("p", { class: "bsub" });
    let shown = -1;
    let key = null, pick = null, amount = 0, ref = {};
    const collectorKinds = () => G.army.servants.filter(a => a.dust && C.dist(a) > 0);
    function searchCard() {
      const out = G.army.servants.find(a => a.id === C.s.search.who);
      if (out) {
        ref.sbar = h("span", { class: "bar" }, h("i")); ref.seta = h("small");
        return h("div", { class: "bcard" }, h("b", null, `${many(C.s.search.n, `${out.form} collector`)} ${C.s.search.n === 1 ? "is" : "are"} searching`),
          multi ? h("p", null, plain("They'll come back once they find a David Ball, or empty-handed after an hour.")) : null,
          ref.sbar, ref.seta, h("div", { class: "row" }, h("button", { onclick: () => { C.endSearch(); save(); draw(); } }, "Call them back")));
      }
      const kinds = collectorKinds();
      if (!kinds.length) return h("div", { class: "bcard" }, h("b", null, "Send collectors searching"), h("p", null, plain(`Make collectors in the ${D.armyName} first.`)));
      if (!pick || !kinds.includes(pick)) pick = kinds.reduce((p, a) => C.dist(a) * a.dust > C.dist(p) * p.dust ? a : p);
      amount = Math.min(Math.max(1, amount || Math.ceil(C.dist(pick) / 2)), C.dist(pick));
      const label = h("b"), eta = h("small"), slider = h("input", { type: "range", min: 1, max: C.dist(pick), value: amount, "aria-label": "How many collectors to send" });
      const send = h("button", { class: "main", onclick: () => { if (C.sendSearch(pick, amount)) { save(); key = null; draw(); } } });
      const showAmount = () => {
        set(label, `Send ${many(amount, `${pick.form} collector`)}`);
        setPlain(eta, multi ? `${Math.round(Math.min(B.tripLuck, 1 - Math.exp(-(B.tripMax - B.tripMin) * amount * pick.dust / B.search)) * 100)}% chance they find a ball on this trip.` : `Finds a ball about every ${clock(B.search / (amount * pick.dust))}.`);
        set(send, `Send ${fmt(amount)}`);
      };
      slider.oninput = () => { amount = +slider.value; showAmount(); };
      const kindsRow = h("div", { class: "kinds" }, ...kinds.map(a => h("button", { class: a === pick ? "chip picked" : "chip", "aria-pressed": a === pick, onclick: () => { pick = a; amount = 0; key = null; draw(); } },
        h("span", { class: "shot" }, photo(formOf(a))), h("span", { class: "ptext" }, h("b", null, a.form), h("small", null, `${fmt(C.dist(a))} collectors`)))));
      showAmount();
      return h("div", { class: "bcard" }, h("b", null, "Send collectors searching"),
        h("p", null, plain(multi ? "It's up to chance: they might find a ball in a minute, or come back empty-handed after an hour. More and stronger collectors have better odds. Searching collectors don't earn anything." : "Searching collectors don't earn anything. Stronger Dawns search faster.")),
        kindsRow, label, slider, eta, h("div", { class: "row" }, send));
    }
    function buildCard() {
      if (C.s.building) {
        ref.bbar = h("span", { class: "bar" }, h("i")); ref.bleft = h("small");
        return h("div", { class: "bcard" }, h("b", null, `Building David Ball ${C.s.balls + 1}`), ref.bbar, ref.bleft);
      }
      ref.build = h("button", { onclick: () => { if (C.buildBall()) { save(); key = null; draw(); } else C.say(`You need ${fmt(C.buildCost())} ${D.dust.name}`); } });
      return h("div", { class: "bcard" }, h("b", null, "Build a David Ball"),
        h("p", null, plain(`Takes ${B.buildTime / 60} minutes. ${D.dust.name} boost is off while building.`)),
        h("div", { class: "row" }, ref.build));
    }
    function fightRow() { return h("div", { class: "row" }, h("button", { class: "main", onclick: dawnosFight }, `Fight ${X.name}`)); }
    return [multi ? [ballHead, ballSub, orbs, cards] : [head, sub, dawnosCard, ballHead, ballSub, orbs, cards], () => {
      if (multi) return drawBalls();
      head.textContent = "ROAD TO DAWNOS";
      setPlain(sub, C.s.dawnos.won ? "You saved the universe!" : `Stop ${X.name} before she snaps the ${X.gauntlet} at level ${X.level}.`);
      const n = C.s.dawnos.won ? 0 : shownStones();
      if (n !== shown) {
        sockets.forEach((g, i) => { g.classList.toggle("in", i < n); g.classList.toggle("fresh", i === n - 1 && shown >= 0 && n > shown); });
        shown = n;
      }
      set(stoneLine, C.s.dawnos.won ? `${X.name} is defeated` : `${n} of ${X.stones.length} David Stones`);
      set(ballHead, B.name);
      setPlain(ballSub, `Find all ${B.count} to summon ${DV.name} for one wish. They're optional: you must fight her at level ${X.level} either way to have a chance at saving the universe!`);
      if (orbs.dataset.n !== String(C.s.balls) + C.s.wish) {
        orbs.dataset.n = String(C.s.balls) + C.s.wish;
        orbs.replaceChildren(...Array.from({ length: B.count }, (_, i) => { const o = h("span", { class: i < C.s.balls ? "got" : "" }); o.append(ballIcon(i + 1, i < C.s.balls)); return o; }));
        orbs.setAttribute("aria-label", `${C.s.balls} of ${B.count} ${B.name}`);
      }
      const wished = G.wishes.find(w => w.id === C.s.wish);
      const k = [C.s.dawnos.won, wished?.id, C.canWish(), C.hunting(), C.mustFight(), C.s.search.who, !!C.s.building, C.s.balls, collectorKinds().map(a => a.id + C.dist(a)).join()].join("|");
      if (k !== key) {
        key = k; ref = {};
        if (C.s.dawnos.won) cards.replaceChildren(h("div", { class: "bcard" }, h("b", null, `You beat ${X.name}!`)));
        else if (wished) cards.replaceChildren(h("div", { class: "bcard wished" }, h("small", null, "Your wish"), h("b", null, wished.name), h("p", null, plain(wished.text)), C.mustFight() ? fightRow() : null));
        else if (C.canWish()) cards.replaceChildren(h("div", { class: "bcard ready" }, h("b", null, `All ${B.count} ${B.name} found!`), h("p", null, plain(`Summon ${DV.name} to make one wish.`)), h("div", { class: "row" }, h("button", { class: "main", onclick: summon }, `Summon ${DV.name}`))));
        else if (!C.hunting()) cards.replaceChildren(h("div", { class: "bcard" }, h("b", null, C.mustFight() ? `${X.name} has every stone` : `The hunt starts at level ${X.start}`), h("p", null, plain(C.mustFight() ? `No time left to find ${B.name}.` : `The hunt starts at level ${X.start}.`)), C.mustFight() ? fightRow() : null));
        else cards.replaceChildren(searchCard(), buildCard());
      }
      bars();
    }];
    function drawOrbs() {
      if (orbs.dataset.n !== String(C.s.balls) + C.s.wish) {
        orbs.dataset.n = String(C.s.balls) + C.s.wish;
        orbs.replaceChildren(...Array.from({ length: B.count }, (_, i) => { const o = h("span", { class: i < C.s.balls ? "got" : "" }); o.append(ballIcon(i + 1, i < C.s.balls)); return o; }));
        orbs.setAttribute("aria-label", `${C.s.balls} of ${B.count} ${B.name}`);
      }
    }
    // the David Balls tab (after Dawnos)
    function drawBalls() {
      set(ballHead, B.name);
      setPlain(ballSub, `Find all ${B.count} to summon ${DV.name} and wish for a boost. Then they scatter and you can find them again.`);
      drawOrbs();
      const boon = M.boons.find(b => b.id === C.s.boon.id && C.s.boon.left);
      const k = ["m", boon?.id, C.canWish(), C.s.search.who, !!C.s.building, C.s.balls, collectorKinds().map(a => a.id + C.dist(a)).join()].join("|");
      if (k !== key) {
        key = k; ref = {};
        const parts = [];
        if (boon) { ref.boon = h("small"); parts.push(h("div", { class: "bcard wished" }, h("small", null, "Your wish"), h("b", null, boon.name), h("p", null, plain(boon.text)), ref.boon)); }
        if (C.canWish()) parts.push(h("div", { class: "bcard ready" }, h("b", null, `All ${B.count} ${B.name} found!`), h("div", { class: "row" }, h("button", { class: "main", onclick: summon }, `Summon ${DV.name}`))));
        else if (C.s.balls >= B.count) parts.push(h("div", { class: "bcard ready" }, h("b", null, `All ${B.count} ${B.name} found!`), h("p", null, plain(`You can summon ${DV.name} once your boost wears off.`))));
        else parts.push(searchCard(), buildCard());
        cards.replaceChildren(...parts);
      }
      if (ref.boon) set(ref.boon, `${clock(C.s.boon.left)} left`);
      bars();
    }
    function bars() {
      if (ref.sbar) {
        if (multi) { ref.sbar.firstChild.style.width = C.s.search.t / B.tripMax * 100 + "%"; set(ref.seta, `Out for ${clock(C.s.search.t)}`); }
        else { ref.sbar.firstChild.style.width = C.s.search.progress / B.search * 100 + "%"; setPlain(ref.seta, `Next ball in ${clock((B.search - C.s.search.progress) / Math.max(1, C.searchPower()))}`); }
      }
      if (ref.bbar) { ref.bbar.firstChild.style.width = (1 - C.s.building / B.buildTime) * 100 + "%"; set(ref.bleft, `${clock(C.s.building)} left`); }
      if (ref.build) { const can = C.canBuild(); ref.build.className = can ? "main" : ""; ref.build.setAttribute("aria-disabled", !can); set(ref.build, `Build for ${fmt(C.buildCost())} ${D.dust.name}`); }
    }
  }

  // Summoning David: the balls glow and circle, a flash, and David appears to grant one wish.
  function summon() {
    if (!C.canWish() || !$("cine").hidden) return;
    const calm = calmMotion.matches, cine = $("cine");
    const ring = h("div", { class: "ballring" }, ...Array.from({ length: B.count }, (_, i) => { const o = h("span"); o.style.setProperty("--i", i); o.append(ballIcon(i + 1, true)); return o; }));
    const who = h("div", { class: "david" }, photo({ image: DV.image, name: DV.name })), head = h("h2"), choices = h("div", { class: "wishes" });
    cine.className = "cine summon" + (calm ? " calm" : "");
    cine.replaceChildren(ring, who, head, choices, h("div", { class: "flash" }));
    cine.hidden = false; set(head, `The ${B.name} are glowing…`);
    const done = () => { cine.hidden = true; cine.replaceChildren(); key0(); draw(); };
    setTimeout(() => {
      cine.classList.add("done"); set(head, `${DV.name} has been summoned! Make one wish.`);
      choices.replaceChildren(...C.wishList().map(w => h("button", { class: "wish", onclick: () => {
        if (!C.wish(w.id)) return;
        save(); set(head, "Your wish is granted!");
        const go = h("button", { class: "main", onclick: done }, "Continue");
        choices.replaceChildren(h("div", { class: "granted" }, h("b", null, w.name), h("p", null, plain(w.text))), go); go.focus();
      } }, h("b", null, w.name), h("small", null, plain(w.text)))));
      choices.querySelector("button")?.focus();
    }, calm ? 1000 : 3400);
  }
  const key0 = () => { if (tab === "road" || tab === "balls") open(tab); };

  // The Dawnos battle: dodge her attacks with Ultra Dawn and click her to bring her health down.
  // Every hit costs health and kills part of the Dawn Force; losing resets everything.
  function dawnosFight() {
    if (C.fighting || !$("arena").hidden) return;
    C.fighting = true; foe = "Dawnos Battle"; draw();   // the battle has its own theme
    save(); keep(SAVES.prefight, C.s);   // a copy of everything right before the fight
    Dust.load().catch(() => {});   // ready to picture the battle if she wins
    const ultra = D.auras[D.auras.length - 1], shield = C.s.wish === "shield", lost = {};
    dawnosBattle($("arena"), {
      boss: X, slow: C.s.wish === "time", player: { image: ultra.image, aura: ultra.aura }, sound: kind => Music.sfx(kind),
      capture: el => calmMotion.matches ? Promise.reject() : Dust.capture(el),   // a picture of the battle, for the snap
      quitText: C.s.wish === "again" && !C.s.dawnos.rematch ? `Your wish gives you one rematch, but this counts as a loss.`
        : `${X.name} will snap the ${X.gauntlet}, wiping out half of everything and sending you back to level ${X.back}.`,
      // your health is your Dawns (at least enough for one hit), and each click hits for your Dawns per click
      fight: { playerHealth: Math.max(C.s.points, X.fight.hit), damage: Math.max(1, C.rate.click) },
      onHit: () => {
        if (shield) return `Your wish shielded the ${D.armyName}`;
        const hurt = C.dawnosHit(); save();
        for (const [a, n] of hurt) lost[a.id] = (lost[a.id] || 0) + n;
        return hurt.length ? hurt.map(([a, n]) => `-${many(n, a.form)}`).join(", ") : null;
      },
      // What the Dawn Force lost: everyone killed in the fight, and if she snaps, half of who's left.
      summary: won => {
        const snaps = !won && !(C.s.wish === "again" && !C.s.dawnos.rematch);
        const lines = G.army.servants.map(a => {
          const fight = lost[a.id] || 0, snap = snaps ? Math.floor(C.lv(a.id) / 2) : 0;
          if (!fight && !snap) return null;
          return snaps ? `${many(fight + snap, a.form)} (${fmt(fight)} in the fight, ${fmt(snap)} in the snap)` : many(fight, a.form);
        }).filter(Boolean);
        return lines.length ? lines : [shield ? "No one: your wish shielded them" : "No one"];
      },
    }, (won, shot) => {
      C.fighting = false; foe = "";
      const rematch = !won && C.s.wish === "again" && !C.s.dawnos.rematch;
      if (!won && !rematch && !calmMotion.matches) {
        // she snaps: the battle, frozen as it was, turns to dust, and the game comes back halved, at level 100
        snapping = true;   // (first, so no alert pops up over it)
        return Dust.vanish({ shot, sound: Music.sfx, mid: () => { C.dawnosOver(false); save(); open("click"); draw(); } },
          () => { snapping = false; popup(`${X.name} snapped the ${X.gauntlet}`, `You lost half of everything and went back to level ${X.back}.`, [["Okay", null, true]], X.image); draw(); });
      }
      const result = C.dawnosOver(won); save();
      if (result === "won") { C.s.peace = true; save(); draw(); }   // checkPeace shows the multiverse message
      else if (result === "rematch") popup(`${X.name} won`, "Your wish gives you one rematch.", [["Rematch", dawnosFight, true]], X.image);
      else { open("click"); popup(`${X.name} snapped the ${X.gauntlet}`, `You lost half of everything and went back to level ${X.back}.`, [["Okay", null, true]], X.image); }
      draw();
    });
  }

  /* ---------- DAWNCRAFT: the Mine and the Crafting Table (Verse 2, stage 1) ----------
     Send collectors into the mine as miners. When they find iron, gold or diamond, it waits in the cave wall
     until you click it enough times to dig it out. Then craft gear at the Crafting Table. */
  const DCR = G.dawncraft, DRG = DCR.dragon;
  const oreOf = id => DCR.ores.find(o => o.id === id);
  const distWord = () => C.crafting() ? DCR.miner : D.distributor;
  const pixImg = (src, cls = "pix") => h("img", { class: cls, src, alt: "", draggable: "false" });
  const every = sec => sec >= 90 ? `${Math.round(sec / 60)} min` : `${Math.round(sec)} s`;
  // your Dawns' hearts in the fight, as Minecraft-style hearts
  const hearts = n => h("span", { class: "hearts", "aria-label": `${n} hearts` }, ...Array.from({ length: Math.min(n, 30) }, () => h("i", { class: "heart" })));
  // an ore your miners finished digging out
  C.onDug = o => {
    Music.sfx("a-token"); C.say(`Your miners dug out ${o.name}!`);
    save(); draw();
  };
  C.onCrafted = it => { Music.sfx("slot", 3); C.say(`Your ${it.name} is done!${G.dawncraft.slots.includes(it.kind) && C.worn(it.kind)?.id === it.id ? " You're wearing it" : ""}`); save(); draw(); };
  C.onRare = f => {
    Music.sfx("win"); save(); draw();
    const x = f.dawn ? G.mydawns.dawns.find(y => y.id === f.dawn) : null;
    const pic = x ? x.image : f.id === "yearn" ? "images/gifs/yearn-mines.gif" : "images/gifs/am-deve.gif";
    popup(plain("Super Rare Find!"), f.text, [["Awesome!", null, true]], pic);
  };
  // THE DAWNHOGS
  C.onBall = (n, a) => { const one = G.balls.name.replace(/s$/, ""), who = a ? `Your ${a.form} collectors` : "Your collectors";
    if (!n) C.say(`${who} came back empty-handed`); else { Music.sfx("a-token"); C.say(n >= G.dawncraft.balls.count ? `${who} found the last ${one}! Make a wish in the Dawn Mine` : `${who} found ${one} ${n} of ${G.dawncraft.balls.count}!`); }
    save(); draw(); };
  C.onEggTakeover = () => { save(); draw(); popup(plain(EGG.takeTitle), EGG.takeText, [["Recruit Dawnhogs", () => open("army"), true], ["To the Power Chamber", () => open("balls")]], EGG.image); };
  C.onEggCome = () => { save(); draw(); Music.sfx("rumble"); popup(plain(EGG.comeTitle), EGG.comeText, [["Fight Her", () => startEgg(), true]], EGG.image); };
  C.onOre = o => {
    Music.sfx("a-catch");
    C.say(`Your miners found ${o.name}! Dig it out in the Dawn Mine`);
    draw();
  };
  const RECIPE = { pickaxe: ["XXX", ".S.", ".S."], sword: [".X.", ".X.", ".S."], helmet: ["XXX", "X.X", "..."], chestplate: ["X.X", "XXX", "XXX"],
    leggings: ["XXX", "X.X", "X.X"], boots: ["...", "X.X", "X.X"], apple: [".X.", "XAX", ".X."], cd: ["...", "XXX", "..."] };
  function mineView() {
    let mode = "mine", caveKey = "", craftKey = "";
    const tag = h("span", { class: "digtag" });
    const segBtns = [["mine", "Dawn Mine"], ["craft", "Crafting Table"]].map(([id, label]) => h("button", { type: "button", "aria-pressed": String(id === mode), onclick: () => { mode = id; segBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(["mine", "craft"][i] === id))); caveKey = craftKey = ""; drawMine(); } }, label));
    const head = tabHead("Dawn Mine", tag, h("div", { class: "seg", role: "group", "aria-label": "Dawn Mine or Crafting Table" }, ...segBtns));
    const sub = h("p", { class: "tabsub" });
    // --- the mine ---
    const crewTop = h("div", { class: "crewtop" }), slider = h("input", { type: "range", min: "0", max: "0", step: "1", class: "crewslider", "aria-label": "Miners in the mine",
      oninput: () => { C.setMiners(+slider.value); save(); draw(); } });
    const quick = h("div", { class: "seg crewquick" }, ...[["None", 0], ["Half", .5], ["Max", 1]].map(([label, f]) => h("button", { type: "button", onclick: () => { C.setMiners(Math.round(Math.min(C.collectorsAll(), C.shaftCap()) * f)); save(); draw(); } }, label)));
    const crewNote = h("p", { class: "crewnote" });
    const crew = h("div", { class: "crew" }, crewTop, h("div", { class: "crewrow" }, slider, quick), crewNote);
    const COLS = 12, ROWS = 5, cave = h("div", { class: "cave", role: "grid", "aria-label": "The mine" });
    const cells = Array.from({ length: COLS * ROWS }, (_, i) => { const b = h("button", { type: "button", class: "cell", tabindex: "-1", "aria-label": "Stone" }); b.style.backgroundImage = `url(${Pix.block("stone")})`; cave.append(b); return b; });
    const caveNote = h("p", { class: "cavenote" }), hunt = h("div", { class: "hunt" }), hotbar = h("div", { class: "hotbar" });
    // MINE LEVEL: more miners fit, and good ores turn up more often; Dawncraft phases need it to keep up
    const lvlCard = h("div", { class: "mlvl" });
    let lvlKey = "";
    function drawLevel() {
      const cr = C.s.v2.craft, L = C.shaftLevel(), cap = C.shaftCap(), next = G.dawncraft.levels[L], cost = C.shaftUpCost(), need = C.shaftNeed(), can = C.canShaftUp();
      const k = [L, can, need, JSON.stringify(cr.ores), Math.floor(Math.log10(Math.max(1, C.s.points)) * 3)].join("|");
      if (k === lvlKey) return; lvlKey = k;
      const luck = lv => `${oreOf("gold").name} x${lv.luck.gold} · ${oreOf("diamond").name} x${lv.luck.diamond}`;
      lvlCard.replaceChildren(
        h("div", { class: "mlhead" }, pixImg(Pix.block("stone"), "pix mlicon"), h("div", null, h("small", null, "Dawn Mine Level"), h("b", null, `${L}`), h("span", { class: "mlmax" }, plain(`of ${G.dawncraft.levels.length}`)))),
        h("div", { class: "mlstats" },
          h("div", null, h("small", null, "Miners That Fit"), h("b", null, fmt(cap)), next ? h("span", { class: "gsub" }, plain(`${fmt(next.miners)} at level ${L + 1}`)) : ""),
          h("div", null, h("small", null, "Luck"), h("b", null, luck(G.dawncraft.levels[L - 1])), next ? h("span", { class: "gsub" }, plain(`${luck(next)} at level ${L + 1}`)) : "")),
        cost ? h("div", { class: "mlup" },
          h("span", { class: "costs" }, h("span", { class: "cost" + (C.s.points >= cost.dawns ? "" : " short") }, h("i", { class: "coinicon", "aria-hidden": "true" }), fmt(cost.dawns)),
            ...DCR.ores.filter(o => cost[o.id]).map(o => h("span", { class: "cost" + (cr.ores[o.id] >= cost[o.id] ? "" : " short") }, pixImg(Pix.ore(o.id)), `${cost[o.id]}`))),
          h("button", { type: "button", class: "craftbtn mlbtn", "aria-disabled": String(!can), onclick: () => {
            if (!C.shaftUp()) return C.say("You need more Dawns or ore to upgrade the mine");
            Music.sfx("slot", 3); C.say(`The mine is now level ${C.shaftLevel()}! More miners fit, and good ores turn up more often`); lvlKey = ""; save(); draw();
          } }, `Upgrade to Level ${L + 1}`)) : h("p", { class: "mlnote done" }, "The mine is fully upgraded."),
        need > L ? h("p", { class: "mlnote" }, plain(`Dawn's next phase needs Dawn Mine Level ${need}.`)) : "");
    }
    // DAVID BALLS (The Dawnhogs): found in the mine while Dr. Egg Dawn holds your Power Chamber; all 7 make a wish for her fight
    const dballs = h("section", { class: "dballs", hidden: true });
    let ballKey = "", huntWho = "", huntPart = .5;
    const huntLeft = h("small", { class: "huntleft" });
    function drawDBalls() {
      const e = C.s.v2.egg, hu = e.hunt; dballs.hidden = !C.eggHolds();
      if (dballs.hidden) return;
      if (hu.who) setPlain(huntLeft, `Out searching · back within ${clock(G.dawncraft.balls.tripMax - hu.t)}`);
      const kinds = G.army.servants.filter(a => a.distributor && C.dist(a) > 0);
      if (!kinds.some(a => a.id === huntWho)) huntWho = kinds.sort((a, b) => C.dist(b) * b.dust - C.dist(a) * a.dust)[0]?.id || "";
      const k = [e.balls, e.wish, hu.who, hu.n, huntWho, huntPart, e.due, kinds.map(a => C.dist(a)).join()].join(); if (k === ballKey) return; ballKey = k;
      const BLs = G.dawncraft.balls, hk = G.army.servants.find(a => a.id === huntWho), hn = hk ? Math.max(1, Math.floor(C.dist(hk) * huntPart)) : 0;
      const huntCard = hu.who ? h("div", { class: "huntcard" }, h("b", null, plain(`${fmt(hu.n)} ${G.army.servants.find(a => a.id === hu.who).form} collector${hu.n === 1 ? " is" : "s are"} searching`)), huntLeft,
          h("button", { type: "button", class: "small", onclick: () => { C.endHunt(); save(); ballKey = ""; draw(); } }, "Call Them Back"))
        : !kinds.length ? h("p", { class: "tabsub" }, `Make collectors in the ${D.armyName} to search for them.`)
        : h("div", { class: "huntcard" },
          h("div", { class: "huntpick" }, ...kinds.map(a => h("button", { type: "button", class: "small" + (a.id === huntWho ? " blue" : ""), "aria-pressed": String(a.id === huntWho), onclick: () => { huntWho = a.id; ballKey = ""; draw(); } }, plain(`${a.form} · ${fmt(C.dist(a))}`)))),
          h("label", { class: "huntamt" }, h("span", null, plain(`${fmt(hn)} collector${hn === 1 ? "" : "s"} · ${Math.round(C.huntOdds(hk, hn) * 100)}% chance to find one`)),
            h("input", { type: "range", min: 1, max: 100, value: Math.round(huntPart * 100), "aria-label": "How many collectors search", onchange: ev => { huntPart = ev.target.value / 100; ballKey = ""; draw(); } })),
          h("button", { type: "button", class: "main", onclick: () => { if (!C.sendHunt(huntWho, hn)) return C.say("They can't search right now"); Music.sfx("whoosh"); C.say(`${fmt(hn)} ${hk.form} collector${hn === 1 ? " is" : "s are"} searching for ${G.balls.name}`); save(); ballKey = ""; draw(); } }, "Send Them Searching"),
          h("small", null, plain(`A trip takes ${Math.round(BLs.tripMin / 60)} to ${Math.round(BLs.tripMax / 60)} minutes. Searching collectors don't mine or bring in ${G.compound.name}.`)));
      const wish = EGG.wishes.find(w => w.id === e.wish);
      dballs.replaceChildren(h("h3", { class: "fsec" }, plain(`${G.balls.name} · ${e.balls} of ${G.dawncraft.balls.count}`)),
        h("div", { class: "orbs small" }, ...Array.from({ length: G.dawncraft.balls.count }, (_, i) => { const o = h("span", { class: i < e.balls ? "got" : "" }); o.append(ballIcon(i + 1, i < e.balls)); return o; })),
        wish ? h("p", { class: "bwish" }, plain(`Your wish: ${wish.name}. ${wish.text}`))
          : e.balls >= G.dawncraft.balls.count ? h("div", { class: "wishpick" }, h("b", null, plain(`All ${G.dawncraft.balls.count} found! Make a wish for the ${EGG.name} fight`)),
            ...EGG.wishes.map(w => h("button", { type: "button", class: "main", onclick: () => { if (C.makeWish(w.id)) { Music.sfx("win"); C.say(`Wish granted: ${w.name}`); save(); ballKey = ""; draw(); } } }, h("b", null, w.name), h("small", null, plain(w.text)))))
          : huntCard);
    }
    const mineBox = h("div", { class: "minebox" }, lvlCard, crew, dballs, h("div", { class: "cavewrap" }, cave, caveNote), hunt, hotbar);
    // where each waiting ore sits in the wall (always the same spot for the same ore)
    const spotOf = (id, used) => { let k = id % cells.length; while (used.has(k)) k = (k + 7) % cells.length; used.add(k); return k; };
    function chip(b, x, y, color) {   // little bits flying off the block you hit
      for (let k = 0; k < 6; k++) {
        const p = h("i", { class: "bit" }); p.style.background = color; p.style.left = x + "px"; p.style.top = y + "px";
        cave.append(p);
        const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 40;
        p.animate([{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 30}px)`, opacity: 0 }], { duration: 500 + Math.random() * 300, easing: "cubic-bezier(.2,.6,.4,1)" }).onfinish = () => p.remove();
      }
    }
    function drawCave() {
      const cr = C.s.v2.craft, key = cr.waiting.map(w => w.id + ":" + w.dig + ":" + Math.ceil(w.left)).join() + "|" + C.digTimes() + "|" + (C.miners() > 0);
      if (key === caveKey) return;
      caveKey = key;
      const used = new Set(), at = new Map(cr.waiting.map(w => [spotOf(w.id, used), w]));
      cells.forEach((b, k) => {
        const w = at.get(k);
        if (!w) { if (b.dataset.ore) { b.dataset.ore = ""; b.classList.remove("ore"); b.style.backgroundImage = `url(${Pix.block("stone")})`; b.replaceChildren(); b.tabIndex = -1; b.setAttribute("aria-label", "Stone"); b.onclick = null; } return; }
        const o = oreOf(w.ore), part = w.dig ? 1 - w.left / w.total : 0, stage = Math.max(0, Math.min(9, Math.round(part * 9)));
        b.dataset.ore = w.ore; b.classList.add("ore"); b.classList.toggle("digging", !!w.dig); b.tabIndex = 0; b.style.backgroundImage = `url(${Pix.block(w.ore)})`;
        const paused = w.dig && !C.miners();
        b.setAttribute("aria-label", w.dig ? `${o.name} ore, miners digging it out, ${clock(Math.ceil(w.left))} left` : `${o.name} ore: click to have your miners dig it out (${clock(C.digSecs(w.ore))})`);
        b.replaceChildren(...(stage ? [pixImg(Pix.crack(stage), "crack")] : []),
          ...(w.dig ? [h("span", { class: "digtime" + (paused ? " paused" : "") }, paused ? "Paused" : clock(Math.ceil(w.left))), h("i", { class: "digbar", style: `width:${(part * 100).toFixed(1)}%` })]
            : [h("span", { class: "digtime soon" }, clock(C.digSecs(w.ore)))]));
        b.onclick = e => {
          const r = C.dig(w.id), box = cave.getBoundingClientRect(), bb = b.getBoundingClientRect();
          if (r === "busy") C.say(C.miners() ? `Your miners are digging out this ${o.name} · ${clock(Math.ceil(w.left))} left` : `Put miners in the Dawn Mine to keep digging`);
          if (r === "start") { chip(b, bb.left - box.left + bb.width / 2, bb.top - box.top + bb.height / 2, "#8a8a90"); Music.sfx("a-brick");
            C.say(C.miners() ? `Your miners are digging out the ${o.name} · ${clock(w.total)}` : `Put miners in the Dawn Mine to dig it out`);
            b.animate([{ transform: "translate(0,0)" }, { transform: "translate(-2px,1px)" }, { transform: "translate(2px,-1px)" }, { transform: "translate(0,0)" }], { duration: 120 }); save(); }
          draw();
          if (e.detail === 0) setTimeout(() => cells.find(c => c.dataset.ore)?.focus(), 0);   // keyboard: stay on an ore
        };
      });
    }
    // --- the crafting table ---
    const gear = h("div", { class: "gearcard" }), recipes = h("div", { class: "recipes" });
    const craftBox = h("div", { class: "craftbox", hidden: true }, gear, recipes);
    const costChips = it => Object.entries(it.cost).map(([o, n]) => h("span", { class: "cost" + (C.s.v2.craft.ores[o] >= n ? "" : " short") }, pixImg(Pix.ore(o)), `${n}`));
    function grid(it) {
      const ore = Object.keys(it.cost)[0], cellsOf = (RECIPE[it.kind] || RECIPE.helmet).join("");
      return h("div", { class: "cgrid", "aria-hidden": "true" }, ...[...cellsOf].map(ch => h("span", { class: "cg" }, ch === "X" ? pixImg(Pix.ore(ore)) : ch === "S" ? pixImg(Pix.item("stick")) : ch === "A" ? pixImg(Pix.item("apple", "red")) : "")));
    }
    const effect = it => it.kind === "pickaxe" ? `Ores found x${it.find} faster, dug out x${it.dig} faster`
      : it.kind === "sword" ? `Clicks earn x${it.clicks} · Fight: ${it.damage} damage, +${it.hearts} heart${it.hearts > 1 ? "s" : ""}`
      : it.kind === "apple" ? `Heals ${it.heal} hearts in the dragon fight · You have ${C.s.v2.craft.apples} of ${it.most}`
      : it.kind === "cd" ? `Fills the ${G.chamber.name} back up ${Math.round(it.fill * 100)}% · You have ${C.s.v2.egg.vials} of ${it.most}`
      : `Everything earns +${Math.round(it.earn * 100)}% · Fight: ${it.armor} armor`;
    // YOUR GEAR: slots you drag a sword and armor onto (what you fight the dragon in), and everything you've crafted
    const SLOT_NAMES = { sword: "Sword", helmet: "Helmet", chestplate: "Chestplate", leggings: "Leggings", boots: "Boots" };
    const slotsRow = h("div", { class: "eqrow" }), inv = h("div", { class: "invgrid" }), tablesBox = h("div", { class: "tables" }), sellBox = h("div", { class: "sellbox" });
    let pickHelper = null, sellWhat = "dawns", sellN = {};
    gear.after(h("section", { class: "rgroup" }, h("h3", { class: "fsec" }, "What You're Wearing"), slotsRow, h("h3", { class: "fsec" }, "Inventory"), inv),
      h("section", { class: "rgroup" }, h("h3", { class: "fsec" }, "Crafting Tables"), tablesBox),
      h("section", { class: "rgroup" }, h("h3", { class: "fsec" }, "Sell Ores"), sellBox));
    const wearIt = it => { if (!C.wearGear(it.id)) return; Music.sfx("chip"); C.say(`You put on the ${it.name}`); craftKey = ""; save(); draw(); };
    function drawGear() {
      const cr = C.s.v2.craft;
      slotsRow.replaceChildren(...G.dawncraft.slots.map(k => {
        const it = C.worn(k);
        const el = h("button", { type: "button", class: "eqslot" + (it ? " full" : ""), "data-slot": k, "aria-label": it ? `${SLOT_NAMES[k]}: ${it.name}. Click to take it off` : `${SLOT_NAMES[k]} slot: empty`,
          onclick: () => { if (!it) return C.say(`Drag a ${SLOT_NAMES[k].toLowerCase()} from your inventory here`); C.wearGear(null, k); C.say(`You took off the ${it.name}`); craftKey = ""; save(); draw(); } },
          it ? pixImg(Pix.item(it.kind, it.tier)) : h("span", { class: "eqghost" }, pixImg(Pix.item(k, "iron"))), h("small", null, it ? plain(it.name) : SLOT_NAMES[k]));
        el.ondragover = e => { if (e.dataTransfer.types.includes("text/gear")) { e.preventDefault(); el.classList.add("hover"); } };
        el.ondragleave = () => el.classList.remove("hover");
        el.ondrop = e => { e.preventDefault(); el.classList.remove("hover"); const g2 = G.dawncraft.items.find(x => x.id === e.dataTransfer.getData("text/gear")); if (!g2) return; if (g2.kind !== k) return C.say(`The ${g2.name} goes in the ${SLOT_NAMES[g2.kind] || g2.kind} slot`); wearIt(g2); };
        return el;
      }));
      const owned = C.ownedItems();
      inv.replaceChildren(...owned.map(it => {
        const wearable = G.dawncraft.slots.includes(it.kind), on = wearable && C.worn(it.kind)?.id === it.id, tool = it.kind === "pickaxe";
        const working = tool && C.bestOf("pickaxe")?.id === it.id;
        const el = h("button", { type: "button", class: "invitem" + (on ? " on" : "") + (wearable ? " wearable" : ""), draggable: wearable ? "true" : "false",
          "aria-label": `${it.name}${on ? ", wearing it" : wearable ? ", drag onto its slot or click to wear it" : ""}`,
          onclick: () => { if (wearable && !on) wearIt(it); else if (tool) C.say(working ? `Your miners use the ${it.name} (your best pickaxe)` : `Your miners use your best pickaxe`); } },
          pixImg(Pix.item(it.kind, it.tier)), h("small", null, plain(it.name)), on ? h("em", null, "Wearing") : working ? h("em", null, "In Use") : "");
        el.ondragstart = e => { if (!wearable) return e.preventDefault(); e.dataTransfer.setData("text/gear", it.id); e.dataTransfer.effectAllowed = "move"; slotsRow.classList.add("dragging"); slotsRow.querySelector(`[data-slot="${it.kind}"]`)?.classList.add("want"); };
        el.ondragend = () => { slotsRow.classList.remove("dragging"); slotsRow.querySelectorAll(".want").forEach(x => x.classList.remove("want")); };
        return el;
      }), h("div", { class: "invitem apples" }, pixImg(Pix.item("apple")), h("small", null, `Glawn Apples`), h("em", null, `${cr.apples} of ${G.dawncraft.items.find(i => i.kind === "apple").most}`)),
        ...(owned.length ? [] : [h("p", { class: "invnote" }, "Nothing yet. What you craft shows up here.")]));
    }
    // THE CRAFTING TABLES: what each is making, and the Dawns helping there
    function drawTables() {
      const cr = C.s.v2.craft, T = C.tables();
      const cards = T.map((t, i) => {
        const it = t.job && G.dawncraft.items.find(x => x.id === t.job.id), sp = C.tableSpeed(i);
        const job = it ? h("div", { class: "tjob" }, pixImg(Pix.item(it.kind, it.tier)), h("div", null, h("b", null, plain(it.name)), h("small", null, `${clock(Math.ceil(t.job.left / sp))} left`),
            h("span", { class: "bar" }, h("i", { style: `width:${((1 - t.job.left / t.job.total) * 100).toFixed(1)}%` }))))
          : h("div", { class: "tjob idle" }, pixImg(Pix.block("table")), h("div", null, h("b", null, "Free"), h("small", null, "Pick something to craft below")));
        const helpers = h("div", { class: "thelpers" }, ...Array.from({ length: G.dawncraft.helpers }, (_, k) => {
          const id = t.helpers[k], x = id && G.mydawns.dawns.find(y => y.id === id);
          return x ? h("button", { type: "button", class: "thelper", "aria-label": `${x.name} is helping. Click to send her back`, onclick: () => { C.setHelper(id, -1); C.say(`${x.name} stopped helping`); save(); tKey = ""; draw(); } },
              h("span", { class: "rart" }, photo({ image: x.image, name: x.name })), h("small", null, `Lv ${C.mineLv(id)}`))
            : h("button", { type: "button", class: "thelper empty", "aria-label": "Add a helper", onclick: () => { pickHelper = pickHelper === i ? null : i; tKey = ""; draw(); } }, h("span", { class: "chplus" }, "+"), h("small", null, "Helper"));
        }));
        let pick = "";
        if (pickHelper === i) {
          const can = G.mydawns.dawns.filter(x => C.mineHas(x) && !x.gift && C.tableOf(x.id) < 0).sort((a, b) => C.mineLv(b.id) - C.mineLv(a.id));
          pick = h("div", { class: "hpick" }, h("small", null, "Pick a Dawn to help"),
            h("div", { class: "hplist" }, ...can.map(x => { const busy = C.stationOf(x) >= 0;
              return h("button", { type: "button", class: "hpdawn" + (busy ? " busy" : ""), onclick: () => {
                if (busy) return C.say(`${x.name} is in a Power Chamber station`);
                if (!C.setHelper(x.id, i)) return C.say(`This table has ${G.dawncraft.helpers} helpers already`);
                pickHelper = t.helpers.length >= G.dawncraft.helpers ? null : i; Music.sfx("arrive"); C.say(`${x.name} is helping at Crafting Table ${i + 1}`); save(); tKey = ""; draw(); } },
                h("span", { class: "rart" }, photo({ image: x.image, name: x.name })), h("b", null, plain(x.name)), h("small", null, busy ? "In a Station" : `Lv ${C.mineLv(x.id)} · +${Math.round(C.helpOf(x.id) * 100)}%`)); })));
        }
        return h("div", { class: "tcard" + (it ? " busy" : "") }, h("div", { class: "thead" }, h("b", null, `Crafting Table ${i + 1}`), h("span", { class: "tspeed" }, `x${sp.toFixed(2)} Speed`)), job, helpers, pick);
      });
      const cost = C.tableCost();
      if (cost) cards.push(h("div", { class: "tcard buy" }, h("div", { class: "thead" }, h("b", null, `Crafting Table ${T.length + 1}`)), 
        h("span", { class: "costs" }, ...Object.entries(cost).map(([o, n]) => h("span", { class: "cost" + (cr.ores[o] >= n ? "" : " short") }, pixImg(Pix.ore(o)), `${n}`))),
        h("button", { type: "button", class: "craftbtn", "aria-disabled": String(!C.canBuyTable()), onclick: () => { if (!C.buyTable()) return C.say("You need more ore for another crafting table"); Music.sfx("slot", 3); C.say(`You built Crafting Table ${C.tables().length}!`); craftKey = tKey = ""; save(); draw(); } }, "Build Table")));
      tablesBox.replaceChildren(...cards);
    }
    // SELLING ORES: for Dawns or David Dust
    function drawSell() {
      const cr = C.s.v2.craft;
      const toggle = h("div", { class: "seg sellseg", role: "group", "aria-label": "Sell for" }, ...[["dawns", G.currency], ["dust", "David Dust"]].map(([k, label]) => h("button", { type: "button", "aria-pressed": String(sellWhat === k), onclick: () => { sellWhat = k; sKey = ""; draw(); } }, `For ${label}`)));
      sellBox.replaceChildren(toggle,
        h("div", { class: "selllist" }, ...C.oresNow().map(o => {
          const have = cr.ores[o.id], n = Math.min(have, Math.max(1, sellN[o.id] || 1)), each = C.orePrice(o.id, sellWhat);
          const amt = h("b", { class: "sellamt" }, `${fmt(n)}`);
          const set = v => { sellN[o.id] = Math.max(1, Math.min(have, v)); sKey = ""; draw(); };
          return h("div", { class: "sellrow" }, pixImg(Pix.ore(o.id)), h("div", { class: "sellname" }, h("b", null, o.name), h("small", null, `You have ${fmt(have)}`)),
            h("div", { class: "sellpick" }, h("button", { type: "button", class: "small", onclick: () => set(n - 1) }, "−"), amt, h("button", { type: "button", class: "small", onclick: () => set(n + 1) }, "+"), h("button", { type: "button", class: "small", onclick: () => set(have) }, "All")),
            h("span", { class: "sellprice" }, `${fmt(each * n)} ${sellWhat === "dust" ? "David Dust" : G.currency}`),
            h("button", { type: "button", class: "craftbtn", "aria-disabled": String(!have), onclick: () => {
              const got = C.sellOre(o.id, n, sellWhat); if (!got) return C.say(`You don't have any ${o.name} to sell`);
              Music.sfx("chip"); C.say(`Sold ${fmt(n)} ${o.name} for ${fmt(got)} ${sellWhat === "dust" ? "David Dust" : G.currency}`); sellN[o.id] = 1; craftKey = sKey = ""; save(); draw(); } }, "Sell"));
        })));
    }
    let tKey = "", sKey = "";
    function drawCraft() {
      const cr = C.s.v2.craft;
      const tk = JSON.stringify([C.tables().map((t, i) => [t.job?.id, t.job ? Math.ceil(t.job.left / C.tableSpeed(i)) : 0, t.helpers]), pickHelper, cr.ores, G.mydawns.dawns.map(x => C.mineLv(x.id) + (C.stationOf(x) >= 0 ? "s" : "")).join()]);
      if (tk !== tKey) { tKey = tk; drawTables(); }
      const sk = JSON.stringify([cr.ores, sellWhat, sellN, Math.floor(Math.log10(1 + C.rate.sec) * 4), Math.floor(Math.log10(1 + C.productRate()) * 4)]);
      if (sk !== sKey) { sKey = sk; drawSell(); }
      const key = JSON.stringify([cr.ores, cr.items, cr.apples, cr.eq, C.s.v2.egg.vials, cr.won, C.s.level, C.s.v2.stage, C.tables().map(t => t.job?.id || "")]);
      if (key === craftKey) return;
      craftKey = key;
      const st = C.dragonStats();
      gear.replaceChildren(
        h("div", { class: "gearhead" }, pixImg(Pix.block("table"), "pix tableicon"), h("div", null, h("b", null, "Your Gear"), h("small", null, plain(`Drag a sword and armor onto the slots to wear them in the ${DRG.name} fight.`)))),
        h("div", { class: "gearstats" },
          h("div", null, h("small", null, "Health in the Fight"), h("b", null, `${st.hearts} Hearts`), hearts(st.hearts)),
          h("div", null, h("small", null, "Armor"), h("b", null, `${st.armor} Points`), h("span", { class: "gsub" }, plain(`Blocks ${Math.round(st.block * 100)}% of damage`))),
          h("div", null, h("small", null, "Damage"), h("b", null, `${fmt(st.melee)} Sword`), h("span", { class: "gsub" }, plain(`${fmt(st.arrow)} per arrow`))),
          h("div", null, h("small", null, "Bonuses"), h("b", null, `Clicks x${fmt(C.gearClick())}`), h("span", { class: "gsub" }, plain(`Everything +${Math.round((C.gearAll() / (cr.won ? DRG.winTimes : 1) - 1) * 100)}% · Ores x${C.findTimes()}`)))),
        h("div", { class: "hotbar small" }, ...C.oresNow().map(o => h("span", { class: "slot" }, pixImg(Pix.ore(o.id)), h("b", null, fmt(cr.ores[o.id])), h("small", null, o.name))), h("span", { class: "slot" }, pixImg(Pix.item("apple")), h("b", null, String(cr.apples)), h("small", null, "Apples"))));
      drawGear();
      const free = C.tables().findIndex(t => !t.job);
      const groups = [["Tools", ["pickaxe"]], ["Weapons", ["sword"]], ["Armor", ["helmet", "chestplate", "leggings", "boots"]], ["Food", ["apple"]], ...(C.hogsStage() ? [[G.compound.name, ["cd"]]] : [])];
      const stack = it => it.kind === "apple" || it.kind === "cd";
      recipes.replaceChildren(...groups.map(([title, kinds]) => h("section", { class: "rgroup" }, h("h3", { class: "fsec" }, title),
        h("div", { class: "rlist" }, ...DCR.items.filter(it => kinds.includes(it.kind)).map(it => {
          const got = !stack(it) && C.hasItem(it.id), now = C.beingCrafted(it.id) && !stack(it), can = C.canCraft(it.id), secs = C.craftSecs(it);
          return h("div", { class: "recipe" + (got ? " got" : "") + (can ? " can" : "") },
            h("div", { class: "rtop" }, grid(it), h("span", { class: "arrow", "aria-hidden": "true" }, "→"), h("span", { class: "rresult" }, pixImg(Pix.item(it.kind, it.tier)))),
            h("b", null, it.name), h("span", { class: "what" }, plain(effect(it))), h("span", { class: "rtime" }, plain(`${clock(secs)}`)),
            h("div", { class: "rfoot" }, h("span", { class: "costs" }, ...costChips(it)),
              got ? h("span", { class: "crafted" }, "✓ Crafted") : now ? h("span", { class: "crafted busy" }, "Crafting…")
                : h("button", { type: "button", class: "craftbtn", "aria-disabled": String(!can), onclick: () => {
                  if (!C.craft(it.id)) return C.say(free < 0 ? "Every crafting table is busy. Wait for one, or build another" : it.kind === "apple" && cr.apples >= it.most ? `You can carry ${it.most} Glawn Apples at most` : it.kind === "cd" && C.s.v2.egg.vials >= it.most ? `You can hold ${it.most} ${it.name} at most. Pour it into the ${G.chamber.name}` : `You need more ore for the ${it.name}`);
                  const ti = C.tables().findIndex(t => t.job?.id === it.id && t.job.left === t.job.total);
                  Music.sfx("slot", 2); C.say(`Crafting ${stack(it) ? "a" : "the"} ${it.name} at Crafting Table ${(ti < 0 ? 0 : ti) + 1}`); craftKey = tKey = ""; save(); draw();
                } }, "Craft")));
        })))));
    }
    function drawMine() {
      const cr = C.s.v2.craft, all = C.collectorsAll(), m = C.miners(), waiting = cr.waiting.filter(w => !w.dig).length, digging = cr.waiting.length - waiting;
      mineBox.hidden = mode !== "mine"; craftBox.hidden = mode !== "craft"; drawDBalls();
      tag.hidden = !waiting; setPlain(tag, `${waiting} Ore${waiting === 1 ? "" : "s"} to Dig Out`);
      setPlain(sub, C.hogsStage() ? (C.s.v2.egg.won ? "Dawnium keeps the Power Chamber running." : `Dig up Dawnium for Compound D to keep your ${G.chamber.name} running, and find the ${G.balls.name} to help you against ${EGG.name}!`)
        : `You're getting ready to fight the ${DRG.name} to save the End of Time, and time as we know it!`);
      if (mode === "mine") {
        drawLevel();
        const cap = Math.min(all, C.shaftCap());
        slider.max = String(cap); if (document.activeElement !== slider) slider.value = String(m);
        crewTop.replaceChildren(h("div", null, h("small", null, "Miners in the Dawn Mine"), h("b", null, `${fmt(m)} of ${fmt(cap)}`), m ? h("span", { class: "gsub minesplit" }, `${fmt(C.searchers())} Searching · ${fmt(C.diggers())} Digging`) : "", h("span", { class: "gsub" }, plain(all > C.shaftCap() ? `The Dawn Mine fits ${fmt(C.shaftCap())} (you have ${fmt(all)} collectors)` : `You have ${fmt(all)} collectors`))),
          h("div", null, h("small", null, `${G.compound.name} from the Rest`), h("b", { class: "blue" }, `${fmt(C.cdRate())} per Second`)));
        setPlain(crewNote, !all ? `Make ${DCR.miner}s in the ${D.armyName} first (they're your collectors), then send them down here.` : !m ? "Send some miners down to start finding ores." : waiting >= DCR.waiting ? `The mine is full: dig out what's waiting so your miners can find more.` : "");
        drawCave();
        setPlain(caveNote, waiting ? "Click an ore to send your miners to dig it out" : digging && m ? "Your miners are digging…" : digging ? "Put miners in the Dawn Mine to keep digging" : m ? "Your miners are searching…" : "");
        const sm = C.searchers(), crewF = 1 - Math.exp(-sm / DCR.crew);
        hunt.replaceChildren(...C.oresNow().map(o => h("div", { class: "huntrow" }, pixImg(Pix.block(o.id)), h("div", null, h("b", null, o.name), h("small", null, !m ? "No miners" : !sm ? plain("Everyone's digging") : plain(`About every ${every(o.every / crewF / C.findTimes() / C.shaftLuck(o.id))}`))),
          h("span", { class: "bar" }, h("i", { style: `width:${Math.floor(cr.found[o.id] * 100)}%;background:${o.color}` })))));
        hotbar.replaceChildren(...C.oresNow().map(o => h("span", { class: "slot" }, pixImg(Pix.ore(o.id)), h("b", null, fmt(cr.ores[o.id])), h("small", null, o.name))),
          h("button", { type: "button", class: "small gocraft", onclick: () => segBtns[1].click() }, pixImg(Pix.block("table")), "Crafting Table"));
      } else drawCraft();
    }
    return [[head, sub, mineBox, craftBox], drawMine];
  }

  /* ---------- THE DAWNVERSE: overall progress ----------
     Cumulative Level and lifetime stats, then each verse: its stages open as dropdowns showing the Dawns cleared
     (on a line that snakes back the other way when it runs out of room) and the boss beaten to clear the stage.
     Dawns not reached yet are "???". */
  const V1_STAGES = [
    { name: "Age of Dawn", dawns: () => [...new Map(G.forms.map(f => [f.name, f])).values()].map(f => ({ name: f.name, image: f.image, got: C.s.best >= f.level || C.s.evolved })),
      boss: () => ({ name: G.temu.name, image: G.temu.still || G.temu.image, got: C.s.temu === "beaten", met: !!C.s.temu }) },
    { name: "Dawn's Aura", dawns: () => [{ name: D.name, image: D.image, got: C.s.evolved }],
      boss: () => ({ name: G.dawnos.name, image: G.dawnos.image, got: C.s.dawnos.won, met: C.s.evolved && C.s.level >= G.dawnos.start }) },
    { name: "Dawn of the Dawns", dawns: () => VS.map((x, i) => ({ name: x.name, image: x.image, got: C.s.vn > 1 || (C.s.dawnos.won && C.s.verse.stage >= i) })),
      boss: () => ({ name: G.soldier.name, image: G.soldier.image, got: C.s.vn > 1 || C.beaten(), met: C.s.dawnos.won && C.s.verse.stage >= VS.length - 1 }) },
  ];
  const SVGNS = "http://www.w3.org/2000/svg";
  const crown = () => { const el = document.createElementNS(SVGNS, "svg"); el.setAttribute("viewBox", "0 0 24 24"); el.setAttribute("aria-hidden", "true"); el.innerHTML = '<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z"/>'; return el; };
  // a path of Dawns (and a boss at the end): nodes are placed by lay() to fit the width, snaking back on each new row
  function dvPath(items) {
    const box = h("div", { class: "dvpath" }), svg = document.createElementNS(SVGNS, "svg");
    svg.classList.add("dvline"); svg.setAttribute("aria-hidden", "true"); box.append(svg);
    const nodes = items.map(it => {
      const pic = h("span", { class: "dvpic" }); if (it.state !== "locked") putImage(pic, it.image, b => b.append(h("b", null, "?"))); else pic.append(h("b", null, "?"));
      const tag = it.boss ? (it.state === "done" ? h("small", { class: "dvtag" }, crown(), "Boss Defeated") : h("small", { class: "dvtag" }, it.state === "locked" ? "Boss" : "Boss · Not Beaten"))
        : h("small", { class: "dvtag" }, it.state === "done" ? (it.here ? "✓ Reached" : "✓ Cleared") : it.state === "now" ? "You Are Here" : "Locked");
      return h("div", { class: `dvnode ${it.state}${it.boss ? " boss" : ""}` }, pic, h("b", null, it.state === "locked" ? "???" : plain(it.name)), tag);
    });
    box.append(...nodes);
    const lay = () => {
      const W = box.clientWidth; if (!W) return;
      const N = Math.max(2, Math.min(items.length, Math.floor((W - 30) / 104))), S = Math.min(140, (W - 30) / N), Hh = 128;
      const pos = items.map((_, q) => { const r = Math.floor(q / N); let c = q % N; if (r % 2) c = N - 1 - c; return [c * S + S / 2, r * Hh + 44]; });
      nodes.forEach((n, q) => { n.style.left = pos[q][0] - S / 2 + "px"; n.style.top = pos[q][1] - 44 + "px"; n.style.width = S + "px"; });
      const rows = Math.ceil(items.length / N); box.style.height = rows * Hh + "px";
      // the line: from Dawn to Dawn, turning around the side at the end of a row; green as far as you've got, gold into a beaten boss
      let d = [];
      const seg = (a, b, cls) => {
        const [x1, y1] = pos[a], [x2, y2] = pos[b], pts = [[x1, y1]];
        if (y1 !== y2) { const ex = x1 + (Math.floor(b / N) % 2 ? 52 : -52); pts.push([ex, y1], [ex, y2]); }
        pts.push([x2, y2]);
        d.push(`<polyline class="${cls}" points="${pts.map(p => p.join(",")).join(" ")}"/>`);
      };
      for (let q = 1; q < items.length; q++) {
        const a = items[q - 1], b = items[q];
        seg(q - 1, q, b.boss && b.state === "done" ? "gold" : a.state !== "locked" && b.state !== "locked" ? "lit" : "dim");
      }
      svg.setAttribute("width", W); svg.setAttribute("height", rows * Hh); svg.innerHTML = d.join("");
    };
    new ResizeObserver(lay).observe(box);
    return box;
  }
  function dawnverseView() {
    const hours = t => { const m = Math.floor(t / 60); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
    const stat = (label, value, cls = "") => h("div", { class: "dvstat " + cls }, h("small", null, label), h("b", null, value));
    const vn = C.s.vn, stats = h("div", { class: "dvstats" }), v2len = V2S.length;
    const v1 = V1_STAGES.map(st => ({ st, dawns: st.dawns(), boss: st.boss() }));
    const v1Phases = v1.reduce((t, x) => t + x.dawns.length + 1, 0), v1Got = v1.reduce((t, x) => t + x.dawns.filter(d => d.got).length + (x.boss.got ? 1 : 0), 0);
    const mineAll = G.mydawns.dawns.filter(x => !x.gift), mineGot = mineAll.filter(x => C.mineHas(x)).length;
    const phasesCleared = v1.reduce((t, x) => t + x.dawns.filter(d => d.got).length, 0) + (vn > 1 ? C.s.v2.stage : 0) - (vn === 1 ? 1 : 0);
    const progress = vn > 1 ? Math.floor((C.s.v2.stage + (C.s.v2.egg?.won ? 1 : 0)) / v2len * 100) : Math.floor(v1Got / v1Phases * 100);
    const drawStats = () => {
      const cum = (C.s.lvHist || []).reduce((t, x) => t + x, 0) + C.s.level;
      stats.replaceChildren(
        h("div", { class: "dvcum" }, h("small", null, "Cumulative Level"), h("b", null, cum.toLocaleString("en-US"))),
        h("div", { class: "dvgrid" },
          stat("Verses Completed", String(vn - 1), "green"), stat(`Verse ${vn} Progress`, progress + "%", "gold"),
          stat("Time Played", hours(C.s.stats.time)), stat("Dawns Earned All Time", fmt(C.s.stats.earned), "gold"),
          stat("Total Clicks", fmt(C.s.stats.clicks)), stat("Dawns Collected", `${mineGot} of ${mineAll.length}`, "purple"),
          stat("Phases Cleared", fmt(Math.max(0, phasesCleared)), "green wide")));
    };
    drawStats();
    // a verse's stages: each one opens to show its Dawns on a line, with the boss at the end
    function stageList(list, extra) {
      let openOne = false;
      const els = list.map(({ st, dawns, boss }, k) => {
        const done = boss.got, started = k === 0 || list[k - 1].boss.got, now = started && !done;
        const lastGot = dawns.reduce((t, d, i) => d.got ? i : t, -1);
        const items = [...dawns.map((d, i) => ({ ...d, state: d.got ? (now && i === lastGot ? "now" : "done") : "locked" })),
          { ...boss, boss: true, state: boss.got ? "done" : boss.met ? "now" : "locked" }];
        const el = h("details", { class: `dvstage${done ? " done" : now ? " now" : " locked"}` },
          h("summary", null, h("span", { class: "dvcheck" }, done ? "✓" : now ? "•" : ""), h("small", { class: "dvsn" }, `Stage ${k + 1}`),
            h("b", null, started ? st.name : "???"), started ? h("span", { class: "dvsub" }, `${dawns.length} Dawn${dawns.length > 1 ? "s" : ""} · Boss: ${boss.got || boss.met ? boss.name : "???"}`) : h("span", { class: "dvsub" }),
            h("span", { class: "dvstate" }, done ? "Completed" : now ? "In Progress" : "Locked"), h("i", { class: "chev", "aria-hidden": "true" })),
          started ? dvPath(items) : h("p", { class: "dvnone" }, "Clear the stage before it to see what's here."));
        if (now && !openOne) { el.open = true; openOne = true; }
        return el;
      });
      if (extra) els.push(extra);
      return h("div", { class: "dvstages" }, ...els);
    }
    const v1done = vn > 1;
    const verse1 = h("details", { class: `dvverse${v1done ? " done" : " now"}`, open: true },
      h("summary", null, h("i", { class: "dot" }), h("b", null, "Verse 1"), h("span", { class: "dvstate" }, v1done ? "Completed" : "In Progress"), h("i", { class: "chev", "aria-hidden": "true" })),
      stageList(v1));
    if (v1done) verse1.open = false;
    const blocks = [verse1];
    if (vn > 1) {
      // Verse 2's stages so far (Dawncraft first); the ones still to come show as "???"
      const v2 = G.verse2.parts.map(p => ({ st: p, dawns: V2S.slice(p.from, p.to + 1).map((x, i) => ({ name: x.name, image: x.image, got: C.s.v2.stage >= p.from + i })),
        boss: p.boss === "egg" ? { name: EGG.name, image: EGG.image, got: C.s.v2.egg.won, met: C.hogsStage() } : { name: DRG.name, image: DRG.image, got: C.s.v2.craft.won, met: C.dragonAt() } }));
      const soon = h("details", { class: "dvstage locked" }, h("summary", null, h("span", { class: "dvcheck" }), h("small", { class: "dvsn" }, `Stage ${v2.length + 1}`), h("b", null, "???"),
        h("span", { class: "dvsub" }), h("span", { class: "dvstate" }, "Coming Soon"), h("i", { class: "chev", "aria-hidden": "true" })), h("p", { class: "dvnone" }, "More of Verse 2 is on its way."));
      blocks.push(h("details", { class: "dvverse now", open: true },
        h("summary", null, h("i", { class: "dot" }), h("b", null, "Verse 2"), h("span", { class: "dvstate" }, "In Progress"), h("span", { class: "dvof" }, `Phase ${C.s.v2.stage + 1} of ${v2len}`), h("i", { class: "chev", "aria-hidden": "true" })),
        stageList(v2, soon)));
    }
    blocks.push(h("div", { class: "dvverse locked" }, h("div", { class: "dvhead" }, h("i", { class: "lockic", "aria-hidden": "true" }), h("b", null, `Verse ${vn + 1}`), h("span", { class: "dvstate" }, "Locked"))));
    const tagText = () => vn > 1 ? `Verse 2 · Phase ${C.s.v2.stage + 1} of ${v2len}` : `Verse 1 · ${progress}%`;
    const tag = h("span", { class: "dvtagpill" }, tagText());
    let t = 0;
    // two tabs: your own Dawnverse, and Global Stats (everyone added up, from the leaderboard server)
    let tab = "mine", gsAt = 0, gsData = null, gsErr = false;
    const mine = h("div", { class: "dvmine" }, stats, ...blocks), global = h("div", { class: "gs", hidden: true });
    const tabs = h("div", { class: "rk-by dvtabs", role: "tablist", "aria-label": "Dawnverse" });
    const drawTabs = () => tabs.replaceChildren(...[["mine", "My Stats"], ["global", "Global Stats"]].map(([id, label]) =>
      h("button", { type: "button", role: "tab", "aria-selected": String(tab === id), onclick: () => { tab = id; mine.hidden = id !== "mine"; global.hidden = id !== "global"; drawTabs(); if (id === "global") loadGlobal(); } }, label)));
    drawTabs();
    async function loadGlobal(force) {
      if (!force && gsData && Date.now() - gsAt < 60e3) return drawGlobal();
      if (!gsData) global.replaceChildren(h("p", { class: "gs-note" }, plain("Adding up every player…")));
      try { const r = await fetch(LB.url + "/stats", { cache: "no-store" }); if (!r.ok) throw 0; gsData = await r.json(); gsAt = Date.now(); gsErr = false; }
      catch { gsErr = true; }
      drawGlobal();
    }
    function drawGlobal() {
      const g = gsData;
      if (!g) return global.replaceChildren(h("p", { class: "gs-note" }, plain(gsErr ? "Couldn't reach the leaderboard server. Try again in a bit." : "Adding up every player…")));
      const n = x => Number(x || 0).toLocaleString("en-US"), days = t => { const hh = Math.floor(t / 3600); return hh >= 48 ? `${n(Math.floor(hh / 24))} days` : `${n(hh)} hours`; };
      const gstat = (label, value, cls = "") => stat(label, value, cls);
      const most = Math.max(1, ...g.verses.map(v => v.players)), mostD = Math.max(1, ...g.dawnsClicked.map(v => v.players));
      global.replaceChildren(
        h("div", { class: "gs-hero" },
          h("div", { class: "dvcum gs-big" }, h("small", null, "Global Dawns"), h("b", null, fmt(g.dawns)), h("span", null, plain(`What every player has right now`))),
          h("div", { class: "dvcum gs-big lv" }, h("small", null, "Global Level"), h("b", null, n(g.levels)), h("span", null, plain(`Every player's level added up`))),
          h("div", { class: "dvcum gs-big ppl" }, h("small", null, "Players"), h("b", null, n(g.players)), h("span", null, plain(`${n(g.online)} playing now`)))),
        h("div", { class: "dvgrid gs-grid" },
          gstat("Global Dawns per Second", fmt(g.sec), "gold"), gstat("Dawns Earned All Time", fmt(g.earned), "gold"),
          gstat("Total Clicks", fmt(g.clicks)), gstat("Time Played", plain(days(g.time))),
          gstat("Average Level", n(Math.round(g.avgLevel)), "green"), gstat("Highest Level", n(g.topLevel), "green"),
          gstat("Most Dawns (One Player)", fmt(g.topDawns), "gold"), gstat("Played Today", n(g.today), "green"),
          gstat("Global Dawn Force", fmt(g.force), "purple"), gstat("Recruited Dawn Force", fmt(g.collectors), "purple"),
          gstat("Badges Earned", n(g.badges), "purple"), gstat("New This Week", n(g.newWeek), "green"),
          gstat("Store Items Owned", n(g.items)), gstat("Chat GIFs Owned", n(g.gifs))),
        h("div", { class: "gs-cols" },
          h("section", { class: "gs-card" }, h("h3", null, "Players by Verse"),
            ...g.verses.map(v => h("div", { class: "gs-bar" }, h("span", null, `Verse ${v.verse}`), h("i", null, h("i", { style: `width:${v.players / most * 100}%` })), h("b", null, n(v.players))))),
          h("section", { class: "gs-card" }, h("h3", null, "Most Clicked Dawns"),
            ...(g.dawnsClicked.length ? g.dawnsClicked.map((v, i) => h("div", { class: "gs-bar d" }, h("span", null, raw(v.name)), h("i", null, h("i", { style: `width:${v.players / mostD * 100}%` })), h("b", null, n(v.players)))) : [h("p", { class: "gs-note" }, plain("Nobody yet"))]))),
        h("p", { class: "gs-note" }, plain("Every player added up, updated every minute.")));
    }
    return [[h("div", { class: "dvtop" }, h("h2", null, "Dawnverse"), tag, tabs), mine, global], () => {
      if ((t = (t + 1) % 10) === 0) { if (tab === "mine") drawStats(); }
      if (tab === "global" && Date.now() - gsAt > 60e3 && gsData) loadGlobal(true);
    }];
  }

  /* ---------- tabs ---------- */
  let tab = "click", drawView = () => {};
  // The Aura Farm tab only shows once Dawn is Dawnku, and opens when she passes her first aura.
  // the Stage Up button (the Dawnverse)
  $("stageUp").onclick = () => {
    if (C.dragonAt() && !C.s.v2.craft.won) return tryDragon();
    if (C.canFightEgg()) return startEgg();
    if (C.shaftNeed() > C.shaftLevel() && C.stagePart() >= 1) return open("mine");   // the mine needs upgrading first
    if (C.atGate()) return tryGate();
    const to = C.stageUp();
    if (!to) { const c = C.stageCost(); return C.say(`Phase Up needs ${fmt(c.dawns)} ${G.currency} and ${c.ores ? Object.entries(c.ores).map(([o, n]) => `${n} ${G.dawncraft.ores.find(x => x.id === o).name}`).join(", ").replace(/, ([^,]*)$/, " and $1") : `${fmt(c.cd)} ${G.compound.name}`}`); }
    Music.sfx("arrive"); save(); shown = -2; draw();
    C.say(`Dawn phased up to ${to}!`);
  };
  const opensAt = id => id === "army" ? G.army.level : id === "farm" ? C.farmOpenAt(0) : 0;
  const shows = id => id === "mine" ? C.crafting() : id === "farm" ? ku() : id === "boosts" ? true : ["balls", "store", "locker"].includes(id) ? C.s.dawnos.won : true;   // after Dawnos (Boosts goes away: the Dawn Force has each Dawn's level)
  const roadOpen = () => ku() && C.s.level >= G.dawnos.start && !C.s.dawnos.won;   // the ROAD TO DAWNOS button, gone once she's beaten
  $("roadBtn").onclick = () => open("road");
  const nav = {}, locked = id => (C.s.dawnos.won ? C.s.best : C.s.level) < opensAt(id), tabName = id => id === "army" ? words().army : C.v2() && G.verse2Tabs[id] || C.s.dawnos.won && G.dawnverseTabs[id] || G.tabs[id];
  // the Store has its own button at the very top (after Dawnos), not a tab in the row
  // the Store and the Locker have their own buttons at the very top (after Dawnos)
  const goTo = id => {
    open(id);
    if (!matchMedia("(max-width: 760px)").matches) return;
    // phones: scroll so the page's title sits just under the top bar and the sticky tabs
    const y = $("view").getBoundingClientRect().top + scrollY - (document.querySelector(".top").offsetHeight + (document.querySelector(".tabsrow")?.offsetHeight || 0) + 20);
    scrollTo({ top: y, behavior: "smooth" });
  };
  $("arcadeBtn").onclick = () => goTo("arcade");
  $("stocksBtn").onclick = () => goTo("stocks");
  $("storeBtn").onclick = () => goTo("store");
  $("lockerBtn").onclick = () => goTo("locker");
  // each game tab: its icon, then its name
  const TAB_ICONS = {"mine": "<path d=\"M4 9c4-5 12-5 16 0\"/><path d=\"M12 6l-6 15\"/>","click": "<path d=\"M9 11V5a2 2 0 0 1 4 0v6m0-2a2 2 0 0 1 4 0v3m-8-1.5a2 2 0 0 0-4 0V14a7 7 0 0 0 14 0v-2\"/>", "helpers": "<circle cx=\"9\" cy=\"8\" r=\"3\"/><circle cx=\"17\" cy=\"9\" r=\"2.5\"/><path d=\"M3 19c0-3 3-5 6-5s6 2 6 5M15 15c3 0 6 1.5 6 4\"/>", "boosts": "<path d=\"M13 2 4 14h7l-1 8 9-12h-7z\"/>", "army": "<path d=\"M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z\"/>", "farm": "<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2\"/>", "balls": "<circle cx=\"12\" cy=\"12\" r=\"8\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 1v3M12 20v3\"/>"};
  for (const id of Object.keys(G.tabs)) {
    if (id === "store" || id === "locker") continue;
    nav[id] = h("button", { type: "button", onclick: () => locked(id) ? C.say(`The ${tabName(id)} opens at level ${opensAt(id)}`) : open(id) });
    nav[id].innerHTML = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TAB_ICONS[id] || TAB_ICONS.click}</svg><span></span>`;
    $("nav").append(nav[id]);
  }
  // the Hub screens fill the whole page (Dawn's card steps aside); GAME brings back the last game tab
  const HUB = ["event", "news", "store", "locker", "arcade", "stocks", "dawnverse", "ranks"];
  let lastGame = "click";
  $("gameBtn").onclick = () => open(HUB.includes(tab) ? lastGame : tab);
  $("dvBtn").onclick = () => open("dawnverse");
  $("evBtn").onclick = () => open("event");
  $("rankBtn").onclick = () => openMyProfile();
  $("newsBtn").onclick = () => goTo("news");
  const openTab = id => open(id), lastGameTab = () => lastGame;   // (for the leaderboard, further down)
  function open(id) {
    if (tab === "ranks" && id !== "ranks" && boardEl.open) boardEl.close();
    tab = id;
    if (!HUB.includes(id)) lastGame = id;
    const verse = C.s.dawnos.won;
    let [els, fn] = id === "army" ? (verse ? forceView() : army()) : id === "farm" ? farmView() : id === "road" ? roadView() : id === "balls" ? (C.v2() ? chamberView() : verse ? compoundView() : roadView(true))
      : id === "event" ? eventView() : id === "news" ? newsView() : id === "store" ? storeView() : id === "locker" ? lockerView() : id === "arcade" ? Arcade.view() : id === "stocks" ? Stocks.view() : id === "dawnverse" ? dawnverseView() : id === "ranks" ? [[boardEl], () => {}] : id === "mine" ? mineView() : upgrades(id);
    viewVerse = verse + ":" + C.s.vn;
    // the plain upgrade tabs get their name on top, like every other tab
    $("view").replaceChildren(...els); $("view").scrollTop = 0; drawView = fn;
    draw();
  }
  let viewVerse = "", holdDraw = false;
  function draw() {
    if (holdDraw) return;   // (a Verse-Up is playing: the game changes underneath once it can't be seen)
    if (tab && (tab === "army" || tab === "balls") && viewVerse !== C.s.dawnos.won + ":" + C.s.vn) return open(tab);   // Dawnos was just beaten: the tab changes
    const track = C.s.dawnos.won && COSMETICS.get(C.s.look.equip.music)?.song;   // the soundtrack from the store
    Music.set(C.fighting ? (foe || G.temu.name) : track || (C.crafting() ? DCR.name : ku() ? D.name : C.form().now.name));
    set($("points"), fmt(Math.floor(C.s.points)));
    // in Dawncraft: the ores you have, each in an oval of its own color, under your Dawns
    { const box = $("oreChips"), on = C.crafting(); box.hidden = !on;
      if (on) { const ores = C.s.v2.craft.ores, k = C.oresNow().map(o => ores[o.id]).join();
        if (box.dataset.k !== k) { box.dataset.k = k; box.replaceChildren(...C.oresNow().map(o => { const c = h("span", { class: "orechip", title: o.name, "aria-label": `${o.name}: ${fmt(ores[o.id])}` }, h("img", { class: "pix", src: Pix.ore(o.id), alt: "", draggable: "false" }), h("b", null, fmt(ores[o.id])));
          c.style.setProperty("--oc", o.color); c.style.setProperty("--od", o.dark); return c; })); } } }
    set($("perClick"), `${fmt(C.rate.click)} per Click ·`);
    set($("perSec"), `${fmt(C.rate.sec)} per second`);
    $("productBox").hidden = !C.making() || C.s.dawnos.won;   // after Dawnos, David Dust is in the top bar
    $("dustChip").hidden = !C.s.dawnos.won;
    // Compound D: under Dawns while it's the thing you're building up (after Dawnos, in Verse 1); in Verse 2 it's spent on phases and the Power Chamber, so it moves up top
    $("cdChip").hidden = !(C.s.dawnos.won && C.v2());
    if (C.s.dawnos.won && C.v2()) { setPlain($("cdAmt"), fmt(Math.floor(C.s.verse.cd))); $("cdChip").title = `${G.compound.name}: ${fmt(C.cdRate())} per second, XP x${C.xpTimes().toFixed(1)}`; }
    if (C.s.dawnos.won) { setPlain($("dustAmt"), fmt(Math.floor(C.s.product))); $("dustChip").title = `${D.dust.name}: ${fmt(C.productRate())} per second, for the Store`; }
    set($("product"), `${fmt(Math.floor(C.s.product))} ${words().product}`);
    const verse = C.s.dawnos.won;
    set($("productRate"), verse ? `${fmt(C.productRate())} per second, for the Store` : `${fmt(C.productRate())} per second, XP x${C.xpTimes().toFixed(1)}`);
    $("cdBox").hidden = !(verse && !C.v2());
    if (verse) { setPlain($("cd"), `${fmt(Math.floor(C.s.verse.cd))} ${G.compound.name}`); setPlain($("cdRate"), `${fmt(C.cdRate())} per second, XP x${C.xpTimes().toFixed(1)}`); }
    if (iconKu !== ku()) { iconKu = ku(); $("productIcon").replaceChildren(iconKu ? productIcon(["#ff9a2e", "#e06a00", "#ffd29a", "#fff0dc"]) : productIcon()); $("productBox").classList.toggle("dust", iconKu); }
    drawDawn();
    for (const id in nav) {
      set(nav[id].lastChild, locked(id) ? `${tabName(id)}: Level ${opensAt(id)}` : tabName(id));
      nav[id].hidden = !shows(id);
      if (!shows(id) && tab === id) return open("click");
      nav[id].classList.toggle("locked", locked(id));
      nav[id].setAttribute("aria-pressed", id === tab);
      nav[id].setAttribute("aria-label", nav[id].lastChild.textContent);
      if (id === "mine") {   // how many ores are waiting to be dug out
        let b = nav[id].querySelector(".tbadge"); if (!b) { b = h("i", { class: "tbadge" }); nav[id].prepend(b); }
        const n = C.crafting() ? C.s.v2.craft.waiting.filter(w => !w.dig).length : 0; b.hidden = !n; if (b.textContent !== String(n)) b.textContent = n;
      }
    }
    for (const [b2, id] of [["arcadeBtn", "arcade"], ["storeBtn", "store"], ["lockerBtn", "locker"], ["stocksBtn", "stocks"]]) { $(b2).hidden = !C.s.dawnos.won; $(b2).setAttribute("aria-pressed", tab === id); }
    { const n = C.s.dawnos.won ? Arcade.badge() : 0, b = $("arcadeBtn").querySelector(".abadge"); b.hidden = !n; if (b.textContent !== String(n)) b.textContent = n; }   // daily tokens and challenges waiting
    $("view").closest(".panel").classList.toggle("whole", HUB.includes(tab));   // Store, Locker, Arcade and The Dawnverse: the whole pane scrolls together
    document.body.classList.toggle("hub", HUB.includes(tab));
    $("gameBtn").classList.toggle("on", !HUB.includes(tab)); $("gameBtn").setAttribute("aria-pressed", !HUB.includes(tab));
    $("dvBtn").setAttribute("aria-pressed", tab === "dawnverse"); $("boardBtn").setAttribute("aria-pressed", tab === "ranks"); $("newsBtn").setAttribute("aria-pressed", tab === "news");
    if ((tab === "store" || tab === "locker" || tab === "arcade" || tab === "stocks") && !C.s.dawnos.won) return open("click");
    { const ev = C.evOn(), n = ev ? C.evReady(ev) : 0; $("evBtn").hidden = !ev; $("evBtn").setAttribute("aria-pressed", tab === "event"); $("evDot").hidden = !n; $("evDot").textContent = n || "";
      if (tab === "event" && !ev) return open("click"); }
    $("roadBtn").hidden = !roadOpen(); $("roadBtn").setAttribute("aria-pressed", tab === "road");
    if (tab === "road" && !roadOpen()) return open("click");
    const count = Object.values(nav).filter(b => !b.hidden).length;
    $("nav").style.setProperty("--tabs", count); $("nav").classList.toggle("many", count > 5);
    document.body.classList.toggle("dawnku", ku());   // collectors turn orange like David Dust
    drawDawnos(); drawView(); drawTemu(); checkPeace(); checkDawnos();
  }

  /* ---------- leaderboard ----------
     Players are ranked by how many Dawns they have right now. The game sends
     the player's name, level and Dawns to the server on the Pi every minute.
     The player's name and secret token are kept apart from the game save,
     so Reset doesn't take them away. */
  const LB = G.leaderboard, lbOn = !!LB?.url && !LB.url.includes("YOUR-PI");
  const meKey = "dawn-clicker-player", raw = t => document.createTextNode(t);   // names aren't title-cased
  let me = {};
  try { me = JSON.parse(localStorage.getItem(meKey)) || {}; } catch { /* first visit */ }
  if (!/^[0-9a-f]{32}$/.test(me.token || "")) me = { name: me.name, token: Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("") };
  const saveMe = () => { try { localStorage.setItem(meKey, JSON.stringify(me)); } catch { /* private window */ } };
  // gifts from the developer, given by leaderboard name: checked when the game loads and when a name is set.
  // (If another popup is up, the gift waits until it's closed.)
  function checkGifts() {
    // store items from the developer (like the Developer banner): given, equipped, and shown once
    const lk = (G.gifts || []).find(g => g.look && me.name && me.name.toLowerCase() === g.to.toLowerCase() && !C.s.look.owned.includes(g.look));
    if (lk) {
      if ($("ask").open || boardEl.open) return setTimeout(checkGifts, 800);
      const c = COSMETICS.get(lk.look); if (!c) return;
      C.s.look.owned.push(lk.look); C.equip(lk.look); save(); lookChanged(c);
      popup(plain(lk.title), lk.text, [["Awesome!", null, true]]);
      $("ask").querySelector("h2").after(h("span", { class: "bnart cbn devbn" }, banner(lk.look)));
      Music.sfx("slot", 3);
      return setTimeout(checkGifts, 1500);
    }
    // badges from the developer (like OG Dawn Designer): given once, shown on their profile
    const bg = (G.gifts || []).find(g => g.badge && me.name && me.name.toLowerCase() === g.to.toLowerCase() && !C.s.badges.includes(g.badge));
    if (bg) {
      if ($("ask").open || boardEl.open) return setTimeout(checkGifts, 800);
      const b = G.badges.find(x => x.id === bg.badge); if (!b) return;
      C.s.badges.push(b.id); save(); profileSoon();
      popup(plain(bg.title), bg.text, [["Awesome!", null, true]], b.image);
      Music.sfx("slot", 3);
      return setTimeout(checkGifts, 1500);
    }
    const g = (G.gifts || []).find(g => g.dawn && me.name && me.name.toLowerCase() === g.to.toLowerCase() && !C.s.gifts.includes(g.dawn));
    if (!g) return;
    if ($("ask").open || boardEl.open) return setTimeout(checkGifts, 800);
    if (!C.giveGift(g.dawn)) return;
    save();
    const x = G.mydawns.dawns.find(d => d.id === g.dawn), canWear = C.s.dawnos.won;
    popup(plain(g.title), g.text, canWear ? [["Later"], ["Equip Her", () => { C.equipDawn(x.id); save(); draw(); C.say(`${x.name} equipped`); }, true]] : [["Awesome!", null, true]], x.image);
    Music.sfx("slot", 3);
  }
  saveMe();
  // Dawn Poker (poker.js): it needs your leaderboard name, the Pi, and your David Dust
  if (typeof DawnPoker !== "undefined") DawnPoker.init({
    token: () => me.token, name: () => me.name, url: LB?.url, fmt, say: t => C.say(t), sfx: (n, a) => Music.sfx(n, a),
    dawnPic: () => C.displayDawn()?.image || "",   // (your face at the AR poker table)
    handLook: () => ({ model: C.s.look.equip.hand || "hand-none", acc: C.s.look.equip.handacc || "handacc-none" }),   // (your hands at the AR poker table)
    ready: () => lbOn && C.s.dawnos.won, dust: () => C.s.product,
    take: n => { if (!(n > 0) || C.s.product < n) return false; C.s.product -= n; save(); draw(); Devices.used(); return true; },
    give: n => { if (n > 0) { C.s.product += n; save(); draw(); Devices.used(); } },
  });
  // the Dawn Stock Exchange (stocks.js): Dawn stocks bought and sold with David Dust
  Stocks.init({ C, save, draw: () => draw(), say: t => C.say(t), sfx: n => Music.sfx(n) });
  // the Arcade (arcade.js): Dawn Tokens, the daily login popup and the challenges
  Arcade.init({
    C, save, draw: () => draw(), say: t => C.say(t), sfx: n => Music.sfx(n), itemArt, lookChanged, openTab: () => goTo("arcade"),
    busy: () => document.hidden || !!document.querySelector("dialog[open]") || !$("cine").hidden || !$("arena").hidden || C.fighting || document.body.classList.contains("pokeropen") || Dust.active || !!$("gauntletfx"),
  });
  let board = { players: [], total: 0 }, lvBoard = { players: [], total: 0 }, lbBy = "dawns", myLRank = null, lbState = "loading", myRank = null, lastSent = "", editing = false, problem = "", lbTimer = 0;

  async function sendScore(name = me.name, force = false) {
    if (stopped) return;   // this tab stepped aside
    if (!lbOn || !name) return {};
    const body = { token: me.token, name, level: C.s.level, dawns: Math.floor(C.s.points), banner: myBanner(), profile: myProfile() }, key = JSON.stringify({ ...body, profile: { ...body.profile, sec: Math.round(Math.log10(1 + body.profile.sec)) } });
    if (!force && key === lastSent) return {};
    try {
      // Sent as plain text so the browser doesn't need to ask the server first.
      const r = await fetch(LB.url + "/score", { method: "POST", headers: { "Content-Type": "text/plain" }, body: key, keepalive: true });
      const d = await r.json();
      if (d.namedAt) { me.namedAt = d.namedAt; saveMe(); }   // names are locked for 7 days after they're picked
      if (r.ok) { lastSent = key; myRank = d.rank; myLRank = d.lrank || myLRank; drawBoardBtn(); }
      if (r.status === 429 && force) { clearTimeout(sendScore.again); sendScore.again = setTimeout(() => sendScore(name, true), 6000); }   // (too soon: a forced send tries again shortly)
      return r.status === 429 ? {} : d;
    } catch { lbState = "offline"; return { error: "The leaderboard is offline right now" }; }
  }
  async function loadBoard() {
    try {
      const [r, r2] = await Promise.all([fetch(LB.url + "/top", { cache: "no-store" }), fetch(LB.url + "/top?by=level", { cache: "no-store" }).catch(() => null)]);
      if (!r.ok) throw 0;
      board = await r.json(); lbState = "ok";
      // the Level board: verse first, then level, then Dawns (sorted here too, in case the server only knows the Dawns board)
      const lv = r2?.ok ? await r2.json() : board, vOf = p => Math.floor(p.profile?.verse || 1);
      lvBoard = { total: lv.total, players: [...(lv.players || [])].sort((a, b) => vOf(b) - vOf(a) || b.level - a.level || b.dawns - a.dawns).map((p, i) => ({ ...p, rank: i + 1 })) };
      const at2 = me.name ? lvBoard.players.findIndex(p => p.name && p.name.toLowerCase() === me.name.toLowerCase()) : -1;
      if (at2 >= 0) myLRank = at2 + 1;
      // your rank, from the list (so the button shows it right away, not only after your next score goes up)
      const at = me.name ? (board.players || []).findIndex(p => p.name && p.name.toLowerCase() === me.name.toLowerCase()) : -1;
      if (at >= 0 && (!myRank || myRank <= board.players.length)) myRank = at + 1;
      drawBoardBtn();
      if (!me.name) askName();
    } catch { lbState = "offline"; }
    if (!boardEl.querySelector(".profile")) drawBoard();   // while a player's profile is open, leave it alone (it updates after it's closed)
  }
  // someone new: once the leaderboard answers, they're asked to pick a name (no two players can have the same one)
  let asking = false;
  function askName() {
    if (asking || me.name || stopped || !lbOn) return;
    asking = true;
    (function tryNow() {
      if (me.name) { asking = false; return; }
      if (document.querySelector("dialog[open]") || !$("cine").hidden || C.fighting || document.body.classList.contains("pokeropen")) return setTimeout(tryNow, 1500);
      const taken = n => (board.players || []).some(p => p.name && p.name.toLowerCase() === n.toLowerCase());
      const input = h("input", { type: "text", maxlength: 16, placeholder: "Your Name", "aria-label": "Your name", autocomplete: "nickname" });
      const note = h("small", { class: "snote" });
      const go = h("button", { type: "submit", class: "main" }, "Choose Name");
      const NOTE = "It shows on the leaderboard and in chat, so use a nickname. You can change it in Settings once every 7 days.";
      const check = () => { const n = input.value.trim(), bad = !!n && taken(n); note.textContent = bad ? "Someone already has that name. Try another." : NOTE; note.classList.toggle("wait", bad); go.disabled = !n || bad; };
      input.oninput = check;
      const form = h("form", { class: "sname namepick", onsubmit: async e => {
        e.preventDefault();
        const n = input.value.trim(); if (!n || taken(n)) return check();
        go.disabled = true; go.textContent = "Checking...";
        const r = await sendScore(n, true);
        if (r.ok) { me.name = r.name; saveMe(); drawBoardBtn(); asking = false; $("ask").close(); Music.sfx("notice"); C.say(`Welcome, ${r.name}!`); loadBoard(); checkGifts(); return; }
        go.textContent = "Choose Name"; go.disabled = false; note.classList.add("wait");
        note.textContent = /taken/i.test(r.error || "") ? "Someone already has that name. Try another." : (r.error || "Something went wrong. Try again.");
        input.focus(); input.select();
      } }, h("div", { class: "row" }, input, go), note);
      check();
      const linkBtn = h("button", { type: "button", class: "linkbtn", onclick: () => { asking = false; $("ask").close(); Devices.enter(); } }, plain("Already playing on another device? Enter a link code"));
      // (on a Quest: look at the QR code on your computer to bring your game over)
      const scanBtn = Devices.quest() ? h("button", { type: "button", class: "scanbtn", onclick: () => { asking = false; Devices.scan(); } }, h("b", null, "Already playing on your computer?"), h("small", null, plain("Scan to Link: look at the QR code from Settings → Devices on your computer"))) : "";
      $("ask").replaceChildren(h("h2", null, "Choose Your Name"), h("p", null, plain("Welcome to Dawn Clicker! Pick a name that nobody else has.")), form, scanBtn, linkBtn);
      $("ask").oncancel = e => e.preventDefault();   // a name has to be picked
      $("ask").showModal(); setTimeout(() => input.focus(), 60);
    })();
  }
  if (lbOn) { setTimeout(() => { if (!me.name) loadBoard(); }, 2000); setInterval(() => { if (!me.name && !asking) loadBoard(); }, 60000); }   // (tries again if the leaderboard was offline)
  /* ---------- THE NEWS TAB: update notes (GAME.news) plus the developer's posts, which come live from the Pi.
     The developer (the player named in GAME.gifts' developer banner, "Cade") can post and delete right here. ---------- */
  let news = [], newsHidden = [], newsAt = 0, newsDraw = null;
  const NEWSKEY = "dawn-clicker-news-seen", isDev = () => !!me.name && me.name.trim().toLowerCase() === "cade";
  // (an update note's key is its date; the developer can hide one, which the Pi remembers for everyone)
  // (an update's own post has no date shown: the newest one stays at the top, above the latest post, until the next update)
  const allNews = () => {
    const built = (G.news || []).filter(n => !newsHidden.includes(n.t)).map(n => ({ ...n, key: n.t, t: Date.parse(n.t) / 1000, notes: typeof n.link === "string" }));   // (notes: a big update's post, with its update notes)
    const list = [...built, ...news.map(n => ({ ...n, live: true }))].sort((a, b) => b.t - a.t);
    const top = built.filter(n => n.notes).sort((a, b) => b.t - a.t)[0];
    return top ? [top, ...list.filter(n => n !== top)] : list;
  };
  function newsDot() {
    let seen = 0; try { seen = +localStorage.getItem(NEWSKEY) || 0; } catch { /* private */ }
    const newest = Math.max(0, ...allNews().map(n => n.t)); $("newsBtn").querySelector(".newsdot").hidden = !newest || newest <= seen || tab === "news";
  }
  async function loadNews() {
    if (!lbOn) return newsDot();
    try {
      const r = await fetch(LB.url + "/news", { cache: "no-store" }), d = await r.json();
      if (Array.isArray(d.news)) {
        // a post that's new since last time (or posted in the last 30 minutes, and not read yet): it's announced across the top bar
        let seen = 0; try { seen = +localStorage.getItem(NEWSKEY) || 0; } catch { /* private */ }
        let flashed = []; try { flashed = JSON.parse(localStorage.getItem(NEWSKEY + "-shown") || "[]"); } catch { /* private */ }
        const fresh = d.news.filter(n => !flashed.includes(n.id) && (newsAt ? !news.some(o => o.id === n.id) : n.t > seen && Date.now() / 1000 - n.t < 1800));
        if (fresh.length) try { localStorage.setItem(NEWSKEY + "-shown", JSON.stringify([...flashed, ...fresh.map(n => n.id)].slice(-50))); } catch { /* private */ }   // (each post is announced once)
        news = d.news; newsHidden = Array.isArray(d.hidden) ? d.hidden : []; newsAt = Date.now();
        if (fresh.length) newsWhenSeen(fresh[0]);
      }
    } catch { /* offline: the update notes still show */ }
    newsDot(); newsDraw && newsDraw();
  }
  // the popup waits until it can actually be seen: the tab showing, and no popup, fight or event covering the top bar
  function newsWhenSeen(n, tries = 0) {
    if (tries < 900 && (document.hidden || document.querySelector("dialog[open]")))
      return setTimeout(() => newsWhenSeen(n, tries + 1), 1000);
    newsFlash(n);
  }
  // the message travels only through the empty part of the top bar: right of the Dawnverse button, left of the chips and buttons
  function newsFlash(n) {
    if (document.querySelector(".newsflash")) return;
    const head = document.querySelector("header.top"), hr = head.getBoundingClientRect();
    const leftEl = [$("evBtn"), $("dvBtn"), $("verseChip"), head.querySelector("h1")].find(e => e && !e.hidden && e.offsetParent);
    const rights = [...head.querySelectorAll("button, .chip, [id$='Chip']")].filter(e => e.offsetParent && !e.hidden && e.getBoundingClientRect().left > (leftEl ? leftEl.getBoundingClientRect().right : 0) + 4);
    const from = (leftEl ? leftEl.getBoundingClientRect().right : hr.left) - hr.left + 14;
    const to = (rights.length ? Math.min(...rights.map(e => e.getBoundingClientRect().left)) : hr.right) - hr.left - 14;
    const msg = h("button", { type: "button", class: "newsflash", onclick: () => { lane.remove(); goTo("news"); } },
      h("span", { class: "nfbadge " + String(n.tag || "News").toLowerCase() }, String(n.tag || "News").toUpperCase()), h("b", { class: "nftitle" }, raw(n.title)));   // the tag is the kind of post: News, Update or Event
    const lane = h("div", { class: "newslane" + (to - from < 240 ? " narrow" : "") }, msg);
    // over a fight, the poker table or the event, the top bar is covered: it shows on top of everything instead
    const covered = C.fighting || !$("cine").hidden || document.body.classList.contains("pokeropen") || ($("arena") && !$("arena").hidden);
    if (covered) { lane.classList.add("narrow", "over"); document.body.append(lane); }
    else if (to - from >= 240) { lane.style.left = from + "px"; lane.style.width = (to - from) + "px"; head.append(lane); }
    else document.body.append(lane);   // no room in the bar (phones): it drops in just under it instead
    const badge = msg.querySelector(".nfbadge"); msg.style.setProperty("--tagw", (badge.offsetLeft + badge.offsetWidth + 8) + "px");   // the pill starts (and ends) just wide enough for its tag
    Music.sfx("notice");
    msg.addEventListener("animationend", () => lane.remove());
  }
  async function newsSend(path, body) {
    try {
      const r = await fetch(LB.url + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: me.token, ...body }) });
      const d = await r.json(); if (!r.ok) return C.say(d.error || "That didn't work");
      news = d.news || news; if (Array.isArray(d.hidden)) newsHidden = d.hidden; newsDraw && newsDraw(); newsDot(); return true;
    } catch { C.say("The news server is offline right now"); }
  }
  // a new update's built-in post (like a new version's update notes) is announced across the top bar once, the first time the game loads after it
  function newsBuiltIn() {
    const up = (G.news || []).map(n => ({ ...n, key: n.t, t: Date.parse(n.t) / 1000 })).sort((a, b) => b.t - a.t)[0];
    if (!up || Date.now() / 1000 - up.t > 14 * 86400 || newsHidden.includes(up.key)) return;
    let seen = 0, flashed = []; try { seen = +localStorage.getItem(NEWSKEY) || 0; flashed = JSON.parse(localStorage.getItem(NEWSKEY + "-shown") || "[]"); } catch { /* private */ }
    if (up.t <= seen || flashed.includes(up.key)) return;
    try { localStorage.setItem(NEWSKEY + "-shown", JSON.stringify([...flashed, up.key].slice(-50))); } catch { /* private */ }
    newsWhenSeen(up);
  }
  setTimeout(loadNews, 1500); setTimeout(newsBuiltIn, 4000); setInterval(() => loadNews(), 20000);   // new posts reach everyone within about 20 seconds
  function newsView() {
    const top = h("div", { class: "storetop" }, h("div", { class: "shophead" }, h("h2", null, "News"), h("span", { class: "snote" }, "Updates and News From the Developer")));
    const body = h("div", { class: "storebody newsbody" });
    const when = t => new Date(t * 1000).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) + " · " + new Date(t * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    // the developer's box for writing a post
    let tag = "News";
    const title = h("input", { type: "text", maxlength: 80, placeholder: "Title", "aria-label": "Post title" });
    const text = h("textarea", { maxlength: 1500, rows: 4, placeholder: "What's new?", "aria-label": "Post text" });
    const tags = ["News", "Update", "Event", "Fix"].map(t2 => h("button", { type: "button", class: "ntag " + t2.toLowerCase(), "aria-pressed": String(t2 === tag), onclick: () => { tag = t2; tags.forEach(b => b.setAttribute("aria-pressed", String(b.textContent === tag))); } }, t2));
    const post = h("button", { type: "submit", class: "main" }, "Post");
    const compose = h("form", { class: "ncompose card", onsubmit: async e => {
      e.preventDefault(); if (!title.value.trim() || !text.value.trim()) return C.say("A post needs a title and some text");
      post.disabled = true; post.textContent = "Posting...";
      if (await newsSend("/news", { tag, title: title.value, text: text.value })) {
        title.value = text.value = ""; C.say("Posted! Everyone sees it now");
        const mine = news[0]; if (mine) { try { const sh = JSON.parse(localStorage.getItem(NEWSKEY + "-shown") || "[]"); localStorage.setItem(NEWSKEY + "-shown", JSON.stringify([...sh, mine.id].slice(-50))); } catch { /* private */ } newsWhenSeen(mine); }   // you see the popup too
      }
      post.disabled = false; post.textContent = "Post";
    } }, h("div", { class: "nchead" }, h("b", null, "Post to the News"), h("small", null, plain("Only you can see this box. Posts show up for everyone right away."))), h("div", { class: "ntags" }, tags), title, text, h("div", { class: "nrow" }, post));
    let key = "";
    function paint() {
      const list = allNews(), k = list.map(n => n.id || n.key).join() + isDev();
      if (k === key) return; key = k;
      body.replaceChildren(...(isDev() && lbOn ? [compose] : []), ...(list.length ? list.map(n => h("article", { class: "nitem card" },
        h("div", { class: "nmeta" }, h("span", { class: "ntag " + n.tag.toLowerCase() }, n.tag), n.notes ? "" : h("small", null, when(n.t)),
          isDev() && lbOn ? h("button", { type: "button", class: "small danger ndel", onclick: async () => { if (confirm(`Delete "${n.title}" from the News for everyone?`) && await newsSend("/news/delete", n.live ? { id: n.id } : { key: n.key })) C.say("Deleted for everyone"); } }, "Delete") : ""),
        h("h3", null, raw(n.title)), h("p", { class: "ntext" }, document.createTextNode(n.text)),
        // a built-in post can link to a page that comes with the game (like the full update notes)
        typeof n.link === "string" && /^notes\/[\w-]+\.html$/.test(n.link) ? h("a", { class: "nlink", href: n.link, target: "_blank", rel: "noopener" }, n.linkText || "Read More") : "")) : [h("p", { class: "storeintro" }, plain("No news yet."))]));
      try { localStorage.setItem(NEWSKEY, String(Math.max(...list.map(n => n.t), 0))); } catch { /* private */ }
      newsDot();
    }
    newsDraw = () => { if (body.isConnected) paint(); };
    if (Date.now() - newsAt > 10000) loadNews();
    const fast = setInterval(() => { if (!body.isConnected) return clearInterval(fast); loadNews(); }, 15000);   // while the News is open, new posts show up within 15 seconds
    return [[top, body], paint];
  }
  // the button at the top right: "My Profile", which opens your own profile (where you can edit it)
  const drawBoardBtn = () => {
    const b = $("rankBtn"); if (!b) return;
    b.replaceChildren(h("span", { class: "rkname" }, "My Profile")); b.setAttribute("aria-label", "My Profile");
  };
  function openMyProfile() {
    if (!me.name) { showBoard(true); return C.say("Pick a name in Settings to get a profile"); }
    showBoard(true);
    const mine = board.players.find(p => p.name.toLowerCase() === me.name.toLowerCase());
    showProfile(mine || { rank: myRank || "–", name: me.name, level: C.s.level, dawns: Math.floor(C.s.points), banner: myBanner() }, true, false, true);
  }

  // the stats your mini profile can show other players: each one can be made private (C.s.phide)
  const PSTATS = [["sec", "Per Second"], ["stage", "Phase"], ["clicking", "Clicking As"], ["force", D.armyName], ["collectors", "Recruited Dawn Force"],
    ["items", "Store Items"], ["gifs", "Chat GIFs"], ["badges", "Badges"], ["vlevels", "Verse Levels"], ["since", "Playing Since"], ["seen", "Last Seen"]];
  const pShown = k => !C.s.phide.includes(k);
  // the stats in the list under the profile GIF, in the order the player chose (any left out go at the end)
  const PROWS = [["stage", "Phase"], ["clicking", "Clicking As"], ["collectors", "Recruited Dawn Force"], ["items", "Store Items"], ["gifs", "Chat GIFs"]];
  const rowOrder = o => { const ks = PROWS.map(([k]) => k), got = (Array.isArray(o) ? o : []).filter((k, i, a) => ks.includes(k) && a.indexOf(k) === i); return [...got, ...ks.filter(k => !got.includes(k))]; };
  function myProfile() {
    const all = allProfile(), out = {};
    for (const [k, v] of Object.entries(all)) {
      const key = k === "legacy" ? "vlevels" : k === "sdwins" || k === "dawnos" || k === "soldier" ? "badges" : k;
      if (!PSTATS.some(([x]) => x === key) || pShown(key)) out[k] = v;
    }
    if (!pShown("since")) out.nosince = true;
    if (!pShown("seen")) out.noseen = true;
    if (C.s.pgif && window.ChatGifs?.mine().some(([id]) => id === C.s.pgif)) out.pgif = C.s.pgif;
    if (C.s.porder.length) out.porder = rowOrder(C.s.porder);   // a GIF they picked (one they own)
    return out;
  }
  // a change to your profile goes to the leaderboard a moment later (a few quick taps are one send)
  let profTimer = 0;
  const profileSoon = () => { clearTimeout(profTimer); profTimer = setTimeout(() => sendScore(me.name, true), 2500); };
  function allProfile() {
    const won = C.s.dawnos.won, who = won ? C.shownDawn() : C.form().now;
    const gifs = C.s.look.owned.filter(id => COSMETICS.get(id)?.kind === "gif").length;
    return { ...(won ? { verse: C.s.vn } : {}), ...(verseLevels().length ? { vlevels: verseLevels(), legacy: verseLevels()[0] } : {}), stage: won ? stg().name : C.form().now.name, clicking: who?.name || "Dawn", ...(won && C.displayDawn().id !== who?.id ? { shows: C.displayDawn().name } : {}), sec: Math.floor(C.rate.sec), force: C.armySize(),
      clicks: C.s.stats.clicks, time: Math.floor(C.s.stats.time), earned: Math.floor(C.s.stats.earned),   // (only for the Global Stats totals: never on a profile)
      collectors: G.army.servants.reduce((t, a) => t + C.dist(a), 0), items: C.s.look.owned.filter(id => !COSMETICS.get(id)?.free).length - gifs, gifs,
      ...(C.s.look.equip.border && C.s.look.equip.border !== "border-none" ? { border: C.s.look.equip.border } : {}),
      ...(C.s.badges.length ? { badges: [...C.s.badges] } : {}),
      ...(C.s.verse.wins > 1 ? { sdwins: C.s.verse.wins } : {}),   // Soldier Dawn beaten more than once: shown on her badge   // (the Dawnos and Soldier Dawn flags below are for older games)
      ...(won ? { dawnos: true } : {}), ...(C.beaten() ? { soldier: true } : {}) };
  }
  // a player's mini profile: tap their row on the leaderboard
  const dawnPic = name => G.verse2.stages.some(x => x.name === name) ? (G.verse2.stages.find(x => x.name === name).image || G.verse2.placeholder) : (name = { "Normal Dawn": "Dawn", "Donnie Butcher": "Donny Butcher" }[name] || name, G.mydawns.dawns.find(x => x.name === name)?.image) || G.forms.find(f => f.name === name)?.image || G.forms[0].image;
  const ago = t => { const s = Math.max(0, Date.now() / 1000 - t); return s < 90 ? "just now" : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} hours ago` : `${Math.round(s / 86400)} days ago`; };
  function showProfile(p, mine, quiet, solo) {   // (solo: opened from My Profile, so closing it closes the leaderboard too)
    const el = boardEl; el.querySelector(".profile")?.remove();
    const pr = mine ? myProfile() : (p.profile || {}), bn = mine ? myBanner() : p.banner, lvl = Number(p.level).toLocaleString("en-US");
    const stat = (label, value) => value == null ? "" : h("div", { class: "pstat" }, h("small", null, label), h("b", null, value));
    const close = h("button", { type: "button", class: "pclose", "aria-label": "Close" }, "✕");
    // the border from the shop goes around their Dawn picture too
    const frame = COSMETICS.get(pr.border)?.kind === "border" && pr.border !== "border-none" ? ` borderart ${pr.border}` : "";
    // when the player joined: from this row, or remembered from an earlier board where you were on it
    let since = p.since;
    try { if (mine && since) localStorage.setItem("dawn-clicker-since", since); if (mine && !since) since = Number(localStorage.getItem("dawn-clicker-since")) || 0; } catch {}
    if (pr.nosince) since = 0;
    const joined = since ? `Playing since ${new Date(since * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}` : "";
    // their badges: coins in a pane that scrolls sideways (older games only sent "beat Dawnos / Soldier Dawn" flags, so those count too)
    const ids = new Set([...(Array.isArray(pr.badges) ? pr.badges : []), ...(pr.dawnos ? ["dawnos"] : []), ...(pr.soldier ? ["soldier"] : [])]);
    const earned = G.badges.filter(b => ids.has(b.id));
    const times = b => b.id === "soldier" && pr.sdwins > 1 ? Math.floor(pr.sdwins) : 0;   // how many times, on the Soldier Down badge
    const coins = earned.map(b => h("span", { class: "pcoin", title: `${b.name}: ${b.how}${times(b) ? ` (x${times(b)})` : ""}`, tabindex: "0" },
      h("img", { src: b.image, alt: "" }), times(b) ? h("b", { class: "pcount" }, `x${times(b)}`) : "", h("small", null, plain(b.name))));
    /* THE PROFILE CARD: a centered player card. The banner is a band across the top, the Dawn picture sits in a circle over it,
       then the name, a line of rank / verse / level, three big numbers, the profile GIF, the details, badges and a footer.
       On your own card, Edit opens the editor in place of the card (what other players see, and your profile GIF). */
    const gif = pr.pgif && /^[a-z0-9-]{1,30}$/.test(pr.pgif) ? pr.pgif : "";
    const vls = (Array.isArray(pr.vlevels) && pr.vlevels.length ? pr.vlevels : pr.legacy ? [pr.legacy] : []);
    const big = [[G.currency, fmt(p.dawns)], ["Per Second", pr.sec != null ? fmt(pr.sec) : null], [D.armyName, pr.force != null ? fmt(pr.force) : null]].filter(([, v]) => v != null);
    const rowOf = { stage: [["Phase", pr.stage ? plain(pr.stage) : null]], clicking: [["Clicking As", pr.clicking ? plain(pr.clicking) : null]], collectors: [["Recruited Dawn Force", pr.collectors != null ? fmt(pr.collectors) : null]],
      items: [["Store Items", pr.items != null ? fmt(pr.items) : null]], gifs: [["Chat GIFs", pr.gifs != null ? fmt(pr.gifs) : null]] };
    const rows = rowOrder(mine ? C.s.porder : pr.porder).flatMap(k => rowOf[k]).filter(([, v]) => v != null);
    const showBadges = !(mine && !pShown("badges")) && earned.length;
    const meta = [`#${p.rank}`, pr.verse >= 2 ? `Verse ${Math.floor(pr.verse)}` : "", `Level ${lvl}`].filter(Boolean).join("  ·  ");
    const view = h("div", { class: "pv-view" },
      h("div", { class: "pv-band" }, banner(COSMETICS.get(bn)?.kind === "banner" ? bn : "banner-none")),
      h("div", { class: "pv-who" },
        h("span", { class: "ppic pv-pic" + frame }, photo({ image: dawnPic(pr.shows || pr.clicking), name: pr.shows || pr.clicking || "Dawn" })),
        h("h3", { class: "pv-name" }, raw(p.name), mine ? h("span", { class: "pv-you" }, "You") : ""),
        h("p", { class: "pv-meta" }, meta)),
      h("div", { class: "pv-big" }, ...big.map(([k, v]) => h("div", null, h("b", null, v), h("small", null, k)))),
      // the level each finished verse ended at: its own card
      vls.length ? h("section", { class: "pv-verses" }, h("h4", null, "Verse Levels"),
        h("div", { class: "pv-vrow" }, ...vls.map((lv, k) => h("div", { class: "pv-vtile" }, h("small", null, `Verse ${k + 1}`), h("b", null, Math.floor(Number(lv)).toLocaleString("en-US")))))) : "",
      gif ? h("figure", { class: "pv-gif" }, h("img", { src: `images/gifs/${gif}.gif`, alt: plain(window.ChatGifs?.name[gif] || "Profile GIF"), loading: "lazy" })) : "",
      rows.length ? h("dl", { class: "pv-rows" }, ...rows.flatMap(([k, v]) => [h("dt", null, k), h("dd", null, v)])) : "",
      showBadges ? h("section", { class: "pv-badges" }, h("h4", null, `Badges · ${earned.length}`),
        h("div", { class: "pv-coins", role: "list" }, ...earned.map(b => h("span", { class: "pv-coin", role: "listitem", tabindex: "0", title: `${b.name}: ${b.how}${times(b) ? ` (x${times(b)})` : ""}` },
          h("img", { src: b.image, alt: b.name }), times(b) ? h("b", null, `x${times(b)}`) : "")))) : "",
      h("p", { class: "pv-foot" }, plain([joined, !mine && p.seen ? `Seen ${ago(p.seen)}` : ""].filter(Boolean).join("  ·  "))),
      mine ? h("button", { type: "button", class: "pv-editbtn", onclick: () => { view.hidden = true; editor.hidden = false; } }, "Edit Profile") : "");
    const editor = h("div", { class: "pv-editor", hidden: true });
    if (mine) editor.append(
      h("div", { class: "pv-edhead" }, h("button", { type: "button", class: "pv-back", "aria-label": "Back to your profile", onclick: () => { editor.hidden = true; view.hidden = false; } }, "‹"), h("h3", null, "Edit Profile")),
      h("h4", null, "Shown to Other Players"),
      h("div", { class: "pv-toggles" }, ...PSTATS.map(([k, label]) => h("label", { class: "pv-toggle" }, h("span", null, plain(label)),
        h("input", { type: "checkbox", role: "switch", checked: pShown(k), onchange: e => { C.s.phide = e.target.checked ? C.s.phide.filter(x => x !== k) : [...C.s.phide, k]; save(); profileSoon(); reopen(); } })))),
      h("p", { class: "pv-note" }, plain("Your name, rank, level and Dawns are always shown.")),
      h("h4", null, "Order of Your Stats"),
      orderList(),
      h("p", { class: "pv-note" }, plain("Drag a stat up or down to move it in the list under your profile GIF.")),
      ...(window.ChatGifs ? [h("h4", null, "Profile GIF"),
        h("div", { class: "pv-gifs" }, h("button", { type: "button", class: "pv-gopt none" + (!C.s.pgif ? " on" : ""), "aria-pressed": String(!C.s.pgif), onclick: () => setPgif("") }, "None"),
          ...window.ChatGifs.mine().map(([id, name]) => h("button", { type: "button", class: "pv-gopt" + (C.s.pgif === id ? " on" : ""), "aria-pressed": String(C.s.pgif === id), title: name, "aria-label": name, onclick: () => setPgif(id) },
            h("img", { src: `images/gifs/${id}.gif`, alt: "", loading: "lazy" }))))] : []));
    const card = h("div", { class: "pcard pv", role: "dialog", "aria-label": `${p.name}'s profile` }, close, view, editor);
    // the stats in the list, in your order: drag one by its handle (or use the arrows) to move it
    function orderList() {
      const order = rowOrder(C.s.porder), label = k => PROWS.find(([x]) => x === k)[1];
      const setOrder = o => { C.s.porder = o; save(); profileSoon(); };
      const move = (i, j) => { if (j < 0 || j >= order.length) return; const o = [...order]; o.splice(j, 0, o.splice(i, 1)[0]); setOrder(o); reopen(); };
      const list = h("ol", { class: "pv-order" }, ...order.map((k, i) => h("li", { class: "pv-ord" + (pShown(k) ? "" : " off"), "data-k": k },
        h("span", { class: "pv-grip", "aria-hidden": "true", onpointerdown: e => drag(e, e.currentTarget.parentElement) }, "⋮⋮"),
        h("span", { class: "pv-olabel" }, plain(label(k)), pShown(k) ? "" : h("small", null, "Hidden")),
        h("button", { type: "button", class: "pv-arrow", "aria-label": `Move ${label(k)} up`, disabled: i === 0, onclick: () => move(i, i - 1) }, "↑"),
        h("button", { type: "button", class: "pv-arrow", "aria-label": `Move ${label(k)} down`, disabled: i === order.length - 1, onclick: () => move(i, i + 1) }, "↓"))));
      function drag(e, li) {
        e.preventDefault(); li.setPointerCapture?.(e.pointerId);
        const items = () => [...list.children], startY = e.clientY; let dy = 0;
        li.classList.add("dragging");
        const onMove = ev => {
          dy = ev.clientY - startY; li.style.transform = `translateY(${dy}px)`;
          const r = li.getBoundingClientRect(), mid = r.top + r.height / 2;
          for (const o of items()) {
            if (o === li) continue;
            const q = o.getBoundingClientRect();
            if (o.compareDocumentPosition(li) & Node.DOCUMENT_POSITION_FOLLOWING ? mid < q.top + q.height / 2 : mid > q.top + q.height / 2) {   // passed it: swap places
              const before = li.getBoundingClientRect().top;
              if (mid < q.top + q.height / 2) list.insertBefore(li, o); else list.insertBefore(li, o.nextSibling);
              const shift = li.getBoundingClientRect().top - before; dy -= shift; li.style.transform = `translateY(${dy}px)`;
              break;
            }
          }
        };
        const onUp = () => {
          removeEventListener("pointermove", onMove); removeEventListener("pointerup", onUp); removeEventListener("pointercancel", onUp);
          li.classList.remove("dragging"); li.style.transform = "";
          const o = items().map(x => x.dataset.k); if (o.join() !== order.join()) { setOrder(o); reopen(); }
        };
        addEventListener("pointermove", onMove); addEventListener("pointerup", onUp); addEventListener("pointercancel", onUp);
      }
      return list;
    }
    // after a change, the card redraws with the editor still open
    function reopen() { showProfile(p, mine, true, solo); boardEl.querySelector(".pv-editbtn")?.click(); }
    function setPgif(id) { C.s.pgif = id; save(); profileSoon(); reopen(); }
    const shut = () => { wrap.remove(); if (solo) showBoard(false); };
    const wrap = h("div", { class: "profile" + (solo ? " solo" : ""), onclick: e => { if (e.target === wrap) shut(); } }, card);
    close.onclick = shut;
    el.append(wrap); if (!quiet) { close.focus(); Music.sfx("notice"); }
  }
  C.named = () => !!me.name;
  C.onEvDone = (e, c) => { C.say(`${e.name} challenge done: ${c.name}! Claim it on the event page`); Music.sfx("notice"); };
  const myBanner = () => (C.s.dawnos.won || C.s.look.equip.banner === "banner-dev") && COSMETICS.get(C.s.look.equip.banner) ? C.s.look.equip.banner : "banner-none";
  // Each row: the player's banner behind it, with their level big and faded on the left
  /* THE RANKS: your standing on top (your rank, and how far it is to the player above you), the top three as big cards with their
     banners, then everyone else as clean rows (rank, Dawn picture, name, verse and level, Dawns). Any player opens their profile. */
  const isMe = p => !!me.name && p.name.toLowerCase() === me.name.toLowerCase();
  const picOf = p => { const n = isMe(p) ? (myProfile().shows || myProfile().clicking) : (p.profile?.shows || p.profile?.clicking); return photo({ image: dawnPic(n), name: n || "Dawn" }); };
  const meta = p => { if (lbBy === "level") return `${fmt(p.dawns)} ${G.currency}`; const vn = Math.floor((isMe(p) ? myProfile().verse : p.profile?.verse) || 0); return `${vn ? `Verse ${vn} · ` : ""}Level ${Number(p.level).toLocaleString("en-US")}`; };
  const bannerOf = p => { const pick = isMe(p) ? myBanner() : p.banner; return COSMETICS.get(pick)?.kind === "banner" ? pick : "banner-none"; };
  const openP = p => showProfile(p, isMe(p));
  const keyOpen = p => e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openP(p); } };
  function row(p, mine) {
    const bn = bannerOf(p);
    return h("li", { class: `rk-row${mine ? " me" : ""}${bn !== "banner-none" ? " has-bn" : ""}`, tabindex: "0", role: "button", "aria-label": `${p.name}'s profile`, onclick: () => openP(p), onkeydown: keyOpen(p) },
      bn !== "banner-none" ? h("span", { class: "rk-bn", "aria-hidden": "true" }, banner(bn)) : "",
      h("span", { class: "rk-no" }, String(p.rank)),
      h("span", { class: "rk-av" }, picOf(p)),
      h("span", { class: "rk-who" }, h("b", null, raw(p.name), mine ? h("span", { class: "rk-you" }, "You") : "", COSMETICS.get(bn)?.text ? h("span", { class: "rk-bntag" }, COSMETICS.get(bn).text) : ""), h("small", null, meta(p))),
      amt(p, "rk-amt"));
  }
  // what a row ranks by: Dawns, or the level (with the verse under it)
  const amt = (p, cls) => lbBy === "level" ? h("span", { class: cls }, h("b", null, `Level ${Number(p.level).toLocaleString("en-US")}`), h("small", null, `Verse ${Math.floor((isMe(p) ? myProfile().verse : p.profile?.verse) || 1)}`))
    : h("span", { class: cls }, h("b", null, fmt(p.dawns)), h("small", null, G.currency));
  // the top three: big cards with their banners
  const cur = () => lbBy === "level" ? lvBoard : board, curRank = () => lbBy === "level" ? myLRank : myRank;
  function podium() {
    const top = cur().players.slice(0, 3);
    if (!top.length) return "";
    const card = (p, place) => h("button", { type: "button", class: `rk-top p${place}${isMe(p) ? " me" : ""}`, onclick: () => openP(p) },
      h("span", { class: "rk-tbn", "aria-hidden": "true" }, banner(bannerOf(p))),
      h("span", { class: "rk-medal" }, `#${place}`),
      h("span", { class: "rk-tav" }, picOf(p)),
      h("b", { class: "rk-tname" }, raw(p.name)), h("small", { class: "rk-tmeta" }, meta(p)),
      amt(p, "rk-tamt"));
    return h("div", { class: "rk-podium", "aria-label": "Top three" }, ...top.map((p, k) => card(p, k + 1)));
  }
  // your standing: your rank, and what it takes to pass the player above you
  function standing() {
    if (!me.name) return h("div", { class: "rk-mine join" }, h("div", null, h("b", null, "Join the Ranks"), h("small", null, plain("Pick a name in Settings to show up here. Your name is public, so use a nickname."))),
      h("button", { type: "button", class: "small main", onclick: () => { showBoard(false); openSettings(); } }, "Pick a Name"));
    const rk = curRank(), B = cur();
    const mineRow = B.players.find(isMe) || { rank: rk || "–", name: me.name, level: C.s.level, dawns: Math.floor(C.s.points), banner: myBanner() };
    const above = rk > 1 ? B.players.find(p => p.rank === rk - 1) : null;
    const lvGap = above && Math.floor(above.profile?.verse || 1) === Math.floor(myProfile().verse || 1) ? Math.max(1, above.level - mineRow.level) : 0;
    const gapText = !above ? meta(mineRow) : lbBy === "level" ? (lvGap ? `${lvGap.toLocaleString("en-US")} level${lvGap === 1 ? "" : "s"} to pass ${above.name}` : `Next up: ${above.name}`) : `${fmt(Math.max(0, above.dawns - mineRow.dawns))} ${G.currency} to pass ${above.name}`;
    return h("div", { class: "rk-mine" },
      h("span", { class: "rk-mav" }, picOf(mineRow)),
      h("div", { class: "rk-mwho" }, h("small", null, "Your Rank"), h("b", null, rk ? `#${fmt(rk)}` : "Not ranked yet"),
        h("span", null, plain(rk === 1 ? "You're at the top!" : gapText))),
      h("button", { type: "button", class: "small", onclick: () => openP(mineRow) }, "My Profile"));
  }
  function drawBoard() {
    const el = boardEl;
    if (!el.open) return;
    const B = cur(), rk = curRank();
    const rest = B.players.slice(3).map(p => row(p, isMe(p)));
    if (me.name && rk > B.players.length && B.players.length)
      rest.push(h("li", { class: "rk-gap", "aria-hidden": "true" }, "⋯"), row({ rank: rk, name: me.name, level: C.s.level, dawns: Math.floor(C.s.points), banner: myBanner() }, true));
    const note = lbState === "offline" ? "The leaderboard is offline right now. Your game still saves."
      : lbState === "loading" ? "Loading…" : !board.players.length ? "No one is on the leaderboard yet. Be the first!" : "";
    const keepProfile = el.querySelector(".profile");   // a profile that's open stays open when the board refreshes
    queueMicrotask(() => keepProfile && !el.querySelector(".profile") && el.append(keepProfile));
    el.replaceChildren(h("div", { class: "binner rk" },   // padding lives in here, so a click on the dialog itself means outside
      h("div", { class: "rk-head" }, h("h2", null, "Ranks"), h("span", { class: "rk-count" }, plain(board.total || board.players.length ? `${fmt(board.total || board.players.length)} players` : "")),
        h("div", { class: "rk-by", role: "tablist", "aria-label": "Leaderboard" }, [["dawns", "Dawns"], ["level", "Level"]].map(([id, label]) =>
          h("button", { type: "button", role: "tab", "aria-selected": String(lbBy === id), onclick: () => { if (lbBy !== id) { lbBy = id; drawBoard(); } } }, label)))),
      standing(),
      h("div", { class: "bbody" }, podium(), rest.length ? h("ol", { class: "rk-list", start: 4 }, ...rest) : ""),
      note ? h("p", { class: `bnote${lbState === "offline" ? " off" : ""}` }, plain(note)) : ""));
  }
  // The leaderboard is a pop-up window. Esc, the × or clicking outside it closes it.
  function showBoard(open) {
    const el = boardEl;
    if (open && !el.open) {
      openTab("ranks"); el.show();
      lbState = board.players.length ? lbState : "loading"; drawBoard();
      sendScore().then(loadBoard);
      clearInterval(lbTimer); lbTimer = setInterval(loadBoard, LB.refresh * 1000);
    } else if (!open && el.open) { el.close(); openTab(lastGameTab()); }
  }
  boardEl.addEventListener("close", () => { clearInterval(lbTimer); editing = false; problem = ""; });
  // Global Chat (chat.js) uses the leaderboard name and token
  window.DawnPlayer = {
    me: () => ({ name: me.name, token: me.token }),
    settings: () => openSettings(),   // the only place a name is picked or changed
    dawnPic: name => dawnPic(name),   // a Dawn's picture, by her name (for players' pictures in the chat)
    myDawn: () => myProfile().shows || myProfile().clicking,
    async join(name) {
      const d = await sendScore(name, true);
      if (d.ok) { me.name = d.name; saveMe(); drawBoardBtn(); }
      return d;
    },
  };
  if (lbOn) {
    $("boardBtn").hidden = false; $("rankBtn").hidden = false; drawBoardBtn();
    $("boardBtn").onclick = () => showBoard(true);
    setInterval(() => sendScore(), LB.every * 1000);
    addEventListener("pagehide", () => sendScore());
    if (me.name) setTimeout(() => sendScore(), 3000);
  }

  /* ---------- reset ---------- */
  const askReset = () => popup("Reset the game?", "Dawn goes back to level 1, and you lose your Dawns, upgrades and army. You can't undo this.",
    [["Cancel"], ["Reset", () => {
      try { for (const k of [SAVES.backup, SAVES.prefight, SAVES.broken]) localStorage.removeItem(k); } catch { /* private */ }
      backupBest = 0; C.load(null); open("click"); save();
    }, true]]);

  /* ---------- settings ----------
     Sound, how numbers look, resetting the game, and (at the bottom) the leaderboard name, which can change once every 7 days. */
  const NAME_LOCK = 7 * 86400, NUMKEY = G.saveKey + "-numbers";
  try { C.sci = localStorage.getItem(NUMKEY) === "sci"; } catch { /* private */ }
  const nameWait = () => me.name && me.namedAt ? Math.max(0, me.namedAt + NAME_LOCK - Date.now() / 1000) : 0;
  /* ---------- DAWN CLICKER AS A BROWSER APP (manifest.webmanifest and sw.js): an Install button in Settings,
     and once, after a few minutes of play, a popup asking if they'd like to install it ---------- */
  /* ---------- YOUR DEVICES: one game on your computer, your Quest and anywhere else ----------
     Every device with your player shares one cloud save on the Pi. "Link Another Device" makes a 6-letter code;
     typing it on the other device (Settings → Devices, or the name popup) moves your player there. After that
     the newest game wins: when another device has played more recently, you're asked to load it. */
  const Devices = (() => {
    const DEV = "dawn-clicker-device", AT = G.saveKey + "-at", UA = navigator.userAgent;
    let device = "";
    try {
      device = localStorage.getItem(DEV) || "";
      if (!device) { device = (/OculusBrowser|Quest/i.test(UA) ? "Quest" : /iPhone|Android.*Mobile/i.test(UA) ? "Phone" : /iPad|Android/i.test(UA) ? "Tablet" : "Computer") + "-" + Math.random().toString(36).slice(2, 8); localStorage.setItem(DEV, device); }
    } catch { device = "Computer-x"; }
    const kind = d => (d || "").split("-")[0] || "device";
    const localAt = () => { try { return +localStorage.getItem(AT) || 0; } catch { return 0; } };
    // "lastSync": the cloud save (stamped by the Pi's clock) this device last uploaded or loaded. A cloud save newer than that,
    // from another device, means you played there since: you're asked which game to keep, and nothing is overwritten until you choose
    const SYNC = G.saveKey + "-sync";
    let lastRaw = "", asked = 0, cloudSeen = 0, lastSync = 0, upping = false;
    try { lastSync = +localStorage.getItem(SYNC) || 0; } catch { /* private */ }
    const setSync = at => { lastSync = at; cloudSeen = Math.max(cloudSeen, at); keep(SYNC, String(at)); };
    // only the device you're actually using sends its game up (an open one that's just earning in the background doesn't)
    let used = false;
    for (const ev of ["pointerdown", "keydown", "touchstart"]) addEventListener(ev, () => { used = true; }, { capture: true, passive: true });
    const reach = () => lbOn && !!LB?.url && !stopped;
    const on = reach;
    const newerElsewhere = c => c.at && c.at > lastSync + 1 && c.device !== device && c.data;
    async function down(token = me.token) {
      const r = await fetch(`${LB.url}/save?token=${token}`, { cache: "no-store" });
      if (!r.ok) throw new Error("The cloud save can't be reached right now");
      return r.json();
    }
    async function up(force) {
      if (!on() || upping) return false;
      const raw = JSON.stringify(C.s);
      if (!force && (raw === lastRaw || !used)) return true;
      upping = true;
      try {
        if (!force) { const c = await down(); if (newerElsewhere(c)) { offer(c); return false; } }   // (never write over a newer game from your other device)
        const r = await fetch(LB.url + "/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: me.token, device, data: raw }) });
        const d = await r.json().catch(() => ({}));
        if (r.ok && d.at) { lastRaw = raw; setSync(d.at); used = false; return true; }
      } catch { /* offline: next time */ } finally { upping = false; }
      return false;
    }
    const ago = at => { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : `${Math.round(m / 1440)} days ago`; };
    const about = data => { try { const d = JSON.parse(data); return `Level ${Math.floor(d.level || 1).toLocaleString()} · ${fmt(Math.floor(d.points || 0))} Dawns`; } catch { return ""; } };
    // put a game from another device here, then start again with it
    function use(data, at) {
      try { JSON.parse(data); } catch { return C.say("That save couldn't be loaded"); }
      stopped = true;   // (so this page doesn't save over it on the way out)
      keep(SAVES.main, data); keep(SAVES.backup, data); keep(AT, String(Date.now())); keep(G.saveKey + "-seen", String(Date.now())); keep(SYNC, String(at));
      location.replace(location.pathname);
    }
    // a newer game on another device: ask before swapping
    function offer(c) {
      if (asked === c.at || !c.data) return;
      if (document.querySelector("dialog[open]")) return setTimeout(() => offer(c), 2000);
      asked = c.at;
      popup(`Newer Game on Your ${kind(c.device)}`, `Your ${kind(c.device)} played ${ago(c.at)}: ${about(c.data)}. This ${kind(device)}: ${about(JSON.stringify(C.s))}. Load the newer game here?`,
        [["Keep This One", () => { up(true); }], ["Load It", () => use(c.data, c.at), true]]);
    }
    async function check() {
      if (!on()) return;
      try {
        const c = await down();
        if (!c.at) return up(true);            // nothing in the cloud yet
        if (newerElsewhere(c)) return offer(c);   // you played on another device since
        cloudSeen = Math.max(cloudSeen, c.at);
        up();
      } catch { /* offline */ }
    }
    const isQuest = /OculusBrowser|Quest/i.test(UA);
    // the QR code tools load only when they're needed
    const libs = {};
    const lib = (src, name) => libs[name] || (libs[name] = new Promise((ok, no) => {
      if (window[name]) return ok(window[name]);
      const sc = document.createElement("script"); sc.src = src; sc.onload = () => ok(window[name]);
      sc.onerror = () => { delete libs[name]; no(new Error("The QR code tools couldn't load. Try again")); }; document.head.append(sc);
    }));
    async function newCode() {
      save(); await up(true);
      const r = await fetch(LB.url + "/link/make", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: me.token }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error || "Couldn't make a code. Try again");
      return d;
    }
    const linkUrl = code => location.origin + location.pathname + "?link=" + code;
    const show = (...kids) => { $("ask").replaceChildren(...kids); $("ask").oncancel = null; if (!$("ask").open) $("ask").showModal(); };
    // LINK ANOTHER DEVICE: a QR code for a Quest 3, or a code to type on any other device
    function make() {
      if (!on()) return C.say("Linking needs the leaderboard server, which can't be reached right now");
      show(h("h2", null, "Link Another Device"), h("p", null, plain("Play the same game here and on your other device.")),
        h("div", { class: "linkpick" },
          h("button", { type: "button", class: "linkopt main", onclick: () => showQR() }, h("b", null, "Link Quest 3"), h("small", null, plain("Show a QR code, then just look at it from your Quest"))),
          h("button", { type: "button", class: "linkopt", onclick: () => showCode() }, h("b", null, "Use a Code"), h("small", null, plain("Type a 6-letter code on your other device")))),
        h("div", { class: "row" }, h("button", { type: "button", onclick: () => $("ask").close() }, "Cancel")));
    }
    async function showCode(d) {
      if (!d) { try { d = await newCode(); } catch (e) { return C.say(e.message); } }
      show(h("h2", null, "Link Another Device"),
        h("p", null, plain(`On your other device, open Dawn Clicker, go to Settings → Devices → Enter a Code, and type this code. It works once, for ${d.minutes} minutes.`)),
        h("div", { class: "linkcode", "aria-label": "Link code " + d.code.split("").join(" ") }, d.code.slice(0, 3), h("span"), d.code.slice(3)),
        h("small", { class: "snote" }, plain("Or open this address on it: "), h("b", { class: "linkurl" }, document.createTextNode(linkUrl(d.code)))),
        h("div", { class: "row" }, h("button", { class: "main", onclick: () => $("ask").close() }, "Done")));
    }
    // LINK QUEST 3: a QR code of the link address (a phone's camera can open it too)
    async function showQR() {
      let d, QR;
      try { [d, QR] = await Promise.all([newCode(), lib("lib/qrcode.min.js", "qrcode")]); } catch (e) { return C.say(e.message); }
      const q = QR(0, "M"); q.addData(linkUrl(d.code)); q.make();
      const n = q.getModuleCount(), quiet = 4, px = 8, cv = document.createElement("canvas"), g = cv.getContext("2d");
      cv.width = cv.height = (n + quiet * 2) * px; g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = "#0b0820";
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect((c + quiet) * px, (r + quiet) * px, px, px);
      cv.className = "linkqrimg"; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "QR code to link your Quest");
      show(h("h2", null, "Link Quest 3"),
        h("p", null, plain("On your Quest, open Dawn Clicker in the Meta Quest Browser and choose Scan to Link (on the name screen, or Settings → Devices). Then look at this code.")),
        h("div", { class: "linkqr" }, cv),
        h("small", { class: "snote" }, plain(`It works once, for ${d.minutes} minutes. Can't scan? Type ${d.code} in Settings → Devices → Enter a Code.`)),
        h("div", { class: "row" }, h("button", { type: "button", onclick: () => showQR() }, "New Code"), h("button", { class: "main", onclick: () => $("ask").close() }, "Done")));
    }
    // use a link code: become the player from the other device. A brand-new device (no name yet) links straight away;
    // one that already has a game asks first, since its game is replaced
    async function linkWith(code, scanned) {
      const r = await fetch(LB.url + "/link/use", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error || "That code didn't work");
      if (d.token === me.token) { $("ask").close(); return C.say("This device is already playing as you"); }
      const c = await down(d.token);
      const go = () => { me = { name: d.name, token: d.token, namedAt: undefined }; saveMe(); if (c.data) use(c.data, c.at); else { stopped = true; location.replace(location.pathname); } };
      if (scanned && !me.name) { show(h("h2", null, d.name ? `Linked as ${d.name}!` : "Linked!"), h("p", null, plain("Loading your game..."))); return setTimeout(go, 900); }
      show(h("h2", null, d.name ? `Play as ${d.name}?` : "Use Your Other Game?"),
        h("p", null, plain(`This device's game is replaced with the one from your other device${c.data ? ` (${about(c.data)})` : ""}. From now on both devices share one game.`)),
        h("div", { class: "row" }, h("button", { onclick: () => $("ask").close() }, "Cancel"), h("button", { class: "main", onclick: go }, "Link This Device")));
    }
    // ENTER A CODE: type the 6 letters from the other device
    function enter(pre = "") {
      if (!reach()) return C.say("Linking needs the leaderboard server, which can't be reached right now");
      const input = h("input", { type: "text", maxlength: 7, placeholder: "ABC123", "aria-label": "Link code", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", class: "linkinput", value: pre });
      const note = h("small", { class: "snote" }, plain("Make the code on your other device: Settings → Devices → Link Another Device."));
      const go = h("button", { type: "submit", class: "main" }, "Link");
      const form = h("form", { class: "sname", onsubmit: async e => {
        e.preventDefault();
        go.disabled = true; go.textContent = "Linking...";
        try { await linkWith(input.value, false); }
        catch (err) { go.disabled = false; go.textContent = "Link"; note.textContent = err.message || "That code didn't work"; note.classList.add("wait"); }
      } }, h("div", { class: "row" }, input, go), note);
      show(h("h2", null, "Enter a Link Code"), form, h("div", { class: "row" }, h("button", { type: "button", onclick: () => { $("ask").close(); if (!me.name) setTimeout(askName, 300); } }, "Cancel")));
      setTimeout(() => input.focus(), 60);
    }
    // SCAN TO LINK (on a Quest 3): the headset's cameras read the QR code on your computer screen
    async function scan() {
      if (!reach()) return C.say("Linking needs the leaderboard server, which can't be reached right now");
      const video = h("video", { class: "scanvid", playsinline: "", autoplay: "" }); video.muted = true;
      const note = h("p", { class: "snote scanmsg" }, plain("Starting the camera..."));
      let stream = null, done = false, timer = 0;
      const stop = () => { done = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); stream = null; };
      show(h("h2", null, "Scan to Link"),
        h("p", null, plain("On your computer, open Dawn Clicker and go to Settings → Devices → Link Another Device → Link Quest 3. Then look at the QR code.")),
        h("div", { class: "scanbox" }, video, h("i", { class: "scanframe", "aria-hidden": "true" })), note,
        h("div", { class: "row" }, h("button", { type: "button", onclick: () => { stop(); $("ask").close(); if (!me.name) setTimeout(askName, 300); } }, "Cancel"),
          h("button", { type: "button", onclick: () => { stop(); enter(); } }, "Enter a Code Instead")));
      $("ask").oncancel = () => stop();
      $("ask").addEventListener("close", stop, { once: true });
      let jsQR;
      try { jsQR = await lib("lib/jsqr.min.js", "jsQR"); } catch (e) { note.textContent = e.message; return; }
      // A Quest has a selfie camera that only films your avatar ("camera 0, facing front") and two cameras on the front of
      // the headset that see your room ("camera 1" and "camera 2", "facing back"). The QR code needs one of those.
      const avatarCam = d => /front|avatar|virtual|selfie|user/i.test(d.label || "");
      const open = id => navigator.mediaDevices.getUserMedia({ audio: false, video: id ? { deviceId: { exact: id }, width: { ideal: 1280 }, height: { ideal: 960 } } : { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 960 } } });
      let cams = [], camAt = 0;
      const sorted = async () => { const all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput");
        const room = all.filter(d => /back|rear|environment|world|passthrough/i.test(d.label) && !avatarCam(d)), other = all.filter(d => !room.includes(d) && !avatarCam(d));
        return [...room, ...other, ...all.filter(avatarCam)]; };
      const play = async id => { stream?.getTracks().forEach(t => t.stop()); stream = await open(id); if (done) return stop(); video.srcObject = stream; video.play().catch(() => {});
        const cur = cams.find(d => d.deviceId === stream.getVideoTracks()[0]?.getSettings().deviceId);
        note.classList.toggle("wait", !!cur && avatarCam(cur));
        note.textContent = cur && avatarCam(cur) ? "That's the camera that films your avatar. Allow Headset Cameras for this site (the lock icon next to the address), then try again." : "Look at the QR code on your computer screen"; };
      const swap = h("button", { type: "button", hidden: "" }, "Switch Camera");
      swap.onclick = async () => { if (cams.length < 2) return; camAt = (camAt + 1) % cams.length; try { await play(cams[camAt].deviceId); } catch { /* that one won't open: try the next */ } };
      $("ask").querySelector(".row")?.append(swap);
      try {
        stream = await open();                 // (asks for the camera; after that the cameras' names can be read)
        cams = await sorted();
        const id = cams[0]?.deviceId, cur = stream.getVideoTracks()[0]?.getSettings().deviceId;
        await play(id && id !== cur ? id : cur || undefined);
        camAt = Math.max(0, cams.findIndex(d => d.deviceId === stream?.getVideoTracks()[0]?.getSettings().deviceId));
        swap.hidden = cams.length < 2;
      }
      catch { note.textContent = "The camera couldn't start. Allow Dawn Clicker to use your headset cameras (the lock icon next to the address), or enter a code instead."; note.classList.add("wait"); return; }
      if (done) return stop();
      const cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true });
      const tick = async () => {
        if (done) return;
        if (video.readyState >= 2 && video.videoWidth) {
          const w = Math.min(960, video.videoWidth), ht = Math.round(w * video.videoHeight / video.videoWidth);
          if (cv.width !== w) { cv.width = w; cv.height = ht; }
          g.drawImage(video, 0, 0, w, ht);
          const found = jsQR(g.getImageData(0, 0, w, ht).data, w, ht, { inversionAttempts: "dontInvert" });
          const m = found && /[?&]link=([A-Z0-9]{6})\b/i.exec(found.data);
          if (m) {
            stop(); note.textContent = "Found it! Linking..."; note.classList.remove("wait");
            try { return await linkWith(m[1].toUpperCase(), true); }
            catch (err) { note.textContent = (err.message || "That code didn't work") + ". Make a new QR code on your computer and try again."; note.classList.add("wait"); return; }
          }
        }
        timer = setTimeout(tick, 120);
      };
      tick();
    }
    if (lbOn) {
      setTimeout(check, 2500);
      setInterval(() => up(), 60000);          // keep the cloud copy fresh
      setInterval(check, 120000);              // and notice games played on your other devices
      addEventListener("pagehide", () => save());
      document.addEventListener("visibilitychange", () => { if (document.hidden) { save(); up(); } else check(); });
      // opened from a link address (?link=ABC123)
      const code = new URLSearchParams(location.search).get("link");
      if (code) { history.replaceState(null, "", location.pathname); setTimeout(() => enter(code.toUpperCase()), 1500); }
    }
    return { make, enter, scan, quest: () => isQuest, up, check, device: () => kind(device), cloudAt: () => cloudSeen, used: () => { used = true; } };
  })();
  const AppInstall = (() => {
    let later = null;   // the browser's own install prompt, kept for when they say yes
    const KEY = "dawn-clicker-app-asked";
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    const can = () => !installed() && (!!later || ios);
    if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
    addEventListener("beforeinstallprompt", e => { e.preventDefault(); later = e; });
    addEventListener("appinstalled", () => { later = null; C.say("Dawn Clicker is installed! Open it like any other app"); Music.sfx("slot", 3); });
    async function install() {
      if (later) { const e = later; later = null; e.prompt(); try { await e.userChoice; } catch { /* closed */ } return; }
      if (ios) popup("Add Dawn Clicker to Your Home Screen", "In Safari, tap the Share button (the square with an arrow), then tap Add to Home Screen. Dawn Clicker will open full screen, like an app.", [["Got It", null, true]], "images/app/icon-512.png");
    }
    // fromSettings: right away. Otherwise once ever, after 3 minutes of play, when nothing else is on screen
    function ask(fromSettings) {
      if (fromSettings) return can() ? install() : C.say("This browser can't install Dawn Clicker");
      try { if (localStorage.getItem(KEY)) return; } catch { return; }
      if (!can()) return;
      if (document.hidden || document.querySelector("dialog[open]") || !$("cine").hidden || C.fighting || document.body.classList.contains("pokeropen")) return setTimeout(() => ask(false), 5000);
      try { localStorage.setItem(KEY, "1"); } catch { /* private */ }
      Music.sfx("notice");
      popup("Play Dawn Clicker as an App?", "Install Dawn Clicker to open it straight from your home screen or desktop, full screen, with no browser bars. Your game stays exactly the same. You can also do this later in Settings.",
        [["Not Now"], [ios ? "Show Me How" : "Install", install, true]], "images/app/icon-512.png");
    }
    setTimeout(() => ask(false), 3 * 60 * 1000);
    return { ask, can, installed };
  })();
  function openSettings() {
    const d = $("settings");
    const slider = (label, kind) => {
      const out = h("output", null, `${Math.round(Music.volume(kind) * 100)}%`);
      const input = h("input", { type: "range", min: 0, max: 100, step: 1, value: Math.round(Music.volume(kind) * 100), "aria-label": label,
        oninput: () => { Music.volume(kind, input.value / 100); out.textContent = `${input.value}%`; },
        onchange: () => kind !== "music" && Music.sfx("slot", 1) });
      return h("label", { class: "srow slide" }, h("span", null, label), input, out);
    };
    const toggle = (label, on, flip) => {
      const b = h("button", { type: "button", class: "switch", role: "switch", "aria-checked": String(on()), "aria-label": label,
        onclick: () => { flip(); b.setAttribute("aria-checked", String(on())); } }, h("i"));
      return h("div", { class: "srow" }, h("span", null, label), b);
    };
    const choice = (label, opts, now, pick) => h("div", { class: "srow" }, h("span", null, label),
      h("div", { class: "seg", role: "radiogroup", "aria-label": label }, ...opts.map(([v, text]) => {
        const b = h("button", { type: "button", role: "radio", "aria-checked": String(now() === v), onclick: () => { pick(v); for (const x of b.parentNode.children) x.setAttribute("aria-checked", String(x === b)); } }, text);
        return b;
      })));

    // the name: locked for 7 days after it's picked
    const wait = nameWait(), days = Math.ceil(wait / 86400);
    const input = h("input", { type: "text", maxlength: 16, value: me.name || "", placeholder: "Your Name", "aria-label": "Your leaderboard name", autocomplete: "nickname" });
    const note = h("small", { class: "snote" });
    const go = h("button", { type: "submit", class: "small main" }, me.name ? "Change Name" : "Join");
    if (wait > 0) { input.disabled = true; go.setAttribute("aria-disabled", "true"); go.disabled = true; note.textContent = `Wait ${days} day${days === 1 ? "" : "s"} to change your name.`; note.classList.add("wait"); }
    else note.textContent = me.name ? "After you change it, you can't change it again for 7 days." : "Your name is public, so use a nickname. You can change it once every 7 days.";
    const nameForm = h("form", { class: "sname", onsubmit: async e => {
      e.preventDefault();
      if (nameWait() > 0 || !lbOn) return;
      const name = input.value.trim();
      if (!name || name === me.name) return;
      go.disabled = true;
      const r = await sendScore(name, true);
      if (r.ok) { me.name = r.name; saveMe(); drawBoardBtn(); C.say(`You're now ${r.name} on the leaderboard`); openSettings(); }
      else { go.disabled = false; note.textContent = r.error || "Something went wrong"; note.classList.add("wait"); if (r.namedAt) openSettings(); }
    } }, h("div", { class: "row" }, input, go), note);

    d.replaceChildren(
      h("div", { class: "shead" }, h("h2", null, "Settings"), h("button", { type: "button", class: "pclose", "aria-label": "Close", onclick: () => d.close() }, "✕")),
      h("section", null, h("h3", null, "Sound"),
        toggle("Sound On", () => Music.on, () => { Music.toggle(); showMusic(); }),
        slider("Main Volume", "all"), slider("Music", "music"), slider("Sound Effects", "sfx")),
      h("section", null, h("h3", null, "Display"),
        choice("Big Numbers", [["short", "1.50Qa"], ["sci", "1.50e15"]], () => C.sci ? "sci" : "short",
          v => { C.sci = v === "sci"; try { localStorage.setItem(NUMKEY, v); } catch { /* private */ } draw(); })),
      h("section", null, h("h3", null, "Game"),
        h("div", { class: "srow" }, h("span", null, "Start Over From Level 1"), h("button", { type: "button", class: "small danger", onclick: () => { d.close(); askReset(); } }, "Reset Game"))),
      h("section", null, h("h3", null, "Devices"),
        h("div", { class: "srow" }, h("span", null, `This ${Devices.device()}`), h("small", { class: "snote" }, Devices.cloudAt() ? plain(`Cloud save: ${new Date(Devices.cloudAt()).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`) : plain("Cloud save: not yet"))),
        h("div", { class: "srow" }, h("span", null, "Play on Another Device"), h("span", { class: "sbtns" },
          h("button", { type: "button", class: "small main", onclick: () => { d.close(); Devices.make(); } }, "Link Another Device"),
          Devices.quest() ? h("button", { type: "button", class: "small", onclick: () => { d.close(); Devices.scan(); } }, "Scan to Link") : "",
          h("button", { type: "button", class: "small", onclick: () => { d.close(); Devices.enter(); } }, "Enter a Code"))),
        h("small", { class: "snote" }, plain("Link your computer and your Quest (or any browser) to play the same game on both. On a Quest 3, choose Scan to Link and look at the QR code from your computer. Whichever device played last has the newest game; the other asks to load it."))),
      h("section", null, h("h3", null, "App"),
        h("div", { class: "srow" }, h("span", null, "Play as an App"), AppInstall.installed() ? h("span", { class: "sdone" }, "✓ Installed")
          : h("button", { type: "button", class: "small main", "aria-disabled": String(!AppInstall.can()), onclick: () => { d.close(); AppInstall.ask(true); } }, "Install")),
        !AppInstall.installed() && !AppInstall.can() ? h("small", { class: "snote" }, plain("This browser can't install it. Try Chrome or Edge on a computer or Android, or Safari on an iPhone or iPad.")) : ""),
      lbOn ? h("section", { class: "sbottom" }, h("h3", null, "Leaderboard Name"), nameForm) : "");
    if (!d.open) d.showModal();
  }
  $("settingsBtn").onclick = openSettings;
  $("settings").addEventListener("click", e => { if (e.target === $("settings")) $("settings").close(); });   // click outside to close

  /* ---------- start ---------- */
  titlePage();
  // On phones the tabs stick just under the top bar, whose height changes with what it shows.
  /* PHONES: the Hub is one round button at the bottom. Tap it and the menu fans out above it in a half circle (two rings);
     tap a choice, the button again, or anywhere else to close it. The choices are the same buttons as the side rail on a computer. */
  {
    const rail = $("rail"), orb = rail.querySelector(".orb"), phone = matchMedia("(max-width: 760px)");
    const menuBtn = h("button", { type: "button", class: "radbtn", id: "radBtn", "aria-label": "Menu", "aria-expanded": "false" },
      h("span", { class: "radicon", "aria-hidden": "true" }, h("i"), h("i"), h("i")), h("i", { class: "raddot", hidden: true }));
    const shade = h("div", { class: "radshade", "aria-hidden": "true" });
    rail.append(shade, menuBtn);
    const tools = rail.querySelector(".railtools");   // (Sound and Settings join the menu on phones)
    const items = () => [...orb.children, ...(tools ? tools.children : [])].filter(b => b.tagName === "BUTTON" && !b.hidden);
    function layout() {
      // GAME sits at the top of the outer ring; the rest fill the inner ring first, then the outer one around it
      const all = items(), game = all.find(b => b.id === "gameBtn"), rest = all.filter(b => b !== game), n = all.length;
      const inner = n > 5 ? Math.min(4, Math.floor(rest.length / 2)) : rest.length;
      const out2 = rest.slice(inner); if (game) out2.splice(Math.floor(out2.length / 2), 0, game);
      const list = [...rest.slice(0, inner), ...out2], outer = list.length - inner;
      const W = innerWidth, R2 = Math.min(178, W / 2 - 34), R1 = Math.min(98, R2 * .55);
      list.forEach((b, i) => {
        const ring = i < inner ? 0 : 1, k = ring ? i - inner : i, m = ring ? outer : inner, r = ring ? R2 : R1;
        const span = ring ? [158, 22] : [150, 30], a = (m === 1 ? 90 : span[0] - (span[0] - span[1]) * k / (m - 1)) * Math.PI / 180;
        b.style.setProperty("--x", (Math.cos(a) * r).toFixed(1) + "px"); b.style.setProperty("--y", (-Math.sin(a) * r).toFixed(1) + "px");
        b.style.setProperty("--d", (i * 28) + "ms"); b.style.setProperty("--dc", ((list.length - 1 - i) * 18) + "ms");   // (opening: in order; closing: in reverse)
      });
    }
    if (phone.matches) layout();
    const setOpen = on => { rail.classList.toggle("radopen", on); menuBtn.setAttribute("aria-expanded", on); if (on) layout(); };
    menuBtn.onclick = () => setOpen(!rail.classList.contains("radopen"));
    shade.onclick = () => setOpen(false);
    orb.addEventListener("click", e => { if (phone.matches && e.target.closest("button")) setTimeout(() => setOpen(false), 60); });
    tools?.addEventListener("click", e => { if (phone.matches && e.target.closest("button")) setTimeout(() => setOpen(false), 60); });
    addEventListener("keydown", e => { if (e.key === "Escape") setOpen(false); });
    addEventListener("resize", () => rail.classList.contains("radopen") && layout());
    // a dot on the button when something inside has news
    setInterval(() => { menuBtn.querySelector(".raddot").hidden = !items().some(b => b.querySelector(".newsdot:not([hidden]), .evdot:not([hidden]), .chatdot:not([hidden])")); }, 1000);
  }
  new ResizeObserver(() => document.documentElement.style.setProperty("--topH", document.querySelector(".top").offsetHeight + "px")).observe(document.querySelector(".top"));
  document.title = G.title; set($("title"), G.title); set($("currency"), G.currency);
  $("clicker").setAttribute("aria-label", "Click Dawn to earn " + G.currency);
  let iconKu = null;
  // Music and Reset are small icon buttons, so the header fits the Leaderboard button too.
  const SPEAKER = "M4 9h4l5-4v14l-5-4H4z", WAVES = "M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12", MUTE = "M16 9l5 6M21 9l-5 6";
  const showMusic = () => {
    const label = Music.on ? "Music is on" : "Music is off";
    $("music").innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SPEAKER}"/><path class="line" d="${Music.on ? WAVES : MUTE}"/></svg>`;
    $("music").setAttribute("aria-label", label); $("music").title = label; $("music").setAttribute("aria-pressed", Music.on);
  };
  $("music").onclick = () => { Music.toggle(); showMusic(); };
  showMusic();
  open("click");
  if (restored) C.say("Your game was restored from a backup");
  // The one-time rollback (everyone past Dawnos went back to level 199): tell them once.
  if (C.s.rollNote) {
    C.s.rollNote = false; save();
    popup(plain("Back to level 199"), `A bug was found with beating ${X.name}, so everyone who got past her has been taken back to level 199, right before she takes her last stone. Get ready to face her again!`, [["Okay", null, true]], X.image);
  }
  // The alert for players whose Dawns had gone infinite (level 10,000+): shown once. Its words are in config.js (fixAlert).
  if (C.s.fixNote) {
    C.s.fixNote = false; save();
    const FA = G.fixAlert;
    popup(plain(FA.title), FA.text, [[FA.button, compensation, true]], FA.image || undefined);
  } else if (C.s.davidNote) {   // David upgrades capped at level 5 and made more expensive: their David Dust came back
    C.s.davidNote = false; save();
    const DA = G.davidAlert;
    popup(plain(DA.title), DA.text, [[DA.button, () => {
      const back = C.s.davidBack; C.s.davidBack = 0; save();
      setTimeout(() => {
        popup("Your Refund", "", [["Okay", null, true]]);
        $("ask").querySelector(".row").before(h("ul", { class: "comp" }, h("li", null, h("i", { class: "coinicon dustc", "aria-hidden": "true" }), h("b", null, fmt(back)), h("span", null, plain(`${D.dust.name} refunded from David upgrades`)))));
        Music.sfx("slot", 3);
      }, 60);
    }, true]]);
  } else if (C.s.refundNote) {   // everyone else who got David Dust back
    C.s.refundNote = false; save();
    const RA = G.refundAlert;
    popup(plain(RA.title), RA.text, [[RA.button, () => compensation(false), true]]);
  }
  // after the alert: what they got for it
  function compensation(all = true) {   // all = the big alert's players (1 billion David Dust, the banner and the badge)
    const FA = G.fixAlert, bn = COSMETICS.get(FA.banner), refund = C.s.fixRefund, boostBack = C.s.fixBoostRefund;
    C.s.fixRefund = C.s.fixBoostRefund = 0; save();
    // (the alert's dialog closes right after this runs, so open the next one a moment later)
    setTimeout(() => {
      popup("Your Compensation", "", all ? [["Equip Banner", () => { C.equip(FA.banner); lookChanged(bn); C.say(`${bn.name} banner equipped`); }, true], ["Close"]] : [["Okay", null, true]]);
      const got = h("ul", { class: "comp" },
        all ? h("li", null, h("i", { class: "coinicon dustc", "aria-hidden": "true" }), h("b", null, fmt(FA.dust)), h("span", null, plain(D.dust.name))) : "",
        refund ? h("li", null, h("i", { class: "coinicon dustc", "aria-hidden": "true" }), h("b", null, fmt(refund)), h("span", null, plain(`${D.dust.name} refunded from David upgrades`))) : "",
        boostBack ? h("li", null, h("i", { class: "coinicon dustc", "aria-hidden": "true" }), h("b", null, fmt(boostBack)), h("span", null, plain(`${D.dust.name} refunded from David's Boosts`))) : "",
        all ? h("li", { class: "compbn" }, h("span", { class: "bnart cbn" }, banner(FA.banner)), h("span", null, plain(`${bn.name} banner`))) : "",
        (b => b && all ? h("li", { class: "compcoin" }, h("img", { src: b.image, alt: "" }), h("span", null, h("b", null, plain(b.name)), h("small", null, "Badge · shows on your leaderboard profile"))) : "")(G.badges.find(x => x.id === FA.badge)));
      $("ask").querySelector(".row").before(got);
      Music.sfx("slot", 3);
    }, 60);
  }
  tellCd();   // beat Soldier Dawn before this update: tell them about Compound D now
  checkGifts();
  // Saves from before Dawnku existed: anyone who already beat Temu Dawn is told right away.
  if (C.s.temu === "beaten" && !C.s.evolved)
    popup("Dawn can evolve!", `You beat ${G.temu.name}, so Dawn is ready to become ${D.name}.`, [["Evolve", evolve, true], ["Not yet"]]);

  /* ---------- CPS Dawn ---------- */
  // Every so often she pops up somewhere on the clicker screen. Click her for a random 30-second boost.
  const LK = G.lucky, rand = ([a, b]) => (a + Math.random() * (b - a)) * 1000;
  let luckyAt = Date.now() + rand(LK.every), lucky = null;
  function luckyCheck() {
    const chip = $("luckyChip"), b = C.s.lucky.left && LK.boosts.find(x => x.id === C.s.lucky.id);
    chip.hidden = !b;
    if (b) set(chip, `${LK.name}: ${b.text} x${b.times} · ${Math.ceil(C.s.lucky.left)}s`);
    if (lucky || Date.now() < luckyAt) return;
    const busy = document.hidden || document.querySelector("dialog[open]") || !$("cine").hidden || !$("arena").hidden || C.fighting || snapping || Dust.active || $("gauntletfx");
    if (busy) { luckyAt = Date.now() + 5000; return; }
    const stage = document.querySelector(".stage"), el = h("button", { class: "lucky", type: "button", "aria-label": `${LK.name}: click for a boost` });
    el.append(h("img", { src: LK.image, alt: "" }));
    el.style.left = 6 + Math.random() * 64 + "%"; el.style.top = 14 + Math.random() * 56 + "%";
    const gone = () => { el.remove(); lucky = null; luckyAt = Date.now() + rand(LK.every) / C.luckyOften(); };
    const leave = setTimeout(() => { el.classList.add("leave"); setTimeout(gone, 600); }, LK.stay * 1000);
    el.onclick = () => {
      if (el.classList.contains("got")) return;
      clearTimeout(leave);
      const b = C.catchLucky(); save(); draw();
      Music.sfx("slot", 4);
      C.say(`${LK.name}! ${b.text} x${b.times} for ${LK.seconds} seconds`);
      el.classList.add("got"); setTimeout(gone, 500);
    };
    stage.append(el); lucky = el;
  }

  /* WHILE YOU WERE AWAY: browsers pause or slow down a game in a hidden tab, and stop it when it's closed or the computer sleeps.
     So when the player comes back, the time they were gone (up to 12 hours) is played through in one go, a minute at a time,
     and a popup shows what their helpers and Dawn Force earned. */
  const SEEN = G.saveKey + "-seen", AWAY_MAX = 12 * 3600;
  const seenNow = () => { try { localStorage.setItem(SEEN, String(Date.now())); } catch { /* private */ } };
  function catchUp(sec) {
    sec = Math.min(AWAY_MAX, sec);
    if (!(sec > 0)) return;
    const p0 = C.s.points, d0 = C.s.product, c0 = C.s.verse.cd;
    for (let left = sec; left > 0; left -= 60) C.tick(Math.min(60, left));
    const got = [[C.s.points - p0, G.currency], [C.s.verse.cd - c0, "Compound D"], [C.s.product - d0, D.dust.name]].filter(([n]) => n >= 1);
    save(); seenNow();
    if (sec < 120 || !got.length) return;
    const long = sec >= 3600 ? `${Math.floor(sec / 3600)}h ${Math.floor(sec % 3600 / 60)}m` : `${Math.floor(sec / 60)} minutes`;
    (function show() {
      if (document.hidden || document.querySelector("dialog[open]") || !$("cine").hidden || C.fighting) return setTimeout(show, 1500);
      Music.sfx("slot", 3);
      popup("While You Were Away", `You were gone for ${long}${sec >= AWAY_MAX ? " (or more: up to 12 hours counts)" : ""}. While you were away you earned ${got.map(([n, what]) => `${fmt(n)} ${what}`).join(", ")}.`, [["Nice!", null, true]]);
    })();
  }
  { let seen = 0; try { seen = +localStorage.getItem(SEEN) || 0; } catch { /* private */ }
    if (seen && Date.now() - seen > 5000) setTimeout(() => catchUp((Date.now() - seen) / 1e3), 1200); }   // time since they last played
  let before = Date.now(), sinceSave = 0, sinceSeen = 0;
  const loop = setInterval(() => {
    const t = Date.now(), gap = Math.max(0, (t - before) / 1e3);
    before = t;
    if (gap > 5 && !C.fighting && $("cine").hidden) catchUp(gap);   // the tab was paused (hidden, asleep): play the time through
    else C.tick(Math.min(1, gap));
    if ((sinceSave += Math.min(gap, 1)) > 10) { sinceSave = 0; save(); }
    if ((sinceSeen += Math.min(gap, 1)) > 2) { sinceSeen = 0; seenNow(); }
    draw(); luckyCheck();
  }, 100);
  addEventListener("pagehide", () => { save(); seenNow(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { save(); seenNow(); } });
  return () => { save(); stopped = true; clearInterval(loop); Music.set(null); };
}

/* ---------- one tab at a time ----------
   The game runs in only one tab. Another tab shows a message instead (it never loads or saves),
   with a button to move the game there: the first tab saves and steps aside, then this one starts. */
{
  const NAME = "dawn-clicker:" + GAME.saveKey;
  const chan = "BroadcastChannel" in window ? new BroadcastChannel(NAME) : null;
  let stop = null, release = null;
  const cover = document.createElement("div");
  cover.className = "onetab"; cover.hidden = true;
  const head = document.createElement("h2"), text = document.createElement("p"), btn = document.createElement("button");
  btn.className = "main"; btn.type = "button";
  const box = document.createElement("div"); box.append(head, text, btn); cover.append(box);
  document.body.append(cover);
  function show(title, body, label, onclick) {
    head.textContent = title; text.textContent = body; btn.textContent = label; btn.onclick = onclick; btn.hidden = !label;
    cover.hidden = false; btn.focus();
  }
  function play(lock) {
    cover.hidden = true;
    stop = startDawnClicker();
    return new Promise(r => { release = r; });   // keep the game until another tab takes it over
  }
  if (!navigator.locks) { stop = startDawnClicker(); }   // very old browsers: no way to check, so just play
  else {
    const takeOver = () => {
      btn.disabled = true;
      chan.postMessage("takeover");
      navigator.locks.request(NAME, play);   // waits until the other tab has saved and let go
    };
    let again = false;
    try { again = sessionStorage.getItem(NAME) === "take"; sessionStorage.removeItem(NAME); } catch { /* private */ }
    navigator.locks.request(NAME, { ifAvailable: true }, lock => {
      if (lock) return play(lock);
      show("Dawn Clicker is open in another tab", "You can only play in one tab at a time, so your progress doesn't get mixed up.",
        chan ? "Play Here Instead" : "", takeOver);
      if (again && chan) takeOver();   // this tab asked for the game back before reloading
    });
    // Another tab wants the game: save, stop, and step aside.
    if (chan) chan.onmessage = e => {
      if (e.data !== "takeover" || !stop) return;
      stop(); stop = null; release?.();
      show("Dawn Clicker moved to another tab", "You were playing in another tab, so the game stopped here. Your progress is saved.",
        "Play Here Instead", () => { try { sessionStorage.setItem(NAME, "take"); } catch { /* private */ } location.reload(); });
    };
  }

  /* ---------- new updates ----------
     Every push to GitHub changes version.txt (the push steps write the time into it). The game checks it every 15 seconds;
     when it changes, the game saves, stops, and asks the player to refresh so everyone plays the new version. */
  let version = null, updTimer = 0;
  async function checkUpdate() {
    try {
      const r = await fetch(`version.txt?t=${Date.now()}`, { cache: "no-store" });
      if (!r.ok) return;
      const v = (await r.text()).trim().slice(0, 40);
      if (!v) return;
      if (version === null) { version = v; return; }   // the version this page was loaded with
      if (v === version) return;
      clearInterval(updTimer);
      try { if (stop) { stop(); stop = null; release?.(); } } catch { /* the popup still shows */ }   // saves and stops the game
      chan?.close();
      // the new address makes sure the browser gets the new page, not an old copy
      show("Update Available", "A new update for Dawn Clicker just came out. Your progress is saved. Refresh to play the new version.", "Refresh",
        () => location.replace(location.pathname + "?u=" + encodeURIComponent(v)));
    } catch { /* offline: try again later */ }
  }
  checkUpdate();
  updTimer = setInterval(checkUpdate, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkUpdate(); });
}
