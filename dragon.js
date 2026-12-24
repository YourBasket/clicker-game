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
   - ENDERMEN show up. Don't keep your cursor on one, or it gets angry and comes for you. Click an angry one
     a few times (up close) to get rid of it; it drops an orb that heals you.
   - Press E (or the apple button) to eat a Golden Apple and heal.
   Below half her health she gets angry: faster, more fireballs, shorter perches.
   Dragon.fight({ dragon, dawn, stats, sound, eatApple, fmt }) gives back a promise: true if you won.
   ===================================================================== */
const Dragon = (() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const img = src => Object.assign(new Image(), { src, draggable: false });

  function fight({ dragon: DR, dawn, stats, sound = () => {}, eatApple = () => false, fmt = n => Math.round(n) }) {
    return new Promise(finish => {
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const root = el("div", "drfight"); root.setAttribute("role", "dialog"); root.setAttribute("aria-label", `Fight the ${DR.name}`);
      const cv = el("canvas", "drcanvas"), g = cv.getContext("2d");
      root.append(cv);
      document.body.append(root);
      const dragonPic = img(DR.image), mePic = img(dawn.image);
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
      if (matchMedia("(pointer: coarse)").matches) { const j = el("button", "drjump", "Jump"); j.type = "button"; j.onpointerdown = e => { e.preventDefault(); jump(); }; hud.append(j); }   // phones and tablets: a Jump button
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
        appleBtn.replaceChildren(Object.assign(img(Pix.item("apple")), { alt: "" }), el("span", null, `Golden Apple ×${me.apples}`), el("kbd", null, "E"));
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
        "When she perches in the middle, get under her and click her to strike with your sword.", "Dodge her fireballs, her breath and her dives. Don't stare at the Endermen.",
        "Press E to eat a Golden Apple."]) how.append(el("li", null, t));
      const st = el("div", "drstats");
      const stat = (k, v) => { const d = el("div"); d.append(el("small", null, k), el("b", null, v)); st.append(d); };
      stat("Health", `${stats.hearts} hearts`); stat("Armor", `${stats.armor} (blocks ${Math.round(stats.block * 100)}%)`);
      stat("Sword", `${stats.sword ? stats.sword.name : "Your fists"} · ${fmt(stats.melee)}`); stat("Arrows", `${fmt(stats.arrow)} damage`);
      stat("Golden Apples", String(stats.apples));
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
        click(e.clientX, e.clientY);
      };
      const onKey = e => {
        const k = e.key.toLowerCase();
        if (e.type === "keydown") {
          if (k === " " || k === "w" || k === "arrowup") { e.preventDefault(); jump(); }
          if (k === "e") eat();
          if (k === "enter" && state === "play") click(D.x, D.y);
          if (k === "escape" && state === "play") giveUp();
        }
        keys[k] = e.type === "keydown";
      };
      addEventListener("pointermove", onMove); cv.addEventListener("pointerdown", onDown); addEventListener("keydown", onKey); addEventListener("keyup", onKey); addEventListener("resize", size);
      appleBtn.onclick = eat; quit.onclick = giveUp;
      function jump() { if (state === "play" && me.y >= GY - .5) { me.vy = -620; sound("whoosh", .4); } }
      function eat() {
        if (state !== "play" || !me.apples || me.eat > 0 || me.hp >= MAXHP || !eatApple()) return;
        me.apples--; me.eat = 1.1; sound("a-chomp");
      }
      function giveUp() { if (state === "play") end(false); }
      // a click: sword strike if she's perched right above you, a hit on an angry Enderman next to you, or an arrow
      function click(x, y) {
        const near = Math.abs(D.x - me.x) < 170 && D.mode === "perch";
        if (near && Math.hypot(x - D.x, y - D.y) < 120) { if (me.swing <= 0) strike(); return; }   // (one swing at a time)
        const man = men.find(m => m.angry && Math.hypot(x - m.x, y - (GY - 60)) < 60 && Math.abs(m.x - me.x) < 150);
        if (man) { hitMan(man); return; }
        if (me.shot > 0) return;
        me.shot = .28; me.face = x >= me.x ? 1 : -1;
        const sx = me.x, sy = me.y - 40, a = Math.atan2(y - sy, x - sx);
        arrows.push({ x: sx, y: sy, vx: Math.cos(a) * 980, vy: Math.sin(a) * 980, life: 1.6 });
        sound("a-shoot", .5);
      }
      function strike() {
        me.swing = .32; me.face = D.x >= me.x ? 1 : -1;
        hurtDragon(stats.melee, true);
        sound("hit");
      }
      function hurtDragon(n, big) {
        if (D.mode === "dead") return;
        D.hp = Math.max(0, D.hp - n); D.flash = .15; shake = big ? .25 : .08;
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
        update(dt); draw(dt); drawHud();
        if (state !== "over") raf = requestAnimationFrame(loop);
      }
      function update(dt) {
        D.t += dt; shake = Math.max(0, shake - dt);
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
          b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
          if (state === "play" && Math.hypot(b.x - me.x, b.y - (me.y - 35)) < 34) { b.life = 0; hurtMe(5, "ball"); burst(b.x, b.y, "#c45cff"); }
          else if (b.y >= GY - 6) { b.life = 0; clouds.push({ x: b.x, r: 70, life: 4.5 }); burst(b.x, GY - 6, "#c45cff", 14); sound("a-boom", .5); if (Math.abs(b.x - me.x) < 55 && me.y > GY - 60) hurtMe(4, "ball"); }
        }
        balls = balls.filter(b => b.life > 0);
        for (const c of clouds) { c.life -= dt; if (state === "play" && Math.abs(c.x - me.x) < c.r * .8 && me.y > GY - 50) { c.tick = (c.tick || 0) - dt; if (c.tick <= 0) { hurtMe(1, "cloud"); c.tick = .55; } } }
        clouds = clouds.filter(c => c.life > 0);
        // arrows: break crystals, hurt her
        for (const a of arrows) {
          a.vy += 300 * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.life -= dt;
          for (const c of crystals) { if (!c.alive) continue; const p = cTop(c); if (Math.hypot(a.x - p.x, a.y - p.y) < 26) { c.alive = false; a.life = 0; burst(p.x, p.y, "#ff7aff", 26); shake = .3; sound("shatter", .8); } }
          if (a.life > 0 && D.mode !== "dead" && Math.hypot(a.x - D.x, a.y - D.y) < 70) { a.life = 0; hurtDragon(stats.arrow, false); sound("pierce", .4); }
          if (a.y > GY || a.x < -50 || a.x > W + 50) a.life = 0;
        }
        arrows = arrows.filter(a => a.life > 0);
        // Endermen: they wander; staring at one makes it angry
        nextMan -= dt;
        if (state === "play" && nextMan <= 0 && men.filter(m => !m.gone).length < 2) { const x = rnd(60, W - 60); men.push({ x, hp: 3, angry: false, t: 0, dir: Math.random() < .5 ? -1 : 1, flash: 0 }); burst(x, GY - 60, "#c45cff", 14); sound("zap", .4); nextMan = rnd(14, 20); }
        for (const m of men) {
          if (m.gone) continue;
          m.t += dt; m.flash = Math.max(0, m.flash - dt);
          const looked = Math.abs(mx - m.x) < 26 && my > GY - 150 && my < GY;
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
            : men.some(m => m.angry) ? "An angry Enderman! Click it up close"
            : crystalsLeft() ? "Shoot the End Crystals on the pillars: they heal her"
            : me.hp <= 6 && me.apples ? "Low health! Press E to eat a Golden Apple" : "Shoot her as she flies, and wait for her to perch");
        }
      }
      const G_APPLE = stats.appleHeal || 4;
      function spit(off = 0) {
        if (state !== "play") return;
        const tx = clamp(me.x + off + rnd(-30, 30), 20, W - 20), ty = GY - 10, a = Math.atan2(ty - D.y, tx - D.x), sp = angry() ? 470 : 390;
        balls.push({ x: D.x, y: D.y + 20, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 4 });
        sound("zap", .5);
      }
      function die() { D.mode = "dead"; D.dead = 0; state = "dying"; sound("lose", .1); sound("rise"); hint.textContent = ""; }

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
          if (D.mode !== "dead" && D.mode !== "perch") { g.strokeStyle = "rgba(255,140,255,.35)"; g.lineWidth = 3; g.setLineDash([8, 6]); g.lineDashOffset = -D.t * 40; g.beginPath(); g.moveTo(t.x, t.y); g.lineTo(D.x, D.y); g.stroke(); g.setLineDash([]); }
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
        // Endermen
        for (const m of men) {
          const x = m.x, y = GY, tw = Math.sin(m.t * 6) * 3;
          g.fillStyle = m.flash ? "#fff" : "#0c0810";
          g.fillRect(x - 3 - 8, y - 70, 6, 70 + tw); g.fillRect(x + 8 - 3, y - 70, 6, 70 - tw);
          g.fillRect(x - 14, y - 120, 28, 52); g.fillRect(x - 15, y - 148, 30, 30);
          g.fillRect(x - 22, y - 118, 6, 56); g.fillRect(x + 16, y - 118, 6, 56);
          g.fillStyle = m.angry ? "#ff4ad8" : "#d070ff"; g.fillRect(x - 12, y - 134, 9, 3); g.fillRect(x + 3, y - 134, 9, 3);
          if (m.angry) { g.fillStyle = "#ffffff"; g.fillRect(x - 8, y - 126, 16, 6); }
          if ((m.stare || 0) > .1 && !m.angry) { g.strokeStyle = `rgba(255,80,220,${m.stare})`; g.lineWidth = 2; g.strokeRect(x - 26, y - 154, 52, 156); }
        }
        // XP orbs
        for (const o of orbs) { const gr = g.createRadialGradient(o.x, o.y, 1, o.x, o.y, 14); gr.addColorStop(0, "#f8ff9a"); gr.addColorStop(1, "rgba(120,255,60,0)"); g.fillStyle = gr; g.fillRect(o.x - 14, o.y - 14, 28, 28); }
        // you
        drawMe();
        // arrows and fireballs
        g.strokeStyle = "#e8e0d0"; g.lineWidth = 2.5;
        for (const a of arrows) { const l = Math.hypot(a.vx, a.vy); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x - a.vx / l * 22, a.y - a.vy / l * 22); g.stroke(); }
        for (const b of balls) { const gr = g.createRadialGradient(b.x, b.y, 2, b.x, b.y, 26); gr.addColorStop(0, "#fff"); gr.addColorStop(.3, "#d070ff"); gr.addColorStop(1, "rgba(120,20,200,0)"); g.fillStyle = gr; g.fillRect(b.x - 26, b.y - 26, 52, 52); }
        for (const b of bits) { g.globalAlpha = clamp(b.life * 1.6, 0, 1) * (b.soft ? .5 : 1); g.fillStyle = b.c; g.fillRect(b.x - b.s / 2, b.y - b.s / 2, b.s, b.s); }
        g.globalAlpha = 1;
        // the death beams when she falls
        if (D.mode === "dead") {
          g.save(); g.translate(D.x, D.y); g.globalCompositeOperation = "lighter";
          for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 + D.dead * .7, len = 200 + D.dead * 260; g.fillStyle = `rgba(255,${180 + k * 4},255,${.18})`; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - .05) * len, Math.sin(a - .05) * len); g.lineTo(Math.cos(a + .05) * len, Math.sin(a + .05) * len); g.fill(); }
          g.restore();
        }
        if (me.hurt > 0) { g.fillStyle = `rgba(255,0,0,${me.hurt * .5})`; g.fillRect(-20, -20, W + 40, H + 40); }
        g.restore();
      }
      function drawDragon() {
        if (D.mode === "dead" && D.dead > 3.2) return;
        const R = 80, flap = Math.sin(D.t * (D.mode === "perch" ? 3 : 7)) * (D.mode === "perch" ? .15 : .55), sc = D.mode === "dead" ? Math.max(.1, 1 - D.dead / 3.4) : 1;
        g.save(); g.translate(D.x, D.y); g.scale(sc, sc);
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
        const x = me.x, y = me.y, S = 58, blink = me.inv > 0 && Math.floor(me.inv * 20) % 2;
        if (blink) g.globalAlpha = .5;
        g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(x, GY + 3, 26, 6, 0, 0, Math.PI * 2); g.fill();
        g.save(); g.translate(x, y - S / 2 - 6);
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
        removeEventListener("pointermove", onMove); removeEventListener("keydown", onKey); removeEventListener("keyup", onKey); removeEventListener("resize", size);
        root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" }).onfinish = () => { root.remove(); finish(won); };
      }
      size();
      draw(); drawHud();
      Dragon.now = { D, me, crystals, men, hurtDragon, end };   // (for testing)
    });
  }
  const Dragon = { fight, now: null };
  return Dragon;
})();
