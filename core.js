/* The rules of the game: no drawing in here. Names and numbers are in config.js. */
"use strict";
const Core = (() => {
  const G = GAME, D = G.dawnku, X = G.dawnos, B = G.balls, M = G.multiverse, V = G.dawnverse, CD = G.compound, MD = G.mydawns, SD = G.soldier, VU = G.verseUp, V2 = G.verse2, CH = G.chamber, DC = G.dawncraft, DR = G.dawncraft.dragon, C = { say() {}, onAngry() {}, onForm() {}, onTakeover() {}, onAura() {}, onDawnos() {}, onStone() {}, onSnap() {}, fighting: false, G };   // ui.js fills these in
  const LOOKS = ["skin", "style", "border", "fx", "bg", "cursor", "banner", "music", "hand", "handacc"];   // (chat GIFs are only owned, not equipped)   // the store's slots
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
    // VERSE 2: which verse they're in, and (for old games above Verse 1's old cap) the level they were at
    n.vn = d.vn === 2 && n.dawnos.won ? 2 : 1;
    n.capAt = Number.isInteger(d.capAt) && d.capAt > VU.cap ? d.capAt : 0;
    if (d.vmark !== true && n.vn === 1 && n.level > VU.cap && d.level) n.capAt = n.level;   // a game from before this update, above the cap: it keeps its level
    n.vmark = true;
    n.legacy = Math.floor(num(d.legacy));
    const v2 = d.v2 && typeof d.v2 === "object" ? d.v2 : {};
    n.v2 = { stage: Math.min(V2.stages.length - 1, Math.floor(num(v2.stage))), energy: num(v2.energy), silo: num(v2.silo), charges: {}, intro: v2.intro === true,
      stations: CH.slots.map((_, i) => { const st = Array.isArray(v2.stations) && v2.stations[i] && typeof v2.stations[i] === "object" ? v2.stations[i] : {};
        const dawn = typeof st.dawn === "string" && MD.dawns.some(x => x.id === st.dawn && !x.gift) ? st.dawn : null;
        return { e: num(st.e), dawn, left: dawn ? Math.min(CH.minutes * 60, num(st.left) > 0 ? num(st.left) : CH.minutes * 60) : 0, part: st.part != null ? Math.min(1, num(st.part)) : null }; }) };
    for (const [id, c] of Object.entries(v2.charges && typeof v2.charges === "object" ? v2.charges : {})) {
      if (!MD.dawns.some(x => x.id === id) || !c || typeof c !== "object") continue;
      // (a game from before the stations: an overcharge still running carries on in its slot, with the energy it had left)
      if (num(c.left) > 0 && !Array.isArray(v2.stations)) { const i = Math.max(0, Math.min(CH.slots.length - 1, Math.floor(num(c.slot)))); if (!n.v2.stations[i].dawn) { n.v2.stations[i].dawn = id; n.v2.stations[i].part = Math.min(1, num(c.left) / (CH.minutes * 60)); n.v2.stations[i].left = Math.min(CH.minutes * 60, num(c.left)); } continue; }
      if (num(c.cool) > 0) n.v2.charges[id] = { cool: Math.min(CH.cooldown * 60, num(c.cool)) };
    }
    n.vready = d.vready === true;   // the "ready for Verse 2" popup was shown
    // DAWNCRAFT: miners in the mine, ores you have, ores waiting to be dug out, what you've crafted, and the dragon
    const cr = v2.craft && typeof v2.craft === "object" ? v2.craft : {};
    n.v2.craft = { miners: Math.floor(num(cr.miners)), ores: {}, found: {}, waiting: [], items: {}, apples: 0,
      won: cr.won === true, wins: Math.floor(num(cr.wins)), rest: Math.min(DR.rest, num(cr.rest)), dug: {} };
    // the mine's level (saves from before mine levels start at the level their phase needs, so nobody gets stuck)
    n.v2.craft.mlv = Math.max(1, Math.min(DC.levels.length, Math.floor(num(cr.mlv)) || (n.vn === 2 ? DC.phaseNeeds[Math.min(n.v2.stage, DC.phaseNeeds.length - 1)] || 1 : 1)));
    for (const o of DC.ores) { n.v2.craft.dug[o.id] = Math.floor(num(cr.dug?.[o.id])); n.v2.craft.ores[o.id] = Math.floor(num(cr.ores?.[o.id])); n.v2.craft.found[o.id] = Math.min(.999, num(cr.found?.[o.id])); }
    n.v2.craft.waiting = (Array.isArray(cr.waiting) ? cr.waiting : []).filter(w => w && DC.ores.some(o => o.id === w.ore)).slice(0, DC.waiting)
      .map(w => { const o = DC.ores.find(x => x.id === w.ore), dig = w.dig === 1, total = dig ? Math.max(1, Math.min(o.secs, num(w.total) || o.secs)) : 0;
        return { ore: w.ore, dig: dig ? 1 : 0, total, left: dig ? Math.max(0, Math.min(total, num(w.left))) : 0, id: Math.floor(num(w.id)) || Math.floor(Math.random() * 1e9) }; });
    for (const it of DC.items) if (it.kind !== "apple" && cr.items?.[it.id] === true) n.v2.craft.items[it.id] = true;
    n.v2.craft.apples = Math.min(DC.items.find(i => i.kind === "apple").most, Math.floor(num(cr.apples)));
    // crafting tables: what each is making (and how long is left), and the Dawns helping there
    const myIds = new Set(MD.dawns.filter(x => !x.gift).map(x => x.id)), helping = new Set();
    const tabs = Array.isArray(cr.tables) && cr.tables.length ? cr.tables.slice(0, DC.tables) : [{}];
    n.v2.craft.tables = tabs.map(t => {
      const it = t?.job && DC.items.find(i => i.id === t.job.id), total = it ? Math.max(1, num(t.job.total) || 1) : 0;
      const helpers = (Array.isArray(t?.helpers) ? t.helpers : []).filter(id => myIds.has(id) && !helping.has(id)).slice(0, DC.helpers);
      helpers.forEach(id => helping.add(id));
      return { job: it ? { id: it.id, total, left: Math.max(0, Math.min(total, num(t.job.left))) } : null, helpers };
    });
    // what you're wearing (games from before: your best of each kind goes on, so nobody loses anything)
    const wear = cr.eq && typeof cr.eq === "object" ? cr.eq : null;
    n.v2.craft.eq = {};
    for (const k of DC.slots) {
      let id = wear ? wear[k] : null;
      if (!wear) id = DC.items.filter(i => i.kind === k && n.v2.craft.items[i.id]).sort((a, b) => (b.damage || b.armor || 0) - (a.damage || a.armor || 0))[0]?.id;
      if (id && n.v2.craft.items[id] && DC.items.find(i => i.id === id)?.kind === k) n.v2.craft.eq[k] = id;
    }
    n.v2.craft.sold = Math.floor(num(cr.sold));
    // THE DAWNHOGS: Dr. Egg Dawn's hold on your Power Chamber, Compound D you've crafted, David Balls, and the Resistance Force
    const eg = v2.egg && typeof v2.egg === "object" ? v2.egg : {};
    n.v2.egg = { power: eg.power != null ? Math.max(0, Math.min(1, num(eg.power))) : 1, vials: Math.min(DC.items.find(i => i.kind === "cd").most, Math.floor(num(eg.vials))),
      balls: Math.min(DC.balls.count, Math.floor(num(eg.balls))), wish: G.egg.wishes.some(w => w.id === eg.wish) ? eg.wish : "",
      due: eg.due === true, won: eg.won === true, again: eg.again === true, told: eg.told === true, losses: Math.floor(num(eg.losses)), hunt: { who: "", n: 0, t: 0, find: 0 } };
    { const hu = eg.hunt && typeof eg.hunt === "object" ? eg.hunt : {}, a = G.army.servants.find(x => x.id === hu.who && x.distributor);
      if (a && num(hu.n) >= 1) n.v2.egg.hunt = { who: a.id, n: Math.floor(num(hu.n)), t: num(hu.t), find: num(hu.find) }; }
    n.v2.res = {};
    for (const a of G.army.servants.filter(x => x.resist)) n.v2.res[a.id] = Math.max(0, Math.floor(num(v2.res?.[a.id])));
    // the level each finished verse ended at (for the Cumulative Level on The Dawnverse)
    n.lvHist = (Array.isArray(d.lvHist) ? d.lvHist : []).map(x => Math.floor(num(x))).filter(x => x > 0).slice(0, n.vn - 1);
    if (n.vn === 2 && !n.lvHist.length) n.lvHist = [Math.max(VU.cap, Math.floor(num(d.legacy)))];
    // lifetime stats for The Dawnverse: clicks, seconds played and every Dawn ever earned
    const st = d.stats && typeof d.stats === "object" ? d.stats : {};
    n.stats = { clicks: Math.floor(num(st.clicks)), time: num(st.time), earned: Math.max(num(st.earned), n.points) };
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
    for (const u of [...G.click, ...G.helpers, ...G.boosts, ...G.army.servants, ...G.davidUps]) n.levels[u.id] = Math.floor(num((d.levels || {})[u.id]));
    // THE DAWNVERSE (after Dawnos): the stage, Compound D, the syringe and the injection
    const vd = d.verse && typeof d.verse === "object" ? d.verse : {};
    n.verse = { stage: Math.min(V.stages.length - 1, Math.floor(num(vd.stage))), cd: num(vd.cd), syr: Math.min(CD.syringe, num(vd.syr)), angry: vd.angry === true,
      injected: (n => V.stages.some(x => x.name === n) ? n : "")({ "Dawns Milk": "Dawn's Milk", "Donnie Butcher": "Donny Butcher" }[vd.injected] || vd.injected), beaten: vd.beaten === true, fight: vd.fight === true, gate: vd.gate === true, gateAt: num(vd.gateAt), gateTry: vd.gateTry === true, early: vd.early === true, cap: Number.isInteger(vd.cap) ? vd.cap : -1, intro: vd.intro === true,
      // PHASE UP progress: Dawns and Compound D earned since this phase began. Spending never takes it back.
      // (older saves start from what they have now, so nobody's progress goes down)
      prog: vd.prog && typeof vd.prog === "object" ? { dawns: num(vd.prog.dawns), cd: num(vd.prog.cd) } : { dawns: num(d.points), cd: num(vd.cd) } };
    // every Dawn boosted by Compound D (the one that beat Soldier Dawn, then each one injected after), and one waiting on a fight
    const rename = x => ({ "Dawns Milk": "Dawn's Milk", "Donnie Butcher": "Donny Butcher" }[x] || x), isStage = x => V.stages.some(y => y.name === x);
    n.verse.boosted = (Array.isArray(vd.boosted) ? vd.boosted : []).map(rename).filter((x, i, a) => isStage(x) && a.indexOf(x) === i);
    if (n.verse.beaten && n.verse.injected && !n.verse.boosted.includes(n.verse.injected)) n.verse.boosted.unshift(n.verse.injected);
    n.verse.told = n.verse.beaten && vd.told === true;   // the popup about Compound D after Soldier Dawn has been shown
    n.verse.wins = n.verse.beaten ? Math.max(1, Math.floor(num(vd.wins))) : 0;   // how many times Soldier Dawn has been beaten
    n.verse.pending = n.verse.beaten && isStage(rename(vd.pending)) && !n.verse.boosted.includes(rename(vd.pending)) ? rename(vd.pending) : "";
    // MY DAWNS: each Dawn's level and XP, and the one that's equipped ("" = follow Dawn's stage)
    const md = d.mine && typeof d.mine === "object" ? d.mine : {};
    n.mine = { lv: {}, xp: {}, on: MD.dawns.some(x => x.id === md.on) ? md.on : "", look: MD.dawns.some(x => x.gift && x.id === md.look) ? md.look : "", reset: MD.reset || 0 };
    if (MD.dawns.some(x => x.gift && x.id === n.mine.on)) { n.mine.look = n.mine.on; n.mine.on = ""; }   // (older saves clicked as a gift Dawn: she's displayed now)
    const fresh = num(md.reset) !== (MD.reset || 0);   // Dawn levels were reset in an update: everyone starts back at 0
    for (const x of MD.dawns) { n.mine.lv[x.id] = fresh ? 0 : Math.floor(num((md.lv || {})[x.id])); n.mine.xp[x.id] = fresh ? 0 : num((md.xp || {})[x.id]); }
    n.econ = num(d.econ);
    n.badges = (Array.isArray(d.badges) ? d.badges : []).filter((id, i, a) => G.badges.some(b => b.id === id) && a.indexOf(id) === i);   // badges they've earned
    // the profile stats this player keeps private (hidden from their mini profile on the leaderboard)
    n.porder = (Array.isArray(d.porder) ? d.porder : []).filter((k, i, a) => typeof k === "string" && /^[a-z]{2,12}$/.test(k) && a.indexOf(k) === i).slice(0, 12);   // the order of the stats in their profile's list
    n.pgif = typeof d.pgif === "string" && /^[a-z0-9-]{1,30}$/.test(d.pgif) ? d.pgif : "";   // the GIF on their leaderboard profile
    n.phide = (Array.isArray(d.phide) ? d.phide : []).filter((k, i, a) => typeof k === "string" && /^[a-z]{2,12}$/.test(k) && a.indexOf(k) === i).slice(0, 20);
    n.fixNote = d.fixNote === true;
    n.gifts = (Array.isArray(d.gifts) ? d.gifts : []).filter(id => MD.dawns.some(x => x.gift && x.id === id));   // gift Dawns from the developer
    // THE ARCADE (after Dawnos): Dawn Tokens, the daily login streak, what you've done in the games, and the challenges you've claimed
    const ad = d.arcade && typeof d.arcade === "object" ? d.arcade : {};
    const counts = o => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([k, v]) => /^[a-z0-9_:]{1,32}$/i.test(k) && typeof v === "number" && Number.isFinite(v) && v > 0));
    n.arcade = { tokens: Math.min(9999, Math.floor(num(ad.tokens))), day: typeof ad.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ad.day) ? ad.day : "",
      streak: Math.floor(num(ad.streak)), days: Math.floor(num(ad.days)), stats: counts(ad.stats), claimed: (Array.isArray(ad.claimed) ? ad.claimed : []).filter((id, i, a) => typeof id === "string" && id.length < 40 && a.indexOf(id) === i),
      earned: num(ad.earned) };
    // THE DAWN STOCK EXCHANGE (stocks.js): shares owned, the David Dust paid for them, recent trades, and what selling has made
    const sk = d.stocks && typeof d.stocks === "object" ? d.stocks : {}, SYMS = ["DAWN", "DVID", "CMPD", "MINE", "TEMU", "DNOS"];
    const symNums = o => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([k, v]) => SYMS.includes(k) && typeof v === "number" && Number.isFinite(v) && v > 0));
    n.stocks = { hold: symNums(sk.hold), cost: symNums(sk.cost), made: Number.isFinite(sk.made) ? sk.made : 0, trades: Math.floor(num(sk.trades)), wins: Math.floor(num(sk.wins)),
      log: (Array.isArray(sk.log) ? sk.log : []).filter(e => e && SYMS.includes(e.sym) && (e.side === "buy" || e.side === "sell") && [e.t, e.shares, e.price, e.dust].every(Number.isFinite)).slice(0, 30)
        .map(e => ({ t: e.t, sym: e.sym, side: e.side, shares: e.shares, price: e.price, dust: e.dust })) };
    n.davidNote = d.davidNote === true;   // the David alert (fix 6), and the David Dust it gave back
    n.davidBack = n.davidNote ? num(d.davidBack) : 0;
    n.refundNote = d.refundNote === true && !n.fixNote;   // the refund alert, for everyone else who got David Dust back
    n.fixRefund = n.fixNote || n.refundNote ? num(d.fixRefund) : 0;
    n.fixBoostRefund = n.fixNote || n.refundNote ? num(d.fixBoostRefund) : 0;   // David Dust refunded, shown in the compensation popup   // the one-time alert for saves that had runaway Dawns (see repair)   // which balance fix this save has had (see repair)
    n.dunlocked = (Array.isArray(d.dunlocked) ? d.dunlocked : []).filter(id => G.davidUps.some(u => u.id === id) || G.davidBoosts.some(u => u.id === id));   // David Store upgrades you've unlocked
    for (const a of G.army.servants) if (n.best < clearedAt(a.form, n)) n.levels[a.id] = 0;
    for (const a of G.army.servants) n.distributors[a.id] = a.distributor ? Math.min(n.levels[a.id], Math.floor(num((d.distributors || {})[a.id]))) : 0;
    if (n.dawnos.won) { n.balls = n.built = n.building = 0; n.wish = ""; n.search = { who: "", n: 0, progress: 0, t: 0, find: 0 }; }   // no David Balls in the Dawnverse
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
    n.fix2 = d.fix2 === true;   // the level-cap restore (done in ui.js) has run
    // store: what you own and what's equipped (a few were battle pass items in a test version: kept if still sold)
    const lo = d.look && typeof d.look === "object" ? d.look : d.pass && typeof d.pass === "object" ? d.pass : {};
    const owned = new Set((Array.isArray(lo.owned) ? lo.owned : []).filter(id => typeof id === "string" && COSMETICS.get(id)));
    for (const c of COSMETICS.list) if (c.free) owned.add(c.id);
    const eq = lo.equip && typeof lo.equip === "object" ? lo.equip : {}, equip = {};
    for (const slot of LOOKS) { const c = COSMETICS.get(eq[slot]); equip[slot] = c && owned.has(c.id) && c.kind === slot ? c.id : `${slot}-${slot === "skin" ? "dawnbob" : "none"}`; }
    n.look = { owned: [...owned], equip };
    // events: counters, claimed challenges and Shop Coupons
    n.ev = {};
    for (const e of G.events || []) {
      const x = d.ev?.[e.id]; if (!x || typeof x !== "object") continue;
      const st = {}; for (const [k, v] of Object.entries(x.st || {})) if (typeof v === "number" && isFinite(v) && v >= 0) st[k] = v;
      const dy = {}; for (const [k, t] of Object.entries(x.dy || {})) if (t && typeof t === "object") { dy[k] = {}; for (const [day, v] of Object.entries(t)) if (/^\d{4}-\d{2}-\d{2}$/.test(day) && typeof v === "number" && v >= 0) dy[k][day] = v; }
      const base = {}; for (const [k, v] of Object.entries(x.base || {})) if (e.challenges.some(c => c.id === k) && typeof v === "number" && isFinite(v) && v >= 0) base[k] = v;
      n.ev[e.id] = { dy, base, off: Math.max(0, Math.min(100, Math.floor(num(x.off)))), st, claimed: Array.isArray(x.claimed) ? x.claimed.filter(id => e.challenges.some(c => c.id === id)) : [], coupons: Math.max(0, Math.floor(num(x.coupons))),
        days: Array.isArray(x.days) ? x.days.filter(t => typeof t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t)).slice(0, 60) : [] };
    }
    const lk = d.lucky && typeof d.lucky === "object" ? d.lucky : {};
    n.lucky = G.lucky.boosts.some(b => b.id === lk.id) ? { id: lk.id, left: Math.min(G.lucky.seconds, num(lk.left)) } : { id: "", left: 0 };
    return n;
  }
  const lv = id => s.levels[id] || 0;
  const dist = a => s.distributors[a.id] || 0;
  // The level cap: 160 until Dawn evolves into Dawnku, then 200 (when Dawnos snaps).
  // no cap once Dawnos is beaten (the multiverse)
  // after Dawnos: Verse 1 stops at its cap (or, for players who were already past it, where they were); no cap in Verse 2
  // (after Dawnos there's no level cap: level 5,000 is only one of the Verse-Up goals)
  const maxLevel = (st = s) => st.dawnos?.won ? Infinity : st.evolved ? G.levels.max : X.warnAt;
  // Collectors out searching for David Balls don't earn anything until they come back.
  // collectors away searching for David Balls (the Dawnos hunt, or The Dawnhogs' hunt in the Dawn Mine); Dawnhogs in the Resistance Force
  const away = a => (s.search && s.search.who === a.id ? s.search.n : 0) + (s.vn === 2 && s.v2?.egg?.hunt?.who === a.id ? s.v2.egg.hunt.n : 0);
  const resAway = a => a.resist && s.vn === 2 ? resOf(a) : 0;
  const resOf = a => Math.max(0, Math.min(s.v2?.res?.[a.id] || 0, lv(a.id)));

  /* ---------- what you earn ---------- */
  /* ---------- My Dawns and the David Store upgrades (after Dawnos) ---------- */
  const verse = () => s.dawnos.won;
  const v2 = () => verse() && s.vn === 2;   // in Verse 2
  const beaten = () => verse() && s.verse.beaten;   // Soldier Dawn is beaten
  const formLevel = name => G.forms.find(f => f.name === name)?.level;
  function mineHas(x, st = s) {
    if (x.event) return !!st.ev?.[x.event]?.claimed?.includes(x.prize);   // an event's prize Dawn
    if (x.gift) return (st.gifts || []).includes(x.id);   // a gift Dawn: only the player it was given to
    if (x.stage !== undefined) return st.dawnos.won && st.verse.stage >= x.stage;
    if (x.id === "temu") return st.temu === "beaten" || st.evolved;
    if (x.id === "dawnku") return st.evolved;
    const au = D.auras.find(a => a.name === x.name);
    if (au) return st.evolved && st.best >= au.level;
    const l = formLevel(x.name);
    return l !== undefined && st.best >= l;
  }
  const mineLv = id => s.mine?.lv[id] || 0;
  // all the levels of Dawns with this ability, added up (1 = nothing yet)
  function ab(type) {
    if (!verse()) return 1;
    let k = 0;
    for (const x of MD.dawns) if (x.ability === type && mineHas(x)) k += x.per * powerLv(x);
    return 1 + k;
  }
  // how much a level counts: fully up to level "soft", then less and less (so high levels don't break the game)
  const effLv = l => l <= MD.soft ? l : MD.soft + MD.softRate * Math.log(1 + (l - MD.soft) / MD.softRate);
  // the Dawn who beat Soldier Dawn is boosted by Compound D forever
  // boosted by Compound D: the Dawn who beat Soldier Dawn, and every Dawn injected after that
  const boostedDawn = x => !!x && verse() && s.verse.boosted.includes(x.name);
  const boostKind = a => (boostedDawn(mineOf(a.form)) ? CD.again.force : 1) * (1 + (CH.force - 1) * chargeK(mineOf(a.form)));   // her kind in the Dawn Force earns more (more, the fuller her station)
  // in Verse 2 your Dawns are held back (less at every stage), unless they're overcharged in the Power Chamber
  const held = () => v2() ? V2.suppress.start + (1 - V2.suppress.start) * Math.min(s.v2.stage, V2.parts[0].to) / V2.parts[0].to : 1;
  // in a Power Chamber station with energy in it: how full the station is (0 to 1) sets how strongly she's boosted
  const stationOf = x => x && v2() ? (s.v2.stations || []).findIndex(st => st.dawn === x.id) : -1;
  const chargeK = x => { const i = stationOf(x); if (i < 0) return 0; const st = s.v2.stations[i]; return st.e > 0 ? Math.min(1, st.e / stationMax()) : 0; };   // (the energy powering her station: it doesn't drain, so her boost holds)
  const charged = x => chargeK(x) > 0;
  // held back as usual with no energy; a full station: not held back at all, and her ability "power" times stronger
  const chargeLv = x => { const k = chargeK(x); return held() + (CH.power - held()) * k; };
  const powerLv = x => effLv(mineLv(x.id)) * (boostedDawn(x) ? MD.boosted : 1) * chargeLv(x);
  const mineNeed = id => Math.ceil(MD.xp * MD.xpGrowth ** mineLv(id));
  const canLevelMine = id => { const x = MD.dawns.find(y => y.id === id); return verse() && !!x && mineHas(x) && s.mine.xp[id] >= mineNeed(id); };
  function levelMine(id) {
    if (!canLevelMine(id)) return false;
    s.mine.xp[id] -= mineNeed(id); s.mine.lv[id]++; calc();
    return true;
  }
  // XP levels a Dawn up by herself
  function mineXp(id, n) {
    if (!verse() || !id || !(id in s.mine.xp)) return;
    const x = MD.dawns.find(y => y.id === id);
    if (!mineHas(x) || x.gift) return;   // (gift Dawns don't level up)
    s.mine.xp[id] += n * ab("xp") * (boostedDawn(x) ? CD.again.xp : 1);   // Old Dawn and Dewghie: every Dawn levels up faster
    let up = 0;
    while (s.mine.xp[id] >= mineNeed(id)) { s.mine.xp[id] -= mineNeed(id); s.mine.lv[id]++; up++; }
    if (up) { calc(); C.say(`${x.name} reached level ${s.mine.lv[id]}!`); }
  }
  // Dawn Level XP per second for one kind in the Dawn Force: slow while she just sits there, much faster while Aura Farming
  function mineRate(a, e = kindEarns(a)) {
    const slot = farmSlot(a), digits = Math.log10(1 + e.dawns) + Math.log10(1 + e.cd);
    return slot < 0 ? MD.earnXp * digits : MD.farmXp * digits * D.auras[slot].boost * ab("farm");
  }
  // what one kind of Dawn in the Dawn Force earns for you each second (Dawns and Compound D): her own contribution
  function kindEarns(a) {
    const n = lv(a.id) - away(a) - resAway(a), d = dist(a) - away(a);
    const dawns = (n + d * (G.distributors.times - 1)) * a.perSecond * farmBoost(a) * boostKind(a) * forceAll() * (rate.all || 1);
    return { dawns, cd: d * (a.dust || 0) * farmBoost(a) * boostKind(a) * ab("cd") };
  }
  // the Dawn you click: the one you equipped, or Dawn's stage
  const v2Dawn = i => ({ id: "v2-" + i, name: V2.stages[i].name, image: V2.stages[i].image || V2.placeholder, v2: true });
  const stageDawn = () => v2() ? v2Dawn(s.v2.stage) : MD.dawns.find(x => x.stage === s.verse.stage);
  const shownDawn = () => { const x = MD.dawns.find(y => y.id === s.mine.on); return x && mineHas(x) && !x.gift ? x : stageDawn(); };   // the Dawn you're clicking as
  // GIFT DAWNS are only for show: one can be displayed as your Dawn (on the clicker, your profile and at the table) while you click as another
  const displayDawn = () => { const x = MD.dawns.find(y => y.id === s.mine.look); return x && x.gift && mineHas(x) ? x : shownDawn(); };
  function displayGift(id) { if (!id) { s.mine.look = ""; return true; } const x = MD.dawns.find(y => y.id === id); if (!x || !x.gift || !mineHas(x)) return false; s.mine.look = id; return true; }
  function equipDawn(id) {
    if (v2() && /^v2-/.test(id)) { s.mine.on = ""; return true; }   // back to the stage's Dawn
    const x = MD.dawns.find(y => y.id === id); if (!verse() || !x || !mineHas(x)) return false;
    if (x.gift) return displayGift(id);   // (a gift Dawn is displayed, not clicked as)
    s.mine.on = !v2() && x.stage === s.verse.stage && !s.mine.on ? "" : id; return true;
  }
  const mineOf = name => MD.dawns.find(x => x.name === name);
  // a gift Dawn from the developer: true if it's new
  function giveGift(id) { if (s.gifts.includes(id) || !MD.dawns.some(x => x.gift && x.id === id)) return false; s.gifts.push(id); calc(); return true; }
  // each level adds the same amount (it doesn't multiply on itself), while the price keeps growing, so they can't run away
  const davidTimes = type => verse() ? G.davidUps.reduce((t, u) => t * (u.type === type ? 1 + (u.times - 1) * Math.min(G.davidMax, lv(u.id)) : 1), 1) : 1;
  const davidCost = u => Math.ceil(u.cost * u.growth ** lv(u.id));
  const unlocked = u => s.dunlocked.includes(u.id);
  const canUnlock = u => verse() && !unlocked(u) && s.product >= (u.unlock ?? u.cost);   // David Store upgrades and David's Boosts
  function unlockDavid(u) { if (!canUnlock(u)) return false; s.product -= u.unlock ?? u.cost; s.dunlocked.push(u.id); calc(); return true; }
  // David's Boosts: bought once in the David Store, then they're on for good
  const dbTimes = type => verse() ? G.davidBoosts.reduce((t, u) => t * (u.type === type && unlocked(u) ? u.amount : 1), 1) : 1;
  const dbShare = () => verse() ? G.davidBoosts.reduce((t, u) => t + (u.type === "share" && unlocked(u) ? u.amount : 0), 0) : 0;
  const davidMaxed = u => lv(u.id) >= G.davidMax;
  const canBuyDavid = u => verse() && unlocked(u) && !davidMaxed(u) && s.points >= davidCost(u);   // leveled up with Dawns, up to level davidMax
  function buyDavid(u) { if (!canBuyDavid(u)) return false; s.points -= davidCost(u); s.levels[u.id] = lv(u.id) + 1; calc(); return true; }

  // Dawnverse helpers back up the Dawn Force; Dawnverse boosts can make the Force or Compound D stronger
  const support = () => 1 + G.helpers.reduce((t, h) => t + lv(h.id) * (h.support || 0), 0) * ab("helpers") * davidTimes("helpers") * dbTimes("helpers");
  const boostTimes = type => G.boosts.reduce((t, b) => t * (b.type === type && lv(b.id) ? b.amount : 1), 1);
  const forceAll = () => verse() ? V.forceTimes * ab("force") * dbTimes("force") * support() * boostTimes("force") : 1;
  function calc() {
    let all = 1, click = 1, share = 0;
    const each = {};
    for (const b of G.boosts) if (lv(b.id)) {
      if (b.type === "all") all *= b.amount;
      if (b.type === "click") click *= b.amount;
      if (b.type === "share") share += b.amount;
      if (b.type === "helper") each[b.target] = (each[b.target] || 1) * b.amount;
    }
    // after Dawnos: My Dawns' abilities and the David Store upgrades; the Dawn Force earns less on its own
    all *= evx() * ab("all") * dbTimes("all") * (beaten() ? SD.winTimes : 1) * gearAll(); click *= ab("click") * davidTimes("click") * dbTimes("click") * gearClick(); share += dbShare();
    const helpTimes = ab("helpers") * davidTimes("helpers") * dbTimes("helpers"), forceTimes = forceAll();
    share += G.click.reduce((t, u) => t + lv(u.id) * (u.share || 0), 0) * ab("click");   // Dawnverse clicks
    const army = G.army.servants.reduce((t, a) => t + (lv(a.id) - away(a) - resAway(a) + (dist(a) - away(a)) * (G.distributors.times - 1)) * a.perSecond * farmBoost(a) * boostKind(a), 0) * forceTimes;
    const base = G.helpers.reduce((t, h) => t + lv(h.id) * h.perSecond * (each[h.id] || 1), 0) * helpTimes + army;
    rate = {
      all, each, army: army * all, sec: base * all * boonTimes("sec"),
      // (the David click upgrades and boosts make the "share" part stronger too, so they matter after Dawnos)
      click: ((1 + G.click.reduce((t, u) => t + lv(u.id) * u.adds, 0)) * click + base * share * davidTimes("click") * dbTimes("click")) * all * boonTimes("click"),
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
    const first = s.level, best = s.best, max = maxLevel();
    if (first >= max) { s.xp = 0; return; }
    s.xp += n * xpTimes();
    while (s.level < max && s.xp >= needXp(s.level)) { s.xp -= needXp(s.level++); evStat("levels"); }
    if (s.level >= max) s.xp = 0;
    if (s.level === first) return;
    s.best = Math.max(best, s.level);
    if (s.level >= s.rebuild) s.rebuild = 0;
    if (verse()) return;   // (everything below is from before Dawnos: none of it happens again after a Verse-Up)
    for (const a of G.army.servants) if (clearedAt(a.form) > best && canServe(a)) C.say(a.v2 != null ? `${a.form} can join your Dawn Force! Send her to the Resistance Force` : `Dawn moved on from ${a.form}, so ${a.form}s can join the Dawn Army!`);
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
  const verseAt = name => V.stages.findIndex(x => x.name === name);
  // in Verse 2, the Dawnverse's things open up again as Dawn moves through Verse 2's stages: Dawnverse stage i opens at this Verse 2 stage
  const v2At = i => Math.ceil(i * V2.parts[0].to / (V.stages.length - 1));   // (spread over Dawncraft)
  const clearedAt = (name, st = s) => G.army.servants.some(a => a.v2 != null && a.form === name) ? (st.vn === 2 && st.v2?.stage >= G.army.servants.find(a => a.form === name).v2 ? 0 : Infinity)   // a Dawnhog: once you reach her phase
    : verseAt(name) >= 0 ? (st.dawnos?.won && (st.vn === 2 ? st.v2.stage > v2At(verseAt(name)) || (verseAt(name) === V.stages.length - 1 && st.v2.stage >= V2.parts[0].to)
      : st.verse?.stage > verseAt(name) || (verseAt(name) === V.stages.length - 1 && st.verse?.beaten)) ? 0 : Infinity)   // (the last stage counts as cleared once Soldier Dawn is beaten)   // Dawnverse: once Dawn moves on from that stage
    : name === D.name ? (st.dawnos?.won ? 0 : Infinity)   // Dawnku: once Dawnos is beaten
    : G.forms[G.forms.findIndex(f => f.name === name) + 1]?.level ?? (st.evolved ? G.temu.level : Infinity);
  const canServe = a => s.best >= clearedAt(a.form);
  const armySize = () => G.army.servants.reduce((t, a) => t + lv(a.id), 0);

  /* ---------- Product and distributors ---------- */
  const productAt = G.forms.find(f => f.name === G.product.form).level;
  const making = () => v2() || s.level >= productAt;
  const xpTimes = () => evx() * (verse() ? (beaten() ? 1 : Math.min(CD.most, 1 + s.verse.cd / CD.boost)) * ab("xp") * boonTimes("xp")   // the Dawnverse: Compound D multiplies XP
    : (!making() || s.building ? 1 : s.evolved ? Math.min(D.dust.most, 1 + s.product / D.dust.boost) : Math.min(G.product.most, 1 + s.product / G.product.boost)) * boonTimes("xp"));
  const collected = () => G.army.servants.reduce((t, a) => t + (dist(a) - away(a)) * (a.dust || 0) * farmBoost(a) * boostKind(a), 0) * (1 - minerShare());
  // before Dawnos collectors make David Dust; after, they search for Compound D and bring back a little David Dust
  const dustRate = () => !s.evolved ? 0 : verse() ? collected() * CD.dustShare * ab("dust") : collected();
  const cdRate = () => verse() ? evx() * collected() * ab("cd") * support() * boostTimes("cd") * boostTimes("force") * dbTimes("force") : 0;

  /* ---------- Dawnos and the David Balls ---------- */
  // Dawnos has a new stone every 8 levels from 160, and all five at 200.
  const stonesAt = level => level < X.start ? 0 : level >= X.level ? X.stones.length : Math.floor((level - X.start) * X.stones.length / (X.level - X.start));
  const stones = () => s.evolved ? stonesAt(s.level) : 0;
  // balls can be found during Dawnos's hunt, and any time once she's beaten
  const hunting = () => s.dawnos.won ? false : s.evolved && s.level >= X.start && s.level < X.level && !s.wish;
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

  /* ---------- EVENTS (New Dawnyears): a boost while one is on, challenges that give Shop Coupons ----------
     Each event keeps its own counters in s.ev[id]: they only count while the event is on. */
  const EVS = G.events || [];
  const evOn = (t = Date.now()) => EVS.find(e => t >= Date.parse(e.from) && t <= Date.parse(e.to)) || null;
  const evx = () => evOn()?.times || 1;
  const evData = id => (s.ev[id] ||= { st: {}, claimed: [], coupons: 0, days: [], off: 0, dy: {}, base: {} });
  const couponsOf = id => s.ev?.[id]?.coupons || 0;
  // the Store discount bought with coupons (only while the event is on)
  const evOff = () => { const e = evOn(); return e?.discount ? Math.min(e.discount.most, (s.ev?.[e.id]?.off || 0) * e.discount.step) / 100 : 0; };
  const canBuyOff = () => { const e = evOn(), q = e?.discount; return !!q && evOff() * 100 < q.most && couponsOf(e.id) >= q.cost; };
  function buyOff() { if (!canBuyOff()) return false; const e = evOn(), d = evData(e.id); d.coupons -= e.discount.cost; d.off = (d.off || 0) + 1; return true; }
  const today = () => new Date().toLocaleDateString("en-CA");
  function evStat(k, n = 1) {
    const e = evOn(); if (!e) return; const d = evData(e.id); d.st[k] = (d.st[k] || 0) + n;
    if (e.challenges.some(c => c.daily && c.stat === k)) { const t = ((d.dy ||= {})[k] ||= {}); t[today()] = (t[today()] || 0) + n; }   // (for "on different days" challenges)
  }
  const evBought = (u, n) => G.army.servants.includes(u) ? evStat("recruits", n) : evStat("buys", 1);   // (one purchase, however many levels)
  // when a challenge opens: "day" days after the event starts
  const evOpensAt = (e, c) => Date.parse(e.from) + (c.day || 0) * 864e5;
  const evIsOpen = (e, c) => Date.now() >= evOpensAt(e, c);
  // a challenge shows once you can do it
  const NEEDS = { name: () => !!C.named?.(), dawnos: () => s.dawnos.won, ku: () => !!s.evolved, verse: () => verse(), v2: () => v2(),
    poker: () => s.dawnos.won && !!C.pokerHere?.(),   // (Dawn Poker is for computer browsers only)
    inject: () => verse() && !v2() && s.verse.boosted.length <= s.verse.stage,   // (a Dawn left to boost, in Verse 1)
    phase: () => verse() && (v2() ? s.v2.stage < V2.stages.length - 1 : s.verse.stage < lastStage) };   // (a phase left to go up to)
  const evCanSee = c => !c.need || !!NEEDS[c.need]?.();
  // the final challenge counts the other challenges you've claimed (out of the ones you can see)
  const evOthers = (e, c) => e.challenges.filter(x => x !== c && !x.final && evCanSee(x));
  const evGoal = (e, c) => c.final ? evOthers(e, c).length : c.goal;
  function evProg(e, c) {
    if (c.final) return evOthers(e, c).filter(x => evClaimed(e, x)).length;
    if (!evIsOpen(e, c)) return 0;
    const d = evData(e.id);
    if (c.daily) { const from = new Date(evOpensAt(e, c)).toLocaleDateString("en-CA"); return Math.min(c.goal, Object.entries(d.dy?.[c.stat] || {}).filter(([t, n]) => t >= from && n >= c.daily).length); }
    return Math.min(c.goal, Math.max(0, Math.floor((d.st[c.stat] || 0) - (d.base?.[c.id] || 0))));   // (counted from when it opened)
  }
  const evDone = (e, c) => (c.final || evIsOpen(e, c)) && evGoal(e, c) > 0 && evProg(e, c) >= evGoal(e, c), evClaimed = (e, c) => evData(e.id).claimed.includes(c.id);
  const evReady = e => e ? e.challenges.filter(c => evCanSee(c) && evDone(e, c) && !evClaimed(e, c)).length : 0;
  function evClaim(id) {
    const e = evOn(), c = e?.challenges.find(x => x.id === id);
    if (!c || !evCanSee(c) || !evDone(e, c) || evClaimed(e, c)) return 0;
    const d = evData(e.id); d.claimed.push(c.id); d.coupons += c.coupons;
    if (c.dawn) calc();   // (a prize Dawn joins)
    return c.dawn ? -1 : c.coupons;
  }
  let evWas = "", evTold = new Set();
  function evTick(dt) {
    const e = evOn();
    if ((e?.id || "") !== evWas) { evWas = e?.id || ""; calc(); }   // (it started or ended: the boost turns on or off)
    if (!e) return;
    const d = evData(e.id), day = new Date().toLocaleDateString("en-CA");
    if (!d.days.includes(day)) { d.days.push(day); d.st.days = d.days.length; }
    d.st.time = (d.st.time || 0) + Math.min(dt, 2);   // (time away doesn't count)
    // a challenge that opens later starts counting from where you are when it opens
    d.base ||= {};
    for (const c of e.challenges) if (c.day && !c.daily && !(c.id in d.base) && evIsOpen(e, c)) d.base[c.id] = d.st[c.stat] || 0;
    for (const c of e.challenges) if (evCanSee(c) && evDone(e, c) && !evClaimed(e, c) && !evTold.has(c.id)) { evTold.add(c.id); C.onEvDone?.(e, c); }
  }
  /* ---------- store (after Dawnos) ---------- */
  const owns = id => s.look.owned.includes(id);
  const priceOf = c => { const k = (G.store.priceTimes || 1) * (c.coupons ? 1 : 1 - evOff()); return c.coupons ? { n: c.coupons, cur: "coupon" } : c.dust ? { n: c.dust * k, cur: "dust" } : { n: (c.dawns || 0) * k, cur: "dawns" }; };
  // some items only show up later: the new Dawns' GIFs, once Dawn has moved on from that Dawn's stage (or won that fight)
  const afterV2 = a => typeof a !== "string" ? null : (a.startsWith("v2:") ? v2() && s.v2.stage >= +a.slice(3) : a === "dragon" ? !!s.v2?.craft?.won : a === "egg" ? !!s.v2?.egg?.won : a === "stocks" ? (s.stocks?.trades || 0) > 0 : null);
  const lookOpen = c => !c || (c.clears == null && !c.after) || (afterV2(c.after) ?? (verse() && (c.after === "gate" ? s.verse.gate || s.verse.stage > V.gate.at : c.after === "soldier" ? s.verse.beaten : s.verse.stage > c.clears)));
  const canBuyLook = id => { const c = COSMETICS.get(id); if (!c || c.gift || owns(id) || (!s.dawnos.won && !c.coupons) || !COSMETICS.inSeason(c) || !lookOpen(c)) return false; const p = priceOf(c); return (p.cur === "coupon" ? couponsOf(c.season) : p.cur === "dust" ? s.product : s.points) >= p.n; };   // (coupon items: anyone in the event can get them)
  function buyLook(id) {
    if (!canBuyLook(id)) return false;
    const c = COSMETICS.get(id), p = priceOf(c);
    if (p.cur === "coupon") evData(c.season).coupons -= p.n; else if (p.cur === "dust") s.product -= p.n; else s.points -= p.n;
    s.look.owned.push(id);   // (you put it on in the Locker)
    if (p.cur !== "coupon") evStat("looks");
    return true;
  }
  // only one of each kind can be on at once: equipping something replaces what was on
  const plainLook = kind => `${kind}-${kind === "skin" ? "dawnbob" : "none"}`;
  function equip(id) { const c = COSMETICS.get(id); if (!c || !owns(id) || !LOOKS.includes(c.kind)) return false; s.look.equip[c.kind] = id; return true; }
  // take it off: that kind goes back to the default (Dawnbob, no border, Plain banner...)
  function unequip(kind) { if (!LOOKS.includes(kind)) return false; s.look.equip[kind] = plainLook(kind); return true; }

  // CPS Dawn's boost (30 seconds)
  const LK = G.lucky;
  // after Soldier Dawn is beaten, Compound D also makes CPS Dawn's boosts stronger
  const luckyTimes = id => s.lucky?.left && s.lucky.id === id ? LK.boosts.find(b => b.id === id).times * ab("luckyPower") * (beaten() ? 1 + Math.log10(1 + s.verse.cd) / SD.luckyPower : 1) : 1;
  // how much more often CPS Dawn shows up: more with more Compound D (and Dawns with the "lucky" ability)
  const luckyOften = () => verse() ? 1 + Math.log10(1 + s.verse.cd) / (beaten() ? SD.luckyEvery : 8) + (ab("lucky") - 1) : 1;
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
  const farmBoost = a => { const i = farmSlot(a); return i < 0 ? 1 : D.auras[i].boost * ab("farm"); };
  const farmOpenAt = i => D.auras[i + 1]?.level ?? D.auras[i].level;      // once Dawn moves past it (Ultra Dawn: when she reaches it)
  const farmOpen = i => s.evolved && s.best >= farmOpenAt(i);
  const farmCost = (i, a) => a.perSecond * D.farm.cost * D.auras[i].price * (1 - Math.min(.75, ab("farmCost") - 1));
  const farmState = i => { const f = s.farm[i]; return !farmOpen(i) ? "locked" : f.left > 0 ? "farming" : f.rest > 0 ? "resting" : "ready"; };
  const canFarm = (i, a) => farmState(i) === "ready" && lv(a.id) > 0 && farmSlot(a) < 0 && farmCost(i, a) <= s.points;
  function farm(i, a) {
    if (!canFarm(i, a)) return false;
    s.points -= farmCost(i, a); s.farm[i] = { who: a.id, left: D.farm.seconds * ab("farmTime"), rest: 0 }; evStat("farms"); calc();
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
  const productRate = () => making() ? (G.product.perSecond + dustRate()) * evx() : 0;

  /* ---------- the Dawnverse: stage-ups, the syringe and the injection ---------- */
  const lastStage = V.stages.length - 1;
  // (in Verse 2, Dawn's stage is a Verse 2 stage)
  // in Verse 2, Phase Up costs ores (spent) instead of Compound D
  const stageOres = () => { if (!v2()) return null; const L = V2.stageUp.ores || []; return L[Math.min(s.v2.stage, L.length - 1)] || null; };
  const stageCost = () => { const U = v2() ? V2.stageUp : V.stageUp, k = v2() ? s.v2.stage : s.verse.stage, off = ab("stage");
    const hog = v2() && U.hogs && k >= V2.parts[1].from ? U.hogs.dawns * U.hogs.dawnsGrowth ** (k - V2.parts[1].from) : 0;   // (The Dawnhogs)
    return { dawns: (hog || U.dawns * U.dawnsGrowth ** k) / off, cd: U.cd * U.cdGrowth ** k / off, ores: stageOres() }; };
  // THE DAWNLANDER FIGHT: Dawn can't move on from the gate stage (Donny Butcher) until she beats Dawnlander
  const atGate = () => verse() && !v2() && s.verse.stage === V.gate.at && !s.verse.gate;
  // your strength in that fight: the Dawn you're clicking as, and her level
  const gateStats = () => {
    const d = shownDawn(), l = d ? mineLv(d.id) : 0, GT = V.gate;
    const e = effLv(l);
    return { dawn: d, level: l, hearts: Math.min(GT.mostHearts, GT.hearts + Math.floor(e / GT.levelsPerHeart)), dmg: 1 + GT.dmgPerLevel * e };
  };
  // after a loss she rests for a while (real time, so it keeps counting while the game is closed)
  const gateWait = () => Math.max(0, Math.ceil((s.verse.gateAt - Date.now()) / 1000));
  const gateReady = () => atGate() && gateWait() === 0;
  function gateStart() { if (!gateReady()) return false; s.verse.gateTry = true; return true; }
  // the fight is over: win, and Dawn can move on; lose, and you lose some Compound D and Dawns, and she rests
  function gateOver(won) {
    s.verse.gateTry = false;
    if (!atGate()) return false;
    if (won) { s.verse.gate = true; return { won: true }; }
    const GT = V.gate, cd = s.verse.cd * GT.loseCd, dawns = s.points * GT.loseDawns;
    s.verse.cd -= cd; s.points -= dawns; s.verse.gateAt = Date.now() + GT.cooldown * 1000;
    return { won: false, cd, dawns };
  }
  // Phase Up needs Dawns and Compound D EARNED while you've been in this phase (spending doesn't count against it), and it costs nothing.
  // Every new phase starts counting from zero
  const progDawns = n => { if (verse() && n > 0) s.verse.prog.dawns = safe(s.verse.prog.dawns + n, s.verse.prog.dawns); };
  const stagePart = () => { const c = stageCost();
    if (c.ores) { const have = s.v2.craft?.ores || {}; return Math.min(1, s.verse.prog.dawns / c.dawns, ...Object.entries(c.ores).map(([o, n]) => (have[o] || 0) / n)); }
    return Math.min(1, s.verse.prog.dawns / c.dawns, s.verse.prog.cd / c.cd); };
  const canStageUp = () => { if (!verse() || (v2() ? s.v2.stage >= V2.stages.length - 1 : s.verse.stage >= lastStage) || atGate()) return false;
    if (v2() && ((s.v2.stage === V2.parts[0].to && !s.v2.craft.won) || s.v2.egg?.due)) return false;   // (beat the Ender Dragdawn first; and not while Dr. Egg Dawn is coming)
    return stagePart() >= 1 && shaftLevel() >= shaftNeed(); };
  const takeProg = () => { s.verse.prog.dawns = 0; s.verse.prog.cd = 0; };
  function stageUp() {
    if (!canStageUp()) return false;
    // the new phase's Dawn is equipped, whoever you were clicking as
    if (v2()) { const c = stageCost(); if (c.ores) for (const [o, n] of Object.entries(c.ores)) s.v2.craft.ores[o] -= n;   // (the ores are spent)
      takeProg(); s.v2.stage++; s.mine.on = ""; evStat("phases"); calc(); return V2.stages[s.v2.stage].name; }
    const was = V.stages[s.verse.stage].name;
    takeProg(); s.verse.stage++; s.mine.on = ""; evStat("phases");
    const now = V.stages[s.verse.stage].name;
    calc();
    C.say(`Dawn moved on from ${was}, so ${was}s can join the ${D.armyName} and the ${D.farm.name}!`);
    return now;
  }
  const syringeFull = () => s.verse.syr >= CD.syringe;
  // how fast the syringe fills each second: faster with more collectors and every stage, but never faster than the speed limit
  const syringeRate = () => {
    if (s.verse.beaten) return Math.min(cdRate() * (1 + CD.stageBonus * s.verse.stage) * ab("syringe"), CD.syringe / againFill());   // refilling for another injection
    const limit = CD.slowStart * (CD.slowEnd / CD.slowStart) ** (s.verse.stage / lastStage);   // 5 hours at the first stage, down to 15 minutes at the last
    const fastest = Math.max(limit * (1 - CD.abilityCut), limit / ab("syringe"));
    return Math.min(cdRate() * (1 + CD.stageBonus * s.verse.stage) * ab("syringe"), CD.syringe / fastest);
  };
  const syringeLeft = () => syringeFull() ? 0 : (CD.syringe - s.verse.syr) / Math.max(1e-9, syringeRate());   // seconds until it's full
  const injectCost = i => s.verse.beaten ? againCost() : CD.inject * CD.injectGrowth ** i;
  /* MORE INJECTIONS (after Soldier Dawn): fills more slowly and costs more for every Dawn already boosted;
     Soldier Dawn might get mad (more likely every time) and then you have to beat her to finish the injection */
  const extra = () => Math.max(0, s.verse.boosted.length - 1);   // Dawns injected since the first
  const againFill = () => CD.again.fill * CD.again.fillGrowth ** extra();
  const againCost = () => CD.again.cost * CD.again.costGrowth ** extra();
  const madChance = () => Math.min(CD.again.madMost, CD.again.madStart + CD.again.madStep * extra());
  const canInjectMore = i => verse() && !v2() && s.verse.beaten && !s.verse.pending && syringeFull() && i <= s.verse.stage && !s.verse.boosted.includes(V.stages[i].name) && s.verse.cd >= againCost();
  // returns "boosted" (done) or "mad" (Soldier Dawn is coming: win the fight to finish it); roll = a number from 0 to 1 (tests pass their own)
  function injectMore(i, roll = Math.random()) {
    if (!canInjectMore(i)) return false;
    const name = V.stages[i].name, mad = roll < madChance();
    s.verse.cd -= againCost(); s.verse.syr = 0;
    if (mad) s.verse.pending = name; else s.verse.boosted.push(name);
    calc();
    return mad ? "mad" : "boosted";
  }
  // you can inject once the syringe is full: any Dawnverse Dawn you've reached (after an early injection, only up to where you were)
  const canInject = i => s.verse.beaten ? canInjectMore(i) : verse() && !v2() && syringeFull() && !s.verse.injected && i <= s.verse.stage && (s.verse.cap < 0 || i <= s.verse.cap) && s.verse.cd >= injectCost(i);
  const injectEarly = () => s.verse.stage < lastStage;
  function inject(i) {
    if (!canInject(i)) return false;
    s.verse.cd -= injectCost(i); s.verse.injected = V.stages[i].name; s.verse.early = injectEarly();
    if (s.verse.early) s.verse.cap = s.verse.stage;   // Dawns reached after this can't be injected after the fight
    s.verse.syr = 0; evStat("injects");
    calc();
    return true;
  }
  // SOLDIER DAWN'S FIGHT: you can fight her once a Dawn is injected
  const canFight = () => verse() && !v2() && (s.verse.beaten ? !!s.verse.pending : !!s.verse.injected);
  // damage per click: your Dawns' levels and the injected Dawn's stage make it stronger
  // your strength in the fight comes from the level of the Dawn you inject (stage i)
  const stageLv = i => mineLv(MD.dawns.find(x => x.stage === i)?.id);
  const soldierStats = (i = V.stages.findIndex(x => x.name === (s.verse.pending || s.verse.injected))) => {
    const l = stageLv(i);
    const e = effLv(l);
    return { level: l, hp: Math.round(SD.playerHp + SD.hpPerLevel * e), hit: SD.hit * (1 + SD.hitPerLevel * e) * (1 + SD.stageBonus * Math.max(0, i)) };
  };
  const soldierHit = () => soldierStats().hit;
  function soldierOver(won) {
    if (!canFight()) return false;
    s.verse.fight = false;
    if (s.verse.beaten) {   // a fight over another injection: win and she's boosted; lose and the injection is lost
      if (won) { s.verse.boosted.push(s.verse.pending); s.verse.wins++; }
      s.verse.pending = ""; calc();
      return true;
    }
    if (won) { s.product += SD.winDust || 0; s.verse.boosted = [s.verse.injected]; s.verse.wins = 1; s.verse.beaten = true; s.verse.angry = false; s.verse.syr = 0; }
    else {   // lose all your Compound D and half your collectors, then refill and fight again
      s.verse.cd = 0; s.verse.syr = 0; s.verse.angry = false; s.verse.injected = "";
      for (const a of G.army.servants) if (s.distributors[a.id]) s.distributors[a.id] = Math.floor(s.distributors[a.id] / 2);
      if (s.search.who) s.search.n = Math.min(s.search.n, s.distributors[s.search.who] || 0);
    }
    calc();
    return true;
  }
  function verseTick(dt) {
    if (!verse()) return;
    const n = cdRate() * dt;
    s.verse.cd = safe(s.verse.cd + n, s.verse.cd);
    s.verse.prog.cd = safe(s.verse.prog.cd + n, s.verse.prog.cd);
    if (v2()) { chamberTick(dt); mineTick(dt); eggTick(dt); huntTick(dt); if (crafting()) craftTick(dt); if (s.v2.craft.rest > 0) s.v2.craft.rest = Math.max(0, s.v2.craft.rest - dt); }
    else {
    if (!s.verse.injected && !s.verse.beaten && s.verse.syr < CD.syringe) {
      s.verse.syr = Math.min(CD.syringe, s.verse.syr + syringeRate() * dt);
      if (syringeFull() && !s.verse.angry) { s.verse.angry = true; C.onAngry(); }
    } else if (s.verse.beaten && !s.verse.pending && s.verse.syr < CD.syringe && s.verse.boosted.length < V.stages.length) {   // refilling for another injection
      s.verse.syr = Math.min(CD.syringe, s.verse.syr + syringeRate() * dt);
      if (syringeFull()) C.onRefill?.();
    }
    if (verseReady() && !s.vready) { s.vready = true; C.onVerseReady?.(); }
    }
    // each kind in the Dawn Force earns XP from what it earns for you (more of them, or Aura Farming, means more XP)
    for (const a of G.army.servants) {
      if (!lv(a.id)) continue;
      const e = kindEarns(a);
      mineXp(mineOf(a.form)?.id, mineRate(a, e) * dt);
    }
  }

  /* ---------- VERSE 1's finish line and the Verse-Up ---------- */
  // each goal: what you have and what it takes
  const verseGoals = () => [
    { id: "level", name: "Level", have: s.level, need: s.capAt ? Math.min(s.capAt, VU.need.level) : VU.need.level },
    { id: "dawns", name: G.currency, have: s.points, need: VU.need.dawns },
    { id: "cd", name: CD.name, have: s.verse.cd, need: VU.need.cd },
  ];
  const verseOpen = () => beaten() && !v2();   // the card shows once Soldier Dawn is beaten
  const verseReady = () => verseOpen() && verseGoals().every(g => g.have >= g.need);
  // what the Verse-Up will give: David Dust and Power Chamber energy
  const verseGives = () => ({ dust: s.points * VU.dust, energy: s.verse.cd * VU.chamber });
  // a fresh start in Verse 2 (from Verse-Up, or when Dr. Egg Dawn's aura swallows the Dawnverse)
  function startVerse2(energy) {
    const fresh = clean({ vn: 2, dawnos: { won: true }, evolved: true, temu: "beaten" }).v2;
    s.vn = 2; s.v2 = { stage: 0, energy, silo: 0, charges: {}, stations: CH.slots.map(() => ({ e: 0, dawn: null, left: 0, part: null })), intro: s.v2?.intro === true && energy === 0, craft: fresh.craft, egg: fresh.egg, res: fresh.res };
    s.points = 0; s.level = 1; s.xp = 0; s.rebuild = 0;
    s.verse.cd = 0; s.verse.syr = 0; s.verse.pending = ""; s.verse.angry = false; s.verse.prog = { dawns: 0, cd: 0 };
    for (const u of [...G.click, ...G.helpers, ...G.boosts, ...G.army.servants, ...G.davidUps]) s.levels[u.id] = 0;
    for (const a of G.army.servants) s.distributors[a.id] = 0;
    s.farm = s.farm.map(() => ({ who: "", left: 0, rest: 0 }));
    s.boon = { id: "", left: 0 }; s.lucky = { id: "", left: 0 };
    s.mine.on = "";
  }
  function verseUp() {
    if (!verseReady()) return false;
    const got = verseGives();
    s.lvHist = [...(s.lvHist || []), s.level];   // the level Verse 1 ended at counts toward the Cumulative Level
    s.product = safe(s.product + got.dust, s.product);
    startVerse2(got.energy);
    calc();
    return got;
  }

  /* ---------- DAWNCRAFT (Verse 2, stage 1): miners, ores, the crafting table and the dragon ---------- */
  const crafting = () => v2();
  const collectorsAll = () => G.army.servants.reduce((t, a) => t + (a.resist ? 0 : dist(a) - (s.vn === 2 && s.v2?.egg?.hunt?.who === a.id ? s.v2.egg.hunt.n : 0)), 0);   // (not counting collectors out searching for David Balls)   // (Dawnhogs don't go down the mine: they join the Resistance Force)
  // MINE LEVELS: how many miners fit, how lucky they are, and what the next level costs
  const shaftLevel = () => s.v2?.craft?.mlv || 1;
  const shaftCap = () => DC.levels[shaftLevel() - 1].miners;
  const shaftLuck = ore => DC.levels[shaftLevel() - 1].luck[ore] || 1;
  const shaftUpCost = () => DC.levels[shaftLevel()]?.cost || null;
  const canShaftUp = () => { const c = shaftUpCost(), cr = s.v2?.craft; if (!crafting() || !c) return false; return s.points >= c.dawns && DC.ores.every(o => cr.ores[o.id] >= (c[o.id] || 0)); };
  function shaftUp() {
    if (!canShaftUp()) return false;
    const c = shaftUpCost(), cr = s.v2.craft;
    s.points -= c.dawns; for (const o of DC.ores) cr.ores[o.id] -= c[o.id] || 0;
    cr.mlv++; calc();
    return cr.mlv;
  }
  // the mine level the next Dawncraft phase needs (0: none)
  const shaftNeed = () => crafting() && s.v2.stage < V2.parts[0].to ? DC.phaseNeeds[s.v2.stage + 1] || 0 : 0;
  const miners = () => crafting() ? Math.max(0, Math.min(s.v2.craft.miners, collectorsAll(), shaftCap())) : 0;
  // miners digging out ores aren't searching: each ore being dug takes DC.digCrew of them
  const digging = () => crafting() ? s.v2.craft.waiting.filter(w => w.dig).length : 0;
  const diggers = () => Math.min(miners(), Math.ceil(miners() * DC.digCrew * digging()));
  const searchers = () => Math.max(0, miners() - diggers());
  const minerShare = () => { const all = collectorsAll(); return all ? miners() / all : 0; };   // the part of your collectors down in the mine
  function setMiners(n) { if (!crafting()) return 0; s.v2.craft.miners = Math.max(0, Math.min(collectorsAll(), shaftCap(), Math.floor(n))); calc(); return s.v2.craft.miners; }
  const itemOf = id => DC.items.find(i => i.id === id);
  const hasItem = id => !!s.v2?.craft?.items[id];
  const ownedItems = () => crafting() ? DC.items.filter(i => i.kind !== "apple" && hasItem(i.id)) : [];
  // the best of a kind: swords by damage, armor by armor points, pickaxes by speed
  const bestOf = kind => ownedItems().filter(i => i.kind === kind).sort((a, b) => (b.damage || b.armor || b.find || 0) - (a.damage || a.armor || a.find || 0))[0] || null;
  const findTimes = () => bestOf("pickaxe")?.find || 1, digTimes = () => bestOf("pickaxe")?.dig || 1;
  // what you're wearing: the sword and armor in your gear slots (they give a small boost, and you fight the dragon in them)
  const worn = kind => { const id = s.v2?.craft?.eq?.[kind]; return id && hasItem(id) ? itemOf(id) : null; };
  const wornAll = () => DC.slots.map(worn).filter(Boolean);
  const gearAll = () => (crafting() ? 1 + wornAll().reduce((t, i) => t + (i.earn || 0), 0) : 1) * (s.v2?.craft?.won ? DR.winTimes : 1) * (s.v2?.egg?.won ? G.egg.winTimes : 1);
  const gearClick = () => crafting() ? wornAll().reduce((t, i) => t * (i.clicks || 1), 1) : 1;
  function wearGear(id, kind) {
    const it = itemOf(id); if (!crafting()) return false;
    if (!id) { if (!DC.slots.includes(kind)) return false; delete s.v2.craft.eq[kind]; calc(); return true; }   // (take it off)
    if (!it || !hasItem(id) || !DC.slots.includes(it.kind) || (kind && kind !== it.kind)) return false;
    s.v2.craft.eq[it.kind] = id; calc(); badgeCheck();
    return true;
  }
  // how long your miners take to dig an ore out once you click it: slower for better ores, faster with a better pickaxe
  const digSecs = ore => Math.max(3, Math.ceil(DC.ores.find(o => o.id === ore).secs / digTimes()));
  const hitsFor = digSecs;   // (older name)
  // every second: miners in the mine get closer to finding each ore; a found ore waits to be dug out
  function mineTick(dt) {
    const m = miners(), cr = s.v2.craft;
    if (!m) return;   // (no miners: nobody finds or digs anything)
    // the ores you clicked: miners dig them out over time
    for (const w of [...cr.waiting]) {
      if (!w.dig) continue;
      w.left -= dt;
      if (w.left <= 0) { const k = cr.waiting.indexOf(w); cr.waiting.splice(k, 1); cr.ores[w.ore]++; cr.dug[w.ore] = (cr.dug[w.ore] || 0) + 1; evStat("dug"); C.onDug?.(DC.ores.find(o => o.id === w.ore)); rareFind(w.ore); }
    }
    const crew = 1 - Math.exp(-searchers() / DC.crew);   // (only the miners not busy digging)
    for (const o of DC.ores) {
      if (o.stage2 && !hogsStage()) continue;   // (Dawnium: only in Stage 2, The Dawnhogs)
      if (cr.waiting.length >= DC.waiting) { cr.found[o.id] = Math.min(cr.found[o.id], .999); continue; }
      cr.found[o.id] += dt / o.every * crew * findTimes() * shaftLuck(o.id);
      while (cr.found[o.id] >= 1 && cr.waiting.length < DC.waiting) {
        cr.found[o.id] -= 1;
        cr.waiting.push({ ore: o.id, dig: 0, total: 0, left: 0, id: Math.floor(Math.random() * 1e9) });
        C.onOre?.(o);
      }
      if (cr.waiting.length >= DC.waiting) cr.found[o.id] = Math.min(cr.found[o.id], .999);   // (full: the next one waits for room)
    }
  }
  // SUPER RARE FINDS: now and then (very rarely) an ore turns up a Dawn, or a banner and chat GIF, you don't have yet
  const rareHave = f => f.dawn ? (s.gifts || []).includes(f.dawn) : f.looks.every(id => s.look.owned.includes(id));
  function rareFind(ore, roll = Math.random()) {
    const R = DC.rare, left = R.finds.filter(f => !rareHave(f));
    if (!left.length || roll >= R.chance * (R.oreTimes[ore] || 1)) return null;
    const f = left[Math.floor(Math.random() * left.length)];
    if (f.dawn) giveGift(f.dawn); else for (const id of f.looks) if (!s.look.owned.includes(id)) s.look.owned.push(id);
    calc(); C.onRare?.(f);
    return f;
  }
  // click a found ore: your miners start digging it out ("start"), or are already on it ("busy")
  function dig(id) {
    const cr = s.v2.craft, w = cr.waiting.find(x => x.id === id);
    if (!crafting() || !w) return "";
    if (w.dig) return "busy";
    w.dig = 1; w.total = w.left = digSecs(w.ore);
    return "start";
  }
  const apple = () => DC.items.find(i => i.kind === "apple");
  // CRAFTING TAKES TIME at a table: the item's own time (what it is, its stats, its ore), sped up by the Dawns helping there
  function craftSecs(it) {
    const T = DC.craftTime, ore = Object.keys(it.cost)[0];
    const stats = Object.entries(T.stat).reduce((t, [k, w]) => t + (it[k] ? (k === "find" || k === "dig" || k === "clicks" ? it[k] - 1 : it[k]) * w : 0), 0);
    return Math.round((T.kind[it.kind] || 120) * (T.ore[ore] || 1) * (1 + stats));
  }
  const tables = () => s.v2?.craft?.tables || [];
  const tableOf = id => tables().findIndex(t => t.helpers.includes(id));   // the table a Dawn is helping at (-1: none)
  const helpOf = id => mineLv(id) * DC.perLevel;
  const tableSpeed = i => 1 + (tables()[i]?.helpers || []).reduce((t, id) => t + helpOf(id), 0);
  const queuedApples = () => tables().filter(t => t.job?.id === apple().id).length;
  const beingCrafted = id => tables().some(t => t.job?.id === id);
  const canCraft = (id, table) => { const it = itemOf(id), cr = s.v2?.craft; if (!crafting() || !it) return false;
    if (it.stage2 && !hogsStage()) return false;
    if (it.kind === "apple" ? cr.apples + queuedApples() >= it.most : it.kind === "cd" ? s.v2.egg.vials + tables().filter(t => t.job?.id === id).length >= it.most : hasItem(id) || beingCrafted(id)) return false;
    if (table != null ? !tables()[table] || tables()[table].job : !tables().some(t => !t.job)) return false;
    return Object.entries(it.cost).every(([o, n]) => cr.ores[o] >= n); };
  // start crafting at a table (the first free one if you don't say): the ores are used now, the item comes when it's done
  function craft(id, table) {
    if (table == null) table = tables().findIndex(t => !t.job);
    if (!canCraft(id, table)) return false;
    const it = itemOf(id), cr = s.v2.craft, secs = craftSecs(it);
    for (const [o, n] of Object.entries(it.cost)) cr.ores[o] -= n;
    cr.tables[table].job = { id, total: secs, left: secs };
    calc();
    return true;
  }
  function craftTick(dt) {
    tables().forEach((t, i) => {
      if (!t.job) return;
      t.job.left -= dt * tableSpeed(i);
      if (t.job.left > 0) return;
      const it = itemOf(t.job.id), cr = s.v2.craft; t.job = null;
      if (it.kind === "apple") cr.apples = Math.min(it.most, cr.apples + 1); else if (it.kind === "cd") s.v2.egg.vials = Math.min(it.most, s.v2.egg.vials + 1); else { cr.items[it.id] = true; if (DC.slots.includes(it.kind) && !worn(it.kind)) cr.eq[it.kind] = it.id; }   // (an empty slot: she wears it right away)
      evStat("crafts"); calc(); badgeCheck(); C.onCrafted?.(it, i);
    });
  }
  // a Dawn from your Dawn Force helps at a table (or stops: table -1). Not while she's in a Power Chamber station
  function setHelper(id, table) {
    const x = MD.dawns.find(y => y.id === id); if (!crafting() || !x || x.gift || !mineHas(x)) return false;
    const now = tableOf(id);
    if (table < 0) { if (now < 0) return false; tables()[now].helpers.splice(tables()[now].helpers.indexOf(id), 1); calc(); return true; }
    const t = tables()[table]; if (!t || now === table || stationOf(x) >= 0 || t.helpers.length >= DC.helpers) return false;
    if (now >= 0) tables()[now].helpers.splice(tables()[now].helpers.indexOf(id), 1);
    t.helpers.push(id); calc(); badgeCheck();
    return true;
  }
  // another crafting table (up to DC.tables), paid for in ores
  const tableCost = () => tables().length < DC.tables ? DC.tableCost[tables().length - 1] : null;
  const canBuyTable = () => { const c = tableCost(), cr = s.v2?.craft; return crafting() && !!c && Object.entries(c).every(([o, n]) => cr.ores[o] >= n); };
  function buyTable() { if (!canBuyTable()) return false; const c = tableCost(); for (const [o, n] of Object.entries(c)) s.v2.craft.ores[o] -= n; s.v2.craft.tables.push({ job: null, helpers: [] }); calc(); badgeCheck(); return true; }
  // SELLING ORES: for Dawns or David Dust (worth "sell" seconds of what you earn of each)
  const orePrice = (ore, what) => { const p = DC.sell[ore]; return !p ? 0 : what === "dust" ? p.dust * productRate() : p.dawns * rate.sec; };
  function sellOre(ore, n, what) {
    const cr = s.v2?.craft; n = Math.floor(n); if (!crafting() || !(n > 0) || !DC.sell[ore] || cr.ores[ore] < n) return 0;
    const got = orePrice(ore, what) * n; if (!(got > 0)) return 0;
    cr.ores[ore] -= n; cr.sold = (cr.sold || 0) + n;
    if (what === "dust") s.product = safe(s.product + got, s.product); else s.points = safe(s.points + got, s.points);
    calc(); badgeCheck();
    return got;
  }
  // the dragon fight: your health, armor and damage come from your progression and your gear
  function dragonStats() {
    const sword = worn("sword"), armor = ["helmet", "chestplate", "leggings", "boots"].reduce((t, k) => t + (worn(k)?.armor || 0), 0);   // (what you're wearing)
    const lvH = Math.min(DR.mostLevelHearts, Math.floor(s.level / DR.levelsPerHeart)), phH = Math.floor((s.v2.stage + 1) / 2), arH = Math.floor(armor / DR.armorPerHeart), swH = sword?.hearts || 0;
    const extra = s.level / DR.levelPerDamage;
    return { hearts: DR.baseHearts + lvH + phH + arH + swH, parts: { base: DR.baseHearts, level: lvH, phases: phH, armor: arH, sword: swH },
      armor, block: Math.min(20, armor) * DR.block, sword, arrow: DR.arrow + extra, melee: (sword?.damage || DR.fist) * (1 + s.level / DR.levelPerSword), apples: s.v2.craft.apples, appleHeal: apple().heal,
      best: Object.fromEntries(DC.slots.map(k => [k, worn(k)])) };
  }
  const dragonAt = () => v2() && s.v2.stage >= V2.parts[0].to;   // she shows up after Dawncraft's last phase
  const dragonWait = () => Math.ceil(s.v2?.craft?.rest || 0);
  const canFightDragon = () => dragonAt() && !s.v2.craft.won && !dragonWait();
  function eatApple() { if (!s.v2.craft.apples) return false; s.v2.craft.apples--; return true; }
  function dragonOver(won) {
    const cr = s.v2.craft;
    if (won) { cr.won = true; cr.wins++; calc(); badgeCheck(); return "won"; }
    s.points = Math.floor(s.points * (1 - DR.loseDawns)); cr.rest = DR.rest;
    cr.items = {}; cr.eq = {}; cr.apples = 0;   // losing costs every Dawn Mine item you'd crafted: craft them all again, then fight her again
    calc();
    return "lost";
  }

  /* ---------- THE POWER CHAMBER (Verse 2) ---------- */
  // STATIONS: put energy into a station (as little as you like, up to stationMax), then put a Dawn in it. The fuller it is, the
  // more she's boosted. While a Dawn is in it the energy drains (a full station lasts "minutes"), and when it's empty, or she
  // comes out, she cools down for a while (longer the more energy she used, up to "cooldown").
  // A full station holds what overcharging your highest-level Dawn would take, so the most it can do keeps pace with your Dawns.
  const chargeCost = x => CH.cost * CH.costGrowth ** mineLv(x.id);
  const stationMax = () => { const have = MD.dawns.filter(x => mineHas(x) && !x.gift); return Math.max(CH.cost, ...have.map(chargeCost)); };
  const chargeSlots = () => v2() ? CH.slots.filter(at => s.v2.stage >= at).length : 0;
  const chargingNow = () => (s.v2.stations || []).filter(st => st.dawn).length;
  const chargeState = x => stationOf(x) >= 0 ? "on" : s.v2.charges[x.id]?.cool > 0 ? "cooling" : "ready";
  const canCharge = x => v2() && !!x && mineHas(x) && !x.gift && chargeState(x) === "ready" && !(crafting() && tableOf(x.id) >= 0);   // (not while she's helping at a crafting table)
  // energy into station i (it takes what fits; returns how much went in)
  function fillStation(i, amount) {
    if (!v2() || i < 0 || i >= chargeSlots()) return 0;
    const st = s.v2.stations[i], n = Math.max(0, Math.min(amount, s.v2.energy, stationMax() - st.e));
    if (!(n > 0)) return 0;
    st.e += n; s.v2.energy -= n; calc();
    return n;
  }
  // take the energy back out of station i (only while no Dawn is in it)
  function emptyStation(i) {
    const st = s.v2.stations?.[i]; if (!st || st.dawn || !(st.e > 0)) return 0;
    const n = st.e; st.e = 0; s.v2.energy = safe(s.v2.energy + n, s.v2.energy); calc();
    return n;
  }
  // put a Dawn in station i (a Dawn already there comes out first)
  function charge(id, slot) {
    const x = MD.dawns.find(y => y.id === id);
    if (!canCharge(x) || slot == null || slot < 0 || slot >= chargeSlots()) return false;
    const st = s.v2.stations[slot];
    if (st.dawn || !(st.e > 0)) return false;   // (one Dawn at a time, and the station needs energy in it first)
    st.dawn = id; st.left = CH.minutes * 60; evStat("charges"); calc();
    return true;
  }
  // a Dawn comes out of her station (her time is up, or you take her out early): the energy that powered her is used up,
  // and she always cools down for the same time
  function unstation(i, why) {
    const st = s.v2.stations?.[i]; if (!st || !st.dawn) return false;
    const id = st.dawn;
    st.dawn = null; st.left = 0; st.e = 0;
    s.v2.charges[id] = { cool: CH.cooldown * 60 };
    const x = MD.dawns.find(y => y.id === id);
    if (why === "done") C.say(`${x.name}'s time in the station is up. She's cooling down`);
    calc();
    return true;
  }
  // pour Compound D into the chamber (part = how much of it)
  function pour(part = CH.pour) {
    if (!v2() || s.verse.cd < 1) return 0;
    const n = s.verse.cd * Math.min(1, Math.max(0, part));
    s.verse.cd -= n; s.v2.energy = safe(s.v2.energy + n, s.v2.energy);
    return n;
  }
  // MAKE ENERGY: everything in the silo becomes energy ("energyPer" energy for each Compound D)
  function makeEnergy() {
    if (!v2() || s.v2.silo < 1) return 0;
    if (eggHolds() && !(s.v2.egg.power > 0)) return 0;   // (Dr. Egg Dawn has drained it dry)
    // (while she holds the chamber, each press makes one full station's worth, so you choose how much to drain)
    const use = eggHolds() ? Math.min(s.v2.silo, stationMax() / CH.energyPer) : s.v2.silo, n = use * CH.energyPer;
    s.v2.silo -= use; if (s.v2.silo < 1) s.v2.silo = 0; s.v2.energy = safe(s.v2.energy + n, s.v2.energy);
    if (eggHolds()) { s.v2.egg.power = Math.max(0, s.v2.egg.power - energyDrainFor(n)); if (s.v2.egg.power <= 0) eggComes(); }   // (making energy drains the chamber too)
    return n;
  }
  /* ---------- THE DAWNHOGS (Verse 2, Stage 2): Dr. Egg Dawn's takeover of the Power Chamber ---------- */
  const EG = G.egg, HOGS = G.army.servants.filter(a => a.resist);
  const oresNow = () => DC.ores.filter(o => !o.stage2 || hogsStage());   // (Dawnium only shows up in Stage 2, The Dawnhogs)
  const hogsStage = () => v2() && s.v2.stage >= V2.parts[1].from;
  const eggHolds = () => hogsStage() && !s.v2.egg.won;   // she has your Power Chamber
  const resistance = () => HOGS.reduce((t, a) => t + resOf(a) * a.resist, 0);
  const eggSlow = () => 1 + Math.sqrt(resistance()) / EG.resistK;   // how many times slower the Resistance Force makes her drain
  const eggRate = () => 1 / (EG.drainSecs * eggSlow());   // (the share of a full chamber she drains each second)
  const eggLeft = () => eggHolds() && !s.v2.egg.due ? s.v2.egg.power / eggRate() : 0;
  const energyDrainFor = n => n / Math.max(1, stationMax()) * EG.energyDrain;   // (a full station's worth of energy drains "energyDrain")
  function setResist(id, n) {
    const a = HOGS.find(x => x.id === id); if (!hogsStage() || !a || !canServe(a)) return 0;
    s.v2.res[id] = Math.max(0, Math.min(lv(a.id), Math.floor(n))); calc();
    return s.v2.res[id];
  }
  // pour the Compound D you've crafted into the chamber: each one fills it back up a bit
  function pourCD() {
    const e = s.v2.egg, it = DC.items.find(i => i.kind === "cd");
    if (!eggHolds() || e.due || !e.vials || e.power >= 1) return 0;
    const before = e.power; e.power = Math.min(1, e.power + e.vials * it.fill); e.vials = 0; calc();
    return e.power - before;
  }
  function eggComes() { const e = s.v2.egg; if (e.due) return; e.due = true; e.power = 0; calc(); C.onEggCome?.(); }
  function eggTick(dt) {
    const e = s.v2.egg; if (!eggHolds()) return;
    if (!e.told) { e.told = true; C.onEggTakeover?.(); }
    if (e.due) return;
    e.power = Math.max(0, e.power - dt * eggRate());
    if (e.power <= 0) eggComes();
  }
  /* DAVID BALLS in the Dawn Mine (The Dawnhogs): send collectors to search for them. It's up to chance: more and stronger collectors
     have better odds. Searching collectors don't bring in Compound D or mine. All 7: a wish for the fight. */
  const BL = DC.balls;
  const canHunt = (a, n) => eggHolds() && !s.v2.egg.due && !s.v2.egg.wish && s.v2.egg.balls < BL.count && !s.v2.egg.hunt.who && a && a.distributor && !a.resist && a.dust > 0 && n >= 1 && n <= dist(a) - (s.search?.who === a.id ? s.search.n : 0);
  const huntOdds = (a, n) => Math.min(BL.luck, 1 - Math.exp(-(BL.tripMax - BL.tripMin) * n * a.dust / BL.search));   // the chance a trip finds one
  function sendHunt(id, n) {
    const a = G.army.servants.find(x => x.id === id); n = Math.floor(n);
    if (!canHunt(a, n)) return false;
    const rate = n * a.dust / BL.search, at = BL.tripMin - Math.log(1 - Math.random()) / rate;
    s.v2.egg.hunt = { who: a.id, n, t: 0, find: at <= BL.tripMax && Math.random() < BL.luck ? at : 0 };   // (0: this trip comes back empty-handed)
    calc(); return true;
  }
  function endHunt() { s.v2.egg.hunt = { who: "", n: 0, t: 0, find: 0 }; calc(); }
  function huntTick(dt) {
    const e = s.v2?.egg, hu = e?.hunt; if (!hu?.who) return;
    if (!eggHolds() || e.due || e.balls >= BL.count) return endHunt();
    const a = G.army.servants.find(x => x.id === hu.who); hu.n = Math.min(hu.n, dist(a)); if (hu.n < 1) return endHunt();
    hu.t += dt;
    if (hu.find && hu.t >= hu.find) { e.balls++; endHunt(); C.onBall?.(e.balls, a); }
    else if (hu.t >= BL.tripMax) { endHunt(); C.onBall?.(0, a); }
  }
  function ballFind() { const e = s.v2?.egg; if (!eggHolds() || e.balls >= BL.count || e.wish) return false; e.balls++; C.onBall?.(e.balls); return true; }   // (testing)
  function makeWish(id) { const e = s.v2.egg; if (e.balls < DC.balls.count || !EG.wishes.some(w => w.id === id)) return false; e.wish = id; e.balls = 0; return true; }
  const canFightEgg = () => eggHolds() && s.v2.egg.due;
  // the fight is over: win, she's gone for good; lose, the Dawnverse falls (a "second chance" wish: fight her again)
  function eggOver(won) {
    const e = s.v2.egg;
    if (won) { e.won = true; e.due = false; e.power = 1; e.hunt = { who: "", n: 0, t: 0, find: 0 }; if (e.wish !== "again") e.wish = ""; calc(); badgeCheck(); return "won"; }
    e.losses++;
    if (e.wish === "again") { e.wish = ""; e.again = true; return "again"; }
    if (e.wish) e.wish = "";
    startVerse2(0); calc();
    return "reset";
  }
  // THE SILO: how much Compound D it holds, and Compound D flowing into it
  const siloCap = () => { const have = MD.dawns.filter(x => mineHas(x) && !x.gift); return CH.silo * Math.max(CH.cost, ...have.map(chargeCost)); };
  function chamberTick(dt) {
    let changed = false;
    // the Compound D you have flows into the silo until it's full; you turn what's in the silo into energy with Make Energy
    const room = siloCap() - s.v2.silo;
    if (room > 0 && s.verse.cd > 0) { const n = Math.min(room, s.verse.cd); s.verse.cd -= n; s.v2.silo = safe(s.v2.silo + n, s.v2.silo); }
    const max = stationMax();
    (s.v2.stations || []).forEach((st, i) => {
      if (st.part != null) { st.e = st.part * max; st.part = null; changed = true; }   // (an overcharge from before the stations)
      if (i >= chargeSlots() && st.dawn) { unstation(i); return; }
      if (!st.dawn) return;
      st.left = (st.left > 0 ? st.left : CH.minutes * 60) - dt;
      if (st.left <= 0) unstation(i, "done");
    });
    for (const [id, c] of Object.entries(s.v2.charges)) {
      if (!(c.cool > 0)) { delete s.v2.charges[id]; continue; }
      c.cool -= dt;
      if (c.cool <= 0) { delete s.v2.charges[id]; const x = MD.dawns.find(y => y.id === id); C.say(`${x.name} can go in a station again`); }
    }
    if (changed) calc();
  }

  /* ---------- Dawnku and her auras ---------- */
  const auraAt = level => D.auras.reduce((at, a, i) => a.level <= level ? i : at, -1);   // -1 = no aura yet
  function evolve() {
    if (s.temu !== "beaten" || s.evolved) return false;
    s.evolved = true; calc();
    const last = G.forms[G.forms.length - 1].name;
    C.say(`Dawn moved on from ${last}, so ${last}s can join the ${D.armyName}!`);
    return true;
  }
  const distCost = a => Math.ceil(a.cost * G.distributors.cost * G.distributors.growth ** dist(a) * (1 - Math.min(.6, ab("collectCost") - 1)));   // Dawnsenberg makes them cheaper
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
  // Dawnverse helpers and clicks ("verse") show up once Dawn reaches that stage
  const reached = u => u.v2 != null ? v2() && s.v2.stage >= u.v2   // (Verse 2 only, from that phase)
    : u.verse == null || (verse() && (v2() ? s.v2.stage >= v2At(u.verse) : s.verse.stage >= u.verse));
  const canBuy = u => !owned(u) && reached(u) && (!u.form || canServe(u)) && costOf(u) <= s.points;
  function buy(u) {
    if (!canBuy(u)) return false;
    s.points -= costOf(u); s.levels[u.id] = lv(u.id) + 1; evBought(u, 1);
    calc();
    return true;
  }
  // buying several levels at once (x10 or Max on the Click and Helpers tabs): what n levels cost, and how many you can afford (up to "most")
  function costFor(u, n) {
    if (once(u)) return u.cost;
    let t = 0; const L = lv(u.id);
    for (let k = 0; k < n; k++) t += Math.ceil(u.cost * u.growth ** (L + k));
    return t;
  }
  function affordable(u, most = 1000) {
    if (once(u)) return canBuy(u) ? 1 : 0;
    if (!reached(u) || (u.form && !canServe(u))) return 0;
    let t = 0, n = 0; const L = lv(u.id);
    while (n < most) { const c = Math.ceil(u.cost * u.growth ** (L + n)); if (t + c > s.points) break; t += c; n++; }
    return n;
  }
  function buyMany(u, n) {
    let got = 0;
    while (got < n && canBuy(u)) { s.points -= costOf(u); s.levels[u.id] = lv(u.id) + 1; got++; }
    if (got) { evBought(u, got); calc(); }
    return got;
  }

  // Every click, Dawn earned and Product made is 1 XP.
  function click() { s.stats.clicks++; evStat("clicks"); s.stats.earned = safe(s.stats.earned + rate.click, s.stats.earned); progDawns(rate.click); s.points = safe(s.points + rate.click, s.points); addXp(1 + rate.click); if (verse()) mineXp(shownDawn()?.id, MD.clickXp); return rate.click; }
  function tick(dt) {
    const dawns = rate.sec * dt, product = productRate() * dt;
    evTick(dt);
    s.stats.time += dt; s.stats.earned = safe(s.stats.earned + dawns, s.stats.earned); progDawns(dawns);
    s.points = safe(s.points + dawns, s.points); s.product = safe(s.product + product, s.product); addXp(dawns + product);
    farmTick(dt); searchTick(dt); buildTick(dt); boonTick(dt); luckyTick(dt); verseTick(dt);
    if (s.temu === "on" && !C.fighting) temuTakes(G.temu.perMinute / 60 * dt);
    if ((badgeWait -= dt) <= 0) { badgeWait = 1; badgeCheck(); }   // new badges, about once a second
  }

  /* ---------- numbers as text ---------- */
  const UNITS = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];
  function fmt(n) {
    if (C.sci && n >= 1e6) return n.toExponential(2).replace("e+", "e");   // the "Scientific" number setting
    if (n < 1000) return n % 1 && n < 100 ? n.toFixed(1).replace(".0", "") : String(Math.floor(n));
    let u = Math.floor(Math.log10(n) / 3);
    if (u >= UNITS.length) return n.toExponential(2).replace("e+", "e");
    let x = Math.floor(n / 1000 ** u * 100) / 100;
    if (x >= 1000) { x /= 1000; u++; }
    return x.toFixed(x < 10 ? 2 : x < 100 ? 1 : 0) + (UNITS[u] ?? "");
  }

  /* ---------- balance fix ----------
     The David upgrades used to multiply on themselves and could run Dawns up to Infinity (or NaN).
     Once per save: anything that got bought with those runaway Dawns comes back down to what a real game could afford,
     and broken numbers are replaced with enough to keep going (the next stage up). */
  const ECON = 6, CAP = 1e32;
  function repair(d) {
    if (s.econ === ECON) return;
    const had = s.econ;
    s.econ = ECON;
    // (fixes 5 and 6) one time each, no exceptions: anyone above level pushAbove goes down to pushTo plus the last three digits
    // of their level (19,232 becomes 3,232). It's not a cap: they keep levelling up after.
    if (s.level > G.levels.pushAbove) { s.level = G.levels.pushTo + s.level % 1000; s.xp = 0; C.repairedNow = true; }
    if (s.best > G.levels.pushAbove) s.best = Math.max(s.level, G.levels.pushTo + s.best % 1000);
    // (fix 6) David upgrades were capped at level 5 and made much more expensive: everyone who had any gets back all the
    // David Dust they spent unlocking them, loses them, and sees an alert. (Saves older than fix 4 were refunded by the fixes below.)
    if (had >= 4 && had < 6 && s.dunlocked.length) {
      let back = 0;
      for (const id of s.dunlocked) back += G.davidRefund[id] || G.davidBoostRefund[id] || 0;
      s.product += back; s.davidBack = back; s.davidNote = true;
      s.dunlocked = [];
      for (const u of G.davidUps) s.levels[u.id] = 0;
      C.repairedNow = true;
    }
    if (!d || had >= 4) return;   // the fixes below were already done to this save
    C.repairedNow = true;   // (the backup save gets replaced too, so the old broken one isn't loaded again)
    // (fix 4) David's Boosts were taken out too: the David Dust spent on them comes back, for everyone who bought any
    let boostBack = 0;
    for (const id of Array.isArray(d.dunlocked) ? d.dunlocked : []) boostBack += G.davidBoostRefund[id] || 0;
    s.product += boostBack; s.fixBoostRefund = boostBack;
    // the David upgrades and boosts came back reworked: everyone starts them over (their David Dust was refunded above)
    s.dunlocked = [];
    for (const u of G.davidUps) s.levels[u.id] = 0;
    // anyone who gets David Dust back and doesn't get the big alert gets the refund alert, then sees what they got
    const note = () => { if (!s.fixNote && (s.fixRefund || s.fixBoostRefund)) s.refundNote = true; };
    if (had >= 3) return note();   // the rest was already done to this save (fix 3)
    // the alert: level cutTo or higher and their Dawns had gone infinite (Infinity/NaN, which saves as null)
    const FA = G.fixAlert, was = Math.floor(num(d.level));
    if (was >= G.levels.cutTo && (d.points === null || (typeof d.points === "number" && !Number.isFinite(d.points)))) {
      s.fixNote = true;   // they get the alert, 1 billion David Dust and the banner
      s.product += FA.dust;
      if (!s.look.owned.includes(FA.banner)) s.look.owned.push(FA.banner);
      if (!s.badges.includes(FA.badge)) s.badges.push(FA.badge);
    }
    // the David Dust spent unlocking the removed David upgrades comes back
    let refund = 0;
    for (const id of Array.isArray(d.dunlocked) ? d.dunlocked : []) refund += G.davidRefund[id] || 0;
    s.product += refund; s.fixRefund = refund;
    note();
    // one time: anyone above level cutTo goes back to cutTo plus the last three digits (32,292 becomes 10,292)
    if (s.level > G.levels.cutTo) { s.level = G.levels.cutTo + s.level % 1000; s.xp = 0; }
    if (s.best > G.levels.cutTo) s.best = Math.max(s.level, G.levels.cutTo + s.best % 1000);
    const broke = v => v === null || (typeof v === "number" && !(v >= 0 && v < CAP));   // Infinity/NaN (saved as null) or way past anything you can earn
    const most = (cost, growth) => Math.max(0, Math.floor(Math.log(CAP / cost) / Math.log(growth)) + 1);
    for (const u of [...G.click, ...G.helpers, ...G.army.servants, ...G.davidUps]) if (u.growth) s.levels[u.id] = Math.min(lv(u.id), most(u.cost, u.growth));
    for (const a of G.army.servants) if (s.distributors[a.id]) s.distributors[a.id] = Math.min(s.distributors[a.id], most(a.cost * G.distributors.cost, G.distributors.growth));
    const next = verse() ? stageCost() : { dawns: 1e15, cd: 0 };
    if (broke(d.points)) s.points = next.dawns;
    if (s.fixNote) s.points *= 1 - G.fixAlert.takeDawns;   // (not mentioned in the alert)
    if (broke(d.product)) s.product = 1e15;
    if (verse() && broke(d.verse?.cd)) s.verse.cd = next.cd;
  }
  // nothing can ever turn your Dawns into Infinity or NaN: a bad number is thrown away and the last good one kept
  const safe = (v, was) => Number.isFinite(v) && v >= 0 ? v : was;

  /* ---------- badges ----------
     Earned once and kept. Each rule says when its badge is earned (the badges themselves are in config.js). */
  const BADGE_RULES = {
    temu: () => s.temu === "beaten",
    dawnku: () => s.evolved,
    dawnos: () => s.dawnos.won,
    dawnlander: () => verse() && (s.verse.gate || s.verse.stage > V.gate.at),
    injected: () => verse() && (!!s.verse.injected || s.verse.beaten),
    "fully-boosted": () => (s.verse?.boosted?.length || 0) >= V.stages.length,   // every Dawnverse phase's Dawn boosted by Compound D
    soldier: () => beaten(),
    dawnverse: () => verse() && s.verse.stage >= V.stages.length - 1,
    "level-500": () => s.best >= 500,
    "level-1000": () => s.best >= 1000,
    "level-5000": () => s.best >= 5000,
    "level-10000": () => s.best >= 10000,
    force: () => armySize() >= 1000,
    collectors: () => G.army.servants.reduce((t, a) => t + dist(a), 0) >= 500,
    style: () => s.look.owned.filter(id => { const c = COSMETICS.get(id); return c && !c.free && !c.gift; }).length >= 10,
    // the Arcade (arcade.js)
    "arcade-coin": () => (s.arcade.stats.played || 0) >= 1,
    dragon: () => !!s.v2?.craft?.won,
    // Dawncraft and the Dawn Stock Exchange
    "first-ore": () => Object.values(s.v2?.craft?.dug || {}).some(n => n > 0),
    diamonds: () => (s.v2?.craft?.dug?.diamond || 0) > 0,
    crafter: () => Object.keys(s.v2?.craft?.items || {}).length > 0,
    "full-diamond": () => ["helmet-diamond", "chest-diamond", "legs-diamond", "boots-diamond"].every(id => s.v2?.craft?.items?.[id]),
    "deep-dawncraft": () => v2() && s.v2.stage >= V2.parts[0].to,
    "full-crew": () => (s.v2?.craft?.tables || []).some(t => t.helpers.length >= DC.helpers),
    "three-tables": () => (s.v2?.craft?.tables || []).length >= DC.tables,
    "geared-up": () => DC.slots.every(k => s.v2?.craft?.eq?.[k]),
    "ore-trader": () => (s.v2?.craft?.sold || 0) >= 50,
    "mine-max": () => (s.v2?.craft?.mlv || 1) >= DC.levels.length,
    "master-crafter": () => DC.items.filter(i => i.kind !== "apple" && i.kind !== "cd").every(i => s.v2?.craft?.items?.[i.id]),
    "egg": () => !!s.v2?.egg?.won,
    shareholder: () => (s.stocks?.trades || 0) > 0,
    "dawn-street": () => (s.stocks?.wins || 0) >= 10,
    "arcade-dawnman": () => (s.arcade.stats.pm_levels || 0) >= 3,
    "arcade-ghosts": () => (s.arcade.stats.pm_ghosts || 0) >= 50,
    "arcade-invaders": () => (s.arcade.stats.si_waves || 0) >= 5,
    "arcade-dawnout": () => (s.arcade.stats.bo_levels || 0) >= 3,
    "arcade-dawntris": () => (s.arcade.stats.tt_lines || 0) >= 100,
    "arcade-snake": () => (s.arcade.stats["max:sn_len"] || 0) >= 40,
    "arcade-champion": () => typeof Arcade !== "undefined" && Arcade.CHALLENGES.every(c => s.arcade.claimed.includes(c.id)),
  };
  // quiet = no "badge earned" message (when a save loads with badges it already earned before badges existed)
  function badgeCheck(quiet) {
    for (const b of G.badges) if (!b.gift && !s.badges.includes(b.id) && BADGE_RULES[b.id]?.()) { s.badges.push(b.id); if (!quiet) C.onBadge?.(b); }
  }
  let badgeWait = 0;

  function load(d) { s = C.s = clean(d); repair(d); calc(); badgeCheck(true); }
  load(null);
  Object.defineProperty(C, "rate", { get: () => rate });
  return Object.assign(C, { evOpensAt, evIsOpen, evOn, evx, evData, couponsOf, evOff, canBuyOff, buyOff, evStat, evCanSee, evProg, evGoal, evDone, evClaimed, evReady, evClaim, displayDawn, displayGift, crafting, collectorsAll, miners, minerShare, setMiners, digging, diggers, searchers, hasItem, ownedItems, bestOf, worn, wornAll, wearGear, craftSecs, tables, tableOf, helpOf, tableSpeed, setHelper, tableCost, canBuyTable, buyTable, orePrice, sellOre, beingCrafted, rareFind, oresNow, hogsStage, eggHolds, resistance, eggSlow, eggRate, eggLeft, energyDrainFor, setResist, resOf, pourCD, ballFind, canHunt, huntOdds, sendHunt, endHunt, makeWish, canFightEgg, eggOver, eggComes, startVerse2, findTimes, digTimes, gearAll, gearClick, hitsFor, digSecs, dig, canCraft, craft, apple, dragonStats, dragonAt, dragonWait, canFightDragon, eatApple, dragonOver, costFor, affordable, buyMany, v2At, v2, held, charged, v2Dawn, verseGoals, verseOpen, verseReady, verseGives, verseUp, chargeCost, siloCap, makeEnergy, chargeSlots, chargingNow, chargeState, canCharge, charge, stationMax, stationOf, chargeK, chargeLv, fillStation, emptyStation, unstation, pour, canInjectMore, injectMore, madChance, againCost, againFill, extra, boostKind, support, boostTimes, reached, calc, badgeCheck, ab, effLv, powerLv, boostedDawn, dbTimes, mineHas, mineLv, mineNeed, canLevelMine, levelMine, shownDawn, stageDawn, equipDawn, kindEarns, giveGift, davidTimes, davidCost, davidMaxed, canBuyDavid, buyDavid, unlocked, canUnlock, unlockDavid, mineOf,
    cdRate, mineRate, luckyOften, beaten, canFight, soldierHit, soldierStats, soldierOver, lookOpen, syringeRate, syringeLeft, atGate, gateStats, gateOver, gateWait, gateReady, gateStart, stageCost, stagePart, canStageUp, shaftLevel, shaftCap, shaftLuck, shaftUpCost, canShaftUp, shaftUp, shaftNeed, stageUp, syringeFull, injectCost, canInject, injectEarly, inject, lastStage, owns, priceOf, canBuyLook, buyLook, equip, unequip, plainLook, wishList, boonTimes, catchLucky, load, click, tick, form, needXp, clearedAt, canServe, armySize, temuArrives, temuStarts, temuTakes, fightOver, making, xpTimes, productRate, auraAt, evolve, farmSlot, farmBoost, farmOpen, farmOpenAt, farmCost, farmState, canFarm, farm, maxLevel, away, stonesAt, stones, hunting, searchPower, canSearch, sendSearch, endSearch, buildCost, canBuild, buildBall, canWish, wish, mustFight, dawnosHit, dawnosOver, dustRate, dist, distCost, canPromote, promote, costOf, owned, canBuy, buy, lv, fmt });
})();
if (typeof module !== "undefined") module.exports = Core;
