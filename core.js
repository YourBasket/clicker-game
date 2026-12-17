/* The rules of the game: no drawing in here. Names and numbers are in config.js. */
"use strict";
const Core = (() => {
  const G = GAME, C = { say() {}, onForm() {}, onTakeover() {}, fighting: false, G };   // ui.js fills these in
  const num = v => typeof v === "number" && isFinite(v) && v >= 0 ? v : 0;
  let s, rate = {};

  /* ---------- saved state ---------- */
  // Turns anything (nothing, an older save) into a safe, complete state.
  function clean(d) {
    d = d && typeof d === "object" ? d : {};
    const n = { points: num(d.points), level: Math.max(1, Math.floor(num(d.level))), xp: 0, product: num(d.product), levels: {}, distributors: {} };
    n.best = Math.max(n.level, Math.floor(num(d.best)));   // the highest level ever reached
    n.temu = ["on", "beaten"].includes(d.temu) ? d.temu : "";  // "" = she hasn't shown up yet
    n.share = n.temu === "on" ? Math.min(.999, num(d.share)) : 0;
    n.xp = Math.min(num(d.xp), needXp(n.level) * .999);
    for (const u of [...G.click, ...G.helpers, ...G.boosts, ...G.army.servants]) n.levels[u.id] = Math.floor(num((d.levels || {})[u.id]));
    for (const a of G.army.servants) if (n.best < clearedAt(a.form)) n.levels[a.id] = 0;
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
    const army = G.army.servants.reduce((t, a) => t + (lv(a.id) + dist(a) * (G.distributors.times - 1)) * a.perSecond, 0);
    const base = G.helpers.reduce((t, h) => t + lv(h.id) * h.perSecond * (each[h.id] || 1), 0) + army;
    rate = {
      all, each, army: army * all, sec: base * all,
      click: ((1 + G.click.reduce((t, u) => t + lv(u.id) * u.adds, 0)) * click + base * share) * all,
    };
  }

  /* ---------- levels and forms ---------- */
  const needXp = level => Math.round(Math.min(G.levels.most, G.levels.first * G.levels.growth ** (level - 1)));
  const formAt = level => G.forms.reduce((at, f, i) => f.level <= level ? i : at, 0);
  // Where the change is: Dawn's form now, the next one, and how far along (0 to 1).
  function form() {
    const i = formAt(s.level), now = G.forms[i], next = G.forms[i + 1];
    if (!next) return { i, now, next: null, part: 0 };
    let at = s.xp, need = 0;
    for (let l = now.level; l < next.level; l++) { need += needXp(l); if (l < s.level) at += needXp(l); }
    return { i, now, next, part: at / need };
  }
  function addXp(n) {
    const first = s.level, best = s.best;
    s.xp += n;
    while (s.xp >= needXp(s.level)) s.xp -= needXp(s.level++);
    if (s.level === first) return;
    s.best = Math.max(best, s.level);
    for (const a of G.army.servants) if (clearedAt(a.form) > best && canServe(a)) C.say(`Dawn moved on from ${a.form}, so ${a.form}s can join the Dawn Army!`);
    const i = formAt(s.level);
    if (i > formAt(first)) { C.say(`${G.forms[i].how} complete: ${G.forms[i].name}!`); C.onForm(); }
    if (first < productAt && making()) C.say(`${G.product.form} has started making ${G.product.name}!`);
  }

  /* ---------- the Dawn Army ---------- */
  // A form can join once Dawn has moved on to the one after it. The last form never has.
  const clearedAt = name => G.forms[G.forms.findIndex(f => f.name === name) + 1]?.level ?? Infinity;
  const canServe = a => s.best >= clearedAt(a.form);
  const armySize = () => G.army.servants.reduce((t, a) => t + lv(a.id), 0);

  /* ---------- Product and distributors ---------- */
  const productAt = G.forms.find(f => f.name === G.product.form).level;
  const making = () => s.level >= productAt;
  const distCost = a => Math.ceil(a.cost * G.distributors.cost * G.distributors.growth ** dist(a));
  const canPromote = a => making() && !!a.distributor && dist(a) < lv(a.id) && distCost(a) <= s.points;
  function promote(a) {                     // turns one servant into a distributor
    if (!canPromote(a)) return false;
    s.points -= distCost(a); s.distributors[a.id] = dist(a) + 1;
    addXp(G.levels.buyXp); calc();
    return true;
  }

  /* ---------- Temu Dawn ---------- */
  const temuArrives = () => s.temu === "" && s.level >= G.temu.level;
  function temuStarts() { if (temuArrives()) { s.temu = "on"; s.share = G.temu.start; } }
  function temuTakes(n) {
    s.share += n;
    if (s.share < 1) return;
    // The whole market is hers: back to the form before Dawnsenberg, without distributors.
    s.temu = ""; s.share = 0; s.xp = 0;
    s.level = G.forms[G.forms.findIndex(f => f.name === G.product.form) - 1].level;
    for (const a of G.army.servants) s.distributors[a.id] = 0;
    calc(); C.onTakeover();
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
    addXp(G.levels.buyXp); calc();
    return true;
  }

  function click() { s.points += rate.click; addXp(G.levels.clickXp); return rate.click; }
  function tick(dt) { s.points += rate.sec * dt; if (making()) s.product += G.product.perSecond * dt; if (s.temu === "on" && !C.fighting) temuTakes(G.temu.perMinute / 60 * dt); }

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
  return Object.assign(C, { load, click, tick, form, needXp, clearedAt, canServe, armySize, temuArrives, temuStarts, temuTakes, fightOver, making, dist, distCost, canPromote, promote, costOf, owned, canBuy, buy, lv, fmt });
})();
if (typeof module !== "undefined") module.exports = Core;
