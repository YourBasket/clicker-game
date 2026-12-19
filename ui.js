/* Everything you see. The rules are in core.js, the names and prices in config.js. */
"use strict";
{
  const $ = id => document.getElementById(id);
  const C = Core, G = GAME, fmt = C.fmt;
  const set = (el, text) => { text = title(String(text)); if (el.textContent !== text) el.textContent = text; };
  const calmMotion = matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- saving ---------- */
  try { C.load(JSON.parse(localStorage.getItem(G.saveKey))); } catch { /* first visit */ }
  function save() {
    try { localStorage.setItem(G.saveKey, JSON.stringify(C.s)); } catch { /* private window */ }
  }

  // A pop-up with a title, text and buttons: [[label, what it does, main?], ...]
  function popup(title, text, buttons, image) {
    const row = h("div", { class: "row" }, buttons.map(([label, fn, main]) => h("button", { class: main ? "main" : null, onclick: settled(() => { $("ask").close(); fn?.(); }) }, label)));
    $("ask").replaceChildren(...[image && h("img", { src: image, alt: "" }), h("h2", null, title), text && h("p", null, text), row].filter(Boolean));
    $("ask").oncancel = e => e.preventDefault();
    $("ask").showModal();
  }

  C.say = text => {
    const el = h("div", null, text);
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
  const formOf = a => G.forms.find(f => f.name === a.form);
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
  function drawKu() {
    const i = C.auraAt(C.s.level), a = D.auras[i], next = D.auras[i + 1], key = "ku" + i;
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
    set($("nextLabel"), next ? `Next: ${next.name} (level ${next.level})` : "Every aura unlocked");
    set($("nextPct"), next ? Math.floor(part * 100) + "%" : "Final form");
    $("nextBar").style.width = part * 100 + "%";
  }
  function drawLevel() {
    const maxed = C.s.level >= G.levels.max;
    set($("levelNum"), fmt(C.s.level));
    $("levelBar").style.width = (maxed ? 1 : C.s.xp / C.needXp(C.s.level)) * 100 + "%";
    set($("levelXp"), maxed ? "MAX LEVEL" : `${fmt(C.s.xp)} of ${fmt(C.needXp(C.s.level))} XP`);
  }
  // At the max level (as Dawnku), the message shows once, after the power-up has played.
  let peaceSoon = false;
  function checkPeace() {
    if (peaceSoon || C.s.peace || !ku() || C.s.level < G.levels.max) return;
    peaceSoon = true;
    setTimeout(function tryNow() {
      if (document.querySelector("dialog[open]") || !$("cine").hidden || C.fighting) return setTimeout(tryNow, 1000);
      C.s.peace = true; save();
      popup("MAX LEVEL REACHED", G.levels.maxMessage, [["OK", null, true]]);
    }, 2800);
  }
  function drawDawn() {
    drawLevel();
    if (ku()) return drawKu();
    aura.hidden = sparks.hidden = true; $("scene").style.setProperty("--glow", "transparent"); $("scene").classList.remove("powered");
    const f = C.form();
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
    $("pad").append(el);
    setTimeout(() => el.remove(), 800);
    draw();
  };
  // Holding Enter would click non-stop, so only the first press counts.
  $("clicker").onkeydown = e => { if (e.repeat) e.preventDefault(); };

  /* ---------- upgrades: each tab returns [elements, draw function] ---------- */
  const helperName = id => G.helpers.find(x => x.id === id)?.name || id;
  const what = {
    click: u => `+${fmt(u.adds)} per click`,
    helpers: u => `+${fmt(u.perSecond * (C.rate.each[u.id] || 1) * C.rate.all)} per second each`,
    boosts: u => u.type === "click" ? `Clicks earn x${u.amount}` : u.type === "all" ? `Everything earns x${u.amount}`
      : u.type === "share" ? `Clicks also earn ${Math.round(u.amount * 100)}% of your per second` : `${helperName(u.target)} earns x${u.amount}`,
  };
  function purchase(u) { if (C.buy(u)) { draw(); save(); } }

  function upgrades(name) {
    const rows = G[name].map(u => {
      const pic = h("span", { class: "pic" }), w = h("span", { class: "what" }), price = h("span"), info = h("small");
      putImage(pic, u.image, b => b.append(icon(u.icon)));
      const el = h("button", { class: "item", onclick: () => purchase(u) }, pic, h("span", null, h("b", null, u.name), w), h("span", { class: "price" }, price, info));
      return { u, el, w, price, info };
    });
    return [rows.map(r => r.el), () => {
      for (const { u, el, w, price, info } of rows) {
        const done = C.owned(u), ok = C.canBuy(u);
        set(w, what[name](u));
        set(price, done ? "Owned" : fmt(C.costOf(u)));
        set(info, name === "boosts" ? "" : `level ${C.lv(u.id)}`);
        el.classList.toggle("no", !ok && !done); el.classList.toggle("done", done);
        el.setAttribute("aria-disabled", !ok);
      }
    }];
  }

  function army() {
    const title = h("h2"), field = h("div", { class: "field" }), extra = h("p");
    const cards = G.army.servants.filter(a => C.clearedAt(a.form) < Infinity).map(a => {
      const shot = h("span", { class: "shot" }), name = h("b"), info = h("span"), more = h("span", { class: "dist" });
      const get = h("button", { onclick: () => purchase(a) }), up = h("button", { onclick: () => { if (C.promote(a)) { draw(); save(); } } });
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
        const a = c.a, open = C.canServe(a), known = C.s.level >= formOf(a).level;
        if (c.open !== open) { c.open = open; c.shot.replaceChildren(open ? photo(formOf(a)) : icon("lock")); c.acts.hidden = !open; c.el.className = open ? "" : "locked"; }
        set(c.name, open ? `${a.form}: ${fmt(C.lv(a.id))}` : known ? a.form : "???");
        set(c.info, open ? `Each earns ${fmt(a.perSecond * C.rate.all)} per second` : `Can join at level ${C.clearedAt(a.form)}, after Dawn moves on`);
        if (!open) continue;
        const ok = C.canBuy(a);
        set(c.get, `Recruit for ${fmt(C.costOf(a))}`); c.get.className = ok ? "main" : ""; c.get.setAttribute("aria-disabled", !ok);
        const sells = C.making() && !!a.distributor, n = C.dist(a), free = C.lv(a.id) - n, can = C.canPromote(a);
        c.more.hidden = c.up.hidden = !sells;
        if (!sells) continue;
        const w = words().dist;
        set(c.more, `${plural(n, w)}, each earns ${fmt(a.perSecond * C.rate.all * G.distributors.times)} per second${ku() ? ` and ${fmt(a.dust)} ${D.dust.name}` : ""}`);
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

  /* ---------- tabs ---------- */
  let tab = "click", drawView = () => {};
  const nav = {}, locked = id => id === "army" && C.s.level < G.army.level, tabName = id => id === "army" ? words().army : G.tabs[id];
  for (const id of Object.keys(G.tabs)) {
    nav[id] = h("button", { onclick: () => locked(id) ? C.say(`The ${tabName("army")} opens at level ${G.army.level}`) : open(id) });
    $("nav").append(nav[id]);
  }
  function open(id) {
    tab = id;
    const [els, fn] = id === "army" ? army() : upgrades(id);
    $("view").replaceChildren(...els); $("view").scrollTop = 0; drawView = fn;
    draw();
  }
  function draw() {
    Music.set(C.fighting ? G.temu.name : ku() ? D.name : C.form().now.name);
    set($("points"), fmt(Math.floor(C.s.points)));
    set($("perClick"), `${fmt(C.rate.click)} per click,`);
    set($("perSec"), `${fmt(C.rate.sec)} per second`);
    $("productBox").hidden = !C.making();
    set($("product"), `${fmt(Math.floor(C.s.product))} ${words().product}`);
    set($("productRate"), `${fmt(C.productRate())} per second, XP x${C.xpTimes().toFixed(1)}`);
    if (iconKu !== ku()) { iconKu = ku(); $("productIcon").replaceChildren(iconKu ? productIcon(["#ff9a2e", "#e06a00", "#ffd29a", "#fff0dc"]) : productIcon()); $("productBox").classList.toggle("dust", iconKu); }
    drawDawn();
    for (const id in nav) {
      set(nav[id], locked(id) ? `${tabName(id)}: level ${G.army.level}` : tabName(id));
      nav[id].classList.toggle("locked", locked(id));
      nav[id].setAttribute("aria-pressed", id === tab);
    }
    document.body.classList.toggle("dawnku", ku());   // collectors turn orange like David Dust
    drawView(); drawTemu(); checkPeace();
  }

  /* ---------- reset ---------- */
  $("reset").onclick = () => popup("Reset the game?", "Dawn goes back to level 1, and you lose your Dawns, upgrades and army. You can't undo this.",
    [["Cancel"], ["Reset", () => { C.load(null); open("click"); save(); }, true]]);

  /* ---------- start ---------- */
  for (const k in G.colors) document.documentElement.style.setProperty("--" + k, G.colors[k]);
  titlePage();
  document.title = G.title; set($("title"), G.title); set($("currency"), G.currency);
  $("clicker").setAttribute("aria-label", "Click Dawn to earn " + G.currency);
  let iconKu = null;
  const showMusic = () => { set($("music"), Music.on ? "Music: on" : "Music: off"); $("music").setAttribute("aria-pressed", Music.on); };
  $("music").onclick = () => { Music.toggle(); showMusic(); };
  showMusic();
  open("click");
  // Saves from before Dawnku existed: anyone who already beat Temu Dawn is told right away.
  if (C.s.temu === "beaten" && !C.s.evolved)
    popup("Dawn can evolve!", `You beat ${G.temu.name}, so Dawn is ready to become ${D.name}.`, [["Evolve", evolve, true], ["Not yet"]]);

  let before = Date.now(), sinceSave = 0;
  setInterval(() => {
    const t = Date.now(), dt = Math.min(60, Math.max(0, (t - before) / 1e3));   // no big payout after the computer sleeps
    before = t;
    C.tick(dt);
    if ((sinceSave += dt) > 10) { sinceSave = 0; save(); }
    draw();
  }, 100);
  addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
}
