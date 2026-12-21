/* The rules of the game: no drawing in here. Names and numbers are in config.js. */
"use strict";
const Core = (() => {
  const G = GAME, D = G.dawnku, X = G.dawnos, B = G.balls, M = G.multiverse, C = { say() {}, onForm() {}, onTakeover() {}, onAura() {}, onDawnos() {}, onStone() {}, onSnap() {}, fighting: false, G };   // ui.js fills these in
  const LOOKS = ["skin", "style", "border", "fx", "bg", "font", "music"];   // the store's slots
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
    n.temu = ["on", "beaten"].includes(d.temu) ? d.temu : "";  // "" = she hasn't shown up yet
    n.share = n.temu === "on" ? Math.min(.999, num(d.share)) : 0;
    n.evolved = d.evolved === true && n.temu === "beaten";   // she has become Dawnku
    // Dawnos: whether her warning was shown, whether she's been beaten, and the second-chance rematch.
    const dn = d.dawnos && typeof d.dawnos === "object" ? d.dawnos : {};
    n.dawnos = { warned: dn.warned === true, seen: dn.seen === true, won: dn.won && n.evolved ? true : false, rematch: dn.rematch === true };
    const top = maxLevel(n);
    n.level = Math.min(n.level, top);
    n.best = Math.min(top, Math.max(n.level, Math.floor(num(d.best))));   // the highest level ever reached
    n.peace = d.peace === true && n.dawnos.won;   // (old) the max-level message was shown
    n.multi = d.multi === true && n.dawnos.won;   // the multiverse message has been shown
    // a wished-for boost that's running (after Dawnos): which one and seconds left
    const bn = d.boon && typeof d.boon === "object" ? d.boon : {}, boon = M.boons.find(b => b.id === bn.id);
    n.boon = boon && n.dawnos.won ? { id: boon.id, left: Math.min(boon.minutes * 60, num(bn.left)) } : { id: "", left: 0 };
    // The David Balls found so far, how many were built, the search party, and the wish.
    n.balls = Math.min(B.count, Math.floor(num(d.balls)));
    n.built = Math.floor(num(d.built));
    const sp = d.search && typeof d.search === "object" ? d.search : {};
    n.search = { who: G.army.servants.some(a => a.id === sp.who && a.dust) ? sp.who : "", n: Math.floor(num(sp.n)), progress: Math.min(B.search, num(sp.progress)),
      t: Math.min(B.tripMax, num(sp.t)), find: Math.min(B.tripMax, num(sp.find)) };   // a multiverse trip: seconds out, and when they'll find a ball (0: they won't)
    n.wish = G.wishes.some(w => w.id === d.wish) ? d.wish : "";
    n.building = n.balls < B.count ? Math.min(B.buildTime, num(d.building)) : 0;   // seconds left on a ball being built
    // The Aura Farm: for each aura, which Dawn is in it, seconds left, and seconds of regenerating left.
    n.farm = D.auras.map((_, i) => {
      const f = (Array.isArray(d.farm) && d.farm[i]) || {}, who = G.army.servants.some(a => a.id === f.who) ? f.who : "";
      return { who, left: who ? Math.min(D.farm.seconds, num(f.left)) : 0, rest: Math.min(D.farm.rest, num(f.rest)) };
    });
    n.rebuild = n.temu ? 0 : Math.min(n.best, Math.floor(num(d.rebuild)));   // the level she was at when the market fell
    n.xp = n.level >= top ? 0 : Math.min(num(d.xp), xpFor(n.level, n.rebuild) * .999);
    for (const u of [...G.click, ...G.helpers, ...G.boosts, ...G.army.servants]) n.levels[u.id] = Math.floor(num((d.levels || {})[u.id]));
    for (const a of G.army.servants) if (n.best < clearedAt(a.form, n)) n.levels[a.id] = 0;
    for (const a of G.army.servants) n.distributors[a.id] = a.distributor ? Math.min(n.levels[a.id], Math.floor(num((d.distributors || {})[a.id]))) : 0;
    if (!n.search.who || n.search.n < 1) n.search = { who: "", n: 0, progress: n.search.progress, t: 0, find: 0 };
    else n.search.n = Math.min(n.search.n, n.distributors[n.search.who]);
    // ONE-TIME FIX (Dec 2026): everyone past Dawnos goes back to level 199, right before her last stone,
    // with what they had then. Anything that only comes after beating her is undone; Dawnkus are refunded.
    if (n.dawnos.won && d.fix1 !== true) {
      const ku = G.army.servants.find(a => a.form === D.name), k = n.levels[ku.id], kd = n.distributors[ku.id];
      for (let i = 0; i < k; i++) n.points += Math.ceil(ku.cost * ku.growth ** i);
      for (let i = 0; i < kd; i++) n.points += Math.ceil(ku.cost * G.distributors.cost * G.distributors.growth ** i);
      n.levels[ku.id] = n.distributors[ku.id] = 0;
      for (const f of n.farm) if (f.who === ku.id) { f.who = ""; f.left = 0; }
      n.level = X.level - 1; n.best = Math.min(n.best, n.level); n.xp = 0;
      n.dawnos = { warned: true, seen: true, won: false, rematch: false };
      n.multi = n.peace = false; n.boon = { id: "", left: 0 };
      n.balls = n.built = n.building = 0; n.wish = ""; n.search = { who: "", n: 0, progress: 0, t: 0, find: 0 };
      n.rollNote = true;   // tell them once
    } else n.rollNote = d.rollNote === true;
    n.fix1 = true;
    // store: what you own and what's equipped (a few were battle pass items in a test version: kept if still sold)
    const lo = d.look && typeof d.look === "object" ? d.look : d.pass && typeof d.pass === "object" ? d.pass : {};
    const owned = new Set((Array.isArray(lo.owned) ? lo.owned : []).filter(id => typeof id === "string" && COSMETICS.get(id)));
    for (const c of COSMETICS.list) if (c.free) owned.add(c.id);
    const eq = lo.equip && typeof lo.equip === "object" ? lo.equip : {}, equip = {};
    for (const slot of LOOKS) { const c = COSMETICS.get(eq[slot]); equip[slot] = c && owned.has(c.id) && c.kind === slot ? c.id : `${slot}-${slot === "skin" ? "dawnbob" : "none"}`; }
    n.look = { owned: [...owned], equip };
    // account level XP (never goes down). Saves from before it existed get what their progress so far has earned.
    if (d.account && typeof d.account === "object") n.account = { xp: num(d.account.xp), party: Math.floor(num(d.account.party)) };
    else { let xp = n.xp; for (let l = 1; l < n.best; l++) xp += needXp(l); n.account = { xp, party: -1 }; }
    const lk = d.lucky && typeof d.lucky === "object" ? d.lucky : {};
    n.lucky = G.lucky.boosts.some(b => b.id === lk.id) ? { id: lk.id, left: Math.min(G.lucky.seconds, num(lk.left)) } : { id: "", left: 0 };
    return n;
  }
  const lv = id => s.levels[id] || 0;
  const dist = a => s.distributors[a.id] || 0;
  // The level cap: 160 until Dawn evolves into Dawnku, then 200 (when Dawnos snaps).
  // after Dawnos: up to the multiverse cap (multiverse.cap in config.js)
  const maxLevel = (st = s) => st.dawnos?.won ? M.cap : st.evolved ? G.levels.max : X.warnAt;
  // Collectors out searching for David Balls don't earn anything until they come back.
  const away = a => s.search && s.search.who === a.id ? s.search.n : 0;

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
    const army = G.army.servants.reduce((t, a) => t + (lv(a.id) - away(a) + (dist(a) - away(a)) * (G.distributors.times - 1)) * a.perSecond * farmBoost(a), 0);
    const base = G.helpers.reduce((t, h) => t + lv(h.id) * h.perSecond * (each[h.id] || 1), 0) + army;
    rate = {
      all, each, army: army * all, sec: base * all * boonTimes("sec"),
      click: ((1 + G.click.reduce((t, u) => t + lv(u.id) * u.adds, 0)) * click + base * share) * all * boonTimes("click"),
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
    s.account.xp += n * xpTimes();   // the account level gets every bit of XP, even at a level cap
    const first = s.level, best = s.best, max = maxLevel();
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
    if (s.evolved && first < X.start && s.level >= X.start) C.onDawnos();
    if (s.evolved && stonesAt(s.level) > stonesAt(first)) C.onStone(stonesAt(s.level));
    if (s.evolved && s.level >= X.level && first < X.level) { endSearch(); C.onSnap(); }
  }

  /* ---------- the Dawn Army ---------- */
  // A form can join once Dawn has moved on to the one after it. The last form
  // can join once she has evolved into Dawnku.
  const clearedAt = (name, st = s) => name === D.name ? (st.dawnos?.won ? 0 : Infinity)   // Dawnku: once Dawnos is beaten
    : G.forms[G.forms.findIndex(f => f.name === name) + 1]?.level ?? (st.evolved ? G.temu.level : Infinity);
  const canServe = a => s.best >= clearedAt(a.form);
  const armySize = () => G.army.servants.reduce((t, a) => t + lv(a.id), 0);

  /* ---------- Product and distributors ---------- */
  const productAt = G.forms.find(f => f.name === G.product.form).level;
  const making = () => s.level >= productAt;
  const xpTimes = () => (!making() || s.building ? 1 : s.evolved ? Math.min(D.dust.most, 1 + s.product / D.dust.boost) : Math.min(G.product.most, 1 + s.product / G.product.boost)) * boonTimes("xp");
  const dustRate = () => s.evolved ? G.army.servants.reduce((t, a) => t + (dist(a) - away(a)) * (a.dust || 0) * farmBoost(a), 0) : 0;

  /* ---------- Dawnos and the David Balls ---------- */
  // Dawnos has a new stone every 8 levels from 160, and all five at 200.
  const stonesAt = level => level < X.start ? 0 : level >= X.level ? X.stones.length : Math.floor((level - X.start) * X.stones.length / (X.level - X.start));
  const stones = () => s.evolved ? stonesAt(s.level) : 0;
  // balls can be found during Dawnos's hunt, and any time once she's beaten
  const hunting = () => s.dawnos.won ? s.evolved : s.evolved && s.level >= X.start && s.level < X.level && !s.wish;
  const searchPower = () => { const a = G.army.servants.find(x => x.id === s.search.who); return a ? s.search.n * a.dust : 0; };
  const canSearch = (a, n) => hunting() && s.balls < B.count && a.dust > 0 && n >= 1 && n <= dist(a) && !s.search.who;
  function sendSearch(a, n) {
    n = Math.floor(n);
    if (!canSearch(a, n)) return false;
    s.search = { who: a.id, n, progress: s.search.progress, t: 0, find: 0 };
    if (s.dawnos.won) {   // the multiverse: roll when (if ever) they'll find one
      const rate = n * a.dust / B.search, at = B.tripMin - Math.log(1 - Math.random()) / rate;
      s.search.find = at <= B.tripMax && Math.random() < B.tripLuck ? at : 0;   // 0: they won't find one this trip
    }
    calc();
    C.say(`${n} ${a.form} collector${n === 1 ? " is" : "s are"} searching for ${B.name}`);
    return true;
  }
  function endSearch() {   // the party comes home (the search so far isn't lost)
    if (!s.search.who) return;
    s.search = { who: "", n: 0, progress: s.search.progress, t: 0, find: 0 }; calc();
  }
  function searchTick(dt) {
    if (!s.search.who) return;
    if (!hunting() || s.balls >= B.count) return endSearch();
    if (s.dawnos.won) {   // a chance-based trip: home with a ball, or empty-handed after an hour
      const a = G.army.servants.find(x => x.id === s.search.who), n = s.search.n;
      s.search.t += dt;
      if (s.search.find && s.search.t >= s.search.find) {
        s.balls++; endSearch();
        C.say(`Your ${a.form} collector${n === 1 ? "" : "s"} came back with David Ball ${s.balls}!`);
        if (s.balls >= B.count) C.say(`All ${B.count} ${B.name} found! Summon ${G.david.name}`);
      } else if (s.search.t >= B.tripMax) { endSearch(); C.say(`Your ${a.form} collector${n === 1 ? "" : "s"} came back empty-handed`); }
      return;
    }
    s.search.progress += searchPower() * dt;
    while (s.search.progress >= B.search && s.balls < B.count) {
      s.search.progress -= B.search; s.balls++;
      const a = G.army.servants.find(x => x.id === s.search.who);
      C.say(`Your collectors found David Ball ${s.balls} of ${B.count}!`);
    }
    if (s.balls >= B.count) { s.search.progress = 0; endSearch(); C.say(`All ${B.count} ${B.name} found! Summon ${G.david.name}`); }
  }
  // Building a ball takes a while, and the David Dust boost is off until it's done.
  const buildCost = () => B.build * B.buildGrowth ** s.built;
  const canBuild = () => hunting() && s.balls < B.count && !s.building && s.product >= buildCost();
  function buildBall() {
    if (!canBuild()) return false;
    s.product -= buildCost(); s.built++; s.building = B.buildTime;
    C.say(`Building a David Ball. ${D.dust.name} boost is off until it's done`);
    return true;
  }
  function buildTick(dt) {
    if (!s.building) return;
    s.building = Math.max(0, s.building - dt);
    if (s.building > 0) return;
    if (s.balls < B.count && hunting()) {
      s.balls++;
      C.say(`David Ball ${s.balls} of ${B.count} is built! ${D.dust.name} boost is back`);
      if (s.balls >= B.count) { endSearch(); C.say(`All ${B.count} ${B.name} found! Summon ${G.david.name}`); }
    }
  }
  // After Dawnos, wishes are timed boosts (one at a time); before, they help in her fight.
  const wishList = () => s.dawnos.won ? M.boons : G.wishes;
  const canWish = () => s.evolved && s.balls >= B.count && (s.dawnos.won ? !s.boon.left : !s.wish);
  function wish(id) {
    const w = wishList().find(x => x.id === id);
    if (!canWish() || !w) return false;
    if (s.dawnos.won) s.boon = { id, left: w.minutes * 60 }; else s.wish = id;
    s.balls = 0; s.built = 0;   // the balls scatter once the wish is made
    calc();
    return true;
  }
  const boonTimes = id => (s.boon?.left && s.boon.id === id ? M.boons.find(b => b.id === id).times : 1) * luckyTimes(id);
  /* ---------- store (after Dawnos) ---------- */
  const owns = id => s.look.owned.includes(id);
  const priceOf = c => c.dust ? { n: c.dust, cur: "dust" } : { n: c.dawns || 0, cur: "dawns" };
  const canBuyLook = id => { const c = COSMETICS.get(id); if (!c || owns(id) || !s.dawnos.won) return false; const p = priceOf(c); return (p.cur === "dust" ? s.product : s.points) >= p.n; };
  function buyLook(id) {
    if (!canBuyLook(id)) return false;
    const c = COSMETICS.get(id), p = priceOf(c);
    if (p.cur === "dust") s.product -= p.n; else s.points -= p.n;
    s.look.owned.push(id); s.look.equip[c.kind] = id;   // put it on right away
    return true;
  }
  function equip(id) { const c = COSMETICS.get(id); if (!c || !owns(id)) return false; s.look.equip[c.kind] = id; return true; }

  /* ---------- account level (never goes down) ---------- */
  const A = G.account, accNeed = L => A.base * L ** A.power;
  function account() {
    let L = 1, xp = s.account.xp;
    while (xp >= accNeed(L) && L < 1e6) xp -= accNeed(L++);
    if (s.account.party < 0) s.account.party = Math.floor(L / A.party);   // (no parade for levels reached before this existed)
    return { level: L, xp, need: accNeed(L) };
  }
  // the next Great Dawn Parade that's due (its account level), or 0
  function partyDue() {
    const L = account().level, p = Math.floor(L / A.party);
    if (p <= s.account.party) return 0;
    s.account.party = p;
    return p * A.party;
  }

  // CPS Dawn's boost (30 seconds)
  const LK = G.lucky;
  const luckyTimes = id => s.lucky?.left && s.lucky.id === id ? LK.boosts.find(b => b.id === id).times : 1;
  function catchLucky() {
    const b = LK.boosts[Math.floor(Math.random() * LK.boosts.length)];
    s.lucky = { id: b.id, left: LK.seconds }; calc(); 
    return b;
  }
  function luckyTick(dt) {
    if (!s.lucky.left) return;
    s.lucky.left = Math.max(0, s.lucky.left - dt);
    if (!s.lucky.left) { s.lucky.id = ""; calc(); }
  }
  function boonTick(dt) {
    if (!s.boon.left) return;
    s.boon.left = Math.max(0, s.boon.left - dt);
    if (!s.boon.left) { const b = M.boons.find(x => x.id === s.boon.id); s.boon.id = ""; calc(); C.say(`${b.name} has worn off`); }
  }
  const mustFight = () => s.evolved && s.level >= X.level && !s.dawnos.won;
  // A Dawnos attack that hits kills part of every kind of Dawn in the Dawn Force.
  function dawnosHit() {
    if (s.wish === "shield") return [];
    const part = X.fight.kill, hurt = [];
    for (const a of G.army.servants) {
      const n = lv(a.id), dead = Math.min(n, Math.ceil(n * part));
      if (!dead) continue;
      s.levels[a.id] = n - dead;
      s.distributors[a.id] = Math.min(dist(a), s.levels[a.id]);
      hurt.push([a, dead]);
    }
    calc();
    return hurt;
  }
  // The end of the fight: "won", "rematch" (the second-chance wish), or "snapped":
  // she wipes out half of everything and sends Dawn back to level 100.
  function dawnosOver(won) {
    if (won) { s.dawnos.won = true; C.say(`Dawn moved on from ${D.name}, so ${D.name}s can join the ${D.armyName}!`); s.wish = ""; s.balls = 0; s.built = 0; endSearch(); s.building = 0; return "won"; }   // the multiverse opens: no cap, a fresh ball hunt
    if (s.wish === "again" && !s.dawnos.rematch) { s.dawnos.rematch = true; return "rematch"; }
    const half = n => Math.floor(n / 2);
    s.points = half(s.points); s.product = half(s.product);
    const boosts = new Set(G.boosts.map(b => b.id));
    for (const id in s.levels) if (!boosts.has(id)) s.levels[id] = half(s.levels[id]);
    // boosts are bought once, so she takes the most expensive half of them
    const owned = G.boosts.filter(b => lv(b.id)).sort((a, b) => b.cost - a.cost);
    for (const b of owned.slice(0, half(owned.length))) s.levels[b.id] = 0;
    for (const a of G.army.servants) s.distributors[a.id] = Math.min(half(dist(a)), s.levels[a.id]);
    s.level = X.back; s.xp = 0;
    s.balls = half(s.balls); s.built = half(s.built); s.building = 0;
    s.search = { who: "", n: 0, progress: 0 }; s.wish = "";
    s.dawnos = { warned: true, seen: false, won: false, rematch: false };   // she'll start collecting stones again at 162
    s.farm = s.farm.map(() => ({ who: "", left: 0, rest: 0 }));
    calc();
    return "snapped";
  }

  /* ---------- the Aura Farm ---------- */
  const farmSlot = a => s.farm ? s.farm.findIndex(f => f.who === a.id && f.left > 0) : -1;   // the aura this Dawn is in, or -1
  const farmBoost = a => { const i = farmSlot(a); return i < 0 ? 1 : D.auras[i].boost; };
  const farmOpenAt = i => D.auras[i + 1]?.level ?? D.auras[i].level;      // once Dawn moves past it (Ultra Dawn: when she reaches it)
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
  function click() { s.points += rate.click; addXp(1 + rate.click);  return rate.click; }
  function tick(dt) {
    const dawns = rate.sec * dt, product = productRate() * dt;
    s.points += dawns; s.product += product; addXp(dawns + product);
    farmTick(dt); searchTick(dt); buildTick(dt); boonTick(dt); luckyTick(dt);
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
  return Object.assign(C, { owns, priceOf, canBuyLook, buyLook, equip, account, partyDue, wishList, boonTimes, catchLucky, load, click, tick, form, needXp, clearedAt, canServe, armySize, temuArrives, temuStarts, temuTakes, fightOver, making, xpTimes, productRate, auraAt, evolve, farmSlot, farmBoost, farmOpen, farmOpenAt, farmCost, farmState, canFarm, farm, maxLevel, away, stonesAt, stones, hunting, searchPower, canSearch, sendSearch, endSearch, buildCost, canBuild, buildBall, canWish, wish, mustFight, dawnosHit, dawnosOver, dustRate, dist, distCost, canPromote, promote, costOf, owned, canBuy, buy, lv, fmt });
})();
if (typeof module !== "undefined") module.exports = Core;
