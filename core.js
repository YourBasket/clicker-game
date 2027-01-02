/* The rules of the game: no drawing in here. Names and numbers are in config.js. */
"use strict";
const Core = (() => {
  const G = GAME, D = G.dawnku, X = G.dawnos, B = G.balls, M = G.multiverse, V = G.dawnverse, CD = G.compound, MD = G.mydawns, SD = G.soldier, VU = G.verseUp, V2 = G.verse2, CH = G.chamber, DC = G.dawncraft, DR = G.dawncraft.dragon, C = { say() {}, onAngry() {}, onForm() {}, onTakeover() {}, onAura() {}, onDawnos() {}, onStone() {}, onSnap() {}, fighting: false, G };   // ui.js fills these in
  const LOOKS = ["skin", "style", "border", "fx", "bg", "cursor", "banner", "music", "hand", "handacc", "felt", "deck"];   // (chat GIFs are only owned, not equipped)   // the store's slots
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
    // AFK MODE: on or off, what it does for you (buy, phase, farm, dig), and what it's done since you turned it on
    const af = d.afk && typeof d.afk === "object" ? d.afk : {};
    n.afk = { on: af.on === true, buy: af.buy !== false,
      since: num(af.since), got: num(af.got), buys: Math.floor(num(af.buys)), phases: Math.floor(num(af.phases)), levels: Math.floor(num(af.levels)), t: num(af.t) };
    n.evolved = d.evolved === true && n.temu === "beaten";   // she has become Dawnku
    // Dawnos: whether her warning was shown, whether she's been beaten, and the second-chance rematch.
    const dn = d.dawnos && typeof d.dawnos === "object" ? d.dawnos : {};
    n.dawnos = { warned: dn.warned === true, seen: dn.seen === true, won: dn.won && n.evolved ? true : false, rematch: dn.rematch === true };
    n.afk.on = n.afk.on && !!n.dawnos.won;   // (AFK Mode opens up once Dawnos is beaten)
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
        return { e: num(st.e), e0: dawn ? Math.max(num(st.e), num(st.e0)) : 0, dawn, left: dawn ? Math.min(CH.minutes * 60, num(st.left) > 0 ? num(st.left) : CH.minutes * 60) : 0, part: st.part != null ? Math.min(1, num(st.part)) : null }; }) };
    n.v2.hero = Math.min(n.v2.stage, Math.max(n.v2.stage - 1, Number.isFinite(v2.hero) ? Math.floor(v2.hero) : -1));   // (The Adawngers: transformed up to this phase)
    n.v2.dn = cleanDn(v2.dn);   // (Dawnos returns: the David Stones, Scour and her fight)
    n.v2.dc = cleanDc(v2.dc);   // (Doomsdawn: Dawncursion's raids and Protectors)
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
      won: cr.won === true, wins: Math.floor(num(cr.wins)), rest: Math.min(DR.rest, num(cr.rest)), dug: {}, depth: num(cr.depth) };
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
      prog: vd.prog && typeof vd.prog === "object" ? { dawns: num(vd.prog.dawns), cd: num(vd.prog.cd), ores: cleanOres(vd.prog.ores, d) } : { dawns: num(d.points), cd: num(vd.cd), ores: cleanOres(null, d) } };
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
    n.badges = (Array.isArray(d.badges) ? d.badges : []).filter((id, i, a) => (G.badges.some(b => b.id === id) || (typeof CustomItems !== "undefined" && CustomItems.isCustom(id))) && a.indexOf(id) === i);   // badges they've earned
    // the profile stats this player keeps private (hidden from their mini profile on the leaderboard)
    n.porder = (Array.isArray(d.porder) ? d.porder : []).filter((k, i, a) => typeof k === "string" && /^[a-z]{2,12}$/.test(k) && a.indexOf(k) === i).slice(0, 12);   // the order of the stats in their profile's list
    n.pgif = typeof d.pgif === "string" && /^[a-z0-9-]{1,30}$/.test(d.pgif) ? d.pgif : "";   // the GIF on their leaderboard profile
    n.phide = (Array.isArray(d.phide) ? d.phide : []).filter((k, i, a) => typeof k === "string" && /^[a-z]{2,12}$/.test(k) && a.indexOf(k) === i).slice(0, 20);
    n.fixNote = d.fixNote === true;
    n.guard = Math.min(1e6, Math.floor(num(d.guard))); n.signed = d.signed === true;   // (anti-cheat: times caught, and whether saves are signed)
    n.gifts = (Array.isArray(d.gifts) ? d.gifts : []).filter(id => MD.dawns.some(x => x.gift && x.id === id) || (typeof CustomItems !== "undefined" && CustomItems.isCustom(id)));   // (the developer's own gift Dawns are kept even before the game has heard of them)   // gift Dawns from the developer
    // THE ARCADE (after Dawnos): Dawn Tokens, the daily login streak, what you've done in the games, and the challenges you've claimed
    const ad = d.arcade && typeof d.arcade === "object" ? d.arcade : {};
    const counts = o => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([k, v]) => /^[a-z0-9_:]{1,32}$/i.test(k) && typeof v === "number" && Number.isFinite(v) && v > 0));
    n.arcade = { tokens: Math.min(9999, Math.floor(num(ad.tokens))), day: typeof ad.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ad.day) ? ad.day : "",
      streak: Math.floor(num(ad.streak)), days: Math.floor(num(ad.days)), stats: counts(ad.stats), claimed: (Array.isArray(ad.claimed) ? ad.claimed : []).filter((id, i, a) => typeof id === "string" && id.length < 40 && a.indexOf(id) === i),
      earned: num(ad.earned), wheelDay: typeof ad.wheelDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ad.wheelDay) ? ad.wheelDay : "",
      slotBet: Math.min(4, Math.max(0, Math.floor(num(ad.slotBet)))), cxp: num(ad.cxp) };
    // BATTLE (battle.js): Dawn Wars. Battle XP, matches, wins, knockouts, your best place, and the last match you were paid for
    const bt = d.battle && typeof d.battle === "object" ? d.battle : {};
    n.battle = { xp: num(bt.xp), played: Math.floor(num(bt.played)), wins: Math.floor(num(bt.wins)), kills: Math.floor(num(bt.kills)), best: Math.floor(num(bt.best)) || 0,
      dust: num(bt.dust), last: typeof bt.last === "string" ? bt.last.slice(0, 40) : "",
      duels: Math.floor(num(bt.duels)), duelWins: Math.floor(num(bt.duelWins)), duelKos: Math.floor(num(bt.duelKos)), lastDuel: typeof bt.lastDuel === "string" ? bt.lastDuel.slice(0, 40) : "",
      zb: (z => { const ZB = G.battle.zb, w = z.w && typeof z.w === "object" ? z.w : {};   // (Dawnbie Siege: runs, best wave, knockouts, each weapon's XP and perks, your picks)
        return { runs: Math.floor(num(z.runs)), best: Math.min(999, Math.floor(num(z.best))), kills: Math.floor(num(z.kills)), last: typeof z.last === "string" ? z.last.slice(0, 40) : "",
          dawn: ZB.dawns.some(x => x.id === z.dawn) ? z.dawn : "dawn", gun: ZB.guns.some(x => x.id === z.gun) ? z.gun : "blaster",
          w: Object.fromEntries(ZB.guns.map(g => { const o = w[g.id] && typeof w[g.id] === "object" ? w[g.id] : {};
            return [g.id, { xp: num(o.xp), perks: (Array.isArray(o.perks) ? o.perks : []).filter((p, i, a) => ZB.perks.some(x => x.id === p) && a.indexOf(p) === i).slice(0, ZB.level.slots.length) }]; })) }; })(bt.zb && typeof bt.zb === "object" ? bt.zb : {}) };   // (Super Dawn Bros: fights, wins, knockouts)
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
    const owned = new Set((Array.isArray(lo.owned) ? lo.owned : []).filter(id => typeof id === "string" && (COSMETICS.get(id) || (typeof CustomItems !== "undefined" && CustomItems.isCustom(id)))));
    for (const c of COSMETICS.list) if (c.free) owned.add(c.id);
    const eq = lo.equip && typeof lo.equip === "object" ? lo.equip : {}, equip = {};
    for (const slot of LOOKS) { const c = COSMETICS.get(eq[slot]); equip[slot] = c && owned.has(c.id) && c.kind === slot ? c.id : plainLook(slot); }
    n.look = { owned: [...owned], equip };
    // PROFILE: your profile picture (any Dawn you've cleared, or a gift Dawn: by name) and your profile's own frame (a border you own)
    n.look.pfp = typeof lo.pfp === "string" && lo.pfp.length <= 30 ? lo.pfp : "";
    n.look.pframe = typeof lo.pframe === "string" && (lo.pframe === "border-none" || owned.has?.(lo.pframe) || [...owned].includes(lo.pframe)) ? lo.pframe : "";
    // events: counters, claimed challenges and Shop Coupons
    n.ev = {};
    for (const e of G.events || []) {
      const x = d.ev?.[e.id]; if (!x || typeof x !== "object") continue;
      const st = {}; for (const [k, v] of Object.entries(x.st || {})) if (typeof v === "number" && isFinite(v) && v >= 0) st[k] = v;
      const dy = {}; for (const [k, t] of Object.entries(x.dy || {})) if (t && typeof t === "object") { dy[k] = {}; for (const [day, v] of Object.entries(t)) if (/^\d{4}-\d{2}-\d{2}$/.test(day) && typeof v === "number" && v >= 0) dy[k][day] = v; }
      const base = {}; for (const [k, v] of Object.entries(x.base || {})) if (e.challenges.some(c => c.id === k) && typeof v === "number" && isFinite(v) && v >= 0) base[k] = v;
      n.ev[e.id] = { dy, base, off: Math.max(0, Math.min(100, Math.floor(num(x.off)))), st, claimed: Array.isArray(x.claimed) ? x.claimed.filter(id => e.challenges.some(c => c.id === id)) : [], coupons: Math.max(0, Math.floor(num(x.coupons))),
        days: Array.isArray(x.days) ? x.days.filter(t => typeof t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t)).slice(0, 60) : [],
        pass: e.pass && Array.isArray(x.pass) ? [...new Set(x.pass.filter(k => Number.isInteger(k) && k >= 0 && k < e.pass.tiers.length))] : [] };   // (pass tiers claimed)
    }
    const lk = d.lucky && typeof d.lucky === "object" ? d.lucky : {};
    // CPS Dawn boosts stack: each one you catch is its own boost with its own timer (older saves had just one)
    n.lucky = { list: (Array.isArray(lk.list) ? lk.list : lk.id ? [lk] : []).filter(b => b && G.lucky.boosts.some(x => x.id === b.id) && num(b.left) > 0).slice(0, 30).map(b => ({ id: b.id, left: Math.min(G.lucky.secondsMax || G.lucky.seconds, num(b.left)), total: Math.min(G.lucky.secondsMax || G.lucky.seconds, num(b.total) || num(b.left)) })) };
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
  const away = a => (s.search && s.search.who === a.id ? s.search.n : 0) + (s.vn === 2 && s.v2?.egg?.hunt?.who === a.id ? s.v2.egg.hunt.n : 0) + (s.vn === 2 && s.v2?.dn?.trip?.who === a.id ? s.v2.dn.trip.n : 0);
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
    if (x.v2at !== undefined) return st.vn === 2 && (st.v2?.stage ?? 0) > x.v2at;   // (Doomsdawn: once Dawn moves on from her phase)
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
  const chargeK = x => { const i = stationOf(x); if (i < 0) return 0; const st = s.v2.stations[i]; return st.e > 0 ? Math.min(1, st.e / stationMax()) : 0; };   // (the energy powering her station: it drains over her time there, and her boost with it)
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
    n *= eqT("mineXp");   // (Dewghie's perk)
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
  // The Adawngers: halfway through her phase, a Dawn transforms into her hero form for good (s.v2.hero = the furthest phase that has)
  const heroed = i => !!V2.stages[i]?.hero && (s.v2?.hero ?? -1) >= i;
  const v2Info = i => { const x = V2.stages[i]; return !x ? null : heroed(i) ? { ...x, ...x.hero, base: x.name } : x; };
  const v2Dawn = i => { const x = v2Info(i); return { id: "v2-" + i, name: x.name, image: x.image || V2.placeholder, v2: true }; };
  const stageDawn = () => v2() ? v2Dawn(s.v2.stage) : MD.dawns.find(x => x.stage === s.verse.stage);
  // HER PERK: only while you're clicking as her (Doomsdawn's Dawns have their own, see "eqp")
  const eqT = k => { if (!verse()) return 1; const x = shownDawn(); return x && x.perk === k ? x.perkX : 1; };
  const shownDawn = () => { const x = MD.dawns.find(y => y.id === s.mine.on); return x && mineHas(x) && !x.gift ? x : stageDawn(); };   // the Dawn you're clicking as
  // GIFT DAWNS are only for show: one can be displayed as your Dawn (on the clicker, your profile and at the table) while you click as another
  const displayDawn = () => shownDawn();   // (gift Dawns used to be shown on the clicker; now they're profile pictures)
  /* PROFILE PICTURES: every Dawn you've cleared (Verse 1's forms, Dawnku, the Dawnverse's phases, Verse 2's phases), every Dawn you
     own and every gift Dawn you have. Set one as your profile picture. */
  function pfpChoices() {
    const out = [], seen = new Set(), add = (x, from) => { if (x && x.name && !seen.has(x.name)) { seen.add(x.name); out.push({ name: x.name, image: x.image || V2.placeholder, from }); } };
    const v1done = s.vn > 1 || s.dawnos.won;
    // (grouped by the stage each Dawn is from, the same stages as on the Dawnverse screen)
    for (const f of G.forms) if (v1done || s.best >= f.level) add(f, "Age of Dawn");
    if (v1done) add(G.dawnku, "Dawn's Aura");
    if (s.vn > 1 || s.dawnos.won) V.stages.forEach((x, i) => { if (s.vn > 1 || i <= s.verse.stage) add(x, "Dawn of the Dawns"); });
    const partOf = i => (V2.parts.find(p => i >= p.from && i <= p.to) || V2.parts[0]).name;
    if (s.vn === 2) for (let i = 0; i <= s.v2.stage && i < V2.stages.length; i++) { const x = v2Info(i); add(x, partOf(i)); if (x.base && x.base !== x.name) add({ name: x.base, image: V2.stages[i].image }, partOf(i)); }
    // SPECIAL DAWNS: Dawns you have that aren't gifts and aren't one of the verses' own Dawns (those are listed above)
    for (const x of MD.dawns) if (mineHas(x)) add(x, x.gift ? "Gift Dawns" : "Special Dawns");
    return out;
  }
  const pfp = () => { const L = pfpChoices(); return L.find(x => x.name === s.look.pfp) || L[0] || null; };   // (none picked yet: your first Dawn. The Dawn you click as is only for the Dawn Force)
  function setPfp(name) { if (!name) { s.look.pfp = ""; return true; } if (!pfpChoices().some(x => x.name === name)) return false; s.look.pfp = name; return true; }
  // the frame around your profile picture: its own choice (separate from the border on the clicker)
  const pframe = () => s.look.equip.border || "border-none";   // (your profile wears the same border as your Dawn in the game: it's changed in the Locker's Equipment)
  function setPframe(id) { if (id !== "border-none" && (!owns(id) || COSMETICS.get(id)?.kind !== "border")) return false; s.look.pframe = id; return true; }
  function displayGift(id) { if (!id) { s.mine.look = ""; return true; } const x = MD.dawns.find(y => y.id === id); if (!x || !x.gift || !mineHas(x)) return false; s.mine.look = id; return true; }
  function equipDawn(id) {
    if (v2() && /^v2-/.test(id)) { s.mine.on = ""; calc(); return true; }   // back to the stage's Dawn
    const x = MD.dawns.find(y => y.id === id); if (!verse() || !x || !mineHas(x)) return false;
    if (x.gift) return displayGift(id);   // (a gift Dawn is displayed, not clicked as)
    s.mine.on = !v2() && x.stage === s.verse.stage && !s.mine.on ? "" : id; calc(); return true;   // (her perk kicks in right away)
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
  const forceAll = () => verse() ? V.forceTimes * ab("force") * dbTimes("force") * support() * boostTimes("force") * luckyTimes("force") * eqT("force") : 1;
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
    all *= evx() * afkx() * ab("all") * dbTimes("all") * (beaten() ? SD.winTimes : 1) * gearAll() * eqT("all"); click *= ab("click") * davidTimes("click") * dbTimes("click") * gearClick() * eqT("click"); share += dbShare();
    const helpTimes = ab("helpers") * davidTimes("helpers") * dbTimes("helpers"), forceTimes = forceAll();
    share += G.click.reduce((t, u) => t + lv(u.id) * (u.share || 0), 0) * ab("click");   // Dawnverse clicks
    const army = G.army.servants.reduce((t, a) => t + (lv(a.id) - away(a) - resAway(a) + (dist(a) - away(a)) * (G.distributors.times - 1)) * a.perSecond * farmBoost(a) * boostKind(a), 0) * forceTimes;
    const base = G.helpers.reduce((t, h) => t + lv(h.id) * h.perSecond * (each[h.id] || 1), 0) * helpTimes + army;
    rate = {
      all, each, army: army * all, sec: base * all * boonTimes("sec") * eqT("sec"),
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
  const clearedAt = (name, st = s) => { const sa = G.army.servants.find(a => a.form === name && a.after); return sa ? clearedAt(sa.after, st) : clearedAt0(name, st); };   // (some join later: "after" = once Dawn moves on from that form)
  const clearedAt0 = (name, st = s) => G.army.servants.some(a => a.v2 != null && a.form === name) ? (st.vn === 2 && st.v2?.stage >= G.army.servants.find(a => a.form === name).v2 ? 0 : Infinity)   // a Dawnhog or an Adawnger: once you reach her phase
    : verseAt(name) >= 0 ? (st.dawnos?.won && (st.vn === 2 ? st.v2.stage > v2At(verseAt(name)) || (verseAt(name) === V.stages.length - 1 && st.v2.stage >= V2.parts[0].to)
      : st.verse?.stage > verseAt(name) || (verseAt(name) === V.stages.length - 1 && st.verse?.beaten)) ? 0 : Infinity)   // (the last stage counts as cleared once Soldier Dawn is beaten)   // Dawnverse: once Dawn moves on from that stage
    : name === D.name ? (st.dawnos?.won ? 0 : Infinity)   // Dawnku: once Dawnos is beaten
    : G.forms[G.forms.findIndex(f => f.name === name) + 1]?.level ?? (st.evolved ? G.temu.level : Infinity);
  const canServe = a => s.best >= clearedAt(a.form);
  const armySize = () => G.army.servants.reduce((t, a) => t + lv(a.id), 0);

  /* ---------- Product and distributors ---------- */
  const productAt = G.forms.find(f => f.name === G.product.form).level;
  const making = () => v2() || s.level >= productAt;
  const xpTimes = () => evx() * afkx() * (verse() ? (beaten() ? 1 : Math.min(CD.most, 1 + s.verse.cd / CD.boost)) * ab("xp") * boonTimes("xp") * eqT("xp")   // the Dawnverse: Compound D multiplies XP
    : (!making() || s.building ? 1 : s.evolved ? Math.min(D.dust.most, 1 + s.product / D.dust.boost) : Math.min(G.product.most, 1 + s.product / G.product.boost)) * boonTimes("xp"));
  const collected = () => G.army.servants.reduce((t, a) => t + (dist(a) - away(a)) * (a.dust || 0) * farmBoost(a) * boostKind(a), 0) * (1 - minerShare());
  // before Dawnos collectors make David Dust; after, they search for Compound D and bring back a little David Dust
  const dustRate = () => !s.evolved ? 0 : verse() ? collected() * CD.dustShare * ab("dust") : collected();
  const cdRate = () => verse() ? evx() * afkx() * collected() * ab("cd") * support() * boostTimes("cd") * boostTimes("force") * dbTimes("force") * luckyTimes("cd") * eqT("cd") : 0;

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
  // the developer's boost for everyone (from the Pi, with the News): everything you earn times this, while it's on
  const devBoost = () => { const b = C.live?.boost; return b && b.until * 1000 > Date.now() ? Math.min(5, Math.max(1, +b.times || 1)) : 1; };
  const devSale = cur => { const x = C.live?.sale; return x && x.until * 1000 > Date.now() ? Math.min(90, Math.max(0, +(cur === "dust" ? x.david : x.shop) || 0)) / 100 : 0; };
  const evx = () => (evOn()?.times || 1) * devBoost();
  const evData = id => { const d = (s.ev[id] ||= { st: {}, claimed: [], coupons: 0, days: [], off: 0, dy: {}, base: {} }); d.pass ||= []; return d; };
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
  const evReady = e => e ? e.challenges.filter(c => evCanSee(c) && evDone(e, c) && !evClaimed(e, c)).length + passReady(e) : 0;   // (and pass tiers to claim)
  function evClaim(id) {
    const e = evOn(), c = e?.challenges.find(x => x.id === id);
    if (!c || !evCanSee(c) || !evDone(e, c) || evClaimed(e, c)) return 0;
    const d = evData(e.id); d.claimed.push(c.id); d.coupons += c.coupons;
    if (c.dawn) calc();   // (a prize Dawn joins)
    return c.dawn ? -1 : c.coupons;
  }
  /* THE EVENT PASS (Into the New Dawnyear): pass XP from everything you do while the event is on, tiers to claim */
  const passOf = e => e?.pass || null;
  const passXp = e => { const P = passOf(e); if (!P) return 0; const st = s.ev?.[e.id]?.st || {}; return Math.floor(Object.entries(P.xp).reduce((t, [k, w]) => t + (st[k] || 0) * w, 0)); };
  const tierCost = (e, k) => e.pass.base + e.pass.step * k;
  const tierAt = (e, k) => { let t = 0; for (let i = 0; i <= k; i++) t += tierCost(e, i); return t; };   // total XP to reach tier k+1
  const passTier = e => { if (!passOf(e)) return 0; const x = passXp(e); let k = 0; while (k < e.pass.tiers.length && x >= tierAt(e, k)) k++; return k; };   // tiers reached
  const passReady = e => passOf(e) ? Array.from({ length: passTier(e) }, (_, k) => k).filter(k => !evData(e.id).pass.includes(k)).length : 0;
  // what a reward is worth right now (Dawns and David Dust are a number of seconds of what you make)
  function passValue(r) {
    if (r.dawns) return Math.max(1e3, rate.sec) * r.dawns;
    if (r.dust) return Math.max(100, productRate()) * r.dust;
    return r.tokens || 0;
  }
  function passGive(e, k) {
    const d = evData(e.id), r = e.pass.tiers[k]; if (!r || d.pass.includes(k)) return null;
    d.pass.push(k);
    if (r.look && !s.look.owned.includes(r.look)) s.look.owned.push(r.look);
    if (r.badge && !s.badges.includes(r.badge)) { s.badges.push(r.badge); const b = G.badges.find(x => x.id === r.badge); if (b) C.onBadge?.(b); }
    const v = passValue(r);
    if (r.dawns) s.points = safe(s.points + v, s.points);
    if (r.dust) s.product = safe(s.product + v, s.product);
    if (r.tokens) s.arcade.tokens = Math.min(9999, (s.arcade.tokens || 0) + r.tokens);
    calc();
    return { ...r, value: v };
  }
  function passClaim(k, e = evOn()) { if (!passOf(e) || k >= passTier(e)) return null; return passGive(e, k); }
  function passClaimAll(e = evOn()) { if (!passOf(e)) return []; const out = []; for (let k = 0; k < passTier(e); k++) { const g = passGive(e, k); if (g) out.push(g); } return out; }
  // after an event ends, any tiers you reached but didn't claim are given to you (so nothing you earned is lost)
  function passSweep() {
    const now = Date.now(); let n = 0;
    for (const e of EVS) if (e.pass && now > Date.parse(e.to) && s.ev?.[e.id]) n += passClaimAll(e).length;
    if (n) C.onPassSwept?.(n);
    return n;
  }
  let evWas = "", evTold = new Set(), passTold = -1;
  function evTick(dt) {
    const e = evOn();
    if ((e?.id || "") !== evWas) { if (evWas) passSweep(); evWas = e?.id || ""; calc(); }   // (it started or ended: the boost turns on or off; an ended pass hands out what's left)
    if (!e) return;
    const d = evData(e.id), day = new Date().toLocaleDateString("en-CA");
    if (!d.days.includes(day)) { d.days.push(day); d.st.days = d.days.length; }
    d.st.time = (d.st.time || 0) + Math.min(dt, 2);   // (time away doesn't count)
    // a challenge that opens later starts counting from where you are when it opens
    d.base ||= {};
    for (const c of e.challenges) if (c.day && !c.daily && !(c.id in d.base) && evIsOpen(e, c)) d.base[c.id] = d.st[c.stat] || 0;
    for (const c of e.challenges) if (evCanSee(c) && evDone(e, c) && !evClaimed(e, c) && !evTold.has(c.id)) { evTold.add(c.id); C.onEvDone?.(e, c); }
    if (e.pass) { const t = passTier(e); if (passTold < 0) passTold = t; else if (t > passTold) { passTold = t; C.onPassTier?.(e, t); } }   // (a new pass tier reached)
  }
  /* ---------- AFK MODE (after Dawnos is beaten): be away without worrying, uninterrupted, at "afkTimes" of what you'd earn.
     Nothing can set you back while it's on (Dr. Egg Dawn's drain waits for you, fights only start when you start them).
     It doesn't play the game for you: Phase Ups, fights, the Aura Farm, the Dawn Mine and Scour are yours to do, and it never helps
     collect anything for a boss fight (David Ball searches pause, and the Dawn Mine can't turn up a David Stone while it's on).
     The one thing it can do, if you leave it on: buy the cheapest Click, Helper or Boost upgrade you can afford. ---------- */
  let afkClock = 0;
  const afkCan = () => !!s.dawnos?.won;
  const afkOn = () => !!s.afk?.on && afkCan();
  const afkx = () => afkOn() ? (G.afkTimes ?? 0.8) : 1;   // (AFK Mode: you earn a bit less than when you play)
  function setAfk(on) {
    on = !!on && afkCan(); if (on === afkOn()) return on;
    s.afk.on = on;
    if (on) Object.assign(s.afk, { since: Date.now(), got: 0, buys: 0, phases: 0, levels: s.level, t: 0 });
    calc(); return on;
  }
  function setAfkOpt(k, v) { if (k === "buy") s.afk.buy = !!v; }
  const afkBuys = () => [...G.click, ...G.helpers, ...G.boosts].filter(u => canBuy(u));
  function afkTick(dt, earned) {
    if (!afkOn() || C.fighting) return;
    s.afk.t += dt; s.afk.got = safe(s.afk.got + (earned || 0), s.afk.got);
    if ((afkClock += dt) < 1) return;
    afkClock = 0;
    if (!s.afk.buy) return;
    let did = false;
    for (let k = 0; k < 40; k++) {   // the cheapest upgrade it can afford, again and again
      const L = afkBuys(); if (!L.length) break;
      const u = L.reduce((a, b) => costOf(b) < costOf(a) ? b : a);
      if (!buy(u)) break; s.afk.buys++; did = true;
    }
    if (did) calc();
  }
  /* ---------- store (after Dawnos) ---------- */
  const owns = id => s.look.owned.includes(id);
  const priceOf = c => { const k = (G.store.priceTimes || 1) * (c.coupons ? 1 : 1 - evOff()) * (c.coupons ? 1 : 1 - devSale(c.dust ? "dust" : "dawns")); return c.coupons ? { n: c.coupons, cur: "coupon" } : c.dust ? { n: c.dust * k, cur: "dust" } : { n: (c.dawns || 0) * k, cur: "dawns" }; };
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
  const plainLook = kind => `${kind}-${kind === "skin" ? "dawnbob" : kind === "felt" || kind === "deck" ? "classic" : "none"}`;
  function equip(id) { const c = COSMETICS.get(id); if (!c || !owns(id) || !LOOKS.includes(c.kind)) return false; s.look.equip[c.kind] = id; return true; }
  // take it off: that kind goes back to the default (Dawnbob, no border, Plain banner...)
  function unequip(kind) { if (!LOOKS.includes(kind)) return false; s.look.equip[kind] = plainLook(kind); return true; }

  // CPS Dawn's boost (30 seconds)
  const LK = G.lucky;
  // after Soldier Dawn is beaten, Compound D also makes CPS Dawn's boosts stronger
  // (boosts stack: two of the same kind add together, so two x7 boosts make x14)
  // LATER ON: Compound D in the silo still counts (it used to stop counting once it flowed in, so CPS Dawn got weaker in Verse 2),
  // and every Verse 2 phase makes her a bit stronger, so she keeps up as you go further
  const luckyCd = () => s.verse.cd + (v2() ? s.v2.silo || 0 : 0);
  // ALL YOUR PROGRESS makes her stronger, in every verse: each form, Dawnku, Dawnos, each Dawnverse phase, Soldier Dawn, each Verse 2
  // phase and boss, and every verse you've finished
  const luckyProg = () => {
    const forms = G.forms.filter(f => s.best >= f.level).length, v1 = forms + (s.evolved ? 1 : 0) + (s.temu === "beaten" ? 1 : 0) + (s.dawnos.won ? 1 : 0) + (verse() ? (v2() ? V.stages.length : s.verse.stage) : 0) + (beaten() || v2() ? 1 : 0);
    const v2p = v2() ? s.v2.stage + (s.v2.craft?.won ? 1 : 0) + (s.v2.egg?.won ? 1 : 0) + (s.v2.dn?.won ? 1 : 0) : 0;
    return v1 + v2p + 3 * Math.max(0, (s.vn || 1) - 1);
  };
  const luckyLater = () => 1 + LK.phaseBoost * luckyProg();
  const luckyScale = () => ab("luckyPower") * (beaten() ? 1 + Math.log10(1 + luckyCd()) / SD.luckyPower : 1) * luckyLater() * eqT("luckyPower");
  const luckyOne = id => { const b = LK.boosts.find(x => x.id === id); if (!b) return 1; return Math.min(b.max || Infinity, b.times * (b.max && b.max < 10 ? Math.sqrt(luckyScale()) : luckyScale())); };
  const luckyTimes = id => { const n = (s.lucky?.list || []).filter(b => b.id === id && b.left > 0).length, b = LK.boosts.find(x => x.id === id); return n ? Math.min((b?.max || Infinity) * 1.5, n * luckyOne(id)) : 1; };
  // the boosts that fit where you are now
  const luckyFits = b => !b.need || (b.need === "verse" ? verse() : b.need === "dust" ? making() : b.need === "mine" ? crafting() : b.need === "doom" ? doomOpen() : true);
  // how much more often CPS Dawn shows up: more with more Compound D (and Dawns with the "lucky" ability)
  const luckyOften = () => verse() ? eqT("luckyOften") * (1 + Math.log10(1 + luckyCd()) / (beaten() ? SD.luckyEvery : 8) + (ab("lucky") - 1)) : 1;
  function catchLucky() {
    const L = LK.boosts.filter(luckyFits), b = L[Math.floor(Math.random() * L.length)];
    const secs = Math.round((LK.secondsMin + Math.random() * (LK.secondsMax - LK.secondsMin)) * eqT("luckyLong"));   // (each one lasts its own random time)
    s.lucky.list.push({ id: b.id, left: secs, total: secs }); calc();
    return b;
  }
  function luckyTick(dt) {
    const L = s.lucky.list; if (!L.length) return;
    L.forEach(b => { b.left = Math.max(0, b.left - dt); });
    if (L.some(b => !b.left)) { s.lucky.list = L.filter(b => b.left > 0); calc(); }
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
  const farmBoost = a => { const i = farmSlot(a); return i < 0 ? 1 : D.auras[i].boost * ab("farm") * eqT("farm"); };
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
  const productRate = () => making() ? (G.product.perSecond + dustRate()) * evx() * afkx() * luckyTimes("dust") * eqT("dust") : 0;

  /* ---------- the Dawnverse: stage-ups, the syringe and the injection ---------- */
  const lastStage = V.stages.length - 1;
  // (in Verse 2, Dawn's stage is a Verse 2 stage)
  // in Verse 2, Phase Up costs ores (spent) instead of Compound D
  // PHASE UP COUNTS ORES COLLECTED IN THIS PHASE (like Dawns): what you have doesn't matter and nothing is spent.
  // (Saves from before this: the ores you had count as collected, so no one goes backward.)
  function cleanOres(o, d) { const out = {}; for (const x of DC.ores) { const v = o && typeof o === "object" ? o[x.id] : d?.v2?.craft?.ores?.[x.id]; out[x.id] = Math.max(0, Math.floor(num(v))); } return out; }
  const progOre = (o, n) => { if (v2() && n > 0 && s.verse.prog.ores) s.verse.prog.ores[o] = (s.verse.prog.ores[o] || 0) + n; };
  // the crafted item needed to move on from this phase (after the Ender Dragdawn), if any
  const stageCraft = () => { if (!v2()) return null; const id = V2.stageUp.craft?.[s.v2.stage]; return id && itemOf(id) ? id : null; };
  const stageOres = () => { if (!v2()) return null; const L = V2.stageUp.ores || []; return L[Math.min(s.v2.stage, L.length - 1)] || null; };
  const stageCost = () => { const U = v2() ? V2.stageUp : V.stageUp, k = v2() ? s.v2.stage : s.verse.stage, off = ab("stage");
    const P3 = V2.parts[2], hk = P3 && k >= P3.from ? V2.parts[1].to : k;
    let hog = v2() && U.hogs && k >= V2.parts[1].from ? U.hogs.dawns * U.hogs.dawnsGrowth ** (hk - V2.parts[1].from) : 0;   // (The Dawnhogs)
    const P4 = V2.parts[3], kk = P4 && k >= P4.from ? P4.from - 1 : k;   // (Doomsdawn: from the last Adawnger's, "doom.growth" times each phase)
    if (hog && hk !== k && U.heroes) hog *= U.heroes.times * U.heroes.growth ** (kk - P3.from) * (kk !== k ? U.doom.growth ** (k - kk) : 1);   // (The Adawngers: steeper)
    return { dawns: (hog || U.dawns * U.dawnsGrowth ** k) / off * eqT("phase"), cd: U.cd * U.cdGrowth ** k / off * eqT("phase"), ores: stageOres(), craft: stageCraft() }; };   // (Queen Mawn's perk: cheaper)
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
  const progDawns = n => { if (verse() && n > 0) s.verse.prog.dawns = safe(s.verse.prog.dawns + n * luckyTimes("prog"), s.verse.prog.dawns); };
  const stagePart = () => { const c = stageCost();
    if (c.ores) { const got = s.verse.prog.ores || {}; return Math.min(1, s.verse.prog.dawns / c.dawns, ...Object.entries(c.ores).map(([o, n]) => (got[o] || 0) / n), c.craft && !hasItem(c.craft) ? 0.99 : 1); }
    return Math.min(1, s.verse.prog.dawns / c.dawns, s.verse.prog.cd / c.cd); };
  const canStageUp = () => { if (!verse() || (v2() ? s.v2.stage >= V2.stages.length - 1 : s.verse.stage >= lastStage) || atGate()) return false;
    if (v2() && ((s.v2.stage === V2.parts[0].to && !s.v2.craft.won) || s.v2.egg?.due || (s.v2.stage === V2.parts[1].to && !s.v2.egg?.won))) return false;   // (beat the Ender Dragdawn first; and not while Dr. Egg Dawn is coming)
    if (V2.parts[3] && v2() && s.v2.stage === V2.parts[2].to) return false;   // (Doomsdawn begins through the portal, once Dawnos is beaten)
    if (stageCraft() && !hasItem(stageCraft())) return false;   // (craft the gear this phase needs first)
    return stagePart() >= 1 && shaftLevel() >= shaftNeed(); };
  const takeProg = () => { s.verse.prog.dawns = 0; s.verse.prog.cd = 0; s.verse.prog.ores = cleanOres({}); };
  function stageUp() {
    if (!canStageUp()) return false;
    // the new phase's Dawn is equipped, whoever you were clicking as
    if (v2()) {   // (nothing is spent: the ores only had to be collected during the phase)
      if (V2.stages[s.v2.stage].hero) s.v2.hero = Math.max(s.v2.hero, s.v2.stage);   // (she transformed on the way, at the latest now)
      takeProg(); s.v2.stage++; s.mine.on = ""; evStat("phases"); calc();
      if (V2.parts[2] && s.v2.stage === V2.parts[2].from) C.onAdawngers?.(V2.parts[2]);   // Stage 3 begins: the Dawnverse is collapsing
      return V2.stages[s.v2.stage].name; }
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
    const n = cdIn(cdRate() * dt);   // (in Verse 2 only what the silo has room for: none once it's full)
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
    s.vn = 2; s.v2 = { dn: cleanDn(), dc: cleanDc(), hero: -1, stage: 0, energy, silo: 0, charges: {}, stations: CH.slots.map(() => ({ e: 0, dawn: null, left: 0, part: null })), intro: s.v2?.intro === true && energy === 0, craft: fresh.craft, egg: fresh.egg, res: fresh.res };
    s.points = 0; s.level = 1; s.xp = 0; s.rebuild = 0;
    s.verse.cd = 0; s.verse.syr = 0; s.verse.pending = ""; s.verse.angry = false; s.verse.prog = { dawns: 0, cd: 0, ores: cleanOres({}) };
    for (const u of [...G.click, ...G.helpers, ...G.boosts, ...G.army.servants, ...G.davidUps]) s.levels[u.id] = 0;
    for (const a of G.army.servants) s.distributors[a.id] = 0;
    s.farm = s.farm.map(() => ({ who: "", left: 0, rest: 0 }));
    s.boon = { id: "", left: 0 }; s.lucky = { list: [] };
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
  const collectorsAll = () => G.army.servants.reduce((t, a) => t + (a.resist ? 0 : dist(a) - (s.vn === 2 && s.v2?.egg?.hunt?.who === a.id ? s.v2.egg.hunt.n : 0) - (s.vn === 2 && s.v2?.dn?.trip?.who === a.id ? s.v2.dn.trip.n : 0)), 0);   // (not counting collectors out searching for David Balls)   // (Dawnhogs don't go down the mine: they join the Resistance Force)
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
  // which collectors are down in the mine: they're taken from each kind in order (the first kinds first), and while they're
  // working there they can't be sent anywhere else (searching for David Balls, scouring parties...)
  const minersOf = a => { if (!crafting() || a.resist) return 0; let left = miners(); for (const b of G.army.servants) { if (b.resist) continue; const take = Math.min(Math.max(0, dist(b) - away(b)), left); if (b === a) return take; left -= take; } return 0; };
  const freeOf = a => Math.max(0, dist(a) - away(a) - minersOf(a));   // collectors that aren't out anywhere and aren't in the mine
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
  const gearAll = () => (crafting() ? 1 + wornAll().reduce((t, i) => t + (i.earn || 0), 0) : 1) * (s.v2?.craft?.won ? DR.winTimes : 1) * (s.v2?.egg?.won ? G.egg.winTimes : 1) * (s.v2?.dn?.won ? G.dawnos2.winTimes : 1) * stonesTimes();
  const gearClick = () => crafting() ? wornAll().reduce((t, i) => t * (i.clicks || 1), 1) : 1;
  function wearGear(id, kind) {
    const it = itemOf(id); if (!crafting()) return false;
    if (!id) { if (!DC.slots.includes(kind)) return false; delete s.v2.craft.eq[kind]; calc(); return true; }   // (take it off)
    if (!it || !hasItem(id) || !DC.slots.includes(it.kind) || (kind && kind !== it.kind)) return false;
    s.v2.craft.eq[it.kind] = id; calc(); badgeCheck();
    return true;
  }
  // how long your miners take to dig an ore out once you click it: slower for better ores, faster with a better pickaxe
  const digSecs = ore => Math.max(3, Math.ceil(DC.ores.find(o => o.id === ore).secs / digTimes() / luckyTimes("ores") / eqT("dig")));
  const hitsFor = digSecs;   // (older name)
  // every second: miners in the mine get closer to finding each ore; a found ore waits to be dug out
  function mineTick(dt) {
    const m = miners(), cr = s.v2.craft;
    if (!m) return;   // (no miners: nobody finds or digs anything)
    // the ores you clicked: miners dig them out over time
    for (const w of [...cr.waiting]) {
      if (!w.dig) continue;
      w.left -= dt;
      if (w.left <= 0) { const k = cr.waiting.indexOf(w); cr.waiting.splice(k, 1); cr.ores[w.ore]++; progOre(w.ore, 1); cr.dug[w.ore] = (cr.dug[w.ore] || 0) + 1; evStat("dug"); C.onDug?.(DC.ores.find(o => o.id === w.ore)); digDeeper(w.ore); rareFind(w.ore); mineBonus(); stoneDig(); }
    }
    const crew = 1 - Math.exp(-searchers() / DC.crew);   // (only the miners not busy digging)
    for (const o of DC.ores) {
      if (o.stage2 && !hogsStage()) continue;   // (Dawnium: only in Stage 2, The Dawnhogs)
      if (C.offline) continue;   // (no ores turn up while you're off the website; AFK Mode still finds them)
      if (cr.waiting.length >= DC.waiting) { cr.found[o.id] = Math.min(cr.found[o.id], .999); continue; }   // (the wall is full: dig some out)
      cr.found[o.id] += dt / (o.every2 && hogsStage() ? o.every2 : o.every) * crew * findTimes() * shaftLuck(o.id);
      while (cr.found[o.id] >= 1 && cr.waiting.length < DC.waiting) {
        cr.found[o.id] -= 1;
        cr.waiting.push({ ore: o.id, dig: 0, total: 0, left: 0, id: Math.floor(Math.random() * 1e9) });
        C.onOre?.(o);
      }
      if (cr.waiting.length >= DC.waiting) cr.found[o.id] = Math.min(cr.found[o.id], .999);
    }
  }
  // SUPER RARE FINDS: now and then (very rarely) an ore turns up a Dawn, or a banner and chat GIF, you don't have yet
  const rareHave = f => f.dawn ? (s.gifts || []).includes(f.dawn) : f.looks.every(id => s.look.owned.includes(id));
  function rareFind(ore, roll = Math.random()) {
    const R = DC.rare, left = R.finds.filter(f => !rareHave(f));
    if (!left.length || roll >= R.chance * (R.oreTimes[ore] || 1) * depthLuck()) return null;
    const f = left[Math.floor(Math.random() * left.length)];
    if (f.dawn) giveGift(f.dawn); else for (const id of f.looks) if (!s.look.owned.includes(id)) s.look.owned.push(id);
    calc(); C.onRare?.(f);
    return f;
  }
  /* ---------- THE CASINO: the Daily Wheel and Dawn Slots (the arcade and challenges are in arcade.js) ---------- */
  const CAS = G.casino;
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;   // (your own date: a new day at your midnight)
  const casUnit = () => Math.max(1e5, Math.round(productRate()));
  /* ---------- BATTLE (Dawn Wars, battle.js): your Battle Level, and what a match pays ---------- */
  const BT = G.battle;
  function battleLevel(xp = s.battle.xp) { let L = 1, left = xp; const need = l => BT.xp.base + BT.xp.step * (l - 1); while (L < BT.xp.max && left >= need(L)) { left -= need(L); L++; } return { level: L, into: left, need: L < BT.xp.max ? need(L) : 0 }; }
  // a match is over for you: place (1 = the winner), knockouts, how many Dawns were in it, and the match's id (each match pays once)
  function battleResult(r) {
    if (!s.dawnos.won || !r || !r.id || r.id === s.battle.last) return null;
    const place = Math.max(1, Math.floor(r.place || 99)), kills = Math.min(20, Math.max(0, Math.floor(r.kills || 0))), u = casUnit();
    s.battle.last = r.id; s.battle.played++; s.battle.kills += kills; if (place === 1) s.battle.wins++;
    s.battle.best = s.battle.best ? Math.min(s.battle.best, place) : place;
    const secs = BT.dust.played + kills * BT.dust.kill + (place === 1 ? BT.dust.win : place === 2 ? BT.dust.second : place === 3 ? BT.dust.third : 0);
    const dust = secs * u, xp = BT.xp.played + kills * BT.xp.kill + (place === 1 ? BT.xp.win : place <= 3 ? BT.xp.top3 : 0);
    const before = battleLevel().level; s.battle.xp += xp; const after = battleLevel().level;
    const levelDust = (after - before) * BT.xp.dustEvery * u;   // (each new Battle Level: a bonus of David Dust)
    s.product = safe(s.product + dust + levelDust, s.product); s.battle.dust += dust + levelDust;
    evStat("arcade");
    return { place, kills, dust, xp, levels: after - before, level: after, levelDust };
  }

  // A GIFT FROM THE DEVELOPER (from the Dev Panel, through the Pi): minutes of your own Dawns and David Dust, Dawn Tokens, an item.
  // Returns what you got: [[amount, "dawns" | "dust" | "tokens"], ...] and the item, if it was new to you.
  function devGift(w) {
    if (!w || typeof w !== "object") return null;
    const min = v => Math.max(0, Math.min(1440, +v || 0)), got = [];
    const dawns = min(w.dawns) * 60 * Math.max(1, rate.sec || 0);
    if (dawns) { s.points = safe(s.points + dawns, s.points); got.push([dawns, "dawns"]); }
    const dust = min(w.dust) * 60 * casUnit();
    if (dust && s.dawnos.won) { s.product = safe(s.product + dust, s.product); got.push([dust, "dust"]); }
    const tk = Math.max(0, Math.min(500, Math.floor(+w.tokens || 0)));
    if (tk) { s.arcade.tokens = Math.min(9999, (s.arcade.tokens || 0) + tk); got.push([tk, "tokens"]); }
    // the item: something from the Store or the developer's own (a banner, a gift Dawn or a badge)
    const c = typeof w.item === "string" && COSMETICS.get(w.item), gd = typeof w.item === "string" && MD.dawns.find(x => x.gift && x.id === w.item), bd = typeof w.item === "string" && G.badges.find(b => b.id === w.item);
    let item = null;
    if (c && LOOKS.includes(c.kind) && !owns(c.id)) { s.look.owned.push(c.id); item = c; }
    else if (gd && giveGift(gd.id)) item = { ...gd, kind: "dawn" };
    else if (bd && !s.badges.includes(bd.id)) { s.badges.push(bd.id); item = { ...bd, kind: "badge" }; }
    return { got, item };
  }

  // SUPER DAWN BROS (bros.js): a 1v1 fight. Battle XP for the same Battle Level as Dawn Wars; David Dust only for winning (less against
  // a bot Dawn) and for knockouts against players. r: { id, won, draw, kos, bot }. Pays once per fight.
  function duelResult(r) {
    if (!s.dawnos.won || !r || !r.id || r.id === s.battle.lastDuel) return null;
    const DU = BT.duel, kos = Math.min(3, Math.max(0, Math.floor(r.kos || 0))), u = casUnit(), won = !!r.won;
    s.battle.lastDuel = r.id; s.battle.duels++; s.battle.duelKos += kos; if (won) s.battle.duelWins++;
    const secs = (won ? (r.bot ? DU.dust.winBot : DU.dust.win) : 0) + (r.bot ? 0 : kos * DU.dust.ko);
    const dust = secs * u, xp = DU.xp.played + kos * DU.xp.ko + (won ? DU.xp.win : 0);
    const before = battleLevel().level; s.battle.xp += xp; const after = battleLevel().level;
    const levelDust = (after - before) * BT.xp.dustEvery * u;
    s.product = safe(s.product + dust + levelDust, s.product); s.battle.dust += dust + levelDust;
    evStat("arcade");
    return { won, kos, dust, xp, levels: after - before, level: after, levelDust };
  }

  /* ---------- DAWNBIE SIEGE (dawnbies.js): weapon levels and perks, and what a run pays ---------- */
  const ZB = BT.zb;
  function zbGun(id) {   // a weapon's level, XP into it, XP for the next, its stats right now, open perk slots and the perks it can use
    const g = ZB.guns.find(x => x.id === id); if (!g) return null;
    const L = ZB.level, w = s.battle.zb.w[id]; let lv = 1, left = w.xp; const need = l => Math.round(L.base * l ** L.grow);
    while (lv < L.max && left >= need(lv)) { left -= need(lv); lv++; }
    const slots = L.slots.filter(x => lv >= x).length;
    return { ...g, level: lv, into: left, need: lv >= L.max ? 0 : need(lv), dmgNow: g.dmg * (1 + L.dmg * (lv - 1)), rateNow: g.rate * (1 + L.rate * (lv - 1)), slots,
      perks: w.perks.slice(0, slots), open: ZB.perks.filter(p => lv >= p.at).map(p => p.id) };
  }
  function zbPerks(id, perks) {   // set a weapon's perks (only ones it has reached, no more than its open slots)
    const g = zbGun(id); if (!g || !Array.isArray(perks)) return false;
    s.battle.zb.w[id].perks = perks.filter((p, i, a) => g.open.includes(p) && a.indexOf(p) === i).slice(0, g.slots); return true;
  }
  // your Dawn's health in the siege: her base health, growing with her level in My Dawns
  const zbLv = id => { const d = ZB.dawns.find(x => x.id === id); return d ? mineLv(d.my) : 0; };
  const zbHp = id => { const d = ZB.dawns.find(x => x.id === id); return d ? Math.round(d.hp * (1 + ZB.hpPerLevel * zbLv(id))) : 100; };
  function zbPick(dawn, gun) { if (ZB.dawns.some(x => x.id === dawn)) s.battle.zb.dawn = dawn; if (ZB.guns.some(x => x.id === gun)) s.battle.zb.gun = gun; }
  // a run is over: the wave you reached, knockouts, the weapon, how long it lasted. Each run pays once; waves can't come faster than they can be played
  function zbResult(r) {
    const z = s.battle.zb;
    if (!s.dawnos.won || !r || !r.id || r.id === z.last || !zbGun(r.gun)) return null;
    const secs = Math.max(0, +r.secs || 0), waves = Math.max(0, Math.min(Math.floor(+r.wave || 0), Math.floor(secs / 9))), kills = Math.max(0, Math.min(Math.floor(+r.kills || 0), Math.floor(secs * 5)));
    z.last = r.id; z.runs++; z.kills += kills; z.best = Math.max(z.best, waves);
    const before = zbGun(r.gun).level; z.w[r.gun].xp += kills + waves * 12; const after = zbGun(r.gun);
    const u = casUnit(), dust = Math.min(ZB.dust.most, waves * ZB.dust.wave + kills * ZB.dust.kill) * u;
    const cd = cdIn(cdRate() * Math.min(ZB.cd.most, waves * ZB.cd.wave));
    const xp = Math.min(ZB.xp.most, waves * ZB.xp.wave), lb = battleLevel().level; s.battle.xp += xp; const la = battleLevel().level;
    const levelDust = (la - lb) * BT.xp.dustEvery * u;
    s.product = safe(s.product + dust + levelDust, s.product); s.battle.dust += dust + levelDust;
    if (cd > 0) { s.verse.cd = safe(s.verse.cd + cd, s.verse.cd); s.verse.prog.cd = safe(s.verse.prog.cd + cd, s.verse.prog.cd); }
    evStat("arcade");
    return { waves, kills, dust, cd, xp, levels: la - lb, level: la, levelDust, gunLevel: after.level, gunUp: after.level - before };
  }

  // YOUR CASINO LEVEL: Casino XP for everything you play in the Casino, with Dawn Tokens (and David Dust every 5 levels) for each level
  const CXP = CAS.xp;
  const casinoNeed = L => CXP.base + CXP.step * (L - 1);   // XP from level L to L + 1
  function casinoLevel(xp = s.arcade.cxp) { let L = 1, left = xp; while (L < CXP.max && left >= casinoNeed(L)) { left -= casinoNeed(L); L++; } return { level: L, into: left, need: L < CXP.max ? casinoNeed(L) : 0 }; }
  const casinoReward = L => ({ tokens: CXP.tokens + Math.floor(L / (CXP.tokensEvery || 5)), dust: L % 5 === 0 ? CXP.dustEvery5 * L : 0 });
  function casinoXp(n) {
    if (!(n > 0) || !s.dawnos.won) return;
    const before = casinoLevel().level; s.arcade.cxp += n;
    const after = casinoLevel().level;
    for (let L = before + 1; L <= after; L++) {
      const r = casinoReward(L); s.arcade.tokens = Math.min(9999, s.arcade.tokens + r.tokens);
      const dust = r.dust * casUnit(); if (dust) s.product = safe(s.product + dust, s.product);
      C.onCasinoLevel?.(L, { tokens: r.tokens, dust });
    }
  }
  const cstat = (k, n = 1) => { if (CXP.for[k]) casinoXp(CXP.for[k] * (k.startsWith("max:") ? 1 : n)); const st = s.arcade.stats; if (k.startsWith("max:")) { if (n > (st[k] || 0)) st[k] = n; } else st[k] = (st[k] || 0) + n; C.onCasinoStat?.(k); };
  // the wheel's level, from how far you've got
  function wheelLevel() {
    if (s.v2?.stage >= 16 || s.v2?.hero >= 16) return 5;
    if (s.v2?.stage >= 11) return 4;
    if (v2()) return 3;
    if ((s.verse?.stage || 0) >= 6) return 2;   // (halfway through Verse 1)
    return 1;
  }
  const wheelCost = () => CAS.wheel.cost * casUnit();
  const wheelReady = () => !!s.dawnos.won && s.arcade.wheelDay !== dayKey();
  const canSpinWheel = () => wheelReady() && s.product >= wheelCost();
  // today's 8 slices: the same all day (seeded by the date and your level), new ones tomorrow
  function seeded(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; }; }
  const wheelLooks = lvl => COSMETICS.list.filter(c => c.wheel && c.wheel <= lvl);
  function wheelPrizes(day = dayKey()) {
    const lvl = wheelLevel(), r = seeded(day + ":" + lvl), pool = CAS.wheel.prizes.filter(p => (p.from || 1) <= lvl), out = [];
    const pick = () => { let t = r() * pool.reduce((a, p) => a + p.w, 0); for (const p of pool) if ((t -= p.w) < 0) return p; return pool[0]; };
    const lv = 1 + (lvl - 1) * 0.35;   // (a higher level wheel pays more of everything)
    while (out.length < 8) {
      const p = pick();
      if (p.kind === "look" && out.some(o => o.kind === "look")) continue;   // (one jackpot slice at most)
      const o = { kind: p.kind, w: p.w };
      if (p.n) o.n = Math.round((p.n[0] + r() * (p.n[1] - p.n[0])) * (p.kind === "tokens" ? 1 : lv));
      if (p.secs) o.secs = Math.round((p.secs[0] + r() * (p.secs[1] - p.secs[0])) * lv / 30) * 30;
      out.push(o);
    }
    if (lvl >= 2 && !out.some(o => o.kind === "look")) out[Math.floor(r() * 8)] = { kind: "look", w: 2 };   // (from the Silver Wheel on there's always a jackpot slice)
    return out.map((o, i) => ({ ...o, i }));
  }
  function wheelLookFor() {   // the jackpot: one of the wheel's items you don't have, or (once you have them all) a big pile of David Dust
    const left = wheelLooks(wheelLevel()).filter(c => !s.look.owned.includes(c.id));
    return left.length ? left[Math.floor(Math.random() * left.length)] : null;
  }
  function givePrize(p) {
    const got = { ...p };
    if (p.kind === "tokens") s.arcade.tokens = Math.min(9999, s.arcade.tokens + p.n);
    else if (p.kind === "dust") { got.amount = p.secs * casUnit(); s.product += got.amount; }
    else if (p.kind === "dawns") { got.amount = p.secs * Math.max(1, rate.sec); s.points = safe(s.points + got.amount, s.points); }
    else if (p.kind === "look") { const c = wheelLookFor(); if (c) { s.look.owned.push(c.id); got.look = c.id; } else { got.amount = CAS.wheel.jackpotDust * casUnit(); s.product += got.amount; } }
    return got;
  }
  function spinWheel(roll = Math.random()) {
    if (!canSpinWheel()) return null;
    const P = wheelPrizes(); s.product -= wheelCost(); s.arcade.wheelDay = dayKey();
    let t = roll * P.reduce((a, p) => a + p.w, 0), hit = P[P.length - 1];
    for (const p of P) if ((t -= p.w) < 0) { hit = p; break; }
    const got = givePrize(hit);
    cstat("wheel_spins"); if (hit.kind === "look") cstat("wheel_jackpots");
    calc(); return got;
  }
  // DAWN SLOTS: three reels, one line. A spin is 1 Dawn Token and your bet in David Dust
  const SL = CAS.slots;
  const slotBet = (k = s.arcade.slotBet) => SL.bet * SL.bets[k] * casUnit();
  const canSlot = (k = s.arcade.slotBet) => !!s.dawnos.won && s.arcade.tokens >= 1 && s.product >= slotBet(k);
  function slotPays(reel) {   // what a line pays (times your bet), and why
    const n = id => reel.filter(x => x === id).length;
    for (const sy of SL.symbols) if (n(sy.id) === 3) return { mult: sy.three, why: `Three ${sy.name}s` };
    const dv = n("david");
    if (dv === 2) return { mult: SL.symbols.find(x => x.id === "david").two, why: "Two Davids" };
    for (const sy of SL.symbols) if (sy.two && sy.id !== "david" && n(sy.id) === 2) return { mult: sy.two, why: `Two ${sy.name}s` };
    if (dv === 1) return { mult: 1, why: "A David: your bet back" };
    return { mult: 0, why: "" };
  }
  function slotRoll(rnd = Math.random) { const T = SL.symbols.reduce((a, x) => a + x.w, 0); let t = rnd() * T; for (const x of SL.symbols) if ((t -= x.w) < 0) return x.id; return SL.symbols[0].id; }
  function slotSpin(k = s.arcade.slotBet, reel) {
    if (!canSlot(k)) return null;
    const bet = slotBet(k); s.arcade.tokens--; s.product -= bet; s.arcade.slotBet = k;
    reel = reel || [slotRoll(), slotRoll(), slotRoll()];
    const pay = slotPays(reel), win = bet * pay.mult;
    s.product += win;
    cstat("sl_spins"); if (pay.mult > 1) cstat("sl_wins"); if (reel.every(x => x === reel[0])) cstat("sl_three");
    if (reel.every(x => x === "david")) cstat("sl_david3");
    if (pay.mult) cstat("max:sl_mult", pay.mult);
    cstat("sl_dust", Math.max(0, Math.round((win - bet) / casUnit())));
    evStat("arcade");
    return { reel, bet, win, ...pay };
  }

  // THE DEPTH METER: each ore dug out takes the mine deeper; each layer down, rarer things turn up more often
  const DP = DC.depth;
  const depthNow = () => s.v2?.craft?.depth || 0;
  const depthLayer = (d = depthNow()) => { let i = 0; DP.layers.forEach((l, k) => { if (d >= l.at) i = k; }); return i; };
  const depthLuck = () => DP ? DP.layers[depthLayer()].luck : 1;
  function digDeeper(ore) {
    if (!DP) return;
    const before = depthLayer(), m = (DP.per[ore] || 1) * (1 + DP.deeper * (shaftLevel() - 1));
    s.v2.craft.depth = depthNow() + m;
    const after = depthLayer(); if (after > before) { C.onDepth?.(DP.layers[after], after); badgeCheck(); }
  }
  // NOW AND THEN, a dug-out ore turns up a few Dawn Tokens or a pile of David Dust (rare)
  function mineBonus(roll = Math.random()) {
    const B = DC.bonus; if (!B || !s.dawnos.won) return null;
    const L = depthLuck(); roll /= L;   // (deeper down, more turns up)
    if (roll < B.tokens.chance) { const n = B.tokens.min + Math.floor(Math.random() * (B.tokens.max - B.tokens.min + 1)); s.arcade.tokens = Math.min(9999, s.arcade.tokens + n); C.onMineBonus?.("tokens", n); return ["tokens", n]; }
    if (roll < B.tokens.chance + B.dust.chance) { const n = Math.max(1e5, productRate()) * (B.dust.secs[0] + Math.random() * (B.dust.secs[1] - B.dust.secs[0])); s.product += n; C.onMineBonus?.("dust", n); return ["dust", n]; }
    return null;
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
    st.dawn = id; st.left = CH.minutes * 60; st.e0 = st.e; evStat("charges"); calc();
    return true;
  }
  // a Dawn comes out of her station (her time is up, or you take her out early): the energy that powered her is used up,
  // and she always cools down for the same time
  function unstation(i, why) {
    const st = s.v2.stations?.[i]; if (!st || !st.dawn) return false;
    const id = st.dawn;
    st.dawn = null; st.left = 0; st.e = 0; st.e0 = 0;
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
    if (e.due || afkOn()) return;   // (AFK Mode: she stops draining while you're away)
    e.power = Math.max(0, e.power - dt * eggRate());
    if (e.power <= 0) eggComes();
  }
  /* DAVID BALLS in the Dawn Mine (The Dawnhogs): send collectors to search for them. It's up to chance: more and stronger collectors
     have better odds. Searching collectors don't bring in Compound D or mine. All 7: a wish for the fight. */
  const BL = DC.balls;
  const canHunt = (a, n) => eggHolds() && !s.v2.egg.due && !s.v2.egg.wish && s.v2.egg.balls < BL.count && !s.v2.egg.hunt.who && a && a.distributor && !a.resist && a.dust > 0 && n >= 1 && n <= freeOf(a);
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
    const e = s.v2?.egg, hu = e?.hunt; if (!hu?.who || afkOn()) return;   // (searches wait while you're AFK)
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
  /* ---------- DAWNOS RETURNS (Verse 2, Stage 3): find the David Stones, power them up, summon her and fight her ---------- */
  const DN = G.dawnos2, SC = DN.scour, STONES = G.dawnos.stones, CELLS = SC.grid * SC.grid;
  const scourOpen = () => v2() && !!V2.parts[2] && s.v2.stage >= V2.parts[2].from;
  const dn = () => s.v2.dn;
  const stoneIn = ri => dn().where.indexOf(ri);   // the stone a region holds (-1: nothing)
  const stoneGot = i => !!dn().got[i]?.f;
  // a region is done once its stone is found, or (the empty one) once you've scanned enough of it to know there's nothing there
  const regionOpen = ri => scourOpen() && s.v2.stage >= (SC.regions[ri]?.opens ?? 0);
  const isAdawnger = a => V2.parts[2] && a.v2 != null && a.v2 >= V2.parts[2].from;
  const heroHelp = () => G.army.servants.filter(a => isAdawnger(a) && lv(a.id) > 0).length * SC.heroScans;   // the Adawngers help search
  const regionDone = ri => { const k = stoneIn(ri); return k >= 0 ? stoneGot(k) : !!dn().caches[SC.regions[ri].id]; };   // (its stone or its energy cache found)
  const scourPower = (a, n) => n * Math.max(1, a.dust || 1);
  const scourAll = () => G.army.servants.reduce((t, a) => t + (a.distributor && !a.resist ? dist(a) * Math.max(1, a.dust || 1) : 0), 0);
  const scourShare = p => Math.min(1, p / Math.max(1, scourAll()));   // the share of all your collectors' strength
  const gearLv = id => s.v2?.dn?.gear?.[id] || 0;
  const tripSecs = (p, ri = 0) => { const f = scourShare(p), far = Math.max(0, (SC.regions[ri]?.opens ?? 16) - 16) * SC.farther;
    return Math.round(Math.max(SC.tripMin, (SC.tripMax * (1 - SC.shareCut * f) + far) * 0.88 ** gearLv("boots"))); };
  const tripScans = p => Math.min(SC.scansMost, SC.scans + Math.floor(SC.shareScans * scourShare(p) + 1e-9)) + gearLv("scan") + heroHelp();
  // what a party brings back: some of each ore your next Phase Up needs, and Dawns
  function tripHaul(p) {
    const f = scourShare(p), k = 1 + 0.25 * gearLv("haul"), need = stageCost()?.ores || {}, ores = {};
    for (const [o, n] of Object.entries(need)) { const m = Math.ceil(n * SC.haulOres * f * k); if (m > 0) ores[o] = m; }
    // (and a little of every currency, never more than "haul..." seconds' worth of it)
    return { ores, dawns: Math.max(0, rate.sec * SC.haulDawns * f * k), dust: Math.max(0, productRate() * SC.haulDust * f * k), cd: Math.max(0, cdRate() * SC.haulCd * f * k),
      tokens: Math.min(SC.haulTokens, Math.floor(SC.haulTokens * f * k + 1e-9)) };
  }
  // SCOUR GEAR: bought with Dawns, priced from your next Phase Up
  const gearCost = id => { const g = SC.gear.find(x => x.id === id), c = stageCost(); return g ? Math.ceil((c?.dawns || 1e39) * SC.gearCost * SC.gearGrowth ** gearLv(id)) : Infinity; };
  const canGear = id => { const g = SC.gear.find(x => x.id === id); return scourOpen() && !!g && gearLv(id) < g.max && s.points >= gearCost(id); };
  function buyGear(id) { if (!canGear(id)) return false; s.points -= gearCost(id); dn().gear[id] = gearLv(id) + 1; evStat("buys"); calc(); return true; }
  const stonesTimes = () => SC.stoneTimes ** (s.v2?.dn ? STONES.filter((_, i) => s.v2.dn.got[i]?.p).length : 0);   // each powered David Stone
  const scourFree = a => freeOf(a);   // (not the ones in the mine)
  const canScour = (ri, a, n) => regionOpen(ri) && !dn().trip && !dn().ready && SC.regions[ri] && !regionDone(ri) && a?.distributor && !a.resist && n >= 1 && n <= scourFree(a);
  function startScour(ri, id, n) {
    const a = G.army.servants.find(x => x.id === id); n = Math.floor(n);
    if (!canScour(ri, a, n)) return false;
    const p = scourPower(a, n);
    dn().trip = { who: a.id, n, t: 0, total: tripSecs(p, ri), region: ri, scans: tripScans(p), haul: tripHaul(p) }; calc();
    return true;
  }
  function scourTick(dt) {
    const T = s.v2?.dn?.trip; if (!T || !v2() || afkOn()) return;   // (parties wait while you're AFK)
    T.t += dt;
    if (T.t >= T.total) {
      const H = T.haul || { ores: {}, dawns: 0 };
      for (const [o, n] of Object.entries(H.ores)) if (s.v2.craft.ores[o] != null) { s.v2.craft.ores[o] += n; progOre(o, n); }
      s.points = safe(s.points + H.dawns, s.points);
      if (H.dust > 0) s.product = safe(s.product + H.dust, s.product);
      if (H.cd > 0) s.verse.cd = safe(s.verse.cd + cdIn(H.cd), s.verse.cd);
      if (H.tokens > 0) s.arcade.tokens = Math.min(9999, s.arcade.tokens + H.tokens);
      dn().ready = { region: T.region, scans: T.scans, wide: true }; dn().trip = null; calc(); C.onScourBack?.(SC.regions[T.region], H);
    }
  }
  const cheb = (a, b) => Math.max(Math.abs(a % SC.grid - b % SC.grid), Math.abs(Math.floor(a / SC.grid) - Math.floor(b / SC.grid)));
  // how strong the signal is at a spot: 1 right on the stone, down to 0 far away (and 0 everywhere in the empty region)
  const heatAt = (ri, cell) => regionDone(ri) && !dn().marks[SC.regions[ri].id]?.includes(cell) ? 0 : 1 - cheb(cell, dn().cells[SC.regions[ri].id]) / (SC.grid - 1);
  // scan a spot with one of the scans your party brought back
  function scan(ri, cell) {
    const R = dn().ready, id = SC.regions[ri]?.id; cell = Math.floor(cell);
    if (!R || R.region !== ri || !(cell >= 0 && cell < CELLS)) return null;
    const marks = dn().marks[id] = dn().marks[id] || [];
    if (marks.includes(cell)) return null;
    marks.push(cell); R.scans--;
    const k = stoneIn(ri), hit = !regionDone(ri) && cell === dn().cells[id];
    if (hit && k >= 0) { dn().ready = null; foundStone(k, "scour"); return { found: k, heat: 1 }; }
    if (hit) { dn().ready = null; const e = foundCache(ri); return { cache: e, heat: 1 }; }
    if (R.scans <= 0) dn().ready = null;
    return { heat: heatAt(ri, cell), left: R.scans };
  }
  // a Wide Scan: once per trip, a 3 by 3 area for "wideCost" scans (the stone's spot, if it's in there, is found)
  function scanWide(ri, cell) {
    const R = dn().ready, id = SC.regions[ri]?.id; cell = Math.floor(cell);
    if (!R || R.region !== ri || !R.wide || R.scans < SC.wideCost || !(cell >= 0 && cell < CELLS)) return null;
    const marks = dn().marks[id] = dn().marks[id] || [], cx = cell % SC.grid, cy = Math.floor(cell / SC.grid), got = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= SC.grid || y >= SC.grid) continue; const c = y * SC.grid + x; if (!marks.includes(c)) { marks.push(c); got.push(c); } }
    R.scans -= SC.wideCost; R.wide = false;
    const k = stoneIn(ri), target = dn().cells[id], open = !regionDone(ri);
    if (open && got.includes(target)) { dn().ready = null; if (k >= 0) { foundStone(k, "scour"); return { found: k, cells: got, at: target }; } return { cache: foundCache(ri), cells: got, at: target }; }
    if (R.scans <= 0) dn().ready = null;
    return { cells: got, left: R.scans };
  }
  // an energy cache: energy for powering up your stones
  function foundCache(ri) { const id = SC.regions[ri].id, e = DN.cache * stationMax(); dn().caches[id] = true; s.v2.energy = safe(s.v2.energy + e, s.v2.energy); calc(); C.onCache?.(SC.regions[ri], e); return e; }
  const signalOf = ri => stoneIn(ri) >= 0 ? "stone" : "energy";   // what a region's signal is (the board shows energy in cyan)
  function foundStone(i, how) { const g = dn().got[i]; if (!g || g.f) return false; g.f = true; calc(); badgeCheck(); C.onDnStone?.(STONES[i], how); return true; }
  // the Dawn Mine: now and then, an ore turns out to be a David Stone
  function stoneDig(roll = Math.random()) {
    if (!scourOpen() || afkOn()) return null;   // (never while AFK: you collect the stones yourself)
    const left = STONES.map((_, i) => i).filter(i => !stoneGot(i));
    if (!left.length || roll >= DN.mineChance * (1 + SC.mineLevelBoost * (shaftLevel() - 1))) return null;
    const i = left[Math.floor(Math.random() * left.length)]; foundStone(i, "mine"); return i;
  }
  // POWERING UP: pour energy from the Power Chamber into a found stone
  const stoneNeed = () => DN.charge * stationMax();
  const stonePowered = i => !!dn().got[i]?.p;
  const stonePart = i => stonePowered(i) ? 1 : Math.min(1, (dn().got[i]?.e || 0) / stoneNeed());
  function chargeStone(i, amt) {
    const g = dn().got[i]; if (!g || !g.f || g.p) return 0;
    const take = Math.max(0, Math.min(amt, s.v2.energy, stoneNeed() - g.e)); if (!(take > 0)) return 0;
    s.v2.energy -= take; g.e += take;
    if (g.e >= stoneNeed() * 0.9999) { g.p = true; g.e = stoneNeed(); C.onStonePowered?.(STONES[i]); }
    return take;
  }
  const allStones = () => STONES.every((_, i) => stonePowered(i));
  // your strength in her fight: the Dawn Mine (hearts, armor, sword) plus your Dawns, your Dawn Force, the Adawngers and the mine's level
  function dnStats() {
    const b = dragonStats(), SV = DN.survive;
    const levels = MD.dawns.filter(x => mineHas(x) && !x.gift).reduce((t, x) => t + effLv(mineLv(x.id)), 0);
    const guard = Math.min(SV.mostGuard, Math.floor(levels / SV.guardLevels));
    const force = Math.min(SV.mostForce, Math.max(0, Math.floor(Math.log10(Math.max(1, armySize() / SV.forceFrom))) + (armySize() >= SV.forceFrom ? 1 : 0)));
    const heroes = G.army.servants.filter(a => isAdawnger(a) && lv(a.id) > 0).length;
    const mine = Math.min(SV.mostMine, Math.floor(shaftLevel() / SV.mineLevels));
    return { ...b, hearts: b.hearts + force + heroes + mine, guard, block: Math.min(0.8, b.block + heroes * SV.heroBlock),
      parts: { ...b.parts, force, heroes, mine }, dawnLevels: Math.round(levels) };
  }
  // SUMMONING HER: at the stage's last phase, with all five stones powered (after a loss she rests a few minutes first)
  const dnAt = () => scourOpen() && s.v2.stage >= V2.parts[2].to;
  const dnWait = () => Math.max(0, Math.ceil(((dn()?.rest || 0) - Date.now()) / 1000));
  const canSummon = () => dnAt() && allStones() && !dn().won && !dnWait();
  function dnOver(won) {
    if (!v2()) return false;
    if (won) { dn().won = true; calc(); badgeCheck(); return "won"; }
    dn().losses++; dn().rest = Date.now() + DN.rest * 1000; return "lost";
  }

  /* ---------- DOOMSDAWN (Verse 2, Stage 4): the portal, then DAWNCURSION's raids and Protectors ---------- */
  const DCU = G.dawncursion, DM = G.doom, PR = DCU.protector;
  const doomPart = () => V2.parts[3];
  const doomOpen = () => v2() && !!doomPart() && s.v2.stage >= doomPart().from;
  // Dawnos is beaten at the end of The Adawngers: the portal takes Dawn to Doomsdawn
  const doomDue = () => v2() && !!doomPart() && s.v2.stage === V2.parts[2].to && !!s.v2.dn?.won;
  function startDoom() {
    if (!doomDue()) return false;
    if (V2.stages[s.v2.stage].hero) s.v2.hero = Math.max(s.v2.hero, s.v2.stage);
    takeProg(); s.v2.stage++; s.mine.on = ""; evStat("phases");
    s.v2.dc = cleanDc(); s.v2.dc.left = DCU.first; calc(); badgeCheck();
    return true;
  }
  const doomAt = () => doomOpen() && s.v2.stage >= doomPart().to;

  // a perk that only works while you're clicking as her (and only in Doomsdawn)
  const eqp = k => doomOpen() && shownDawn()?.equip === k;
  const dc = () => s.v2.dc;
  function cleanDc(d) {
    d = d && typeof d === "object" ? d : {};
    const pro = {};
    for (const [id, n] of Object.entries(d.pro && typeof d.pro === "object" ? d.pro : {})) if (MD.dawns.some(x => x.id === id && !x.gift)) pro[id] = Math.max(0, Math.min(1e4, Math.floor(num(n))));
    const r = d.raid && typeof d.raid === "object" ? d.raid : null;
    const raid = r && typeof r.name === "string" && typeof r.image === "string" && DCU.what[r.want]
      ? { name: r.name.slice(0, 60), image: r.image.slice(0, 160), want: r.want, r: Math.max(1 - DCU.spread, Math.min(1 + DCU.spread, num(r.r) || 1)), blast: Math.max(0, Math.min(DCU.blastMost, num(r.blast))) } : null;
    const log = (Array.isArray(d.log) ? d.log : []).filter(x => x && typeof x === "object" && typeof x.name === "string").slice(0, 8)
      .map(x => ({ name: x.name.slice(0, 60), image: String(x.image || "").slice(0, 160), won: x.won === true, what: String(x.what || "").slice(0, 80), t: num(x.t) }));
    const st = d.stats && typeof d.stats === "object" ? d.stats : {};
    return { left: Math.max(0, Math.min(DCU.every[1] * 3, num(d.left) || DCU.first)), raid, pro, log, intro: d.intro === true,
      stats: { stopped: Math.floor(num(st.stopped)), lost: Math.floor(num(st.lost)), rewound: Math.floor(num(st.rewound)), taken: Math.floor(num(st.taken)) } };
  }
  // every evil Dawn across the Dawnverse who might raid you
  function raiders() {
    const out = [], seen = new Set(), add = x => { if (x && x.name && x.image && !seen.has(x.name)) { seen.add(x.name); out.push({ name: x.name, image: x.image }); } };
    G.forms.forEach(add); add(G.dawnku); D.auras.forEach(a => add({ name: a.name, image: a.image })); add({ name: "Temu Dawn", image: G.temu.image });
    V.stages.forEach(add); add(G.soldier);
    for (let i = 0; i < V2.parts[3].from; i++) { add(V2.stages[i]); if (V2.stages[i].hero) add({ name: V2.stages[i].hero.name, image: V2.stages[i].hero.image }); }
    return out;
  }
  // PROTECTORS: the role her ability gives her Protectors
  const ROLE = { click: "striker", force: "striker", all: "striker", helpers: "striker", luckyPower: "striker", cd: "guard", dust: "guard", xp: "guard", syringe: "guard", stage: "guard", shield: "guard" };
  const roleOf = x => ROLE[x.ability] || "scout";
  // PROTECTORS ARE YOUR RECRUITED DAWN FORCE: in Doomsdawn, every collector who isn't out in the Dawn Mine (or anywhere else) stands guard.
  // Each kind's strength grows with how strong that kind is, her Dawn's level, her role, and her Dawn's station in the Power Chamber.
  const proKinds = () => G.army.servants.filter(a => a.distributor && !a.resist && clearedAt(a.form) < Infinity);
  const proHave = proKinds;
  const proKind = id => G.army.servants.find(a => a.id === id);
  const proN = id => { const a = proKind(id); return a ? freeOf(a) : 0; };
  const proDawn = a => mineOf(a.form);
  const proRole = a => { const x = proDawn(a); return x ? roleOf(x) : "striker"; };
  const proUnit = a => { const x = proDawn(a);
    return PR.power * (1 + PR.kindPower * Math.log10(1 + (a.dust || 1))) * (1 + PR.levelPower * effLv(x ? mineLv(x.id) : 0)) * (proRole(a) === "striker" ? DCU.striker : 1) * (1 + (DCU.chamber - 1) * (x ? chargeK(x) : 0))
      * ab("protect") * (eqp("mind") ? 1.2 : 1) * (eqp("rings") ? 1.5 : 1) * luckyTimes("protect"); };
  const proPower = a => proN(a.id) * proUnit(a);
  const proAll = (role) => proKinds().reduce((t, a) => t + (!role || proRole(a) === role ? proPower(a) : 0), 0);
  // recruiting one more: make one of that kind a collector (and, if you have none spare, recruit one into the Dawn Force first)
  const proCost = a => (dist(a) < lv(a.id) ? 0 : costOf(a)) + distCost(a);
  const canPro = id => { const a = proKind(id); return doomOpen() && !!a && proKinds().includes(a) && s.points >= proCost(a); };
  function buyPro(id) { if (!canPro(id)) return false; const a = proKind(id); if (dist(a) >= lv(a.id) && !buy(a)) return false; if (!promote(a)) return false; evStat("protectors"); badgeCheck(); return true; }
  // a raider's strength right now: her phase's, growing toward the next as you fill it
  function raidPower() {
    const R = dc()?.raid; if (!doomOpen()) return 0;
    const i = Math.min(DCU.power.length - 2, s.v2.stage - doomPart().from), base = DCU.power[i] + (DCU.power[i + 1] - DCU.power[i]) * Math.min(1, stagePart());
    return base * (R ? R.r : 1) * (eqp("stretch") ? 0.8 : 1) * (1 - (R ? R.blast : 0));
  }
  const warnSecs = () => DCU.warn * (eqp("sense") ? 2 : 1);
  const raidSeen = () => !!dc()?.raid && dc().left <= warnSecs();   // (you see her coming)
  function nextRaid() {
    const P = raiders(), who = P[Math.floor(Math.random() * P.length)], want = pickWant();
    const slow = 1 + DCU.scoutSlow * Math.min(1, proAll("scout") / Math.max(1, raidPower()));
    dc().raid = { name: who.name, image: who.image, want, r: 1 - DCU.spread + Math.random() * 2 * DCU.spread, blast: 0 };
    dc().left = (DCU.every[0] + Math.random() * (DCU.every[1] - DCU.every[0])) * slow * (eqp("sense") ? 1.25 : 1);
  }
  // what a raider goes after (locker items now and then: only ones you can buy again)
  const canLoseLook = c => c && !c.free && !c.gift && !c.season && !c.coupons && !c.pass && !c.wheel && !c.earn && !c.mined && !c.custom && (c.dawns > 0 || c.dust > 0);
  function pickWant() {
    const W = [["dawns", 3], ["dust", 2], ["cd", 2], ["ores", 2], ["prog", 2], ["item", 1], ["look", 1]];
    const tot = W.reduce((t, w) => t + w[1], 0); let r = Math.random() * tot;
    for (const [k, w] of W) if ((r -= w) < 0) return k; return "dawns";
  }
  // Dawnclops: every click while a raider is coming blasts her a bit weaker
  // FIGHTING BACK: every click while a raider is coming knocks her down a bit (twice as much with Dawnclops' Optic Blast)
  function blastRaid() { if (!doomOpen() || !raidSeen() || afkOn()) return; const b = eqp("blast"); dc().raid.blast = Math.min(b ? DCU.blastMost : DCU.rallyMost, dc().raid.blast + (b ? DCU.blastPer : DCU.rallyPer)); }
  function dcTick(dt) {
    if (!doomOpen() || C.fighting) return;   // (raids keep coming in AFK Mode: your Protectors are on their own then)
    const d = dc(); if (!d.raid) { const l = d.left; nextRaid(); if (l > 0) d.left = l; }   // (her identity is picked; the clock keeps going)
    d.left -= dt;
    if (d.left <= 0) { const r = raidOver(); nextRaid(); C.onRaid?.(r); }
  }
  // take some of one thing (frac of it); returns what was taken, in words
  function takeSome(want, frac) {
    const f = Math.max(0, Math.min(1, frac)), cr = s.v2.craft;
    if (want === "dawns" && s.points > 0) { const n = s.points * f * DCU.take.dawns; s.points -= n; return { what: `${fmt(n)} Dawns`, n, k: want }; }
    if (want === "dust" && s.product > 0) { const n = s.product * f * DCU.take.dust; s.product -= n; return { what: `${fmt(n)} ${G.dawnku.dust?.name || "David Dust"}`, n, k: want }; }
    if (want === "cd" && s.verse.cd + s.v2.silo > 0) { const a = s.verse.cd * f * DCU.take.cd, b = s.v2.silo * f * DCU.take.cd; s.verse.cd -= a; s.v2.silo -= b; return { what: `${fmt(a + b)} ${CD.name}`, n: a + b, k: want }; }
    if (want === "ores" && Object.values(cr.ores).some(n => n > 0)) { const got = []; for (const o of Object.keys(cr.ores)) { const n = Math.floor(cr.ores[o] * f * DCU.take.ores); if (n > 0) { cr.ores[o] -= n; got.push(`${n} ${DC.ores.find(x => x.id === o)?.name || o}`); } }
      if (got.length) return { what: got.join(", "), n: 1, k: want }; }
    if (want === "prog" && s.verse.prog.dawns > 0 && !eqp("purpose")) { const k = f * DCU.take.prog; s.verse.prog.dawns *= 1 - k; for (const o of Object.keys(s.verse.prog.ores || {})) s.verse.prog.ores[o] = Math.floor(s.verse.prog.ores[o] * (1 - k)); return { what: `${Math.round(k * 100)}% of your phase progress`, n: k, k: want }; }
    if (want === "item") { const worn = new Set(Object.values(cr.eq || {})), need = new Set(Object.values(V2.stageUp.craft || {}));
      const L = DC.items.filter(i => cr.items[i.id] && i.kind !== "apple" && i.kind !== "cd" && !worn.has(i.id) && !need.has(i.id));
      if (L.length) { const it = L[Math.floor(Math.random() * L.length)]; delete cr.items[it.id]; return { what: `your ${it.name}`, n: 1, k: want, item: it.id }; } }
    if (want === "look") { const L = s.look.owned.filter(id => canLoseLook(COSMETICS.get(id)));
      if (L.length) { const id = L[Math.floor(Math.random() * L.length)], c = COSMETICS.get(id); s.look.owned = s.look.owned.filter(x => x !== id);
        for (const [slot, e] of Object.entries(s.look.equip)) if (e === id) s.look.equip[slot] = plainLook(slot);
        return { what: `your ${c.name} (buy it again in the Store)`, n: 1, k: want, look: id }; } }
    return null;
  }
  // the raid lands: stopped, or she takes some of something (random what, random how much)
  function raidOver(again) {
    const d = dc(), R = d.raid, power = raidPower(), mine = proAll();
    const log = w => { d.log.unshift({ name: R.name, image: R.image, won: w.won, what: w.what, t: Date.now() }); d.log.length = Math.min(d.log.length, 8); return { ...w, name: R.name, image: R.image, power, mine }; };
    if (mine >= power) {
      const k = eqp("tide") ? 3 : 1, dawns = rate.sec * DCU.spoils * k, dust = productRate() * DCU.spoils * k;
      s.points = safe(s.points + dawns, s.points); s.product = safe(s.product + dust, s.product); d.stats.stopped++; badgeCheck();
      return log({ won: true, what: `Stopped! Spoils: ${fmt(dawns)} Dawns`, dawns, dust, rewound: !!again });
    }
    if (!again && eqp("rewind") && Math.random() < 0.5) { d.stats.rewound++; R.r = 1 - DCU.spread + Math.random() * 2 * DCU.spread; return raidOver(true); }   // (Dawnbius: it happens over)
    const short = 1 - mine / power, cut = 1 - DCU.guardCut * Math.min(1, proAll("guard") / power);
    const frac = (DCU.least + (1 - DCU.least) * Math.random()) * short * cut / ab("shield") * (eqp("purpose") ? 0.5 : 1) * (eqp("heal") ? 0.5 : 1);
    let got = takeSome(R.want, frac);
    if (!got) for (const w of ["dawns", "dust", "cd", "ores", "prog"]) if ((got = takeSome(w, frac))) break;
    d.stats.lost++; if (got) d.stats.taken++;
    return log({ won: false, what: got ? `Took ${got.what}` : "Found nothing to take", got, healed: eqp("heal"), rewound: !!again });
  }
  const dcInfo = () => doomOpen() ? { left: dc().left, raid: dc().raid, seen: raidSeen(), warn: warnSecs(), power: raidPower(), mine: proAll(), guard: proAll("guard"), scout: proAll("scout"), striker: proAll("striker"),
    log: dc().log, stats: dc().stats, want: eqp("mind") && dc().raid ? DCU.what[dc().raid.want] || "A locker item you can buy again" : null } : null;
  function dcIntro() { if (!doomOpen()) return false; dc().intro = true; return true; }
  // THE SILO: how much Compound D it holds, and Compound D flowing into it
  /* A FULL SILO STOPS COMPOUND D: once you have the silo (Verse 2), Compound D only comes in while the silo has room for it.
     When it's full, nothing more is earned until you make energy. (Compound D you already had still flows in as room opens.) */
  const cdRoom = () => v2() ? Math.max(0, siloCap() - s.v2.silo - s.verse.cd) : Infinity;
  const cdIn = n => Math.min(n, cdRoom());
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
      // the station's energy drains over her time in it, and how powered up she is trickles down with it
      if (!(st.e0 > 0)) st.e0 = Math.min(max, st.e * CH.minutes * 60 / Math.max(1, st.left + dt));   // (from an older save: it carries on from where it is now)
      st.e = Math.max(0, st.e0 * Math.max(0, st.left) / (CH.minutes * 60)); changed = true;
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
  const distCost = a => Math.ceil(a.cost * G.distributors.cost * G.distributors.growth ** dist(a) * (1 - Math.min(.6, ab("collectCost") - 1)) * (eqp("tech") ? 0.7 : 1));   // (Dawri's perk, in Doomsdawn)   // Dawnsenberg makes them cheaper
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
  const costOf = u => Math.ceil((once(u) ? u.cost : u.cost * u.growth ** lv(u.id)) * eqT("cost"));   // (Temu Dawn's perk: cheaper)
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
  function click() { s.stats.clicks++; evStat("clicks"); s.stats.earned = safe(s.stats.earned + rate.click, s.stats.earned); progDawns(rate.click); s.points = safe(s.points + rate.click, s.points); addXp(1 + rate.click); if (verse()) mineXp(shownDawn()?.id, MD.clickXp); blastRaid(); return rate.click; }
  // The Adawngers: once her phase is halfway done, the phase's Dawn transforms into her hero form (the game shows it with C.onHero)
  function heroTick() {
    if (!v2() || !V2.stages[s.v2.stage]?.hero || s.v2.hero >= s.v2.stage || s.verse.prog.dawns / stageCost().dawns < 0.5) return;   // (halfway there on Dawns)
    s.v2.hero = s.v2.stage; calc(); C.onHero?.(V2.stages[s.v2.stage]);
  }
  function tick(dt) {
    const dawns = rate.sec * dt, product = productRate() * dt;
    evTick(dt);
    s.stats.time += dt; s.stats.earned = safe(s.stats.earned + dawns, s.stats.earned); progDawns(dawns);
    s.points = safe(s.points + dawns, s.points); s.product = safe(s.product + product, s.product); addXp(dawns + product);
    farmTick(dt); searchTick(dt); buildTick(dt); boonTick(dt); luckyTick(dt); verseTick(dt);
    heroTick(); scourTick(dt); dcTick(dt);
    if (s.temu === "on" && !C.fighting && !afkOn()) temuTakes(G.temu.perMinute / 60 * dt);   // (AFK Mode: Temu Dawn waits for you)
    afkTick(dt, dawns + product);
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
    "stones2": () => !!s.v2?.dn?.won,
    assembled: () => (s.v2?.hero || -1) >= 22,
    "portal-hopper": () => doomOpen(),
    "hold-the-line": () => (s.v2?.dc?.stats?.stopped || 0) >= 1,
    unbreakable: () => (s.v2?.dc?.stats?.stopped || 0) >= 50,
    "bodyguard-squad": () => doomOpen() && proKinds().reduce((t, a) => t + proN(a.id), 0) >= 1000,
    "charged-up": () => doomOpen() && (s.v2.stations || []).some(st => st.dawn && st.e > 0 && proKinds().some(a => proDawn(a)?.id === st.dawn && proN(a.id) >= 25)),
    "time-keeper": () => (s.v2?.dc?.stats?.rewound || 0) >= 1,
    "doom-ready": () => doomOpen() && s.v2.stage >= doomPart().to,
    "fully-geared": () => G.dawnos2.scour.gear.every(gd => (s.v2?.dn?.gear?.[gd.id] || 0) >= gd.max),
    "high-roller": () => casinoLevel().level >= 10,
    "wheel-of-dawn": () => (s.arcade.stats.wheel_spins || 0) >= 7,
    "triple-david": () => (s.arcade.stats.sl_david3 || 0) >= 1,
    "house-rules": () => (s.arcade.stats.host_felt || 0) >= 1,
    "card-shark": () => (s.arcade.stats.pk_wins || 0) >= 25 || (s.arcade.stats.bj_wins || 0) >= 25,
    "last-standing": () => (s.battle?.wins || 0) >= 1,
    "dawn-wars-champ": () => (s.battle?.wins || 0) >= 10,
    "knockout-artist": () => (s.battle?.kills || 0) >= 50,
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
  // ITEMS YOU EARN (GAME.earnLooks): yours the moment you've done it
  const EARN_RULES = {
    "banner-assembled": BADGE_RULES.assembled, "banner-scour-master": BADGE_RULES["fully-geared"],
    "felt-high-roller": () => casinoLevel().level >= 10, "deck-royal-flush": () => casinoLevel().level >= 20,
    "deck-triple-david": BADGE_RULES["triple-david"], "fx-jackpot": () => (s.arcade.stats.wheel_jackpots || 0) >= 1,
    "banner-last-standing": BADGE_RULES["last-standing"], "cursor-dawn-slap": () => battleLevel().level >= 5,
    "fx-knockout": BADGE_RULES["knockout-artist"], "felt-battlefield": () => battleLevel().level >= 10, "deck-card-shark": BADGE_RULES["card-shark"],
    "felt-crystal-caverns": () => depthLayer() >= 4, "deck-dawn-core": () => depthLayer() >= 5, "banner-the-deep": () => depthLayer() >= 6,
  };
  function badgeCheck(quiet) {
    for (const b of G.badges) if (!b.gift && !s.badges.includes(b.id) && BADGE_RULES[b.id]?.()) { s.badges.push(b.id); if (!quiet) C.onBadge?.(b); }
    if (!s.dawnos?.won) return;
    for (const e of G.earnLooks || []) if (!s.look.owned.includes(e.look) && COSMETICS.get(e.look) && EARN_RULES[e.look]?.()) { s.look.owned.push(e.look); if (!quiet) C.onEarnLook?.(COSMETICS.get(e.look), e); }
  }
  let badgeWait = 0;

  // Dawnos returns: where the stones are, what you've scanned, the stones you've found and powered, a trip that's out, and her fight
  function cleanDn(d) {
    d = d && typeof d === "object" ? d : {};
    const R = G.dawnos2.scour.regions, NS = G.dawnos.stones.length, N = G.dawnos2.scour.grid ** 2;
    const okIdx = (x, n) => Number.isInteger(x) && x >= 0 && x < n;
    let where = Array.isArray(d.where) && d.where.length === NS && new Set(d.where).size === NS && d.where.every(x => okIdx(x, R.length)) ? d.where.slice() : null;
    const first = Math.min(...R.map(r => r.opens ?? 0));
    while (!where) {   // (shuffled, with at least one stone in a region that's open from the start)
      const r = R.map((_, i) => i); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
      if (r.slice(0, NS).some(i => (R[i].opens ?? 0) === first)) where = r.slice(0, NS);
    }
    const cells = {}, marks = {};
    for (const r of R) {
      cells[r.id] = okIdx(d.cells?.[r.id], N) ? d.cells[r.id] : Math.floor(Math.random() * N);
      marks[r.id] = Array.isArray(d.marks?.[r.id]) ? [...new Set(d.marks[r.id].filter(x => okIdx(x, N)))] : [];
    }
    const got = G.dawnos.stones.map((_, i) => { const g = Array.isArray(d.got) && d.got[i] && typeof d.got[i] === "object" ? d.got[i] : {};
      return { f: g.f === true, e: g.f === true && Number.isFinite(g.e) && g.e > 0 ? g.e : 0, p: g.f === true && g.p === true }; });
    const t = d.trip && typeof d.trip === "object" ? d.trip : null, ta = t && G.army.servants.find(a => a.id === t.who && a.distributor);
    const hl = t?.haul && typeof t.haul === "object" ? { ores: Object.fromEntries(Object.entries(t.haul.ores || {}).filter(([o, n]) => typeof o === "string" && Number.isFinite(n) && n > 0).map(([o, n]) => [o, Math.floor(n)])), dawns: Number.isFinite(t.haul.dawns) && t.haul.dawns > 0 ? t.haul.dawns : 0,
      dust: Number.isFinite(t.haul.dust) && t.haul.dust > 0 ? t.haul.dust : 0, cd: Number.isFinite(t.haul.cd) && t.haul.cd > 0 ? t.haul.cd : 0, tokens: Math.min(9, Math.max(0, Math.floor(+t.haul.tokens || 0))) } : { ores: {}, dawns: 0 };
    const trip = ta && okIdx(t.region, R.length) && t.n >= 1 && t.total > 0 ? { who: ta.id, n: Math.floor(t.n), t: Math.max(0, +t.t || 0), total: +t.total, region: t.region, scans: Math.max(1, Math.floor(+t.scans || 1)), haul: hl } : null;
    const gear = {}; for (const g of G.dawnos2.scour.gear) gear[g.id] = Math.max(0, Math.min(g.max, Math.floor(+d.gear?.[g.id] || 0)));
    const rd = d.ready && typeof d.ready === "object" && okIdx(d.ready.region, R.length) && d.ready.scans >= 1 ? { region: d.ready.region, scans: Math.floor(d.ready.scans), wide: d.ready.wide === true } : null;
    const caches = {}; for (const r of R) if (d.caches?.[r.id] === true) caches[r.id] = true;
    return { where, cells, marks, caches, gear, got, trip, ready: trip ? null : rd, won: d.won === true, rest: Number.isFinite(d.rest) ? d.rest : 0, losses: Math.max(0, Math.floor(+d.losses || 0)), intro: d.intro === true };
  }
  let load = function (d) { s = C.s = clean(d); repair(d);
    if (s.mine.look) { const g = MD.dawns.find(x => x.id === s.mine.look); if (g && !s.look.pfp) s.look.pfp = g.name; s.mine.look = ""; }   // (a displayed gift Dawn becomes your profile picture)
    calc(); badgeCheck(true); passSweep(); };
  load(null);
  Object.defineProperty(C, "rate", { get: () => rate });
  /* ---------- ANTI-CHEAT ----------
     Only the game itself may change your Dawns, level, XP, Compound D, phases, what you own and your ores. Every time the
     game is used it first checks nothing changed them from outside since it last finished (a cheat menu or the console):
     if something did, the change is undone and counted ("guard"), and the leaderboard hides players caught doing it.
     Functions can't be swapped out either. */
  const sumOf = o => { let t = 0, i = 1; if (o) for (const k in o) { const v = +o[k] || 0; t += v * (i * 2.6180339 + k.length); i++; } return t; };
  const sealNow = () => [s.points, s.level, s.xp, s.verse?.cd, s.verse?.stage, s.v2?.stage, sumOf(s.levels), sumOf(s.distributors), sumOf(s.v2?.craft?.ores)];
  let seal = null, kept = null, depth = 0;
  const keepNow = () => { seal = sealNow(); if (!kept || kept.h6 !== seal[6] || kept.h7 !== seal[7] || kept.h8 !== seal[8]) kept = { h6: seal[6], h7: seal[7], h8: seal[8], levels: { ...s.levels }, distributors: { ...s.distributors }, ores: s.v2?.craft?.ores ? { ...s.v2.craft.ores } : null }; };
  function guardCheck() {
    if (!seal) return;
    const now = sealNow();
    if (now.every((v, i) => Object.is(v, seal[i]))) return;
    [s.points, s.level, s.xp] = seal;
    if (s.verse) { s.verse.cd = seal[3]; s.verse.stage = seal[4]; }
    if (s.v2 && seal[5] != null) s.v2.stage = seal[5];
    if (kept) { s.levels = { ...kept.levels }; s.distributors = { ...kept.distributors }; if (kept.ores && s.v2?.craft) s.v2.craft.ores = { ...kept.ores }; }
    s.guard = (s.guard || 0) + 1;
    try { calc(); } catch { /* still undone */ }
    C.onCheat?.(s.guard);
  }
  const ON = typeof window !== "undefined" && typeof document !== "undefined";   // (in the browser; the test scripts run the game on its own)
  const guarded = f => !ON ? f : function (...a) {
    if (depth === 0) guardCheck();
    depth++;
    try { return f.apply(this, a); } finally { depth--; if (depth === 0) keepNow(); }
  };
  // a save that was edited outside the game: its check number doesn't match (older saves, from before this, have none)
  const saveSig = d => { let h = 2166136261; const t = JSON.stringify([d.points, d.level, d.levels, d.distributors, d.verse?.cd, d.verse?.stage, d.v2?.stage, d.v2?.craft?.ores, d.vn, d.product]);
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
  const signed = d => { const o = { ...d }; o.sig = saveSig(o); return o; };
  const loadPlain = load;
  load = function (d) {
    const bad = d && typeof d === "object" && d.sig !== undefined && d.sig !== saveSig(d);
    const stripped = d && typeof d === "object" && d.signed === true && d.sig === undefined;
    loadPlain(d); if (bad || stripped) { s.guard = (s.guard || 0) + 1; C.onCheat?.(s.guard); }
    s.signed = true;
  };
  const E = { zbGun, zbHp, zbLv, zbPerks, zbPick, zbResult, doomOpen, doomDue, startDoom, doomAt, eqp, raiders, roleOf, proHave, proKinds, proKind, proDawn, proRole, proN, proUnit, proPower, proAll, proCost, canPro, buyPro, raidPower, raidSeen, dcInfo, dcIntro, warnSecs, devGift, devBoost, devSale, duelResult, depthNow, depthLayer, depthLuck, digDeeper, battleLevel, battleResult, casinoLevel, casinoXp, casinoReward, dayKey, casUnit, cstat, wheelLevel, wheelCost, wheelReady, canSpinWheel, wheelPrizes, wheelLooks, spinWheel, slotBet, canSlot, slotPays, slotSpin, mineBonus, afkCan, afkOn, setAfk, setAfkOpt, afkTick, passOf, passXp, tierCost, tierAt, passTier, passReady, passValue, passClaim, passClaimAll, passSweep, heroed, v2Info, heroTick, scourOpen, regionOpen, heroHelp, scanWide, scourAll, scourShare, gearLv, tripHaul, gearCost, canGear, buyGear, stonesTimes, signalOf, stoneIn, stoneGot, regionDone, scourPower, tripSecs, tripScans, scourFree, canScour, startScour, heatAt, scan, foundStone, stoneDig, stoneNeed, stonePowered, stonePart, chargeStone, allStones, dnAt, dnWait, canSummon, dnOver, dnStats, evOpensAt, evIsOpen, evOn, evx, evData, couponsOf, evOff, canBuyOff, buyOff, evStat, evCanSee, evProg, evGoal, evDone, evClaimed, evReady, evClaim, displayDawn, displayGift, crafting, collectorsAll, miners, minerShare, setMiners, digging, diggers, searchers, hasItem, ownedItems, bestOf, worn, wornAll, wearGear, craftSecs, tables, tableOf, helpOf, tableSpeed, setHelper, tableCost, canBuyTable, buyTable, orePrice, sellOre, beingCrafted, rareFind, oresNow, hogsStage, eggHolds, resistance, eggSlow, eggRate, eggLeft, energyDrainFor, setResist, resOf, pourCD, ballFind, canHunt, huntOdds, sendHunt, endHunt, makeWish, canFightEgg, eggOver, eggComes, startVerse2, findTimes, digTimes, gearAll, gearClick, hitsFor, digSecs, dig, canCraft, craft, apple, dragonStats, dragonAt, dragonWait, canFightDragon, eatApple, dragonOver, costFor, affordable, buyMany, v2At, v2, held, charged, v2Dawn, verseGoals, verseOpen, verseReady, verseGives, verseUp, chargeCost, siloCap, makeEnergy, chargeSlots, chargingNow, chargeState, canCharge, charge, stationMax, stationOf, chargeK, chargeLv, fillStation, emptyStation, unstation, pour, canInjectMore, injectMore, madChance, againCost, againFill, extra, boostKind, support, boostTimes, reached, calc, badgeCheck, ab, effLv, powerLv, boostedDawn, dbTimes, mineHas, mineLv, mineNeed, canLevelMine, levelMine, shownDawn, stageDawn, equipDawn, kindEarns, giveGift, davidTimes, davidCost, davidMaxed, canBuyDavid, buyDavid, unlocked, canUnlock, unlockDavid, mineOf,
    cdRate, mineRate, luckyOften, luckyTimes, luckyOne, minersOf, freeOf, cdRoom, stageCraft, pfpChoices, pfp, setPfp, pframe, setPframe, beaten, canFight, soldierHit, soldierStats, soldierOver, lookOpen, syringeRate, syringeLeft, atGate, gateStats, gateOver, gateWait, gateReady, gateStart, stageCost, stagePart, canStageUp, shaftLevel, shaftCap, shaftLuck, shaftUpCost, canShaftUp, shaftUp, shaftNeed, stageUp, syringeFull, injectCost, canInject, injectEarly, inject, lastStage, owns, priceOf, canBuyLook, buyLook, equip, unequip, plainLook, wishList, boonTimes, catchLucky, load, click, tick, form, needXp, clearedAt, canServe, armySize, temuArrives, temuStarts, temuTakes, fightOver, making, xpTimes, productRate, auraAt, evolve, farmSlot, farmBoost, farmOpen, farmOpenAt, farmCost, farmState, canFarm, farm, maxLevel, away, stonesAt, stones, hunting, searchPower, canSearch, sendSearch, endSearch, buildCost, canBuild, buildBall, canWish, wish, mustFight, dawnosHit, dawnosOver, dustRate, dist, distCost, canPromote, promote, costOf, owned, canBuy, buy, lv, fmt, signed };
  // every function the rest of the game uses goes through the guard, and none of them can be replaced
  for (const [k, f] of Object.entries(E)) if (ON) Object.defineProperty(C, k, { value: k === "fmt" ? f : guarded(f), writable: false, configurable: false, enumerable: true }); else C[k] = f;
  if (ON) keepNow();
  return C;
})();
if (typeof module !== "undefined") module.exports = Core;
