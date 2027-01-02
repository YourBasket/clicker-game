/* THE PORTAL TO DOOMSDAWN (after Dawnos is beaten, Verse 2 Stage 3 -> Stage 4)
   A portal of sparks opens over the game, Dawn dives through it, warps across space, and sees two Dawnverses (whole universes in
   shimmering bubbles, each with its own spiral galaxy and Dawns) come within a hair of colliding. A second portal pulls her home.
   DoomPortal.play(box, { verses: [{ face, orbs: [pictures] }, { face, orbs }], calm, texts, onDone }) draws it on a canvas that fills "box".
   DoomPortal.sound(ctx, dest, t0) schedules its whole soundtrack (about 14 seconds) on a Web Audio context.
   Nothing here can skip or shorten it: the caller blocks input while it plays. */
"use strict";
window.DoomPortal = (() => {
  const TOTAL = 14, CALM_TOTAL = 7;
  const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const easeOut = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 3;
  const easeIn = x => x <= 0 ? 0 : x >= 1 ? 1 : x ** 3;
  const span = (t, a, b) => (t - a) / (b - a);
  const lerp = (a, b, k) => a + (b - a) * k;
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }   // (a repeatable random, so each Dawnverse looks the same every time)

  // ---------- a DAWNVERSE: a whole universe in a shimmering bubble. Inside, a spiral galaxy of thousands of stars turns around a
  // bright core with her face in its glow, nebulas drift, and the Dawns of that verse orbit as tiny glowing worlds. ----------
  function makeVerse(v, seed) {
    const r = mulberry(seed), stars = [], arms = 3 + (seed % 2), pal = v.pal;
    for (let i = 0; i < 2600; i++) {   // stars along spiral arms, thicker near the core, with some loose ones in between
      const inArm = r() < .8, d = Math.pow(r(), inArm ? .75 : .5), arm = Math.floor(r() * arms), th = arm / arms * Math.PI * 2 + d * 5.2 + (r() - .5) * (inArm ? .55 : 3) * (1.1 - d);
      const hue = r(); stars.push({ d, th, s: .4 + r() * (d < .15 ? 1.6 : 1.1), c: hue < .55 ? pal.star : hue < .8 ? [255, 255, 255] : pal.hot, tw: r() * 6, z: (r() - .5) * .12 * (1 - d) });
    }
    const neb = [...Array(9)].map(() => ({ d: .15 + r() * .75, th: r() * Math.PI * 2, s: .25 + r() * .35, c: pal.neb[Math.floor(r() * pal.neb.length)], a: .1 + r() * .14 }));
    // her face, softly faded out at the edges, so it glows in the galaxy's core like a nebula
    const face = { ready: false, c: document.createElement("canvas") }, fi = new Image();
    fi.onload = () => { const S = 256, c = face.c; c.width = c.height = S; const fg = c.getContext("2d"), sc = S / Math.min(fi.naturalWidth, fi.naturalHeight);
      fg.drawImage(fi, (S - fi.naturalWidth * sc) / 2, (S - fi.naturalHeight * sc) * .38, fi.naturalWidth * sc, fi.naturalHeight * sc);
      fg.globalCompositeOperation = "destination-in"; const m = fg.createRadialGradient(S / 2, S / 2, S * .12, S / 2, S / 2, S * .5); m.addColorStop(0, "#000"); m.addColorStop(.7, "#0008"); m.addColorStop(1, "#0000"); fg.fillStyle = m; fg.fillRect(0, 0, S, S); face.ready = true; };
    fi.src = v.face;
    const orbs = (v.orbs || []).map((src, i) => { const im = new Image(); im.src = src; return { im, d: .3 + (i % 4) * .17 + r() * .05, th: r() * Math.PI * 2, sp: .12 + r() * .18, sz: .07 + r() * .03 }; });
    return { stars, neb, face, orbs, pal, spin: seed % 2 ? 1 : -1, tilt: .42 + (seed % 3) * .06 };
  }
  function drawVerse(g, V, x, y, R, tt, alpha = 1, wob = 0) {
    g.save(); g.globalAlpha = alpha;
    const P = V.pal;
    // the outer glow of the bubble
    const halo = g.createRadialGradient(x, y, R * .9, x, y, R * 1.5); halo.addColorStop(0, `rgba(${P.rim},.35)`); halo.addColorStop(1, `rgba(${P.rim},0)`);
    g.fillStyle = halo; g.beginPath(); g.arc(x, y, R * 1.5, 0, Math.PI * 2); g.fill();
    // inside the bubble
    g.save(); g.beginPath();
    g.arc(x, y, R, 0, Math.PI * 2); g.clip();
    const deep = g.createRadialGradient(x, y, 0, x, y, R); deep.addColorStop(0, `rgb(${P.deep[0]},${P.deep[1]},${P.deep[2]})`); deep.addColorStop(1, "rgb(3,2,10)");
    g.fillStyle = deep; g.fillRect(x - R, y - R, R * 2, R * 2);
    g.globalCompositeOperation = "lighter";
    const rot = tt * .16 * V.spin, T = V.tilt;
    for (const n of V.neb) {   // nebulas, turning with the galaxy
      const a = n.th + rot * .6, nx = x + Math.cos(a) * n.d * R * .8, ny = y + Math.sin(a) * n.d * R * .8 * T, nr = n.s * R;
      const gr = g.createRadialGradient(nx, ny, 0, nx, ny, nr); gr.addColorStop(0, `rgba(${n.c},${n.a})`); gr.addColorStop(1, `rgba(${n.c},0)`); g.fillStyle = gr; g.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
    }
    // her face in the glow at the heart of the galaxy
    if (V.face.ready) { const fs = R * 1.05; g.globalAlpha = alpha * .5; g.drawImage(V.face.c, x - fs / 2, y - fs / 2, fs, fs); g.globalAlpha = alpha; }
    const core = g.createRadialGradient(x, y, 0, x, y, R * .42); core.addColorStop(0, "rgba(255,250,235,.95)"); core.addColorStop(.2, `rgba(${P.hot},.55)`); core.addColorStop(1, `rgba(${P.hot},0)`);
    g.fillStyle = core; g.beginPath(); g.ellipse(x, y, R * .42, R * .42 * (T + .25), rot * .2, 0, Math.PI * 2); g.fill();
    // the stars of the spiral arms (each one turning faster the closer it is to the core, and twinkling)
    for (const st of V.stars) {
      const a = st.th + rot / (.25 + st.d), sx = x + Math.cos(a) * st.d * R * .94, sy = y + (Math.sin(a) * st.d * T + st.z) * R * .94;
      const b = .6 + .4 * Math.sin(tt * 3 + st.tw) ** 2, sz = st.s * (.7 + R / 300);
      g.fillStyle = `rgba(${st.c[0]},${st.c[1]},${st.c[2]},${b})`; g.fillRect(sx, sy, sz, sz);
    }
    // its Dawns, as little glowing worlds on their orbits
    g.globalCompositeOperation = "source-over";
    for (const o of V.orbs) {
      const a = o.th + tt * o.sp * V.spin, ox = x + Math.cos(a) * o.d * R, oy = y + Math.sin(a) * o.d * R * T, sz = o.sz * R * (.8 + .3 * Math.sin(a));
      g.strokeStyle = `rgba(${P.rim},.08)`; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, o.d * R, o.d * R * T, 0, 0, Math.PI * 2); g.stroke();
      const gw = g.createRadialGradient(ox, oy, sz * .6, ox, oy, sz * 2); gw.addColorStop(0, `rgba(${P.rim},.5)`); gw.addColorStop(1, `rgba(${P.rim},0)`); g.fillStyle = gw; g.fillRect(ox - sz * 2, oy - sz * 2, sz * 4, sz * 4);
      if (o.im.complete && o.im.naturalWidth) { g.save(); g.beginPath(); g.arc(ox, oy, sz, 0, Math.PI * 2); g.clip(); const sc = sz * 2 / Math.min(o.im.naturalWidth, o.im.naturalHeight); g.drawImage(o.im, ox - o.im.naturalWidth * sc / 2, oy - o.im.naturalHeight * sc * .4, o.im.naturalWidth * sc, o.im.naturalHeight * sc);
        const shd = g.createRadialGradient(ox - sz * .35, oy - sz * .35, sz * .1, ox, oy, sz); shd.addColorStop(0, "rgba(255,255,255,.2)"); shd.addColorStop(.6, "rgba(0,0,0,0)"); shd.addColorStop(1, "rgba(0,0,10,.75)"); g.fillStyle = shd; g.fillRect(ox - sz, oy - sz, sz * 2, sz * 2); g.restore(); }
    }
    g.restore();
    // the bubble's skin: a glassy edge, a shimmer of colors sliding around it, and a highlight
    g.save(); g.globalCompositeOperation = "lighter";
    const skin = g.createRadialGradient(x, y, R * .78, x, y, R); skin.addColorStop(0, `rgba(${P.rim},0)`); skin.addColorStop(.85, `rgba(${P.rim},.28)`); skin.addColorStop(1, `rgba(255,255,255,.55)`);
    g.fillStyle = skin; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
    if (g.createConicGradient) { const cg = g.createConicGradient(tt * .5 * V.spin, x, y); ["rgba(255,80,200,.18)", "rgba(80,200,255,.18)", "rgba(255,230,90,.16)", "rgba(120,255,160,.16)", "rgba(255,80,200,.18)"].forEach((c2, i, A) => cg.addColorStop(i / (A.length - 1), c2));
      g.strokeStyle = cg; g.lineWidth = R * .05; g.beginPath(); g.arc(x, y, R * .975, 0, Math.PI * 2); g.stroke(); }
    if (wob > 0) { g.strokeStyle = `rgba(255,255,255,${.25 * wob})`; g.lineWidth = 1.5; for (let k = 0; k < 3; k++) { g.beginPath(); const N = 80; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, rr = R * (1 + wob * .02 * Math.sin(a * (5 + k * 2) + tt * (6 + k * 3))); i ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.stroke(); } }   // (the skin rippling as they strain against each other)
    const hl = g.createRadialGradient(x - R * .45, y - R * .5, 0, x - R * .45, y - R * .5, R * .5); hl.addColorStop(0, "rgba(255,255,255,.22)"); hl.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = hl; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
    g.restore(); g.restore();
  }

  // ---------- the show ----------
  function play(box, o = {}) {
    const calm = !!o.calm, total = calm ? CALM_TOTAL : TOTAL, tx = o.texts || {};
    const cv = document.createElement("canvas"), title = document.createElement("div");
    cv.className = "dp-cv"; title.className = "dp-title";
    Object.assign(cv.style, { position: "absolute", inset: "0", width: "100%", height: "100%", display: "block" });
    box.append(cv, title);
    const g = cv.getContext("2d"), dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0; const fit = () => { const r = box.getBoundingClientRect(); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(box);
    const PAL = [
      { deep: [20, 24, 70], star: [170, 200, 255], hot: "255,200,140", rim: "130,190,255", neb: ["90,120,255", "180,90,255", "60,200,255", "255,120,200"] },
      { deep: [60, 18, 40], star: [255, 200, 160], hot: "255,170,90", rim: "255,160,110", neb: ["255,110,60", "255,70,140", "255,200,80", "160,80,255"] }];
    const planets = (o.verses || []).slice(0, 2).map((v, i) => makeVerse({ ...v, pal: PAL[i] }, 11 + i * 29));
    // stars in three layers (closer ones streak more), sparks on the rings, debris from the crash
    const stars = Array.from({ length: 420 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), c: Math.random() }));
    const neb = [...Array(5)].map((_, i) => ({ x: Math.random(), y: Math.random(), r: .3 + Math.random() * .4, h: [270, 200, 320, 180, 30][i] }));
    let sparks = [], debris = [], t = 0, last = performance.now(), warp = 0, shake = 0, done = false, lines = {};
    const say = () => {}, hush = () => {};   // (no words on screen: the trip tells its own story)
    function space(a, zoom) {
      g.globalAlpha = a; g.fillStyle = "#04030e"; g.fillRect(0, 0, W, H);
      for (const n of neb) { const gr = g.createRadialGradient(n.x * W, n.y * H, 0, n.x * W, n.y * H, n.r * Math.max(W, H) * zoom); gr.addColorStop(0, `hsla(${n.h},80%,45%,.16)`); gr.addColorStop(1, "hsla(0,0%,0%,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      const cx = W / 2, cy = H / 2;
      for (const s of stars) {
        s.z -= (.0009 + warp * .016) * (1 + s.c); if (s.z <= .02) { s.z = 1; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; }
        const k = .5 / s.z * zoom, x = cx + s.x * W * k, y = cy + s.y * H * k, k2 = .5 / (s.z + warp * .05) * zoom, x2 = cx + s.x * W * k2, y2 = cy + s.y * H * k2, b = Math.min(1, (1 - s.z) * 1.5);
        g.strokeStyle = s.c > .85 ? `rgba(255,210,160,${b})` : s.c > .7 ? `rgba(170,200,255,${b})` : `rgba(235,238,255,${b})`;
        g.lineWidth = Math.max(.6, (1 - s.z) * 2.4); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x + .1, y + .1); g.stroke();
      }
      g.globalAlpha = 1;
    }
    /* THE PORTAL, a sling-ring style circle of sparks: it's traced around first, then spins, spitting white-hot sparks off its edge
       that streak away along the spin, cool to orange and fall. "open": how hard it's spitting (0..1); "trace": 0..1 how much of
       the circle has been drawn so far. */
    function ring(cx, cy, r, open, dt, trace = 1) {
      if (r < 2) return;
      const spin = t * 5.2, arc = trace * Math.PI * 2, n = Math.floor((34 + r * .34) * open * dt * 60);
      for (let i = 0; i < n; i++) {
        const a = spin + Math.random() * arc, sp = (3 + Math.random() * 7) * (.6 + r / 500), out = (Math.random() - .3) * 1.4;
        sparks.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, vx: -Math.sin(a) * sp + Math.cos(a) * out, vy: Math.cos(a) * sp + Math.sin(a) * out, life: 1, fade: .018 + Math.random() * .03, w: .8 + Math.random() * 1.8 });
      }
      g.save(); g.globalCompositeOperation = "lighter";
      // the glow the sparks throw on everything around them
      const gl = g.createRadialGradient(cx, cy, r * .7, cx, cy, r * 1.5); gl.addColorStop(0, "rgba(255,120,20,0)"); gl.addColorStop(.35, `rgba(255,140,30,${.34 * open * trace})`); gl.addColorStop(1, "rgba(255,90,10,0)");
      g.fillStyle = gl; g.beginPath(); g.arc(cx, cy, r * 1.5, 0, Math.PI * 2); g.fill();
      // the ring itself: a crackling band, thick and orange outside, white-hot inside, flickering as it spins
      for (let k = 0; k < 3; k++) {
        g.beginPath(); const steps = Math.max(24, Math.floor(r / 3)), st = spin, en = spin + arc;
        for (let i = 0; i <= steps; i++) { const a = st + (en - st) * i / steps, jit = 1 + (Math.random() - .5) * .018 * (3 - k); const x = cx + Math.cos(a) * r * jit, y = cy + Math.sin(a) * r * jit; i ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.strokeStyle = ["rgba(255,110,20,.55)", "rgba(255,180,60,.75)", "rgba(255,248,220,.95)"][k]; g.lineWidth = [9, 4.5, 1.8][k] * (.7 + r / 600); g.stroke();
      }
      if (trace < 1) { const a = spin + arc, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, hg = g.createRadialGradient(x, y, 0, x, y, 26); hg.addColorStop(0, "rgba(255,255,230,1)"); hg.addColorStop(1, "rgba(255,150,40,0)"); g.fillStyle = hg; g.fillRect(x - 26, y - 26, 52, 52); }
      // the sparks: streaks, long while they're fast, white-hot cooling to orange and red, falling as they slow
      for (const p of sparks) {
        p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.vx *= Math.pow(.955, dt * 60); p.vy = p.vy * Math.pow(.955, dt * 60) + .16 * dt * 60; p.life -= p.fade * dt * 60;
        if (p.life <= 0) continue;
        const L2 = 2.6, hot = p.life, col = hot > .7 ? `255,${235 + (hot - .7) * 60 | 0},${180 + (hot - .7) * 250 | 0}` : hot > .35 ? "255,170,60" : "230,80,20";
        g.strokeStyle = `rgba(${col},${Math.min(1, hot * 1.2)})`; g.lineWidth = p.w; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * L2, p.y - p.vy * L2); g.stroke();
      }
      sparks = sparks.filter(p => p.life > 0 && p.x > -60 && p.y > -60 && p.x < W + 60 && p.y < H + 60);
      g.restore();
    }
    function hole(cx, cy, r) { g.save(); g.globalCompositeOperation = "destination-out"; const gr = g.createRadialGradient(cx, cy, r * .9, cx, cy, r); gr.addColorStop(0, "#000"); gr.addColorStop(1, "#0000"); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); g.restore(); }
    function clipTo(cx, cy, r, fn) { g.save(); g.beginPath(); g.arc(cx, cy, Math.max(1, r), 0, Math.PI * 2); g.clip(); fn(); g.restore(); }
    function vignette(a) { const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, `rgba(0,0,0,${a})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    function planetsAt(k, tt, al = 1) {   // the two Dawnverses, turning and closing in; k: 0 far apart .. .955 a sliver apart
      if (planets.length < 2) return null;
      const small = Math.min(W, H), pr = small * lerp(.16, .3, easeOut(Math.min(1, k * 1.4))), rb = pr * .94;
      const dist = lerp(W * .92, (pr + rb) * 1.035, ease(k / .955)), tilt = lerp(H * .12, H * .03, k);   // (they close in until there's only a sliver of space between them, never touching)
      const a = { x: W / 2 - dist / 2, y: H / 2 + tilt / 2, r: pr }, b = { x: W / 2 + dist / 2, y: H / 2 - tilt / 2, r: rb };
      const wob = Math.max(0, (k - .7) / .3); drawVerse(g, planets[0], a.x, a.y, a.r, tt, al, wob); drawVerse(g, planets[1], b.x, b.y, b.r, tt + 3, al, wob);
      return { a, b };
    }
    function strain(at, k, dt) {
      const { a, b } = at, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      g.save(); g.globalCompositeOperation = "lighter";
      const gl = g.createRadialGradient(mx, my, 0, mx, my, a.r * (.6 + k * .8)); gl.addColorStop(0, `rgba(255,230,200,${.5 * k})`); gl.addColorStop(.4, `rgba(255,150,90,${.35 * k})`); gl.addColorStop(1, "rgba(255,90,60,0)");
      g.fillStyle = gl; g.fillRect(0, 0, W, H);
      const arcs = Math.floor(1 + k * 5);   // crackling arcs jumping between them
      for (let i = 0; i < arcs; i++) if (Math.random() < .35 + k * .5) {
        const ya = a.y + (Math.random() - .5) * a.r * 1.2, yb = b.y + (Math.random() - .5) * b.r * 1.2, xa = a.x + Math.sqrt(Math.max(0, a.r * a.r - (ya - a.y) ** 2)) * .9, xb = b.x - Math.sqrt(Math.max(0, b.r * b.r - (yb - b.y) ** 2)) * .9;
        g.strokeStyle = `rgba(${Math.random() < .5 ? "190,220,255" : "255,220,170"},${.5 + Math.random() * .5})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); g.moveTo(xa, ya);
        const segs = 8; for (let j = 1; j <= segs; j++) { const f = j / segs; g.lineTo(lerp(xa, xb, f) + (Math.random() - .5) * 10, lerp(ya, yb, f) + (Math.random() - .5) * 26 * Math.sin(f * Math.PI)); } g.stroke();
      }
      g.restore();
      if (Math.random() < k * dt * 60) for (let i = 0; i < 3; i++) {   // bits of their surfaces torn loose, drifting toward each other
        const from = Math.random() < .5 ? a : b, dir = from === a ? 1 : -1, ang = (Math.random() - .5) * 1.6;
        debris.push({ x: from.x + Math.cos(ang) * from.r * dir, y: from.y + Math.sin(ang) * from.r, vx: dir * (.6 + Math.random() * 1.4), vy: (Math.random() - .5) * .8, life: 1, sz: 1 + Math.random() * 2.4, hot: Math.random() < .6, rot: 0, vr: .1, col: Math.random() < .5 ? "255,190,120" : "150,200,255" });
      }
      drawDebris(dt);
    }
    function drawDebris(dt) {
      g.save();
      for (const p of debris) {
        p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.vx *= .985; p.vy *= .985; p.rot += p.vr; p.life -= (p.hot ? .006 : .003) * dt * 60;
        if (p.hot) { g.globalCompositeOperation = "lighter"; g.fillStyle = `rgba(${p.col},${Math.max(0, p.life)})`; g.beginPath(); g.arc(p.x, p.y, p.sz, 0, Math.PI * 2); g.fill(); }
        else { g.globalCompositeOperation = "source-over"; g.fillStyle = `rgba(${p.col},${Math.max(0, Math.min(1, p.life * 1.5))})`; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.moveTo(-p.sz, -p.sz * .6); g.lineTo(p.sz, -p.sz * .3); g.lineTo(p.sz * .4, p.sz); g.closePath(); g.fill(); g.restore(); }
      }
      debris = debris.filter(p => p.life > 0); g.restore();
    }
    return new Promise(resolve => {
      function frame(now) {
        const dt = Math.min(.25, (now - last) / 1000); last = now; t += dt;   // (by the clock: a slow device plays it at the same length)
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
        const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2 + 60, small = Math.min(W, H) * .3;
        shake *= Math.pow(.02, dt); if (shake > .3) g.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
        if (calm) {   // (less motion: the same story, gently)
          warp = 0; space(1, 1); { const k = ease(span(t, .5, total - 1.5)) * .55; planetsAt(k, t * .3); }
          cv.style.opacity = String(t < .7 ? t / .7 : t > total - .9 ? Math.max(0, (total - t) / .9) : 1);
          if (t > 1) say("a", tx.planets || "Two Dawnverses... on a collision course!", tx.planetsSub || "");
        } else if (t < 2.4) {   // 1. a spark is traced around in the air, and the portal sizzles open into space
          const tr = Math.min(1, span(t, .1, .85)), r = lerp(small * .16, small, easeOut(span(t, .85, 2.2))) * (1 + .02 * Math.sin(t * 11));
          warp = .15; if (tr >= 1) clipTo(cx, cy, r * .96, () => { space(1, 1 + t * .05); vignette(.6); }); ring(cx, cy, r, tr < 1 ? .35 : 1, dt, tr);
          if (t > .3) say("open", tx.open || "A portal is opening...");
        } else if (t < 3.6) {   // 2. through it: the ring rushes past
          const k = easeIn(span(t, 2.4, 3.6)), r = lerp(small, R, k);
          warp = lerp(.3, 3.2, k); clipTo(cx, cy, r * .98, () => { space(1, 1 + k * .4); vignette(.5); }); ring(cx, cy, r, .6 * (1 - k) + .1, dt);
          hush("open2");
        } else if (t < 10.4) {   // 3. warping through space, then the two planets, closing in until they nearly touch
          warp = t < 5.2 ? lerp(3.2, .06, easeOut(span(t, 3.6, 5.2))) : .06;
          space(1, 1); vignette(.55);
          const appear = ease(span(t, 4.4, 6)), k = ease(span(t, 5.2, 9.6)) * .955 + Math.sin(t * 3) * .004 * ease(span(t, 9, 9.6));
          const at = planetsAt(k, t, appear);
          if (at && t > 7.8) strain(at, span(t, 7.8, 10.4), dt);
          if (t > 8.2) shake = Math.max(shake, (t - 8.2) * 7);
          if (t > 5.4) say("planets", tx.planets || "Two Dawnverses... colliding?!", tx.planetsSub || "");
          if (t > 8.9) say("crash", tx.crash || "Someone wanted this to happen.", tx.crashSub || "");
          if (t > 9.6) { const r = small * .78 * easeOut(span(t, 9.6, 10.4)); hole(cx, cy, r * .97); ring(cx, cy, r, 1, dt, Math.min(1, span(t, 9.6, 10))); }   // (a portal opens right in front of them)
        } else if (t < 12.6) {   // 4. through the second portal, home: it sweeps out until it's all you can see past
          warp = .05; space(1, 1); vignette(.55);
          const at = planetsAt(.955 + Math.sin(t * 3) * .004, t, 1); if (at) strain(at, 1, dt); shake = Math.max(shake * .9, 6);
          const k = span(t, 10.4, 12.6), r = lerp(small * .78, R, easeIn(k));
          hole(cx, cy, r * .97); ring(cx, cy, r, .9 - k * .5, dt);
          if (t > 11.3) hush("crash2");
        } else {   // 5. home again
          cv.style.opacity = String(Math.max(0, 1 - span(t, 12.6, TOTAL)));
          ring(cx, cy, R, 0, dt);
        }
        if (t < total) return requestAnimationFrame(frame);
        if (done) return; done = true; ro.disconnect(); cv.remove(); title.remove(); o.onDone?.(); resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  // ---------- the soundtrack (all made on the spot with Web Audio) ----------
  /* THE SOUNDTRACK, made to stay smooth: it uses a handful of shared channels (dry and reverb) instead of a new chain for every
     little sound, and the portal's crackle is one pre-made stream of sparks instead of hundreds of separate tiny sounds. */
  // its sound buffers (reverb, noise, the crackle), made once per audio context and kept, so replays start instantly
  function bufs(c) {
    if (c.__dpBufs) return c.__dpBufs;
    const sr = c.sampleRate, verb = c.createBuffer(2, Math.floor(sr * 2.4), sr);
    for (let ch = 0; ch < 2; ch++) { const d = verb.getChannelData(ch), len = d.length; for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.8; }
    const noise = c.createBuffer(1, sr * 2, sr); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const crackle = c.createBuffer(1, sr * 3, sr); { const d = crackle.getChannelData(0), len = d.length;   // (sparks: sharp, quickly fading clicks at random)
      for (let k = 0; k < 420; k++) { const at = Math.floor(Math.random() * (len - 1200)), amp = .25 + Math.random() * .75, dec = 60 + Math.random() * 260; for (let i = 0; i < dec * 4; i++) d[at + i] += (Math.random() * 2 - 1) * amp * Math.exp(-i / dec); }
      for (let i = 0; i < len; i++) d[i] = Math.max(-1, Math.min(1, d[i])); }
    return c.__dpBufs = { verb, noise, crackle };
  }
  function sound(c, dest, t0) {
    t0 = Math.max(t0, c.currentTime + .15);   // (a moment of lead time, so nothing is scheduled late)
    const out = c.createGain(); out.gain.value = .9; out.connect(dest);
    const verb = c.createConvolver(), vg = c.createGain(); vg.gain.value = .4; verb.connect(vg); vg.connect(out);
    const B = bufs(c); verb.buffer = B.verb; const nb = B.noise, crackle = B.crackle;
    const buses = {};
    const bus = (wet = .5) => { const k = Math.round(wet * 10) / 10; if (buses[k]) return buses[k];
      const gn = c.createGain(), w = c.createGain(); gn.connect(out); w.gain.value = k; gn.connect(w); w.connect(verb); return buses[k] = gn; };
    const env = (gn, t, a, peak, hold, rel) => { gn.gain.setValueAtTime(.0001, t); gn.gain.exponentialRampToValueAtTime(peak, t + a); gn.gain.setValueAtTime(peak, t + a + hold); gn.gain.exponentialRampToValueAtTime(.0001, t + a + hold + rel); };
    function noise(t, dur, type, f0, f1, q, peak, a = .05, wet = .5) {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); env(gn, t, a, peak, Math.max(0, dur - a - dur * .4), dur * .4);
      s.connect(f); f.connect(gn); gn.connect(bus(wet)); s.start(t, Math.random() * 1.5); s.stop(t + dur + .1);
    }
    function osc(t, dur, type, f0, f1, peak, a = .05, det = 0, wet = .4) {
      const o = c.createOscillator(), gn = c.createGain(); o.type = type; o.detune.value = det; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur);
      env(gn, t, a, peak, Math.max(0, dur - a - dur * .45), dur * .45); o.connect(gn); gn.connect(bus(wet)); o.start(t); o.stop(t + dur + .1);
    }
    function sparks(t, dur, peak, hp = 2500, rate = 1) {   // the crackle stream, fading in and out
      const s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain(); s.buffer = crackle; s.loop = true; s.playbackRate.value = rate; f.type = "highpass"; f.frequency.value = hp;
      env(gn, t, .15, peak, Math.max(0, dur - .55), .4); s.connect(f); f.connect(gn); gn.connect(bus(.3)); s.start(t, Math.random() * 2); s.stop(t + dur + .1);
    }
    // the portal's sizzle: the crackle, a hissing roar that wobbles as the ring spins, and a low hum under it
    function sizzle(t, dur, peak) {
      sparks(t, dur, peak * 2.4);
      const s = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain(), lfo = c.createOscillator(), la = c.createGain();
      s.buffer = nb; s.loop = true; f.type = "bandpass"; f.Q.value = 2.2; f.frequency.value = 1900; lfo.frequency.value = 7.5; la.gain.value = 700; lfo.connect(la); la.connect(f.frequency);
      env(gn, t, .25, peak * .9, Math.max(0, dur - .7), .45); s.connect(f); f.connect(gn); gn.connect(bus(.3)); s.start(t); s.stop(t + dur + .1); lfo.start(t); lfo.stop(t + dur + .1);
      osc(t, dur, "sine", 62, 58, peak * 1.2, .4, 0, .2);
    }
    const T = x => t0 + x;
    // 1. the spark is traced (a thin, fast crackle), then the portal roars open
    sparks(T(.1), .8, .22, 4500, 1.4);
    sizzle(T(.8), 3, .16); noise(T(.8), 1.4, "bandpass", 300, 2600, 2, .16, .3, .6);
    // 2. the dive through: a huge whoosh, the pitch falling away
    noise(T(2.3), 1.6, "lowpass", 300, 9000, 1.2, .5, .9, .4); osc(T(2.5), 1.5, "sawtooth", 420, 50, .07, .2, 0, .5); osc(T(2.5), 1.5, "sine", 160, 30, .3, .1, 0, .2);
    // 3. warp: a breathy rush, calming down
    noise(T(3.5), 2.2, "bandpass", 2200, 400, 1.5, .18, .05, .6);
    // the Dawnverses: a slow, dark chord that swells and climbs as they close in, a riser, then the ground shaking
    for (const [f, d] of [[55, -6], [55, 6], [82.4, -4], [110, 4], [130.8, 0]]) osc(T(4.3), 6.6, "triangle", f, f * 1.18, .07, 4, d, .8);
    noise(T(6.2), 4, "highpass", 700, 8000, 2, .08, 3.4, .5);
    osc(T(8), 3.6, "sawtooth", 46, 40, .12, 1.5, 0, .3); noise(T(8), 3.8, "lowpass", 180, 320, 1, .35, 1.5, .4);
    // the strain between them: crackling arcs of electricity (a few, well spaced)
    for (let i = 0; i < 12; i++) { const at = 7.9 + i * .36 + Math.random() * .2; noise(T(at), .1 + Math.random() * .1, "bandpass", 3500 + Math.random() * 3000, 900, 6, .12, .003, .5); osc(T(at), .12, "square", 900 + Math.random() * 900, 120, .025, .003, 0, .5); }
    // 4. a portal bursts open in front of them (a bright crack and that sizzle), and pulls Dawn home with a rush and a chime
    noise(T(9.6), .25, "highpass", 3000, 1500, .8, .4, .003, .6); osc(T(9.6), 1.2, "sine", 120, 40, .4, .005, 0, .4);
    sizzle(T(9.6), 3, .18);
    noise(T(10.5), 2, "lowpass", 400, 7000, 1, .4, 1.6, .4);
    [[784, 12.2], [1175, 12.35], [1568, 12.5], [2349, 12.65]].forEach(([f, at]) => { osc(T(at), 1.8, "triangle", f, f, .07, .01, 0, .9); osc(T(at), 1.8, "sine", f * 2, f * 2, .02, .01, 0, .9); });
    return TOTAL;
  }
  return { play, sound, warm: bufs, TOTAL, CALM_TOTAL };
})();
