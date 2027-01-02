/* DAWNBIE SIEGE (the Battle tab, after Dawnos): a 2D, top-down survival mode against waves of Dawnbies.
   Two modes:
   - SOLO: your own siege, from Wave 1, run right here in the browser.
   - LIVE: one ongoing siege on the Pi (zb.py) that anyone can join at any time. The lobby shows what wave it's on.
   Every wave is bigger and the Dawnbies are tougher, and new kinds and abilities show up as the waves go up (runners, brutes,
   spitters, boomers, armor, lunges, rage, healing), with the Dawnbie King every 10 waves.
   - Pick a Dawn (each with her own ability) and a weapon. Weapons level up from playing them (core.js: zbGun): more damage and
     fire rate each level, and perk slots at some levels to fill with perks.
   - A run pays David Dust and Compound D for the waves you survive (in Live: the waves cleared while you were in it), plus
     Battle XP and Weapon XP (core.js: zbResult).
   - Keys: WASD or the arrow keys to move, the mouse to aim, click (or hold) to fire, Space, Q or right-click for your Dawn's
     ability. Phones: the stick moves, it aims and fires by itself, and the ability button. */
"use strict";
const Dawnbies = (() => {
  let host = null, C = null;
  const ZB = () => GAME.battle.zb, fmt = n => C.fmt(n);
  const W = 2000, H = 1300, R = 26, BREAK = 6;
  // the same numbers as zb.py
  const KINDS = {
    walker: { name: "Walker", hp: 40, spd: 70, dmg: 10, r: 20, col: "#7fbf5a" },
    runner: { name: "Runner", hp: 26, spd: 145, dmg: 7, r: 17, col: "#d8f060" },
    brute: { name: "Brute", hp: 190, spd: 52, dmg: 22, r: 30, col: "#4a7a2a" },
    spitter: { name: "Spitter", hp: 50, spd: 62, dmg: 9, r: 19, col: "#50ffc0" },
    boomer: { name: "Boomer", hp: 60, spd: 92, dmg: 30, r: 22, col: "#ff9a3a" },
    king: { name: "Dawnbie King", hp: 3000, spd: 58, dmg: 30, r: 46, col: "#b05aff" },
  };
  const FROM = { walker: 1, runner: 3, brute: 5, spitter: 7, boomer: 9 }, WEIGHT = { walker: 5, runner: 3, brute: 1.2, spitter: 1.5, boomer: 1.2 };
  // what each wave brings that's new (shown when it starts)
  const NEWS = { 3: "Runners: fast and hungry", 5: "Brutes: slow, huge and tough", 7: "Spitters: they spit acid from far away", 9: "Boomers: they explode when they reach you",
    10: "The Dawnbie King is here!", 12: "Some Dawnbies wear armor now", 15: "Runners lunge at you", 18: "Spitters spit three at once", 21: "Hurt Dawnbies get enraged", 25: "Brutes heal themselves" };
  const hpK = w => 1.09 ** (w - 1), spK = w => 1 + Math.min(.45, .018 * (w - 1)), dmK = w => 1 + .05 * (w - 1);
  const waveSize = w => 6 + 3 * w;
  const imgs = {};
  const img = src => { if (!src) return null; if (!imgs[src]) { const i = new Image(); i.src = src; imgs[src] = i; } return imgs[src].complete && imgs[src].naturalWidth ? imgs[src] : null; };
  const ZIMG = "images/v2/dawncraft/dawnbie.jpg";

  // ---------- the lobby (the Battle tab's Dawnbie Siege section) ----------
  let live = null, liveAt = 0, liveBusy = false;
  async function checkLive() {
    if (liveBusy || Date.now() - liveAt < 5000 || !host.online()) return; liveBusy = true;
    try { live = await host.call("/battle/zb/status", {}); } catch { live = null; }
    liveAt = Date.now(); liveBusy = false; host.draw();
  }
  const key = () => JSON.stringify(C.s.battle.zb) + "|" + JSON.stringify(live) + "|" + host.online() + "|" + !!G;
  function pane(body) {
    checkLive();
    const z = C.s.battle.zb, gun = C.zbGun(z.gun), dawn = ZB().dawns.find(d => d.id === z.dawn);
    const pick = (d, g) => { C.zbPick(d, g); host.save(); host.draw(); };
    const statBar = (label, v, most) => h("div", { class: "zbstat" }, h("small", null, label), h("i", null, h("u", { style: `width:${Math.min(100, v / most * 100)}%` })));
    body.replaceChildren(
      h("div", { class: "btlhero zbhero" },
        h("div", { class: "btlhtext" }, h("small", null, "Survival"), h("b", null, "Dawnbie Siege"),
          h("p", null, plain("The Dawnbies are rising, wave after wave, and every wave they come back stronger. Pick your Dawn and your weapon, and see how long you can hold them off."))),
        h("div", { class: "btlhart zbart", "aria-hidden": "true" }, h("img", { src: ZIMG, alt: "" }))),
      h("div", { class: "zbload" }, h("img", { src: dawn.image, alt: "" }), h("div", null, h("small", null, "Your Loadout"), h("b", null, plain(`${dawn.name} · ${gun.name}`)),
        h("span", null, plain(`${fmt(C.zbHp(dawn.id))} Health · ${dawn.ability} · Weapon Level ${gun.level}${gun.perks.length ? ` · ${gun.perks.map(id => ZB().perks.find(x => x.id === id).name).join(", ")}` : ""}`))),
        h("canvas", { class: "zbgunart big", width: 160, height: 70, "data-g": gun.id })),
      h("div", { class: "zbmodes" },
        h("div", { class: "zbmode" }, h("small", null, "Solo"), h("b", null, "Your Own Siege"), h("p", null, plain("Start at Wave 1 and go as far as you can.")),
          h("button", { class: "main casbig btlgo", type: "button", onclick: () => start("solo") }, h("span", null, "Play Solo"))),
        h("div", { class: "zbmode live" }, h("small", null, h("i", { class: "zblive" }), "Live"), h("b", null, live ? (live.wave ? `Wave ${live.wave}` : "Starting Up") : "The Live Siege"),
          h("p", null, plain(!host.online() ? "Live needs the online leaderboard: pick a name in Settings and make sure you're online."
            : !live ? "Checking on the live siege…" : live.players ? `${live.players} ${live.players === 1 ? "Dawn is" : "Dawns are"} holding the line. Join any time!` : "Nobody's in it right now. Start it up!")),
          h("button", { class: "casbig btlgo", type: "button", "aria-disabled": String(!host.online()), onclick: () => host.online() && start("live") }, h("span", null, "Join the Live Siege")))),
      h("h3", { class: "zbstep" }, h("i", null, "1"), "Pick Your Dawn"),
      h("div", { class: "zbdawns" }, ...ZB().dawns.map(d => h("button", { type: "button", class: "zbdawn" + (d.id === z.dawn ? " on" : ""), onclick: () => pick(d.id) },
        h("img", { src: d.image, alt: "" }), h("b", null, d.name), h("span", { class: "zbdlv" }, plain(`Level ${C.zbLv(d.id)} · ${fmt(C.zbHp(d.id))} Health`)), h("span", { class: "zbab" }, d.ability), h("small", null, plain(d.text))))),
      h("h3", { class: "zbstep" }, h("i", null, "2"), "Pick Your Weapon"),
      h("div", { class: "zbguns" }, ...ZB().guns.map(g => { const s = C.zbGun(g.id);
        return h("button", { type: "button", class: "zbgun" + (g.id === z.gun ? " on" : ""), onclick: () => pick(null, g.id), style: `--gc:${g.col}` },
          h("canvas", { class: "zbgunart", width: 120, height: 60, "data-g": g.id }), h("b", null, g.name), h("span", { class: "zblv" }, `Level ${s.level}`),
          h("span", { class: "caslvlbar" }, h("small", null, s.need ? plain(`${fmt(Math.floor(s.into))} / ${fmt(s.need)} Weapon XP`) : "Top Level"), h("i", null, h("u", { style: `width:${s.need ? s.into / s.need * 100 : 100}%` }))),
          statBar("Damage", s.dmgNow * s.shots, 160), statBar("Fire Rate", s.rateNow, 16), h("small", null, plain(g.text))); })),
      h("h3", { class: "zbstep" }, h("i", null, "3"), plain(`${gun.name} Perks`)),
      h("p", { class: "caswnote" }, plain(gun.slots ? `${gun.perks.length} of ${gun.slots} perk slot${gun.slots > 1 ? "s" : ""} filled. Level it up for more slots and perks.` : `Reach Level ${ZB().level.slots[0]} with it to open its first perk slot.`)),
      h("div", { class: "zbperks" }, ...ZB().perks.map(p => { const on = gun.perks.includes(p.id), open = gun.open.includes(p.id), full = gun.perks.length >= gun.slots;
        return h("button", { type: "button", class: "zbperk" + (on ? " on" : "") + (open ? "" : " locked"), "aria-disabled": String(!open || (!on && full)),
          onclick: () => { if (!open || (!on && full)) return; C.zbPerks(gun.id, on ? gun.perks.filter(x => x !== p.id) : [...gun.perks, p.id]); host.save(); host.draw(); } },
          h("b", null, p.name), h("small", null, open ? plain(p.text) : `Level ${p.at}`)); })),
      h("div", { class: "btlpay" }, h("h3", { class: "fsec" }, "Rewards"),
        h("div", { class: "btlpaygrid" },
          h("div", null, h("small", null, "Each Wave Survived"), h("b", null, plain(`${fmt(ZB().dust.wave * C.casUnit())} David Dust`))),
          h("div", null, h("small", null, "Each Wave Survived"), h("b", null, C.cdRate() > 0 ? plain(`${fmt(C.cdRate() * ZB().cd.wave)} Compound D`) : "Compound D")),
          h("div", null, h("small", null, "Best Wave"), h("b", null, z.best ? `Wave ${z.best}` : "—")),
          h("div", null, h("small", null, "Dawnbies Knocked Out"), h("b", null, fmt(z.kills)))),
        h("p", { class: "caswnote" }, plain("Your Dawn's health grows with her level in My Dawns. In the live siege, only the waves cleared while you're in it count. Every run also earns Battle XP and Weapon XP for the weapon you used."))));
    body.querySelectorAll(".zbgunart").forEach(cv => { const c = cv.getContext("2d"); const k = cv.width / 62; c.translate(cv.width / 2 - 29 * k, cv.height / 2); drawGun(c, cv.dataset.g, k); });
  }

  // ---------- a run ----------
  let G = null;   // the run you're in
  const KEYS = { KeyW: "u", ArrowUp: "u", KeyS: "d", ArrowDown: "d", KeyA: "l", ArrowLeft: "l", KeyD: "r", ArrowRight: "r" };
  async function start(mode) {
    if (G || C.fighting) return;
    const z = C.s.battle.zb, dawn = ZB().dawns.find(d => d.id === z.dawn), gun = C.zbGun(z.gun), perks = new Set(gun.perks);
    const hp = C.zbHp(dawn.id);
    G = { mode, dawn, gun, perks, x: W / 2, y: H / 2, hp, maxhp: hp, aim: 0, keys: {}, fire: false, abCd: 0, shotCd: 0, inv: 0,
      bullets: [], parts: [], nums: [], fx: [], drops: [], zs: [], acid: [], booms: [], slams: [], atk: new Map(), hits: [], kills: 0, cleared: 0,
      wave: 0, phase: "break", t: mode === "solo" ? 4 : 0, toSpawn: 0, spawnT: 0, nid: 1, banner: null, shake: 0, t0: performance.now(), over: null, others: [], ab: null, abSent: "", run: "" };
    if (mode === "live") {
      let v; try { v = await host.call("/battle/zb/join", { pic: dawn.image, dawn: dawn.id }); } catch (e) { G = null; return host.say(e.message || "Couldn't join the live siege"); }
      G.run = v.you.run; got(v); G.joinedWave = v.wave;
      G.banner = { big: v.wave ? `Wave ${v.wave}` : "Get Ready", small: v.wave ? "You joined the live siege!" : "The siege is starting", at: performance.now() };
    } else G.run = "solo:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    build(); host.sfx("a-power");
    G.last = performance.now(); G.raf = requestAnimationFrame(frame);
  }
  let el = null, cv = null, g = null, hud = null;
  function build() {
    el = h("div", { class: "btlplay zbplay", role: "dialog", "aria-label": "Dawnbie Siege" });
    cv = h("canvas", { class: "btlcv" }); g = cv.getContext("2d");
    hud = h("div", { class: "zbhud" });
    const abBtn = h("button", { class: "zbabbtn", type: "button", "aria-label": G.dawn.ability, onpointerdown: e => { e.stopPropagation(); ability(); } },
      h("span", { class: "zbabring" }, h("img", { src: G.dawn.image, alt: "" })), h("b", null, G.dawn.ability), h("em"));
    el.append(cv, hud, abBtn, h("button", { class: "btlleave", type: "button", onclick: () => quit() }, "Leave"));
    G.abBtn = abBtn;
    document.body.append(el); document.body.classList.add("battling");
    const fit = () => { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; cv.style.width = innerWidth + "px"; cv.style.height = innerHeight + "px"; g.setTransform(d, 0, 0, d, 0, 0); };
    fit(); G.fit = fit; addEventListener("resize", fit);
    G.kd = e => { if (!G) return; const k = KEYS[e.code]; if (k) { G.keys[k] = true; e.preventDefault(); } if (e.code === "Space" || e.code === "KeyQ") { ability(); e.preventDefault(); } if (e.code === "Escape") quit(); };
    G.ku = e => { if (!G) return; const k = KEYS[e.code]; if (k) G.keys[k] = false; };
    addEventListener("keydown", G.kd); addEventListener("keyup", G.ku);
    cv.addEventListener("pointermove", e => { if (!G) return; if (e.pointerType === "mouse") { G.mx = e.clientX; G.my = e.clientY; } if (G.stick && G.stick.id === e.pointerId) { G.stick.dx = e.clientX - G.stick.x; G.stick.dy = e.clientY - G.stick.y; } });
    cv.addEventListener("pointerdown", e => {
      if (!G) return;
      if (e.pointerType === "mouse") { if (e.button === 2) ability(); else G.fire = true; G.mx = e.clientX; G.my = e.clientY; return; }
      cv.setPointerCapture(e.pointerId); G.touch = true; G.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    });
    const up = e => { if (!G) return; if (e.pointerType === "mouse" && e.button !== 2) G.fire = false; if (G.stick?.id === e.pointerId) G.stick = null; };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("contextmenu", e => e.preventDefault());
  }
  function close() {
    if (!G) return;
    cancelAnimationFrame(G.raf); removeEventListener("resize", G.fit); removeEventListener("keydown", G.kd); removeEventListener("keyup", G.ku);
    el?.remove(); el = null; document.body.classList.remove("battling"); G = null; liveAt = 0; host.draw();
  }
  async function quit() {
    if (!G) return;
    if (!G.over && G.mode === "solo" && G.wave > 1 && !confirm("Leave the siege? Your run ends here.")) return;
    if (G.mode === "live") try { await host.call("/battle/zb/leave", {}); } catch { /* it times you out anyway */ }
    if (G && !G.over) finish();
    close();
  }
  // the run is over: paid once
  function finish() {
    if (!G || G.over) return;
    const waves = G.mode === "solo" ? Math.max(0, G.wave - 1 + (G.phase === "break" && G.wave > 0 ? 1 : 0)) : G.cleared;
    const r = C.zbResult({ id: G.run, wave: waves, kills: G.kills, gun: G.gun.id, secs: (performance.now() - G.t0) / 1000 });
    G.over = { waves, r, at: performance.now() }; host.save(); host.draw();
    host.sfx(waves >= 5 ? "a-level" : "a-die");
    showOver();
  }
  function showOver() {
    const o = G.over, r = o.r;
    const card = h("div", { class: "zbover" },
      h("small", null, G.mode === "live" ? "Knocked Out of the Live Siege" : "The Dawnbies Got You"),
      h("b", null, G.mode === "live" ? `${o.waves} ${o.waves === 1 ? "Wave" : "Waves"} Cleared` : `Wave ${G.wave}`),
      h("div", { class: "zbgrid" },
        h("div", null, h("small", null, "Dawnbies"), h("b", null, fmt(G.kills))),
        h("div", null, h("small", null, "David Dust"), h("b", null, r ? fmt(r.dust + r.levelDust) : "0")),
        h("div", null, h("small", null, "Compound D"), h("b", null, r && r.cd ? fmt(r.cd) : "0")),
        h("div", null, h("small", null, "Battle XP"), h("b", null, r ? `+${fmt(r.xp)}` : "0"))),
      r && r.gunUp ? h("p", { class: "zbup" }, plain(`${G.gun.name} reached Level ${r.gunLevel}!`)) : null,
      h("div", { class: "zbbtns" }, h("button", { class: "main", type: "button", onclick: () => { const m = G.mode; close(); start(m); } }, "Play Again"),
        h("button", { type: "button", onclick: () => close() }, "Back")));
    el.append(card);
  }

  // ---------- Solo: the Dawnbies, run here ----------
  function pickKind(w) { const ks = Object.keys(FROM).filter(k => w >= FROM[k]); let t = Math.random() * ks.reduce((a, k) => a + WEIGHT[k], 0); for (const k of ks) { t -= WEIGHT[k]; if (t <= 0) return k; } return "walker"; }
  function spawn(k) {
    const K = KINDS[k], w = G.wave, side = Math.floor(Math.random() * 4);
    const x = side < 2 ? Math.random() * W : side === 2 ? -40 : W + 40, y = side >= 2 ? Math.random() * H : side === 0 ? -40 : H + 40, hp = K.hp * hpK(w);
    const z = { id: G.nid++, k, x, y, hp, max: hp, spd: K.spd * spK(w), dmg: K.dmg * dmK(w), r: K.r, arm: w >= 12 && k !== "king" && Math.random() < .25, slow: 0, burn: 0, bd: 0, t: Math.random() * 3, lunge: 0, seen: performance.now() };
    G.zs.push(z); return z;
  }
  function soloStep(dt, now) {
    if (G.phase === "break") {
      G.t -= dt;
      if (G.t <= 0) { G.wave++; G.phase = "wave"; G.toSpawn = waveSize(G.wave); G.spawnT = 0; if (G.wave % 10 === 0) spawn("king"); waveStart(G.wave); }
    } else {
      G.spawnT -= dt;
      const gap = Math.max(.22, 1.2 - .03 * G.wave);
      while (G.toSpawn > 0 && G.spawnT <= 0 && G.zs.length < 55) { spawn(pickKind(G.wave)); G.toSpawn--; G.spawnT += gap; }
      if (G.toSpawn <= 0 && !G.zs.length) { G.phase = "break"; G.t = BREAK; G.cleared++; G.banner = { big: `Wave ${G.wave} Cleared!`, small: "Next wave coming…", at: now }; host.sfx("a-bonus"); }
    }
    const w = G.wave;
    for (const z of [...G.zs]) {
      if (z.burn > 0) { z.burn -= dt; hurtZ(z, z.bd * dt, true); if (z.hp <= 0) continue; }
      if (z.k === "brute" && w >= 25) z.hp = Math.min(z.max, z.hp + z.max * .02 * dt);
      const dx = G.x - z.x, dy = G.y - z.y, d = Math.hypot(dx, dy) || 1;
      let spd = z.spd * (z.slow > 0 ? .6 : 1) * (w >= 21 && z.hp < z.max / 2 ? 1.4 : 1);
      z.slow = Math.max(0, z.slow - dt); z.t += dt;
      if (z.k === "runner" && w >= 15) { if (z.lunge > 0) { z.lunge -= dt; spd *= 2.2; } else if (d < 220 && z.t > 3) { z.t = 0; z.lunge = .4; } }
      if (z.k === "spitter") {
        spd = d < 280 ? -spd * .6 : d < 340 ? 0 : spd;
        if (z.t > 2.4 && d < 600) { z.t = 0; for (const a of w >= 18 ? [0, -.22, .22] : [0]) { const ang = Math.atan2(dy, dx) + a; G.acid.push({ id: G.nid++, x: z.x, y: z.y, vx: Math.cos(ang) * 330, vy: Math.sin(ang) * 330, life: 2.2, dmg: z.dmg }); } }
      }
      if (z.k === "boomer" && d < 55) { G.zs.splice(G.zs.indexOf(z), 1); boom(z.x, z.y, 95, z.dmg); continue; }
      if (z.k === "king") {
        if (z.t > 6) { z.t = 0; for (let i = 0; i < 4; i++) { const s = spawn("walker"); s.x = z.x + (Math.random() - .5) * 160; s.y = z.y + (Math.random() - .5) * 160; } }
        if (z.t > 3 && !z.slammed) { z.slammed = true; G.slams.push({ x: G.x, y: G.y, r: 160, dmg: z.dmg * 1.5, at: now, hit: false }); }
        if (z.t < 1) z.slammed = false;
      }
      z.x += dx / d * spd * dt; z.y += dy / d * spd * dt;
    }
    spread(G.zs);
    for (const a of [...G.acid]) { a.x += a.vx * dt; a.y += a.vy * dt; a.life -= dt; if (a.life <= 0) G.acid.splice(G.acid.indexOf(a), 1); }
  }
  function spread(zs) {
    for (let i = 0; i < zs.length; i++) { const a = zs[i]; for (let j = i + 1; j < Math.min(zs.length, i + 12); j++) { const b = zs[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
      if (d > 0 && d < m) { const p = (m - d) / 2 / d; a.x -= dx * p; a.y -= dy * p; b.x += dx * p; b.y += dy * p; } } }
  }
  function waveStart(w) {
    G.banner = { big: `Wave ${w}`, small: NEWS[w] || (w % 10 === 0 ? "The Dawnbie King is back!" : "Here they come!"), at: performance.now(), news: !!NEWS[w] };
    host.sfx(w % 10 === 0 ? "a-boom" : "a-power");
  }
  // a boom (a Boomer going off): hurts you if you're close
  function boom(x, y, r, dmg) {
    G.fx.push({ k: "boom", x, y, r, at: performance.now() }); burst(x, y, 30, "#ff9a3a", 420, .6); host.sfx("a-boom");
    if (Math.hypot(G.x - x, G.y - y) < r + R) hurtMe(dmg);
    if (Math.hypot(G.x - x, G.y - y) < 700) G.shake = 12;
  }

  // ---------- Live: the siege from the Pi ----------
  function got(v) {
    const now = performance.now(), prev = new Map(G.zs.map(z => [z.id, z]));
    G.zs = v.zs.map(([id, k, x, y, hp, max, arm, r, dmg]) => { const o = prev.get(id);
      return o ? Object.assign(o, { tx: x, ty: y, hp: Math.min(o.hp, hp) > hp - 1 ? hp : o.hp, shp: hp, max, arm: !!arm, dmg }) : { id, k, x, y, tx: x, ty: y, hp, shp: hp, max, arm: !!arm, r, dmg, seen: now }; });
    G.acid = v.acid.map(([id, x, y, dmg]) => { const o = G.acid.find(a => a.id === id); return o ? Object.assign(o, { tx: x, ty: y }) : { id, x, y, tx: x, ty: y, dmg }; });
    for (const b of v.booms) { const k = b.x + ":" + b.y; if (!(G.boomSeen ||= new Set()).has(k) && b.ago < 1) { G.boomSeen.add(k); boom(b.x, b.y, b.r, b.dmg); } }
    for (const s of v.slams) { const k = "s" + s.x + ":" + s.y; if (!(G.slamSeen ||= new Set()).has(k) && s.ago < 1) { G.slamSeen.add(k); G.slams.push({ ...s, at: now - s.ago * 1000, hit: false }); } }
    for (const d of v.dead) { if (!(G.deadSeen ||= new Set()).has(d.id)) { G.deadSeen.add(d.id); if (d.ago < 1.5) dieFx(d.x, d.y, d.k, d.me); } }
    if (v.you.kills > G.kills) { const n = v.you.kills - G.kills; G.kills = v.you.kills; if (G.perks.has("vamp")) heal(2 * n); }
    if (v.wave !== G.wave && v.phase === "wave") { G.wave = v.wave; waveStart(v.wave); }
    if (G.cleared !== v.you.cleared) { if (v.you.cleared > G.cleared) { G.banner = { big: `Wave ${v.wave} Cleared!`, small: "Next wave coming…", at: now }; host.sfx("a-bonus"); } G.cleared = v.you.cleared; }
    if (v.phase === "over" && G.phase !== "over") G.banner = { big: "The Siege Fell", small: "Starting over at Wave 1…", at: now };
    G.wave = v.wave; G.phase = v.phase; G.t = v.t; G.left = v.left;
    G.others = v.players.filter(p => p.k !== "me").map(p => { const o = G.others.find(q => q.k === p.k); return o ? Object.assign(o, p, { tx: p.x, ty: p.y, x: o.x, y: o.y }) : { ...p, tx: p.x, ty: p.y }; });
    G.livePlayers = v.players.length;
  }
  async function sync() {
    if (!G || G.busy || G.over) return;
    G.busy = true;
    const hits = G.hits.splice(0, 150), ab = G.abSent; G.abSent = "";
    try {
      const v = await host.call("/battle/zb/sync", { x: Math.round(G.x), y: Math.round(G.y), aim: Math.round(G.aim * 100) / 100, hp: Math.max(0, Math.round(G.hp)), maxhp: G.maxhp,
        down: G.hp <= 0, fire: G.fire || (G.touch && G.autoFire) ? G.gun.id : "", ab, hits: hits.map(h => [h.id, Math.round(h.dmg * 10) / 10, h.slow ? 1 : 0, h.burn ? 1 : 0]) });
      if (G) got(v);
    } catch (e) { if (G && /not in the live siege/i.test(e.message || "")) { G.lost = true; finish(); } }
    if (G) G.busy = false;
  }

  // ---------- you ----------
  function stats() {   // your weapon right now, with its perks
    const p = G.perks, gn = G.gun;
    return { dmg: gn.dmgNow * (p.has("big") ? 1.15 : 1), rate: gn.rateNow, shots: gn.shots + (p.has("multi") ? 1 : 0), spread: gn.spread + (p.has("multi") && gn.shots === 1 ? .12 : 0),
      size: gn.size * (p.has("big") ? 1.45 : 1), speed: gn.speed, life: gn.range ? gn.range : 1.1, pierce: p.has("pierce") ? 1 : 0, bounce: p.has("bounce") ? 1 : 0, boom: gn.boom || 0 };
  }
  function fireGun() {
    const s = stats();
    for (let i = 0; i < s.shots; i++) {
      const a = G.aim + (s.shots > 1 ? (i / (s.shots - 1) - .5) * s.spread * 2 : 0) + (Math.random() - .5) * s.spread * (s.shots > 1 ? .4 : 1);
      G.bullets.push({ x: G.x + Math.cos(G.aim) * 30, y: G.y + Math.sin(G.aim) * 30, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, life: s.life, r: s.size, dmg: s.dmg, pierce: s.pierce, bounce: s.bounce, boom: s.boom, col: G.gun.col, hit: new Set() });
    }
    burst(G.x + Math.cos(G.aim) * 32, G.y + Math.sin(G.aim) * 32, 3, G.gun.col, 160, .15);
  }
  // a hit on a Dawnbie: in Solo it's taken off here; in Live it's sent to the Pi (and shown right away)
  function hitZ(z, dmg, perks = true) {
    const p = G.perks;
    let crit = false;
    if (perks && p.has("crit") && Math.random() < .15) { dmg *= 3; crit = true; }
    const slow = perks && p.has("frost"), burn = perks && p.has("burn");
    shown(z, dmg * (z.arm ? .5 : 1), crit);
    if (G.mode === "live") { G.hits.push({ id: z.id, dmg, slow, burn }); z.hp -= dmg * (z.arm ? .5 : 1); }
    else { if (slow) z.slow = 1.5; if (burn) { z.burn = 3; z.bd = dmg * .3 / 3; } hurtZ(z, dmg); }
    if (perks && p.has("chain") && Math.random() < .2) {
      const n = G.zs.filter(o => o !== z && o.hp > 0 && Math.hypot(o.x - z.x, o.y - z.y) < 180).sort((a, b) => Math.hypot(a.x - z.x, a.y - z.y) - Math.hypot(b.x - z.x, b.y - z.y))[0];
      if (n) { G.fx.push({ k: "arc", x: z.x, y: z.y, x2: n.x, y2: n.y, at: performance.now() }); hitZ(n, dmg * .5, false); }
    }
  }
  function hurtZ(z, dmg, quiet) {   // (Solo) health off a Dawnbie, and knocked out at 0
    z.hp -= dmg * (z.arm ? .5 : 1);
    if (!quiet) z.flash = performance.now();
    if (z.hp <= 0 && G.zs.includes(z)) {
      G.zs.splice(G.zs.indexOf(z), 1); G.kills++;
      dieFx(z.x, z.y, z.k, true);
    }
  }
  function dieFx(x, y, k, mine) {
    burst(x, y, k === "king" ? 60 : 16, KINDS[k]?.col || "#7fbf5a", k === "king" ? 600 : 300, .55); host.sfx(k === "king" ? "a-boom" : "a-catch");
    if (!mine) return;
    if (G.mode === "solo" && G.perks.has("vamp")) heal(2);
    if (G.perks.has("nova")) { G.fx.push({ k: "boom", x, y, r: 70, at: performance.now(), small: true }); for (const o of G.zs) if (o.hp > 0 && Math.hypot(o.x - x, o.y - y) < 70 + o.r) hitZ(o, stats().dmg * .4, false); }
    if (Math.random() < (k === "king" ? 1 : .05)) G.drops.push({ x, y, at: performance.now() });   // (Dawn Brew: heals you)
  }
  function shown(z, dmg, crit) { if (dmg < .5) return; G.nums.push({ x: z.x + (Math.random() - .5) * 16, y: z.y - z.r, t: fmt(Math.round(dmg)), col: crit ? "#ffd34a" : "#fff", big: crit, at: performance.now() }); if (G.nums.length > 60) G.nums.shift(); z.flash = performance.now(); }
  function heal(n) { G.hp = Math.min(G.maxhp, G.hp + n); }
  function hurtMe(dmg) {
    if (G.inv > 0 || G.over || G.hp <= 0) return;
    if (G.dashing > 0) return;
    G.hp -= dmg; G.inv = .35; G.hurt = performance.now(); host.sfx("a-wall");
    G.nums.push({ x: G.x, y: G.y - 30, t: `-${Math.round(dmg)}`, col: "#ff8a9a", at: performance.now() });
    if (G.hp <= 0) { G.hp = 0; burst(G.x, G.y, 40, "#ff5a8a", 500, .8); G.shake = 16; if (G.mode === "live") { G.hits = []; sync().then(() => finish()); } else finish(); }
  }

  // ---------- Dawn abilities ----------
  const abPower = () => 1 + .06 * (G.gun.level - 1);   // (they get stronger with the weapon you bring, not the wave)
  function ability() {
    if (!G || G.over || G.hp <= 0 || G.abCd > 0) return;
    const id = G.dawn.id, now = performance.now(), P = abPower() * (G.mode === "live" ? 1 : 1);
    G.abCd = G.dawn.cd; G.abSent = id;
    if (id === "dawn") { G.dashing = .22; G.dashDir = G.aim; G.dashHit = new Set(); G.dashP = 90 * P * hpK(Math.max(1, G.wave)) ** .85; host.sfx("a-power"); }
    if (id === "kid") { G.fx.push({ k: "ring", x: G.x, y: G.y, r: 230, at: now, col: "#ffb84a" }); G.shake = 10; host.sfx("a-boom");
      for (const z of G.zs) { const d = Math.hypot(z.x - G.x, z.y - G.y); if (d < 230 + z.r) { hitZ(z, 70 * P * hpK(Math.max(1, G.wave)) ** .85, false); const k = (240 - Math.min(230, d)) / d || 1; z.x += (z.x - G.x) * k; z.y += (z.y - G.y) * k; } } }
    if (id === "ku") G.ab = { k: "beam", at: now, wind: .4, dur: .55, ang: G.aim, dps: 420 * P * hpK(Math.max(1, G.wave)) ** .85, col: "#7dd3fc" };
    if (id === "heis") { G.ab = { k: "storm", at: now, n: 14, done: 0, dmg: 80 * P * hpK(Math.max(1, G.wave)) ** .85 }; host.sfx("a-bonus"); }
    if (id === "temu") G.ab = { k: "lasers", at: now, dur: 1.3, ang: G.aim, dps: 300 * P * hpK(Math.max(1, G.wave)) ** .85 };
  }
  function abilityStep(dt, now) {
    if (G.dashing > 0) {
      G.dashing -= dt; const sp = 1250;
      G.x = Math.max(R, Math.min(W - R, G.x + Math.cos(G.dashDir) * sp * dt)); G.y = Math.max(R, Math.min(H - R, G.y + Math.sin(G.dashDir) * sp * dt));
      burst(G.x, G.y, 2, "#ffd34a", 80, .3);
      for (const z of G.zs) if (!G.dashHit.has(z.id) && Math.hypot(z.x - G.x, z.y - G.y) < z.r + R + 14) { G.dashHit.add(z.id); hitZ(z, G.dashP, false); }
    }
    const a = G.ab; if (!a) return;
    const t = (now - a.at) / 1000;
    if (a.k === "beam") {
      if (t > a.wind && t < a.wind + a.dur) { if (!a.fired) { a.fired = true; host.sfx("a-boom"); G.shake = 9; }
        const cx = Math.cos(a.ang), cy = Math.sin(a.ang);
        for (const z of G.zs) { const px = z.x - G.x, py = z.y - G.y, along = px * cx + py * cy, off = Math.abs(px * cy - py * cx); if (along > 0 && along < 1000 && off < 40 + z.r) hitZ(z, a.dps * dt, false); } }
      if (t > a.wind + a.dur) G.ab = null;
    }
    if (a.k === "storm") {
      while (a.done < a.n && t > a.done * .1) { a.done++;
        const near = G.zs.filter(z => Math.hypot(z.x - G.x, z.y - G.y) < 520), z = near[Math.floor(Math.random() * near.length)];
        const x = z ? z.x : G.x + (Math.random() - .5) * 600, y = z ? z.y : G.y + (Math.random() - .5) * 600;
        G.fx.push({ k: "crystal", x, y, at: now + 350 }); setTimeout(() => { if (!G) return; burst(x, y, 10, "#60a5fa", 260, .4); for (const o of G.zs) if (Math.hypot(o.x - x, o.y - y) < 65 + o.r) hitZ(o, a.dmg, false); }, 350); }
      if (a.done >= a.n) G.ab = null;
    }
    if (a.k === "lasers") {
      const ang = a.ang + t / a.dur * Math.PI * 2;
      for (const s of [0, Math.PI]) { const cx = Math.cos(ang + s), cy = Math.sin(ang + s);
        for (const z of G.zs) { const px = z.x - G.x, py = z.y - G.y, along = px * cx + py * cy, off = Math.abs(px * cy - py * cx); if (along > 0 && along < 440 && off < 14 + z.r) hitZ(z, a.dps * dt, false); } }
      if (t > a.dur) G.ab = null;
    }
  }

  // ---------- each frame ----------
  function frame(now) {
    if (!G) return;
    const dt = Math.min(.05, (now - G.last) / 1000); G.last = now;
    if (!G.over) {
      if (G.mode === "solo") soloStep(dt, now);
      else {
        if (now - (G.syncAt || 0) > 100) { G.syncAt = now; sync(); }
        const k = Math.min(1, dt * 10);
        for (const z of G.zs) { z.x += (z.tx - z.x) * k; z.y += (z.ty - z.y) * k; }
        for (const a of G.acid) { a.x += (a.tx - a.x) * k; a.y += (a.ty - a.y) * k; }
        for (const o of G.others) { o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; }
      }
      if (G.hp > 0) me(dt, now);
    }
    draw(now);
    G.raf = requestAnimationFrame(frame);
  }
  function me(dt, now) {
    G.inv = Math.max(0, G.inv - dt); G.abCd = Math.max(0, G.abCd - dt); G.shotCd -= dt;
    let mx = (G.keys.r ? 1 : 0) - (G.keys.l ? 1 : 0), my = (G.keys.d ? 1 : 0) - (G.keys.u ? 1 : 0);
    if (G.stick) { const d = Math.hypot(G.stick.dx, G.stick.dy); if (d > 8) { mx = G.stick.dx / Math.max(50, d); my = G.stick.dy / Math.max(50, d); } }
    const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
    if (!(G.dashing > 0)) { G.x = Math.max(R, Math.min(W - R, G.x + mx * G.dawn.speed * dt)); G.y = Math.max(R, Math.min(H - R, G.y + my * G.dawn.speed * dt)); }
    // aim: the mouse, or (phones) the nearest Dawnbie, firing by itself
    const cam = camera();
    if (G.touch) { const n = G.zs.filter(z => z.hp > 0).sort((a, b) => Math.hypot(a.x - G.x, a.y - G.y) - Math.hypot(b.x - G.x, b.y - G.y))[0];
      G.autoFire = !!n && Math.hypot(n.x - G.x, n.y - G.y) < 650; if (n) G.aim = Math.atan2(n.y - G.y, n.x - G.x); }
    else if (G.mx != null) G.aim = Math.atan2(G.my + cam.y - G.y, G.mx + cam.x - G.x);
    if ((G.fire || ((G.touch) && G.autoFire)) && G.shotCd <= 0) { G.shotCd = 1 / stats().rate; fireGun(); }
    abilityStep(dt, now);
    // your shots
    for (const b of [...G.bullets]) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.x < 0 || b.x > W || b.y < 0 || b.y > H) { if (b.bounce > 0) { b.bounce--; if (b.x < 0 || b.x > W) b.vx *= -1; else b.vy *= -1; b.x = Math.max(0, Math.min(W, b.x)); b.y = Math.max(0, Math.min(H, b.y)); } else b.life = 0; }
      for (const z of G.zs) {
        if (z.hp <= 0 || b.hit.has(z.id) || Math.hypot(z.x - b.x, z.y - b.y) > z.r + b.r) continue;
        b.hit.add(z.id);
        if (b.boom) { G.fx.push({ k: "boom", x: b.x, y: b.y, r: b.boom, at: now, small: true }); host.sfx("a-boom"); for (const o of [...G.zs]) if (o.hp > 0 && Math.hypot(o.x - b.x, o.y - b.y) < b.boom + o.r) hitZ(o, b.dmg); b.life = 0; break; }
        hitZ(z, b.dmg);
        if (b.pierce > 0) b.pierce--; else { b.life = 0; break; }
      }
      if (b.life <= 0) G.bullets.splice(G.bullets.indexOf(b), 1);
    }
    // Dawnbies reaching you, acid, and the King's slam
    for (const z of G.zs) { if (z.hp <= 0 || Math.hypot(z.x - G.x, z.y - G.y) > z.r + R + 4) continue;
      const last = G.atk.get(z.id) || 0; if (now - last > 800) { G.atk.set(z.id, now); hurtMe(z.dmg); } }
    for (const a of [...G.acid]) if (Math.hypot(a.x - G.x, a.y - G.y) < R + 8) { hurtMe(a.dmg); if (G.mode === "solo") G.acid.splice(G.acid.indexOf(a), 1); else a.gone = true; }
    if (G.mode === "live") G.acid = G.acid.filter(a => !a.gone);
    for (const s of G.slams) if (!s.hit && now - s.at > 1000) { s.hit = true; G.fx.push({ k: "ring", x: s.x, y: s.y, r: s.r, at: now, col: "#b05aff" }); G.shake = 12; host.sfx("a-boom"); if (Math.hypot(s.x - G.x, s.y - G.y) < s.r + R) hurtMe(s.dmg); }
    G.slams = G.slams.filter(s => now - s.at < 1600);
    for (const d of [...G.drops]) if (Math.hypot(d.x - G.x, d.y - G.y) < R + 18) { heal(30); burst(d.x, d.y, 14, "#7dffa8", 260, .5); host.sfx("a-catch"); G.drops.splice(G.drops.indexOf(d), 1); }
    G.drops = G.drops.filter(d => now - d.at < 15000);
  }

  // ---------- drawing ----------
  function camera() { const vw = innerWidth, vh = innerHeight; return { x: Math.max(Math.min(0, (W - vw) / 2), Math.min(Math.max(W - vw, (W - vw) / 2), G.x - vw / 2)), y: Math.max(Math.min(0, (H - vh) / 2), Math.min(Math.max(H - vh, (H - vh) / 2), G.y - vh / 2)) }; }
  const burst = (x, y, n, col, speed = 300, life = .5) => { if (!G) return; for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = speed * (.3 + Math.random() * .9); G.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, col }); } if (G.parts.length > 700) G.parts.splice(0, G.parts.length - 700); };
  function draw(now) {
    const vw = innerWidth, vh = innerHeight, cam = camera();
    g.save(); g.fillStyle = "#070b06"; g.fillRect(0, 0, vw, vh);
    if (G.shake > 0) { g.translate((Math.random() - .5) * G.shake, (Math.random() - .5) * G.shake); G.shake *= .88; if (G.shake < .5) G.shake = 0; }
    g.translate(-cam.x, -cam.y);
    // the graveyard: mossy ground, a grid of tiles, some gravestones and fog
    const grd = g.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * .7); grd.addColorStop(0, "#1c2a14"); grd.addColorStop(1, "#0c130a");
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(160,220,120,.035)"; g.lineWidth = 1;
    for (let x = 0; x <= W; x += 100) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y <= H; y += 100) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (const [x, y, r] of MOSS) { const mg = g.createRadialGradient(x, y, 0, x, y, r); mg.addColorStop(0, "rgba(90,140,50,.16)"); mg.addColorStop(1, "rgba(90,140,50,0)"); g.fillStyle = mg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.globalAlpha = .6;
    for (const [x, y, s] of GRAVES) { g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(x, y + 18 * s, 22 * s, 7 * s, 0, 0, 7); g.fill();
      g.fillStyle = "#4b5446"; g.beginPath(); g.moveTo(x - 16 * s, y + 18 * s); g.lineTo(x - 16 * s, y - 8 * s); g.arc(x, y - 8 * s, 16 * s, Math.PI, 0); g.lineTo(x + 16 * s, y + 18 * s); g.fill();
      g.fillStyle = "#3a4236"; g.fillRect(x - 2 * s, y - 14 * s, 4 * s, 18 * s); g.fillRect(x - 8 * s, y - 8 * s, 16 * s, 4 * s); }
    g.globalAlpha = 1;
    g.strokeStyle = "rgba(127,191,90,.55)"; g.lineWidth = 6; g.shadowColor = "#7fbf5a"; g.shadowBlur = 18; g.strokeRect(0, 0, W, H); g.shadowBlur = 0;
    // Dawn Brew drops
    for (const d of G.drops) { const b = Math.sin(now / 200) * 4; g.fillStyle = "rgba(125,255,168,.25)"; g.beginPath(); g.arc(d.x, d.y, 20, 0, 7); g.fill();
      g.fillStyle = "#7dffa8"; g.fillRect(d.x - 7, d.y - 10 + b, 14, 18); g.fillStyle = "#e9fff0"; g.fillRect(d.x - 3, d.y - 16 + b, 6, 6); }
    // the King's slam warning
    for (const s of G.slams) { const p = Math.min(1, (now - s.at) / 1000); if (p >= 1) continue; g.strokeStyle = "rgba(176,90,255,.8)"; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.stroke(); g.setLineDash([]);
      g.fillStyle = `rgba(176,90,255,${.1 + p * .25})`; g.beginPath(); g.arc(s.x, s.y, s.r * p, 0, 7); g.fill(); }
    // acid
    for (const a of G.acid) { g.fillStyle = "rgba(80,255,192,.3)"; g.beginPath(); g.arc(a.x, a.y, 13, 0, 7); g.fill(); g.fillStyle = "#50ffc0"; g.beginPath(); g.arc(a.x, a.y, 7, 0, 7); g.fill(); }
    // Dawnbies
    const zi = img(ZIMG);
    for (const z of G.zs) drawZ(z, zi, now);
    // other Dawns (Live)
    for (const o of G.others) { const d = ZB().dawns.find(q => q.id === o.dawn); drawDawn(o.x, o.y, o.aim, d?.image || o.pic, `${o.name} · ${d?.name || "Dawn"}`, o.hp / (o.maxhp || 100), o.down, o.fire, now, o.ab); }
    // your shots
    for (const b of G.bullets) { g.fillStyle = b.col; g.shadowColor = b.col; g.shadowBlur = 10; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); g.shadowBlur = 0; }
    // you
    if (G.hp > 0) drawDawn(G.x, G.y, G.aim, G.dawn.image, G.dawn.name, G.hp / G.maxhp, false, G.fire || (G.touch && G.autoFire), now, null, true);
    abilityDraw(now);
    // effects
    for (const f of [...G.fx]) { const t = (now - f.at) / 1000;
      if (f.k === "boom") { if (t > .5) { G.fx.splice(G.fx.indexOf(f), 1); continue; } g.fillStyle = `rgba(255,${f.small ? 200 : 140},60,${.5 * (1 - t / .5)})`; g.beginPath(); g.arc(f.x, f.y, f.r * (.4 + t * 1.2), 0, 7); g.fill(); }
      else if (f.k === "ring") { if (t > .5) { G.fx.splice(G.fx.indexOf(f), 1); continue; } g.strokeStyle = f.col; g.globalAlpha = 1 - t / .5; g.lineWidth = 8; g.beginPath(); g.arc(f.x, f.y, f.r * (.3 + t * 1.4), 0, 7); g.stroke(); g.globalAlpha = 1; }
      else if (f.k === "arc") { if (t > .2) { G.fx.splice(G.fx.indexOf(f), 1); continue; } g.strokeStyle = "#fff6a0"; g.lineWidth = 2; g.beginPath(); g.moveTo(f.x, f.y); const n = 5; for (let i = 1; i <= n; i++) g.lineTo(f.x + (f.x2 - f.x) * i / n + (i < n ? (Math.random() - .5) * 20 : 0), f.y + (f.y2 - f.y) * i / n + (i < n ? (Math.random() - .5) * 20 : 0)); g.stroke(); }
      else if (f.k === "crystal") { if (t > 0) { G.fx.splice(G.fx.indexOf(f), 1); continue; } const p = 1 + t / .35; g.fillStyle = "rgba(96,165,250,.25)"; g.beginPath(); g.arc(f.x, f.y, 65, 0, 7); g.fill();
        g.fillStyle = "#93c5fd"; g.beginPath(); const yy = f.y - 300 * (1 - p); g.moveTo(f.x, yy - 26); g.lineTo(f.x + 9, yy); g.lineTo(f.x, yy + 14); g.lineTo(f.x - 9, yy); g.fill(); } }
    for (const p of [...G.parts]) { p.life -= 1 / 60; if (p.life <= 0) { G.parts.splice(G.parts.indexOf(p), 1); continue; } p.x += p.vx / 60; p.y += p.vy / 60; p.vx *= .92; p.vy *= .92; g.globalAlpha = p.life / p.max; g.fillStyle = p.col; g.fillRect(p.x - 2, p.y - 2, 4, 4); }
    g.globalAlpha = 1;
    g.textAlign = "center";
    for (const n of [...G.nums]) { const t = (now - n.at) / 1000; if (t > .8) { G.nums.splice(G.nums.indexOf(n), 1); continue; } g.globalAlpha = 1 - t / .8; g.fillStyle = n.col; g.font = `800 ${n.big ? 20 : 14}px system-ui`; g.fillText(n.t, n.x, n.y - t * 40); }
    g.globalAlpha = 1;
    g.restore();
    // fog at the edges, and red when you're hurt
    const vg = g.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * .35, vw / 2, vh / 2, Math.max(vw, vh) * .75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(10,25,8,.75)");
    g.fillStyle = vg; g.fillRect(0, 0, vw, vh);
    if (G.hurt && now - G.hurt < 300) { g.fillStyle = `rgba(255,40,70,${.25 * (1 - (now - G.hurt) / 300)})`; g.fillRect(0, 0, vw, vh); }
    drawHud(now);
  }
  function drawZ(z, zi, now) {
    const K = KINDS[z.k], r = z.r, wob = Math.sin(now / 180 + z.id) * 2;
    g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(z.x, z.y + r * .9, r * .9, r * .3, 0, 0, 7); g.fill();
    if (z.k === "king" || (G.wave >= 21 && z.hp < z.max / 2)) { g.fillStyle = z.k === "king" ? "rgba(176,90,255,.25)" : "rgba(255,60,60,.22)"; g.beginPath(); g.arc(z.x, z.y, r + 10 + Math.sin(now / 120) * 3, 0, 7); g.fill(); }
    g.save(); g.beginPath(); g.arc(z.x, z.y + wob, r, 0, 7); g.clip();
    if (zi) g.drawImage(zi, z.x - r, z.y + wob - r, r * 2, r * 2); else { g.fillStyle = K.col; g.fillRect(z.x - r, z.y - r, r * 2, r * 2); }
    g.fillStyle = z.flash && now - z.flash < 90 ? "rgba(255,255,255,.55)" : z.k === "boomer" ? `rgba(255,140,40,${.25 + .2 * Math.sin(now / 90)})` : z.slow > 0 ? "rgba(150,210,255,.35)" : "rgba(90,200,60,.18)";
    g.fillRect(z.x - r, z.y - r + wob, r * 2, r * 2); g.restore();
    g.strokeStyle = z.arm ? "#c8d0d8" : K.col; g.lineWidth = z.arm ? 5 : 3; g.beginPath(); g.arc(z.x, z.y + wob, r, 0, 7); g.stroke();
    if (z.k === "king") { g.fillStyle = "#ffd34a"; g.beginPath(); const y = z.y + wob - r - 4; g.moveTo(z.x - 22, y); g.lineTo(z.x - 22, y - 16); g.lineTo(z.x - 11, y - 7); g.lineTo(z.x, y - 20); g.lineTo(z.x + 11, y - 7); g.lineTo(z.x + 22, y - 16); g.lineTo(z.x + 22, y); g.fill(); }
    if (z.burn > 0) burst(z.x + (Math.random() - .5) * r, z.y, 1, "#ff7a2a", 60, .3);
    if (z.hp < z.max) { const w = r * 2; g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(z.x - w / 2, z.y - r - 12, w, 5); g.fillStyle = z.k === "king" ? "#b05aff" : "#ff5a5a"; g.fillRect(z.x - w / 2, z.y - r - 12, w * Math.max(0, z.hp / z.max), 5); }
  }
  function drawDawn(x, y, aim, pic, name, hpPart, down, firing, now, ab, mine) {
    g.save(); if (down) g.globalAlpha = .35;
    g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(x, y + R * .9, R, R * .35, 0, 0, 7); g.fill();
    if (mine) { const gl = g.createRadialGradient(x, y, R * .6, x, y, R * 2.4); gl.addColorStop(0, "rgba(255,211,74,.28)"); gl.addColorStop(1, "rgba(255,211,74,0)"); g.fillStyle = gl; g.beginPath(); g.arc(x, y, R * 2.4, 0, 7); g.fill(); }
    if (mine && G.dashing > 0) { g.fillStyle = "rgba(255,211,74,.35)"; g.beginPath(); g.arc(x, y, R + 12, 0, 7); g.fill(); }
    g.save(); g.translate(x, y); g.rotate(aim); drawGun(g, mine ? G.gun.id : (firing || "blaster"), 1); g.restore();
    const im = img(pic); g.save(); g.beginPath(); g.arc(x, y, R, 0, 7); g.clip(); if (im) g.drawImage(im, x - R, y - R, R * 2, R * 2); else { g.fillStyle = "#e9a0c0"; g.fillRect(x - R, y - R, R * 2, R * 2); } g.restore();
    g.strokeStyle = mine ? (G.inv > 0 && Math.floor(now / 60) % 2 ? "#fff" : "#ffd34a") : "#7dd3fc"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke();
    if (firing && !mine) { const a = aim + (Math.random() - .5) * .1, l = 60 + Math.random() * 200; g.strokeStyle = ZB().guns.find(q => q.id === firing)?.col || "#ffd34a"; g.lineWidth = 2; g.globalAlpha = .6; g.beginPath(); g.moveTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); g.globalAlpha = down ? .35 : 1; }
    if (ab && !mine) { g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 4; g.beginPath(); g.arc(x, y, R + 14 + Math.sin(now / 60) * 4, 0, 7); g.stroke(); }
    if (name) { g.font = "800 12px system-ui"; g.textAlign = "center"; const ty = mine ? y + R + 22 : y - R - 18, tw = g.measureText(name).width + 14;
      g.fillStyle = "rgba(6,10,5,.7)"; g.beginPath(); g.roundRect(x - tw / 2, ty - 12, tw, 17, 8); g.fill(); g.fillStyle = mine ? "#ffd34a" : "#cfe8ff"; g.fillText(name, x, ty); }
    if (!mine) { g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(x - 22, y - R - 11, 44, 5); g.fillStyle = "#7dffa8"; g.fillRect(x - 22, y - R - 11, 44 * Math.max(0, hpPart), 5); }
    g.restore();
  }
  function drawGun(c, k, s) {   // each weapon: a dark body with a glowing Dawn-colored core
    const col = ZB().guns.find(q => q.id === k)?.col || "#ffd34a", rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
    c.save(); c.scale(s, s);
    const body = c.createLinearGradient(0, -10, 0, 10); body.addColorStop(0, "#4a4160"); body.addColorStop(1, "#1e1830"); c.fillStyle = body;
    c.shadowColor = col; c.shadowBlur = 6;
    if (k === "scatter") { rr(10, -7, 30, 14, 4); c.fillStyle = "#15101f"; rr(18, 3, 7, 9, 2); c.fillStyle = col; rr(36, -8, 8, 16, 3); c.fillStyle = "rgba(255,255,255,.35)"; rr(14, -5, 18, 2, 1); }
    else if (k === "rifle") { rr(8, -5, 40, 10, 3); c.fillStyle = "#15101f"; rr(20, 3, 6, 10, 2); rr(10, -9, 14, 4, 2); c.fillStyle = col; rr(44, -3, 8, 6, 2); rr(28, -2, 12, 4, 2); }
    else if (k === "launcher") { rr(6, -9, 34, 18, 7); c.fillStyle = "#15101f"; rr(16, 6, 7, 9, 2); c.fillStyle = col; c.beginPath(); c.arc(42, 0, 9, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.arc(40, -3, 3, 0, 7); c.fill(); }
    else { rr(12, -6, 26, 12, 5); c.fillStyle = "#15101f"; rr(18, 3, 7, 9, 2); c.fillStyle = col; rr(34, -4, 8, 8, 3); c.fillStyle = "rgba(255,255,255,.35)"; rr(16, -4, 14, 2, 1); }
    c.restore();
  }
  function abilityDraw(now) {
    const a = G.ab; if (!a) return; const t = (now - a.at) / 1000;
    if (a.k === "beam") { const cx = Math.cos(a.ang), cy = Math.sin(a.ang);
      if (t < a.wind) { g.fillStyle = `rgba(125,211,252,${.3 + t})`; g.beginPath(); g.arc(G.x + cx * 34, G.y + cy * 34, 8 + t * 40, 0, 7); g.fill(); }
      else { const w = 40 * (1 - Math.max(0, t - a.wind - a.dur + .15) / .15); g.save(); g.translate(G.x, G.y); g.rotate(a.ang);
        const lg = g.createLinearGradient(0, -w, 0, w); lg.addColorStop(0, "rgba(125,211,252,0)"); lg.addColorStop(.5, "#e0f7ff"); lg.addColorStop(1, "rgba(125,211,252,0)");
        g.fillStyle = lg; g.fillRect(20, -w, 1000, w * 2); g.restore(); } }
    if (a.k === "lasers") { const ang = a.ang + t / a.dur * Math.PI * 2; g.strokeStyle = "#ff3b4a"; g.shadowColor = "#ff3b4a"; g.shadowBlur = 16; g.lineWidth = 8;
      for (const s of [0, Math.PI]) { g.beginPath(); g.moveTo(G.x, G.y); g.lineTo(G.x + Math.cos(ang + s) * 440, G.y + Math.sin(ang + s) * 440); g.stroke(); } g.shadowBlur = 0; }
  }
  function drawHud(now) {
    const live = G.mode === "live", left = live ? G.left : G.toSpawn + G.zs.length, total = live ? null : waveSize(G.wave || 1) + (G.wave % 10 === 0 ? 1 : 0);
    const k = [G.wave, G.phase, Math.ceil(G.t), left, G.kills, Math.ceil(G.hp), G.livePlayers].join("|");
    if (k !== G.hudKey) { G.hudKey = k;
      const pct = G.phase === "wave" && total ? (1 - left / total) * 100 : G.phase === "wave" ? 0 : 100;
      hud.replaceChildren(
        h("div", { class: "zbtop" },
          h("div", { class: "zbwave" }, h("small", null, live ? h("span", null, h("i", { class: "zblive" }), "Live") : "Wave"), h("b", null, G.wave ? String(G.wave) : "—")),
          h("div", { class: "zbmid" },
            h("div", { class: "zbrow" }, h("span", null, h("small", null, G.phase === "wave" ? "Dawnbies Left" : G.phase === "over" ? "Siege Fell" : "Next Wave In"), h("b", null, G.phase === "wave" ? fmt(left) : `${Math.max(0, Math.ceil(G.t))}s`)),
              h("span", null, h("small", null, "Knocked Out"), h("b", null, fmt(G.kills))),
              live ? h("span", null, h("small", null, "Dawns Here"), h("b", null, String(G.livePlayers || 1))) : null),
            total ? h("i", { class: "zbprog" }, h("u", { style: `width:${pct}%` })) : null)),
        h("div", { class: "zbme" },
          h("img", { src: G.dawn.image, alt: "" }),
          h("div", null,
            h("b", null, G.dawn.name),
            h("span", { class: "zbgunchip", style: `--gc:${G.gun.col}` }, plain(G.gun.name), h("em", null, `Lv ${G.gun.level}`)),
            h("span", { class: "zbhpbar" + (G.hp / G.maxhp < .3 ? " low" : "") }, h("u", { style: `width:${Math.max(0, G.hp / G.maxhp * 100)}%` }), h("small", null, `${Math.ceil(G.hp)} / ${G.maxhp}`)))));
    }
    const cdp = G.abCd / G.dawn.cd; G.abBtn.classList.toggle("ready", G.abCd <= 0); G.abBtn.style.setProperty("--cd", `${cdp * 360}deg`);
    G.abBtn.querySelector("em").textContent = G.abCd > 0 ? String(Math.ceil(G.abCd)) : G.touch ? "" : "Space";
    if (G.banner) { const t = (now - G.banner.at) / 1000;
      if (t > 2.6) G.banner = null;
      else { const a = Math.min(1, t * 4, (2.6 - t) * 3), vw = innerWidth, by = innerHeight * .3; g.globalAlpha = a; g.textAlign = "center";
        const band = g.createLinearGradient(0, 0, vw, 0); band.addColorStop(0, "rgba(6,12,4,0)"); band.addColorStop(.5, "rgba(6,12,4,.75)"); band.addColorStop(1, "rgba(6,12,4,0)"); g.fillStyle = band; g.fillRect(0, by - 58, vw, 112);
        g.font = "900 46px system-ui"; g.fillStyle = "#e9ffd8"; g.shadowColor = "#7fbf5a"; g.shadowBlur = 20; g.fillText(G.banner.big, vw / 2, innerHeight * .3); g.shadowBlur = 0;
        g.font = `700 ${G.banner.news ? 20 : 17}px system-ui`; g.fillStyle = G.banner.news ? "#ffd34a" : "#cfe8c0"; g.fillText((G.banner.news ? "New: " : "") + G.banner.small, vw / 2, innerHeight * .3 + 36); g.globalAlpha = 1; } }
  }
  const GRAVES = (() => { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: 16 }, () => [80 + r() * (W - 160), 80 + r() * (H - 160), .65 + r() * .4]); })();
  const MOSS = (() => { let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: 22 }, () => [r() * W, r() * H, 90 + r() * 160]); })();

  function init(api) { host = api; C = api.C; }
  return { init, pane, key, start, playing: () => !!G };
})();
