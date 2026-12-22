/* GLOBAL CHAT: one chat for everyone playing, under their leaderboard name.
   It runs on the Pi server (the same one as the leaderboard). The Chat button in the top bar
   slides it open and closed. On big screens it's its own column on the right; on smaller
   screens it slides in over the page from the right.
   You can send text, a picture, or one of the Dawn GIFs (images/gifs/, listed in GIFS below). */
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
  const head = h("header", { class: "chead" }, h("i", { class: "cdot" }), h("b", null, "Global Chat"), onlineEl,
    h("button", { class: "cx", type: "button", "aria-label": "Close chat", onclick: () => toggle(false) }, "×"));
  const err = h("p", { class: "cerr", role: "alert", hidden: true });
  const input = h("input", { class: "cin", maxlength: 200, placeholder: "Say something…", "aria-label": "Message", autocomplete: "off" });
  const gifBtn = h("button", { class: "cbtn", type: "button", "aria-label": "Send a Dawn GIF", title: "Dawn GIFs", "aria-expanded": "false" }, "GIF");
  const picBtn = h("button", { class: "cbtn", type: "button", "aria-label": "Send a picture", title: "Send a picture" });
  picBtn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1 2v8.6l4-4 3 3 3.5-3.5L19 14.6V7zm4.5 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z"/></svg>`;
  const file = h("input", { type: "file", accept: "image/*", hidden: true });
  const sendBtn = h("button", { class: "csend", type: "submit" }, "Send");
  const gifs = h("div", { class: "cgifs", role: "listbox", "aria-label": "Dawn GIFs", hidden: true });
  function fillGifs() {
    const have = mine();
    gifs.replaceChildren(...have.map(([id, label]) => h("button", { type: "button", role: "option", title: label, "aria-label": label, onclick: () => { showGifs(false); send({ gif: id }); } },
      h("img", { src: `images/gifs/${id}.gif`, alt: "", loading: "lazy" }))),
      have.length < GIFS.length + shopGifs.length ? h("p", { class: "cmore" }, plain(Core.s.dawnos.won ? "More GIFs in the Store" : "More GIFs in the Store, after Dawnos")) : "");
  }
  const form = h("form", { class: "cform", onsubmit: e => { e.preventDefault(); const t = input.value.trim(); if (t) send({ text: t }); } }, gifBtn, picBtn, input, sendBtn, file);
  const foot = h("div", { class: "cfoot" });
  col.replaceChildren(head, h("div", { class: "cbody" }, list, empty), gifs, err, foot);
  gifBtn.onclick = () => showGifs(gifs.hidden);
  picBtn.onclick = () => file.click();
  file.onchange = () => { const f = file.files[0]; file.value = ""; if (f) sendPicture(f); };
  function showGifs(show) { if (show) fillGifs(); gifs.hidden = !show; gifBtn.setAttribute("aria-expanded", show); }

  // your name: the chat uses your leaderboard name, so you pick one here if you don't have one yet
  function drawFoot() {
    if (DawnPlayer.me().name) { if (foot.firstChild !== form) foot.replaceChildren(form); return; }
    const name = h("input", { class: "cin", maxlength: 16, placeholder: "Pick a nickname", "aria-label": "Your name", autocomplete: "nickname" });
    const go = h("button", { class: "csend", type: "submit" }, "Join");
    foot.replaceChildren(h("form", { class: "cform", onsubmit: async e => {
      e.preventDefault(); if (!name.value.trim()) return;
      go.setAttribute("aria-disabled", true);
      const d = await DawnPlayer.join(name.value.trim());
      if (d.ok) drawFoot(); else { say(d.error || "That didn't work. Try again."); go.removeAttribute("aria-disabled"); }
    } }, name, go), h("small", { class: "cnote" }, plain("To chat, pick a name. It's the same as your leaderboard name, so use a nickname.")));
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
      list.lastElementChild?.scrollIntoView({ block: "end" });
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
  function item(m) {
    const mine = m.name.toLowerCase() === (DawnPlayer.me().name || "").toLowerCase();
    const li = h("li", { class: mine ? "mine" : null });
    li.append(h("time", { "data-t": m.t }, ago(m.t)), h("b", null, document.createTextNode(m.name)));
    if (m.text) li.append(h("span", null, document.createTextNode(m.text)));
    else if (m.gif && gifName[m.gif]) li.append(h("img", { class: "cimg gif", src: `images/gifs/${m.gif}.gif`, alt: gifName[m.gif], loading: "lazy" }));
    else if (m.img) { const im = h("img", { class: "cimg", src: URL_ + m.img, alt: `Picture from ${m.name}`, loading: "lazy" }); im.onclick = () => zoom(im.src, im.alt); li.append(im); }
    else return null;
    return li;
  }
  async function poll() {
    try {
      const r = await fetch(`${URL_}/chat?after=${lastId}&me=${tab}`, { cache: "no-store" });
      if (!r.ok) throw 0;
      const d = await r.json();
      offline = false; online = d.online;
      const near = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
      let added = 0;
      for (const m of d.messages) {
        if (m.id <= lastId) continue;
        lastId = m.id;
        const li = item(m); if (!li) continue;
        list.append(li); added++;
        if (!first && !open && !li.classList.contains("mine")) unread++;
      }
      while (list.children.length > 150) list.firstChild.remove();
      if (added && (near || first)) requestAnimationFrame(() => { list.scrollTop = list.scrollHeight; });
      first = false;
    } catch { offline = true; }
    empty.hidden = !!list.children.length;
    if (offline && !list.children.length) empty.textContent = "The chat is offline right now.";
    else empty.textContent = "No messages yet. Say hi!";
    onlineEl.textContent = offline ? "offline" : `${online} online`;
    col.classList.toggle("off", offline);
    for (const t of list.querySelectorAll("time")) t.textContent = ago(+t.dataset.t);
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
