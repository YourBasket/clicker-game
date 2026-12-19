/* Plays the theme songs from songs.js. Music starts after your first click
   (browsers don't allow sound before that) and the Music button turns it off. */
"use strict";
const Music = (() => {
  const KEY = GAME.saveKey + "-music", LEVEL = { square: .12, sawtooth: .14, triangle: .3, sine: .16 };
  let on = true;
  try { on = localStorage.getItem(KEY) !== "off"; } catch { /* private window */ }
  let ctx = null, master = null, want = null, playing = null, cur = null, file = null;

  /* ---------- turning the notes into sound ---------- */
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freq(n) {
    const m = /^([A-G])([#b]?)(\d)$/.exec(n);
    return m ? 440 * 2 ** ((SEMI[m[1]] + (m[2] === "#") - (m[2] === "b") + 12 * (+m[3] + 1) - 69) / 12) : 0;
  }
  // Bars of notes -> for each step, the notes that start there (with how many steps they last).
  function part(bars) {
    const at = []; let last = null;
    for (const bar of bars || []) for (const t of bar.trim().split(/\s+/)) {
      const here = [];
      if (t === "-" && last) last.len++;
      else if (t === "." || t === "-") last = null;
      else if (freq(t)) { last = { f: freq(t), len: 1 }; here.push(last); }
      else { console.warn("Unknown note in songs.js:", t); last = null; }
      at.push(here);
    }
    return at.length ? at : [[]];
  }
  const songs = {};
  function song(name) {
    const s = GAME.songs?.[name];
    if (!s) return null;
    return songs[name] ??= { ...s, leadAt: part(s.notes), bassAt: part(s.bassNotes), hits: (s.drums || ["."]).join("").replace(/\s/g, "") || ".", step: 60 / s.tempo / 2 };
  }

  const noises = new WeakMap();
  function noise(c) {
    if (!noises.has(c)) {
      const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      noises.set(c, b);
    }
    return noises.get(c);
  }
  function tone(c, dest, f, t, d, wave, vol) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = wave; o.frequency.value = f;
    let out = o;
    if (wave === "sawtooth" || wave === "square") {   // soften the buzzy ones
      const lp = c.createBiquadFilter(); lp.frequency.value = wave === "sawtooth" ? 1600 : 3200; o.connect(lp); out = lp;
    }
    out.connect(g); g.connect(dest);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01);
    g.gain.setValueAtTime(vol, t + Math.max(.02, d - .05)); g.gain.linearRampToValueAtTime(0, t + d);
    o.start(t); o.stop(t + d + .02);
  }
  function hit(c, dest, kind, t) {
    const g = c.createGain(); g.connect(dest);
    if (kind === "k") {
      const o = c.createOscillator();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + .12);
      g.gain.setValueAtTime(.6, t); g.gain.exponentialRampToValueAtTime(.001, t + .15);
      o.connect(g); o.start(t); o.stop(t + .16);
      return;
    }
    const n = c.createBufferSource(), f = c.createBiquadFilter(), len = kind === "s" ? .12 : .04;
    n.buffer = noise(c); f.type = "highpass"; f.frequency.value = kind === "s" ? 1500 : 7000;
    g.gain.setValueAtTime(kind === "s" ? .25 : .1, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    n.connect(f); f.connect(g); n.start(t); n.stop(t + len + .01);
  }
  function play(c, dest, s, i, t) {             // one step of a song
    for (const e of s.leadAt[i % s.leadAt.length]) tone(c, dest, e.f, t, e.len * s.step, s.lead, LEVEL[s.lead] ?? .2);
    for (const e of s.bassAt[i % s.bassAt.length]) tone(c, dest, e.f, t, e.len * s.step, s.bass, (LEVEL[s.bass] ?? .2) * .8);
    const k = s.hits[i % s.hits.length];
    if ("ksh".includes(k)) hit(c, dest, k, t);
  }

  /* ---------- power-up sounds for Dawnku's auras ----------
     Made from scratch here (no recordings): a rising charge, an energy rush,
     a burst with a deep boom, and for some auras electric crackle, a glowing
     chord or sparkles. 0 = Super Dawn ... 5 = Ultra Dawn. */
  const POWER = [
    { charge: .9,  low: 70, high: 330, boom: 1,   rush: .5 },                                     // Super Dawn
    { charge: 1.0, low: 70, high: 370, boom: 1,   rush: .6, zap: 26, zapHz: 2600 },               // Super Dawn 2: blue lightning
    { charge: 1.6, low: 55, high: 294, boom: 1.3, rush: .8, zap: 44, zapHz: 1700, scream: true }, // Super Dawn 3: longer, heavier
    { charge: .8,  low: 90, high: 440, boom: .6,  rush: .3, chord: [440, 554.4, 659.3, 880] },    // Dawn God: glowing chord
    { charge: .9,  low: 80, high: 494, boom: .9,  rush: .5, chord: [493.9, 622.3, 740, 987.8] },  // Super Dawn God
    { charge: 1.4, low: 45, high: 392, boom: 1.4, rush: .7, chord: [392, 493.9, 587.3, 784, 987.8], sparkle: 18 }, // Ultra Dawn
  ];
  function env(g, t, peak, up, hold, down) {
    g.gain.value = 0.0001;   // silent until its start time
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + up);
    g.gain.setValueAtTime(peak, t + up + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + up + hold + down);
  }
  function powerUp(c, dest, i, t0) {
    const p = POWER[Math.max(0, Math.min(POWER.length - 1, i))], hitAt = t0 + p.charge;
    // 1. the charge: a steady rumbling hum (it doesn't slide in pitch, so it
    //    doesn't sound like an engine) plus a soft shimmer that rises above it
    const wob = c.createOscillator(), wobAmt = c.createGain();
    wob.frequency.value = 13; wobAmt.gain.value = .5; wob.connect(wobAmt); wob.start(t0); wob.stop(hitAt + .4);
    for (const f of [p.low * .8, p.low * 1.6]) {
      const o = c.createOscillator(), g = c.createGain(), shake = c.createGain();
      o.type = "sine"; o.frequency.value = f;
      env(g, t0, .28, p.charge * .9, p.charge * .1, .3);
      o.connect(shake); wobAmt.connect(shake.gain); shake.connect(g); g.connect(dest); o.start(t0); o.stop(hitAt + .4);
    }
    const vib = c.createOscillator(), vibAmt = c.createGain();
    vib.frequency.value = 6; vibAmt.gain.value = 9; vib.connect(vibAmt); vib.start(t0); vib.stop(hitAt + .5);
    for (const [k, det] of [[1, -8], [1, 8], [1.5, 0], [2, 5]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine"; o.detune.value = det; vibAmt.connect(o.detune);
      o.frequency.setValueAtTime(p.high * k, t0); o.frequency.exponentialRampToValueAtTime(p.high * k * 2, hitAt);
      env(g, t0, .022, p.charge * .85, p.charge * .15, .35);
      o.connect(g); g.connect(dest); o.start(t0); o.stop(hitAt + .5);
    }
    if (p.scream) {   // an extra high, wavering tone for Super Dawn 3
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine"; vibAmt.connect(o.detune); o.frequency.setValueAtTime(1100, t0 + .3); o.frequency.exponentialRampToValueAtTime(1800, hitAt);
      env(g, t0 + .3, .03, p.charge - .4, .1, .25); o.connect(g); g.connect(dest); o.start(t0 + .3); o.stop(hitAt + .4);
    }
    // 2. the energy rush: airy wind that swells, then the aura's hiss after the burst
    const rush = c.createBufferSource(), bp = c.createBiquadFilter(), rg = c.createGain();
    rush.buffer = noise(c); rush.loop = true; bp.type = "highpass";
    bp.frequency.setValueAtTime(1800, t0); bp.frequency.linearRampToValueAtTime(2600, hitAt); bp.frequency.linearRampToValueAtTime(1500, hitAt + 1.6);
    env(rg, t0, .12 * p.rush, p.charge, .15, 1.5);
    rush.connect(bp); bp.connect(rg); rg.connect(dest); rush.start(t0); rush.stop(hitAt + 1.8);
    // 3. the burst: a crack of noise and a deep boom
    const n = c.createBufferSource(), lp = c.createBiquadFilter(), ng = c.createGain();
    n.buffer = noise(c); lp.frequency.setValueAtTime(6000, hitAt); lp.frequency.exponentialRampToValueAtTime(300, hitAt + .9);
    env(ng, hitAt, .7 * p.boom, .005, .02, .9);
    n.connect(lp); lp.connect(ng); ng.connect(dest); n.start(hitAt); n.stop(hitAt + 1);
    const b = c.createOscillator(), bg = c.createGain();
    b.frequency.setValueAtTime(110, hitAt); b.frequency.exponentialRampToValueAtTime(32, hitAt + .8);
    env(bg, hitAt, .9 * p.boom, .01, .05, .9); b.connect(bg); bg.connect(dest); b.start(hitAt); b.stop(hitAt + 1);
    // 4. lightning: short, sharp electric zaps around the burst
    for (let k = 0; k < (p.zap || 0); k++) {
      const at = t0 + p.charge * .5 + Math.random() * (p.charge * .5 + 1.4), z = c.createBufferSource(), hp = c.createBiquadFilter(), zg = c.createGain();
      z.buffer = noise(c); hp.type = "bandpass"; hp.Q.value = 4; hp.frequency.value = p.zapHz * (.6 + Math.random() * .9);
      const len = .015 + Math.random() * .05;
      env(zg, at, .35 + Math.random() * .3, .002, len * .3, len); z.connect(hp); hp.connect(zg); zg.connect(dest);
      z.start(at, Math.random() * .5); z.stop(at + len + .05);
    }
    // 5. a glowing chord for the god forms, and sparkles for Ultra Dawn
    (p.chord || []).forEach((f, k) => {
      for (const d of [-6, 6]) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = k ? "sine" : "triangle"; o.frequency.value = f; o.detune.value = d;
        env(g, hitAt - .05 + k * .06, .045, .25, .6, 1.4); o.connect(g); g.connect(dest); o.start(hitAt - .05); o.stop(hitAt + 2.6);
      }
    });
    for (let k = 0; k < (p.sparkle || 0); k++) {
      const at = hitAt + .1 + k * .07 + Math.random() * .04, o = c.createOscillator(), g = c.createGain();
      o.type = "sine"; o.frequency.value = 1400 + Math.random() * 2600;
      env(g, at, .05, .005, .01, .35); o.connect(g); g.connect(dest); o.start(at); o.stop(at + .4);
    }
    return hitAt + 2.6 - t0;   // how long it lasts
  }
  function effect(i) {
    if (!on || !ctx || ctx.state !== "running") return;
    const bus = ctx.createGain(), limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -10; limit.ratio.value = 12; limit.attack.value = .003; limit.release.value = .25;
    bus.gain.value = .9; bus.connect(limit); limit.connect(master);
    const t0 = ctx.currentTime + .03, len = powerUp(ctx, bus, i, t0);
    if (cur) {   // the song gets quieter while the power-up plays
      const g = cur.bus.gain; g.cancelScheduledValues(t0); g.setTargetAtTime(.3, t0, .08); g.setTargetAtTime(1, t0 + len - .6, .4);
    }
    setTimeout(() => limit.disconnect(), (len + 1) * 1000);
  }

  /* ---------- playing live ---------- */
  function tick() {
    if (!cur || ctx.state !== "running") return;
    if (cur.t < ctx.currentTime) cur.t = ctx.currentTime + .05;   // fell behind
    while (cur.t < ctx.currentTime + .2) { play(ctx, cur.bus, cur.s, cur.step++, cur.t); cur.t += cur.s.step; }
  }
  function stop() {
    if (cur) { const b = cur.bus; b.gain.setTargetAtTime(0, ctx.currentTime, .12); setTimeout(() => b.disconnect(), 1500); cur = null; }
    if (file) { file.pause(); file = null; }
  }
  function sync() {                             // plays the song we want, or nothing
    const go = on && ctx?.state === "running" && !document.hidden ? want : null;
    if (go === playing) return;
    stop(); playing = go;
    const s = go && song(go);
    if (!s) return;
    if (s.file) { file = new Audio(s.file); file.loop = true; file.volume = .6; file.play().catch(() => {}); return; }
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0, ctx.currentTime); bus.gain.linearRampToValueAtTime(1, ctx.currentTime + .4);
    bus.connect(master);
    cur = { s, bus, step: 0, t: ctx.currentTime + .05 };
  }
  function unlock() {
    if (!on) return;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = .5; master.connect(ctx.destination);
      setInterval(tick, 25);
    }
    if (ctx.state !== "running") ctx.resume().then(sync, () => {});
    sync();
  }
  for (const e of ["pointerdown", "keydown"]) addEventListener(e, unlock, true);
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) { ctx.suspend(); sync(); } else if (on) ctx.resume().then(sync, () => {});
  });

  return {
    get on() { return on; },
    get playing() { return playing; },
    set(name) { want = name; sync(); },
    toggle() {
      on = !on;
      try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private window */ }
      if (on) unlock(); else { sync(); ctx?.suspend(); }
      return on;
    },
    powerUp: effect,
    // Renders a power-up sound without playing it (used for testing).
    renderPowerUp(i) {
      const c = new OfflineAudioContext(1, 44100 * 4.5, 44100), m = c.createGain(), bus = c.createGain(), limit = c.createDynamicsCompressor();
      limit.threshold.value = -10; limit.ratio.value = 12; limit.attack.value = .003; limit.release.value = .25;
      m.gain.value = .5; m.connect(c.destination); bus.gain.value = .9; bus.connect(limit); limit.connect(m); powerUp(c, bus, i, .05);
      return c.startRendering();
    },
    // Renders a few seconds of a song without playing it (used for testing).
    render(name, seconds) {
      const s = song(name), c = new OfflineAudioContext(1, 44100 * seconds, 44100), m = c.createGain();
      m.gain.value = .5; m.connect(c.destination);
      for (let i = 0, t = 0; t < seconds; i++, t += s.step) play(c, m, s, i, t);
      return c.startRendering();
    },
  };
})();
