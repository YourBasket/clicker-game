/* =====================================================================
   THE ENDER DAWN DRAGON: the boss at the end of Dawncraft (Verse 2, stage 1).
   You fight her in The End:
   - MOVE with your mouse (or A/D, or the arrow keys). JUMP with Space.
   - CLICK to shoot an arrow where you click. Arrows break the End Crystals on the pillars:
     every crystal still standing heals her, so break them first.
   - She circles the island, spits fireballs that leave dragon's breath on the ground, and dives at you:
     a red marker shows where she'll land, so get out of the way.
   - Now and then she PERCHES on the portal in the middle. Get under her and click her to strike with your
     sword (it hits much harder than arrows). Her breath sweeps one side while she's perched: stay on the other side, or right under her.
   - ENDERDAWNS show up. Don't keep your cursor on one, or it gets angry and comes for you. Click an angry one
     a few times (up close) to get rid of it; it drops an orb that heals you.
   - Press E (or the apple button) to eat a Glawn Apple and heal.
   Below half her health she gets angry: faster, more fireballs, shorter perches.
   Dragon.fight({ dragon, dawn, stats, sound, eatApple, fmt }) gives back a promise: true if you won.
   ===================================================================== */
const Dragon = (() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const img = src => Object.assign(new Image(), { src, draggable: false });

  function fight({ dragon: DR, dawn, stats, sound = () => {}, eatApple = () => false, fmt = n => Math.round(n), themeIn = () => {} }) {
    return new Promise(finish => {
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const root = el("div", "drfight"); root.setAttribute("role", "dialog"); root.setAttribute("aria-label", `Fight the ${DR.name}`);
      const cv = el("canvas", "drcanvas"); let g = cv.getContext("2d");
      root.append(cv);
      document.body.append(root);
      const dragonPic = img(DR.image), mePic = img(dawn.image), enderPic = img("images/v2/dawncraft/ender-dawn.jpg");
      const swordPic = img(Pix.item("sword", stats.sword?.tier || "wood")), applePic = img(Pix.item("apple"));
      let W = 0, H = 0, GY = 0, dpr = 1;
      function size() {
        dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; GY = Math.round(H * .8);
        cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = true;
        layout();
      }

      /* ---------- the textures: end stone and obsidian ---------- */
      const pattern = (cols, seed) => {
        const c = el("canvas"); c.width = c.height = 16; const x = c.getContext("2d");
        let s = seed; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
        for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { x.fillStyle = cols[Math.floor(r() * cols.length)]; x.fillRect(i, j, 1, 1); }
        const big = el("canvas"); big.width = big.height = 48; const bx = big.getContext("2d"); bx.imageSmoothingEnabled = false; bx.drawImage(c, 0, 0, 48, 48);
        return g.createPattern(big, "repeat");
      };
      const endStone = pattern(["#dcd8a0", "#e8e4b0", "#cfca8c", "#d8d49a", "#c4be80"], 5);
      const obsidian = pattern(["#140c1e", "#1c1028", "#0e0816", "#2a1a3c", "#180e24"], 9);
      const stars = Array.from({ length: 140 }, () => [Math.random(), Math.random() * .75, Math.random() * 1.6 + .3, Math.random() * 6]);

      /* ---------- the fight's state ---------- */
      const MAXHP = stats.hearts * 2;   // in half hearts
      const me = { x: 0, y: 0, vy: 0, hp: MAXHP, inv: 0, eat: 0, shot: 0, swing: 0, face: 1, apples: stats.apples, hurt: 0 };
      const D = { x: 0, y: 0, hp: DR.hp, mode: "circle", t: 0, a: 0, flash: 0, fire: 2.5, dive: 7, perch: 20, timer: 0, tx: 0, ty: 0, side: 1, breath: 0, warn: 0, dead: 0, sx: 0, sy: 0 };
      let pillars = [], crystals = [], arrows = [], balls = [], clouds = [], men = [], bits = [], orbs = [];
      let mx = 0, my = 0, keys = {}, raf = 0, last = 0, state = "intro", hintAt = 0, nextMan = 12, stare = 0, shake = 0;
      // the extras: charging a power arrow, dashing, knocking fireballs back, hit numbers, combos, hit-stop and slow motion
      let charge = -1, dashCD = 0, freeze = 0, slow = 0, combo = 0, comboT = 0, furious = false, fl = 0, flC = "255,255,255", deflects = 0;
      let pops = [], waves = [], ghosts = [], behindMe = null;
      const POWER = .7;   // (seconds of holding for a full power arrow)
      function layout() {
        const n = DR.crystals, xs = Array.from({ length: n }, (_, i) => W * (.08 + .84 * i / (n - 1)));
        if (!pillars.length) {
          pillars = xs.map((x, i) => ({ x, w: 54, h: H * (.3 + ((i * 37) % 5) * .055) }));
          crystals = pillars.map(p => ({ p, alive: true, spin: Math.random() * 6 }));
          me.x = W * .3; D.x = W * .5; D.y = H * .25;
        } else pillars.forEach((p, i) => { p.x = xs[i]; });
        me.y = GY;
      }
      const angry = () => D.hp <= DR.hp / 2;
      const crystalsLeft = () => crystals.filter(c => c.alive).length;
      const cTop = c => ({ x: c.p.x, y: GY - c.p.h - 26 + Math.sin(c.spin * 1.3) * 5 });

      /* ---------- the screen around the fight: boss bar, hearts, apples, hints ---------- */
      const hud = el("div", "drhud"), boss = el("div", "drboss"), bossName = el("b", null, DR.name), bossBar = el("span", "drbar"), bossFill = el("i"), cryst = el("small", "drcryst");
      bossBar.append(bossFill); boss.append(bossName, bossBar, cryst);
      const life = el("div", "drlife"), heartsRow = el("div", "drhearts"), armorRow = el("div", "drarmor");
      life.append(armorRow, heartsRow);
      const appleBtn = el("button", "drapple"); appleBtn.type = "button";
      const hint = el("p", "drhint"), quit = el("button", "drquit", "Give Up"); quit.type = "button";
      hud.append(boss, life, appleBtn, hint, quit);
      if (matchMedia("(pointer: coarse)").matches) { const j = el("button", "drjump", "Jump"); j.type = "button"; j.onpointerdown = e => { e.preventDefault(); jump(); }; const ds = el("button", "drjump drdash", "Dash"); ds.type = "button"; ds.onpointerdown = e => { e.preventDefault(); dash(); }; hud.append(j, ds); }
      const banner = el("div", "drbanner"); hud.append(banner);
      function bannerSay(t) { banner.textContent = t; banner.animate([{ opacity: 0, transform: "translate(-50%,-50%) scale(1.6)", letterSpacing: ".4em" }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)", letterSpacing: ".08em", offset: .2 }, { opacity: 1, offset: .75 }, { opacity: 0, transform: "translate(-50%,-50%) scale(.95)" }], { duration: 1900, easing: "ease-out", fill: "forwards" }); }   // phones and tablets: a Jump button
      root.append(hud);
      for (let k = 0; k < Math.min(10, Math.ceil(stats.armor / 2)); k++) armorRow.append(el("i", "drarm" + (k * 2 + 1 >= stats.armor ? " half" : "")));
      function drawHud() {
        bossFill.style.width = clamp(D.hp / DR.hp, 0, 1) * 100 + "%";
        boss.classList.toggle("angry", angry());
        cryst.textContent = crystalsLeft() ? `${crystalsLeft()} End Crystal${crystalsLeft() > 1 ? "s" : ""} healing her` : "Every End Crystal is broken";
        const full = Math.floor(me.hp / 2), half = me.hp % 2, n = stats.hearts;
        if (heartsRow.childElementCount !== n) heartsRow.replaceChildren(...Array.from({ length: n }, () => el("i", "drheart")));
        [...heartsRow.children].forEach((h, k) => { h.className = "drheart" + (k < full ? "" : k === full && half ? " half" : " empty"); });
        heartsRow.classList.toggle("low", me.hp <= 4);
        appleBtn.replaceChildren(Object.assign(img(Pix.item("apple")), { alt: "" }), el("span", null, `Glawn Apple ×${me.apples}`), el("kbd", null, "E"));
        appleBtn.disabled = !me.apples || me.eat > 0 || me.hp >= MAXHP;
      }
      function setHint(t) { if (hint.textContent !== t) { hint.textContent = t; hint.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 300 }); } }

      /* ---------- 1. the intro: who you're up against and how strong you are ---------- */
      const intro = el("div", "drintro");
      const pic = el("div", "drpic"); pic.append(img(DR.image));
      const title = el("h2", "drtitle", "The End");
      const who = el("p", "drwho", `The ${DR.name} is waiting.`);
      const how = el("ul", "drhow");
      for (const t of ["Move with your mouse (or A/D). Jump with Space.", "Click to shoot arrows. Break the End Crystals first: they heal her.",
        "When she perches in the middle, get under her and click her to strike with your sword.", "Dodge her fireballs, her breath and her dives. Don't stare at the Enderdawns.",
        "Hold click to charge a power arrow: it pierces and hits three times as hard.", "Press Shift (or Dash) to dash through attacks.",
        "Click a fireball right next to you to knock it back at her.", "Press E to eat a Glawn Apple."]) how.append(el("li", null, t));
      const st = el("div", "drstats");
      const stat = (k, v) => { const d = el("div"); d.append(el("small", null, k), el("b", null, v)); st.append(d); };
      stat("Health", `${stats.hearts} hearts`); stat("Armor", `${stats.armor} (blocks ${Math.round(stats.block * 100)}%)`);
      stat("Sword", `${stats.sword ? stats.sword.name : "Your fists"} · ${fmt(stats.melee)}`); stat("Arrows", `${fmt(stats.arrow)} damage`);
      stat("Glawn Apples", String(stats.apples));
      const why = el("p", "drwhy", `Your hearts: ${stats.parts.base} to start, +${stats.parts.level} from your level, +${stats.parts.phases} from your phases, +${stats.parts.armor} from armor, +${stats.parts.sword} from your sword.`);
      const go = el("button", "drgo", "Enter The End"); go.type = "button";
      intro.append(pic, title, who, how, st, why, go);
      root.append(intro);
      setTimeout(() => go.focus(), 50);
      sound("rumble");
      go.onclick = () => {
        sound("arrive"); shake = .6;
        intro.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(1.05)" }], { duration: 450, fill: "forwards" }).onfinish = () => intro.remove();
        state = "play"; last = performance.now(); raf = requestAnimationFrame(loop);
      };

      /* ---------- controls ---------- */
      const onMove = e => { mx = e.clientX; my = e.clientY; };
      const onDown = e => {
        if (state !== "play" || e.button > 0 || e.target.closest(".drhud button")) return;
        mx = e.clientX; my = e.clientY;
        click(e.clientX, e.clientY, false);
      };
      const onUp = () => { if (charge >= 0) { const c2 = charge; charge = -1; fire(mx, my, c2); } };
      const onKey = e => {
        const k = e.key.toLowerCase();
        if (e.type === "keydown") {
          if (k === " " || k === "w" || k === "arrowup") { e.preventDefault(); jump(); }
          if (k === "e") eat();
          if (k === "enter" && state === "play") click(D.x, D.y, true);
          if ((k === "shift" || k === "q") && !e.repeat) dash();
          if (k === "f" && !e.repeat && state === "play") { const b = balls.find(b2 => !b2.back && Math.hypot(b2.x - me.x, b2.y - (me.y - 35)) < 140); if (b) knockBack(b); }
          if (k === "escape" && state === "play") giveUp();
        }
        keys[k] = e.type === "keydown";
      };
      addEventListener("pointermove", onMove); cv.addEventListener("pointerdown", onDown); addEventListener("pointerup", onUp); addEventListener("keydown", onKey); addEventListener("keyup", onKey); addEventListener("resize", size);
      appleBtn.onclick = eat; quit.onclick = giveUp;
      function jump() { if (state === "play" && me.y >= GY - .5) { me.vy = -620; sound("whoosh", .4); } }
      function eat() {
        if (state !== "play" || !me.apples || me.eat > 0 || me.hp >= MAXHP || !eatApple()) return;
        me.apples--; me.eat = 1.1; sound("a-chomp");
      }
      function giveUp() { if (state === "play") end(false); }
      // a click: sword strike if she's perched right above you, a hit on an angry Enderdawn next to you, or an arrow
      function click(x, y, instant) {
        const near = Math.abs(D.x - me.x) < 170 && D.mode === "perch";
        if (near && Math.hypot(x - D.x, y - D.y) < 120) { if (me.swing <= 0) strike(); return; }   // (one swing at a time)
        const man = men.find(m => m.angry && Math.hypot(x - m.x, y - (GY - 60)) < 60 && Math.abs(m.x - me.x) < 150);
        if (man) { hitMan(man); return; }
        // a fireball right next to you: swing at it and send it back at her
        const ball = balls.find(b => !b.back && Math.hypot(b.x - me.x, b.y - (me.y - 35)) < 150 && Math.hypot(x - b.x, y - b.y) < 90);
        if (ball) { knockBack(ball); return; }
        if (instant) { fire(x, y, 0); return; }
        charge = 0;   // (an arrow when you let go: a power arrow if you held long enough)
      }
      function fire(x, y, held) {
        if (state !== "play") return;
        const power = held >= POWER;
        if (!power && me.shot > 0) return;
        me.shot = .28; me.face = x >= me.x ? 1 : -1;
        const sx = me.x, sy = me.y - 40, a = Math.atan2(y - sy, x - sx), sp = power ? 1500 : 980;
        arrows.push({ x: sx, y: sy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.6, power });
        if (power) { sound("laserblast", .45); shake = Math.max(shake, .15); waves.push({ x: sx, y: sy, r: 10, life: .35, c: "255,200,255" }); } else sound("a-shoot", .5);
      }
      function knockBack(b) {
        b.back = true; b.life = 3; me.swing = .25; me.face = b.x >= me.x ? 1 : -1; freeze = .07; deflects++;
        burst(b.x, b.y, "#ffffff", 10); waves.push({ x: b.x, y: b.y, r: 8, life: .4, c: "255,255,255" });
        pops.push({ x: b.x, y: b.y - 30, t: "Deflected!", life: 1, c: "#ffe9ff", big: true }); sound("hit"); sound("zap", .4);
      }
      function dash() {
        if (state !== "play" || dashCD > 0 || me.eat > 0) return;
        const dir = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) || (mx >= me.x ? 1 : -1);
        me.dash = .18; me.dashDir = dir; me.inv = Math.max(me.inv, .3); dashCD = 1.1; sound("whoosh", .6);
        burst(me.x, GY - 6, "#e8e4b0", 8);
      }
      function strike() {
        me.swing = .32; me.face = D.x >= me.x ? 1 : -1; freeze = .06;
        hurtDragon(stats.melee, true);
        sound("hit");
      }
      function hurtDragon(n, big) {
        if (D.mode === "dead") return;
        const was = angry();
        D.hp = Math.max(0, D.hp - n); D.flash = .15; shake = Math.max(shake, big ? .25 : .08);
        combo = comboT > 0 ? combo + 1 : 1; comboT = 2.2;
        pops.push({ x: D.x + rnd(-40, 40), y: D.y - 50, t: fmt(n), life: .9, c: big ? "#ffd84a" : "#ffffff", big });
        if (!was && angry() && D.hp > 0 && !furious) {   // (half health: she gets furious)
          furious = true; slow = .8; fl = .7; flC = "255,60,140"; shake = .8; bannerSay("She's Furious!"); sound("rumble"); sound("lasercharge", .6);
          waves.push({ x: D.x, y: D.y, r: 30, life: 1, c: "255,80,180" }, { x: D.x, y: D.y, r: 10, life: .8, c: "255,180,230" });
        }
        for (let k = 0; k < (big ? 14 : 6); k++) bits.push({ x: D.x + rnd(-40, 40), y: D.y + rnd(-30, 30), vx: rnd(-220, 220), vy: rnd(-300, 50), life: rnd(.4, .8), c: big ? "#ff5ad8" : "#c45cff", s: rnd(3, 6) });
        if (D.hp <= 0) die();
      }
      function hitMan(m) {
        m.hp--; m.flash = .12; me.swing = .2; sound("hit", .6);
        if (m.hp <= 0) { m.gone = true; orbs.push({ x: m.x, y: GY - 40, vy: -200, life: 8 }); burst(m.x, GY - 60, "#c45cff", 18); sound("a-boom"); }
      }
      function hurtMe(halves, from) {
        if (state !== "play") return;
        if (me.inv > 0 && from !== "cloud") return;
        const n = Math.max(1, Math.round(halves * (1 - stats.block)));
        me.hp = Math.max(0, me.hp - n); me.hurt = .3; if (from !== "cloud") { me.inv = .7; shake = .2; sound("hurt", .7); }
        if (me.hp <= 0) end(false);
      }
      const burst = (x, y, c, n = 12) => { for (let k = 0; k < n; k++) bits.push({ x, y, vx: rnd(-260, 260), vy: rnd(-320, 120), life: rnd(.4, .9), c, s: rnd(3, 7) }); };

      /* ---------- 2. the loop ---------- */
      function loop(now) {
        const dt = Math.min(.05, (now - last) / 1000); last = now;
        if (freeze > 0) freeze -= dt;   // (hit-stop: the world holds still for a moment on a big hit)
        else { const ts = slow > 0 ? .3 : 1; slow = Math.max(0, slow - dt); update(dt * ts, dt); }
        draw(dt); drawHud();
        if (state !== "over") raf = requestAnimationFrame(loop);
      }
      function update(dt, real = dt) {
        // the extras
        if (charge >= 0) { const before = charge; charge += real; if (before < POWER && charge >= POWER) { sound("a-clink", .6); waves.push({ x: me.x, y: me.y - 40, r: 50, life: .3, c: "255,220,255" }); } else if (before < .15 && charge >= .15) sound("charge", .25); }
        dashCD = Math.max(0, dashCD - dt); comboT = Math.max(0, comboT - dt); if (comboT <= 0) combo = 0; fl = Math.max(0, fl - real * 1.6);
        if (me.dash > 0) { me.dash -= dt; me.x = clamp(me.x + me.dashDir * 1900 * dt, 30, W - 30); ghosts.push({ x: me.x, y: me.y, life: .25 }); }
        for (const p of pops) { p.life -= real; p.y -= real * 50; }
        pops = pops.filter(p => p.life > 0);
        for (const w of waves) { w.life -= real; w.r += real * 700; }
        waves = waves.filter(w => w.life > 0);
        for (const gh of ghosts) gh.life -= real;
        ghosts = ghosts.filter(gh => gh.life > 0);
        D.t += dt; shake = Math.max(0, shake - dt); if (D.glow) D.glow = Math.max(0, D.glow - dt * .7);
        for (const c of crystals) c.spin += dt * 2;
        // you
        if (state === "play") {
          const dir = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
          const target = dir ? me.x + dir * 600 : mx || me.x;
          const want = clamp(target - me.x, -1, 1) * Math.min(560, Math.abs(target - me.x) * 9);
          me.x = clamp(me.x + want * dt * (me.eat > 0 ? .4 : 1), 30, W - 30);
          me.vy += 1800 * dt; me.y = Math.min(GY, me.y + me.vy * dt); if (me.y >= GY) me.vy = 0;
          me.inv = Math.max(0, me.inv - dt); me.shot = Math.max(0, me.shot - dt); me.swing = Math.max(0, me.swing - dt); me.hurt = Math.max(0, me.hurt - dt);
          if (me.eat > 0) { me.eat -= dt; if (me.eat <= 0) { me.hp = Math.min(MAXHP, me.hp + G_APPLE * 2); burst(me.x, me.y - 40, "#ffd84a", 16); sound("a-bonus"); } }
        }
        // the dragon
        const fast = angry() ? 1.35 : 1;
        if (D.mode === "circle") {
          D.a += dt * .55 * fast;
          D.tx = W / 2 + Math.cos(D.a) * W * .36; D.ty = H * .3 + Math.sin(D.a * 2) * H * .1;
          D.x += (D.tx - D.x) * Math.min(1, dt * 2.2); D.y += (D.ty - D.y) * Math.min(1, dt * 2.2);
          D.fire -= dt; D.dive -= dt; D.perch -= dt * (crystalsLeft() ? 1 : 1.6);
          if (D.fire <= 0) { spit(); if (angry()) setTimeout(() => state === "play" && D.mode === "circle" && spit(rnd(-120, 120)), 350); D.fire = angry() ? rnd(1.3, 1.9) : rnd(2.2, 3); }
          if (D.dive <= 0) { D.mode = "warn"; D.warn = angry() ? .85 : 1.1; D.tx = me.x; sound("lasercharge", .5); D.dive = angry() ? rnd(6, 8) : rnd(8, 11); }
          if (D.perch <= 0) { D.mode = "land"; sound("flyin", .6); }
          // the crystals heal her
          if (crystalsLeft()) D.hp = Math.min(DR.hp, D.hp + crystalsLeft() * DR.heal * dt);
        } else if (D.mode === "warn") {
          D.warn -= dt; D.x += (D.tx - D.x) * Math.min(1, dt * 1.5); D.y += (H * .18 - D.y) * Math.min(1, dt * 2);
          if (D.warn <= 0) { D.mode = "dive"; D.timer = 0; D.sx = D.x; D.sy = D.y; sound("whoosh"); }
        } else if (D.mode === "dive") {
          D.timer += dt * 2.2 * fast;
          const k = D.timer;
          D.x = D.sx + (D.tx - D.sx) * Math.min(1, k); D.y = k < 1 ? D.sy + (GY - 70 - D.sy) * k * k : GY - 70 - (k - 1) * 900;
          if (k >= 1 && !D.hit) { D.hit = true; shake = .45; sound("impact", .8); burst(D.tx, GY, "#d8d29a", 20); if (Math.abs(me.x - D.tx) < 90 && me.y > GY - 80) { hurtMe(8, "dive"); me.vy = -400; me.x = clamp(me.x + Math.sign(me.x - D.tx || 1) * 120, 30, W - 30); } }
          if (k >= 1.5) { D.mode = "circle"; D.hit = false; }
        } else if (D.mode === "land") {
          D.tx = W / 2; D.ty = GY - 95;
          D.x += (D.tx - D.x) * Math.min(1, dt * 2.5); D.y += (D.ty - D.y) * Math.min(1, dt * 2.5);
          if (Math.hypot(D.tx - D.x, D.ty - D.y) < 6) { D.mode = "perch"; D.timer = angry() ? 5 : 7; D.breath = 1.2; D.side = me.x < W / 2 ? -1 : 1; sound("impact", .6); shake = .3; }
        } else if (D.mode === "perch") {
          D.timer -= dt; D.breath -= dt;
          // her breath: a warning, then a sweep of purple on one side
          if (D.breath <= 0 && !D.breathing) { D.breathing = 1.4; D.side = me.x < D.x ? -1 : 1; if (Math.random() < .35) D.side *= -1; D.bwarn = .7; sound("lasercharge", .4); }
          if (D.breathing) {
            if (D.bwarn > 0) D.bwarn -= dt;
            else {
              D.breathing -= dt;
              for (let k = 0; k < 3; k++) bits.push({ x: D.x + D.side * rnd(60, 360), y: GY - rnd(10, 90), vx: D.side * rnd(40, 160), vy: rnd(-60, 20), life: rnd(.4, .8), c: "#b040ff", s: rnd(6, 14), soft: true });
              const dx = (me.x - D.x) * D.side;
              if (dx > 60 && dx < 400 && me.y > GY - 120) { D.btick = (D.btick || 0) - dt; if (D.btick <= 0) { hurtMe(2, "breath"); D.btick = .45; } }
              if (D.breathing <= 0) { D.breathing = 0; D.breath = angry() ? 1.3 : 2.1; }
            }
          }
          if (D.timer <= 0) { D.mode = "circle"; D.perch = angry() ? rnd(15, 19) : rnd(19, 24); D.breathing = 0; sound("flyin", .6); }
        } else if (D.mode === "dead") {
          D.dead += dt; D.y -= dt * 40; shake = .15;
          if (Math.random() < .6) bits.push({ x: D.x + rnd(-60, 60), y: D.y + rnd(-60, 60), vx: rnd(-80, 80), vy: rnd(-200, -40), life: 1, c: Math.random() < .5 ? "#fff" : "#ff5ad8", s: rnd(3, 7) });
          if (D.dead > 3.6 && state === "dying") end(true);
        }
        D.flash = Math.max(0, D.flash - dt);
        // fireballs: they fly at where you were, burst on the ground and leave dragon's breath
        for (const b of balls) {
          if (b.back) {   // (knocked back: it homes in on her)
            const a = Math.atan2(D.y - b.y, D.x - b.x); b.vx += (Math.cos(a) * 1100 - b.vx) * Math.min(1, dt * 6); b.vy += (Math.sin(a) * 1100 - b.vy) * Math.min(1, dt * 6);
            b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
            if (Math.random() < .7) bits.push({ x: b.x, y: b.y, vx: rnd(-40, 40), vy: rnd(-40, 40), life: .35, c: "#ffd8ff", s: rnd(3, 6), soft: true });
            if (D.mode !== "dead" && Math.hypot(b.x - D.x, b.y - D.y) < 80) { b.life = 0; freeze = .08; hurtDragon(Math.max(stats.arrow * 4, stats.melee * .6), true); burst(b.x, b.y, "#ff9aff", 22); waves.push({ x: b.x, y: b.y, r: 20, life: .6, c: "255,150,255" }); sound("a-boom"); }
            continue;
          }
          b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
          if (state === "play" && Math.hypot(b.x - me.x, b.y - (me.y - 35)) < 34) { b.life = 0; hurtMe(5, "ball"); burst(b.x, b.y, "#c45cff"); }
          else if (b.y >= GY - 6) { b.life = 0; clouds.push({ x: b.x, r: 70, life: 4.5 }); burst(b.x, GY - 6, "#c45cff", 14); sound("a-boom", .5); if (Math.abs(b.x - me.x) < 55 && me.y > GY - 60) hurtMe(4, "ball"); }
        }
        balls = balls.filter(b => b.life > 0);
        for (const c of clouds) { c.life -= dt; if (state === "play" && Math.abs(c.x - me.x) < c.r * .8 && me.y > GY - 50) { c.tick = (c.tick || 0) - dt; if (c.tick <= 0) { hurtMe(1, "cloud"); c.tick = .55; } } }
        clouds = clouds.filter(c => c.life > 0);
        // arrows: break crystals, hurt her
        for (const a of arrows) {
          a.vy += (a.power ? 60 : 300) * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.life -= dt;
          if (a.power && Math.random() < .8) bits.push({ x: a.x, y: a.y, vx: rnd(-30, 30), vy: rnd(-30, 30), life: .3, c: "#f0c8ff", s: rnd(3, 5), soft: true });
          for (const c of crystals) { if (!c.alive) continue; const p = cTop(c); if (Math.hypot(a.x - p.x, a.y - p.y) < (a.power ? 34 : 26)) { c.alive = false; if (!a.power) a.life = 0; freeze = .05;   // (a crystal blowing up)
            burst(p.x, p.y, "#ff7aff", 34); burst(p.x, p.y, "#ffffff", 12); waves.push({ x: p.x, y: p.y, r: 10, life: .7, c: "255,140,255" }, { x: p.x, y: p.y, r: 4, life: .45, c: "255,255,255" });
            shake = .4; D.flash = .2; sound("shatter", .8); sound("a-boom", .5); pops.push({ x: p.x, y: p.y - 30, t: "Crystal Broken!", life: 1.1, c: "#ff9aff", big: true }); } }
          if (a.life > 0 && D.mode !== "dead" && !a.hitD && Math.hypot(a.x - D.x, a.y - D.y) < 70) { if (a.power) a.hitD = true; else a.life = 0; hurtDragon(stats.arrow * (a.power ? 3 : 1), !!a.power); sound("pierce", a.power ? .8 : .4); }
          if (a.y > GY || a.x < -50 || a.x > W + 50) a.life = 0;
        }
        arrows = arrows.filter(a => a.life > 0);
        // Enderdawns: they wander; staring at one makes it angry
        nextMan -= dt;
        if (state === "play" && nextMan <= 0 && men.filter(m => !m.gone).length < 2) { const x = rnd(60, W - 60); men.push({ x, hp: 3, angry: false, t: 0, dir: Math.random() < .5 ? -1 : 1, flash: 0 }); burst(x, GY - 60, "#c45cff", 14); sound("zap", .4); nextMan = rnd(14, 20); }
        for (const m of men) {
          if (m.gone) continue;
          m.t += dt; m.flash = Math.max(0, m.flash - dt);
          const looked = Math.abs(mx - m.x) < 26 && my > GY - 160 && my < GY;
          if (!m.angry) {
            m.x = clamp(m.x + m.dir * 40 * dt, 40, W - 40); if (Math.random() < dt * .4) m.dir *= -1;
            m.stare = looked ? (m.stare || 0) + dt : Math.max(0, (m.stare || 0) - dt);
            if (m.stare > .7) { m.angry = true; burst(m.x, GY - 60, "#c45cff", 10); m.x = clamp(me.x + (Math.random() < .5 ? -110 : 110), 40, W - 40); burst(m.x, GY - 60, "#c45cff", 10); sound("rumble", .5); }
          } else {
            m.x += Math.sign(me.x - m.x) * Math.min(Math.abs(me.x - m.x), 170 * dt);
            if (Math.abs(me.x - m.x) < 46 && me.y > GY - 90) { m.hitT = (m.hitT || 0) - dt; if (m.hitT <= 0) { hurtMe(3, "man"); m.hitT = 1; } }
          }
        }
        men = men.filter(m => !m.gone);
        for (const o of orbs) { o.vy += 600 * dt; o.y = Math.min(GY - 10, o.y + o.vy * dt); o.life -= dt; if (Math.abs(o.x - me.x) < 40 && Math.abs(o.y - (me.y - 30)) < 60) { o.life = 0; me.hp = Math.min(MAXHP, me.hp + 2); sound("a-catch"); } }
        orbs = orbs.filter(o => o.life > 0);
        for (const b of bits) { b.vy += (b.soft ? -40 : 700) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
        bits = bits.filter(b => b.life > 0);
        // what to do now
        if (state === "play" && performance.now() > hintAt) {
          hintAt = performance.now() + 400;
          setHint(D.mode === "perch" ? (Math.abs(me.x - D.x) < 170 ? "Strike! Click her with your sword" : "She's perched! Get under her and click her")
            : D.mode === "warn" ? "She's about to dive! Get away from the red marker"
            : men.some(m => m.angry) ? "An angry Enderdawn! Click it up close"
            : deflects < 2 && balls.some(b => !b.back && Math.hypot(b.x - me.x, b.y - me.y) < 260) ? "Click the fireball as it reaches you to knock it back!"
            : crystalsLeft() ? "Shoot the End Crystals on the pillars: they heal her"
            : me.hp <= 6 && me.apples ? "Low health! Press E to eat a Glawn Apple" : "Shoot her as she flies, and wait for her to perch");
        }
      }
      const G_APPLE = stats.appleHeal || 4;
      function spit(off = 0) {
        if (state !== "play") return;
        const tx = clamp(me.x + off + rnd(-30, 30), 20, W - 20), ty = GY - 10, a = Math.atan2(ty - D.y, tx - D.x), sp = angry() ? 470 : 390;
        balls.push({ x: D.x, y: D.y + 20, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 4 });
        sound("zap", .5);
      }
      function die() { slow = 1.4; fl = .8; flC = "255,255,255"; waves.push({ x: D.x, y: D.y, r: 30, life: 1.2, c: "255,220,255" }); D.mode = "dead"; D.dead = 0; state = "dying"; sound("lose", .1); sound("rise"); hint.textContent = ""; }

      /* ---------- 3. drawing ---------- */
      function draw() {
        g.save();
        if (shake && !calm) g.translate(rnd(-8, 8) * shake, rnd(-8, 8) * shake);
        // the sky of The End
        const sky = g.createLinearGradient(0, 0, 0, GY); sky.addColorStop(0, "#07040d"); sky.addColorStop(1, angry() ? "#2a0a2e" : "#1a0c2a");
        g.fillStyle = sky; g.fillRect(-20, -20, W + 40, GY + 20);
        for (const [sx, sy, r, ph] of stars) { g.globalAlpha = .4 + .4 * Math.sin(D.t * 1.5 + ph); g.fillStyle = "#e8d8ff"; g.fillRect(sx * W, sy * H, r, r); }
        g.globalAlpha = 1;
        // the pillars and their crystals
        for (const p of pillars) { g.fillStyle = obsidian; g.fillRect(p.x - p.w / 2, GY - p.h, p.w, p.h); g.fillStyle = "#00000040"; g.fillRect(p.x + p.w / 2 - 8, GY - p.h, 8, p.h); }
        for (const c of crystals) {
          if (!c.alive) continue;
          const t = cTop(c);
          // a beam to her while she's flying
          // (while she's summoned, each crystal's beam latches on as she flies past it; when she lands they reach out to her in turn)
          const bp = D.mode === "summon" ? Math.max(c.link || 0, D.beam == null ? 0 : clamp((D.beam - crystals.indexOf(c) * .14) / .3, 0, 1)) : D.beam == null ? 1 : clamp((D.beam - crystals.indexOf(c) * .14) / .3, 0, 1);
          const gw = D.mode === "summon" ? 1 : D.glow || 0;
          if (gw > 0 && bp > .02 && D.x > -999) {   // (a brighter, crackling beam while she's being summoned, fading into the normal one)
            g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = gw; const ex = t.x + (D.x - t.x) * bp, ey = t.y + (D.y - t.y) * bp, nx = -(ey - t.y), ny = ex - t.x, nl = Math.hypot(nx, ny) || 1;
            for (const [w, col] of [[9, `rgba(196,92,255,${.25 * bp})`], [3, `rgba(255,190,255,${.8 * bp})`]]) { g.strokeStyle = col; g.lineWidth = w * (1 + (c.pop || 0) * 1.4); g.beginPath(); g.moveTo(t.x, t.y);
              for (let q = 1; q <= 6; q++) { const k = q / 6, j2 = q < 6 ? Math.sin(D.t * 30 + q * 2.3 + crystals.indexOf(c)) * 7 : 0; g.lineTo(t.x + (ex - t.x) * k + nx / nl * j2, t.y + (ey - t.y) * k + ny / nl * j2); } g.stroke(); }
            g.fillStyle = `rgba(255,220,255,${bp})`; g.beginPath(); g.arc(t.x, t.y, 6 + 5 * bp, 0, Math.PI * 2); g.fill(); g.restore();
          }
          if (D.mode !== "dead" && D.mode !== "perch" && D.mode !== "summon" && bp > 0) { g.strokeStyle = `rgba(255,140,255,${.35 * (1 - (D.glow || 0) * .7)})`; g.lineWidth = 3; g.setLineDash([8, 6]); g.lineDashOffset = -D.t * 40; g.beginPath(); g.moveTo(t.x, t.y); g.lineTo(t.x + (D.x - t.x) * bp, t.y + (D.y - t.y) * bp); g.stroke(); g.setLineDash([]); }
          const gl = g.createRadialGradient(t.x, t.y, 2, t.x, t.y, 40); gl.addColorStop(0, "rgba(255,170,255,.8)"); gl.addColorStop(1, "rgba(255,170,255,0)");
          g.fillStyle = gl; g.fillRect(t.x - 40, t.y - 40, 80, 80);
          for (const [s, col] of [[28, "#9a3ad8"], [19, "#ff9aff"]]) { g.save(); g.translate(t.x, t.y); g.rotate(c.spin * (s > 22 ? 1 : -1.4)); g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(-s / 2, -s / 2, s, s); g.restore(); }
          g.fillStyle = "#fff"; g.fillRect(t.x - 3, t.y - 3, 6, 6);
        }
        // the island
        g.fillStyle = endStone; g.fillRect(-20, GY, W + 40, H - GY + 20);
        g.fillStyle = "#0000002a"; g.fillRect(-20, GY, W + 40, 6);
        // the portal in the middle
        g.fillStyle = "#3a3a3a"; g.fillRect(W / 2 - 80, GY - 10, 160, 10); g.fillStyle = "#050208"; g.fillRect(W / 2 - 64, GY - 7, 128, 7);
        // dragon's breath clouds
        for (const c of clouds) { const a = Math.min(1, c.life / 1.2) * .55; const gr = g.createRadialGradient(c.x, GY - 20, 5, c.x, GY - 20, c.r); gr.addColorStop(0, `rgba(190,70,255,${a})`); gr.addColorStop(1, "rgba(190,70,255,0)"); g.fillStyle = gr; g.fillRect(c.x - c.r, GY - 20 - c.r, c.r * 2, c.r * 2); }
        // the dive marker and the breath warning
        if (D.mode === "warn") { const a = .4 + .4 * Math.sin(D.t * 20); g.fillStyle = `rgba(255,40,60,${a})`; g.fillRect(D.tx - 90, GY - 4, 180, 8); g.fillStyle = `rgba(255,40,60,${a * .25})`; g.fillRect(D.tx - 90, 0, 180, GY); }
        if (D.mode === "perch" && D.breathing && D.bwarn > 0) { g.fillStyle = `rgba(190,70,255,${.15 + .15 * Math.sin(D.t * 25)})`; const x0 = D.side > 0 ? D.x + 60 : D.x - 400; g.fillRect(x0, GY - 140, 340, 140); }
        // her shadow, then her
        if (D.mode !== "dead") { const sh = clamp(1 - (GY - D.y) / H, .2, 1); g.fillStyle = `rgba(0,0,0,${.35 * sh})`; g.beginPath(); g.ellipse(D.x, GY + 4, 90 * sh, 12 * sh, 0, 0, Math.PI * 2); g.fill(); }
        drawDragon();
        // Enderdawns: a tall black Ender body with Ender Dawn's face for a head (glowing pink and shaking when angry)
        for (const m of men) {
          const x = m.x, y = GY, tw = Math.sin(m.t * 6) * 3, jx = m.angry ? rnd(-1.5, 1.5) : 0, HS = 38;
          g.fillStyle = m.flash ? "#fff" : "#0c0810";
          g.fillRect(x - 3 - 8, y - 70, 6, 70 + tw); g.fillRect(x + 8 - 3, y - 70, 6, 70 - tw);
          g.fillRect(x - 14, y - 120, 28, 52);
          g.fillRect(x - 22, y - 118, 6, 56); g.fillRect(x + 16, y - 118, 6, 56);
          // her head
          const hx = x - HS / 2 + jx, hy = y - 120 - HS;
          if (m.angry) { const gl = g.createRadialGradient(hx + HS / 2, hy + HS / 2, 6, hx + HS / 2, hy + HS / 2, 40); gl.addColorStop(0, "rgba(255,74,216,.55)"); gl.addColorStop(1, "rgba(255,74,216,0)"); g.fillStyle = gl; g.fillRect(hx - 22, hy - 22, HS + 44, HS + 44); }
          if (enderPic.complete && enderPic.naturalWidth) { const s2 = enderPic.naturalWidth; g.drawImage(enderPic, s2 * .34, s2 * .03, s2 * .44, s2 * .44, hx, hy, HS, HS); }
          else { g.fillStyle = "#0c0810"; g.fillRect(hx, hy, HS, HS); }
          if (m.flash) { g.fillStyle = "rgba(255,255,255,.8)"; g.fillRect(hx, hy, HS, HS); }
          g.strokeStyle = m.angry ? "#ff4ad8" : "#1c1028"; g.lineWidth = m.angry ? 3 : 2; g.strokeRect(hx, hy, HS, HS);
          if ((m.stare || 0) > .1 && !m.angry) { g.strokeStyle = `rgba(255,80,220,${m.stare})`; g.lineWidth = 2; g.strokeRect(x - 26, y - 164, 52, 166); }
        }
        // XP orbs
        for (const o of orbs) { const gr = g.createRadialGradient(o.x, o.y, 1, o.x, o.y, 14); gr.addColorStop(0, "#f8ff9a"); gr.addColorStop(1, "rgba(120,255,60,0)"); g.fillStyle = gr; g.fillRect(o.x - 14, o.y - 14, 28, 28); }
        // you
        for (const gh of ghosts) { g.globalAlpha = gh.life * 1.6; g.fillStyle = "#c45cff"; g.fillRect(gh.x - 33, gh.y - 70, 66, 66); }   // (dash afterimages)
        g.globalAlpha = 1;
        if (behindMe) behindMe();   // (the portal she arrives through stands behind you)
        drawMe();
        if (charge >= .12 && state === "play") {   // (charging a power arrow: a ring filling up around you)
          const k = Math.min(1, charge / POWER), cx = me.x, cy = me.y - 40;
          g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 52, 0, Math.PI * 2); g.stroke();
          g.strokeStyle = k >= 1 ? `rgba(255,200,255,${.7 + .3 * Math.sin(D.t * 30)})` : "#d890ff"; g.beginPath(); g.arc(cx, cy, 52, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke();
          if (k >= 1) { const gl = g.createRadialGradient(cx, cy, 10, cx, cy, 70); gl.addColorStop(0, "rgba(255,170,255,.35)"); gl.addColorStop(1, "rgba(255,170,255,0)"); g.fillStyle = gl; g.fillRect(cx - 70, cy - 70, 140, 140); }
        }
        if (me.swing > .08) {   // (the sword's slash)
          const k = 1 - me.swing / .32; g.save(); g.translate(me.x + me.face * 30, me.y - 50); g.scale(me.face, 1);
          g.strokeStyle = `rgba(255,255,255,${me.swing * 2.5})`; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 60, -1.6 + k * 1.4, -.2 + k * 1.4); g.stroke(); g.restore();
        }
        // arrows and fireballs
        g.strokeStyle = "#e8e0d0"; g.lineWidth = 2.5;
        for (const a of arrows) { const l = Math.hypot(a.vx, a.vy);
          if (a.power) { g.save(); g.globalCompositeOperation = "lighter"; g.strokeStyle = "rgba(255,170,255,.6)"; g.lineWidth = 10; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x - a.vx / l * 60, a.y - a.vy / l * 60); g.stroke(); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke(); g.restore(); g.strokeStyle = "#e8e0d0"; g.lineWidth = 2.5; continue; }
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x - a.vx / l * 22, a.y - a.vy / l * 22); g.stroke(); }
        for (const b of balls) { const gr = g.createRadialGradient(b.x, b.y, 2, b.x, b.y, 26); gr.addColorStop(0, "#fff"); gr.addColorStop(.3, b.back ? "#ffb0ff" : "#d070ff"); gr.addColorStop(1, "rgba(120,20,200,0)"); g.fillStyle = gr; g.fillRect(b.x - 26, b.y - 26, 52, 52); }
        for (const b of bits) { g.globalAlpha = clamp(b.life * 1.6, 0, 1) * (b.soft ? .5 : 1); g.fillStyle = b.c; g.fillRect(b.x - b.s / 2, b.y - b.s / 2, b.s, b.s); }
        g.globalAlpha = 1;
        // the death beams when she falls
        if (D.mode === "dead") {
          g.save(); g.translate(D.x, D.y); g.globalCompositeOperation = "lighter";
          for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 + D.dead * .7, len = 200 + D.dead * 260; g.fillStyle = `rgba(255,${180 + k * 4},255,${.18})`; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - .05) * len, Math.sin(a - .05) * len); g.lineTo(Math.cos(a + .05) * len, Math.sin(a + .05) * len); g.fill(); }
          g.restore();
        }
        for (const w of waves) { g.strokeStyle = `rgba(${w.c},${Math.min(1, w.life * 1.5)})`; g.lineWidth = 5 * w.life + 1; g.beginPath(); g.arc(w.x, w.y, w.r, 0, Math.PI * 2); g.stroke(); }
        g.textAlign = "center";
        for (const p of pops) { g.globalAlpha = Math.min(1, p.life * 2); g.font = `800 ${p.big ? 26 : 18}px Inter, sans-serif`; g.lineWidth = 4; g.strokeStyle = "#000000aa"; g.strokeText(p.t, p.x, p.y); g.fillStyle = p.c; g.fillText(p.t, p.x, p.y); }
        g.globalAlpha = 1;
        if (combo >= 3 && state === "play") { const pul = 1 + Math.max(0, comboT - 1.9) * 1.2; g.save(); g.translate(W / 2, 108); g.scale(pul, pul); g.font = "900 22px Inter, sans-serif"; g.lineWidth = 5; g.strokeStyle = "#000a"; g.strokeText(`${combo} Hit Combo!`, 0, 0); g.fillStyle = combo >= 10 ? "#ffd84a" : "#ff9aff"; g.fillText(`${combo} Hit Combo!`, 0, 0); g.restore(); }
        g.textAlign = "start";
        if (fl > 0) { g.fillStyle = `rgba(${flC},${fl * .5})`; g.fillRect(-20, -20, W + 40, H + 40); }
        if (me.hurt > 0) { g.fillStyle = `rgba(255,0,0,${me.hurt * .5})`; g.fillRect(-20, -20, W + 40, H + 40); }
        g.restore();
      }
      function drawDragon() {
        if (D.mode === "dead" && D.dead > 3.2) return;
        const R = 80, flap = Math.sin(D.t * (D.mode === "perch" ? 3 : 7)) * (D.mode === "perch" ? .15 : .55), sc = D.mode === "dead" ? Math.max(.1, 1 - D.dead / 3.4) : 1;
        g.save(); g.translate(D.x, D.y); g.scale(sc * (D.sc || 1), sc * (D.sc || 1)); if (D.tilt) g.rotate(D.tilt);
        // her wings
        for (const s of [-1, 1]) {
          g.save(); g.scale(s, 1); g.rotate(-flap);
          const wg = g.createLinearGradient(0, -40, 220, 40); wg.addColorStop(0, "#2a1a3a"); wg.addColorStop(1, angry() ? "#b02ad8" : "#7a2ab0");
          g.fillStyle = wg; g.beginPath(); g.moveTo(40, -20); g.lineTo(230, -90); g.lineTo(250, -40); g.lineTo(200, 10); g.lineTo(160, 0); g.lineTo(120, 30); g.lineTo(80, 20); g.closePath(); g.fill();
          g.strokeStyle = "#140a1e"; g.lineWidth = 6; g.beginPath(); g.moveTo(40, -20); g.lineTo(230, -90); g.stroke();
          g.restore();
        }
        // her glow, then her picture in a circle
        const gl = g.createRadialGradient(0, 0, R * .6, 0, 0, R * 1.6); gl.addColorStop(0, angry() ? "rgba(255,60,200,.55)" : "rgba(196,92,255,.45)"); gl.addColorStop(1, "rgba(196,92,255,0)");
        g.fillStyle = gl; g.fillRect(-R * 1.6, -R * 1.6, R * 3.2, R * 3.2);
        g.save(); g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.clip();
        if (dragonPic.complete && dragonPic.naturalWidth) { const s = dragonPic.naturalWidth, crop = s * .62; g.drawImage(dragonPic, s * .19, s * .02, crop, crop, -R, -R, R * 2, R * 2); }
        else { g.fillStyle = "#3a1a5a"; g.fillRect(-R, -R, R * 2, R * 2); }
        if (D.flash > 0) { g.fillStyle = `rgba(255,255,255,${D.flash * 4})`; g.fillRect(-R, -R, R * 2, R * 2); }
        g.restore();
        g.strokeStyle = angry() ? "#ff5ad8" : "#c45cff"; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
        g.restore();
      }
      function drawMe() {
        if (me.hide) return;
        const x = me.x, y = me.y, S = 58, blink = me.inv > 0 && Math.floor(me.inv * 20) % 2;
        if (blink) g.globalAlpha = .5;
        g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(x, GY + 3, 26 * Math.min(1, me.pop ?? 1), 6, 0, 0, Math.PI * 2); g.fill();
        g.save(); g.translate(x, y - S / 2 - 6);
        if (me.pop != null && me.pop < 1) { const k = me.pop; g.scale(k, k); g.rotate((1 - Math.min(1, k)) * 2.4); }   // (popping out of the portal)
        const tier = ["chestplate", "helmet", "leggings", "boots"].map(k => stats.best?.[k]?.tier).find(Boolean);
        g.fillStyle = tier ? Pix.TIER[tier] : "#ffffff"; g.fillRect(-S / 2 - 4, -S / 2 - 4, S + 8, S + 8);
        if (mePic.complete && mePic.naturalWidth) g.drawImage(mePic, -S / 2, -S / 2, S, S); else { g.fillStyle = "#555"; g.fillRect(-S / 2, -S / 2, S, S); }
        // the sword, swinging when you strike
        g.save(); g.translate(me.face * (S / 2 + 8), 6); g.scale(me.face, 1); g.rotate(me.swing > 0 ? -1.2 + (1 - me.swing / .32) * 2.2 : -.3);
        g.imageSmoothingEnabled = false; g.drawImage(swordPic, -4, -40, 36, 36); g.imageSmoothingEnabled = true; g.restore();
        if (me.eat > 0) { g.imageSmoothingEnabled = false; g.drawImage(applePic, -14, -S / 2 - 34, 28, 28); g.imageSmoothingEnabled = true; }
        g.restore(); g.globalAlpha = 1;
      }

      /* ---------- 4. the end: she's beaten, or you are ---------- */
      function end(won) {
        if (state === "over" || state === "end") return;
        state = "end";
        if (won) sound("win"); else sound("lose");
        const card = el("div", "drend" + (won ? " won" : " lost"));
        const t = el("h2", null, won ? "The End" : "You Died!");
        const p = el("p", null, won ? `You beat the ${DR.name}!` : `The ${DR.name} won this time.`);
        const ok = el("button", "drgo", won ? "Continue" : "Respawn"); ok.type = "button";
        card.append(t, p, ok);
        if (won) { const egg = el("i", "dregg"); card.prepend(egg); }
        root.append(card);
        card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, fill: "forwards" });
        setTimeout(() => ok.focus(), 60);
        ok.onclick = () => close(won);
      }
      function close(won) {
        state = "over"; cancelAnimationFrame(raf);
        { const ck = document.getElementById("clicker"); if (ck) ck.style.visibility = ""; }
        removeEventListener("pointermove", onMove); removeEventListener("pointerup", onUp); removeEventListener("keydown", onKey); removeEventListener("keyup", onKey); removeEventListener("resize", size);
        root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" }).onfinish = () => { root.remove(); finish(won); };
      }
      /* ---------- 0. the summoning: The End pieces itself together over your screen, block by block, then she flies
         across it a few times before swooping into place, ready for the fight (it always plays in full) ---------- */
      function summon() {
        // first your Dawn falls through a portal (PRE seconds before the realm builds), then after The End is built she comes out of
        // another one (ARRIVE seconds), and only then does the Ender Dragdawn fly in
        const PRE = 2.5, ARRIVE = 2.0;
        const B = 64, S0 = 3.2, PASSES = [   // (when each flyby happens, where it goes, and how close to you she is)
          { at: 3.35 + ARRIVE, len: .85, a: [-.3, .62], c: [.5, .12], b: [1.3, .3], sc: 1.55 },
          { at: 4.55 + ARRIVE, len: .8, a: [1.3, .1], c: [.5, .26], b: [-.3, .16], sc: .6 },
          { at: 5.7 + ARRIVE, len: .75, a: [-.3, .95], c: [.45, .4], b: [1.3, -.15], sc: 1.15 } ];
        const FIN = { at: 6.85 + ARRIVE, len: 1.5 }, LAND = FIN.at + FIN.len, LINK0 = LAND + .6, GAP = .55;
        const SURGE = LINK0 + (crystals.length - 1) * GAP + .53 + .45, END = SURGE + 1.2;   // (then each crystal links to her, one at a time, and they surge)
        const linkOrder = () => [...crystals].sort((p, q) => Math.abs(cTop(q).x - W / 2) - Math.abs(cTop(p).x - W / 2));   // (outside pillars first, working in)
        root.classList.add("drsummon"); intro.style.visibility = "hidden"; hud.style.visibility = "hidden";
        // the finished world, drawn once without her in it: the blocks are cut from this
        const wc = el("canvas"); wc.width = cv.width; wc.height = cv.height;
        me.hide = true;   // (you're not in The End yet)
        const keep = g; g = wc.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); D.mode = "summon"; const home = [D.x, D.y]; D.x = D.y = -9999; draw(); g = keep;
        // your Dawn, where she is on your screen (the big picture you click), or the middle of the screen if she isn't showing
        const clk = document.getElementById("clicker"), cr = clk?.getBoundingClientRect(), shown = cr && cr.width > 40 && cr.bottom > 0 && cr.top < H && cr.right > 0 && cr.left < W;
        const me0 = shown ? { x: cr.left + cr.width / 2, y: cr.top + cr.height / 2, s: Math.min(cr.width, cr.height) } : { x: W / 2, y: H / 2, s: Math.min(240, H * .3) };
        const mePhoto = (shown && clk.querySelector("img")) || mePic;
        const clkHide = () => { if (clk) clk.style.visibility = "hidden"; }, clkShow = () => { if (clk) clk.style.visibility = ""; };
        // a Minecraft portal: an obsidian frame (4 by 5 blocks) built block by block, then lit with swirling purple
        const FRAME = [[0, 4], [1, 4], [2, 4], [3, 4], [0, 3], [3, 3], [0, 2], [3, 2], [0, 1], [3, 1], [0, 0], [1, 0], [2, 0], [3, 0]];
        function portal(cx, cy, bs, built, lit, gone, seed = 0) {
          const x0 = cx - bs * 2, y0 = cy - bs * 2.5;
          if (lit > 0 && gone < 1) {
            g.save(); const a = lit * (1 - gone);
            const gl = g.createRadialGradient(cx, cy, bs, cx, cy, bs * 4); gl.addColorStop(0, `rgba(170,60,255,${.45 * a})`); gl.addColorStop(1, "rgba(170,60,255,0)");
            g.fillStyle = gl; g.fillRect(cx - bs * 4, cy - bs * 4, bs * 8, bs * 8);
            // the swirl: little squares of purple shifting like the inside of a real portal
            const n = 8, cs = bs / n, iw = 2 * n, ih = 3 * n, sh = (1 - gone);
            g.translate(cx, cy); g.scale(sh, sh); g.translate(-cx, -cy); g.globalAlpha = a;
            for (let i = 0; i < iw; i++) for (let j = 0; j < ih; j++) {
              const v = Math.sin(i * .55 + D.t * 3 + seed) + Math.cos(j * .4 - D.t * 2.2 + i * .2) + Math.sin((i + j) * .3 + D.t * 4);
              const l = 28 + v * 9; g.fillStyle = `hsl(${276 + v * 6},85%,${l}%)`; g.fillRect(x0 + bs + i * cs, y0 + bs + j * cs, cs + .5, cs + .5);
            }
            g.restore();
          }
          FRAME.forEach(([i, j], q) => {
            const k = clamp(built * FRAME.length - q, 0, 1); if (k <= 0) return;
            const bx = x0 + i * bs + bs / 2, by = y0 + j * bs + bs / 2, fly = gone * (180 + q * 13), ang = Math.atan2(by - cy, bx - cx);
            const sc = (k < 1 ? .4 + .6 * (1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2)) : 1) * (1 - gone * .5);
            g.save(); g.globalAlpha = 1 - gone; g.translate(bx + Math.cos(ang) * fly, by + Math.sin(ang) * fly); g.rotate(gone * (q % 2 ? 2 : -2)); g.scale(sc, sc);
            g.fillStyle = obsidian; g.fillRect(-bs / 2, -bs / 2, bs, bs); g.fillStyle = "rgba(120,60,200,.18)"; g.fillRect(-bs / 2, -bs / 2, bs, 3); g.strokeStyle = "rgba(160,100,230,.55)"; g.lineWidth = 1.5; g.strokeRect(-bs / 2 + 1, -bs / 2 + 1, bs - 2, bs - 2);
            g.restore();
          });
        }
        // the portal you come out of in The End, standing on the island behind you
        const OUT = { bs: 40 }; OUT.cx = me.x; OUT.cy = GY - OUT.bs * 2.5;
        behindMe = () => {
          const k = T - S0; if (k < 0 || k > ARRIVE) return;
          portal(OUT.cx, OUT.cy, OUT.bs, Math.min(1, k / .5), clamp((k - .5) / .2, 0, 1), clamp((k - 1.45) / .45, 0, 1), 3);
        };
        const blocks = [], cols = Math.ceil(W / B), rows = Math.ceil(H / B), far = Math.hypot(W, H) * .55;
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
          const x = i * B + B / 2, y = j * B + B / 2, d = Math.hypot(x - W / 2, (y - GY) * 1.3) / far, a = rnd(0, Math.PI * 2), r = rnd(260, 820);
          blocks.push({ i, j, x, y, at: .2 + Math.min(1, d) * 2.1 + rnd(0, .3), fx: Math.cos(a) * r, fy: Math.sin(a) * r - 120, rot: rnd(-3, 3), land: 0 });
        }
        blocks.sort((p, q) => p.at - q.at);
        const trail = [], rings = [], motes = [];
        let flash = 0;
        let T = -PRE, t0 = performance.now(), prev = t0, skipped = false, scored = false, arrived = false;
        sound("ender-portal");
        const at = (p, k) => { const u = 1 - k; return [(u * u * p.a[0] + 2 * u * k * p.c[0] + k * k * p.b[0]) * W, (u * u * p.a[1] + 2 * u * k * p.c[1] + k * k * p.b[1]) * H]; };   // (a curve across the screen)
        const ease = k => 1 - Math.pow(1 - k, 3);
        const skip = () => { if (T < END - .3) { skipped = true; T = END - .3; me.hide = false; me.pop = null; me.y = GY; clkShow(); crystals.forEach(c => { c.chs = c.hit = 1; c.link = 1; }); if (!D.surged) { D.surged = 1; themeIn(); } } };
        function place(x, y, sc, tilt) { const ox = D.x, oy = D.y; D.x = x; D.y = y; D.sc = sc; D.tilt = tilt;
          if (ox > -999 && Math.hypot(x - ox, y - oy) > 4 && T > S0) for (let k = 0; k < 3; k++) trail.push({ x: x + rnd(-40, 40) * sc, y: y + rnd(-30, 30) * sc, life: .5, s: rnd(4, 10) * sc }); }
        function frame(now) {
          if (state !== "intro") return;
          const dt = Math.min(.05, (now - prev) / 1000); prev = now; T = skipped ? T + dt : (now - t0) / 1000 - PRE;
          if (!scored && T >= 0) { scored = true; if (!skipped) sound("ender-summon"); }
          if (!arrived && T >= S0) { arrived = true; clkShow(); if (!skipped) sound("ender-portal-out"); }
          D.t += dt; for (const c of crystals) c.spin += dt * 2; shake = Math.max(0, shake - dt);
          g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
          if (D.landed && D.beam != null) { const before = D.beam; D.beam += dt; crystals.forEach((c, i) => { if (before < i * .14 && D.beam >= i * .14 && (c.link || 0) < .4) sound("zap", .25); }); }
          if (T >= 0 && T < S0 + .5 && Math.random() < dt * (20 + T * 40)) motes.push({ x: rnd(0, W), y: rnd(H * .3, H + 20), vy: rnd(-40, -110), life: rnd(1, 2), max: 2, s: rnd(2, 5) });   // (the End's purple specks, drifting up)
          if (T < 0) {
            // 0. a portal opens behind your Dawn, and she falls into it
            const P = T + PRE, bs = me0.s * 2.1 / 5, pcx = me0.x, pcy = me0.y;
            if (P > .05) clkHide();
            const vg = g.createRadialGradient(pcx, pcy, bs, pcx, pcy, Math.hypot(W, H) * .7); vg.addColorStop(0, "rgba(10,4,20,0)"); vg.addColorStop(1, `rgba(10,4,20,${Math.min(.55, P * .4)})`);
            g.fillStyle = vg; g.fillRect(0, 0, W, H);
            portal(pcx, pcy, bs, Math.min(1, P / .6), clamp((P - .6) / .15, 0, 1), clamp((P - 1.95) / .45, 0, 1));
            if (P > .6 && P < .8) { g.fillStyle = `rgba(230,190,255,${(1 - (P - .6) / .2) * .5})`; g.fillRect(pcx - bs * 2, pcy - bs * 2.5, bs * 4, bs * 5); }   // (it lights)
            if (P > .7 && P < 1.9 && Math.random() < .8) trail.push({ x: pcx + rnd(-1, 1) * bs * 3, y: pcy + rnd(-1, 1) * bs * 3, life: .5, s: rnd(3, 6) });
            // your Dawn: a little wobble, then she's pulled in, spinning and shrinking into the swirl
            const fall = clamp((P - 1.15) / .75, 0, 1), wob = P > .85 && P < 1.15 ? Math.sin(P * 60) * .06 : 0;
            if (fall < 1) {
              const e3 = fall * fall, sz = me0.s * (1 - e3 * .95);
              g.save(); g.globalAlpha = 1 - Math.max(0, fall - .7) / .3; g.translate(pcx, pcy + e3 * bs * .3); g.rotate(wob + e3 * Math.PI * 3);
              g.beginPath(); g.roundRect(-sz / 2, -sz / 2, sz, sz, sz * .12); g.clip();
              if (mePhoto.complete && mePhoto.naturalWidth) { const iw = mePhoto.naturalWidth, ih = mePhoto.naturalHeight, c2 = Math.min(iw, ih); g.drawImage(mePhoto, (iw - c2) / 2, (ih - c2) / 2, c2, c2, -sz / 2, -sz / 2, sz, sz); }
              else { g.fillStyle = "#555"; g.fillRect(-sz / 2, -sz / 2, sz, sz); }
              g.fillStyle = `rgba(180,80,255,${e3 * .6})`; g.fillRect(-sz / 2, -sz / 2, sz, sz); g.restore();
            }
            if (P > 1.9 && P < 2.05) { flash = Math.max(flash, .5); }
          } else if (T < S0) {
            // 1. the realm pieces itself together: blocks of The End fly in and click into place over your screen
            const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .2, W / 2, H / 2, Math.hypot(W, H) * .6); vg.addColorStop(0, "rgba(10,4,20,0)"); vg.addColorStop(1, `rgba(10,4,20,${Math.min(.75, T * .5)})`);
            g.fillStyle = vg; g.fillRect(0, 0, W, H);
            for (const b of blocks) {
              const k = (T - b.at) / .55; if (k <= 0) continue;
              if (k >= 1) { g.drawImage(wc, b.i * B * dpr, b.j * B * dpr, B * dpr, B * dpr, b.i * B, b.j * B, B, B);
                if (!b.land) { b.land = T; for (let q = 0; q < 2; q++) trail.push({ x: b.x + rnd(-B / 2, B / 2), y: b.y + B / 2, life: .45, s: rnd(3, 7), dust: 1 }); }
                const f = 1 - (T - b.land) / .3; if (f > 0) { g.fillStyle = `rgba(230,200,255,${f * .35})`; g.fillRect(b.i * B, b.j * B, B, B); }
                continue; }
              const e = ease(k), sc = .3 + .7 * (1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2));   // (it overshoots a little, then settles)
              g.save(); g.globalAlpha = Math.min(1, k * 3); g.translate(b.x + b.fx * (1 - e), b.y + b.fy * (1 - e)); g.rotate(b.rot * (1 - e)); g.scale(sc, sc);
              g.drawImage(wc, b.i * B * dpr, b.j * B * dpr, B * dpr, B * dpr, -B / 2, -B / 2, B, B);
              g.strokeStyle = "rgba(200,140,255,.6)"; g.lineWidth = 2; g.strokeRect(-B / 2, -B / 2, B, B); g.restore();
            }
            g.globalAlpha = 1;
          } else {
            if (root.classList.contains("drsummon")) { root.classList.remove("drsummon"); shake = .5; flash = 1; rings.push({ x: W / 2, y: GY, r: 20, life: .8 }); }
            // 2. she flies across a few times, then swoops into place
            let pos = null;
            for (const p of PASSES) { const k = (T - p.at) / p.len; if (k > 0 && k < 1) { const kk = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, a1 = at(p, kk), a2 = at(p, Math.min(1, kk + .02));
              pos = [a1[0], a1[1], p.sc, Math.atan2(a2[1] - a1[1], a2[0] - a1[0]) * .35 * Math.sign(a2[0] - a1[0] || 1)]; } }
            const kf = (T - FIN.at) / FIN.len;
            if (kf > 0) { const k = ease(Math.min(1, kf)), u = 1 - k, ax = W + 260, ay = -180, cx = W * .12, cy = H * .62, bx = home[0], by = home[1];
              const x = u * u * ax + 2 * u * k * cx + k * k * bx, y = u * u * ay + 2 * u * k * cy + k * k * by;
              const hover = clamp((T - FIN.at - FIN.len) / .7, 0, 1) * 6;   // (eases into a gentle hover)
              pos = [x, y + Math.sin(D.t * 2) * hover, 1.35 - .35 * k, kf < 1 ? -.25 * u : 0];
              if (kf >= 1 && !D.landed) { D.landed = true; shake = .9; flash = .6; rings.push({ x, y, r: 40, life: 1 }, { x, y, r: 10, life: .7 }); } }
            if (pos) place(...pos); else { D.x = D.y = -9999; }
            // you arrive: the portal behind you builds and lights, you pop out of it, and it breaks apart
            const ka = T - S0;
            if (ka < ARRIVE) {
              const pk = clamp((ka - .8) / .45, 0, 1);
              me.hide = ka < .8; me.pop = pk >= 1 ? null : .05 + .95 * (1 + 2.7 * Math.pow(pk - 1, 3) + 1.7 * Math.pow(pk - 1, 2));
              me.y = pk >= 1 ? GY : OUT.cy + 35 + (GY - OUT.cy - 35) * pk * pk;   // (out of the middle of the portal, dropping to the ground)
              if (pk >= 1 && !me.out) { me.out = true; shake = .3; for (let q = 0; q < 10; q++) trail.push({ x: me.x + rnd(-30, 30), y: GY - rnd(0, 8), life: .5, s: rnd(3, 7), dust: 1 }); rings.push({ x: me.x, y: GY - 40, r: 10, life: .5 }); }
              if (ka > .5 && ka < 1.45 && Math.random() < .7) trail.push({ x: OUT.cx + rnd(-1, 1) * 60, y: OUT.cy + rnd(-1, 1) * 80, life: .5, s: rnd(3, 6) });
            } else { me.hide = false; me.pop = null; me.y = GY; }
            // the crystals latch onto her as she passes over them (and let go as she gets far away), easing in and out
            for (const c of crystals) { const tp = cTop(c), near = D.x > -999 && T < FIN.at && Math.abs(D.x - tp.x) < 260 * (D.sc || 1), was = c.link || 0;
              c.link = was + ((near ? 1 : 0) - was) * Math.min(1, dt * (near ? 7 : 2.5));
              if (was < .4 && c.link >= .4) { sound("zap", .22); for (let q = 0; q < 6; q++) trail.push({ x: tp.x + rnd(-10, 10), y: tp.y + rnd(-10, 10), life: .5, s: rnd(3, 6) }); } }
            draw();
          }
          for (let q = motes.length - 1; q >= 0; q--) { const m = motes[q]; m.life -= dt; m.y += m.vy * dt; if (m.life <= 0) { motes.splice(q, 1); continue; }
            g.globalAlpha = Math.min(1, m.life) * .8; g.fillStyle = q % 3 ? "#c45cff" : "#f0c8ff"; g.fillRect(m.x, m.y, m.s, m.s); }
          if (flash > 0) { g.globalAlpha = flash * .55; g.fillStyle = "#e8c8ff"; g.fillRect(0, 0, W, H); flash = Math.max(0, flash - dt * 2.2); }
          // 3. she's landed: one by one the crystals charge up and fire a bolt into her, then they all surge at once
          if (D.landed && T < END + 2) {
            linkOrder().forEach((c, i) => {
              const t0 = LINK0 + i * GAP, ch = (T - t0) / .35, k = (T - t0 - .35) / .18, tp = cTop(c);
              c.charge = ch <= 0 ? 0 : k < 1 ? Math.min(1, ch) : Math.max(0, 1 - (T - t0 - .53) / .4);
              if (k > 0) c.link = Math.max(c.link || 0, ease(Math.min(1, k)));
              if (ch > 0 && !c.chs) { c.chs = 1; sound("charge", .3); }
              if (k >= 1 && !c.hit) { c.hit = 1; c.pop = 1; D.flash = .12; shake = Math.max(shake, .4); rings.push({ x: D.x, y: D.y, r: 30, life: .55 }, { x: tp.x, y: tp.y, r: 8, life: .4 }); sound("ender-link");
                for (let q = 0; q < 14; q++) trail.push({ x: D.x + rnd(-70, 70), y: D.y + rnd(-60, 60), life: .6, s: rnd(3, 8) }); }
              if (c.charge > 0) {   // (the crystal gathering power: a swelling glow, and a ring closing in on it)
                g.save(); g.globalCompositeOperation = "lighter";
                const gl = g.createRadialGradient(tp.x, tp.y, 2, tp.x, tp.y, 20 + 50 * c.charge); gl.addColorStop(0, `rgba(255,220,255,${.9 * c.charge})`); gl.addColorStop(1, "rgba(196,92,255,0)");
                g.fillStyle = gl; g.fillRect(tp.x - 80, tp.y - 80, 160, 160);
                if (k < 0) { g.strokeStyle = `rgba(240,190,255,${c.charge})`; g.lineWidth = 2 + 3 * c.charge; g.beginPath(); g.arc(tp.x, tp.y, 12 + 70 * (1 - c.charge), 0, Math.PI * 2); g.stroke(); }
                g.restore();
              }
              if (k > 0 && k < 1) {   // (the head of the bolt racing up to her)
                const e2 = ease(k), hx = tp.x + (D.x - tp.x) * e2, hy = tp.y + (D.y - tp.y) * e2;
                g.save(); g.globalCompositeOperation = "lighter"; const hg = g.createRadialGradient(hx, hy, 1, hx, hy, 34); hg.addColorStop(0, "rgba(255,255,255,1)"); hg.addColorStop(.35, "rgba(255,150,255,.8)"); hg.addColorStop(1, "rgba(196,92,255,0)");
                g.fillStyle = hg; g.fillRect(hx - 34, hy - 34, 68, 68); g.restore();
              }
            });
            if (T >= SURGE && !D.surged) { D.surged = 1; crystals.forEach(c => { c.pop = 1.8; }); flash = .9; shake = 1; D.flash = .25; themeIn(); sound("ender-surge");
              rings.push({ x: D.x, y: D.y, r: 40, life: 1.1 }, { x: D.x, y: D.y, r: 20, life: .8 }, { x: D.x, y: D.y, r: 5, life: .6 });
              for (let q = 0; q < 40; q++) trail.push({ x: D.x + rnd(-160, 160), y: D.y + rnd(-120, 120), life: .9, s: rnd(4, 10) }); }
          }
          for (const c of crystals) c.pop = Math.max(0, (c.pop || 0) - dt * 1.3);
          D.flash = Math.max(0, (D.flash || 0) - dt);
          // her trail, the dust of landing blocks, and shockwaves
          for (let q = trail.length - 1; q >= 0; q--) { const p = trail[q]; p.life -= dt; if (p.life <= 0) { trail.splice(q, 1); continue; } if (p.dust) p.y -= dt * 30;
            g.globalAlpha = p.life * 1.6; g.fillStyle = p.dust ? "#e8e4b0" : "#c45cff"; g.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
          g.globalAlpha = 1;
          for (let q = rings.length - 1; q >= 0; q--) { const r = rings[q]; r.life -= dt; r.r += dt * 900; if (r.life <= 0) { rings.splice(q, 1); continue; }
            g.strokeStyle = `rgba(220,150,255,${r.life})`; g.lineWidth = 6 * r.life; g.beginPath(); g.arc(r.x, r.y, r.r, 0, Math.PI * 2); g.stroke(); }
          if (T >= END && intro.style.visibility === "hidden") {
            // 3. she's in place: the fight is ready to begin
            if (skipped || !D.landed) { if (!D.surged) { D.surged = 1; themeIn(); } crystals.forEach(c => { c.link = 1; }); D.x = home[0]; D.y = home[1]; D.landed = true; root.classList.remove("drsummon"); }
            behindMe = null; me.hide = false; me.pop = null; clkShow();
            D.sc = 1; D.tilt = 0; D.mode = "circle"; D.glow = 1; D.a = -Math.PI / 2; if (D.beam == null || skipped) D.beam = 9;   // (her circling starts right where she is, so she glides off smoothly)
            intro.style.visibility = hud.style.visibility = "";
            intro.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 500, easing: "ease-out" });
            setTimeout(() => go.focus(), 60);
          }
          if (T >= END) { D.y = home[1] + Math.sin(D.t * 2) * 6; D.glow = Math.max(0, (D.glow || 0) - dt * .7); }   // (she hovers there while you read)
          raf = requestAnimationFrame(frame);
        }
        raf = requestAnimationFrame(frame);
      }
      size();
      draw(); drawHud();
      if (!calm) summon(); else themeIn();
      Dragon.now = { D, me, crystals, hurtDragon, end, get men() { return men; }, get balls() { return balls; } };   // (for testing)
    });
  }
  const Dragon = { fight, now: null };
  return Dragon;
})();
