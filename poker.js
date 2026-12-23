/* DAWN POKER: No-Limit Texas Hold'em against other players, for David Dust.
   The Pi deals and checks every move (poker.py); this page shows the table and sends what you do.
   Only on computer browsers. You buy in with David Dust; when you stand up, what you have left comes back. */
"use strict";
const DawnPoker = (() => {
  let host = null, el = null, tableId = null, view = null, lobby = null, poll = 0, ticking = 0, fetchedAt = 0;
  let waitUntil = 0, buyFor = null, raiseTo = 0, sending = false, lastHand = 0, myTurnSeen = -1, seenCards = new Set(), lastResult = "";
  const SUIT = { s: "♠", h: "♥", d: "♦", c: "♣" }, RED = { h: 1, d: 1 };
  const RANK = r => r === "T" ? "10" : r;
  // the face cards are Dawns
  const FACES = { J: ["images/dawn-kid.jpg", "Kid Dawn"], Q: ["images/queen-mawn.jpg", "Queen Mawn"], K: ["images/dawn-dawnsenberg.jpg", "Dawnsenberg"], A: ["images/dawnos-face.jpg", "Dawnos"] };
  const PIPS = {
    2: [[50, 14], [50, 86]], 3: [[50, 14], [50, 50], [50, 86]], 4: [[28, 14], [72, 14], [28, 86], [72, 86]],
    5: [[28, 14], [72, 14], [50, 50], [28, 86], [72, 86]], 6: [[28, 14], [72, 14], [28, 50], [72, 50], [28, 86], [72, 86]],
    7: [[28, 14], [72, 14], [50, 32], [28, 50], [72, 50], [28, 86], [72, 86]], 8: [[28, 14], [72, 14], [50, 32], [28, 50], [72, 50], [50, 68], [28, 86], [72, 86]],
    9: [[28, 14], [72, 14], [28, 38], [72, 38], [50, 50], [28, 62], [72, 62], [28, 86], [72, 86]],
    10: [[28, 14], [72, 14], [50, 26], [28, 38], [72, 38], [28, 62], [72, 62], [50, 74], [28, 86], [72, 86]],
  };

  // ---------- small helpers ----------
  const h = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith("on")) e[k] = v; else if (k === "style") e.style.cssText = v; else e.setAttribute(k, v === true ? "" : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
    return e;
  };
  const fmt = n => host.fmt(n);
  const desktop = () => matchMedia("(pointer: fine)").matches && !/Mobi|Android|iPhone|iPad|iPod|Silk|Kindle/i.test(navigator.userAgent) && innerWidth >= 1000 && innerHeight >= 600;
  async function call(path, body) {
    const url = host.url + path + (body ? "" : (path.includes("?") ? "&" : "?") + "token=" + host.token());
    const r = await fetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: host.token(), ...body }) } : { cache: "no-store" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "The poker room can't be reached right now");
    return d;
  }

  // ---------- David Dust chips ----------
  // chip values in big blinds, each with its own colour; a pile of chips is broken down into them, biggest first
  const CHIPS = [[200, "galaxy"], [50, "onyx"], [10, "violet"], [2, "ember"], [1, "cream"]];
  function chip(kind) { return h("i", { class: "dchip " + kind }); }
  function pile(amount, bb, most = 12) {
    let left = Math.max(1, Math.round(amount / bb));
    const cols = [];
    for (const [v, kind] of CHIPS) {
      const n = Math.floor(left / v);
      if (n) { cols.push([kind, Math.min(n, 8)]); left -= n * v; }
      if (cols.length === 3) break;
    }
    if (!cols.length) cols.push(["cream", 1]);
    let room = most;
    return h("span", { class: "dpile" }, cols.map(([kind, n]) => {
      n = Math.max(1, Math.min(n, room)); room -= n;
      return h("span", { class: "dstack" }, Array.from({ length: n }, (_, k) => h("i", { class: "dchip " + kind, style: `--k:${k}` })));
    }));
  }

  // ---------- cards ----------
  function card(code, cls = "") {
    if (!code || code === "??") return h("div", { class: "pcard back " + cls }, h("div", { class: "pback" }, h("i", { class: "pmark" }), h("b", null, "DAWN")));
    const r = code[0], s = code[1], red = RED[s] ? " red" : "";
    const corner = flip => h("div", { class: "pcorner" + (flip ? " flip" : "") }, h("b", null, RANK(r)), h("i", null, SUIT[s]));
    let middle;
    if (FACES[r]) {
      middle = h("div", { class: "pface" + (r === "A" ? " ace" : "") }, h("img", { src: FACES[r][0], alt: "", draggable: "false" }), h("span", { class: "psuit" }, SUIT[s]));
    } else {
      middle = h("div", { class: "ppips" }, PIPS[r === "T" ? 10 : +r].map(([x, y]) => h("i", { class: y > 55 ? "flip" : null, style: `left:${x}%;top:${y}%` }, SUIT[s])));
    }
    return h("div", { class: "pcard face" + red + " " + cls, title: `${RANK(r)} of ${{ s: "Spades", h: "Hearts", d: "Diamonds", c: "Clubs" }[s]}` }, corner(false), middle, corner(true));
  }
  // cards slide in the first time they show up (not every time the table redraws)
  function dealt(e, key) {
    if (!seenCards.has(key)) { e.classList.add("deal"); seenCards.add(key); }
    return e;
  }

  // ---------- opening and closing ----------
  function button() {
    const b = document.getElementById("pokerBtn");
    if (b) b.hidden = !(desktop() && host.ready());
  }
  function openRoom() {
    if (!desktop()) return host.say("Dawn Poker is only on computer browsers");
    if (!host.token() || !host.name()) return host.say("Pick a leaderboard name first, then you can play Dawn Poker");
    if (!el) build();
    el.hidden = false;
    document.body.classList.add("pokeropen");
    showLobby();
  }
  async function closeRoom() {
    if (view && view.me != null) {
      if (!confirm("Leave the table? You'll fold if you're in a hand, and the chips you have left go back to your David Dust.")) return;
      await leave();
    }
    stop();
    el.hidden = true;
    document.body.classList.remove("pokeropen");
    tableId = null; view = null;
  }
  function stop() { clearTimeout(poll); clearInterval(ticking); poll = 0; }

  function build() {
    el = h("div", { id: "poker", class: "pkr", hidden: true, role: "dialog", "aria-label": "Dawn Poker" },
      h("div", { class: "pkrtop" },
        h("h2", null, h("i", { class: "pmark" }), "Dawn Poker"),
        h("span", { class: "pkrdust", id: "pkrDust" }),
        h("button", { class: "pkrclose", type: "button", onclick: closeRoom }, "Close")),
      h("div", { class: "pkrbody", id: "pkrBody" }));
    document.body.append(el);
    addEventListener("keydown", e => { if (!el.hidden && e.key === "Escape") closeRoom(); });
  }
  function drawDust() { const d = document.getElementById("pkrDust"); if (d) d.replaceChildren(h("i", { class: "coinicon dustc" }), h("b", null, fmt(Math.floor(host.dust()))), " David Dust"); }

  // ---------- the lobby ----------
  async function showLobby() {
    stop(); tableId = null; view = null; buyFor = null;
    const body = document.getElementById("pkrBody");
    drawDust();
    try { lobby = await call("/poker/lobby"); } catch (e) { body.replaceChildren(h("p", { class: "pkrmsg" }, e.message)); poll = setTimeout(showLobby, 5000); return; }
    if (lobby.bank > 0) await claim();
    if (lobby.seatedAt) return showTable(lobby.seatedAt);   // you're still sitting at a table (you came back after leaving the page)
    body.replaceChildren(
      h("p", { class: "pkrintro" }, "No-Limit Texas Hold'em against other players, for David Dust. Pick a table, take a seat, and buy in. When you stand up, the chips you have left go back to your David Dust."),
      h("div", { class: "pkrtables" }, lobby.tables.map(t => h("button", { class: "pkrtable", type: "button", onclick: () => showTable(t.id) },
        h("b", null, t.name),
        h("span", null, `Blinds ${fmt(t.sb)} / ${fmt(t.bb)}`),
        h("span", null, `Buy in ${fmt(t.minBuy)} to ${fmt(t.maxBuy)}`),
        h("span", { class: "pkrseats" }, `${t.players.length} of ${t.seats} seats taken`),
        h("small", null, t.players.length ? t.players.join(", ") : "Nobody's playing yet")))));
    poll = setTimeout(showLobby, 4000);
  }

  // ---------- a table ----------
  async function showTable(id) {
    stop(); tableId = id; view = null; buyFor = null; seenCards = new Set();
    await refresh();
    clearInterval(ticking); ticking = setInterval(clock, 200);
  }
  async function refresh() {
    clearTimeout(poll);
    if (!tableId) return;
    try {
      const v = await call(`/poker/state?table=${tableId}`);
      const changed = !view || v.version !== view.version;
      view = v; fetchedAt = Date.now();
      if (changed) draw(); else clock();   // (only redraw when something happened, so the raise slider isn't reset under you)
    } catch (e) { host.say(e.message); }
    if (tableId) poll = setTimeout(refresh, 700);
  }
  function seatSpot(i) {   // where each seat sits round the table, turned so you're at the bottom
    const me = view.me ?? 0, k = (i - me + 6) % 6;
    return ["s0", "s1", "s2", "s3", "s4", "s5"][k];
  }
  function draw() {
    const v = view, body = document.getElementById("pkrBody");
    drawDust();
    if (v.hand !== lastHand) { lastHand = v.hand; seenCards = new Set(); }
    const felt = h("div", { class: "pkrfelt" },
      h("div", { class: "pkrlogo" }, h("i", { class: "pmark" }), v.name),
      h("div", { class: "pkrpot" }, v.pot ? [pile(v.pot, v.bb, 18), h("span", null, `Pot ${fmt(v.pot)}`)] : ""),
      h("div", { class: "pkrboard" }, [0, 1, 2, 3, 4].map(k => v.board[k] ? dealt(card(v.board[k], "big"), `b${v.hand}:${k}:${v.board[k]}`) : h("div", { class: "pcard slot big" }))),
      results(v));
    v.seats.forEach((s, i) => felt.append(seat(s, i)));
    const table = h("div", { class: "pkrtablewrap" }, h("div", { class: "pkrrail" }, felt));
    body.replaceChildren(
      h("div", { class: "pkrinfo" },
        h("button", { class: "small", type: "button", onclick: async () => { if (v.me != null) { if (!confirm("Stand up? You'll fold if you're in a hand, and the chips you have left go back to your David Dust.")) return; await leave(); } showLobby(); } }, v.me != null ? "Stand Up" : "Back to Tables"),
        h("span", null, `${v.name} · Blinds ${fmt(v.sb)} / ${fmt(v.bb)} · Hand #${v.hand}`),
        v.me != null ? h("button", { class: "small", type: "button", onclick: () => send(v.seats[v.me].out ? "back" : "sitout") }, v.seats[v.me].out ? "I'm Back" : "Sit Out Next Hand") : ""),
      h("div", { class: "pkrmain" }, table, h("div", { class: "pkrlog" }, h("b", null, "Table"), v.log.slice().reverse().map(l => h("span", null, l)))),
      controls(v),
      buyFor != null ? buyPanel(v) : "");
    // your turn: a sound, once
    if (v.me != null && v.toAct === v.me && myTurnSeen !== v.version) { myTurnSeen = v.version; host.sfx("notice"); }
    const res = JSON.stringify(v.results);
    if (v.results.length && res !== lastResult) { lastResult = res; if (v.results.some(r => r.seat === v.me)) host.sfx("slot"); }
    clock();
  }
  function seat(s, i) {
    const v = view, spot = seatSpot(i);
    if (!s) {
      return h("div", { class: `pkrseat ${spot} empty` }, v.me == null
        ? h("button", { class: "pkrsit", type: "button", onclick: () => { buyFor = i; draw(); } }, "Sit Here") : h("span", null, "Empty"));
    }
    const turn = v.toAct === i, mine = i === v.me;
    const cards = h("div", { class: "pkrcards" + (mine ? " mine" : "") }, s.cards.map((c, k) => dealt(card(c, mine ? "mid" : "small"), `h${v.hand}:${i}:${k}:${c}`)));
    return h("div", { class: `pkrseat ${spot}${turn ? " turn" : ""}${s.folded ? " folded" : ""}${mine ? " me" : ""}${s.out && !s.inHand ? " away" : ""}` },
      cards,
      h("div", { class: "pkrplate" },
        h("div", { class: "pkrring", "data-seat": i }),
        h("b", null, s.name),
        h("span", { class: "pkrstack" }, chip("ember"), s.allin ? "All In" : fmt(s.stack)),
        h("small", null, s.out && !s.inHand ? "Sitting Out" : s.leaving ? "Leaving" : s.last || "")),
      s.bet ? h("div", { class: "pkrbet" }, pile(s.bet, v.bb, 8), h("span", null, fmt(s.bet))) : "",
      v.button === i ? h("div", { class: "pkrdealer" }, "D") : "");
  }
  function results(v) {
    if (!v.results.length) return "";
    return h("div", { class: "pkrresult" }, v.results.map(r => h("div", null, h("b", null, r.name), ` wins ${fmt(r.amount)}`, r.hand ? ` with ${r.hand}` : "")));
  }
  function controls(v) {
    if (v.me == null) return h("div", { class: "pkrbar" }, h("span", { class: "pkrhint" }, "Pick an empty seat to sit down"));
    const o = v.options;
    if (!o || v.toAct !== v.me) {
      const s = v.seats[v.me];
      return h("div", { class: "pkrbar" }, h("span", { class: "pkrhint" },
        v.phase === "waiting" ? "Waiting for the next hand…" : s.folded || !s.inHand ? "Waiting for the next hand…" : v.toAct != null ? `Waiting for ${v.seats[v.toAct].name}…` : ""));
    }
    if (raiseTo < o.minTo || raiseTo > o.maxTo) raiseTo = o.minTo;
    const amt = h("b", { class: "pkramt" }, fmt(raiseTo));
    const slider = h("input", { type: "range", min: 0, max: 1000, value: o.maxTo > o.minTo ? Math.round((raiseTo - o.minTo) / (o.maxTo - o.minTo) * 1000) : 1000, "aria-label": "Raise amount",
      oninput: e => { raiseTo = Math.round(o.minTo + (o.maxTo - o.minTo) * (e.target.value / 1000) ** 2); set(); } });
    const go = h("button", { class: "main pkrraise", type: "button", onclick: () => send(raiseTo >= o.maxTo ? "allin" : "raise", raiseTo) });
    const set = () => { amt.textContent = fmt(raiseTo); go.textContent = raiseTo >= o.maxTo ? `All In ${fmt(o.maxTo)}` : o.betting ? `Bet ${fmt(raiseTo)}` : `Raise to ${fmt(raiseTo)}`; slider.value = o.maxTo > o.minTo ? Math.round(Math.sqrt((raiseTo - o.minTo) / (o.maxTo - o.minTo)) * 1000) : 1000; };
    const pot = v.pot + (o.toCall || 0);
    const preset = (label, to) => h("button", { class: "small", type: "button", onclick: () => { raiseTo = Math.max(o.minTo, Math.min(o.maxTo, Math.round(to))); set(); } }, label);
    set();
    return h("div", { class: "pkrbar turnbar" },
      h("button", { class: "pkrfold", type: "button", onclick: () => send("fold") }, "Fold"),
      o.canCheck ? h("button", { class: "pkrcall", type: "button", onclick: () => send("check") }, "Check")
        : h("button", { class: "pkrcall", type: "button", onclick: () => send("call") }, o.toCall >= v.seats[v.me].stack ? `Call All In ${fmt(o.toCall)}` : `Call ${fmt(o.toCall)}`),
      o.canRaise ? h("div", { class: "pkrraisebox" },
        h("div", { class: "pkrpresets" }, preset("Min", o.minTo), preset("½ Pot", (v.seats[v.me].bet + o.toCall) + pot / 2), preset("Pot", (v.seats[v.me].bet + o.toCall) + pot), preset("All In", o.maxTo)),
        h("div", { class: "pkrslide" }, slider, amt), go) : "");
  }
  // the turn timer: a ring around whoever's turn it is
  function clock() {
    if (!view || view.toAct == null) return;
    const left = Math.max(0, view.timeLeft - (Date.now() - fetchedAt) / 1000), k = left / view.turnTime;
    const ring = el.querySelector(`.pkrring[data-seat="${view.toAct}"]`);
    if (ring) ring.style.setProperty("--k", k.toFixed(3));
  }

  // ---------- sitting down and standing up ----------
  function buyPanel(v) {
    const most = Math.min(v.maxBuy, Math.floor(host.dust()));
    if (most < v.minBuy) {
      return h("div", { class: "pkrbuy" }, h("div", { class: "pkrbuybox" }, h("h3", null, "Buy In"),
        h("p", null, `You need at least ${fmt(v.minBuy)} David Dust to sit at this table. You have ${fmt(Math.floor(host.dust()))}.`),
        h("div", { class: "row" }, h("button", { class: "main", type: "button", onclick: () => { buyFor = null; draw(); } }, "Okay"))));
    }
    let amount = Math.min(most, Math.max(v.minBuy, 100 * v.bb));
    const shown = h("b", null, fmt(amount));
    const slider = h("input", { type: "range", min: v.minBuy, max: most, step: v.bb, value: amount, "aria-label": "Buy-in", oninput: e => { amount = Math.min(most, +e.target.value); shown.textContent = fmt(amount); } });
    return h("div", { class: "pkrbuy" }, h("div", { class: "pkrbuybox" },
      h("h3", null, `Buy In at ${v.name}`),
      h("p", null, `Take ${fmt(v.minBuy)} to ${fmt(v.maxBuy)} David Dust to the table. Whatever you have left when you stand up comes back.`),
      h("div", { class: "pkrslide" }, slider, shown),
      h("div", { class: "row" },
        h("button", { type: "button", onclick: () => { buyFor = null; draw(); } }, "Cancel"),
        h("button", { class: "main", type: "button", onclick: () => join(buyFor, amount) }, "Sit Down"))));
  }
  async function join(seatNo, amount) {
    if (sending) return;
    amount = Math.floor(amount);
    if (!host.take(amount)) return host.say("You don't have that much David Dust");
    sending = true;
    try {
      await call("/poker/join", { table: tableId, seat: seatNo, buyin: amount });
      buyFor = null;
      host.say(`You sat down with ${fmt(amount)} David Dust`);
    } catch (e) {
      host.give(amount);   // it didn't work: the David Dust goes straight back
      host.say(e.message);
    }
    sending = false;
    refresh();
  }
  async function leave() {
    try { await call("/poker/leave", {}); } catch (e) { host.say(e.message); }
    // if you left in the middle of a hand, your chips come back when the hand is over: keep checking for a while
    waitUntil = Date.now() + 15 * 60 * 1000;
    await claim();
  }
  // anything waiting in your poker bank comes back into your David Dust
  async function claim() {
    try {
      const d = await call("/poker/claim", {});
      if (d.amount > 0 && !(view && view.me != null)) waitUntil = 0;   // got it (and you're not sitting anywhere): stop checking
      if (d.amount > 0) { host.give(d.amount); host.say(`${fmt(d.amount)} David Dust came back from Dawn Poker`); drawDust(); }
    } catch { /* the room can't be reached: it stays in the bank for next time */ }
  }
  async function send(action, amount = 0) {
    if (sending) return;
    sending = true;
    try { await call("/poker/act", { action, amount }); } catch (e) { host.say(e.message); }
    sending = false;
    refresh();
  }

  // ---------- starting up ----------
  function init(api) {
    host = api;
    const b = document.getElementById("pokerBtn");
    if (b) b.onclick = openRoom;
    button();
    addEventListener("resize", button);
    setInterval(button, 3000);
    if (host.token() && host.name()) setTimeout(claim, 3000);   // anything left over from last time (or a server restart)
    setInterval(() => { if (waitUntil > Date.now()) claim(); }, 5000);
  }
  return { init, card };
})();
