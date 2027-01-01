/* THE DAWN STOCK EXCHANGE (after Dawnos): made-up Dawn stocks bought and sold with David Dust.
   - Prices are worked out from the clock, so every player sees the same price at the same moment, and nothing needs the Pi.
     The clock comes from the game site itself (the Date of a small download), so changing your computer's clock doesn't help.
   - A price is a mix of slow and fast waves, plus news that jumps it up or down and then fades away.
   - Every trade costs a small fee. What you own is saved in Core.s.stocks (see core.js). */
"use strict";
const Stocks = (() => {
  let host = null, C = null, offset = 0;
  const S = () => C.s.stocks, fmt = n => C.fmt(n);
  const FEE = .005, TICK = 2;   // a 0.5% fee on each buy and sell; prices move every 2 seconds
  const LIST = [
    { sym: "DAWN", name: "Dawn Corp", about: "The original. Steady, slow and hard to kill.", vol: .6, base: 120, color: "#f4b13a" },
    { sym: "DVID", name: "David Industries", about: "David Dust refining. Moves with the collectors.", vol: .9, base: 64, color: "#ff9a2e" },
    { sym: "CMPD", name: "Compound D Labs", about: "Syringes, injections and the Power Chamber.", vol: 1.2, base: 38, color: "#49d3ff" },
    { sym: "MINE", name: "Dawncraft Mining", about: "Iron, gold and diamonds, dug out one ore at a time.", vol: 1.3, base: 22, color: "#5fe04a" },
    { sym: "TEMU", name: "Temu Dawn Imports", about: "Cheap, everywhere, and never what it looks like.", vol: 1.6, base: 9.5, color: "#ff5a8a" },
    { sym: "DNOS", name: "Dawnos Gauntlet", about: "Six stones, one snap. The wildest stock on the board.", vol: 2, base: 240, color: "#a57bff" },
    // newer companies (added at the end so the older ones keep their prices); "after" hides a company until you reach what it's about
    { sym: "DJAK", name: "Dawnjack Casino", about: "Dawnjack, slots and poker nights. The house always wins… usually.", vol: 1.4, base: 48, color: "#ffd23a",
      good: ["{n} packs every table for poker night", "A record jackpot puts {n} in the spotlight"], bad: ["A lucky streak drains {n}'s vault", "{n} runs out of Dawn Tokens"] },
    { sym: "WARS", name: "Dawn Wars Arena", about: "Blasters, scatters and snipers for the Battle royale.", vol: 1.5, base: 31, color: "#ff6b3a",
      good: ["{n} sells out its new sniper", "{n} hosts its biggest Battle yet"], bad: ["{n}'s launchers jam mid-match", "A storm closes {n} early"] },
    { sym: "BROS", name: "Super Dawn Bros Inc.", about: "Platforms, combos and Dawn Bursts. Jumps when the fighters do.", vol: 1.7, base: 17, color: "#3ad1a0",
      good: ["{n} unveils a new Dawn Ability", "A Meteor Stomp goes viral for {n}"], bad: ["{n} misses its Dawn Burst", "A bomb item blows up in {n}'s face"] },
    { sym: "ENDR", name: "End Realm Holdings", about: "Obsidian portals and end crystals. Soars whenever she flies.", vol: 1.9, base: 72, color: "#c23aff", after: "v2:10",
      good: ["{n} opens a new portal", "{n} lights every end crystal at once"], bad: ["Enderdawns steal {n}'s blocks", "{n} loses a crystal tower"] },
    { sym: "HOGS", name: "Dawnhogs Academy", about: "Wands, houses and spells, taught to one Dawn class at a time.", vol: 1.1, base: 56, color: "#e0a83a", after: "v2:11",
      good: ["{n} wins the house cup", "{n} enrolls its biggest class ever"], bad: ["A spell goes wrong at {n}", "{n} loses points from every house"] },
    { sym: "EGGD", name: "Dr. Egg Dawn Labs", about: "Strange experiments with a lot of power behind them. Cracks easily.", vol: 2.2, base: 13, color: "#f2f0d8", after: "v2:15",
      good: ["{n}'s latest experiment actually works", "{n}'s aura readings go off the charts"], bad: ["An experiment cracks open at {n}", "{n}'s lab shatters overnight"] },
    { sym: "ADWN", name: "Adawngers Initiative", about: "Shields, suits and hammers. Rises every time a hero joins.", vol: 1.3, base: 190, color: "#3a6bff", after: "v2:16",
      good: ["A new hero joins the {n}", "{n} saves the day again"], bad: ["The {n} argue in public", "{n}'s tower needs repairs"] },
  ];
  const shown = () => LIST.filter(x => !x.after || C.lookOpen({ after: x.after }));
  const bySym = Object.fromEntries(LIST.map((x, i) => [x.sym, { ...x, seed: 7919 * (i + 3) }]));
  // the waves: how long each one takes (seconds) and how big it is
  const WAVES = [[4, .002], [30, .006], [300, .014], [1800, .03], [7200, .05], [43200, .08], [259200, .12]];
  const NEWS_EVERY = 1200, NEWS_CHANCE = .12, NEWS_FADE = 5400;   // a 20-minute slot has a 12% chance of news; it fades over about 1.5 hours

  // ---------- prices ----------
  function rand(a, b, c) {   // the same three numbers always give the same 0..1
    let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b + 0x632be5ab) | 0, 0xc2b2ae35) ^ Math.imul(c | 0, 0x27d4eb2f);
    x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; x = Math.imul(x, 0x297a2d39); x ^= x >>> 15;
    return (x >>> 0) / 4294967296;
  }
  function wave(seed, k, x) {
    const i = Math.floor(x), f = x - i, a = rand(seed, k, i) * 2 - 1, b = rand(seed, k, i + 1) * 2 - 1, e = f * f * (3 - 2 * f);
    return a + (b - a) * e;
  }
  function newsAt(st, j) {   // the news in 20-minute slot j for this stock, if there is any
    if (rand(st.seed, 99, j) >= NEWS_CHANCE) return null;
    const up = rand(st.seed, 98, j) < .5, size = (.06 + .14 * rand(st.seed, 97, j)) * st.vol * (up ? 1 : -1);
    return { t: j * NEWS_EVERY + Math.floor(rand(st.seed, 96, j) * NEWS_EVERY), size, up, pick: rand(st.seed, 95, j), sym: st.sym };
  }
  function newsPush(st, t) {
    let sum = 0;
    for (let j = Math.floor(t / NEWS_EVERY) - 10; j <= Math.floor(t / NEWS_EVERY); j++) {
      const n = newsAt(st, j); if (!n || t < n.t) continue;
      const age = t - n.t; sum += n.size * Math.min(1, age / 20) * Math.exp(-age / NEWS_FADE);
    }
    return sum;
  }
  function price(sym, t = now()) {
    const st = bySym[sym]; t = Math.floor(t / TICK) * TICK;
    let x = 0; WAVES.forEach(([p, a], k) => { x += a * wave(st.seed, k, t / p); });
    return st.base * Math.exp(x * st.vol + newsPush(st, t));
  }
  const now = () => (Date.now() + offset) / 1000;
  const change = (sym, back = 86400) => { const t = now(); return price(sym, t) / price(sym, t - back) - 1; };
  async function syncClock() {   // the site's clock, so everyone (and every computer clock) agrees
    try {
      const t0 = Date.now(), r = await fetch("version.txt?clock=" + t0, { cache: "no-store" }), d = Date.parse(r.headers.get("Date"));
      if (Number.isFinite(d)) offset = d + 500 - (t0 + Date.now()) / 2;   // (the Date is rounded down to the second)
    } catch { /* keep the computer's clock */ }
  }

  // ---------- the news ----------
  const GOOD = ["{n} smashes its targets", "{n} unveils a brand new Dawn", "Investors pile into {n}", "{n} signs a huge deal with David", "{n} doubles its David Dust output", "Analysts upgrade {n} to Must Own", "{n} wins Dawn of the Year", "{n} opens a second headquarters"];
  const BAD = ["{n} misses its targets", "Temu Dawn undercuts {n}", "{n} recalls a whole batch", "Rumors swirl around {n}", "{n} loses its biggest customer", "Analysts downgrade {n}", "{n}'s boss quits without warning", "A Dawn Force audit finds problems at {n}"];
  function headline(n) { const st = bySym[n.sym], list = [...(n.up ? GOOD : BAD), ...((n.up ? st.good : st.bad) || []), ...((n.up ? st.good : st.bad) || [])]; return list[Math.floor(n.pick * list.length)].replace("{n}", bySym[n.sym].name); }
  function recentNews(hours = 6) {
    const t = now(), out = [];
    for (const st of shown().map(x => bySym[x.sym])) for (let j = Math.floor(t / NEWS_EVERY) - Math.ceil(hours * 3600 / NEWS_EVERY); j <= Math.floor(t / NEWS_EVERY); j++) { const n = newsAt(st, j); if (n && n.t <= t) out.push(n); }
    return out.sort((a, b) => b.t - a.t);
  }

  // ---------- trading ----------
  const held = sym => S().hold[sym] || 0;
  const worth = sym => held(sym) * price(sym);
  const total = () => LIST.reduce((t, x) => t + worth(x.sym), 0);
  const spent = () => LIST.reduce((t, x) => t + (S().cost[x.sym] || 0), 0);
  function log(e) { const L = S().log; L.unshift(e); if (L.length > 30) L.length = 30; }
  function buy(sym, dust) {
    dust = Math.floor(dust);
    if (!bySym[sym] || !(dust > 0) || dust > C.s.product) return false;
    const p = price(sym), shares = dust * (1 - FEE) / p, s = S();
    C.s.product -= dust; s.hold[sym] = held(sym) + shares; s.cost[sym] = (s.cost[sym] || 0) + dust; s.trades++; C.evStat("trades");
    log({ t: Date.now(), sym, side: "buy", shares, price: p, dust });
    host.save(); host.draw(); host.sfx("chips");
    host.say(`Bought ${fmt(shares)} ${sym} for ${fmt(dust)} David Dust`);
    return true;
  }
  function sell(sym, part) {
    const s = S(), have = held(sym);
    if (!(have > 0) || !(part > 0)) return false;
    part = Math.min(1, part);
    const p = price(sym), shares = have * part, got = Math.floor(shares * p * (1 - FEE)), cost = (s.cost[sym] || 0) * part;
    C.s.product += got; s.made += got - cost; s.trades++; C.evStat("trades"); if (got > cost) s.wins++;
    if (part >= 1) { delete s.hold[sym]; delete s.cost[sym]; } else { s.hold[sym] = have - shares; s.cost[sym] -= cost; }
    log({ t: Date.now(), sym, side: "sell", shares, price: p, dust: got });
    host.save(); host.draw(); host.sfx("slot");
    host.say(`Sold ${fmt(shares)} ${sym} for ${fmt(got)} David Dust (${got - cost >= 0 ? "+" : "−"}${fmt(Math.abs(got - cost))})`);
    return true;
  }

  // ---------- drawing ----------
  const money = p => p >= 1000 ? fmt(p) : p.toFixed(2);
  const pct = x => `${x >= 0 ? "+" : "−"}${Math.abs(x * 100).toFixed(2)}%`;
  const RANGES = [["5M", 300], ["1H", 3600], ["1D", 86400], ["1W", 604800]];
  function fit(cv) {
    const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1, w = Math.max(1, Math.round(r.width * d)), hh = Math.max(1, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
    return { g: cv.getContext("2d"), w, h: hh, d };
  }
  function series(sym, span, n) { const t = now(), out = []; for (let i = 0; i <= n; i++) { const at = t - span + span * i / n; out.push([at, price(sym, at)]); } return out; }
  function spark(cv, sym) {
    const { g, w, h } = fit(cv), pts = series(sym, 3600, 40), ys = pts.map(p => p[1]), lo = Math.min(...ys), hi = Math.max(...ys);
    g.clearRect(0, 0, w, h); g.lineWidth = 1.6 * (devicePixelRatio || 1); g.strokeStyle = ys.at(-1) >= ys[0] ? "#3ddc84" : "#ff5a6e";
    g.beginPath(); pts.forEach(([, y], i) => { const X = i / 40 * w, Y = h - 2 - (y - lo) / (hi - lo || 1) * (h - 4); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke();
  }
  function chart(cv, sym, span, hover) {
    const { g, w, h, d } = fit(cv), N = 160, pts = series(sym, span, N), ys = pts.map(p => p[1]);
    let lo = Math.min(...ys), hi = Math.max(...ys); const pad = (hi - lo || hi * .01) * .12; lo -= pad; hi += pad;
    const up = ys.at(-1) >= ys[0], col = up ? "#3ddc84" : "#ff5a6e", L = 8 * d, R = w - 64 * d, T = 10 * d, B = h - 22 * d;
    const X = i => L + i / N * (R - L), Y = v => B - (v - lo) / (hi - lo) * (B - T);
    g.clearRect(0, 0, w, h);
    g.font = `${11 * d}px Inter, sans-serif`; g.fillStyle = "#a89ec9"; g.strokeStyle = "#ffffff12"; g.lineWidth = d;
    for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4, y = Y(v); g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); g.fillText(money(v), R + 8 * d, y + 4 * d); }
    for (let k = 0; k <= 4; k++) { if (w / d < 520 && k % 2) continue; const t = pts[Math.round(k * N / 4)][0], x = X(Math.round(k * N / 4)); g.textAlign = k === 0 ? "left" : k === 4 ? "right" : "center"; g.fillText(when(t, span), x, h - 6 * d); }
    g.textAlign = "left";
    const avg = held(sym) > 0 ? (S().cost[sym] || 0) / held(sym) : 0;   // what you paid per share, if it's on the chart
    if (avg > lo && avg < hi) { g.setLineDash([5 * d, 5 * d]); g.strokeStyle = "#f4b13a99"; g.beginPath(); g.moveTo(L, Y(avg)); g.lineTo(R, Y(avg)); g.stroke(); g.setLineDash([]); g.fillStyle = "#f4b13a"; g.fillText("You paid", L + 4 * d, Y(avg) - 5 * d); }
    const grad = g.createLinearGradient(0, T, 0, B); grad.addColorStop(0, col + "55"); grad.addColorStop(1, col + "00");
    g.beginPath(); ys.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.lineTo(R, B); g.lineTo(L, B); g.closePath(); g.fillStyle = grad; g.fill();
    g.beginPath(); ys.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.strokeStyle = col; g.lineWidth = 2.2 * d; g.lineJoin = "round"; g.stroke();
    const pulse = .5 + .5 * Math.sin(performance.now() / 300);   // the live price, breathing
    g.fillStyle = col + "44"; g.beginPath(); g.arc(R, Y(ys.at(-1)), (6 + 4 * pulse) * d, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(R, Y(ys.at(-1)), 4 * d, 0, 7); g.fill();
    if (hover != null) {
      const i = Math.max(0, Math.min(N, Math.round((hover * d - L) / (R - L) * N))), x = X(i), y = Y(ys[i]);
      g.strokeStyle = "#ffffff55"; g.lineWidth = d; g.beginPath(); g.moveTo(x, T); g.lineTo(x, B); g.stroke();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 4 * d, 0, 7); g.fill();
      const label = `${money(ys[i])} · ${when(pts[i][0], span, true)}`, tw = g.measureText(label).width + 16 * d, bx = Math.min(R - tw, Math.max(L, x - tw / 2));
      g.fillStyle = "#1a1336ee"; g.fillRect(bx, T, tw, 22 * d); g.fillStyle = "#fff"; g.fillText(label, bx + 8 * d, T + 15 * d);
    }
  }
  function when(t, span, full) {
    const d = new Date(t * 1000), hm = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", ...(span <= 300 ? { second: "2-digit" } : {}) });
    return span > 86400 ? d.toLocaleDateString([], { weekday: "short", ...(full ? { hour: "numeric" } : {}) }) : hm;
  }
  function ago(t) { const s = Math.max(0, now() - t); return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m ago`; }

  // ---------- the screen ----------
  let pick = "DAWN", span = 3600;
  function view() {
    const wallet = h("div", { class: "stkwallet" }), top = h("div", { class: "storetop" },
      h("div", { class: "shophead" }, h("h2", null, "Dawn Stock Exchange", h("span", { class: "stklive" }, h("i"), "Live")), wallet));
    if (!shown().some(x => x.sym === pick)) pick = "DAWN";
    const rows = shown().map(x => {
      const cv = h("canvas", { class: "stkspark", "aria-hidden": "true" }), pr = h("b"), ch = h("small");
      const b = h("button", { type: "button", class: "stkrow", style: `--sc:${x.color}`, onclick: () => { pick = x.sym; paint(true); if (innerWidth <= 900) { window.__dcScrollUntil = performance.now() + 1200; main.scrollIntoView({ behavior: "smooth", block: "start" }); } } },
        h("span", { class: "stksym" }, h("i"), h("span", null, h("b", null, x.sym), h("small", null, x.name))), cv, h("span", { class: "stkpx" }, pr, ch));
      return { x, b, cv, pr, ch };
    });
    const head = h("div", { class: "stkhead" }), cv = h("canvas", { class: "stkchart" });
    const rangeBtns = RANGES.map(([l, s]) => h("button", { type: "button", onclick: () => { span = s; paint(true); } }, l));
    let hover = null;
    cv.onpointermove = e => { hover = e.clientX - cv.getBoundingClientRect().left; chart(cv, pick, span, hover); };
    cv.onpointerleave = () => { hover = null; chart(cv, pick, span, null); };
    const buyBtns = [["1%", .01], ["10%", .1], ["25%", .25], ["50%", .5], ["Max", 1]].map(([l, f]) => h("button", { type: "button", class: "stkbuy", onclick: () => buy(pick, C.s.product * f) }, l));
    const sellBtns = [["25%", .25], ["50%", .5], ["All", 1]].map(([l, f]) => h("button", { type: "button", class: "stksell", onclick: () => sell(pick, f) }, l));
    const pos = h("div", { class: "stkpos" }), about = h("p", { class: "stkabout" });
    const trade = h("div", { class: "stktrade" },
      h("div", { class: "stkside" }, h("span", null, "Buy with David Dust"), h("div", { class: "stkbtns" }, buyBtns)),
      h("div", { class: "stkside" }, h("span", null, "Sell your shares"), h("div", { class: "stkbtns" }, sellBtns)), pos);
    const main = h("div", { class: "stkmain card" }, head, about, h("div", { class: "stkranges" }, rangeBtns), cv, trade);
    const port = h("div", { class: "stkport card" }), news = h("div", { class: "stknews card" }), hist = h("div", { class: "stkhist card" });
    const body = h("div", { class: "storebody" },
      h("p", { class: "storeintro" }, plain("Prices move live and are the same for every player. Each buy and sell has a 0.5% fee.")),
      h("div", { class: "stkgrid" }, h("div", { class: "stklist card" }, rows.map(r => r.b)), main),
      h("div", { class: "stkgrid2" }, port, news), hist);
    let key = "", lastTick = -1;
    function paint(force) {
      if (!cv.isConnected && !force) return;
      const t = Math.floor(now() / TICK), st = bySym[pick];
      if (force || t !== lastTick) {
        lastTick = t;
        for (const r of rows) {
          const p = price(r.x.sym), c = change(r.x.sym), old = r.pr.textContent;
          r.pr.textContent = money(p); r.ch.textContent = pct(c); r.ch.className = c >= 0 ? "up" : "down";
          if (old && old !== r.pr.textContent) { r.pr.classList.remove("tickup", "tickdown"); void r.pr.offsetWidth; r.pr.classList.add(parseFloat(old) < p ? "tickup" : "tickdown"); }
          r.b.setAttribute("aria-pressed", r.x.sym === pick); spark(r.cv, r.x.sym);
        }
        const p = price(pick), c = change(pick, span);
        head.replaceChildren(h("span", { class: "stksym big", style: `--sc:${st.color}` }, h("i"), h("span", null, h("b", null, st.sym), h("small", null, st.name))),
          h("span", { class: "stkbig" }, h("b", null, money(p)), h("small", { class: c >= 0 ? "up" : "down" }, `${pct(c)} ${RANGES.find(r => r[1] === span)[0] === "1D" ? "today" : "in " + RANGES.find(r => r[1] === span)[0]}`)));
        about.textContent = st.about;
        rangeBtns.forEach((b, i) => b.setAttribute("aria-pressed", RANGES[i][1] === span));
        const have = held(pick), cost = S().cost[pick] || 0, val = have * p * (1 - FEE);
        pos.replaceChildren(have > 0
          ? h("span", null, plain("You own "), h("b", null, `${fmt(have)} ${pick}`), plain(", worth "), h("b", null, `${fmt(val)} David Dust`), " ", h("em", { class: val >= cost ? "up" : "down" }, `${val >= cost ? "+" : "−"}${fmt(Math.abs(val - cost))} (${pct(val / cost - 1)})`))
          : h("span", null, plain(`You don't own any ${pick} yet.`)));
        buyBtns.forEach(b => b.disabled = C.s.product < 1); sellBtns.forEach(b => b.disabled = !(have > 0));
        // your portfolio
        const v = total(), sp = spent(), owned = LIST.filter(x => held(x.sym) > 0);
        wallet.replaceChildren(h("span", { class: "coin" }, h("small", null, "David Dust"), h("b", null, fmt(Math.floor(C.s.product)))), h("span", { class: "coin" }, h("small", null, "In Stocks"), h("b", null, fmt(v))));
        port.replaceChildren(h("h3", null, "Your Portfolio"),
          h("div", { class: "stkstats" },
            h("span", null, h("small", null, "Worth"), h("b", null, fmt(v))),
            h("span", null, h("small", null, "Up or Down"), h("b", { class: v >= sp ? "up" : "down" }, owned.length ? `${v >= sp ? "+" : "−"}${fmt(Math.abs(v - sp))}` : "—")),
            h("span", null, h("small", null, "Made from Selling"), h("b", { class: S().made >= 0 ? "up" : "down" }, `${S().made >= 0 ? "+" : "−"}${fmt(Math.abs(S().made))}`))),
          owned.length ? h("div", { class: "stkholds" }, owned.map(x => { const w = worth(x.sym), c2 = S().cost[x.sym] || 0;
            return h("button", { type: "button", class: "stkhold", style: `--sc:${x.color}`, onclick: () => { pick = x.sym; paint(true); } }, h("span", { class: "stksym" }, h("i"), h("b", null, x.sym)), h("span", null, plain(`${fmt(held(x.sym))} shares`)), h("b", null, fmt(w)), h("em", { class: w >= c2 ? "up" : "down" }, pct(w / c2 - 1))); }))
            : h("p", { class: "stkempty" }, plain("Nothing yet. Pick a stock and buy some with David Dust.")));
      }
      const nk = Math.floor(now() / 30) + ":" + S().trades;   // the news and your trades don't need redrawing every tick
      if (force || nk !== key) {
        key = nk;
        const list = recentNews(8).slice(0, 7);
        news.replaceChildren(h("h3", null, "Dawn News"), list.length ? h("ul", null, list.map(n => h("li", { style: `--sc:${bySym[n.sym].color}` },
          h("span", { class: n.up ? "up" : "down" }, n.up ? "▲" : "▼"), h("span", null, h("b", null, headline(n)), h("small", null, plain(`${n.sym} · ${ago(n.t)}`)))))) : h("p", { class: "stkempty" }, plain("A quiet day on the Dawn Stock Exchange.")));
        const L = S().log.slice(0, 8);
        hist.replaceChildren(h("h3", null, "Your Trades"), L.length ? h("div", { class: "stklog" }, L.map(e => h("span", null,
          h("em", { class: e.side === "buy" ? "buy" : "sell" }, e.side === "buy" ? "Bought" : "Sold"), h("b", null, `${fmt(e.shares)} ${e.sym}`), h("span", null, plain(`at ${money(e.price)}`)), h("span", null, `${fmt(e.dust)} David Dust`), h("small", null, new Date(e.t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })))))
          : h("p", { class: "stkempty" }, plain("No trades yet.")));
      }
      chart(cv, pick, span, hover);
    }
    // the chart breathes and the prices tick while the screen is open
    let raf = 0; const loop = () => { if (!cv.isConnected) return; paint(); raf = requestAnimationFrame(loop); };
    setTimeout(() => { paint(true); raf = requestAnimationFrame(loop); }, 0);
    return [[top, body], () => {}];
  }

  function init(api) { host = api; C = api.C; syncClock(); setInterval(syncClock, 10 * 60 * 1000); }
  return { init, view, price, buy, sell, total, LIST, now, _offset: () => offset };
})();
