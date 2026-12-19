/* The rules of the game: no drawing in here. Names and numbers are in config.js. */
"use strict";
const Core = (() => {
  const G = GAME, D = G.dawnku, C = { say() {}, onForm() {}, onTakeover() {}, onAura() {}, fighting: false, G };   // ui.js fills these in
  const num = v => typeof v === "number" && isFinite(v) && v >= 0 ? v : 0;
  let s, rate = {};

  /* ---------- saved state ---------- */
  // Older saves had the forms at other levels. This keeps Dawn just as far along.
  const OLD = [1, 5, 12, 22, 35, 50, 60], NEW = [1, 10, 20, 30, 40, 50, 60];
  function moved(level) {
    const i = OLD.findIndex((l, k) => level >= l && level < OLD[k + 1]);
    return i < 0 ? level : Math.floor(NEW[i] + (level - OLD[i]) / (OLD[i + 1] - OLD[i]) * (NEW[i + 1] - NEW[i]) + 1e-9);
  }
  // Turns anything (nothing, an older save) into a safe, complete state.
  function clean(d) {
    d = d && typeof d === "object" ? d : {};
    if (d.level && d.v !== 2) d = { ...d, level: moved(num(d.level)), best: moved(Math.max(num(d.level), num(d.best))), xp: 0 };
    const n = { v: 2, points: num(d.points), level: Math.max(1, Math.floor(num(d.level))), xp: 0, product: num(d.product), levels: {}, distributors: {} };
    n.level = Math.min(n.level, G.levels.max);
    n.best = Math.min(G.levels.max, Math.max(n.level, Math.floor(num(d.best))));   // the highest level ever reached
    n.peace = d.peace === true;   // the max level message has been shown
    n.temu = ["on", "beaten"].includes(d.temu) ? d.temu : "";  // "" = she hasn't shown up yet
    n.share = n.temu === "on" ? Math.min(.999, num(d.share)) : 0;
    n.evolved = d.evolved === true && n.temu === "beaten";   // she has become Dawnku
    // The Aura Farm: for each aura, which Dawn is in it, seconds left, and seconds of regenerating left.
    n.farm = D.auras.map((_, i) => {
      const f = (Array.isArray(d.farm) && d.farm[i]) || {}, who = G.army.servants.some(a => a.id === f.who) ? f.who : "";
      return { who, left: who ? Math.min(D.farm.seconds, num(f.left)) : 0, rest: Math.min(D.farm.rest, num(f.rest)) };
    });
    n.rebuild = n.temu ? 0 : Math.min(n.best, Math.floor(num(d.rebuild)));   // the level she was at when the market fell
    n.xp = n.level >= G.levels.max ? 0 : Math.min(num(d.xp), xpFor(n.level, n.rebuild) * .999);
    for (const u of [...G.click, ...G.helpers, ...G.boosts, ...G.army.servants]) n.levels[u.id] = Math.floor(num((d.levels || {})[u.id]));
    for (const a of G.army.servants) if (n.best < clearedAt(a.form, n)) n.levels[a.id] = 0;
    for (const a of G.army.servants) n.distributors[a.id] = a.distributor ? Math.min(n.levels[a.id], Math.floor(num((d.distributors || {})[a.id]))) : 0;
    return n;
  }
  const lv = id => s.levels[id] || 0;
  const dist = a => s.distributors[a.id] || 0;

  /* ---------- what you earn ---------- */
  function calc() {
    let all = 1, click = 1, share = 0;
    const each = {};
    for (const b of G.boosts) if (lv(b.id)) {
      if (b.type === "all") all *= b.amount;
      if (b.type === "click") click *= b.amount;
      if (b.type === "share") share += b.amount;
      if (b.type === "helper") each[b.target] = (each[b.target] || 1) * b.amount;
    }
    const army = G.army.servants.reduce((t, a) => t + (lv(a.id) + dist(a) * (G.distributors.times - 1)) * a.perSecond * farmBoost(a), 0);
    const base = G.helpers.reduce((t, h) => t + lv(h.id) * h.perSecond * (each[h.id] || 1), 0) + army;
    rate = {
      all, each, army: army * all, sec: base * all,
      click: ((1 + G.click.reduce((t, u) => t + lv(u.id) * u.adds, 0)) * click + base * share) * all,
    };
  }

  /* ---------- levels and forms ---------- */
  const STEPS = Object.entries(G.levels.xp).map(([l, n]) => [+l, n]).sort((a, b) => a[0] - b[0]);
  function curve(level) {
    let i = 1;
    while (i < STEPS.length - 1 && STEPS[i][0] < level) i++;
    const [l0, x0] = STEPS[i - 1], [l1, x1] = STEPS[i];
    return Math.round(x0 * (x1 / x0) ** ((level - l0) / (l1 - l0)));
  }
  const xpFor = (level, rebuild) => level < rebuild ? Math.max(curve(level), Math.round(curve(rebuild) * G.levels.rebuild)) : curve(level);
  const needXp = level => xpFor(level, s.rebuild);
  const formAt = level => G.forms.reduce((at, f, i) => f.level <= level ? i : at, 0);
  // Where the change is: Dawn's form now, the next one, and how far along (0 to 1).
  function form() {
    const i = formAt(s.level), now = G.forms[i], next = G.forms[i + 1];
    if (!next) return { i, now, next: null, part: 0 };
    // Every level counts the same, so the change stays gradual even as levels get bigger.
    return { i, now, next, part: (s.level - now.level + s.xp / needXp(s.level)) / (next.level - now.level) };
  }
  function addXp(n) {
    const first = s.level, best = s.best, max = G.levels.max;
    if (first >= max) { s.xp = 0; return; }
    s.xp += n * xpTimes();
    while (s.level < max && s.xp >= needXp(s.level)) s.xp -= needXp(s.level++);
    if (s.level >= max) s.xp = 0;
    if (s.level === first) return;
    s.best = Math.max(best, s.level);
    if (s.level >= s.rebuild) s.rebuild = 0;
    for (const a of G.army.servants) if (clearedAt(a.form) > best && canServe(a)) C.say(`Dawn moved on from ${a.form}, so ${a.form}s can join the Dawn Army!`);
    const i = formAt(s.level);
    if (i > formAt(first)) { C.say(`${G.forms[i].how} complete: ${G.forms[i].name}!`); C.onForm(); }
    if (s.evolved && auraAt(s.level) > auraAt(first)) C.onAura(auraAt(s.level));
    if (first < productAt && making()) C.say(`${G.product.form} has started making ${G.product.name}!`);
  }

  /* ---------- the Dawn Army ---------- */
  // A form can join once Dawn has moved on to the one after it. The last form
  // can join once she has evolved into Dawnku.
  const clearedAt = (name, st = s) => G.forms[G.forms.findIndex(f => f.name === name) + 1]?.level ?? (st.evolved ? G.temu.level : Infinity);
  const canServe = a => s.best >= clearedAt(a.form);
  const armySize = () => G.army.servants.reduce((t, a) => t + lv(a.id), 0);

  /* ---------- Product and distributors ---------- */
  const productAt = G.forms.find(f => f.name === G.product.form).level;
  const making = () => s.level >= productAt;
  const xpTimes = () => !making() ? 1 : s.evolved ? Math.min(D.dust.most, 1 + s.product / D.dust.boost) : Math.min(G.product.most, 1 + s.product / G.product.boost);
  const dustRate = () => s.evolved ? G.army.servants.reduce((t, a) => t + dist(a) * (a.dust || 0) * farmBoost(a), 0) : 0;

  /* ---------- the Aura Farm ---------- */
  const farmSlot = a => s.farm ? s.farm.findIndex(f => f.who === a.id && f.left > 0) : -1;   // the aura this Dawn is in, or -1
  const farmBoost = a => { const i = farmSlot(a); return i < 0 ? 1 : D.auras[i].boost; };
  const farmOpenAt = i => D.auras[i + 1]?.level ?? G.levels.max;      // once Dawn moves past it
  const farmOpen = i => s.evolved && s.best >= farmOpenAt(i);
  const farmCost = (i, a) => a.perSecond * D.farm.cost * D.auras[i].price;
  const farmState = i => { const f = s.farm[i]; return !farmOpen(i) ? "locked" : f.left > 0 ? "farming" : f.rest > 0 ? "resting" : "ready"; };
  const canFarm = (i, a) => farmState(i) === "ready" && lv(a.id) > 0 && farmSlot(a) < 0 && farmCost(i, a) <= s.points;
  function farm(i, a) {
    if (!canFarm(i, a)) return false;
    s.points -= farmCost(i, a); s.farm[i] = { who: a.id, left: D.farm.seconds, rest: 0 }; calc();
    C.say(`${a.form}s are Aura Farming in ${D.auras[i].name}: x${D.auras[i].boost} for ${D.farm.seconds / 60} minutes!`);
    return true;
  }
  function farmTick(dt) {
    if (!s.farm) return;
    s.farm.forEach((f, i) => {
      if (f.left > 0) {
        f.left -= dt;
        if (f.left <= 0) {
          const a = G.army.servants.find(x => x.id === f.who);
          s.farm[i] = { who: "", left: 0, rest: D.farm.rest }; calc();
          C.say(`${a.form}s left ${D.auras[i].name}. It's regenerating`);
        }
      } else if (f.rest > 0) {
        f.rest -= dt;
        if (f.rest <= 0) { f.rest = 0; C.say(`${D.auras[i].name} is ready in the ${D.farm.name}`); }
      }
    });
  }
  const productRate = () => making() ? G.product.perSecond + dustRate() : 0;

  /* ---------- Dawnku and her auras ---------- */
  const auraAt = level => D.auras.reduce((at, a, i) => a.level <= level ? i : at, -1);   // -1 = no aura yet
  function evolve() {
    if (s.temu !== "beaten" || s.evolved) return false;
    s.evolved = true; calc();
    const last = G.forms[G.forms.length - 1].name;
    C.say(`Dawn moved on from ${last}, so ${last}s can join the ${D.armyName}!`);
    return true;
  }
  const distCost = a => Math.ceil(a.cost * G.distributors.cost * G.distributors.growth ** dist(a));
  const canPromote = a => making() && !!a.distributor && dist(a) < lv(a.id) && distCost(a) <= s.points;
  function promote(a) {                     // turns one servant into a distributor
    if (!canPromote(a)) return false;
    s.points -= distCost(a); s.distributors[a.id] = dist(a) + 1;
    calc();
    return true;
  }

  /* ---------- Temu Dawn ---------- */
  const temuArrives = () => s.temu === "" && s.level >= G.temu.level;
  function temuStarts() { if (temuArrives()) { s.temu = "on"; s.share = G.temu.start; } }
  function temuTakes(n) {
    s.share += n;
    if (s.share < 1) return;
    // The whole market is hers: back to the form before Dawnsenberg, without Product, and every
    // servant who was a distributor leaves the army.
    s.temu = ""; s.share = 0; s.product = 0; s.xp = 0; s.rebuild = s.level;
    s.level = G.forms[G.forms.findIndex(f => f.name === G.product.form) - 1].level;
    const lost = G.army.servants.reduce((t, a) => t + dist(a), 0);
    for (const a of G.army.servants) { s.levels[a.id] = lv(a.id) - dist(a); s.distributors[a.id] = 0; }
    calc(); C.onTakeover(lost);
  }
  function fightOver(won) {
    temuStarts();
    if (won) { s.temu = "beaten"; s.share = 0; } else temuTakes(G.temu.win);
  }

  /* ---------- buying ---------- */
  const once = u => !u.growth;
  const costOf = u => once(u) ? u.cost : Math.ceil(u.cost * u.growth ** lv(u.id));
  const owned = u => once(u) && lv(u.id) > 0;
  const canBuy = u => !owned(u) && (!u.form || canServe(u)) && costOf(u) <= s.points;
  function buy(u) {
    if (!canBuy(u)) return false;
    s.points -= costOf(u); s.levels[u.id] = lv(u.id) + 1;
    calc();
    return true;
  }

  // Every click, Dawn earned and Product made is 1 XP.
  function click() { s.points += rate.click; addXp(1 + rate.click); return rate.click; }
  function tick(dt) {
    const dawns = rate.sec * dt, product = productRate() * dt;
    s.points += dawns; s.product += product; addXp(dawns + product);
    farmTick(dt);
    if (s.temu === "on" && !C.fighting) temuTakes(G.temu.perMinute / 60 * dt);
  }

  /* ---------- numbers as text ---------- */
  const UNITS = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];
  function fmt(n) {
    if (n < 1000) return n % 1 && n < 100 ? n.toFixed(1).replace(".0", "") : String(Math.floor(n));
    let u = Math.floor(Math.log10(n) / 3);
    if (u >= UNITS.length) return n.toExponential(2).replace("e+", "e");
    let x = Math.floor(n / 1000 ** u * 100) / 100;
    if (x >= 1000) { x /= 1000; u++; }
    return x.toFixed(x < 10 ? 2 : x < 100 ? 1 : 0) + (UNITS[u] ?? "");
  }

  function load(d) { s = C.s = clean(d); calc(); }
  load(null);
  Object.defineProperty(C, "rate", { get: () => rate });
  return Object.assign(C, { load, click, tick, form, needXp, clearedAt, canServe, armySize, temuArrives, temuStarts, temuTakes, fightOver, making, xpTimes, productRate, auraAt, evolve, farmSlot, farmBoost, farmOpen, farmOpenAt, farmCost, farmState, canFarm, farm, dist, distCost, canPromote, promote, costOf, owned, canBuy, buy, lv, fmt });
})();
if (typeof module !== "undefined") module.exports = Core;
