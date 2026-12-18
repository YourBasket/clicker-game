/* Everything you see. The rules are in core.js, the names and prices in config.js. */
"use strict";
{
  const $ = id => document.getElementById(id);
  const C = Core, G = GAME, fmt = C.fmt;
  const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };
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

  /* ---------- Dawn: the next form slowly fades in over the current one ----------
     If the next form has "first" pieces (like glasses, then a hat), each one gets
     an equal share of the time, and the full picture fades in last. */
  let shown = -1, layers = [];
  function drawDawn() {
    const f = C.form();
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
    set($("stageOf"), `Stage ${f.i + 1} of ${G.forms.length}`);
    set($("levelNum"), fmt(C.s.level));
    $("levelBar").style.width = C.s.xp / C.needXp(C.s.level) * 100 + "%";
    set($("levelXp"), `${fmt(C.s.xp)} of ${fmt(C.needXp(C.s.level))} XP`);
    set($("nextLabel"), f.next ? `Next: ${f.next.name} (${f.next.how}, level ${f.next.level})` : "Next: coming soon");
    set($("nextPct"), f.next ? Math.floor(f.part * 100) + "%" : "Final form");
    $("nextBar").style.width = (f.next ? f.part : 1) * 100 + "%";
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
      set(title, `${fmt(size)} Dawn Servant${size === 1 ? "" : "s"}, earning ${fmt(C.rate.army)} per second`);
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
        set(c.more, `${fmt(n)} distributor${n === 1 ? "" : "s"}, each earns ${fmt(a.perSecond * C.rate.all * G.distributors.times)} per second`);
        set(c.up, free ? `Make a distributor for ${fmt(C.distCost(a))}` : C.lv(a.id) ? "All are distributors" : "Recruit one first");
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
      else if (C.s.temu === "on") popup(`${T.name} won the fight`, `She went from ${share(before)} to ${share(C.s.share)} of your ${G.product.name} market.`, [["Keep Producing", null, true]], T.still);
    });
  }
  // What Dawn evolves into hasn't been decided yet.
  function evolve() { popup("Coming soon", "Dawn's next evolution isn't ready yet.", [["OK", null, true]]); }
  C.onTakeover = lost => {
    save(); open(tab);
    const f = C.form();
    popup(`${T.name} took over the whole market!`, `Dawn devolved back into ${f.now.name} and lost all of her ${G.product.name}. ${lost ? `The ${fmt(lost)} servant${lost === 1 ? " who was a distributor" : "s who were distributors"} left the army. ` : ""}You keep your Dawns, upgrades and the rest of your army. Reach ${G.product.form} again to start your market back up.`, [["Rebuild", null, true]], T.still);
  };
  function drawTemu() {
    const on = C.s.temu === "on";
    $("market").hidden = !on; $("evolve").hidden = C.s.temu !== "beaten";
    document.querySelector(".stage").classList.toggle("war", on || C.s.temu === "beaten");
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
  const nav = {}, locked = id => id === "army" && C.s.level < G.army.level;
  for (const id of Object.keys(G.tabs)) {
    nav[id] = h("button", { onclick: () => locked(id) ? C.say(`The ${G.tabs.army} opens at level ${G.army.level}`) : open(id) });
    $("nav").append(nav[id]);
  }
  function open(id) {
    tab = id;
    const [els, fn] = id === "army" ? army() : upgrades(id);
    $("view").replaceChildren(...els); $("view").scrollTop = 0; drawView = fn;
    draw();
  }
  function draw() {
    Music.set(C.fighting ? G.temu.name : C.form().now.name);
    set($("points"), fmt(Math.floor(C.s.points)));
    set($("perClick"), `${fmt(C.rate.click)} per click,`);
    set($("perSec"), `${fmt(C.rate.sec)} per second`);
    $("productBox").hidden = !C.making();
    set($("product"), `${fmt(Math.floor(C.s.product))} ${G.product.name}`);
    set($("productRate"), `${fmt(G.product.perSecond)} per second, XP x${C.xpTimes().toFixed(1)}`);
    drawDawn();
    for (const id in nav) {
      set(nav[id], locked(id) ? `${G.tabs[id]}: level ${G.army.level}` : G.tabs[id]);
      nav[id].classList.toggle("locked", locked(id));
      nav[id].setAttribute("aria-pressed", id === tab);
    }
    drawView(); drawTemu();
  }

  /* ---------- reset ---------- */
  $("reset").onclick = () => popup("Reset the game?", "Dawn goes back to level 1, and you lose your Dawns, upgrades and army. You can't undo this.",
    [["Cancel"], ["Reset", () => { C.load(null); open("click"); save(); }, true]]);

  /* ---------- start ---------- */
  for (const k in G.colors) document.documentElement.style.setProperty("--" + k, G.colors[k]);
  document.title = G.title; set($("title"), G.title); set($("currency"), G.currency);
  $("clicker").setAttribute("aria-label", "Click Dawn to earn " + G.currency);
  $("productIcon").append(productIcon());
  const showMusic = () => { set($("music"), Music.on ? "Music: on" : "Music: off"); $("music").setAttribute("aria-pressed", Music.on); };
  $("music").onclick = () => { Music.toggle(); showMusic(); };
  showMusic();
  open("click");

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
