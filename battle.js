/* BATTLE (after Dawnos): DAWN WARS here, and SUPER DAWN BROS (bros.js), the 1v1 fight. Both earn Battle XP for one Battle Level.
   DAWN WARS: A 2D, top-down battle royale against other players, run on the Pi (battle.py).
   Every player is a Dawn (the one you're clicking as). Start with your fists, find weapons, health and shields, stay inside the
   ring as it closes in, and be the last Dawn standing. Matches fill up with bot Dawns, so there's always a battle.
   - You earn David Dust for every match (more for knockouts and placing high, the most for winning) and Battle XP for your own
     Battle Level (core.js: battleResult, battleLevel).
   - Controls: WASD or the arrow keys to move, the mouse to aim, click (or hold) to fire, E to swap for a weapon you're standing on.
     Phones: the left stick moves, the right stick aims and fires. */
"use strict";
const Battle = (() => {
  let host = null, C = null;
  const fmt = n => C.fmt(n), BT = () => GAME.battle;
  const R = 22, SPEED = 260;
  // everything Dawn: the weapons, Dawn Brew to heal, Compound D for a shield, Dawn crates and David Stones to hide behind, and the Dawnverse collapsing
  const GUNS = { fists: ["Dawn Slap", "#f2c9a8"], blaster: ["Dawn Blaster", "#ffd34a"], scatter: ["David Dust Scatter", "#ff9a2e"], rifle: ["Dawnchine Gun", "#7dffa8"], sniper: ["Dawnsenberg's Long Shot", "#7dd3fc"], launcher: ["David Stone Launcher", "#c084fc"] };
  const imgs = {};
  const img = src => { if (!src) return null; if (!imgs[src]) { const i = new Image(); i.src = src; imgs[src] = i; } return imgs[src].complete && imgs[src].naturalWidth ? imgs[src] : null; };
  const picOf = p => typeof p === "string" && p.startsWith("bot:") ? BT().bots[+p.slice(4)]?.[1] : p;

  // ---------- the Battle tab ----------
  let pane = "play";
  const PANES = [["play", "Dawn Wars"], ["bros", "Super Dawn Bros"], ["weapons", "Weapons"], ["records", "Your Records"]];
  function view() {
    const top = h("div", { class: "storetop btltop" }), body = h("div", { class: "storebody btlbody" });
    const lvl = h("div", { class: "btllvl" });
    top.append(h("div", { class: "shophead" }, h("h2", null, h("i", { class: "btllogo" }), "Battle"), lvl));
    let key = "";
    return [[top, body], () => {
      const b = C.s.battle, L = C.battleLevel(), k = [pane, b.xp, b.played, host.online()].join("|");
      if (k === key) return; key = k;
      lvl.replaceChildren(h("span", { class: "btllvlnum" }, h("small", null, "Battle"), h("b", null, String(L.level))),
        h("span", { class: "caslvlbar" }, h("small", null, L.need ? plain(`${fmt(Math.floor(L.into))} / ${fmt(L.need)} Battle XP`) : "Top Level"), h("i", null, h("u", { style: `width:${L.need ? L.into / L.need * 100 : 100}%` }))));
      if (pane === "play") body.replaceChildren(
        h("div", { class: "btlhero" },
          h("div", { class: "btlhtext" }, h("small", null, "Battle Royale"), h("b", null, "Be the Last Dawn Standing"),
            h("p", null, plain("Drop into a collapsing corner of the Dawnverse as your Dawn, with nothing but a Dawn Slap. Grab Dawn weapons, Dawn Brew and Compound D, stay inside the ring as the Dawnverse closes in, and knock out every other Dawn. Matches fill up with bot Dawns if there aren't enough players.")),
            host.online() ? h("button", { class: "main casbig btlgo", type: "button", onclick: start }, h("span", null, "Find a Match"), h("small", null, plain("Up to 10 Dawns, about 4 minutes")))
              : h("p", { class: "btlwarn" }, plain("Battles need the online leaderboard: pick a name in Settings and make sure you're online."))),
          h("div", { class: "btlhart", "aria-hidden": "true" }, h("i", { class: "btlring" }), h("img", { src: host.myPic() || "images/dawn-normal.jpg", alt: "" }))),
        h("div", { class: "btlcards" },
          card("Move", "WASD or the arrow keys (phones: the left stick)"), card("Aim and Fire", "Point with the mouse, click or hold to fire (phones: the right stick)"),
          card("Pick Up", "Walk over weapons, Dawn Brew and Compound D. Press E to swap your weapon"), card("The Collapse", "The Dawnverse collapses inward. Outside the ring you lose health, faster as the battle goes on")),
        h("div", { class: "btlpay" }, h("h3", { class: "fsec" }, "Rewards"),
          h("div", { class: "btlpaygrid" }, ...[["Win", BT().dust.win], ["2nd Place", BT().dust.second], ["3rd Place", BT().dust.third], ["Each Knockout", BT().dust.kill]].filter(([, s]) => s > 0).map(([n, s]) =>
            h("div", null, h("small", null, n), h("b", null, plain(`${fmt(s * C.casUnit())} David Dust`))))),
          h("p", { class: "caswnote" }, plain("David Dust is only for winning, placing in the top 3 and knocking Dawns out. Every match earns Battle XP for your own Battle Level, and each new level is a bonus of David Dust."))));
      else if (pane === "bros") body.replaceChildren(
        h("div", { class: "btlhero brshero" },
          h("div", { class: "btlhtext" }, h("small", null, "1v1 Fighting"), h("b", null, "Super Dawn Bros"),
            h("p", null, plain("Two Dawns, one floating island in the Dawnverse. Every hit raises your opponent's damage %, and the higher it gets, the farther they fly. Knock them off the edge of the screen to take a life. Take all 3 of their lives to win.")),
            host.online() ? h("div", { class: "brsgo" },
              h("button", { class: "main casbig btlgo", type: "button", onclick: () => Bros.start(false) }, h("span", null, "Find an Opponent"), h("small", null, plain("Another player, or a bot Dawn if nobody comes"))),
              h("button", { class: "casbig btlgo brsbot", type: "button", onclick: () => Bros.start(true) }, h("span", null, "Fight a Bot Dawn"), h("small", null, plain("Start right away"))))
              : h("p", { class: "btlwarn" }, plain("Fights need the online leaderboard: pick a name in Settings and make sure you're online."))),
          h("div", { class: "btlhart brsart", "aria-hidden": "true" }, h("i", { class: "brsisle" }), h("img", { src: host.myPic() || "images/dawn-normal.jpg", alt: "" }))),
        h("div", { class: "btlcards" },
          card("Move and Jump", "A and D (or the arrow keys) to move, W or Space to jump, and jump again in the air. S drops through platforms"),
          card("Attack", "J or click for a Dawn Slap. Hold up for a Rising Dawn, or down in the air for a Dawn Stomp"),
          card("Dawn Smash", "K or right-click. Hold it to charge a huge hit that sends Dawns flying"),
          card("Special and Guard", "L fires a Dawn Beam. Up + L is Dawnrise, to get back to the island. Shift guards with a Compound D shield")),
        h("div", { class: "btlpay" }, h("h3", { class: "fsec" }, "Rewards"),
          h("div", { class: "btlpaygrid" }, ...[["Win a Fight", BT().duel.dust.win], ["Beat a Bot Dawn", BT().duel.dust.winBot], ["Each Knockout (vs Players)", BT().duel.dust.ko]].filter(([, s]) => s > 0).map(([n, s]) =>
            h("div", null, h("small", null, n), h("b", null, plain(`${fmt(s * C.casUnit())} David Dust`))))),
          h("p", { class: "caswnote" }, plain("Super Dawn Bros earns Battle XP for the same Battle Level as Dawn Wars. David Dust is only for winning and knocking Dawns out."))));
      else if (pane === "weapons") body.replaceChildren(h("div", { class: "btlweps" }, ...[
        ["fists", "Where every Dawn starts. Get close!"], ["blaster", "Fires bolts of Dawn energy. Steady and reliable."], ["scatter", "A blast of six David Dust shards. Deadly up close."],
        ["rifle", "Dawn's own machine gun. Fast and automatic."], ["sniper", "Dawnsenberg's one huge shot, from very far away."], ["launcher", "Fires a David Stone that explodes, hurting every Dawn nearby."],
        ["med", "Dawn Brew: heals 45 health."], ["shield", "Compound D: 50 shield, used up before your health."]].map(([id, t]) =>
        h("div", { class: "btlwep" }, h("canvas", { class: "btlwepart", width: 120, height: 80, "data-k": id }), h("b", null, GUNS[id]?.[0] || (id === "med" ? "Dawn Brew" : "Compound D")), h("small", null, plain(t))))));
      else body.replaceChildren(h("div", { class: "btlrec" }, ...[["Battle Level", String(L.level)], ["Matches", fmt(b.played)], ["Wins", fmt(b.wins)], ["Knockouts", fmt(b.kills)],
        ["Best Place", b.best ? `#${b.best}` : "—"], ["Super Dawn Bros Fights", fmt(b.duels)], ["Super Dawn Bros Wins", fmt(b.duelWins)], ["Super Dawn Bros Knockouts", fmt(b.duelKos)], ["David Dust Won", fmt(b.dust)]].map(([n, v]) => h("div", null, h("b", null, v), h("small", null, n)))));
      body.querySelectorAll(".btlwepart").forEach(cv => drawLootArt(cv.getContext("2d"), cv.dataset.k, 60, 40, 1.6));
    }];
  }
  const card = (t, d) => h("div", { class: "btlcard" }, h("b", null, t), h("small", null, plain(d)));

  // ---------- a match ----------
  let M = null;   // the match you're in
  const KEYS = { KeyW: "u", ArrowUp: "u", KeyS: "d", ArrowDown: "d", KeyA: "l", ArrowLeft: "l", KeyD: "r", ArrowRight: "r" };
  async function start() {
    if (M) return;
    let v;
    try { v = await host.call("/battle/join", { pic: host.myPic() || "" }); } catch (e) { return host.say(e.message || "The battle couldn't start"); }
    M = { v, walls: v.walls, map: v.map, me: v.you, x: 0, y: 0, aim: 0, keys: {}, fire: false, pick: false, snaps: [], sendAt: 0, busy: false, over: null, shots: new Map(), feedSeen: 0, stick: null, aimStick: null, t0: performance.now() };
    const meD = v.dawns.find(d => d.k === v.you); M.x = meD.x; M.y = meD.y;
    build(); got(v); host.sfx("a-power");
    M.raf = requestAnimationFrame(frame);
  }
  let el = null, cv = null, g = null, hud = null;
  function build() {
    el = h("div", { class: "btlplay", role: "dialog", "aria-label": "Dawn Wars" });
    cv = h("canvas", { class: "btlcv" }); g = cv.getContext("2d");
    hud = h("div", { class: "btlhud" });
    el.append(cv, hud, h("button", { class: "btlleave", type: "button", onclick: () => quit() }, "Leave"));
    document.body.append(el); document.body.classList.add("battling");
    const fit = () => { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; cv.style.width = innerWidth + "px"; cv.style.height = innerHeight + "px"; g.setTransform(d, 0, 0, d, 0, 0); };
    fit(); M.fit = fit; addEventListener("resize", fit);
    M.kd = e => { if (!M) return; const k = KEYS[e.code]; if (k) { M.keys[k] = true; e.preventDefault(); } if (e.code === "KeyE") M.pick = true; if (e.code === "Space") M.fire = true; if (e.code === "Escape") quit(); };
    M.ku = e => { if (!M) return; const k = KEYS[e.code]; if (k) M.keys[k] = false; if (e.code === "Space") M.fire = false; };
    addEventListener("keydown", M.kd); addEventListener("keyup", M.ku);
    cv.addEventListener("pointermove", e => { if (e.pointerType === "mouse") { M.mx = e.clientX; M.my = e.clientY; } });
    cv.addEventListener("pointerdown", e => {
      if (e.pointerType === "mouse") { M.fire = true; M.mx = e.clientX; M.my = e.clientY; return; }
      cv.setPointerCapture(e.pointerId);
      if (e.clientX < innerWidth / 2) M.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      else M.aimStick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    });
    cv.addEventListener("pointermove", e => { for (const s of [M?.stick, M?.aimStick]) if (s && s.id === e.pointerId) { s.dx = e.clientX - s.x; s.dy = e.clientY - s.y; } });
    const up = e => { if (!M) return; if (e.pointerType === "mouse") M.fire = false; if (M.stick?.id === e.pointerId) M.stick = null; if (M.aimStick?.id === e.pointerId) { M.aimStick = null; M.fire = false; } };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("contextmenu", e => e.preventDefault());
  }
  function close() {
    if (!M) return;
    cancelAnimationFrame(M.raf); removeEventListener("resize", M.fit); removeEventListener("keydown", M.kd); removeEventListener("keyup", M.ku);
    el?.remove(); el = null; document.body.classList.remove("battling"); M = null; host.draw();
  }
  async function quit() {
    if (!M) return;
    const v = M.v, me = v.dawns.find(d => d.k === M.me);
    if (v.phase === "playing" && me && !me.o && !confirm("Leave the battle? You'll be out.")) return;
    try { await host.call("/battle/leave", {}); } catch { /* it times you out anyway */ }
    if (v.phase === "playing" && me && !me.o) finish({ place: v.alive, kills: me.kl });
    close();
  }
  // the match from the Pi: keep a few snapshots to move other Dawns smoothly between them
  function got(v) {
    const now = performance.now();
    M.v = v; M.snaps.push({ t: now, d: new Map(v.dawns.map(d => [d.k, d])) }); if (M.snaps.length > 6) M.snaps.shift();
    for (const s of v.shots) if (!M.shots.has(s.i)) { M.shots.set(s.i, { ...s, t: now }); const col = GUNS[s.g]?.[1] || "#fff"; burst(s.x, s.y, 4, col, 160, .18); }   // (a flash where each shot leaves the barrel)
    const ids = new Set(v.shots.map(s => s.i)); for (const k of M.shots.keys()) if (!ids.has(k)) M.shots.delete(k);
    // what changed since last time: hits (a number pops up) and knockouts (a burst)
    const prev = M.prevD || new Map();
    for (const d of v.dawns) { const o = prev.get(d.k); if (!o) continue;
      const lost = (o.hp + o.sh) - (d.hp + d.sh); if (lost > 0 && !d.o) { (M.nums ||= []).push({ x: d.x + (Math.random() - .5) * 20, y: d.y - 20, t: `-${lost}`, col: d.k === M.me ? "#ff8a9a" : "#fff3c4", at: now }); burst(d.x, d.y, 6, "#ffd34a", 260, .3); }
      if (d.o && !o.o) { burst(d.x, d.y, 30, d.k === M.me ? "#ff5a8a" : "#e879f9", 520, .7); M.fx = (M.fx || []).concat({ k: "blast", x: d.x, y: d.y, at: now }); if (Math.hypot(d.x - M.x, d.y - M.y) < 700) M.shake = 14; (M.nums ||= []).push({ x: d.x, y: d.y - 30, t: "KO!", col: "#ffd34a", at: now }); } }
    M.prevD = new Map(v.dawns.map(d => [d.k, d]));
    const me = v.dawns.find(d => d.k === M.me);
    if (me) {
      if (v.phase !== "playing" || Math.hypot(me.x - M.x, me.y - M.y) > 90) { M.x = me.x; M.y = me.y; }   // (the Pi's place for you wins if you're far off)
      if (M.hp != null && me.hp < M.hp) { M.hurt = now; host.sfx("a-wall"); }
      M.hp = me.hp;
      if (me.o && !M.over) finish({ place: me.pl, kills: me.kl });
    }
    if (v.got) { host.sfx(v.got === "med" || v.got === "shield" ? "a-catch" : "a-bonus"); burst(M.x, M.y, 16, v.got === "med" ? "#7dffa8" : v.got === "shield" ? "#7dd3fc" : GUNS[v.got]?.[1] || "#ffd34a", 300, .5); }
    if (v.phase === "over" && !M.over && me) finish({ place: me.pl || 1, kills: me.kl });
    v.booms.forEach(b => { const k = b.x + ":" + b.y + ":" + b.t; if (!M.boomSeen?.has(k)) { (M.boomSeen = M.boomSeen || new Set()).add(k); M.fx = (M.fx || []).concat({ ...b, at: now }); if (b.k === "blast") host.sfx("a-boom"); } });
  }
  function finish({ place, kills }) {
    if (M.over) return;
    const r = C.battleResult({ id: M.v.id + ":" + M.me, place, kills, total: M.v.total });
    M.over = { place, kills, r }; host.save(); host.draw();
    host.sfx(place === 1 ? "a-level" : "a-die");
  }
  async function sync() {
    if (!M || M.busy) return;
    M.busy = true; const pick = M.pick; M.pick = false;
    try { const v = await host.call("/battle/sync", { x: Math.round(M.x * 10) / 10, y: Math.round(M.y * 10) / 10, aim: Math.round(M.aim * 1000) / 1000, fire: !!M.fire && !M.over, pick }); if (M) got(v); }
    catch (e) { if (M && /not in a battle/i.test(e.message || "")) { if (!M.over) M.lost = true; } }
    if (M) M.busy = false;
  }
  const blocked = (x, y, r = R) => x < r || y < r || x > M.map[0] - r || y > M.map[1] - r || M.walls.some(w => w.x - r < x && x < w.x + w.w + r && w.y - r < y && y < w.y + w.h + r);
  let last = 0;
  function frame(t) {
    if (!M) return;
    M.raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t; M.dt = dt;
    const v = M.v, me = v.dawns.find(d => d.k === M.me), playing = v.phase === "playing" && me && !me.o;
    // you move here right away (the Pi checks it)
    if (playing) {
      let dx = (M.keys.r ? 1 : 0) - (M.keys.l ? 1 : 0), dy = (M.keys.d ? 1 : 0) - (M.keys.u ? 1 : 0);
      if (M.stick) { const L = Math.hypot(M.stick.dx, M.stick.dy); if (L > 8) { dx = M.stick.dx / Math.max(L, 50); dy = M.stick.dy / Math.max(L, 50); } }
      const L = Math.hypot(dx, dy);
      if (L > 0) {
        const k = Math.min(1, L), nx = M.x + dx / L * SPEED * k * dt, ny = M.y + dy / L * SPEED * k * dt;
        if (!blocked(nx, ny)) { M.x = nx; M.y = ny; } else if (!blocked(nx, M.y)) M.x = nx; else if (!blocked(M.x, ny)) M.y = ny;
        if (Math.random() < dt * 10) (M.parts ||= []).push({ x: M.x - dx / L * 16, y: M.y - dy / L * 16, vx: -dx / L * 30, vy: -dy / L * 30, r: 5, col: "#c9b8ff", a: .35, grow: true, life: .45, max: .45 });   // (dust from your feet)
      }
      if (M.aimStick) { const L2 = Math.hypot(M.aimStick.dx, M.aimStick.dy); if (L2 > 14) { M.aim = Math.atan2(M.aimStick.dy, M.aimStick.dx); M.fire = L2 > 30; } }
      else if (M.mx != null) M.aim = Math.atan2(M.my - innerHeight / 2, M.mx - innerWidth / 2);
    }
    if (t - M.sendAt > 70) { M.sendAt = t; sync(); }
    draw(t, playing);
    drawHud(playing, me);
  }
  // where another Dawn is now: between the last two snapshots, a little behind (so it's smooth)
  function posOf(k, now) {
    const S = M.snaps, at = now - 110;
    for (let i = S.length - 1; i > 0; i--) {
      if (S[i - 1].t <= at) { const a = S[i - 1].d.get(k), b = S[i].d.get(k); if (!a || !b) break; const f = Math.min(1, (at - S[i - 1].t) / Math.max(1, S[i].t - S[i - 1].t)); return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; }
    }
    const d = S[S.length - 1]?.d.get(k); return d ? { x: d.x, y: d.y } : null;
  }

  // ---------- drawing ----------
  function draw(now, playing) {
    const v = M.v, Wd = innerWidth, Hd = innerHeight, me = v.dawns.find(d => d.k === M.me);
    let cx = M.x, cy = M.y;
    if (me?.o) { const live = v.dawns.find(d => !d.o); if (live) { const p = posOf(live.k, now); if (p) { cx = p.x; cy = p.y; } } }   // (once you're out: watch who's left)
    // the camera glides after you (a little ahead of where you aim), and shakes when something big happens
    const cam = M.cam || (M.cam = { x: cx, y: cy }), k = 1 - Math.exp(-(M.dt || .016) * 9);
    cam.x += (cx + Math.cos(M.aim) * 40 - cam.x) * k; cam.y += (cy + Math.sin(M.aim) * 40 - cam.y) * k;
    if (Math.hypot(cam.x - cx, cam.y - cy) > 600) { cam.x = cx; cam.y = cy; }
    cx = cam.x; cy = cam.y;
    if (M.shake > .3) { cx += (Math.random() - .5) * M.shake; cy += (Math.random() - .5) * M.shake; M.shake *= .86; }
    const zoom = Math.min(1.1, Math.max(0.62, Math.min(Wd, Hd) / 900));
    const vx0 = cx - Wd / 2 / zoom - 80, vx1 = cx + Wd / 2 / zoom + 80, vy0 = cy - Hd / 2 / zoom - 80, vy1 = cy + Hd / 2 / zoom + 80, inView = (x, y, r = 0) => x + r > vx0 && x - r < vx1 && y + r > vy0 && y - r < vy1;
    g.save(); g.fillStyle = "#0e0a1a"; g.fillRect(0, 0, Wd, Hd);
    g.translate(Wd / 2, Hd / 2); g.scale(zoom, zoom); g.translate(-cx, -cy);
    // the ground: a corner of the Dawnverse (purple tiles, stars, and Dawn's mark here and there)
    g.fillStyle = "#1a1230"; g.fillRect(0, 0, M.map[0], M.map[1]);
    if (!M.stars) { M.stars = Array.from({ length: 420 }, () => [Math.random() * M.map[0], Math.random() * M.map[1], Math.random() * 1.8 + .4]); M.marks = Array.from({ length: 26 }, () => [Math.random() * M.map[0], Math.random() * M.map[1]]); }
    g.fillStyle = "#ffffff30"; g.beginPath(); for (const [x, y, r] of M.stars) if (inView(x, y)) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.fill();   // (only what's on screen is drawn)
    g.strokeStyle = "#a57bff14"; g.lineWidth = 2; g.beginPath();
    for (let x = Math.max(0, Math.floor(vx0 / 120) * 120); x <= Math.min(M.map[0], vx1); x += 120) { g.moveTo(x, Math.max(0, vy0)); g.lineTo(x, Math.min(M.map[1], vy1)); }
    for (let y = Math.max(0, Math.floor(vy0 / 120) * 120); y <= Math.min(M.map[1], vy1); y += 120) { g.moveTo(Math.max(0, vx0), y); g.lineTo(Math.min(M.map[0], vx1), y); }
    g.stroke();
    g.font = "900 64px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffd34a10"; for (const [x, y] of M.marks) if (inView(x, y, 40)) g.fillText("D", x, y);
    g.strokeStyle = "#ffd34a55"; g.lineWidth = 6; g.strokeRect(0, 0, M.map[0], M.map[1]);
    // loot
    for (const l of v.loot) { if (!inView(l.x, l.y, 30)) continue; g.save(); g.translate(l.x, l.y); const pulse = 1 + Math.sin(now / 300 + l.id) * 0.06; g.scale(pulse, pulse); drawLootArt(g, l.k, 0, 0, 1); g.restore(); }
    // walls
    for (const w of M.walls) if (w.x < vx1 && w.x + w.w > vx0 && w.y < vy1 && w.y + w.h > vy0) drawWall(w);
    // shots
    for (const s of M.shots.values()) {
      const age = (now - s.t) / 1000, x = s.x + s.vx * age, y = s.y + s.vy * age, col = GUNS[s.g]?.[1] || "#fff";
      const glow = M.shots.size < 24; if (glow) { g.shadowColor = col; g.shadowBlur = 10; }   // (lots of shots at once: no glow, so it stays smooth)
      if (s.g === "scatter") { g.fillStyle = col; g.save(); g.translate(x, y); g.rotate(now / 80); g.beginPath(); g.moveTo(0, -6); g.lineTo(5, 4); g.lineTo(-5, 4); g.closePath(); g.fill(); g.restore(); }   // (David Dust shards)
      else if (s.g === "launcher") { g.fillStyle = col; g.save(); g.translate(x, y); g.rotate(now / 120); g.beginPath(); g.moveTo(0, -11); g.lineTo(9, 0); g.lineTo(0, 11); g.lineTo(-9, 0); g.closePath(); g.fill(); g.restore(); }   // (a David Stone)
      else if (s.g === "blaster") { g.fillStyle = col; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.font = "900 9px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#4a2466"; g.fillText("D", x, y + .5); }
      else { g.strokeStyle = col; g.lineWidth = s.g === "sniper" ? 4 : 3; g.lineCap = "round"; g.beginPath(); g.moveTo(x - s.vx * (s.g === "sniper" ? 0.04 : 0.02), y - s.vy * (s.g === "sniper" ? 0.04 : 0.02)); g.lineTo(x, y); g.stroke(); }
      g.shadowBlur = 0;
    }
    // Dawns
    for (const d of v.dawns) {
      if (d.o) continue;
      const p = d.k === M.me ? { x: M.x, y: M.y } : posOf(d.k, now); if (!p) continue;
      const aim = d.k === M.me ? M.aim : d.a;
      drawDawn(d, p.x, p.y, aim, d.k === M.me);
    }
    // bits: dust from your feet, sparks from hits and knockouts, and the damage each hit does
    const dts = M.dt || .016;
    M.parts = (M.parts || []).filter(q => (q.life -= dts) > 0);
    for (const q of M.parts) { q.x += q.vx * dts; q.y += q.vy * dts; q.vx *= 1 - Math.min(1, 3 * dts); q.vy *= 1 - Math.min(1, 3 * dts);
      g.globalAlpha = Math.min(1, q.life / q.max * 1.5) * (q.a || 1); g.fillStyle = q.col; g.beginPath(); g.arc(q.x, q.y, q.r * (q.grow ? 1.6 - q.life / q.max * .6 : q.life / q.max), 0, 7); g.fill(); }
    g.globalAlpha = 1;
    M.nums = (M.nums || []).filter(n => now - n.at < 800);
    g.font = "900 20px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const n of M.nums) { const k = (now - n.at) / 800, y = n.y - 30 - k * 46, sc = k < .15 ? 1.5 - k / .15 * .5 : 1;
      g.save(); g.translate(n.x, y); g.scale(sc, sc); g.globalAlpha = k > .6 ? 1 - (k - .6) / .4 : 1; g.lineWidth = 5; g.strokeStyle = "#1a0b2e"; g.strokeText(n.t, 0, 0); g.fillStyle = n.col; g.fillText(n.t, 0, 0); g.restore(); }
    // hits and blasts
    M.fx = (M.fx || []).filter(f => now - f.at < 500);
    for (const f of M.fx) { const k = (now - f.at) / 500; g.strokeStyle = f.k === "blast" ? `rgba(255,120,60,${1 - k})` : f.k === "punch" ? `rgba(255,255,255,${0.8 - k * .8})` : `rgba(255,80,110,${1 - k})`;
      g.lineWidth = f.k === "blast" ? 10 : 4; g.beginPath(); g.arc(f.x, f.y, (f.k === "blast" ? 110 : 26) * (0.3 + k), 0, Math.PI * 2); g.stroke(); }
    // the collapse: outside the ring, the Dawnverse is falling apart
    const rg = v.ring;
    g.fillStyle = "rgba(60,10,90,.5)"; g.beginPath(); g.rect(vx0, vy0, vx1 - vx0, vy1 - vy0); g.arc(rg.x, rg.y, Math.max(0, rg.r), 0, Math.PI * 2, true); g.fill("evenodd");   // (only the part on screen)
    // the ring's edge glows and pulses (two strokes instead of a blur: much faster to draw)
    const pulse = .5 + Math.sin(now / 260) * .5;
    g.strokeStyle = `rgba(232,121,249,${.18 + pulse * .12})`; g.lineWidth = 22; g.beginPath(); g.arc(rg.x, rg.y, Math.max(0, rg.r), 0, Math.PI * 2); g.stroke();
    g.strokeStyle = "#e879f9"; g.lineWidth = 6; g.stroke();
    if (rg.nextR < rg.r) { g.setLineDash([18, 14]); g.strokeStyle = "#ffffff66"; g.lineWidth = 3; g.beginPath(); g.arc(rg.x, rg.y, rg.nextR, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); }
    g.restore();
    if (M.hurt && now - M.hurt < 300) { g.fillStyle = `rgba(255,40,80,${0.25 * (1 - (now - M.hurt) / 300)})`; g.fillRect(0, 0, Wd, Hd); }
    drawMinimap(Wd, Hd, cx, cy);
    if (M.stick || M.aimStick) for (const s of [M.stick, M.aimStick]) if (s) { g.strokeStyle = "#ffffff55"; g.lineWidth = 3; g.beginPath(); g.arc(s.x, s.y, 50, 0, 7); g.stroke(); g.fillStyle = "#ffffff66"; g.beginPath(); g.arc(s.x + Math.max(-50, Math.min(50, s.dx)), s.y + Math.max(-50, Math.min(50, s.dy)), 22, 0, 7); g.fill(); }
  }
  // cover: Dawn crates (with Dawn's mark), big David Stones, and slabs of the Dawnverse's walls
  const STONES = ["#ff5a8a", "#7dd3fc", "#ffd34a", "#7dffa8", "#c084fc"];
  function burst(x, y, n, col, speed = 300, life = .5) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = speed * (.3 + Math.random() * .9); (M.parts ||= []).push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 3 + Math.random() * 3, col, life, max: life }); } }
  function drawWall(w) {
    g.save();
    if (w.k === "crate") {
      g.fillStyle = "#6a3a8a"; g.fillRect(w.x, w.y, w.w, w.h); g.strokeStyle = "#ffd34a"; g.lineWidth = 4; g.strokeRect(w.x + 3, w.y + 3, w.w - 6, w.h - 6);
      g.strokeStyle = "#4a2466"; g.lineWidth = 3; g.beginPath(); g.moveTo(w.x + 6, w.y + 6); g.lineTo(w.x + w.w - 6, w.y + w.h - 6); g.moveTo(w.x + w.w - 6, w.y + 6); g.lineTo(w.x + 6, w.y + w.h - 6); g.stroke();
      const r = Math.min(w.w, w.h) * 0.24; g.fillStyle = "#f2b100"; g.beginPath(); g.roundRect(w.x + w.w / 2 - r, w.y + w.h / 2 - r, r * 2, r * 2, r * 0.5); g.fill();
      g.fillStyle = "#4a2466"; g.font = `900 ${r * 1.3}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("D", w.x + w.w / 2, w.y + w.h / 2 + 1);
    } else if (w.k === "rock") {   // a David Stone, as big as a boulder
      const col = STONES[(Math.round(w.x + w.y) >> 3) % STONES.length], cx = w.x + w.w / 2, cy = w.y + w.h / 2;
      g.shadowColor = col; g.shadowBlur = 18; g.fillStyle = col; g.beginPath(); g.moveTo(cx, w.y); g.lineTo(w.x + w.w, cy); g.lineTo(cx, w.y + w.h); g.lineTo(w.x, cy); g.closePath(); g.fill();
      g.shadowBlur = 0; g.fillStyle = "#ffffff55"; g.beginPath(); g.moveTo(cx, w.y + 6); g.lineTo(cx + w.w * 0.22, cy - 2); g.lineTo(cx, cy + 4); g.lineTo(cx - w.w * 0.22, cy - 2); g.closePath(); g.fill();
    } else { g.fillStyle = "#2c2148"; g.fillRect(w.x, w.y, w.w, w.h); g.strokeStyle = "#a57bff55"; g.lineWidth = 2; g.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2); g.fillStyle = "#a57bff22"; g.fillRect(w.x, w.y, w.w, 6); }
    g.restore();
  }
  function drawDawn(d, x, y, aim, mine) {
    // the weapon, pointing where she aims
    const gc = GUNS[d.g]?.[1] || "#ccc";
    g.save(); g.translate(x, y); g.rotate(aim);
    if (d.g === "fists") { g.fillStyle = "#f2c9a8"; g.beginPath(); g.arc(R + 6, 10, 7, 0, 7); g.arc(R + 6, -10, 7, 0, 7); g.fill(); }
    else { const len = { sniper: 44, rifle: 36, launcher: 38, scatter: 30, blaster: 26 }[d.g] || 28; g.fillStyle = "#1a1626"; g.fillRect(R - 4, -6, len, 12); g.fillStyle = gc; g.fillRect(R - 4, -3, len - 6, 6); }
    g.restore();
    // her picture, in a ring
    g.save(); g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.closePath(); g.fillStyle = "#2a1f45"; g.fill(); g.clip();
    const im = img(picOf(d.p)); if (im) { const s = Math.max(R * 2 / im.width, R * 2 / im.height); g.drawImage(im, x - im.width * s / 2, y - im.height * s / 2.6, im.width * s, im.height * s); }
    g.restore();
    g.lineWidth = 4; g.strokeStyle = mine ? "#ffd34a" : d.b ? "#c084fc" : "#7dd3fc"; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.stroke();
    if (d.sh > 0) { g.strokeStyle = "#60a5fa"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * d.sh / 50); g.stroke(); }
    // health and name
    g.fillStyle = "#0008"; g.fillRect(x - 26, y - R - 16, 52, 7); g.fillStyle = d.hp > 50 ? "#7dffa8" : d.hp > 25 ? "#ffd34a" : "#ff5a6a"; g.fillRect(x - 26, y - R - 16, 52 * d.hp / 100, 7);
    g.font = "700 13px system-ui, sans-serif"; g.textAlign = "center"; g.fillStyle = "#fff"; g.shadowColor = "#000"; g.shadowBlur = 4; g.fillText(mine ? "You" : d.n, x, y - R - 22); g.shadowBlur = 0;
  }
  function drawLootArt(c, k, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = "#ffffff12"; c.beginPath(); c.arc(0, 0, 24, 0, 7); c.fill();
    if (k === "med") {   // a can of Dawn Brew
      c.fillStyle = "#3a1d6e"; c.beginPath(); c.roundRect(-9, -15, 18, 30, 4); c.fill(); c.fillStyle = "#c9c9d6"; c.fillRect(-9, -15, 18, 4); c.fillRect(-9, 11, 18, 4);
      c.fillStyle = "#ffd34a"; c.font = "900 8px system-ui"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("DAWN", 0, -2); c.fillStyle = "#ff8ad8"; c.fillText("BREW", 0, 6);
    } else if (k === "shield") {   // a vial of Compound D
      c.fillStyle = "#e8f4ff55"; c.beginPath(); c.roundRect(-8, -15, 16, 30, 7); c.fill(); c.fillStyle = "#38bdf8"; c.beginPath(); c.roundRect(-6, -2, 12, 15, 5); c.fill();
      c.fillStyle = "#94a3b8"; c.fillRect(-6, -18, 12, 5); c.shadowColor = "#38bdf8"; c.shadowBlur = 12; c.strokeStyle = "#7dd3fc"; c.lineWidth = 1.5; c.beginPath(); c.roundRect(-8, -15, 16, 30, 7); c.stroke(); c.shadowBlur = 0;
    }
    else { const col = GUNS[k]?.[1] || "#fff", len = { sniper: 40, rifle: 34, launcher: 34, scatter: 28, blaster: 24, fists: 16 }[k] || 26; c.rotate(-0.4);
      if (k === "fists") { c.fillStyle = "#f2c9a8"; c.beginPath(); c.ellipse(0, 0, 11, 14, 0, 0, 7); c.fill(); for (let f = 0; f < 4; f++) { c.beginPath(); c.ellipse(-7 + f * 4.6, -14, 2.4, 6, 0, 0, 7); c.fill(); } }   // (a Dawn Slap: an open hand)
      else { c.fillStyle = "#1a1626"; c.fillRect(-len / 2, -6, len, 12); c.fillStyle = col; c.fillRect(-len / 2 + 3, -3, len - 6, 6); c.fillStyle = "#1a1626"; c.fillRect(-len / 2 + 4, 4, 7, 10);
        c.fillStyle = "#f2b100"; c.beginPath(); c.roundRect(len / 2 - 10, -9, 9, 9, 2); c.fill(); c.fillStyle = "#3a1d6e"; c.font = "900 7px system-ui"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("D", len / 2 - 5.5, -4.2); }
      c.shadowColor = col; c.shadowBlur = 12; c.strokeStyle = col; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 24, 0, 7); c.rotate(0.4); c.stroke(); }
    c.restore();
  }
  function drawMinimap(Wd, Hd, cx, cy) {
    const S = Math.min(170, Wd * 0.28), k = S / M.map[0], x0 = Wd - S - 16, y0 = Hd - S - 16, v = M.v;
    g.save(); g.fillStyle = "#0b0716cc"; g.fillRect(x0 - 4, y0 - 4, S + 8, S + 8); g.fillStyle = "#1a1230"; g.fillRect(x0, y0, S, S);
    g.fillStyle = "#ffffff30"; for (const w of M.walls) g.fillRect(x0 + w.x * k, y0 + w.y * k, Math.max(1, w.w * k), Math.max(1, w.h * k));
    g.strokeStyle = "#e879f9"; g.lineWidth = 2; g.beginPath(); g.arc(x0 + v.ring.x * k, y0 + v.ring.y * k, Math.max(0, v.ring.r * k), 0, 7); g.stroke();
    g.fillStyle = "#ffd34a"; g.beginPath(); g.arc(x0 + cx * k, y0 + cy * k, 4, 0, 7); g.fill();
    g.restore();
  }
  let hudKey = "";
  function drawHud(playing, me) {
    const v = M.v, k = [v.phase, v.alive, me?.hp, me?.sh, me?.g, me?.kl, Math.ceil(v.wait), Math.ceil(v.ring.next), v.feed.length && v.feed[v.feed.length - 1].t, !!M.over, M.lost].join("|");
    if (k === hudKey) return; hudKey = k;
    const top = v.phase === "waiting" ? h("div", { class: "btlbanner" }, h("b", null, "Waiting for Players"), h("small", null, plain(`${v.dawns.length} Dawn${v.dawns.length === 1 ? "" : "s"} here · starting in ${Math.ceil(v.wait)}s (bot Dawns fill the rest)`)))
      : h("div", { class: "btltopbar" }, h("span", null, h("b", null, String(v.alive)), plain(" left")), h("span", null, h("b", null, String(me?.kl || 0)), plain(" knockouts")),
        v.ring.next > 0 ? h("span", null, plain(v.ring.nextR < v.ring.r ? "The Dawnverse is collapsing" : `Collapse in ${Math.ceil(v.ring.next)}s`)) : h("span", null, plain("The final collapse")));
    const feed = h("div", { class: "btlfeed" }, ...v.feed.slice(-4).map(f => h("span", null, plain(f.text))));
    const bars = me && !me.o ? h("div", { class: "btlbars" },
      h("div", { class: "btlgun", style: `--gc:${GUNS[me.g]?.[1] || "#fff"}` }, h("small", null, "Weapon"), h("b", null, GUNS[me.g]?.[0] || me.g)),
      h("div", { class: "btlhp" }, h("i", { style: `width:${me.hp}%` }), h("span", null, `${me.hp} Health`)),
      me.sh > 0 ? h("div", { class: "btlsh" }, h("i", { style: `width:${me.sh * 2}%` }), h("span", null, `${me.sh} Shield`)) : "",
      matchMedia("(pointer: coarse)").matches ? h("button", { class: "btlpick", type: "button", onclick: () => { M.pick = true; } }, "Swap") : "") : "";
    const end = M.over ? h("div", { class: "btlend" }, h("small", null, M.over.place === 1 ? "Victory" : "You're Out"),
      h("b", null, M.over.place === 1 ? "Last Dawn Standing!" : `#${M.over.place} of ${v.total}`),
      h("div", { class: "btlendrow" }, h("span", null, h("b", null, String(M.over.kills)), plain(" knockouts")),
        M.over.r ? h("span", null, h("b", null, `+${fmt(M.over.r.dust)}`), plain(" David Dust")) : "", M.over.r ? h("span", null, h("b", null, `+${M.over.r.xp}`), plain(" Battle XP")) : ""),
      M.over.r?.levels ? h("p", null, plain(`Battle Level ${M.over.r.level}! +${fmt(M.over.r.levelDust)} David Dust`)) : "",
      h("div", { class: "row" }, h("button", { type: "button", onclick: () => close() }, "Back"), h("button", { class: "main", type: "button", onclick: async () => { close(); await start(); } }, "Play Again")))
      : M.lost ? h("div", { class: "btlend" }, h("b", null, "Lost Connection"), h("p", null, plain("The battle can't be reached right now.")), h("div", { class: "row" }, h("button", { class: "main", type: "button", onclick: close }, "Back"))) : "";
    hud.replaceChildren(top, feed, bars, end);
  }

  function init(api) { host = api; C = api.C; Bros.init(api, picOf); }
  return { init, view, start, playing: () => !!M || Bros.playing(), sections: () => PANES, pane: () => pane, show: id => { pane = id; } };
})();
