/* DAWN POKER: No-Limit Texas Hold'em against other players, for David Dust.
   The Pi deals and checks every move (poker.py); this page shows the table and sends what you do.
   Only on computer browsers. You buy in with David Dust; when you stand up, what you have left comes back. */
"use strict";
const DawnPoker = (() => {
  let host = null, el = null, tableId = null, view = null, lobby = null, poll = 0, ticking = 0, fetchedAt = 0;
  let waitUntil = 0, buyFor = null, raiseTo = 0, sending = false, lastHand = 0, myTurnSeen = -1, seenCards = new Map(), lastResult = "", startOf = { hand: -1 }, lastDust = null, pendingMove = false;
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
  Core.pokerHere = () => true;   // (Dawn Poker and Dawn Jack work everywhere now: computers, phones, tablets and Quest)
  const phone = () => matchMedia("(max-width: 760px)").matches;   // (phones get their own table layout, and no 3D view)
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
  // ---------- Casino challenges (arcade.js): hands you played and won, blackjacks, hosting with your felt ----------
  const counted = new Set(); let hostedFelt = false;
  function countHand(v) {
    if (v.me == null) return;
    const mine = v.seats[v.me];
    if (!hostedFelt && v.host === v.me && mine && mine.felt !== "felt-classic" && v.felt === mine.felt && v.seats.filter(Boolean).length > 1) { hostedFelt = true; host.stat?.("host_felt"); }
    if (!v.results?.length) return;
    const k = `${v.id}:${v.hand}`; if (counted.has(k)) return;
    const r = v.results.find(x => x.seat === v.me);
    if (v.game === "blackjack") { if (!r) return; counted.add(k); host.stat?.("bj_rounds"); if (r.amount > 0) host.stat?.("bj_wins"); if (/^Blackjack/.test(mine?.result || "")) host.stat?.("bj_blackjacks"); Core.evStat("poker"); return; }
    if (!(mine?.cards?.length) && !r) return;
    counted.add(k); host.stat?.("pk_hands"); if (r) host.stat?.("pk_wins"); Core.evStat("poker");   // (a hand you played: the New Dawnyears challenge too)
  }
  // ---------- table looks (tablelooks.js): your card deck, and the host's table felt ----------
  const TL = TableLooks;
  const myLook = () => host.tableLook?.() || { deck: "deck-classic", felt: "felt-classic" };
  const hostDeck = v => v.host != null && v.seats[v.host] ? v.seats[v.host].deck : myLook().deck;
  function dressTable(felt, v) {
    const id = v.felt || "felt-classic";
    felt.classList.add("dressed"); TL.dressFelt(felt, id);
    const rail = TL.dressFelt(h("div", { class: "pkrrail dressed" }, felt), id);
    return h("div", { class: "pkrtablewrap" }, rail);
  }
  // when you change your deck or felt in the Locker while you're sitting down, the table hears about it
  let lookSent = "";
  function sendLook() {
    const L = myLook(), k = L.deck + "|" + L.felt;
    if (!view || view.me == null || k === lookSent) return;
    lookSent = k; call("/poker/look", { look: L }).catch(() => { lookSent = ""; });
  }
  // cards slide in the first time they show up (not every time the table redraws)
  function dealt(e, key) {
    const cut = key.lastIndexOf(":"), spot = key.slice(0, cut), code = key.slice(cut + 1), was = seenCards.get(spot);
    if (was == null) e.classList.add("dealnew");                  // new card: flies out of the deck
    else if (was !== code) e.classList.add("flipnew");            // a hidden card turned over at showdown
    seenCards.set(spot, code);
    return e;
  }

  // ---------- opening and closing ----------
  // ---------- AR poker on a Quest 3 (ar-poker.js): loaded only on headsets that can do mixed reality ----------
  const headset = () => /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
  let AR = null, inAR = false;
  const arCheck = (async () => {
    try {
      if (!navigator.xr || !(await navigator.xr.isSessionSupported("immersive-ar"))) return false;
      const v = (document.querySelector('script[src*="poker.js"]')?.src.split("?")[1]) || "";
      AR = await import("./ar-poker.js" + (v ? "?" + v : ""));
      button(); if (el && !el.hidden) (tableId ? draw() : showLobby());
      return true;
    } catch (e) { console.warn("AR poker unavailable", e); return false; }
  })();
  // ---------- voice chat at the AR and mixed tables (poker-voice.js): it keeps going in and out of AR ----------
  let voice = null;
  const getVoice = () => voice || (voice = window.__dawnVoice = window.DawnVoice?.create({ call, onChange: () => drawVoice() }) || null);
  const tableGame = id => (view?.id === id && view.game) || lobby?.tables?.find(t => t.id === id)?.game || "poker";
  function stopVoice() { if (voice?.on()) voice.stop(); }
  function drawVoice() {
    const box = document.getElementById("pkrVoice"); if (!box) return;
    const v = getVoice();
    if (!v) { box.replaceChildren(); return; }
    if (!v.on()) { box.replaceChildren(h("button", { class: "small pkrvoicebtn", type: "button", onclick: async () => { try { await v.start(); host.say("You joined the voice chat"); } catch (e) { host.say(e.message); } } }, "Join Voice Chat")); return; }
    const n = v.inVoice().size;
    box.replaceChildren(
      h("span", { class: "pkrvoicen" + (v.muted() ? " muted" : "") }, `${v.muted() ? "Muted" : "Voice On"} · ${n} in the chat`),
      h("button", { class: "small", type: "button", onclick: () => v.setMuted(!v.muted()) }, v.muted() ? "Unmute" : "Mute"),
      h("button", { class: "small", type: "button", onclick: () => v.stop() }, "Leave Voice"));
  }

  // ---------- a mixed table, on a computer: a 3D view of the table, to watch the AR players move ----------
  let arMod = null, watcher = null, watchFor = null, watchMode = "", stillAt = 0;
  const watchEl = h("div", { class: "pkrwatch3d", "aria-label": "3D view of the table" });
  // the cigar and the Dawn Brew at your seat: AR players pick them up; on a computer you press a button, and your
  // avatar smokes or drinks for the AR players (and in the 3D view)
  let propAct = null, propBusy = 0;
  function useProp(kind) {
    if (Date.now() < propBusy) return;
    propBusy = Date.now() + 3600; propAct = [kind, ((propAct && propAct[1]) || 0) + 1];
    stillAt = 0;   // (sent with your next still pose, right away)
    if (!watcher) { if (kind === "drink") { host.sfx("pssh"); setTimeout(() => host.sfx("sip"), 1300); setTimeout(() => host.sfx("sip"), 1800); } else setTimeout(() => host.sfx("puff"), 2500); }
    const plate = document.querySelector(`.pkrseat[data-i="${view?.me}"] .pkrplate`);
    if (plate) { const f = h("span", { class: "pkrpropfx " + kind }, kind === "drink" ? "🍺" : "🚬"); plate.append(f); setTimeout(() => f.remove(), 3200); }
    document.querySelectorAll(".pkrpropbtn").forEach(b => { b.disabled = true; setTimeout(() => { b.disabled = false; }, 3600); });
  }
  const propButtons = v => v.mixed && v.me != null && !inAR ? h("span", { class: "pkrprops" },
    h("button", { class: "small pkrpropbtn", type: "button", disabled: Date.now() < propBusy, onclick: () => useProp("smoke") }, "Smoke a Cigar"),
    h("button", { class: "small pkrpropbtn", type: "button", disabled: Date.now() < propBusy, onclick: () => useProp("drink") }, "Drink a Dawn Brew")) : "";
  let watchOn = true; try { watchOn = localStorage.getItem("dawn-pkr-watch") !== "off"; } catch { /* private */ }
  const loadAR = () => {
    const v = (document.querySelector('script[src*="poker.js"]')?.src.split("?")[1]) || "";
    return arMod || (arMod = import("./ar-poker.js" + (v ? "?" + v : "")).catch(e => { arMod = null; throw e; }));
  };
  // the live 3D table, or the flat table (for slower computers): your choice is kept
  function watchPanel() {   // the flat table: the 3D table in a pane beside it, to watch the AR players (like before)
    return h("div", { class: "pkrwatch" }, h("div", { class: "pkrwatchbar" }, h("b", null, "3D Table")), watchEl,
      h("small", { class: "pkrwatchtip" }, "Watch the AR players live. Drag to look around, scroll to zoom, double-click for your seat."));
  }
  const viewSwitch = v => v.mixed && !inAR && !phone() && !watchBroken ? h("button", { class: "small", type: "button", onclick: () => { watchOn = !watchOn; try { localStorage.setItem("dawn-pkr-watch", watchOn ? "on" : "off"); } catch { /* private */ } draw(); } }, watchOn ? "Flat Table" : "3D Table") : "";
  /* THE LIVE TABLE: at a table where people can play in AR, players on a computer play right at the 3D table, so they see the
     AR players' heads, hands, cards and chips move live (no separate pane). The cards, pot and seats sit over it. */
  let watchBroken = false;
  const live3d = v => !!v && !!v.mixed && !inAR && !phone() && watchOn && !watchBroken;
  const paneOn = v => !!v && !!v.mixed && !inAR && !phone() && !watchOn && !watchBroken;   // (the flat table, with the 3D pane beside it)
  function stage(v) {
    const me = v.me != null ? v.seats[v.me] : null, bj = v.game === "blackjack";
    const top = bj
      ? (v.phase === "betting" ? h("div", { class: "stgpill bet" }, "Place Your Bets", h("small", { id: "bjClock" }, "")) : v.phase === "dealer" ? h("div", { class: "stgpill" }, "David's Turn")
        : v.phase === "waiting" ? h("div", { class: "stgpill" }, "Waiting for players") : v.dealer.length ? h("div", { class: "stgpill" }, `David ${v.dealer.includes("??") ? "shows" : "has"} ${v.dealerTotal}`) : "")
      : h("div", { class: "stgpill" }, v.pot ? `Pot ${fmt(v.pot)}` : `Hand #${v.hand}`, v.toAct != null && v.seats[v.toAct] ? h("small", null, v.toAct === v.me ? "Your turn" : `${v.seats[v.toAct].name}'s turn`) : "");
    const mine = me && me.cards?.length ? TL.dressCard(h("div", { class: "stghand" }, h("small", null, "Your Hand"),
      h("div", { class: "stgcards" }, me.cards.map(c => card(c, "mid"))),
      h("b", null, bj ? (me.total ? `${me.total}${me.total > 21 ? " · Bust" : ""}` : "") : myHand([...me.cards, ...v.board]))), me.deck) : "";
    const open = v.me == null ? h("div", { class: "stgseats" }, h("small", null, "Take a Seat"),
      ...v.seats.map((st, i) => !st && !(bj && i === 3) ? h("button", { class: "pkrsit", type: "button", onclick: () => { buyFor = i; draw(); } }, `Seat ${i + 1}`) : "")) : "";
    const ar = v.seats.filter(Boolean).filter(x => x.ar).length;
    return h("div", { class: "pkrstage" }, watchEl,
      h("div", { class: "stgtop" }, top, ar ? h("span", { class: "stgar" }, h("i"), `${ar} playing in AR`) : ""),
      bj ? "" : results(v), mine, open,
      h("small", { class: "stgtip" }, "Drag to look around · scroll to zoom · double-click to look at the table"));
  }
  function stopWatch() { const w = watcher; watcher = null; watchFor = null; watchMode = ""; try { w?.end(); } catch { /* already gone */ } watchEl.replaceChildren(); }
  async function startWatch(id, mode = "seat") {
    if ((watchFor === id && watchMode === mode) || inAR) return;
    stopWatch(); watchFor = id; watchMode = mode;
    try {
      const m = await loadAR();
      if (watchFor !== id) return;
      const w = await m.start({ view: watchEl, tableId: id, game: tableGame(id), call, fmt: n => host.fmt(n), say: t => host.say(t), sfx: (n, x) => { if (["bonk", "puff", "sip", "pssh"].includes(n)) host.sfx(n, x); }, dust: () => host.dust(), take: () => false, give: () => {},
        myDawn: () => host.dawnPic?.(), myHand: () => host.handLook?.() || {}, tableLooks: TL, tableLook: myLook, orbit: mode === "orbit", act: () => propAct, voice: getVoice(), onEnd: () => setTimeout(() => { if (watcher === w) watcher = null; }) });   // (later: it can end before w is set)
      if (watchFor !== id) { w.end(); return; }
      watcher = w; window.__dawnWatch = w;
    } catch (e) { console.warn("3D view unavailable", e); watchFor = null; watchBroken = true; if (view) draw(); }
  }
  function startAR(id) {
    if (!AR || inAR) return;
    stopWatch(); stop(); inAR = true; tableId = id;
    AR.start({
      tableId: id, game: tableGame(id), call, fmt: n => host.fmt(n), say: t => host.say(t), sfx: (n, a) => host.sfx(n, a),
      dust: () => host.dust(), take: n => host.take(n), give: n => host.give(n), myDawn: () => host.dawnPic?.(), myHand: () => host.handLook?.() || {}, tableLooks: TL, tableLook: myLook,
      voice: getVoice(),
      leave: async () => { await leave(); },
      onEnd: () => { inAR = false; if (el && !el.hidden) showTable(id); },
    }).then(r => { window.__dawnAR = r; }).catch(e => { inAR = false; host.say(e.message || "AR couldn't start"); showTable(id); });
  }
  function button() {
    const b = document.getElementById("pokerBtn");
    if (b) b.hidden = !host.ready();
  }
  function openRoom(lobbyToo = true) {
    if (!host.token() || !host.name()) { host.say("Pick a name in Settings first, then you can play Dawn Poker"); return false; }
    if (!el) build();
    el.hidden = false;
    document.body.classList.add("pokeropen");
    if (lobbyToo) showLobby();
    return true;
  }
  async function closeRoom() {
    if (view && view.me != null) {
      if (!confirm("Leave the table? You'll fold if you're in a hand, and the chips you have left go back to your David Dust.")) return;
      await leave();
    }
    stop(); stopWatch(); stopVoice();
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
        h("button", { class: "pkrhelpbtn", type: "button", onclick: () => guide(true) }, "How to Play"),
        h("button", { class: "pkrclose", type: "button", onclick: closeRoom }, "Close")),
      h("div", { class: "pkrbody", id: "pkrBody" }));
    document.body.append(el);
    addEventListener("keydown", e => { if (el.hidden || e.key !== "Escape") return; if (document.getElementById("pkrGuide")) guide(false); else closeRoom(); });
  }
  function drawDust() {
    const d = document.getElementById("pkrDust");
    if (!d) return;
    const now = Math.floor(host.dust());
    d.replaceChildren(h("i", { class: "coinicon dustc" }), h("b", null, fmt(now)), h("span", { class: "pkrdustword" }, " David Dust"));
    if (lastDust != null && pendingMove && now !== lastDust) {   // David Dust going to or coming back from the table
      d.animate([{ scale: 1, color: "" }, { scale: 1.12, color: now > lastDust ? "#7dffa8" : "#ff8a7a", offset: .3 }, { scale: 1, color: "" }], { duration: 900, easing: "ease-out" });
      const r = d.getBoundingClientRect();
      floatText([r.left + r.width / 2, r.bottom + 6], (now > lastDust ? "+" : "−") + fmt(Math.abs(now - lastDust)), now > lastDust ? "gain" : "loss");
    }
    lastDust = now; pendingMove = false;
  }

  // ---------- what you've got: your best hand right now, shown by your cards ----------
  const RV = "23456789TJQKA", RN = { 2: "Two", 3: "Three", 4: "Four", 5: "Five", 6: "Six", 7: "Seven", 8: "Eight", 9: "Nine", T: "Ten", J: "Jack", Q: "Queen", K: "King", A: "Ace" };
  const many = r => r === "6" ? "Sixes" : RN[r] + "s";
  function straightTop(ranks) {   // highest card of a straight in these ranks, or null (ace can be low)
    const has = new Set(ranks.map(r => RV.indexOf(r)));
    if (has.has(12)) has.add(-1);
    for (let top = 12; top >= 3; top--) if ([0, 1, 2, 3, 4].every(k => has.has(top - k))) return RV[top];
    return null;
  }
  function myHand(cards) {
    cards = cards.filter(c => c && c !== "??");
    if (cards.length < 2) return "";
    const ranks = cards.map(c => c[0]), bySuit = {}, count = {};
    cards.forEach(c => { (bySuit[c[1]] = bySuit[c[1]] || []).push(c[0]); count[c[0]] = (count[c[0]] || 0) + 1; });
    const order = Object.keys(count).sort((a, b) => count[b] - count[a] || RV.indexOf(b) - RV.indexOf(a));
    const flush = Object.values(bySuit).find(x => x.length >= 5);
    if (flush) { const t = straightTop(flush); if (t) return t === "A" ? "Royal Flush" : `Straight Flush, ${RN[t]} High`; }
    const quads = order.find(r => count[r] === 4);
    if (quads) return `Four ${many(quads)}`;
    const trips = order.filter(r => count[r] === 3), pairs = order.filter(r => count[r] === 2);
    if (trips.length && (trips.length > 1 || pairs.length)) return `Full House, ${many(trips[0])} Full of ${many(trips[1] || pairs[0])}`;
    if (flush) return `Flush, ${RN[flush.sort((a, b) => RV.indexOf(b) - RV.indexOf(a))[0]]} High`;
    const st = straightTop(ranks);
    if (st) return `Straight, ${RN[st]} High`;
    if (trips.length) return `Three ${many(trips[0])}`;
    if (pairs.length > 1) return `Two Pair, ${many(pairs[0])} and ${many(pairs[1])}`;
    if (pairs.length) return `Pair of ${many(pairs[0])}`;
    return `${RN[order[0]]} High`;
  }
  // a colour for each player's badge, from their name
  const hue = name => [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
  function actionKind(t) {
    t = (t || "").toLowerCase();
    return t.startsWith("fold") ? "fold" : t.startsWith("check") ? "check" : t.startsWith("call") ? "call" : t.startsWith("all") ? "allin"
      : t.startsWith("raise") || t.startsWith("bet") ? "raise" : t.includes("blind") ? "blind" : t.startsWith("win") ? "win" : "";
  }

  // ---------- animations: cards dealt from the deck, David Dust chips moving round the table ----------
  const mid = r => [r.left + r.width / 2, r.top + r.height / 2];
  const ease = "cubic-bezier(.22,.8,.25,1)";
  function snap() {   // where things were before the redraw, so they can fly to where they're going
    const b = document.getElementById("pkrBody"), out = { seats: {}, pot: null };
    if (!b) return out;
    b.querySelectorAll(".pkrseat[data-i]").forEach(e => {
      const bet = e.querySelector(".pkrbet .dpile");
      out.seats[+e.dataset.i] = { bet: bet && [bet.cloneNode(true), mid(bet.getBoundingClientRect())],
        cards: [...e.querySelectorAll(".pkrcards .pcard")].map(c => [c.cloneNode(true), mid(c.getBoundingClientRect())]) };
    });
    const pot = b.querySelector(".pkrpot .dpile");
    if (pot) out.pot = [pot.cloneNode(true), mid(pot.getBoundingClientRect())];
    return out;
  }
  // a copy that flies from one spot to another, then goes away
  function ghost(node, from, to, { delay = 0, dur = 560, scale = 1, fade = false, spin = 0, arc = 0 } = {}) {
    const g = node.cloneNode(true);
    g.classList.remove("dealnew", "flipnew");
    g.classList.add("pkrghost");
    g.style.left = from[0] + "px"; g.style.top = from[1] + "px";
    el.append(g);
    const dx = to[0] - from[0], dy = to[1] - from[1];
    const a = g.animate([
      { translate: "0 0", scale: 1, rotate: "0deg", opacity: 1 },
      { translate: `${dx * .5}px ${dy * .5 - arc}px`, scale: (1 + scale) / 2 + (arc ? .12 : 0), opacity: 1, offset: .5 },
      { translate: `${dx}px ${dy}px`, scale, rotate: spin + "deg", opacity: fade ? 0 : 1 }],
      { duration: dur, delay, easing: ease, fill: "both" });
    a.onfinish = () => g.remove();
    setTimeout(() => g.remove(), dur + delay + 500);
  }
  // "+5.00B" / "-2.00B" rising off a seat
  function floatText(at, text, cls, delay = 0) {
    const t = h("div", { class: "pkrfloat " + cls, style: `left:${at[0]}px;top:${at[1]}px;animation-delay:${delay}ms` }, text);
    el.append(t);
    setTimeout(() => t.remove(), 2600 + delay);
  }
  // a little burst of chips, for a win
  function burst(at, delay) {
    for (let k = 0; k < 10; k++) {
      const c = h("i", { class: "dchip pkrghost " + CHIPS[k % CHIPS.length][1], style: `left:${at[0]}px;top:${at[1]}px` });
      el.append(c);
      const ang = (k / 10) * Math.PI * 2 + Math.random() * .5, r = 50 + Math.random() * 40;
      const a = c.animate([{ translate: "0 0", opacity: 0, scale: .4 }, { opacity: 1, offset: .2 },
        { translate: `${Math.cos(ang) * r}px ${Math.sin(ang) * r - 30}px`, opacity: 0, scale: 1, rotate: (Math.random() * 360 - 180) + "deg" }],
        { duration: 900, delay, easing: "cubic-bezier(.1,.7,.3,1)", fill: "both" });
      a.onfinish = () => c.remove();
    }
  }
  function animate(o, before, v) {
    const b = document.getElementById("pkrBody"), felt = b && b.querySelector(".pkrfelt");
    if (!felt) return;
    const fr = felt.getBoundingClientRect(), deck = [fr.left + fr.width / 2, fr.top + fr.height * .2];
    const seatEl = i => b.querySelector(`.pkrseat[data-i="${i}"]`);
    // new cards fly out of the deck one after another; board cards turn over as they land
    let n = 0;
    b.querySelectorAll(".pcard.dealnew").forEach(c => {
      c.classList.remove("dealnew");
      if (!o) return;
      const at = mid(c.getBoundingClientRect()), board = !!c.closest(".pkrboard"), delay = n++ * (board ? 160 : 90);
      c.animate([
        { translate: `${deck[0] - at[0]}px ${deck[1] - at[1]}px`, rotate: board ? "y 90deg" : "-30deg", scale: .55, opacity: 0 },
        { opacity: 1, offset: .15 },
        { translate: "0 0", rotate: board ? "y 0deg" : "0deg", scale: 1, opacity: 1 }],
        { duration: board ? 560 : 420, delay, easing: ease, fill: "backwards" });
      setTimeout(() => host.sfx("card"), delay);
    });
    b.querySelectorAll(".pcard.flipnew").forEach((c, k) => {
      c.classList.remove("flipnew");
      c.animate([{ rotate: "y 90deg", scale: 1.1 }, { rotate: "y 0deg", scale: 1 }], { duration: 380, delay: k * 70, easing: ease, fill: "backwards" });
    });
    if (!o || !before) return;
    const same = o.hand === v.hand;
    const potEl = b.querySelector(".pkrpot .dpile");
    const potAt = potEl ? mid(potEl.getBoundingClientRect()) : before.pot ? before.pot[1] : [fr.left + fr.width / 2, fr.top + fr.height * .36];
    let swept = 0;
    v.seats.forEach((s, i) => {
      const was = o.seats[i], snapS = before.seats[i], e = seatEl(i);
      if (!s || !was || !e) return;
      const plate = e.querySelector(".pkrplate"), plateAt = plate && mid(plate.getBoundingClientRect());
      // folding: the cards slide into the middle and fade
      if (same && s.folded && !was.folded && snapS) snapS.cards.forEach(([node, at], k) => ghost(node, at, [fr.left + fr.width / 2, fr.top + fr.height * .45], { delay: k * 70, dur: 480, scale: .5, fade: true, spin: k ? 40 : -40 }));
      // betting: David Dust chips slide out from the player to their spot
      const bet = e.querySelector(".pkrbet");
      if (same && bet && plateAt && s.bet > (was.bet || 0)) {
        const at = mid(bet.getBoundingClientRect());
        bet.animate([{ translate: `${plateAt[0] - at[0]}px ${plateAt[1] - at[1]}px`, scale: .45, opacity: 0 }, { opacity: 1, offset: .3 }, { translate: "0 0", scale: 1, opacity: 1 }],
          { duration: 420, easing: ease, fill: "backwards" });
        bet.querySelectorAll(".dchip").forEach((c, k) => c.animate([{ translate: "0 -14px", opacity: 0 }, { translate: "0 0", opacity: 1 }], { duration: 220, delay: 160 + k * 35, easing: "ease-out", fill: "backwards" }));
        host.sfx("chip");
      }
      // end of a betting round: everyone's bets slide into the pot
      if (snapS && snapS.bet && was.bet > 0 && (!same || s.bet < was.bet)) { ghost(snapS.bet[0], snapS.bet[1], potAt, { delay: swept * 50, dur: 520, scale: .8, fade: true, arc: 20 }); swept++; }
      // going all in: the seat pops
      if (same && s.allin && !was.allin && plate) plate.animate([{ scale: 1 }, { scale: 1.12, offset: .4 }, { scale: 1 }], { duration: 500, easing: "ease-out" });
    });
    if (swept) setTimeout(() => host.sfx("chips", 5), 350);
    if (potEl && swept && v.pot > o.pot) potEl.animate([{ scale: .85, opacity: .3 }, { scale: 1.08, offset: .7 }, { scale: 1, opacity: 1 }], { duration: 700, easing: ease, fill: "backwards" });
    // the hand is over: the pot flies to whoever won, and everyone sees what they won or lost
    if (v.results.length && JSON.stringify(v.results) !== JSON.stringify(o.results || [])) {
      const wait = swept ? 450 : 0, src = before.pot || (potEl && [potEl.cloneNode(true), potAt]);
      if (potEl) potEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: wait, fill: "forwards" });
      const won = {};
      v.results.forEach(r => { won[r.seat] = (won[r.seat] || 0) + r.amount; });
      Object.entries(won).forEach(([i, amount], k) => {
        const e = seatEl(+i), plate = e && e.querySelector(".pkrplate");
        if (!plate) return;
        const to = mid(plate.getBoundingClientRect()), node = pile(amount, v.bb, 14);
        ghost(src ? src[0] : node, src ? src[1] : potAt, to, { delay: wait + k * 150, dur: 750, scale: .7, fade: true, arc: 40 });
        burst(to, wait + 650 + k * 150);
        setTimeout(() => host.sfx("chips", 10), wait + 650 + k * 150);
        floatText([to[0], plate.getBoundingClientRect().top - 6], "+" + fmt(amount), "gain" + (+i === v.me ? " big" : ""), wait + 700 + k * 150);
        plate.animate([{ boxShadow: "0 0 0 0 #ffd96b00" }, { boxShadow: "0 0 0 3px #ffd96b, 0 0 40px 8px #ffd96baa", offset: .3 }, { boxShadow: "0 0 0 0 #ffd96b00" }],
          { duration: 1800, delay: wait + 650 + k * 150, easing: "ease-out" });
      });
      if (startOf.hand === v.hand && startOf.ok) v.seats.forEach((s, i) => {
        if (!s || won[i] || startOf.had[i] == null) return;
        const lost = startOf.had[i] - (s.stack + s.bet), e = seatEl(i), plate = e && e.querySelector(".pkrplate");
        if (!(lost > 0) || !plate) return;
        const at = mid(plate.getBoundingClientRect());
        floatText([at[0], plate.getBoundingClientRect().top - 6], "−" + fmt(lost), "loss" + (i === v.me ? " big" : ""), wait + 500);
        if (i === v.me) plate.animate([{ translate: "0 0" }, { translate: "-7px 0" }, { translate: "6px 0" }, { translate: "-4px 0" }, { translate: "2px 0" }, { translate: "0 0" }], { duration: 500, delay: wait + 500 });
      });
    }
  }

  // ---------- the reference: how to play ----------
  const HANDS = [
    ["Royal Flush", "A, K, Q, J and 10, all the same suit. Can't be beaten.", ["As", "Ks", "Qs", "Js", "Ts"]],
    ["Straight Flush", "Five cards in a row, all the same suit.", ["9h", "8h", "7h", "6h", "5h"]],
    ["Four of a Kind", "Four cards of the same rank.", ["Kc", "Kd", "Kh", "Ks", "4d"]],
    ["Full House", "Three of a kind plus a pair.", ["Qd", "Qs", "Qh", "7c", "7d"]],
    ["Flush", "Five cards of the same suit, in any order.", ["Ad", "Jd", "8d", "6d", "2d"]],
    ["Straight", "Five cards in a row, any suits. The ace can go high (10 J Q K A) or low (A 2 3 4 5).", ["Tc", "9d", "8s", "7h", "6c"]],
    ["Three of a Kind", "Three cards of the same rank.", ["Js", "Jh", "Jc", "9d", "3s"]],
    ["Two Pair", "Two different pairs.", ["Ah", "Ac", "5s", "5d", "Kc"]],
    ["One Pair", "Two cards of the same rank.", ["Td", "Ts", "Ac", "8h", "4s"]],
    ["High Card", "None of the above. Your highest card plays.", ["Ah", "Js", "9c", "6d", "3h"]],
  ];
  const STREETS = [
    ["Blinds", "The two players left of the dealer button put in the small blind and big blind before any cards come out. The button moves one seat each hand."],
    ["Your Two Cards", "Everyone gets two cards only they can see. Then the first round of betting, starting left of the big blind."],
    ["The Flop", "Three cards go face up in the middle. Everyone shares them. Another round of betting."],
    ["The Turn", "A fourth shared card. Another round of betting."],
    ["The River", "The fifth and last shared card. One last round of betting."],
    ["Showdown", "Anyone still in shows their cards. The best five-card hand made from your two cards and the five shared cards wins the pot."],
  ];
  const MOVES = [
    ["Fold", "Give up your cards and anything you've already put in this hand."],
    ["Check", "Pass without betting. Only when nobody has bet yet this round."],
    ["Call", "Match the biggest bet so far."],
    ["Bet / Raise", "Put in more. A raise has to be at least as big as the last bet or raise. Use the slider, or Min, ½ Pot and Pot."],
    ["All In", "Put in every chip in front of you. You can still win the part of the pot you matched, even if others keep betting."],
  ];
  function guide(open) {
    const old = document.getElementById("pkrGuide");
    if (old) old.remove();
    if (!open) return;
    if (view?.game === "blackjack") return guideBJ();
    const section = (title, ...kids) => h("section", { class: "pgsec" }, h("h3", null, title), ...kids);
    const tables = (lobby && lobby.tables) || [
      { name: "Dawn's Den", sb: 5e5, bb: 1e6 }, { name: "Dawnos's Lounge", sb: 5e7, bb: 1e8 }, { name: "Soldier's Vault", sb: 5e9, bb: 1e10 }];
    const panel = h("div", { class: "pkrguide", id: "pkrGuide", role: "dialog", "aria-label": "How to Play Dawn Poker", onclick: e => { if (e.target.id === "pkrGuide") guide(false); } },
      h("div", { class: "pgbox" },
        h("div", { class: "pghead" }, h("h2", null, h("i", { class: "pmark" }), "How to Play Dawn Poker"),
          h("button", { class: "pkrclose", type: "button", onclick: () => guide(false) }, "Back to the Game")),
        h("div", { class: "pgbody" },
          section("The Basics",
            h("p", null, "Dawn Poker is No-Limit Texas Hold'em against other real players, played with your David Dust. Make the best five-card hand, or get everyone else to fold, and you win the pot."),
            h("ul", null,
              h("li", null, "Pick a table, choose an empty seat and buy in with as much David Dust as you want (at least one big blind)."),
              h("li", null, "Your buy-in becomes your chips at the table. You can only lose what you bring to the table."),
              h("li", null, "When you stand up, the chips you have left go straight back to your David Dust."),
              h("li", null, "Up to 6 players sit at each table. A hand starts when at least 2 are ready."))),
          section("The Tables",
            h("div", { class: "pgtables" }, tables.map(t => h("div", { class: "pgtable" }, h("b", null, t.name),
              h("span", null, `Blinds ${fmt(t.sb)} / ${fmt(t.bb)}`), h("span", null, `Buy in from ${fmt(t.bb)}`))))),
          section("How a Hand Goes", h("ol", { class: "pgsteps" }, STREETS.map(([t, d]) => h("li", null, h("b", null, t), h("span", null, d))))),
          section("Hand Rankings", h("p", { class: "pgnote" }, "Best at the top. If two players have the same kind of hand, the higher cards win. If they're exactly the same, the pot is split."),
            h("div", { class: "pghands" }, HANDS.map(([name, d, cs], k) => h("div", { class: "pghand" },
              h("span", { class: "pgrank" }, k + 1),
              TL.dressCard(h("div", { class: "pgcards" }, cs.map(c => card(c, "small"))), myLook().deck),
              h("div", { class: "pgtext" }, h("b", null, name), h("span", null, d)))))),
          section("Your Moves", h("div", { class: "pgmoves" }, MOVES.map(([t, d]) => h("div", null, h("b", null, t), h("span", null, d))))),
          section("The Dawn Cards",
            h("p", null, "The face cards are Dawns. Ranks go 2 (lowest) up to Ace (highest)."),
            h("div", { class: "pgfaces" }, [["J", "Jack"], ["Q", "Queen"], ["K", "King"], ["A", "Ace"]].map(([r, w]) =>
              h("div", null, card(r + "h", "mid"), h("b", null, FACES[r][1]), h("span", null, w))))),
          section("David Dust Chips",
            h("p", null, "Chip piles show how much is bet. Each chip is worth a number of big blinds at your table."),
            h("div", { class: "pgchips" }, CHIPS.map(([v, kind]) => h("div", null, h("span", { class: "dstack" }, chip(kind)), h("b", null, `${v} BB`))))),
          section("Good to Know", h("ul", null,
            h("li", null, "You have 25 seconds to act. A ring around your seat counts down. If time runs out you check if you can, otherwise you fold, and you're sat out until you press I'm Back."),
            h("li", null, "Sit Out Next Hand lets you take a break without losing your seat. After 10 minutes sitting out, you're stood up and your chips go back to your David Dust."),
            h("li", null, "If you close the page or lose connection for 2 minutes, you're stood up and your chips are kept safe for you. They're added back to your David Dust next time you open the game."),
            h("li", null, "When someone is all in and others keep betting, the extra goes into a side pot that only the players who matched it can win."),
            h("li", null, "Every deal and every move is checked by the server, so nobody can see your cards or cheat."))))));
    el.append(panel);
    panel.querySelector(".pkrclose").focus();
  }

  // ---------- the lobby ----------
  async function showLobby() {
    stop(); stopWatch(); stopVoice(); tableId = null; view = null; buyFor = null;
    const body = document.getElementById("pkrBody");
    drawDust();
    try { lobby = await call("/poker/lobby"); } catch (e) { body.replaceChildren(h("p", { class: "pkrmsg" }, e.message)); poll = setTimeout(showLobby, 5000); return; }
    if (lobby.bank > 0) await claim();
    if (lobby.seatedAt) return showTable(lobby.seatedAt);   // you're still sitting at a table (you came back after leaving the page)
    body.replaceChildren(
      h("p", { class: "pkrintro" }, `No-Limit Texas Hold'em against other players, for David Dust. Pick a table, take a seat, and buy in. When you stand up, the chips you have left go back to your David Dust.`),
      h("div", { class: "pkrtables" }, lobby.tables.map(t => h("button", { class: "pkrtable" + (t.ar ? " pkrtablear" : "") + (t.mixed ? " pkrtablemix" : "") + (t.game === "blackjack" ? " pkrtablebj" : ""), type: "button",
        onclick: () => !t.ar || t.mixed ? showTable(t.id) : AR ? startAR(t.id) : host.say("Dawn Reality is the AR table: open Dawn Clicker on your Quest 3 to play there (link your devices in Settings → Devices)") },
        h("b", null, t.name),
        h("span", null, t.game === "blackjack" ? `Blackjack against the dealer · Bets from ${fmt(t.bb)}` : `Blinds ${fmt(t.sb)} / ${fmt(t.bb)}`),
        h("span", null, `Buy in any amount from ${fmt(t.minBuy)}`),
        h("span", { class: "pkrseats" }, `${t.players.length} of ${t.seats} seats taken`),
        h("small", null, t.players.length ? t.players.join(", ") : "Nobody's playing yet"),
        t.mixed ? h("span", { class: "pkrar mix" }, AR ? "AR or Computer" : "AR + Computer") : t.ar ? h("span", { class: "pkrar" + (AR ? "" : " off") }, AR ? "Play in AR" : "Quest 3 Only") : ""))));
    poll = setTimeout(showLobby, 4000);
  }

  // ---------- a table ----------
  async function showTable(id) {
    stop(); tableId = id; view = null; buyFor = null; seenCards = new Map();
    await refresh();
    clearInterval(ticking); ticking = setInterval(clock, 200);
  }
  async function refresh() {
    clearTimeout(poll);
    if (!tableId || inAR) return;   // (in AR, ar-poker.js keeps the table up to date)
    try {
      const v = await call(`/poker/state?table=${tableId}`);
      const changed = !view || v.version !== view.version, old = view;
      view = v; fetchedAt = Date.now(); try { countHand(v); } catch (e) { console.warn(e); }
      if (changed) draw(old); else clock();   // (only redraw when something happened, so the raise slider isn't reset under you)
      sendLook();   // (you changed your deck or felt in the Locker)
      if (v.me == null) stopVoice();   // (you're not at the table any more)
      if (v.mixed && v.me != null && !watcher && Date.now() - stillAt > 1000) { stillAt = Date.now(); const mh = host.handLook?.() || {}; call("/poker/pose", { pose: { d: String(host.dawnPic?.() || "").slice(0, 80), hk: [mh.model || "hand-none", mh.acc || "handacc-none"], ...(propAct ? { a: propAct } : {}) } }).catch(() => {}); }
    } catch (e) { host.say(e.message); }
    if (tableId && !inAR) poll = setTimeout(refresh, 700);
  }
  function seatSpot(i) {   // where each seat sits round the table, turned so you're at the bottom
    const me = view.me ?? 0, k = (i - me + 6) % 6;
    return ["s0", "s1", "s2", "s3", "s4", "s5"][k];
  }
  function draw(old) {
    if (view?.game === "blackjack") return drawBJ(old);
    const v = view, body = document.getElementById("pkrBody");
    const before = old ? snap() : null;
    drawDust();
    if (v.hand !== lastHand) { lastHand = v.hand; seenCards = new Map(); }
    if (v.hand !== startOf.hand) startOf = { hand: v.hand, ok: !v.board.some(Boolean), had: v.seats.map(s => s ? s.stack + s.bet : null) };
    const felt = h("div", { class: "pkrfelt" },
      h("div", { class: "pkrlogo" }, h("i", { class: "pmark" }), v.name),
      h("div", { class: "pkrpot" }, v.pot ? [pile(v.pot, v.bb, 18), h("span", null, `Pot ${fmt(v.pot)}`)] : ""),
      TL.dressCard(h("div", { class: "pkrboard" }, [0, 1, 2, 3, 4].map(k => v.board[k] ? dealt(card(v.board[k], "big"), `b${v.hand}:${k}:${v.board[k]}`) : h("div", { class: "pcard slot big" }))), hostDeck(v)),
      results(v),
      h("div", { class: "pkrdavid", title: "David deals every hand" }, h("img", { class: "davidpic", src: "images/david.png", alt: "" }), h("span", null, h("b", null, "David"), h("small", null, "Dealer"))));
    v.seats.forEach((s, i) => felt.append(seat(s, i)));
    const table = dressTable(felt, v);
    body.replaceChildren(
      h("div", { class: "pkrinfo" },
        h("button", { class: "small", type: "button", onclick: async () => { if (v.me != null) { if (!confirm("Stand up? You'll fold if you're in a hand, and the chips you have left go back to your David Dust.")) return; await leave(); } showLobby(); } }, v.me != null ? "Stand Up" : "Back to Tables"),
        h("span", null, `${v.name} · Blinds ${fmt(v.sb)} / ${fmt(v.bb)} · Hand #${v.hand}`),
        AR && v.ar ? h("button", { class: "small main pkrarbtn", type: "button", onclick: () => startAR(tableId) }, v.me != null ? "Enter AR" : "Play in AR") : "",
        v.ar && v.me != null && window.DawnVoice ? h("span", { id: "pkrVoice", class: "pkrvoice" }) : "",
        propButtons(v), viewSwitch(v),
        v.me != null ? h("button", { class: "small", type: "button", onclick: () => send(v.seats[v.me].out ? "back" : "sitout") }, v.seats[v.me].out ? "I'm Back" : "Sit Out Next Hand") : ""),
      h("div", { class: "pkrmain" + (live3d(v) ? " live" : paneOn(v) ? " withwatch" : "") }, live3d(v) ? stage(v) : table, h("div", { class: "pkrside" },
        paneOn(v) ? watchPanel() : "",
        h("div", { class: "pkrlog" }, h("b", null, "Table"), v.log.slice().reverse().map((l, k) => {
          const me = v.me != null && l.startsWith(v.seats[v.me].name + " ");
          return h("span", { class: [k ? "" : "new", / wins /.test(l) ? "win" : "", /^Hand #/.test(l) ? "hand" : "", me ? "mine" : ""].join(" ").trim() || null }, l);
        })))),
      controls(v),
      buyFor != null ? buyPanel(v) : "");
    if (live3d(v)) startWatch(tableId, "seat"); else if (paneOn(v)) startWatch(tableId, "orbit"); else if (watchFor) stopWatch();
    drawVoice();
    // your turn: a sound, once
    if (v.me != null && v.toAct === v.me && myTurnSeen !== v.version) { myTurnSeen = v.version; host.sfx("notice"); }
    const res = JSON.stringify(v.results);
    if (v.results.length && res !== lastResult) { lastResult = res; if (v.results.some(r => r.seat === v.me)) host.sfx("slot"); }
    clock();
    try { animate(old, before, v); } catch (e) { console.warn(e); }
  }
  // ---------- Dawn Jack: blackjack against the dealer (its own mixed table) ----------
  const BJ_SEATS = [0, 1, 2, 4, 5];   // (seat 3 is the dealer's, across the table)
  let bjBet = 0, bjResultSeen = "";
  function drawBJ() {
    const v = view, body = document.getElementById("pkrBody");
    drawDust();
    const dealerShown = v.dealer.length && !v.dealer.includes("??");
    const dealer = h("div", { class: "bjdealer" },
      h("div", { class: "bjdealertag" }, h("img", { class: "davidpic", src: "images/david.png", alt: "" }), h("span", null, h("b", null, "David"), h("small", null, "Dealer")),
        v.dealer.length ? h("b", null, dealerShown ? `${v.dealerTotal}${v.dealerTotal > 21 ? " · Bust" : ""}` : `Shows ${v.dealerTotal}`) : ""),
      TL.dressCard(h("div", { class: "bjcards" }, v.dealer.map((c, k) => dealt(card(c, "mid"), `d${v.hand}:${k}:${c}`))), hostDeck(v)));
    const me = v.me != null ? v.seats[v.me] : null;
    const banner = v.phase === "done" && me?.result ? h("div", { class: "bjbanner " + bjKind(me.result) }, bjWords(v, me)) :
      v.phase === "betting" ? h("div", { class: "bjbanner bet" }, "Place Your Bets", h("small", { id: "bjClock" }, "")) :
      v.phase === "dealer" ? h("div", { class: "bjbanner" }, "The Dealer's Turn") : v.phase === "waiting" ? h("div", { class: "bjbanner" }, "Waiting for players") : "";
    const felt = h("div", { class: "pkrfelt bjfelt" },
      h("div", { class: "pkrlogo bjlogo" }, h("i", { class: "pmark" }), "Dawn Jack"),
      h("div", { class: "bjrules" }, "Blackjack Pays 3 to 2 · Dealer Stands on 17"),
      dealer, banner, ...BJ_SEATS.map((i, k) => bjSeat(v.seats[i], i, k)));
    const table = dressTable(felt, v);
    body.replaceChildren(
      h("div", { class: "pkrinfo" },
        h("button", { class: "small", type: "button", onclick: async () => { if (v.me != null) { if (!confirm("Stand up? A bet that's been dealt on is played out first, and the chips you have left go back to your David Dust.")) return; await leave(); } showLobby(); } }, v.me != null ? "Stand Up" : "Back to Tables"),
        h("span", null, `Dawn Jack · Blackjack · Bets from ${fmt(v.minBet)} · Round #${v.hand}`),
        AR ? h("button", { class: "small main pkrarbtn", type: "button", onclick: () => startAR(tableId) }, v.me != null ? "Enter AR" : "Play in AR") : "",
        v.me != null && window.DawnVoice ? h("span", { id: "pkrVoice", class: "pkrvoice" }) : "",
        propButtons(v), viewSwitch(v),
        v.me != null ? h("button", { class: "small", type: "button", onclick: () => send(v.seats[v.me].out ? "back" : "sitout") }, v.seats[v.me].out ? "I'm Back" : "Sit Out") : ""),
      h("div", { class: "pkrmain" + (live3d(v) ? " live" : paneOn(v) ? " withwatch" : "") }, live3d(v) ? stage(v) : table, h("div", { class: "pkrside" },
        paneOn(v) ? watchPanel() : "",
        h("div", { class: "pkrlog" }, h("b", null, "Table"), v.log.slice().reverse().map((l, k) => h("span", { class: [k ? "" : "new", /: (Win|Blackjack)/.test(l) ? "win" : "", /^Round #/.test(l) ? "hand" : ""].join(" ").trim() || null }, l))))),
      controlsBJ(v),
      buyFor != null ? buyPanel(v) : "");
    if (v.me != null && v.toAct === v.me && myTurnSeen !== v.version) { myTurnSeen = v.version; host.sfx("notice"); }
    const res = JSON.stringify(v.results);
    if (v.results.length && res !== bjResultSeen) { bjResultSeen = res; const r = v.results.find(x => x.seat === v.me); if (r && r.amount > 0) host.sfx("slot"); else if (r && r.amount < 0) host.sfx("chip"); }
    if (live3d(v)) startWatch(tableId, "seat"); else if (paneOn(v)) startWatch(tableId, "orbit"); else if (watchFor) stopWatch();
    drawVoice(); clock();
  }
  const bjKind = r => /Blackjack!|Win/.test(r) ? "win" : /Push/.test(r) ? "push" : "lose";
  const bjWords = (v, s) => { const r = v.results.find(x => x.seat === v.me); return r ? (r.amount > 0 ? `${/^Blackjack/.test(s.result) ? "Blackjack! " : ""}You win ${fmt(r.amount)}` : r.amount < 0 ? `${s.result}: you lose ${fmt(-r.amount)}` : "Push: your bet comes back") : s.result; };
  function bjSeat(s, i, k) {
    const v = view;
    if (!s) return h("div", { class: `pkrseat bjseat b${k} empty` }, v.me == null ? h("button", { class: "pkrsit", type: "button", onclick: () => { buyFor = i; draw(); } }, "Sit Here") : h("span", null, "Empty"));
    const turn = v.toAct === i, mine = i === v.me, res = v.phase === "done" && s.result;
    const tag = s.out && !s.inHand ? "Sitting Out" : s.leaving ? "Leaving" : res ? s.result : s.last || "";
    return h("div", { "data-i": i, class: `pkrseat bjseat b${k}${turn ? " turn" : ""}${mine ? " me" : ""}${res && bjKind(s.result) === "win" ? " won" : ""}${s.out && !s.inHand ? " away" : ""}` },
      s.cards.length ? h("div", { class: "bjhand" }, TL.dressCard(h("div", { class: "bjcards" }, s.cards.map((c, n) => dealt(card(c, mine ? "mid" : "small"), `p${v.hand}:${i}:${n}:${c}`))), s.deck),
        h("span", { class: "bjtotal" + (s.total > 21 ? " bust" : s.total === 21 ? " bj" : "") }, s.total)) : "",
      s.bet ? h("div", { class: "pkrbet bjbet" }, pile(s.bet, v.minBet, 8), h("span", null, fmt(s.bet) + (s.doubled ? " ×2" : ""))) : h("div", { class: "bjcircle" }),
      h("div", { class: "pkrplate" },
        h("div", { class: "pkrring", "data-seat": i }),
        h("span", { class: "pkravatar", style: `--h:${hue(s.name)}` }, [...s.name][0].toUpperCase()),
        h("div", { class: "pkrwho" }, h("b", null, s.name), h("span", { class: "pkrstack" }, chip("ember"), fmt(s.stack))),
        tag ? h("small", { class: "pkrtag " + (s.out && !s.inHand ? "away" : res ? bjKind(s.result) : "") }, tag) : ""));
  }
  function controlsBJ(v) {
    if (v.me == null) return h("div", { class: "pkrbar" }, h("span", { class: "pkrhint" }, "Pick an empty seat to sit down"));
    const s = v.seats[v.me], dots = h("i", { class: "pkrdots" }, h("i"), h("i"), h("i"));
    if (v.phase === "betting") {
      const most = s.stack + s.bet;
      if (most < v.minBet) return h("div", { class: "pkrbar" }, h("span", { class: "pkrhint" }, `You need at least ${fmt(v.minBet)} to bet. Stand up and buy in again`));
      if (!(bjBet >= v.minBet && bjBet <= most)) bjBet = Math.min(most, Math.max(v.minBet, s.bet || v.minBet));
      const amt = h("b", { class: "pkramt" }, fmt(bjBet));
      const pos = a => most > v.minBet ? Math.round(Math.sqrt((a - v.minBet) / (most - v.minBet)) * 1000) : 1000;
      const slider = h("input", { type: "range", min: 0, max: 1000, value: pos(bjBet), "aria-label": "Bet amount", oninput: e => { bjBet = Math.max(v.minBet, Math.min(most, Math.round((v.minBet + (most - v.minBet) * (e.target.value / 1000) ** 2) / v.minBet) * v.minBet)); set(); } });
      const go = h("button", { class: "main pkrraise", type: "button", onclick: () => send("bet", bjBet) });
      const set = () => { amt.textContent = fmt(bjBet); slider.value = pos(bjBet); go.textContent = !s.bet ? `Bet ${fmt(bjBet)}` : bjBet === s.bet ? "Bet Placed" : `Change Bet to ${fmt(bjBet)}`; go.disabled = !!s.bet && bjBet === s.bet; };
      const preset = (label, a) => h("button", { class: "small", type: "button", onclick: () => { bjBet = Math.max(v.minBet, Math.min(most, a)); set(); } }, label);
      set();
      return h("div", { class: "pkrbar turnbar bjbetbar" },
        h("span", { class: "pkryour" }, s.bet ? "Your Bet" : "Place a Bet"),
        h("div", { class: "pkrpresets" }, preset("Min", v.minBet), preset("×5", v.minBet * 5), preset("×10", v.minBet * 10), preset("×25", v.minBet * 25), preset("All", most)),
        h("div", { class: "pkrslide" }, slider, amt), go,
        s.bet ? h("button", { class: "small", type: "button", onclick: () => send("bet", 0) }, "Take Back") : "");
    }
    const o = v.options;
    if (v.phase === "playing" && o && v.toAct === v.me) {
      return h("div", { class: "pkrbar turnbar" },
        h("span", { class: "pkryour" }, `Your Turn · ${o.total}`),
        h("button", { class: "main pkrcall", type: "button", onclick: () => send("hit") }, "Hit"),
        h("button", { class: "pkrfold", type: "button", onclick: () => send("stand") }, "Stand"),
        o.canDouble ? h("button", { class: "pkrraise", type: "button", onclick: () => send("double") }, `Double Down (+${fmt(o.bet)})`) : "");
    }
    const wait = v.phase === "playing" ? (v.toAct != null ? `Waiting for ${v.seats[v.toAct].name}` : "") : v.phase === "dealer" ? "The dealer is playing" : v.phase === "done" ? (s.result ? bjWords(v, s) : "Next round in a moment") : !s.inHand && v.phase !== "waiting" ? "Waiting for the next round" : "Waiting for the next round";
    return h("div", { class: "pkrbar" }, h("span", { class: "pkrhint" }, wait, v.phase === "done" ? "" : dots));
  }

  function seat(s, i) {
    const v = view, spot = seatSpot(i);
    if (!s) {
      return h("div", { class: `pkrseat ${spot} empty` }, v.me == null
        ? h("button", { class: "pkrsit", type: "button", onclick: () => { buyFor = i; draw(); } }, "Sit Here") : h("span", null, "Empty"));
    }
    const turn = v.toAct === i, mine = i === v.me, won = v.results.some(r => r.seat === i);
    const cards = TL.dressCard(h("div", { class: "pkrcards" + (mine ? " mine" : "") }, s.cards.map((c, k) => dealt(card(c, mine ? "mid" : "small"), `h${v.hand}:${i}:${k}:${c}`))), s.deck);
    const what = mine && s.inHand && !s.folded ? myHand([...s.cards, ...v.board]) : "";
    const tag = s.out && !s.inHand ? "Sitting Out" : s.leaving ? "Leaving" : s.last || "";
    return h("div", { "data-i": i, class: `pkrseat ${spot}${turn ? " turn" : ""}${s.folded ? " folded" : ""}${mine ? " me" : ""}${won ? " won" : ""}${s.out && !s.inHand ? " away" : ""}` },
      cards,
      what ? h("div", { class: "pkrwhat" }, what) : "",
      h("div", { class: "pkrplate" },
        h("div", { class: "pkrring", "data-seat": i }),
        h("span", { class: "pkravatar", style: `--h:${hue(s.name)}` }, [...s.name][0].toUpperCase()),
        h("div", { class: "pkrwho" },
          h("b", null, s.name),
          h("span", { class: "pkrstack" }, chip("ember"), s.allin ? "All In" : fmt(s.stack))),
        tag ? h("small", { class: "pkrtag " + (s.out && !s.inHand ? "away" : actionKind(tag)) }, tag) : ""),
      s.bet ? h("div", { class: "pkrbet" }, pile(s.bet, v.bb, 8), h("span", null, fmt(s.bet))) : "",
      v.button === i ? h("div", { class: "pkrdealer" }, "D") : "");
  }
  function guideBJ() {
    const section = (title, ...kids) => h("section", { class: "pgsec" }, h("h3", null, title), ...kids);
    const row = (a, b) => h("div", { class: "pgmove" }, h("b", null, a), h("span", null, b));
    const panel = h("div", { class: "pkrguide", id: "pkrGuide", role: "dialog", "aria-label": "How to Play Dawn Jack", onclick: e => { if (e.target.id === "pkrGuide") guide(false); } },
      h("div", { class: "pgbox" },
        h("div", { class: "pghead" }, h("h2", null, h("i", { class: "pmark" }), "How to Play Dawn Jack"), h("button", { class: "pkrclose", type: "button", onclick: () => guide(false) }, "Back to the Game")),
        h("div", { class: "pgbody" },
          section("The Basics", h("p", null, "Dawn Jack is blackjack against the dealer, played with your David Dust. Get closer to 21 than the dealer without going over. Everyone at the table plays against the dealer, not each other. Play on a computer, or in AR on a Quest 3, at the same table.")),
          section("Card Values", h("div", { class: "bjvalues" },
            h("div", null, card("Ah", "small"), h("span", null, "Ace: 1 or 11")), h("div", null, card("Kh", "small"), h("span", null, "Kid Dawn, Queen Mawn, Dawnsenberg and 10s: 10")), h("div", null, card("7s", "small"), h("span", null, "2 to 9: what they show")))),
          section("A Round", h("ol", { class: "pgsteps" },
            h("li", null, "Bet: choose how much to bet before the betting closes."), h("li", null, "Everyone gets two cards face up. The dealer gets one face up and one face down."),
            h("li", null, "On your turn: hit to take a card, stand to keep what you have, or double down on your first two cards (double your bet, take exactly one more card)."),
            h("li", null, "Go over 21 and you bust: you lose your bet."), h("li", null, "Then the dealer turns over the hidden card and takes cards until they have 17 or more."))),
          section("Winning", h("div", { class: "pgmoves" },
            row("Blackjack", "An ace and a 10-value card as your first two. Pays 3 to 2, unless the dealer has one too."),
            row("Win", "Closer to 21 than the dealer, or the dealer busts. Pays 1 to 1."), row("Push", "Same as the dealer: your bet comes back."),
            row("Lose", "The dealer is closer to 21, or you bust."))),
          section("In AR", h("div", { class: "pgmoves" },
            row("Bet", "Put chips past your betting line during betting, then take your hand away."), row("Hit", "Tap the table twice."),
            row("Stand", "Wave your hand over your cards."), row("Double Down", "Put chips next to your bet, as many as your bet."))))));
    el.append(panel);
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
      const wait = v.phase === "waiting" || s.folded || !s.inHand ? "Waiting for the next hand" : v.toAct != null ? `Waiting for ${v.seats[v.toAct].name}` : "";
      return h("div", { class: "pkrbar" }, wait ? h("span", { class: "pkrhint" }, wait, h("i", { class: "pkrdots" }, h("i"), h("i"), h("i"))) : "");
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
      h("span", { class: "pkryour" }, "Your Turn"),
      h("button", { class: "pkrfold", type: "button", onclick: () => send("fold") }, "Fold"),
      o.canCheck ? h("button", { class: "pkrcall", type: "button", onclick: () => send("check") }, "Check")
        : h("button", { class: "pkrcall", type: "button", onclick: () => send("call") }, o.toCall >= v.seats[v.me].stack ? `Call All In ${fmt(o.toCall)}` : `Call ${fmt(o.toCall)}`),
      o.canRaise ? h("div", { class: "pkrraisebox" },
        h("div", { class: "pkrpresets" }, preset("Min", o.minTo), preset("½ Pot", (v.seats[v.me].bet + o.toCall) + pot / 2), preset("Pot", (v.seats[v.me].bet + o.toCall) + pot), preset("All In", o.maxTo)),
        h("div", { class: "pkrslide" }, slider, amt), go) : "");
  }
  // the turn timer: a ring around whoever's turn it is
  function clock() {
    // voice chat: a mic on everyone in it, and a green glow on whoever's talking
    if (voice?.on() && el) { const iv = voice.inVoice(); el.querySelectorAll(".pkrseat[data-i]").forEach(d => { const i = +d.dataset.i; d.classList.toggle("invoice", iv.has(i)); d.classList.toggle("talking", iv.has(i) && voice.talking(i)); }); }
    else if (el) el.querySelectorAll(".pkrseat.invoice").forEach(d => d.classList.remove("invoice", "talking"));
    if (view?.game === "blackjack" && view.phase === "betting") { const c = document.getElementById("bjClock"); if (c) c.textContent = `Bets close in ${Math.ceil(Math.max(0, view.timeLeft - (Date.now() - fetchedAt) / 1000))}s`; }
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
    // any amount you like: the slider goes from one big blind to all your David Dust (finer at the low end)
    const at = x => x >= 1 ? most : Math.max(v.minBuy, Math.min(most, Math.round((v.minBuy + (most - v.minBuy) * x * x) / v.bb) * v.bb));
    const pos = a => most > v.minBuy ? Math.round(Math.sqrt((a - v.minBuy) / (most - v.minBuy)) * 1000) : 1000;
    let amount = Math.min(most, Math.max(v.minBuy, 100 * v.bb));
    const shown = h("b", null, fmt(amount));
    const slider = h("input", { type: "range", min: 0, max: 1000, value: pos(amount), "aria-label": "Buy-in", oninput: e => { amount = at(e.target.value / 1000); shown.textContent = fmt(amount); } });
    const preset = (label, a) => h("button", { class: "small", type: "button", onclick: () => { amount = Math.max(v.minBuy, Math.min(most, a)); slider.value = pos(amount); shown.textContent = fmt(amount); } }, label);
    return h("div", { class: "pkrbuy" }, h("div", { class: "pkrbuybox" },
      h("h3", null, `Buy In at ${v.name}`),
      h("p", null, `Bring as much David Dust as you want. Whatever you have left when you stand up comes back.`),
      h("div", { class: "pkrpresets" }, preset("100 BB", 100 * v.bb), preset("¼", Math.floor(most / 4)), preset("½", Math.floor(most / 2)), preset("All My Dust", most)),
      h("div", { class: "pkrslide" }, slider, shown),
      h("div", { class: "row" },
        h("button", { type: "button", onclick: () => { buyFor = null; draw(); } }, "Cancel"),
        h("button", { class: "main", type: "button", onclick: () => join(buyFor, amount) }, "Sit Down"))));
  }
  async function join(seatNo, amount) {
    if (sending) return;
    amount = Math.floor(amount);
    if (!host.take(amount)) return host.say("You don't have that much David Dust");
    pendingMove = true; drawDust();
    sending = true;
    try {
      await call("/poker/join", { table: tableId, seat: seatNo, buyin: amount, look: myLook() }); lookSent = myLook().deck + "|" + myLook().felt;
      buyFor = null;
      host.say(`You sat down with ${fmt(amount)} David Dust`);
    } catch (e) {
      host.give(amount);   // it didn't work: the David Dust goes straight back
      lastDust = Math.floor(host.dust());
      host.say(e.message);
    }
    sending = false;
    refresh();
  }
  async function leave() {
    stopVoice();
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
      if (d.amount > 0) { host.give(d.amount); host.say(`${fmt(d.amount)} David Dust came back from Dawn Poker`); pendingMove = true; drawDust(); }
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
    if (b) b.onclick = () => openRoom();
    button();
    addEventListener("resize", button);
    setInterval(button, 3000);
    if (host.token() && host.name()) setTimeout(claim, 3000);   // anything left over from last time (or a server restart)
    setInterval(() => { if (waitUntil > Date.now()) claim(); }, 5000);
  }
  // ---------- the Casino tab's Card Tables (ui.js / casino.js) ----------
  async function tables() { const L = await call("/poker/lobby"); return { tables: L.tables, seatedAt: L.seatedAt || null, ar: !!AR }; }
  function openTable(id, ar) {
    if (!openRoom(false)) return;
    drawDust();
    if (ar && AR) { stop(); return startAR(id); }
    showTable(id);
  }
  return { init, card, tables, openTable, open: openRoom, ready: () => host?.ready?.() };
})();
