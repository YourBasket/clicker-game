/* The game itself. To change names, pictures, colours or prices, edit config.js. */
"use strict";
{
  const $ = id => document.getElementById(id);
  const G = GAME;
  const now = () => Date.now();

  /* ---------- numbers ---------- */
  const UNITS = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];
  function fmt(n) {
    if (!isFinite(n)) return "Infinity";
    if (n < 1000) return n % 1 && n < 100 ? n.toFixed(1) : String(Math.floor(n));
    let u = Math.floor(Math.log10(n) / 3);
    if (u >= UNITS.length) return n.toExponential(2).replace("e+", "e");
    let x = Math.floor(n / 1000 ** u * 100) / 100;
    if (x >= 1000) { x /= 1000; u++; }
    return x.toFixed(x < 10 ? 2 : x < 100 ? 1 : 0) + (UNITS[u] ?? "");
  }
  const pct = n => Math.round(n * 100) + "%";
  function clock(sec) {
    sec = Math.ceil(sec);
    return sec >= 60 ? Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0") : sec + "s";
  }

  /* ---------- saved state ---------- */
  const fresh = () => ({
    points: 0, run: 0, total: 0, clicks: 0, crits: 0, bonuses: 0, restarts: 0,
    stars: 0, starsSpent: 0, levels: {}, power: {}, last: now(),
  });
  const num = v => typeof v === "number" && isFinite(v) && v >= 0 ? v : 0;
  function clean(d) {
    const s = fresh();
    if (!d || typeof d !== "object") return s;
    for (const k in s) if (typeof s[k] === "number") s[k] = num(d[k]);
    for (const k in d.levels || {}) s.levels[k] = Math.floor(num(d.levels[k]));
    for (const p of G.powers) {
      const w = (d.power || {})[p.id];
      if (w) s.power[p.id] = {
        end: Math.min(num(w.end), now() + p.seconds * 1e3),
        ready: Math.min(num(w.ready), now() + p.cooldown * 1e3),
      };
    }
    s.last = s.last ? Math.min(s.last, now()) : now();
    return s;
  }
  let s = fresh();
  try { s = clean(JSON.parse(localStorage.getItem(G.saveKey))); } catch { /* first visit */ }
  function save() {
    try { localStorage.setItem(G.saveKey, JSON.stringify(s)); } catch { /* private window */ }
  }

  /* ---------- what you earn ---------- */
  const lv = id => s.levels[id] || 0;
  const sum = (list, type) => list.reduce((t, u) => t + (u.type === type ? lv(u.id) * u.adds : 0), 0);
  const active = p => (s.power[p.id]?.end || 0) > now();
  let rate = {};
  function calc() {
    let all = 1 + s.stars * G.stars.eachAdds, click = 1, share = 0;
    const each = {};
    for (const p of G.stars.perks) if (p.type === "all") all *= p.adds ** lv(p.id);
    for (const b of G.boosts) if (lv(b.id)) {
      if (b.type === "all") all *= b.amount;
      if (b.type === "click") click *= b.amount;
      if (b.type === "share") share += b.amount;
      if (b.type === "helper") each[b.target] = (each[b.target] || 1) * b.amount;
    }
    const calm = all;                       // without powers, for offline earnings
    for (const p of G.powers) if (active(p)) {
      if (p.type === "all") all *= p.amount;
      if (p.type === "click") click *= p.amount;
    }
    const base = G.helpers.reduce((t, h) => t + lv(h.id) * h.perSecond * (each[h.id] || 1), 0);
    rate = {
      all, each, sec: base * all, calmSec: base * calm,
      click: (1 + G.click.reduce((t, u) => t + lv(u.id) * u.adds, 0)) * click * all + base * all * share,
      critChance: Math.min(1, 0.01 + sum(G.luck, "critChance")),
      critPower: 5 + sum(G.luck, "critPower"),
    };
  }
  function earn(n) { s.points += n; s.run += n; s.total += n; }

  /* ---------- pictures ---------- */
  // Shows the image if there is one, or the fallback if it is empty or can't load.
  function putImage(box, src, fallback, alt = "") {
    box.replaceChildren();
    if (!src) return fallback(box, false);
    const img = new Image();
    img.alt = alt; img.draggable = false;
    img.onerror = () => { box.replaceChildren(); fallback(box, true); };
    img.src = src;
    box.append(img);
  }
  /* ---------- shop ---------- */
  const helperName = id => G.helpers.find(h => h.id === id)?.name || id;
  const TABS = {
    click: { items: G.click, what: u => `+${fmt(u.adds)} per click` },
    helpers: {
      items: G.helpers,
      what: u => `+${fmt(u.perSecond * (rate.each[u.id] || 1) * rate.all)} per second each`,
    },
    boosts: {
      items: G.boosts, once: true,
      what: u => u.type === "click" ? `Clicks earn x${u.amount}`
        : u.type === "all" ? `Everything earns x${u.amount}`
        : u.type === "share" ? `Clicks also earn ${pct(u.amount)} of your per second`
        : `${helperName(u.target)} earns x${u.amount}`,
    },
    luck: {
      items: G.luck,
      what: u => ({
        critChance: () => `+${pct(u.adds)} critical chance (now ${pct(rate.critChance)})`,
        critPower: () => `Critical clicks +x${u.adds} (now x${rate.critPower})`,
        bonusRate: () => `Bonuses appear ${pct(u.adds)} more often`,
        bonusPower: () => `Bonuses are worth ${pct(u.adds)} more`,
      })[u.type](),
    },
    powers: {
      items: G.powers, once: true,
      what: u => (u.type === "auto" ? `${u.amount} free clicks a second`
        : u.type === "click" ? `Clicks x${u.amount}` : `Everything x${u.amount}`) + ` for ${u.seconds}s`,
    },
    stars: {
      items: G.stars.perks, stars: true,
      what: u => u.type === "all" ? `Everything x${u.adds}, forever`
        : u.type === "start" ? `Start each run with ${fmt(startPoints(Math.max(1, lv(u.id) + (lv(u.id) < u.max ? 1 : 0)), u))}`
        : `+${pct(u.adds)} earned while away`,
    },
  };
  const startPoints = (level, u) => level ? u.adds * 10 ** (level - 1) : 0;
  let tab = "click", amount = "1", rows = [];

  const stars = n => n === 1 ? G.stars.name.replace(/s$/, "") : G.stars.name;
  const wallet = t => t.stars ? s.stars - s.starsSpent : s.points;
  const costOf = (u, t, n) => {
    if (t.once) return u.cost;
    const first = u.cost * u.growth ** lv(u.id);
    if (t.stars) {                          // star prices are whole numbers
      let c = 0;
      for (let i = 0; i < n; i++) c += Math.ceil(first * u.growth ** i - 1e-9);
      return c;
    }
    return Math.ceil(first * (u.growth ** n - 1) / (u.growth - 1) - 1e-6);
  };
  const left = (u, t) => t.once ? 1 - lv(u.id) : (u.max ?? Infinity) - lv(u.id);
  function deal(u, t) {                     // how many we'd buy, and the price
    const room = left(u, t);
    if (room <= 0) return { n: 0, cost: 0, done: true };
    let n = 1;
    if (!t.once && !t.stars) {
      if (amount === "10") n = Math.min(10, room);
      if (amount === "max") {
        const first = u.cost * u.growth ** lv(u.id);
        n = Math.floor(Math.log(s.points * (u.growth - 1) / first + 1) / Math.log(u.growth));
        n = Math.max(1, Math.min(n, room));
        while (n > 1 && costOf(u, t, n) > s.points) n--;
      }
    }
    const cost = costOf(u, t, n);
    return { n, cost, ok: cost <= wallet(t) };
  }
  function buy(u, t) {
    const d = deal(u, t);
    if (!d.ok) return;
    if (t.stars) s.starsSpent += d.cost; else s.points -= d.cost;
    s.levels[u.id] = lv(u.id) + d.n;
    calc(); if (t === TABS.powers) buildPowers();
    draw(); save();
  }

  const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const letter = name => box => { box.textContent = name[0]; };
  function buildShop() {
    const t = TABS[tab];
    for (const b of $("tabs").children) b.setAttribute("aria-pressed", b.dataset.t === tab);
    $("tabText").textContent = G.tabs[tab].text;
    $("amounts").hidden = !!(t.once || t.stars);
    const list = $("list");
    list.replaceChildren(); list.scrollTop = 0;
    if (t.stars) {
      const box = document.createElement("div");
      box.className = "restart";
      box.innerHTML = "<strong id='starCount'></strong><p id='starText'></p><button type='button' id='starBtn'></button>";
      list.append(box);
      $("starBtn").onclick = askRestart;
    }
    rows = t.items.map(u => {
      const el = document.createElement("button");
      el.type = "button"; el.className = "item";
      el.innerHTML = "<span class='pic'></span><span><b></b><span class='what'></span></span><span class='price'><span></span><small></small></span>";
      putImage(el.querySelector(".pic"), u.image, letter(u.name));
      el.querySelector("b").textContent = u.name;
      el.onclick = () => buy(u, t);
      list.append(el);
      return { u, el, what: el.querySelector(".what"), price: el.querySelector(".price span"), info: el.querySelector(".price small") };
    });
  }
  function drawShop() {
    const t = TABS[tab];
    for (const r of rows) {
      const d = deal(r.u, t);
      set(r.what, t.what(r.u));
      set(r.price, d.done ? (t.once ? "Owned" : "Maxed") : fmt(d.cost) + (t.stars ? " " + stars(d.cost) : ""));
      set(r.info, t.once ? "" : (d.n > 1 ? `buy ${d.n}, ` : "") + `level ${lv(r.u.id)}` + (r.u.max ? `/${r.u.max}` : ""));
      r.el.classList.toggle("no", !d.ok && !d.done);
      r.el.classList.toggle("done", !!d.done);
      r.el.setAttribute("aria-disabled", !d.ok);
    }
    for (const b of $("tabs").children) {
      const tt = TABS[b.dataset.t];
      const can = tt.items.some(u => left(u, tt) > 0 && costOf(u, tt, 1) <= wallet(tt));
      b.classList.toggle("can", can);
    }
    if (t.stars) {
      const gain = starGain(), name = G.stars.name;
      set($("starCount"), `${fmt(s.stars - s.starsSpent)} ${name} to spend`);
      set($("starText"), `${fmt(s.stars)} earned so far: everything +${pct(s.stars * G.stars.eachAdds)}. ` +
        `Next one at ${fmt((gain + 1) ** 2 * G.stars.needs)} ${G.currency} this run (now ${fmt(s.run)}).`);
      set($("starBtn"), gain ? `Start over for ${fmt(gain)} ${stars(gain)}` : "Not enough yet");
      $("starBtn").setAttribute("aria-disabled", !gain);
    }
  }

  /* ---------- starting over ---------- */
  const starGain = () => Math.floor(Math.sqrt(s.run / G.stars.needs));
  function askRestart() {
    const gain = starGain();
    if (!gain) return;
    ask("Start over?", `You get ${fmt(gain)} ${stars(gain)}. Your ${G.currency} and all other upgrades go back to zero. ${G.tabs.stars.name} upgrades stay.`, "Start over", () => {
      const keep = {};
      for (const p of G.stars.perks) keep[p.id] = lv(p.id);
      s.stars += starGain(); s.restarts++;
      s.levels = keep; s.power = {}; s.run = 0;
      s.points = G.stars.perks.reduce((t, p) => t + (p.type === "start" ? startPoints(lv(p.id), p) : 0), 0);
      hideBonus(); calc(); buildPowers(); draw(); save();
    });
  }

  /* ---------- powers ---------- */
  let powerBtns = [];
  function buildPowers() {
    powerBtns = G.powers.filter(p => lv(p.id)).map(p => {
      const el = document.createElement("button");
      el.type = "button";
      el.append(p.name, document.createElement("small"));
      el.onclick = () => {
        if ((s.power[p.id]?.ready || 0) > now()) return;
        s.power[p.id] = { end: now() + p.seconds * 1e3, ready: now() + Math.max(p.seconds, p.cooldown) * 1e3 };
        calc(); draw(); save();
      };
      return { p, el };
    });
    $("powers").replaceChildren(...powerBtns.map(b => b.el));
  }
  function drawPowers() {
    for (const { p, el } of powerBtns) {
      const w = s.power[p.id] || { end: 0, ready: 0 }, on = w.end > now(), wait = !on && w.ready > now();
      el.className = on ? "on" : wait ? "wait" : "";
      el.setAttribute("aria-disabled", on || wait);
      set(el.lastChild, on ? clock((w.end - now()) / 1e3) + " left" : wait ? "ready in " + clock((w.ready - now()) / 1e3) : "ready");
    }
  }

  /* ---------- clicking ---------- */
  function pop(text, x, y, crit) {
    const pad = $("pad");
    if (pad.querySelectorAll(".pop").length > 25) pad.querySelector(".pop").remove();
    const el = document.createElement("span");
    el.className = "pop" + (crit ? " crit" : "");
    el.textContent = text; el.style.left = x + "px"; el.style.top = y + "px";
    el.setAttribute("aria-hidden", "true");
    pad.append(el);
    setTimeout(() => el.remove(), 800);
  }
  function click(e) {
    const crit = Math.random() < rate.critChance;
    const n = rate.click * (crit ? rate.critPower : 1);
    earn(n); s.clicks++; if (crit) s.crits++;
    const box = $("pad").getBoundingClientRect();
    // e.detail is 0 for keyboard clicks; those and free clicks pop near the middle
    const real = e && e.detail;
    pop("+" + fmt(n),
      real ? e.clientX - box.left : box.width / 2 + (Math.random() - .5) * 160,
      real ? e.clientY - box.top - 20 : box.height / 2 + (Math.random() - .5) * 120, crit);
  }
  $("clicker").onclick = e => { click(e); draw(); };
  // Holding Enter would click non-stop, so only the first press counts.
  $("clicker").onkeydown = e => { if (e.repeat) e.preventDefault(); };

  /* ---------- surprise bonus ---------- */
  const bonusWait = () => (60 + Math.random() * 60) / (1 + sum(G.luck, "bonusRate"));
  let bonusIn = 30, bonusLeft = 0;
  function hideBonus() { $("bonus").hidden = true; bonusLeft = 0; bonusIn = bonusWait(); }
  function showBonus() {
    const b = $("bonus");
    b.style.left = 15 + Math.random() * 70 + "%";
    b.style.top = (Math.random() < .5 ? 16 : 84) + "%";
    b.hidden = false; bonusLeft = 12;
  }
  $("bonus").onclick = () => {
    const n = (rate.sec * 60 + rate.click * 20) * (1 + sum(G.luck, "bonusPower"));
    earn(n); s.bonuses++;
    toast(`Bonus! +${fmt(n)} ${G.currency}`);
    hideBonus(); draw(); save();
  };

  /* ---------- messages ---------- */
  let toastT;
  function toast(text) {
    $("toast").textContent = text; $("toast").classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => $("toast").classList.remove("show"), 3500);
  }
  function ask(title, text, yes, then) {
    $("askTitle").textContent = title; $("askText").textContent = text; $("askYes").textContent = yes;
    $("askYes").onclick = () => { $("ask").close(); then(); };
    $("ask").showModal();
  }
  for (const b of document.querySelectorAll("[data-close]")) b.onclick = () => b.closest("dialog").close();

  /* ---------- menu ---------- */
  $("menuBtn").onclick = () => {
    const data = [["All-time " + G.currency, fmt(s.total)], ["Clicks", fmt(s.clicks)], ["Critical clicks", fmt(s.crits)],
      ["Bonuses caught", fmt(s.bonuses)], ["Times started over", fmt(s.restarts)]];
    $("stats").replaceChildren(...data.map(([k, v]) => {
      const d = document.createElement("div"), a = document.createElement("dt"), b = document.createElement("dd");
      a.textContent = k; b.textContent = v; d.append(a, b); return d;
    }));
    s.last = now();
    $("saveText").value = btoa(JSON.stringify(s));
    $("menu").showModal();
  };
  $("copySave").onclick = async () => {
    // The clipboard needs https or localhost, so fall back to selecting the text.
    try { await navigator.clipboard.writeText($("saveText").value); toast("Copied"); }
    catch { $("saveText").select(); toast("Selected: now press Ctrl+C"); }
    $("menu").close();
  };
  function restart(next) {
    s = next; hideBonus(); calc(); buildShop(); buildPowers(); draw(); save();
  }
  $("loadSave").onclick = () => {
    let d;
    try { d = JSON.parse(atob($("saveText").value.trim())); } catch { /* handled below */ }
    $("menu").close();
    if (!d || typeof d.points !== "number") return toast("That save code doesn't work");
    ask("Load this save?", "It replaces your progress in this browser.", "Load it", () => { restart(clean(d)); toast("Save loaded"); });
  };
  $("reset").onclick = () => {
    $("menu").close();
    ask("Erase all progress?", `Everything goes back to zero, ${G.stars.name} too. You can't undo this.`, "Erase it", () => restart(fresh()));
  };

  /* ---------- drawing and time ---------- */
  function draw() {
    set($("points"), fmt(Math.floor(s.points)));
    set($("perClick"), fmt(rate.click) + " per click");
    set($("perSec"), fmt(rate.sec) + " per second");
    drawShop(); drawPowers();
  }
  function away(sec) {
    const r = Math.min(1, G.offline.rate + sum(G.stars.perks, "offline"));
    const n = rate.calmSec * Math.min(sec, G.offline.maxHours * 3600) * r;
    if (n > 0) earn(n);
    if (n >= 1 && sec > 60) { toast(`Welcome back! You earned ${fmt(n)} ${G.currency}`); }
  }
  let before = now(), autoLeft = 0, sinceSave = 0;
  function tick() {
    const t = now(), dt = Math.max(0, (t - before) / 1e3);
    before = t; s.last = t;
    calc();
    if (dt > 300) away(dt);                 // the computer was asleep
    else {
      earn(rate.sec * dt);
      const auto = G.powers.find(p => p.type === "auto" && active(p));
      if (auto) {
        autoLeft += auto.amount * Math.min(dt, 1);
        while (autoLeft >= 1) { click(); autoLeft--; }
      }
      if (bonusLeft > 0) { bonusLeft -= dt; if (bonusLeft <= 0) hideBonus(); }
      else if (!document.hidden) { bonusIn -= dt; if (bonusIn <= 0) showBonus(); }
    }
    sinceSave += dt;
    if (sinceSave > 10) { sinceSave = 0; save(); }
    draw();
  }
  addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });

  /* ---------- start ---------- */
  for (const k in G.colors) document.documentElement.style.setProperty("--" + k, G.colors[k]);
  document.title = G.title; $("title").textContent = G.title; $("currency").textContent = G.currency;
  if (G.images.background) document.querySelector(".stage").style.backgroundImage = `url("${new URL(G.images.background, document.baseURI).href}")`;
  const big = $("clicker");
  big.setAttribute("aria-label", "Click to earn " + G.currency);
  big.classList.toggle("cutout", !!G.images.clicker && G.pictureFit === "contain");
  putImage(big, G.images.clicker, (box, broken) => {
    box.classList.remove("cutout");
    box.innerHTML = `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="8" width="38" height="32" rx="4"/><circle cx="16" cy="19" r="4"/><path d="m6 36 12-11 8 7 7-7 9 9"/></svg><span></span>`;
    box.lastChild.textContent = broken ? "Can't find " + G.images.clicker : "Your picture here";
  });
  $("bonus").setAttribute("aria-label", "Catch the bonus");
  putImage($("bonus"), G.images.bonus, box => { box.textContent = "Dawn"; });

  for (const k in TABS) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.t = k; b.textContent = G.tabs[k].name;
    b.onclick = () => { tab = k; buildShop(); draw(); };
    $("tabs").append(b);
  }
  for (const b of $("amounts").children) {
    b.setAttribute("aria-pressed", b.dataset.n === amount);
    b.onclick = () => {
      amount = b.dataset.n;
      for (const o of $("amounts").children) o.setAttribute("aria-pressed", o === b);
      draw();
    };
  }
  calc(); buildShop(); buildPowers(); draw();
  if (s.total) away((now() - s.last) / 1e3);
  setInterval(tick, 100);
}
