/* GLOBAL CHAT: one chat for everyone playing, under their leaderboard name.
   It runs on the Pi server (the same one as the leaderboard). The Chat button in the top bar
   slides it open and closed. On big screens it's its own column on the right; on smaller
   screens it slides in over the page from the right.
   You can send text or one of the Dawn GIFs (images/gifs/, listed in GIFS below). Sending your own pictures was taken out. */
"use strict";
(() => {
  const LB = GAME.leaderboard;
  if (!LB?.url || LB.url.includes("YOUR-PI")) return;
  const URL_ = LB.url, $ = id => document.getElementById(id);
  const GIFS = [   // the Dawn GIFs that come with the chat: [file name in images/gifs, label]
    ["dawn-spin", "Dawn Spin"], ["dawn-zoom", "Dramatic Zoom"], ["dawn-party", "Party Dawn"], ["temu-lasers", "Temu Lasers"],
    ["dawnku-power-up", "Power Up"], ["dawn-through-the-ages", "Through the Ages"], ["dawnbob-wobble", "Dawnbob Wobble"],
    ["cps-click", "CPS Click"], ["dawnos-snap", "Dawnos Snap"], ["david-approves", "David Approves"],
  ];
  // GIFs bought in the Store (Shop, David Store and Seasonal) show up in the picker too
  const shopGifs = COSMETICS.list.filter(c => c.kind === "gif");
  const gifName = Object.fromEntries([...GIFS, ...shopGifs.map(c => [c.gif, c.name])]);
  const mine = () => [...GIFS, ...shopGifs.filter(c => Core.s.look.owned.includes(c.id)).map(c => [c.gif, c.name])];
  window.ChatGifs = { mine, name: gifName };   // (for the GIF on your leaderboard profile)
  const col = $("chat"), btn = $("chatBtn"), badge = btn.querySelector(".cbadge");
  // counts you as online. It's kept in this browser, so refreshing (or a second tab) is still you, not one more person
  const tab = (() => {
    const key = "dawn-clicker-online-id", make = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, "0")).join("");
    try { let id = localStorage.getItem(key); if (!/^[0-9a-f]{16}$/.test(id || "")) { id = make(); localStorage.setItem(key, id); } return id; }
    catch { return make(); }
  })();
  const wide = matchMedia("(min-width: 1200px)");
  const openKey = "dawn-clicker-chat-open";
  let open = false, lastId = 0, unread = 0, online = 0, offline = false, problem = "", probTimer = 0, sending = false, timer = 0, first = true;

  /* ---------- the column ---------- */
  const list = h("ol", { class: "cmsgs", "aria-live": "polite" });
  const empty = h("p", { class: "cempty" }, plain("No messages yet. Say hi!"));
  const onlineEl = h("small");
  const head = h("header", { class: "chead" },
    h("div", { class: "ctitle" }, h("h2", null, "Global Chat"), h("small", { class: "conline" }, h("i", { class: "cdot" }), onlineEl)),
    h("button", { class: "cx", type: "button", "aria-label": "Close chat", onclick: () => toggle(false) }, "×"));
  const err = h("p", { class: "cerr", role: "alert", hidden: true });
  const input = h("input", { class: "cin", maxlength: 200, placeholder: "Say something…", "aria-label": "Message", autocomplete: "off" });
  const gifBtn = h("button", { class: "cbtn", type: "button", "aria-label": "Send a Dawn GIF", title: "Dawn GIFs", "aria-expanded": "false" }, "GIF");
  const sendBtn = h("button", { class: "csend", type: "submit", "aria-label": "Send" });
  sendBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 12 20 4l-6 16-2-7z"/></svg>';
  const gifs = h("div", { class: "cgifs", role: "listbox", "aria-label": "Dawn GIFs", hidden: true });
  function fillGifs() {
    const have = mine();
    gifs.replaceChildren(...have.map(([id, label]) => h("button", { type: "button", role: "option", title: label, "aria-label": label, onclick: () => { showGifs(false); send({ gif: id }); } },
      h("img", { src: `images/gifs/${id}.gif`, alt: "", loading: "lazy" }))),
      have.length < GIFS.length + shopGifs.length ? h("p", { class: "cmore" }, plain(Core.s.dawnos.won ? "More GIFs in the Store" : "More GIFs in the Store, after Dawnos")) : "");
  }
  const form = h("form", { class: "cform", onsubmit: e => { e.preventDefault(); const t = input.value.trim(); if (t) send({ text: t }); } }, gifBtn, input, sendBtn);
  const foot = h("div", { class: "cfoot" });
  col.replaceChildren(head, h("div", { class: "cbody" }, list, empty), gifs, err, foot);
  gifBtn.onclick = () => showGifs(gifs.hidden);
  function showGifs(show) { if (show) fillGifs(); gifs.hidden = !show; gifBtn.setAttribute("aria-expanded", show); }

  // your name: the chat uses your leaderboard name, so you pick one here if you don't have one yet
  function drawFoot() {
    if (DawnPlayer.me().name) { if (foot.firstChild !== form) foot.replaceChildren(form); return; }
    // names are only picked and changed in Settings
    foot.replaceChildren(h("div", { class: "cform" }, h("button", { class: "cpick", type: "button", onclick: () => DawnPlayer.settings() }, "Pick a Name in Settings")),
      h("small", { class: "cnote" }, plain("To chat, pick a name in Settings. It's the same as your leaderboard name, so use a nickname.")));
  }

  /* ---------- opening and closing ---------- */
  function toggle(want = !open) {
    open = want;
    try { localStorage.setItem(openKey, open ? "1" : "0"); } catch { /* private window */ }
    btn.setAttribute("aria-expanded", open);
    btn.classList.toggle("on", open);
    document.body.classList.toggle("chatting", open);
    if (open) {
      col.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => col.classList.add("in")));
      unread = 0; drawBadge(); drawFoot();
      window.__dcScrollUntil = performance.now() + 600; list.lastElementChild?.scrollIntoView({ block: "end" });
      if (!wide.matches) setTimeout(() => input.focus({ preventScroll: true }), 300);
    } else {
      col.classList.remove("in"); showGifs(false);
      setTimeout(() => { if (!open) col.hidden = true; }, 380);   // after the slide-out
    }
    restart();
  }
  btn.onclick = () => toggle();
  addEventListener("keydown", e => { if (e.key === "Escape" && open && !wide.matches && !document.querySelector("dialog[open]")) toggle(false); });
  function drawBadge() {
    badge.hidden = !unread || open;
    badge.textContent = unread > 9 ? "9+" : unread;
    btn.setAttribute("aria-label", unread && !open ? `Chat, ${unread} new` : "Chat");
  }

  /* ---------- messages ---------- */
  const ago = t => { const s = Date.now() / 1000 - t; return s < 60 ? "now" : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`; };
  // each player gets a colored circle with their first letter (the same color every time)
  const AV = ["#ffd77a", "#7fe0ff", "#ff9ab8", "#b89bff", "#8ef0b4", "#ffb38a", "#9ab8ff", "#f5a3ff"];
  const avColor = n => { let x = 0; for (const c of n.toLowerCase()) x = (x * 31 + c.charCodeAt(0)) >>> 0; return AV[x % AV.length]; };
  const clock = t => new Date(t * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const dayOf = t => new Date(t * 1000).toDateString();
  const dayName = t => { const d = dayOf(t), now = new Date(); if (d === now.toDateString()) return "TODAY"; now.setDate(now.getDate() - 1); return d === now.toDateString() ? "YESTERDAY" : new Date(t * 1000).toLocaleDateString([], { month: "short", day: "numeric" }).toUpperCase(); };
  let lastDay = "";
  // a player's picture is the Dawn they're clicking right now (the letter of their name until we know which)
  const dawnOf = {};
  function avatar(name, dawn) {
    if (dawn) dawnOf[name.toLowerCase()] = dawn;
    const el = h("span", { class: "cav", "data-name": name.toLowerCase(), style: `background:${avColor(name)}`, "aria-hidden": "true" });
    paintAv(el, name);
    return el;
  }
  function paintAv(el, name) {
    const d = dawnOf[name.toLowerCase()], src = d && DawnPlayer.dawnPic(d);
    if (src) { if (el.dataset.src !== src) { el.dataset.src = src; el.replaceChildren(h("img", { src, alt: "", loading: "lazy" })); el.classList.add("pic"); } }
    else if (!el.firstChild) el.append(document.createTextNode((name.trim()[0] || "?").toUpperCase()));
  }
  // when someone switches Dawns, their picture changes on their older messages too
  function repaint(dawns) {
    const me = (DawnPlayer.me().name || "").toLowerCase();
    if (me) dawns = { ...dawns, [me]: DawnPlayer.myDawn() };
    for (const [n, d] of Object.entries(dawns || {})) { if (!d || dawnOf[n.toLowerCase()] === d) continue; dawnOf[n.toLowerCase()] = d; for (const el of list.querySelectorAll(`.cav[data-name="${CSS.escape(n.toLowerCase())}"]`)) paintAv(el, n); }
  }
  function item(m) {
    const mine = m.name.toLowerCase() === (DawnPlayer.me().name || "").toLowerCase();
    let body;
    if (m.text) body = h("div", { class: "cbub" }, document.createTextNode(m.text));
    else if (m.gif && gifName[m.gif]) body = h("img", { class: "cimg gif", src: `images/gifs/${m.gif}.gif`, alt: gifName[m.gif], loading: "lazy" });
    else if (m.img) body = h("i", { class: "cgone" }, "Picture removed");   // players' own pictures aren't shown any more
    else return null;
    const li = h("li", { class: "cmsg" + (mine ? " mine" : "") },
      avatar(m.name, mine ? DawnPlayer.myDawn() : m.dawn),
      h("div", { class: "cwrap" }, h("div", { class: "cwho" }, h("b", null, document.createTextNode(m.name)), document.createTextNode(" · "), h("time", { "data-t": m.t }, clock(m.t))), body));
    const day = dayOf(m.t);
    if (day !== lastDay) { lastDay = day; return [h("li", { class: "cday" }, dayName(m.t)), li]; }
    return li;
  }
  async function poll() {
    try {
      const r = await fetch(`${URL_}/chat?after=${lastId}&me=${tab}`, { cache: "no-store" });
      if (!r.ok) throw 0;
      const d = await r.json();
      offline = false; online = d.online;
      repaint(d.dawns);
      const near = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
      let added = 0;
      for (const m of d.messages) {
        if (m.id <= lastId) continue;
        lastId = m.id;
        let li = item(m); if (!li) continue;
        if (Array.isArray(li)) { list.append(...li); li = li[1]; } else list.append(li);
        added++;
        if (!first && !open && !li.classList.contains("mine")) unread++;
      }
      while (list.children.length > 150) list.firstChild.remove();
      if (added && (near || first)) requestAnimationFrame(() => { list.scrollTop = list.scrollHeight; });
      first = false;
    } catch { offline = true; }
    empty.hidden = !!list.children.length;
    if (offline && !list.children.length) empty.textContent = "The chat is offline right now.";
    else empty.textContent = "No messages yet. Say hi!";
    onlineEl.textContent = offline ? "Offline" : `${online} Playing Now`;
    col.classList.toggle("off", offline);
    // (message times are clock times now, so they don't need updating)
    drawBadge();
  }
  function restart() { clearTimeout(timer); const loop = async () => { await poll(); timer = setTimeout(loop, open && !document.hidden ? 2000 : 10000); }; timer = setTimeout(loop, 50); }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) restart(); });

  function say(text) {
    problem = text; err.textContent = text; err.hidden = !text;
    clearTimeout(probTimer); if (text) probTimer = setTimeout(() => say(""), 4000);
  }
  async function send(body) {
    if (sending) return;
    const me = DawnPlayer.me();
    if (!me.name) return drawFoot();
    sending = true; sendBtn.setAttribute("aria-disabled", true);
    try {
      const r = await fetch(URL_ + "/chat", { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ token: me.token, ...body }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "That didn't send. Try again.");
      Core.evStat?.("chat");   // (New Dawnyears challenge)
      if (body.text) input.value = "";
      say(""); await poll(); list.scrollTop = list.scrollHeight;
    } catch (e) { say(e.message === "Failed to fetch" ? "The chat is offline right now." : e.message); }
    sending = false; sendBtn.removeAttribute("aria-disabled");
  }

  // pictures are shrunk before sending (up to 640 pixels across), so they're quick to load
  async function sendPicture(f) {
    if (!f.type.startsWith("image/")) return say("That's not a picture.");
    try {
      const bmp = await createImageBitmap(f);
      let size = 640, data = "";
      for (let tries = 0; tries < 3; tries++, size = Math.round(size * .75)) {
        const k = Math.min(1, size / Math.max(bmp.width, bmp.height));
        const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
        data = c.toDataURL("image/webp", .8);
        if (!data.startsWith("data:image/webp")) data = c.toDataURL("image/jpeg", .82);
        if (data.length < 500000) break;
      }
      send({ image: data });
    } catch { say("That picture didn't work."); }
  }
  // tap a picture to see it bigger
  const big = h("dialog", { class: "cbig", "aria-label": "Picture" });
  document.body.append(big);
  big.onclick = () => big.close();
  function zoom(src, alt) { big.replaceChildren(h("img", { src, alt })); big.showModal(); }

  /* ---------- start (once the game itself has started in this tab) ---------- */
  (function ready() {
    if (!window.DawnPlayer) return setTimeout(ready, 150);
    btn.hidden = false;
    let saved = null; try { saved = localStorage.getItem(openKey); } catch { /* private window */ }
    if (saved === "1" || (saved === null && wide.matches)) toggle(true); else restart();
    drawFoot();
  })();
})();
