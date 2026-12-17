/* Everything you see. The rules are in core.js, the names and prices in config.js. */
"use strict";
{
  const $ = id => document.getElementById(id);
  const C = Core, G = GAME, fmt = C.fmt, now = () => Date.now();
  const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const pct = n => +(n * 100).toFixed(1) + "%";
  const bar = (el, f) => { el.style.width = Math.max(0, Math.min(1, f)) * 100 + "%"; };
  const calmMotion = matchMedia("(prefers-reduced-motion: reduce)");
  function clock(sec) {
    sec = Math.max(0, Math.ceil(sec));
    const m = Math.floor(sec / 60), hr = Math.floor(m / 60);
    return hr ? `${hr}h ${m % 60}m` : m ? `${m}:${String(sec % 60).padStart(2, "0")}` : sec + "s";
  }
  const length = sec => sec >= 3600 ? sec / 3600 + "h" : sec >= 60 ? sec / 60 + "m" : sec + "s";

  /* ---------- saving ---------- */
  try { C.load(JSON.parse(localStorage.getItem(G.saveKey))); } catch { /* first visit */ }
  function save() {
    C.s.last = now();
    try { localStorage.setItem(G.saveKey, JSON.stringify(C.s)); } catch { /* private window */ }
  }

  /* ---------- messages ---------- */
  C.say = text => {
    const el = h("div", null, text);
    $("toasts").append(el);
    while ($("toasts").children.length > 3) $("toasts").firstChild.remove();
    setTimeout(() => el.remove(), 4000);
  };
  function ask(title, text, yes, then) {
    set($("askTitle"), title); set($("askText"), text); set($("askYes"), yes);
    $("askYes").onclick = () => { $("ask").close(); then(); };
    $("ask").showModal();
  }
  for (const b of document.querySelectorAll("[data-close]")) b.onclick = () => b.closest("dialog").close();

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
  const tile = u => { const p = h("span", { class: "pic" }); putImage(p, u.image, b => b.append(icon(u.icon))); return p; };

  /* ---------- clicking ---------- */
  const pad = $("pad");
  function pop(text, x, y, crit) {
    const all = pad.querySelectorAll(".pop");
    if (all.length > 25) all[0].remove();
    const el = h("span", { class: "pop" + (crit ? " crit" : ""), "aria-hidden": "true" }, text);
    el.style.left = x + "px"; el.style.top = y + "px";
    pad.append(el);
    setTimeout(() => el.remove(), 800);
  }
  C.onClick = (r, e) => {
    const box = pad.getBoundingClientRect(), real = e && e.detail;   // 0 for keyboard clicks
    pop("+" + fmt(r.n),
      real ? e.clientX - box.left : box.width / 2 + (Math.random() - .5) * 160,
      real ? e.clientY - box.top - 20 : box.height / 2 + (Math.random() - .5) * 120, r.crit);
  };
  $("clicker").onclick = e => { C.onClick(C.click(), e); drawStage(); };
  // Holding Enter would click non-stop, so only the first press counts.
  $("clicker").onkeydown = e => { if (e.repeat) e.preventDefault(); };

  /* ---------- surprise bonus ---------- */
  let bonusIn = 30, bonusLeft = 0;
  function hideBonus() { $("bonus").hidden = true; bonusLeft = 0; bonusIn = C.bonusWait(); }
  function bonusTick(dt) {
    if (bonusLeft > 0) { bonusLeft -= dt; if (bonusLeft <= 0) hideBonus(); }
    else if (!document.hidden && (bonusIn -= dt) <= 0) {
      $("bonus").style.left = 14 + Math.random() * 72 + "%";
      $("bonus").style.top = (Math.random() < .5 ? 14 : 86) + "%";
      $("bonus").hidden = false; bonusLeft = 12;
    }
  }
  $("bonus").onclick = () => { C.catchBonus(); hideBonus(); draw(); };

  /* ---------- the left side ---------- */
  let scene = "", powerBtns = [], powerKey = "";
  function drawStage() {
    const s = C.s, r = C.rate, p = C.place(), boss = C.isBoss(), wait = C.waiting();
    set($("points"), fmt(Math.floor(s.points)));
    set($("dew"), fmt(s.dew));
    $("dewBox").hidden = !s.dew && s.night < 2;
    set($("perClick"), `${fmt(r.click * r.combo)} per click,`);
    set($("perSec"), `${fmt(r.sec)} per second`);
    const f = wait ? 0 : 1 - s.hp / C.maxHp();
    $("scene").style.setProperty("--f", f.toFixed(3));
    if (scene !== p.name) {
      scene = p.name;
      for (const [k, v] of [["--a", p.sky[0]], ["--b", p.sky[1]], ["--land", p.land]]) $("scene").style.setProperty(k, v);
    }
    set($("nightName"), `${p.name}, ${boss ? "the Long Night" : `night ${(s.night - 1) % 5 + 1} of 5`}`);
    set($("nightInfo"), s.boss > 0 ? clock(s.boss) + " left" : wait ? "waiting for you" : fmt(Math.max(0, s.hp)) + " dark left");
    bar($("nightBar"), f);
    $("bossBtn").hidden = !wait;
    set($("bossBtn"), `Face the Long Night (${fmt(C.maxHp())} dark in ${C.bossTime()}s)`);
    const on = C.combo >= 1;
    $("combo").classList.toggle("off", !on);
    bar($("comboBar"), C.combo / r.comboMax);
    set($("comboText"), on ? `Combo ${Math.floor(C.combo)}: clicks x${r.combo.toFixed(2)}` : "Click fast to build a combo");

    const key = G.powers.map(x => C.lv(x.id)).join();
    if (key !== powerKey) {
      powerKey = key;
      powerBtns = G.powers.filter(x => C.lv(x.id)).map(x => ({ x, el: h("button", { onclick: () => { C.usePower(x); draw(); } }, x.name, h("small")) }));
      $("powers").replaceChildren(...powerBtns.map(b => b.el));
    }
    for (const { x, el } of powerBtns) {
      const w = s.power[x.id] || { end: 0, ready: 0 }, act = w.end > now(), cool = !act && w.ready > now();
      el.className = act ? "on" : cool ? "wait" : "";
      el.setAttribute("aria-disabled", act || cool);
      set(el.lastChild, act ? clock((w.end - now()) / 1e3) + " left" : cool ? "in " + clock((w.ready - now()) / 1e3) : "ready");
    }
  }
  $("bossBtn").onclick = () => { C.startBoss(); draw(); $("clicker").focus({ preventScroll: true }); };

  /* ---------- shared pieces for the right side ---------- */
  let amount = "1", buildTab = "click";
  const perkWhat = {
    all: u => `Everything x${u.adds}, forever`, offline: u => `+${pct(u.adds)} earned while away`,
    start: u => `Start each run with ${fmt(C.startPoints(Math.min(u.max, C.lv(u.id) + 1), u))} ${G.currency}`,
    auto: u => `+${u.adds} free click a second`, harvest: () => "The garden harvests and replants itself",
    combo: u => `Combos can go ${u.adds} higher`, light: u => `+${pct(u.adds)} light against nights`,
    dew: u => `+${pct(u.adds)} dew from everything`,
  };
  const helperName = id => G.helpers.find(x => x.id === id)?.name || id;
  const what = {
    click: u => `+${fmt(u.adds)} per click`,
    helpers: u => `+${fmt(u.perSecond * C.rate.each[u.id] * C.rate.all)} per second each`,
    boosts: u => u.type === "click" ? `Clicks earn x${u.amount}` : u.type === "all" ? `Everything earns x${u.amount}`
      : u.type === "share" ? `Clicks also earn ${pct(u.amount)} of your per second` : `${helperName(u.target)} earns x${u.amount}`,
    luck: u => ({
      critChance: () => `+${pct(u.adds)} critical chance (now ${pct(C.rate.critChance)})`,
      critPower: () => `Critical clicks +x${u.adds} (now x${+C.rate.critPower.toFixed(1)})`,
      bonusRate: () => `Surprises appear ${pct(u.adds)} more often`, bonusPower: () => `Surprises are worth ${pct(u.adds)} more`,
    })[u.type](),
    powers: u => u.type === "hurry" ? `Plants and trips skip ${length(u.amount)}`
      : (u.type === "auto" ? `${u.amount} free clicks a second` : u.type === "click" ? `Clicks x${u.amount}` : `Everything x${u.amount}`) + ` for ${u.seconds}s`,
    stars: u => perkWhat[u.type](u),
  };
  const starWord = n => n === 1 ? G.stars.name.replace(/s$/, "") : G.stars.name;

  // A list of things to buy. Returns [element, draw function].
  function shopList(name) {
    const t = C.SHOP[name], rows = t.items.map(u => {
      const w = h("span", { class: "what" }), price = h("span"), info = h("small");
      const el = h("button", { class: "item", onclick: () => { if (C.buy(u, t, amount)) { draw(); save(); } } },
        tile(u), h("span", null, h("b", null, u.name), w), h("span", { class: "price" }, price, info));
      return { u, el, w, price, info };
    });
    return [h("div", { class: "list" }, rows.map(r => r.el)), () => {
      for (const { u, el, w, price, info } of rows) {
        const d = C.deal(u, t, amount);
        set(w, what[name](u));
        set(price, d.done ? (t.once ? "Owned" : "Maxed") : fmt(d.cost));
        set(info, t.once ? "" : (d.n > 1 ? `buy ${d.n}, ` : "") + `level ${C.lv(u.id)}` + (u.max ? `/${u.max}` : ""));
        el.classList.toggle("no", !d.ok && !d.done);
        el.classList.toggle("done", !!d.done);
        el.setAttribute("aria-disabled", !d.ok);
      }
    }];
  }
  const choice = (list, get, pick, cls) => {
    const btns = list.map(([id, ...kids]) => h("button", { onclick: () => { pick(id); draw(); } }, ...kids));
    return [h("div", { class: cls, role: "group" }, btns), () => btns.forEach((b, i) => b.setAttribute("aria-pressed", list[i][0] === get()))];
  };

  /* ---------- sections: each returns [elements, draw function] ---------- */
  const SVG = "http://www.w3.org/2000/svg";
  function plantArt(color) {
    const s = document.createElementNS(SVG, "svg");
    s.setAttribute("viewBox", "0 0 80 80"); s.setAttribute("aria-hidden", "true");
    const petals = [0, 60, 120, 180, 240, 300].map(a => `<ellipse cx="40" cy="20" rx="7" ry="11" transform="rotate(${a} 40 30)"/>`).join("");
    s.innerHTML = `<g class="plant"><path d="M40 72V32" stroke="#2f7a45" stroke-width="5" stroke-linecap="round"/><path d="M40 60Q24 60 20 46 36 46 40 60ZM40 54Q56 54 60 40 44 40 40 54Z" fill="#48a35f"/><g class="flower" stroke="#2a1533" stroke-width="2">${petals}<circle cx="40" cy="30" r="7" fill="#ffc63a"/></g></g><path d="M8 80Q12 66 40 66T72 80Z" fill="#6b3f2c"/>`;
    s.querySelector(".flower").setAttribute("fill", color);
    return s;
  }
  function slotView(name) {                // the garden and the trips work the same way
    const garden = name === "garden", s = C.s, all = C.kinds[name], list = Object.values(all);
    const field = garden ? "seed" : "route";
    const cards = list.map(k => {
      const gives = [k.dew && `${k.dew} dew`, k.minutes && G.currency, k.relics && (k.relics < 1 ? `${pct(k.relics)} relic` : `${k.relics} relic${k.relics > 1 ? "s" : ""}`)].filter(Boolean).join(", ");
      const note = h("small");
      const el = h("button", { onclick: () => { if (C.s.night >= k.night) { C.s[field] = k.id; draw(); } } }, h("b", null, k.name), h("span", null, gives), note);
      return { k, el, note };
    });
    const slots = C.growing[name]().map((p, i) => {
      const art = h("span", { class: "art" }), title = h("b"), info = h("small"), fill = h("i");
      const el = h("button", { class: "slot", onclick: () => {
        if (C.ready(name, i)) C.collect(name, i); else C.start(name, i, C.s[field]);
        draw(); save();
      } }, art, h("span", null, title, info, h("span", { class: "bar" }, fill)));
      return { i, el, art, title, info, fill, kind: null };
    });
    const go = h("button", { class: "main", onclick: () => { C.again(name); draw(); save(); } }, garden ? "Harvest and replant all" : "Collect and send all");
    const more = h("button", { onclick: () => { C.addSlot(name); build(); draw(); save(); } });
    return [[
      h("h2", null, garden ? "Pick a seed" : "Pick a trip"), h("div", { class: "kinds" }, cards.map(c => c.el)),
      h("div", { class: "row" }, go, more),
      h("div", { class: garden ? "slots" : "slots crews" }, slots.map(x => x.el)),
    ], () => {
      const st = C.s;
      for (const { k, el, note } of cards) {
        const open = st.night >= k.night;
        el.classList.toggle("locked", !open); el.setAttribute("aria-disabled", !open);
        el.setAttribute("aria-pressed", st[field] === k.id);
        set(note, open ? length(k.seconds) : `Unlocks at night ${k.night}`);
      }
      for (const x of slots) {
        const p = C.growing[name]()[x.i], k = all[p.kind], ok = C.ready(name, x.i), f = k ? 1 - Math.max(0, p.left) / k.seconds : 0;
        if (x.kind !== p.kind) {
          x.kind = p.kind;
          x.art.replaceChildren(garden ? plantArt(k ? k.color : "#fff") : icon(k ? "boat" : "people"));
          x.el.classList.toggle("empty", !k);
        }
        x.el.style.setProperty("--g", (k ? .25 + f * .75 : 0).toFixed(2));
        x.el.style.setProperty("--bloom", ok ? 1 : f > .6 ? .5 : 0);
        x.el.classList.toggle("ready", ok);
        const crew = garden ? "" : G.trips.crewNames[x.i] || "Dawn Crew";
        set(x.title, garden ? (k ? k.name : "Empty plot") : `${crew}, level ${p.done + 1}`);
        set(x.info, ok ? (garden ? "Ready to harvest" : `Back from ${k.name}`) : k ? (garden ? "" : k.name + ", ") + clock(p.left / (garden ? C.rate.grow : C.rate.trip)) + " left"
          : garden ? `Plant ${all[st.seed].name}` : `Send on ${all[st.route].name}`);
        bar(x.fill, f);
      }
      const full = C.slotsFull(name);
      more.hidden = full;
      if (!full) { const c = C.slotCost(name); set(more, `${garden ? "Add a plot" : "Hire a crew"} for ${fmt(c)} dew`); more.setAttribute("aria-disabled", st.dew < c); }
    }];
  }

  const relicWhat = {
    all: n => `Everything +${pct(n)}`, click: n => `Clicks +${pct(n)}`, helpers: n => `Helpers +${pct(n)}`, light: n => `Light against nights +${pct(n)}`,
    critChance: n => `Critical chance +${pct(n)}`, critPower: n => `Critical clicks +x${n}`, combo: n => `Combos go ${n} higher`, dew: n => `Dew +${pct(n)}`,
    grow: n => `Plants grow ${pct(n)} faster`, trip: n => `Trips go ${pct(n)} faster`, bonusRate: n => `Surprises ${pct(n)} more often`, boss: n => `Long Nights last ${n}s longer`,
  };
  let stopGame = null;

  const SECTIONS = {
    build() {
      const tabs = choice(Object.entries(G.buildTabs), () => buildTab, id => { buildTab = id; build(); }, "chips");
      const amt = choice([["1", "x1"], ["10", "x10"], ["max", "Max"]], () => amount, v => { amount = v; }, "amounts");
      const once = C.SHOP[buildTab].once, list = shopList(buildTab);
      return [[h("div", { class: "tools" }, tabs[0], !once && amt[0]), list[0]], () => { tabs[1](); amt[1](); list[1](); }];
    },

    nights() {
      const cards = G.places.map(p => {
        const note = h("small"), el = h("li", { "--a": p.sky[0], "--b": p.sky[1], "--land": p.land }, h("div", { class: "mini" }, h("i")), h("b", null, p.name), note);
        return { el, note };
      });
      const auto = h("input", { type: "checkbox", id: "autoBoss", onchange: e => { C.s.autoBoss = e.target.checked; save(); } });
      const sum = h("p", { class: "sum" });
      return [[sum, h("label", { class: "check", for: "autoBoss" }, auto, "Face Long Nights automatically"), h("ol", { class: "places" }, cards.map(c => c.el))], () => {
        const at = C.places(), n = G.places.length;
        auto.checked = C.s.autoBoss;
        set(sum, `${C.s.nights} nights beaten. ${at} place${at === 1 ? "" : "s"} freed: everything +${pct(at * G.nights.placeBonus)}.`);
        cards.forEach(({ el, note }, i) => {
          const times = Math.floor((at - i + n - 1) / n), here = at % n === i;
          el.className = here ? "here" : times ? "free" : "dark";
          set(note, here ? `Night ${(C.s.night - 1) % 5 + 1} of 5` : times > 1 ? `Freed ${times} times` : times ? "Freed" : "Still dark");
        });
      }];
    },

    garden: () => slotView("garden"),
    trips: () => slotView("trips"),

    relics() {
      const R = G.relics, chest = h("button", { class: "main", onclick: () => { C.openChest(); draw(); save(); } }), sum = h("p", { class: "sum" });
      const tiles = R.list.map(r => {
        const name = h("b"), w = h("span"), note = h("small"), pic = h("span", { class: "pic" });
        return { r, name, w, note, pic, seen: null, el: h("li", { "--r": R.rarities[r.rarity].color }, pic, name, w, note) };
      });
      return [[
        h("div", { class: "row" }, chest),
        h("p", { class: "hint" }, "Chances: " + R.rarities.map(x => `${x.name} ${pct(x.chance)}`).join(", ") + ". Long Nights and trips give relics too."),
        sum, h("ul", { class: "relics" }, tiles.map(t => t.el)),
      ], () => {
        const c = C.chestCost(), have = R.list.filter(r => C.s.relics[r.id]).length;
        set(chest, `Open a relic chest for ${fmt(c)} dew`); chest.setAttribute("aria-disabled", C.s.dew < c);
        set(sum, `${have} of ${R.list.length} relics found`);
        for (const t of tiles) {
          const n = C.s.relics[t.r.id] || 0;
          if (t.seen !== !!n) { t.seen = !!n; t.pic.replaceChildren(icon(n ? t.r.icon : "lock")); t.el.className = n ? "" : "unknown"; }
          set(t.name, n ? t.r.name : "Not found yet");
          set(t.w, n ? relicWhat[t.r.type](+(n * t.r.adds).toFixed(3)) : "");
          set(t.note, R.rarities[t.r.rarity].name + (n ? n >= R.maxLevel ? ", max level" : `, level ${n}` : ""));
        }
      }];
    },

    play() {
      const area = h("div", { class: "arena", hidden: true }), cards = G.play.games.map(g => {
        const note = h("small"), el = h("button", { class: "item", onclick: () => open(g) }, tile(g), h("span", null, h("b", null, g.name), h("span", { class: "what" }, g.text)), h("span", { class: "price" }, "Play", note));
        return { g, el, note };
      });
      const list = h("div", { class: "list" }, cards.map(c => c.el));
      function open(g) {
        list.hidden = true; area.hidden = false;
        const box = h("div");
        const quit = h("button", { onclick: close }, "Leave");
        area.replaceChildren(h("h2", null, g.name), box, h("div", { class: "row" }, quit));
        stopGame = GAMES[g.id](box, (score, text) => {
          stopGame = null;
          const got = C.finishGame(g.id, score);
          box.replaceChildren(h("p", { class: "result" }, text), h("p", null, got ? `You earned ${got.dew} dew and ${fmt(got.n)} ${G.currency}.` : `Just for fun this time. Prizes are back in ${clock((C.s.playAt[g.id] - now()) / 1e3)}.`));
          quit.before(h("button", { class: "main", onclick: () => open(g) }, "Play again"));
          set(quit, "All games"); draw(); save();
        });
        area.scrollIntoView({ block: "nearest" });
      }
      function close() { stopGame?.(); stopGame = null; area.hidden = true; list.hidden = false; }
      return [[area, list], () => {
        for (const { g, note } of cards) { const w = (C.s.playAt[g.id] || 0) - now(); set(note, w > 0 ? `prize in ${clock(w / 1e3)}` : "prize ready"); }
      }];
    },

    goals() {
      const goals = [0, 1, 2].map(i => {
        const text = h("b"), info = h("small"), fill = h("i");
        const get = h("button", { onclick: () => { if (C.goalAt(C.s.goals[i]) >= C.s.goals[i].n) C.claim(i); else C.skip(i); draw(); save(); } });
        return { text, info, fill, get, el: h("li", null, h("div", null, text, info, h("div", { class: "bar" }, fill)), get) };
      });
      const sum = h("p", { class: "sum" }), cups = G.trophies.map(t => {
        const w = h("span"), fill = h("i"), pips = h("small");
        return { t, w, fill, pips, el: h("li", null, h("b", null, t.name), pips, w, h("div", { class: "bar" }, fill)) };
      });
      return [[h("ul", { class: "goals" }, goals.map(g => g.el)), h("h2", null, "Trophies"), sum, h("ul", { class: "cups" }, cups.map(c => c.el))], () => {
        goals.forEach((x, i) => {
          const g = C.s.goals[i]; x.el.hidden = !g; if (!g) return;
          const at = C.goalAt(g), ok = at >= g.n, def = G.goals.find(d => d.stat === g.stat);
          set(x.text, def.text.replace("{n}", fmt(g.n))); set(x.info, `${fmt(at)} of ${fmt(g.n)}`);
          bar(x.fill, at / g.n); set(x.get, ok ? "Claim" : "Swap"); x.get.className = ok ? "main" : "";
        });
        const n = C.trophyCount(), all = G.trophies.reduce((t, a) => t + a.at.length, 0);
        set(sum, `${n} of ${all} won: everything +${pct(n * G.trophyBonus)}`);
        for (const { t, w, fill, pips } of cups) {
          const v = C.s[t.stat], won = t.at.filter(a => v >= a).length, next = t.at[won];
          set(pips, `${won}/${t.at.length}`); set(w, next ? `${fmt(v)} of ${fmt(next)} ${t.text}` : `${fmt(v)} ${t.text}`); bar(fill, next ? v / next : 1);
        }
      }];
    },

    eternal() {
      const big = h("strong"), text = h("p"), btn = h("button", { onclick: askRestart }), list = shopList("stars");
      return [[h("div", { class: "restart" }, big, text, btn), list[0]], () => {
        const gain = C.starGain(), name = G.stars.name, left = C.s.stars - C.s.starsSpent;
        set(big, `${fmt(left)} ${starWord(left)} to spend`);
        set(text, `${fmt(C.s.stars)} earned so far: everything +${pct(C.s.stars * G.stars.eachAdds)}. Next one at ${fmt((gain + 1) ** (1 / G.stars.power) * G.stars.needs)} ${G.currency} this run (now ${fmt(C.s.run)}).`);
        set(btn, gain ? `Start over for ${fmt(gain)} ${starWord(gain)}` : "Not enough yet"); btn.setAttribute("aria-disabled", !gain);
        list[1]();
      }];
    },
  };
  function askRestart() {
    const gain = C.starGain();
    if (!gain) return;
    ask("Start over?", `You get ${fmt(gain)} ${starWord(gain)}. Your ${G.currency} and everything in ${G.sections.build.name} go back to zero. You keep your nights, garden, crews, relics, dew, trophies and ${G.sections.eternal.name} upgrades.`,
      "Start over", () => { C.restart(); hideBonus(); draw(); save(); });
  }

  /* ---------- moving between sections ---------- */
  let section = "build", drawView = () => {};
  const nav = {};
  for (const [id, d] of Object.entries(G.sections)) {
    nav[id] = h("button", { onclick: () => go(id) });
    nav[id].open = null;
    $("nav").append(nav[id]);
  }
  function go(id) {
    if (!C.unlocked(id)) return C.say(`Beat night ${G.sections[id].night - 1} to unlock ${G.sections[id].name}`);
    section = id; build(); $("view").scrollTop = 0; draw();
  }
  function build() {
    stopGame?.(); stopGame = null;
    const [els, fn] = SECTIONS[section]();
    $("view").replaceChildren(...els); drawView = fn;
    set($("about"), G.sections[section].text);
  }
  const anyReady = name => C.growing[name]().some((p, i) => C.ready(name, i) || !p.kind);
  const canBuy = name => { const t = C.SHOP[name]; return t.items.some(u => C.left(u, t) > 0 && C.costOf(u, t, 1) <= C.wallet(t)); };
  const todo = {
    build: () => Object.keys(G.buildTabs).some(canBuy), nights: () => C.waiting(), garden: () => anyReady("garden"), trips: () => anyReady("trips"),
    relics: () => C.s.dew >= C.chestCost(), play: () => G.play.games.some(g => (C.s.playAt[g.id] || 0) <= now()),
    goals: () => C.s.goals.some(g => C.goalAt(g) >= g.n), eternal: () => canBuy("stars"),
  };
  function drawNav() {
    for (const id in nav) {
      const b = nav[id], open = C.unlocked(id), d = G.sections[id];
      if (b.open !== open) { b.open = open; b.replaceChildren(icon(open ? d.icon : "lock"), open ? d.name : `Night ${d.night}`); b.classList.toggle("locked", !open); b.setAttribute("aria-label", open ? d.name : `${d.name}, unlocks at night ${d.night}`); }
      b.setAttribute("aria-pressed", id === section);
      b.classList.toggle("can", open && todo[id]());
    }
  }
  function draw() { C.calc(); drawStage(); drawNav(); drawView(); }

  /* ---------- menu ---------- */
  $("menuBtn").onclick = () => {
    const s = C.s, data = [["All-time " + G.currency, fmt(s.total)], ["Clicks", fmt(s.clicks)], ["Best combo", fmt(s.bestCombo)],
      ["Nights beaten", fmt(s.nights)], ["Relics found", fmt(s.found)], ["Times started over", fmt(s.restarts)]];
    $("stats").replaceChildren(...data.map(([k, v]) => h("div", null, h("dt", null, k), h("dd", null, v))));
    s.last = now();
    $("saveText").value = btoa(JSON.stringify(s));
    $("menu").showModal();
  };
  $("copySave").onclick = async () => {
    // The clipboard needs https or localhost, so fall back to selecting the text.
    try { await navigator.clipboard.writeText($("saveText").value); $("menu").close(); C.say("Copied"); }
    catch { $("saveText").select(); }
  };
  function reload(d) { C.load(d); hideBonus(); section = "build"; build(); draw(); save(); }
  $("loadSave").onclick = () => {
    let d;
    try { d = JSON.parse(atob($("saveText").value.trim())); } catch { /* handled below */ }
    $("menu").close();
    if (!d || typeof d.points !== "number") return C.say("That save code doesn't work");
    ask("Load this save?", "It replaces your progress in this browser.", "Load it", () => { reload(d); C.say("Save loaded"); });
  };
  $("reset").onclick = () => {
    $("menu").close();
    ask("Erase all progress?", "Everything goes back to the very start. You can't undo this.", "Erase it", () => reload(null));
  };

  /* ---------- start ---------- */
  for (const k in G.colors) document.documentElement.style.setProperty("--" + k, G.colors[k]);
  document.title = G.title; set($("title"), G.title); set($("currency"), G.currency);
  if (G.images.background) {
    $("scene").classList.add("photo");
    $("scene").style.backgroundImage = `url("${new URL(G.images.background, document.baseURI).href}")`;
  }
  const big = $("clicker");
  big.setAttribute("aria-label", "Click to earn " + G.currency);
  big.classList.toggle("cutout", !!G.images.clicker && G.pictureFit === "contain");
  putImage(big, G.images.clicker, (box, broken) => {
    box.classList.remove("cutout");
    box.innerHTML = `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="8" width="38" height="32" rx="4"/><circle cx="16" cy="19" r="4"/><path d="m6 36 12-11 8 7 7-7 9 9"/></svg><span></span>`;
    box.lastChild.textContent = broken ? "Can't find " + G.images.clicker : "Your picture here";
  });
  $("bonus").setAttribute("aria-label", "Catch the surprise");
  putImage($("bonus"), G.images.bonus, box => box.append(icon("gift")));

  C.onWin = () => { if (!calmMotion.matches) { const p = $("scene"); p.classList.remove("win"); void p.offsetWidth; p.classList.add("win"); } };
  if (C.s.total) C.away((now() - C.s.last) / 1e3);
  build(); draw();

  let before = now(), sinceSave = 0;
  setInterval(() => {
    const t = now(), dt = Math.max(0, (t - before) / 1e3);
    before = t;
    if (dt > 300) C.away(dt);              // the computer was asleep
    else { C.tick(dt); bonusTick(dt); }
    if ((sinceSave += dt) > 10) { sinceSave = 0; save(); }
    draw();
  }, 100);
  addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
}
