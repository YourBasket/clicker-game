"use strict";
// The snap: the whole screen breaks into drifting dust, then the dust gathers into Dawnos.
// Every pixel of a snapshot of the page becomes one grain with its own path, so it looks like the real thing.
const Dust = (() => {
  const LIB = "lib/html2canvas-pro.min.js";   // takes the snapshot of the page (MIT licence, in lib/)
  let lib = null, layer = null;

  function load() {
    if (window.html2canvas) return Promise.resolve();
    return lib ??= new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = LIB; s.onload = ok; s.onerror = no; document.head.append(s);
    });
  }

  // a cheap smooth noise, so the dust leaves in wisps instead of evenly
  const wisp = (x, y) => (Math.sin(x * .021 + Math.sin(y * .017) * 2.1) + Math.sin(y * .033 - x * .011 + 1.7) + Math.sin((x + y) * .008 + 4)) / 3;
  // scrambles a number into a random-looking one (the same number always gives the same result)
  const mix = v => { v = Math.imul(v ^ (v >>> 16), 0x7feb352d); v = Math.imul(v ^ (v >>> 15), 0x846ca68b); return (v ^ (v >>> 16)) >>> 0; };
  const ASH = [92, 84, 80], DUST = 1.25;   // seconds for everything to turn to dust before it blows away

  // Takes the snapshot now, so it's ready when the dust starts.
  async function capture(el = document.body) {
    await load();
    const bg = getComputedStyle(el === document.body ? document.body : el).backgroundColor;
    const shoot = typeof html2canvas === "function" ? html2canvas : html2canvas.default;
    const whole = el === document.body ? { x: scrollX, y: scrollY, width: innerWidth, height: innerHeight } : {};
    return shoot(el, {
      scale: 1, ...whole, backgroundColor: bg === "rgba(0, 0, 0, 0)" ? "#07030b" : bg,
      logging: false, useCORS: true, ignoreElements: el => el.id === "dustfx" || el.id === "versefx" || el.id === "toasts" || el.id === "stonefx" || el.id === "gauntletfx" || el.id === "dnsumfx" || el.classList?.contains("eggfight"),
    });
  }

  function stage() {
    layer?.remove();
    layer = document.createElement("div");
    layer.id = "dustfx"; layer.className = "dustfx";
    layer.append(Object.assign(document.createElement("div"), { className: "flash" }), Object.assign(document.createElement("div"), { className: "wave" }));
    document.body.append(layer);
    return layer;
  }

  // Turns a snapshot into dust. Each grain is a 2×2 block of the page with its own path. Calls done when the last grain has faded.
  function crumble(shot, done, started) {
    const W = shot.width, H = shot.height, cv = document.createElement("canvas");
    cv.width = W; cv.height = H; cv.className = "dustcanvas";
    const g = cv.getContext("2d"), src = shot.getContext("2d").getImageData(0, 0, W, H).data;

    const GW = W >> 1, GH = H >> 1, n = GW * GH, x0 = new Float32Array(n), y0 = new Float32Array(n), vx = new Float32Array(n), vy = new Float32Array(n),
      t0 = new Float32Array(n), bt = new Float32Array(n), life = new Float32Array(n), ax = new Float32Array(n), ay = new Float32Array(n), rgb = new Uint8Array(n * 12), packed = new Uint32Array(n * 4);
    const src32 = new Uint32Array(src.buffer, src.byteOffset, W * H);
    let k = 0;
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
      const x = gx * 2, y = gy * 2;
      x0[k] = x; y0[k] = y;
      for (let q = 0; q < 4; q++) {
        const p = (y + (q >> 1)) * W + x + (q & 1), i = p * 4;
        packed[k * 4 + q] = src32[p] | 0xff000000;
        rgb[k * 12 + q * 3] = src[i]; rgb[k * 12 + q * 3 + 1] = src[i + 1]; rgb[k * 12 + q * 3 + 2] = src[i + 2];
      }
      // it sweeps across from the left in uneven waves, grains nearby leaving a little apart
      // first a quick ripple crosses the screen and everything turns to loose dust in place…
      bt[k] = .75 * (x / W) + .2 * (wisp(x / 2, y / 2) + 1) / 2 + .15 * Math.random();
      // …then, once it's all dust, it blows away from the left in uneven waves
      t0[k] = DUST + 1.4 * (x / W) + .5 * (wisp(x / 2, y / 2) + 1) / 2 + .4 * Math.random() ** 2;
      const speed = 20 + Math.random() * 76;
      vx[k] = speed * (.8 + Math.random() * .6); vy[k] = -speed * (.25 + Math.random() * .7);
      life[k] = 1.1 + Math.random() * 1.3;
      ax[k] = 52 + (Math.random() - .5) * 50; ay[k] = -18 + (Math.random() - .5) * 40;   // each grain curves its own way
      k++;
    }
    // only now (everything is ready) the copy goes in front and the real page hides under it
    g.drawImage(shot, 0, 0); layer.append(cv); document.body.classList.add("dusted");
    const out = g.createImageData(W, H), px = new Uint32Array(out.data.buffer), end = DUST + 1.4 + .5 + .4 + 2.4 + .1;
    let start = null;
    function frame(now) {
      if (start === null) { start = now; started?.(); }   // the clock (and the sound) start on the first drawn frame
      const t = (now - start) / 1000;
      px.fill(0);
      for (let j = 0; j < n; j++) {
        const dt = t - t0[j], p0 = j * 4;
        if (dt <= 0) {
          if (t < bt[j]) {   // still solid: copy its four pixels straight across
            const o = y0[j] * W + x0[j];
            px[o] = packed[p0]; px[o + 1] = packed[p0 + 1]; px[o + W] = packed[p0 + 2]; px[o + W + 1] = packed[p0 + 3];
            continue;
          }
          // turned to dust but not gone yet: loose grains that shimmer in place, a little grey, with gaps between them
          const s = Math.min(1, (t - bt[j]) * 3), hs = mix(j), h = mix(j ^ Math.imul(((t * 14) | 0) + (hs & 7), 0x9e3779b1));
          const jx = s > .3 ? ((h >>> 11) % 3) - 1 : 0, jy = s > .3 ? ((h >>> 17) % 3) - 1 : 0;
          const x = x0[j] + jx, y = y0[j] + jy;
          if (x < 0 || y < 0 || x >= W - 1 || y >= H - 1) continue;
          const o = y * W + x, cb = j * 12, c = .3 * s, a = (255 - ((70 * s * ((h >>> 23) & 1)) | 0)) << 24;
          for (let q = 0; q < 4; q++) {
            if (s > .5 && ((hs >>> (q * 5 + 3)) & 3) === 0) continue;   // about a quarter of each grain falls away, so it reads as powder
            const r = rgb[cb + q * 3], gg = rgb[cb + q * 3 + 1], bb = rgb[cb + q * 3 + 2];
            px[o + (q >> 1) * W + (q & 1)] = a | ((bb + (ASH[2] - bb) * c) << 16) | ((gg + (ASH[1] - gg) * c) << 8) | (r + (ASH[0] - r) * c);
          }
          continue;
        }
        const f = dt / life[j];
        if (f >= 1) continue;
        // it lifts away on the wind, swirling a little, getting faster as it goes, and turns to grey ash
        const x = x0[j] + (vx[j] + ax[j] * dt) * dt, y = y0[j] + (vy[j] + ay[j] * dt) * dt;
        if (x < 0 || y < 0 || x >= W - 1 || y >= H - 1) continue;
        const left = 1 - f, a = (255 * left * left) << 24, c = f > .39 ? 1 : .3 + f * 1.8, o = (y | 0) * W + (x | 0), cb = j * 12;
        for (let q = 0; q < 4; q++) {
          const r = rgb[cb + q * 3], gg = rgb[cb + q * 3 + 1], bb = rgb[cb + q * 3 + 2];
          px[o + (q >> 1) * W + (q & 1)] = a | ((bb + (ASH[2] - bb) * c) << 16) | ((gg + (ASH[1] - gg) * c) << 8) | (r + (ASH[0] - r) * c);
        }
      }
      g.putImageData(out, 0, 0);
      if (t < end) requestAnimationFrame(frame); else { cv.remove(); done(); }
    }
    requestAnimationFrame(frame);
  }

  // The dust drifts back in and gathers into the picture, then the real picture takes over.
  function gather(src, done, formed, placed, started) {
    const img = new Image();
    img.onload = () => {
      const S = Math.round(Math.min(innerHeight * .56, innerWidth * .74, 520)), R = 2, W = Math.ceil(S / R);
      const box = document.createElement("div"); box.className = "dustrise"; box.style.setProperty("--s", S + "px");
      const cv = document.createElement("canvas"); cv.width = cv.height = W * 3;
      const pic = img.cloneNode(); pic.className = "dustpic"; pic.alt = "";
      box.append(cv, pic); layer.append(box);
      const wait = placed?.(box) || 0;   // e.g. the gauntlet moving into place first
      const tmp = document.createElement("canvas"); tmp.width = tmp.height = W;
      const tg = tmp.getContext("2d"); tg.drawImage(img, 0, 0, W, W);
      const d = tg.getImageData(0, 0, W, W).data, n = W * W;
      const sx = new Float32Array(n), sy = new Float32Array(n), t0 = new Float32Array(n), ph = new Float32Array(n), col = new Uint8Array(n * 3);
      for (let j = 0; j < n; j++) {
        const x = j % W, y = (j / W) | 0, ang = Math.random() * 6.28, r = .7 + Math.random() * 1.6;
        sx[j] = Math.cos(ang) * r * W; sy[j] = Math.sin(ang) * r * W * .7 + W * .2;   // grains come in from all around
        t0[j] = .1 + .2 * (1 - y / W) + Math.random() * .3;   // all in the air for most of it; the top settles a moment before the bottom
        ph[j] = Math.random() * 6.28;
        col[j * 3] = d[j * 4]; col[j * 3 + 1] = d[j * 4 + 1]; col[j * 3 + 2] = d[j * 4 + 2];
      }
      // a canvas three times her size, so grains can sweep in from well outside her picture
      const C = W * 3, g = cv.getContext("2d"), out = g.createImageData(C, C), px = out.data, fly = 2.65, end = 3.25;
      let start = null;
      function frame(now) {
        if (start === null) { start = now; started?.(end); }   // the riser starts on the very first frame, lasting exactly as long
        const t = (now - start) / 1000;
        px.fill(0);
        for (let j = 0; j < n; j++) {
          const p = Math.min(1, Math.max(0, (t - t0[j]) / fly));
          if (p <= 0) continue;
          const e = p * p * p, spin = (1 - e) * 2.2 + ph[j];   // drifts in slowly, then rushes into place, landing right on the hit
          const x = (W + (j % W) + sx[j] * (1 - e) * Math.cos(spin * .3)) | 0, y = (W + ((j / W) | 0) + sy[j] * (1 - e)) | 0;
          if (x < 0 || y < 0 || x >= C || y >= C) continue;
          const c = 1 - e, o = (y * C + x) * 4;   // grey-violet dust that takes on her colours as it settles
          px[o] = col[j * 3] + (130 - col[j * 3]) * c; px[o + 1] = col[j * 3 + 1] + (90 - col[j * 3 + 1]) * c; px[o + 2] = col[j * 3 + 2] + (170 - col[j * 3 + 2]) * c;
          px[o + 3] = Math.max(px[o + 3], 255 * Math.min(1, p * 2));
        }
        g.putImageData(out, 0, 0);
        if (t < end) requestAnimationFrame(frame);
        else { box.classList.add("formed"); formed?.(); setTimeout(done, 3200); }   // let her sink in before the alert
      }
      setTimeout(() => requestAnimationFrame(frame), wait);
    };
    img.onerror = () => done();
    img.src = src;
  }

  // The whole thing: snapshot → dust → Dawnos. While she's on screen, the page stays hidden until clear().
  async function snap({ image, title, sound, dark, placed, formed }, done) {
    stage();
    let shot = null;
    Music.ahead(1.5);   // the snapshot freezes the page for a moment: keep the music going through it
    try { shot = await capture(); } catch { /* can't snapshot this page: just fade it */ }
    Music.hold(null, shot ? 6.2 : 2.2);   // the music fades away with the dust, gone as the last grain is
    const next = () => {
      layer.classList.add("dark"); dark?.();
      setTimeout(() => {
        gather(image, done, () => {          // the moment she's formed: the hit, a flash and a shockwave, all together
          sound?.("hit"); formed?.();
          if (!layer) return;
          layer.classList.add("impact");
          if (title) { const t = document.createElement("h2"); t.className = "dusttitle"; t.textContent = title; layer.append(t); }
          setTimeout(() => layer && Music.hold("Dawnos Rises", .3), 1600);   // her theme comes in as the hit rings out
        }, placed, len => sound?.("rise", len));   // the riser starts as the dust starts gathering
      }, 500);
    };
    if (shot) crumble(shot, next, () => sound?.("dust"));
    else { sound?.("dust"); document.body.classList.add("fading"); setTimeout(next, 2200); }
  }

  // Just the crumble: the screen turns to dust and blows away, "mid" runs in the dark (change the game there),
  // then the page fades back in and "done" runs.
  // "shot": a picture taken earlier (e.g. of the battle) to crumble instead of the page as it is now.
  async function vanish({ sound, mid, shot }, done) {
    stage();
    if (!shot) {
      Music.ahead(1.5);
      try { shot = await capture(); } catch { /* can't snapshot: just fade */ }
    }
    Music.hold(null, shot ? 6.2 : 2.2);
    const after = () => { layer?.classList.add("dark"); mid?.(); setTimeout(() => { clear(); setTimeout(done, 700); }, 1200); };
    if (shot) crumble(shot, after, () => sound?.("dust"));
    else { sound?.("dust"); document.body.classList.add("fading"); setTimeout(after, 2200); }
  }

  // Brings the page back.
  function clear() {
    if (!layer) return;
    const l = layer; layer = null;
    Music.release(); document.body.classList.remove("gemsout");
    document.body.classList.add("undust"); document.body.classList.remove("dusted", "fading");
    l.classList.add("gone");
    setTimeout(() => { l.remove(); document.body.classList.remove("undust"); }, 900);
  }

  return { load, capture, snap, vanish, clear, get active() { return !!layer; } };
})();
