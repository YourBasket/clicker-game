/* Everything you see. The rules are in core.js, the names and prices in config.js. */
"use strict";
/* KEEP YOUR PLACE: screens redraw their lists often (after a Recruit, a purchase, every second for some numbers). Chrome keeps the page where it
   was, but Safari on iPhone can jump back to the top. So when part of the page is redrawn and the page moved without you scrolling,
   it goes back to where you were. (Opening a different screen still starts at its top.) */
(() => {
  let touched = 0;
  // (a finger on the screen, and a fling that keeps the page moving after you let go, both count as you scrolling)
  let fingers = 0;
  for (const ev of ["touchstart", "touchmove", "touchend", "wheel", "keydown"]) addEventListener(ev, e => { touched = performance.now(); if (e.type === "touchstart") fingers = e.touches.length; if (e.type === "touchend") fingers = e.touches.length; }, { passive: true, capture: true });
  addEventListener("scroll", () => { if (fingers || performance.now() - touched < 2500) touched = performance.now(); }, { passive: true, capture: true });
  // dragging the page's scrollbar with a mouse counts as you scrolling too (the press lands on the page itself, not on anything in it)
  let dragging = false;
  addEventListener("mousedown", e => { if (e.target === document.documentElement || e.target === document.body) dragging = true; }, { capture: true });
  addEventListener("mouseup", () => { if (dragging) { dragging = false; touched = performance.now(); } }, { capture: true });
  addEventListener("scroll", () => { if (dragging) touched = performance.now(); }, { passive: true });
  const userMoved = () => dragging || fingers > 0 || performance.now() - touched < 600 || performance.now() < (window.__dcScrollUntil || 0);   // (you, or the game scrolling on purpose)
  let want = null, at = 0;
  const hold = () => {
    if (want == null || userMoved()) { want = null; return; }
    if (Math.abs(scrollY - want) > 2) scrollTo(0, want);
    if (performance.now() - at < 400) requestAnimationFrame(hold); else want = null;   // (keep it for a few frames, while pictures settle)
  };
  // and after you tap a button: if the page jumps up by itself while you're still on the same screen, go back to where you were
  window.__dcOpens = 0;
  addEventListener("click", e => {
    if (!e.target.closest?.("button, [role=button], label") || scrollY < 120) return;
    const y = scrollY, opens = window.__dcOpens, t0 = performance.now();
    const check = () => {
      if (window.__dcOpens !== opens || userMoved() || document.querySelector("dialog[open]:not(#board)")) return;   // (a new screen, your own scrolling, or a popup: leave it)
      if (scrollY < y - 80) scrollTo(0, y);
      if (performance.now() - t0 < 900) requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  }, true);
  const rc = Element.prototype.replaceChildren;
  Element.prototype.replaceChildren = function (...kids) {
    const y = scrollY;
    rc.apply(this, kids);
    if (y > 0 && !userMoved() && !window.__dcOpening && Math.abs(scrollY - y) > 2) {   // (only when rebuilding actually made the page jump)
      if (want == null) { want = y; at = performance.now(); requestAnimationFrame(hold); }
      if (Math.abs(scrollY - y) > 2) scrollTo(0, y);
    }
  };
})();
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
    const raw = JSON.stringify(C.signed(C.s));
    keep(SAVES.main, raw); keep(G.saveKey + "-at", String(Date.now()));
    if (C.s.best >= backupBest) { keep(SAVES.backup, raw); backupBest = C.s.best; }   // never back up a step backwards
  }

  // A pop-up with a title, text and buttons: [[label, what it does, main?], ...]
  // while AFK Mode is on, popups wait: they show one after another when you're back
  const afkQueue = [];
  function popup(title, text, buttons, image) {
    if (window.__dcTrip && !popup.now) { (window.__dcTripQ = window.__dcTripQ || []).push([title, text, buttons, image]); return; }   // (nothing pops up over the portal trip: it waits until it's over)
    if (C.afkOn?.() && !popup.now) { if (!afkQueue.some(q => q[0] === title)) afkQueue.push([title, text, buttons, image]); return; }
    const row = h("div", { class: "row" }, buttons.map(([label, fn, main]) => h("button", { class: main ? "main" : null, onclick: settled(() => { $("ask").close(); fn?.(); }) }, label)));
    const paras = !text ? [] : text instanceof Node ? [text] : String(text).split(/\n+/).map(t => h("p", null, plain(t)));   // (a new line in the text starts a new paragraph)
    $("ask").replaceChildren(...[image && h("img", { src: image, alt: "" }), h("h2", null, title), ...paras, row].filter(Boolean));
    $("ask").oncancel = e => e.preventDefault();
    $("ask").showModal();
  }

  // WHAT YOU EARNED: each amount next to its currency's icon (for While You Were Away, gifts, prizes and the like)
  const CUR = () => ({ dawns: ["coinicon", G.currency], dust: ["coinicon dustc", D.dust.name], cd: ["cdicon", G.compound?.name || "Compound D"], tokens: ["dtoken", "Dawn Tokens"],
    levels: ["lvicon", "Levels"], upgrades: ["upicon", "Upgrades"], phases: ["phicon", "Phase Ups"] });
  function earnedBox(lead, rows, extra) {
    const list = (rows || []).filter(([n]) => n >= 1);
    return h("div", { class: "earned" }, lead ? h("p", null, plain(lead)) : "",
      list.length ? h("ul", { class: "earnrows" }, ...list.map(([n, k]) => { const [ic, label] = CUR()[k] || ["coinicon", k];
        return h("li", null, h("i", { class: ic, "aria-hidden": "true" }), h("b", null, (k === "levels" ? "+" : "") + fmt(n)), h("span", null, plain(label))); })) : "", extra || "");
  }
  // THE SIDE MENU on computers: a handle on its edge slides it away and back (remembered for next time)
  { const btn = h("button", { type: "button", class: "railtoggle", "aria-controls": "rail" }, h("i", { "aria-hidden": "true" }));
    const setRail = (shut, quiet) => { document.body.classList.toggle("railshut", shut); btn.setAttribute("aria-expanded", String(!shut)); btn.setAttribute("aria-label", shut ? "Open the side menu" : "Close the side menu"); btn.title = shut ? "Open the menu" : "Close the menu";
      $("rail").inert = shut && matchMedia("(min-width: 761px)").matches; if (!quiet) try { localStorage.setItem("dawn-rail-shut", shut ? "1" : "0"); } catch {} };
    btn.onclick = () => setRail(!document.body.classList.contains("railshut"));
    document.body.append(btn); let was = false; try { was = localStorage.getItem("dawn-rail-shut") === "1"; } catch {} setRail(was, true); }
  /* ACHIEVED! A little card that slides in at the top when you finish a challenge or earn a badge, shines, and slides away by
     itself after a few seconds (one at a time, in order). Tap it to go claim it. */
  const achQ = []; let achOn = false;
  function achieve(a) { achQ.push(a); if (!achOn) achNext(); }
  function achNext() {
    const a = achQ.shift(); if (!a) { achOn = false; return; } achOn = true;
    const card = h("button", { type: "button", class: "achieve k-" + (a.kind || "challenge"), onclick: () => { card.classList.add("out"); a.go && a.go(); } },
      h("span", { class: "achico", "aria-hidden": "true" }, a.image ? h("img", { src: a.image, alt: "" }) : h("i")),
      h("span", { class: "achtxt" }, h("small", null, plain(a.title || "Challenge Complete")), h("b", null, plain(a.name)), a.sub ? h("em", null, plain(a.sub)) : ""),
      h("span", { class: "achshine", "aria-hidden": "true" }));
    document.body.append(card); Music.sfx("a-bonus");
    setTimeout(() => card.classList.add("out"), 4600);
    setTimeout(() => { card.remove(); setTimeout(achNext, 250); }, 5200);
  }
  C.onBadge = b => achieve({ kind: "badge", title: "Badge Earned", name: b.name, sub: b.how, image: b.image, go: () => openMyProfile() });
  C.onEarnLook = c => { save(); C.say(`You earned ${c.name}, a new ${KIND1[c.kind] || "item"}! Put it on in your Locker`); Music.sfx("a-level"); };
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
    : VS.find(x => x.name === a.form) || V2S.find(x => x.name === a.form) || V2S.find(x => x.hero?.name === a.form)?.hero || null);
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
    scene.classList.toggle("serum", on); $("clicker").classList.toggle("ring-serum", on);   // (the class too, for browsers without :has)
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
  // THE POWER CHAMBER on the Dawn pane: golden energy while one of your Dawns is in a station (stronger if it's the one you click as)
  let chargeOn = null;
  function chargeScene(on, mine) {
    const k = on ? (mine ? "mine" : "on") : "";
    if (k === chargeOn) return;
    chargeOn = k;
    const scene = $("scene");
    let fx = scene.querySelector(".chargefx");
    if (on && !fx) {
      fx = h("div", { class: "chargefx", "aria-hidden": "true" }, h("i", { class: "crays" }), h("i", { class: "cglow" }), h("i", { class: "csweep" }));
      for (let k2 = 0; k2 < 18; k2++) { const sp = h("i", { class: "spark" }); sp.style.cssText = `--x:${(k2 * 41 % 100)}%;--d:${2.4 + (k2 * 7 % 5) * .5}s;--w:${(k2 % 2 ? 1 : -1) * (6 + k2 % 18)}px;animation-delay:-${(k2 * .7) % 4}s`; fx.append(sp); }
      scene.append(fx);
    }
    if (fx) { fx.hidden = !on; fx.classList.toggle("mine", !!mine); }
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
  const EGG = G.egg, HOGS = G.army.servants.filter(a => a.resist), HEROES = G.army.servants.filter(a => G.verse2.parts[2] && a.v2 >= G.verse2.parts[2].from);
  const v2s = i => { const x = C.v2Info(i); return x && { ...x, image: x.image || G.verse2.placeholder }; };   // (with an Adawnger's hero form once she has it)
  const stg = (k = 0) => C.v2() ? v2s(C.s.v2.stage + k) : VS[C.s.verse.stage + k];   // Dawn's stage now (k = 1: the next one)
  const stages = () => C.v2() ? V2S : VS;
  /* THE ADAWNGERS: a Dawn transforming into her hero form. The old picture charges up, the hero's own effect bursts out around the
     picture (it can spill past its edges), and the hero flashes in at the peak. "kind" is her "fx" from config.js. */
  let heroNow = null, heroSwapAt = 0, heroBase = "";
  function heroShow(pic, st) {
    const box = $("clicker"), old = [...box.children].filter(c => c.classList.contains("photo")), kind = st.fx || "stars";
    old.forEach(o => o.classList.remove("newhair"));   // (a fade still running stops, so it can't fight the transformation)
    old.slice(0, -1).forEach(o => o.remove());   // (only the picture on top charges up)
    if (calmMotion.matches) { box.replaceChildren(pic); return; }
    heroSwapAt = performance.now() + 820; heroBase = st.base || "";   // (her name changes at the flash, with the picture)
    setTimeout(() => { draw(); const n = $("stageName"); n.classList.remove("heroname"); void n.offsetWidth; n.classList.add("heroname"); }, 840);
    pic.classList.add("heroin");
    const flash = h("i", { class: "hxflash", "aria-hidden": "true" });
    box.append(pic, flash); box.classList.add("heroing", "hx-" + kind); box.style.setProperty("--hc", st.accent);
    setTimeout(() => { old.forEach(o => o.remove()); flash.remove(); pic.classList.remove("heroin"); box.classList.remove("heroing", "hx-" + kind); }, 2300);
    heroBurst(box, kind, st.accent);
  }
  // the burst: behind the picture and the words, inside Dawn's card (so it never covers her name or spills off the card);
  // Iron Dawn's armor plates are the one part in front, closing in around her
  function heroBurst(box, kind, color) {
    const scene = $("scene"), sr = scene.getBoundingClientRect(), r = box.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2.4;
    const make = (cls, ref) => { const rr = ref.getBoundingClientRect(), cx = r.left - rr.left + r.width / 2, cy = r.top - rr.top + r.height / 2;
      const fx = h("div", { class: "herofx " + cls + " fx-" + kind, "aria-hidden": "true" });
      Object.assign(fx.style, { left: cx - size / 2 + "px", top: cy - size / 2 + "px", width: size + "px", height: size + "px" });
      fx.style.setProperty("--hc", color); fx.style.setProperty("--R", size / 2 + "px"); fx.style.setProperty("--P", r.width / 2 + "px"); return fx; };
    const back = make("back", scene);
    const add = (el, n, mk) => { for (let i = 0; i < n; i++) { const e = mk(i); e.style.setProperty("--i", i); e.style.setProperty("--n", n); el.append(e); } };
    const bolt = cls => { const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), pl = document.createElementNS(ns, "polyline");
      svg.setAttribute("viewBox", "0 0 40 100"); svg.setAttribute("class", cls); pl.setAttribute("points", "22,0 12,42 24,46 10,100 30,40 18,36 28,0");
      svg.append(pl); return svg; };
    // every hero: energy gathers in, then a shockwave when she transforms
    add(back, 14, () => h("i", { class: "hf-gather" }));
    back.append(h("i", { class: "hf-halo" }), h("i", { class: "hf-shock" }));
    if (kind === "stars") add(back, 14, () => h("b", { class: "hf-star" }, "★"));
    else if (kind === "cosmic") add(back, 4, () => h("i", { class: "hf-ring" }));
    else if (kind === "sting") add(back, 8, () => bolt("hf-zap"));
    else if (kind === "arrows") add(back, 10, () => h("i", { class: "hf-arrow" }));
    else if (kind === "smash") { add(back, 3, () => h("i", { class: "hf-wave" })); add(back, 14, () => h("i", { class: "hf-rock" })); }
    else if (kind === "thunder") { add(back, 5, () => bolt("hf-bolt")); add(back, 2, () => h("i", { class: "hf-ring thin" })); }
    scene.append(back); setTimeout(() => back.remove(), 2800);
    if (kind === "armor") {   // the plates close in over her, in front, then she's revealed
      const front = make("front", box.parentElement); add(front, 8, () => h("i", { class: "hf-plate" })); front.append(h("i", { class: "hf-core" }));
      box.parentElement.append(front); setTimeout(() => front.remove(), 2400);
    }
    if (kind === "smash" || kind === "thunder") setTimeout(() => { box.classList.add("hf-jolt"); setTimeout(() => box.classList.remove("hf-jolt"), 450); }, 820);
  }
  C.onHero = st => {
    heroNow = { ...st.hero, base: st.name };
    Music.sfx("hero-" + (st.hero.fx || "stars"));   // (each hero's own sound, timed to her transformation)
    save(); draw();
    C.say(`${st.name} became ${st.hero.name}!`);
  };
  function drawMulti() {
    const st = stg(), who = C.shownDawn(), disp = C.displayDawn(), next = stg(1);
    theme(st.accent, true);
    if (shown !== "verse:" + disp.id + ":" + st.name) {
      const first = typeof shown !== "string";
      shown = "verse:" + disp.id + ":" + st.name;
      const pic = photo({ image: disp.image, name: disp.name }), hero = heroNow && disp.id === C.stageDawn()?.id ? heroNow : null, fade = !first && !calmMotion.matches && !hero;
      heroNow = null;
      if (fade) pic.classList.add("newhair");
      if (hero) { heroShow(pic, hero); }
      else
      // the old picture stays under the new one only while it fades in, then it's taken away (so no other Dawn shows through)
      { const under = fade ? [$("clicker").lastChild].filter(Boolean) : [];
      $("clicker").replaceChildren(...under, pic);
      if (fade) pic.addEventListener("animationend", () => under.forEach(c => c.remove()), { once: true }); }   // (only the one it faded over: a hero transformation may have started since)
      $("clicker").style.setProperty("--slide", "0%");
      aura.hidden = sparks.hidden = true;
      for (const [k, v] of [["--a", st.sky[0]], ["--b", st.sky[1]], ["--land", st.land]]) $("scene").style.setProperty(k, v);
      $("scene").style.setProperty("--glow", "transparent"); $("scene").classList.remove("powered");
    }
    serumScene(C.boostedDawn(who));
    // the big name is the Dawn you're clicking as; when that isn't the phase's own Dawn, the phase shows in the small line above it
    const other = (C.s.mine.on || disp.id !== who.id) && disp.id !== C.stageDawn()?.id;
    set($("stageName"), other ? disp.name : performance.now() < heroSwapAt && heroBase ? heroBase : st.name);
    set($("stageOf"), C.v2() ? `Phase ${C.s.v2.stage + 1} of ${V2S.length}` : `Phase ${C.s.verse.stage + 1} of ${VS.length}`);
    set($("phaseLabel"), other ? `Phase: ${st.name}` : "Dawn's Phase");
    // the chip on her card: a Dawn overcharging in the Power Chamber, or the Dawn boosted by Compound D
    // (only when the Dawn you're clicking as is the one overcharged; then her scene crackles with energy too)
    const hot = C.v2() && G.mydawns.dawns.some(x => x.id === who.id) && C.chargeState(who) === "on" ? who : null, chip = $("cardChip");
    $("scene").classList.toggle("overcharged", !!hot); $("clicker").classList.toggle("ring-charge", !!hot);
    chargeScene(C.v2() && (C.s.v2.stations || []).some(x => x.dawn), !!hot);   // (a Dawn in the Power Chamber: golden energy over your background)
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
    if (C.hogsStage() && (C.s.v2.stage >= G.verse2.parts[1].to || C.s.v2.egg.due) && !C.s.v2.egg.won) {   // the end of The Dawnhogs: Dr. Egg Dawn
      const e = C.s.v2.egg; btn.hidden = !e.due; cost.hidden = false; btn.classList.add("gate"); btn.classList.toggle("ready", e.due); btn.removeAttribute("aria-disabled");
      set($("nextLabel"), `Boss: ${EGG.name}`); set($("nextPct"), e.due ? "Here!" : `${Math.floor(e.power * 100)}% Power`);
      $("nextBar").style.width = (e.due ? 100 : (1 - e.power) * 100) + "%";
      setPlain(cost, e.due ? "She's coming to destroy the Dawnverse!" : `She comes when your ${G.chamber.name} runs dry · ${hms(C.eggLeft())}`);
      setPlain(btn, "Fight");
      return;
    }
    if (C.dnAt() && !C.s.v2.dn.won && C.heroed(C.s.v2.stage)) {   // the end of The Adawngers: Dawnos, summoned with the David Stones
      const n = STONES.filter((_, i) => C.stonePowered(i)).length, wait = C.dnWait();
      $("nextBar").parentElement.classList.remove("herobar");
      btn.hidden = false; cost.hidden = false; btn.classList.add("gate"); btn.classList.toggle("ready", C.canSummon()); btn.removeAttribute("aria-disabled");
      set($("nextLabel"), `Boss: ${DN2.name}`); set($("nextPct"), wait ? clock(wait) : `${n} of 5 Stones`);
      $("nextBar").style.width = n / 5 * 100 + "%";
      setPlain(cost, C.canSummon() ? "Place the David Stones on the pedestal to summon her" : wait ? "She's recovering from your last fight" : "Find and power up all five David Stones");
      setPlain(btn, C.canSummon() ? "Summon" : "Scour");
      return;
    }
    if (C.doomDue()) {   // Dawnos is beaten: a portal is waiting
      $("nextBar").parentElement.classList.remove("herobar");
      btn.hidden = false; cost.hidden = false; btn.classList.add("gate"); btn.classList.add("ready"); btn.removeAttribute("aria-disabled");
      set($("nextLabel"), "A Portal Has Opened"); set($("nextPct"), "Go!"); $("nextBar").style.width = "100%";
      setPlain(cost, "Something out in space needs Dawn"); setPlain(btn, "Enter the Portal"); return;
    }
    if (C.doomAt()) {   // the end of Doomsdawn: she's on her way (her fight comes in a later update)
      $("nextBar").parentElement.classList.remove("herobar");
      btn.hidden = true; cost.hidden = true;
      set($("nextLabel"), `${G.doom.name} is on Her Way!`); set($("nextPct"), ""); $("nextBar").style.width = "100%"; return;
    }
    // The Adawngers: a mark at the halfway point of the bar, where the phase's Dawn becomes a hero (until she has)
    const heroSoon = C.v2() && !!G.verse2.stages[C.s.v2.stage]?.hero && !C.heroed(C.s.v2.stage);
    $("nextBar").parentElement.classList.toggle("herobar", heroSoon);
    if (!next && heroSoon) { const part = C.stagePart();
      set($("nextLabel"), "Halfway to Becoming a Hero"); set($("nextPct"), Math.floor(Math.min(part / .5, 1) * 100) + "%"); $("nextBar").style.width = part * 100 + "%";
      setPlain(cost, "Keep earning Dawns and ores in this phase"); cost.hidden = false; btn.hidden = true; return; }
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
    const oreBits = c.ores ? [...Object.entries(c.ores).map(([o, n]) => `${Math.min(pg.ores?.[o] || 0, n)} / ${n} ${G.dawncraft.ores.find(x => x.id === o).name} collected`), ...(c.craft ? [`${C.hasItem(c.craft) ? "✓" : "Craft the"} ${G.dawncraft.items.find(i => i.id === c.craft).name}`] : [])] : [`${fmt(Math.min(pg.cd, c.cd))} / ${fmt(c.cd)} ${G.compound.name}`];
    setPlain(cost, [`${fmt(Math.min(pg.dawns, c.dawns))} / ${fmt(c.dawns)} ${G.currency}`, ...oreBits,
      ...((C.crafting() && C.shaftNeed()) || needMine ? [`Dawn Mine Lv ${Math.min(C.shaftLevel(), C.shaftNeed())} / ${C.shaftNeed()}`] : [])].join(" · "));
    const needGear = c.craft && !C.hasItem(c.craft) && part >= .99;
    setPlain(btn, needMine && part >= 1 ? "Upgrade Dawn Mine" : needGear ? "Craft Gear" : "Phase Up");
    const go = can || (needMine && part >= 1) || needGear;   // (Upgrade Mine and Craft Gear take you to the Mine)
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
      if (maxed) { morph($("levelXp"), [h("b", null, "Max Level")]); morph($("levelToGo"), []); }
      else {
        morph($("levelXp"), [h("b", null, fmt(C.s.xp)), plain(` / ${fmt(need)} XP`)]);   // (updated in place: no rebuilding 10 times a second)
        morph($("levelToGo"), [h("b", null, `${fmt(Math.max(0, need - C.s.xp))} XP`), plain(" to Go")]);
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
  $("clicker").onclick = e => {   // (auto clickers are allowed)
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
        if (grid) el.style.order = ok ? 0 : done ? 2 : 1;   // (Boosts: the ones you can buy right now come first, the ones you own last)
      }
      const tot = G[name].filter(C.reached).length;
      morph(stats, (name === "click" ? [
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
      morph(astats, [
        h("div", null, h("small", null, "Dawn Servants"), h("b", null, fmt(size))),
        h("div", null, h("small", null, `${words().dist}s`), h("b", { class: "blue" }, fmt(G.army.servants.reduce((t, a) => t + C.dist(a), 0)))),
        h("div", { class: "wide" }, h("small", null, "Earning"), h("b", { class: "gold" }, `${fmt(C.rate.army)} per Second`))]);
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
  function itemArt(c, img) {   // (img: the picture for border and style previews; the Locker uses your own Dawn)
    const box = h("span", { class: "rart" });
    if (c.kind === "skin") box.append(photo({ image: c.image, name: c.name }));
    else if (c.kind === "style") box.append(h("span", { class: "clicker swatch " + c.id }, photo({ image: img || G.multiverse.image, name: "" })));
    else if (c.kind === "border") { box.classList.add("borderart"); box.append(h("span", { class: "bdpic " + c.id }, photo({ image: img || G.multiverse.image, name: "" }))); }   // (the frame goes on the picture, so it shows around it)
    else if (c.kind === "fx") box.append(h("b", { class: "fxart", style: `color:${c.colors?.[0] || "#fff"}` }, c.glyphs ? c.glyphs.join("") : "+1"));
    else if (c.kind === "bg") { box.classList.add("bgart"); box.dataset.bg = c.id; }
    else if (c.kind === "banner") { box.classList.add("bnart"); box.append(banner(c.id)); }
    else if (c.kind === "gif") { box.classList.add("gifart"); box.append(h("img", { src: `images/gifs/${c.gif}.gif`, alt: "", loading: "lazy" })); }
    else if (c.kind === "cursor") { box.classList.add("curart"); box.append(c.svg ? h("img", { src: "data:image/svg+xml," + encodeURIComponent(c.svg), alt: "" }) : h("b", null, "↖")); }
    else if (c.kind === "music") { box.classList.add("musicart"); box.append(h("b", null, "♫")); }
    else if (c.kind === "deck") { box.classList.add("deckart"); box.append(TableLooks.dressCard(h("span", { class: "deckfan" }, h("i", { class: "dcb" }), h("b", { class: "dcf" }, h("small", null, "A"), "♥")), c.id)); }
    else if (c.kind === "felt") { box.classList.add("feltart"); box.append(TableLooks.dressFelt(h("span", { class: "feltmini" }, h("i")), c.id)); }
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
    banner: "Your row on the leaderboard", gif: "Drop it in Global Chat", music: "A new soundtrack for the game", hand: "Your hands in AR Poker", handacc: "Something to wear in AR Poker",
    felt: "Covers your table when you're the host", deck: "Your cards at the Casino's tables" };
  // TIERS: every item gets one, from how you get it and its price (the tiles in the Store and Locker are tinted by it)
  // RARITIES: from how an item is gotten and its price. In the Dawn Shop, rarer items show up less often ("weight")
  const TIERS = { basic: "Basic", common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary", mythic: "Mythic", david: "David", seasonal: "Seasonal", exclusive: "Exclusive" };
  const TIER_WEIGHT = { common: 10, uncommon: 7, rare: 4.5, epic: 2.8, legendary: 1.6, mythic: 0.8 };
  const tierOf = c => !c ? "basic" : c.gift || c.pass || c.earn || c.wheel || c.mined ? "exclusive" : c.season ? "seasonal" : c.david ? "david" : c.free ? "basic"
    : (c.dawns || 0) < 3e16 ? "common" : c.dawns < 1e18 ? "uncommon" : c.dawns < 1e22 ? "rare" : c.dawns < 1e30 ? "epic" : c.dawns < 1e40 ? "legendary" : "mythic";
  const KIND1 = { border: "Border", style: "Color Style", fx: "Click Effect", bg: "Background", cursor: "Cursor", banner: "Banner", gif: "Chat GIF", music: "Soundtrack", hand: "Hand Model", handacc: "Hand Accessory", felt: "Table Felt", deck: "Card Deck" };
  const coin = dust => h("i", { class: "coinicon" + (dust ? " dustc" : ""), "aria-hidden": "true" });
  const playBtn = (c, cls) => h("button", { type: "button", class: cls, "aria-label": `Play ${c.name}`, title: "Hear it", onclick: e => { e.stopPropagation(); listen(c); } }, "▶");
  function storeView() {
    const S = G.store, side = h("div", { class: "sx2-bar" }), main = h("div", { class: "sx-main" }), wrap = h("div", { class: "sx sx2" }, side, main);   // (one column: the bar, then the items)
    let shop = storeStart || "shop", kind = storeStart ? "all" : "featured", hide = false, key = ""; storeStart = "";
    MODE_BAR.store = { items: () => SHOPS.map(([id, label]) => [id, label]), cur: () => shop, pick: id => { shop = id; kind = "featured"; key = ""; drawView(); } };
    const SHOPS = [["shop", "Shop", () => "Buy with " + G.currency, "bag"], ["david", "David Store", () => "Buy with " + D.dust.name, "star"], ["seasonal", "Seasonal", () => "This time of year", "sun"]];
    function buy(c) {
      const owned = C.owns(c.id) || c.free, p = C.priceOf(c);
      if (!owned && !C.lookOpen(c)) return C.say("You'll unlock this one further on");
      if (owned) return C.say(c.kind === "gif" ? "It's already in your chat GIFs" : "You own this. Put it on in your Locker");
      if (!COSMETICS.inSeason(c)) return;
      if (!C.buyLook(c.id)) return C.say(`Not enough ${curName(p)}`);
      Music.sfx("slot", 3); C.say(c.kind === "gif" ? `You got ${c.name}! It's in your chat GIFs now` : `You got ${c.name}! Put it on in your Locker`); lookChanged(c);
    }
    const stateOf = c => { const owned = C.owns(c.id) || c.free; return owned ? "own" : !C.lookOpen(c) ? "locked" : !COSMETICS.inSeason(c) ? "gone" : C.canBuyLook(c.id) ? "can" : "cant"; };
    function priceTag(c) {
      const st = stateOf(c), p = C.priceOf(c);
      return st === "own" ? h("span", { class: "sx-own" }, c.kind === "gif" ? "✓ In Your Chat" : "✓ Owned")
        : st === "locked" ? h("span", { class: "sx-own gone" }, "Locked")
        : st === "gone" ? h("span", { class: "sx-own gone" }, "Out of Season")
        : p.cur === "coupon" ? h("span", { class: "sx-price coupon" }, ticket(), `${p.n} Coupon${p.n === 1 ? "" : "s"}`)
        : h("span", { class: "sx-price" + (p.cur === "dust" ? " dust" : "") }, coin(p.cur === "dust"), fmt(p.n), C.evOff() ? h("i", { class: "sx-offtag" }, `-${Math.round(C.evOff() * 100)}%`) : "");
    }
    function card(c) {
      const st = stateOf(c), p = C.priceOf(c);
      return h("div", { class: `sx-card ${st}${c.kind === "banner" ? " wide" : ""}${p.cur === "dust" ? " dust" : ""} tier-${tierOf(c)}` },
        h("button", { type: "button", class: "sx-hit", "aria-disabled": String(st === "cant" || st === "gone" || st === "locked"),
          "aria-label": st === "own" ? `${c.name}, owned` : `${c.name}, ${fmt(p.n)} ${curName(p)}${st === "can" ? "" : ", not enough yet"}`,
          title: st === "own" ? "You own this" : st === "gone" ? "Out of season" : st === "can" ? `Buy for ${fmt(p.n)} ${curName(p)}` : `You need ${fmt(p.n)} ${curName(p)}`, onclick: () => buy(c) },
          h("span", { class: "sx-art" }, itemArt(c, C.s.dawnos.won ? C.shownDawn()?.image : undefined)),   // (borders and styles shown on your own Dawn)
          h("span", { class: "sx-tier" }, TIERS[tierOf(c)]),
          h("span", { class: "sx-info" }, h("small", null, KIND1[c.kind] || ""), h("b", null, st === "locked" ? "Not Yet Available to You" : c.name), priceTag(c))),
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
    return [[wrap], () => {   // (the key also counts what you can afford right now, so prices light up the moment you can buy)
      const k = [shop, kind, hide, new Date().getHours(), shop === "shop" ? Math.ceil((60 - new Date().getMinutes())) : 0, C.s.look.owned.length, COSMETICS.list.reduce((n, c) => n + (C.canBuyLook(c.id) ? 1 : 0), 0), C.evOn() ? C.couponsOf(C.evOn().id) : 0, C.evOff(), C.s.verse.stage, C.s.verse.gate, C.s.verse.beaten, C.s.v2?.stage, C.s.v2?.craft?.won, C.s.stocks?.trades > 0, Math.floor(Math.log10(Math.max(1, C.s.points)) * 4), Math.floor(Math.log10(Math.max(1, C.s.product)) * 4), new Date().getDate()].join("|");
      if (k === key) return;
      key = k;
      const seasonal = shop === "seasonal", now = COSMETICS.seasonsNow();
      const inShop = id => COSMETICS.list.filter(c => !c.free && !c.gift && c.kind !== "skin" && (C.lookOpen(c) || C.owns(c.id)) && (id === "seasonal" ? c.season && now.some(s => s.id === c.season) : !c.season && !!c.david === (id === "david")));
      const all = inShop(shop), list = hide ? all.filter(c => !C.owns(c.id)) : all;
      if (kind !== "all" && kind !== "featured" && !all.some(c => c.kind === kind)) kind = "featured";
      const pick = (k2, label, n) => h("button", { type: "button", class: "sx-cat" + (kind === k2 ? " on" : ""), "aria-pressed": String(kind === k2), onclick: () => { kind = k2; key = ""; draw(); } },
        h("span", null, label), n != null ? h("small", null, String(n)) : "");
      morph(side, [
        h("div", { class: "sx2-wallet" },
          // (your Dawns and David Dust are in the top bar)
          C.evOn() ? h("button", { type: "button", class: "sx2-coin coupon", onclick: () => open("event"), title: "Earn more on the event page" }, ticket(), h("b", null, String(C.couponsOf(C.evOn().id))), h("small", null, "Coupons")) : "",
          offBox(() => { key = ""; })),
        shop === "shop" ? "" : h("div", { role: "group", class: "sx2-cats", "aria-label": "Categories" }, pick("featured", "Today's Picks"), pick("all", "Everything", list.length),
          ...KINDS.filter(([k2]) => all.some(c => c.kind === k2)).map(([k2, label]) => pick(k2, label, list.filter(c => c.kind === k2).length)))]);
      const title = SHOPS.find(x => x[0] === shop)[1];
      const head = h("div", { class: "sx-head" }, h("div", null, h("h2", null, title), shop === "shop" ? "" : h("small", null, plain(seasonal ? "Here for the season, yours forever" : "New picks every day"))),
        h("label", { class: "sx-hide" }, h("input", { type: "checkbox", checked: hide, onchange: e => { hide = e.target.checked; key = ""; draw(); } }), h("span", null, "Hide Owned")));
      let parts;
      if (shop === "shop") {   // THE DAWN SHOP: a new rotation every hour, two random items of every kind (the David Store and Seasonal keep everything out)
        const now2 = new Date(), seed = now2.toDateString() + " " + now2.getHours() + shop, nxt = new Date(now2); nxt.setMinutes(60, 0, 0);
        let x2 = 0; for (const ch of seed) x2 = (x2 * 31 + ch.charCodeAt(0)) >>> 0;
        const rnd2 = () => (x2 = (x2 * 1103515245 + 12345) >>> 0) / 4294967296;
        const left = Math.max(0, Math.ceil((nxt - now2) / 60000));
        const every = COSMETICS.list.filter(c => !c.free && !c.gift && c.kind !== "skin" && !c.season && !c.david && !c.coupons);   // (ones you haven't unlocked yet can show up too, grayed out)
        const blocks = KINDS.map(([k2, label]) => { const L = every.filter(c => c.kind === k2); if (!L.length) return null;
          const fresh = L.filter(c => !C.owns(c.id)), pool = (fresh.length >= 2 ? fresh : L).map(c => [Math.pow(rnd2(), 1 / (TIER_WEIGHT[tierOf(c)] || 1)), c]).sort((a, b) => b[0] - a[0]).map(([, c]) => c).slice(0, 2);
          const shown = hide ? pool.filter(c => !C.owns(c.id)) : pool; if (!shown.length) return null;
          return h("section", { class: "sx-rot" }, h("h4", null, plain(label)), h("div", { class: "sx-rotgrid" + (k2 === "banner" ? " wide" : "") }, ...shown.map(card))); }).filter(Boolean);
        parts = [h("div", { class: "sx-rothead" }, h("b", null, "This Hour's Shop"), h("span", { class: "sx-timer big" }, plain(`New items in ${left} min`))),
          blocks.length ? h("div", { class: "sx-rots" }, ...blocks) : null];
      } else if (kind === "featured") {
        const f = picks(all), rest = f.slice(3), mid = new Date(); mid.setHours(24, 0, 0, 0);
        const left = Math.max(0, Math.floor((mid - Date.now()) / 1000)), hhmm = `${Math.floor(left / 3600)}h ${Math.floor(left % 3600 / 60)}m`;
        parts = f.length ? [h("section", { class: "sx-sec sx-feat" }, h("h3", null, "Featured", h("small", { class: "sx-timer" }, plain(`New picks in ${hhmm}`))),
          h("div", { class: "sx-bento" }, ...f.slice(0, 3).map((c, i) => { const el = card(c); el.classList.add(i ? "tall" : "big"); return el; }))),
          shelf("Daily", hide ? rest.filter(c => !C.owns(c.id)) : rest)] : [];
      } else {
        const shown = list.filter(c => kind === "all" || c.kind === kind);
        const until = s => new Date(2000, s.to[0] - 1, s.to[1]).toLocaleDateString("en-US", { month: "long", day: "numeric" });
        parts = seasonal ? now.map(s => shelf(s.name, shown.filter(c => c.season === s.id), `Until ${until(s)}`))
          : [...(shop === "david" && kind === "all" ? [davidUpgrades()] : []), ...KINDS.map(([k2, label]) => shelf(label, shown.filter(c => c.kind === k2)))];
      }
      parts = parts.filter(Boolean);
      morph(main, [head, ...(parts.length ? parts : [h("p", { class: "sx-empty" }, plain(hide && all.length ? "You own everything here!" : "Nothing here right now."))])]);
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
    let key = "", t = 0, evDrawn = 0;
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
    // THE EVENT PASS: your tier, the XP to the next one, and every tier's reward along a track
    const KIND1P = { border: "Border", style: "Color Style", fx: "Click Effect", bg: "Background", cursor: "Cursor", banner: "Banner" };
    function rewardBits(e, r) {
      if (r.look) { const c = COSMETICS.get(r.look); return { art: itemArt(c), name: c.name, kind: KIND1P[c.kind] || "Item", look: c }; }
      const v = C.passValue(r);
      if (r.dawns) return { art: h("span", { class: "ps-cur dawns" }, "D"), name: `${fmt(v)} ${G.currency}`, kind: plain(`${Math.round(r.dawns / 60)} minutes' worth`) };
      if (r.dust) return { art: h("span", { class: "ps-cur dust" }, "✦"), name: `${fmt(v)} ${D.dust.name}`, kind: plain(`${Math.round(r.dust / 60)} minutes' worth`) };
      return { art: h("span", { class: "ps-cur tok" }, "T"), name: `${r.tokens} Dawn Tokens`, kind: "For the Arcade" };
    }
    function passClaimFx(e, k, el) {
      const g = C.passClaim(k, e); if (!g) return;
      Music.sfx("slot", 3); save();
      const b = rewardBits(e, g);
      C.say(`Tier ${k + 1}: ${b.name}${g.badge ? " and the Pass Legend badge!" : "!"}`);
      if (el) { el.classList.add("pop"); setTimeout(() => { key = ""; draw(); }, 450); } else { key = ""; draw(); }
    }
    let trackEl = null, scrolled = false;
    function passSec(e) {
      const P = e.pass, xp = C.passXp(e), tier = C.passTier(e), total = P.tiers.length, d = C.evData(e.id), ready = C.passReady(e);
      const prev = tier ? C.tierAt(e, tier - 1) : 0, next = tier < total ? C.tierAt(e, tier) : prev, part = tier >= total ? 1 : (xp - prev) / (next - prev);
      const head = h("div", { class: "ps-head" },
        h("div", { class: "ps-medal" + (tier >= total ? " max" : "") }, h("small", null, "Tier"), h("b", null, String(tier))),
        h("div", { class: "ps-prog" }, h("div", { class: "ps-ptop" }, h("b", null, plain(P.name)), h("span", null, plain(tier >= total ? "Every tier reached!" : `${fmt(xp - prev)} / ${fmt(next - prev)} XP to Tier ${tier + 1}`))),
          h("span", { class: "ps-bar" }, h("i", { style: `width:${part * 100}%` })),
          h("small", null, plain(`${tier} of ${total} tiers · ${fmt(xp)} pass XP in all`))),
        ready ? h("button", { type: "button", class: "ps-all", onclick: () => { const got = C.passClaimAll(e); if (!got.length) return; Music.sfx("slot", 3); save(); C.say(`Claimed ${got.length} tier${got.length > 1 ? "s" : ""}!`); key = ""; draw(); } },
          plain(`Claim All (${ready})`)) : "");
      trackEl = h("div", { class: "ps-track", role: "list" }, ...P.tiers.map((r, k) => {
        const got = d.pass.includes(k), can = k < tier && !got, b = rewardBits(e, r), last = k === total - 1;
        const card = h("div", { class: "ps-tier" + (got ? " got" : can ? " can" : " locked") + (last ? " final" : "") + (r.look ? " look" : ""), role: "listitem" },
          h("span", { class: "ps-num" }, `${k + 1}`),
          h("span", { class: "ps-art" }, b.art, got ? h("i", { class: "ps-check", "aria-hidden": "true" }, "✓") : ""),
          h("b", { class: "ps-name" }, plain(b.name)), h("small", null, last ? plain("+ Pass Legend badge") : b.kind),
          got ? h("span", { class: "ps-state" }, "Claimed") : can ? h("button", { type: "button", class: "ps-claim", onclick: ev => passClaimFx(e, k, ev.target.closest(".ps-tier")) }, "Claim")
            : h("span", { class: "ps-state" }, plain(`${fmt(C.tierAt(e, k))} XP`)));
        return card;
      }));
      const xpw = P.xp, rows = [["Playing", `${Math.round(xpw.active * 60)} XP a minute`], ["Clicking", `1 XP for every ${Math.round(1 / xpw.clicks)} clicks`], ["Upgrades", `${xpw.buys} XP each purchase`],
        ["Levels", `${xpw.levels} XP a level`], ["Each day you play", `${xpw.days} XP`], ["Phase Ups", `${xpw.phases} XP`], ["Arcade games", `${xpw.arcade} XP`], ["Store items", `${xpw.looks} XP`],
        ["Crafting", `${xpw.crafts} XP`], ["Aura Farm", `${xpw.farms} XP a farm`], ["Power Chamber", `${xpw.charges} XP`], ["Poker hands", `${xpw.poker} XP`], ["Stock trades", `${xpw.trades} XP`], ["Chat messages", `${xpw.chat} XP`]];
      const how = h("details", { class: "ps-how" }, h("summary", null, "How to Earn Pass XP"),
        h("p", null, plain("Everything you do while the event is on earns XP. There's no daily limit: keep playing and keep climbing. Playing time only counts while you're actually playing.")),
        h("div", { class: "ps-xp" }, ...rows.map(([a, b2]) => h("span", null, h("b", null, plain(a)), plain(b2)))));
      return h("section", { class: "ev-sec ps" }, head, trackEl, how);
    }
    return [[wrap], () => {
      const e = C.evOn();
      if (!e) return;
      if ((t = (t + 1) % 4) === 0) clock.textContent = left(e);
      const d = C.evData(e.id), seen = e.challenges.filter(C.evCanSee);
      const ready0 = C.evReady(e), base = [e.id, d.claimed.length, d.coupons, d.off, e.challenges.filter(c => C.evIsOpen(e, c)).length, C.s.look.owned.length, seen.length, C.s.dawnos.won, ready0, d.pass.length, C.passTier(e)].join("|");
      const k = base + "#" + (e.pass ? Math.floor(C.passXp(e) / 5) : JSON.stringify(d.st));
      if (k === key) return;
      // (only progress moved: show it at most once a second, so the page isn't rebuilt on every click you make)
      if (key && key.split("#")[0] === base && Date.now() - evDrawn < 1000) return;
      evDrawn = Date.now();
      key = k; clock.textContent = left(e);
      const done = seen.filter(c => C.evClaimed(e, c)).length, ready = C.evReady(e), hidden = e.challenges.length - seen.length;
      const x = `${e.times}x`;
      const boosts = [["Dawns", true], ["David Dust", C.s.evolved || C.s.dawnos.won], ["Compound D", C.v2() || C.s.verse?.cd > 0 || C.s.verse?.stage > 0], ["XP", true]].filter(b => b[1]).map(([n]) => h("span", { class: "ev-boost" }, h("b", null, x), n));
      const hero = h("section", { class: "ev-hero" },
        h("div", { class: "ev-sky", "aria-hidden": "true" }, ...[0, 1, 2, 3, 4].map(i => h("i", { class: "ev-fw f" + i }))),
        h("div", { class: "ev-htext" }, h("span", { class: "ev-kicker" }, "Limited-Time Event"), h("h2", null, e.name), h("p", null, plain(e.blurb)),
          e.times > 1 ? h("div", { class: "ev-boosts" }, ...boosts) : ""),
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
      if (e.pass) {
        const sl = trackEl?.scrollLeft;
        morph(wrap, [hero, passSec(e)]);
        // the track starts at the first tier to claim (or the next one to reach), and otherwise stays where you scrolled it
        const go = trackEl.querySelector(".ps-tier.can") || trackEl.querySelector(".ps-tier.locked"), gi = go ? [...trackEl.children].indexOf(go) : -1;
        if (gi !== scrolled && go) { const tr = trackEl; requestAnimationFrame(() => tr.scrollTo({ left: Math.max(0, go.offsetLeft - 40), behavior: scrolled === false ? "auto" : "smooth" })); scrolled = gi; }
        else if (sl != null) trackEl.scrollLeft = sl;
        return;
      }
      morph(wrap, [hero, wallet, offBox(() => { key = ""; }), chal, shop]);
    }];
  }
  /* THE LOCKER: one slot at a time. On top, how you look (Dawn with your background, border and color style, and your banner with your name);
     under it a row of slot tabs; under that, just that slot's items. Tap one to wear it, tap it again to take it off. */
  /* THE LOCKER: two parts.
     PROFILE: your profile card as other players see it. Click a part of it (the banner, your picture, its frame, your name, your
     GIF, your badges, your stats) and its choices open beside it, so it's obvious what you're changing.
     EQUIPMENT: what you wear in the game, in groups (Your Dawn, Sound, Card Tables, Chat). Pick a slot, then an item for it. */
  let lockerMode = "profile", lockerPart = "picture", lockerKind = "", lockerJump = false;
  function lockerView() {
    const wrap = h("div", { class: "lk" });
    let key = "";
    MODE_BAR.locker = { items: () => [["profile", "Profile"], ["gear", "Equipment"]], cur: () => lockerMode, pick: id => { lockerMode = id; key = ""; drawView(); } };
    const worn = k2 => COSMETICS.get(C.s.look.equip[k2]) || COSMETICS.get(C.plainLook(k2));
    const GROUPS = [["Your Dawn", ["border", "style", "bg", "fx", "cursor"]], ["Sound", ["music"]], ["Card Tables", ["felt", "deck", "hand", "handacc"]], ["Chat", ["gif"]]];   // (by the mode each one is for)
    const KN = Object.fromEntries(KINDS);
    const mineOf = k2 => COSMETICS.list.filter(c => c.kind === k2 && (c.free || C.owns(c.id)));
    const redraw = () => { key = ""; draw(); };
    const changed = () => { save(); profileSoon(); redraw(); };

    // ---------- PROFILE ----------
    const PARTS = [["banner", "Banner", "The band across the top of your card, and behind your spot on the leaderboard."],
      ["picture", "Picture", "Any Dawn you've cleared, a Special Dawn, or a gift Dawn."],
      ["gif", "Profile GIF", "A chat GIF shown on your card."],
      ["stats", "Stats", "Which stats other players see, and their order."],
      ["badges", "Badges", "The badges you've earned, shown on your card."]];
    function profileCard() {
      const pr = myProfile(), pic = C.pfp() || G.forms[0], fr = C.pframe(), bn = myBanner();
      const spot = (part, cls, ...kids) => h("button", { type: "button", class: `lk-spot ${cls}${lockerPart === part ? " on" : ""}`, "aria-pressed": String(lockerPart === part),
        "aria-label": `Change your ${PARTS.find(([k]) => k === part)[1].toLowerCase()}`, onclick: () => { lockerPart = part; lockerJump = true; redraw(); } }, ...kids, h("span", { class: "lk-tag" }, PARTS.find(([k]) => k === part)[1]));
      const frame = fr && fr !== "border-none" ? ` borderart ${fr}` : "";
      const earned = G.badges.filter(bd => C.s.badges.includes(bd.id));
      const rows = rowOrder(C.s.porder).filter(pShown).map(k => [PROWS.find(([x]) => x === k)[1], k === "stage" ? pr.stage : k === "clicking" ? pr.clicking : k === "collectors" ? fmt(pr.collectors || 0) : k === "items" ? fmt(pr.items || 0) : fmt(pr.gifs || 0)]);
      return h("div", { class: "lk-card" },
        h("div", { class: "lk-head" },
        spot("banner", "lk-band", bn === "banner-none" ? h("span", { class: "lk-noband" }, "No banner · click here to pick one") : banner(bn)),   // (your banner fills the top of your card, all around you)
        h("div", { class: "lk-who" },
          h("div", { class: "lk-picwrap" },
            spot("picture", "lk-pic", h("span", { class: "ppic" + frame }, photo({ image: pic.image, name: pic.name }))),
            h("button", { type: "button", class: "lk-spot lk-frame", "aria-label": "Your border (change it in Equipment)", title: "Your border: change it in Equipment", onclick: () => { lockerMode = "gear"; lockerKind = "border"; redraw(); setTimeout(() => document.getElementById("lk-border")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80); } }, h("span", { class: "lk-ring" }), h("span", { class: "lk-tag" }, "Border"))),
          h("div", { class: "lk-name" }, h("b", null, raw(me.name || "No Name Yet")), h("small", null, `Level ${C.s.level.toLocaleString("en-US")}${C.s.vn > 1 ? ` · Verse ${C.s.vn}` : ""}`)))),   // (your name is changed in Settings)
        spot("gif", "lk-gif", C.s.pgif ? h("img", { src: `images/gifs/${C.s.pgif}.gif`, alt: "" }) : h("span", { class: "lk-empty" }, "No profile GIF")),
        spot("stats", "lk-stats", rows.length ? h("dl", null, ...rows.flatMap(([k, v]) => [h("dt", null, k), h("dd", null, plain(String(v)))])) : h("span", { class: "lk-empty" }, "No stats shown")),
        spot("badges", "lk-badges", pShown("badges") && earned.length ? h("span", { class: "lk-coins" }, ...earned.slice(0, 12).map(bd => h("img", { src: bd.image, alt: bd.name, title: bd.name })), earned.length > 12 ? h("small", null, `+${earned.length - 12}`) : "") : h("span", { class: "lk-empty" }, earned.length ? "Badges hidden" : "No badges yet")));
    }
    const opt = (on, onclick, art, label, sub) => h("button", { type: "button", class: "lk-opt" + (on ? " on" : ""), "aria-pressed": String(on), onclick }, h("span", { class: "lk-oart" }, art), h("span", { class: "lk-otext" }, h("b", null, plain(label)), sub ? h("small", null, plain(sub)) : ""));
    function partPanel() {
      if (!PARTS.some(([k]) => k === lockerPart)) lockerPart = PARTS[0][0];
      const [, title, about] = PARTS.find(([k]) => k === lockerPart);
      let body;
      if (lockerPart === "banner") {
        const list = [COSMETICS.get("banner-none"), ...mineOf("banner").filter(c => c.id !== "banner-none")].filter(Boolean);
        const pic = C.pfp() || G.forms[0];
        body = h("div", { class: "lk-opts wide" }, ...list.map(c => opt(myBanner() === c.id, () => { if (c.id === "banner-none") C.unequip("banner"); else C.equip(c.id); lookChanged(c); profileSoon(); redraw(); },
          h("span", { class: "lk-bnprev" }, banner(c.id), h("span", { class: "lk-bnme" }, h("span", { class: "lk-bnpic" }, photo({ image: pic.image, name: pic.name })), h("b", null, raw(me.name || "You")), h("small", null, `Lv ${C.s.level.toLocaleString("en-US")}`))),   // (how your leaderboard spot looks with it)
          c.id === "banner-none" ? "No Banner" : c.name)));
      } else if (lockerPart === "picture") {
        const all = C.pfpChoices(), groups = [...new Set(all.map(x => x.from))].sort((a, b) => (b === "Gift Dawns") * 2 + (b === "Special Dawns") - (a === "Gift Dawns") * 2 - (a === "Special Dawns"));   // (gift Dawns first, then Special Dawns)
        body = h("div", null,
          ...groups.map(g => h("section", { class: "lk-group" }, h("h4", null, plain(g), h("small", null, String(all.filter(x => x.from === g).length))),
            h("div", { class: "lk-opts pics" }, ...all.filter(x => x.from === g).map(x => h("button", { type: "button", class: "lk-picopt" + (C.pfp()?.name === x.name ? " on" : ""), "aria-pressed": String(C.pfp()?.name === x.name), title: x.name, onclick: () => { C.setPfp(x.name); changed(); } },
              photo({ image: x.image, name: x.name }), h("small", null, plain(x.name))))))));
      } else if (lockerPart === "frame") {
        const list = [COSMETICS.get("border-none"), ...mineOf("border").filter(c => c.id !== "border-none")].filter(Boolean);
        body = h("div", { class: "lk-opts" }, ...list.map(c => opt(C.pframe() === c.id, () => { C.setPframe(c.id); changed(); }, itemArt(c, (C.pfp() || G.forms[0]).image), c.id === "border-none" ? "No Frame" : c.name)));
      } else if (lockerPart === "gif") {
        const gifs = window.ChatGifs ? window.ChatGifs.mine() : [];
        body = h("div", { class: "lk-opts gifs" }, h("button", { type: "button", class: "lk-gifopt none" + (!C.s.pgif ? " on" : ""), "aria-pressed": String(!C.s.pgif), onclick: () => { C.s.pgif = ""; changed(); } }, "None"),
          ...gifs.map(([id, name]) => h("button", { type: "button", class: "lk-gifopt" + (C.s.pgif === id ? " on" : ""), "aria-pressed": String(C.s.pgif === id), title: name, "aria-label": name, onclick: () => { C.s.pgif = id; changed(); } }, h("img", { src: `images/gifs/${id}.gif`, alt: "", loading: "lazy" }))));
      } else if (lockerPart === "stats") {
        const order = rowOrder(C.s.porder), move = (i, j) => { if (j < 0 || j >= order.length) return; const o = [...order]; o.splice(j, 0, o.splice(i, 1)[0]); C.s.porder = o; changed(); };
        const flip = (k, on) => { C.s.phide = on ? C.s.phide.filter(x => x !== k) : [...C.s.phide, k]; changed(); };
        body = h("div", null, h("h4", { class: "lk-h4" }, "Shown on Your Card"),
          h("div", { class: "lk-toggles" }, ...PSTATS.filter(([k]) => k !== "badges").map(([k, label]) => h("label", { class: "pv-toggle" }, h("span", null, plain(label)), h("input", { type: "checkbox", role: "switch", checked: pShown(k), onchange: e => flip(k, e.target.checked) })))),
          h("h4", { class: "lk-h4" }, "Order of the List"),
          h("ol", { class: "lk-order" }, ...order.map((k, i) => h("li", { class: pShown(k) ? "" : "off" }, h("span", null, plain(PROWS.find(([x]) => x === k)[1])),
            h("button", { type: "button", class: "pv-arrow", "aria-label": "Move up", disabled: i === 0, onclick: () => move(i, i - 1) }, "↑"),
            h("button", { type: "button", class: "pv-arrow", "aria-label": "Move down", disabled: i === order.length - 1, onclick: () => move(i, i + 1) }, "↓")))),
          h("p", { class: "lk-note" }, plain("Your name, rank, level and Dawns are always shown.")));
      } else {
        const earned = G.badges.filter(bd => C.s.badges.includes(bd.id));
        body = h("div", null, h("label", { class: "pv-toggle" }, h("span", null, "Show My Badges"), h("input", { type: "checkbox", role: "switch", checked: pShown("badges"), onchange: e => { C.s.phide = e.target.checked ? C.s.phide.filter(x => x !== "badges") : [...C.s.phide, "badges"]; changed(); } })),
          h("div", { class: "lk-opts badges" }, ...G.badges.map(bd => { const got = earned.includes(bd); return h("div", { class: "lk-badge" + (got ? "" : " locked"), title: bd.how }, h("img", { src: bd.image, alt: "" }), h("b", null, plain(bd.name)), h("small", null, plain(got ? "Earned" : bd.how))); })));
      }
      return h("section", { class: "lk-panel" }, h("div", { class: "lk-phead" }, h("small", null, "Editing"), h("h3", null, title), h("p", null, plain(about))),
        h("div", { role: "group", class: "lk-parts", "aria-label": "Parts of your profile" }, ...PARTS.map(([k, label]) => h("button", { type: "button", class: "lk-part" + (k === lockerPart ? " on" : ""), "aria-pressed": String(k === lockerPart), onclick: () => { lockerPart = k; redraw(); } }, label))),
        body);
    }

    // ---------- EQUIPMENT ----------
    function gear() {
      const groups = GROUPS.map(([g, ks]) => [g, ks.filter(k2 => KN[k2])]).filter(([, ks]) => ks.length);   // (every kind of item, always: anything you can buy to change how the game looks or sounds)
      const kinds = groups.flatMap(([, ks]) => ks);
      if (!kinds.includes(lockerKind)) lockerKind = kinds[0] || "";
      const slot = k2 => { const c = k2 === "gif" ? null : worn(k2), n = mineOf(k2).length;
        return h("button", { type: "button", class: "lk-slot" + (k2 === lockerKind ? " on" : ""), "aria-pressed": String(k2 === lockerKind), onclick: () => { lockerKind = k2; redraw(); } },
          h("span", { class: "lk-sart" }, c ? itemArt(c) : icon("grid")), h("span", { class: "lk-stext" }, h("small", null, plain(KIND1[k2] || KN[k2])), h("b", null, plain(k2 === "gif" ? `${n} GIF${n === 1 ? "" : "s"}` : c?.name || "None"))), h("i", null, String(n))); };
      const card = c => { const gif = c.kind === "gif", on = !gif && C.s.look.equip[c.kind] === c.id, plainOne = c.id === C.plainLook(c.kind);
        return h("div", { class: `lx-card${on ? " on" : ""}${gif ? " gif" : ""} tier-${tierOf(c)}` },
          h("button", { type: "button", class: "lx-hit", "aria-pressed": gif ? null : String(on), "aria-label": `${c.name}${gif ? ", in your chat" : on ? ", equipped" : ""}`,
            onclick: () => { if (gif || (on && plainOne)) return; if (on) C.unequip(c.kind); else C.equip(c.id); lookChanged(c); redraw(); } },
            h("span", { class: "lx-art" }, itemArt(c, C.shownDawn().image)),
            h("span", { class: "lx-info" }, h("b", null, c.name), gif ? h("span", { class: "lx-st chat" }, "In Your Chat") : on ? h("span", { class: "lx-st on" }, h("span", { class: "lx-yes" }, "✓ Equipped")) : h("span", { class: "lx-st" }, "Equip"))),
          c.kind === "music" ? playBtn(c, "sx-play") : ""); };
      const earn = (G.earnLooks || []).filter(e => !C.owns(e.look) && COSMETICS.get(e.look)?.kind === lockerKind);
      const me2 = C.shownDawn(), bgC = worn("bg"), bdC = worn("border"), stC = worn("style");
      const stage = h("aside", { class: "lk-stage" },
        h("div", { class: "lk-stagebg" }, bgC && bgC.id !== C.plainLook("bg") ? itemArt(bgC) : ""),
        h("div", { class: "lk-stagepic" }, itemArt(bdC && bdC.id !== C.plainLook("border") ? bdC : stC && stC.id !== C.plainLook("style") ? stC : COSMETICS.get(C.plainLook("border")) || bdC, me2.image)),
        h("div", { class: "lk-stagename" }, h("small", null, "Your Dawn"), h("b", null, plain(me2.name))),
        h("div", { class: "lk-stagechips" }, ...["style", "fx", "cursor", "music"].map(k2 => { const c = worn(k2); return h("span", { class: "lk-chip tier-" + tierOf(c) }, h("small", null, plain(KIND1[k2] || k2)), h("b", null, plain(c?.name || "None"))); })));
      const slot2 = k2 => { const c = k2 === "gif" ? null : worn(k2), n = mineOf(k2).length;
        return h("button", { type: "button", class: "lk-tile tier-" + (c ? tierOf(c) : "basic") + (k2 === lockerKind ? " on" : ""), "aria-pressed": String(k2 === lockerKind), onclick: () => { lockerKind = k2; redraw(); } },
          h("span", { class: "lk-tart" }, c ? itemArt(c, me2.image) : icon("grid")), h("span", { class: "lk-tlabel" }, h("small", null, plain(KIND1[k2] || KN[k2])), h("b", null, plain(k2 === "gif" ? `${n} GIF${n === 1 ? "" : "s"}` : c?.name || "None"))),
          h("i", { class: "lk-tn" }, String(n))); };
      // EVERY CATEGORY HAS ITS OWN AREA: its name, how many you have, and all of them right there (tap one to put it on)
      const areaOf = k2 => { const mine = mineOf(k2), earnK = (G.earnLooks || []).filter(e => !C.owns(e.look) && COSMETICS.get(e.look)?.kind === k2), c = k2 === "gif" ? null : worn(k2);
        return h("section", { class: "lk-area", id: "lk-" + k2 },
          h("div", { class: "lk-ahead" }, h("h3", null, plain(KN[k2])), h("small", null, plain(`${mine.length} owned`))),
          mine.length ? h("div", { class: "sx-grid lx-grid lk-agrid" }, ...mine.map(card)) : h("p", { class: "sx-empty" }, plain(`No ${KN[k2]} yet. Find them in the Store.`)),
          earnK.length ? h("div", { class: "lk-earn" }, h("h4", null, "Earn These"), h("div", { class: "sx-grid lx-grid lk-agrid" }, ...earnK.map(e => { const c2 = COSMETICS.get(e.look);
            return h("div", { class: "lx-card locked tier-" + tierOf(c2) }, h("span", { class: "lx-hit" }, h("span", { class: "lx-art" }, itemArt(c2)), h("span", { class: "lx-info" }, h("b", null, c2.name), h("small", null, plain(e.how))))); }))) : ""); };
      const jump = h("nav", { class: "lk-jump", "aria-label": "Categories" }, ...kinds.map((k2, n) => h("button", { type: "button", class: "lk-jbtn", onclick: () => { window.__dcScrollUntil = performance.now() + 900; document.getElementById("lk-" + k2)?.scrollIntoView({ behavior: "smooth", block: "start" }); } }, plain(KN[k2]))));
      void slot2; void earn;
      const MODE_OF = { "Your Dawn": "In the Game", Sound: "In the Game", "Card Tables": "In the Casino", Chat: "In Global Chat" };
      return [stage, h("div", { class: "lk-areas" }, jump, ...groups.map(([g, ks]) => h("section", { class: "lk-mode" },
        h("div", { class: "lk-mhead" }, h("small", null, plain(MODE_OF[g] || "")), h("h3", null, plain(g))), ...ks.map(areaOf))))];
    }

    return [[wrap], () => {
      const k = [lockerMode, lockerPart, lockerKind, C.s.look.owned.length, JSON.stringify(C.s.look.equip), C.s.look.pfp, C.s.look.pframe, C.s.pgif, C.s.phide.join(), (C.s.porder || []).join(), me.name, C.shownDawn().id, C.s.badges.length, C.s.level, (C.s.gifts || []).join(), G.mydawns.dawns.length, C.s.v2?.stage, C.s.verse.stage].join("|");   // (a gift Dawn you just opened shows up right away)
      if (k === key) return;
      key = k;
      const sellable = COSMETICS.list.filter(c => !c.free && !c.gift && c.kind !== "skin" && (C.lookOpen(c) || C.owns(c.id))), got = sellable.filter(c => C.owns(c.id)).length;
      morph(wrap, [
        h("div", { class: "lk-top" }, h("div", null, h("h2", null, lockerMode === "profile" ? "Your Profile" : "Equipment"), h("small", null, plain(lockerMode === "profile" ? "How other players see you. Click any part to change it." : `What you wear in the game · ${got} of ${sellable.length} Store items collected`)))),   // (Profile and Equipment are picked in the bar at the top)
        lockerMode === "profile" ? h("div", { class: "lk-prof" }, h("div", { class: "lk-left" }, profileCard()), partPanel())
          : h("div", { class: "lk-gear" }, ...gear())]);
      // on a phone the choices are under the card: after tapping a part of it, go to them
      if (lockerJump) { lockerJump = false; if (matchMedia("(max-width: 900px)").matches) { window.__dcScrollUntil = performance.now() + 900; wrap.querySelector(".lk-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }); } }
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
      morph(stats, [
        h("div", null, h("b", { class: "farming" }, `${states.filter(x => x === "farming").length}`), h("small", null, "Farming")),
        h("div", null, h("b", { class: "ready" }, `${states.filter(x => x === "ready").length}`), h("small", null, "Ready")),
        h("div", null, h("b", null, rests.length ? clock(Math.min(...rests)) : "—"), h("small", null, "Next Ready")),
        h("div", null, h("b", null, `${open} / ${D.auras.length}`), h("small", null, "Auras Open"))]);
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
      farmTime: `Auras last +${pct(k)} longer`, collectCost: `Collectors ${pct(Math.min(.6, k))} cheaper`,
      protect: `Protectors +${pct(k)} stronger`, shield: `Raids take ${pct(1 - 1 / (1 + k))} less` }[x.ability];
  }
  /* ---------- THE DAWN FORCE after Dawnos: recruiting, collectors, and every Dawn's level ----------
     Every Dawn you've collected has a level and an ability; she levels up by herself as she gets XP.
     The one you equip is the Dawn you click, and only she gets XP from your clicks. */
  /* ---------- THE DAWN FORCE (after Dawnos) ----------
     At the top, your loadout: the Dawn you're clicking as (her level, ability and XP) and the Dawn you're displayed as (a gift Dawn,
     or the same one), with the Force's numbers under them. Then tabs: Servants (Dawns you can recruit into the Force), My Dawns
     (your other Dawns) and The Dawnhogs (Verse 2, Stage 2: they go to the Resistance Force). Gift Dawns are profile pictures, in the Locker.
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
        x.equipName ? h("p", { class: "df-eq" + (on ? " on" : "") }, h("b", null, plain(x.equipName)), plain(` · ${x.equipText}`)) : "",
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
    // an Adawnger: recruit her to earn Dawns for you
    function heroTile(a) {
      const n = C.lv(a.id), ok = C.canBuy(a), each = a.perSecond * C.rate.all * G.dawnverse.forceTimes * C.ab("force");
      return tile("hero", formOf(a),
        h("div", { class: "df-body" }, h("div", { class: "df-head" }, h("b", null, a.form)),
          h("p", { class: "df-ab" }, plain("Recruit her to earn Dawns for you.")),
          h("div", { class: "df-stat" }, h("span", null, h("b", null, fmt(n)), plain(" recruited")), h("span", null, h("b", null, fmt(each)), plain("/s each")))),
        h("div", { class: "df-acts" },
          h("button", { type: "button", class: "df-buy" + (ok ? " ok" : ""), "aria-disabled": String(!ok), onclick: () => purchase(a) }, h("small", null, "Recruit"), h("b", null, fmt(C.costOf(a))))));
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
      const mine = G.mydawns.dawns.filter(x => C.mineHas(x) && !x.gift);
      const servants = mine.filter(x => servantOf(x) && x !== sd), others = mine.filter(x => !servantOf(x) && x !== sd);
      const hogs = C.hogsStage() ? HOGS.filter(a => C.canServe(a) || C.lv(a.id)) : [];
      const heroes = C.v2() ? HEROES.filter(a => C.canServe(a) || C.lv(a.id)) : [];
      const T = [["servants", "Servants", servants.length], ["mine", "My Dawns", others.length], ...(hogs.length ? [["hogs", "The Dawnhogs", hogs.length]] : []), ...(heroes.length ? [["heroes", "The Adawngers", heroes.length]] : [])];
      if (!T.some(([k]) => k === forceTab)) forceTab = "servants";
      const k = [forceTab, me.id, disp.id, sd?.id, size, C.v2() && C.s.v2.stage, JSON.stringify(C.s.v2?.res || {}), Math.floor(Math.log10(1 + C.rate.army) * 5), Math.floor(Math.log10(1 + C.s.points) * 4),
        G.mydawns.dawns.map(x => [C.mineHas(x), C.mineLv(x.id), Math.floor(C.s.mine.xp[x.id] / C.mineNeed(x.id) * 25), C.v2() && C.charged(x)].join()).join("|"),
        G.army.servants.map(a => [C.lv(a.id), C.dist(a), C.canBuy(a), C.canPromote(a), C.farmSlot(a)].join()).join()].join("#");
      if (k === key) return;
      key = k;
      setPlain(sub, C.doomOpen() ? `Recruit your Dawns to earn for you, and make ${DCR.miner}s. In Doomsdawn, every one who isn't digging in the Dawn Mine is a Protector against raids.` : C.crafting() ? `Recruit your Dawns to earn for you, and make ${DCR.miner}s: they bring in ${G.compound.name} or dig in the Dawn Mine.` : `Recruit your Dawns to earn for you, and make ${distWord()}s to bring in ${G.compound.name}.`);
      // the loadout: who you click as, and who you're displayed as
      const back = C.v2() && !me.v2 ? h("button", { type: "button", class: "df-mini", onclick: () => { C.equipDawn("v2-"); save(); shown = -2; redraw(); C.say(`Clicking as ${C.shownDawn().name}`); } }, `Back to ${sd.name}`) : "";
      const slot = (label, x, extra, ...more) => h("div", { class: "df-slot" }, h("div", { class: "df-spic" }, photo({ image: x.image, name: x.name })),
        h("div", { class: "df-sinfo" }, h("small", null, label), h("b", null, x.name), extra ? h("span", null, plain(extra)) : "", ...more));
      morph(load, [
        slot("Clicking As", me, me.v2 ? "This phase's Dawn" : `Lv ${C.mineLv(me.id)} · ${abilityText(me, Math.max(1, C.mineLv(me.id)))}`, back)]);
      load.classList.add("one");   // (gift Dawns are profile pictures now: see the Locker)
      // the current phase's Dawn, at the top
      const phaseOk = sd && (sd.v2 || C.mineHas(sd));
      phaseBox.hidden = !phaseOk;
      if (phaseOk) phaseBox.replaceChildren(h("h3", { class: "fsec" }, plain(`This Phase's Dawn: ${sd.name}`)), h("ul", { class: "df-grid" }, sd.v2 ? phaseTile(sd) : dawnTile(sd)));
      load.classList.toggle("serumcard", C.boostedDawn(me));
      const resist = C.hogsStage() && !C.s.v2.egg.won ? C.resistance() : null;
      morph(nums, [
        h("div", null, h("b", null, fmt(size)), h("small", null, "Dawn Servants")),
        h("div", null, h("b", { class: "blue" }, fmt(G.army.servants.reduce((t, a) => t + C.dist(a), 0))), h("small", null, `${distWord()}s`)),
        h("div", null, h("b", { class: "gold" }, fmt(C.rate.army)), h("small", null, "Earned per Second")),
        ...(resist != null ? [h("div", null, h("b", { class: "pink" }, fmt(resist)), h("small", null, "Resistance Strength"))] : [])]);
      morph(tabs, [...T.map(([id, label, n]) => h("button", { type: "button", role: "tab", class: "df-tab" + (id === forceTab ? " on" : ""), "aria-selected": String(id === forceTab),
        onclick: () => { forceTab = id; redraw(); } }, plain(label), h("span", null, String(n))))]);
      setPlain(info, forceTab === "servants" ? "Recruit Dawn Servants to earn Dawns for you. Each Dawn levels up from her part in your progress."
        : forceTab === "mine" ? "Your Dawns that don't serve in the Force. Click as any of them: the one you click as earns XP from your clicks."
        : forceTab === "hogs" ? `Recruit Dawnhogs, then add them to the Resistance Force to slow ${EGG.name} down. They don't earn while they're in it.`
        : "Recruit the Adawngers to earn Dawns for you.");
      const list = forceTab === "servants" ? servants.map(dawnTile)
        : forceTab === "mine" ? others.map(dawnTile)
        : forceTab === "hogs" ? hogs.map(hogTile) : heroes.map(heroTile);
      morph(grid, [...(list.length ? list : [h("li", { class: "df-empty" }, plain(forceTab === "servants" ? "No Dawn Servants yet." : "Nothing here yet."))])]);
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
  /* ---------- DAWNOS RETURNS (Verse 2, Stage 3): the David Stones ---------- */
  const DN2 = G.dawnos2, STONES = G.dawnos.stones;
  // a David Stone: gray until it's powered up (--p: how much of its color it has)
  function gem(i, extra = "") {
    const g = h("i", { class: "gem" + (C.stonePowered(i) ? " lit" : "") + (C.stoneGot(i) ? "" : " none") + extra, "aria-hidden": "true" });
    g.style.setProperty("--gc", STONES[i].color); g.style.setProperty("--p", C.stonePart(i)); return g;
  }
  // POWER THEM UP (in the Power Chamber): hold a stone's button to pour energy into it
  let stoneStop = () => {};
  addEventListener("pointerup", () => stoneStop()); addEventListener("pointercancel", () => stoneStop());
  function stoneCharger() {
    const box = h("section", { class: "stcharge" });
    let key = "", pour = null;
    const stop = () => { if (pour) { clearInterval(pour.t); pour = null; save(); key = ""; draw(); } };
    function start(i) {
      if (pour || !C.stoneGot(i) || C.stonePowered(i)) return;
      if (!(C.s.v2.energy > 0)) return C.say("You have no energy. Make some from the silo");
      Music.sfx("charge");
      pour = { i, t: setInterval(() => {
        const took = C.chargeStone(i, C.stoneNeed() * .035);
        const card = box.querySelector(`[data-st="${i}"]`); if (card) { card.querySelector(".gem").style.setProperty("--p", C.stonePart(i)); card.classList.add("pouring"); set(card.querySelector(".stpct"), Math.floor(C.stonePart(i) * 100) + "%"); }
        if (!took || C.stonePowered(i)) stop();
      }, 60) };
    }
    stoneStop = stop;   // (one listener for the whole game, set up below, calls the open charger's stop)
    C.onStonePowered = st => { Music.sfx("win"); C.say(`The ${st.name} is powered up!`); };
    return [box, () => {
      const on = C.scourOpen(); box.hidden = !on; if (!on) return;
      const k = STONES.map((_, i) => [C.stoneGot(i), C.stonePowered(i), Math.floor(C.stonePart(i) * 50)].join()).join("|") + Math.floor(Math.log10(1 + C.s.v2.energy) * 4);
      if (k === key || pour) return; key = k;
      const found = STONES.filter((_, i) => C.stoneGot(i)).length;
      box.replaceChildren(h("h3", { class: "fsec" }, plain(`David Stones · ${STONES.filter((_, i) => C.stonePowered(i)).length} of 5 Powered`)),
        h("p", { class: "sthint" }, plain(found ? `Hold a stone to pour energy into it. Each one takes ${fmt(C.stoneNeed())} energy, and each powered stone boosts everything you earn ${Math.round((G.dawnos2.scour.stoneTimes - 1) * 100)}%.` : "Find David Stones in the Scour tab, then power them up here.")),
        h("div", { class: "stlist" }, ...STONES.map((st, i) => {
          const got = C.stoneGot(i), lit = C.stonePowered(i);
          const b = h("button", { type: "button", class: "stcard" + (lit ? " lit" : "") + (got ? "" : " none"), "data-st": i, "aria-label": got ? `${st.name}: hold to power it up` : "Not found yet",
            onpointerdown: e => { e.preventDefault(); start(i); }, onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); start(i); } }, onkeyup: stop },
            gem(i), h("b", null, got ? st.name : "???"), h("small", { class: "stpct" }, lit ? "Powered" : got ? Math.floor(C.stonePart(i) * 100) + "%" : "Not Found"));
          b.style.setProperty("--gc", st.color); return b;
        })));
    }];
  }
  // THE SCOUR TAB: send collectors out, scan what they bring back, and (at the end) the pedestal
  function scourView() {
    const SC = DN2.scour, N = SC.grid * SC.grid;
    const head = h("div", { class: "storetop sctop" }), tray = h("div", { class: "sctray" }), trip = h("section", { class: "sctrip" }), mapBox = h("section", { class: "scmapbox" }), ped = h("section", { class: "scped" });
    let pick = -1, who = "", n = 0, key = "", placed = new Set(), summoning = false, wideArm = false;
    const regionArt = r => { const a = h("span", { class: "rart bgart scart" }); a.dataset.bg = r.bg; return a; };
    const kinds = () => G.army.servants.filter(a => a.distributor && !a.resist && C.scourFree(a) > 0);
    // the scan board: tap a spot to scan it; its color shows how close the stone is
    function board(ri) {
      const r = SC.regions[ri], marks = C.s.v2.dn.marks[r.id] || [], R = C.s.v2.dn.ready;
      const nrg = C.signalOf(ri) === "energy", word = k => (nrg && k > 0 ? "Energy signal: " : "") + heatWord(k);
      const grid = h("div", { class: "scgrid" + (wideArm ? " widearm" : "") + (nrg ? " energy" : ""), style: `--n:${SC.grid}` });
      const near = c => { const x = c % SC.grid, y = Math.floor(c / SC.grid), out = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < SC.grid && Y < SC.grid) out.push(Y * SC.grid + X); } return out; };
      const lightUp = c => grid.querySelectorAll(".sccell").forEach((e, j) => e.classList.toggle("aim", c >= 0 && wideArm && near(c).includes(j)));
      grid.onpointerleave = () => lightUp(-1);
      for (let c = 0; c < N; c++) {
        const seen = marks.includes(c), heat = seen ? C.heatAt(ri, c) : 0;
        const b = h("button", { type: "button", class: "sccell" + (seen ? " seen" : ""), "aria-label": seen ? `Scanned: ${word(heat)}` : "Scan here", disabled: seen || !R });
        if (seen) b.style.setProperty("--heat", heat);
        b.onpointerenter = () => lightUp(c);
        b.onclick = () => {
          if (wideArm) return wide(c);
          const res = C.scan(ri, c); if (!res) return;
          b.style.setProperty("--heat", res.heat); b.classList.add("seen", "ping"); b.disabled = true;
          Music.sfx(res.found != null || res.cache ? "win" : res.heat > .75 ? "a-token" : "notice");
          save();
          if (res.found != null || res.cache) return foundFx(b, res.found);
          set(scansLeft, res.left ? `${res.left} scan${res.left > 1 ? "s" : ""} left` : "Out of scans");
          C.say(res.left ? word(res.heat) : `${word(res.heat)}. Out of scans: send another party`);
          if (!res.left) setTimeout(() => { key = ""; draw(); }, 900);
        };
        grid.append(b);
      }
      const scansLeft = h("b", null, R ? `${R.scans} scan${R.scans > 1 ? "s" : ""} left` : "");
      // the Wide Scan: once per trip, a 3 by 3 area at once
      function wide(c) {
        const res = C.scanWide(ri, c); wideArm = false; if (!res) return;
        res.cells.forEach((j, k) => { const e = grid.children[j]; setTimeout(() => { e.style.setProperty("--heat", C.heatAt(ri, j) || (res.at === j ? 1 : 0)); e.classList.add("seen", "ping"); e.disabled = true; }, k * 60); });
        Music.sfx(res.found != null || res.cache ? "win" : "zap"); save();
        if (res.found != null || res.cache) return setTimeout(() => foundFx(grid.children[res.at], res.found), res.cells.length * 60 + 150);
        const best = Math.max(...res.cells.map(j => C.heatAt(ri, j)));
        C.say(`Wide Scan: ${word(best)}${res.left ? "" : ". Out of scans: send another party"}`);
        setTimeout(() => { key = ""; draw(); }, res.cells.length * 60 + 700);
      }
      const canWide = R && R.wide && R.scans >= SC.wideCost;
      const wideBtn = canWide ? h("button", { type: "button", class: "scwide" + (wideArm ? " on" : ""), "aria-pressed": String(wideArm), onclick: () => { wideArm = !wideArm; key = ""; draw(); } },
        h("b", null, wideArm ? "Tap the map" : "Wide Scan"), h("small", null, plain(`3×3 area · ${SC.wideCost} scans · once per trip`))) : "";
      return h("div", { class: "scboard" }, h("div", { class: "scbhead" }, h("div", null, h("small", null, "Scanning"), h("b", null, r.name)), scansLeft),
        wideBtn,
        h("div", { class: "scbmap" }, regionArt(r), h("i", { class: "scsweep" }), grid),
        h("div", { class: "sclegend" }, h("span", null, "Cold"), h("i"), h("span", null, "Hot")));
    }
    const heatWord = k => k >= .99 ? "Right on it!" : k >= .8 ? "Burning hot!" : k >= .6 ? "Hot" : k >= .4 ? "Warm" : k > 0 ? "Cold" : "No signal";
    function foundFx(cellEl, i) {
      const g2 = i != null ? gem(i, " fly") : h("i", { class: "scorb fly", "aria-hidden": "true" }), r = cellEl.getBoundingClientRect();
      Object.assign(g2.style, { left: r.left + r.width / 2 + "px", top: r.top + r.height / 2 + "px" });
      document.body.append(g2); setTimeout(() => g2.remove(), 1500);
      setTimeout(() => { key = ""; draw(); }, 700);
    }
    // the party out on its trip
    function tripBox() {
      const T = C.s.v2.dn.trip, a = G.army.servants.find(x => x.id === T.who), r = SC.regions[T.region], k = Math.min(1, T.t / T.total);
      const runner = h("span", { class: "scrunner" }, photo(formOf(a))); runner.style.left = `calc(${k * 100}% - 22px)`;
      return h("div", { class: "scout" }, h("div", { class: "scbhead" }, h("div", null, h("small", null, "Scouring"), h("b", null, r.name)), h("b", { class: "sctime" }, clock(Math.ceil(T.total - T.t)))),
        h("div", { class: "scpath" }, regionArt(r), runner, h("i", { class: "scdust" })),
        h("p", { class: "scnote" }, plain(`${fmt(T.n)} ${a.form} collectors are out searching. They'll bring back ${T.scans} scans.`)));
    }
    // picking a region and sending a party
    function sendBox(ri) {
      const r = SC.regions[ri], K = kinds();
      if (!K.length) return h("p", { class: "scnote" }, plain(G.army.servants.some(a => C.minersOf(a) > 0) ? "You don't have any collectors free to send. The ones working in the Dawn Mine can't go: take some out of the mine to free them up." : "You don't have any collectors free to send."));
      if (!K.some(a => a.id === who)) { who = K.reduce((b, a) => C.scourPower(a, C.scourFree(a)) > C.scourPower(b, C.scourFree(b)) ? a : b).id; n = 0; }
      const a = K.find(x => x.id === who), most = C.scourFree(a); if (!(n >= 1 && n <= most)) n = most;
      const pw = C.scourPower(a, n), info = h("span", { class: "scinfo" });
      const showInfo = () => { const p2 = C.scourPower(a, n), hh = C.heroHelp(), H = C.tripHaul(p2), share = C.scourShare(p2);
        info.replaceChildren(
          h("span", null, h("b", null, `${share >= .995 ? 100 : Math.max(share * 100 < 1 ? 0 : 1, Math.round(share * 100))}%`), plain(" of your collectors' strength")),
          h("span", null, h("b", null, clock(C.tripSecs(p2, ri))), plain(" trip")), h("span", null, h("b", null, String(C.tripScans(p2))), plain(" scans")),
          h("span", { class: "schero" }, plain(hh ? `+${hh} from the Adawngers` : "Recruit Adawngers for more scans")),
          h("span", { class: "schaul" }, plain("Brings back: "), ...Object.entries(H.ores).map(([o, m]) => h("span", { class: "schore" }, h("img", { class: "pix", src: Pix.ore(o), alt: "" }), fmt(m))),
            h("span", { class: "schore" }, plain(`${fmt(H.dawns)} ${G.currency}`)), H.dust > 0 ? h("span", { class: "schore" }, plain(`${fmt(H.dust)} ${D.dust.name}`)) : "",
            H.cd > 0 ? h("span", { class: "schore" }, plain(`${fmt(H.cd)} ${G.compound.name}`)) : "", H.tokens > 0 ? h("span", { class: "schore" }, plain(`${H.tokens} Dawn Token${H.tokens > 1 ? "s" : ""}`)) : "")); };
      const slider = h("input", { type: "range", min: 1, max: most, value: n, "aria-label": "How many to send", oninput: e => { n = +e.target.value; set(count, fmt(n)); showInfo(); } });
      const count = h("b", null, fmt(n)); showInfo();
      void pw;
      return h("div", { class: "scsend" },
        h("div", { class: "scbhead" }, h("div", null, h("small", null, "Send a party to"), h("b", null, r.name)), h("button", { type: "button", class: "df-mini", onclick: () => { pick = -1; key = ""; draw(); } }, "Back")),
        h("p", { class: "scnote" }, plain(r.text)),
        h("div", { class: "sckinds" }, ...K.map(x => h("button", { type: "button", class: "sckind" + (x.id === who ? " on" : ""), "aria-pressed": String(x.id === who), onclick: () => { who = x.id; n = 0; key = ""; draw(); } },
          photo(formOf(x)), h("b", null, x.form), h("small", null, plain(`${fmt(C.scourFree(x))} free`))))),
        h("label", { class: "scn" }, h("span", null, plain("Send "), count), slider), info,
        h("button", { type: "button", class: "scbtn scgo", onclick: () => { if (C.startScour(ri, who, n)) { Music.sfx("whoosh"); save(); pick = -1; key = ""; draw(); C.say(`Your party set out for ${r.name}`); } } }, "Send Party"));
    }
    function regionCard(r, ri) {
      if (!C.regionOpen(ri)) return h("div", { class: "screg locked" }, regionArt(r), h("span", { class: "scrtxt" }, h("small", null, r.from), h("b", null, r.name), h("span", null, plain(`Opens at Phase ${r.opens + 1}`))), h("i", { class: "sclock", "aria-hidden": "true" }));
      const k = C.stoneIn(ri), done = C.regionDone(ri), marks = (C.s.v2.dn.marks[r.id] || []).length;
      const best = marks ? Math.max(...C.s.v2.dn.marks[r.id].map(c => C.heatAt(ri, c))) : -1;
      const state = done ? (k >= 0 ? `Found the ${STONES[k].name}` : "Found an energy cache") : marks ? `Best signal: ${heatWord(best)}${k < 0 ? " (energy)" : ""}` : "Unexplored";
      const busy = C.s.v2.dn.trip || C.s.v2.dn.ready;
      const b = h("button", { type: "button", class: "screg" + (done ? " done" : "") + (pick === ri ? " on" : ""), disabled: done || !!busy,
        onclick: () => { pick = ri; key = ""; draw(); } }, regionArt(r), h("span", { class: "scrtxt" }, h("small", null, r.from), h("b", null, r.name), h("span", null, plain(state))),
        done ? (k >= 0 ? gem(k, " mini") : h("i", { class: "scorb mini", "aria-hidden": "true" })) : "");
      return b;
    }
    // THE PEDESTAL: place the five powered stones on it to summon Dawnos
    function pedestal() {
      const d = C.s.v2.dn, won = d.won, at = C.dnAt(), all = C.allStones(), wait = C.dnWait();
      if (won) placed = new Set(STONES.map((_, i) => i));
      const ring = h("div", { class: "pedring" + (placed.size === 5 ? " full" : "") + (won ? " sealed" : ""), style: `--n:${placed.size}` });
      ring.append(h("i", { class: "pedrunes" }), h("i", { class: "pedvortex" }));
      STONES.forEach((st, i) => ring.append(h("i", { class: "pedline" + (placed.has(i) ? " on" : ""), style: `--a:${-90 + i * 72}deg; --gc:${st.color}` })));
      STONES.forEach((st, i) => {
        const a = -90 + i * 72, sock = h("button", { type: "button", class: "pedsock" + (placed.has(i) ? " on" : ""), style: `--a:${a}deg; --gc:${st.color}`, "aria-label": placed.has(i) ? `${st.name} placed` : `Place the ${st.name}`,
          disabled: won || !at, onclick: () => place(i) }, placed.has(i) ? gem(i) : h("i", { class: "pedhole" }));
        ring.append(sock);
      });
      const core = h("div", { class: "pedcore" }, h("img", { src: DN2.face || DN2.image, alt: "" }));
      ring.append(core);
      const msg = won ? "Dawnos is sealed away." : !at ? "Reach the last phase of The Adawngers to use the pedestal." : !all ? `Power up all five David Stones first (${STONES.filter((_, i) => C.stonePowered(i)).length} of 5).`
        : wait ? `Dawnos is recovering · ${clock(wait)}` : placed.size < 5 ? "Tap each stone to place it on the pedestal." : "The pedestal is ready.";
      const btn = h("button", { type: "button", class: "scbtn pedgo", disabled: won || !C.canSummon() || placed.size < 5, onclick: summon }, won ? "Sealed" : "Summon Dawnos");
      return [h("h3", { class: "fsec" }, plain("The Pedestal")), h("div", { class: "pedwrap" }, ring, h("i", { class: "pedbase" })), h("p", { class: "pedmsg" }, plain(msg)), btn];
    }
    function place(i) {
      if (!C.dnAt()) return;
      if (!C.stonePowered(i)) return C.say(C.stoneGot(i) ? `Power up the ${STONES[i].name} in the Power Chamber first` : "You haven't found that stone yet");
      if (placed.has(i)) return;
      placed.add(i); Music.sfx("a-token"); key = ""; draw();
      if (placed.size === 5) { Music.sfx("rumble"); C.say("The pedestal is ready. Summon Dawnos!"); }
    }
    function summon() {
      if (summoning || !C.canSummon() || placed.size < 5) return;
      summoning = true;
      popup(plain(DN2.summonTitle), DN2.summonText, [["Not Yet", () => { summoning = false; }], ["Summon Her", () => summonFx(() => { summoning = false; startDawnos2(); }), true]], DN2.image);
    }
    // SUMMONING DAWNOS: one by one the stones rise out of the pedestal, then spiral together into a core of energy. The core
    // collapses, the screen suddenly cracks like glass, and then it bursts: the pieces fly at you and Dawnos comes out through the
    // hole. Its own score (music.js: "dn-summon") is timed to all of this.
    summonRef = then => summonFx(then);   // (Refight Bosses uses it too)
    function summonFx(then) {
      const ring = ped.querySelector(".pedring");
      if (calmMotion.matches || !ring) return then();
      const sockEls = [...ped.querySelectorAll(".pedsock")];
      const socks = sockEls.map(e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      const cols = STONES.map(st => st.color), boss = new Image(); boss.src = DN2.image;
      const ov = h("div", { id: "dnsumfx", class: "dnsum", role: "presentation" }), cv = h("canvas"), g = cv.getContext("2d");
      let shot = null;   // a picture of the game screen, taken just before it cracks: it's the screen itself that breaks
      // the snapshot sometimes misses photos (filters, masks): paint the real ones back in where they are on screen
      function fixShot(c) {
        try {
          const g2 = c.getContext("2d"), k = c.width / innerWidth;
          for (const im of document.querySelectorAll("img")) {
            const r = im.getBoundingClientRect();
            if (r.width < 40 || r.height < 40 || r.bottom < 0 || r.top > innerHeight || !im.complete || !im.naturalWidth || im.closest("#dnsumfx")) continue;
            let el = im, rad = 0; while (el && el !== document.body && !rad) { rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0; el = el.parentElement; }
            const s2 = Math.max(r.width / im.naturalWidth, r.height / im.naturalHeight), sw = r.width / s2, sh2 = r.height / s2;
            g2.save(); g2.scale(k, k); g2.beginPath(); g2.roundRect(r.left, r.top, r.width, r.height, Math.min(rad, r.width / 2)); g2.clip();
            g2.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh2) / 2, sw, sh2, r.left, r.top, r.width, r.height); g2.restore();
          }
        } catch { /* (a photo from elsewhere can't be painted: leave the snapshot as it is) */ }
        return c;
      }
      const title = h("div", { class: "dnsumtitle", "aria-live": "polite" });
      ov.append(cv, title);
      document.body.append(ov); document.body.classList.add("summoning");
      Music.hold(null, 1.2); Music.sfx("dn-summon");   // (the game's music fades out under the summoning's own score)
      let W = 0, H = 0, raf = 0, done = false, t0 = performance.now(), lastT = t0, shake = 0, flash = 0, T = 0;
      const fit = () => { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); };
      fit(); addEventListener("resize", fit);
      const parts = [], bolts = [], rings = [], cue = new Set(), at = (k, sec, fn) => { if (!cue.has(k) && T >= sec) { cue.add(k); fn(); } };
      const orbs = socks.map((p0, i) => ({ x0: p0.x, y0: p0.y, x: p0.x, y: p0.y, a: 0, r: 0, lit: 0, up: 0, col: cols[i] }));
      let rays = [], shards = [], crackAt = 0;
      // the timeline (seconds): the stones rise one by one, float to a ring, spiral in, the core collapses, the glass cracks in jolts, then bursts
      const S = { gather: 2.7, spiral: 3.7, collapse: 5.4, crack: 5.8, burst: 7.6, end: 10.8 };
      const CRACK = [{ at: 5.8, to: .07 }, { at: 6.25, to: .2 }, { at: 6.7, to: .42 }, { at: 7.1, to: .7 }, { at: 7.4, to: 1 }];
      const clamp01 = v => Math.max(0, Math.min(1, v));
      const finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); removeEventListener("resize", fit); sockEls.forEach(e => { e.style.removeProperty("--gemhide"); e.classList.remove("lifted"); });
        ov.animate([{ opacity: 1, transform: "scale(1)", filter: "brightness(1)" }, { opacity: 1, transform: "scale(1.15)", filter: "brightness(2.5)", offset: .35 }, { opacity: 0, transform: "scale(1.4)", filter: "brightness(4) blur(6px)" }], { duration: 750, easing: "ease-in", fill: "forwards" }).onfinish = () => { ov.remove(); document.body.classList.remove("summoning"); };
        then(); };
      const bolt = (x1, y1, x2, y2, col) => { const pts = [[x1, y1]]; for (let k = 1; k < 9; k++) { const f = k / 9; pts.push([x1 + (x2 - x1) * f + (Math.random() - .5) * 60, y1 + (y2 - y1) * f + (Math.random() - .5) * 60]); } pts.push([x2, y2]); bolts.push({ pts, col, life: .18 }); };
      // the crack: jagged lines from the middle out past the edges, with rings joining them (that's what breaks into pieces)
      // the crack, like real broken glass: a crushed spot where it breaks, long radial cracks that wander and fork as they run
      // outward, and curved rings of cracks between them (not every ring is complete). The pieces between them are the shards.
      let lines = [], dust2 = [];
      function crack(cx, cy) {
        const n = 11 + Math.floor(Math.random() * 4), far = Math.hypot(W, H) * .75;
        const run = (x, y, a, len, w, depth) => {   // one crack, wandering, sometimes forking
          const pts = [[x, y]]; let d = 0, aa = a;
          while (d < len) { const st = 14 + Math.random() * 30; aa += (Math.random() - .5) * .22; x += Math.cos(aa) * st; y += Math.sin(aa) * st; d += st; pts.push([x, y]);
            if (depth < 2 && Math.random() < .07) run(x, y, aa + (Math.random() < .5 ? -1 : 1) * (.35 + Math.random() * .5), len * (.25 + Math.random() * .35), w * .6, depth + 1); }
          lines.push({ pts, w, start: Math.hypot(pts[0][0] - cx, pts[0][1] - cy) });
        };
        lines = []; rays = [];
        for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + (Math.random() - .5) * .35; rays.push({ a }); run(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, a, far * (.75 + Math.random() * .4), 2.4, 0); }
        // rings: curved arcs from one radial crack to the next, bowing a little toward the middle
        const rads = [26, 55, 100, 170, 260, 380, 540];
        rads.forEach((r0, q) => rays.forEach((ry, k) => {
          if (Math.random() < (q < 2 ? .1 : .32)) return;   // (some are missing, like in real glass)
          const a1 = ry.a, a2 = rays[(k + 1) % n].a + (k === n - 1 ? Math.PI * 2 : 0), r1 = r0 * (.9 + Math.random() * .2), r2 = r0 * (.9 + Math.random() * .2), pts = [];
          for (let s2 = 0; s2 <= 6; s2++) { const f = s2 / 6, a = a1 + (a2 - a1) * f, r = (r1 + (r2 - r1) * f) * (1 - Math.sin(f * Math.PI) * .1) + (Math.random() - .5) * 4; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
          lines.push({ pts, w: 1.1 + (q < 2 ? .4 : 0), start: Math.min(r1, r2) * 1.1 });
        }));
        // the crushed spot: lots of tiny cracks right where it broke
        for (let k = 0; k < 26; k++) { const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 18, pts = [[cx + Math.cos(a) * 3, cy + Math.sin(a) * 3]]; pts.push([cx + Math.cos(a + (Math.random() - .5) * .8) * r, cy + Math.sin(a + (Math.random() - .5) * .8) * r]); lines.push({ pts, w: .8, start: 0 }); }
        // the pieces for the burst: the cells between the radial cracks and the rings
        const rads2 = [0, 55, 120, 210, 330, 500, 720, Math.hypot(W, H)];
        shards = [];
        for (let k = 0; k < n; k++) for (let j2 = 0; j2 < rads2.length - 1; j2++) {
          const a1 = rays[k].a, a2 = rays[(k + 1) % n].a + (k === n - 1 ? Math.PI * 2 : 0), r1 = rads2[j2], r2 = rads2[j2 + 1];
          const am = (a1 + a2) / 2, poly = [[a1, r1], [am, r1 * (1 + (Math.random() - .5) * .1)], [a2, r1], [a2, r2], [am, r2 * (1 + (Math.random() - .5) * .1)], [a1, r2]].map(([a, r]) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
          const mx = poly.reduce((t2, p2) => t2 + p2[0], 0) / poly.length, my = poly.reduce((t2, p2) => t2 + p2[1], 0) / poly.length;
          shards.push({ poly: poly.map(([x, y]) => [x - mx, y - my]), x: mx, y: my, x0: mx, y0: my, jx: (Math.random() - .5) * 5, jy: (Math.random() - .5) * 5, jr: (Math.random() - .5) * .008, ring: j2, vx: Math.cos(am) * (500 + Math.random() * 900) * (1 - j2 * .07), vy: Math.sin(am) * (500 + Math.random() * 900) - 150, rot: 0, spin: (Math.random() - .5) * 8, sc: 1, shade: Math.random() });
        }
      }
      // the cracked screen: the picture of it, with each piece nudged a little out of place as the cracks reach it
      function drawCracked(cx, cy) {
        let k = 0; CRACK.forEach((c2, q) => { if (T >= c2.at) k = Math.max(k, c2.to * Math.min(1, (T - c2.at) / .12) + (q ? CRACK[q - 1].to * (1 - Math.min(1, (T - c2.at) / .12)) : 0)); });
        const reach = k * Math.hypot(W, H) * .8;
        g.drawImage(shot, 0, 0, W, H);
        for (const sh of shards) {
          const d = Math.hypot(sh.x0 - cx, sh.y0 - cy); if (d > reach) continue;
          g.save(); g.translate(sh.x0, sh.y0);   // (the pieces stay exactly where they were, so the cracks line up with them)
          g.beginPath(); sh.poly.forEach(([x, y], q) => q ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.clip();
          g.drawImage(shot, -sh.x0, -sh.y0, W, H); g.fillStyle = `rgba(255,255,255,${.03 + sh.shade * .04})`; g.fillRect(-W, -H, W * 2, H * 2);   // (each piece catches the light a little differently)
          g.restore();
        }
      }
      function frame(now) {
        if (done) return;
        raf = requestAnimationFrame(frame);
        const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; T = (now - t0) / 1000;
        const cx = W / 2, cy = H * .46;
        // 1. one by one, each stone rises up out of its socket on the pedestal
        orbs.forEach((o, i) => at("lit" + i, .3 + i * .42, () => { o.lit = 1; Music.sfx("a-token"); rings.push({ x: o.x0, y: o.y0, r: 8, col: o.col, life: .55, max: .55 }); sockEls[i]?.classList.add("lifted"); }));
        at("snap", S.collapse - .6, () => Dust.capture().then(c => { shot = fixShot(c); }, () => {}));
        at("gather", S.gather, () => orbs.forEach((o, i) => { o.fx = o.x; o.fy = o.y; o.oa = -Math.PI / 2 + i * Math.PI * 2 / 5; }));
        CRACK.forEach((c2, k) => at("crack" + k, c2.at, () => { if (!k) { crack(cx, cy); crackAt = T; } shake = 10 + k * 7; flash = .12 + k * .06; }));
        at("burst", S.burst, () => { flash = 1; shake = 34; for (let k = 0; k < 3; k++) rings.push({ x: cx, y: cy, r: 30 + k * 40, col: k ? "#e879f9" : "#fff", life: .9 + k * .2, max: .9 + k * .2, big: true });
          for (let k = 0; k < 70; k++) { const a = Math.random() * Math.PI * 2, sp = 300 + Math.random() * 900; parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 3 + Math.random() * 5, col: ["#fff", "#f0abfc", "#c084fc", ...cols][k % 8], life: 1, max: 1 }); } });
        at("title", S.burst + .55, () => { title.replaceChildren(h("b", null, ...DN2.name.toUpperCase().split("").map((ch, k) => { const sp = h("span", null, plain(ch)); sp.style.setProperty("--k", k); return sp; })), h("small", null, plain("The David Stones have called her back"))); title.classList.add("on"); });
        at("end", S.end, finish);
        // the dark comes in slowly, so you watch the stones leave the pedestal first
        // the dark comes in, then lifts again just before the crack, so it's your actual game screen that cracks
        let dark = T < 2.4 ? T / 2.4 * .45 : Math.min(.9, .45 + (T - 2.4) / 2 * .45);
        if (T >= S.collapse) dark = shot ? .9 * (1 - clamp01((T - S.collapse) / (S.crack - S.collapse))) : .9;
        g.clearRect(0, 0, W, H);
        const backdrop = () => {   // (drawn inside the shake, so the screen picture and its cracks always move together)
          if (T >= S.burst) { g.fillStyle = "#0b0218"; g.fillRect(-60, -60, W + 120, H + 120); return; }   // (behind the screen: the void she comes out of)
          if (T >= S.collapse && shot) { g.fillStyle = "#07030b"; g.fillRect(-60, -60, W + 120, H + 120); drawCracked(cx, cy); }   // (from here on it's the picture, so nothing jumps)
          g.fillStyle = `rgba(8,2,20,${dark})`; g.fillRect(-60, -60, W + 120, H + 120);
        };
        let sx = 0, sy = 0; if (shake > .3) { sx = (Math.random() - .5) * shake; sy = (Math.random() - .5) * shake; shake *= .9; }
        if (T > S.spiral && T < S.collapse) shake = Math.max(shake, (T - S.spiral) * 4);
        if (T > S.crack && T < S.burst) shake = Math.max(shake, 3 + (T - S.crack) * 4);   // (trembling while it cracks)
        g.save(); g.translate(sx, sy); backdrop();
        if (T < S.crack) {
          orbs.forEach(o => {
            if (!o.lit) return;
            const ease = v => v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;   // (smooth in, smooth out)
            if (T < S.gather) { o.up = Math.min(1, o.up + dt * 1.4); const e = 1 - Math.pow(1 - o.up, 3); o.x = o.x0 + Math.sin(T * 3 + o.x0) * 4 * e; o.y = o.y0 - e * 90 + Math.sin(T * 4 + o.y0) * 5 * e; }   // (rising and hovering)
            else {
              // they float over to a ring around the middle, then circle it, closing in slowly at first and faster at the end
              const ringR = Math.min(W, H) * .22, turn = T < S.spiral ? 0 : (T - S.spiral) * (T - S.spiral) * 2.2 + (T - S.spiral) * 1.2;
              const k2 = clamp01((T - S.spiral) / (S.collapse - S.spiral)), r = ringR * (1 - ease(k2) * .97), a = o.oa + turn + (T - S.gather) * .6;
              const tx = cx + Math.cos(a) * r, ty = cy + Math.sin(a) * r * .72;
              const m = ease(clamp01((T - S.gather) / (S.spiral - S.gather)));
              o.x = T < S.spiral ? o.fx + (tx - o.fx) * m : tx; o.y = T < S.spiral ? o.fy + (ty - o.fy) * m : ty;
              if (T > S.spiral && Math.random() < dt * 30) parts.push({ x: o.x, y: o.y, vx: 0, vy: 0, r: 5, col: o.col, life: .35, max: .35 });   // (a trail)
            }
            if (Math.random() < dt * 40) parts.push({ x: o.x, y: o.y, vx: (Math.random() - .5) * 50, vy: 20 + Math.random() * 40, r: 2 + Math.random() * 3, col: o.col, life: .6, max: .6 });
            g.globalCompositeOperation = "lighter";
            if (T < S.gather + .6) { g.strokeStyle = o.col; g.globalAlpha = .5 * o.up * (T < S.gather ? 1 : 1 - (T - S.gather) / .6); g.lineWidth = 3; g.beginPath(); g.moveTo(o.x0, o.y0); g.lineTo(o.x, o.y); g.stroke(); g.globalAlpha = 1; }   // (a thread of light back to its socket)
            const gr = g.createRadialGradient(o.x, o.y, 0, o.x, o.y, 46); gr.addColorStop(0, "#ffffff"); gr.addColorStop(.25, o.col); gr.addColorStop(1, "transparent");
            g.fillStyle = gr; g.beginPath(); g.arc(o.x, o.y, 46, 0, 7); g.fill();
            g.globalCompositeOperation = "source-over";
            g.fillStyle = o.col; g.save(); g.translate(o.x, o.y); g.rotate(T * 2); g.beginPath(); g.moveTo(0, -12); g.lineTo(10, 0); g.lineTo(0, 12); g.lineTo(-10, 0); g.closePath(); g.fill(); g.restore();   // (the stone itself)
          });
          if (T > S.spiral + .3 && Math.random() < dt * 8) { const o = orbs[Math.floor(Math.random() * 5)]; bolt(o.x, o.y, cx, cy, o.col); }
          if (T > S.spiral - .4) { const grow = T < S.collapse ? clamp01((T - S.spiral + .4) / (S.collapse - S.spiral + .4)) : Math.max(0, 1 - (T - S.collapse) / (S.crack - S.collapse)), R = 12 + grow * 70 + Math.sin(T * 30) * 4 * grow;
            g.globalCompositeOperation = "lighter"; const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R * 2.2); gr.addColorStop(0, "#fff"); gr.addColorStop(.3, "#f0abfc"); gr.addColorStop(.6, "#7c3aed88"); gr.addColorStop(1, "transparent");
            g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 2.2, 0, 7); g.fill(); g.globalCompositeOperation = "source-over"; }
        }
        // 2. the screen cracks: the lines shoot out from the middle, light leaking through them
        if (lines.length && T < S.burst) {
          // it spreads in jolts: a little crack, then further, then further, then all the way across
          let k = 0; CRACK.forEach((c2, q) => { if (T >= c2.at) k = Math.max(k, c2.to * Math.min(1, (T - c2.at) / .12) + (q ? CRACK[q - 1].to * (1 - Math.min(1, (T - c2.at) / .12)) : 0)); });
          const reach = k * Math.hypot(W, H) * .8, el2 = T - crackAt;
          // light coming through from behind the glass, brighter as it breaks more
          const leak = g.createRadialGradient(cx, cy, 0, cx, cy, 60 + reach * .5); leak.addColorStop(0, `rgba(240,171,252,${Math.min(shot ? .5 : .7, (shot ? .08 : .15) + el2 * .3)})`); leak.addColorStop(1, "transparent"); g.fillStyle = leak; g.fillRect(0, 0, W, H);
          g.save(); g.lineCap = "round"; g.lineJoin = "round";
          const trace = ln => { g.beginPath(); let prev = ln.pts[0], drawn = false;
            for (let q = 0; q < ln.pts.length; q++) { const p2 = ln.pts[q], d2 = Math.hypot(p2[0] - cx, p2[1] - cy);
              if (!q) { if (d2 > reach) return false; g.moveTo(p2[0], p2[1]); continue; }
              if (d2 <= reach) { g.lineTo(p2[0], p2[1]); prev = p2; drawn = true; }
              else { const d1 = Math.hypot(prev[0] - cx, prev[1] - cy), f = clamp01((reach - d1) / Math.max(1, d2 - d1)); g.lineTo(prev[0] + (p2[0] - prev[0]) * f, prev[1] + (p2[1] - prev[1]) * f); drawn = true; break; } }
            return drawn; };
          // each crack: a dark shadow line, a bright edge where light catches it, and a thin rainbow glint (the way glass does)
          for (const ln of lines) { if (ln.start > reach) continue;
            if (!trace(ln)) continue;
            g.strokeStyle = "rgba(0,0,0,.55)"; g.lineWidth = ln.w + 1.6; g.stroke();
            g.strokeStyle = "rgba(255,248,255,.92)"; g.lineWidth = ln.w * .7; g.stroke();
            g.save(); g.translate(1.2, .8); g.globalCompositeOperation = "lighter"; g.strokeStyle = "rgba(120,220,255,.25)"; g.lineWidth = ln.w * .5; trace(ln); g.stroke(); g.restore(); }
          // the crushed spot where it broke: frosted white
          const cr = g.createRadialGradient(cx, cy, 0, cx, cy, 22 + k * 6); cr.addColorStop(0, "rgba(255,255,255,.85)"); cr.addColorStop(.5, "rgba(255,240,255,.35)"); cr.addColorStop(1, "transparent");
          g.fillStyle = cr; g.beginPath(); g.arc(cx, cy, 22 + k * 6, 0, 7); g.fill();
          g.restore();
          if (Math.random() < dt * 18) { const ln = lines[Math.floor(Math.random() * lines.length)], p2 = ln.pts[Math.floor(Math.random() * ln.pts.length)];
            if (Math.hypot(p2[0] - cx, p2[1] - cy) < reach) parts.push({ x: p2[0], y: p2[1], vx: (Math.random() - .5) * 30, vy: 40 + Math.random() * 90, r: 1.2 + Math.random() * 1.8, col: "#fdf4ff", life: .8, max: .8 }); }   // (glass dust falling out of the cracks)
        }
        // 3. it bursts: the pieces fly at you and away, and she comes out through the hole
        if (T >= S.burst) {
          const e = Math.min(1, (T - S.burst) / 1.1), ease = 1 - Math.pow(1 - e, 3);
          g.save(); g.translate(cx, cy);
          g.globalCompositeOperation = "lighter";
          const glow = g.createRadialGradient(0, 0, 0, 0, 0, Math.max(W, H) * .6); glow.addColorStop(0, "#f0abfccc"); glow.addColorStop(.4, "#7c3aed55"); glow.addColorStop(1, "transparent"); g.fillStyle = glow; g.fillRect(-W, -H, W * 2, H * 2);
          g.globalCompositeOperation = "source-over";
          if (boss.complete && boss.naturalWidth) {
            const size = Math.min(W, H) * (.12 + ease * .34) * (1 + Math.max(0, .12 - (T - S.burst)) * 2);
            g.save(); g.beginPath(); g.arc(0, 0, size / 2, 0, 7); g.clip();
            const gl = e < .3 ? (Math.random() - .5) * 20 : 0;
            g.drawImage(boss, -size / 2 + gl, -size / 2, size, size);
            if (gl) { g.globalCompositeOperation = "lighter"; g.globalAlpha = .4; g.drawImage(boss, -size / 2 - gl, -size / 2, size, size); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
            g.restore();
            g.strokeStyle = "#e879f9"; g.lineWidth = 6; g.shadowColor = "#e879f9"; g.shadowBlur = 40 + Math.sin(T * 8) * 12; g.beginPath(); g.arc(0, 0, size / 2, 0, 7); g.stroke(); g.shadowBlur = 0;
            if (Math.random() < dt * 60) { const a = Math.random() * Math.PI * 2; parts.push({ x: cx + Math.cos(a) * size / 2, y: cy + Math.sin(a) * size / 2, vx: Math.cos(a) * 40, vy: -120 - Math.random() * 120, r: 6 + Math.random() * 8, col: Math.random() < .5 ? "#c084fc" : "#f0abfc", life: .8, max: .8 }); }
          }
          g.restore();
          // the pieces of the screen: they fly out and toward you, and are gone within a second (so they never get in her way)
          const fade = 1 - clamp01((T - S.burst) / 1.0);
          if (fade > 0) for (const sh of shards) {
            sh.vy += 700 * dt; sh.x += sh.vx * dt * 1.25; sh.y += sh.vy * dt * 1.25; sh.rot += sh.spin * dt; sh.sc = Math.min(2.4, sh.sc + dt * 1.6);
            if (sh.x < -500 || sh.x > W + 500 || sh.y > H + 500) continue;
            g.save(); g.globalAlpha = fade; g.translate(sh.x, sh.y); g.rotate(sh.rot); g.scale(sh.sc, sh.sc);
            g.beginPath(); sh.poly.forEach(([x, y], q) => q ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath();
            if (shot) { g.save(); g.clip(); g.drawImage(shot, -sh.x0, -sh.y0, W, H); g.fillStyle = "rgba(255,255,255,.06)"; g.fill(); g.restore(); g.strokeStyle = "rgba(255,250,255,.9)"; g.lineWidth = 1.4 / sh.sc; g.stroke(); g.restore(); continue; }
            const sg = g.createLinearGradient(-60, -60, 60, 60); sg.addColorStop(0, `rgba(${30 + sh.shade * 30},${14 + sh.shade * 14},${54 + sh.shade * 40},.9)`); sg.addColorStop(.45 + sh.shade * .1, "rgba(200,180,255,.22)"); sg.addColorStop(.55 + sh.shade * .1, `rgba(${20 + sh.shade * 20},8,40,.88)`); sg.addColorStop(1, "rgba(8,3,20,.9)");
            g.fillStyle = sg; g.fill(); g.strokeStyle = "rgba(255,250,255,.85)"; g.lineWidth = 1.6 / sh.sc; g.stroke(); g.strokeStyle = "rgba(120,220,255,.3)"; g.lineWidth = .8 / sh.sc; g.translate(1, 1); g.stroke(); g.restore();   // (see-through glass with a glint, and bright edges)
          }
        }
        // lightning, rings and sparks
        g.globalCompositeOperation = "lighter";
        for (let k = bolts.length - 1; k >= 0; k--) { const b = bolts[k]; b.life -= dt; if (b.life <= 0) { bolts.splice(k, 1); continue; }
          g.strokeStyle = b.col; g.lineWidth = 3; g.globalAlpha = b.life / .18; g.beginPath(); b.pts.forEach(([x, y], n) => n ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.globalAlpha = 1; }
        for (let k = rings.length - 1; k >= 0; k--) { const r = rings[k]; r.life -= dt; if (r.life <= 0) { rings.splice(k, 1); continue; } const f = 1 - r.life / r.max;
          g.strokeStyle = r.col; g.globalAlpha = 1 - f; g.lineWidth = r.big ? 10 * (1 - f) + 2 : 4; g.beginPath(); g.arc(r.x, r.y, r.r + f * (r.big ? Math.max(W, H) * .7 : 60), 0, 7); g.stroke(); g.globalAlpha = 1; }
        for (let k = parts.length - 1; k >= 0; k--) { const q = parts[k]; q.life -= dt; if (q.life <= 0) { parts.splice(k, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt;
          g.fillStyle = q.col; g.globalAlpha = q.life / q.max; g.beginPath(); g.arc(q.x, q.y, q.r * (q.life / q.max), 0, 7); g.fill(); g.globalAlpha = 1; }
        g.globalCompositeOperation = "source-over";
        g.restore();
        if (flash > .01) { g.fillStyle = `rgba(255,245,255,${flash})`; g.fillRect(0, 0, W, H); flash *= .9; }
      }
      raf = requestAnimationFrame(frame);
    }
    // SCOUR GEAR: better scanners, swift boots and bigger hauls, bought with Dawns
    const gearBox = h("section", { class: "scgear" });
    function gearCards() {
      return [h("h3", { class: "fsec" }, plain("Scour Gear")), h("div", { class: "scgears" }, ...SC.gear.map(gd => {
        const lvl = C.gearLv(gd.id), max = lvl >= gd.max, ok = C.canGear(gd.id);
        return h("div", { class: "scgcard" + (max ? " max" : "") },
          h("div", { class: "scgtop" }, h("b", null, gd.name), h("span", { class: "scgpips", "aria-label": `Level ${lvl} of ${gd.max}` }, ...Array.from({ length: gd.max }, (_, k) => h("i", { class: k < lvl ? "on" : "" })))),
          h("small", null, plain(gd.text)),
          h("button", { type: "button", class: "scbtn scgbuy", disabled: max || !ok, onclick: () => { if (C.buyGear(gd.id)) { Music.sfx("slot", 2); save(); key = ""; draw(); } } },
            max ? "Max Level" : plain(`${fmt(C.gearCost(gd.id))} ${G.currency}`)));
      }))];
    }
    return [[head, tray, trip, mapBox, gearBox, ped], () => {
      const d = C.s.v2.dn, T = d.trip;
      // the trip's clock ticks every second without redrawing everything
      if (T && trip.querySelector(".sctime")) { set(trip.querySelector(".sctime"), clock(Math.ceil(T.total - T.t))); trip.querySelector(".scrunner").style.left = `calc(${Math.min(1, T.t / T.total) * 100}% - 22px)`; }
      const k = [pick, who, !!T, JSON.stringify(d.ready), JSON.stringify(d.got), Object.values(d.marks).map(m => m.length).join(), d.won, C.dnAt(), C.dnWait() > 0, placed.size, kinds().map(a => C.scourFree(a)).join(),
        JSON.stringify(d.gear), SC.gear.map(gd => C.canGear(gd.id)).join(), C.s.v2.stage].join("#");
      if (k === key) return; key = k;
      const nFound = STONES.filter((_, i) => C.stoneGot(i)).length, nOpen = SC.regions.filter((_, i) => C.regionOpen(i)).length;
      head.replaceChildren(h("div", { class: "scradar", "aria-hidden": "true" }, h("i"), h("b")),
        h("div", { class: "sctitle" }, h("h2", null, plain(DN2.tab)), h("p", null, plain("Send any of your collectors to scour the Dawnverse for the David Stones. When they're back, scan the map: the hotter the spot, the closer the stone.")),
          h("div", { class: "scstats" }, h("span", null, h("b", null, `${nFound}/5`), plain(" stones found")), h("span", null, h("b", null, `${nOpen}/${SC.regions.length}`), plain(" regions open")),
            h("span", null, h("b", null, `+${C.heroHelp()}`), plain(" scans from the Adawngers")))));
      const lit = STONES.filter((_, i) => C.stonePowered(i)).length;
      tray.replaceChildren(h("span", { class: "sctboost" }, plain(lit ? `Powered stones: ${C.stonesTimes().toFixed(2)}x everything` : "Each powered stone boosts everything you earn")), ...STONES.map((st, i) => h("div", { class: "sctstone" + (C.stoneGot(i) ? " got" : ""), style: `--gc:${st.color}` }, gem(i), h("small", null, C.stoneGot(i) ? st.name.replace(" Stone", "") : "???"))));
      trip.hidden = !T && !d.ready;
      if (T) trip.replaceChildren(tripBox());
      else if (d.ready) trip.replaceChildren(board(d.ready.region));
      mapBox.replaceChildren(...(pick >= 0 && !T && !d.ready ? [sendBox(pick)] : [h("h3", { class: "fsec" }, plain(T ? "Your party is out" : d.ready ? "Scan before you send another party" : "Pick a region to scour")),
        h("div", { class: "scregions" }, ...SC.regions.map(regionCard))]));
      ped.replaceChildren(...pedestal());
      gearBox.replaceChildren(...gearCards());
    }];
  }
  // DAWNOS' FIGHT (dawnos2.js): win, she's sealed for good; lose, she rests a few minutes and you can summon her again
  let dn2On = false;
  function startDawnos2() {
    if (dn2On || !C.canSummon()) return;
    dn2On = true; C.fighting = true; foe = "Dawnos Returns"; draw(); Music.release(2.5);   // (her theme fades in after the summoning)
    // the music follows the fight: her theme, then something much heavier for her final phase, then silence for the seal
    const onPhase = p => { if (p >= 9) Music.hold(null, 1.2); else if (p >= 2) Music.hold("Dawnos Unleashed", 2.5); };
    Dawnos2.fight({ boss: DN2, dawn: C.displayDawn(), stats: C.dnStats(), stones: STONES, sound: Music.sfx, fmt, onPhase }).then(won => {
      Music.release(2.5);
      dn2On = false; C.fighting = false; foe = "";
      const r = C.dnOver(won); save(); draw();
      if (r === "won") {
        popup(plain(DN2.winTitle), DN2.winText, [["Awesome!", null, true]], DN2.image);   // (the portal comes once you're back on the main game)
        $("ask").querySelector(".row").before(h("ul", { class: "winlist" }, ...DN2.winRewards.map((t, i) => h("li", null,
          i === 1 ? h("img", { class: "wpic wround", alt: "", src: G.badges.find(b => b.id === "stones2").image }) : h("img", { class: "wpic", alt: "", src: DN2.image }), h("span", null, plain(t))))));
      } else popup(plain(DN2.loseTitle), DN2.loseText, [["Okay", null, true]], DN2.image);
    });
  }
  C.onDnStone = (st, how) => {
    save(); draw(); Music.sfx("win");
    const i = STONES.indexOf(st), g2 = h("div", { class: "stfound" }, gem(i));
    popup(plain(`You found the ${st.name}!`), how === "mine" ? `Your miners dug up the ${st.name} in the Dawn Mine! It's gray for now: power it up with energy in the Power Chamber.` : `It's gray for now: power it up with energy in the Power Chamber.`,
      [["Okay"], ["To the Power Chamber", () => open("balls"), true]]);
    $("ask").prepend(g2);
  };
  C.onCache = (r, e) => { save(); draw(); Music.sfx("charge"); popup(plain("An energy cache!"), `No David Stone in ${r.name}, but your party found a cache of ${fmt(e)} energy. Use it to power up your stones in the Power Chamber.`,
    [["Okay"], ["To the Power Chamber", () => open("balls"), true]]); $("ask").prepend(h("div", { class: "stfound" }, h("i", { class: "scorb big", "aria-hidden": "true" }))); };
  /* ---------- AFK MODE: a screen over the game while you're away, with what's happening, and "I'm Back" ---------- */
  const AFKIDLE = 600000;   // AFK Mode turns itself on when the cursor hasn't moved (and nothing's been pressed) for 10 minutes
  // (two clocks: the cursor's last move, and the last time you did anything at all. A still cursor for 10 minutes turns AFK Mode on;
  //  if you're still clicking, it's "AFK while clicking": everything AFK Mode does, but no screen over the game, so you keep clicking.
  //  Moving the cursor ends that one. Stop clicking for 10 minutes too and the AFK screen comes up)
  let afkEl = null, afkKey = "", wake = null, lastPlay = Date.now(), lastMove = Date.now(), lastX = -1, lastY = -1, afkLight = false, afkBar = null;
  for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, e => { lastPlay = Date.now(); if (e.pointerType === "touch") lastMove = lastPlay; }, { passive: true, capture: true });   // (phones have no cursor: a tap counts as moving)
  for (const ev of ["wheel"]) addEventListener(ev, () => { lastPlay = lastMove = Date.now(); if (afkLight) afkStop(); }, { passive: true, capture: true });
  addEventListener("pointermove", e => { if (e.pointerType !== "mouse" && e.pointerType !== "pen") return; if (Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY) > 2) { const first = lastX < 0; lastX = e.clientX; lastY = e.clientY; lastPlay = lastMove = Date.now(); if (afkLight && !first) afkStop(); } }, { passive: true, capture: true });
  async function keepAwake(on) {   // (the screen stays on while you're AFK, where the browser allows it)
    try { if (on && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request("screen"); wake.addEventListener?.("release", () => { wake = null; }); }
      if (!on && wake) { await wake.release(); wake = null; } } catch { wake = null; }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && C.afkOn()) keepAwake(true); });
  function afkStart(idle, light) {
    if (C.afkOn() || C.fighting) return;
    afkLight = !!light;
    if (!idle) document.querySelectorAll("dialog[open]").forEach(d => { if (d.id !== "board") d.close(); });
    C.setAfk(true); save(); keepAwake(true); Music.sfx("notice"); afkKey = ""; draw();
  }
  function afkStop() {
    if (!C.afkOn()) return;
    const a = { ...C.s.afk }, wasLight = afkLight;
    C.setAfk(false); afkLight = false; lastPlay = lastMove = Date.now(); save(); keepAwake(false); afkKey = ""; draw();
    const rows = [[a.got, "dawns"], [a.buys, "upgrades"], [a.phases, "phases"], [C.s.level - a.levels, "levels"]];
    if (wasLight || a.t < 60 || !rows.some(([n]) => n >= 1)) C.say(`Welcome back! You earned ${fmt(a.got)} ${G.currency}`);
    else { popup.now = true; popup("Welcome Back!", earnedBox(`You were AFK for ${hms2(a.t)}. While you were away:`, rows), [["Nice!", null, true]]); popup.now = false; Music.sfx("slot", 3); }
    // the popups that waited, one after another
    const next = () => { const q = afkQueue.shift(); if (!q) return; popup.now = true; popup(...q); popup.now = false; $("ask").addEventListener("close", () => setTimeout(next, 250), { once: true }); };
    setTimeout(next, 400);
  }
  $("afkBtn").onclick = () => C.afkOn() ? afkStop() : afkStart(false);
  const hms2 = sec => { sec = Math.floor(sec); const h2 = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s2 = sec % 60; return h2 ? `${h2}h ${m}m` : m ? `${m}m ${s2}s` : `${s2}s`; };
  function drawAfk() {
    const on = C.afkOn();
    $("afkBtn").hidden = !C.afkCan();   // (AFK Mode opens up once Dawnos is beaten)
    $("afkBtn").classList.toggle("on", on); $("afkBtn").setAttribute("aria-pressed", String(on));
    // turns itself on after 10 minutes without playing (if you chose that)
    const nowT = Date.now(), still = nowT - lastMove > AFKIDLE, idle = nowT - lastPlay > AFKIDLE;
    const playingElsewhere = document.body.classList.contains("battling") || document.body.classList.contains("pokeropen");   // (in a battle or at a card table, the keyboard counts as playing)
    if (playingElsewhere && !idle) lastMove = nowT;
    if (!on && C.afkCan() && still && !C.fighting && !playingElsewhere) return afkStart(true, !idle);   // (a popup that's already open stays on top until you're back)
    if (on && afkLight && idle) { afkLight = false; afkKey = ""; }   // (stopped clicking too: the AFK screen comes up)
    const gone = () => { if (afkEl) { afkEl.remove(); afkEl = null; document.body.classList.remove("afking"); } };
    if (!on || afkLight) { gone(); }
    if (!on || !afkLight) { afkBar?.remove(); afkBar = null; }
    if (!on) return;
    if (afkLight) {   // AFK while clicking: a little bar, nothing in the way
      if (!afkBar) { afkBar = h("div", { class: "afkbar", role: "status" }, h("i", { class: "afkbardot" }), h("span", null, h("b", null, "AFK Mode"), plain(" is on while you click. Move your cursor to turn it off")),
        h("button", { type: "button", class: "small", onclick: afkStop }, "I'm Back")); document.body.append(afkBar); }
      return;
    }
    if (!afkEl) {
      afkEl = h("div", { class: "afk", role: "dialog", "aria-modal": "true", "aria-label": "AFK Mode" });
      document.body.append(afkEl); document.body.classList.add("afking");
      afkEl.addEventListener("keydown", e => { if (e.key === "Escape") afkStop(); });
    }
    const a = C.s.afk, k = [Math.floor(a.t), fmt(a.got), a.buys, C.s.level, a.buy].join("|");
    if (k === afkKey) return; afkKey = k;
    const opt = (id, label, sub) => h("label", { class: "afkopt" }, h("input", { type: "checkbox", checked: !!a[id], onchange: e => { C.setAfkOpt(id, e.target.checked); save(); afkKey = ""; } }),
      h("span", null, h("b", null, label), h("small", null, plain(sub))));
    const back = h("button", { type: "button", class: "afkback", onclick: afkStop }, "I'm Back");
    afkEl.replaceChildren(h("div", { class: "afkcard" },
      h("div", { class: "afkmoon", "aria-hidden": "true" }, h("i"), h("b", null, "z"), h("b", null, "z"), h("b", null, "z")),
      h("h2", null, "AFK Mode"), h("p", { class: "afksafe" }, plain("Your game is safe. Nothing can set you back while you're away, and your Dawns keep earning like normal.")),
      h("div", { class: "afkstats" },
        h("div", null, h("b", null, hms2(a.t)), h("small", null, "Away")),
        h("div", null, h("b", null, fmt(a.got)), h("small", null, plain(`${G.currency} Earned`))),
        h("div", null, h("b", null, fmt(a.buys)), h("small", null, "Upgrades")),
        h("div", null, h("b", null, `+${fmt(Math.max(0, C.s.level - a.levels))}`), h("small", null, "Levels"))),
      h("div", { class: "afkopts" },
        opt("buy", "Buy Upgrades", "The cheapest Click, Helper or Boost upgrade you can afford")),
      h("ul", { class: "afkkeep" }, h("li", null, plain("Phase Ups, fights, the Mine and Scour wait for you")),
        h("li", null, plain("Boss fight items are yours to collect, so searches pause while you're away")),
        ...(C.s.temu === "on" ? [h("li", null, plain(`${G.temu.name} can't take over while you're away`))] : []),
        ...(C.v2() && C.s.v2.egg && C.hogsStage?.() && !C.s.v2.egg.won ? [h("li", null, plain("Dr. Egg Dawn stops draining your Power Chamber"))] : []),
        h("li", null, plain("Popups wait until you're back"))),
      back,
      h("p", { class: "afkhint" }, plain("AFK Mode turns on by itself after 10 minutes without moving your cursor. If you're still clicking, it stays out of your way."))));
    if (!afkEl.contains(document.activeElement) && !document.querySelector("dialog[open]")) back.focus({ preventScroll: true });
  }
  C.onPassTier = (e, t) => { Music.sfx("slot", 2); C.say(`${e.pass.name}: Tier ${t} reached! Claim it in the event`); };
  C.onPassSwept = n => C.say(`The event ended: ${n} pass reward${n > 1 ? "s" : ""} you hadn't claimed were added for you`);
  C.onScourBack = (r, H) => { save(); Music.sfx("arrive");
    const got = H ? [...Object.entries(H.ores).map(([o, n]) => `${fmt(n)} ${G.dawncraft.ores.find(x => x.id === o)?.name || o}`), H.dawns ? `${fmt(H.dawns)} ${G.currency}` : "", H.dust ? `${fmt(H.dust)} ${D.dust.name}` : "", H.cd ? `${fmt(H.cd)} ${G.compound.name}` : "", H.tokens ? `${H.tokens} Dawn Token${H.tokens > 1 ? "s" : ""}` : ""].filter(Boolean).join(", ") : "";
    C.say(`Your party is back from ${r.name}${got ? ` with ${got}` : ""}! Open Scour to scan`); };
  function dawnos2Intro() {
    const d = C.s.v2?.dn; if (!d || d.intro || !C.scourOpen() || C.fighting || $("ask").open || C.doomOpen() || C.doomDue() || window.__dcTrip) return;
    d.intro = true; save();
    popup(plain(DN2.introTitle), DN2.introText, [["Later"], ["To Scour", () => open("scour"), true]], DN2.image);
  }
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
    const [stBox, stDraw] = stoneCharger();
    return [[head, eggBox, stBox, h("div", { class: "chrow chrow2" }, siloBox, stationRow), hint, list], () => {
      stDraw();
      drawEgg();
      const en = C.s.v2.energy, slots = C.chargeSlots(), max = C.stationMax();
      // the silo and the energy
      { const cap = C.siloCap(), sv = C.s.v2.silo, part = Math.min(1, sv / cap), full = sv >= cap;
        liquid.style.height = (part * 100).toFixed(1) + "%"; silo.classList.toggle("full", full);
        silo.setAttribute("aria-label", `Silo ${Math.floor(part * 100)}% full`);
        const rate = C.cdRate(), bank = Math.floor(C.s.verse.cd), sk = [Math.floor(part * 200), full, Math.floor(Math.log10(1 + rate) * 10), C.eggHolds(), Math.floor(Math.log10(1 + bank) * 20)].join();
        if (siloText.dataset.k !== sk) { siloText.dataset.k = sk;
          siloText.replaceChildren(h("small", null, `Silo of ${CDC.name}`), h("b", null, `${fmt(Math.floor(sv))} / ${fmt(cap)}`),
            h("span", { class: "gsub" }, plain(full ? `Full: no ${CDC.name} is coming in. Make energy to make room` : `Filling at ${fmt(rate)} per second`)),
            ...(bank >= 1 ? [h("span", { class: "gsub" }, plain(`${fmt(bank)} more ${CDC.name} waiting to flow in`))] : []),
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
    eggOn = true; C.fighting = true; foe = EGG.name; Music.hold(null, 1.5); draw();   // (your music fades out for her entrance; her theme comes in as her arena opens)
    const st = C.dragonStats(), e = C.s.v2.egg;
    const hogs = HOGS.filter(a => C.resOf(a) > 0).map(a => ({ name: a.form, image: formOf(a).image, n: C.resOf(a) }));
    Egg.fight({ egg: EGG, dawn: C.displayDawn(), stats: st, hogs, wish: e.wish, sound: Music.sfx, fmt, themeIn: () => Music.release(2.4), eatApple: () => { const ok = C.eatApple(); if (ok) save(); return ok; } }).then(won => {
      eggOn = false; C.fighting = false; foe = ""; Music.release(1.5);
      const r = C.eggOver(won); save(); draw();
      if (r === "won") { Music.sfx("win"); popup(plain(EGG.winTitle), EGG.winText, [["Awesome!", null, true]], EGG.image); }
      else if (r === "again") popup("A second chance!", plain(`Your wish holds the Dawnverse together. Fight ${EGG.name} again!`), [["Fight Again", () => startEgg(), true]], EGG.image);
      else popup(plain(EGG.loseTitle), EGG.loseText, [["Start Over", () => location.reload(), true]], EGG.image);
    });
  }
  function startDragon() {
    // the music: your song fades out while The End forms (its own score takes over), then her theme comes in as she lands and roars
    C.fighting = true; foe = DRG.name; Music.hold(null, 2); draw();
    Dragon.fight({ dragon: DRG, dawn: C.displayDawn(), stats: C.dragonStats(), sound: Music.sfx, fmt, themeIn: () => Music.release(2.4),
      eatApple: () => { const ok = C.eatApple(); if (ok) save(); return ok; } }).then(won => {
      C.fighting = false; foe = ""; Music.release(1.5);   // (in case it ended before her theme came in)
      C.dragonOver(won); save(); draw();
      if (won) {
        popup(plain(DRG.winTitle), DRG.winText, [["Awesome!", null, true]], DRG.image);
        $("ask").querySelector(".row").before(h("ul", { class: "winlist" }, ...DRG.winRewards.map((r, i) => h("li", null,
          i === 1 ? h("img", { class: "wpic wround", alt: "", src: G.badges.find(b => b.id === "dragon").image }) : h("img", { class: "wpic", alt: "", src: DRG.image }), h("span", null, plain(r))))));
      } else popup(plain(DRG.loseTitle), DRG.loseText, [["Okay"], ["Go to the Crafting Table", () => open("mine"), true]], DRG.image);
    });
  }
  /* REFIGHT PAST BOSSES (in Battle): fight any boss you beat in the game again, with her whole entrance, music and fight, just
     for fun. Nothing you do in a refight counts: no rewards, nothing lost, your Glawn Apples aren't used up. */
  const BOSSES = () => {
    const v2 = C.s.vn > 1, V2 = C.s.v2 || {}, P = G.verse2.parts || [];
    const formAt = lvl => { const f = [...G.forms].reverse().find(x => x.level <= lvl); return lvl >= (G.dawnku.level || 1e9) || !f ? G.dawnku.name : f.name; };
    const where = { temu: formAt(G.temu.level), dawnos: G.dawnku.name, soldier: "The Dawnverse", lander: VS[G.dawnverse.gate.at]?.name || "The Dawnverse",
      dragon: P.find(x => x.boss === "dragon")?.name || "Dawncraft", egg: P.find(x => x.boss === "egg")?.name || "The Dawnhogs", dawnos2: P.find(x => x.boss === "dawnos2")?.name || "The Adawngers" };
    return [
      { id: "temu", name: G.temu.name, image: G.temu.image, where: where.temu, beaten: C.s.temu === "beaten" || C.s.evolved || v2 },
      { id: "dawnos", name: G.dawnos.name, image: G.dawnos.image, where: where.dawnos, beaten: C.s.dawnos.won || v2 },
      { id: "soldier", name: G.soldier.name, image: G.soldier.image, where: where.soldier, beaten: !!C.s.verse?.beaten || v2 },
      { id: "lander", name: G.dawnverse.gate.name, image: G.dawnverse.gate.image, where: where.lander, beaten: !!C.s.verse?.gate || v2 || (C.s.dawnos.won && C.s.verse.stage > (G.dawnverse.gate.stage ?? 99)) },
      { id: "dragon", name: G.dawncraft.dragon.name, image: G.dawncraft.dragon.image, where: where.dragon, beaten: !!V2.craft?.won },
      { id: "egg", name: G.egg.name, image: G.egg.image, where: where.egg, beaten: !!V2.egg?.won },
      { id: "dawnos2", name: G.dawnos2.name, image: G.dawnos2.image, where: where.dawnos2, beaten: !!V2.dn?.won }];
  };
  let summonRef = null, dn2Summoned = false;
  function refight(id) { dn2Summoned = false; refightGo(id); }
  function refightGo(id) {
    const b = BOSSES().find(x => x.id === id);
    if (!b || !b.beaten || C.fighting || inFight || !$("arena").hidden) return;
    const done = won => {
      C.fighting = false; foe = ""; inFight = false; Music.release(1.5); draw();
      popup(plain(won ? `You beat ${b.name} again!` : `${b.name} won this time`), won ? "A clean rematch. Boss Replays don't affect progression, so there's nothing to collect, but you proved it wasn't luck." : "Boss Replays don't affect progression, so you didn't lose anything. Try again whenever you like.",
        [["Back to Battle", null, true], ["Fight Again", () => refight(id)]], b.image);
    };
    let apples = C.dragonStats?.().apples || 0;
    const practiceApple = () => { if (apples <= 0) return false; apples--; return true; };   // (your real Glawn Apples aren't used up)
    C.fighting = true; foe = b.name; inFight = true; draw();
    if (id === "temu") return temuFight($("fight"), won => done(won));
    if (id === "dawnos") {
      const ultra = D.auras[D.auras.length - 1], X2 = G.dawnos;
      const battle = () => dawnosBattle($("arena"), { boss: X2, slow: false, player: { image: ultra.image, aura: ultra.aura }, sound: k => Music.sfx(k),
        capture: el => calmMotion.matches ? Promise.reject() : Dust.capture(el),
        quitText: "It's only a Boss Replay: progression isn't affected.", fight: { playerHealth: X2.fight.playerHealth, damage: X2.fight.damage },
        onHit: () => null, summary: () => ["No one: it's only a Boss Replay"] }, (won, shot) => {
          if (!won && shot && !calmMotion.matches) return Dust.vanish({ shot, sound: Music.sfx, mid: () => {} }, () => done(false));   // (she snaps, like the real thing: nothing is lost)
          done(won); });
      if (calmMotion.matches) return battle();
      Dust.load().catch(() => {});
      // the whole thing, like the first time: the gauntlet rises, the stones fly in, it snaps, and Dawnos forms out of the dust
      snapping = true;
      return snapGauntlet(() => Dust.snap({ image: X2.image, title: "The Gauntlet Is Complete", sound: Music.sfx,
        dark: () => $("gauntletfx")?.classList.add("settle"), placed: gloveToHand, formed: () => $("gauntletfx")?.classList.add("gone") },
        () => { $("gauntletfx")?.remove(); snapping = false; Dust.clear(); battle(); }));
    }
    if (id === "soldier") {
      const me = C.soldierStats();
      return Soldier.fight({ soldier: SD, dawn: VS[VS.length - 1], hit: me.hit, playerHp: me.hp, level: me.level, pissed: true, onImpact: () => setTimeout(() => Music.release(.3), 450), sound: Music.sfx, fmt,
        quitText: "It's only a Boss Replay: progression isn't affected." }).then(done);
    }
    if (id === "lander") {
      const GT = G.dawnverse.gate, me = C.gateStats();
      return Mini.fight({ boss: GT, dawn: me.dawn || VS[Math.min(C.s.verse.stage, VS.length - 1)], level: me.level, hearts: me.hearts, dmg: me.dmg, sound: Music.sfx, stakes: "It's only a Boss Replay: progression isn't affected." }).then(done);
    }
    if (id === "dragon") { Music.hold(null, 2); return Dragon.fight({ dragon: DRG, dawn: C.displayDawn(), stats: C.dragonStats(), sound: Music.sfx, fmt, themeIn: () => Music.release(2.4), eatApple: practiceApple }).then(done); }
    if (id === "egg") {
      Music.hold(null, 1.5);
      const hogs = HOGS.filter(a => C.resOf(a) > 0).map(a => ({ name: a.form, image: formOf(a).image, n: C.resOf(a) }));
      return Egg.fight({ egg: EGG, dawn: C.displayDawn(), stats: C.dragonStats(), hogs, wish: false, sound: Music.sfx, fmt, themeIn: () => Music.release(2.4), eatApple: practiceApple }).then(done);
    }
    if (id === "dawnos2" && summonRef && !dn2Summoned && !C.doomOpen()) {   // (first the summoning, at the pedestal on the Scour page, like the first time)
      dn2Summoned = true; C.fighting = false; inFight = false; goTo("scour");
      return setTimeout(() => { C.fighting = true; inFight = true; summonRef(() => { dn2Summoned = false; C.fighting = false; inFight = false; refightGo(id); }); }, 450);
    }
    if (id === "dawnos2") {
      Music.release(2.5);
      const onPhase = p => { if (p >= 9) Music.hold(null, 1.2); else if (p >= 2) Music.hold("Dawnos Unleashed", 2.5); };
      return Dawnos2.fight({ boss: DN2, dawn: C.displayDawn(), stats: C.dnStats(), stones: STONES, sound: Music.sfx, fmt, onPhase }).then(done);
    }
    done(false);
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
      let from = (gems[i] || $("dawnosBox")).getBoundingClientRect(); const to = sockets[i].getBoundingClientRect();
      if (!from.width) from = { left: innerWidth * (.2 + .15 * i), top: innerHeight + 20, width: 20, height: 20 };   // (the tracker isn't on screen: they come up from below)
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
  // the Dawn Mine turned up Dawn Tokens or David Dust (rare)
  C.onDepth = (l, i) => { save(); Music.sfx("a-level"); C.say(`Your miners broke through to ${l.name}! Rare finds turn up ${l.luck}x as often`); };
  C.onMineBonus = (kind, n) => { save(); Music.sfx(kind === "tokens" ? "a-token" : "slot");
    C.say(kind === "tokens" ? `Your miners dug up ${n} Dawn Token${n > 1 ? "s" : ""}!` : `Your miners struck David Dust: +${fmt(n)} David Dust!`); };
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
  /* ---------- DOOMSDAWN (Verse 2, Stage 4) ---------- */
  const DOOM = G.doom, DCU = G.dawncursion;
  const evilName = n => `Evil ${n}`;
  // THE PORTAL TRIP (after Dawnos): a sparking portal opens, Dawn flies through space and sees two Dawn Planets about to collide,
  // then another portal brings her back. Nothing can skip or cut it short: it always plays all the way through.
  let tripOn = false;
  function portalTrip(then) {
    if (tripOn) return; tripOn = true; C.fighting = true; window.__dcTrip = true;
    const box = h("div", { class: "ptrip", role: "presentation" });
    document.body.append(box);
    const block = e => { e.preventDefault(); e.stopPropagation(); };
    ["pointerdown", "click", "wheel", "touchstart"].forEach(k => box.addEventListener(k, block, { capture: true, passive: false }));
    const keyBlock = e => { e.preventDefault(); e.stopPropagation(); }; window.addEventListener("keydown", keyBlock, true);
    Music.hold(null, .8); if (!calmMotion.matches) Music.sfx("doom-portal");
    let trip; try { trip = DoomPortal.play(box, { verses: DOOM.verses, calm: calmMotion.matches, }); } catch (e) { console.error(e); trip = Promise.resolve(); }   // (if it can't play, Dawn still goes through)
    trip.then(() => {
      window.removeEventListener("keydown", keyBlock, true); box.remove(); tripOn = false; C.fighting = false; window.__dcTrip = false; Music.release(1.5); then && then();
      // anything that wanted to pop up during the trip shows now, one after another
      const q = window.__dcTripQ || []; window.__dcTripQ = []; const next = () => { const a = q.shift(); if (!a) return; if ($("ask").open) return setTimeout(() => { q.unshift(a); next(); }, 800); popup(...a); $("ask").addEventListener("close", () => setTimeout(next, 250), { once: true }); };
      setTimeout(next, 600);
    });
  }
  // through the portal: Doomsdawn begins
  function goDoom() {
    if (!C.doomDue() || tripOn) return;
    portalTrip(() => {
      if (!C.startDoom()) return;
      Music.sfx("arrive"); save(); shown = -2; draw();
      const p = G.verse2.parts[3];
      popup(plain(p.introTitle), p.introText, [["Later"], ["To Dawncursion", () => open("scour"), true]], v2s(p.from).image);
    });
  }
  // ONCE DAWNOS IS BEATEN (or after a reload, if the portal hasn't been taken yet): as soon as you're back on the main game (not the
  // Battle screen, the Scour page or anywhere else), the alert shows, and the portal plays
  let portalAsked = false, portalWait = 0;
  setInterval(() => {
    if (!C.doomDue() || tripOn) return;
    if (portalAsked) { if (document.querySelector("#ask[open]")) return; portalAsked = false; portalWait = Date.now() + 20000; return; }   // (closed without going through: asked again in a bit)
    if (Date.now() < portalWait) return;
    if (!window.__onGame || document.querySelector("dialog[open]") || !$("cine").hidden || ($("arena") && !$("arena").hidden) || C.fighting || document.body.classList.contains("battling")) return;
    portalAsked = true;
    Music.prep(c => window.DoomPortal && DoomPortal.warm(c));
    popup(plain("A Portal Has Opened"), "Dawnos is sealed away, but the Dawnverse is still shaking. A crackling portal just opened in front of Dawn. Something out there is very wrong.", [["Go Through", () => { portalAsked = false; setTimeout(goDoom, 300); }, true]], DN2.image);
  }, 1000);

  // DAWNCURSION: raids, and Protectors from your Dawns
  const ROLES = { striker: ["Striker", "Extra strong"], guard: ["Guard", "Cuts what raids take"], scout: ["Scout", "Raids come less often"] };
  function dcView() {
    const head = h("div", { class: "dchead" }), raid = h("section", { class: "dcraid" }), roles = h("div", { class: "dcroles" }), grid = h("ul", { class: "dcgrid" }), logBox = h("section", { class: "dclog" }), boss = h("section", { class: "dcboss" });
    let key = "";
    if (!C.s.v2.dc.intro) setTimeout(() => { if (C.dcIntro()) { save(); popup(plain(DCU.introTitle), DCU.introText, [["Got It", null, true]], DOOM.image); } }, 400);
    const buyOne = x => { if (C.buyPro(x.id)) { Music.sfx("slot", 2); save(); key = ""; draw(); return true; } return false; };
    const buyMax = x => { let n = 0; while (n < 500 && C.buyPro(x.id)) n++; if (n) { Music.sfx("slot", 3); save(); key = ""; draw(); C.say(`${n} ${x.form} Protector${n > 1 ? "s" : ""} on guard`); } };
    head.replaceChildren(h("div", { class: "dcicon", "aria-hidden": "true" }, h("i"), h("i"), h("i")),
      h("div", { class: "dctitle" }, h("h2", null, plain(DCU.tab)), h("p", null, plain("Evil Dawns want your loot. Your Dawn Force says no."))));
    function raidCard() {
      const I = C.dcInfo(), R = I.raid, seen = I.seen && R, safe = I.mine >= I.power, k = Math.min(1, I.mine / Math.max(1, I.power * 1.5));
      return [h("div", { class: "dcraider" + (seen ? " seen" : "") }, seen ? h("img", { src: R.image, alt: "" }) : h("span", { class: "dcq", "aria-hidden": "true" }, "?")),
        h("div", { class: "dcrbody" },
          h("small", null, plain(seen ? "Raid Incoming" : "Next Raid")),
          h("b", null, plain(seen ? evilName(R.name) : "Someone's coming...")),
          h("div", { class: "dcclock" }, h("span", null, plain(seen ? "Arrives in " : "About ")), h("b", { class: "dcleft" }, clock(I.left))),
          I.want ? h("p", { class: "dcwant" }, plain(`After: ${I.want}`)) : "",
          seen ? h("p", { class: "dcblast" }, plain(R.blast > 0 ? `You've knocked her ${Math.round(R.blast * 100)}% weaker. Keep clicking Dawn!` : "Fight back: click Dawn to knock her down before she arrives")) : "",
          h("div", { class: "dcvs" }, h("span", null, plain("Her Strength"), h("b", null, fmt(Math.ceil(I.power)))), h("span", null, plain("Your Protectors"), h("b", null, fmt(Math.floor(I.mine))))),
          h("div", { class: "dcbar" + (safe ? " safe" : "") }, h("i", { style: `width:${k * 100}%` }), h("em", { style: `left:${Math.min(1, 1 / 1.5) * 100}%` })),
          h("p", { class: "dcstate " + (safe ? "safe" : "risk") }, plain(safe ? "Your Protectors have this" : "She'd get through! Recruit more Protectors")))];
    }
    function tile(a) {
      const x = C.proDawn(a), n = C.proN(a.id), role = C.proRole(a), cost = C.proCost(a), can = C.canPro(a.id), powered = !!x && C.v2() && C.charged(x), mining = C.minersOf(a);
      return h("li", { class: "dctile r-" + role + (n ? " has" : "") },
        h("div", { class: "dcpic" }, photo({ image: x?.image || dawnPic(a.form), name: a.form }), n ? h("span", { class: "dcn" }, `×${fmt(n)}`) : ""),
        h("div", { class: "dcbody" }, h("b", null, plain(a.form)),
          h("div", { class: "dctags" }, h("span", { class: "dcrole" }, ROLES[role][0]), powered ? h("span", { class: "dcpow" }, plain(`Power Chamber ${Math.round(C.chargeLv(x) * 100)}%`)) : ""),
          h("p", null, plain(`${fmt(C.proUnit(a))} strength each · ${fmt(C.proPower(a))} total${mining ? ` · ${fmt(mining)} in the mine` : ""}`)),
          h("div", { class: "dcbtns" }, h("button", { type: "button", class: "main", disabled: !can, onclick: () => buyOne(a) }, plain(`Recruit · ${fmt(cost)}`)),
            h("button", { type: "button", class: "ghost", disabled: !can, onclick: () => buyMax(a) }, "Max"))));
    }
    return [[head, boss, raid, roles, h("h3", { class: "fsec" }, plain("Your Protectors")), h("p", { class: "dchint" }, plain("Collectors not digging in the Dawn Mine stand guard. A Dawn in the Power Chamber pumps up her kind.")), grid, logBox], () => {
      if (!C.doomOpen()) return;
      const I = C.dcInfo(), el = raid.querySelector(".dcleft");
      if (el) set(el, clock(I.left));
      const have = C.proHave();
      const k = [!!I.raid, I.seen, I.raid?.name, Math.round(I.power), Math.floor(I.mine), I.want, Math.round((I.raid?.blast || 0) * 100), I.log.length && I.log[0].t, C.s.v2.stage, C.doomAt(), C.shownDawn().id,
        have.map(a => { const x = C.proDawn(a); return [C.proN(a.id), C.canPro(a.id), x && C.v2() && C.charged(x) ? Math.round(C.chargeLv(x) * 20) : 0, x ? C.mineLv(x.id) : 0, C.minersOf(a)].join(); }).join("|")].join("#");
      if (k === key) return; key = k;
      raid.replaceChildren(...raidCard());
      const gp = I.guard / Math.max(1, I.power), sp = I.scout / Math.max(1, I.power);
      roles.replaceChildren(
        h("div", { class: "dcrl r-striker" }, h("small", null, "Strikers"), h("b", null, fmt(Math.floor(I.striker))), h("span", null, plain("Extra strong against raiders"))),
        h("div", { class: "dcrl r-guard" }, h("small", null, "Guards"), h("b", null, fmt(Math.floor(I.guard))), h("span", null, plain(`Raids that get through take ${Math.round(Math.min(1, gp) * DCU.guardCut * 100)}% less`))),
        h("div", { class: "dcrl r-scout" }, h("small", null, "Scouts"), h("b", null, fmt(Math.floor(I.scout))), h("span", null, plain(`Raids come ${Math.round(Math.min(1, sp) * DCU.scoutSlow * 100)}% less often`))),
        h("div", { class: "dcrl" }, h("small", null, "Raids"), h("b", null, `${I.stats.stopped} / ${I.stats.stopped + I.stats.lost}`), h("span", null, plain("Stopped"))));
      grid.replaceChildren(...have.slice().sort((a, b) => C.proPower(b) - C.proPower(a) || C.proCost(a) - C.proCost(b)).map(tile));
      boss.hidden = !C.doomAt();
      if (C.doomAt()) boss.replaceChildren(h("img", { src: DOOM.image, alt: "" }), h("div", null, h("small", null, plain("Final Boss · Doomsdawn")), h("b", null, plain(DOOM.name)), h("p", null, plain(DOOM.soonText)), h("span", { class: "dcsoon" }, plain("On Her Way"))));
      logBox.hidden = !I.log.length;
      logBox.replaceChildren(h("h3", { class: "fsec" }, plain("Recent Raids")), h("ul", null, ...I.log.map(r => h("li", { class: r.won ? "won" : "lost" }, h("img", { src: r.image, alt: "" }), h("b", null, plain(evilName(r.name))), h("span", null, plain(r.what))))));
    }];
  }
  // raids, while you play: a heads-up when one's coming, and the result
  const raidAlert = h("button", { type: "button", class: "raidalert", hidden: true, onclick: () => goTo("scour") });
  document.body.append(raidAlert);
  setInterval(() => {
    const I = C.doomOpen() ? C.dcInfo() : null, show = !!I && I.seen && !!I.raid && tab !== "scour" && !tripOn;
    raidAlert.hidden = !show; if (!show) return;
    const safe = I.mine >= I.power;
    raidAlert.classList.toggle("safe", safe);
    const k = [I.raid.name, Math.ceil(I.left), safe].join();
    if (raidAlert.dataset.k === k) return; raidAlert.dataset.k = k;
    raidAlert.replaceChildren(h("img", { src: I.raid.image, alt: "" }), h("span", null, h("b", null, plain(`${evilName(I.raid.name)} · ${clock(I.left)}`)), h("small", null, plain(safe ? "Your Protectors are ready" : "She's stronger! Click Dawn to fight back"))));
  }, 500);
  C.onRaid = r => {
    save(); draw();
    Music.sfx(r.won ? "win" : "rumble");
    const card = h("div", { class: "raidres " + (r.won ? "won" : "lost"), role: "status" }, h("img", { src: r.image, alt: "" }),
      h("div", null, h("b", null, plain(r.won ? `You stopped ${evilName(r.name)}!` : `${evilName(r.name)} got through`)),
        h("span", null, plain((r.rewound ? "Dawnbius rewound it. " : "") + (r.won ? r.what : `${r.what}${r.healed ? " (Healing Factor got half of it back)" : ""}`)))));
    document.body.append(card); setTimeout(() => card.classList.add("out"), 6500); setTimeout(() => card.remove(), 7200);
  };

  // PHASE EFFECTS: in Doomsdawn, the whole site takes on the phase's Dawn (webs, snow, laser beams...)
  const pfx = { cv: h("canvas", { class: "phasefx", "aria-hidden": "true" }), kind: "", parts: [], t: 0 };
  document.body.append(pfx.cv);
  (function fxLoop() {
    const want = C.doomOpen() && !calmMotion.matches && !document.hidden ? G.verse2.stages[C.s.v2.stage]?.fx || "" : "";
    const cv = pfx.cv, g = cv.getContext("2d"), W = innerWidth, H = innerHeight;
    if (want !== pfx.kind) { pfx.kind = want; pfx.parts = []; document.documentElement.dataset.pfx = want; }
    cv.hidden = !want;
    if (want) {
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      g.clearRect(0, 0, W, H); pfx.t += 1 / 60; phaseFx(g, W, H, want);
    }
    requestAnimationFrame(fxLoop);
  })();
  function phaseFx(g, W, H, kind) {
    const P = pfx.parts, T = pfx.t, R = Math.random, add = (n, f) => { while (P.length < n) P.push(f()); };
    const acc = G.verse2.stages[C.s.v2.stage]?.accent || "#fff";
    if (kind === "snow") { add(70, () => ({ x: R() * W, y: R() * H, r: 1 + R() * 2.4, v: .4 + R() * 1.1, w: R() * 6 }));
      g.fillStyle = "rgba(255,255,255,.75)"; for (const p of P) { p.y += p.v; p.x += Math.sin(T + p.w) * .4; if (p.y > H) { p.y = -5; p.x = R() * W; } g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); } }
    else if (kind === "webs") {
      g.strokeStyle = "rgba(255,255,255,.16)"; g.lineWidth = 1;
      for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1]]) { for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + sx * Math.cos(a) * 190, cy + sy * Math.sin(a) * 190); g.stroke(); }
        for (let k = 1; k <= 5; k++) { g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2, rr = k * 36 + (i % 2) * 5; const x = cx + sx * Math.cos(a) * rr, y = cy + sy * Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } }
      add(4, () => ({ x: 60 + R() * (W - 120), y: -20, top: R() * H * .5 + 80, v: .6 + R(), dn: true }));
      for (const p of P) { p.y += p.dn ? p.v : -p.v * .7; if (p.y > p.top) p.dn = false; if (p.y < -30) { p.y = -20; p.dn = true; p.x = 60 + R() * (W - 120); }
        g.strokeStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.moveTo(p.x, 0); g.lineTo(p.x, p.y); g.stroke();
        g.fillStyle = "rgba(20,10,20,.85)"; g.beginPath(); g.arc(p.x, p.y, 4, 0, 7); g.fill(); g.strokeStyle = "rgba(20,10,20,.85)";
        for (let l = 0; l < 4; l++) { g.beginPath(); g.moveTo(p.x - 3, p.y - 2 + l * 1.5); g.lineTo(p.x - 8, p.y - 4 + l * 3); g.moveTo(p.x + 3, p.y - 2 + l * 1.5); g.lineTo(p.x + 8, p.y - 4 + l * 3); g.stroke(); } } }
    else if (kind === "laser") { add(1, () => ({ y: R() * H, t: 0, on: false, next: 2 + R() * 4 }));
      const p = P[0]; p.t += 1 / 60;
      if (!p.on && p.t > p.next) { p.on = true; p.t = 0; p.y = H * (.15 + R() * .7); }
      if (p.on) { const k = p.t / .9, a = Math.sin(Math.min(1, k) * Math.PI); const gr = g.createLinearGradient(0, p.y - 10, 0, p.y + 10); gr.addColorStop(0, "rgba(255,40,30,0)"); gr.addColorStop(.5, `rgba(255,60,40,${.55 * a})`); gr.addColorStop(1, "rgba(255,40,30,0)");
        g.fillStyle = gr; g.fillRect(0, p.y - 10, W * Math.min(1, k * 2.5), 20); g.fillStyle = `rgba(255,220,200,${.8 * a})`; g.fillRect(0, p.y - 1, W * Math.min(1, k * 2.5), 2); if (k >= 1) { p.on = false; p.t = 0; p.next = 3 + R() * 5; } }
      const e = g.createLinearGradient(0, 0, 0, H); e.addColorStop(0, "rgba(255,30,20,.06)"); e.addColorStop(.5, "rgba(0,0,0,0)"); e.addColorStop(1, "rgba(255,30,20,.06)"); g.fillStyle = e; g.fillRect(0, 0, W, H); }
    else if (kind === "mind") { add(5, () => ({ x: R() * W, y: R() * H, r: 0, v: .6 + R() * .6 }));
      for (const p of P) { p.r += p.v; if (p.r > 220) { p.r = 0; p.x = R() * W; p.y = R() * H; } const a = (1 - p.r / 220) * .35;
        for (let k = 0; k < 3; k++) { const rr = p.r - k * 18; if (rr <= 0) continue; g.strokeStyle = `rgba(216,160,64,${a})`; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, rr, 0, 7); g.stroke(); } } }
    else if (kind === "vibranium") { add(45, () => ({ x: R() * W, y: H + R() * H, v: .5 + R() * 1.2, r: 1 + R() * 2 }));
      g.save(); g.globalCompositeOperation = "lighter"; for (const p of P) { p.y -= p.v; p.x += Math.sin(T * 2 + p.v * 9) * .3; if (p.y < -10) { p.y = H + 10; p.x = R() * W; }
        g.fillStyle = `rgba(170,90,255,.55)`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); g.fillStyle = "rgba(200,150,255,.12)"; g.beginPath(); g.arc(p.x, p.y, p.r * 4, 0, 7); g.fill(); } g.restore(); }
    else if (kind === "bubbles") { add(32, () => ({ x: R() * W, y: H + R() * H, v: .4 + R() * 1, r: 3 + R() * 9, w: R() * 7 }));
      for (const p of P) { p.y -= p.v; p.x += Math.sin(T * 1.5 + p.w) * .5; if (p.y < -20) { p.y = H + 20; p.x = R() * W; }
        g.strokeStyle = "rgba(160,255,240,.4)"; g.lineWidth = 1.2; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.stroke(); g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.arc(p.x - p.r * .35, p.y - p.r * .35, p.r * .22, 0, 7); g.fill(); } }
    else if (kind === "rings") { add(6, () => ({ x: R() * W, y: R() * H, r: 18 + R() * 22, vx: (R() - .5) * .4, vy: (R() - .5) * .4, s: R() * 6 }));
      g.save(); g.globalCompositeOperation = "lighter"; for (const p of P) { p.x = (p.x + p.vx + W) % W; p.y = (p.y + p.vy + H) % H; const sq = Math.abs(Math.sin(T * .8 + p.s));
        g.strokeStyle = "rgba(255,190,60,.45)"; g.lineWidth = 3; g.shadowColor = "#ffb02e"; g.shadowBlur = 12; g.beginPath(); g.ellipse(p.x, p.y, p.r, p.r * (.25 + .75 * sq), T * .3 + p.s, 0, 7); g.stroke(); } g.restore(); }
    else if (kind === "cosmic") { add(3, () => ({ y: R() * H, a: 20 + R() * 40, f: .004 + R() * .006, s: R() * 7, v: .6 + R() }));
      g.save(); g.globalCompositeOperation = "lighter"; for (const p of P) { g.strokeStyle = "rgba(90,150,255,.28)"; g.lineWidth = 3; g.beginPath();
        for (let x = 0; x <= W; x += 12) { const y = p.y + Math.sin(x * p.f + T * p.v + p.s) * p.a; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } g.restore(); }
    else if (kind === "time") { add(7, () => ({ x: R() * W, y: R() * H, r: 14 + R() * 16, v: (R() - .5) * .3, s: R() * 60 }));
      for (const p of P) { p.y += .25; p.x += p.v; if (p.y > H + 30) { p.y = -30; p.x = R() * W; }
        g.strokeStyle = "rgba(255,150,60,.38)"; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.stroke();
        const sec = Math.floor(T + p.s), a1 = sec / 60 * Math.PI * 2 - Math.PI / 2, a2 = (T + p.s) / 720 * Math.PI * 2 - Math.PI / 2;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + Math.cos(a1) * p.r * .8, p.y + Math.sin(a1) * p.r * .8); g.moveTo(p.x, p.y); g.lineTo(p.x + Math.cos(a2) * p.r * .5, p.y + Math.sin(a2) * p.r * .5); g.stroke(); } }
    else if (kind === "magic") { add(40, () => ({ a: R() * 7, r: 60 + R() * Math.max(W, H) * .5, v: (.002 + R() * .004) * (R() < .5 ? 1 : -1), z: 1 + R() * 2 }));
      g.save(); g.globalCompositeOperation = "lighter"; for (const p of P) { p.a += p.v; const x = W / 2 + Math.cos(p.a) * p.r, y = H / 2 + Math.sin(p.a) * p.r * .6;
        g.fillStyle = "rgba(80,230,110,.5)"; g.beginPath(); g.arc(x, y, p.z, 0, 7); g.fill(); g.strokeStyle = "rgba(80,230,110,.18)"; g.lineWidth = p.z; g.beginPath(); g.arc(W / 2, H / 2, p.r, p.a - .25, p.a, p.v < 0); g.stroke(); } g.restore(); }
    void acc;
  }
  C.onAdawngers = p => { save(); draw(); popup(plain(p.introTitle), p.introText, [["Let's Go", () => setTimeout(dawnos2Intro, 300), true]], v2s(p.from).image); };
  C.onEggTakeover = () => { save(); draw(); popup(plain(EGG.takeTitle), EGG.takeText, [["Recruit Dawnhogs", () => open("army"), true], ["To the Power Chamber", () => open("balls")]], EGG.image); };
  C.onEggCome = () => { save(); draw(); Music.sfx("rumble"); popup(plain(EGG.comeTitle), EGG.comeText, [["Fight Her", () => startEgg(), true]], EGG.image); };
  C.onOre = o => {
    Music.sfx("a-catch");
    C.say(`Your miners found ${o.name}! Dig it out in the Dawn Mine`);
    draw();
  };
  const RECIPE = { pickaxe: ["XXX", ".S.", ".S."], sword: [".X.", ".X.", ".S."], helmet: ["XXX", "X.X", "..."], chestplate: ["X.X", "XXX", "XXX"],
    leggings: ["XXX", "X.X", "X.X"], boots: ["...", "X.X", "X.X"], apple: [".X.", "XAX", ".X."], cd: [".X.", "XXX", "..."] };
  // Dawnium gear: the usual shape in Dawnium (X), with Dawmond (D) worked in
  const DAWNIUM_PAT = { pickaxe: ["XXX", "DSD", ".S."], sword: [".X.", "DXD", ".S."], helmet: ["XXX", "XDX", "..."], chestplate: ["XDX", "XXX", "XXX"], leggings: ["XXX", "XDX", "X.X"], boots: ["...", "XDX", "X.X"] };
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
      drawDepth();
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
      const kinds = G.army.servants.filter(a => a.distributor && C.freeOf(a) > 0), inMine = G.army.servants.reduce((t, a) => t + C.minersOf(a), 0);
      if (!kinds.some(a => a.id === huntWho)) huntWho = kinds.sort((a, b) => C.freeOf(b) * b.dust - C.freeOf(a) * a.dust)[0]?.id || "";
      const k = [e.balls, e.wish, hu.who, hu.n, huntWho, huntPart, e.due, inMine, kinds.map(a => C.freeOf(a)).join()].join(); if (k === ballKey) return; ballKey = k;
      const BLs = G.dawncraft.balls, hk = G.army.servants.find(a => a.id === huntWho), hn = hk ? Math.max(1, Math.floor(C.freeOf(hk) * huntPart)) : 0;
      const huntCard = hu.who ? h("div", { class: "huntcard" }, h("b", null, plain(`${fmt(hu.n)} ${G.army.servants.find(a => a.id === hu.who).form} collector${hu.n === 1 ? " is" : "s are"} searching`)), huntLeft,
          h("button", { type: "button", class: "small", onclick: () => { C.endHunt(); save(); ballKey = ""; draw(); } }, "Call Them Back"))
        : !kinds.length ? h("p", { class: "tabsub" }, inMine ? `All your collectors are working in the Dawn Mine. Take some out of the mine to send them searching.` : `Make collectors in the ${D.armyName} to search for them.`)
        : h("div", { class: "huntcard" },
          h("div", { class: "huntpick" }, ...kinds.map(a => h("button", { type: "button", class: "small" + (a.id === huntWho ? " blue" : ""), "aria-pressed": String(a.id === huntWho), onclick: () => { huntWho = a.id; ballKey = ""; draw(); } }, plain(`${a.form} · ${fmt(C.freeOf(a))}`)))),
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
    // THE DEPTH METER: how deep your miners have dug, the layers below, and how lucky each one is
    const depthCard = h("div", { class: "mdepth" });
    let depthKey = "";
    function drawDepth() {
      const DPL = G.dawncraft.depth.layers, d = C.depthNow(), L = C.depthLayer(), next = DPL[L + 1], k = [Math.floor(d), L].join("|");
      if (k === depthKey) return; depthKey = k;
      const top = DPL[DPL.length - 1].at * 1.15, pos = m => Math.min(100, Math.sqrt(m / top) * 100);   // (the gauge stretches the top layers so every layer has room)
      depthCard.replaceChildren(
        h("div", { class: "mdgauge", "aria-hidden": "true" },
          ...DPL.map((l, i) => h("i", { class: "mdband" + (i <= L ? " on" : ""), style: `top:${pos(l.at)}%;height:${(DPL[i + 1] ? pos(DPL[i + 1].at) : 100) - pos(l.at)}%;--lc:${l.color}` })),
          h("b", { class: "mdpick", style: `top:${pos(d)}%` }, "⛏")),
        h("div", { class: "mdinfo" },
          h("small", null, "Depth Meter"), h("b", null, plain(`${fmt(Math.floor(d))} m`)), h("span", { class: "mdlayer", style: `--lc:${DPL[L].color}` }, DPL[L].name),
          h("p", null, plain(`Rare finds, Dawn Tokens and David Dust turn up ${DPL[L].luck}x as often down here.`)),
          next ? h("div", { class: "mdnext" }, h("small", null, plain(`Next: ${next.name} at ${fmt(next.at)} m`)), h("i", null, h("u", { style: `width:${Math.min(100, (d - DPL[L].at) / (next.at - DPL[L].at) * 100)}%` })),
            h("small", null, plain(`${next.luck}x luck${[4, 5, 6].includes(L + 1) ? ", and something you can only find down there" : ""}`))) : h("p", { class: "mdnote" }, plain("You've reached the very bottom of the Dawn Mine.")),
          h("small", { class: "mdhow" }, plain("Every ore your miners dig out takes you deeper. Better ores and a higher mine level dig deeper."))));
    }
    const mineBox = h("div", { class: "minebox" }, lvlCard, depthCard, crew, dballs, h("div", { class: "cavewrap" }, cave, caveNote), hunt, hotbar);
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
      const used = new Set(), at = new Map(cr.waiting.slice(0, cells.length).map(w => [spotOf(w.id, used), w]));   // (more ores than the wall has room for show up as you dig the ones in it)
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
    const gear = h("div", { class: "gearcard" }), recipes = h("div", { class: "bench" });
    const craftBox = h("div", { class: "craftbox", hidden: true }, gear, recipes);
    const costChips = it => Object.entries(it.cost).map(([o, n]) => h("span", { class: "cost" + (C.s.v2.craft.ores[o] >= n ? "" : " short") }, pixImg(Pix.ore(o)), `${n}`));
    function grid(it) {   // a recipe's shape, small
      return h("div", { class: "cgrid", "aria-hidden": "true" }, ...PAT(it).map(m => h("span", { class: "cg" }, m ? pixImg(matPic(m)) : "")));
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
    recipes.after(h("section", { class: "rgroup" }, h("h3", { class: "fsec" }, "What You're Wearing"), slotsRow, h("h3", { class: "fsec" }, "Inventory"), inv),   // (the crafting table comes first, then these)
      h("section", { class: "rgroup" }, h("h3", { class: "fsec" }, "Crafting Tables"), tablesBox),
      h("section", { class: "rgroup" }, h("h3", { class: "fsec" }, "Sell Ores"), sellBox));
    const wearIt = it => { if (!C.wearGear(it.id)) return; Music.sfx("chip"); C.say(`You put on the ${it.name}`); craftKey = ""; save(); draw(); };
    /* THE CRAFTING TABLE: a real 3x3 table. Drag ores (and sticks, and apples) from your materials into its squares in the shape
       of a recipe; when they make something, it shows on the right, and Craft starts it at a free table. The RECIPE BOOK shows
       every recipe's shape (pick one and its shape shows faintly on the table). Tap works too: tap a material, then a square. */
    const FREE = { stick: "Stick", apple: "Apple" };
    const matPic = m => m === "stick" ? Pix.item("stick") : m === "apple" ? Pix.item("apple", "red") : Pix.ore(m);
    const matName = m => FREE[m] || G.dawncraft.ores.find(x => x.id === m)?.name || m;
    const PAT = it => { const base = (it.tier === "dawnium" && DAWNIUM_PAT[it.kind]) || RECIPE[it.kind] || RECIPE.helmet, [x, d] = Object.keys(it.cost);
      return [...base.join("")].map(ch => ch === "X" ? x : ch === "D" ? d : ch === "S" ? "stick" : ch === "A" ? "apple" : ""); };
    let bcells = Array(9).fill(""), pickMat = "", bookId = "", bookKey = "";
    const used = m => bcells.filter(c => c === m).length;
    const left = m => FREE[m] ? Infinity : (C.s.v2.craft.ores[m] || 0) - used(m);
    const made = () => DCR.items.find(it => PAT(it).every((m, i) => m === bcells[i])) || null;
    const bookList = h("div", { class: "bbook" }), bookInfo = h("div", { class: "binfo" }), tray = h("div", { class: "btray", role: "group", "aria-label": "Your materials" });
    const table = h("div", { class: "btable", role: "group", "aria-label": "Crafting table, 3 by 3" }), out = h("div", { class: "bout" });
    const cellEls = bcells.map((_, i) => h("button", { type: "button", class: "bcell", "data-i": String(i), "aria-label": `Square ${i + 1}` }));
    table.append(...cellEls);
    recipes.append(
      h("aside", { class: "bbookwrap" }, h("h3", { class: "fsec" }, "Recipe Book"), bookList, bookInfo),
      h("div", { class: "bmain" }, h("h3", { class: "fsec" }, "Crafting Table"),
        h("div", { class: "bwork" }, table, h("span", { class: "barrow", "aria-hidden": "true" }, "→"), out),
        h("div", { class: "brow" }, h("small", null, "Drag materials onto the table in a recipe's shape. Drag one off, or tap it, to take it back."),
          h("button", { type: "button", class: "small", onclick: () => { bcells = bcells.map(() => ""); Music.sfx("chip"); updBench(); } }, "Clear Table")),
        h("h3", { class: "fsec" }, "Your Materials"), tray));
    function put(i, m) {
      if (!m) return;
      if (left(m) < 1) return C.say(`You don't have any more ${matName(m)}`);
      bcells[i] = m; Music.sfx("chip");
    }
    function drag(e, m, from) {   // drag a material (from your materials, or from a square) with a mouse or a finger
      if (e.button > 0) return;
      e.preventDefault();
      const ghost = h("img", { class: "bghost", src: matPic(m), alt: "" }), x0 = e.clientX, y0 = e.clientY; let moved = false;
      const at = ev => { ghost.style.left = ev.clientX + "px"; ghost.style.top = ev.clientY + "px"; };
      const move = ev => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6 && !moved) { moved = true; document.body.append(ghost); } at(ev);
        cellEls.forEach(c => c.classList.toggle("over", moved && c === document.elementFromPoint(ev.clientX, ev.clientY)?.closest(".bcell"))); };
      const up = ev => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); ghost.remove(); cellEls.forEach(c => c.classList.remove("over"));
        if (!moved) { if (from != null) { bcells[from] = ""; Music.sfx("chip"); } else pickMat = pickMat === m ? "" : m; return updBench(); }   // (a tap)
        const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(".bcell"), to = el ? +el.dataset.i : -1;
        if (from != null) bcells[from] = "";
        if (to >= 0) put(to, m); else if (from != null) Music.sfx("chip");
        updBench(); };
      at(e); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    }
    cellEls.forEach((el, i) => {
      el.onpointerdown = e => { if (bcells[i]) drag(e, bcells[i], i); };
      el.onclick = e => { if (bcells[i] && e.detail !== 0) return;   // (mouse and finger: handled by the drag; this is a tap on an empty square, or the keyboard)
        if (bcells[i] && !pickMat) { bcells[i] = ""; Music.sfx("chip"); } else if (pickMat) put(i, pickMat); updBench(); };
    });
    function updBench() {
      const cr = C.s.v2.craft, it = made(), hint = bookId ? PAT(DCR.items.find(x => x.id === bookId)) : null;
      bcells = bcells.map(m => m && !FREE[m] && (cr.ores[m] || 0) < 1 ? "" : m);   // (ores you don't have anymore come off)
      cellEls.forEach((el, i) => { const m = bcells[i], k = [m, hint?.[i] || ""].join();
        if (el.dataset.k !== k) { el.dataset.k = k; el.classList.toggle("hint", !m && !!hint?.[i]); el.replaceChildren(m ? pixImg(matPic(m)) : hint?.[i] ? pixImg(matPic(hint[i])) : "");
          el.setAttribute("aria-label", `Square ${i + 1}: ${m ? matName(m) : hint?.[i] ? `empty (the recipe puts ${matName(hint[i])} here)` : "empty"}`); } });
      // what the table makes
      const stack = it && (it.kind === "apple" || it.kind === "cd"), got = it && !stack && C.hasItem(it.id), can = it && C.canCraft(it.id), why = !it ? "" : got ? "You already have it" : C.beingCrafted(it.id) && !stack ? "Already being crafted"
        : it.stage2 && !C.hogsStage() ? "After the Ender Dragdawn" : !C.tables().some(t => !t.job) ? "Every table is busy" : !can ? (it.kind === "apple" ? `You can carry ${it.most} at most` : it.kind === "cd" ? `You can hold ${it.most} at most` : "Can't craft it yet") : "";
      const ok = [it?.id, can, why].join();
      if (out.dataset.k !== ok) { out.dataset.k = ok;
        out.replaceChildren(it ? h("div", { class: "bres" }, pixImg(Pix.item(it.kind, it.tier)), h("b", null, plain(it.name)), h("small", null, plain(effect(it))), h("small", null, plain(`Takes ${clock(C.craftSecs(it))}`)),
          h("button", { type: "button", class: "main craftbtn", "aria-disabled": String(!can), onclick: () => {
            if (!C.craft(it.id)) return C.say(why || "You can't craft that right now");
            bcells = bcells.map(() => ""); Music.sfx("slot", 2); C.say(`Crafting ${stack ? "a" : "the"} ${it.name}`); craftKey = ""; save(); draw(); } }, can ? "Craft" : why))
          : h("div", { class: "bres empty" }, h("span", { class: "bq", "aria-hidden": "true" }, "?"), h("small", null, "Put materials in a recipe's shape"))); }
      // your materials: what's left after what's on the table
      const mats = [...C.oresNow().map(o => o.id), "stick", "apple"], tk = [mats.map(m => m + left(m)).join(), pickMat].join();
      if (tray.dataset.k !== tk) { tray.dataset.k = tk;
        tray.replaceChildren(...mats.map(m => h("button", { type: "button", class: "bmat" + (pickMat === m ? " on" : "") + (left(m) < 1 ? " out" : ""), "aria-pressed": String(pickMat === m), "aria-label": `${matName(m)}${FREE[m] ? "" : `, ${left(m)} left`}`,
          onpointerdown: e => { if (left(m) >= 1) drag(e, m, null); }, onclick: e => { if (e.detail === 0) { pickMat = pickMat === m ? "" : m; updBench(); } } },
          pixImg(matPic(m)), h("b", null, FREE[m] ? "∞" : fmt(left(m))), h("small", null, plain(matName(m)))))); }
      // the recipe book
      const need = C.stageCraft?.(), groups = [["Tools", ["pickaxe"]], ["Weapons", ["sword"]], ["Armor", ["helmet", "chestplate", "leggings", "boots"]], ["Food", ["apple"]], ...(C.hogsStage() ? [[G.compound.name, ["cd"]]] : [])];
      const bk = [bookId, need, DCR.items.map(x => (C.hasItem(x.id) ? 1 : 0) + (C.canCraft(x.id) ? 2 : 0)).join(""), C.hogsStage()].join("|");
      if (bookKey !== bk) { bookKey = bk;
        morph(bookList, groups.map(([title, kinds]) => h("section", { class: "bgroup", "data-k": title }, h("small", null, title),
          ...DCR.items.filter(x => kinds.includes(x.kind)).map(x => { const st = x.kind === "apple" || x.kind === "cd", have = !st && C.hasItem(x.id), later = x.stage2 && !C.hogsStage();
            return h("button", { type: "button", class: "brec" + (bookId === x.id ? " on" : "") + (have ? " got" : "") + (later ? " later" : ""), "aria-pressed": String(bookId === x.id), onclick: () => { bookId = bookId === x.id ? "" : x.id; updBench(); } },
              pixImg(Pix.item(x.kind, x.tier)), h("span", null, plain(x.name)), need === x.id && !have ? h("em", { class: "bneed" }, "Needed to Phase Up") : have ? h("em", null, "✓") : later ? h("em", null, "Later") : C.canCraft(x.id) ? h("em", { class: "bcan" }, "Can Craft") : ""); }))));
        const x = DCR.items.find(y => y.id === bookId);
        morph(bookInfo, x ? [h("b", null, plain(x.name)), h("small", null, plain(effect(x))), grid(x), h("span", { class: "costs" }, ...costChips(x)),
          h("small", null, plain(x.stage2 && !C.hogsStage() ? "Unlocks after the Ender Dragdawn" : "Its shape shows faintly on the table: drag your materials onto it."))] : [h("small", null, "Pick a recipe to see its shape.")]);
      }
    }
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
      updBench();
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
        morph(crewTop, [h("div", null, h("small", null, "Miners in the Dawn Mine"), h("b", null, `${fmt(m)} of ${fmt(cap)}`), m ? h("span", { class: "gsub minesplit" }, `${fmt(C.searchers())} Searching · ${fmt(C.diggers())} Digging`) : "", h("span", { class: "gsub" }, plain(all > C.shaftCap() ? `The Dawn Mine fits ${fmt(C.shaftCap())} (you have ${fmt(all)} collectors)` : `You have ${fmt(all)} collectors`))),
          h("div", null, h("small", null, `${G.compound.name} from the Rest`), h("b", { class: "blue" }, `${fmt(C.cdRate())} per Second`))]);
        setPlain(crewNote, !all ? `Make ${DCR.miner}s in the ${D.armyName} first (they're your collectors), then send them down here.` : !m ? "Send some miners down to start finding ores." : waiting >= DCR.waiting ? `The mine is full: dig out what's waiting so your miners can find more.` : "");
        drawCave();
        setPlain(caveNote, waiting ? "Click an ore to send your miners to dig it out" : digging && m ? "Your miners are digging…" : digging ? "Put miners in the Dawn Mine to keep digging" : m ? "Your miners are searching…" : "");
        const sm = C.searchers(), crewF = 1 - Math.exp(-sm / DCR.crew);
        morph(hunt, [...C.oresNow().map(o => h("div", { class: "huntrow" }, pixImg(Pix.block(o.id)), h("div", null, h("b", null, o.name), h("small", null, !m ? "No miners" : !sm ? plain("Everyone's digging") : plain(`About every ${every((o.every2 && C.hogsStage() ? o.every2 : o.every) / crewF / C.findTimes() / C.shaftLuck(o.id))}`))),
          h("span", { class: "bar" }, h("i", { style: `width:${Math.floor(cr.found[o.id] * 100)}%;background:${o.color}` }))))]);
        morph(hotbar, [...C.oresNow().map(o => h("span", { class: "slot" }, pixImg(Pix.ore(o.id)), h("b", null, fmt(cr.ores[o.id])), h("small", null, o.name))),
          h("button", { type: "button", class: "small gocraft", onclick: () => segBtns[1].click() }, pixImg(Pix.block("table")), "Crafting Table")]);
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
      morph(stats, [
        h("div", { class: "dvcum" }, h("small", null, "Cumulative Level"), h("b", null, cum.toLocaleString("en-US"))),
        h("div", { class: "dvgrid" },
          stat("Verses Completed", String(vn - 1), "green"), stat(`Verse ${vn} Progress`, progress + "%", "gold"),
          stat("Time Played", hours(C.s.stats.time)), stat("Dawns Earned All Time", fmt(C.s.stats.earned), "gold"),
          stat("Total Clicks", fmt(C.s.stats.clicks)), stat("Dawns Collected", `${mineGot} of ${mineAll.length}`, "purple"),
          stat("Phases Cleared", fmt(Math.max(0, phasesCleared)), "green wide"))]);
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
            h("b", null, started ? st.name : "???"), started ? h("span", { class: "dvsub" }, `${dawns.length} Dawn${dawns.length > 1 ? "s" : ""} · Boss: ${boss.soon ? "Coming Soon" : boss.got || boss.met ? boss.name : "???"}`) : h("span", { class: "dvsub" }),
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
      const v2 = G.verse2.parts.map(p => ({ st: p, dawns: V2S.slice(p.from, p.to + 1).map((_, i) => { const x = v2s(p.from + i); return { name: x.name, image: x.image, got: C.s.v2.stage >= p.from + i }; }),
        boss: p.boss === "egg" ? { name: EGG.name, image: EGG.image, got: C.s.v2.egg.won, met: C.hogsStage() } : p.boss === "dragon" ? { name: DRG.name, image: DRG.image, got: C.s.v2.craft.won, met: C.dragonAt() }
          : p.boss === "dawnos2" ? { name: G.dawnos2.name, image: G.dawnos2.image, got: !!C.s.v2.dn?.won, met: C.dnAt() }
          : { soon: true, name: "???", image: G.verse2.placeholder, got: false, met: false } }));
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
  // While you're pressing a button in a tab, the tab doesn't rebuild under your finger: a rebuild between pressing and
  // letting go used to swallow the click (so buying or claiming sometimes did nothing until you clicked again).
  let pressing = false, pressT = 0;
  addEventListener("pointerdown", e => { if (e.target.closest?.("#view")) { pressing = true; clearTimeout(pressT); pressT = setTimeout(() => { pressing = false; }, 1500); } }, true);
  // (let go right away, before the click runs, so what you bought or claimed shows the moment you click, even clicking fast)
  for (const ev of ["pointerup", "pointercancel"]) addEventListener(ev, () => { clearTimeout(pressT); pressing = false; }, true);
  /* THE TOP BAR follows the tab you're on: each mode tab shows its own numbers (the game's tabs show Compound D and David Dust) */
  const MODE_TABS = ["arcade", "store", "locker", "stocks", "event", "battle", "dev"];
  /* THE TAB BAR follows the mode you're in: the game's tabs (Click, Helpers...) in the game, and each mode's own sections in it
     (the Casino's Daily Wheel, Dawn Slots...; the Store's shops; the Locker's kinds). Modes with one page show their name. */
  const MODE_BAR = {};
  const MODE_TITLE = { arcade: "Dawn Casino", store: "Store", locker: "Locker", stocks: "Dawn Stock Exchange", event: "Event", battle: "Battle", dev: "Dev Panel", news: "News", dawnverse: "The Dawnverse", ranks: "Rankings" };
  let modeNavKey = "";
  function drawModeNav() {
    const hub = HUB.includes(tab) || tab === "battle", el = $("modeNav");
    $("nav").hidden = hub; el.hidden = !hub;
    if (!hub) { modeNavKey = ""; return; }
    const M = MODE_BAR[tab], items = M ? M.items() : [[tab, tab === "event" ? C.evOn()?.name || "Event" : MODE_TITLE[tab] || ""]], cur = M ? M.cur() : tab;
    const k = tab + "|" + cur + "|" + JSON.stringify(items);
    if (k === modeNavKey) return; modeNavKey = k;
    el.replaceChildren(h("button", { type: "button", class: "mnback", onclick: () => open(lastGameTab() || "click"), "aria-label": "Back to the game" }, "‹ Game"),
      ...items.map(([id, label, badge]) => h("button", { type: "button", "aria-pressed": String(id === cur), onclick: () => { M?.pick(id); modeNavKey = ""; drawModeNav(); } }, label, badge ? h("i", { class: "tbadge" }, String(badge)) : "")));
  }
  let modeKey = "";
  function drawModeChips() {
    const el = $("modeChips"), dust = () => ["dust", fmt(Math.floor(C.s.product)), D.dust.name];
    let chips = [];
    if (C.s.dawnos.won && tab === "arcade") { const cl = C.casinoLevel(); chips = [["tok", fmt(C.s.arcade.tokens), "Dawn Tokens"], dust(), ["lvl", String(cl.level), "Casino Level"]]; }
    else if (C.s.dawnos.won && tab === "store") chips = [["dawns", fmt(Math.floor(C.s.points)), G.currency], dust()];
    else if (C.s.dawnos.won && tab === "locker") chips = [["items", String(C.s.look.owned.filter(id => !COSMETICS.get(id)?.free).length), "Items Owned"], dust()];
    else if (C.s.dawnos.won && tab === "stocks") chips = [dust(), ["stock", fmt(Math.floor(Stocks.total?.() || 0)), "In Stocks"]];
    else if (C.s.dawnos.won && tab === "event") { const e = C.evOn?.(); chips = e?.pass ? [["lvl", String(C.passTier(e)), "Pass Tier"], ["xp", fmt(Math.floor(C.passXp(e))), "Event XP"]] : [dust()]; }
    else if (C.s.dawnos.won && tab === "battle") { const b = C.battleLevel?.() || { level: 1 }; chips = [["lvl", String(b.level), "Battle Level"], dust()]; }
    const k = tab + JSON.stringify(chips);
    if (k === modeKey) return; modeKey = k;
    el.replaceChildren(...chips.map(([cls, v, label]) => h("span", { class: "pill modechip mc-" + cls }, h("i", { class: "mcicon", "aria-hidden": "true" }), h("span", null, h("b", null, v), h("small", null, label)))));
  }
  // The Aura Farm tab only shows once Dawn is Dawnku, and opens when she passes her first aura.
  // the Stage Up button (the Dawnverse)
  $("stageUp").onclick = () => {
    if (C.dragonAt() && !C.s.v2.craft.won) return tryDragon();
    if (C.canFightEgg()) return startEgg();
    if (C.dnAt() && !C.s.v2.dn.won && C.heroed(C.s.v2.stage)) return open("scour");   // Dawnos: the pedestal is in Scour
    if (C.doomDue()) return goDoom();   // Dawnos is beaten: through the portal
    if (C.doomAt()) return open("scour");
    if (C.shaftNeed() > C.shaftLevel() && C.stagePart() >= 1) return open("mine");   // the mine needs upgrading first
    if (C.atGate()) return tryGate();
    const to = C.stageUp();
    if (!to) { const c = C.stageCost(); if (c.craft && !C.hasItem(c.craft) && C.stagePart() >= .99) { open("mine"); return C.say(`Craft the ${G.dawncraft.items.find(i => i.id === c.craft).name} at the Crafting Table to Phase Up`); }
      return C.say(`Phase Up needs ${fmt(c.dawns)} ${G.currency} and ${c.ores ? Object.entries(c.ores).map(([o, n]) => `${n} ${G.dawncraft.ores.find(x => x.id === o).name}`).join(", ").replace(/, ([^,]*)$/, " and $1") + " collected during this phase" : `${fmt(c.cd)} ${G.compound.name}`}${c.craft ? `, and the ${G.dawncraft.items.find(i => i.id === c.craft).name}` : ""}`); }
    Music.sfx("arrive"); save(); shown = -2; draw();
    C.say(`Dawn phased up to ${to}!`);
  };
  const opensAt = id => id === "army" ? G.army.level : id === "farm" ? C.farmOpenAt(0) : 0;
  const shows = id => id === "scour" ? C.scourOpen() : id === "mine" ? C.crafting() : id === "farm" ? ku() : id === "boosts" ? true : ["balls", "store", "locker"].includes(id) ? C.s.dawnos.won : true;   // after Dawnos (Boosts goes away: the Dawn Force has each Dawn's level)
  const roadOpen = () => ku() && C.s.level >= G.dawnos.start && !C.s.dawnos.won;   // the ROAD TO DAWNOS button, gone once she's beaten
  $("roadBtn").onclick = () => open("road");
  const nav = {}, locked = id => (C.s.dawnos.won ? C.s.best : C.s.level) < opensAt(id), tabName = id => id === "army" ? words().army : id === "scour" && C.doomOpen() ? G.dawncursion.tab : C.v2() && G.verse2Tabs[id] || C.s.dawnos.won && G.dawnverseTabs[id] || G.tabs[id];
  // the Store has its own button at the very top (after Dawnos), not a tab in the row
  // the Store and the Locker have their own buttons at the very top (after Dawnos)
  const goTo = id => {
    open(id);
    if (!matchMedia("(max-width: 760px)").matches) return;
    // phones: scroll so the page's title sits just under the top bar and the sticky tabs
    const y = $("view").getBoundingClientRect().top + scrollY - (document.querySelector(".top").offsetHeight + (document.querySelector(".tabsrow")?.offsetHeight || 0) + 20);
    window.__dcScrollUntil = performance.now() + 1200;   // (a scroll the game means to do: the keep-your-place guard lets it be)
    scrollTo({ top: y, behavior: "smooth" });
  };
  $("arcadeBtn").onclick = () => goTo("arcade");
  $("battleBtn").onclick = () => goTo("battle");
  $("stocksBtn").onclick = () => goTo("stocks");
  $("storeBtn").onclick = () => goTo("store");
  $("lockerBtn").onclick = () => goTo("locker");
  // each game tab: its icon, then its name
  const TAB_ICONS = {"scour": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"5\"/><path d=\"M12 12l6-6\"/><circle cx=\"16\" cy=\"9\" r=\"1.2\"/>", "mine": "<path d=\"M4 9c4-5 12-5 16 0\"/><path d=\"M12 6l-6 15\"/>","click": "<path d=\"M9 11V5a2 2 0 0 1 4 0v6m0-2a2 2 0 0 1 4 0v3m-8-1.5a2 2 0 0 0-4 0V14a7 7 0 0 0 14 0v-2\"/>", "helpers": "<circle cx=\"9\" cy=\"8\" r=\"3\"/><circle cx=\"17\" cy=\"9\" r=\"2.5\"/><path d=\"M3 19c0-3 3-5 6-5s6 2 6 5M15 15c3 0 6 1.5 6 4\"/>", "boosts": "<path d=\"M13 2 4 14h7l-1 8 9-12h-7z\"/>", "army": "<path d=\"M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z\"/>", "farm": "<path d=\"M12 1.8c1.6 2.6 5.8 4.8 5.8 10.2a5.8 5.8 0 0 1-11.6 0C6.2 6.6 10.4 4.4 12 1.8z\"/><path d=\"M12 5.2c.9 1.6 3.4 2.9 3.4 6.4\" opacity=\".55\"/><circle cx=\"12\" cy=\"11.3\" r=\"1.9\"/><path d=\"M8.9 17.4c.6-1.9 1.7-2.8 3.1-2.8s2.5.9 3.1 2.8\"/><path d=\"M4 21h16\" opacity=\".5\"/>", "balls": "<circle cx=\"12\" cy=\"12\" r=\"8\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 1v3M12 20v3\"/>"};
  for (const id of Object.keys(G.tabs)) {
    if (id === "store" || id === "locker") continue;
    nav[id] = h("button", { type: "button", onclick: () => locked(id) ? C.say(`The ${tabName(id)} opens at level ${opensAt(id)}`) : open(id) });
    nav[id].innerHTML = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TAB_ICONS[id] || TAB_ICONS.click}</svg><span></span>`;
    $("nav").append(nav[id]);
  }
  // the Hub screens fill the whole page (Dawn's card steps aside); GAME brings back the last game tab
  const HUB = ["event", "news", "store", "locker", "arcade", "battle", "stocks", "dawnverse", "ranks", "dev"];
  let lastGame = "click";
  $("gameBtn").onclick = () => open(HUB.includes(tab) ? lastGame : tab);
  $("dvBtn").onclick = () => open("dawnverse");
  $("evBtn").onclick = () => open("event");
  $("rankBtn").onclick = () => openMyProfile();
  $("newsBtn").onclick = () => goTo("news");
  $("devBtn").onclick = () => goTo("dev");
  const openTab = id => open(id), lastGameTab = () => lastGame;   // (for the leaderboard, further down)
  function open(id) {
    if (tab === "ranks" && id !== "ranks" && boardEl.open) boardEl.close();
    tab = id; window.__onGame = !HUB.includes(id) && id !== "scour";
    if (!HUB.includes(id)) lastGame = id;
    const verse = C.s.dawnos.won;
    let [els, fn] = id === "army" ? (verse ? forceView() : army()) : id === "farm" ? farmView() : id === "road" ? roadView() : id === "balls" ? (C.v2() ? chamberView() : verse ? compoundView() : roadView(true))
      : id === "scour" ? (C.doomOpen() ? dcView() : scourView()) : id === "event" ? eventView() : id === "news" ? newsView() : id === "dev" ? devView() : id === "store" ? storeView() : id === "locker" ? lockerView() : id === "arcade" ? Casino.view() : id === "battle" ? Battle.view() : id === "stocks" ? Stocks.view() : id === "dawnverse" ? dawnverseView() : id === "ranks" ? [[boardEl], () => {}] : id === "mine" ? mineView() : upgrades(id);
    viewVerse = verse + ":" + C.s.vn;
    // the plain upgrade tabs get their name on top, like every other tab
    window.__dcOpening = true; window.__dcOpens++;   // (a new screen: no keeping your place)
    try { $("view").replaceChildren(...els); $("view").scrollTop = 0; drawView = fn; draw(); } finally { window.__dcOpening = false; }
  }
  let viewVerse = "", holdDraw = false;
  function draw() {
    if (holdDraw) return;   // (a Verse-Up is playing: the game changes underneath once it can't be seen)
    if (tab && (tab === "army" || tab === "balls") && viewVerse !== C.s.dawnos.won + ":" + C.s.vn) return open(tab);   // Dawnos was just beaten: the tab changes
    const track = C.s.dawnos.won && COSMETICS.get(C.s.look.equip.music)?.song;   // the soundtrack from the store
    Music.set(C.fighting ? (foe || G.temu.name) : track || (C.crafting() ? DCR.name : ku() ? D.name : C.form().now.name));
    set($("points"), fmt(Math.floor(C.s.points)));
    // in Dawncraft: the ores you have, each in an oval of its own color, under your Dawns
    { const box = $("oreChips"), on = C.crafting() && (!C.scourOpen() || C.doomOpen()); box.hidden = !on;   // (Doomsdawn: the ores are back)   // (The Adawngers: the David Stones take their place)
      if (on) { const ores = C.s.v2.craft.ores, k = C.oresNow().map(o => ores[o.id]).join();
        if (box.dataset.k !== k) { box.dataset.k = k; box.replaceChildren(...C.oresNow().map(o => { const c = h("span", { class: "orechip", title: o.name, "aria-label": `${o.name}: ${fmt(ores[o.id])}` }, h("img", { class: "pix", src: Pix.ore(o.id), alt: "", draggable: "false" }), h("b", null, fmt(ores[o.id])));
          c.style.setProperty("--oc", o.color); c.style.setProperty("--od", o.dark); return c; })); } } }
    // The Adawngers: your David Stones under your Dawns (gray when found, in color once powered); tap to open Scour
    { const box = $("stoneChips"), on = C.scourOpen() && !C.doomOpen(); box.hidden = !on;
      if (on) { const k = G.dawnos.stones.map((_, i) => [C.stoneGot(i), C.stonePowered(i), Math.floor(C.stonePart(i) * 20)].join()).join("|");
        if (box.dataset.k !== k) { box.dataset.k = k; const n = G.dawnos.stones.filter((_, i) => C.stonePowered(i)).length;
          box.replaceChildren(...G.dawnos.stones.map((st, i) => h("button", { type: "button", class: "stonechip" + (C.stoneGot(i) ? " got" : "") + (C.stonePowered(i) ? " lit" : ""), title: C.stoneGot(i) ? `${st.name}${C.stonePowered(i) ? " (powered)" : ` (${Math.floor(C.stonePart(i) * 100)}% powered)`}` : "Not found yet",
            "aria-label": C.stoneGot(i) ? st.name : "A David Stone you haven't found", style: `--gc:${st.color}`, onclick: () => open(C.stoneGot(i) && !C.stonePowered(i) ? "balls" : "scour") }, gem(i))),
            h("span", { class: "stonecount" }, plain(`${n}/5`))); } } }
    set($("perClick"), `${fmt(C.rate.click)} per Click ·`);
    set($("perSec"), `${fmt(C.rate.sec)} per second`);
    $("productBox").hidden = !C.making() || C.s.dawnos.won;   // after Dawnos, David Dust is in the top bar
    $("dustChip").hidden = !C.s.dawnos.won;
    drawModeChips();
    // Compound D: under Dawns while it's the thing you're building up (after Dawnos, in Verse 1); in Verse 2 it's spent on phases and the Power Chamber, so it moves up top
    $("cdChip").hidden = true;   // (Compound D isn't in the top bar: it's only for the Power Chamber, so it's shown there, in the silo)
    if (MODE_TABS.includes(tab)) $("dustChip").hidden = true;
    if (C.s.dawnos.won && C.v2()) { setPlain($("cdAmt"), fmt(Math.floor(C.s.verse.cd))); $("cdChip").title = `${G.compound.name}: ${fmt(C.cdRate())} per second, XP x${C.xpTimes().toFixed(1)}`; }
    if (C.s.dawnos.won) { setPlain($("dustAmt"), fmt(Math.floor(C.s.product))); $("dustChip").title = `${D.dust.name}: ${fmt(C.productRate())} per second, for the Store`; }
    set($("product"), `${fmt(Math.floor(C.s.product))} ${words().product}`);
    const verse = C.s.dawnos.won;
    set($("productRate"), verse ? `${fmt(C.productRate())} per second, for the Store` : `${fmt(C.productRate())} per second, XP x${C.xpTimes().toFixed(1)}`);
    $("cdBox").hidden = !(verse && !C.v2());
    if (verse) { setPlain($("cd"), `${fmt(Math.floor(C.s.verse.cd))} ${G.compound.name}`); setPlain($("cdRate"), `${fmt(C.cdRate())} per second, XP x${C.xpTimes().toFixed(1)}`); }
    if (iconKu !== ku()) { iconKu = ku(); $("productIcon").replaceChildren(iconKu ? productIcon(["#ff9a2e", "#e06a00", "#ffd29a", "#fff0dc"]) : productIcon()); $("productBox").classList.toggle("dust", iconKu); }
    drawDawn();
    // THE TAB BAR, uncrowded: tabs come in groups (upgrades, your Dawns, Verse 2), and once there are lots of them, only the open tab
    // shows its name (the others are icons; their names show on hover and to screen readers)
    { const GRP = { click: 1, helpers: 1, boosts: 1, army: 2, farm: 2, balls: 3, mine: 3, scour: 3 }; let last = 0, n = 0;
      for (const id in nav) { const vis = shows(id); if (vis) n++; nav[id].classList.toggle("gstart", vis && last && GRP[id] !== last); if (vis) last = GRP[id] || last; nav[id].title = tabName(id); }
      $("nav").classList.toggle("compact", n > 5); }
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
    $("devBtn").hidden = !devOn(); $("devBtn").setAttribute("aria-pressed", tab === "dev");   // (the Dev Panel: only for the developer)
    if (tab === "dev" && !devOn()) open("click");
    for (const [b2, id] of [["arcadeBtn", "arcade"], ["battleBtn", "battle"], ["storeBtn", "store"], ["lockerBtn", "locker"], ["stocksBtn", "stocks"]]) { $(b2).hidden = !C.s.dawnos.won; $(b2).setAttribute("aria-pressed", tab === id); }
    { const n = C.s.dawnos.won ? Arcade.badge() + Casino.badge() : 0, b = $("arcadeBtn").querySelector(".abadge"); b.hidden = !n; if (b.textContent !== String(n)) b.textContent = n; }   // daily tokens and challenges waiting
    $("view").closest(".panel").classList.toggle("whole", HUB.includes(tab));   // Store, Locker, Arcade and The Dawnverse: the whole pane scrolls together
    document.body.classList.toggle("hub", HUB.includes(tab));
    $("gameBtn").classList.toggle("on", !HUB.includes(tab)); $("gameBtn").setAttribute("aria-pressed", !HUB.includes(tab));
    $("dvBtn").setAttribute("aria-pressed", tab === "dawnverse"); $("boardBtn").setAttribute("aria-pressed", tab === "ranks"); $("newsBtn").setAttribute("aria-pressed", tab === "news");
    if ((tab === "store" || tab === "locker" || tab === "arcade" || tab === "battle" || tab === "stocks") && !C.s.dawnos.won) return open("click");
    { const ev = C.evOn(), n = ev ? C.evReady(ev) : 0; $("evBtn").hidden = !ev; $("evBtn").setAttribute("aria-pressed", tab === "event"); if (ev) set($("evBtn").querySelector(".evname"), ev.name); $("evDot").hidden = !n; $("evDot").textContent = n || "";
      if (tab === "event" && !ev) return open("click"); }
    $("roadBtn").hidden = !roadOpen(); $("roadBtn").setAttribute("aria-pressed", tab === "road");
    if (tab === "road" && !roadOpen()) return open("click");
    drawModeNav();
    const count = Object.values(nav).filter(b => !b.hidden).length;
    $("nav").style.setProperty("--tabs", count); $("nav").classList.toggle("many", count > 5);
    document.body.classList.toggle("dawnku", ku());   // collectors turn orange like David Dust
    drawDawnos(); if (!pressing) drawView(); drawTemu(); if (!C.afkOn()) { checkPeace(); checkDawnos(); dawnos2Intro(); } drawAfk();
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
    tableLook: () => ({ deck: C.s.look.equip.deck || "deck-classic", felt: C.s.look.equip.felt || "felt-classic" }),   // (your cards, and the felt when you're the host)
    stat: (k, n) => Arcade.stat(k, n),   // (Casino challenges)
    ready: () => lbOn && C.s.dawnos.won, dust: () => C.s.product,
    take: n => { if (!(n > 0) || C.s.product < n) return false; C.s.product -= n; save(); draw(); Devices.used(); return true; },
    give: n => { if (n > 0) { C.s.product += n; save(); draw(); Devices.used(); } },
  });
  // the Dawn Stock Exchange (stocks.js): Dawn stocks bought and sold with David Dust
  Stocks.init({ C, save, draw: () => draw(), say: t => C.say(t), sfx: n => Music.sfx(n) });
  // the Arcade (arcade.js): Dawn Tokens, the daily login popup and the challenges
  Arcade.init({
    C, save, draw: () => draw(), say: t => C.say(t), sfx: n => Music.sfx(n), itemArt, lookChanged, openTab: () => goTo("arcade"),
    achieve: (name, go) => achieve({ kind: "arcade", title: "Casino · Challenge Complete", name, sub: "Claim it in Challenges", go }),
    busy: () => document.hidden || !!document.querySelector("dialog[open]") || !$("cine").hidden || !$("arena").hidden || C.fighting || document.body.classList.contains("pokeropen") || document.body.classList.contains("battling") || Dust.active || !!$("gauntletfx"),
  });
  // the Casino tab (casino.js): the Daily Wheel, Dawn Slots, the Arcade and the card tables
  Casino.init({ C, save, draw: () => draw(), say: t => C.say(t), sfx: n => Music.sfx(n), itemArt, popup: (t, x, rows) => popup(t, rows ? earnedBox(x, rows) : x, [["Nice!", null, true]]), openLocker: () => goTo("locker") });
  // Battle (battle.js): Dawn Wars, against other players and bot Dawns, on the Pi
  Battle.init({ C, save, draw: () => draw(), say: t => C.say(t), sfx: n => Music.sfx(n), online: () => !!(lbOn && me.token && me.name), bosses: BOSSES, refight,
    myPic: () => C.displayDawn()?.image || "",
    call: async (path, body) => { const r = await fetch(LB.url + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: me.token, ...body }) });
      const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "The battle can't be reached right now"); return d; } });
  MODE_BAR.battle = { items: () => Battle.sections(), cur: () => Battle.pane(), pick: id => { Battle.show(id); drawView(); } };
  MODE_BAR.arcade = { items: () => Casino.sections(), cur: () => Casino.pane(), pick: id => { Casino.show(id); drawView(); } };
  let board = { players: [], total: 0 }, lvBoard = { players: [], total: 0 }, lbBy = "dawns", myLRank = null, lbState = "loading", myRank = null, lastSent = "", flagTold = false, editing = false, problem = "", lbTimer = 0;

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
      if (r.ok) { lastSent = key; myRank = d.rank; myLRank = d.lrank || myLRank; drawBoardBtn();
        if (d.flagged && !flagTold) { flagTold = true; popup("Hidden From the Leaderboard", "Your score was caught going up in a way the game doesn't allow (a cheat or an edited save), so it's hidden from the leaderboard. If you think that's a mistake, tell the developer.", [["OK", null, true]]); } }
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
  let news = [], newsHidden = [], newsAt = 0, newsDraw = null, newsPinned = null, newsPics = {};
  const NEWSKEY = "dawn-clicker-news-seen", isDev = () => !!me.name && me.name.trim().toLowerCase() === "cade";
  // (an update note's key is its date; the developer can hide one, which the Pi remembers for everyone)
  // (an update's own post has no date shown: the newest one stays at the top, above the latest post, until the next update)
  // newest first, by when a post showed up (not the date written on it): a built-in post (an update's) counts from when this
  // game first had it, so a new update's post goes on top even if the developer posted something after its date
  const FIRSTKEY = NEWSKEY + "-first";
  function postedAt(n) {
    let first = {}; try { first = JSON.parse(localStorage.getItem(FIRSTKEY) || "{}") || {}; } catch { /* private */ }
    if (first[n.key] == null) {
      let seen = 0; try { seen = +localStorage.getItem(NEWSKEY) || 0; } catch { /* private */ }
      const back = Object.keys(first).length > 0 || seen > 0;   // (someone who's played before: a post new to them is new now)
      first[n.key] = back && n.t > seen ? Math.floor(Date.now() / 1000) : n.t;
      try { localStorage.setItem(FIRSTKEY, JSON.stringify(first)); } catch { /* private */ }
    }
    return Math.max(n.t, first[n.key]);
  }
  const allNews = () => {
    const built = (G.news || []).filter(n => !newsHidden.includes(n.t)).map(n => { const m = { ...n, key: n.t, t: Date.parse(n.t) / 1000, notes: typeof n.link === "string" }; m.at = postedAt(m); return m; });
    return [...built, ...news.map(n => ({ ...n, live: true, at: n.t }))].sort((a, b) => b.at - a.at || b.t - a.t);
  };
  function newsDot() {
    let seen = 0; try { seen = +localStorage.getItem(NEWSKEY) || 0; } catch { /* private */ }
    const newest = Math.max(0, ...allNews().map(n => n.at)); $("newsBtn").querySelector(".newsdot").hidden = !newest || newest <= seen || tab === "news";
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
        news = d.news; newsHidden = Array.isArray(d.hidden) ? d.hidden : []; newsPinned = d.pinned || null; newsPics = d.pics && typeof d.pics === "object" ? d.pics : {}; C.live = d.live && typeof d.live === "object" ? d.live : {}; newsAt = Date.now(); drawPin(); drawLive();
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
  // THE PINNED POST: the developer can stick one post to everyone's top bar (and take it off again)
  const pinnedPost = () => !newsPinned ? null : newsPinned.id != null ? allNews().find(n => n.live && n.id === newsPinned.id) : allNews().find(n => !n.live && n.key === newsPinned.key);
  function drawPin() {
    const b = $("newsPin"), n = pinnedPost();
    b.hidden = !n; if (!n) return;
    const k = (n.id || n.key) + n.title; if (b.dataset.k === k) return; b.dataset.k = k;
    b.replaceChildren(h("span", { class: "nfbadge " + String(n.tag || "News").toLowerCase() }, String(n.tag || "News").toUpperCase()), h("b", { class: "nftitle" }, raw(n.title)));
    b.title = n.title; b.onclick = () => goTo("news");
  }
  async function newsSend(path, body) {
    try {
      const r = await fetch(LB.url + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: me.token, ...body }) });
      const d = await r.json(); if (!r.ok) return C.say(d.error || "That didn't work");
      news = d.news || news; if (Array.isArray(d.hidden)) newsHidden = d.hidden; if ("pinned" in d) newsPinned = d.pinned || null; if (d.pics && typeof d.pics === "object") newsPics = d.pics; if (d.warn) C.say(d.warn); drawPin(); newsDraw && newsDraw(); newsDot(); return true;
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
  let newsPane = "all", newsKind = "all", newsSel = null;
  const NOTE_ART = { "notes/the-adawngers.html": "notes/img/adawngers-hero.webp", "notes/the-dawnhogs-update.html": "notes/img/dawnhogs-hero.webp", "notes/further-into-the-dawnverse.html": "notes/img/ar-table.webp" };
  const noteLink = n => typeof n.link === "string" && /^notes\/[\w-]+\.html$/.test(n.link) ? n.link : "";
  const newsKey = n => String(n.live ? "id:" + n.id : "key:" + n.key);
  // a post's picture: the one the developer gave it, the update's own art, or one picked to fit what it's about
  const SITU = [["battle", /\b(battle|dawn wars|bros|fight|brawl)\b/i], ["casino", /\b(casino|slots?|wheel|arcade|tokens?|jackpot)\b/i], ["cards", /\b(poker|black ?jack|cards?|table|deck|felt)\b/i],
    ["mine", /\b(mine|mining|ores?|dig|pickaxe|crafting)\b/i], ["shop", /\b(shop|store|sale|coupons?|items?|cosmetics?|deal|discount)\b/i], ["ranks", /\b(leaderboard|ranks?|badges?|level|top \d+|winners?)\b/i],
    ["server", /\b(server|maintenance|offline|down|restart|outage|downtime)\b/i], ["dawnverse", /\b(dawnverse|verse|stage|phase|boss)\b/i], ["event", /\b(event|party|celebrat\w*|new dawnyear|holiday|boost|gift)\b/i], ["fix", /\b(fix(ed|es)?|bugs?|glitch|issue|patch)\b/i]];
  const TAGPIC = { Update: "update", News: "news", Event: "event", Fix: "fix" };
  function newsPic(n) {
    const own = newsPics[newsKey(n)];
    if (own && /^[0-9a-f]{16}\.(webp|jpg|png)$/.test(own)) return { src: LB.url + "/news/img/" + own, own: true };
    if (typeof n.img === "string" && /^(images|notes)\/[\w\/.-]+$/.test(n.img)) return { src: n.img };
    if (NOTE_ART[noteLink(n)]) return { src: NOTE_ART[noteLink(n)] };
    const hit = SITU.find(([, re]) => re.test(n.title)) || SITU.find(([, re]) => re.test(n.title + " " + n.text));
    return { src: `images/news/${hit ? hit[0] : TAGPIC[n.tag] || "news"}.svg` };
  }
  const picImg = (n, cls) => h("img", { class: cls, src: newsPic(n).src, alt: "", loading: "lazy", onerror: e => { e.target.onerror = null; e.target.src = `images/news/${TAGPIC[n.tag] || "news"}.svg`; } });
  const newsDate = n => new Date(n.t * 1000).toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" });
  function newsView() {
    const wrap = h("div", { class: "nw" });
    const KINDS = [["all", "All"], ["Update", "Updates"], ["News", "News"], ["Event", "Events"], ["Fix", "Fixes"]];
    let key = "", track = null;
    MODE_BAR.news = { items: () => [["all", "All News"], ["notes", "Update Notes"]], cur: () => newsPane, pick: id => { newsPane = id; key = ""; paint(); } };
    // THE READER: the post you picked on the wheel, in full
    function reader(n) {
      const link = noteLink(n), pinned = !!newsPinned && (n.live ? newsPinned.id === n.id : newsPinned.key === n.key);
      return h("article", { class: "nw-reader k-" + String(n.tag || "News").toLowerCase() }, h("div", { class: "nw-rpic" }, picImg(n)),
        h("div", { class: "nw-rmain" }, h("div", { class: "nw-top" }, h("span", { class: "nw-kind" }, n.tag), h("small", null, plain(newsDate(n))), pinned ? h("span", { class: "nw-pinned" }, "On the Top Bar") : ""),
          h("h3", null, raw(n.title)), h("p", { class: "nw-text" }, document.createTextNode(n.text)),
          link ? h("a", { class: "nw-read", href: link, target: "_blank", rel: "noopener" }, n.linkText || "Read More") : ""));
    }
    function paint() {
      const all = allNews(), k = [newsPane, newsKind, newsSel, all.map(newsKey).join(), JSON.stringify(newsPinned), JSON.stringify(newsPics)].join("|");
      if (k === key) return; key = k;
      const head = h("header", { class: "nw-head" }, h("div", null, h("h2", null, newsPane === "notes" ? "Update Notes" : "News"),
        h("p", null, plain(newsPane === "notes" ? "The full notes for every update, newest first." : "Updates and news from the developer."))));
      if (newsPane === "notes") {
        const notes = all.filter(n => !n.live && noteLink(n));
        wrap.replaceChildren(head, h("div", { class: "nw-notes" }, ...notes.map((n, i) => h("a", { class: "nw-note", href: n.link, target: "_blank", rel: "noopener" },
          h("span", { class: "nw-thumb" }, picImg(n)),
          h("span", { class: "nw-ntext" }, h("small", null, plain((i ? "" : "Latest · ") + newsDate(n))), h("b", null, raw(n.title)), h("span", null, document.createTextNode(n.text))), h("em", null, "Read")))));
        return;
      }
      const recent = all.slice(0, 10), list = newsKind === "all" ? recent : recent.filter(n => n.tag === newsKind);   // (only the newest 10 posts: older ones go away by themselves)
      head.append(h("div", { class: "nw-kinds", role: "group", "aria-label": "Show" }, ...KINDS.filter(([id]) => id === "all" || recent.some(n => n.tag === id)).map(([id, t]) =>
        h("button", { type: "button", "aria-pressed": String(newsKind === id), onclick: () => { newsKind = id; newsSel = null; paint(); } }, t))));
      if (!list.length) { wrap.replaceChildren(head, h("p", { class: "nw-empty" }, plain("Nothing here yet."))); return; }
      const sel = list.find(n => newsKey(n) === newsSel) || list[0];
      const left = track ? track.scrollLeft : 0;
      // THE WHEEL: every post as a small card, side to side (scroll it, swipe it, or use the arrows)
      track = h("div", { class: "nw-track", tabindex: "0", "aria-label": "News posts" }, ...list.map((n, i) => h("button", { type: "button", class: "nw-card k-" + String(n.tag || "News").toLowerCase() + (n === sel ? " on" : ""), "aria-pressed": String(n === sel),
        onclick: () => { newsSel = newsKey(n); paint(); } },
        h("span", { class: "nw-cpic" }, picImg(n), h("span", { class: "nw-kind" }, n.tag), i === 0 && newsKind === "all" ? h("span", { class: "nw-new" }, "New") : ""),
        h("span", { class: "nw-cbody" }, h("small", null, plain(newsDate(n))), h("b", null, raw(n.title)), h("span", null, document.createTextNode(n.text))))));
      track.addEventListener("wheel", e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && track.scrollWidth > track.clientWidth) { e.preventDefault(); track.scrollBy({ left: e.deltaY * 1.4, behavior: "smooth" }); } }, { passive: false });
      const step = d => track.scrollBy({ left: d * Math.max(260, track.clientWidth * .8), behavior: "smooth" });
      const dots = h("div", { class: "nw-dots" }, ...list.map(n => h("i", { class: n === sel ? "on" : "" })));
      wrap.replaceChildren(head, h("div", { class: "nw-wheel" }, h("button", { type: "button", class: "nw-arrow prev", "aria-label": "Back", onclick: () => step(-1) }, "‹"), track,
        h("button", { type: "button", class: "nw-arrow next", "aria-label": "More", onclick: () => step(1) }, "›")), dots, reader(sel));
      track.scrollLeft = left;
      try { localStorage.setItem(NEWSKEY, String(Math.max(...all.map(n => n.at), 0))); } catch { /* private */ }
      newsDot();
    }
    newsDraw = () => { if (wrap.isConnected) paint(); };
    if (Date.now() - newsAt > 10000) loadNews();
    const fast = setInterval(() => { if (!wrap.isConnected) return clearInterval(fast); loadNews(); }, 15000);   // while the News is open, new posts show up within 15 seconds
    return [[wrap], paint];
  }

  /* ---------- THE DEV PANEL: just for the developer (Cade). Post to the News, choose the top bar, run sales and boosts for everyone,
     send gifts to one player or everyone, and look players up. Everyone else never sees this tab. ---------- */
  let devPane = "home", devData = null, devGiftTo = "", devGiftItem = "", devCaught = false;
  async function devCall(path, body = {}) {
    try {
      const r = await fetch(LB.url + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: me.token, ...body }) });
      const d = await r.json(); if (!r.ok) { C.say(d.error || "That didn't work"); return null; }
      if (d.live) { C.live = d.live; drawLive(); }
      return d;
    } catch { C.say("The Pi can't be reached right now"); return null; }
  }
  const devOn = () => isDev() && lbOn && !!me.token;
  function choosePic(then) {   // a picture from your computer, made smaller here before it goes to the Pi
    const inp = h("input", { type: "file", accept: "image/png,image/jpeg,image/webp,image/gif" });
    inp.onchange = () => { const f = inp.files[0]; if (!f) return; const im = new Image(); im.onload = () => {
      const k = Math.min(1, 1400 / im.width, 900 / im.height), cv = h("canvas", { width: Math.round(im.width * k), height: Math.round(im.height * k) });
      cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(im.src);
      let q = .86, url = cv.toDataURL("image/webp", q); while (url.length > 560000 && q > .4) { q -= .12; url = cv.toDataURL("image/webp", q); }
      if (!url.startsWith("data:image/webp")) url = cv.toDataURL("image/jpeg", .82);
      then(url); }; im.onerror = () => C.say("That picture didn't work"); im.src = URL.createObjectURL(f); };
    inp.click();
  }
  const dvAgo = t => { const d = Date.now() / 1000 - t; return d < 90 ? "just now" : d < 3600 ? `${Math.round(d / 60)}m ago` : d < 86400 ? `${Math.round(d / 3600)}h ago` : `${Math.round(d / 86400)}d ago`; };
  const dvLeft = t => { const d = Math.max(0, t - Date.now() / 1000); return d >= 86400 ? `${Math.floor(d / 86400)}d ${Math.floor(d % 86400 / 3600)}h` : `${Math.floor(d / 3600)}h ${Math.floor(d % 3600 / 60)}m`; };
  function devView() {
    const wrap = h("div", { class: "dv" });
    let key = "";
    MODE_BAR.dev = { items: () => [["home", "Overview"], ["news", "News"], ["gifts", "Gifts"], ["items", "Your Items"], ["sales", "Sales and Boosts"], ["players", "Players"]], cur: () => devPane, pick: id => { devPane = id; key = ""; paint(); } };
    const refresh = async () => { const d = await devCall("/dev/state"); if (d) { devData = d; key = ""; paint(); } };
    const sec = (t, sub, ...kids) => h("section", { class: "dv-sec" }, h("div", { class: "dv-sh" }, h("h3", null, t), sub ? h("small", null, plain(sub)) : ""), ...kids);
    const field = (label, el, hint) => h("label", { class: "dv-field" }, h("span", null, label), el, hint ? h("small", null, plain(hint)) : "");
    const num = (v, min, max, stepv = 1) => h("input", { type: "number", value: String(v), min: String(min), max: String(max), step: String(stepv) });
    function home() {
      const st = devData?.stats || {}, lv = C.live || {};
      return [h("div", { class: "dv-stats" }, ...[["Players", st.players], ["Online Now", st.online], ["Played Today", st.today], ["New Today", st.new], ["Chat Messages Today", st.chat]].map(([t, v]) =>
          h("div", null, h("b", null, v == null ? "…" : fmt(v)), h("small", null, t)))),
        sec("Running Now", "What everyone has right now",
          h("div", { class: "dv-live" },
            h("div", { class: "dv-lc" + (lv.boost ? " on" : "") }, h("small", null, "Boost"), h("b", null, lv.boost ? plain(`${lv.boost.times}x ${lv.boost.label}`) : "None"), lv.boost ? h("span", null, plain(`${dvLeft(lv.boost.until)} left`)) : ""),
            h("div", { class: "dv-lc" + (lv.sale ? " on" : "") }, h("small", null, "Sale"), h("b", null, lv.sale ? plain(`${lv.sale.label}: ${lv.sale.shop}% / ${lv.sale.david}% off`) : "None"), lv.sale ? h("span", null, plain(`${dvLeft(lv.sale.until)} left`)) : ""),
            h("div", { class: "dv-lc" + (pinnedPost() ? " on" : "") }, h("small", null, "Top Bar"), h("b", null, pinnedPost() ? raw(pinnedPost().title) : "Nothing"), ""),
            h("div", { class: "dv-lc" }, h("small", null, "Gifts Waiting"), h("b", null, String((devData?.gifts || []).filter(g => g.until > Date.now() / 1000).length)), ""))),
        sec("Quick Actions", "", h("div", { class: "dv-quick" },
          h("button", { type: "button", onclick: () => { devPane = "news"; key = ""; paint(); } }, "Write a Post"),
          h("button", { type: "button", onclick: () => { devPane = "gifts"; devGiftTo = "*"; key = ""; paint(); } }, "Gift Everyone"),
          h("button", { type: "button", onclick: () => { devPane = "sales"; key = ""; paint(); } }, "Start a Sale or Boost"),
          h("button", { type: "button", onclick: refresh }, "Refresh")))];
    }
    function newsPane() {
      let tag = "News", pic = null;
      const title = h("input", { type: "text", maxlength: 80, placeholder: "Title" }), text = h("textarea", { maxlength: 1500, rows: 5, placeholder: "What's new?" });
      const tags = ["News", "Update", "Event", "Fix"].map(t2 => h("button", { type: "button", class: "dv-chip", "aria-pressed": String(t2 === tag), onclick: () => { tag = t2; tags.forEach(b => b.setAttribute("aria-pressed", String(b.textContent === tag))); } }, t2));
      const prev = h("span", { class: "dv-prev" });
      const showPic = () => prev.replaceChildren(...(pic ? [h("img", { src: pic, alt: "" }), h("button", { type: "button", class: "small", onclick: () => { pic = null; showPic(); } }, "Remove")] : [h("small", null, plain("No picture: one that fits the post is picked for you"))]));
      showPic();
      const post = h("button", { type: "submit", class: "main" }, "Post to Everyone");
      const form = h("form", { class: "dv-form", onsubmit: async e => {
        e.preventDefault(); if (!title.value.trim() || !text.value.trim()) return C.say("A post needs a title and some text");
        post.disabled = true;
        if (await newsSend("/news", { tag, title: title.value, text: text.value, ...(pic ? { img: pic } : {}) })) {
          C.say("Posted! Everyone sees it now"); const mine = news[0];
          if (mine) { try { const sh = JSON.parse(localStorage.getItem(NEWSKEY + "-shown") || "[]"); localStorage.setItem(NEWSKEY + "-shown", JSON.stringify([...sh, mine.id].slice(-50))); } catch { /* private */ } newsWhenSeen(mine); }
          title.value = text.value = ""; pic = null; showPic(); key = ""; paint();
        }
        post.disabled = false;
      } }, h("div", { class: "dv-chips" }, tags), title, text, h("div", { class: "dv-row" }, prev, h("button", { type: "button", onclick: () => choosePic(u => { pic = u; showPic(); }) }, "Add a Picture")),
        h("div", { class: "dv-row" }, h("small", null, plain("Only the newest 10 posts are kept: older ones delete themselves.")), post));
      const all = allNews().slice(0, 10), cur = pinnedPost();
      const rows = all.map(n => { const pinned = !!newsPinned && (n.live ? newsPinned.id === n.id : newsPinned.key === n.key), p2 = newsPic(n), at = n.live ? { id: n.id } : { key: n.key };
        return h("div", { class: "dv-post" }, picImg(n, "dv-pthumb"), h("div", null, h("small", null, plain(`${n.tag} · ${newsDate(n)}`)), h("b", null, raw(n.title)), pinned ? h("span", { class: "dv-badge" }, "On the Top Bar") : ""),
          h("div", { class: "dv-acts" },
            h("button", { type: "button", class: "small", onclick: () => choosePic(async u => { if (await newsSend("/news/pic", { ...at, img: u })) { C.say("Picture changed for everyone"); key = ""; paint(); } }) }, "Change Picture"),
            p2.own ? h("button", { type: "button", class: "small", onclick: async () => { if (await newsSend("/news/pic", { ...at, img: null })) { key = ""; paint(); } } }, "Usual Picture") : "",
            h("button", { type: "button", class: "small" + (pinned ? "" : " main"), onclick: async () => { if (await newsSend("/news/pin", pinned ? {} : at)) { C.say(pinned ? "Taken off the top bar" : `"${n.title}" is on everyone's top bar`); key = ""; paint(); } } }, pinned ? "Remove From Top Bar" : "Stick to Top Bar"),
            h("button", { type: "button", class: "small danger", onclick: async () => { if (confirm(`Delete "${n.title}" for everyone?`) && await newsSend("/news/delete", at)) { C.say("Deleted for everyone"); key = ""; paint(); } } }, "Delete"))); });
      return [sec("New Post", "Shows up in everyone's News right away", form),
        sec("Posts", cur ? `On everyone's top bar: "${cur.title}"` : "Nothing is on the top bar", h("div", { class: "dv-posts" }, ...rows))];
    }
    function giftsPane() {
      const to = h("input", { type: "text", maxlength: 30, placeholder: "Pick or type a player", value: devGiftTo === "*" ? "" : devGiftTo, role: "combobox", "aria-expanded": "false", "aria-autocomplete": "list", autocomplete: "off" });
      // THE PLAYER PICKER: a dropdown of players; typing a name narrows it down (arrow keys and Enter work too)
      const drop = h("ul", { class: "dv-drop", role: "listbox", hidden: true }), arrow = h("button", { type: "button", class: "dv-droparrow", "aria-label": "Show players", tabindex: "-1" }, "▾");
      const combo = h("div", { class: "dv-combo" }, to, arrow, drop);
      let opts = [], hi = -1, qT = 0, qN = 0;
      const shut = () => { drop.hidden = true; to.setAttribute("aria-expanded", "false"); hi = -1; };
      const pickP = n => { to.value = n; shut(); to.focus(); };
      const paintDrop = () => { drop.replaceChildren(...(opts.length ? opts.slice(0, 60).map((p2, i) => h("li", { role: "option", class: i === hi ? "on" : "", "aria-selected": String(i === hi), onmousedown: e => { e.preventDefault(); pickP(p2.name); } },
          h("b", null, raw(p2.name)), h("small", null, plain(`Lv ${Number(p2.level || 0).toLocaleString("en-US")}${p2.verse > 1 ? ` · Verse ${p2.verse}` : ""}${p2.flagged ? " · hidden" : ""}`)))) : [h("li", { class: "dv-dropnone" }, plain(to.value.trim() ? "No players by that name" : "No players yet"))]));
        drop.hidden = false; to.setAttribute("aria-expanded", "true"); drop.querySelector("li.on")?.scrollIntoView({ block: "nearest" }); };
      const look = () => { clearTimeout(qT); qT = setTimeout(async () => { const n = ++qN, d = await devCall("/dev/players", { q: to.value.trim() }); if (n !== qN || document.activeElement !== to && drop.hidden) return; opts = (d?.players || []).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })); hi = -1; paintDrop(); }, 180); };
      to.addEventListener("focus", look); to.addEventListener("input", look); to.addEventListener("blur", () => setTimeout(shut, 120));
      to.addEventListener("keydown", e => { if (drop.hidden && (e.key === "ArrowDown" || e.key === "ArrowUp")) { look(); return; }
        if (e.key === "ArrowDown") { e.preventDefault(); hi = Math.min(opts.length - 1, hi + 1); paintDrop(); } else if (e.key === "ArrowUp") { e.preventDefault(); hi = Math.max(0, hi - 1); paintDrop(); }
        else if (e.key === "Enter" && !drop.hidden && hi >= 0) { e.preventDefault(); pickP(opts[hi].name); } else if (e.key === "Escape") shut(); });
      arrow.onclick = () => { if (drop.hidden) { to.focus(); look(); } else shut(); };
      let every = devGiftTo === "*";
      const who = ["One Player", "Everyone"].map((t, i) => h("button", { type: "button", class: "dv-chip", "aria-pressed": String(!!i === every), onclick: () => { every = !!i; who.forEach((b, j) => b.setAttribute("aria-pressed", String(!!j === every))); to.disabled = every; } }, t));
      to.disabled = every;
      const dawns = num(0, 0, 1440), dust = num(0, 0, 1440), tokens = num(0, 0, 500), days = num(7, 1, 60), note = h("input", { type: "text", maxlength: 200, placeholder: "A message with the gift (optional)" });
      const items = COSMETICS.list.filter(c => !c.free && !c.earn && !c.custom).sort((a, b) => (a.kind + a.name).localeCompare(b.kind + b.name));
      const mine = [...COSMETICS.list.filter(c => c.custom).map(c => [c.id, `Banner: ${c.name}`]), ...G.mydawns.dawns.filter(d => d.gift && !d.mined).map(d => [d.id, `Gift Dawn: ${d.name}`]), ...G.badges.filter(b => b.gift).map(b => [b.id, `Badge: ${b.name}`])];
      const item = h("select", null, h("option", { value: "" }, "No item"),
        mine.length ? h("optgroup", { label: "Your Own Items, Gift Dawns and Badges" }, ...mine.map(([id, t]) => h("option", { value: id, selected: id === devGiftItem || null }, plain(t)))) : "",
        h("optgroup", { label: "From the Store" }, ...items.map(c => h("option", { value: c.id }, plain(`${KIND1[c.kind] || c.kind}: ${c.name}`)))));
      devGiftItem = "";
      const send = h("button", { type: "submit", class: "main" }, "Send Gift");
      const form = h("form", { class: "dv-form", onsubmit: async e => {
        e.preventDefault(); const target = every ? "*" : to.value.trim(); if (!target) return C.say("Who is it for?");
        if (every && !confirm("Send this gift to every player?")) return;
        send.disabled = true;
        const d = await devCall("/dev/gift", { to: target, dawns: +dawns.value, dust: +dust.value, tokens: +tokens.value, item: item.value, note: note.value, days: +days.value });
        send.disabled = false;
        if (d) { C.say(every ? "Sent to everyone! They'll get it next time they play" : `Sent to ${target}!`); devGiftTo = ""; refresh(); }
      } }, h("div", { class: "dv-chips" }, who), field("Player", combo),
        h("div", { class: "dv-grid" }, field("Dawns", dawns, "Minutes of their own Dawns"), field("David Dust", dust, "Minutes of their own David Dust"), field("Dawn Tokens", tokens), field("Lasts (Days)", days, "Unopened gifts go away after this")),
        field("Item", item, "Only if they don't have it yet"), field("Message", note), h("div", { class: "dv-row end" }, send));
      const list = (devData?.gifts || []).map(g => { const w = g.what, bits = [w.dawns && `${w.dawns}m of Dawns`, w.dust && `${w.dust}m of David Dust`, w.tokens && `${w.tokens} Dawn Tokens`, w.item && (COSMETICS.get(w.item)?.name || w.item)].filter(Boolean).join(", ");
        return h("div", { class: "dv-post" }, h("div", null, h("small", null, plain(`${g.to === "*" ? "Everyone" : g.to} · ${dvAgo(g.made)}${g.until < Date.now() / 1000 ? " · ended" : ""}`)), h("b", null, plain(bits)), g.note ? h("span", { class: "dv-note" }, plain(g.note)) : ""),
          h("div", { class: "dv-acts" }, h("span", { class: "dv-badge" }, plain(`Opened ${g.claims}`)), h("button", { type: "button", class: "small danger", onclick: async () => { if (confirm("Take this gift back? Anyone who hasn't opened it won't get it.") && await devCall("/dev/gift/delete", { id: g.id })) refresh(); } }, "Take Back"))); });
      return [sec("Send a Gift", "Amounts in minutes are of each player's own earnings, so they're worth the same to everyone", form),
        sec("Sent Gifts", "", list.length ? h("div", { class: "dv-posts" }, ...list) : h("p", { class: "dv-empty" }, plain("No gifts sent yet."))), h("datalist", { id: "dvnames" })];
    }
    function salesPane() {
      const lv = C.live || {};
      const shop = num(lv.sale?.shop ?? 25, 0, 90, 5), david = num(lv.sale?.david ?? 25, 0, 90, 5), shours = num(24, 1, 336), slabel = h("input", { type: "text", maxlength: 40, value: lv.sale?.label || "Weekend Sale" });
      const times = h("select", null, ...[1.5, 2, 3, 5].map(t => h("option", { value: String(t), selected: (lv.boost?.times || 2) === t || null }, `${t}x`))), bhours = num(24, 1, 336), blabel = h("input", { type: "text", maxlength: 40, value: lv.boost?.label || "Dawn Boost" });
      return [sec("Sale", lv.sale ? `On now: ${lv.sale.label}, ${dvLeft(lv.sale.until)} left` : "Money off Shop and David Store items for everyone",
          h("div", { class: "dv-form" }, h("div", { class: "dv-grid" }, field("Shop (% Off)", shop, "Items bought with Dawns"), field("David Store (% Off)", david, "Items bought with David Dust"), field("Hours", shours), field("Name", slabel)),
            h("div", { class: "dv-row end" }, lv.sale ? h("button", { type: "button", class: "danger", onclick: async () => { if (await devCall("/dev/sale", { shop: 0, david: 0 })) { C.say("The sale ended"); key = ""; paint(); } } }, "End the Sale") : "",
              h("button", { type: "button", class: "main", onclick: async () => { if (await devCall("/dev/sale", { shop: +shop.value, david: +david.value, hours: +shours.value, label: slabel.value })) { C.say("The sale is on for everyone!"); key = ""; paint(); } } }, lv.sale ? "Update the Sale" : "Start the Sale")))),
        sec("Boost", lv.boost ? `On now: ${lv.boost.times}x ${lv.boost.label}, ${dvLeft(lv.boost.until)} left` : "Everything everyone earns, multiplied",
          h("div", { class: "dv-form" }, h("div", { class: "dv-grid" }, field("Boost", times), field("Hours", bhours), field("Name", blabel)),
            h("div", { class: "dv-row end" }, lv.boost ? h("button", { type: "button", class: "danger", onclick: async () => { if (await devCall("/dev/boost", { times: 1 })) { C.say("The boost ended"); key = ""; paint(); } } }, "End the Boost") : "",
              h("button", { type: "button", class: "main", onclick: async () => { if (await devCall("/dev/boost", { times: +times.value, hours: +bhours.value, label: blabel.value })) { C.say("The boost is on for everyone!"); key = ""; paint(); } } }, lv.boost ? "Update the Boost" : "Start the Boost"))))];
    }
    // YOUR OWN ITEMS: make a banner, a gift Dawn or a badge, then gift it to anyone
    let mk = { kind: "banner", name: "", text: "", anim: "shine", c1: "#3b1d6e", c2: "#a855f7", c3: "#ffd34a", how: "", img: null };
    function itemsPane() {
      const KINDS2 = [["banner", "Banner"], ["dawn", "Gift Dawn"], ["badge", "Badge"]];
      const preview = h("div", { class: "dv-mkprev" });
      const show = () => {
        if (mk.kind === "banner") { const c = { id: "banner-preview", kind: "banner", anim: mk.anim || undefined, text: mk.text || undefined, img: mk.img || undefined, bg: `linear-gradient(90deg, ${mk.c1}, ${mk.c2}, ${mk.c3})` };
          const b = h("span", { class: "banner on" + (c.anim ? " bn-" + c.anim : "") }); b.style.setProperty("--bn", c.bg); if (c.img) b.style.setProperty("--bnimg", `url("${c.img}")`); if (c.text) b.append(h("span", { class: "bntext" }, c.text));
          preview.replaceChildren(h("div", { class: "dv-bnrow" }, b, h("b", null, plain(me.name || "Cade")), h("small", null, "Level 999"))); }
        else preview.replaceChildren(mk.img ? h("img", { class: "dv-mkpic" + (mk.kind === "badge" ? " badge" : ""), src: mk.img, alt: "" }) : h("div", { class: "dv-mkpic empty" + (mk.kind === "badge" ? " badge" : "") }, "Add a Picture"), h("b", null, plain(mk.name || "Name")));
      };
      const inp = (k, attrs) => { const el = h("input", { ...attrs, value: mk[k] }); el.addEventListener("input", () => { mk[k] = el.value; show(); }); return el; };
      const kinds = KINDS2.map(([k, t]) => h("button", { type: "button", class: "dv-chip", "aria-pressed": String(mk.kind === k), onclick: () => { mk.kind = k; key = ""; paint(); } }, t));
      const anim = h("select", null, ...[["", "Still"], ["shine", "Shine"], ["flicker", "Flicker"], ["drift", "Drift"], ["glory", "Glory"], ["scan", "Scan"]].map(([v, t]) => h("option", { value: v, selected: mk.anim === v || null }, t)));
      anim.onchange = () => { mk.anim = anim.value; show(); };
      const save2 = h("button", { type: "button", class: "main", onclick: async () => {
        save2.disabled = true;
        const d = await devCall("/dev/item", { kind: mk.kind, name: mk.name, text: mk.text, anim: mk.anim, c1: mk.c1, c2: mk.c2, c3: mk.c3, how: mk.how, img: mk.img });
        save2.disabled = false;
        if (d) { await CustomItems.refresh(); C.say(`${mk.name} is made! Gift it from Gifts`); mk = { ...mk, name: "", text: "", how: "", img: null }; key = ""; paint(); }
      } }, "Make It");
      const form = h("div", { class: "dv-form" }, h("div", { class: "dv-chips" }, kinds),
        h("div", { class: "dv-grid two" }, field("Name", inp("name", { type: "text", maxlength: 30, placeholder: mk.kind === "dawn" ? "Like Dawn Pearl" : "What it's called" })),
          mk.kind === "banner" ? field("Words on It", inp("text", { type: "text", maxlength: 32, placeholder: "Optional" })) : mk.kind === "badge" ? field("How They Got It", inp("how", { type: "text", maxlength: 60, placeholder: "A gift from the developer" })) : ""),
        mk.kind === "banner" ? h("div", { class: "dv-grid" }, field("Color 1", inp("c1", { type: "color" })), field("Color 2", inp("c2", { type: "color" })), field("Color 3", inp("c3", { type: "color" })), field("Animation", anim)) : "",
        h("div", { class: "dv-row" }, h("small", null, plain(mk.kind === "banner" ? "A picture is optional: it shows on the right of the banner" : mk.kind === "dawn" ? "Her picture (needed): a one-of-a-kind Dawn for whoever you gift her to" : "The badge's picture (needed): square works best")),
          h("span", { class: "dv-acts" }, mk.img ? h("button", { type: "button", class: "small", onclick: () => { mk.img = null; show(); key = ""; paint(); } }, "Remove Picture") : "",
            h("button", { type: "button", onclick: () => choosePic(u => { mk.img = u; key = ""; paint(); }) }, mk.img ? "Change Picture" : "Add a Picture"))),
        preview, h("div", { class: "dv-row end" }, save2));
      show();
      const all = CustomItems.list();
      const rows = all.slice().reverse().map(it => h("div", { class: "dv-post" },
        it.kind === "banner" ? (() => { const c = COSMETICS.get(it.id); return c ? h("span", { class: "dv-bnthumb" }, itemArt(c)) : h("span"); })() : h("img", { class: "dv-pthumb" + (it.kind === "badge" ? " badge" : ""), src: CustomItems.pic(it.img), alt: "" }),
        h("div", null, h("small", null, plain(`${{ banner: "Banner", dawn: "Gift Dawn", badge: "Badge" }[it.kind]} · made ${dvAgo(it.made)}`)), h("b", null, plain(it.name))),
        h("div", { class: "dv-acts" },
          h("button", { type: "button", class: "small main", onclick: () => { devGiftItem = it.id; devPane = "gifts"; key = ""; paint(); } }, "Gift It"),
          h("button", { type: "button", class: "small danger", onclick: async () => { if (confirm(`Delete ${it.name}? Players who have it lose it.`) && await devCall("/dev/item/delete", { id: it.id })) { await CustomItems.refresh(); key = ""; paint(); } } }, "Delete"))));
      return [sec("Make an Item", "A banner, gift Dawn or badge that can only be gifted", form),
        sec("Your Items", "", rows.length ? h("div", { class: "dv-posts" }, ...rows) : h("p", { class: "dv-empty" }, plain("Nothing made yet.")))];
    }
    let found = null, q = "";
    function playersPane() {
      const box = h("input", { type: "search", placeholder: "Search players by name", value: q });
      const go = async () => { q = box.value.trim(); const d = await devCall("/dev/players", { q, flagged: devCaught }); if (d) { found = d.players; key = ""; paint(); } };
      // ANTI-CHEAT: hide a cheater from the leaderboards, or clear someone caught by mistake
      const flag = async (p, on) => { if (await devCall("/dev/flag", { name: p.name, on })) go(); };
      box.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
      if (!found) setTimeout(go, 0);
      return [sec("Players", devCaught ? "Players caught cheating (hidden from the leaderboards)" : "Most recently played first", h("div", { class: "dv-row" }, box, h("button", { type: "button", class: "main", onclick: go }, "Search"),
          h("button", { type: "button", class: devCaught ? "blue" : "", "aria-pressed": String(devCaught), onclick: () => { devCaught = !devCaught; go(); } }, "Caught Cheating")),
        h("div", { class: "dv-table" }, h("div", { class: "dv-tr head" }, ...["Player", "Verse", "Level", G.currency, "Last Played", ""].map(t => h("span", null, t))),
          ...(found || []).map(p => h("div", { class: "dv-tr" + (p.flagged ? " caught" : "") }, h("b", { title: p.flagged ? `Hidden: ${p.why || "caught cheating"}` : null }, plain(p.name + (p.flagged ? " · Hidden" : ""))), h("span", null, String(p.verse)), h("span", null, fmt(p.level)), h("span", null, fmt(p.dawns)), h("span", null, plain(dvAgo(p.seen))),
            h("span", { class: "dv-acts" }, h("button", { type: "button", class: "small", onclick: () => { devGiftTo = p.name; devPane = "gifts"; key = ""; paint(); } }, "Send a Gift"),
              h("button", { type: "button", class: "small", title: p.flagged ? (p.why || "") : "Hide them from the leaderboards", onclick: () => flag(p, !p.flagged) }, p.flagged ? "Clear" : "Hide"))))))];
    }
    function paint() {
      if (!devOn()) { wrap.replaceChildren(h("p", { class: "dv-empty" }, plain("The Dev Panel is only for the developer."))); return; }
      const k = [devPane, CustomItems.list().length, JSON.stringify(devData), JSON.stringify(C.live), JSON.stringify(newsPinned), allNews().map(newsKey).join(), JSON.stringify(newsPics), JSON.stringify(found)].join("|");
      if (k === key) return; key = k;
      const body = devPane === "news" ? newsPane() : devPane === "items" ? itemsPane() : devPane === "gifts" ? giftsPane() : devPane === "sales" ? salesPane() : devPane === "players" ? playersPane() : home();
      wrap.replaceChildren(h("header", { class: "dv-head" }, h("div", null, h("h2", null, "Dev Panel"))), ...body);
    }
    refresh();
    return [[wrap], paint];
  }

  // THE BOOST AND THE SALE (from the Dev Panel): a pill in the top bar while one is on, and a heads-up when one starts
  C.live = C.live || {};
  function drawLive() {
    const b = $("livePill"), lv = C.live || {}, now = Date.now() / 1000;
    const boost = lv.boost && lv.boost.until > now ? lv.boost : null, sale = lv.sale && lv.sale.until > now ? lv.sale : null;
    b.hidden = !(boost || sale) || !C.s.dawnos.won && !boost;
    if (b.hidden) return;
    const t = boost ? `${boost.times}x ${boost.label}` : `${sale.label}: up to ${Math.max(sale.shop, sale.david)}% off`;
    const k = t + "|" + Math.floor(((boost || sale).until - now) / 60);
    if (b.dataset.k !== k) { b.dataset.k = k; b.replaceChildren(h("span", { class: "lpbadge" + (boost ? " boost" : " sale") }, boost ? "BOOST" : "SALE"), h("b", null, plain(t)), h("small", null, plain(dvLeft((boost || sale).until)))); }
    b.title = [boost && `${boost.times}x everything you earn: ${dvLeft(boost.until)} left`, sale && `${sale.label}: ${sale.shop}% off the Shop, ${sale.david}% off the David Store`].filter(Boolean).join(". ");
    b.onclick = () => sale && !boost ? goTo("store") : C.say(b.title);
    let seen = []; try { seen = JSON.parse(localStorage.getItem(NEWSKEY + "-live") || "[]"); } catch { /* private */ }
    for (const x of [boost && ["b" + boost.from, `A ${boost.times}x ${boost.label} is on for everyone! Everything you earn is boosted for ${dvLeft(boost.until)}`], sale && C.s.dawnos.won && ["s" + sale.from, `${sale.label}! Up to ${Math.max(sale.shop, sale.david)}% off in the Store for ${dvLeft(sale.until)}`]].filter(Boolean))
      if (!seen.includes(x[0])) { seen.push(x[0]); C.say(x[1]); Music.sfx("notice"); }
    try { localStorage.setItem(NEWSKEY + "-live", JSON.stringify(seen.slice(-20))); } catch { /* private */ }
  }
  setInterval(drawLive, 30000);

  // GIFTS FROM THE DEVELOPER: checked now and then; opening one claims it on the Pi, then it's yours
  let giftBusy = false;
  async function checkGifts() {
    if (!lbOn || !me.token || !me.name || giftBusy || C.afkOn() || document.hidden || document.querySelector("dialog[open]") || C.fighting) return;
    giftBusy = true;
    await CustomItems.refresh(() => { save(); draw(); });   // (a gift might be one of the developer's own new items)
    try {
      const r = await fetch(LB.url + "/gifts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: me.token }) });
      const d = await r.json(), g = r.ok && d.gifts?.[0];
      if (g && !document.querySelector("dialog[open]")) {
        Music.sfx("notice");
        popup("A Gift From the Developer!", h("div", { class: "giftbox" }, h("i", { class: "giftico", "aria-hidden": "true" }), g.note ? h("p", null, plain(`"${g.note}"`)) : h("p", null, plain("Cade sent you a gift. Open it!"))),
          [["Open Gift", async () => {
            try {
              const r2 = await fetch(LB.url + "/gifts/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: me.token, id: g.id }) });
              const d2 = await r2.json(); if (!r2.ok) return C.say(d2.error || "That gift couldn't be opened");
              const got = C.devGift(d2.gift.what); save(); draw(); Music.sfx("slot", 3);
              const it = got?.item, where = it?.kind === "dawn" ? "A one-of-a-kind gift Dawn, just for you! Set her as your profile picture in your Locker" : it?.kind === "badge" ? "A new badge for your profile" : `A new ${KIND1[it?.kind] || "item"}: put it on in your Locker`;
              const extra = it ? h("div", { class: "giftitem" }, it.kind === "dawn" || it.kind === "badge" ? h("img", { class: "giftpic" + (it.kind === "badge" ? " badge" : ""), src: it.image, alt: "" }) : itemArt(it), h("span", null, h("b", null, plain(it.name)), h("small", null, plain(where)))) : "";
              popup("Your Gift", earnedBox("Here's what was in your gift from the developer:", got?.got || [], extra || (got?.got?.length ? "" : h("p", null, plain("You already had everything in it!")))), it?.kind === "dawn" ? [["Set as My Picture", () => { C.setPfp(it.name); save(); profileSoon(); lockerMode = "profile"; lockerPart = "picture"; goTo("locker"); }, true], ["Later", null]] : [["Nice!", null, true]]);
            } catch { C.say("That gift couldn't be opened right now"); }
          }, true]]);
      }
    } catch { /* offline */ }
    giftBusy = false;
  }
  CustomItems.refresh(() => { save(); draw(); });   // (the developer's own items: new ones show up on the leaderboard)
  setTimeout(checkGifts, 8000); setInterval(checkGifts, 30000);   // (a new gift shows up within about 30 seconds)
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
    ["items", "Store Items"], ["gifs", "Chat GIFs"], ["badges", "Badges"], ["vlevels", "Verse Levels"], ["casinolv", "Casino Level Card"], ["battlelv", "Battle Level Card"], ["since", "Playing Since"], ["seen", "Last Seen"]];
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
    return { ...(won ? { verse: C.s.vn } : {}), ...(verseLevels().length ? { vlevels: verseLevels(), legacy: verseLevels()[0] } : {}), stage: won ? stg().name : C.form().now.name, clicking: who?.name || "Dawn", ...(C.pfp() && C.pfp().name !== who?.name ? { shows: C.pfp().name } : {}), sec: Math.floor(C.rate.sec), force: C.armySize(),
      clicks: C.s.stats.clicks, time: Math.floor(C.s.stats.time), earned: Math.floor(C.s.stats.earned),   // (only for the Global Stats totals: never on a profile)
      collectors: G.army.servants.reduce((t, a) => t + C.dist(a), 0), items: C.s.look.owned.filter(id => !COSMETICS.get(id)?.free).length - gifs, gifs,
      ...(C.pframe() && C.pframe() !== "border-none" ? { border: C.pframe() } : {}),   // (the profile's own frame)
      ...(C.s.badges.length ? { badges: [...C.s.badges] } : {}),
      ...(won ? { casinolv: C.casinoLevel().level, battlelv: C.battleLevel().level } : {}), ...(C.s.guard ? { guard: C.s.guard } : {}),   // (anti-cheat: times the game caught itself being edited)   // (your levels in the Casino and Battle: cards on your profile)
      ...(C.s.verse.wins > 1 ? { sdwins: C.s.verse.wins } : {}),   // Soldier Dawn beaten more than once: shown on her badge   // (the Dawnos and Soldier Dawn flags below are for older games)
      ...(won ? { dawnos: true } : {}), ...(C.beaten() ? { soldier: true } : {}) };
  }
  // a player's mini profile: tap their row on the leaderboard
  // a Dawn's picture from her name: any form, phase, Dawn or gift Dawn (profile pictures can be any of them)
  let picMap = null;
  const dawnPic = name => {
    if (!picMap) { picMap = new Map(); const put = x => x && x.name && x.image && !picMap.has(x.name) && picMap.set(x.name, x.image);
      G.verse2.stages.forEach(x => { put(x); if (x.hero) put({ name: x.hero.name, image: x.hero.image || x.image }); }); G.mydawns.dawns.forEach(put); G.forms.forEach(put); put(G.dawnku); G.dawnverse.stages.forEach(put); }
    name = { "Normal Dawn": "Dawn", "Donnie Butcher": "Donny Butcher" }[name] || name;
    return picMap.get(name) || G.mydawns.dawns.find(x => x.name === name)?.image || G.forms[0].image;   // (gift Dawns added later are looked up too)
  };
  const ago = t => { const s = Math.max(0, Date.now() / 1000 - t); return s < 90 ? "just now" : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} hours ago` : `${Math.round(s / 86400)} days ago`; };
  function showProfile(p, mine, quiet, solo, into) {   // (solo: opened from My Profile, so closing it closes the leaderboard too; into: drawn in that box instead, like the top of the Locker)
    const el = boardEl; if (into) into.replaceChildren(); else el.querySelector(".profile")?.remove();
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
    // (rank, verse and level: chips; the top three ranks get their medal colors)
    const bnId = COSMETICS.get(bn)?.kind === "banner" ? bn : "banner-none", medal = p.rank === 1 ? " gold" : p.rank === 2 ? " silver" : p.rank === 3 ? " bronze" : "";
    const meta = h("p", { class: "pv-meta" }, h("span", { class: "pv-chip rank" + medal }, h("small", null, "Rank"), h("b", null, `#${p.rank}`)),
      pr.verse >= 2 ? h("span", { class: "pv-chip verse" }, h("small", null, "Verse"), h("b", null, String(Math.floor(pr.verse)))) : "",
      h("span", { class: "pv-chip level" }, h("small", null, "Level"), h("b", null, lvl)));
    const view = h("div", { class: "pv-view" },
      h("div", { class: "pv-hero" + (bnId !== "banner-none" ? " has-bn" : "") },
        h("div", { class: "pv-glow", "aria-hidden": "true" }, banner(bnId)),   // (a soft, blurred copy of their banner lights up the top of the card)
        h("div", { class: "pv-band" }, banner(bnId)),   // (their banner, whole, words and all)
        h("div", { class: "pv-who" },
          h("span", { class: "ppic pv-pic" + frame }, photo({ image: dawnPic(pr.shows || pr.clicking), name: pr.shows || pr.clicking || "Dawn" })),
          h("div", { class: "pv-idtext" },
            h("h3", { class: "pv-name" }, raw(p.name), mine ? h("span", { class: "pv-you" }, "You") : ""),
            meta))),
      h("div", { class: "pv-big" }, ...big.map(([k, v]) => h("div", null, h("b", null, v), h("small", null, k)))),
      // the level each finished verse ended at: its own card
      vls.length ? h("section", { class: "pv-verses" }, h("h4", null, "Verse Levels"),
        h("div", { class: "pv-vrow" }, ...vls.map((lv, k) => h("div", { class: "pv-vtile" }, h("small", null, `Verse ${k + 1}`), h("b", null, Math.floor(Number(lv)).toLocaleString("en-US")))))) : "",
      // your levels in the other modes: a card for each (the Casino and Battle), if you show them
      pr.casinolv >= 1 || pr.battlelv >= 1 ? h("section", { class: "pv-modes" }, h("h4", null, "Mode Levels"),
        h("div", { class: "pv-mrow" }, ...[["casinolv", "Casino Level", "cas"], ["battlelv", "Battle Level", "btl"]].filter(([k]) => pr[k] >= 1).map(([k, t, c]) =>
          h("div", { class: "pv-mtile " + c }, h("i", { class: "pv-micon", "aria-hidden": "true" }), h("span", null, h("small", null, t), h("b", null, String(Math.floor(pr[k])))))))) : "",
      gif ? h("figure", { class: "pv-gif" }, h("img", { src: `images/gifs/${gif}.gif`, alt: plain(window.ChatGifs?.name[gif] || "Profile GIF"), loading: "lazy" })) : "",
      rows.length ? h("dl", { class: "pv-rows" }, ...rows.flatMap(([k, v]) => [h("dt", null, k), h("dd", null, v)])) : "",
      showBadges ? h("section", { class: "pv-badges" }, h("h4", null, `Badges · ${earned.length}`),
        h("div", { class: "pv-coins", role: "list" }, ...earned.map(b => h("span", { class: "pv-coin", role: "listitem", tabindex: "0", title: `${b.name}: ${b.how}${times(b) ? ` (x${times(b)})` : ""}` },
          h("img", { src: b.image, alt: b.name }), times(b) ? h("b", null, `x${times(b)}`) : "")))) : "",
      h("p", { class: "pv-foot" }, plain([joined, !mine && p.seen ? `Seen ${ago(p.seen)}` : ""].filter(Boolean).join("  ·  "))),
      mine ? h("button", { type: "button", class: "pv-editbtn", onclick: () => { shut(); showBoard(false); lockerMode = "profile"; goTo("locker"); } }, "Edit Profile") : "");   // (your profile is edited in the Locker)
    if (into) {   // in the page (the Locker): you on the left, your details on the right
      const left = h("div", { class: "pv-left" }), right = h("div", { class: "pv-right" });
      for (const c of [...view.children]) if (!c.classList.contains("pv-hero")) (/pv-(verses|modes|gif|rows|badges)/.test(c.className) ? right : left).append(c);
      view.append(left, right);
    }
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
    const card = h("div", { class: "pcard pv" + (into ? " inline" : ""), role: into ? "region" : "dialog", "aria-label": `${p.name}'s profile` }, into ? "" : close, view, editor);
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
    function reopen() { showProfile(p, mine, true, solo, into); (into || boardEl).querySelector(".pv-editbtn")?.click(); }
    function setPgif(id) { C.s.pgif = id; save(); profileSoon(); reopen(); }
    const shut = () => { wrap.remove(); if (solo) showBoard(false); };
    const wrap = h("div", { class: "profile" + (solo ? " solo" : ""), onclick: e => { if (e.target === wrap) shut(); } }, card);
    close.onclick = shut;
    if (into) return into.append(card);
    el.append(wrap); if (!quiet) { close.focus(); Music.sfx("notice"); }
    // phones: the top bar covers the top of the board, so the card starts just under it
    if (matchMedia("(max-width: 760px)").matches) { const bar = Math.max(...[".top", ".tabsrow"].map(q => document.querySelector(q)?.getBoundingClientRect().bottom || 0)), top = wrap.getBoundingClientRect().top;
      if (bar > top) wrap.style.paddingTop = (bar - top + 12) + "px"; }
  }
  C.named = () => !!me.name;
  C.onEvDone = (e, c) => achieve({ kind: "challenge", title: `${e.name} · Challenge Complete`, name: c.name, sub: "Claim it on the event page", go: () => goTo("event") });
  const myBanner = () => (C.s.dawnos.won || C.s.look.equip.banner === "banner-dev") && COSMETICS.get(C.s.look.equip.banner) ? C.s.look.equip.banner : "banner-none";
  // Each row: the player's banner behind it, with their level big and faded on the left
  /* THE RANKS: your standing on top (your rank, and how far it is to the player above you), the top three as big cards with their
     banners, then everyone else as clean rows (rank, Dawn picture, name, verse and level, Dawns). Any player opens their profile. */
  const isMe = p => !!me.name && p.name.toLowerCase() === me.name.toLowerCase();
  const picOf = p => { const n = isMe(p) ? (myProfile().shows || myProfile().clicking) : (p.profile?.shows || p.profile?.clicking); return photo({ image: dawnPic(n), name: n || "Dawn" }); };
  // under a name: their verse as a little glowing VERSE chip, then LEVEL and the number (like before the leaderboard overhaul)
  const verseOf = p => Math.floor((isMe(p) ? myProfile().verse : p.profile?.verse) || 0);
  const vchip = vn => h("i", { class: "rk-verse v" + Math.min(3, vn) }, `VERSE ${vn}`);
  const lvlTag = p => h("span", { class: "rk-lvltag" }, h("small", null, "LEVEL"), h("b", null, Number(p.level).toLocaleString("en-US")));
  const meta = p => { if (lbBy === "level") return h("span", { class: "rk-meta" }, h("span", { class: "rk-dawns" }, plain(`${fmt(p.dawns)} ${G.currency}`)));
    const vn = verseOf(p); return h("span", { class: "rk-meta" }, vn ? vchip(vn) : "", lvlTag(p)); };
  const bannerOf = p => { const pick = isMe(p) ? myBanner() : p.banner; return COSMETICS.get(pick)?.kind === "banner" ? pick : "banner-none"; };
  const openP = p => showProfile(p, isMe(p));
  const keyOpen = p => e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openP(p); } };
  function row(p, mine) {
    const bn = bannerOf(p);
    return h("li", { class: `rk-row${mine ? " me" : ""}${bn !== "banner-none" ? " has-bn" : ""}`, tabindex: "0", role: "button", "aria-label": `${p.name}'s profile`, onclick: () => openP(p), onkeydown: keyOpen(p) },
      bn !== "banner-none" ? h("span", { class: "rk-bn", "aria-hidden": "true" }, banner(bn)) : "",
      h("span", { class: "rk-no" }, String(p.rank)),
      h("span", { class: "rk-av" }, picOf(p)),
      h("span", { class: "rk-who" }, h("b", null, raw(p.name), mine ? h("span", { class: "rk-you" }, "You") : "", COSMETICS.get(bn)?.text ? h("span", { class: "rk-bntag" }, COSMETICS.get(bn).text) : ""), meta(p)),
      amt(p, "rk-amt"));
  }
  // what a row ranks by: Dawns, or the level (with the verse under it)
  const amt = (p, cls) => lbBy === "level" ? h("span", { class: cls + " rk-amtlvl" }, h("span", { class: "rk-lvlbig" }, h("small", null, "LEVEL"), h("b", null, Number(p.level).toLocaleString("en-US"))), vchip(verseOf(p) || 1))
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
      h("b", { class: "rk-tname" }, raw(p.name)), h("span", { class: "rk-tmeta" }, meta(p)),
      amt(p, "rk-tamt"));
    return h("div", { class: "rk-podium", "aria-label": "Top three" }, ...top.map((p, k) => card(p, k + 1)));
  }
  // your standing: your rank, and what it takes to pass the player above you
  function standing() {
    if (!me.name) return h("div", { class: "rk-mine join" }, h("div", null, h("b", null, "Join the Ranks"), h("small", null, plain("Pick a name in Settings to show up here. Your name is public, so use a nickname."))));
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
      const raw = JSON.stringify(C.signed(C.s));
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
  // ANTI-CHEAT: the game's settings (prices, boosts, rewards...) are locked once everything has loaded, so a cheat can't
  // make things free or stronger. (The developer's own gift Dawns and badges can still be added to their lists.)
  setTimeout(() => {
    const open = new Set([G.mydawns.dawns, G.badges]), seen = new Set();
    const lock = o => { if (!o || typeof o !== "object" || seen.has(o)) return; seen.add(o); for (const k of Object.keys(o)) lock(o[k]); if (!open.has(o)) Object.freeze(o); };
    try { lock(G); } catch { /* not locked */ }
  }, 3000);
  // ANTI-CHEAT: something outside the game changed its numbers; the game undid it
  let cheatTold = false;
  C.onCheat = () => { save(); if (cheatTold) return; cheatTold = true; try { popup("That Didn't Work", "Something outside the game tried to change your Dawns, level or items, so the game put them back. Cheating hides you from the leaderboard.", [["OK", null, true]]); } catch { /* no popup */ } };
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
    // every boost running right now (they stack), each kind with how many, its total boost and the time until the next one runs out
    // every CPS Dawn you caught runs on its own: a pill each, with its own boost and its own time left (boosts of one kind add up)
    const chip = $("luckyChip"), on = C.s.lucky.list.filter(x => x.left > 0).slice().sort((a, b) => a.left - b.left);
    chip.hidden = !on.length;
    if (on.length) { const k = on.map(x => { const b = LK.boosts.find(y => y.id === x.id); return `${b.text} x${fmt(C.luckyOne(x.id))} · ${Math.ceil(x.left)}s`; });
      if (chip.dataset.k !== k.join("|")) { chip.dataset.k = k.join("|"); chip.replaceChildren(h("b", null, on.length > 1 ? `${LK.name} x${on.length}` : LK.name), ...k.map(t => h("span", null, t))); } }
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
      const n = C.s.lucky.list.filter(x => x.id === b.id).length;
      C.say(`${LK.name}! ${b.text} x${b.times} for ${LK.seconds} seconds${n > 1 ? ` (${n} stacked: x${fmt(C.luckyTimes(b.id))})` : ""}`);
      el.classList.add("got"); setTimeout(gone, 500);
    };
    stage.append(el); lucky = el;
  }

  /* WHILE YOU WERE AWAY: browsers pause or slow down a game in a hidden tab, and stop it when it's closed or the computer sleeps.
     So when the player comes back, the time they were gone (up to 12 hours) is played through in one go, a minute at a time,
     and a popup shows what their helpers and Dawn Force earned. */
  const SEEN = G.saveKey + "-seen", AWAY_MAX = 12 * 3600;
  const seenNow = () => { try { localStorage.setItem(SEEN, String(Date.now())); } catch { /* private */ } };
  function catchUp(sec, offline = false) {
    sec = Math.min(AWAY_MAX, sec);
    if (!(sec > 0)) return;
    const p0 = C.s.points, d0 = C.s.product, c0 = C.s.verse.cd;
    C.offline = offline;   // (the page was closed: the Dawn Mine finds nothing for that time)
    try { for (let left = sec; left > 0; left -= 60) C.tick(Math.min(60, left)); } finally { C.offline = false; }
    const got = [[C.s.points - p0, "dawns"], [C.s.verse.cd - c0, "cd"], [C.s.product - d0, "dust"]].filter(([n]) => n >= 1);
    save(); seenNow();
    if (sec < 120 || !got.length) return;
    const long = sec >= 3600 ? `${Math.floor(sec / 3600)}h ${Math.floor(sec % 3600 / 60)}m` : `${Math.floor(sec / 60)} minutes`;
    (function show() {
      if (document.hidden || document.querySelector("dialog[open]") || !$("cine").hidden || C.fighting) return setTimeout(show, 1500);
      Music.sfx("slot", 3);
      popup("While You Were Away", earnedBox(`You were gone for ${long}${sec >= AWAY_MAX ? " (or more: up to 12 hours counts)" : ""}. While you were away you earned:`, got), [["Nice!", null, true]]);
    })();
  }
  { let seen = 0; try { seen = +localStorage.getItem(SEEN) || 0; } catch { /* private */ }
    if (seen && Date.now() - seen > 5000) setTimeout(() => catchUp((Date.now() - seen) / 1e3, true), 1200); }   // time since they last played (the page was closed)
  let before = Date.now(), sinceSave = 0, sinceSeen = 0, lastInput = Date.now();
  for (const ev of ["pointerdown", "keydown", "wheel", "touchstart"]) addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true, capture: true });
  const loop = setInterval(() => {
    const t = Date.now(), gap = Math.max(0, (t - before) / 1e3);
    before = t;
    if (gap > 5 && !C.fighting && $("cine").hidden) catchUp(gap);   // the tab was paused (hidden, asleep): play the time through
    else C.tick(Math.min(1, gap));
    // the event pass: a second of actually playing (you've clicked, tapped or pressed a key in the last 2 minutes, with the page in view)
    if (gap <= 5 && !document.hidden && t - lastInput < 120000 && C.evOn()?.pass) C.evStat("active", Math.min(1, gap));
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
  let version = null, updTimer = 0, updWait = 0;
  async function checkUpdate() {
    try {
      const r = await fetch(`version.txt?t=${Date.now()}`, { cache: "no-store" });
      if (!r.ok) return;
      const v = (await r.text()).trim().slice(0, 40);
      if (!v) return;
      if (version === null) { version = v; return; }   // the version this page was loaded with
      if (v === version) return;
      // in AFK Mode the game keeps going (and earning) until the player is back: the popup waits for them
      if ((typeof Core !== "undefined" && Core.afkOn()) || document.querySelector(".afk") ) { if (!updWait) updWait = setInterval(() => { if (!(typeof Core !== "undefined" && Core.afkOn()) && !document.querySelector(".afk") && !document.querySelector("dialog[open]")) { clearInterval(updWait); updWait = 0; checkUpdate(); } }, 2000); return; }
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
