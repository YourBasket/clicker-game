/* INTO THE DAWNVERSE: the live event that plays when the countdown ends.
   The countdown flies to the middle and turns to dust, the game screen itself cracks and breaks apart, a black hole pulls
   you through space, Dawnos snaps away every purple orb, Soldier Dawn blasts you backwards, and you fall into the last orb.
   Everything you see is worked out from the time t (in seconds), so every player sees the same event. */
"use strict";
const Dawnverse = (() => {
  const G = GAME, END = 83;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const inOut = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
  const easeIn = x => x * x * x, easeOut = x => 1 - (1 - x) ** 3;
  const lerp = (a, b, x) => a + (b - a) * x;
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  let seed = 20261229;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rr = (a, b) => a + (b - a) * rnd();

  /* ---------- timeline (seconds) ---------- */
  const T = {
    fly: [0, 2.8], dust: [2.8, 5.1], crack: [5.25, 12.4], glow: [10.4, 12.4], shatter: 12.4, near: 13.2, gone: 17.4, hole: [12.4, 18.3],
    look: [18.4, 23.9], closed: [20.2, 21.8],   // through the black hole: turn around, drift away as it closes, turn back
    space: 23.9, orb1: [34, 41.1], cross1: [40.2, 41.9], fast: [42.9, 44.1],
    orbs: [[44.3, 46.7, -.55, -.35], [47.5, 49.9, .6, .3], [50.7, 53.1, 0, -.15]],
    soldier: [56.2, 57.8], beam: 57.8, white: [58.45, 61], back: [61, 62.3], turn: [62.3, 65.1],
    gather: [65.5, 68.7],   // the Dawns that flew past come back and fly into the heart of the new universe
    admire: 69, dive: [69, 71.4], light: 72.3,
    quiet: [72.7, 77.2], calm: 78.3, text1: 78.5, text2: 80.7,
  };

  /* ---------- the cracks are the edges of the pieces the screen breaks into ---------- */
  const SPOKES = 11, RINGS = [0, .13, .3, .52, .78, 1.25];
  const ang0 = Array.from({ length: SPOKES }, (_, i) => (i + rr(-.28, .28)) / SPOKES * Math.PI * 2);
  const V = ang0.map(a => RINGS.map((r, k) => k ? [Math.cos(a + rr(-.1, .1)) * r * rr(.9, 1.1), Math.sin(a + rr(-.1, .1)) * r * rr(.9, 1.1)] : [0, 0]));
  // a jagged line from p to q (the same points are used by both pieces that share it)
  const jag = (p, q, rough) => {
    let pts = [p, q];
    for (let lv = 0; lv < 4; lv++) {
      const next = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), o = rr(-1, 1) * l * rough / (lv + 1);
        next.push([(a[0] + b[0]) / 2 - dy / l * o, (a[1] + b[1]) / 2 + dx / l * o], b);
      }
      pts = next;
    }
    return pts;
  };
  const spokeOrder = [...Array(SPOKES).keys()].sort(() => rnd() - .5);
  const spokeT = []; spokeOrder.forEach((s, n) => spokeT[s] = T.crack[0] + .2 + n * .42 + rr(0, .25));
  const SEG = .4;   // seconds for a crack to run from one ring to the next
  const S = [], A = [];   // spoke edges S[i][k] (ring k to k+1), ring edges A[i][k] (spoke i to i+1 at ring k)
  for (let i = 0; i < SPOKES; i++) {
    S[i] = []; A[i] = [];
    for (let k = 0; k < RINGS.length - 1; k++) S[i][k] = { pts: jag(V[i][k], V[i][k + 1], .22), t0: spokeT[i] + k * SEG, dur: SEG };
  }
  for (let i = 0; i < SPOKES; i++) for (let k = 1; k < RINGS.length; k++) {
    const j = (i + 1) % SPOKES, ready = Math.max(spokeT[i], spokeT[j]) + k * SEG;
    const e = { pts: jag(V[i][k], V[j][k], .18), t0: ready + rr(.2, 1.4), dur: .45 + k * .08 };
    if (rnd() < .5) e.rev = true;
    A[i][k] = e;
  }
  const edges = [...S.flat(), ...A.flat().filter(Boolean)].filter(e => e.t0 < T.shatter + 1);
  // the pieces
  const shards = [];
  for (let i = 0; i < SPOKES; i++) for (let k = 0; k < RINGS.length - 1; k++) {
    const j = (i + 1) % SPOKES;
    const poly = [...S[i][k].pts, ...A[i][k + 1].pts.slice(1), ...[...S[j][k].pts].reverse().slice(1), ...(k ? [...A[i][k].pts].reverse().slice(1) : [])];
    const own = [S[i][k], A[i][k + 1], S[j][k], ...(k ? [A[i][k]] : [])];
    const done = Math.max(...own.map(e => e.t0 + e.dur));
    let cx = 0, cy = 0; for (const p of poly) { cx += p[0]; cy += p[1]; } cx /= poly.length; cy /= poly.length;
    const d = Math.hypot(cx, cy) || 1;
    shards.push({ poly, cx, cy, nx: cx / d, ny: cy / d, done, tilt: rr(-1, 1), spin: rr(-1.4, 1.4), push: rr(.12, .3), zmin: rr(.3, .55), delay: rr(0, 1.4) + d * .4, orbit: rr(.8, 1.4) * (rnd() < .5 ? 1 : 1) });
  }

  /* ---------- space ---------- */
  const far = [], near = [];
  for (let i = 0; i < 700; i++) { const u = rr(-1, 1), a = rr(0, Math.PI * 2), s = Math.sqrt(1 - u * u); far.push([s * Math.cos(a), u, s * Math.sin(a), rr(.25, 1), rnd() < .15]); }
  for (let i = 0; i < 760; i++) near.push([rr(-7, 7), rr(-5, 5), rr(-40, 40), rr(.5, 1), rnd() < .2]);
  const sideDawns = [];
  // while a universe is on screen, Dawns fly past on the other side of it so they never overlap
  const uniSpots = [[T.orb1[0], T.orb1[1], .16, -.08], ...T.orbs.map(([a, b, ox, oy]) => [a, b, ox * .4, oy * .4])];
  for (let t = T.space + 1.4, i = 0; t < T.soldier[0] - 2.6; t += rr(1.2, 1.7), i++) {
    if (t > 34 && t < 37) continue;
    const dur = t > 37.4 ? 2.2 : 3, u = uniSpots.find(([a, b]) => t < b + 2.4 && t + dur > a - .5);
    if (u) continue;   // while a universe is on screen, its own Dawns come out of it instead
    const side = i % 2 ? 1 : -1, y = rr(-1, 1);
    sideDawns.push({ t, side, y, x: rr(1.9, 2.6), img: i, spin: rr(-.4, .4), dur });
  }
  const GATHER = Array.from({ length: 9 }, (_, i) => ({
    t: T.gather[0] + i * .27 + rr(-.05, .05), dur: 1.5, a: i / 9 * Math.PI * 2 + rr(-.25, .25) - Math.PI / 2, r: rr(.5, .62), img: i, swirl: rr(.5, .9) * (i % 2 ? 1 : -1), spin: rr(-1.2, 1.2),
  }));
  const speed = t => t < T.hole[0] + 2.5 ? 0
    : t < T.hole[1] ? 6 * inOut(prog(t, T.hole[0] + 2.5, T.hole[1]))
    : t < T.space ? lerp(6, 2.5, smooth(T.hole[1], T.hole[1] + 1.2, t))     // drifting slowly while you look back
    : t < T.space + 1.4 ? lerp(2.5, 16, inOut(prog(t, T.space, T.space + 1.4)))
    : t < T.fast[0] ? 16 + Math.sin(t * .7) * 1.5
    : t < T.fast[1] ? lerp(16, 30, inOut(prog(t, ...T.fast)))
    : t < T.soldier[0] ? 30
    : t < T.beam ? lerp(30, 8, inOut(prog(t, T.soldier[0], T.beam)))
    : t < T.white[0] ? 8
    : t < T.white[1] ? lerp(8, -26, smooth(T.white[0], T.white[0] + .5, t))     // the beam shoves you backwards
    : t < T.turn[0] ? -3.8 - 22.2 * Math.exp(-(t - T.white[1]) * 1.6)
    : t < T.turn[1] ? lerp(-3.8 - 22.2 * Math.exp(-(T.turn[0] - T.white[1]) * 1.6), -3, inOut(prog(t, ...T.turn)))
    : t < T.dive[0] ? lerp(-3, -.4, smooth(T.turn[1], T.turn[1] + .9, t))     // a moment to take in the new universe
    : -.4 - 11.6 * easeIn(prog(t, ...T.dive));
  const DT = 1 / 120, distTable = [0];
  for (let i = 1; i <= END / DT + 2; i++) distTable.push(distTable[i - 1] + speed(i * DT) * DT);
  const dist = t => { const i = clamp(t / DT, 0, distTable.length - 2), f = i - Math.floor(i); return lerp(distTable[Math.floor(i)], distTable[Math.floor(i) + 1], f); };

  /* ---------- pictures ---------- */
  // the Dawns from the other universes (images/event/)
  const EVENT_DAWNS = ["dawntdm", "dawnularmmos", "dawnpy", "ender-dawn", "spawn", "dawnlaten", "deeper", "dawnbie", "dawnex", "deve", "dawnlager", "luigi-dawn", "sonic-dawn", "eggman-dawn", "amy-dawn", "shadow-dawn", "knuckles-dawn"];
  const imgs = {};
  const load = src => new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
  async function preload() {
    const list = EVENT_DAWNS.map(n => `images/event/${n}.jpg`);
    imgs.side = (await Promise.all(list.map(load))).filter(Boolean);
    imgs.dawnos = await load("images/dawnos-ghost.webp");
    imgs.md = {}; await Promise.all(EVENT_DAWNS.map(async n => { imgs.md[n] = await load(`images/event/${n}.jpg`); }));
    imgs.soldier = await load("images/soldier-dawn-cut.webp");
  }
  // a picture of the game screen, which is what cracks and breaks
  let snap = null, snapW = 0;
  // It works wherever the player is (any tab, a popup, the Arcade, Dawn Poker): it's a picture of exactly what's on screen.
  // If the web font can't be fetched it tries again without it, and a picture that won't load is left blank instead of failing.
  const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("too slow")), ms))]);
  async function snapshot() {
    try {
      if (!window.htmlToImage) await within(new Promise((ok, no) => { const s = document.createElement("script"); s.src = "vendor/html-to-image.js"; s.onload = ok; s.onerror = no; document.head.append(s); }), 4000);
    } catch { snap = null; return; }
    document.documentElement.classList.add("dvsnap");   // no scroll bars in the picture
    const root = document.body, bg = getComputedStyle(root).backgroundColor;
    snapW = document.documentElement.clientWidth || innerWidth;
    const opts = { width: snapW, height: innerHeight, pixelRatio: Math.min(devicePixelRatio || 1, 1.5), imagePlaceholder: BLANK, cacheBust: false,
      backgroundColor: bg && bg !== "rgba(0, 0, 0, 0)" ? bg : "#0b0d12", style: { transform: `translate(${-scrollX}px, ${-scrollY}px)` },
      filter: e => e.id !== "dvEvent" };
    for (const extra of [{}, { fontEmbedCSS: "" }]) {
      try { snap = await within(htmlToImage.toCanvas(root, { ...opts, ...extra }), 3500); if (snap && snap.width) return; } catch { snap = null; }
    }
    snap = null;
  }

  /* ---------- where the cracks start: the middle of the screen, or (at a Verse-Up) the button the player pressed ---------- */
  let org = null;
  function C0() {
    const cx = org ? org.x : W / 2, cy = org ? org.y : H / 2;
    const R = org ? Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - cx, y - cy))) : Math.hypot(W, H) / 2;
    return { cx, cy, R };
  }
  /* ---------- the screen ---------- */
  let beamCv = null;
  let wrap, cv, ctx, W = 0, H = 0, chip = null, font = "system-ui, sans-serif", box = null;
  function mount() {
    if (wrap) return;
    // a modal <dialog>: it sits above everything, even popups and the Arcade's screen, wherever the player is
    wrap = document.createElement("dialog"); wrap.id = "dvEvent";
    wrap.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;overflow:hidden;z-index:2147483000;pointer-events:auto;cursor:default;touch-action:none;color-scheme:dark";
    const back = document.createElement("style"); back.textContent = "#dvEvent::backdrop{background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}";   // the game's popups blur what's behind them: not this one
    document.head.append(back);
    wrap.oncancel = e => e.preventDefault();   // Escape doesn't close it
    cv = document.createElement("canvas"); cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    wrap.append(cv); document.documentElement.append(wrap);
    try { wrap.showModal(); } catch { wrap.setAttribute("open", ""); }
    dispatchEvent(new Event("blur"));   // an Arcade game in progress pauses
    ctx = cv.getContext("2d");
    const c = document.getElementById("evChip"); chip = c && !c.hidden ? c.getBoundingClientRect() : null;
    if (c) c.style.visibility = "hidden";
    font = getComputedStyle(document.body).fontFamily || font;
    document.body.inert = true;   // every button stops working
    size(); addEventListener("resize", size);
  }
  function size() {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0);
    makeBox();
  }
  const bigScale = () => Math.min(W / 150 * .5, 5);

  /* ---------- the countdown, and the dust it turns into ---------- */
  function drawBox(c, s, d = 1) {   // d: how far forward the numbers have come (1 = flat)
    const w = 150, h = 42;
    c.save(); c.scale(s, s);
    const g = c.createRadialGradient(0, -h / 2, 0, 0, -h / 2, w * .7); g.addColorStop(0, "#5b36b8"); g.addColorStop(1, "#24123f");
    c.fillStyle = g; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 14); c.fill();
    c.strokeStyle = "#9b7bffaa"; c.lineWidth = 1; c.stroke();
    c.textAlign = "center";
    if (d !== 1) {   // the numbers come forward, glowing brighter the closer they get
      c.save(); c.translate(0, -6); c.scale(d, d); c.shadowColor = "#c9a8ff"; c.shadowBlur = 6 + (d - 1) * 60; c.fillStyle = "#f1eaff"; c.font = `800 15px ${font}`; c.fillText("00:00:00", 0, 5); c.restore();
    } else { c.fillStyle = "#e4d9ff"; c.font = `800 15px ${font}`; c.fillText("00:00:00", 0, -1); }
    c.fillStyle = "#c9b3ff"; c.font = `800 7.5px ${font}`; c.fillText(G.event.name.toUpperCase(), 0, 12);
    c.restore();
  }
  // the countdown at its biggest, as a picture, and the grains of dust it breaks into
  function makeBox() {
    const s = bigScale(), w = Math.ceil(150 * s + 100), h = Math.ceil(42 * s + 100);
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d"); x.translate(w / 2, h / 2); x.shadowColor = PURPLE; x.shadowBlur = 40; drawBox(x, s);
    box = makeDust(c, w, h, 4200);
  }
  /* ---------- drawing helpers ---------- */
  const PURPLE = "#a46bff";
  function glowDot(x, y, r, inner, outer, a = 1, c = ctx) {
    if (r <= 0 || a <= 0) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, inner); g.addColorStop(1, outer);
    c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  }

  /* ---------- the orbs are whole universes: stars, clouds and a spiral galaxy inside a glowing bubble ---------- */
  let uni = null;
  function makeUniverse() {
    const N = 1024, c = document.createElement("canvas"); c.width = c.height = N;
    const x = c.getContext("2d"), m = N / 2;
    let sd = 4242; const r2 = (a = 0, b = 1) => a + (b - a) * ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const bg = x.createRadialGradient(m, m, 0, m, m, m); bg.addColorStop(0, "#2a1260"); bg.addColorStop(.6, "#140a3a"); bg.addColorStop(1, "#070418");
    x.fillStyle = bg; x.fillRect(0, 0, N, N);
    x.globalCompositeOperation = "lighter";
    const cols = ["#7b3dff", "#ff5fd2", "#3d6bff", "#b26bff", "#2fc6ff"];
    for (let i = 0; i < 46; i++) glowDot(r2(.1, .9) * N, r2(.1, .9) * N, r2(.08, .3) * N, cols[i % cols.length] + "22", "#00000000", 1, x);
    for (let i = 0; i < 2600; i++) {   // stars
      const s = r2() < .97 ? r2(.6, 1.6) : r2(2, 3.4); x.globalAlpha = r2(.25, 1);
      x.fillStyle = r2() < .2 ? "#d9c4ff" : r2() < .1 ? "#ffd9f2" : "#ffffff"; x.fillRect(r2() * N, r2() * N, s, s);
    }
    for (let i = 0; i < 14; i++) {   // little far-off galaxies
      const gx = r2(.12, .88) * N, gy = r2(.12, .88) * N, gs = r2(6, 18);
      x.save(); x.translate(gx, gy); x.rotate(r2(0, 3)); x.scale(1, r2(.3, .6)); glowDot(0, 0, gs, "#fff8ffcc", "#b28bff00", 1, x); x.restore();
    }
    x.globalAlpha = 1;
    // the big spiral galaxy in the middle
    for (let i = 0; i < 9000; i++) {
      const arm = i % 3, d = Math.pow(r2(), .7), a = arm * 2.094 + d * 5.6 + r2(-.35, .35) * (1 - d * .5);
      const rad = d * N * .36, px = m + Math.cos(a) * rad + r2(-6, 6), py = m + Math.sin(a) * rad * .62 + r2(-6, 6);
      x.globalAlpha = (1 - d) * .55 + .1; x.fillStyle = d < .25 ? "#fff3e6" : r2() < .5 ? "#c9a7ff" : "#9fb8ff";
      const s = r2(.8, 2.2); x.fillRect(px, py, s, s);
    }
    x.globalAlpha = 1;
    glowDot(m, m, N * .14, "#fff6eecc", "#ffb8ff00", 1, x);
    glowDot(m, m, N * .05, "#ffffffff", "#ffffff00", 1, x);
    uni = c;
  }
  function orb(x, y, r, a = 1, t = 0, c = ctx, halo = true) {
    if (r < .5 || a <= 0) return;
    if (!uni) makeUniverse();
    if (halo) {
      c.save(); c.globalCompositeOperation = "lighter";
      glowDot(x, y, r * 3, "#7b3dff3a", "#7b3dff00", a, c);
      glowDot(x, y, r * 1.5, "#c49bff70", "#7b3dff00", a, c);
      c.restore();
    }
    c.save(); c.globalAlpha = a;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
    c.translate(x, y); c.rotate(t * .12); c.drawImage(uni, -r * 1.05, -r * 1.05, r * 2.1, r * 2.1); c.rotate(-t * .12); c.translate(-x, -y);
    // the bubble: dark edge, a soft shine, and a bright rim
    const edge = c.createRadialGradient(x, y, r * .55, x, y, r); edge.addColorStop(0, "#00000000"); edge.addColorStop(.85, "#12053066"); edge.addColorStop(1, "#b48cffaa");
    c.fillStyle = edge; c.fillRect(x - r, y - r, r * 2, r * 2);
    const shine = c.createRadialGradient(x - r * .38, y - r * .42, 0, x - r * .38, y - r * .42, r * .7); shine.addColorStop(0, "#ffffff40"); shine.addColorStop(1, "#ffffff00");
    c.fillStyle = shine; c.fillRect(x - r, y - r, r * 2, r * 2);
    c.restore();
    c.save(); c.globalAlpha = a * .9; c.strokeStyle = "#e6d6ff"; c.lineWidth = Math.max(1, r * .018); c.shadowColor = PURPLE; c.shadowBlur = Math.min(30, r * .3);
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); c.restore();
  }

  /* ---------- turning to dust: a picture breaks into grains that blow away, starting from one side ---------- */
  function makeDust(src, w, h, cap = 4200) {
    const data = src.getContext("2d").getImageData(0, 0, w, h).data, grains = [];
    const step = Math.max(2, Math.round(Math.sqrt(w * h / cap)));
    let sd = 77; const r2 = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let yy = 0; yy < h; yy += step) for (let xx = 0; xx < w; xx += step) {
      const i = (yy * w + xx) * 4; if (data[i + 3] < 50) continue;
      grains.push({ x: xx - w / 2, y: yy - h / 2, c: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`, r: r2(), r3: r2(), s: step });
    }
    return { c: src, w, h, grains };
  }
  // k goes 0 to 1: the front sweeps across, each grain drifts away and fades.
  // at(s) says where the picture is s seconds in ({ x, y, s: scale }), so it can keep moving while it turns to dust;
  // grains it leaves behind only partly follow it, so the dust trails behind whichever way it's going. dx/dy is the wind when it's still.
  function drawDust(d, k, life, span, at, dx = 1, dy = -.6) {
    const wob = y => Math.sin(y * .21 + 3) * d.h * .05 + Math.sin(y * .07) * d.h * .07;
    const start = -d.w / 2 - d.h * .15, front = lerp(start, d.w / 2 + d.h * .15, clamp(k * span / (span - life)));
    const pxs = (d.w + d.h * .3) / (span - life);   // how fast the front moves, in picture pixels a second
    const now = k * span, P = at(now), Pb = at(Math.max(0, now - .1));
    let vx = P.x - Pb.x, vy = P.y - Pb.y; const vl = Math.hypot(vx, vy);
    let wx = dx, wy = dy;
    if (vl > 2) { wx = -vx / vl; wy = -vy / vl - .25; }   // blown back the way it came
    // the part that's still whole
    ctx.save(); ctx.translate(P.x, P.y); ctx.scale(P.s, P.s);
    ctx.beginPath(); ctx.moveTo(d.w / 2 + 4, -d.h / 2 - 4);
    for (let y = -d.h / 2 - 4; y <= d.h / 2 + 4; y += 4) ctx.lineTo(front + wob(y), y);
    ctx.lineTo(d.w / 2 + 4, d.h / 2 + 4); ctx.closePath(); ctx.clip();
    ctx.drawImage(d.c, -d.w / 2, -d.h / 2); ctx.restore();
    // the grains
    for (const g of d.grains) {
      if (g.x > front + wob(g.y)) continue;
      const tr = (g.x - wob(g.y) - start) / pxs, dt = now - tr + g.r * .12;   // seconds since it broke off
      if (dt > life || dt < 0) continue;
      const q = dt / life, e = easeOut(q), Q = at(clamp(tr, 0, now));
      ctx.globalAlpha = (1 - q) * (1 - q);
      ctx.fillStyle = g.c;
      const x = Q.x + g.x * Q.s + (P.x - Q.x) * .3 + e * Q.s * (wx * (50 + g.r * 90) + Math.sin(dt * 3.5 + g.r * 9) * 6);
      const y = Q.y + g.y * Q.s + (P.y - Q.y) * .3 + e * Q.s * (wy * (50 + g.r3 * 80) + Math.cos(dt * 3 + g.r3 * 7) * 5);
      const s = g.s * Q.s * (1 - q * .5); ctx.fillRect(x, y, s, s);
    }
    ctx.globalAlpha = 1;
  }
  // the universes you fly past: where each one ends up (as a share of the screen) and how big it gets.
  // They grow at a steady rate the whole way, so they come smoothly into view and keep going after they're snapped.
  const UNI = [
    { a: T.orb1[0], b: T.orb1[1], x: .16, y: -.08, r: .12, z0: 40 },
    ...T.orbs.map(([a, b, ox, oy]) => ({ a, b, x: ox * .4, y: oy * .4, r: .1, z0: 14 })),
  ];
  function uniAt(u, t) {
    const s0 = 1 / u.z0, s = s0 + (t - u.a) * (1 - s0) / (u.b - u.a);   // s is 1 at the moment it's snapped
    return { x: u.x * W * s, y: u.y * H * s, s };
  }
  // a snapped orb, ready to turn to dust (drawn once, at the size it was when it was snapped)
  const orbDustCache = {};
  function orbDust(i, r, t) {
    const key = i + ":" + Math.round(r);
    if (!orbDustCache[key]) {
      const n = Math.ceil(r * 2 + 8), c = document.createElement("canvas"); c.width = c.height = n;
      orb(n / 2, n / 2, r, 1, t, c.getContext("2d"), false);
      orbDustCache[key] = makeDust(c, n, n, 3600);
    }
    return orbDustCache[key];
  }
  // each universe has its own Dawns, who fly out of it toward you before Dawnos snaps it away
  const UNI_DAWNS = [["dawntdm", "dawnpy", "dawnex", "deve"], ["dawnularmmos", "spawn", "dawnlaten", "dawnbie"], ["deeper", "dawnlager", "ender-dawn", "luigi-dawn"], ["sonic-dawn", "shadow-dawn", "knuckles-dawn", "eggman-dawn"]];
  const emergeTimes = (u, i) => { const E = i ? 1.75 : 2.6, n = UNI_DAWNS[i].length; return UNI_DAWNS[i].map((id, j) => ({ id, j, t0: u.b - E + j * (E - 1.2) / (n - 1) })); };
  function emerging(u, i, t) {
    for (const { id, j, t0 } of emergeTimes(u, i)) {
      const k = prog(t, t0, t0 + 1.2); if (k <= 0 || k >= 1) continue;
      const im = imgs.md[id]; if (!im) continue;
      const P = uniAt(u, t), r = u.r * Math.min(W, H) * P.s, m = Math.min(W, H);
      const ang = j * 2.2 + i * 1.3 + .5, e = easeIn(k);
      const d = r * (.15 + 2.5 * e) + m * .7 * e * e, x = P.x + Math.cos(ang) * d, y = P.y + Math.sin(ang) * d * .8, s = r * .4 + m * .55 * e * e;
      ctx.save(); ctx.globalAlpha = smooth(0, .2, k) * (1 - smooth(.85, 1, k)); ctx.translate(x, y); ctx.rotate(Math.sin(j * 3 + i) * .3 * k);
      ctx.shadowColor = PURPLE; ctx.shadowBlur = 24;
      ctx.beginPath(); ctx.arc(0, 0, s / 2, 0, Math.PI * 2); ctx.fillStyle = "#2a1450"; ctx.fill(); ctx.shadowBlur = 0;
      ctx.save(); ctx.clip(); ctx.drawImage(im, -s / 2, -s / 2, s, s); ctx.restore();
      ctx.strokeStyle = "#d4b8ff"; ctx.lineWidth = Math.max(1.5, s * .025); ctx.stroke();
      ctx.restore();
    }
  }
  // a snapped universe keeps flying along its path while it turns to dust
  function snapped(i, u, t) {
    const k = prog(t, u.b, u.b + 2.4); if (k >= 1) return;
    const P = uniAt(u, t), r = u.r * Math.min(W, H);
    ctx.save(); ctx.globalCompositeOperation = "lighter";   // the glow fades as it goes
    glowDot(P.x, P.y, r * P.s * 3, "#7b3dff3a", "#7b3dff00", 1 - smooth(0, .5, k)); glowDot(P.x, P.y, r * P.s * 1.5, "#c49bff70", "#7b3dff00", 1 - smooth(0, .6, k));
    ctx.restore();
    drawDust(orbDust(i, r, u.b), k, 1.4, 2.4, s => uniAt(u, u.b + s), .9, -.5);
  }
  function dawnos(k, from, to, size, snapAt) {
    if (!imgs.dawnos || k <= 0 || k >= 1) return;
    const e = inOut(k), x = lerp(from[0], to[0], e) * W, y = lerp(from[1], to[1], e) * H, s = size * H;
    ctx.save(); ctx.globalAlpha = smooth(0, .3, k) * (1 - smooth(.7, 1, k)) * .5; ctx.shadowColor = "#c07bff"; ctx.shadowBlur = 30;
    ctx.drawImage(imgs.dawnos, x - s / 2, y - s / 2, s, s); ctx.restore();
    const f = 1 - Math.abs(k - snapAt) / .05;   // the snap: a small flash at the gauntlet
    if (f > 0) { ctx.save(); ctx.globalCompositeOperation = "lighter"; glowDot(x - s * .25, y + s * .2, s * .16 * f, "#fff8e0", "#ffb84d00", f * .8); ctx.restore(); }
  }

  /* ---------- one frame ---------- */
  function frame(t) {
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;
    if (t < T.crack[0]) {
      // the countdown comes down from the top bar, getting bigger, then turns to dust (over the live screen, dimmed)
      ctx.fillStyle = `rgba(8,4,20,${inOut(prog(t, 0, T.fly[1])) * .35})`; ctx.fillRect(0, 0, W, H);
      if (t < T.dust[0]) {
        const k = inOut(prog(t, ...T.fly)), from = chip ? [chip.x + chip.width / 2, chip.y + chip.height / 2, chip.width / 150] : [cx, 36, 1];
        ctx.save(); ctx.translate(lerp(from[0], cx, k), lerp(from[1], cy, k));
        ctx.shadowColor = PURPLE; ctx.shadowBlur = 10 + 30 * k; drawBox(ctx, lerp(from[2], bigScale(), k)); ctx.restore();
      } else drawDust(box, prog(t, ...T.dust), 1.6, T.dust[1] - T.dust[0], () => ({ x: cx, y: cy, s: 1 }));
      return;
    }
    if (t < T.shatter) return cracks(t);   // the screen cracks (the picture of it, or the live screen itself if there's no picture)
    ctx.fillStyle = "#04020a"; ctx.fillRect(0, 0, W, H);
    space(t);
  }

  // how far a loose piece has slid out by time t, before it explodes
  const slide = (s, t) => t <= s.done ? 0 : easeOut(clamp((t - s.done) / 2.5)) * (2 + 5 * prog(t, ...T.crack)) + 14 * inOut(prog(t, T.glow[0], T.shatter));
  // the game screen cracks: light shines through the cracks, and the pieces start to come apart
  function cracks(t) {
    const { cx, cy, R } = C0(), k = prog(t, ...T.crack), glow = inOut(prog(t, ...T.glow));
    const shake = 4 * easeIn(k) + 4 * glow;
    ctx.save(); ctx.translate(Math.sin(t * 53) * shake, Math.cos(t * 47) * shake);
    if (snap) { ctx.fillStyle = "#0b0d12"; ctx.fillRect(-20, -20, W + 40, H + 40); ctx.drawImage(snap, 0, 0, snapW, H); }   // without a picture, the real screen shows through underneath
    const dark = `rgba(8,4,20,${.35 + k * .3})`;
    ctx.fillStyle = dark; ctx.fillRect(-20, -20, W + 40, H + 40);
    // light behind the screen, with rays coming from the middle
    const light = path => {
      ctx.save(); ctx.clip(path);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, `rgba(255,250,255,${.7 + .3 * k})`); g.addColorStop(.3, `rgba(200,155,255,${.55 + .45 * glow})`); g.addColorStop(1, `rgba(95,45,195,${.45 + .55 * glow})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (glow > 0) {
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 24; i++) {
          const a = i / 24 * Math.PI * 2 + Math.sin(t * .8 + i) * .04;
          ctx.fillStyle = `rgba(255,245,255,${.22 * glow})`;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R * 1.2, a - .035, a + .035); ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
    };
    const loose = shards.filter(s => t > s.done);
    for (const s of loose) light(poly(s, 0, 0, 0, 1));
    for (const s of loose) {
      const m = slide(s, t), rot = s.tilt * m * .0025, p = poly(s, s.nx * m, s.ny * m, rot, 1);
      ctx.save(); ctx.clip(p);
      ctx.translate(s.nx * m + cx, s.ny * m + cy); ctx.rotate(rot); ctx.translate(-cx, -cy);
      if (snap) ctx.drawImage(snap, 0, 0, snapW, H);
      else { ctx.fillStyle = "rgba(30,24,52,.92)"; ctx.fillRect(-20, -20, W + 40, H + 40); }   // a piece of dark glass
      ctx.fillStyle = dark; ctx.fillRect(-20, -20, W + 40, H + 40);
      ctx.restore();
    }
    // the cracks themselves: thin lines of light
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const e of edges) {
      const q = prog(t, e.t0, e.t0 + e.dur); if (q <= 0) continue;
      const pts = e.rev ? [...e.pts].reverse() : e.pts, n = Math.max(2, Math.ceil(pts.length * easeOut(q)));
      ctx.beginPath();
      for (let i = 0; i < n; i++) { const p = pts[i]; i ? ctx.lineTo(cx + p[0] * R, cy + p[1] * R) : ctx.moveTo(cx + p[0] * R, cy + p[1] * R); }
      const age = smooth(0, 3, t - e.t0);
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = `rgba(150,90,255,${.2 + .3 * age + .3 * glow})`; ctx.lineWidth = 2.5 + 3 * age * k + 3 * glow; ctx.stroke();
      ctx.strokeStyle = `rgba(250,244,255,${.6 + .4 * age})`; ctx.lineWidth = .7 + .6 * age + .6 * glow; ctx.stroke();
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.globalCompositeOperation = "lighter";
    glowDot(cx, cy, R * (.15 + k * .6 + glow * .4), `rgba(175,120,255,${.1 + k * .25 + glow * .3})`, "rgba(170,110,255,0)");
    ctx.globalCompositeOperation = "source-over";
    if (t < T.dust[1]) drawDust(box, prog(t, ...T.dust), 1.6, T.dust[1] - T.dust[0], () => ({ x: cx, y: cy, s: 1 }));
    ctx.restore();
  }
  function poly(s, dx, dy, rot, scale) {
    const { cx, cy, R } = C0(), p = new Path2D(), c = Math.cos(rot), sn = Math.sin(rot);
    s.poly.forEach(([x, y], i) => {
      const X = x * R * scale, Y = y * R * scale, px = cx + X * c - Y * sn + dx, py = cy + X * sn + Y * c + dy;
      i ? p.lineTo(px, py) : p.moveTo(px, py);
    });
    p.closePath(); return p;
  }

  const beamOn = t => smooth(T.white[0], T.white[0] + .2, t) * (1 - smooth(T.white[1], T.white[1] + .5, t));
  function camera(t) {
    const s = inOut(clamp((t - T.space) / 2.5));
    return {
      roll: s * (.3 * Math.sin(t * .42) + .14 * Math.sin(t * 1.05)) + (t > T.back[0] ? 1.2 * inOut(prog(t, T.back[0], T.turn[1])) : 0),
      ox: s * (W * .09 * Math.sin(t * .5)) + Math.sin(t * 61) * 7 * beamOn(t), oy: s * (H * .07 * Math.sin(t * .35 + 1)) + Math.cos(t * 53) * 6 * beamOn(t),
      yaw: Math.PI * (inOut(prog(t, T.look[0], T.look[0] + 1.3)) - inOut(prog(t, T.look[1] - 1.3, T.look[1])) + inOut(prog(t, ...T.turn))),
    };
  }

  // the stars that streak past you (also seen inside the black hole before it swallows you); they turn with you
  function nearStars(t, f, yaw = 0) {
    const D = dist(t), v = speed(t), cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (const s of near) {
      const zw = ((s[2] - D) % 80 + 120) % 80 - 40, zt = zw + v * .045;
      const x1r = s[0] * cy - zw * sy, z1 = s[0] * sy + zw * cy, x2r = s[0] * cy - zt * sy, z2 = s[0] * sy + zt * cy;
      if (z1 < .3 || z2 < .3) continue;
      const a = smooth(40, 14, z1) * s[3];
      if (a <= .01) continue;
      const x1 = x1r / z1 * f, y1 = s[1] / z1 * f, x2 = x2r / z2 * f, y2 = s[1] / z2 * f;
      ctx.strokeStyle = s[4] ? `rgba(200,160,255,${a})` : `rgba(255,255,255,${a})`;
      ctx.lineWidth = clamp(13 / z1, .6, 3);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(Math.abs(x2 - x1) + Math.abs(y2 - y1) < .5 ? x1 + .6 : x2, y2); ctx.stroke();
    }
  }
  function farStars(cam, f, a) {
    const cyw = Math.cos(cam.yaw), syw = Math.sin(cam.yaw);
    for (const s of far) {
      const x = s[0] * cyw - s[2] * syw, z = s[0] * syw + s[2] * cyw;
      if (z <= .05) continue;
      ctx.globalAlpha = s[3] * .75 * a; ctx.fillStyle = s[4] ? "#d9c4ff" : "#fff";
      const sz = s[4] ? 1.7 : 1.1; ctx.fillRect(x / z * f - sz / 2, s[1] / z * f - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
  }

  const holeR = t => 34 * smooth(T.shatter, T.shatter + 1.4, t) + (Math.hypot(W, H) / 2 * 1.15) * easeIn(prog(t, ...T.hole)) ** 1.4;

  // the black hole, drawn around (0, 0): its spinning disc of light, the pitch-black middle (inside() draws what you see in it) and its bright edge
  function drawHole(r, t, ringA, inside) {
  const tilt = -.16, TAU = Math.PI * 2;
    // the glowing disc of light spinning around it: drawn in two halves, the far half behind the hole and the near half in front
    const disk = front => {
      ctx.save(); ctx.rotate(tilt);
      ctx.beginPath(); ctx.rect(-r * 6, front ? 0 : -r * 6, r * 12, r * 6); ctx.clip();
      ctx.scale(1, .24); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = ringA;
      const g = ctx.createRadialGradient(0, 0, r * 1.15, 0, 0, r * 3.6);
      g.addColorStop(0, "rgba(255,238,250,.95)"); g.addColorStop(.1, "rgba(255,170,232,.75)"); g.addColorStop(.38, "rgba(155,95,255,.45)"); g.addColorStop(1, "rgba(80,30,200,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 3.6, 0, TAU); ctx.arc(0, 0, r * 1.15, 0, TAU, true); ctx.fill();
      // streams of gas going round (inner ones faster)
      ctx.lineCap = "round";
      for (let i = 0; i < 70; i++) {
        const u = ((i * 37) % 100) / 100, rad = r * (1.25 + u * 2), a0 = i * 2.4 + t * (1.9 - u * 1.3);
        ctx.strokeStyle = `rgba(255,${200 + u * 40},255,${.5 * (1 - u)})`; ctx.lineWidth = r * (.05 - u * .03);
        ctx.beginPath(); ctx.arc(0, 0, rad, a0, a0 + .35 - u * .15); ctx.stroke();
      }
      ctx.restore();
    };
    ctx.save(); ctx.globalCompositeOperation = "lighter"; glowDot(0, 0, r * 3.2, "rgba(150,90,255,.3)", "rgba(150,90,255,0)", ringA); ctx.restore();
    disk(false);
    // the hole itself: pitch black, with the stars you're heading for already inside
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = "#04020a"; ctx.fill();
    ctx.clip(); if (inside) inside();
    ctx.restore();
    // light from the far side bent up over the top of the hole, and a thin bright ring right at its edge
    ctx.save(); ctx.rotate(tilt); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = ringA;
    const lens = ctx.createRadialGradient(0, 0, r * 1.01, 0, 0, r * 1.55);
    lens.addColorStop(0, "rgba(255,225,250,.8)"); lens.addColorStop(.35, "rgba(200,130,255,.35)"); lens.addColorStop(1, "rgba(120,60,255,0)");
    ctx.fillStyle = lens; ctx.beginPath(); ctx.arc(0, 0, r * 1.55, Math.PI, TAU); ctx.arc(0, 0, r * 1.01, TAU, Math.PI, true); ctx.fill();
    ctx.globalAlpha = ringA * .4; ctx.beginPath(); ctx.arc(0, 0, r * 1.3, 0, Math.PI); ctx.arc(0, 0, r * 1.01, Math.PI, 0, true); ctx.fill();
    ctx.globalAlpha = ringA; ctx.strokeStyle = "rgba(255,240,255,.9)"; ctx.lineWidth = Math.max(1.5, r * .02); ctx.shadowColor = PURPLE; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.01, 0, TAU); ctx.stroke();
    ctx.restore();
    disk(true);
  }

  function space(t) {
    const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2, f = Math.min(W, H) * .9;
    const cam = camera(t), open = smooth(T.shatter, T.shatter + 1.2, t);
    const inHole = t < T.hole[1];
    ctx.save(); ctx.translate(cx + cam.ox, cy + cam.oy); ctx.rotate(cam.roll);
    // purple clouds: around the black hole at first, then (once you're through) all around you
    const neb = inHole ? open : smooth(T.hole[1], T.hole[1] + 1.5, t);
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 4; i++) glowDot(Math.cos(t * .05 + i * 1.7) * R * .8, Math.sin(t * .07 + i * 2.3) * R * .6, R * .9, ["#3b146644", "#1a2a6633", "#5a1a5a33", "#2a106633"][i], "#00000000", neb);
    ctx.restore();
    farStars(cam, f, inHole ? open : 1);

    if (inHole) {
      // the black hole: it opens up behind the exploding glass, pulls every piece in, then swallows you.
      // Inside it you can already see the stars you're about to fly through.
      const r = holeR(t);
      const ringA = 1 - smooth(T.hole[1] - 1.2, T.hole[1] - .2, t);
      drawHole(r, t, ringA, () => { farStars(cam, f, 1); nearStars(t, f); });
      ctx.restore();
      // the light that was shining through the cracks fades as the glass flies apart
      const lf = 1 - smooth(T.shatter, T.shatter + 1.1, t), o = C0();
      if (lf > 0) {
        const g = ctx.createRadialGradient(o.cx, o.cy, 0, o.cx, o.cy, o.R);
        g.addColorStop(0, `rgba(255,250,255,${lf})`); g.addColorStop(.3, `rgba(200,155,255,${lf})`); g.addColorStop(1, `rgba(95,45,195,${lf})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      shatter(t);
      // the burst of light when the glass explodes
      const b = prog(t, T.shatter, T.shatter + .9);
      if (b < 1) { ctx.save(); ctx.globalCompositeOperation = "lighter"; glowDot(o.cx, o.cy, o.R * lerp(.6, 1.8, easeOut(b)), `rgba(255,248,255,${(1 - b) ** 2 * .8})`, "rgba(180,120,255,0)"); ctx.restore(); }
      return;
    }

    // the black hole you came through, behind you: you turn to watch it shrink and close, then turn back
    if (t > T.look[0] && t < T.look[1]) {
      const zh = lerp(6, 12, inOut(prog(t, T.look[0] + .8, T.look[1] - 1.3))), xr = zh * Math.sin(cam.yaw), zr = -zh * Math.cos(cam.yaw);   // you drift away from it
      const shut = prog(t, ...T.closed), size = 1 - easeIn(shut);
      if (zr > .05 && size > 0) {
        const r = Math.min(W, H) * .3 * 6 / zr * size;
        ctx.save(); ctx.translate(xr / zr * f, 0); drawHole(r, t, 1, null); ctx.restore();
      }
      // the moment it closes: a small flash and a ring of light
      const pop = prog(t, T.closed[1], T.closed[1] + .8);
      if (pop > 0 && pop < 1 && zr > .05) {
        const px = xr / zr * f;
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        glowDot(px, 0, Math.min(W, H) * (.05 + .35 * easeOut(pop)), `rgba(235,215,255,${(1 - pop) ** 2})`, "rgba(150,90,255,0)");
        ctx.strokeStyle = `rgba(220,190,255,${.6 * (1 - pop)})`; ctx.lineWidth = 2 + 4 * (1 - pop);
        ctx.beginPath(); ctx.arc(px, 0, Math.min(W, H) * .5 * easeOut(pop), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
    nearStars(t, f, cam.yaw);

    // Dawns flying past on the sides: they fade in far away and fly off the edge of the screen
    for (const d of sideDawns) {
      const k = prog(t, d.t, d.t + d.dur); if (k <= 0 || k >= 1) continue;
      const im = imgs.side[d.img % imgs.side.length]; if (!im) continue;
      const z = lerp(46, .7, k), x = d.side * d.x / z * f, y = d.y / z * f, s = 1.4 / z * f;
      ctx.save(); ctx.globalAlpha = smooth(0, .45, k); ctx.translate(x, y); ctx.rotate(d.spin * k);
      ctx.shadowColor = PURPLE; ctx.shadowBlur = 24;
      ctx.beginPath(); ctx.arc(0, 0, s / 2, 0, Math.PI * 2); ctx.fillStyle = "#2a1450"; ctx.fill(); ctx.shadowBlur = 0;
      ctx.save(); ctx.clip(); ctx.drawImage(im, -s / 2, -s / 2, s, s); ctx.restore();
      ctx.strokeStyle = "#d4b8ff"; ctx.lineWidth = Math.max(1.5, s * .025); ctx.stroke();
      ctx.restore();
    }

    // the universes: they grow as you fly at them, and Dawnos snaps each one to dust
    UNI.forEach((u, i) => {
      if (t > u.a && t < u.b) { const P = uniAt(u, t); orb(P.x, P.y, u.r * Math.min(W, H) * P.s, smooth(0, .4, prog(t, u.a, u.b)), t); }
      if (t >= u.b) snapped(i, u, t);
      emerging(u, i, t);
    });
    ctx.restore();

    // Dawnos flies across the screen
    dawnos(prog(t, ...T.cross1), [-.35, .62], [1.35, .4], .95, (T.orb1[1] - T.cross1[0]) / (T.cross1[1] - T.cross1[0]));
    const paths = [[[1.3, .2], [-.3, .75]], [[-.3, .15], [1.3, .85]], [[-.3, .7], [1.3, .3]]];
    T.orbs.forEach(([, b], i) => dawnos(prog(t, b - .55, b + .45), ...paths[i], .8, .55));

    // Soldier Dawn: she comes out of the distance, the star on her chest charges up, and she fires her beam straight at you.
    // It keeps hitting you, shoving you away from her (she shrinks into the distance), then it shuts off and rushes past.
    const zS = t < T.white[0] ? lerp(4, 1, easeOut(prog(t, T.soldier[0], T.beam))) : (1 + (Math.min(t, T.white[1]) - T.white[0]) * 1.3) * (1 + 7 * easeIn(prog(t, T.white[1], T.white[1] + 1.3)));
    const sS = .5 * H / zS, sxS = cx + cam.ox * .3, syS = cy - sS * .55 + sS * .955;   // the star on her chest
    if (t > T.soldier[0] && t < T.white[1] + 1.4 && imgs.soldier) {
      const k = prog(t, T.soldier[0], T.beam), x = sxS - sS / 2, y = cy - sS * .55;
      ctx.save(); ctx.globalAlpha = smooth(0, .45, k) * (1 - smooth(10, 26, zS)) * .92;   // fades only once she's tiny
      ctx.drawImage(imgs.soldier, x, y, sS, sS); ctx.restore();
      const charge = easeIn(prog(t, T.soldier[0] + .6, T.beam));
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      glowDot(sxS, syS, sS * .05 + sS * .2 * charge, "#fff6e0", "#ff8a2a00", smooth(T.soldier[0] + .3, T.soldier[0] + 1, t) * (1 - smooth(T.white[1], T.white[1] + .5, t)));
      if (charge > 0 && t < T.beam) {
        ctx.strokeStyle = `rgba(255,200,140,${.6 * charge})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sxS, syS, sS * (.5 - .44 * charge), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    if (t > T.beam && t < T.white[1] + 1) {
      const zs = 4 * zS, zt = .22, f2 = Math.min(W, H) * .9;
      const src = [(sxS - cx) * zs / f2, (syS - cy) * zs / f2, zs], tgt = [W * .12 * zt / f2, H * 1.3 * zt / f2, zt], wB = .085;   // a thick beam, like Soldier Boy's
      // the tip and the tail travel at a steady pace on screen, so you see the beam reach out and, at the end, rush past
      const along = p => { const z = 1 / lerp(1 / zs, 1 / zt, p); return (zs - z) / (zs - zt); };
      const head = along(inOut(prog(t, T.beam, T.white[0]))), tail = along(inOut(prog(t, T.white[1], T.white[1] + .55)));
      const fade = 1 - smooth(T.white[1] + .3, T.white[1] + .8, t);
      const at = u => { const z = lerp(src[2], tgt[2], u), x = lerp(src[0], tgt[0], u), y = lerp(src[1], tgt[1], u); return [cx + x / z * f2, cy + y / z * f2, wB / z * f2]; };
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      // A straight beam seen in perspective is a cone on screen, so it's one shape with a glow that follows the cone
      // (white-hot in the middle, orange at the edges), made with a gradient that turns around the cone's tip.
      const A = at(tail), Bp = at(Math.max(tail, head)), dx = Bp[0] - A[0], dy = Bp[1] - A[1], len = Math.hypot(dx, dy);
      const pulse = 1 + .06 * Math.sin(t * 47) + .04 * Math.sin(t * 83);
      if (len > .5) {
        const ux = dx / len, uy = dy / len, nx = -uy, ny = ux, dir = Math.atan2(dy, dx);
        const cone = (wm, stops, alpha) => {
          const wa = Math.min(R * 3, A[2] * wm * pulse), wb = Math.min(R * 3, Bp[2] * wm * pulse);
          let g;
          if (wb - wa > .5 && ctx.createConicGradient) {
            const back = wa * len / (wb - wa), tx = A[0] - ux * back, ty = A[1] - uy * back, half = Math.atan2(wb - wa, len), span = 2 * half / (Math.PI * 2);
            g = ctx.createConicGradient(dir - half, tx, ty);
            stops.forEach(([o, c]) => g.addColorStop(o * span, c)); g.addColorStop(Math.min(1, span + .0001), stops[0][1]);
          } else {
            g = ctx.createLinearGradient(A[0] + nx * wb, A[1] + ny * wb, A[0] - nx * wb, A[1] - ny * wb);
            stops.forEach(([o, c]) => g.addColorStop(o, c));
          }
          ctx.globalAlpha = alpha; ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(A[0] + nx * wa, A[1] + ny * wa); ctx.lineTo(Bp[0] + nx * wb, Bp[1] + ny * wb);
          ctx.lineTo(Bp[0] - nx * wb, Bp[1] - ny * wb); ctx.lineTo(A[0] - nx * wa, A[1] - ny * wa); ctx.closePath(); ctx.fill();
          ctx.globalAlpha = 1;
          return [wa, wb];
        };
        // a wide red-orange heat haze around it...
        cone(11, [[0, "rgba(255,60,10,0)"], [.2, "rgba(255,70,15,.1)"], [.4, "rgba(255,110,30,.28)"], [.5, "rgba(255,150,60,.4)"], [.6, "rgba(255,110,30,.28)"], [.8, "rgba(255,70,15,.1)"], [1, "rgba(255,60,10,0)"]], fade * (1 - smooth(0, .25, tail)));   // (the haze goes first when it shuts off)
        // ...the beam itself, with a wide white-hot core...
        const [wa, wb] = cone(5, [[0, "rgba(255,90,20,0)"], [.15, "rgba(255,110,30,.2)"], [.28, "rgba(255,160,70,.55)"], [.36, "rgba(255,215,150,.9)"], [.42, "rgba(255,250,235,1)"], [.5, "rgba(255,255,255,1)"],
          [.58, "rgba(255,250,235,1)"], [.64, "rgba(255,215,150,.9)"], [.72, "rgba(255,160,70,.55)"], [.85, "rgba(255,110,30,.2)"], [1, "rgba(255,90,20,0)"]], fade);
        // ...and bursts of energy racing down it
        ctx.lineCap = "round";
        for (let i = 0; i < 16; i++) {
          const u = lerp(tail, Math.max(tail, head), ((t * 1.6 + i / 16) % 1)), P0 = at(u), P1 = at(Math.min(1, u + .03));
          const side = Math.sin(i * 2.7) * .25;
          ctx.strokeStyle = `rgba(255,255,240,${.55 * fade})`; ctx.lineWidth = Math.max(2, P0[2] * .9);
          ctx.beginPath(); ctx.moveTo(P0[0] + nx * P0[2] * side * 5, P0[1] + ny * P0[2] * side * 5); ctx.lineTo(P1[0] + nx * P1[2] * side * 5, P1[1] + ny * P1[2] * side * 5); ctx.stroke();
        }
        if (head < 1) glowDot(Bp[0], Bp[1], wb * 1.3, `rgba(255,220,160,${.7 * fade})`, "rgba(255,120,40,0)");   // the blazing tip racing at you
        if (tail > 0) glowDot(A[0], A[1], wa * 1.4, `rgba(255,200,130,${.6 * fade})`, "rgba(255,120,40,0)");   // the end rushing past
      }
      // the blinding flare at her chest, with a streak of light across the screen
      const flare = fade * (1 - smooth(0, .15, tail));
      glowDot(sxS, syS, sS * .55 * pulse, `rgba(255,248,230,${flare})`, "rgba(255,140,50,0)");
      glowDot(sxS, syS, sS * .2 * pulse, `rgba(255,255,255,${flare})`, "rgba(255,230,200,0)");
      ctx.save(); ctx.translate(sxS, syS); ctx.scale(1, .05); glowDot(0, 0, R * 1.3, `rgba(255,190,120,${.55 * flare})`, "rgba(255,120,40,0)"); ctx.restore();
      // where it hits you: a burning glow on the screen, a warm wash over everything, and sparks flying off
      const hit = beamOn(t);
      if (hit > 0) {
        const hx = clamp(Bp[0], W * .1, W * .9), hy = clamp(Bp[1], H * .2, H * .95);
        glowDot(hx, hy, R * 1 * pulse, `rgba(255,235,205,${.8 * hit})`, "rgba(255,120,40,0)");
        glowDot(hx, hy, R * .4 * pulse, `rgba(255,255,250,${.9 * hit})`, "rgba(255,200,150,0)");
        ctx.fillStyle = `rgba(255,130,50,${(.17 + .06 * Math.sin(t * 37)) * hit})`; ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 60; i++) {
          const life = .5 + (i % 7) * .06, ph = ((t - T.white[0]) / life + i * .618) % 1, a = i * 2.39996, d = R * (.15 + .9 * ph);
          ctx.globalAlpha = (1 - ph) * hit * .9; ctx.fillStyle = i % 3 ? "#ffd9a0" : "#ffffff";
          ctx.fillRect(hx + Math.cos(a) * d, hy + Math.sin(a) * d * .8, 2.4, 2.4);
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    // the flash the moment it hits
    if (t > T.white[0] && t < T.white[0] + 1) {
      const k = (t < T.white[0] + .15 ? smooth(T.white[0], T.white[0] + .15, t) : 1 - smooth(T.white[0] + .15, T.white[0] + .9, t)) * .75;
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = `rgba(255,236,212,${k})`; ctx.fillRect(0, 0, W, H); ctx.restore();
    }

    // you turn around just as you're about to fly into a universe, and fly into it
    if (t > T.turn[0]) {
      // you get close enough for it to fill the screen, then slowly sink into it
      const fly = dist(T.turn[1]) - dist(T.dive[1]), c = Math.min(W, H) * .3 / (1.5 * R), near0 = c * fly / (1 - c), zTurn = fly + near0;   // closest: it just fills the screen
      const Rw = Math.min(W, H) * .3 * zTurn / f;   // its size, so it fills a third of the screen once you've turned
      // you drift toward it and stop for a moment to take it in; then one smooth curve carries you all the way in, getting faster
      const z0 = dist(T.dive[0]) - dist(T.dive[1]) + near0, span = T.light + .5 - T.dive[0], u = prog(t, T.dive[0], T.light + .5), m0 = speed(T.dive[0]) * span, m1 = -z0 * .6;
      const hz = (2 * u ** 3 - 3 * u * u + 1) * z0 + (u ** 3 - 2 * u * u + u) * m0 + (-2 * u ** 3 + 3 * u * u) * .004 + (u ** 3 - u * u) * m1;
      const yaw = cam.yaw, zo = t <= T.dive[0] ? Math.max(near0, dist(t) - dist(T.dive[1]) + near0) : Math.max(.004, hz);
      const xr = zo * Math.sin(yaw), zr = -zo * Math.cos(yaw);
      if (zr > .05) {
        const r = Rw / zr * f;
        const px = xr / zr * f;   // turned with the camera's roll, like the stars
        const ox = cx + cam.ox + px * Math.cos(cam.roll), oy = cy + cam.oy + px * Math.sin(cam.roll);
        orb(ox, oy, r, smooth(.4, .8, yaw / Math.PI), t);
        if (t > T.gather[0] && t < T.gather[1] + .8) gather(t, ox, oy, r);
      }
      // the light of its galaxy fills your view as you go in
      // you fly into the bright light at the heart of its galaxy, until it's all you can see
      const glow = smooth(T.dive[1] - .3, T.light, t), white = smooth(T.light - .4, T.light + .5, t);
      if (glow > 0) { ctx.save(); ctx.globalCompositeOperation = "lighter"; glowDot(cx + cam.ox, cy + cam.oy, R * (.3 + 2.2 * easeIn(glow)), `rgba(255,248,255,${glow})`, "rgba(220,170,255,0)"); ctx.restore(); }
      if (white > 0) { ctx.fillStyle = `rgba(250,244,255,${white})`; ctx.fillRect(0, 0, W, H); }
    }
    if (t > T.light + .5) final(t);
  }

  // the Dawns fly in from all around you, past you and into the heart of the universe, and it glows a little brighter with each one
  function gather(t, ox, oy, r) {
    const R = Math.hypot(W, H) / 2, s0 = Math.min(W, H) * .2;
    for (const d of GATHER) {
      const k = prog(t, d.t, d.t + d.dur);
      if (k >= 1) {   // it's in: a soft flash at the heart
        const fl = prog(t, d.t + d.dur, d.t + d.dur + .6);
        if (fl < 1) { ctx.save(); ctx.globalCompositeOperation = "lighter"; glowDot(ox, oy, r * lerp(.15, .5, easeOut(fl)), `rgba(255,240,255,${(1 - fl) * .55})`, "rgba(190,130,255,0)"); ctx.restore(); }
        continue;
      }
      if (k <= 0) continue;
      const im = imgs.side[d.img % imgs.side.length]; if (!im) continue;
      // depth: from just in front of you out to the universe, so it shrinks toward the middle
      const z = 1 / lerp(1, 1 / 26, k ** 1.6), a = d.a + d.swirl * k;
      const x = ox + Math.cos(a) * R * d.r / z, y = oy + Math.sin(a) * R * d.r / z, sz = s0 / z;
      ctx.save(); ctx.globalAlpha = smooth(0, .18, k) * (1 - smooth(.88, 1, k)); ctx.translate(x, y); ctx.rotate(d.spin * k);
      ctx.shadowColor = PURPLE; ctx.shadowBlur = 24;
      ctx.beginPath(); ctx.arc(0, 0, sz / 2, 0, Math.PI * 2); ctx.fillStyle = "#2a1450"; ctx.fill(); ctx.shadowBlur = 0;
      ctx.save(); ctx.clip(); ctx.drawImage(im, -sz / 2, -sz / 2, sz, sz); ctx.restore();
      ctx.strokeStyle = "#d4b8ff"; ctx.lineWidth = Math.max(1, sz * .025); ctx.stroke();
      ctx.restore();
    }
  }
  // inside the universe: dark, quiet, and the message
  function final(t) {
    const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2, k = smooth(T.light + 1, T.light + 2.6, t);
    if (k < 1) { const v = smooth(T.light + .4, T.light + 1.3, t); ctx.fillStyle = `rgb(${lerp(250, 120, v)},${lerp(244, 70, v)},${lerp(255, 215, v)})`; ctx.fillRect(0, 0, W, H); }
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, `rgba(36,13,72,${k})`); g.addColorStop(1, `rgba(6,2,14,${k})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 90; i++) {   // slow drifting specks
      const a = i * 2.39996, rad = ((i * 37) % 100) / 100 * R, drift = (t * 6 + i * 13) % (H * 1.2);
      ctx.globalAlpha = k * .3 * (.5 + .5 * Math.sin(t * .9 + i)); ctx.fillStyle = "#c9a7ff";
      ctx.fillRect(cx + Math.cos(a) * rad, ((cy + Math.sin(a) * rad - drift) % H + H) % H, 1.6, 1.6);
    }
    ctx.restore();
    const big = clamp(W / 24, 18, 38), small = clamp(W / 50, 13, 19);
    const a1 = smooth(T.text1, T.text1 + 1.8, t), a2 = smooth(T.text2, T.text2 + 1.8, t);
    ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const lines = wrapText("Your next journey will begin soon, in the next Dawnverse!", `800 ${big}px ${font}`, W * .84);
    ctx.font = `800 ${big}px ${font}`; ctx.fillStyle = `rgba(242,234,255,${a1})`; ctx.shadowColor = PURPLE; ctx.shadowBlur = 22 * a1;
    const top = cy - (lines.length * big * 1.25) / 2 - small;
    lines.forEach((l, i) => ctx.fillText(l, cx, top + (i + .5) * big * 1.25 + (1 - a1) * 12));
    const sub = wrapText("The next Dawnverse will be available shortly to those who have beaten Soldier Dawn.", `600 ${small}px ${font}`, W * .84);
    ctx.font = `600 ${small}px ${font}`; ctx.fillStyle = `rgba(205,185,255,${a2 * .9})`; ctx.shadowBlur = 10 * a2;
    sub.forEach((l, i) => ctx.fillText(l, cx, top + lines.length * big * 1.25 + small * (1.6 + i * 1.35) + (1 - a2) * 8));
    ctx.restore();
  }
  function wrapText(s, f, max) {
    ctx.font = f; const out = []; let line = "";
    for (const w of s.split(" ")) { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }
    return [...out, line];
  }
  // the glass explodes toward you, slows to a stop, then gets pulled back and spirals into the black hole one piece at a time
  const fallOrder = shards.map((s, i) => i).sort((a, b) => shards[a].delay - shards[b].delay);
  fallOrder.forEach((i, n) => { shards[i].fall = T.near + .3 + n / shards.length * 2.6; });   // when each piece starts falling in
  function shatter(t) {
    const { cx: ox, cy: oy, R } = C0(), hr = holeR(t), mv = inOut(prog(t, T.shatter, T.near + 1.5));
    const cx = lerp(ox, W / 2, mv), cy = lerp(oy, H / 2, mv);   // (at a Verse-Up they drift from the button toward the middle, where the black hole is)
    const list = [];
    for (const s of shards) {
      const k1 = prog(t, T.shatter, T.near), k2 = prog(t, s.fall, s.fall + 1.9);
      if (k2 >= 1) continue;
      // toward you (quick, then slowing), a short drift, then away into the hole (slow at first, then fast)
      const z = k2 > 0 ? lerp(s.zmin * (1 + .04 * prog(s.fall - .01, T.near, s.fall)), 8, inOut(k2)) : lerp(1, s.zmin, easeOut(k1)) * (1 + .04 * prog(t, T.near, s.fall));
      const m0 = slide(s, T.shatter);
      let px = s.cx * R + s.nx * m0, py = s.cy * R + s.ny * m0;
      const push = 1 + s.push * 2 * easeOut(k1), pull = 1 - easeIn(k2), sw = s.orbit * 2.4 * easeIn(k2);
      px *= push * pull; py *= push * pull;
      const c = Math.cos(sw), sn = Math.sin(sw), qx = px * c - py * sn, qy = px * sn + py * c;
      const x = cx + qx / z, y = cy + qy / z, dist = Math.hypot(x - cx, y - cy);
      // fades as it slips past the edge of the black hole, and as it gets far away
      const a = k2 > 0 ? smooth(hr * .5, hr * 1.6, dist) * (1 - smooth(.5, .95, k2)) : 1;
      if (a <= .01) continue;
      list.push({ s, z, x, y, a, sc: 1 / z, rot: s.spin * (easeOut(k1) * .45 + easeIn(k2) * 1.5) + s.tilt * m0 * .0025, k1, k2 });
    }
    list.sort((a, b) => b.z - a.z);
    const shk = 8 * (1 - smooth(T.shatter, T.shatter + .5, t));   // the shaking from the cracking dies down
    ctx.save(); ctx.translate(Math.sin(t * 53) * shk, Math.cos(t * 47) * shk);
    for (const p of list) {
      const { s, sc } = p;
      ctx.save(); ctx.globalAlpha = p.a;
      ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(sc, sc);
      const path = new Path2D(); s.poly.forEach(([px, py], i) => { const X = (px - s.cx) * R, Y = (py - s.cy) * R; i ? path.lineTo(X, Y) : path.moveTo(X, Y); }); path.closePath();
      ctx.save(); ctx.clip(path);
      if (snap) ctx.drawImage(snap, -s.cx * R - ox, -s.cy * R - oy, snapW, H); else { ctx.fillStyle = "#151326"; ctx.fill(path); }
      // darker and more purple as it's pulled in
      ctx.fillStyle = `rgba(8,4,20,${.65 + .2 * p.k2})`; ctx.fill(path);
      if (p.k2 > 0) { ctx.fillStyle = `rgba(120,60,230,${.25 * smooth(0, .6, p.k2)})`; ctx.fill(path); }
      const shine = ctx.createLinearGradient(-R * .2, -R * .2, R * .2, R * .2);
      shine.addColorStop(0, `rgba(255,255,255,${.1 * smooth(0, .4, p.k1)})`); shine.addColorStop(1, "rgba(160,110,255,0)");
      ctx.fillStyle = shine; ctx.fill(path);
      ctx.restore();
      ctx.strokeStyle = `rgba(235,220,255,${.8 * smooth(0, .25, p.k1)})`; ctx.lineWidth = 1.3 / sc; ctx.shadowColor = PURPLE; ctx.shadowBlur = 8; ctx.stroke(path);
      ctx.restore();
    }
    ctx.restore();
  }

  /* ---------- music and sound effects (made with Web Audio: no files to load) ---------- */
  const midi = n => 440 * 2 ** ((n - 69) / 12);
  function sound(ac, sfxOut, musicOut, t0) {
    // a short burst of white noise and some deep rumble, to filter into effects
    const mk = (fn) => { const len = ac.sampleRate * 2, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); fn(d, len); return b; };
    let br = 0;
    const white = mk((d, n) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; });
    const brown = mk((d, n) => { for (let i = 0; i < n; i++) { br = (br + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = br * 3.5; } });
    // a simple echo, so it sounds like a big space
    const verb = (out, time = .32, fb = .45, wet = .35) => {
      const inp = ac.createGain(), dl = ac.createDelay(2), g = ac.createGain(), lp = ac.createBiquadFilter(), w = ac.createGain();
      dl.delayTime.value = time; g.gain.value = fb; lp.type = "lowpass"; lp.frequency.value = 2600; w.gain.value = wet;
      inp.connect(out); inp.connect(dl); dl.connect(lp).connect(g).connect(dl); lp.connect(w).connect(out);
      return inp;
    };
    const fx = ac.createGain(); fx.connect(sfxOut);
    const fxv = verb(fx, .28, .35, .3);
    // the music goes through a filter (to sound muffled) and a volume (to drop it for big moments)
    const mbus = ac.createGain(), mlp = ac.createBiquadFilter(), mvol = ac.createGain();
    mlp.type = "lowpass"; mlp.frequency.value = 18000; mbus.connect(mlp).connect(mvol).connect(musicOut);
    const mv = verb(mbus, .4, .4, .35);
    // everything fades away before the final message
    for (const g of [fx, mvol]) { g.gain.setValueAtTime(1, t0 + T.quiet[0]); g.gain.linearRampToValueAtTime(0, t0 + T.quiet[1]); }

    const at = s => t0 + s;
    const noise = (s, dur, { type = "bandpass", f = 1000, f2, q = 1, vol = .3, attack = .005, b = white, pan = 0, pan2, out = fxv } = {}) => {
      const src = ac.createBufferSource(); src.buffer = b; src.loop = true;
      const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, at(s)); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, at(s + dur)); fl.Q.value = q;
      const g = ac.createGain(); g.gain.setValueAtTime(0, at(s)); g.gain.linearRampToValueAtTime(vol, at(s + attack)); g.gain.exponentialRampToValueAtTime(.0001, at(s + dur));
      const p = ac.createStereoPanner(); p.pan.setValueAtTime(pan, at(s)); if (pan2 !== undefined) p.pan.linearRampToValueAtTime(pan2, at(s + dur));
      src.connect(fl).connect(g).connect(p).connect(out); src.start(at(s), Math.random()); src.stop(at(s + dur + .05));
      return g;
    };
    const rise = (s, dur, opt) => {   // grows, then cuts off
      const g = noise(s, dur, opt); g.gain.cancelScheduledValues(at(s));
      g.gain.setValueAtTime(.0001, at(s)); g.gain.exponentialRampToValueAtTime(opt.vol, at(s + dur * .96)); g.gain.linearRampToValueAtTime(0, at(s + dur));
    };
    const tone = (s, dur, f, f2, { wave = "sine", vol = .2, attack = .01, out = fxv, release } = {}) => {
      const o = ac.createOscillator(); o.type = wave; o.frequency.setValueAtTime(f, at(s)); if (f2) o.frequency.exponentialRampToValueAtTime(f2, at(s + dur));
      const g = ac.createGain(); g.gain.setValueAtTime(0, at(s)); g.gain.linearRampToValueAtTime(vol, at(s + attack));
      if (release) { g.gain.setValueAtTime(vol, at(s + dur - release)); g.gain.linearRampToValueAtTime(0, at(s + dur)); } else g.gain.exponentialRampToValueAtTime(.0001, at(s + dur));
      o.connect(g).connect(out); o.start(at(s)); o.stop(at(s + dur + .05));
    };

    /* ----- music: D minor, 112 beats a minute ----- */
    const B = 60 / 112;
    const pad = (s, dur, notes, vol = .05, cut = 1100, att = .9) => notes.forEach(n => [-7, 7].forEach(c => {
      const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = midi(n); o.detune.value = c;
      const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = cut; lp.Q.value = .5;
      const g = ac.createGain(); g.gain.setValueAtTime(0, at(s)); g.gain.linearRampToValueAtTime(vol, at(s + att));
      g.gain.setValueAtTime(vol, at(s + dur - .6)); g.gain.linearRampToValueAtTime(0, at(s + dur + .4));
      o.connect(lp).connect(g).connect(mv); o.start(at(s)); o.stop(at(s + dur + .5));
    }));
    const bass = (s, dur, n, vol = .16) => { tone(s, dur, midi(n), null, { wave: "triangle", vol, attack: .01, out: mbus, release: .05 }); tone(s, dur, midi(n - 12), null, { vol: vol * .7, attack: .01, out: mbus, release: .05 }); };
    const pluck = (s, n, vol = .05, pan = 0) => {
      const o = ac.createOscillator(); o.type = "square"; o.frequency.value = midi(n);
      const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(3800, at(s)); lp.frequency.exponentialRampToValueAtTime(500, at(s + .22));
      const g = ac.createGain(); g.gain.setValueAtTime(0, at(s)); g.gain.linearRampToValueAtTime(vol, at(s + .004)); g.gain.exponentialRampToValueAtTime(.0001, at(s + .26));
      const p = ac.createStereoPanner(); p.pan.value = pan;
      o.connect(lp).connect(g).connect(p).connect(mv); o.start(at(s)); o.stop(at(s + .3));
    };
    const kick = (s, vol = .5) => tone(s, .32, 130, 42, { vol, out: mbus });
    const hat = (s, vol = .05) => noise(s, .05, { type: "highpass", f: 8000, vol, out: mbus });
    const snare = (s, vol = .18) => { noise(s, .2, { f: 1800, q: .7, vol, out: mv }); tone(s, .1, 200, 160, { vol: vol * .6, out: mbus }); };
    const crash = (s, vol = .25) => noise(s, 2.2, { type: "highpass", f: 5000, vol, out: mv });
    const Dm = [50, 53, 57], Bb = [46, 50, 53], F = [45, 48, 53], C = [48, 52, 55], A = [45, 49, 52], Dmaj = [50, 54, 57];
    // 1) the countdown ends: a low drone fades in as the game's own music fades out
    pad(3, 4.4, [38, 45], .045, 500, 2);
    // 2) the cracking: a heartbeat that speeds up, darker chords, rising to the break
    for (let s = T.crack[0], gap = 1.2; s < T.shatter - .2; s += gap, gap = Math.max(.42, gap * .9)) {
      const v = .25 + .35 * prog(s, T.crack[0], T.shatter); kick(s, v); kick(s + .2, v * .6);
    }
    pad(T.crack[0], 3.2, Dm, .04, 700); pad(T.crack[0] + 3.2, 2.6, Bb, .045, 900); pad(T.crack[0] + 5.8, T.shatter - T.crack[0] - 5.8, A, .05, 1300, .5);
    bass(T.crack[0], 3.2, 38, .12); bass(T.crack[0] + 3.2, 2.6, 34, .12); bass(T.crack[0] + 5.8, T.shatter - T.crack[0] - 5.8, 33, .14);
    rise(T.shatter - 2.2, 2.2, { type: "bandpass", f: 300, f2: 6000, q: 1.5, vol: .22, out: mv });
    // 3) the break: a big hit, then the black hole
    crash(T.shatter, .3); kick(T.shatter, .8); pad(T.shatter, .8, [38, 50, 53, 57, 62], .06, 3000, .01);
    pad(T.shatter + .3, T.hole[1] - T.shatter - .3, [38, 45, 50, 53], .04, 650, 1.5);
    rise(T.hole[1] - 2.4, 2.4, { type: "lowpass", f: 200, f2: 5000, q: 2, vol: .3, out: mv, b: brown });
    // 3b) through the black hole: a dark, quiet hum while you look back; a deep boom when it closes; a swell as you turn back
    pad(T.hole[1] - .2, T.look[1] - T.hole[1] + .4, [38, 45, 50, 53], .04, 700, 1);
    rise(T.closed[0], T.closed[1] - T.closed[0], { type: "lowpass", f: 120, f2: 900, q: 3, vol: .3, out: mv, b: brown });
    tone(T.closed[1], 3, 70, 28, { vol: .55, out: mbus }); crash(T.closed[1], .15);
    rise(T.look[1] - 1.6, 1.6, { type: "bandpass", f: 300, f2: 4000, q: 1, vol: .2, out: mv });
    // 4) flying through space: drums, bass and a fast arpeggio. It comes in gently (bass and arpeggio first, drums two bars later)
    const chords = [Dm, Bb, F, C], fastChords = [Dm, Bb, F, A];
    const groove = (from, to, list, busy, intro = 0) => {
      for (let s = from, n = 0; s < to - .05; s += B / 4, n++) {
        const bar = Math.floor(n / 16), ch = list[Math.floor(bar / 2) % list.length], beat = n % 4 === 0, inBar = n % 16, drums = n >= intro * 16;
        if (n % 32 === 0) pad(s, Math.min(B * 8, to - s), ch.map(x => x + 12), .028, busy ? 2200 : 1500, .3);
        if (drums && beat) kick(s, .42);
        if (drums && (inBar === 4 || inBar === 12)) snare(s, busy ? .2 : .15);
        if (drums && (n % 2 === 0 || busy)) hat(s, n % 2 ? .025 : .045);
        if (n === intro * 16 && intro) crash(s, .18);
        if (n % 2 === 0) bass(s, B / 2 - .02, ch[0] - 12 + (n % 8 === 6 ? 12 : 0), .11);
        const arp = [0, 1, 2, 1, 2, 3, 2, 1], k = arp[n % 8], note = ch[k % 3] + 24 + (k >= 3 ? 12 : 0);
        pluck(s, note, (busy ? .045 : .035) * (drums ? 1 : .8), Math.sin(n * .7) * .5);
      }
    };
    const fill = s => { for (let i = 0; i < 8; i++) snare(s - B + i * B / 8, .06 + i * .02); };   // a snare roll leading into the next part
    // out of the black hole: the swell lands right where the music starts
    mlp.frequency.setValueAtTime(900, at(T.space + .2)); mlp.frequency.exponentialRampToValueAtTime(18000, at(T.space + .2 + B * 8));
    groove(T.space + .2, T.orb1[1] - .05, chords, false, 2);
    // the first snap: the music drops away to a muffled hum, then builds back for the faster part
    const snaps = [T.orb1[1], ...T.orbs.map(o => o[1])];
    mvol.gain.setValueAtTime(1, at(snaps[0] - .02)); mvol.gain.linearRampToValueAtTime(.4, at(snaps[0] + .06));
    mlp.frequency.setValueAtTime(18000, at(snaps[0] - .02)); mlp.frequency.exponentialRampToValueAtTime(500, at(snaps[0] + .15));
    mvol.gain.setValueAtTime(.4, at(T.fast[0] - 1.3)); mvol.gain.linearRampToValueAtTime(1, at(T.fast[0]));
    mlp.frequency.setValueAtTime(500, at(T.fast[0] - 1.3)); mlp.frequency.exponentialRampToValueAtTime(18000, at(T.fast[0]));
    pad(snaps[0] + .1, T.fast[0] - snaps[0], [38, 45, 50], .05, 600, .4);
    rise(T.fast[0] - 1.3, 1.3, { type: "bandpass", f: 400, f2: 4000, q: 1, vol: .25, out: mbus });
    fill(T.fast[0]); crash(T.fast[0], .22);
    groove(T.fast[0], T.soldier[0], fastChords, true);
    snaps.slice(1).forEach(s => { mvol.gain.setValueAtTime(1, at(s - .02)); mvol.gain.linearRampToValueAtTime(.45, at(s + .04)); mvol.gain.linearRampToValueAtTime(1, at(s + .9)); });
    // 5) Soldier Dawn. Everything stays in the same key and tempo as the flying music, so each part grows out of the one before.
    // A gritty sound for the heaviest parts
    const grit = ac.createWaveShaper(), gv = ac.createGain();
    grit.curve = Float32Array.from({ length: 1024 }, (_, i) => { const x = i / 511.5 - 1; return Math.tanh(x * 3.5); });
    gv.gain.value = .5; grit.connect(gv).connect(mv);
    const heavy = (s, dur, n, vol = .16) => {   // a distorted bass note
      const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = midi(n);
      const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
      const g = ac.createGain(); g.gain.setValueAtTime(0, at(s)); g.gain.linearRampToValueAtTime(vol, at(s + .01)); g.gain.setValueAtTime(vol, at(s + dur - .04)); g.gain.linearRampToValueAtTime(0, at(s + dur));
      o.connect(lp).connect(g).connect(grit); o.start(at(s)); o.stop(at(s + dur + .05));
    };
    const brass = (s, dur, notes, vol = .05) => notes.forEach(n => [-9, 0, 9].forEach(c => {   // a big brassy stab
      const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = midi(n); o.detune.value = c;
      const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 1.5;
      lp.frequency.setValueAtTime(500, at(s)); lp.frequency.linearRampToValueAtTime(3600, at(s + .05)); lp.frequency.exponentialRampToValueAtTime(900, at(s + dur));
      const g = ac.createGain(); g.gain.setValueAtTime(0, at(s)); g.gain.linearRampToValueAtTime(vol, at(s + .02)); g.gain.exponentialRampToValueAtTime(.0001, at(s + dur));
      o.connect(lp).connect(g).connect(mv); o.start(at(s)); o.stop(at(s + dur + .05));
    }));
    const trem = (s, dur, notes, vol) => notes.forEach(n => {   // trembling strings
      const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = midi(n);
      const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600;
      const g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      lfo.frequency.value = 13; lg.gain.value = vol * .5; lfo.connect(lg).connect(g.gain);
      g.gain.setValueAtTime(0, at(s)); g.gain.linearRampToValueAtTime(vol, at(s + .15)); g.gain.setValueAtTime(vol, at(s + dur - .15)); g.gain.linearRampToValueAtTime(0, at(s + dur));
      o.connect(lp).connect(g).connect(mv); o.start(at(s)); lfo.start(at(s)); o.stop(at(s + dur + .05)); lfo.stop(at(s + dur + .05));
    });
    const tom = (s, vol = .4) => tone(s, .35, 110, 55, { vol, out: mbus });
    const siren = (s, dur, vol) => {   // a wailing alarm that climbs
      const o = ac.createOscillator(); o.type = "triangle"; o.frequency.setValueAtTime(587, at(s)); o.frequency.exponentialRampToValueAtTime(1175, at(s + dur));
      const v = ac.createOscillator(), vg = ac.createGain(); v.frequency.value = 5.5; vg.gain.value = 18; v.connect(vg).connect(o.frequency);
      const g = ac.createGain(); g.gain.setValueAtTime(0, at(s)); g.gain.linearRampToValueAtTime(vol, at(s + .3)); g.gain.setValueAtTime(vol, at(s + dur - .2)); g.gain.linearRampToValueAtTime(0, at(s + dur));
      o.connect(g).connect(mv); o.start(at(s)); v.start(at(s)); o.stop(at(s + dur + .05)); v.stop(at(s + dur + .05));
    };
    // a: she appears and charges. A snare roll out of the flying music into a tense, low pulse, with strings creeping in
    fill(T.soldier[0]);
    for (let s = T.soldier[0], n = 0; s < T.beam - .02; s += B / 2, n++) { bass(s, B / 2 - .03, 38, .13); if (n % 2 === 0) kick(s, .3); pluck(s, 74 + (n % 2), .035 + .02 * prog(s, T.soldier[0], T.beam)); }
    trem(T.soldier[0] + .3, T.beam - T.soldier[0] - .3 + .2, [50, 51], .015);
    pad(T.soldier[0], T.beam - T.soldier[0] + .3, [38, 45, 50], .04, 900, .6);
    // b: she fires. The pulse doubles, an alarm wails, drums build to the hit
    for (let s = T.beam, n = 0; s < T.white[0] - .02; s += B / 4, n++) {
      if (n % 2 === 0) { heavy(s, B / 2 - .03, 38, .12); kick(s, .3 + .3 * prog(s, T.beam, T.white[0])); }
      snare(s, .06 + .16 * prog(s, T.beam, T.white[0]));
      pluck(s, [74, 75][n % 2] + Math.floor(n / 4), .05, n % 2 ? .4 : -.4);
    }
    trem(T.beam, T.white[0] - T.beam + .1, [50, 62, 63, 69], .028);
    rise(T.beam, T.white[0] - T.beam, { type: "bandpass", f: 600, f2: 6000, q: 1.5, vol: .28, out: mbus });
    // c: the hit, and the panic while it shoves you back: pounding drums, a distorted bass, brass stabs, a climbing alarm
    const H0 = T.white[0], H1 = T.white[1];
    crash(H0, .32); kick(H0, .9); tom(H0, .7); brass(H0, 1.1, [50, 53, 57, 63], .06); heavy(H0, .9, 26, .2);
    siren(H0, H1 - H0, .03);
    for (let s = H0, n = 0; s < H1 - .05; s += B / 4, n++) {
      const up = Math.floor(n / 8), inBar = n % 16, k = prog(s, H0, H1);
      if (n % 2 === 0) kick(s, .42 + .2 * k);
      if (inBar === 4 || inBar === 12) snare(s, .24); else if (n % 2) snare(s, .04 + .05 * k);
      if (n % 4 === 2) tom(s, .25 + .2 * k);
      hat(s, n % 2 ? .035 : .06);
      if (n % 2 === 0) heavy(s, B / 2 - .03, 38 + up + ([0, 0, 1, 0][(n / 2) % 4]), .13);
      pluck(s, [74, 75, 74, 77][n % 4] + up, .05, n % 2 ? .45 : -.45);
      if (inBar === 0 || inBar === 6 || inBar === 10) brass(s, B * .7, [50 + up, 53 + up, 57 + up], .04 + .02 * k);
    }
    for (let s = H0, up = 0; s < H1 - .05; s += B * 2, up++) trem(s, Math.min(B * 2, H1 - s) + .15, [50 + up, 51 + up, 57 + up, 62 + up], .02);
    // d: the beam stops. One last huge chord that rings out and slowly sinks away, muffled and far off, while you drift backwards
    crash(H1, .26); kick(H1, .7); brass(H1, 2.2, [50, 57, 62, 64, 69], .055); heavy(H1, 1.6, 26, .14);
    pad(H1, T.turn[0] - H1 + .6, [38, 50, 57, 62, 64], .045, 2400, .25);
    tone(H1 + .2, 1.8, 330, 82, { wave: "triangle", vol: .035, out: mv });   // a soft falling tone, like the power draining away
    mvol.gain.setValueAtTime(1, at(H1 + .4)); mvol.gain.linearRampToValueAtTime(.75, at(H1 + 1.6));
    mlp.frequency.setValueAtTime(18000, at(H1 + .3)); mlp.frequency.exponentialRampToValueAtTime(420, at(H1 + 1.6));
    mlp.frequency.setValueAtTime(420, at(T.turn[0])); mlp.frequency.exponentialRampToValueAtTime(18000, at(T.turn[1]));
    rise(T.turn[0] - .6, 1.4, { type: "lowpass", f: 200, f2: 2500, q: 1, vol: .14, out: mbus, b: brown });   // a soft swell into turning around
    // 6) turning around: the music opens up as the universe swings into view
    mvol.gain.setValueAtTime(.75, at(T.turn[0])); mvol.gain.linearRampToValueAtTime(1, at(T.turn[1]));
    const seen = T.turn[0] + (T.turn[1] - T.turn[0]) * .55;   // the moment it comes into view
    pad(T.turn[0], seen - T.turn[0] + .5, [38, 50, 52, 57], .04, 1200, 1.2);              // held, waiting
    pad(seen, T.quiet[1] - seen, [38, 50, 54, 57, 62], .045, 2000, 1.4);                    // the reveal: D major
    pad(seen + .4, T.quiet[1] - seen - .4, [66, 69, 74], .02, 3400, 2);
    for (let s = seen, n = 0; s < T.dive[0]; s += B / 2, n++) pluck(s, [74, 78, 81, 78][n % 4], .03, Math.sin(n) * .5);
    // 7) flying in: a heartbeat and arpeggio that speed up, rising to the moment you go in
    for (let s = T.dive[0], gap = B; s < T.light - .05; s += gap, gap = Math.max(B / 4, gap * .82)) kick(s, .3 + .35 * prog(s, ...T.dive));
    for (let s = T.dive[0], n = 0; s < T.light - .05; n++) {
      const k = prog(s, ...T.dive);
      pluck(s, [62, 66, 69, 74, 78, 74, 69, 66][n % 8] + 12 + (k > .6 ? 12 : 0), .03 + .025 * k, Math.sin(n) * .6);
      s += k < .5 ? B / 4 : B / 8;
    }
    rise(T.dive[0], T.light - T.dive[0], { type: "bandpass", f: 300, f2: 5000, q: 1, vol: .3, out: mv });
    // 8) inside: a bright, soft chord blooms, then everything fades into the calm sound
    crash(T.light, .22); kick(T.light, .6);
    pad(T.light, T.quiet[1] - T.light + .3, [38, 50, 54, 57, 62, 64, 69, 74], .04, 4000, .08);
    tone(T.light, 3, 73.4, 36.7, { vol: .35, out: mbus });

    /* ----- sound effects ----- */
    // the countdown flies down, then turns to dust
    tone(0, T.fly[1], 160, 420, { wave: "triangle", vol: .06, attack: 2.4 });
    noise(0, T.fly[1], { f: 300, f2: 2500, q: 2, vol: .08, attack: 2.4 });
    noise(T.dust[0], 2.4, { type: "highpass", f: 3500, f2: 9000, vol: .22, attack: .2, pan: -.4, pan2: .6 });   // the dust blowing away
    noise(T.dust[0], 1.2, { f: 900, f2: 300, q: .8, vol: .1, attack: .05 });
    // the cracks
    rise(T.crack[0], T.shatter - T.crack[0], { type: "lowpass", f: 110, q: .7, vol: .55, b: brown });
    let last = -1;
    for (const e of [...edges].sort((a, b) => a.t0 - b.t0)) {
      if (e.t0 - last < .09 || e.t0 > T.shatter) continue; last = e.t0;
      const p = (e.pts[e.pts.length - 1][0]) * .8;
      noise(e.t0, .07, { f: rr(2200, 5200), q: 2.5, vol: .22, attack: .001, pan: clamp(p, -.8, .8) });
      tone(e.t0, .06, rr(3000, 6000), null, { vol: .015, attack: .001 });
    }
    rise(T.glow[0], T.shatter - T.glow[0], { type: "highpass", f: 400, f2: 7000, vol: .25 });   // the light pushing through
    // the glass explodes at you, then gets dragged back into the black hole
    noise(T.shatter, 1.6, { type: "highpass", f: 2200, vol: .5, attack: .002 }); tone(T.shatter, 2.2, 75, 30, { vol: .55 });
    noise(T.shatter, .9, { type: "lowpass", f: 5000, f2: 400, vol: .45, attack: .002, b: brown });
    noise(T.shatter + .05, T.near - T.shatter + .2, { f: 800, f2: 2500, q: .8, vol: .22, attack: .05, pan: -.5, pan2: .5 });
    noise(T.near, T.gone - T.near, { f: 2500, f2: 250, q: 1.2, vol: .3, attack: 1.4, b: brown, pan: .6, pan2: -.6 });
    for (let i = 0; i < 36; i++) tone(T.shatter + rr(0, 1.6) ** 1.6, rr(.15, .6), rr(2600, 7500), null, { vol: rr(.012, .04), attack: .002 });
    // the black hole
    rise(T.hole[0] + .6, T.hole[1] - T.hole[0] - .5, { type: "lowpass", f: 80, f2: 500, q: 4, vol: .5, b: brown });
    // turning around to look at the black hole, it closing, turning back
    noise(T.look[0], 1.3, { f: 400, f2: 1300, q: 1, vol: .16, pan: -1, pan2: 1, attack: .5 });
    noise(T.closed[1] - .05, 1.5, { type: "lowpass", f: 3000, f2: 120, vol: .4, attack: .01, b: brown });
    noise(T.look[1] - 1.3, 1.3, { f: 400, f2: 1300, q: 1, vol: .16, pan: 1, pan2: -1, attack: .5 });
    // flying: wind, and a whoosh for each Dawn going past
    noise(T.space, T.fast[0] - T.space, { f: 700, f2: 1100, q: .6, vol: .14, attack: 1.4, b: brown });
    noise(T.fast[0], T.white[0] - T.fast[0], { f: 1100, f2: 1600, q: .6, vol: .18, attack: .6, b: brown });
    UNI.forEach((u, i) => emergeTimes(u, i).forEach(({ t0, j }) => noise(t0 + .35, .85, { f: 700, f2: 2400, q: 1.4, vol: .11, attack: .5, pan: clamp(Math.cos(j * 2.2 + i * 1.3 + .5), -.8, .8) })));   // each Dawn flying out of a universe
    for (const d of sideDawns) noise(d.t + d.dur * .55, d.dur * .5, { f: 900, f2: 2600, q: 1.4, vol: .1, pan: -d.side * .2, pan2: d.side, attack: d.dur * .35 });
    // the orbs hum; Dawnos whooshes past and snaps
    tone(T.orb1[0] + 2, T.orb1[1] - T.orb1[0] - 2, 220, 330, { vol: .035, attack: 4 });
    T.orbs.forEach(([a, b]) => tone(a, b - a, 260, 390, { vol: .03, attack: 1.2 }));
    noise(T.cross1[0], T.cross1[1] - T.cross1[0], { f: 450, f2: 1500, q: 1.2, vol: .22, pan: -1, pan2: 1, attack: .7 });
    snaps.forEach((s, i) => {
      if (i) noise(s - .55, 1, { f: 600, f2: 1800, q: 1.2, vol: .18, pan: i % 2 ? 1 : -1, pan2: i % 2 ? -1 : 1, attack: .45 });
      noise(s, .05, { type: "highpass", f: 1400, vol: .8, attack: .001, out: fx }); noise(s, .018, { f: 3200, q: 1, vol: .6, attack: .001, out: fx });
      noise(s + .02, .7, { f: 2000, q: 2, vol: .07 });                             // the snap echoes
      noise(s + .1, 2.2, { type: "highpass", f: 5000, vol: .09, attack: .3 });      // the orb turning to dust
    });
    // Soldier Dawn's chest laser
    tone(T.soldier[0] + .7, T.beam - T.soldier[0] - .7, 110, 900, { wave: "sawtooth", vol: .06, attack: .7 });
    noise(T.soldier[0] + .7, T.beam - T.soldier[0] - .7, { f: 300, f2: 3200, q: 3, vol: .16, attack: .7 });
    noise(T.beam, T.white[0] - T.beam + .1, { f: 900, f2: 2600, q: .8, vol: .35, attack: .03 });   // the beam roaring toward you
    noise(T.white[0], T.white[1] - T.white[0] + .5, { f: 1400, f2: 700, q: .7, vol: .3, attack: .1, b: brown });   // and while it pushes you
    noise(T.white[0], 1.7, { type: "lowpass", f: 7000, f2: 250, vol: .7, attack: .002 }); tone(T.white[0], 2.6, 90, 24, { vol: .7 });   // it hits
    tone(T.beam, 1.1, 1300, 250, { wave: "sawtooth", vol: .05 });
    // thrown backwards, turning around, into the orb
    noise(T.back[0], T.back[1] - T.back[0], { f: 2000, f2: 300, q: .8, vol: .28, attack: .2, b: brown });
    noise(T.turn[0], T.turn[1] - T.turn[0], { f: 500, f2: 1500, q: 1, vol: .2, pan: 1, pan2: -1, attack: .6 });
    GATHER.forEach((d, i) => {
      const pan = Math.cos(d.a) * .8;
      noise(d.t, d.dur * .9, { f: 2600, f2: 700, q: 1.3, vol: .07, pan, pan2: 0, attack: .15 });
      tone(d.t + d.dur, 1.6, [880, 987.8, 1174.7, 1318.5, 1174.7, 987.8, 1318.5, 1480, 1760][i], 0, { wave: "sine", vol: .035, attack: .01 });
    });
    rise(T.dive[0], T.light - T.dive[0], { f: 300, f2: 4000, q: .7, vol: .3, b: brown });
    noise(T.light, 2.2, { type: "lowpass", f: 4000, f2: 250, vol: .35, attack: .02, b: brown });   // going in
  }

  /* ---------- the calm sound on the final screen: a slow pad and soft chimes, forever ---------- */
  function ambient(ac, out, start) {
    const vol = ac.createGain(); vol.gain.setValueAtTime(0, start); vol.gain.linearRampToValueAtTime(1, start + 5); vol.connect(out);
    const dl = ac.createDelay(2), fb = ac.createGain(), lp = ac.createBiquadFilter();   // a long echo
    dl.delayTime.value = .55; fb.gain.value = .5; lp.type = "lowpass"; lp.frequency.value = 2200;
    dl.connect(lp).connect(fb).connect(dl); lp.connect(vol);
    const filt = ac.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 700; filt.Q.value = .3; filt.connect(vol);
    const lfo = ac.createOscillator(), lfoAmt = ac.createGain(); lfo.frequency.value = .05; lfoAmt.gain.value = 300; lfo.connect(lfoAmt).connect(filt.frequency); lfo.start(start);
    [38, 45, 50, 53, 57].forEach((n, i) => [-6, 6].forEach(c => {
      const o = ac.createOscillator(); o.type = i < 2 ? "sine" : "triangle"; o.frequency.value = midi(n); o.detune.value = c;
      const g = ac.createGain(); g.gain.value = [.07, .05, .03, .025, .02][i]; o.connect(g).connect(filt); o.start(start);
    }));
    const notes = [62, 65, 67, 69, 72, 74, 77, 81];
    let next = start + 2, sd = 9;
    const r2 = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const chimes = () => {
      while (next < ac.currentTime + 20) {
        const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.value = midi(notes[Math.floor(r2() * notes.length)]);
        g.gain.setValueAtTime(0, next); g.gain.linearRampToValueAtTime(.035, next + .02); g.gain.exponentialRampToValueAtTime(.0001, next + 3);
        o.connect(g); g.connect(vol); g.connect(dl); o.start(next); o.stop(next + 3.1);
        next += 1.6 + r2() * 2.6;
      }
    };
    chimes();
    if (!(ac instanceof (window.OfflineAudioContext || Object))) setInterval(chimes, 8000);
  }

  /* ---------- play it ---------- */
  // The whole soundtrack is made ahead of time, the way the preview video's was: every sound mixed together,
  // then evened out (a compressor, and the loudest moment set just under full volume) so nothing distorts.
  // made once, ahead of time (warm() starts it a couple of minutes before the event); play() uses it if it's ready
  let trackP = null, trackBuf = null, introP = null, introBuf = null;
  function warm() {
    if (trackP) return trackP;
    const v = k => { try { return Music.volume(k); } catch { return .8; } };
    const musOn = (() => { try { return Music.on === false ? 0 : 1; } catch { return 1; } })();
    // first the short sound of the countdown coming down (ready in a moment), then the whole soundtrack
    introP = renderIntro(44100, v("sfx") / .8, musOn * v("music") / .8).then(b => (introBuf = b), () => null);
    trackP = introP.then(() => renderTrack(44100, v("sfx") / .8, musOn * v("music") / .8)).then(b => (trackBuf = b), () => null);
    return trackP;
  }
  async function renderTrack(sr, sfxVol, musVol) {
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const oc = new Off(2, Math.ceil(sr * (END + .5)), sr);
    const sfx = oc.createGain(), mus = oc.createGain(), comp = oc.createDynamicsCompressor();
    sfx.gain.value = sfxVol; mus.gain.value = musVol;
    comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = .005; comp.release.value = .3;
    sfx.connect(comp); mus.connect(comp); comp.connect(oc.destination);
    sound(oc, sfx, mus, .03);
    const buf = await oc.startRendering();
    let peak = 0;
    for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { const a = d[i] < 0 ? -d[i] : d[i]; if (a > peak) peak = a; } }
    const g = peak > 0 ? Math.min(6, .89 / peak) : 1;
    if (g !== 1) for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= g; }
    return buf;
  }
  // While everything gets ready: the countdown has come down and sits in the middle; only its numbers pulse forward and back,
  // in time with a cosmic beacon (a soft drone with echoing pings). When it's all ready, the numbers settle and the event carries on.
  const PULSE = .9;   // seconds for the numbers to come forward and go back
  const pulseAt = u => .5 - .5 * Math.cos(u / PULSE * Math.PI * 2);   // 0 at rest, 1 at the front
  function waiting(t, note = 0) {   // note: how visible "Event will begin shortly." is (0 to 1)
    if (t < T.fly[1]) return frame(t);   // the countdown comes down from the top bar, exactly as in the event
    const cx = W / 2, cy = H / 2, k = 0;   // sits still in the middle
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "rgba(8,4,20,.35)"; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(cx, cy); ctx.shadowColor = PURPLE; ctx.shadowBlur = 40 + 25 * k; drawBox(ctx, bigScale()); ctx.restore();
    if (note > 0) {
      const sc = bigScale(), size = Math.max(14, Math.min(22, 9 * sc));
      ctx.save(); ctx.globalAlpha = note; ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.font = `600 ${size}px ${font}`; ctx.fillStyle = "#d9ccf5"; ctx.shadowColor = "#000"; ctx.shadowBlur = 8;
      ctx.fillText("Event will begin shortly.", cx, cy + 21 * sc + size * 1.4); ctx.restore();
    }
  }
  function beacon(ac, out, vol) {
    const g = ac.createGain(); g.gain.value = 0; g.connect(out);
    g.gain.setTargetAtTime(vol, ac.currentTime, .25);
    const t0 = ac.currentTime, nodes = [];
    // a wide, slow echo that bounces left and right
    const inp = ac.createGain(), dl = ac.createDelay(1), dr = ac.createDelay(1), fl = ac.createGain(), fr = ac.createGain(), lp = ac.createBiquadFilter();
    const pl = ac.createStereoPanner(), pr = ac.createStereoPanner(); pl.pan.value = -.8; pr.pan.value = .8;
    dl.delayTime.value = PULSE / 3; dr.delayTime.value = PULSE / 3; fl.gain.value = .5; fr.gain.value = .5; lp.type = "lowpass"; lp.frequency.value = 3200;
    inp.connect(g); inp.connect(dl); dl.connect(lp); lp.connect(fl); fl.connect(dr); dr.connect(fr); fr.connect(dl);
    dl.connect(pl); pl.connect(g); dr.connect(pr); pr.connect(g);
    // the drone underneath: two soft detuned tones through a slowly moving filter
    const pad = ac.createBiquadFilter(); pad.type = "lowpass"; pad.frequency.value = 650; pad.Q.value = 3;
    const lfo = ac.createOscillator(), lfoG = ac.createGain(); lfo.frequency.value = .18; lfoG.gain.value = 260; lfo.connect(lfoG); lfoG.connect(pad.frequency); lfo.start();
    const padG = ac.createGain(); padG.gain.value = .055; pad.connect(padG); padG.connect(g);
    for (const [f, det] of [[110, -7], [110, 7], [164.81, -4], [220, 5]]) { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = det; o.connect(pad); o.start(); nodes.push(o); }
    nodes.push(lfo);
    // the pings: a high glassy note that slides down a touch, each one as the numbers reach the front
    const notes = [880, 1318.5, 1108.7, 1318.5];
    let n = 0, next = t0 + PULSE / 2, iv = 0;
    const ping = (t, f) => {
      for (const [m, a, type] of [[1, 1, "sine"], [2.001, .25, "sine"], [.5, .3, "triangle"]]) {
        const o = ac.createOscillator(), e = ac.createGain();
        o.type = type; o.frequency.setValueAtTime(f * m, t); o.frequency.exponentialRampToValueAtTime(f * m * .97, t + .6);
        e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.09 * a, t + .02); e.gain.exponentialRampToValueAtTime(.0001, t + 1.4);
        o.connect(e); e.connect(inp); o.start(t); o.stop(t + 1.5);
      }
      // a faint shimmer of air
      const nb = ac.createBufferSource(), len = ac.sampleRate * .5, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      nb.buffer = buf; const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 6; bp.frequency.setValueAtTime(3000, t); bp.frequency.exponentialRampToValueAtTime(9000, t + .5);
      const ng = ac.createGain(); ng.gain.value = .025; nb.connect(bp); bp.connect(ng); ng.connect(inp); nb.start(t);
    };
    const plan = () => { while (next < ac.currentTime + 1) { ping(next, notes[n++ % notes.length]); next += PULSE; } };
    plan(); iv = setInterval(plan, 200);
    return { stop() {
      clearInterval(iv); const now = ac.currentTime;
      g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + .6);
      for (const o of nodes) o.stop(now + .7);
    } };
  }
  // just the sound of the countdown coming down (the first moments of the soundtrack), for while the rest gets ready
  async function renderIntro(sr, sfxVol, musVol) {
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const oc = new Off(2, Math.ceil(sr * T.fly[1]), sr);
    const sfx = oc.createGain(), mus = oc.createGain(), comp = oc.createDynamicsCompressor();
    sfx.gain.value = sfxVol; mus.gain.value = musVol;
    comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = .005; comp.release.value = .3;
    sfx.connect(comp); mus.connect(comp); comp.connect(oc.destination);
    sound(oc, sfx, mus, .03);
    return oc.startRendering();
  }
  let playing = false, run = 0, liveAc = null;
  // take the event off the screen so it can be played again (the soundtrack stays made, so the next play starts right away)
  function reset() {
    run++; playing = false; org = null;
    try { liveAc && liveAc.close(); } catch { /* already closed */ } liveAc = null;
    if (wrap) { try { wrap.close(); } catch { /* not open */ } wrap.remove(); wrap = null; }
    document.body.inert = false; removeEventListener("resize", size);
    const c = document.getElementById("evChip"); if (c) c.style.visibility = "";
  }
  async function play() {
    if (playing) return; playing = true;
    const me = ++run;
    try { Music.hold(null, 2.5); } catch { /* no music */ }   // the game's music fades out for the event's
    mount();
    const v = k => { try { return Music.volume(k); } catch { return .8; } };
    const musOn = Music.on === false ? 0 : 1;
    let ac = null, all = null;
    try {
      ac = liveAc = new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
      all = ac.createGain(); all.gain.value = .9 * v("all") / .8;
      const lim = ac.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2;
      all.connect(lim); lim.connect(ac.destination);   // a limiter at the end: never distorts
    } catch { ac = null; }
    // everything gets ready: the pictures, the picture of the screen and the soundtrack (at most a minute; usually a moment,
    // since the countdown starts making the soundtrack in its last minutes)
    let ready = false;
    Promise.race([Promise.all([preload(), snapshot(), ac ? warm() : null]), new Promise(ok => setTimeout(ok, 60000))]).then(() => { ready = true; }, () => { ready = true; });
    let bell = null;
    const sfxVol = v("sfx") / .8;
    const L0 = performance.now();
    // the sound of the countdown coming down (from the soundtrack if it's ready, otherwise made in a moment), as the game's music fades
    if (ac) {
      const playIntro = b => {
        if (!b || ac.state !== "running") return;
        const at = (performance.now() - L0) / 1000; if (at >= T.fly[1] - .1) return;
        const src = ac.createBufferSource(), g = ac.createGain(), t0 = ac.currentTime + .02;
        src.buffer = b; src.connect(g); g.connect(all);
        g.gain.setValueAtTime(1, t0 + T.fly[1] - at - .2); g.gain.linearRampToValueAtTime(0, t0 + T.fly[1] - at);   // it fades as the numbers start to pulse
        src.start(t0, at); src.stop(t0 + T.fly[1] - at + .05);
      };
      if (trackBuf || introBuf) playIntro(trackBuf || introBuf);
      else { warm(); introP.then(playIntro, () => {}); }
    }
    let noteOn = null, readyAt = null;
    await new Promise(done => {
      const step = () => {
        const t = (performance.now() - L0) / 1000, u = t - T.fly[1];
        // once it's down: the cosmic beacon, in time with the numbers
        // go as soon as it's all ready and the countdown has reached the middle
        if (me !== run) return;
        // loading for more than 3.5 seconds: "Event will begin shortly." shows under the timer.
        // Once it's all ready, the text goes away and the event starts 1 second later.
        if (!ready && t > 1 && noteOn === null) noteOn = t;   // still getting ready after a second: "Preparing Verse 2" shows
        if (ready && readyAt === null) readyAt = t;
        const gone = noteOn === null ? readyAt : readyAt + 1;   // when the event can start
        if (ready && u >= 0 && t >= gone) return done();
        const note = noteOn === null ? 0 : readyAt !== null ? 0 : Math.min(1, (t - noteOn) / .3);
        waiting(t, note);
        requestAnimationFrame(step);
      };
      step();
    });
    if (bell) bell.stop();
    if (me !== run) return;
    const buf = trackBuf;   // made ahead of time; if it couldn't be, the sound is played live instead
    const start = performance.now() - T.fly[1] * 1000;   // the event carries on from the moment the countdown landed
    const now = () => (performance.now() - start) / 1000;
    if (ac) {
      const mus = ac.createGain(); mus.gain.value = musOn * v("music") / .8; mus.connect(all);
      let begun = false;
      const begin = () => {
        if (begun || ac.state !== "running") return;
        begun = true;
        const at = now(), t0 = ac.currentTime + .02;
        if (buf) { const src = ac.createBufferSource(); src.buffer = buf; src.connect(all); if (at < END) src.start(t0, at); }
        else {   // not made ahead in time: play it live, evened out the same way
          const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = .005; comp.release.value = .3; comp.connect(all);
          const sfx = ac.createGain(); sfx.gain.value = sfxVol; sfx.connect(comp);
          const mus2 = ac.createGain(); mus2.gain.value = musOn * v("music") / .8; mus2.connect(comp);
          sound(ac, sfx, mus2, t0 - at);
        }
        ambient(ac, mus, t0 + Math.max(0, T.calm - at));   // after the music fades and a moment of quiet: the calm sound for the final screen
      };
      // the browser may hold sound back until the player touches the page: then it joins in at the right moment
      ac.onstatechange = begin; begin();
      if (!begun) { const kick = () => ac.resume().then(begin); addEventListener("pointerdown", kick, { once: true }); addEventListener("keydown", kick, { once: true }); }
    }
    // resolves once the event reaches its final screen (the final screen keeps going)
    return new Promise(atEnd => {
      let told = false;
      const step = () => {
        if (me !== run) return;
        const t = now(); frame(Math.min(t, END));
        if (!told && t >= END) { told = true; atEnd(); }
        requestAnimationFrame(step);
      };
      step();
    });
  }
  /* THE VERSE-UP: the event for one player. It starts with the screen cracking from the button they pressed (from = its middle,
     in page pixels), runs as normal, and ends in the light at the heart of the new universe, which fades to show the game in Verse 2.
     covered() is called once the game can't be seen (so it can change underneath); the promise resolves when it's all over. */
  async function verseUp(from, covered = () => {}) {
    if (playing) return; playing = true;
    const me = ++run;
    try { Music.hold(null, 2.5); } catch { /* no music */ }
    mount(); org = from ? { x: from.x, y: from.y } : null;
    const v = k => { try { return Music.volume(k); } catch { return .8; } };
    const musOn = Music.on === false ? 0 : 1, sfxVol = v("sfx") / .8;
    let ac = null, all = null;
    try {
      ac = liveAc = new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
      all = ac.createGain(); all.gain.value = .9 * v("all") / .8;
      const lim = ac.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2;
      all.connect(lim); lim.connect(ac.destination);
    } catch { ac = null; }
    let ready = false;
    Promise.race([Promise.all([preload(), snapshot(), ac ? warm() : null]), new Promise(ok => setTimeout(ok, 60000))]).then(() => { ready = true; }, () => { ready = true; });
    // while it gets ready the game stays as it is (after 3.5 seconds, "Event will begin shortly." shows; it goes 1 second before the start)
    const L0 = performance.now();
    let noteOn = null, readyAt = null;
    await new Promise(done => {
      const step = () => {
        if (me !== run) return;
        const t = (performance.now() - L0) / 1000;
        if (!ready && t > 3.5 && noteOn === null) noteOn = t;
        if (ready && readyAt === null) readyAt = t;
        if (ready && t >= (noteOn === null ? readyAt : readyAt + 1)) return done();
        ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); ctx.clearRect(0, 0, W, H);
        const note = noteOn === null || readyAt !== null ? 0 : Math.min(1, (t - noteOn) / .3);
        if (note > 0) {
          const size = Math.max(15, Math.min(22, W / 40));
          ctx.save(); ctx.globalAlpha = note; ctx.fillStyle = "rgba(8,4,20,.55)"; ctx.fillRect(0, 0, W, H);
          ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `600 ${size}px ${font}`; ctx.fillStyle = "#e4d9ff"; ctx.shadowColor = "#000"; ctx.shadowBlur = 8;
          ctx.fillText("Preparing Verse 2", W / 2, H / 2); ctx.restore();
        }
        requestAnimationFrame(step);
      };
      step();
    });
    if (me !== run) return;
    const START = T.crack[0], END2 = T.light + .5;   // from the first crack to the light
    const start = performance.now() - START * 1000, now = () => (performance.now() - start) / 1000;
    if (ac) {
      let begun = false;
      const begin = () => {
        if (begun || ac.state !== "running") return;
        begun = true;
        const at = now(), t0 = ac.currentTime + .02;
        if (trackBuf) { const src = ac.createBufferSource(); src.buffer = trackBuf; src.connect(all); src.start(t0, at); }
        else {
          const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = .005; comp.release.value = .3; comp.connect(all);
          const sfx = ac.createGain(); sfx.gain.value = sfxVol; sfx.connect(comp);
          const mus = ac.createGain(); mus.gain.value = musOn * v("music") / .8; mus.connect(comp);
          sound(ac, sfx, mus, t0 - at);
        }
        // the sound fades away as the light fades into Verse 2
        const end = t0 + (END2 - at); all.gain.setValueAtTime(all.gain.value, end); all.gain.linearRampToValueAtTime(0, end + 2.6);
      };
      ac.onstatechange = begin; begin();
      if (!begun) { const kick = () => ac.resume().then(begin); addEventListener("pointerdown", kick, { once: true }); addEventListener("keydown", kick, { once: true }); }
    }
    let told = false;
    await new Promise(done => {
      const step = () => {
        if (me !== run) return done();
        const t = now();
        if (!told && t > T.shatter + 1.2) { told = true; try { covered(); } catch (e) { console.error(e); } }
        if (t >= END2) return done();
        frame(t);
        requestAnimationFrame(step);
      };
      step();
    });
    if (me !== run) return;
    // all white, then it fades away to show Verse 2
    ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); ctx.fillStyle = "rgb(250,244,255)"; ctx.fillRect(0, 0, W, H);
    wrap.style.transition = "opacity 1.8s ease"; void wrap.offsetWidth; wrap.style.opacity = "0";
    await new Promise(ok => setTimeout(ok, 1900));
    const old = liveAc; liveAc = null; reset(); setTimeout(() => { try { old && old.close(); } catch { /* closed */ } }, 1200);
  }
  // for anyone who comes after the event: the final screen, quietly
  function ended() {
    if (playing) return; playing = true;
    try { Music.hold(null, .1); } catch { /* no music */ }
    mount();
    let ac = null;
    const calm = () => {
      if (ac) return ac.resume();
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const v = k => { try { return Music.volume(k); } catch { return .8; } };
        const g = ac.createGain(); g.gain.value = (Music.on === false ? 0 : 1) * v("all") * v("music") / .64; g.connect(ac.destination);
        ambient(ac, g, ac.currentTime + .1); ac.resume();
      } catch { /* no sound */ }
    };
    calm(); wrap.addEventListener("pointerdown", calm);
    const step = () => { const t = END + performance.now() / 1000; ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); ctx.fillStyle = "#06020e"; ctx.fillRect(0, 0, W, H); final(t); requestAnimationFrame(step); };
    step();
  }
  // for the preview video: set everything up, then draw any moment
  async function prepare() { mount(); await preload(); await snapshot(); }
  return { play, verseUp, ended, reset, prepare, frame, sound, ambient, warm, END, T };
})();
