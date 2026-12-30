/* SUPER DAWN BROS (the Battle tab, after Dawnos): a 1v1 fighting game, side-on, against another player or a bot Dawn, on the Pi (battle.py).
   Two Dawns on a floating island in the Dawnverse. Hits raise a Dawn's damage %, and the higher it is, the farther she flies.
   Knock your opponent past the edges of the screen to take one of their 3 lives. Last Dawn with lives left wins.
   - You move your own Dawn here (so it's instant) and tell the Pi; when your attack lands on your screen, the Pi checks it and sends
     the other Dawn flying on theirs. Hits on you come from the Pi the same way.
   - Wins and knockouts earn Battle XP for the same Battle Level as Dawn Wars (core.js: duelResult), and David Dust for winning.
   - Keys: A/D or the arrow keys to move, W, the up arrow or Space to jump (twice), S or down to fall faster or drop through platforms,
     J (or click) to attack (hold up or down for other attacks), K (or right-click) for a Dawn Smash (hold to charge it), L for a Dawn
     Beam (up + L: Dawnrise, to get back to the island), and Shift to guard. Phones: the stick and the buttons. */
"use strict";
const Bros = (() => {
  let host = null, C = null, picOf = p => p;
  const fmt = n => C.fmt(n);
  // the same numbers as battle.py
  const D = { W: 56, H: 84, G: 2600, FALL: 1100, FAST: 1700, RUN: 430, GACC: 3800, FRIC: 3200, AIR: 380, AACC: 2300, AFRIC: 500, JUMP: 920, DJUMP: 840, RISE: 1150, DRAG: 1.15,
    STAGE: [-430, 430, 0, 170], PLATS: [[-270, -110, -150], [110, 270, -150], [-80, 80, -290]], BLAST: [-1150, 1150, -950, 800], INV: 2.0 };
  const MOVES = {
    jab: { name: "Dawn Slap", start: .05, act: .10, end: .30, box: [18, -70, 66, 50] },
    up: { name: "Rising Dawn", start: .07, act: .12, end: .38, box: [-34, -160, 68, 90] },
    down: { name: "Dawn Stomp", start: .12, act: .10, end: .45, box: [-34, -24, 68, 56] },
    smash: { name: "Dawn Smash", start: .20, act: .12, end: .62, box: [14, -82, 84, 64] },
    rise: { name: "Dawnrise", start: .03, act: .25, end: .45, box: [-38, -124, 76, 124] },
  };
  const BEAM_CD = .9, GUARD = { max: 100, drain: 55, regen: 22, broke: 1.8 };
  const imgs = {};
  const img = src => { if (!src) return null; if (!imgs[src]) { const i = new Image(); i.src = src; imgs[src] = i; } return imgs[src].complete && imgs[src].naturalWidth ? imgs[src] : null; };

  // ---------- moving a Dawn (the same as battle.py's body_step) ----------
  function step(f, dt, inp) {
    const stunned = f.stun > 0;
    if (stunned) { f.stun -= dt; f.vx *= Math.exp(-D.DRAG * dt); }
    else {
      const d = inp.dir || 0;
      if (f.ground) {
        if (d) f.vx += Math.max(-D.GACC * dt, Math.min(D.GACC * dt, d * D.RUN - f.vx));
        else f.vx -= Math.max(-D.FRIC * dt, Math.min(D.FRIC * dt, f.vx));
      } else if (d && (Math.abs(f.vx) < D.AIR || f.vx * d < 0)) f.vx = Math.abs(f.vx) <= D.AIR ? Math.max(-D.AIR, Math.min(D.AIR, f.vx + d * D.AACC * dt)) : f.vx + d * D.AACC * dt;
      else if (!d) f.vx -= Math.max(-D.AFRIC * dt, Math.min(D.AFRIC * dt, f.vx));
      if (inp.jump) { if (f.ground) { f.vy = -D.JUMP; f.ground = false; inp.jumped = "ground"; } else if (f.jumps > 0) { f.vy = -D.DJUMP; f.jumps--; inp.jumped = "air"; } }
      if (inp.rise && f.rise) { f.vy = -D.RISE; f.rise = false; f.ground = false; }
    }
    const cap = inp.down && !stunned && f.vy > 0 ? D.FAST : !stunned ? D.FALL : 1600;
    if (!f.ground) f.vy = Math.min(cap, f.vy + D.G * dt);
    const ox = f.x, oy = f.y;
    f.x += f.vx * dt; f.y += f.vy * dt;
    land(f, ox, oy, inp.down && !stunned);
  }
  function land(f, ox, oy, drop) {
    const [L, R, T, B] = D.STAGE, hw = D.W / 2, { x, y } = f;
    if (f.ground) {
      const on = (L - hw < x && x < R + hw && Math.abs(y - T) < 1) || D.PLATS.some(([a, b, py]) => a - hw < x && x < b + hw && Math.abs(y - py) < 1);
      if (!on || (drop && Math.abs(y - T) >= 1)) { f.ground = false; if (drop && Math.abs(y - T) >= 1) f.y += 2; } else f.vy = 0;
      return;
    }
    if (L - hw < x && x < R + hw) {
      if (oy <= T + .5 && y >= T && f.vy >= 0) return touch(f, T);
      if (y > T && y - D.H < B) {
        if (oy - D.H >= B - 1 && f.vy < 0) { f.y = B + D.H; f.vy = 0; }
        else if (ox <= L - hw) { f.x = L - hw; f.vx = Math.min(0, f.vx) * (f.stun > 0 ? .3 : 0); }
        else if (ox >= R + hw) { f.x = R + hw; f.vx = Math.max(0, f.vx) * (f.stun > 0 ? .3 : 0); }
      }
    }
    if (!drop && f.vy >= 0) for (const [a, b, py] of D.PLATS) if (a - hw < f.x && f.x < b + hw && oy <= py + .5 && f.y >= py) return touch(f, py);
  }
  function touch(f, y) { f.y = y; f.vy = 0; f.ground = true; f.jumps = 1; f.rise = true; if (f.stun > 0) f.stun = Math.min(f.stun, .12); f.landed = performance.now(); }
  const boxHit = (ax, ay, w, h, bx, by) => ax < bx + D.W / 2 && bx - D.W / 2 < ax + w && ay < by && by - D.H < ay + h;
  const moveBox = (m, x, y, fc) => { const [dx, dy, w, h] = m.box; return [dx >= 0 ? (fc > 0 ? x + dx : x - dx - w) : x + dx, y + dy, w, h]; };

  // ---------- a fight ----------
  let F = null;   // the fight you're in
  const KEY = { KeyA: "l", ArrowLeft: "l", KeyD: "r", ArrowRight: "r", KeyW: "u", ArrowUp: "u", KeyS: "d", ArrowDown: "d" };
  async function start(bot) {
    if (F) return;
    let v;
    try { v = await host.call("/battle/duel/join", { pic: host.myPic() || "", bot: !!bot }); } catch (e) { return host.say(e.message || "The fight couldn't start"); }
    const me = v.fs.find(f => f.k === v.you);
    F = { v, me: v.you, keys: {}, P: { x: me.x, y: me.y, vx: 0, vy: 0, ground: true, jumps: 1, rise: true, stun: 0, fc: me.fc, guard: GUARD.max, gd: false, rs: me.rs, inv: 0, out: false },
      act: null, seq: 0, claims: [], beam: false, beamAt: 0, lastHit: Math.max(0, ...v.hits.map(n => n.i)), snaps: [], sendAt: 0, busy: false, over: null, fx: [], shake: 0,
      cam: { x: 0, y: -120, z: .7 }, stars: Array.from({ length: 160 }, () => [Math.random(), Math.random(), Math.random() * 1.6 + .3, Math.random() * 6]), seen: {}, t0: performance.now() };
    got(v); build(); host.sfx("a-power");
    F.raf = requestAnimationFrame(frame);
  }
  let el = null, cv = null, g = null, hud = null, last = 0, hudKey = "";
  function build() {
    el = h("div", { class: "btlplay brsplay", role: "dialog", "aria-label": "Super Dawn Bros" });
    cv = h("canvas", { class: "btlcv" }); g = cv.getContext("2d"); hud = h("div", { class: "brshud" });
    const pad = h("div", { class: "brspad" },
      h("div", { class: "brsstick" }, h("i")),
      h("div", { class: "brsbtns" }, ...[["jump", "Jump"], ["atk", "Attack"], ["smash", "Smash"], ["beam", "Beam"], ["guard", "Guard"]].map(([k, t]) => h("button", { type: "button", class: "brsb brsb-" + k, "data-k": k }, t))));
    el.append(cv, hud, pad, h("button", { class: "btlleave", type: "button", onclick: () => quit() }, "Leave"));
    document.body.append(el); document.body.classList.add("battling");
    const fit = () => { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; cv.style.width = innerWidth + "px"; cv.style.height = innerHeight + "px"; g.setTransform(d, 0, 0, d, 0, 0); };
    fit(); F.fit = fit; addEventListener("resize", fit);
    F.kd = e => {
      if (!F || e.repeat) { if (F && KEY[e.code]) e.preventDefault(); return; }
      const k = KEY[e.code]; if (k) { F.keys[k] = true; if (k === "u") F.wantJump = true; e.preventDefault(); }
      if (e.code === "Space") { F.wantJump = true; e.preventDefault(); }
      if (e.code === "KeyJ") press("atk"); if (e.code === "KeyK") press("smash"); if (e.code === "KeyL") press("beam");
      if (e.code === "ShiftLeft" || e.code === "ShiftRight") F.keys.g = true;
      if (e.code === "Escape") quit();
    };
    F.ku = e => { if (!F) return; const k = KEY[e.code]; if (k) F.keys[k] = false; if (e.code === "KeyK") release("smash"); if (e.code === "ShiftLeft" || e.code === "ShiftRight") F.keys.g = false; };
    addEventListener("keydown", F.kd); addEventListener("keyup", F.ku);
    cv.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") return; press(e.button === 2 ? "smash" : "atk"); });
    cv.addEventListener("pointerup", e => { if (e.pointerType === "mouse" && e.button === 2) release("smash"); });
    cv.addEventListener("contextmenu", e => e.preventDefault());
    // phones: a stick on the left, buttons on the right
    const stick = pad.querySelector(".brsstick"), knob = stick.querySelector("i");
    const move = e => { const r = stick.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, L = Math.hypot(dx, dy), k = Math.min(1, 46 / Math.max(L, 1));
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`; F.stick = { x: dx / 46, y: dy / 46 }; if (dy < -34 && !F.stickUp) { F.stickUp = true; } if (dy > -20) F.stickUp = false; };
    stick.addEventListener("pointerdown", e => { stick.setPointerCapture(e.pointerId); move(e); });
    stick.addEventListener("pointermove", e => { if (F?.stick) move(e); });
    const off = () => { if (!F) return; F.stick = null; knob.style.transform = ""; };
    stick.addEventListener("pointerup", off); stick.addEventListener("pointercancel", off);
    for (const b of pad.querySelectorAll(".brsb")) {
      b.addEventListener("pointerdown", e => { e.preventDefault(); b.setPointerCapture(e.pointerId); const k = b.dataset.k; if (k === "jump") F.wantJump = true; else if (k === "guard") F.keys.g = true; else press(k); });
      const up = () => { if (!F) return; const k = b.dataset.k; if (k === "guard") F.keys.g = false; if (k === "smash") release("smash"); };
      b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up);
    }
  }
  function close() {
    if (!F) return;
    cancelAnimationFrame(F.raf); removeEventListener("resize", F.fit); removeEventListener("keydown", F.kd); removeEventListener("keyup", F.ku);
    el?.remove(); el = null; document.body.classList.remove("battling"); F = null; hudKey = ""; host.draw();
  }
  async function quit() {
    if (!F) return;
    const live = F.v.phase === "playing" || F.v.phase === "countdown";
    if (live && !F.over && !confirm("Leave the fight? You'll lose it.")) return;
    try { await host.call("/battle/duel/leave", {}); } catch { /* it times you out anyway */ }
    if (F.v.phase === "playing" && !F.over) finish(false, false);
    close();
  }
  const held = k => !!F.keys[k] || (k === "u" && F.stick?.y < -.55) || (k === "d" && F.stick?.y > .55);
  const now = () => (performance.now() - F.t0) / 1000;
  // ---------- your attacks ----------
  function canAct() { const P = F.P; return F.v.phase === "playing" && !P.out && P.stun <= 0 && !F.act && !P.gd && !F.over; }
  function press(k) {
    if (!F || !canAct()) return;
    const P = F.P, t = now();
    if (k === "atk") {
      const m = held("u") ? "up" : held("d") && !P.ground ? "down" : "jab";
      begin(m, t);
    } else if (k === "smash") { begin("smash", t); F.act.charging = true; F.act.cStart = t; }
    else if (k === "beam") {
      if (held("u") && P.rise) { begin("rise", t); P.vy = -D.RISE; P.rise = false; P.ground = false; host.sfx("a-catch"); }
      else if (t - F.beamAt >= BEAM_CD) { F.beamAt = t; F.beam = true; F.act = { m: "beam", at: t, end: .28 }; host.sfx("a-bonus"); }
    }
  }
  function begin(m, t) { F.act = { m, at: t, end: MOVES[m].end, hit: false, seq: ++F.seq + Math.floor(F.t0 % 1e5) * 1000, c: 0, charging: false }; if (m !== "smash") host.sfx("a-wall"); }
  function release(k) { const a = F?.act; if (!a || a.m !== "smash" || !a.charging) return; a.charging = false; a.c = Math.min(1, now() - a.cStart); a.at = now(); host.sfx("a-boom"); }
  // ---------- the fight from the Pi ----------
  function got(v) {
    const t = performance.now();
    F.v = v; F.snaps.push({ t, f: new Map(v.fs.map(f => [f.k, f])) }); if (F.snaps.length > 8) F.snaps.shift();
    const meS = v.fs.find(f => f.k === F.me), P = F.P;
    if (meS) {
      // hits on you: fly
      for (const n of v.hits) if (n.i > F.lastHit) {
        F.lastHit = n.i;
        if (n.b) { P.guard -= n.gl; P.vx = n.kx; host.sfx("a-catch"); if (P.guard <= 0) { P.guard = 30; P.gd = false; P.stun = GUARD.broke; P.vy = -500; P.ground = false; host.sfx("a-die"); } }
        else { const pw = Math.hypot(n.kx, n.ky); P.vx = n.kx; P.vy = n.ky; P.stun = n.st; if (n.ky < 0) P.ground = false; F.act = null; P.gd = false; F.hurt = t; F.shake = Math.min(18, pw / 90); burst(P.x, P.y - D.H / 2, pw); sparks(P.x, P.y - D.H / 2, pw > 1200 ? 16 : 7, "#ff8ad8");
          F.stop = t + Math.min(120, 30 + pw / 25); host.sfx(pw > 1200 ? "a-boom" : "a-wall"); }
      }
      // back in after a knockout
      if (meS.rs > P.rs) { if (!P.out) koFx(P.x, P.y, true); Object.assign(P, { x: 0, y: -420, vx: 0, vy: 0, stun: 0, ground: false, jumps: 1, rise: true, rs: meS.rs, out: false, gd: false, guard: GUARD.max }); P.inv = now() + D.INV; F.act = null; }
      if (v.phase === "countdown") { P.x = meS.x; P.y = meS.y; P.fc = meS.fc; }
    }
    // the other Dawn's knockouts
    for (const f of v.fs) { const was = F.seen[f.k]; if (f.k !== F.me && was && f.rs > was.rs) koFx(was.x, was.y, false); F.seen[f.k] = { rs: f.rs, x: f.x, y: f.y }; }
    if (v.phase === "over" && !F.over) finish(v.winner === F.me, !v.winner);
  }
  function finish(won, draw) {
    if (F.over) return;
    const meS = F.v.fs.find(f => f.k === F.me), opp = F.v.fs.find(f => f.k !== F.me);
    const r = C.duelResult({ id: F.v.id + ":" + F.me, won, draw, kos: meS?.ko || 0, bot: !!opp?.b });
    F.over = { won, draw, r, kos: meS?.ko || 0, opp: opp?.n || "", why: F.v.why }; host.save(); host.draw();
    host.sfx(won ? "a-level" : "a-die");
  }
  async function sync() {
    if (!F || F.busy) return;
    F.busy = true;
    const P = F.P, claims = F.claims; F.claims = []; const beam = F.beam; F.beam = false;
    const a = F.act, ap = a ? Math.round((now() - a.at) * 1000) / 1000 : 0;
    try {
      const v = await host.call("/battle/duel/sync", { x: Math.round(P.x * 10) / 10, y: Math.round(P.y * 10) / 10, vx: Math.round(P.vx), vy: Math.round(P.vy), fc: P.fc,
        a: a ? (a.charging ? "smash" : a.m) : "", ap: a?.charging ? -1 : ap, gd: !!P.gd, rs: P.rs, hits: claims, beam });
      if (F) got(v);
    } catch (e) { if (F && /not in a fight/i.test(e.message || "")) { if (!F.over) F.lost = true; } }
    if (F) F.busy = false;
  }
  // where the other Dawn is: a little behind, between two updates, so she moves smoothly
  function other(t) {
    const S = F.snaps, at = t - 100;
    for (let i = S.length - 1; i > 0; i--) if (S[i - 1].t <= at) {
      for (const [k, b] of S[i].f) if (k !== F.me) { const a = S[i - 1].f.get(k); if (!a || b.rs !== a.rs) return b; const f = Math.min(1, (at - S[i - 1].t) / Math.max(1, S[i].t - S[i - 1].t)); return { ...b, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, age: (t - S[i].t) / 1000 }; }
    }
    const l = S[S.length - 1]; for (const [k, b] of l?.f || []) if (k !== F.me) return { ...b, age: (t - l.t) / 1000 };
    return null;
  }

  function frame(tm) {
    if (!F) return;
    F.raf = requestAnimationFrame(frame);
    let dt = Math.min(.05, (tm - (last || tm)) / 1000); last = tm;
    const v = F.v, P = F.P, t = now(), opp = other(tm), realDt = dt;
    const live = v.phase === "playing" && !F.over && !P.out;
    if (tm < (F.stop || 0)) dt = 0;   // (hit-stop: everything holds still for a moment when a hit lands, so it feels like it hit)
    // the big words: FIGHT! at the start, GAME! at the end
    if (F.lastPhase !== v.phase) { if (v.phase === "playing" && F.lastPhase === "countdown") banner("FIGHT!", "#ffd34a"); if (v.phase === "over") banner("GAME!", "#fff"); F.lastPhase = v.phase; }
    const wasGround = P.ground, wasVy = P.vy;
    // your Dawn
    if (live) {
      const dir = ((held("r") ? 1 : 0) - (held("l") ? 1 : 0)) || (F.stick && Math.abs(F.stick.x) > .3 ? Math.sign(F.stick.x) : 0);
      const busy = F.act && F.act.m !== "rise";
      P.gd = !!F.keys.g && P.ground && !F.act && P.stun <= 0 && P.guard > 0;
      if (P.gd) P.guard = Math.max(0, P.guard - GUARD.drain * dt); else P.guard = Math.min(GUARD.max, P.guard + GUARD.regen * dt);
      if (P.gd && P.guard <= 0) { P.gd = false; P.stun = GUARD.broke; P.vy = -500; P.ground = false; host.sfx("a-die"); }
      const wantJump = F.wantJump || (F.stickUp && !F.stickJumped); if (F.stickUp) F.stickJumped = true; else F.stickJumped = false;
      F.wantJump = false;
      const inp = { dir: P.gd || (busy && P.ground) ? 0 : dir, jump: wantJump && !P.gd && !(busy && P.ground) && P.stun <= 0, down: held("d") };
      if (dir && !busy && P.stun <= 0 && !P.gd) P.fc = dir;
      let left = dt; while (left > 0) { const s = Math.min(1 / 120, left); step(P, s, inp); inp.jump = false; left -= s; }
      if (inp.jumped) { host.sfx(inp.jumped === "air" ? "a-catch" : "a-wall"); if (inp.jumped === "air") ring(P.x, P.y, "#ffffffaa"); else puff(P.x, P.y, 6); }
      if (!wasGround && P.ground && wasVy > 300) { puff(P.x, P.y, Math.min(14, 4 + wasVy / 160)); F.myLand = tm; }   // (a landing: dust, and a little squash)
      if (P.ground && Math.abs(P.vx) > 260 && Math.random() < dt * 16) dust(P.x - Math.sign(P.vx) * 18, P.y, -Math.sign(P.vx));
      // the attack you're doing: does it land?
      const a = F.act;
      if (a) {
        if (a.charging) { if (t - a.cStart >= 1) release("smash"); }
        else {
          const el = t - a.at, m = MOVES[a.m];
          if (m && !a.hit && opp && el >= m.start && el <= m.start + m.act && !(opp.inv > 0) && opp.st > 0) {
            const [bx, by, bw, bh] = moveBox(m, P.x, P.y, P.fc);
            if (boxHit(bx, by, bw, bh, opp.x, opp.y)) { a.hit = true; F.claims.push({ s: a.seq, m: a.m, c: Math.round(a.c * 100) / 100 }); const pw = (a.m === "smash" ? 1100 : a.m === "down" ? 800 : 500) + a.c * 700;
              burst(opp.x, opp.y - D.H / 2, pw, true); sparks(opp.x, opp.y - D.H / 2, a.m === "smash" ? 18 : 8, "#ffd34a"); F.stop = tm + Math.min(140, 40 + pw / 20); if (a.m === "smash") F.shake = Math.max(F.shake, 8 + a.c * 10); if (!opp.gd) host.sfx(a.m === "smash" ? "a-boom" : "a-wall"); }
          }
          if (el > a.end) F.act = null;
        }
      }
      if (P.stun > 0 && F.act) F.act = null;
      // past the edge: knocked out (the Pi confirms it and sends you back in)
      const [bl, br, bt, bb] = D.BLAST;
      if (!(bl < P.x && P.x < br && bt < P.y && P.y < bb)) { P.out = true; koFx(P.x, P.y, true); P.koAt = tm; }
    } else if (v.phase === "countdown") { P.vx = P.vy = 0; }
    if (P.out && P.koAt && tm - P.koAt > 4000) P.out = false;   // (if the Pi never answered, carry on)
    if (tm - F.sendAt > 50) { F.sendAt = tm; sync(); }
    // the other Dawn's landings (for her squash and dust) and both Dawns' trails when they're flying
    if (opp) { if ((F.oppVy || 0) > 300 && Math.abs(opp.vy) < 60 && !F.oppLandedNow) { F.oppLand = tm; puff(opp.x, opp.y, 6); F.oppLandedNow = true; } if (Math.abs(opp.vy) > 100) F.oppLandedNow = false; F.oppVy = opp.vy; }
    trail("me", P.x, P.y, Math.hypot(P.vx, P.vy) > 850 && P.stun > 0 && !P.out, tm);
    if (opp) trail("opp", opp.x, opp.y, Math.hypot(opp.vx || 0, opp.vy || 0) > 850, tm);
    F.dt = realDt;
    draw(tm, opp);
    drawHud(opp);
  }

  // ---------- drawing ----------
  function camera(opp, dt) {
    const Wd = innerWidth, Hd = innerHeight, P = F.P, pts = [[0, -100]];
    const inb = (x, y) => x > -1050 && x < 1050 && y > -850 && y < 700;
    if (!P.out && inb(P.x, P.y)) pts.push([P.x, P.y - 40]);
    if (opp && inb(opp.x, opp.y)) pts.push([opp.x, opp.y - 40]);
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const spanX = Math.max(...xs) - Math.min(...xs) + 700, spanY = Math.max(...ys) - Math.min(...ys) + 520;
    const z = Math.max(.32, Math.min(1.15, Math.min(Wd / spanX, Hd / spanY)));
    const c = F.cam, k = 1 - Math.exp(-dt * 4);
    c.x += (cx - c.x) * k; c.y += (cy - c.y) * k; c.z += (z - c.z) * k;
  }
  function draw(tm, opp) {
    const Wd = innerWidth, Hd = innerHeight, P = F.P;
    camera(opp, F.dt || 1 / 60);
    const c = F.cam;
    // the Dawnverse behind: deep purple space, stars, a giant Dawn mark, and cracks where it's falling apart
    const bg = g.createLinearGradient(0, 0, 0, Hd); bg.addColorStop(0, "#120626"); bg.addColorStop(.6, "#2a0f4a"); bg.addColorStop(1, "#3b1258");
    g.fillStyle = bg; g.fillRect(0, 0, Wd, Hd);
    for (const [x, y, r, p] of F.stars) { g.globalAlpha = .4 + Math.sin(tm / 700 + p) * .3; g.fillStyle = "#fff"; g.beginPath(); g.arc(((x * Wd - c.x * .05) % Wd + Wd) % Wd, ((y * Hd - c.y * .05) % Hd + Hd) % Hd, r, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    g.save(); g.translate(Wd / 2 - c.x * .1, Hd * .38 - c.y * .1);
    const moon = g.createRadialGradient(0, 0, 10, 0, 0, Math.min(Wd, Hd) * .32); moon.addColorStop(0, "#ffd34a44"); moon.addColorStop(1, "#ffd34a00");
    g.fillStyle = moon; g.beginPath(); g.arc(0, 0, Math.min(Wd, Hd) * .32, 0, 7); g.fill();
    g.font = `900 ${Math.min(Wd, Hd) * .28}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffd34a12"; g.fillText("D", 0, 0);
    g.strokeStyle = "#e879f955"; g.lineWidth = 2; g.shadowColor = "#e879f9"; g.shadowBlur = 10;
    for (const [a, b] of [[-1, .2], [1, -.3], [.4, 1]]) { g.beginPath(); g.moveTo(a * Wd * .45, b * Hd * .3); g.lineTo(a * Wd * .3, b * Hd * .18); g.lineTo(a * Wd * .34, b * Hd * .05); g.lineTo(a * Wd * .2, -b * Hd * .02); g.stroke(); }
    g.restore(); g.shadowBlur = 0;
    // the world
    let sx = 0, sy = 0; if (F.shake > .2) { sx = (Math.random() - .5) * F.shake; sy = (Math.random() - .5) * F.shake; F.shake *= .88; }
    g.save(); g.translate(Wd / 2 + sx, Hd / 2 + sy); g.scale(c.z, c.z); g.translate(-c.x, -c.y);
    drawStage(tm);
    // Dawn Beams
    for (const b of F.v.beams) {
      const k = (performance.now() - (F.snaps[F.snaps.length - 1]?.t || 0)) / 1000, x = b.x + b.d * 950 * Math.min(.15, k);
      const gr = g.createLinearGradient(x - b.d * 90, 0, x, 0); gr.addColorStop(0, "#ffd34a00"); gr.addColorStop(1, "#ffd34acc");
      g.fillStyle = gr; g.fillRect(Math.min(x, x - b.d * 90), b.y - 7, 90, 14);
      g.shadowColor = "#ffd34a"; g.shadowBlur = 24; g.fillStyle = "#fff3c4"; g.beginPath(); g.arc(x, b.y, 16, 0, 7); g.fill(); g.shadowBlur = 0;
      g.fillStyle = "#7a3cc4"; g.font = "900 16px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("D", x, b.y + 1);
    }
    // flying Dawns leave a streak behind them
    for (const [k, col] of [["opp", "#c084fc"], ["me", "#ffd34a"]]) { const tr = F.trails?.[k]; if (!tr || tr.length < 2) continue;
      for (let i = 1; i < tr.length; i++) { const a = tr[i - 1], b = tr[i], age = (tm - b.t) / 260; if (age > 1) continue; g.strokeStyle = col; g.globalAlpha = (1 - age) * .55; g.lineWidth = 34 * (1 - age) + 4; g.lineCap = "round"; g.beginPath(); g.moveTo(a.x, a.y - 50); g.lineTo(b.x, b.y - 50); g.stroke(); }
      g.globalAlpha = 1; }
    // the Dawns
    if (opp && !(opp.st <= 0 && F.v.phase === "over")) drawFighter({ ...opp, land: F.oppLand }, opp.x, opp.y, false, tm);
    if (!P.out) drawFighter({ p: host.myPic(), n: "You", fc: P.fc, gd: P.gd, guard: P.guard, a: F.act?.charging ? "smash" : F.act?.m || "", ap: F.act ? (F.act.charging ? -1 : now() - F.act.at) : 0, charge: F.act?.charging ? Math.min(1, now() - F.act.cStart) : 0,
      stun: P.stun > 0, inv: P.inv > now() ? P.inv - now() : 0, ground: P.ground, vx: P.vx, vy: P.vy, land: F.myLand }, P.x, P.y, true, tm);
    // little bits: dust, sparks and rings
    const dts = F.dt || 1 / 60;
    F.parts = (F.parts || []).filter(q => (q.life -= dts) > 0);
    for (const q of F.parts) {
      q.x += q.vx * dts; q.y += q.vy * dts; q.vy += (q.g || 0) * dts; q.vx *= 1 - Math.min(1, (q.drag || 0) * dts);
      const k = q.life / q.max; g.globalAlpha = Math.min(1, k * 1.4) * (q.a || 1);
      if (q.k === "ring") { g.strokeStyle = q.col; g.lineWidth = 4 * k; g.beginPath(); g.ellipse(q.x, q.y, q.r * (1.6 - k), q.r * (1.6 - k) * .35, 0, 0, 7); g.stroke(); }
      else { g.fillStyle = q.col; g.beginPath(); g.arc(q.x, q.y, q.r * (q.k === "dust" ? 1.6 - k * .6 : k), 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
    // effects
    F.fx = F.fx.filter(f => tm - f.at < f.life);
    for (const f of F.fx) {
      const k = (tm - f.at) / f.life;
      if (f.k === "spark") { g.save(); g.translate(f.x, f.y); g.strokeStyle = f.col; g.lineWidth = 6 * (1 - k); g.shadowColor = f.col; g.shadowBlur = 14;
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + f.r, r1 = 14 + k * f.s * .5, r2 = r1 + f.s * .35 * (1 - k); g.beginPath(); g.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); g.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); g.stroke(); }
        g.restore(); }
      else if (f.k === "ko") { g.save(); g.translate(f.x, f.y); g.rotate(f.a); const gr = g.createLinearGradient(0, 0, 900, 0); gr.addColorStop(0, `rgba(255,240,200,${1 - k})`); gr.addColorStop(1, "rgba(232,121,249,0)");
        g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(900, -160 * (1 - k * .5)); g.lineTo(900, 160 * (1 - k * .5)); g.closePath(); g.fill(); g.restore(); }
    }
    g.restore();
    if (F.hurt && tm - F.hurt < 220) { g.fillStyle = `rgba(255,255,255,${.16 * (1 - (tm - F.hurt) / 220)})`; g.fillRect(0, 0, Wd, Hd); }
    if (F.flash && tm - F.flash < 350) { g.fillStyle = `rgba(255,240,220,${.45 * (1 - (tm - F.flash) / 350)})`; g.fillRect(0, 0, Wd, Hd); }
    // FIGHT!, KO! and GAME!: they pop in, hold, and fade
    if (F.banner) { const k = (tm - F.banner.at) / 1100;
      if (k > 1) F.banner = null;
      else { const pop = k < .18 ? 1.6 - (k / .18) * .6 + Math.sin(k / .18 * Math.PI) * .12 : 1 + (k - .18) * .08, al = k > .75 ? 1 - (k - .75) / .25 : 1;
        g.save(); g.translate(Wd / 2, Hd * .36); g.scale(pop, pop); g.rotate(-.05); g.globalAlpha = al;
        g.font = `900 ${Math.min(120, Wd / 6)}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
        g.lineWidth = 14; g.strokeStyle = "#2a0a4a"; g.strokeText(F.banner.text, 0, 0); g.fillStyle = F.banner.col; g.shadowColor = F.banner.col; g.shadowBlur = 30; g.fillText(F.banner.text, 0, 0); g.restore(); } }
    // where a Dawn is when she's off the screen: an arrow at the edge
    for (const [x, y, mine] of [[P.x, P.y, true], opp ? [opp.x, opp.y, false] : null].filter(Boolean)) {
      if (mine && P.out) continue;
      const px = Wd / 2 + (x - c.x) * c.z, py = Hd / 2 + (y - 40 - c.y) * c.z;
      if (px > 0 && px < Wd && py > 0 && py < Hd) continue;
      const ex = Math.max(28, Math.min(Wd - 28, px)), ey = Math.max(70, Math.min(Hd - 150, py));
      g.fillStyle = mine ? "#ffd34a" : "#c084fc"; g.beginPath(); g.arc(ex, ey, 18, 0, 7); g.fill(); g.fillStyle = "#1a0b2e"; g.font = "900 14px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(mine ? "You" : "P2", ex, ey + 1);
    }
  }
  function drawStage(tm) {
    const [L, R, T] = D.STAGE;
    // the island's underside: Dawnverse crystal, hanging to a point
    g.save();
    const rock = g.createLinearGradient(0, T, 0, T + 320); rock.addColorStop(0, "#4b1f86"); rock.addColorStop(1, "#1a0b2e");
    g.fillStyle = rock; g.beginPath(); g.moveTo(L, T); g.lineTo(R, T); g.lineTo(R - 40, T + 90); g.lineTo(R - 150, T + 170); g.lineTo(120, T + 250); g.lineTo(0, T + 330); g.lineTo(-140, T + 240); g.lineTo(L + 130, T + 180); g.lineTo(L + 30, T + 80); g.closePath(); g.fill();
    g.strokeStyle = "#a57bff66"; g.lineWidth = 3; g.stroke();
    // David Stones set in the rock
    [["#ff5a8a", -250, 90], ["#7dd3fc", -90, 150], ["#ffd34a", 60, 110], ["#7dffa8", 220, 70], ["#c084fc", 10, 230]].forEach(([col, x, y], i) => {
      g.shadowColor = col; g.shadowBlur = 16 + Math.sin(tm / 500 + i) * 6; g.fillStyle = col; g.beginPath(); g.moveTo(x, y - 18); g.lineTo(x + 13, y); g.lineTo(x, y + 18); g.lineTo(x - 13, y); g.closePath(); g.fill(); });
    g.shadowBlur = 0;
    // the top: a gold-trimmed floor with Dawn's mark in the middle
    const top = g.createLinearGradient(0, T, 0, T + 30); top.addColorStop(0, "#8b5cf6"); top.addColorStop(1, "#4b1f86");
    g.fillStyle = top; g.fillRect(L, T, R - L, 30);
    g.fillStyle = "#ffd34a"; g.shadowColor = "#ffd34a"; g.shadowBlur = 14; g.fillRect(L, T - 3, R - L, 5); g.shadowBlur = 0;
    g.fillStyle = "#f2b100"; g.beginPath(); g.roundRect(-22, T + 4, 44, 22, 6); g.fill(); g.fillStyle = "#4a2466"; g.font = "900 18px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("D", 0, T + 16);
    // the floating platforms: slabs of Dawn energy
    for (const [a, b, y] of D.PLATS) {
      const gl = .6 + Math.sin(tm / 600 + a) * .15;
      g.fillStyle = `rgba(165,123,255,${gl * .55})`; g.beginPath(); g.roundRect(a, y, b - a, 14, 7); g.fill();
      g.strokeStyle = "#ffd34a"; g.lineWidth = 3; g.shadowColor = "#ffd34a"; g.shadowBlur = 12; g.beginPath(); g.moveTo(a + 4, y); g.lineTo(b - 4, y); g.stroke(); g.shadowBlur = 0;
    }
    g.restore();
  }
  // a Dawn: a little body with her picture as the head, arms that swing with her attacks, and her shield when she guards
  function drawFighter(f, x, y, mine, tm) {
    const col = mine ? "#ffd34a" : "#c084fc", dark = mine ? "#a3700a" : "#6d28d9", fc = f.fc || 1;
    const inv = mine ? f.inv : f.inv; if (inv > 0 && Math.floor(tm / 90) % 2) g.globalAlpha = .45;
    g.save(); g.translate(x, y);
    const stunned = mine ? f.stun : (f.stun || (!f.a && Math.hypot(f.vx || 0, f.vy || 0) > 900));
    // squash and stretch: long while she jumps or falls, squashed for a moment when she lands, a little bounce while she runs
    const air = Math.min(.16, Math.abs(f.vy || 0) / 5200), lk = f.land ? Math.max(0, 1 - (tm - f.land) / 160) : 0;
    const bob = f.ground !== false && Math.abs(f.vx || 0) > 60 ? Math.abs(Math.sin(tm / 70)) * .05 : 0;
    const sy = 1 + air - lk * .22 + bob, sx = 1 - air * .55 + lk * .2 - bob * .5; g.scale(sx, sy);
    if (stunned) g.rotate(Math.sin(tm / 40) * .25 * fc);
    const a = f.a, m = MOVES[a], ap = mine ? f.ap : (f.ap < 0 ? -1 : f.ap + (f.age || 0));
    let reach = 0, armUp = 0, kick = 0;
    if (a === "smash" && ap < 0) reach = -.4;
    else if (m) { const ph = (ap - m.start) / m.act; reach = ph < 0 ? -.3 * (ap / m.start) : ph <= 1 ? 1 : Math.max(0, 1 - (ap - m.start - m.act) / .15); if (a === "up" || a === "rise") { armUp = reach; reach = 0; } if (a === "down") { kick = reach; reach = 0; } }
    else if (a === "beam") reach = .7;
    // legs
    const run = f.ground && Math.abs(f.vx || 0) > 40 ? Math.sin(tm / 60) * 10 : 0;
    g.fillStyle = dark; g.beginPath(); g.roundRect(-16 + run * .4, -26, 12, 26 + (kick ? 14 * kick : 0), 5); g.roundRect(4 - run * .4, -26, 12, 26, 5); g.fill();
    // body
    const bodyG = g.createLinearGradient(0, -62, 0, -20); bodyG.addColorStop(0, col); bodyG.addColorStop(1, dark);
    g.fillStyle = bodyG; g.beginPath(); g.roundRect(-20, -62, 40, 40, 12); g.fill();
    g.fillStyle = "#ffffffcc"; g.font = "900 16px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("D", 0, -42);
    // arms (a fist that reaches out on a hit)
    const fx = fc * (24 + reach * 40), fy = -48 - armUp * 70;
    g.strokeStyle = dark; g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.moveTo(fc * 14, -50); g.lineTo(fx, fy); g.stroke();
    g.fillStyle = "#f2c9a8"; g.beginPath(); g.arc(fx, fy, a === "smash" ? 11 : 8, 0, 7); g.fill();
    if (f.charge > 0) { g.shadowColor = "#ffd34a"; g.shadowBlur = 10 + f.charge * 30; g.strokeStyle = `rgba(255,211,74,${.4 + f.charge * .5})`; g.lineWidth = 3; g.beginPath(); g.arc(fx, fy, 14 + f.charge * 10 + Math.sin(tm / 50) * 3, 0, 7); g.stroke(); g.shadowBlur = 0; }
    if (m && reach >= 1 || (a === "up" || a === "rise") && armUp >= 1) { g.strokeStyle = "#fff8"; g.lineWidth = 3; g.beginPath(); g.arc(fx, fy, 18, 0, 7); g.stroke(); }
    if (a === "rise") { g.fillStyle = "#ffd34a55"; g.beginPath(); g.moveTo(-26, 0); g.lineTo(26, 0); g.lineTo(0, 40 + Math.random() * 20); g.closePath(); g.fill(); }
    // head: her picture
    g.save(); g.beginPath(); g.arc(0, -86, 24, 0, 7); g.closePath(); g.fillStyle = "#2a1f45"; g.fill(); g.clip();
    const im = img(picOf(f.p)); if (im) { const s = Math.max(48 / im.width, 48 / im.height); g.scale(fc < 0 ? -1 : 1, 1); g.drawImage(im, -im.width * s / 2, -86 - im.height * s / 2.6, im.width * s, im.height * s); }
    g.restore();
    g.lineWidth = 4; g.strokeStyle = col; g.beginPath(); g.arc(0, -86, 24, 0, 7); g.stroke();
    // guard: a bubble of Compound D
    if (f.gd) { const k = Math.max(.25, (mine ? f.guard : 70) / GUARD.max); g.fillStyle = `rgba(56,189,248,${.18 + .2 * k})`; g.strokeStyle = "#7dd3fc"; g.lineWidth = 3; g.beginPath(); g.arc(0, -52, 34 + 26 * k, 0, 7); g.fill(); g.stroke(); }
    g.restore(); g.globalAlpha = 1;
    // name
    g.font = "800 14px system-ui, sans-serif"; g.textAlign = "center"; g.fillStyle = col; g.shadowColor = "#000"; g.shadowBlur = 5; g.fillText(mine ? "You" : f.n, x, y - 122); g.shadowBlur = 0;
    if (mine && f.inv > 0) { g.strokeStyle = "#fff6"; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y + 2, 40, 8, 0, 0, 7); g.stroke(); }
  }
  // particles: dust when Dawns run and land, sparks when hits land, rings for air jumps
  function dust(x, y, dir) { (F.parts ||= []).push({ k: "dust", x, y: y - 4, vx: dir * (40 + Math.random() * 60), vy: -20 - Math.random() * 30, r: 5 + Math.random() * 4, col: "#d8c8ff", a: .5, life: .45, max: .45, drag: 3 }); }
  function puff(x, y, n) { for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1; (F.parts ||= []).push({ k: "dust", x: x + d * 10, y: y - 4, vx: d * (60 + Math.random() * 160), vy: -30 - Math.random() * 60, r: 6 + Math.random() * 6, col: "#e9e2ff", a: .55, life: .5, max: .5, drag: 4 }); } }
  function sparks(x, y, n, col, speed = 600) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = speed * (.4 + Math.random() * .8); (F.parts ||= []).push({ k: "spark", x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 1400, r: 4 + Math.random() * 4, col, life: .55, max: .55, drag: 2 }); } }
  function ring(x, y, col, r = 46) { (F.parts ||= []).push({ k: "ring", x, y: y - 4, vx: 0, vy: 0, r, col, life: .35, max: .35 }); }
  function banner(text, col) { F.banner = { text, col, at: performance.now() }; }
  function trail(k, x, y, on, tm) { const T = (F.trails ||= {}); const tr = (T[k] ||= []); if (on) tr.push({ x, y, t: tm }); while (tr.length && (tr.length > 14 || tm - tr[0].t > 300)) tr.shift(); }
  function burst(x, y, power, mineHit) { F.fx.push({ k: "spark", x, y, s: Math.min(160, 40 + power / 12), r: Math.random(), col: mineHit ? "#ffd34a" : "#ff8ad8", at: performance.now(), life: 260 }); }
  function koFx(x, y, mine) {
    const [bl, br, bt, bb] = D.BLAST, cx = Math.max(bl, Math.min(br, x)), cy = Math.max(bt, Math.min(bb, y));
    F.fx.push({ k: "ko", x: cx, y: cy, a: Math.atan2(-cy - 100, -cx), at: performance.now(), life: 900 });
    sparks(cx, cy, 36, mine ? "#ffd34a" : "#e879f9", 900); ring(cx, cy, "#ffffff", 140);
    F.shake = 26; F.flash = performance.now(); banner(mine ? "OUCH!" : "KO!", mine ? "#ff8a8a" : "#ffd34a"); host.sfx("a-boom");
  }

  // ---------- the HUD: the clock, both Dawns' damage and lives, and the end ----------
  const pctCol = p => { const k = Math.min(1, p / 150); return `rgb(255,${Math.round(255 - k * 190)},${Math.round(255 - k * 215)})`; };
  function drawHud(opp) {
    const v = F.v, meS = v.fs.find(f => f.k === F.me), oS = v.fs.find(f => f.k !== F.me);
    const k = [v.phase, Math.ceil(v.left), Math.ceil(v.cd), Math.ceil(v.wait), meS?.pct, meS?.st, oS?.pct, oS?.st, oS?.n, v.feed.length && v.feed[v.feed.length - 1].t, !!F.over, F.lost].join("|");
    if (k === hudKey) return; hudKey = k;
    const card = (f, mine) => f ? h("div", { class: "brscard" + (mine ? " mine" : "") },
      h("img", { src: picOf(f.p) || host.myPic() || "images/dawn-normal.jpg", alt: "" }),
      h("div", null, h("small", null, mine ? "You" : f.n + (f.b ? " (Bot)" : "")), h("b", { class: (F.lastPct?.[f.k] ?? f.pct) < f.pct ? "bump" : "", style: `color:${pctCol(f.pct)}` }, `${Math.floor(f.pct)}%`),
        h("span", { class: "brsstocks" }, ...Array.from({ length: 3 }, (_, i) => h("i", { class: i < f.st ? "on" : "" }))))) : h("div", { class: "brscard empty" }, h("div", null, h("small", null, "Waiting"), h("b", null, "?")));
    const top = v.phase === "waiting" ? h("div", { class: "btlbanner" }, h("b", null, "Finding an Opponent"),
        h("small", null, plain(`A bot Dawn steps in if nobody joins in ${Math.ceil(v.wait)}s`)), h("button", { class: "small main", type: "button", onclick: () => host.call("/battle/duel/join", { pic: host.myPic() || "", bot: true }).then(got).catch(() => {}) }, "Fight a Bot Now"))
      : h("div", { class: "brsclock" }, plain(v.phase === "playing" ? `${Math.floor(v.left / 60)}:${String(Math.floor(v.left % 60)).padStart(2, "0")}` : "3:00"));
    const cd = v.phase === "countdown" ? h("div", { class: "brscount" }, String(Math.max(1, Math.ceil(v.cd)))) : "";
    const feed = h("div", { class: "btlfeed" }, ...v.feed.slice(-3).map(f => h("span", null, plain(f.text))));
    const cards = h("div", { class: "brscards" }, card(meS, true), h("span", { class: "brsvs" }, "VS"), card(oS, false));
    const o = F.over, end = o ? h("div", { class: "btlend" }, h("small", null, o.won ? "Victory" : o.draw ? "Time" : "Defeat"),
      h("b", null, o.won ? "You Win!" : o.draw ? "It's a Draw" : `${o.opp} Wins`),
      h("div", { class: "btlendrow" }, h("span", null, h("b", null, String(o.kos)), plain(" knockouts")),
        o.r ? h("span", null, h("b", null, `+${fmt(o.r.dust)}`), plain(" David Dust")) : "", o.r ? h("span", null, h("b", null, `+${o.r.xp}`), plain(" Battle XP")) : ""),
      o.r?.levels ? h("p", null, plain(`Battle Level ${o.r.level}! +${fmt(o.r.levelDust)} David Dust`)) : "",
      h("div", { class: "row" }, h("button", { type: "button", onclick: () => close() }, "Back"), h("button", { class: "main", type: "button", onclick: async () => { const bot = !!oS?.b; close(); await start(bot); } }, "Play Again")))
      : F.lost ? h("div", { class: "btlend" }, h("b", null, "Lost Connection"), h("p", null, plain("The fight can't be reached right now.")), h("div", { class: "row" }, h("button", { class: "main", type: "button", onclick: close }, "Back"))) : "";
    hud.replaceChildren(top, cd, feed, cards, end);
    F.lastPct = Object.fromEntries(v.fs.map(f => [f.k, f.pct]));
  }

  function init(api, pic) { host = api; C = api.C; picOf = pic || picOf; }
  return { init, start, playing: () => !!F, moves: MOVES };
})();
