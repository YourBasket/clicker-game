/* THE DAWN ARCADE (after Dawnos): five games played with Dawn Tokens, paying out in David Dust.
   - Dawn Tokens come from the daily login (a popup the first time you open the game each day) and from challenges.
   - Every game costs 1 Dawn Token. What you pick up in a game is real David Dust, added as you play.
   - Challenges are simple goals with rewards: Dawn Tokens, David Dust, chat GIFs, banners and a cursor.
   The games are in arcade-games.js. Progress is saved in Core.s.arcade (see core.js). */
"use strict";
const Arcade = (() => {
  let host = null, C = null;
  const A = () => C.s.arcade, fmt = n => C.fmt(n);
  const GAMES = ArcadeGames.LIST;

  // ---------- the daily login: 7 days, then it starts again. Miss a day and it starts again from day 1 ----------
  const DAILY = [{ tokens: 2 }, { tokens: 2 }, { tokens: 3 }, { tokens: 2, dust: 200 }, { tokens: 3 }, { tokens: 3, dust: 300 }, { tokens: 5, dust: 600 }];   // (a little less since the Doomsdawn update)
  const dayStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayStr(d); };
  const dailyDue = () => C.s.dawnos.won && A().day !== dayStr();
  // which day of the 7 is next (or today's, once claimed)
  function dayIndex() {
    const a = A();
    if (a.day === dayStr()) return (a.streak - 1) % 7;
    return a.day === yesterday() ? a.streak % 7 : 0;
  }
  const streakGoesOn = () => A().day === yesterday();
  function untilTomorrow() {
    const n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), s = Math.max(0, Math.floor((t - n) / 1000));
    return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }
  function claimDaily() {
    if (!dailyDue()) return null;
    const a = A(), i = dayIndex(), r = DAILY[i];
    a.streak = streakGoesOn() ? a.streak + 1 : 1;
    a.day = dayStr(); a.days++;
    stat("max:streak", a.streak, true);
    give(r); C.casinoXp?.(GAME.casino.xp.for.daily);
    host.save(); host.draw();
    return r;
  }

  // ---------- David Dust ----------
  // daily and challenge rewards: counted in seconds of your David Dust (never less than 100K a second)
  const unit = () => Math.max(1e5, Math.round(C.productRate()));
  // in the games, each speck is worth a fifth of a second of it (at least 20K), and less again in some games
  const GAME_SHARE = { dawnman: 1, invaders: 1, dawnout: 1, dawntris: 1, snake: .3 };
  const playUnit = id => Math.max(2.5e4, Math.round(C.productRate() * .25)) * (GAME_SHARE[id] ?? 1);   // (a bit more since the New Dawnyears Update: was .2)
  function give(r) {
    const a = A();
    if (r.tokens) a.tokens = Math.min(9999, a.tokens + r.tokens);
    if (r.dust) { const n = r.dust * unit(); C.s.product += n; a.earned += n; }
    if (r.look && !C.s.look.owned.includes(r.look)) { C.s.look.owned.push(r.look); host.lookChanged(COSMETICS.get(r.look)); }
  }

  // ---------- stats and challenges ----------
  const st = k => A().stats[k] || 0;
  function stat(key, n, quiet) {
    const s = A().stats;
    const xp = GAME.casino?.xp?.for?.[key]; if (xp) C.casinoXp?.(xp * n);   // (Casino XP: core.js)
    if (key.startsWith("max:")) { if (n > (s[key] || 0)) s[key] = n; } else s[key] = (s[key] || 0) + n;
    if (!quiet) checkDone();
  }
  const CHALLENGES = [
    { id: "insert-coin", name: "Insert Coin", desc: "Play your first arcade game.", goal: 1, of: () => st("played"), reward: { tokens: 2 } },
    { id: "try-all", name: "Try Them All", desc: "Play all five arcade games.", goal: 5, of: () => GAMES.filter(g => st("g_" + g.id) > 0).length, reward: { tokens: 3 } },
    { id: "dust-muncher", name: "Dust Muncher", desc: "Eat 500 specks of David Dust in Dawn-Man.", goal: 500, of: () => st("pm_dots"), reward: { look: "gif-dawn-man" } },
    { id: "ghost-hunter", name: "Ghost Hunter", desc: "Eat 15 Dawn Ghosts in Dawn-Man.", goal: 15, of: () => st("pm_ghosts"), reward: { look: "gif-dawn-ghosts" } },
    { id: "clean-sweep", name: "Clean Sweep", desc: "Clear a whole board in Dawn-Man.", goal: 1, of: () => st("pm_levels"), reward: { look: "banner-haunted-maze" } },
    { id: "invasion-over", name: "Invasion Over", desc: "Shoot 150 Invader Dawns.", goal: 150, of: () => st("si_kills"), reward: { look: "gif-invader-dawn" } },
    { id: "good-catch", name: "Good Catch", desc: "Catch 100 falling David Dust in Dawn Invaders.", goal: 100, of: () => st("si_caught"), reward: { dust: 300 } },
    { id: "saucer-snatcher", name: "Saucer Snatcher", desc: "Shoot down 3 Dawnos Saucers.", goal: 3, of: () => st("si_ufo"), reward: { tokens: 2 } },
    { id: "brick-by-brick", name: "Brick by Brick", desc: "Break 200 bricks in Dawnout.", goal: 200, of: () => st("bo_bricks"), reward: { look: "banner-brick-wall" } },
    { id: "wall-breaker", name: "Wall Breaker", desc: "Clear a whole wall in Dawnout.", goal: 1, of: () => st("bo_levels"), reward: { look: "cursor-joystick" } },
    { id: "line-up", name: "Line Up", desc: "Clear 50 lines in Dawntris.", goal: 50, of: () => st("tt_lines"), reward: { look: "gif-dawntris" } },
    { id: "dawntris", name: "Dawntris!", desc: "Clear 4 lines at once in Dawntris.", goal: 1, of: () => st("tt_tetris"), reward: { look: "banner-falling-blocks" } },
    { id: "long-dawn", name: "Long Dawn", desc: "Grow Dawn Snake to 25 long.", goal: 25, of: () => st("max:sn_len"), reward: { look: "gif-snake-dawn" } },
    { id: "arcade-regular", name: "Arcade Regular", desc: "Play 25 arcade games.", goal: 25, of: () => st("played"), reward: { look: "banner-arcade-neon" } },
    { id: "every-day", name: "Every Day Dawn", desc: "Claim your daily Dawn Tokens on 7 days.", goal: 7, of: () => A().days, reward: { look: "banner-token-gold" } },
    { id: "dust-tycoon", name: "Dust Tycoon", desc: "Pick up 5,000 David Dust in the arcade.", goal: 5000, of: () => st("dust"), reward: { dust: 1500, tokens: 3 } },
    // ---- the rest of the Casino ----
    { id: "lucky-spin", group: "wheel", name: "Lucky Spin", desc: "Spin the Daily Wheel.", goal: 1, of: () => st("wheel_spins"), reward: { tokens: 2 } },
    { id: "wheel-week", group: "wheel", name: "Wheel of the Week", desc: "Spin the Daily Wheel on 7 days.", goal: 7, of: () => st("wheel_spins"), reward: { tokens: 6, dust: 900 } },
    { id: "jackpot", group: "wheel", name: "Jackpot!", desc: "Land on the Daily Wheel's jackpot.", goal: 1, of: () => st("wheel_jackpots"), reward: { tokens: 5 } },
    { id: "first-pull", group: "slots", name: "First Pull", desc: "Spin Dawn Slots.", goal: 1, of: () => st("sl_spins"), reward: { tokens: 1 } },
    { id: "slot-regular", group: "slots", name: "Slot Regular", desc: "Spin Dawn Slots 50 times.", goal: 50, of: () => st("sl_spins"), reward: { tokens: 6 } },
    { id: "three-alike", group: "slots", name: "Three Alike", desc: "Line up three of a kind in Dawn Slots.", goal: 1, of: () => st("sl_three"), reward: { dust: 600 } },
    { id: "big-win", group: "slots", name: "Big Win", desc: "Win 36 times your bet or more on one spin of Dawn Slots.", goal: 36, of: () => st("max:sl_mult"), reward: { tokens: 4, dust: 1200 } },
    { id: "all-davids", group: "slots", name: "All Davids", desc: "Line up three Davids in Dawn Slots.", goal: 1, of: () => st("sl_david3"), reward: { tokens: 15, dust: 3600 } },
    { id: "card-sharp", group: "cards", name: "Card Sharp", desc: "Play 10 hands of Dawn Poker.", goal: 10, of: () => st("pk_hands"), reward: { tokens: 3 } },
    { id: "winning-hand", group: "cards", name: "Winning Hand", desc: "Win a pot at Dawn Poker.", goal: 1, of: () => st("pk_wins"), reward: { tokens: 2 } },
    { id: "twenty-one", group: "cards", name: "Twenty-One", desc: "Get a blackjack at Dawn Jack.", goal: 1, of: () => st("bj_blackjacks"), reward: { dust: 600 } },
    { id: "table-regular", group: "cards", name: "Table Regular", desc: "Play 50 hands at the card tables (Dawn Poker or Dawn Jack).", goal: 50, of: () => st("pk_hands") + st("bj_rounds"), reward: { tokens: 7 } },
    { id: "dressed-up", group: "cards", name: "Dressed Up", desc: "Equip a card deck of your own in the Locker.", goal: 1, of: () => (C.s.look.equip.deck || "deck-classic") !== "deck-classic" ? 1 : 0, reward: { tokens: 2 } },
    { id: "the-house", group: "cards", name: "The House", desc: "Host a table with your own felt on it (whoever's been sitting there the longest is the host).", goal: 1, of: () => st("host_felt"), reward: { tokens: 2 } },
    { id: "week-streak", group: "login", name: "Week Streak", desc: "Log in 7 days in a row.", goal: 7, of: () => st("max:streak"), reward: { tokens: 5 } },
    { id: "two-weeks", group: "login", name: "Two Weeks Strong", desc: "Log in 14 days in a row.", goal: 14, of: () => st("max:streak"), reward: { tokens: 9, dust: 1800 } },
  ];
  CHALLENGES.forEach(c => { c.group = c.group || "arcade"; });
  const GROUPS = [["login", "Daily Login"], ["wheel", "Daily Wheel"], ["slots", "Dawn Slots"], ["arcade", "Arcade"], ["cards", "Card Tables"]];
  const done = c => c.of() >= c.goal, claimed = c => A().claimed.includes(c.id), ready = c => done(c) && !claimed(c);
  const readyCount = () => CHALLENGES.filter(ready).length;
  const told = new Set();
  function checkDone() {
    for (const c of CHALLENGES) if (ready(c) && !told.has(c.id)) { told.add(c.id); if (host.achieve) host.achieve(c.name, () => openChallenges()); else { toast(`Challenge complete: ${c.name}! Claim it in Challenges.`); host.sfx("a-bonus"); } }
  }
  function claim(c) {
    if (!ready(c)) return;
    A().claimed.push(c.id);
    give(c.reward); C.casinoXp?.(GAME.casino.xp.for.challenge);
    host.sfx("a-token");
    host.say(`Claimed ${c.name}: ${rewardWords(c.reward)}`);
    host.save(); host.draw(); drawChallenges();
  }
  function rewardWords(r) {
    const out = [];
    if (r.tokens) out.push(`${r.tokens} Dawn Token${r.tokens > 1 ? "s" : ""}`);
    if (r.dust) out.push(`${fmt(r.dust * unit())} David Dust`);
    if (r.look) { const c = COSMETICS.get(r.look); out.push(`${c.name} (${{ gif: "chat GIF", banner: "banner", cursor: "cursor" }[c.kind] || c.kind})`); }
    return out.join(" and ");
  }
  // the reward, as little pictures
  function rewardArt(r) {
    const box = h("div", { class: "arcreward" });
    if (r.tokens) box.append(h("span", { class: "arcrw" }, h("i", { class: "dtoken" }), h("b", null, `${r.tokens}`)));
    if (r.dust) box.append(h("span", { class: "arcrw" }, h("i", { class: "coinicon dustc" }), h("b", null, fmt(r.dust * unit()))));
    if (r.look) { const c = COSMETICS.get(r.look); box.append(h("span", { class: "arcrw look k-" + c.kind, title: c.name }, host.itemArt(c), h("b", null, c.name))); }
    return box;
  }
  function toast(t) { host.say(t); }

  // ---------- the Arcade tab ----------
  function view() {
    const top = h("div", { class: "storetop arctop" }), body = h("div", { class: "storebody arcbody" });
    let key = "";
    const cards = GAMES.map(g => {
      const cv = h("canvas", { class: "arccover", width: 320, height: 150, "aria-hidden": "true" });
      const best = h("small", { class: "arcbest" }), btn = h("button", { class: "arcplaybtn", onclick: () => play(g.id) });
      const card = h("div", { class: "arcgame", style: `--gc:${g.color}` }, cv,
        h("div", { class: "arcinfo" },
          h("div", { class: "arcname" }, h("b", null, g.name), h("small", null, `Inspired by ${g.inspired}`)),
          h("p", null, plain(g.blurb)),
          h("div", { class: "arcfoot" }, best, btn)));
      return { g, cv, best, btn, card };
    });
    // the covers move a little while the Arcade tab is open (they stop once it's closed)
    let last = 0;
    const animate = now => {
      if (!cards[0].cv.isConnected && last) return;
      if (now - last > 70) { last = now; for (const c of cards) if (c.cv.isConnected) ArcadeGames.cover(c.g.id, c.cv.getContext("2d"), c.cv.width, c.cv.height, now / 1000); }
      requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
    const dailyBox = h("div", { class: "arcdaily" }), chBtn = h("button", { class: "arcchbtn", onclick: openChallenges }), wallet = h("div", { class: "wallet" });
    top.append(h("div", { class: "shophead" }, h("h2", null, h("i", { class: "arclogo" }), "Arcade"), wallet),
      h("div", { class: "arcbar" }, dailyBox, chBtn));
    body.append(h("p", { class: "storeintro" }, plain("Every game costs 1 Dawn Token. Everything you pick up while you play is real David Dust, added as you go.")),
      h("div", { class: "arcgrid" }, cards.map(c => c.card)), h("p", { class: "arcvalue" }));
    return [[top, body], () => {
      const a = A(), k = [a.tokens, a.day, a.streak, readyCount(), fmt(C.s.product), fmt(unit()), Object.values(a.stats).join(","), a.claimed.length].join("|");
      dailyBox.querySelector(".arcnext") && (dailyBox.querySelector(".arcnext").textContent = dailyDue() ? "" : untilTomorrow());
      if (k === key) return;
      key = k;
      wallet.replaceChildren(
        h("span", { class: "coin tok" }, h("i", { class: "dtoken" }), h("b", null, fmt(a.tokens)), h("small", null, "Dawn Tokens")),
        h("span", { class: "coin dust" }, h("b", null, fmt(C.s.product)), h("small", null, "David Dust")));
      // the daily login: all seven days across the top (claimed, today, still to come)
      dailyBox.replaceChildren(h("div", { class: "arcdayhead" }, h("b", null, `Daily Login · ${a.streak || 0} Day Streak`),
          dailyDue() ? h("button", { class: "arcclaim", onclick: () => showDaily(true) }, "Claim Today's Tokens")
            : h("span", { class: "arcwait" }, h("small", null, "Next tokens in "), h("b", { class: "arcnext" }, untilTomorrow()))),
        dayTiles(false));
      chBtn.replaceChildren(h("span", null, "Challenges"), readyCount() ? h("i", { class: "arcbadge" }, String(readyCount())) : "");
      for (const c of cards) {
        const b = st("max:" + { dawnman: "pm_score", invaders: "si_score", dawnout: "bo_score", dawntris: "tt_score", snake: "sn_len" }[c.g.id]);
        c.best.textContent = b ? (c.g.id === "snake" ? `Longest: ${fmt(b)}` : `Best: ${fmt(b)}`) : "Not played yet";
        c.btn.replaceChildren(a.tokens > 0 ? h("span", null, "Play") : h("span", null, "Need a Token"), h("i", { class: "dtoken" }), h("b", null, "1"));
        c.btn.classList.toggle("off", a.tokens < 1);
      }
      body.querySelector(".arcvalue").replaceChildren(plain(`Right now each speck of David Dust you pick up is worth about ${fmt(playUnit("dawnman"))} David Dust (less in Dawn Snake). It goes up as your David Dust per second does.`));
    }];
  }
  // THE CASINO's arcade: just the games (the Casino tab has the wallet, the login streak and the challenges)
  function gamesPanel() {
    const cards = GAMES.map(g => {
      const cv = h("canvas", { class: "arccover", width: 320, height: 150, "aria-hidden": "true" });
      const best = h("small", { class: "arcbest" }), btn = h("button", { class: "arcplaybtn", onclick: () => play(g.id) });
      const card = h("div", { class: "arcgame", style: `--gc:${g.color}` }, cv,
        h("div", { class: "arcinfo" },
          h("div", { class: "arcname" }, h("b", null, g.name), h("small", null, `Inspired by ${g.inspired}`)),
          h("p", null, plain(g.blurb)),
          h("div", { class: "arcfoot" }, best, btn)));
      return { g, cv, best, btn, card };
    });
    let last = 0;
    const animate = now => {
      if (!cards[0].cv.isConnected && last) return;
      if (now - last > 70) { last = now; for (const c of cards) if (c.cv.isConnected) ArcadeGames.cover(c.g.id, c.cv.getContext("2d"), c.cv.width, c.cv.height, now / 1000); }
      requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
    const value = h("p", { class: "arcvalue" });
    const node = h("div", { class: "casarcade" }, h("p", { class: "storeintro" }, plain("Every game costs 1 Dawn Token. Everything you pick up while you play is real David Dust, added as you go.")),
      h("div", { class: "arcgrid" }, cards.map(c => c.card)), value);
    let key = "";
    return [node, () => {
      const a = A(), k = [a.tokens, Object.values(a.stats).join(","), fmt(unit())].join("|");
      if (k === key) return; key = k;
      for (const c of cards) {
        const b = st("max:" + { dawnman: "pm_score", invaders: "si_score", dawnout: "bo_score", dawntris: "tt_score", snake: "sn_len" }[c.g.id]);
        c.best.textContent = b ? (c.g.id === "snake" ? `Longest: ${fmt(b)}` : `Best: ${fmt(b)}`) : "Not played yet";
        c.btn.replaceChildren(a.tokens > 0 ? h("span", null, "Play") : h("span", null, "Need a Token"), h("i", { class: "dtoken" }), h("b", null, "1"));
        c.btn.classList.toggle("off", a.tokens < 1);
      }
      value.replaceChildren(plain(`Right now each speck of David Dust you pick up is worth about ${fmt(playUnit("dawnman"))} David Dust (less in Dawn Snake). It goes up as your David Dust per second does.`));
    }];
  }
  // the days on the 7-day track: claimed, today's, still to come
  function dotClass(i) {
    const now = dayIndex(), claimedToday = !dailyDue();
    if (i < now || (i === now && claimedToday)) return "got";
    return i === now ? "today" : "";
  }

  // ---------- playing a game ----------
  let dlg = null, run = null;
  const KEYS = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
    Space: "fire", Enter: "action", KeyX: "rotate", KeyZ: "rotateleft", ControlLeft: "rotateleft", ControlRight: "rotateleft", KeyC: "hold", ShiftLeft: "hold", ShiftRight: "hold" };
  function build() {
    dlg = h("dialog", { class: "arcplay", "aria-label": "Arcade game" });
    dlg.oncancel = e => e.preventDefault();   // Escape pauses instead (below), it never just closes the game
    document.body.append(dlg);
    addEventListener("keydown", e => {
      if (!run || !dlg.open) return;
      if (e.code === "KeyP" || e.code === "Escape") { e.preventDefault(); if (!run.over) pause(!run.paused); return; }
      const k = KEYS[e.code];
      if (!k) return;
      e.preventDefault();
      if (run.paused || run.over) { if (run.over && (e.code === "Enter")) again(); return; }
      if (!e.repeat) run.game.key(k, true);
    });
    addEventListener("keyup", e => { const k = KEYS[e.code]; if (k && run && dlg.open) run.game.key(k, false); });
    addEventListener("blur", () => { if (run && !run.over && dlg.open) pause(true); });
    document.addEventListener("visibilitychange", () => { if (document.hidden && run && !run.over && dlg.open) pause(true); });
  }
  function play(id) {
    const g = GAMES.find(x => x.id === id);
    if (!g || !C.s.dawnos.won) return;
    if (A().tokens < 1) return host.say("You need a Dawn Token to play. You get more each day, and from challenges.");
    if (!dlg) build();
    A().tokens--; C.evStat("arcade");
    stat("played", 1, true); stat("g_" + id, 1, true);
    host.save(); host.draw();
    start(g);
  }
  function start(g) {
    if (run) stopLoop();
    const unitNow = playUnit(g.id);
    run = { g, units: 0, dust: 0, unit: unitNow, paused: false, over: false, t: 0, last: performance.now(), saveT: 0, pops: [] };
    const api = {
      dust(units, x, y) {
        if (!(units > 0) || !run || run.over) return;
        const n = units * run.unit;
        run.units += units; run.dust += n; C.s.product += n; A().earned += n;
        stat("dust", units, true);
        if (x != null) run.pops.push({ x, y, s: "+" + fmt(n), t: 0 });
        pulse();
      },
      stat(k, n) { if (run && !run.over) stat(k, n); },
      sfx(n) { host.sfx(n); },
      over() { if (run && !run.over) { run.over = true; setTimeout(() => run && run.over && summary(), 1300); } },
    };
    run.game = g.make(api);
    const cv = h("canvas", { class: "arccanvas", width: run.game.W, height: run.game.H });
    cv.style.aspectRatio = `${run.game.W} / ${run.game.H}`;
    run.cv = cv; run.ctx = cv.getContext("2d");
    run.hud = h("div", { class: "archud" });
    const stage = h("div", { class: "arcstage" }, cv, h("div", { class: "arcover", hidden: true }));
    dlg.replaceChildren(
      h("div", { class: "arcplaytop" },
        h("b", { class: "arcpname", style: `--gc:${g.color}` }, g.name),
        run.hud,
        h("div", { class: "arcbtns" },
          h("button", { class: "arcsmall", onclick: () => !run.over && pause(!run.paused) }, "Pause"),
          h("button", { class: "arcsmall", onclick: quit }, "Quit"))),
      stage,
      h("p", { class: "arckeys" }, plain(g.keys + ". P to pause.")),
      pad(g.pad));
    pointers(cv);
    if (!dlg.open) dlg.showModal();
    fit();
    Music.hold(null, .4);
    drawHud(true);
    loop();
  }
  // touch screens: buttons under the game
  function pad(kind) {
    if (!matchMedia("(pointer: coarse)").matches) return "";
    const b = (label, k, cls = "") => {
      const el = h("button", { class: "arcpadbtn " + cls, "aria-label": k }, label);
      const down = e => { e.preventDefault(); if (run && !run.paused && !run.over) run.game.key(k, true); el.classList.add("on"); };
      const up = e => { e.preventDefault(); if (run) run.game.key(k, false); el.classList.remove("on"); };
      el.onpointerdown = down; el.onpointerup = up; el.onpointerleave = up; el.onpointercancel = up;
      return el;
    };
    const rows = {
      dpad: [h("div", { class: "arcdpad" }, b("▲", "up", "u"), b("◀", "left", "l"), b("▶", "right", "r"), b("▼", "down", "d"))],
      shooter: [b("◀", "left"), b("Fire", "fire", "big"), b("▶", "right")],
      paddle: [b("◀", "left"), b("Launch", "action", "big"), b("▶", "right")],
      blocks: [b("◀", "left"), b("▶", "right"), b("↻", "up"), b("▼", "down"), b("Drop", "fire", "big"), b("Hold", "hold")],
    }[kind] || [];
    return h("div", { class: "arcpad " + kind }, rows);
  }
  function pointers(cv) {
    let from = null;
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * run.game.W, (e.clientY - r.top) / r.height * run.game.H]; };
    cv.onpointerdown = e => { if (!run || run.paused || run.over) return; cv.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY]; run.game.pointer?.("down", ...pos(e)); };
    cv.onpointermove = e => { if (!run || run.paused || run.over) return; if (e.pointerType === "mouse" || from) run.game.pointer?.("move", ...pos(e)); };
    cv.onpointerup = e => {
      if (!run || run.paused || run.over) return;
      run.game.pointer?.("up", ...pos(e));
      if (from) {   // a swipe turns, a tap does the game's action
        const dx = e.clientX - from[0], dy = e.clientY - from[1];
        if (Math.hypot(dx, dy) > 24) run.game.swipe?.(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
        else run.game.tap?.();
      }
      from = null;
    };
  }
  // draw at the size the game is shown, in real screen pixels, so it stays sharp
  function fit() {
    if (!run) return;
    // the biggest size that fits the space, keeping the game's shape
    const box = run.cv.parentElement.getBoundingClientRect(), z = Math.min(box.width / run.game.W, box.height / run.game.H) || 1;
    run.cv.style.width = Math.floor(run.game.W * z) + "px"; run.cv.style.height = Math.floor(run.game.H * z) + "px";
    const k = Math.max(1, Math.min(4, z * Math.min(2, devicePixelRatio || 1)));
    const w = Math.round(run.game.W * k), hh = Math.round(run.game.H * k);
    if (run.cv.width !== w || run.cv.height !== hh) { run.cv.width = w; run.cv.height = hh; }
    run.ctx.setTransform(k, 0, 0, k, 0, 0);
    ArcadeGames.setRes(k);
  }
  addEventListener("resize", () => requestAnimationFrame(fit));
  let raf = 0;
  function loop() {
    cancelAnimationFrame(raf);
    const frame = now => {
      if (!run) return;
      const dt = Math.min(1 / 30, (now - run.last) / 1000); run.last = now;
      if (!run.paused) {
        run.t += dt; run.game.update(dt);
        for (const p of run.pops) p.t += dt;
        run.pops = run.pops.filter(p => p.t < 1.1);
        run.saveT += dt; if (run.saveT > 5) { run.saveT = 0; host.save(); }
      }
      const ctx = run.ctx;
      run.game.draw(ctx, run.t);
      for (const p of run.pops) { ctx.save(); ctx.globalAlpha = Math.min(1, 1.6 - p.t * 1.4); ctx.font = "800 15px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.strokeStyle = "#000b"; const y = p.y - p.t * 34; ctx.strokeText(p.s, p.x, y); ctx.fillStyle = "#ffcf7a"; ctx.fillText(p.s, p.x, y); ctx.restore(); }
      drawHud();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }
  function stopLoop() { cancelAnimationFrame(raf); raf = 0; }
  let hudKey = "", pulseT = 0;
  function pulse() { pulseT = performance.now(); }
  function drawHud(force) {
    const s = run.game.hud(), k = [s.score, s.lives, s.level, fmt(run.dust)].join("|");
    run.hud.classList.toggle("pulse", performance.now() - pulseT < 250);
    if (k === hudKey && !force) return;
    hudKey = k;
    run.hud.replaceChildren(
      h("span", null, h("small", null, "Score"), h("b", null, fmt(s.score))),
      s.lives != null ? h("span", null, h("small", null, "Lives"), h("b", { class: "arclives" }, "♥".repeat(Math.max(0, s.lives)) || "—")) : "",
      h("span", null, h("small", null, s.levelName || "Level"), h("b", null, String(s.level))),
      h("span", { class: "arcdust" }, h("i", { class: "coinicon dustc" }), h("small", null, "David Dust"), h("b", null, "+" + fmt(run.dust))));
  }
  function pause(on) {
    if (!run || run.over) return;
    run.paused = on;
    const ov = dlg.querySelector(".arcover");
    ov.hidden = !on;
    if (on) ov.replaceChildren(h("div", { class: "arcpanel" }, h("h2", null, "Paused"),
      h("p", null, plain(`You've picked up ${fmt(run.dust)} David Dust so far. It's already yours.`)),
      h("div", { class: "row" }, h("button", { onclick: quit }, "Quit"), h("button", { class: "main", onclick: () => pause(false) }, "Keep Playing"))));
    else run.last = performance.now();
  }
  function summary() {
    if (!run) return;
    host.save(); host.draw();
    const g = run.g, s = run.game.hud(), ov = dlg.querySelector(".arcover"), ready = readyCount();
    ov.hidden = false;
    ov.replaceChildren(h("div", { class: "arcpanel over" },
      h("h2", null, "Game Over"),
      h("div", { class: "arcsum" },
        h("span", null, h("small", null, "Score"), h("b", null, fmt(s.score))),
        h("span", { class: "dust" }, h("small", null, "David Dust Earned"), h("b", null, fmt(run.dust)))),
      ready ? h("button", { class: "arcready", onclick: () => { close(); openChallenges(); } }, h("span", null, plain(`${ready} challenge${ready > 1 ? "s" : ""} ready to claim`)), h("b", null, "Claim")) : "",
      h("div", { class: "row" },
        h("button", { onclick: close }, "Back to the Arcade"),
        h("button", { class: "main" + (A().tokens < 1 ? " off" : ""), onclick: again }, h("span", null, "Play Again"), h("i", { class: "dtoken" }), h("b", null, "1"))),
      h("small", { class: "arcleft" }, plain(`You have ${A().tokens} Dawn Token${A().tokens === 1 ? "" : "s"}.`))));
  }
  function again() {
    if (!run) return;
    if (A().tokens < 1) return host.say("You're out of Dawn Tokens. You get more tomorrow, and from challenges.");
    const g = run.g;
    A().tokens--; C.evStat("arcade"); stat("played", 1, true); stat("g_" + g.id, 1, true); host.save(); host.draw();
    start(g);
  }
  function quit() {
    if (!run) return close();
    if (!run.over && !confirm(`Quit ${run.g.name}? You keep the ${fmt(run.dust)} David Dust you've picked up.`)) return;
    close();
  }
  function close() {
    stopLoop();
    if (run) { checkDone(); run = null; }
    if (dlg?.open) dlg.close();
    Music.release(.6);
    host.save(); host.draw();
  }

  // ---------- the daily login popup ----------
  let daily = null;
  function dayTiles(claimingNow) {
    const now = dayIndex(), got = !dailyDue();
    return h("div", { class: "arcdays" }, DAILY.map((r, i) => {
      const state = i < now || (i === now && got) ? "got" : i === now ? "today" : "";
      return h("div", { class: "arcday " + state + (i === 6 ? " big" : "") },
        h("small", null, `Day ${i + 1}`),
        h("div", { class: "arcdayart" }, h("i", { class: "dtoken" }), h("b", null, `×${r.tokens}`)),
        r.dust ? h("span", { class: "arcdaydust" }, h("i", { class: "coinicon dustc" }), fmt(r.dust * unit())) : h("span", { class: "arcdaydust none" }, "Tokens"),
        state === "got" ? h("i", { class: "arccheck" }, "✓") : "");
    }));
  }
  function showDaily(fromTab) {
    if (!dailyDue()) return;
    if (!daily) { daily = h("dialog", { class: "arcdlg arcdailydlg", "aria-label": "Daily Dawn Tokens" }); daily.oncancel = e => e.preventDefault(); document.body.append(daily); }
    const i = dayIndex(), r = DAILY[i], broke = A().day && !streakGoesOn() && A().streak > 0;
    const btn = h("button", { class: "main arcbigbtn", onclick: () => {
      const got = claimDaily(); if (!got) return daily.close();
      host.sfx("a-token");
      fly(btn, got.tokens);
      daily.replaceChildren(h("div", { class: "arcdhead" }, h("i", { class: "dtoken huge" }), h("h2", null, "Tokens Claimed!")),
        h("p", null, plain(`You got ${got.tokens} Dawn Tokens${got.dust ? ` and ${fmt(got.dust * unit())} David Dust` : ""}. You have ${A().tokens} Dawn Tokens now. Come back tomorrow for day ${(dayIndex() + 1) % 7 + 1}.`)),
        dayTiles(),
        h("div", { class: "row" }, h("button", { onclick: () => daily.close() }, "Later"), h("button", { class: "main", onclick: () => { daily.close(); host.openTab(); } }, "Open the Casino")));
    } }, h("span", null, "Claim"), h("i", { class: "dtoken" }), h("b", null, `×${r.tokens}`));
    daily.replaceChildren(
      h("div", { class: "arcdhead" }, h("i", { class: "dtoken huge spin" }), h("h2", null, "Daily Dawn Tokens"), h("small", null, `Day ${i + 1} of 7`)),
      h("p", null, plain(broke ? "Your streak started over, but here are today's Dawn Tokens. Come back every day for bigger rewards. Day 7 is the best one!"
        : "Here are today's Dawn Tokens for the Casino. Come back every day for bigger rewards. Day 7 is the best one!")),
      dayTiles(),
      h("div", { class: "row" }, btn));
    if (!daily.open) daily.showModal();
  }
  // tokens flying up from the button
  function fly(from, n) {
    const r = from.getBoundingClientRect();
    for (let k = 0; k < Math.min(10, n + 2); k++) {
      const t = h("i", { class: "dtoken arcfly", style: `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px` });
      document.body.append(t);
      const a = t.animate([{ translate: "0 0", scale: .6, opacity: 1 }, { translate: `${(Math.random() - .5) * 260}px ${-120 - Math.random() * 160}px`, scale: 1.3, opacity: 0, rotate: `${Math.random() * 720 - 360}deg` }],
        { duration: 900 + Math.random() * 400, delay: k * 40, easing: "cubic-bezier(.2,.8,.3,1)", fill: "both" });
      a.onfinish = () => t.remove();
    }
  }
  // the first time you open the game each day (waits until nothing else is on screen)
  function watchDaily() {
    const tick = () => {
      if (dailyDue() && !host.busy() && !run && !(daily && daily.open)) showDaily();
      setTimeout(tick, dailyDue() ? 1500 : 30000);
    };
    setTimeout(tick, 2500);
  }

  // ---------- the challenges window: daily login progress and every challenge ----------
  let chal = null;
  function openChallenges() {
    if (!chal) {
      chal = h("dialog", { class: "arcdlg arcchal", "aria-label": "Challenges" });
      chal.onclick = e => { if (e.target === chal) chal.close(); };
      document.body.append(chal);
    }
    drawChallenges();
    if (!chal.open) chal.showModal();
  }
  function drawChallenges() {
    if (!chal) return;
    const sorted = [...CHALLENGES].sort((a, b) => (ready(b) - ready(a)) || (claimed(a) - claimed(b)));
    const a = A();
    chal.replaceChildren(
      h("div", { class: "arcchead" }, h("h2", null, h("i", { class: "arclogo" }), "Casino Challenges"), h("button", { class: "arcsmall", onclick: () => chal.close() }, "Close")),
      h("div", { class: "arccbody" },
        h("section", { class: "arcsec" },
          h("h3", null, "Daily Login"),
          h("p", { class: "arcstreak" }, plain(dailyDue()
            ? `Today's Dawn Tokens are waiting. ${streakGoesOn() ? `Your streak is ${a.streak} day${a.streak > 1 ? "s" : ""}.` : "Your streak starts today."}`
            : `Your streak is ${a.streak} day${a.streak > 1 ? "s" : ""}. Next Dawn Tokens in ${untilTomorrow()}. You've logged in ${a.days} day${a.days === 1 ? "" : "s"} in all.`)),
          dayTiles(),
          dailyDue() ? h("div", { class: "row" }, h("button", { class: "main", onclick: () => { chal.close(); showDaily(); } }, "Claim Today's Tokens")) : ""),
        ...GROUPS.map(([g, label]) => h("section", { class: "arcsec" },
          h("h3", null, `${label} · ${sorted.filter(c => c.group === g && claimed(c)).length} of ${sorted.filter(c => c.group === g).length} done`),
          h("div", { class: "arclist" }, sorted.filter(c => c.group === g).map(c => {
            const v = Math.min(c.goal, c.of()), state = claimed(c) ? "claimed" : ready(c) ? "ready" : "";
            return h("div", { class: "arcch " + state },
              h("div", { class: "arcchtext" }, h("b", null, c.name), h("span", null, plain(c.desc)),
                h("div", { class: "arcprog" }, h("i", { style: `width:${v / c.goal * 100}%` })), h("small", null, `${fmt(v)} / ${fmt(c.goal)}`)),
              rewardArt(c.reward),
              state === "claimed" ? h("span", { class: "arcdone" }, "✓ Claimed")
                : state === "ready" ? h("button", { class: "main arcclaimbtn", onclick: () => claim(c) }, "Claim")
                : h("span", { class: "arclock" }, "In Progress"));
          }))))));
  }

  // ---------- starting up ----------
  function init(api) {
    host = api; C = api.C;
    C.onCasinoStat = () => checkDone();   // (the Daily Wheel and Dawn Slots count toward challenges too)
    watchDaily();
  }
  // the login streak: today's (or what it'll be if you claim today), your best, and whether today's is claimed
  const streakNow = () => { const a = A(); return dailyDue() ? (streakGoesOn() ? a.streak : 0) : a.streak; };
  return { init, view, gamesPanel, play, openChallenges, showDaily, badge: () => (dailyDue() ? 1 : 0) + readyCount(), playing: () => !!run, CHALLENGES, DAILY,
    stat: (k, n = 1) => { stat(k, n); host.save(); }, check: checkDone, readyCount, dailyDue, dayTiles, untilTomorrow, streakNow, bestStreak: () => Math.max(st("max:streak"), A().streak), dayIndex, rewardArt, unit };
})();
