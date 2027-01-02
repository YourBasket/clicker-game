/* Plays the theme songs from songs.js. Music starts after your first click
   (browsers don't allow sound before that) and the Music button turns it off. */
"use strict";
const Music = (() => {
  const KEY = GAME.saveKey + "-music", LEVEL = { square: .12, sawtooth: .14, triangle: .3, sine: .16 };
  let on = true;
  try { on = localStorage.getItem(KEY) !== "off"; } catch { /* private window */ }
  // volume settings (0 to 1): everything, the music, and the sound effects
  const VKEY = GAME.saveKey + "-volume";
  let vol = { all: .8, music: .8, sfx: .8 };
  try { vol = { ...vol, ...JSON.parse(localStorage.getItem(VKEY) || "{}") }; } catch { /* private window */ }
  for (const k of Object.keys(vol)) vol[k] = Math.min(1, Math.max(0, Number(vol[k]) || 0));
  let musicBus = null, sfxBus = null;
  let ctx = null, master = null, want = null, playing = null, cur = null, file = null, held, fade = .12, fading = [];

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
    return songs[name] ??= { ...s, leadAt: part(s.notes), bassAt: part(s.bassNotes), hits: (s.drums || ["."]).join("").replace(/\s/g, "") || ".", step: 60 / s.tempo / 2,
      arpAt: s.arp ? part(s.arp) : null, padAt: s.pad ? s.pad.map(ch => ch.trim().split(/\s+/).map(freq).filter(Boolean)) : null };   // (optional layers: an arpeggio line and a chord pad, one chord per bar)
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
    if (kind === "t") {   // a tom: a deep, round thump
      const o = c.createOscillator();
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(60, t + .25);
      g.gain.setValueAtTime(.45, t); g.gain.exponentialRampToValueAtTime(.001, t + .3);
      o.connect(g); o.start(t); o.stop(t + .32);
      return;
    }
    if (kind === "c") {   // a crash cymbal: a long, bright wash
      const n = c.createBufferSource(), f = c.createBiquadFilter();
      n.buffer = noise(c); n.loop = true; f.type = "highpass"; f.frequency.value = 5000;
      g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.4);
      n.connect(f); f.connect(g); n.start(t); n.stop(t + 1.45);
      hit(c, dest, "k", t);
      return;
    }
    const n = c.createBufferSource(), f = c.createBiquadFilter(), len = kind === "s" ? .12 : .04;
    n.buffer = noise(c); f.type = "highpass"; f.frequency.value = kind === "s" ? 1500 : 7000;
    g.gain.setValueAtTime(kind === "s" ? .25 : .1, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    n.connect(f); f.connect(g); n.start(t); n.stop(t + len + .01);
  }
  // a chord pad: soft, detuned sawtooths that swell in and fade out across the bar (it makes a song sound much bigger)
  function pad(c, dest, notes, t, len) {
    if (!notes?.length) return;
    const g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(1500, t + len * .5); lp.frequency.linearRampToValueAtTime(800, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(.05, t + Math.min(.25, len * .2)); g.gain.setValueAtTime(.05, t + len * .75); g.gain.linearRampToValueAtTime(0.0001, t + len);
    lp.connect(g); g.connect(dest);
    for (const f of notes) for (const det of [-9, 9]) { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + len + .05); }
  }
  function play(c, dest, s, i, t) {             // one step of a song
    for (const e of s.leadAt[i % s.leadAt.length]) tone(c, dest, e.f, t, e.len * s.step, s.lead, LEVEL[s.lead] ?? .2);
    for (const e of s.bassAt[i % s.bassAt.length]) tone(c, dest, e.f, t, e.len * s.step, s.bass, (LEVEL[s.bass] ?? .2) * .8);
    if (s.arpAt) for (const e of s.arpAt[i % s.arpAt.length]) tone(c, dest, e.f, t, e.len * s.step, s.arpWave || "triangle", (LEVEL[s.arpWave || "triangle"] ?? .2) * .45);
    if (s.padAt && i % 8 === 0) pad(c, dest, s.padAt[(i / 8) % s.padAt.length], t, s.step * 8);
    const k = s.hits[i % s.hits.length];
    if ("kshtc".includes(k)) hit(c, dest, k, t);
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
    bus.gain.value = .9; bus.connect(limit); limit.connect(sfxBus);
    const t0 = ctx.currentTime + .03, len = powerUp(ctx, bus, i, t0);
    duck(t0, len - .6);   // the song gets quieter while the power-up plays
    setTimeout(() => limit.disconnect(), (len + 1) * 1000);
  }

  /* ---------- sound effects for Dawnos ---------- */
  function sweep(c, dest, t, f1, f2, len, peak, wave = "sine") {
    const o = c.createOscillator(), g = c.createGain();
    o.type = wave; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + len);
    env(g, t, peak, .005, len * .2, len * .8); o.connect(g); g.connect(dest); o.start(t); o.stop(t + len + .05);
  }
  function hiss(c, dest, t, len, peak, from, to, type = "lowpass") {
    const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = noise(c); n.loop = true; f.type = type; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    env(g, t, peak, .005, len * .1, len * .9); n.connect(f); f.connect(g); g.connect(dest); n.start(t); n.stop(t + len + .05);
  }
  // a sound that grows louder (env() only fades)
  function swell(c, dest, t, f1, f2, len, peak, wave) {
    const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = wave; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + len);
    lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(5000, t + len);
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + len); g.gain.linearRampToValueAtTime(0, t + len + .05);
    o.connect(lp); lp.connect(g); g.connect(dest); o.start(t); o.stop(t + len + .1);
  }
  function rush(c, dest, t, len, peak) {   // rising noise
    const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = noise(c); n.loop = true; f.type = "bandpass"; f.Q.value = 1.2;
    f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(7000, t + len);
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + len); g.gain.linearRampToValueAtTime(0, t + len + .04);
    n.connect(f); f.connect(g); g.connect(dest); n.start(t); n.stop(t + len + .1);
  }
  // a huge movie-trailer horn: detuned saws with a filter that blasts open, then slowly closes
  function braam(c, dest, t, f, len, peak) {
    const g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = "lowpass"; lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(150, t); lp.frequency.exponentialRampToValueAtTime(1800, t + .05); lp.frequency.exponentialRampToValueAtTime(220, t + len);
    env(g, t, peak, .06, len * .25, len * .75); lp.connect(g); g.connect(dest);
    for (const d of [-9, 0, 8]) { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + len + .1); }
  }
  // a dark choir: soft detuned voices that swell in, with a slow wobble
  function choir(c, dest, t, f, len, peak) {
    const g = c.createGain(), bp = c.createBiquadFilter(), lfo = c.createOscillator(), depth = c.createGain();
    bp.type = "bandpass"; bp.frequency.value = 900; bp.Q.value = .8;
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 1.2); g.gain.setValueAtTime(peak, t + len - 1.5); g.gain.linearRampToValueAtTime(0, t + len);
    lfo.frequency.value = 5; depth.gain.value = 6; lfo.connect(depth);
    for (const d of [-12, 0, 11]) { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = d; depth.connect(o.detune); o.connect(bp); o.start(t); o.stop(t + len + .1); }
    bp.connect(g); g.connect(dest); lfo.start(t); lfo.stop(t + len + .1);
  }
  const timpani = (c, d, t, f, v) => { sweep(c, d, t, f, f * .7, 1.2, v); hiss(c, d, t, .15, v * .4, 900, 200); };

  const loud = (c, d, v) => { const g = c.createGain(); g.gain.value = v; g.connect(d); return g; };   // (evens out how loud sounds are)
  let flip = false, march = 0;   // the arcade's chomp and march sounds take turns
  let linkN = 0, linkT = -9;
  function portalSfx(c, d, t, goIn) {
    const build = goIn ? .6 : .5, lit = build, end = goIn ? 2.4 : 1.95;
    for (let q = 0; q < 14; q++) { const at = t + q * build / 14; sweep(c, d, at, 170, 90, .09, .22); hiss(c, d, at, .05, .12, 1400, 300); }   // (obsidian clunking into place)
    hiss(c, d, t + lit, .5, .35, 300, 4000, "bandpass"); sweep(c, d, t + lit, 200, 900, .4, .08, "triangle");   // (whoosh: it lights)
    // the hum: warbling noise through a wobbling filter, and a low tone that bends
    const n = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain(), lfo = c.createOscillator(), la = c.createGain();
    n.buffer = noise(c); n.loop = true; f.type = "bandpass"; f.Q.value = 6; f.frequency.value = 600; lfo.frequency.value = 3.2; la.gain.value = 260; lfo.connect(la); la.connect(f.frequency);
    gn.gain.setValueAtTime(.0001, t + lit); gn.gain.exponentialRampToValueAtTime(.22, t + lit + .25); gn.gain.setValueAtTime(.22, t + end - .45); gn.gain.exponentialRampToValueAtTime(.0001, t + end);
    n.connect(f); f.connect(gn); gn.connect(d); n.start(t + lit); n.stop(t + end + .05); lfo.start(t + lit); lfo.stop(t + end + .05);
    const o = c.createOscillator(), og = c.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(110, t + lit); o.frequency.linearRampToValueAtTime(92, t + end);
    og.gain.setValueAtTime(.0001, t + lit); og.gain.exponentialRampToValueAtTime(.12, t + lit + .3); og.gain.exponentialRampToValueAtTime(.0001, t + end); o.connect(og); og.connect(d); o.start(t + lit); o.stop(t + end + .05);
    if (goIn) { sweep(c, d, t + 1.15, 700, 90, .8, .25, "sawtooth"); hiss(c, d, t + 1.15, .8, .3, 5000, 200); sweep(c, d, t + 1.9, 300, 40, .5, .4); }   // (she's pulled in, down and away)
    else { sweep(c, d, t + .8, 90, 600, .4, .22, "sawtooth"); hiss(c, d, t + .8, .4, .3, 200, 5000); sweep(c, d, t + 1.25, 160, 60, .25, .35); }   // (she pops out, and lands)
    hiss(c, d, t + end - .5, .5, .2, 3000, 300); for (let q = 0; q < 6; q++) sweep(c, d, t + end - .5 + q * .05, 260, 120, .08, .1);   // (the portal breaks apart)
  }   // (the Ender Dragdawn's crystals: each link in a row rings a step higher)
  const SFX = {
    // ---- the arcade: short chiptune blips ----
    "a-chomp"(c, d, t) { tone(c, d, flip = !flip ? 520 : 390, t, .06, "square", .05); return .15; },
    "a-power"(c, d, t) { for (let k = 0; k < 6; k++) tone(c, d, 300 + k * 120, t + k * .04, .05, "square", .06); return .4; },
    "a-ghost"(c, d, t) { sweep(c, d, t, 200, 1400, .3, .12, "square"); return .4; },
    "a-die"(c, d, t) { sweep(c, d, t, 700, 80, .9, .14, "square"); return 1; },
    "a-bonus"(c, d, t) { [659, 784, 988, 1319].forEach((f, k) => tone(c, d, f, t + k * .07, .12, "square", .07)); return .5; },
    "a-level"(c, d, t) { [523, 659, 784, 1047, 784, 1047].forEach((f, k) => tone(c, d, f, t + k * .09, .14, "square", .07)); return .8; },
    "a-shoot"(c, d, t) { sweep(c, d, t, 1300, 300, .12, .06, "square"); return .2; },
    "a-boom"(c, d, t) { hiss(c, d, t, .22, .25, 2400, 200); return .3; },
    "a-march"(c, d, t) { tone(c, d, [98, 87, 78, 73][march = (march + 1) % 4], t, .08, "square", .06); return .15; },
    "a-ufo"(c, d, t) { for (let k = 0; k < 8; k++) tone(c, d, k % 2 ? 880 : 660, t + k * .07, .07, "triangle", .05); return .6; },
    "a-catch"(c, d, t) { tone(c, d, 1180, t, .05, "triangle", .1); tone(c, d, 1760, t + .045, .07, "triangle", .08); return .2; },
    "a-brick"(c, d, t) { tone(c, d, 660, t, .07, "square", .07); hiss(c, d, t, .08, .12, 3000, 800); return .2; },
    "a-clink"(c, d, t) { tone(c, d, 990, t, .06, "triangle", .08); return .15; },
    "a-wall"(c, d, t) { tone(c, d, 330, t, .04, "square", .04); return .1; },
    "a-paddle"(c, d, t) { tone(c, d, 440, t, .06, "square", .06); return .15; },
    "a-move"(c, d, t) { tone(c, d, 260, t, .025, "square", .025); return .08; },
    "a-rotate"(c, d, t) { tone(c, d, 520, t, .035, "square", .035); return .08; },
    "a-drop"(c, d, t) { tone(c, d, 140, t, .08, "square", .07); return .15; },
    "a-line"(c, d, t) { [784, 988, 1175].forEach((f, k) => tone(c, d, f, t + k * .05, .1, "square", .07)); return .4; },
    "a-tetris"(c, d, t) { [523, 659, 784, 1047, 1319, 1568].forEach((f, k) => tone(c, d, f, t + k * .06, .14, "square", .08)); return .8; },
    "a-token"(c, d, t) { [988, 1319].forEach((f, k) => tone(c, d, f, t + k * .08, .16, "triangle", .12)); return .4; },
    // Dawn Poker: a card flicked onto the felt, a David Dust chip, a stack of chips
    card(c, d, t) { hiss(c, d, t, .09, .35, 5000, 1800, "bandpass"); return .2; },
    chip(c, d, t) { tone(c, d, 2900, t, .05, "triangle", .12); tone(c, d, 4100, t + .012, .04, "sine", .07); return .2; },
    chips(c, d, t, n = 6) { for (let k = 0; k < n; k++) { const at = t + k * .045 + Math.random() * .02; tone(c, d, 2500 + Math.random() * 1600, at, .045, "triangle", .09); } return .6; },
    // Dawnos arrives: thunder, a deep boom and a low, ominous chord
    arrive(c, d, t) { hiss(c, d, t, 1.8, .7, 3000, 120); sweep(c, d, t + .05, 90, 28, 1.6, .9);
      for (const f of [73.4, 87.3, 110, 138.6]) sweep(c, d, t + .3, f, f * .98, 2.4, .07, "sawtooth"); return 2.8; },
    // a stone joins the gauntlet: a boom, a ringing chime and a falling shimmer
    stone(c, d, t) { sweep(c, d, t, 120, 40, .9, .8); hiss(c, d, t, .6, .4, 5000, 400);
      for (const [k, f] of [[0, 880], [1, 1318.5], [2, 1760], [3, 2349]]) sweep(c, d, t + .06 + k * .07, f, f * .5, 1.6, .06);
      sweep(c, d, t + .9, 600, 1800, .7, .04, "triangle"); return 2; },
    // a gentle heads-up: two soft, warm bell notes going up, with a little shimmer
    notice(c, d, t) {
      for (const [s, f] of [[0, 523.3], [.16, 784]]) { sweep(c, d, t + s, f, f, 1.4, .09, "sine"); sweep(c, d, t + s, f * 2, f * 2, .7, .025, "sine"); }
      sweep(c, d, t + .32, 1568, 1568, .9, .015, "triangle"); return .8; },
    // the Great Dawn Parade: a buzzy kazoo tune with a slide whistle on top
    kazoo(c, d, t) {
      const tune = [[392, .2], [392, .2], [440, .2], [392, .2], [523, .2], [494, .4], [392, .2], [392, .2], [440, .2], [392, .2], [587, .2], [523, .4],
        [392, .2], [392, .2], [784, .2], [659, .2], [523, .2], [494, .2], [440, .4], [698, .2], [698, .2], [659, .2], [523, .2], [587, .2], [523, .5]];
      let at = t;
      for (const [f, len] of tune) {
        const o = c.createOscillator(), g = c.createGain(), bp = c.createBiquadFilter(), lfo = c.createOscillator(), wob = c.createGain();
        o.type = "sawtooth"; o.frequency.value = f; bp.type = "bandpass"; bp.frequency.value = 1200; bp.Q.value = 2.5;
        lfo.frequency.value = 7; wob.gain.value = f * .02; lfo.connect(wob); wob.connect(o.frequency);
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.16, at + .02); g.gain.setValueAtTime(.16, at + len * .8); g.gain.linearRampToValueAtTime(0, at + len * .95);
        o.connect(bp); bp.connect(g); g.connect(d); o.start(at); lfo.start(at); o.stop(at + len); lfo.stop(at + len);
        at += len;
      }
      sweep(c, d, t + .1, 600, 1800, .7, .05, "sine"); sweep(c, d, at - .2, 1800, 500, .8, .05, "sine");   // slide whistle up, then down
      return at - t; },
    // the gauntlet rises into view: a deep whoosh and a metal ring
    gauntlet(c, d, t) { rush(c, d, t, .55, .25); sweep(c, d, t + .55, 90, 40, 1.2, .7);   // the boom is when it lands (.55s)
      for (const f of [220, 330.5, 440]) sweep(c, d, t + .56, f, f * .995, 1.8, .05, "triangle"); return 1.6; },
    // a stone clicks into its socket: a click and a chime, a little higher for each stone
    slot(c, d, t, i = 0) { const f = [523.3, 587.3, 659.3, 784, 880][i] || 880;
      hiss(c, d, t, .05, .5, 8000, 2500, "highpass"); sweep(c, d, t, 160, 60, .25, .45);
      sweep(c, d, t + .01, f * 2, f * 2, 1, .07); sweep(c, d, t + .01, f * 3, f * 3, .6, .03); return .5; },
    // all five stones are in: power builds up, a rising hum and shimmer
    charge(c, d, t) { swell(c, d, t, 55, 110, 1.5, .25, "sawtooth"); swell(c, d, t, 220, 880, 1.5, .05, "square"); rush(c, d, t + .3, 1.2, .2); return 1.6; },
    // the snap itself: a sharp finger snap with a ringing echo and a deep boom
    fingersnap(c, d, t) {
      hiss(c, d, t, .05, 1, 9000, 2500, "highpass"); sweep(c, d, t, 2400, 900, .04, .35, "square");
      hiss(c, d, t + .01, .4, .3, 4000, 1500, "bandpass"); [.12, .24, .36].forEach((s, k) => hiss(c, d, t + s, .05, .25 - k * .07, 8000, 3000, "highpass"));
      sweep(c, d, t + .05, 70, 24, 2.2, .9); return 1.2; },
    // the dust gathers into Dawnos: a rising rush and a speeding drum roll that ends right as she forms
    rise(c, d, t, len = 3.25) {
      rush(c, d, t, len, .3); swell(c, d, t, 60, 480, len, .1, "sawtooth");
      // the drum roll speeds up and its last beat lands just before the hit
      [0, .28, .49, .65, .77, .86, .92, .97].forEach((s, k) => timpani(c, d, t + s * len, 82, .18 + k * .05));
      return len + .05; },
    // she's formed: one clean trailer hit — a crack, a deep boom, a horn and a single drum, then a choir rises behind
    hit(c, d, t) {
      hiss(c, d, t, .08, .7, 9000, 3000, "highpass");
      sweep(c, d, t, 62, 28, 2.8, .9);
      for (const f of [36.7, 73.4]) braam(c, d, t, f, 3.6, f < 50 ? .45 : .3);
      timpani(c, d, t, 73.4, .8);
      for (const f of [293.7, 349.2, 440]) choir(c, d, t + .35, f, 5.5, .045);
      return 2; },
    // everything turns to dust: a long, rising rush of wind with crackling grit and a low rumble under it
    dust(c, d, t) { hiss(c, d, t, .9, .35, 6000, 1500, "highpass");   // the crackle as everything turns to dust
      hiss(c, d, t + .8, 5.6, .5, 400, 3500, "bandpass"); hiss(c, d, t + 1.1, 5, .22, 9000, 2500, "highpass");
      sweep(c, d, t + .8, 55, 28, 5.4, .45); sweep(c, d, t + 1, 220, 110, 4.8, .04, "triangle"); return 6.4; },
    // the table props in AR: a can opening, a sip, and breathing out cigar smoke
    pssh(c, d, t) { sweep(c, d, t, 2400, 900, .03, .2, "square"); hiss(c, d, t + .01, .45, .45, 9000, 3500, "highpass"); hiss(c, d, t + .05, .5, .12, 5000, 1200, "bandpass"); return .6; },
    sip(c, d, t) { sweep(c, d, t, 230, 95, .13, .22, "sine"); hiss(c, d, t, .12, .06, 1200, 400, "lowpass"); return .2; },
    bonk(c, d, t) { sweep(c, d, t, 520, 150, .14, .45, "sine"); sweep(c, d, t, 260, 90, .18, .3, "triangle"); hiss(c, d, t, .05, .2, 2500, 600, "lowpass"); return .25; },
    puff(c, d, t) { hiss(c, d, t, 1.3, .22, 1100, 260, "bandpass"); hiss(c, d, t + .1, 1, .08, 4000, 1500, "highpass"); return 1.4; },
    zap(c, d, t) { sweep(c, d, t, 1400, 500, .09, .12, "square"); hiss(c, d, t, .08, .2, 6000, 2000, "highpass"); return .2; },
    hurt(c, d, t) { sweep(c, d, t, 180, 60, .35, .5, "sawtooth"); hiss(c, d, t, .3, .5, 2000, 200); return .5; },
    win(c, d, t) { hiss(c, d, t, 1.4, .5, 6000, 300); sweep(c, d, t, 110, 30, 1.2, .8);
      [523.3, 659.3, 784, 1046.5].forEach((f, k) => sweep(c, d, t + .4 + k * .12, f, f, 1.6, .08, "triangle")); return 2.4; },
    // Dawnos snaps the gauntlet: a sharp finger snap, a moment of silence, then a deep boom and drifting dust
    snap(c, d, t) {
      hiss(c, d, t, .05, 1, 9000, 2500, "highpass"); sweep(c, d, t, 2400, 900, .04, .35, "square");
      hiss(c, d, t + .01, .35, .25, 4000, 1500, "bandpass");
      sweep(c, d, t + .55, 70, 22, 2, .9); hiss(c, d, t + .55, 2.4, .5, 1800, 90);
      [220, 207.7, 196, 174.6].forEach((f, k) => sweep(c, d, t + .8 + k * .4, f, f * .92, 1, .05, "triangle")); return 3.2; },
    /* ---------- the injection and Soldier Dawn's entrance ---------- */
    // the syringe glides in: an airy whoosh that rises and falls, with a soft glassy ring as it stops
    whoosh(c, d, t) { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      n.buffer = noise(c); n.loop = true; f.type = "bandpass"; f.Q.value = 2.2;
      f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2600, t + .45); f.frequency.exponentialRampToValueAtTime(700, t + .9);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32, t + .4); g.gain.exponentialRampToValueAtTime(.001, t + .95);
      n.connect(f); f.connect(g); g.connect(d); n.start(t); n.stop(t + 1);
      for (const fr of [1760, 2637]) sweep(c, d, t + .85, fr, fr, 1, .025, "sine"); return 1.1; },
    // the needle goes in: a tiny click and a soft, wet squelch
    pierce(c, d, t) { hiss(c, d, t, .03, .35, 9000, 4000, "highpass"); sweep(c, d, t, 900, 140, .16, .3, "sine");
      hiss(c, d, t + .02, .22, .3, 1400, 180, "lowpass"); sweep(c, d, t + .02, 120, 70, .3, .25); return .4; },
    // the serum flows in: a low liquid gurgle with bubbles, rising in pitch as the syringe empties
    inject(c, d, t, len = 1.9) {
      const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), wob = c.createGain();
      n.buffer = noise(c); n.loop = true; f.type = "bandpass"; f.Q.value = 6;
      f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(900, t + len);
      lfo.frequency.value = 9; wob.gain.value = 120; lfo.connect(wob); wob.connect(f.frequency);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + .25); g.gain.setValueAtTime(.5, t + len - .3); g.gain.linearRampToValueAtTime(0, t + len);
      n.connect(f); f.connect(g); g.connect(d); n.start(t); lfo.start(t); n.stop(t + len + .05); lfo.stop(t + len + .05);
      swell(c, d, t, 110, 330, len, .07, "triangle");
      for (let k = 0; k < 16; k++) { const s = t + .1 + Math.random() * (len - .25), fr = 300 + Math.random() * 500 + (s - t) / len * 500; sweep(c, d, s, fr, fr * 1.9, .07, .06, "sine"); }
      return len + .1; },
    // she's charged up: a bright rising shimmer over a warm swell and a soft thump
    surge(c, d, t) { sweep(c, d, t, 80, 50, .5, .45); for (const [k, f] of [[0, 523.3], [1, 659.3], [2, 784], [3, 1046.5]]) sweep(c, d, t + .05 + k * .07, f, f * 1.01, 1.3, .045, "triangle");
      swell(c, d, t, 220, 440, .9, .05, "sawtooth"); hiss(c, d, t + .1, 1, .08, 9000, 4000, "highpass"); return 1.4; },
    // the laser charges in her chest: a whine climbing higher and faster, with a rumble under it
    lasercharge(c, d, t, len = 1.1) {
      const o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), trem = c.createGain();
      o.type = "sawtooth"; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(2400, t + len);
      lfo.frequency.setValueAtTime(8, t); lfo.frequency.exponentialRampToValueAtTime(40, t + len); trem.gain.value = .05; lfo.connect(trem); trem.connect(g.gain);
      const lp = c.createBiquadFilter(); lp.frequency.setValueAtTime(800, t); lp.frequency.exponentialRampToValueAtTime(7000, t + len);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + len); g.gain.linearRampToValueAtTime(0, t + len + .03);
      o.connect(lp); lp.connect(g); g.connect(d); o.start(t); lfo.start(t); o.stop(t + len + .05); lfo.stop(t + len + .05);
      rush(c, d, t, len, .22); swell(c, d, t, 40, 70, len, .25, "sine"); return len; },
    // the laser bursts out: a sharp crack, a huge low boom, a roaring blast and a long tail
    laserblast(c, d, t) { hiss(c, d, t, .06, .9, 10000, 3000, "highpass"); sweep(c, d, t, 1800, 120, .25, .25, "square");
      sweep(c, d, t, 70, 22, 2.6, 1); hiss(c, d, t, 2.4, .8, 4000, 90); braam(c, d, t + .02, 41.2, 2.2, .35);
      hiss(c, d, t + .3, 2.2, .18, 1200, 200, "bandpass"); return 2.4; },
    // the game shatters: crackling, tumbling debris over a rolling rumble
    shatter(c, d, t) { sweep(c, d, t, 60, 28, 2.6, .5); hiss(c, d, t, 2.6, .35, 2400, 120);
      for (let k = 0; k < 26; k++) { const s = t + Math.pow(Math.random(), 1.6) * 2.1; hiss(c, d, s, .04 + Math.random() * .08, .12 + Math.random() * .22, 6000 + Math.random() * 4000, 1800, "highpass"); }
      for (let k = 0; k < 7; k++) { const s = t + .2 + Math.random() * 1.6, f = 1400 + Math.random() * 2400; sweep(c, d, s, f, f * .8, .35, .02, "triangle"); }
      return 2.6; },
    // "Soldier Dawn is pissed off!": a dark growl swelling up with a heartbeat thump
    rumble(c, d, t) { swell(c, d, t, 38, 52, 1.3, .3, "sawtooth"); hiss(c, d, t, 1.6, .25, 300, 900, "lowpass");
      for (const s of [0, .45, .9]) { sweep(c, d, t + s, 70, 40, .35, .5); sweep(c, d, t + s + .16, 60, 36, .3, .32); }
      choir(c, d, t + .1, 146.8, 2.2, .03); return 1.9; },
    // she flies at the screen: a rising roar that peaks right as she lands
    flyin(c, d, t, len = .9) { rush(c, d, t, len, .35); swell(c, d, t, 90, 360, len, .1, "sawtooth"); swell(c, d, t, 45, 80, len, .25, "sine"); return len; },
    // she lands: a crack, a deep boom, a trailer horn and a drum
    impact(c, d, t) { hiss(c, d, t, .07, .8, 9000, 3000, "highpass"); sweep(c, d, t, 66, 26, 2.2, 1);
      hiss(c, d, t, 1.4, .45, 3000, 120); braam(c, d, t, 55, 2.4, .3); timpani(c, d, t, 73.4, .7); return 2.2; },
    /* ---- THE ADAWNGERS: each transformation's own sound. Energy charges up for .8s, then her theme hits as she flashes in. ---- */
    // Captain Adawnica: a marching snare roll, a bright brass fanfare and the ring of a shield
    "hero-stars"(c, d, t) { rush(c, d, t, .8, .14);
      for (let k = 0; k < 12; k++) hiss(c, d, t + .2 + k * .05, .04, .05 + k * .012, 5000, 1800, "highpass");
      const h = t + .8; hiss(c, d, h, .05, .5, 9000, 3000, "highpass"); timpani(c, d, h, 98, .5);
      [[392, 0], [523.3, .14], [659.3, .28], [784, .42]].forEach(([f, s]) => { tone(c, d, f, h + s, s === .42 ? 1 : .16, "sawtooth", .05); tone(c, d, f / 2, h + s, s === .42 ? 1 : .16, "triangle", .07); });
      for (const f of [1318, 1975, 2637]) sweep(c, d, h + .02, f, f * .995, 1.4, .05, "sine"); return 2.4; },
    // Captain Dawnvel: a cosmic whoosh rising into a huge shimmering chord with sparkles
    "hero-cosmic"(c, d, t) { swell(c, d, t, 110, 880, .8, .1, "sine"); rush(c, d, t, .8, .2);
      const h = t + .8; sweep(c, d, h, 70, 32, 1.4, .6); hiss(c, d, h, 1.2, .3, 4000, 300);
      for (const f of [261.6, 329.6, 392, 523.3, 659.3]) { tone(c, d, f, h, 1.6, "sine", .045); tone(c, d, f * 1.004, h, 1.6, "triangle", .025); }
      for (let k = 0; k < 14; k++) tone(c, d, 1500 + Math.random() * 2500, h + .1 + Math.random() * 1.3, .08, "sine", .03);
      return 2.6; },
    // Black Dawndow: a tense low pulse, crackling electric stings and a sharp snap
    "hero-sting"(c, d, t) { d = loud(c, d, .9); for (let k = 0; k < 4; k++) sweep(c, d, t + k * .2, 70, 55, .18, .35);
      for (let k = 0; k < 7; k++) { const s = t + .1 + k * .1; sweep(c, d, s, 1800 + k * 200, 300, .07, .05, "square"); }
      const h = t + .8; hiss(c, d, h, .05, .7, 10000, 4000, "highpass"); sweep(c, d, h, 2400, 120, .25, .12, "sawtooth");
      for (let k = 0; k < 6; k++) { const s = h + .1 + k * .09; sweep(c, d, s, 3000, 600, .05, .06, "square"); hiss(c, d, s, .04, .15, 8000, 2500, "highpass"); }
      sweep(c, d, h, 60, 30, 1.2, .5); return 2; },
    // Dawneye: a bowstring creaking back, then arrows whistling past and thudding home
    "hero-arrows"(c, d, t) { d = loud(c, d, 1.35); sweep(c, d, t, 90, 180, .75, .08, "sawtooth"); for (let k = 0; k < 6; k++) tone(c, d, 120 + k * 12, t + k * .12, .04, "square", .03);
      const h = t + .8; tone(c, d, 196, h, .25, "triangle", .2); sweep(c, d, h, 300, 140, .3, .08, "sawtooth");
      [0, .16, .3].forEach((s, k) => { hiss(c, d, h + s, .22, .3, 7000, 2000, "bandpass"); sweep(c, d, h + s, 2200 - k * 200, 900, .22, .03, "sine");
        sweep(c, d, h + s + .22, 160, 60, .2, .5); hiss(c, d, h + s + .22, .05, .3, 3000, 800); });
      return 2; },
    // The Daulk: a growl that swells into a roar, then a ground-shaking smash with tumbling rubble
    "hero-smash"(c, d, t) { d = loud(c, d, .6); swell(c, d, t, 45, 110, .8, .3, "sawtooth"); hiss(c, d, t, .8, .25, 600, 1400, "lowpass");
      const h = t + .8; hiss(c, d, h, .08, .9, 9000, 2500, "highpass"); sweep(c, d, h, 62, 22, 2, 1); braam(c, d, h, 49, 1.8, .3); hiss(c, d, h, 1.4, .5, 2500, 90);
      for (let k = 0; k < 12; k++) { const s = h + .15 + Math.random() * 1.1; sweep(c, d, s, 140 + Math.random() * 120, 60, .15, .15); hiss(c, d, s, .06, .12, 3000, 600); }
      return 2.6; },
    // Dowr: crackling static gathering, then a thunderclap and a long rolling rumble
    "hero-thunder"(c, d, t) { d = loud(c, d, .62); for (let k = 0; k < 10; k++) hiss(c, d, t + Math.random() * .75, .03, .08 + Math.random() * .12, 9000, 3500, "highpass"); swell(c, d, t, 60, 90, .8, .12, "sawtooth");
      const h = t + .8; hiss(c, d, h, .12, 1, 10000, 2000, "highpass"); hiss(c, d, h + .03, .3, .8, 5000, 400);
      sweep(c, d, h, 80, 28, 2.4, .9); hiss(c, d, h + .2, 2.2, .45, 700, 60); braam(c, d, h, 55, 1.6, .2);
      for (let k = 0; k < 5; k++) hiss(c, d, h + .2 + k * .25, .5, .2 - k * .03, 400, 80); return 2.8; },
    // Iron Dawn: servos whirring and plates clanking into place, then a repulsor whine and a bright blast
    "hero-armor"(c, d, t) { d = loud(c, d, .85); for (let k = 0; k < 6; k++) { const s = t + k * .12; sweep(c, d, s, 400 + k * 60, 900 + k * 80, .09, .04, "square"); tone(c, d, 2200 - k * 100, s + .08, .05, "triangle", .1); hiss(c, d, s + .08, .03, .2, 7000, 2500, "highpass"); }
      swell(c, d, t + .3, 500, 3200, .5, .05, "sine");
      const h = t + .8; tone(c, d, 1760, h, .04, "triangle", .2); hiss(c, d, h, .06, .7, 9000, 3000, "highpass"); sweep(c, d, h, 1400, 200, .45, .12, "sawtooth");
      sweep(c, d, h, 90, 35, 1.3, .7); hiss(c, d, h, .9, .35, 4000, 200); sweep(c, d, h + .45, 900, 1200, .9, .04, "sine"); return 2.3; },
    // SUMMONING DAWNOS (Verse 2): a 7.4 second score that follows the cinematic. A deep drone and a heartbeat that speeds up as the
    // stones light and tear free, a rising choir and riser as they spiral in, a breath of silence, then the impact as the rift tears
    // open, and a huge brass chord as she rises.
    "dn-summon"(c, d, t) {
      const g = (peak, a, h2, r, at = t) => { const n = c.createGain(); n.gain.setValueAtTime(.0001, at); n.gain.exponentialRampToValueAtTime(peak, at + a); n.gain.setValueAtTime(peak, at + a + h2); n.gain.exponentialRampToValueAtTime(.0001, at + a + h2 + r); n.connect(d); return n; };
      const osc = (type, f, dest2, at, end, det = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(dest2); o.start(at); o.stop(end); return o; };
      // the drone (D), swelling until the crack
      const dr = g(.32, 3.6, 1.95, .2); for (const f of [36.7, 73.4]) osc("sine", f, dr, t, t + 5.85);
      const drSaw = c.createBiquadFilter(); drSaw.type = "lowpass"; drSaw.frequency.setValueAtTime(120, t); drSaw.frequency.exponentialRampToValueAtTime(900, t + 5.5); drSaw.connect(g(.06, 3.5, 2.0, .2));
      osc("sawtooth", 73.4, drSaw, t, t + 5.85, -7); osc("sawtooth", 73.4, drSaw, t, t + 5.85, 7);
      // the heartbeat, speeding up
      [.3, .72, 1.14, 1.56, 1.98, 2.7, 3.4, 3.95, 4.4, 4.75, 5.0, 5.18, 5.3, 5.4].forEach((at, k) => { const o = c.createOscillator(), n = g(.5 + k * .03, .005, .02, .22, t + at); o.frequency.setValueAtTime(95, t + at); o.frequency.exponentialRampToValueAtTime(38, t + at + .2); o.connect(n); o.start(t + at); o.stop(t + at + .3); });
      // the choir: a D minor chord that opens up and climbs as the stones spiral in
      const ch = c.createBiquadFilter(); ch.type = "lowpass"; ch.frequency.setValueAtTime(300, t + 2.7); ch.frequency.exponentialRampToValueAtTime(3200, t + 5.4); ch.connect(g(.09, 2.3, .4, .15, t + 2.7));
      for (const f of [146.8, 174.6, 220, 293.7]) for (const det of [-12, 0, 12]) { const o = osc("sawtooth", f, ch, t + 2.7, t + 5.6, det); o.frequency.setValueAtTime(f, t + 2.7); o.frequency.exponentialRampToValueAtTime(f * 1.06, t + 5.4); }
      // the riser: air rushing up into the cut
      const rs = c.createBufferSource(), rf = c.createBiquadFilter(); rs.buffer = noise(c); rs.loop = true; rf.type = "bandpass"; rf.Q.value = 3;
      rf.frequency.setValueAtTime(400, t + 3.6); rf.frequency.exponentialRampToValueAtTime(7000, t + 5.45); rs.connect(rf); rf.connect(g(.22, 1.7, .1, .1, t + 3.6)); rs.start(t + 3.6); rs.stop(t + 5.6);
      sweep(c, d, t + 4.1, 220, 1760, 1.4, .05, "sine");
      // the crack, like real glass under stress: before each jolt a creak, then a sharp snap (a tiny, bright click with a ringing
      // "ping" of the glass) and a crackle as it runs, and small bits tinkling down after
      const ping = (at, f, v, len = .25) => { const o = c.createOscillator(), n = c.createGain(); o.type = "sine"; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * .985, at + len);
        n.gain.setValueAtTime(.0001, at); n.gain.exponentialRampToValueAtTime(v, at + .002); n.gain.exponentialRampToValueAtTime(.0001, at + len); o.connect(n); n.connect(d); o.start(at); o.stop(at + len + .02); };
      const click = (at, v, hp = 3500) => { const b2 = c.createBufferSource(), f = c.createBiquadFilter(), n = c.createGain(); b2.buffer = noise(c); f.type = "highpass"; f.frequency.value = hp;
        n.gain.setValueAtTime(v, at); n.gain.exponentialRampToValueAtTime(.0001, at + .012 + Math.random() * .01); b2.connect(f); f.connect(n); n.connect(d); b2.start(at, Math.random() * .5); b2.stop(at + .03); };
      const creak = (at, len, v) => { const b2 = c.createBufferSource(), f = c.createBiquadFilter(), n = c.createGain(), lfo = c.createOscillator(), la = c.createGain(); b2.buffer = noise(c); b2.loop = true;
        f.type = "bandpass"; f.Q.value = 14; f.frequency.setValueAtTime(700, at); f.frequency.linearRampToValueAtTime(1100, at + len); lfo.frequency.value = 22; la.gain.value = v * .8; lfo.connect(la); la.connect(n.gain);
        n.gain.setValueAtTime(.0001, at); n.gain.linearRampToValueAtTime(v, at + len * .7); n.gain.linearRampToValueAtTime(.0001, at + len); b2.connect(f); f.connect(n); n.connect(d); b2.start(at); b2.stop(at + len); lfo.start(at); lfo.stop(at + len); };
      [[5.8, .5], [6.25, .62], [6.7, .74], [7.1, .87], [7.4, 1]].forEach(([at2, v], q) => {
        const TC = t + at2;
        if (q) creak(TC - .3, .3, .05 * v);
        click(TC, .9 * v, 2500); click(TC + .004, .6 * v, 6000);
        ping(TC, 3200 + Math.random() * 1800, .05 * v, .35); ping(TC + .01, 5200 + Math.random() * 2500, .035 * v, .25);
        for (let k = 0; k < 6 + q * 3; k++) click(TC + .01 + Math.pow(Math.random(), 1.6) * (.12 + q * .03), (.15 + Math.random() * .3) * v, 3000 + Math.random() * 4000);   // (the crackle as it runs)
        for (let k = 0; k < 2 + q; k++) ping(TC + .08 + Math.random() * .4, 4000 + Math.random() * 4500, (.008 + Math.random() * .012) * v, .12);   // (little bits tinkling)
      });
      const hum = c.createOscillator(), hg = g(.04, 1.2, .5, .08, t + 5.8); hum.frequency.setValueAtTime(110, t + 5.8); hum.frequency.exponentialRampToValueAtTime(660, t + 7.55); hum.connect(hg); hum.start(t + 5.8); hum.stop(t + 7.65);
      // it bursts: a huge boom, a crash, glass everywhere and a sub drop
      const T2 = t + 7.6;
      const bm = c.createOscillator(), bg = g(1, .005, .08, 1.6, T2); bm.frequency.setValueAtTime(150, T2); bm.frequency.exponentialRampToValueAtTime(28, T2 + 1.4); bm.connect(bg); bm.start(T2); bm.stop(T2 + 1.8);
      hiss(c, d, T2, 2.2, .45, 9000, 400); hit(c, d, "t", T2 + .12); hit(c, d, "t", T2 + .3);
      // the shatter: a burst of breaking glass, then dozens of pieces hitting and ringing, fewer and fewer (no two the same pitch)
      for (const [bp, v] of [[2500, .5], [5000, .45], [8500, .35]]) { const b2 = c.createBufferSource(), f = c.createBiquadFilter(), n = c.createGain(); b2.buffer = noise(c); b2.loop = true; f.type = "bandpass"; f.frequency.value = bp; f.Q.value = 1.4;
        n.gain.setValueAtTime(v, T2); n.gain.exponentialRampToValueAtTime(.0001, T2 + .7); b2.connect(f); f.connect(n); n.connect(d); b2.start(T2); b2.stop(T2 + .75); }
      for (let k = 0; k < 26; k++) click(T2 + Math.random() * .08, .3 + Math.random() * .5, 2000 + Math.random() * 6000);
      for (let k = 0; k < 55; k++) { const at = T2 + .05 + Math.pow(Math.random(), 2.2) * 2.2; ping(at, 2200 + Math.random() * 6500, .01 + Math.random() * .03, .08 + Math.random() * .25); if (Math.random() < .5) click(at, .08 + Math.random() * .15, 4000); }
      // her chord: brass-like D minor with a ninth, swelling as she rises, under a bell
      const T3 = t + 7.95, br = c.createBiquadFilter(); br.type = "lowpass"; br.frequency.setValueAtTime(500, T3); br.frequency.exponentialRampToValueAtTime(2600, T3 + .5); br.frequency.exponentialRampToValueAtTime(900, T3 + 2.8); br.connect(g(.16, .25, 1.6, 1.0, T3));
      for (const f of [73.4, 146.8, 220, 293.7, 349.2, 440, 659.3]) for (const det of [-8, 8]) osc("sawtooth", f, br, T3, T3 + 2.9, det);
      [1174.7, 1760].forEach((f, k) => { const o = c.createOscillator(), n = g(.08 - k * .03, .005, .05, 2.2, T3); o.type = "sine"; o.frequency.value = f; o.connect(n); o.start(T3); o.stop(T3 + 2.4); });
      [0, .18, .36].forEach(dt2 => hit(c, d, "t", T3 + 1.7 + dt2)); hit(c, d, "c", T3 + 2.3);
      return 10.8;
    },
    // DAWNOS SEALED: a bright, triumphant fanfare
    // SUMMONING THE ENDER DRAGDAWN: a 9 second score for the cinematic. An eerie drone while The End's blocks click into place
    // (hundreds of little stone "tocks"), a boom when it's whole, a rushing whoosh and a growl each time she flies past, then a
    // long swoop and her roar as she lands in place.
    "ender-summon"(c, d, t) {
      const gain = (at, peak, up, hold, down) => { const n = c.createGain(); n.gain.setValueAtTime(.0001, at); n.gain.exponentialRampToValueAtTime(peak, at + up); n.gain.setValueAtTime(peak, at + up + hold); n.gain.exponentialRampToValueAtTime(.0001, at + up + hold + down); n.connect(d); return n; };
      const osc = (type, f, dest2, at, end, det = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(dest2); o.start(at); o.stop(end); return o; };
      // the drone of The End, in D like her theme, opening up as the realm forms
      const dr = gain(t, .28, 2.2, .9, .6); for (const f of [36.7, 73.4]) osc("sine", f, dr, t, t + 3.8);
      const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(150, t); lp.frequency.exponentialRampToValueAtTime(1400, t + 3); lp.connect(gain(t, .05, 2.4, .6, .5));
      for (const f of [73.4, 110, 146.8]) for (const det of [-9, 9]) osc("sawtooth", f, lp, t, t + 3.6, det);
      // the blocks clicking into place: a short stony tock each, thick in the middle of it
      for (let k = 0; k < 90; k++) {
        const at = t + .7 + Math.pow(Math.random(), .8) * 2.4, v = .05 + Math.random() * .07;
        const b2 = c.createBufferSource(), f = c.createBiquadFilter(), n = c.createGain(); b2.buffer = noise(c); f.type = "bandpass"; f.frequency.value = 700 + Math.random() * 900; f.Q.value = 2;
        n.gain.setValueAtTime(v, at); n.gain.exponentialRampToValueAtTime(.0001, at + .05); b2.connect(f); f.connect(n); n.connect(d); b2.start(at, Math.random() * .5); b2.stop(at + .07);
        if (k % 3 === 0) sweep(c, d, at, 220 + Math.random() * 80, 120, .08, v * .9);
      }
      // it's whole: a boom and a shimmer
      const S0 = t + 3.1; sweep(c, d, S0, 95, 32, 1.4, .7); hiss(c, d, S0, .9, .3, 3000, 150);
      [587.3, 880, 1174.7, 1760].forEach((f, k) => tone(c, d, f, S0 + .05 + k * .07, .9, "sine", .035));
      const u = t + 2;   // (everything after this waits 2 seconds while your Dawn comes out of her portal)
      // each time she flies past: air rushing by (up as she comes, down as she goes) and a growl
      const pass = (mid, len, v) => {
        const n = c.createBufferSource(), f = c.createBiquadFilter(), g2 = c.createGain(); n.buffer = noise(c); n.loop = true; f.type = "bandpass"; f.Q.value = 1.4;
        f.frequency.setValueAtTime(300, mid - len / 2); f.frequency.exponentialRampToValueAtTime(2600, mid); f.frequency.exponentialRampToValueAtTime(350, mid + len / 2);
        g2.gain.setValueAtTime(.0001, mid - len / 2); g2.gain.exponentialRampToValueAtTime(v, mid); g2.gain.exponentialRampToValueAtTime(.0001, mid + len / 2);
        n.connect(f); f.connect(g2); g2.connect(d); n.start(mid - len / 2); n.stop(mid + len / 2 + .05);
        const gl = c.createBiquadFilter(); gl.type = "lowpass"; gl.frequency.value = 600; gl.connect(gain(mid - .1, Math.min(.5, v * .35), .08, .15, .3));
        const o = osc("sawtooth", 72, gl, mid - .1, mid + .6); o.frequency.setValueAtTime(80, mid - .1); o.frequency.exponentialRampToValueAtTime(52, mid + .55);
        const vib = c.createOscillator(), va = c.createGain(); vib.frequency.value = 28; va.gain.value = 9; vib.connect(va); va.connect(o.frequency); vib.start(mid - .1); vib.stop(mid + .6);
      };
      pass(u + 3.78, 1.0, 1.5); pass(u + 4.95, .9, .9); pass(u + 6.08, .9, 1.2);
      // while she circles: the low D keeps going, with a pulse in her theme's tempo (176) so it rolls right into it
      const hum = gain(u + 3.2, .12, .4, 3.0, .4); for (const f of [36.7, 73.4]) osc("triangle", f, hum, u + 3.2, u + 7.1);
      for (let at = u + 3.42; at < u + 6.9; at += 60 / 176 * 2) { sweep(c, d, at, 110, 52, .35, .32); hiss(c, d, at, .08, .06, 1200, 300); }
      // under the final swoop, a low D swelling and a drum roll speeding up, leading straight into her theme on the landing
      const sw = gain(u + 6.9, .2, 1.4, .02, .25); for (const f of [36.7, 73.4]) osc("sawtooth", f, sw, u + 6.9, u + 8.6, f > 50 ? 6 : -6);
      for (let k = 0, at = u + 7.05, gap = .17; at < u + 8.3; k++, at += gap, gap = Math.max(.045, gap * .86)) {
        const b2 = c.createBufferSource(), f = c.createBiquadFilter(), n = c.createGain(); b2.buffer = noise(c); f.type = "bandpass"; f.frequency.value = 1800; f.Q.value = .8;
        n.gain.setValueAtTime(.12 + k * .012, at); n.gain.exponentialRampToValueAtTime(.0001, at + .07); b2.connect(f); f.connect(n); n.connect(d); b2.start(at, Math.random() * .5); b2.stop(at + .09);
        if (k % 2 === 0) sweep(c, d, at, 140, 70, .12, .12 + k * .01);
      }
      // the final swoop, and her roar as she lands
      pass(u + 7.6, 1.8, 1.1);
      const R = u + 8.35, rl = c.createBiquadFilter(); rl.type = "lowpass"; rl.frequency.setValueAtTime(400, R); rl.frequency.exponentialRampToValueAtTime(1800, R + .35); rl.frequency.exponentialRampToValueAtTime(300, R + 1.5);
      rl.connect(gain(R, .32, .12, .55, .9));
      const vib = c.createOscillator(), va = c.createGain(); vib.frequency.value = 23; va.gain.value = 14; vib.connect(va); vib.start(R); vib.stop(R + 1.7);
      for (const f of [36.7, 55, 73.4]) for (const det of [-14, 14]) { const o = osc("sawtooth", f, rl, R, R + 1.7, det); o.frequency.setValueAtTime(f * 1.15, R); o.frequency.exponentialRampToValueAtTime(f * .85, R + 1.6); va.connect(o.frequency); }
      hiss(c, d, R, 1.2, .22, 2400, 300, "bandpass"); sweep(c, d, R, 90, 30, 1.3, .65); hiss(c, d, R, .5, .3, 4000, 200);
      // after she lands, the tension while the crystals link to her one by one: a low D and a high string note swelling up to the surge
      const tn = gain(u + 9, .16, 3.4, .1, .3); for (const f of [36.7, 73.4]) osc("sawtooth", f, (() => { const f2 = c.createBiquadFilter(); f2.type = "lowpass"; f2.frequency.setValueAtTime(200, u + 9); f2.frequency.exponentialRampToValueAtTime(1400, u + 12.6); f2.connect(tn); return f2; })(), u + 9, u + 12.85, f > 50 ? 8 : -8);
      const hi = gain(u + 9.4, .035, 3, .1, .2); for (const det of [-6, 6]) { const o = osc("sawtooth", 587.3, hi, u + 9.4, u + 12.75, det); o.frequency.setValueAtTime(587.3, u + 9.4); o.frequency.exponentialRampToValueAtTime(880, u + 12.6); }
      return 15;
    },
    // a crystal's beam striking the Ender Dragdawn: a crack, an electric zap, a heavy thump and a ringing note that climbs with each one
    // a Minecraft-style portal: blocks clunking into place, a whoosh as it lights, then its warbling hum; your Dawn whooshes in
    // ("ender-portal", about 2.5s) or pops out ("ender-portal-out", about 2s), and it breaks apart
    // Doomsdawn: a portal of crackling sparks opening, and two Dawn Planets closing in (a deep, swelling drone)
    "doom-portal"(c, d, t) { return window.DoomPortal ? window.DoomPortal.sound(c, d, t) : 0; },   // (the whole portal trip: portal.js)
    "spark-portal"(c, d, t) { for (let q = 0; q < 40; q++) hiss(c, d, t + q * .045 + Math.random() * .02, .03, .2, 2500 + Math.random() * 3000, 600); hiss(c, d, t + .3, 1.6, .3, 400, 3000, "bandpass"); sweep(c, d, t + .2, 120, 480, 1.4, .12, "sawtooth"); return 2; },
    planets(c, d, t) { swell(c, d, t, 44, 58, 4, .25, "sawtooth"); swell(c, d, t + .5, 66, 88, 3.5, .14, "triangle"); hiss(c, d, t, 4, .12, 200, 600, "lowpass"); return 4.5; },
    "ender-portal"(c, d, t) { portalSfx(c, d, t, true); return 2.6; },
    "ender-portal-out"(c, d, t) { portalSfx(c, d, t, false); return 2.1; },
    // DR. EGG DAWN'S ENTRANCE (5.7s): her Egg Mobile's jet roaring in, her aura building with a deep swell, rumble and crackles,
    // a huge boom as your game shatters, then a bright rising chord as her arena opens up
    "egg-summon"(c, d, t) {
      hiss(c, d, t, 1.4, .3, 400, 5000, "bandpass"); sweep(c, d, t, 70, 210, 1.4, .12, "sawtooth"); sweep(c, d, t + 1.35, 120, 45, .4, .5);
      const sw = c.createBiquadFilter(), sg = c.createGain(); sw.type = "lowpass"; sw.frequency.setValueAtTime(150, t + 1.4); sw.frequency.exponentialRampToValueAtTime(2600, t + 3.55);
      sg.gain.setValueAtTime(.0001, t + 1.4); sg.gain.exponentialRampToValueAtTime(.09, t + 3.4); sg.gain.exponentialRampToValueAtTime(.0001, t + 3.7); sw.connect(sg); sg.connect(d);
      for (const f of [82.4, 123.5, 164.8, 196, 246.9]) for (const det of [-8, 8]) { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(f, t + 1.4); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 3.55); o.detune.value = det; o.connect(sw); o.start(t + 1.4); o.stop(t + 3.75); }
      hiss(c, d, t + 1.4, 2.2, .25, 120, 300); for (let k = 0; k < 14; k++) { const at = t + 1.8 + Math.random() * 1.75; hiss(c, d, at, .08, .18, 8000, 2000, "highpass"); sweep(c, d, at, 1600, 300, .1, .05, "sawtooth"); }
      sweep(c, d, t + 3.6, 110, 26, 1.8, .9); hiss(c, d, t + 3.6, 1.4, .45, 6000, 150); for (let k = 0; k < 30; k++) tone(c, d, 1800 + Math.random() * 3500, t + 3.62 + Math.random() * 1.4, .25, "sine", .03);
      [261.6, 329.6, 392, 523.3, 659.3].forEach((f, k) => tone(c, d, f, t + 4.3 + k * .07, 1.3, "triangle", .05));
      return 6;
    },
    "ender-link"(c, d, t) {
      if (t - linkT > 2.5) linkN = 0; linkN++; linkT = t; const up = Math.pow(2, (linkN - 1) * 2 / 12);
      hiss(c, d, t, .3, .45, 9000, 1200, "highpass"); sweep(c, d, t, 1900 * up, 260 * up, .28, .16, "sawtooth");
      sweep(c, d, t, 130, 38, .55, .65); hiss(c, d, t, .4, .2, 1500, 120);
      tone(c, d, 293.7 * up, t + .02, 1.1, "triangle", .13); tone(c, d, 587.3 * up, t + .02, .8, "sine", .06); tone(c, d, 440 * up, t + .05, .9, "sine", .04);
      return 1.2;
    },
    // all the crystals surge into her at once: a boom, a huge D minor chord and a shimmer
    "ender-surge"(c, d, t) {
      sweep(c, d, t, 100, 28, 2, .8); hiss(c, d, t, 1.4, .4, 5000, 150); hiss(c, d, t, .3, .35, 9000, 2000, "highpass");
      for (const f of [73.4, 146.8, 174.6, 220, 293.7]) for (const det of [-1.006, 1, 1.006]) tone(c, d, f * det, t + .02, 2.2, "sawtooth", .05);
      [587.3, 880, 1174.7, 1760, 2349.3].forEach((f, k) => tone(c, d, f, t + .1 + k * .06, 1.4, "sine", .03));
      return 2.4;
    },
    "dn-victory"(c, d, t) {
      const notes = [[293.7, 0], [370, .14], [440, .28], [587.3, .42], [440, .62], [587.3, .76], [740, .9]];
      for (const [f, at] of notes) { tone(c, d, f, t + at, .2, "square", .07); tone(c, d, f / 2, t + at, .2, "triangle", .12); }
      const T2 = t + 1.1, lp = c.createBiquadFilter(), gg = c.createGain(); lp.frequency.value = 2400; lp.connect(gg); gg.connect(d);
      gg.gain.setValueAtTime(.0001, T2); gg.gain.exponentialRampToValueAtTime(.12, T2 + .08); gg.gain.setValueAtTime(.12, T2 + 1.4); gg.gain.exponentialRampToValueAtTime(.0001, T2 + 2.6);
      for (const f of [146.8, 293.7, 370, 440, 587.3, 880]) for (const det of [-6, 6]) { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(T2); o.stop(T2 + 2.7); }
      hit(c, d, "c", T2); [0, .12, .24, .36].forEach(x => hit(c, d, "t", T2 + .9 + x)); hit(c, d, "c", T2 + 1.5);
      return 3.8;
    },
    lose(c, d, t) { sweep(c, d, t, 160, 25, 2.2, .8, "sawtooth"); hiss(c, d, t, 2, .5, 1500, 80);
      [220, 207.7, 196, 185].forEach((f, k) => sweep(c, d, t + k * .35, f, f * .9, .9, .06, "triangle")); return 2.6; },
  };
  function sfx(kind, arg) {
    if (!on || !ctx || ctx.state !== "running" || !SFX[kind]) return;
    const bus = ctx.createGain(), limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -10; limit.ratio.value = 12; limit.attack.value = .003; limit.release.value = .25;
    bus.gain.value = .9; bus.connect(limit); limit.connect(sfxBus);
    const t0 = ctx.currentTime + .02, len = SFX[kind](ctx, bus, t0, arg);
    if (len > 1) duck(t0, len - .5);
    setTimeout(() => limit.disconnect(), (len + 1) * 1000);
  }

  // the song dips while a long sound plays, and comes back up once the LAST of them is over (sounds that overlap can't leave it quiet)
  let duckEnd = 0;
  function duck(t0, len) {
    if (!cur) return;
    duckEnd = Math.max(duckEnd, t0 + len);
    const g = cur.bus.gain; g.cancelScheduledValues(t0); g.setValueAtTime(Math.max(.0001, g.value), t0); g.setTargetAtTime(.3, t0, .08); g.setTargetAtTime(1, duckEnd, .4);
  }
  // a safety check every second: if the browser paused the sound (another app took the speakers, headphones reconnected...)
  // or the song was somehow left quiet, it's put right
  function watch() {
    if (!ctx || !on || document.hidden) return;
    if (ctx.state !== "running" && ctx.state !== "closed") { ctx.resume().then(sync, () => {}); return; }
    sync();
    if (cur && !fading.includes(cur) && ctx.currentTime > duckEnd + 2 && cur.bus.gain.value < .95 && ctx.currentTime - cur.born > 2) {
      const g = cur.bus.gain; g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(Math.max(.0001, g.value), ctx.currentTime); g.linearRampToValueAtTime(1, ctx.currentTime + .8);
    }
  }

  /* ---------- playing live ---------- */
  const AHEAD = 1.5;
  function tick() {
    if (!ctx || ctx.state !== "running") return;
    fading = fading.filter(f => f.until > ctx.currentTime);
    for (const p of cur ? [cur, ...fading] : fading) {
      if (p.t < ctx.currentTime) p.t = ctx.currentTime + .05;   // fell behind
      // (notes are queued 1.5 seconds ahead, so the song keeps going even if the page is busy for a moment, like while you click fast)
      while (p.t < ctx.currentTime + AHEAD && (!p.until || p.t < p.until)) { play(ctx, p.bus, p.s, p.step++, p.t); p.t += p.s.step; }
    }
  }
  function stop() {
    if (cur) {
      const b = cur.bus, now = ctx.currentTime;
      b.gain.cancelScheduledValues(now); b.gain.setValueAtTime(b.gain.value, now);
      if (fade > .5) { b.gain.linearRampToValueAtTime(0, now + fade); cur.until = now + fade; fading.push(cur); }   // long fades: the song keeps playing as it goes quiet
      else b.gain.setTargetAtTime(0, now, fade);
      setTimeout(() => b.disconnect(), fade * 1000 + 1500); cur = null;
    }
    if (file) { file.pause(); file = null; }
  }
  function sync() {                             // plays the song we want, or nothing
    const go = on && ctx?.state === "running" && !document.hidden ? (held !== undefined ? held : want) : null;
    if (go === playing) return;
    stop(); playing = go;
    const s = go && song(go);
    if (!s) return;
    if (s.file) { file = new Audio(s.file); file.loop = true; file.volume = .6 * vol.all * vol.music / .64; file.volume = Math.min(1, file.volume); file.play().catch(() => {}); return; }
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0, ctx.currentTime); bus.gain.linearRampToValueAtTime(1, ctx.currentTime + .4);
    bus.connect(musicBus);
    cur = { s, bus, step: 0, t: ctx.currentTime + .05, born: ctx.currentTime }; duckEnd = 0;
  }
  function unlock() {
    if (!on) return;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC(); master = ctx.createGain(); master.connect(ctx.destination);
      musicBus = ctx.createGain(); sfxBus = ctx.createGain(); musicBus.connect(master); sfxBus.connect(master);
      setGains();
      setInterval(tick, 25); setInterval(watch, 1000);
    }
    if (ctx.state !== "running") ctx.resume().then(sync, () => {});
    sync();
  }
  for (const e of ["pointerdown", "keydown"]) addEventListener(e, unlock, true);
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) { ctx.suspend(); sync(); } else if (on) ctx.resume().then(sync, () => {});
  });

  // .5 was the old overall level, so the default (80%) sounds the same as before
  function setGains() {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(.5 * vol.all / .8, t, .03);
    musicBus.gain.setTargetAtTime(vol.music / .8, t, .03);
    sfxBus.gain.setTargetAtTime(vol.sfx / .8, t, .03);
    if (file) file.volume = Math.min(1, .6 * vol.all * vol.music / .64);
  }

  return {
    get on() { return on; },
    // lets a long sound get its pieces ready ahead of time (the portal trip builds its sound buffers while its alert is up)
    prep(f) { try { if (ctx) f(ctx); } catch (e) {} },
    // volume: "all", "music" or "sfx", from 0 to 1 (kept for next time)
    volume(kind, v) {
      if (v === undefined) return vol[kind];
      vol[kind] = Math.min(1, Math.max(0, Number(v) || 0));
      try { localStorage.setItem(VKEY, JSON.stringify(vol)); } catch { /* private window */ }
      setGains();
      return vol[kind];
    },
    get playing() { return playing; },
    set(name) { want = name; sync(); },
    // plays this song (null: silence) instead of the normal one, fading over "secs", until release()
    // queues the next few seconds of the song now, so it keeps playing if the page is busy for a moment
    ahead(secs) { if (cur && ctx?.state === "running") while (cur.t < ctx.currentTime + secs) { play(ctx, cur.bus, cur.s, cur.step++, cur.t); cur.t += cur.s.step; } },
    hold(name, secs = .5) { held = name; fade = secs > 1.5 ? secs : secs / 3; sync(); fade = .12; },
    release(secs = 1) { held = undefined; fade = secs / 3; sync(); fade = .12; },
    toggle() {
      on = !on;
      try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private window */ }
      if (on) unlock(); else { sync(); ctx?.suspend(); }
      return on;
    },
    powerUp: effect,
    sfx,
    // Renders a sound effect without playing it (used for testing).
    renderSfx(kind, arg) {
      const c = new OfflineAudioContext(1, 44100 * 3.5, 44100), m = c.createGain();
      m.gain.value = .5; m.connect(c.destination); SFX[kind](c, m, .05, arg);
      return c.startRendering();
    },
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
