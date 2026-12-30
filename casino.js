/* THE DAWN CASINO (after Dawnos: the Arcade and Dawn Poker, together in one tab).
   - Your login streak, on its own (daily Dawn Tokens: arcade.js).
   - The Daily Wheel: one spin a day for a few minutes of David Dust. It levels up as you get further (rules in core.js).
   - Dawn Slots: 1 Dawn Token a spin, plus a bet of David Dust (rules in core.js).
   - The Arcade's five games (arcade.js), and the card tables: Dawn Poker and Dawn Jack (poker.js).
   - Casino Challenges for all of it (arcade.js). */
"use strict";
const Casino = (() => {
  let host = null, C = null;
  const fmt = n => C.fmt(n), A = () => C.s.arcade, W = () => GAME.casino.wheel, SL = () => GAME.casino.slots;
  let pane = "wheel", spinning = false, pulling = false;
  const untilMidnight = () => { const n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), s = Math.max(0, Math.floor((t - n) / 1000));
    return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };

  // ---------- prizes: how they read and look ----------
  function prizeText(p) {
    if (p.kind === "tokens") return [`${p.n}`, p.n === 1 ? "Token" : "Tokens"];
    if (p.kind === "dust") return [fmt(p.secs * C.casUnit()), "David Dust"];
    if (p.kind === "dawns") return [fmt(p.secs * Math.max(1, C.rate.sec)), GAME.currency];
    return ["Jackpot", "Wheel Item"];
  }
  const prizeIcon = p => p.kind === "tokens" ? h("i", { class: "dtoken" }) : p.kind === "dust" ? h("i", { class: "coinicon dustc" }) : p.kind === "dawns" ? h("i", { class: "coinicon" }) : h("i", { class: "casstar" }, "★");
  const SLICE = ["#3b1f6e", "#2a1650", "#4a2484", "#311a5e"];

  // ---------- THE DAILY WHEEL ----------
  function wheelSvg(P, lvl) {
    const ns = "http://www.w3.org/2000/svg", R = 150, el = (n, a) => { const e = document.createElementNS(ns, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
    const svg = el("svg", { viewBox: "-170 -170 340 340", class: "caswheelsvg", "aria-hidden": "true" });
    const rim = W().levels[lvl - 1].color;
    svg.append(el("circle", { r: 166, fill: "#120c22" }), el("circle", { r: 160, fill: "none", stroke: rim, "stroke-width": 8 }));
    const g = el("g", { class: "caswheelspin" });
    P.forEach((p, i) => {
      const a0 = (i * 45 - 90) * Math.PI / 180, a1 = ((i + 1) * 45 - 90) * Math.PI / 180;
      const d = `M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 0 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`;
      g.append(el("path", { d, fill: p.kind === "look" ? "#b8860b" : SLICE[i % 4], stroke: "#ffffff22", "stroke-width": 1.5 }));
      const t = el("g", { transform: `rotate(${i * 45 + 22.5}) translate(0 -${R * .62})` });
      const [big, small] = prizeText(p);
      const tb = el("text", { y: -4, "text-anchor": "middle", class: "cwbig" }); tb.textContent = p.kind === "look" ? "★" : big;
      const ts = el("text", { y: 14, "text-anchor": "middle", class: "cwsmall" }); ts.textContent = small;
      t.append(tb, ts); g.append(t);
    });
    for (let k = 0; k < 16; k++) { const a = k * 22.5 * Math.PI / 180; g.append(el("circle", { cx: 156 * Math.cos(a), cy: 156 * Math.sin(a), r: 3.2, class: "cwbulb" + (k % 2 ? " b" : "") })); }
    svg.append(g, el("circle", { r: 34, fill: "#1a1230", stroke: rim, "stroke-width": 5 }));
    const hub = el("text", { y: 6, "text-anchor": "middle", class: "cwhub" }); hub.textContent = "DAWN"; svg.append(hub);
    return { svg, g };
  }
  function wheelPane() {
    const box = h("div", { class: "caswheel" }), side = h("div", { class: "caswside" }), stage = h("div", { class: "caswstage" });
    let key = "", wheel = null, angle = 0;
    function spin() {
      if (spinning || !C.canSpinWheel()) return;
      const P = C.wheelPrizes(), got = C.spinWheel();
      if (!got) return;
      spinning = true; host.save(); host.sfx("a-power");
      const i = got.i, jitter = (Math.random() - .5) * 30;
      angle = angle - (angle % 360) + 360 * 6 - (i * 45 + 22.5) + jitter;
      wheel.g.style.transition = "transform 5.2s cubic-bezier(.12,.8,.12,1)"; wheel.g.style.transform = `rotate(${angle}deg)`;
      let ticks = 0; const tick = setInterval(() => { if (++ticks > 26) return clearInterval(tick); host.sfx("a-clink"); }, 90 + ticks * 6);
      setTimeout(() => {
        clearInterval(tick); spinning = false; host.sfx(got.kind === "look" ? "a-level" : "a-bonus"); host.draw();
        const c = got.look ? COSMETICS.get(got.look) : null;
        if (c) host.popup("Jackpot!", `You won ${c.name}, a ${({ deck: "card deck", felt: "table felt" })[c.kind] || "Wheel item"} you can only get on the Daily Wheel. Equip it in the Locker.`);
        else host.popup(got.kind === "look" ? "Jackpot!" : "You Won!", got.kind === "look" ? "You hit the Daily Wheel's jackpot! You have every Wheel item, so it's David Dust instead:" : "Your prize from today's spin of the Daily Wheel:",
          [[got.kind === "tokens" ? got.n : got.amount, got.kind === "tokens" ? "tokens" : got.kind === "look" || got.kind === "dust" ? "dust" : "dawns"]]);
        key = "";
      }, 5400);
      key = "";
    }
    return [box, () => {
      const lvl = C.wheelLevel(), P = C.wheelPrizes(), ready = C.wheelReady(), can = C.canSpinWheel();
      const k = [lvl, JSON.stringify(P), ready, can, spinning].join("|");
      const left = box.querySelector(".caswclock"); if (left) left.textContent = untilMidnight();
      if (k === key) return;
      key = k;
      if (!spinning) { wheel = wheelSvg(P, lvl); wheel.g.style.transform = `rotate(${angle}deg)`; stage.replaceChildren(h("i", { class: "caswpointer", "aria-hidden": "true" }), wheel.svg,
        h("button", { class: "caswspin" + (can ? "" : " off"), type: "button", disabled: !can, onclick: spin, "aria-label": "Spin the Daily Wheel" }, ready ? "SPIN" : "✓")); }
      const L = W().levels;
      side.replaceChildren(
        h("div", { class: "caswlevel", style: `--lv:${L[lvl - 1].color}` }, h("small", null, `Level ${lvl} of ${L.length}`), h("b", null, L[lvl - 1].name)),
        h("div", { class: "caswtrack" }, ...L.map((x, i) => h("div", { class: "caswstep" + (i < lvl ? " on" : "") + (i === lvl - 1 ? " now" : ""), style: `--lv:${x.color}` }, h("i"), h("span", null, h("b", null, x.name), h("small", null, plain(i < lvl ? "Unlocked" : x.need)))))),
        h("p", { class: "caswnote" }, plain(lvl < L.length ? "A higher level wheel pays more, and from the Silver Wheel on there's always a jackpot slice for one of the wheel's own items." : "Your wheel is at its highest level.")),
        ready ? h("button", { class: "main casbig", type: "button", disabled: !can || spinning, onclick: spin }, h("span", null, "Spin the Wheel"), h("small", null, plain(`${fmt(C.wheelCost())} David Dust`)))
          : h("div", { class: "caswait" }, h("small", null, plain("Your next spin and new prizes in")), h("b", { class: "caswclock" }, untilMidnight())),
        ready && !can ? h("small", { class: "caswshort" }, plain(`You need ${fmt(C.wheelCost())} David Dust for today's spin.`)) : "");
      if (!box.children.length) box.append(stage, side);
    }];
  }

  // ---------- DAWN SLOTS ----------
  const symArt = id => { const s = SL().symbols.find(x => x.id === id); return h("span", { class: "cassym s-" + id, title: s.name }, s.image ? h("img", { src: s.image, alt: s.name, draggable: "false" }) : h("i", { class: "casgem" })); };
  function slotsPane() {
    const box = h("div", { class: "casslots" }), reels = [0, 1, 2].map(() => h("div", { class: "casreel" }, h("div", { class: "casstrip" }))), result = h("div", { class: "casresult" }, " ");
    const syms = SL().symbols.map(x => x.id), rand = () => syms[Math.floor(Math.random() * syms.length)];
    let shown = [rand(), rand(), rand()].map(m => [rand(), m, rand()]), key = "";
    reels.forEach((r, i) => r.firstChild.replaceChildren(...shown[i].map(symArt)));
    const bets = h("div", { class: "casbets", role: "radiogroup", "aria-label": "Your bet" }), go = h("button", { class: "main casbig casspin", type: "button" });
    function pull() {
      if (pulling) return;
      const k = A().slotBet, r = C.slotSpin(k);
      if (!r) return host.say(A().tokens < 1 ? "You need a Dawn Token to spin. Get more from the daily login, the Daily Wheel and challenges." : "You don't have enough David Dust for that bet");
      pulling = true; host.save(); host.draw(); host.sfx("a-shoot"); result.textContent = " "; result.className = "casresult";
      box.classList.remove("won", "jackpot");
      reels.forEach((rl, i) => {
        const strip = rl.firstChild, n = 14 + i * 6, list = [...Array.from({ length: n }, rand), rand(), r.reel[i], rand()];
        strip.replaceChildren(...[...shown[i], ...list].map(symArt));
        strip.style.transition = "none"; strip.style.transform = "translateY(0)"; void strip.offsetHeight;
        strip.style.transition = `transform ${1.1 + i * 0.45}s cubic-bezier(.2,.75,.25,1.04)`;
        strip.style.transform = `translateY(calc(var(--sym) * -${n + 3}))`;
        setTimeout(() => { host.sfx("a-wall"); shown[i] = list.slice(-3); strip.style.transition = "none"; strip.style.transform = "translateY(0)"; strip.replaceChildren(...shown[i].map(symArt)); }, (1.1 + i * 0.45) * 1000 + 30);
      });
      setTimeout(() => {
        pulling = false; key = "";
        if (r.mult > 1) { box.classList.add(r.mult >= 36 ? "jackpot" : "won"); host.sfx(r.mult >= 36 ? "a-level" : "a-bonus"); }
        result.className = "casresult" + (r.mult > 1 ? " win" : r.mult === 1 ? " push" : "");
        result.textContent = r.mult > 1 ? `${r.why}! You win ${fmt(r.win)} David Dust (${r.mult}× your bet)` : r.mult === 1 ? `${r.why}` : "No win this time";
        host.draw();
      }, (1.1 + 2 * 0.45) * 1000 + 120);
    }
    go.onclick = pull;
    const pay = h("div", { class: "caspay" }, h("h4", null, "Pays"), ...SL().symbols.slice().reverse().map(sy => h("div", { class: "caspayrow" },
      h("span", { class: "caspaysyms" }, symArt(sy.id), symArt(sy.id), symArt(sy.id)), h("b", null, `${sy.three}×`))),
      h("div", { class: "caspayrow" }, h("span", { class: "caspaysyms" }, symArt("david"), symArt("david")), h("b", null, "5×")),
      h("div", { class: "caspayrow" }, h("span", { class: "caspaysyms" }, symArt("gem"), symArt("gem")), h("b", null, "2×")),
      h("div", { class: "caspayrow" }, h("span", { class: "caspaysyms" }, symArt("dawnsenberg"), symArt("dawnsenberg")), h("b", null, "1×")),
      h("div", { class: "caspayrow" }, h("span", { class: "caspaysyms" }, symArt("david")), h("b", null, "1×")),
      h("small", null, plain("On the middle line, anywhere on it. Times your bet.")));
    box.append(h("div", { class: "casmachine" },
      h("div", { class: "casmarquee" }, h("b", null, "DAWN SLOTS"), h("div", { class: "caslights", "aria-hidden": "true" }, ...Array.from({ length: 14 }, () => h("i")))),
      h("div", { class: "casreels" }, ...reels, h("i", { class: "casline", "aria-hidden": "true" })),
      result, h("div", { class: "casctl" }, h("small", null, "Your Bet"), bets, go)), pay);
    return [box, () => {
      const k = [A().slotBet, A().tokens, fmt(C.slotBet(0)), C.canSlot(), pulling].join("|");
      if (k === key) return; key = k;
      bets.replaceChildren(...SL().bets.map((m, i) => h("button", { type: "button", role: "radio", "aria-checked": String(A().slotBet === i), class: "casbet" + (A().slotBet === i ? " on" : ""),
        onclick: () => { if (pulling) return; A().slotBet = i; host.save(); key = ""; } }, fmt(C.slotBet(i)))));
      go.disabled = pulling || !C.canSlot();
      go.replaceChildren(h("span", null, pulling ? "Spinning…" : "Spin"), h("small", null, h("i", { class: "dtoken" }), plain(`1 + ${fmt(C.slotBet())} David Dust`)));
    }];
  }

  // ---------- THE CARD TABLES (poker.js) ----------
  function tablesPane() {
    const box = h("div", { class: "castables" }), list = h("div", { class: "castlist" }, h("p", { class: "storeintro" }, plain("Finding the tables…")));
    let lastFetch = 0, data = null, err = "", key = "";
    async function fetchTables() {
      lastFetch = Date.now();
      if (!DawnPoker.ready()) { err = "The card tables need the online leaderboard: pick a name in Settings and make sure you're online."; data = null; return; }
      try { data = await DawnPoker.tables(); err = ""; } catch (e) { err = e.message || "The card tables can't be reached right now."; }
      key = "";
    }
    const look = () => { const L = { deck: C.s.look.equip.deck || "deck-classic", felt: C.s.look.equip.felt || "felt-classic" };
      return h("div", { class: "caslook" }, h("div", null, h("small", null, "Your Card Deck"), host.itemArt(COSMETICS.get(L.deck)), h("b", null, COSMETICS.get(L.deck).name)),
        h("div", null, h("small", null, "Your Table Felt"), host.itemArt(COSMETICS.get(L.felt)), h("b", null, COSMETICS.get(L.felt).name)),
        h("p", null, plain("Everyone at your table sees your cards in your deck. Whoever's been sitting the longest is the host, and the table wears the host's felt.")),
        h("button", { type: "button", onclick: () => host.openLocker() }, "Change in the Locker")); };
    box.append(list, look());
    return [box, () => {
      if (Date.now() - lastFetch > 5000) fetchTables();
      const k = JSON.stringify([err, data, C.s.look.equip.deck, C.s.look.equip.felt]);
      if (k === key) return; key = k;
      box.lastChild.replaceWith(look());
      if (err) return list.replaceChildren(h("p", { class: "storeintro" }, plain(err)));
      if (!data) return;
      list.replaceChildren(...data.tables.map(t => {
        const bj = t.game === "blackjack", arOnly = t.ar && !t.mixed;
        return h("div", { class: "castable" + (bj ? " bj" : "") + (t.ar ? " ar" : "") },
          h("div", { class: "castmini" }, h("i")),   // (a little picture of the table)
          h("div", { class: "castinfo" },
            h("b", null, t.name),
            h("span", null, plain(bj ? `Blackjack against David · Bets from ${fmt(t.bb)}` : `No-Limit Hold'em · Blinds ${fmt(t.sb)} / ${fmt(t.bb)}`)),
            h("small", null, plain(t.players.length ? `${t.players.length} of ${t.seats} seats taken: ${t.players.join(", ")}` : "Nobody's playing yet")),
            t.ar ? h("span", { class: "castag" }, arOnly ? (data.ar ? "Play in AR" : "Quest 3 Only") : data.ar ? "AR or Computer" : "AR + Computer") : ""),
          h("button", { class: "main", type: "button", disabled: arOnly && !data.ar, onclick: () => DawnPoker.openTable(t.id, arOnly) }, data.seatedAt === t.id ? "Back to Your Seat" : arOnly ? "Play in AR" : "Take a Seat"));
      }));
    }];
  }

  // ---------- THE CASINO TAB ----------
  const PANES = [["wheel", "Daily Wheel"], ["slots", "Dawn Slots"], ["arcade", "Arcade"], ["tables", "Card Tables"]];
  function view() {
    const top = h("div", { class: "storetop castop" }), body = h("div", { class: "storebody casbody" });
    const lvlBox = h("div", { class: "caslvl" });
    const wallet = h("div", { class: "wallet" }), chBtn = h("button", { class: "arcchbtn", type: "button", onclick: () => Arcade.openChallenges() });
    const streak = h("div", { class: "casstreak" }), nav = h("div", { class: "chips casnav", role: "tablist", "aria-label": "Casino" }), holder = h("div", { class: "caspane" });
    top.append(h("div", { class: "shophead" }, h("h2", null, h("i", { class: "caslogo" }), "Dawn Casino"), h("div", { class: "casheadr" }, lvlBox, chBtn)));
    body.append(streak, holder);   // (its sections are in the tab bar up top: ui.js)
    const made = {}, make = { wheel: wheelPane, slots: slotsPane, arcade: () => Arcade.gamesPanel(), tables: tablesPane };
    let key = "", showing = "";
    return [[top, body], () => {
      if (!made[pane]) made[pane] = make[pane]();
      if (showing !== pane) { showing = pane; holder.replaceChildren(made[pane][0]); }
      made[pane][1]();
      const a = A(), due = Arcade.dailyDue(), k = [a.tokens, fmt(C.s.product), a.streak, a.day, due, Arcade.readyCount(), pane, Arcade.bestStreak(), Math.floor(a.cxp)].join("|");
      const nx = streak.querySelector(".casnext"); if (nx) nx.textContent = Arcade.untilTomorrow();
      if (k === key) return; key = k;
      wallet.replaceChildren(
        h("span", { class: "coin tok" }, h("i", { class: "dtoken" }), h("b", null, fmt(a.tokens)), h("small", null, "Dawn Tokens")),
        h("span", { class: "coin dust" }, h("b", null, fmt(C.s.product)), h("small", null, "David Dust")));
      // YOUR CASINO LEVEL
      const cl = C.casinoLevel(), nr = C.casinoReward(cl.level + 1);
      lvlBox.replaceChildren(h("span", { class: "caslvlnum" }, h("small", null, "Casino"), h("b", null, String(cl.level))),
        h("span", { class: "caslvlbar" }, h("small", null, cl.need ? plain(`${fmt(Math.floor(cl.into))} / ${fmt(cl.need)} Casino XP`) : "Top Level"), h("i", null, h("u", { style: `width:${cl.need ? cl.into / cl.need * 100 : 100}%` })),
          cl.need ? h("small", { class: "caslvlnext" }, plain(`Next: ${nr.tokens} Dawn Tokens${nr.dust ? " and David Dust" : ""}`)) : ""));
      lvlBox.title = "Your Casino Level: earn Casino XP for everything you play in the Casino";
      chBtn.replaceChildren(h("span", null, "Challenges"), Arcade.readyCount() ? h("i", { class: "arcbadge" }, String(Arcade.readyCount())) : "");
      // YOUR LOGIN STREAK, on its own
      const n = Arcade.streakNow();
      streak.replaceChildren(
        h("div", { class: "casflame" + (n ? " lit" : ""), "aria-hidden": "true" }, h("i"), h("b", null, String(n))),
        h("div", { class: "casstreaktext" }, h("small", null, "Login Streak"), h("b", null, `${n} Day${n === 1 ? "" : "s"} in a Row`),
          h("span", null, plain(`Best: ${Arcade.bestStreak()} day${Arcade.bestStreak() === 1 ? "" : "s"} · ${a.days} day${a.days === 1 ? "" : "s"} in all`))),
        Arcade.dayTiles(),
        due ? h("button", { class: "main arcclaim", type: "button", onclick: () => Arcade.showDaily(true) }, "Claim Today's Tokens")
          : h("span", { class: "arcwait" }, h("small", null, plain("Next tokens in ")), h("b", { class: "casnext" }, Arcade.untilTomorrow())));
      nav.replaceChildren(...PANES.map(([id, label]) => h("button", { type: "button", role: "tab", "aria-selected": String(pane === id), class: pane === id ? "on" : "",
        onclick: () => { pane = id; key = ""; host.draw(); } }, label, id === "wheel" && C.wheelReady() ? h("i", { class: "casdot" }) : "")));
    }];
  }
  function init(api) {
    host = api; C = api.C;
    C.onCasinoLevel = (L, r) => { host.sfx("a-level"); host.say(`Casino Level ${L}! +${r.tokens} Dawn Tokens${r.dust ? ` and ${fmt(r.dust)} David Dust` : ""}`); host.save(); };
  }
  return { init, view, badge: () => (C && C.s.dawnos.won && C.wheelReady() ? 1 : 0), show: id => { pane = id; }, pane: () => pane,
    sections: () => PANES.map(([id, label]) => [id, label, id === "wheel" && C.wheelReady() ? "1" : ""]) };
})();
