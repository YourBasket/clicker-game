/* The rules of the game: no drawing in here. Names and numbers are in config.js. */
"use strict";
const Core = (() => {
  const G = GAME;
  const now = () => Date.now();
  const num = v => typeof v === "number" && isFinite(v) && v >= 0 ? v : 0;
  const byId = list => Object.fromEntries(list.map(u => [u.id, u]));
  const SEEDS = byId(G.garden.seeds), ROUTES = byId(G.trips.routes);
  let s, rate = {}, combo = 0, comboLeft = 0, autoLeft = 0;
  const C = { say() {}, onClick() {}, onWin() {}, G };   // ui.js fills these in

  /* ---------- saved state ---------- */
  const fresh = () => ({
    points: 0, run: 0, total: 0, clicks: 0, crits: 0, bonuses: 0, restarts: 0,
    stars: 0, starsSpent: 0, dew: 0, night: 1, hp: -1, nights: 0, harvests: 0,
    tripsDone: 0, found: 0, chests: 0, plays: 0, buys: 0, goalsDone: 0, bestCombo: 0,
    plotCount: G.garden.startPlots, crewCount: G.trips.startCrews, boss: 0, last: now(),
    autoBoss: false, seed: G.garden.seeds[0].id, route: G.trips.routes[0].id,
    levels: {}, power: {}, relics: {}, plots: [], crews: [], goals: [], playAt: {},
  });
  // Turns anything (an old save, a pasted code) into a safe, complete state.
  function clean(d) {
    const n = fresh();
    if (!d || typeof d !== "object") return n;
    for (const k in n) if (typeof n[k] === "number" && k in d) n[k] = num(d[k]);
    n.last = n.last ? Math.min(n.last, now()) : now();
    n.night = Math.max(1, Math.floor(n.night));
    if (!num(d.hp)) n.hp = -1;
    n.boss = 0;
    n.plotCount = Math.min(G.garden.maxPlots, Math.max(G.garden.startPlots, Math.floor(n.plotCount)));
    n.crewCount = Math.min(G.trips.maxCrews, Math.max(G.trips.startCrews, Math.floor(n.crewCount)));
    n.autoBoss = d.autoBoss === true;
    if (SEEDS[d.seed]) n.seed = d.seed;
    if (ROUTES[d.route]) n.route = d.route;
    for (const k in d.levels || {}) n.levels[k] = Math.floor(num(d.levels[k]));
    for (const r of G.relics.list) n.relics[r.id] = Math.min(G.relics.maxLevel, Math.floor(num((d.relics || {})[r.id])));
    for (const p of G.powers) {
      const w = (d.power || {})[p.id];
      if (w) n.power[p.id] = {
        end: Math.min(num(w.end), now() + p.seconds * 1e3),
        ready: Math.min(num(w.ready), now() + p.cooldown * 1e3),
      };
    }
    for (const g of G.play.games) n.playAt[g.id] = Math.min(num((d.playAt || {})[g.id]), now() + G.play.cooldown * 1e3);
    const slots = (from, count, kinds) => Array.from({ length: count }, (_, i) => {
      const p = (Array.isArray(from) ? from : [])[i] || {};
      return { kind: kinds[p.kind] ? p.kind : "", left: num(p.left), done: Math.floor(num(p.done)) };
    });
    n.plots = slots(d.plots, n.plotCount, SEEDS);
    n.crews = slots(d.crews, n.crewCount, ROUTES);
    for (const g of Array.isArray(d.goals) ? d.goals.slice(0, 3) : [])
      if (g && G.goals.some(t => t.stat === g.stat)) n.goals.push({ stat: g.stat, n: Math.max(1, num(g.n)), from: num(g.from) });
    return n;
  }

  /* ---------- bonuses ---------- */
  const lv = id => s.levels[id] || 0;
  // Adds up one kind of bonus from relics, luck upgrades and eternal upgrades.
  function bonus(type) {
    let t = 0;
    for (const r of G.relics.list) if (r.type === type) t += (s.relics[r.id] || 0) * r.adds;
    for (const u of G.luck) if (u.type === type) t += lv(u.id) * u.adds;
    if (type !== "all") for (const p of G.stars.perks) if (p.type === type) t += lv(p.id) * p.adds;
    return t;
  }
  const places = () => Math.floor((s.night - 1) / 5);
  const trophyCount = () => G.trophies.reduce((t, a) => t + a.at.filter(n => s[a.stat] >= n).length, 0);
  const doubles = n => n < 25 ? 0 : n < 50 ? 1 : n < 100 ? 2 : 2 + Math.floor(n / 100);
  const active = p => (s.power[p.id]?.end || 0) > now();

  function calc() {
    let all = (1 + s.stars * G.stars.eachAdds) * (1 + places() * G.nights.placeBonus)
      * (1 + trophyCount() * G.trophyBonus) * (1 + bonus("all"));
    for (const p of G.stars.perks) if (p.type === "all") all *= p.adds ** lv(p.id);
    let click = 1 + bonus("click"), share = 0;
    const each = {};
    for (const h of G.helpers) each[h.id] = 2 ** doubles(lv(h.id)) * (1 + bonus("helpers"));
    for (const b of G.boosts) if (lv(b.id)) {
      if (b.type === "all") all *= b.amount;
      if (b.type === "click") click *= b.amount;
      if (b.type === "share") share += b.amount;
      if (b.type === "helper") each[b.target] *= b.amount;
    }
    const calm = all;                       // without powers: used for prizes and time away
    for (const p of G.powers) if (active(p)) {
      if (p.type === "all") all *= p.amount;
      if (p.type === "click") click *= p.amount;
    }
    const base = G.helpers.reduce((t, h) => t + lv(h.id) * h.perSecond * each[h.id], 0);
    const tap = (1 + G.click.reduce((t, u) => t + lv(u.id) * u.adds, 0)) * click;
    const comboMax = G.combo.max + bonus("combo");
    rate = {
      all, each, sec: base * all, calmSec: base * calm, calmClick: (tap + base * share) * calm,
      click: (tap + base * share) * all, comboMax, combo: 1 + Math.min(combo, comboMax) * G.combo.adds,
      critChance: Math.min(1, 0.02 + bonus("critChance")), critPower: 5 + bonus("critPower"),
      dew: 1 + bonus("dew"), light: 1 + bonus("light"), grow: 1 + bonus("grow"), trip: 1 + bonus("trip"),
    };
  }

  /* ---------- earning ---------- */
  function earn(n, light) {
    s.points += n; s.run += n; s.total += n;
    if (light) fight(n * rate.light);
  }
  const addDew = n => { n = Math.max(1, Math.round(n * rate.dew)); s.dew += n; return n; };
  const worth = minutes => rate.calmSec * 60 * minutes + rate.calmClick * 8 * minutes;

  function click(auto) {
    if (!auto) {
      combo = Math.min(rate.comboMax, combo + 1); comboLeft = G.combo.seconds;
      s.bestCombo = Math.max(s.bestCombo, Math.floor(combo));
      rate.combo = 1 + combo * G.combo.adds;
      s.clicks++;
      hurry(G.garden.clickSeconds);
    }
    const crit = Math.random() < rate.critChance;
    const n = rate.click * rate.combo * (crit ? rate.critPower : 1);
    if (crit) s.crits++;
    earn(n, true);
    return { n, crit };
  }

  /* ---------- nights ---------- */
  const isBoss = () => s.night % 5 === 0;
  const maxHp = () => G.nights.health * G.nights.growth ** (s.night - 1) * (isBoss() ? G.nights.bossHealth : 1);
  const bossTime = () => G.nights.bossSeconds + bonus("boss");
  const waiting = () => isBoss() && s.boss <= 0;
  const place = () => G.places[places() % G.places.length];
  function startBoss() { if (waiting()) { s.hp = maxHp(); s.boss = bossTime(); } }
  function fight(n) {
    if (s.hp < 0) s.hp = maxHp();
    if (waiting()) return;
    s.hp -= n;
    if (s.hp > 0) return;
    const boss = isBoss(), was = place(), prize = maxHp() * 0.1;
    const dew = addDew(boss ? 8 + places() * 2 : 1 + places() * 0.5);
    earn(prize, false);
    s.nights++; s.night++; s.boss = 0; s.hp = maxHp();
    calc();
    if (boss) {
      const r = findRelic();
      C.say(`${was.name} is free! +${dew} dew and ${r}`);
    }
    for (const id in G.sections) if (G.sections[id].night === s.night && s.nights === s.night - 1) C.say(`${G.sections[id].name} unlocked!`);
    C.onWin();
  }
  const unlocked = id => s.night >= G.sections[id].night || (id === "eternal" && s.stars > 0);

  /* ---------- relics ---------- */
  function findRelic() {
    let roll = Math.random(), k = 0;
    const R = G.relics;
    while (k < R.rarities.length - 1 && roll >= R.rarities[k].chance) roll -= R.rarities[k++].chance;
    const pool = R.list.filter(r => r.rarity === k), r = pool[Math.floor(Math.random() * pool.length)];
    s.found++;
    if (s.relics[r.id] >= R.maxLevel) return `${addDew(10 * (k + 1))} more dew (${r.name} is maxed)`;
    s.relics[r.id] = (s.relics[r.id] || 0) + 1;
    calc();
    return s.relics[r.id] > 1 ? `${r.name} level ${s.relics[r.id]}` : `a new relic: ${r.name}`;
  }
  const chestCost = () => G.relics.chestCost + s.chests * G.relics.chestAdds;
  function openChest() {
    const c = chestCost();
    if (s.dew < c) return;
    s.dew -= c; s.chests++;
    const r = findRelic();
    C.say("You found " + r);
  }

  /* ---------- plants and trips: both are slots that count down ---------- */
  const growing = { garden: () => s.plots, trips: () => s.crews };
  const kinds = { garden: SEEDS, trips: ROUTES };
  const ready = (what, i) => { const p = growing[what]()[i]; return !!p?.kind && p.left <= 0; };
  function start(what, i, kind) {
    const p = growing[what]()[i], k = kinds[what][kind];
    if (!p || p.kind || !k || s.night < k.night) return;
    p.kind = kind; p.left = k.seconds;
  }
  function collect(what, i, quiet) {
    const p = growing[what]()[i];
    if (!ready(what, i)) return;
    const k = kinds[what][p.kind], more = what === "trips" ? 1 + p.done * G.trips.levelBonus : 1;
    const got = [];
    if (k.dew) got.push(`+${addDew(k.dew * more)} dew`);
    if (k.minutes) { const n = worth(k.minutes * more); earn(n, false); got.push(`+${fmt(n)} ${G.currency}`); }
    let r = k.relics || 0;
    for (; r > 0; r--) if (Math.random() < r) got.push(findRelic());
    p.kind = ""; p.left = 0; p.done++;
    s[what === "trips" ? "tripsDone" : "harvests"]++;
    if (!quiet) C.say(got.join(", "));
  }
  // Collects everything that is ready, then starts the chosen kind in every empty slot.
  function again(what) {
    const list = growing[what](), kind = what === "trips" ? s.route : s.seed, before = s.dew;
    let n = 0;
    list.forEach((p, i) => { if (ready(what, i)) { collect(what, i, true); n++; } start(what, i, kind); });
    if (n) C.say(`Collected ${n}: +${fmt(s.dew - before)} dew`);
  }
  function hurry(sec) {
    for (const p of s.plots) if (p.kind && p.left > 0) p.left -= sec * rate.grow;
    for (const p of s.crews) if (p.kind && p.left > 0) p.left -= sec * rate.trip;
  }
  const slotCost = what => what === "trips"
    ? Math.round(G.trips.crewCost * G.trips.crewGrowth ** (s.crewCount - G.trips.startCrews))
    : Math.round(G.garden.plotCost * G.garden.plotGrowth ** (s.plotCount - G.garden.startPlots));
  const slotsFull = what => what === "trips" ? s.crewCount >= G.trips.maxCrews : s.plotCount >= G.garden.maxPlots;
  function addSlot(what) {
    const c = slotCost(what);
    if (slotsFull(what) || s.dew < c) return;
    s.dew -= c; s[what === "trips" ? "crewCount" : "plotCount"]++;
    growing[what]().push({ kind: "", left: 0, done: 0 });
  }

  /* ---------- goals ---------- */
  function fillGoals() {
    while (s.goals.length < 3) {
      const open = G.goals.filter(g => unlocked(g.section) && !s.goals.some(x => x.stat === g.stat));
      if (!open.length) return;
      const g = open[Math.floor(Math.random() * open.length)];
      s.goals.push({ stat: g.stat, n: Math.ceil(g.n * (1 + g.grows * Math.min(s.goalsDone, 80))), from: s[g.stat] });
    }
  }
  const goalAt = g => Math.min(g.n, s[g.stat] - g.from);
  const goalDew = () => 8 + Math.min(40, s.goalsDone);
  function claim(i) {
    const g = s.goals[i];
    if (!g || goalAt(g) < g.n) return;
    const dew = addDew(goalDew()), n = worth(1);
    earn(n, false); s.goalsDone++;
    s.goals.splice(i, 1); swapIn(i);
    C.say(`Goal done! +${dew} dew, +${fmt(n)} ${G.currency}`);
  }
  function swapIn(i) { fillGoals(); if (i < 2) s.goals.splice(i, 0, s.goals.pop()); }
  function skip(i) {                        // swaps a goal for a different kind
    const old = s.goals[i].stat;
    s.goals.splice(i, 1);
    const open = G.goals.filter(g => unlocked(g.section) && g.stat !== old && !s.goals.some(x => x.stat === g.stat));
    const g = open[Math.floor(Math.random() * open.length)];
    if (g) s.goals.splice(i, 0, { stat: g.stat, n: Math.ceil(g.n * (1 + g.grows * Math.min(s.goalsDone, 80))), from: s[g.stat] });
    else fillGoals();
  }

  /* ---------- mini games ---------- */
  function finishGame(id, score) {          // score is 0 to 1
    const paid = (s.playAt[id] || 0) <= now();
    s.plays++;
    if (!paid) return null;
    s.playAt[id] = now() + G.play.cooldown * 1e3;
    const dew = addDew(Math.max(1, G.play.dew * score)), n = worth(G.play.minutes * score);
    earn(n, false);
    return { dew, n };
  }

  /* ---------- shop ---------- */
  const SHOP = {
    click: { items: G.click }, helpers: { items: G.helpers }, luck: { items: G.luck },
    boosts: { items: G.boosts, once: true }, powers: { items: G.powers, once: true },
    stars: { items: G.stars.perks, stars: true },
  };
  const wallet = t => t.stars ? s.stars - s.starsSpent : s.points;
  const left = (u, t) => t.once ? 1 - lv(u.id) : (u.max ?? Infinity) - lv(u.id);
  function costOf(u, t, n) {
    if (t.once) return u.cost;
    const first = u.cost * u.growth ** lv(u.id);
    if (t.stars) return Math.ceil(first - 1e-9);
    return Math.ceil(first * (u.growth ** n - 1) / (u.growth - 1) - 1e-6);
  }
  function deal(u, t, amount) {             // how many we'd buy, and the price
    const room = left(u, t);
    if (room <= 0) return { n: 0, cost: 0, done: true };
    let n = 1;
    if (!t.once && !t.stars) {
      if (amount === "10") n = Math.min(10, room);
      if (amount === "max") {
        n = Math.floor(Math.log(s.points * (u.growth - 1) / (u.cost * u.growth ** lv(u.id)) + 1) / Math.log(u.growth));
        n = Math.max(1, Math.min(n, room));
        while (n > 1 && costOf(u, t, n) > s.points) n--;
      }
    }
    const cost = costOf(u, t, n);
    return { n, cost, ok: cost <= wallet(t) };
  }
  function buy(u, t, amount) {
    const d = deal(u, t, amount);
    if (!d.ok) return false;
    if (t.stars) s.starsSpent += d.cost; else s.points -= d.cost;
    s.levels[u.id] = lv(u.id) + d.n; s.buys += d.n;
    calc();
    return true;
  }

  /* ---------- powers ---------- */
  function usePower(p) {
    if (!lv(p.id) || (s.power[p.id]?.ready || 0) > now()) return;
    s.power[p.id] = { end: now() + p.seconds * 1e3, ready: now() + Math.max(p.seconds, p.cooldown) * 1e3 };
    if (p.type === "hurry") { hurry(p.amount); C.say("Plants and trips jumped ahead"); }
    calc();
  }

  /* ---------- surprise bonus ---------- */
  const bonusWait = () => (60 + Math.random() * 60) / (1 + bonus("bonusRate"));
  function catchBonus() {
    s.bonuses++;
    const more = 1 + bonus("bonusPower");
    if (unlocked("garden") && Math.random() < 0.3) return C.say(`Surprise! +${addDew((4 + places()) * Math.sqrt(more))} dew`);
    const n = (rate.sec * 45 + rate.click * 15) * more;
    earn(n, true);
    C.say(`Surprise! +${fmt(n)} ${G.currency}`);
  }

  /* ---------- starting over ---------- */
  const starGain = () => Math.floor((s.run / G.stars.needs) ** G.stars.power);
  const startPoints = (level, u) => level ? u.adds * 10 ** (level - 1) : 0;
  function restart() {
    const keep = {};
    for (const p of G.stars.perks) keep[p.id] = lv(p.id);
    s.stars += starGain(); s.restarts++;
    s.levels = keep; s.power = {}; s.run = 0; s.boss = 0; combo = 0;
    s.points = G.stars.perks.reduce((t, p) => t + (p.type === "start" ? startPoints(lv(p.id), p) : 0), 0);
    calc();
  }

  /* ---------- time ---------- */
  function tick(dt) {
    calc();
    if (comboLeft > 0) comboLeft -= dt;
    else if (combo > 0) combo = Math.max(0, combo - dt * 25);
    earn(rate.sec * dt, true);
    hurry(dt);
    let free = bonus("auto");
    for (const p of G.powers) if (p.type === "auto" && active(p)) free += p.amount;
    autoLeft += free * Math.min(dt, 1);
    for (; autoLeft >= 1; autoLeft--) C.onClick(click(true));
    if (s.boss > 0) {
      s.boss -= dt;
      if (s.boss <= 0) { s.boss = 0; s.hp = maxHp(); C.say("The Long Night held on. Get stronger and try again"); }
    } else if (isBoss() && s.autoBoss) startBoss();
    if (bonus("harvest") && unlocked("garden")) s.plots.forEach((p, i) => {
      const kind = p.kind || s.seed;
      if (ready("garden", i)) collect("garden", i, true);
      start("garden", i, kind);
    });
    fillGoals();
  }
  function away(sec) {
    calc();
    hurry(sec);
    const r = Math.min(1, G.offline.rate + bonus("offline"));
    const n = rate.calmSec * Math.min(sec, G.offline.maxHours * 3600) * r;
    if (n > 0) earn(n, false);
    if (n >= 1 && sec > 60) C.say(`Welcome back! You earned ${fmt(n)} ${G.currency}`);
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

  function load(d) { s = C.s = clean(d); combo = 0; calc(); if (s.hp < 0 || s.hp > maxHp()) s.hp = maxHp(); fillGoals(); }
  load(null);
  Object.defineProperty(C, "rate", { get: () => rate });
  Object.defineProperty(C, "combo", { get: () => combo });
  return Object.assign(C, {
    load, calc, click, tick, away, fmt, lv, bonus, places, place, trophyCount, active, unlocked, worth,
    isBoss, maxHp, bossTime, waiting, startBoss, chestCost, openChest, growing, kinds, ready, start, collect,
    again, slotCost, slotsFull, addSlot, goalAt, goalDew, claim, skip, finishGame, SHOP, wallet, left, costOf,
    deal, buy, usePower, bonusWait, catchBonus, starGain, startPoints, restart,
  });
})();
if (typeof module !== "undefined") module.exports = Core;
