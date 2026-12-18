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
    // Renders a few seconds of a song without playing it (used for testing).
    render(name, seconds) {
      const s = song(name), c = new OfflineAudioContext(1, 44100 * seconds, 44100), m = c.createGain();
      m.gain.value = .5; m.connect(c.destination);
      for (let i = 0, t = 0; t < seconds; i++, t += s.step) play(c, m, s, i, t);
      return c.startRendering();
    },
  };
})();
