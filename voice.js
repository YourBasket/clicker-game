/* VOICE CHAT: talk with friends in a room.
   One player makes a room and shares its 5-letter code; friends join with it (up to 6 people).
   The Pi server (the same one as the leaderboard) only passes along the setup messages:
   the sound goes straight between players' browsers (WebRTC), so it never goes through the Pi.
   Your mic is on once you join, with a button to mute yourself. */
"use strict";
(() => {
  const LB = GAME.leaderboard;
  if (!LB?.url || LB.url.includes("YOUR-PI") || !navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) return;
  const URL_ = LB.url, $ = id => document.getElementById(id);
  const ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
  const nameKey = "dawn-clicker-player";
  const savedName = () => { try { return JSON.parse(localStorage.getItem(nameKey))?.name || ""; } catch { return ""; } };

  let room = null;      // { code, id, key, name }
  let mic = null, muted = false, problem = "", busy = false, pollTimer = 0;
  const peers = new Map();   // id -> { name, pc, audio, level }

  async function call(path, body, keep) {
    const r = await fetch(URL_ + path, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(body), keepalive: !!keep });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error || "Voice chat isn't working right now"), { status: r.status });
    return d;
  }
  const sendTo = (to, data) => room && call("/voice/send", { room: room.code, id: room.id, key: room.key, to, data }).catch(() => {});

  /* ---------- the button and the window ---------- */
  const btn = h("button", { class: "small square voicebtn", id: "voiceBtn", type: "button", "aria-haspopup": "dialog", "aria-label": "Voice chat", title: "Voice chat" });
  btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a8 8 0 0 0-8 8v6a3 3 0 0 0 3 3h1v-7H6v-2a6 6 0 0 1 12 0v2h-2v7h1a3 3 0 0 0 3-3v-6a8 8 0 0 0-8-8z"/></svg><i class="vdot" aria-hidden="true"></i>`;
  btn.onclick = () => { draw(); $("voice").showModal(); };
  $("boardBtn").before(btn);
  const box = h("dialog", { id: "voice", class: "voice", "aria-label": "Voice chat" });
  document.body.append(box);
  box.addEventListener("click", e => { if (e.target === box) box.close(); });

  function draw() {
    btn.classList.toggle("live", !!room); btn.classList.toggle("muted", !!room && muted);
    btn.setAttribute("aria-label", room ? `Voice chat: in room ${room.code}${muted ? ", muted" : ""}` : "Voice chat");
    const head = h("div", { class: "vhead" }, h("h2", null, "Voice Chat"), h("button", { class: "x", type: "button", "aria-label": "Close", onclick: () => box.close() }, "×"));
    const err = problem ? h("p", { class: "verr", role: "alert" }, plain(problem)) : null;
    if (!room) {
      const name = h("input", { id: "vname", maxlength: 16, autocomplete: "nickname", placeholder: "Your name", value: savedName() });
      const code = h("input", { id: "vcode", maxlength: 5, autocomplete: "off", placeholder: "CODE", spellcheck: "false" });
      code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); };
      const go = fn => async () => { if (busy) return; busy = true; problem = ""; draw(); try { await fn(name.value.trim(), code.value.trim()); } catch (e) { problem = e.message; leaveQuietly(); } busy = false; draw(); };
      const make = h("button", { class: "main", type: "button", onclick: go(async n => { const r = await call("/voice/make", {}); await join(r.room, n); }) }, busy ? "Connecting…" : "Make a Room");
      const join_ = h("button", { type: "button", onclick: go((n, c) => { if (c.length !== 5) throw new Error("Type the 5-letter room code"); return join(c, n); }) }, "Join");
      code.onkeydown = e => { if (e.key === "Enter") join_.click(); };
      box.replaceChildren(head,
        h("p", null, plain("Talk with friends while you play. Make a room and share its code, or join a friend's room with theirs.")),
        h("label", { class: "vlabel", for: "vname" }, "Your Name"), name,
        h("div", { class: "vrow" }, make),
        h("div", { class: "vor" }, h("span", null, plain("or join a room"))),
        h("div", { class: "vjoin" }, code, join_),
        err || "", h("p", { class: "vnote" }, plain("Your browser will ask to use your microphone.")));
      return;
    }
    const list = h("ul", { class: "vlist" }, h("li", { class: "me" + (muted ? " off" : ""), id: "vme" }, h("i", { class: "vring" }), h("b", null, document.createTextNode(room.name)), h("small", null, plain(muted ? "You (muted)" : "You"))));
    for (const [id, p] of peers) list.append(h("li", { id: "vp-" + id, class: p.ok ? "" : "wait" }, h("i", { class: "vring" }), h("b", null, document.createTextNode(p.name)), h("small", null, plain(p.ok ? "" : "Connecting…"))));
    const copy = h("button", { type: "button", class: "vcopy", onclick: () => navigator.clipboard?.writeText(room.code).then(() => { copy.textContent = "Copied!"; setTimeout(() => copy.textContent = "Copy", 1200); }) }, "Copy");
    box.replaceChildren(head,
      h("div", { class: "vcode" }, h("small", null, "Room Code"), h("b", null, room.code), copy),
      h("p", { class: "vnote" }, plain(peers.size ? `${peers.size + 1} people in this room` : "Share the code so friends can join.")),
      list, err || "",
      h("div", { class: "row" },
        h("button", { type: "button", class: muted ? "main" : "", onclick: () => setMute(!muted) }, muted ? "Unmute" : "Mute"),
        h("button", { type: "button", class: "danger", onclick: () => { leave(); draw(); } }, "Leave Room")));
  }

  /* ---------- joining and leaving ---------- */
  async function join(code, name) {
    if (!name) throw new Error("Type your name first");
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch { throw new Error("Voice chat needs your microphone. Allow it in your browser and try again."); }
    const r = await call("/voice/join", { room: code, name });
    room = { code: r.room, id: r.id, key: r.key, name: r.name };
    muted = false; setMute(false);
    watch(mic, "vme");
    for (const p of r.people) connect(p.id, p.name, true);   // the newcomer calls everyone already there
    clearInterval(pollTimer); pollTimer = setInterval(poll, 1000);
  }
  function leaveQuietly() {
    clearInterval(pollTimer);
    for (const id of [...peers.keys()]) drop(id);
    mic?.getTracks().forEach(t => t.stop()); mic = null;
    room = null;
  }
  function leave() {
    if (room) call("/voice/leave", { room: room.code, id: room.id, key: room.key }, true).catch(() => {});
    leaveQuietly(); problem = "";
  }
  addEventListener("pagehide", leave);
  function setMute(m) {
    muted = m;
    mic?.getAudioTracks().forEach(t => { t.enabled = !m; });
    draw();
  }

  /* ---------- the connections between players ---------- */
  function connect(id, name, calling) {
    if (peers.has(id)) return peers.get(id);
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const audio = new Audio(); audio.autoplay = true;
    const p = { name, pc, audio, ok: false };
    peers.set(id, p);
    mic.getTracks().forEach(t => pc.addTrack(t, mic));
    pc.onicecandidate = e => { if (e.candidate) sendTo(id, { ice: e.candidate.toJSON() }); };
    pc.ontrack = e => { audio.srcObject = e.streams[0]; audio.play().catch(() => {}); watch(e.streams[0], "vp-" + id); };
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === "connected" && !p.ok) { p.ok = true; if (box.open) draw(); }
      if (st === "failed") { problem = `Couldn't connect to ${name}. Their network might block voice chat.`; if (box.open) draw(); }
    };
    if (calling) pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => sendTo(id, { sdp: pc.localDescription.toJSON() }));
    if (box.open) draw();
    return p;
  }
  function drop(id) {
    const p = peers.get(id); if (!p) return;
    p.pc.close(); p.audio.srcObject = null; peers.delete(id);
  }
  async function poll() {
    if (!room) return;
    let d;
    try { d = await call("/voice/poll", { room: room.code, id: room.id, key: room.key }); }
    catch (e) { if (e.status === 410) { leaveQuietly(); problem = "You left the room (lost connection)."; draw(); } return; }
    const here = new Set(d.people.map(p => p.id));
    let changed = false;
    for (const id of [...peers.keys()]) if (!here.has(id)) { drop(id); changed = true; }
    for (const m of d.messages) {
      const who = d.people.find(p => p.id === m.from); if (!who) continue;
      const p = peers.get(m.from) || connect(m.from, who.name, false);
      try {
        if (m.data.sdp) {
          await p.pc.setRemoteDescription(m.data.sdp);
          if (m.data.sdp.type === "offer") { await p.pc.setLocalDescription(await p.pc.createAnswer()); sendTo(m.from, { sdp: p.pc.localDescription.toJSON() }); }
        } else if (m.data.ice) await p.pc.addIceCandidate(m.data.ice);
      } catch { /* a late or duplicate message */ }
      changed = true;
    }
    if (changed && box.open) draw();
  }

  /* ---------- the ring that lights up when someone talks ---------- */
  let ac = null;
  function watch(stream, el) {
    try {
      ac = ac || new AudioContext();
      const an = ac.createAnalyser(); an.fftSize = 256;
      ac.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount);
      const tick = () => {
        if (!room || !stream.active) return;
        an.getByteTimeDomainData(buf);
        let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
        const talking = peak > 12 && !(el === "vme" && muted);
        document.getElementById(el)?.classList.toggle("talk", talking);
        if (el === "vme") btn.classList.toggle("talk", talking);
        setTimeout(tick, 120);
      };
      tick();
    } catch { /* no speaking lights, the sound still works */ }
  }
})();
