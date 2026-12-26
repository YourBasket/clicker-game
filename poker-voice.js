/* Dawn Clicker — voice chat at the AR and mixed poker tables.
   Everyone in the voice chat at a table talks to everyone else, straight from browser to browser (WebRTC).
   The Pi only passes along the messages that set up each connection, and keeps the list of who's in the chat.
   poker.js owns one of these for the table you're at, so it keeps going when you go in and out of AR.
   In AR, ar-poker.js calls spatialize() every frame, so each voice comes from where that player is. */
window.DawnVoice = (() => {
  "use strict";
  // public servers that help two browsers find a way to reach each other
  const ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];

  function create({ call, onChange = () => {} }) {
    let on = false, muted = false, mic = null, ac = null, timer = 0, me = null, busy = false, flushSoon = 0;
    let inVoice = new Map();            // seat -> name, everyone in the chat (from the last check-in)
    const peers = new Map();            // seat -> { pc, name, stream, src, panner, analyser, level, ice: [], since }
    const out = [];                     // messages waiting to go to the Pi
    let spatial = false, micLevel = 0, micAnalyser = null;
    const changed = () => { try { onChange(); } catch (e) { console.warn(e); } };

    async function start() {
      if (on) return;
      if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) throw new Error("Voice chat doesn't work in this browser");
      try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); }
      catch { throw new Error("Allow Dawn Clicker to use your microphone to join voice chat"); }
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      ac.resume?.().catch(() => {});
      micAnalyser = ac.createAnalyser(); micAnalyser.fftSize = 512; ac.createMediaStreamSource(mic).connect(micAnalyser);
      on = true; muted = false;
      tick(); levels(); changed();
    }
    function stop(tellPi = true) {
      if (!on && !mic) return;
      on = false; clearTimeout(timer); clearTimeout(flushSoon);
      for (const s of [...peers.keys()]) drop(s);
      mic?.getTracks().forEach(t => t.stop()); mic = null; micAnalyser = null; inVoice = new Map(); out.length = 0;
      if (tellPi) call("/poker/voice", { leave: true }).catch(() => {});
      changed();
    }
    function setMuted(m) { muted = !!m; mic?.getAudioTracks().forEach(t => { t.enabled = !muted; }); changed(); }

    // ---------- connections ----------
    function send(to, msg) { out.push({ to, msg }); clearTimeout(flushSoon); flushSoon = setTimeout(() => { if (!busy) { clearTimeout(timer); tick(); } }, 60); }
    function drop(s) {
      const p = peers.get(s); if (!p) return;
      try { p.pc.close(); } catch { /* already closed */ }
      try { p.src?.disconnect(); p.panner?.disconnect(); } catch { /* not connected */ }
      if (p.audio) { p.audio.srcObject = null; p.audio.remove(); }
      peers.delete(s);
    }
    function peer(s, name) {
      let p = peers.get(s); if (p) return p;
      const pc = new RTCPeerConnection({ iceServers: ICE });
      p = { pc, name, level: 0, ice: [], since: Date.now() }; peers.set(s, p);
      mic.getTracks().forEach(t => pc.addTrack(t, mic));
      pc.onicecandidate = e => { if (e.candidate) send(s, { t: "ice", d: e.candidate.toJSON() }); };
      pc.ontrack = e => hear(p, e.streams[0] || new MediaStream([e.track]));
      pc.onconnectionstatechange = () => { if (pc.connectionState === "failed" || pc.connectionState === "closed") drop(s); changed(); };
      return p;
    }
    function hear(p, stream) {
      if (p.stream === stream || !ac) return;
      p.stream = stream;
      // (Chrome only sends a call's sound into Web Audio while an audio element is playing it too: a silent one)
      const a = new Audio(); a.srcObject = stream; a.muted = true; a.play().catch(() => {}); p.audio = a;
      p.src = ac.createMediaStreamSource(stream);
      p.panner = ac.createPanner(); p.panner.panningModel = "HRTF"; p.panner.distanceModel = "inverse"; p.panner.refDistance = 0.8; p.panner.rolloffFactor = 0.5;
      p.analyser = ac.createAnalyser(); p.analyser.fftSize = 512;
      p.src.connect(p.analyser); p.src.connect(p.panner).connect(ac.destination);
      if (!spatial) straight(p);
    }
    const setXYZ = (node, pre, x, y, z) => { if (node[pre + "X"]) { node[pre + "X"].value = x; node[pre + "Y"].value = y; node[pre + "Z"].value = z; } };
    function straight(p) { if (p.panner) setXYZ(p.panner, "position", 0, 0, -1); }   // (not in AR: just in front of you, so it sounds normal)
    async function got(from, msg, name) {
      try {
        if (msg.t === "offer") {
          let p = peers.get(from);
          if (p && p.pc.signalingState !== "stable") { drop(from); p = null; }
          if (p && p.pc.remoteDescription) { drop(from); p = null; }   // (they started over)
          p = peer(from, name);
          await p.pc.setRemoteDescription(msg.d);
          for (const c of p.ice.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
          await p.pc.setLocalDescription(await p.pc.createAnswer());
          send(from, { t: "answer", d: p.pc.localDescription.toJSON() });
        } else if (msg.t === "answer") {
          const p = peers.get(from);
          if (p && p.pc.signalingState === "have-local-offer") { await p.pc.setRemoteDescription(msg.d); for (const c of p.ice.splice(0)) await p.pc.addIceCandidate(c).catch(() => {}); }
        } else if (msg.t === "ice") {
          const p = peers.get(from); if (!p) return;
          if (p.pc.remoteDescription) await p.pc.addIceCandidate(msg.d).catch(() => {}); else p.ice.push(msg.d);
        }
      } catch (e) { console.warn("voice", e); drop(from); }
    }
    // checking in with the Pi: who's in the chat, and any messages from them
    async function tick() {
      if (!on || busy) return;
      busy = true;
      try {
        const d = await call("/poker/voice", { join: true, out: out.splice(0, 40) });
        if (!on) { busy = false; return; }
        me = d.me;
        inVoice = new Map((d.voice || []).map(v => [v.seat, v.name]));
        for (const s of [...peers.keys()]) if (!inVoice.has(s)) drop(s);
        for (const m of d.inbox || []) await got(m.from, m.msg, inVoice.get(m.from));
        for (const [s, name] of inVoice) {
          if (s === me) continue;
          const p = peers.get(s);
          // (the lower seat makes the call, so two players never call each other at once; a call that never
          // connected is tried again)
          if (p && p.pc.connectionState !== "connected" && Date.now() - p.since > 15000) drop(s);
          if (!peers.has(s) && me != null && me < s) {
            const np = peer(s, name);
            await np.pc.setLocalDescription(await np.pc.createOffer());
            send(s, { t: "offer", d: np.pc.localDescription.toJSON() });
          }
        }
        changed();
      } catch { /* the Pi can't be reached: try again in a moment */ }
      busy = false;
      if (on) timer = setTimeout(tick, out.length ? 80 : 600);
    }
    // how loud each player is right now (for the green glow on whoever's talking)
    function levels() {
      if (!on) return;
      const level = an => { if (!an) return 0; const b = new Uint8Array(an.fftSize); an.getByteTimeDomainData(b); let sum = 0; for (const v of b) sum += (v - 128) * (v - 128); return Math.sqrt(sum / b.length) / 128; };
      for (const p of peers.values()) p.level = p.level * 0.6 + level(p.analyser) * 0.4;
      micLevel = muted ? 0 : micLevel * 0.6 + level(micAnalyser) * 0.4;
      setTimeout(levels, 90);
    }
    // in AR: where you are and which way you face, and where each player is (world positions, in meters)
    function spatialize(head, fwd, up, posOf) {
      if (!ac) return;
      spatial = true;
      const L = ac.listener;
      if (L.positionX) { setXYZ(L, "position", head.x, head.y, head.z); setXYZ(L, "forward", fwd.x, fwd.y, fwd.z); setXYZ(L, "up", up.x, up.y, up.z); }
      else { L.setPosition?.(head.x, head.y, head.z); L.setOrientation?.(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
      for (const [s, p] of peers) { const q = posOf(s); if (q && p.panner) setXYZ(p.panner, "position", q.x, q.y, q.z); }
    }
    function plain() {
      if (!ac || !spatial) return;
      spatial = false;
      const L = ac.listener;
      if (L.positionX) { setXYZ(L, "position", 0, 0, 0); setXYZ(L, "forward", 0, 0, -1); setXYZ(L, "up", 0, 1, 0); } else { L.setPosition?.(0, 0, 0); L.setOrientation?.(0, 0, -1, 0, 1, 0); }
      for (const p of peers.values()) straight(p);
    }
    const talking = s => s === me ? micLevel > 0.035 : (peers.get(s)?.level || 0) > 0.035;
    return {
      start, stop, setMuted, spatialize, plain, talking,
      on: () => on, muted: () => muted, me: () => me,
      inVoice: () => new Map(inVoice),
      connected: s => peers.get(s)?.pc.connectionState === "connected",
    };
  }
  return { create };
})();
