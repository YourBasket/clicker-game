/* Everything you see. The rules are in core.js, the names and prices in config.js. */
"use strict";
// Starts the game in this tab. Returns stop(): saves and stops it (when another tab takes the game over).
function startDawnClicker() {
  let stopped = false;
  // time left until the Into the Dawnverse event, like "6d 04:12:33"
  const evLeft = () => {
    const ms = Math.max(0, Date.parse(GAME.event.at) - Date.now()), t = Math.floor(ms / 1000), p = n => String(n).padStart(2, "0");
    const d = Math.floor(t / 86400), hh = Math.floor(t / 3600) % 24, mm = Math.floor(t / 60) % 60, ss = t % 60;
    return (d ? d + "d " : "") + p(hh) + ":" + p(mm) + ":" + p(ss);
  };
  const $ = id => document.getElementById(id);
  const C = Core, G = GAME, fmt = C.fmt;
  // the Into the Dawnverse countdown: every .evcount on the page ticks once a second
  $("evChip").querySelector("small").textContent = G.event.name;
  // when the countdown ends the event plays; anyone who comes later sees its final screen
  // the event's sound: browsers only allow it after a click or key, so the first one gets it ready ahead of time
  { const unlock = () => { try { const A = window.AudioContext || window.webkitAudioContext; window.__dawnAc = window.__dawnAc || new A(); window.__dawnAc.resume(); } catch { /* no sound */ } };
    addEventListener("pointerdown", unlock, true); addEventListener("keydown", unlock, true); }
  const evAt = Date.parse(G.event.at), evLate = !G.event.over && Date.now() >= evAt;
  const evTick = () => {
    if (G.event.over) return;
    if (Date.now() >= evAt && typeof Dawnverse !== "undefined") { clearInterval(evTimer); evLate ? Dawnverse.ended() : Dawnverse.play(); return; }
    if (evAt - Date.now() < 150000 && typeof Dawnverse !== "undefined") Dawnverse.warm();   // the last 2½ minutes: the event's soundtrack gets made ahead, so it starts on time
    const t = evLeft();
    $("evChip").hidden = false;
    document.querySelectorAll(".evcount").forEach(e => { if (e.textContent !== t) e.textContent = t; });
  };
  let evTimer = 0; evTimer = setInterval(evTick, 1000); evTick();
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
    if (stopped) return;   // another tab has the game now
    const raw = JSON.stringify(C.s);
    keep(SAVES.main, raw);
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
    : VS.find(x => x.name === a.form) || null);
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
  function drawMulti() {
    const st = VS[C.s.verse.stage], who = C.shownDawn(), next = VS[C.s.verse.stage + 1];
    theme(st.accent, true);
    if (shown !== "verse:" + who.id + ":" + st.name) {
      const first = typeof shown !== "string";
      shown = "verse:" + who.id + ":" + st.name;
      const pic = photo({ image: who.image, name: who.name });
      if (!first && !calmMotion.matches) pic.classList.add("newhair");
      $("clicker").replaceChildren(...(first ? [] : [$("clicker").lastChild]), pic);
      $("clicker").style.setProperty("--slide", "0%");
      aura.hidden = sparks.hidden = true;
      for (const [k, v] of [["--a", st.sky[0]], ["--b", st.sky[1]], ["--land", st.land]]) $("scene").style.setProperty(k, v);
      $("scene").style.setProperty("--glow", "transparent"); $("scene").classList.remove("powered");
    }
    serumScene(C.boostedDawn(who));
    set($("stageName"), st.name);
    set($("stageOf"), `Stage ${C.s.verse.stage + 1} of ${VS.length} · ${G.dawnverse.name}`);
    dressUp();
    // the Stage Up button sits in the "next" box
    const btn = $("stageUp"); btn.hidden = !next;
    if (!next) { set($("nextLabel"), "Every Dawnverse stage reached"); set($("nextPct"), "Final stage"); $("nextBar").style.width = "100%"; return; }
    if (C.atGate()) {   // Dawnlander is in the way (after a loss, she rests for a while first)
      const wait = C.gateWait(), mmss = `${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, "0")}`;
      set($("nextLabel"), `Next: ${next.name}`); set($("nextPct"), wait ? mmss : "Fight!");
      $("nextBar").style.width = (wait ? 100 - wait / G.dawnverse.gate.cooldown * 100 : 100) + "%";
      setPlain(btn, wait ? `${G.dawnverse.gate.name} is resting · ${mmss}` : `Fight ${G.dawnverse.gate.name} to move on`);
      btn.classList.toggle("ready", !wait); btn.classList.add("gate"); btn.setAttribute("aria-disabled", String(!!wait));
      return;
    }
    btn.classList.remove("gate");
    const c = C.stageCost(), part = Math.min(1, C.s.points / c.dawns, C.s.verse.cd / c.cd), can = C.canStageUp();
    set($("nextLabel"), `Next: ${next.name}`);
    set($("nextPct"), Math.floor(part * 100) + "%");
    $("nextBar").style.width = part * 100 + "%";
    setPlain(btn, can ? `Stage up to ${next.name}` : `Stage up: ${fmt(c.dawns)} ${G.currency} + ${fmt(c.cd)} ${G.compound.name}`);
    btn.classList.toggle("ready", can); btn.setAttribute("aria-disabled", !can);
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
    set($("stageOf"), `Stage ${G.forms.length + 2 + i} of ${G.forms.length + 1 + D.auras.length}`);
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
    const maxed = C.s.level >= C.maxLevel();
    set($("levelNum"), C.s.level.toLocaleString("en-US"));   // the full number, with commas
    $("levelBar").style.width = (maxed ? 1 : C.s.xp / C.needXp(C.s.level)) * 100 + "%";
    set($("levelXp"), maxed ? "MAX LEVEL" : `${fmt(C.s.xp)} of ${fmt(C.needXp(C.s.level))} XP`);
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
    set($("stageOf"), `Stage ${f.i + 1} of ${G.forms.length + 1 + D.auras.length}`);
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
      const w = h("span", { class: "what" }), price = h("span"), info = h("small");
      const el = h("button", { class: "item david", onclick: () => { if (C.davidMaxed(u)) return C.say(`${u.name} is at its highest level`); if (C.buyDavid(u)) { Music.sfx("slot", 3); save(); draw(); } else C.say(`You need ${fmt(C.davidCost(u))} ${G.currency}`); } },
        h("span", { class: "pic" }, icon(u.icon)), h("span", null, h("b", null, u.name), w), h("span", { class: "price" }, price, info));
      return { u, el, w, price, info };
    });
    return upgradeRows(name, dav, davRows);
  }
  function upgradeRows(name, dav = [], davRows = []) {
    const rows = G[name].map(u => {
      const pic = h("span", { class: "pic" }), w = h("span", { class: "what" }), price = h("span"), info = h("small");
      putImage(pic, u.image, b => b.append(icon(u.icon)));
      const el = h("button", { class: "item", onclick: () => purchase(u) }, pic, h("span", null, h("b", null, u.name), w), h("span", { class: "price" }, price, info));
      return { u, el, w, price, info };
    });
    return [[...rows.map(r => r.el), ...(davRows.length ? [h("h3", { class: "dhead" }, "David's Power", h("small", null, plain(`From the David Store, leveled up with ${G.currency}`)))] : []), ...davRows.map(r => r.el)], () => {
      for (const { u, el, w, price, info } of davRows) {
        const ok = C.canBuyDavid(u), lvl = C.lv(u.id);
        setPlain(w, `${name === "click" ? "Clicks" : "Helpers and their support"} +${+((u.times - 1) * 100).toFixed(1)}% per level · now +${+((u.times - 1) * lvl * 100).toFixed(1)}%`);
        if (C.davidMaxed(u)) { set(price, "Max"); set(info, `level ${G.davidMax} of ${G.davidMax}`); }
        else { set(price, fmt(C.davidCost(u))); set(info, `level ${lvl.toLocaleString("en-US")} of ${G.davidMax}`); }
        el.classList.toggle("no", !ok); el.setAttribute("aria-disabled", !ok);
      }
      for (const { u, el, w, price, info } of rows) {
        el.hidden = !C.reached(u);   // Dawnverse helpers and clicks show up at their stage
        if (el.hidden) continue;
        const done = C.owned(u), ok = C.canBuy(u);
        set(w, what[name](u));
        set(price, done ? "Owned" : fmt(C.costOf(u)));
        set(info, name === "boosts" ? "" : `level ${C.lv(u.id).toLocaleString("en-US")}`);
        el.classList.toggle("no", !ok && !done); el.classList.toggle("done", done);
        el.setAttribute("aria-disabled", !ok);
      }
    }];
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
      extra.replaceChildren(...(!C.s.dawnos.won || !G.davidBoosts.length ? [] : [h("h3", { class: "dhead" }, "David's Boosts", h("small", null, plain(got.length ? `${got.length} of ${G.davidBoosts.length} from the David Store` : "Buy more boosts in the David Store with David Dust"))),
        ...got.map(u => h("div", { class: "item david done" }, h("span", { class: "pic" }, icon(u.icon)), h("span", null, h("b", null, u.name), h("span", { class: "what" }, plain(dbText(u)))), h("span", { class: "price" }, h("span", null, "Owned")))),
        got.length < G.davidBoosts.length ? h("button", { type: "button", class: "item dmore", onclick: () => open("store") }, h("span", { class: "pic" }, icon("star")), h("span", null, h("b", null, "Get More Boosts"), h("span", { class: "what" }, plain("Open the David Store"))), h("span", { class: "price" }, h("span", null, "›"))) : ""]));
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
    return [[title, field, extra, h("ul", { class: "servants" }, cards.map(c => c.el))], () => {
      const size = C.armySize(), key = G.army.servants.map(a => C.lv(a.id) + "/" + C.dist(a)).join();
      set(title, `${words().army}: ${plural(size, "Dawn Servant")}, earning ${fmt(C.rate.army)} per second`);
      if (key !== drawn) {                  // shows up to 60 faces, in proportion to the real army
        drawn = key;
        const scale = Math.min(1, 60 / Math.max(1, size));
        field.replaceChildren(...G.army.servants.flatMap(a => Array.from({ length: Math.ceil(C.lv(a.id) * scale) }, (_, i) => h("span", { class: i < Math.ceil(C.dist(a) * scale) ? "troop seller" : "troop" }, photo(formOf(a))))));
        if (!size) field.append(h("b", null, "Recruit your first Dawn Servant"));
        extra.hidden = scale === 1;
        set(extra, `Showing ${field.children.length} of ${fmt(size)}`);
      }
      for (const c of cards) {
        const a = c.a, open = C.canServe(a), vix = VS.findIndex(x => x.name === a.form), known = vix >= 0 ? C.s.dawnos.won && C.s.verse.stage >= vix : C.s.level >= formOf(a).level;
        if (c.open !== open) { c.open = open; c.shot.replaceChildren(open ? photo(formOf(a)) : icon("lock")); c.acts.hidden = !open; c.el.className = open ? "" : "locked"; }
        set(c.name, open ? `${a.form}: ${fmt(C.lv(a.id))}` : known ? a.form : "???");
        const slot = C.farmSlot(a), boosted = slot >= 0 ? ` (x${D.auras[slot].boost} in ${D.auras[slot].name}, ${clock(C.s.farm[slot].left)})` : "";
        const vi = VS.findIndex(x => x.name === a.form);
        set(c.info, open ? `Each earns ${fmt(a.perSecond * C.rate.all * C.farmBoost(a) * (C.s.dawnos.won ? G.dawnverse.forceTimes * C.ab("force") : 1))} per second${boosted}`
          : vi >= 0 ? `Can join after Dawn stages up past ${a.form}` : `Can join at level ${C.clearedAt(a.form)}, after Dawn moves on`);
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
  const clock = sec => { sec = Math.max(0, Math.ceil(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; };
  const servant = id => G.army.servants.find(a => a.id === id);
  /* ---------- Store (after Dawnos) ---------- */
  // a small picture of an item: a skin's photo, a border, a style, an effect, a background, a font or a soundtrack
  function itemArt(c) {
    const box = h("span", { class: "rart" });
    if (c.kind === "skin") box.append(photo({ image: c.image, name: c.name }));
    else if (c.kind === "style") box.append(h("span", { class: "clicker swatch " + c.id }, photo({ image: G.multiverse.image, name: "" })));
    else if (c.kind === "border") { box.classList.add("borderart", c.id); box.append(photo({ image: G.multiverse.image, name: "" })); }
    else if (c.kind === "fx") box.append(h("b", { class: "fxart", style: `color:${c.colors?.[0] || "#fff"}` }, c.glyphs ? c.glyphs.join("") : "+1"));
    else if (c.kind === "bg") { box.classList.add("bgart"); box.dataset.bg = c.id; }
    else if (c.kind === "banner") { box.classList.add("bnart"); box.append(banner(c.id)); }
    else if (c.kind === "gif") { box.classList.add("gifart"); box.append(h("img", { src: `images/gifs/${c.gif}.gif`, alt: "", loading: "lazy" })); }
    else if (c.kind === "cursor") { box.classList.add("curart"); box.append(c.svg ? h("img", { src: "data:image/svg+xml," + encodeURIComponent(c.svg), alt: "" }) : h("b", null, "↖")); }
    else if (c.kind === "music") { box.classList.add("musicart"); box.append(h("b", null, "♫")); }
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
  const curName = p => p.cur === "dust" ? D.dust.name : G.currency;
  // after buying, equipping or taking something off: save, and a new banner goes to the leaderboard right away
  function lookChanged(c) { save(); draw(); if (c.kind === "banner") sendScore(me.name, true).then(() => $("board").open && loadBoard()); }
  // soundtracks: tap the note to hear a bit
  let preview = null;
  function listen(c) {
    if (!c.song) return;
    clearTimeout(preview); Music.hold(c.song, .2); C.say(`Playing ${c.name}…`);
    preview = setTimeout(() => Music.release(.5), 8000);
  }
  // a row of category chips: All, Skins, Borders... (only the ones that have something in them)
  function chips(kinds, now, pickKind) {
    const row = h("div", { class: "chips", role: "tablist", "aria-label": "Categories" });
    for (const [k, label] of [["all", "All"], ...KINDS.filter(([k]) => kinds.has(k))])
      row.append(h("button", { type: "button", role: "tab", "aria-selected": String(now === k), class: now === k ? "on" : "", onclick: () => pickKind(k) }, label));
    return row;
  }
  const section = (label, items, card, extra) => items.length ? h("section", { class: "ssec" }, h("h3", { class: "shead" }, label, extra || ""), h("div", { class: "lgrid" }, ...items.map(card))) : null;

  function storeView() {
    const S = G.store, top = h("div", { class: "storetop" }), body = h("div", { class: "storebody" });
    let side = "shop", kind = "all", key = "";
    const sides = [["shop", S.shop, "Buy with " + G.currency], ["david", S.david, "Buy with " + D.dust.name], ["seasonal", S.seasonal, "This time of year"]];
    // each item is one big button: the whole picture, with a see-through strip at the bottom for the name and price
    function card(c) {
      const owned = C.owns(c.id) || c.free, p = C.priceOf(c), can = C.canBuyLook(c.id), gone = !owned && !COSMETICS.inSeason(c);
      const tag = owned ? h("span", { class: "owned" }, c.kind === "gif" ? "In Your Chat" : "Owned")
        : gone ? h("span", { class: "owned gone" }, "Out of Season")
        : h("span", { class: "tprice" }, h("i", { class: "coinicon", "aria-hidden": "true" }), h("span", { class: "price" }, fmt(p.n)));
      const tile = h("button", { type: "button", class: "tile" + (owned ? " has" : can ? " can" : " cant") + (p.cur === "dust" ? " dust" : "") + (c.david ? " david" : "") + (c.season ? " seasonal" : "") + (c.kind === "banner" ? " wide" : ""),
        "aria-disabled": !owned && !can, "aria-label": owned ? `${c.name}, owned` : `${c.name}, ${fmt(p.n)} ${curName(p)}${can ? "" : ", not enough yet"}`,
        title: owned ? "You own this" : gone ? "Out of season" : can ? `Buy for ${fmt(p.n)} ${curName(p)}` : `You need ${fmt(p.n)} ${curName(p)}`,
        onclick: () => {
          if (owned) return C.say(c.kind === "gif" ? "It's already in your chat GIFs" : "You own this. Put it on in your Locker");
          if (gone) return;
          if (!C.buyLook(c.id)) return C.say(`Not enough ${curName(p)}`);
          Music.sfx("slot", 3); C.say(c.kind === "gif" ? `You got ${c.name}! It's in your chat GIFs now` : `You got ${c.name}! Put it on in your Locker`); lookChanged(c);
        } }, itemArt(c), h("span", { class: "strip" }, h("b", null, c.name), tag));
      if (c.kind !== "music") return tile;
      // soundtracks: a little play button to hear it first
      return h("div", { class: "tilewrap" }, tile, h("button", { type: "button", class: "tplay", "aria-label": `Play ${c.name}`, title: "Hear it", onclick: () => listen(c) }, "▶"));
    }
    return [[top, body], () => {
      const k = [side, kind, C.s.look.owned.length, C.s.verse.stage, C.s.verse.gate, C.s.verse.beaten, Math.floor(Math.log10(Math.max(1, C.s.points)) * 4), Math.floor(Math.log10(Math.max(1, C.s.product)) * 4), new Date().getDate()].join("|");
      if (k === key) return;
      key = k;
      const seasonal = side === "seasonal", now = COSMETICS.seasonsNow();
      const list = COSMETICS.list.filter(c => !c.free && !c.gift && c.kind !== "skin" && (C.lookOpen(c) || C.owns(c.id)) && (seasonal ? c.season && now.some(s => s.id === c.season) : !c.season && !!c.david === (side === "david")));   // (no skins: you equip Dawns in My Dawns)
      if (kind !== "all" && !list.some(c => c.kind === kind)) kind = "all";
      top.replaceChildren(
        h("div", { class: "shophead" }, h("h2", null, "Store"),
          h("div", { class: "wallet" }, h("span", { class: "coin" }, h("b", null, fmt(C.s.points)), h("small", null, G.currency)), h("span", { class: "coin dust" }, h("b", null, fmt(C.s.product)), h("small", null, D.dust.name)))),
        h("div", { class: "storepick three", role: "tablist" }, sides.map(([id, label]) => h("button", { role: "tab", "data-side": id, "aria-selected": String(side === id), onclick: () => { side = id; kind = "all"; key = ""; draw(); } }, label))),
        chips(new Set(list.map(c => c.kind)), kind, k2 => { kind = k2; key = ""; draw(); }));
      const shown = list.filter(c => kind === "all" || c.kind === kind);
      if (seasonal) {
        const until = s => new Date(2000, s.to[0] - 1, s.to[1]).toLocaleDateString("en-US", { month: "long", day: "numeric" });
        body.replaceChildren(h("p", { class: "storeintro" }, plain("Only sold while it's that time of year, but you keep them forever.")),
          ...now.map(s => section(s.name, shown.filter(c => c.season === s.id), card, h("small", null, plain(`Until ${until(s)}`)))).filter(Boolean));
      } else body.replaceChildren(...(side === "david" && kind === "all" ? [davidUpgrades()] : []), ...KINDS.map(([k2, label]) => section(label, shown.filter(c => c.kind === k2), card)).filter(Boolean));
      for (const g of body.querySelectorAll(".lgrid")) g.classList.add("tiles");
      if (!body.children.length) body.append(h("p", { class: "storeintro" }, plain("Nothing here right now.")));
    }];
  }

  // David Store upgrades: Click and Helper power, bought with David Dust again and again
  // David Store upgrades: unlock one here, then level it up in the Click or Helpers tab (with David Dust)
  function davidUpgrades() {
    const rows = G.davidUps.map(u => {
      const got = C.unlocked(u), can = C.canUnlock(u), where = u.type === "click" ? "Click" : "Helpers";
      return h("button", { type: "button", class: "item dup" + (got ? " done" : can ? "" : " no"), "aria-disabled": !can && !got, onclick: () => {
        if (got) return open(u.type);
        if (!C.unlockDavid(u)) return C.say(`You need ${fmt(u.unlock)} ${D.dust.name}`);
        Music.sfx("slot", 3); save(); draw(); C.say(`${u.name} is in your ${where} tab now!`);
      } }, h("span", { class: "pic" }, icon(u.icon)),
        h("span", null, h("b", null, u.name), h("span", { class: "what" }, plain(`${u.type === "click" ? "Clicks" : "Helpers and their support"} +${+((u.times - 1) * 100).toFixed(1)}% per level, up to level ${G.davidMax}, in your ${where} tab`))),
        h("span", { class: "price" }, got ? h("span", { class: "gotit" }, "✓ Unlocked") : h("span", null, h("i", { class: "coinicon dustc", "aria-hidden": "true" }), fmt(u.unlock)), h("small", null, got ? `Go to ${where}` : "unlock")));
    });
    const boosts = G.davidBoosts.map(u => {
      const got = C.unlocked(u), can = !got && C.s.product >= u.cost;
      return h("button", { type: "button", class: "item dup" + (got ? " done" : can ? "" : " no"), "aria-disabled": !can && !got, onclick: () => {
        if (got) return open("boosts");
        if (!C.unlockDavid(u)) return C.say(`You need ${fmt(u.cost)} ${D.dust.name}`);
        Music.sfx("slot", 3); save(); draw(); C.say(`${u.name} is on! It's in your Boosts tab.`);
      } }, h("span", { class: "pic" }, icon(u.icon)),
        h("span", null, h("b", null, u.name), h("span", { class: "what" }, plain(dbText(u)))),
        h("span", { class: "price" }, got ? h("span", { class: "gotit" }, "✓ Owned") : h("span", null, h("i", { class: "coinicon dustc", "aria-hidden": "true" }), fmt(u.cost)), h("small", null, got ? "Go to Boosts" : "buy once")));
    });
    // three sections: David's Clicks, David's Helpers and David's Boosts
    const part = type => rows.filter((r, i) => G.davidUps[i].type === type);
    return h("div", null,
      part("click").length ? h("section", { class: "ssec dups" }, h("h3", { class: "shead" }, "David's Clicks", h("small", null, plain(`Unlock here, level up to ${G.davidMax} in the Click tab`))), ...part("click")) : "",
      part("helpers").length ? h("section", { class: "ssec dups" }, h("h3", { class: "shead" }, "David's Helpers", h("small", null, plain(`Unlock here, level up to ${G.davidMax} in the Helpers tab`))), ...part("helpers")) : "",
      boosts.length ? h("section", { class: "ssec dups" }, h("h3", { class: "shead" }, "David's Boosts", h("small", null, plain("Buy once, they stay on in your Boosts tab"))), ...boosts) : "");
  }
  function lockerView() {
    const top = h("div", { class: "storetop" }), body = h("div", { class: "storebody" });
    let kind = "all", key = "";
    const slots = KINDS.filter(([k]) => k !== "gif" && k !== "skin");
    // the same picture tiles as the Store: tap to put it on, tap again to take it off
    function card(c) {
      const gif = c.kind === "gif", on = !gif && C.s.look.equip[c.kind] === c.id, plainOne = c.id === C.plainLook(c.kind);
      const state = gif ? h("span", { class: "lstate" }, "In Your Chat")
        : on ? h("span", { class: "lstate on" }, h("span", null, "✓ Equipped"), plainOne ? "" : h("b", null, "Unequip"))
        : h("span", { class: "lstate off" }, "Equip");
      const tile = h("button", { type: "button", class: "tile lk" + (on ? " on" : "") + (on && !plainOne ? " canoff" : "") + (c.kind === "banner" ? " wide" : "") + (gif ? " gifonly" : ""),
        "aria-pressed": gif ? null : on, "aria-label": `${c.name}${gif ? ", in your chat" : on ? ", equipped" : ""}`,
        title: gif ? "Send it from the chat" : on ? (plainOne ? "Equipped" : "Tap to take it off") : "Tap to put it on",
        onclick: () => {
          if (gif || (on && plainOne)) return;
          if (on) C.unequip(c.kind); else C.equip(c.id);
          lookChanged(c);
        } }, itemArt(c), on ? h("i", { class: "lcheck", "aria-hidden": "true" }, "✓") : "", h("span", { class: "strip" }, h("b", null, c.name), state));
      if (c.kind !== "music") return tile;
      return h("div", { class: "tilewrap" }, tile, h("button", { type: "button", class: "tplay", "aria-label": `Play ${c.name}`, title: "Hear it", onclick: () => listen(c) }, "▶"));
    }
    return [[top, body], () => {
      const k = [kind, C.s.look.owned.length, JSON.stringify(C.s.look.equip)].join("|");
      if (k === key) return;
      key = k;
      const mine = COSMETICS.list.filter(c => (c.free || C.owns(c.id)) && c.kind !== "skin");
      if (kind !== "all" && !mine.some(c => c.kind === kind)) kind = "all";
      // what you have on right now, one of each kind: tap one to see that kind
      const wearing = h("div", { class: "wearing" }, slots.map(([k2, label]) => {
        const c = COSMETICS.get(C.s.look.equip[k2]) || COSMETICS.get(C.plainLook(k2));
        return h("button", { type: "button", class: "wslot" + (kind === k2 ? " on" : ""), title: `${label}: ${c?.name || "None"}`, onclick: () => { kind = kind === k2 ? "all" : k2; key = ""; draw(); } },
          c ? itemArt(c) : h("span", { class: "rart" }), h("small", null, label.replace("Leaderboard ", "")), h("b", null, c?.name || "None"));
      }));
      const bought = C.s.look.owned.filter(id => !COSMETICS.get(id)?.free).length;
      top.replaceChildren(
        h("div", { class: "shophead" }, h("h2", null, "Locker"), h("small", { class: "lcount" }, plain(`${bought} item${bought === 1 ? "" : "s"} bought`))),
        h("div", { class: "wearbox" }, h("h3", { class: "wtitle" }, "Wearing Now", h("small", null, plain("one of each kind"))), wearing),
        chips(new Set(mine.map(c => c.kind)), kind, k2 => { kind = k2; key = ""; draw(); }));
      const shown = mine.filter(c => kind === "all" || c.kind === kind);
      body.replaceChildren(...KINDS.map(([k2, label]) => section(label, shown.filter(c => c.kind === k2), card)).filter(Boolean),
        bought ? "" : h("p", { class: "storeintro" }, plain("You haven't bought anything yet. Find things to wear in the Store.")));
      for (const g of body.querySelectorAll(".lgrid")) g.classList.add("tiles");
    }];
  }

  function farmView() {
    /* Drag a Dawn from the tray into an aura to start Aura Farming. Dragging works
       with a mouse or a finger. You can also tap a Dawn, then tap an aura. */
    const F = D.farm, title = h("h2"), sub = h("p", { class: "farmsub" }), tray = h("div", { class: "tray" }), hint = h("p", { class: "trayhint" });
    let picked = null, drag = null, trayKey = null;
    const zones = D.auras.map((au, i) => {
      const glow = h("img", { class: "fglow", alt: "", src: au.aura, draggable: "false" });
      const zap = au.sparks ? h("img", { class: "fglow fzap", alt: "", src: au.sparks, draggable: "false" }) : null;
      const core = h("span", { class: "fcore" }), price = h("span", { class: "fprice" });
      const zone = h("button", { class: "fzone", onclick: () => { if (picked) place(i, picked); } }, glow, core, zap, price);
      zone.dataset.aura = i;
      const name = h("b"), info = h("span"), state = h("span", { class: "fstate" }), bar = h("span", { class: "bar" }, h("i"));
      bar.style.setProperty("--c", au.color); zone.style.setProperty("--c", au.color);
      return { i, au, zone, core, price, name, info, state, bar, key: null, el: h("li", null, zone, name, info, state, bar) };
    });
    function place(i, a) {
      if (C.canFarm(i, a) && !warnedSpend && C.farmCost(i, a) >= C.s.points * 0.1) return careful(C.farmCost(i, a), () => { if (C.farm(i, a)) { picked = null; save(); draw(); } });
      if (C.farm(i, a)) { picked = null; save(); draw(); return; }
      const st = C.farmState(i), busy = C.farmSlot(a);
      C.say(st === "locked" ? `${D.auras[i].name} hasn't opened yet` : st !== "ready" ? `${D.auras[i].name} isn't ready yet`
        : busy >= 0 ? `${a.form}s are already in ${D.auras[busy].name}` : `You need ${fmt(C.farmCost(i, a))} ${G.currency}`);
    }
    // Dragging: a copy of the Dawn's picture follows the pointer; letting go over an aura places it.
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

    return [[title, sub, hint, tray, h("ul", { class: "farm" }, zones.map(z => z.el))], () => {
      set(title, F.name);
      setPlain(sub, `Drag a Dawn from your ${D.armyName} into an aura. Every Dawn of that kind is boosted for ${F.seconds / 60} minutes, then the aura regenerates for ${F.rest / 60} minute.`);
      const owned = G.army.servants.filter(a => C.lv(a.id) > 0);
      // every Dawn you've passed shows up; the ones not recruited yet are dimmed until you recruit them
      const shown = G.army.servants.filter(a => C.lv(a.id) > 0 || C.canServe(a));
      if (picked && (!C.lv(picked.id) || C.farmSlot(picked) >= 0)) picked = null;
      setPlain(hint, !owned.length ? `Recruit Dawns in the ${D.armyName} first.` : drag?.moved ? `Drop the ${drag.a.form}s on a ready aura.` : picked ? `Now tap an aura to put the ${picked.form}s in it, or tap ${picked.form} again to cancel.` : "Drag a Dawn into a ready aura (or tap a Dawn, then tap an aura).");
      // the tray of Dawns
      const tk = shown.map(a => a.id + C.lv(a.id) + "/" + C.farmSlot(a)).join() + "|" + picked?.id;
      if (tk !== trayKey && !drag) {
        trayKey = tk;
        tray.replaceChildren(...shown.map(a => {
          const busy = C.farmSlot(a), none = !C.lv(a.id);
          const chip = h("button", { class: `chip${busy >= 0 || none ? " busy" : ""}${picked === a ? " picked" : ""}`, "aria-pressed": picked === a, "aria-disabled": busy >= 0 || none },
            h("span", { class: "shot" }, photo(formOf(a))),
            h("span", { class: "ptext" }, h("b", null, a.form), h("small", null, none ? `Recruit in the ${D.armyName}` : busy >= 0 ? `In ${D.auras[busy].name}` : `${fmt(C.lv(a.id))} in the ${D.armyName}`)));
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
        const { i, au } = z, st = C.farmState(i), f = C.s.farm[i], known = C.s.level >= au.level;
        const key = st + "|" + (st === "farming" ? f.who : "");
        if (z.key !== key) {
          z.key = key; z.el.className = st;
          z.core.replaceChildren(st === "locked" ? icon("lock") : st === "farming" ? photo(formOf(servant(f.who))) : h("span", { class: "plus" }, st === "ready" ? "+" : ""));
          z.zone.setAttribute("aria-label", st === "ready" ? `Put the picked Dawn in ${au.name}` : au.name);
        }
        const can = holding && C.canFarm(i, holding);
        z.zone.classList.toggle("can", !!can);
        z.zone.classList.toggle("cant", !!holding && !can);
        set(z.price, st !== "ready" ? (st === "resting" ? clock(f.rest) : "") : holding ? (C.farmSlot(holding) >= 0 ? "In use" : fmt(C.farmCost(i, holding))) : "Drop here");
        set(z.name, st === "locked" && !known ? "???" : au.name);
        set(z.info, `x${fmt(au.boost * C.ab("farm"))} ${G.currency} and ${C.s.dawnos.won ? G.compound.name : D.dust.name}`);
        const fill = st === "farming" ? f.left / F.seconds : st === "resting" ? 1 - f.rest / F.rest : 0;
        z.bar.hidden = !(st === "farming" || st === "resting");
        z.bar.firstChild.style.width = fill * 100 + "%";
        set(z.state, st === "locked" ? `Opens after Dawn goes beyond ${known ? au.name : "???"}`
          : st === "farming" ? `${servant(f.who).form}s are Aura Farming · ${clock(f.left)} left`
          : st === "resting" ? `Regenerating · ready in ${clock(f.rest)}` : "Ready");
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
    const k = x.per * C.effLv(lvl) * (C.boostedDawn(x) ? G.mydawns.boosted : 1);   // (high levels count less; Compound D boosts the Dawn who beat Soldier Dawn)
    return { click: `Dawns per click +${pct(k)}`, helpers: `Helpers +${pct(k)}`, force: `${D.armyName} earns +${pct(k)}`, xp: `XP and Dawn Level XP +${pct(k)}`,
      cd: `${G.compound.name} +${pct(k)}`, dust: `${D.dust.name} +${pct(k)}`, all: `Everything earns +${pct(k)}`, stage: `Stage-ups ${pct(1 - 1 / (1 + k))} cheaper`,
      syringe: `The syringe fills +${pct(k)} faster`, lucky: `${G.lucky.name} shows up +${pct(k)} more`, luckyPower: `${G.lucky.name}'s boosts +${pct(k)}`,
      farm: `Auras +${pct(k)} stronger`, farmCost: `Auras ${pct(Math.min(.75, k))} cheaper`,
      farmTime: `Auras last +${pct(k)} longer`, collectCost: `Collectors ${pct(Math.min(.6, k))} cheaper` }[x.ability];
  }
  /* ---------- THE DAWN FORCE after Dawnos: recruiting, collectors, and every Dawn's level ----------
     Every Dawn you've collected has a level and an ability; she levels up by herself as she gets XP.
     The one you equip is the Dawn you click, and only she gets XP from your clicks. */
  function forceView() {
    const title = h("h2"), field = h("div", { class: "field small" }), now = h("div", { class: "clickas" }), body = h("div", { class: "forcelist" });
    const top = h("div", { class: "stagedawn" });   // the Dawn of the stage you're at, ready to equip, above everything
    const note = h("p", { class: "fnote" }, plain("Each Dawn earns XP for her own part in your progress: the one you equip from your clicks, and each kind in the Force from what it earns for you (collectors and Aura Farming count). They level up by themselves."));
    let fieldKey = null, key = "";
    const servantOf = x => G.army.servants.find(a => a.form === x.name && C.clearedAt(a.form) < Infinity);
    function card(x) {
      const a = servantOf(x), lvl = C.mineLv(x.id), need = C.mineNeed(x.id), xp = C.s.mine.xp[x.id], on = C.shownDawn().id === x.id;
      const head = h("span", { class: "fhead" }, h("b", null, x.name), x.gift ? "" : h("span", { class: "flv" }, `Lv ${lvl}`), a ? h("span", { class: "fcount" }, plain(`${fmt(C.lv(a.id))} in the Force`)) : "");
      // a gift Dawn is just a look: no ability and no levels
      const ability = h("span", { class: "fab" }, plain(x.gift ? "A gift from the developer. Equip her to click as her" : abilityText(x, Math.max(1, lvl)) + (lvl ? "" : " at Lv 1")));
      const e = a && C.lv(a.id) ? C.kindEarns(a) : null, fs = a ? C.farmSlot(a) : -1;
      const xps = e ? C.mineRate(a, e) : 0;
      const bar = h("span", { class: "fxp" }, h("span", { class: "mbar" }, h("i", { style: `width:${Math.min(100, xp / need * 100)}%` })),
        h("small", null, plain(`${fmt(Math.floor(xp))} / ${fmt(need)} XP${on ? ` · +${G.mydawns.clickXp} a click` : ""}${xps ? ` · +${xps < 1 ? xps.toFixed(2) : xps.toFixed(1)} a second${fs < 0 ? "" : " farming"}` : ""}`)));
      const lines = x.gift ? [head, ability] : [head, ability, bar];
      if (C.boostedDawn(x)) lines.splice(2, 0, h("span", { class: "fboosted" }, plain(`Boosted by ${G.compound.name}: ability x${G.mydawns.boosted} · her ${D.armyName} x${G.compound.again.force} · level XP x${G.compound.again.xp}`)));
      const acts = h("div", { class: "acts" });
      acts.append(h("button", { type: "button", class: on ? "equipped" : "equip", "aria-pressed": String(on), onclick: () => { if (on) return; C.equipDawn(x.id); save(); shown = -2; draw(); C.say(`Clicking as ${x.name}`); } }, on ? "✓ Clicking" : "Equip"));
      if (a) {
        const slot = C.farmSlot(a), boosted = slot >= 0 ? ` · x${fmt(D.auras[slot].boost * C.ab("farm"))} in ${D.auras[slot].name}` : "";
        const each = a.perSecond * C.rate.all * C.farmBoost(a) * G.dawnverse.forceTimes * C.ab("force");
        lines.push(h("span", { class: "fearn" }, plain(`Each earns ${fmt(each)} per second${boosted}`)));
        const n = C.dist(a), free = C.lv(a.id) - n, okR = C.canBuy(a), okC = C.canPromote(a);
        if (a.distributor && n) lines.push(h("span", { class: "dist" }, plain(`${plural(n, D.distributor)}, each brings in ${fmt(a.dust * C.farmBoost(a) * C.ab("cd"))} ${G.compound.name} a second`)));
        acts.append(h("button", { type: "button", class: okR ? "main" : "", "aria-disabled": !okR, onclick: () => purchase(a) }, `Recruit · ${fmt(C.costOf(a))}`));
        if (a.distributor) acts.append(h("button", { type: "button", class: okC ? "blue" : "", "aria-disabled": !okC, onclick: () => careful(C.distCost(a), () => { if (C.promote(a)) { draw(); save(); } }) },
          free ? `Make ${D.distributor} · ${fmt(C.distCost(a))}` : C.lv(a.id) ? `All are ${D.distributor}s` : "Recruit one first"));
      }
      const boosted = C.boostedDawn(x);
      return h("li", { class: "fdawn" + (on ? " on" : "") + (boosted ? " serumcard" : ""), title: boosted ? `Boosted by ${G.compound.name} forever` : null },
        boosted ? cardSerum() : "", h("span", { class: "shot" }, photo({ image: x.image, name: x.name })), h("div", { class: "finfo" }, ...lines), acts);
    }
    return [[top, title, now, field, note, body], () => {
      const size = C.armySize();
      set(title, `${D.armyName}: ${plural(size, "Dawn Servant")}, earning ${fmt(C.rate.army)} per second`);
      const fk = G.army.servants.map(a => C.lv(a.id) + "/" + C.dist(a)).join();
      if (fk !== fieldKey) {                   // up to 40 faces, in proportion to the real Force
        fieldKey = fk;
        const scale = Math.min(1, 40 / Math.max(1, size));
        field.replaceChildren(...G.army.servants.flatMap(a => Array.from({ length: Math.ceil(C.lv(a.id) * scale) }, (_, i) => h("span", { class: i < Math.ceil(C.dist(a) * scale) ? "troop seller" : "troop" }, photo(formOf(a))))));
        if (!size) field.append(h("b", null, "Recruit your first Dawn Servant"));
      }
      const k = G.mydawns.dawns.map(x => [C.mineHas(x), C.mineLv(x.id), Math.floor(C.s.mine.xp[x.id] / C.mineNeed(x.id) * 25)].join()).join("|") + C.shownDawn().id + "|" + fk + "|"
        + G.army.servants.map(a => [C.canBuy(a), C.canPromote(a), C.farmSlot(a)].join()).join() + Math.floor(Math.log10(1 + C.rate.army) * 5);
      if (k === key) return;
      key = k;
      const me = C.shownDawn();
      now.classList.toggle("serumcard", C.boostedDawn(me));
      now.replaceChildren(...(C.boostedDawn(me) ? [cardSerum()] : []), h("span", { class: "shot" }, photo({ image: me.image, name: me.name })),
        h("div", null, h("small", null, "Clicking as"), h("b", null, me.gift ? me.name : `${me.name} · Lv ${C.mineLv(me.id)}`)));
      // the stage's own Dawn sits at the very top (so she isn't listed again below)
      const sd = C.stageDawn();
      top.replaceChildren(...(sd && C.mineHas(sd) ? [h("h3", { class: "fsec" }, `This Stage: ${sd.name}`), h("ul", { class: "servants vforce" }, card(sd))] : []));
      const have = G.mydawns.dawns.filter(x => C.mineHas(x) && x !== sd);
      const force = have.filter(x => servantOf(x)), others = have.filter(x => !servantOf(x));
      body.replaceChildren(
        h("h3", { class: "fsec" }, "Dawn Servants"), h("ul", { class: "servants vforce" }, ...force.map(card)),
        others.length ? h("h3", { class: "fsec" }, "Your Other Dawns") : "", others.length ? h("ul", { class: "servants vforce" }, ...others.map(card)) : "");
    }];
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
    return [[head, syr, info, fightBtn, list], () => {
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
          h("p", { class: "cdwarn" }, plain("Boost your Dawns while you can! It's a good idea to be as prepared as possible if the Dawnverse were to break.")),
          h("div", { class: "evbox" }, h("b", { class: "evcount" }, evLeft()), h("small", null, plain(G.event.name)))]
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
      if (won) C.say(`You beat ${GT.name}! Stage up to ${VS[C.s.verse.stage + 1].name} when you're ready.`);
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

  /* ---------- tabs ---------- */
  let tab = "click", drawView = () => {};
  // The Aura Farm tab only shows once Dawn is Dawnku, and opens when she passes her first aura.
  // the Stage Up button (the Dawnverse)
  $("stageUp").onclick = () => {
    if (C.atGate()) return tryGate();
    const to = C.stageUp();
    if (!to) { const c = C.stageCost(); return C.say(`Stage up needs ${fmt(c.dawns)} ${G.currency} and ${fmt(c.cd)} ${G.compound.name}`); }
    Music.sfx("arrive"); save(); shown = -2; draw();
    C.say(`Dawn staged up to ${to}!`);
  };
  const opensAt = id => id === "army" ? G.army.level : id === "farm" ? C.farmOpenAt(0) : 0;
  const shows = id => id === "farm" ? ku() : id === "boosts" ? true : ["balls", "store", "locker"].includes(id) ? C.s.dawnos.won : true;   // after Dawnos (Boosts goes away: the Dawn Force has each Dawn's level)
  const roadOpen = () => ku() && C.s.level >= G.dawnos.start && !C.s.dawnos.won;   // the ROAD TO DAWNOS button, gone once she's beaten
  $("roadBtn").onclick = () => open("road");
  const nav = {}, locked = id => C.s.level < opensAt(id), tabName = id => id === "army" ? words().army : C.s.dawnos.won && G.dawnverseTabs[id] || G.tabs[id];
  // the Store has its own button at the very top (after Dawnos), not a tab in the row
  // the Store and the Locker have their own buttons at the very top (after Dawnos)
  const goTo = id => {
    open(id);
    if (!matchMedia("(max-width: 760px)").matches) return;
    // phones: scroll so the page's title sits just under the top bar and the sticky tabs
    const y = $("view").getBoundingClientRect().top + scrollY - (document.querySelector(".top").offsetHeight + (document.querySelector("nav")?.offsetHeight || 0) + 20);
    scrollTo({ top: y, behavior: "smooth" });
  };
  $("arcadeBtn").onclick = () => goTo("arcade");
  $("storeBtn").onclick = () => goTo("store");
  $("lockerBtn").onclick = () => goTo("locker");
  for (const id of Object.keys(G.tabs)) {
    if (id === "store" || id === "locker") continue;
    nav[id] = h("button", { onclick: () => locked(id) ? C.say(`The ${tabName(id)} opens at level ${opensAt(id)}`) : open(id) });
    $("nav").append(nav[id]);
  }
  function open(id) {
    tab = id;
    const verse = C.s.dawnos.won;
    const [els, fn] = id === "army" ? (verse ? forceView() : army()) : id === "farm" ? farmView() : id === "road" ? roadView() : id === "balls" ? (verse ? compoundView() : roadView(true))
      : id === "store" ? storeView() : id === "locker" ? lockerView() : id === "arcade" ? Arcade.view() : upgrades(id);
    viewVerse = verse;
    $("view").replaceChildren(...els); $("view").scrollTop = 0; drawView = fn;
    draw();
  }
  let viewVerse = false;
  function draw() {
    if (tab && (tab === "army" || tab === "balls") && viewVerse !== C.s.dawnos.won) return open(tab);   // Dawnos was just beaten: the tab changes
    const track = C.s.dawnos.won && COSMETICS.get(C.s.look.equip.music)?.song;   // the soundtrack from the store
    Music.set(C.fighting ? (foe || G.temu.name) : track || (ku() ? D.name : C.form().now.name));
    set($("points"), fmt(Math.floor(C.s.points)));
    set($("perClick"), `${fmt(C.rate.click)} per click,`);
    set($("perSec"), `${fmt(C.rate.sec)} per second`);
    $("productBox").hidden = !C.making() || C.s.dawnos.won;   // after Dawnos, David Dust is in the top bar
    $("dustChip").hidden = !C.s.dawnos.won;
    if (C.s.dawnos.won) { setPlain($("dustAmt"), fmt(Math.floor(C.s.product))); $("dustChip").title = `${D.dust.name}: ${fmt(C.productRate())} per second, for the Store`; }
    set($("product"), `${fmt(Math.floor(C.s.product))} ${words().product}`);
    const verse = C.s.dawnos.won;
    set($("productRate"), verse ? `${fmt(C.productRate())} per second, for the Store` : `${fmt(C.productRate())} per second, XP x${C.xpTimes().toFixed(1)}`);
    $("cdBox").hidden = !verse;
    if (verse) { setPlain($("cd"), `${fmt(Math.floor(C.s.verse.cd))} ${G.compound.name}`); setPlain($("cdRate"), `${fmt(C.cdRate())} per second, XP x${C.xpTimes().toFixed(1)}`); }
    if (iconKu !== ku()) { iconKu = ku(); $("productIcon").replaceChildren(iconKu ? productIcon(["#ff9a2e", "#e06a00", "#ffd29a", "#fff0dc"]) : productIcon()); $("productBox").classList.toggle("dust", iconKu); }
    drawDawn();
    for (const id in nav) {
      set(nav[id], locked(id) ? `${tabName(id)}: level ${opensAt(id)}` : tabName(id));
      nav[id].hidden = !shows(id);
      if (!shows(id) && tab === id) return open("click");
      nav[id].classList.toggle("locked", locked(id));
      nav[id].setAttribute("aria-pressed", id === tab);
    }
    for (const [b2, id] of [["arcadeBtn", "arcade"], ["storeBtn", "store"], ["lockerBtn", "locker"]]) { $(b2).hidden = !C.s.dawnos.won; $(b2).setAttribute("aria-pressed", tab === id); }
    { const n = C.s.dawnos.won ? Arcade.badge() : 0, b = $("arcadeBtn").querySelector(".abadge"); b.hidden = !n; if (b.textContent !== String(n)) b.textContent = n; }   // daily tokens and challenges waiting
    $("shopgroup").hidden = !C.s.dawnos.won;
    $("view").closest(".panel").classList.toggle("whole", tab === "store" || tab === "locker" || tab === "arcade");   // Store, Locker and Arcade: the whole pane scrolls together
    if ((tab === "store" || tab === "locker" || tab === "arcade") && !C.s.dawnos.won) return open("click");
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
    const g = (G.gifts || []).find(g => me.name && me.name.toLowerCase() === g.to.toLowerCase() && !C.s.gifts.includes(g.dawn));
    if (!g) return;
    if ($("ask").open || $("board").open) return setTimeout(checkGifts, 800);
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
    ready: () => lbOn && C.s.dawnos.won, dust: () => C.s.product,
    take: n => { if (!(n > 0) || C.s.product < n) return false; C.s.product -= n; save(); draw(); return true; },
    give: n => { if (n > 0) { C.s.product += n; save(); draw(); } },
  });
  // the Arcade (arcade.js): Dawn Tokens, the daily login popup and the challenges
  Arcade.init({
    C, save, draw: () => draw(), say: t => C.say(t), sfx: n => Music.sfx(n), itemArt, lookChanged, openTab: () => goTo("arcade"),
    busy: () => document.hidden || !!document.querySelector("dialog[open]") || !$("cine").hidden || !$("arena").hidden || C.fighting || document.body.classList.contains("pokeropen") || Dust.active || !!$("gauntletfx"),
  });
  let board = { players: [], total: 0 }, lbState = "loading", myRank = null, lastSent = "", editing = false, problem = "", lbTimer = 0;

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
      if (r.ok) { lastSent = key; myRank = d.rank; drawBoardBtn(); }
      return r.status === 429 ? {} : d;
    } catch { lbState = "offline"; return { error: "The leaderboard is offline right now" }; }
  }
  async function loadBoard() {
    try {
      const r = await fetch(LB.url + "/top", { cache: "no-store" });
      if (!r.ok) throw 0;
      board = await r.json(); lbState = "ok";
    } catch { lbState = "offline"; }
    if (!$("board").querySelector(".profile")) drawBoard();   // while a player's profile is open, leave it alone (it updates after it's closed)
  }
  const drawBoardBtn = () => set($("boardBtn"), myRank && me.name ? `Leaderboard #${myRank}` : "Leaderboard");

  // the stats your mini profile shows other players
  function myProfile() {
    const won = C.s.dawnos.won, who = won ? C.shownDawn() : C.form().now;
    const gifs = C.s.look.owned.filter(id => COSMETICS.get(id)?.kind === "gif").length;
    return { stage: won ? VS[C.s.verse.stage].name : C.form().now.name, clicking: who?.name || "Dawn", sec: Math.floor(C.rate.sec), force: C.armySize(),
      collectors: G.army.servants.reduce((t, a) => t + C.dist(a), 0), items: C.s.look.owned.filter(id => !COSMETICS.get(id)?.free).length - gifs, gifs,
      ...(C.s.look.equip.border && C.s.look.equip.border !== "border-none" ? { border: C.s.look.equip.border } : {}),
      ...(C.s.badges.length ? { badges: [...C.s.badges] } : {}),
      ...(C.s.verse.wins > 1 ? { sdwins: C.s.verse.wins } : {}),   // Soldier Dawn beaten more than once: shown on her badge   // (the Dawnos and Soldier Dawn flags below are for older games)
      ...(won ? { dawnos: true } : {}), ...(C.beaten() ? { soldier: true } : {}) };
  }
  // a player's mini profile: tap their row on the leaderboard
  const dawnPic = name => (name = { "Normal Dawn": "Dawn", "Donnie Butcher": "Donny Butcher" }[name] || name, G.mydawns.dawns.find(x => x.name === name)?.image) || G.forms.find(f => f.name === name)?.image || G.forms[0].image;
  const ago = t => { const s = Math.max(0, Date.now() / 1000 - t); return s < 90 ? "just now" : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} hours ago` : `${Math.round(s / 86400)} days ago`; };
  function showProfile(p, mine) {
    const el = $("board"); el.querySelector(".profile")?.remove();
    const pr = mine ? myProfile() : (p.profile || {}), bn = mine ? myBanner() : p.banner, lvl = Number(p.level).toLocaleString("en-US");
    const stat = (label, value) => value == null ? "" : h("div", { class: "pstat" }, h("small", null, label), h("b", null, value));
    const close = h("button", { type: "button", class: "pclose", "aria-label": "Close" }, "✕");
    // the border from the shop goes around their Dawn picture too
    const frame = COSMETICS.get(pr.border)?.kind === "border" && pr.border !== "border-none" ? ` borderart ${pr.border}` : "";
    // when the player joined: from this row, or remembered from an earlier board where you were on it
    let since = p.since;
    try { if (mine && since) localStorage.setItem("dawn-clicker-since", since); if (mine && !since) since = Number(localStorage.getItem("dawn-clicker-since")) || 0; } catch {}
    const joined = since ? `Playing since ${new Date(since * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}` : "";
    // their badges: coins in a pane that scrolls sideways (older games only sent "beat Dawnos / Soldier Dawn" flags, so those count too)
    const ids = new Set([...(Array.isArray(pr.badges) ? pr.badges : []), ...(pr.dawnos ? ["dawnos"] : []), ...(pr.soldier ? ["soldier"] : [])]);
    const earned = G.badges.filter(b => ids.has(b.id));
    const times = b => b.id === "soldier" && pr.sdwins > 1 ? Math.floor(pr.sdwins) : 0;   // how many times, on the Soldier Down badge
    const coins = earned.map(b => h("span", { class: "pcoin", title: `${b.name}: ${b.how}${times(b) ? ` (x${times(b)})` : ""}`, tabindex: "0" },
      h("img", { src: b.image, alt: "" }), times(b) ? h("b", { class: "pcount" }, `x${times(b)}`) : "", h("small", null, plain(b.name))));
    const card = h("div", { class: "pcard", role: "dialog", "aria-label": `${p.name}'s profile` },
      banner(COSMETICS.get(bn)?.kind === "banner" ? bn : "banner-none"), close,
      h("div", { class: "phead" }, h("span", { class: "ppic" + frame }, photo({ image: dawnPic(pr.clicking), name: pr.clicking || "Dawn" })),
        h("div", null, h("h3", null, raw(p.name)), h("span", { class: "prank" }, `#${p.rank}${mine ? " · You" : ""}`), h("span", { class: "plvl" }, h("small", null, "LVL"), lvl))),
      h("div", { class: "pbadgebox" }, h("h4", null, "Badges"),
        coins.length ? h("div", { class: "pcoins", role: "list", "aria-label": "Badges" }, ...coins) : h("p", { class: "pnone" }, "No badges yet")),
      h("div", { class: "pstats" },
        stat(G.currency, fmt(p.dawns)), stat("Per Second", pr.sec != null ? fmt(pr.sec) : null), stat("Stage", pr.stage ? plain(pr.stage) : null), stat("Clicking As", pr.clicking ? plain(pr.clicking) : null),
        stat(D.armyName, pr.force != null ? fmt(pr.force) : null), stat("Collectors", pr.collectors != null ? fmt(pr.collectors) : null),
        stat("Store Items", pr.items != null ? fmt(pr.items) : null), stat("Chat GIFs", pr.gifs != null ? fmt(pr.gifs) : null)),
      h("p", { class: "pfoot" }, plain([joined, !mine && p.seen ? `seen ${ago(p.seen)}` : ""].filter(Boolean).join(" · "))));
    const wrap = h("div", { class: "profile", onclick: e => { if (e.target === wrap) wrap.remove(); } }, card);
    close.onclick = () => wrap.remove();
    el.append(wrap); close.focus();
    Music.sfx("notice");
  }
  const myBanner = () => C.s.dawnos.won && COSMETICS.get(C.s.look.equip.banner) ? C.s.look.equip.banner : "banner-none";
  // Each row: the player's banner behind it, with their level big and faded on the left
  function row(p, mine) {
    // your own row always shows the banner you have on right now
    const pick = mine ? myBanner() : p.banner, lvl = Number(p.level).toLocaleString("en-US"), bn = COSMETICS.get(pick)?.kind === "banner" ? pick : "banner-none";
    return h("li", { class: `rank${mine ? " me" : ""}${p.rank <= 3 ? " top" + p.rank : ""}${bn !== "banner-none" ? " has-bn" : ""}`, tabindex: "0", role: "button", "aria-label": `${p.name}'s profile`,
      onclick: () => showProfile(p, mine), onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); showProfile(p, mine); } } },
      banner(bn),
      h("span", { class: "place" }, `#${p.rank}`),
      h("span", { class: "who" }, h("b", null, raw(p.name)),
        h("b", { class: "lvl", "aria-label": `Level ${lvl}` }, h("small", null, "LVL"), lvl)),
      h("span", { class: "amt" }, h("b", null, fmt(p.dawns)), h("small", null, G.currency)));
  }

  function drawBoard() {
    const el = $("board");
    if (!el.open) return;
    let you;
    if (!me.name || editing) {
      const input = h("input", { type: "text", maxlength: 16, placeholder: "Your Name", value: me.name || "", "aria-label": "Your leaderboard name", autocomplete: "nickname" });
      const join = async e => {
        e.preventDefault();
        const name = input.value.trim(); if (!name) return;
        btn.setAttribute("aria-disabled", true);
        const d = await sendScore(name, true);
        if (d.ok) { me.name = d.name; saveMe(); drawBoardBtn(); editing = false; problem = ""; loadBoard(); checkGifts(); }
        else { problem = d.error || "Something went wrong"; drawBoard(); }
      };
      const btn = h("button", { class: "small main", type: "submit" }, me.name ? "Save" : "Join");
      you = h("form", { class: "you join", onsubmit: join },
        h("b", null, me.name ? "Change Your Name" : "Join the Leaderboard"),
        h("div", { class: "row" }, input, btn,
          me.name && h("button", { class: "small", type: "button", onclick: () => { editing = false; problem = ""; drawBoard(); } }, "Cancel")),
        problem ? h("small", { class: "problem", role: "alert" }, plain(problem)) : h("small", null, plain("Your name is public, so use a nickname.")));
      setTimeout(() => input.focus(), 50);
    } else {
      you = h("div", { class: "you" },
        h("span", null, "Playing as ", h("b", null, raw(me.name)), myRank ? ` · #${myRank}` : ""),
        h("button", { class: "link", type: "button", onclick: () => { $("board").close(); openSettings(); } }, "Change Name"));
    }
    const list = board.players.map(p => row(p, me.name && p.name.toLowerCase() === me.name.toLowerCase()));
    if (me.name && myRank > board.players.length && board.players.length)
      list.push(h("li", { class: "gap", "aria-hidden": "true" }, "⋯"), row({ rank: myRank, name: me.name, level: C.s.level, dawns: Math.floor(C.s.points), banner: myBanner() }, true));
    const note = lbState === "offline" ? "The leaderboard is offline right now. Your game still saves."
      : lbState === "loading" ? "Loading…" : !board.players.length ? "No one is on the leaderboard yet. Be the first!"
      : `${board.total} player${board.total === 1 ? "" : "s"}`;
    const keepProfile = el.querySelector(".profile");   // a profile that's open stays open when the board refreshes
    queueMicrotask(() => keepProfile && !el.querySelector(".profile") && el.append(keepProfile));
    el.replaceChildren(h("div", { class: "binner" },   // padding lives in here, so a click on the dialog itself means outside
      h("div", { class: "bhead" }, h("h2", null, "Leaderboard"), h("button", { class: "x", type: "button", "aria-label": "Close leaderboard", onclick: () => showBoard(false) }, "×")),
      you,
      h("ol", { class: "ranks" }, ...list),
      h("p", { class: `bnote${lbState === "offline" ? " off" : ""}` }, plain(note))));
  }
  // The leaderboard is a pop-up window. Esc, the × or clicking outside it closes it.
  function showBoard(open) {
    const el = $("board");
    if (open && !el.open) {
      el.showModal();
      lbState = board.players.length ? lbState : "loading"; drawBoard();
      sendScore().then(loadBoard);
      clearInterval(lbTimer); lbTimer = setInterval(loadBoard, LB.refresh * 1000);
    } else if (!open && el.open) el.close();
  }
  $("board").addEventListener("close", () => { clearInterval(lbTimer); editing = false; problem = ""; });
  $("board").addEventListener("click", e => { if (e.target === $("board")) showBoard(false); });   // a click on the dimmed area outside
  // Global Chat (chat.js) uses the leaderboard name and token
  window.DawnPlayer = {
    me: () => ({ name: me.name, token: me.token }),
    async join(name) {
      const d = await sendScore(name, true);
      if (d.ok) { me.name = d.name; saveMe(); drawBoardBtn(); }
      return d;
    },
  };
  if (lbOn) {
    $("boardBtn").hidden = false; drawBoardBtn();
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
      lbOn ? h("section", { class: "sbottom" }, h("h3", null, "Leaderboard Name"), nameForm) : "");
    if (!d.open) d.showModal();
  }
  $("settingsBtn").onclick = openSettings;
  $("settings").addEventListener("click", e => { if (e.target === $("settings")) $("settings").close(); });   // click outside to close

  /* ---------- start ---------- */
  titlePage();
  // On phones the tabs stick just under the top bar, whose height changes with what it shows.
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

  let before = Date.now(), sinceSave = 0;
  const loop = setInterval(() => {
    const t = Date.now(), dt = Math.min(60, Math.max(0, (t - before) / 1e3));   // no big payout after the computer sleeps
    before = t;
    C.tick(dt);
    if ((sinceSave += dt) > 10) { sinceSave = 0; save(); }
    draw(); luckyCheck();
  }, 100);
  addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
  return () => { save(); stopped = true; clearInterval(loop); clearInterval(evTimer); Music.set(null); };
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
      if (stop) { stop(); stop = null; release?.(); }   // saves and stops the game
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
