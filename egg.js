/* =====================================================================
   DR. EGG DAWN: the boss at the end of The Dawnhogs (Verse 2, stage 2).
   She drained your Power Chamber and wears its power as an all-powerful aura. Real-time fight:
   - MOVE: your Dawn follows your mouse (or WASD / the arrow keys). DASH with Space (you can't be hit while dashing).
   - CLICK to fire Dawn blasts at where you click. Up close, a click is a sword strike (it hits much harder).
   - Her AURA blocks everything. After each attack she has to recharge it: her core glows and she can be hit.
   - Her attacks: homing missiles, a bomb barrage (red rings show where they land), laser sweeps (a thin line shows
     where the beam will go), and Egg Drones that chase you (click them to break them; they drop rings that heal you).
   - Your Resistance Force helps: each Dawnhog in it gives a special (keys 1 to 5, or the buttons along the bottom).
   - Press E to eat a Glawn Apple.
   Her aura grows stronger at two thirds and one third of her health.
   Egg.fight({ egg, dawn, stats, hogs, wish, sound, eatApple, fmt }) gives back a promise: true if you won.
   ===================================================================== */
const Egg = (() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const img = src => Object.assign(new Image(), { src, draggable: false });
  // each Dawnhog's special (in the order they join): what it's called and what it does
  const SPECIALS = {
    "Dawnic":      { name: "Spin Dash",     cd: 14, text: "Spin through her aura for a big hit" },
    "Dawnkles":    { name: "Aura Punch",    cd: 22, text: "Knocks her aura down" },
    "Tawn":        { name: "Tail Sweep",    cd: 16, text: "Clears every missile and bomb" },
    "Dawnmy Rose": { name: "Piko Hammer",   cd: 20, text: "Smashes her drones and stuns her" },
    "Shadawn":     { name: "Chaos Control", cd: 30, text: "Stops time for 4 seconds" },
  };

  function fight({ egg: EG, dawn, stats, hogs = [], wish = "", sound = () => {}, eatApple = () => false, fmt = n => Math.round(n), themeIn = () => {} }) {
    return new Promise(finish => {
      const F = EG.fight, slow = wish === "slow" ? 1.45 : 1;
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const root = el("div", "drfight eggfight"); root.setAttribute("role", "dialog"); root.setAttribute("aria-label", `Fight ${EG.name}`);
      const cv = el("canvas", "drcanvas"); let g = cv.getContext("2d");
      root.append(cv); document.body.append(root);
      const eggPic = img(EG.image), mePic = img(dawn.image), swordPic = img(Pix.item("sword", stats.sword?.tier || "wood"));
      const hogPics = Object.fromEntries(hogs.map(x => [x.name, img(x.image)]));
      let W = 0, H = 0, dpr = 1;
      function size() {
        dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
        cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (!placed) { me.x = W / 2; me.y = H * .78; B.x = B.tx = W / 2; B.y = B.ty = H * .3; mx = me.x; my = me.y; placed = true; }
        B.x = clamp(B.x, 60, W - 60); B.y = clamp(B.y, 60, H * .6); B.tx = clamp(B.tx, W * .15, W * .85); B.ty = clamp(B.ty, H * .24, H * .45);
      }
      const stars = Array.from({ length: 160 }, () => [Math.random(), Math.random(), Math.random() * 1.6 + .3, Math.random() * 6]);

      /* ---------- the fight's state ---------- */
      const MAXHP = stats.hearts * 2;   // in half hearts
      const me = { x: 0, y: 0, hp: MAXHP, inv: 0, dash: 0, dashCd: 0, dx: 0, dy: -1, shot: 0, swing: 0, apples: stats.apples, eat: 0, shield: wish === "shield" ? 3 : 0, spin: 0 };
      const B = { x: 0, y: 0, hp: F.hp, tx: 0, ty: 0, t: 0, mode: "move", timer: 2.2 * slow, open: 0, stun: 0, flash: 0, beam: null, next: 0, phase: 0, dead: 0, wob: 0 };
      let missiles = [], bombs = [], drones = [], shots = [], rings = [], bits = [], warns = [];
      let mx = 0, my = 0, keys = {}, kbd = false, raf = 0, last = 0, state = "intro", shake = 0, stopped = 0, placed = false, quitArmed = 0;
      const cds = Object.fromEntries(hogs.map(x => [x.name, 3]));
      const phaseOf = () => B.hp <= F.hp * F.phases[1] ? 2 : B.hp <= F.hp * F.phases[0] ? 1 : 0;
      const R = () => Math.min(W, H) * .085 + 34;   // her size

      /* ---------- the screen around the fight ---------- */
      const hud = el("div", "drhud"), boss = el("div", "drboss"), bossName = el("b", null, EG.name), bossBar = el("span", "drbar"), bossFill = el("i"), bossState = el("small", "drcryst");
      bossBar.append(bossFill); boss.append(bossName, bossBar, bossState);
      const life = el("div", "drlife"), heartsRow = el("div", "drhearts"), armorRow = el("div", "drarmor"), shieldRow = el("div", "eggshield");
      life.append(shieldRow, armorRow, heartsRow);
      const appleBtn = el("button", "drapple"); appleBtn.type = "button";
      const hint = el("p", "drhint"), quit = el("button", "drquit", "Give Up"); quit.type = "button";
      const bar = el("div", "eggspecials");
      const specialBtns = hogs.map((x, i) => {
        const sp = SPECIALS[x.name], b = el("button", "eggsp"); b.type = "button";
        b.append(Object.assign(img(x.image), { alt: "" }), el("b", null, sp.name), el("kbd", null, String(i + 1)), el("i", "eggcd"));
        b.title = sp.text; b.onclick = () => special(x.name); bar.append(b); return b;
      });
      hud.append(boss, life, appleBtn, bar, hint, quit);
      root.append(hud);
      for (let k = 0; k < Math.min(10, Math.ceil(stats.armor / 2)); k++) armorRow.append(el("i", "drarm" + (k * 2 + 1 >= stats.armor ? " half" : "")));
      function drawHud() {
        bossFill.style.width = clamp(B.hp / F.hp, 0, 1) * 100 + "%";
        boss.classList.toggle("angry", phaseOf() > 0);
        bossState.textContent = B.stun > 0 ? "Stunned! Hit her!" : B.open > 0 ? "Her aura is down! Hit her!" : ["Her aura is up", "Her aura grows stronger", "Her all-powerful aura!"][phaseOf()];
        const full = Math.floor(me.hp / 2), half = me.hp % 2, n = stats.hearts;
        if (heartsRow.childElementCount !== n) heartsRow.replaceChildren(...Array.from({ length: n }, () => el("i", "drheart")));
        [...heartsRow.children].forEach((h, k) => { h.className = "drheart" + (k < full ? "" : k === full && half ? " half" : " empty"); });
        heartsRow.classList.toggle("low", me.hp <= 4);
        if (shieldRow.childElementCount !== me.shield) shieldRow.replaceChildren(...Array.from({ length: me.shield }, () => el("i")));
        appleBtn.hidden = !stats.apples;
        appleBtn.replaceChildren(Object.assign(img(Pix.item("apple")), { alt: "" }), el("span", null, `Glawn Apple ×${me.apples}`), el("kbd", null, "E"));
        appleBtn.disabled = !me.apples || me.eat > 0 || me.hp >= MAXHP;
        hogs.forEach((x, i) => { const sp = SPECIALS[x.name], k = clamp(cds[x.name] / sp.cd, 0, 1), b = specialBtns[i]; b.disabled = k > 0; b.querySelector(".eggcd").style.height = k * 100 + "%"; });
      }
      function setHint(t) { if (hint.textContent !== t) { hint.textContent = t; hint.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 300 }); } }

      /* ---------- 1. the intro ---------- */
      const intro = el("div", "drintro eggintro");
      const pic = el("div", "drpic"); pic.append(img(EG.image));
      const how = el("ul", "drhow");
      for (const t of ["Move with your mouse (or WASD). Dash with Space: you can't be hit while dashing.",
        "Her aura blocks everything. After each attack it drops: hit her then! Click to fire, or get close for a sword strike.",
        "Dodge her missiles, bombs and lasers. Click her Egg Drones to break them: they drop rings that heal you.",
        hogs.length ? "Your Resistance Force has specials: press 1 to 5." : "Your Resistance Force is empty: no specials this time.",
        ...(stats.apples ? ["Press E to eat a Glawn Apple."] : [])]) how.append(el("li", null, t));
      const st = el("div", "drstats");
      const stat = (k, v) => { const d = el("div"); d.append(el("small", null, k), el("b", null, v)); st.append(d); };
      stat("Health", `${stats.hearts} hearts`); stat("Armor", `${stats.armor} (blocks ${Math.round(stats.block * 100)}%)`);
      stat("Sword", `${stats.sword ? stats.sword.name : "Your fists"} · ${fmt(swordDmg())}`); stat("Dawn Blasts", `${fmt(blastDmg())} damage`);
      stat("Resistance Force", hogs.length ? hogs.map(x => x.name).join(", ") : "Nobody");
      if (wish) stat("Your Wish", (EG.wishes.find(w => w.id === wish) || {}).name || wish);
      const go = el("button", "drgo", "Save the Dawnverse"); go.type = "button";
      intro.append(pic, el("h2", "drtitle", EG.name), el("p", "drwho", "Her all-powerful aura is complete. Lose, and Verse 2 starts over."), how, st, go);
      root.append(intro);
      setTimeout(() => go.focus(), 50);
      sound("rumble");
      go.onclick = () => {
        sound("arrive"); shake = .6;
        intro.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(1.05)" }], { duration: 450, fill: "forwards" }).onfinish = () => intro.remove();
        state = "play"; last = performance.now(); raf = requestAnimationFrame(loop);
        setHint("Dodge until her aura drops, then hit her!");
      };
      function swordDmg() { return stats.melee * 1.6; }
      function blastDmg() { return stats.arrow * 2; }

      /* ---------- controls ---------- */
      const onMove = e => { mx = e.clientX; my = e.clientY; kbd = false; };
      const onDown = e => {
        if (state !== "play" || e.button > 0 || e.target.closest(".drhud button")) return;
        mx = e.clientX; my = e.clientY; kbd = false; attack(e.clientX, e.clientY);
      };
      const onKey = e => {
        const k = e.key.toLowerCase();
        if (e.type === "keydown") {
          if (k === " ") { e.preventDefault(); dash(); }
          if (k === "e") eat();
          if (k === "enter" && state === "play") attack(B.x, B.y);
          if (k === "escape") giveUp();
          const n = parseInt(k, 10); if (n >= 1 && n <= hogs.length) special(hogs[n - 1].name);
          if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) { kbd = true; e.preventDefault(); }
        }
        keys[k] = e.type === "keydown";
      };
      addEventListener("pointermove", onMove); cv.addEventListener("pointerdown", onDown); addEventListener("keydown", onKey); addEventListener("keyup", onKey); addEventListener("resize", size);
      cv.addEventListener("contextmenu", e => { e.preventDefault(); dash(); });
      appleBtn.onclick = eat; quit.onclick = giveUp;
      function giveUp() {
        if (state !== "play") return;
        if (performance.now() < quitArmed) return end(false);
        quitArmed = performance.now() + 2500; quit.textContent = "Sure? Verse 2 resets"; setTimeout(() => { quit.textContent = "Give Up"; }, 2500);
      }
      function eat() {
        if (state !== "play" || !me.apples || me.eat > 0 || me.hp >= MAXHP || !eatApple()) return;
        me.apples--; me.eat = 1.2; sound("a-chomp");
      }
      function dash() {
        if (state !== "play" || me.dashCd > 0) return;
        let dx = mx - me.x, dy = my - me.y;
        if (kbd) { dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0); dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0); }
        const l = Math.hypot(dx, dy); if (l < 1) { dx = me.dx; dy = me.dy; } else { dx /= l; dy /= l; }
        me.dx = dx; me.dy = dy; me.dash = .22; me.dashCd = 1.1; sound("whoosh", .5);
      }
      const vulnerable = () => B.open > 0 || B.stun > 0;
      function attack(x, y) {
        if (state !== "play") return;
        const d = Math.hypot(B.x - me.x, B.y - me.y);
        if (d < R() + 70) {   // up close: a sword strike
          if (me.swing > 0) return;
          me.swing = .28; sound("hit");
          hurtBoss(swordDmg(), true);
          return;
        }
        // a drone under the cursor?
        const dr = drones.find(o => !o.dead && Math.hypot(o.x - x, o.y - y) < 34);
        if (dr) { if (Math.hypot(dr.x - me.x, dr.y - me.y) < 420) { smashDrone(dr); return; } }
        if (me.shot > 0) return;
        me.shot = .18;
        const a = Math.atan2(y - me.y, x - me.x);
        shots.push({ x: me.x, y: me.y, vx: Math.cos(a) * 760, vy: Math.sin(a) * 760, life: 1.4 });
        sound("a-shoot", .35);
      }
      function smashDrone(o) { o.dead = true; burst(o.x, o.y, "#ffcf3a", 14); sound("a-brick"); if (Math.random() < .6) rings.push({ x: o.x, y: o.y, life: 8 }); }
      function hurtBoss(n, melee) {
        if (B.mode === "dead") return;
        if (!vulnerable()) { B.flash = .1; sound("a-clink"); burst(B.x, B.y, "#d07bff", 6); if (melee) setHint("Her aura is up! Wait for it to drop"); return; }
        B.hp -= n; B.flash = .18; shake = Math.max(shake, melee ? .25 : .08);
        burst(B.x + rnd(-20, 20), B.y + rnd(-20, 20), melee ? "#ffe066" : "#7ad8ff", melee ? 14 : 6);
        const p = phaseOf();
        if (p > B.phase) { B.phase = p; B.open = 0; B.stun = 0; B.mode = "rage"; B.timer = 1.6; sound("surge"); shake = .8; setHint(p === 2 ? "Her ALL-POWERFUL aura! Everything is faster" : "Her aura grows stronger!"); }
        if (B.hp <= 0) die();
      }
      function hurtMe(halves) {
        if (state !== "play" || me.inv > 0 || me.dash > 0 || me.spin > 0) return;
        me.inv = 1;
        if (me.shield > 0) { me.shield--; sound("a-clink"); burst(me.x, me.y, "#7ad8ff", 12); return; }
        const n = Math.max(1, Math.round(halves * (1 - stats.block)));
        me.hp -= n; sound("hurt"); shake = Math.max(shake, .3);
        if (me.hp <= 0) { me.hp = 0; end(false); }
      }
      function special(name) {
        if (state !== "play" || !(name in cds) || cds[name] > 0) return;
        cds[name] = SPECIALS[name].cd;
        const pop = t => { setHint(`${name}: ${t}`); sound("a-power"); };
        if (name === "Dawnic") { me.spin = .55; const a = Math.atan2(B.y - me.y, B.x - me.x); me.dx = Math.cos(a); me.dy = Math.sin(a); pop("Spin Dash!"); spinHit = false; }
        if (name === "Dawnkles") { B.open = Math.max(B.open, 4); B.mode = "open"; B.beam = null; pop("Aura Punch! Her aura is down"); shake = .5; burst(B.x, B.y, "#ff4a4a", 30); }
        if (name === "Tawn") { for (const o of [...missiles, ...bombs]) burst(o.x, o.y, "#ffa22e", 6); missiles = []; bombs = []; B.beam = null; pop("Tail Sweep! Everything's cleared"); }
        if (name === "Dawnmy Rose") { for (const o of drones) if (!o.dead) smashDrone(o); B.stun = 2.5; B.beam = null; pop("Piko Hammer! She's stunned"); shake = .6; }
        if (name === "Shadawn") { stopped = 4; pop("Chaos Control! Time stops"); sound("zap"); }
      }
      let spinHit = false;

      /* ---------- her attacks ---------- */
      const speed = () => (1 + B.phase * .22) / slow;
      function choose() {
        const p = B.phase, list = ["missiles", "bombs", "laser", "drones", "missiles", "bombs"];
        if (p >= 1) list.push("laser", "combo");
        if (p >= 2) list.push("combo", "laser");
        let pick = list[Math.floor(Math.random() * list.length)];
        if (pick === B.last && Math.random() < .7) pick = list[Math.floor(Math.random() * list.length)];
        B.last = pick; return pick;
      }
      function startAttack() {
        const a = choose(); B.mode = "attack"; B.kind = a; B.shots = 0;
        if (a === "missiles") { B.shots = 3 + B.phase * 2; B.timer = .2; }
        if (a === "bombs") { const n = 6 + B.phase * 3; for (let k = 0; k < n; k++) { const near = k < 2 + B.phase; warns.push({ x: near ? me.x + rnd(-60, 60) : rnd(60, W - 60), y: near ? me.y + rnd(-60, 60) : rnd(H * .3, H - 50), r: 62, t: 1.2 * slow + k * .12 }); } B.timer = 1.6 * slow + n * .12; sound("notice"); }
        if (a === "laser") { const a0 = Math.atan2(me.y - B.y, me.x - B.x) - (Math.random() < .5 ? 1 : -1) * 1.4; B.beam = { a: a0, dir: a0 < Math.atan2(me.y - B.y, me.x - B.x) ? 1 : -1, warn: 1.1 * slow, left: (2.4 + B.phase * .6) * slow, twin: B.phase >= 2 }; B.timer = B.beam.warn + B.beam.left; sound("lasercharge"); }
        if (a === "drones") { const n = 2 + B.phase; for (let k = 0; k < n; k++) drones.push({ x: B.x + rnd(-40, 40), y: B.y + 30, vx: rnd(-120, 120), vy: rnd(40, 120), hp: 1, dead: false, t: rnd(0, 6), life: 20 }); B.timer = 1.2; sound("a-ufo"); }
        if (a === "combo") { B.shots = 3 + B.phase; B.timer = .2; const n = 4 + B.phase * 2; for (let k = 0; k < n; k++) warns.push({ x: rnd(60, W - 60), y: rnd(H * .3, H - 50), r: 58, t: 1.4 * slow + k * .15 }); }
      }
      function fireMissile() {
        const a = Math.atan2(me.y - B.y, me.x - B.x) + rnd(-.9, .9);
        missiles.push({ x: B.x, y: B.y + 20, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, life: 6, turn: 2.2 + B.phase * .5 });
        sound("a-shoot", .3);
      }

      /* ---------- 2. the loop ---------- */
      function loop(now) {
        const dt = Math.min(.05, (now - last) / 1000); last = now;
        step(dt); draw(); drawHud();
        if (state !== "over") raf = requestAnimationFrame(loop);
      }
      function step(dt) {
        shake = Math.max(0, shake - dt);
        for (const k in cds) cds[k] = Math.max(0, cds[k] - dt);
        const frozen = stopped > 0; stopped = Math.max(0, stopped - dt);
        const t = frozen ? 0 : dt;   // (Chaos Control: everything but you stands still)
        if (state === "play") {
          // you
          me.inv = Math.max(0, me.inv - dt); me.dashCd = Math.max(0, me.dashCd - dt); me.shot = Math.max(0, me.shot - dt); me.swing = Math.max(0, me.swing - dt);
          if (me.eat > 0) { me.eat -= dt; if (me.eat <= 0) { me.hp = Math.min(MAXHP, me.hp + (stats.appleHeal || 4) * 2); burst(me.x, me.y, "#ffd84a", 16); sound("a-bonus"); } }
          if (me.spin > 0) {
            me.spin -= dt; me.x += me.dx * 1100 * dt; me.y += me.dy * 1100 * dt;
            if (!spinHit && Math.hypot(B.x - me.x, B.y - me.y) < R() + 30) { spinHit = true; const was = B.open; B.open = Math.max(B.open, .01); hurtBoss(swordDmg() * 3, true); B.open = was; me.spin = 0; burst(me.x, me.y, "#2f6bff", 24); }
          } else if (me.dash > 0) { me.dash -= dt; me.x += me.dx * 900 * dt; me.y += me.dy * 900 * dt; }
          else {
            let vx = 0, vy = 0;
            if (kbd) { vx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0); vy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0); }
            else { const dx = mx - me.x, dy = my - me.y, l = Math.hypot(dx, dy); if (l > 6) { vx = dx / l * Math.min(1, l / 60); vy = dy / l * Math.min(1, l / 60); } }
            const l = Math.hypot(vx, vy); if (l > 1) { vx /= l; vy /= l; }
            me.x += vx * 380 * dt; me.y += vy * 380 * dt; if (l > .1) { me.dx = vx / Math.max(l, 1e-6); me.dy = vy / Math.max(l, 1e-6); }
          }
          me.x = clamp(me.x, 30, W - 30); me.y = clamp(me.y, 70, H - 30);
          // her
          B.flash = Math.max(0, B.flash - dt); B.wob += t;
          if (B.stun > 0) B.stun -= t;
          else if (B.mode === "move") {
            B.timer -= t;
            const k = 1 - Math.exp(-t * 1.6); B.x += (B.tx - B.x) * k; B.y += (B.ty - B.y) * k;
            if (Math.hypot(B.tx - B.x, B.ty - B.y) < 20) { B.tx = rnd(W * .2, W * .8); B.ty = rnd(H * .24, H * .45); }
            if (B.timer <= 0) startAttack();
          } else if (B.mode === "attack") {
            B.timer -= t * speed();
            if ((B.kind === "missiles" || B.kind === "combo") && B.shots > 0) { B.next -= t * speed(); if (B.next <= 0) { fireMissile(); B.shots--; B.next = .45; } }
            if (B.timer <= 0 && B.shots <= 0 && !B.beam) { B.mode = "open"; B.open = (3.6 - B.phase * .5) * (wish === "slow" ? 1.25 : 1); sound("a-power"); setHint("Her aura is down! Hit her!"); }
          } else if (B.mode === "open") {
            B.open -= t;
            if (B.open <= 0) { B.open = 0; B.mode = "move"; B.timer = rnd(1.4, 2.4) * slow / (1 + B.phase * .2); B.tx = rnd(W * .2, W * .8); B.ty = rnd(H * .24, H * .45); sound("swell"); setHint("Her aura is back up: dodge!"); }
          } else if (B.mode === "rage") { B.timer -= t; if (B.timer <= 0) { B.mode = "move"; B.timer = .6; } }
          // her laser
          if (B.beam) {
            const bm = B.beam;
            if (bm.warn > 0) { bm.warn -= t; if (bm.warn <= 0) { sound("laserblast"); shake = .3; } }
            else {
              bm.left -= t; bm.a += bm.dir * (.75 + B.phase * .2) / slow * t;
              const beams = bm.twin ? [bm.a, bm.a + Math.PI] : [bm.a];
              for (const a of beams) { const rx = me.x - B.x, ry = me.y - B.y, along = rx * Math.cos(a) + ry * Math.sin(a), off = Math.abs(-rx * Math.sin(a) + ry * Math.cos(a)); if (along > 0 && off < 22) hurtMe(3); }
              if (bm.left <= 0) B.beam = null;
            }
          }
        }
        // missiles chase you
        for (const o of missiles) {
          o.life -= t;
          const want = Math.atan2(me.y - o.y, me.x - o.x), have = Math.atan2(o.vy, o.vx); let d = want - have; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
          const sp = Math.min(520, Math.hypot(o.vx, o.vy) + 160 * t) * (wish === "slow" ? .97 : 1), na = have + clamp(d, -o.turn * t, o.turn * t);
          o.vx = Math.cos(na) * sp; o.vy = Math.sin(na) * sp; o.x += o.vx * t; o.y += o.vy * t;
          if (state === "play" && Math.hypot(o.x - me.x, o.y - me.y) < 26) { o.life = 0; hurtMe(3); burst(o.x, o.y, "#ff7a2e", 14); sound("a-boom"); }
          if (o.life <= 0 && o.x > 0) burst(o.x, o.y, "#ff7a2e", 6);
          for (const s of shots) if (s.life > 0 && Math.hypot(s.x - o.x, s.y - o.y) < 18) { s.life = 0; o.life = 0; burst(o.x, o.y, "#ffcf3a", 8); }
        }
        missiles = missiles.filter(o => o.life > 0);
        // bombs: a warning ring, then the blast
        for (const w of warns) { w.t -= t; if (w.t <= 0) { w.done = true; bombs.push({ x: w.x, y: w.y, r: w.r, life: .35 }); sound("a-boom", .5); shake = Math.max(shake, .15); if (state === "play" && Math.hypot(w.x - me.x, w.y - me.y) < w.r) hurtMe(4); } }
        warns = warns.filter(w => !w.done);
        for (const b of bombs) b.life -= dt; bombs = bombs.filter(b => b.life > 0);
        // drones
        for (const o of drones) {
          if (o.dead) continue;
          o.t += t; o.life -= t; if (o.life <= 0) { o.dead = true; burst(o.x, o.y, "#999", 8); continue; } const a = Math.atan2(me.y - o.y, me.x - o.x);
          o.vx += Math.cos(a) * 260 * t; o.vy += Math.sin(a) * 260 * t; const sp = Math.hypot(o.vx, o.vy), top = (170 + B.phase * 30) / slow; if (sp > top) { o.vx *= top / sp; o.vy *= top / sp; }
          for (const q of drones) if (q !== o && !q.dead) { const dx = o.x - q.x, dy = o.y - q.y, l = Math.hypot(dx, dy); if (l < 50 && l > .01) { o.vx += dx / l * 400 * t; o.vy += dy / l * 400 * t; } }
          o.x += o.vx * t; o.y += o.vy * t;
          if (state === "play" && Math.hypot(o.x - me.x, o.y - me.y) < 30) { hurtMe(2); o.vx *= -1.5; o.vy *= -1.5; }
          for (const s of shots) if (s.life > 0 && Math.hypot(s.x - o.x, s.y - o.y) < 24) { s.life = 0; smashDrone(o); }
          if (me.spin > 0 || me.dash > 0) if (Math.hypot(o.x - me.x, o.y - me.y) < 36) smashDrone(o);
        }
        drones = drones.filter(o => !o.dead);
        // your Dawn blasts
        for (const s of shots) {
          s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
          if (s.life > 0 && B.mode !== "dead" && Math.hypot(s.x - B.x, s.y - B.y) < R()) { s.life = 0; hurtBoss(blastDmg(), false); }
        }
        shots = shots.filter(s => s.life > 0 && s.x > -20 && s.x < W + 20 && s.y > -20 && s.y < H + 20);
        // rings heal half a heart
        for (const r of rings) { r.life -= dt; if (state === "play" && Math.hypot(r.x - me.x, r.y - me.y) < 34) { r.life = 0; if (me.hp < MAXHP) { me.hp++; sound("a-catch"); } } }
        rings = rings.filter(r => r.life > 0);
        for (const b of bits) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= .96; b.vy *= .96; }
        bits = bits.filter(b => b.life > 0);
        if (B.mode === "dead") { B.dead += dt; if (B.dead > .1 && Math.random() < .4) burst(B.x + rnd(-60, 60), B.y + rnd(-60, 60), ["#ff4a4a", "#ffcf3a", "#d07bff"][Math.floor(Math.random() * 3)], 10); if (B.dead > 3.4 && state === "dying") end(true); }
        if (state === "play") {
          if (B.beam && B.beam.warn > 0) setHint("Laser! Get out of the line");
          else if (warns.length) setHint("Bombs! Get out of the red rings");
        }
      }
      function burst(x, y, color, n = 10) { for (let k = 0; k < n; k++) { const a = rnd(0, 6.3), v = rnd(60, 280); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(.3, .8), color, r: rnd(2, 5) }); } }
      function die() { B.mode = "dead"; B.dead = 0; B.open = 0; B.beam = null; state = "dying"; missiles = []; warns = []; drones.forEach(o => o.dead = true); sound("shatter"); sound("rise"); setHint(""); }

      /* ---------- 3. drawing ---------- */
      function circlePic(pic, x, y, r, ring) {
        g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.closePath(); g.clip();
        if (pic.complete && pic.naturalWidth) g.drawImage(pic, x - r, y - r, r * 2, r * 2); else { g.fillStyle = "#333"; g.fill(); }
        g.restore();
        if (ring) { g.lineWidth = 4; g.strokeStyle = ring; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); }
      }
      function draw() {
        const sx = shake ? rnd(-1, 1) * shake * 14 : 0, sy = shake ? rnd(-1, 1) * shake * 14 : 0;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const p = phaseOf(), tint = ["#140a2a", "#22082e", "#2e0618"][p];
        const bg = g.createRadialGradient(W / 2, H * .3, 10, W / 2, H * .5, Math.max(W, H)); bg.addColorStop(0, tint); bg.addColorStop(1, "#05030a");
        g.fillStyle = bg; g.fillRect(0, 0, W, H);
        const tt = performance.now() / 1000;
        for (const [x, y, r, ph] of stars) { g.globalAlpha = .35 + .35 * Math.sin(tt * 1.5 + ph); g.fillStyle = "#fff"; g.fillRect(x * W, y * H, r, r); }
        g.globalAlpha = 1;
        g.save(); g.translate(sx, sy);
        // the arena floor: the Power Chamber's grid
        g.strokeStyle = "rgba(122,216,255,.08)"; g.lineWidth = 1;
        for (let x = 0; x < W; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
        for (let y = 0; y < H; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
        // bomb warnings and blasts
        for (const w of warns) { const k = clamp(1 - w.t / 1.4, 0, 1); g.strokeStyle = `rgba(255,60,60,${.4 + .5 * k})`; g.lineWidth = 3; g.beginPath(); g.arc(w.x, w.y, w.r, 0, Math.PI * 2); g.stroke(); g.fillStyle = `rgba(255,40,40,${.08 + .2 * k})`; g.beginPath(); g.arc(w.x, w.y, w.r * k, 0, Math.PI * 2); g.fill(); }
        for (const b of bombs) { const k = b.life / .35; const gr = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 1.2); gr.addColorStop(0, `rgba(255,240,170,${k})`); gr.addColorStop(.5, `rgba(255,120,40,${k * .8})`); gr.addColorStop(1, "rgba(255,40,40,0)"); g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y, b.r * 1.2, 0, Math.PI * 2); g.fill(); }
        // rings
        for (const r of rings) { g.globalAlpha = r.life < 2 ? (Math.sin(tt * 20) > 0 ? 1 : .3) : 1; g.strokeStyle = "#ffd84a"; g.lineWidth = 4; g.beginPath(); g.ellipse(r.x, r.y, 11 * Math.abs(Math.cos(tt * 4)) + 2, 12, 0, 0, Math.PI * 2); g.stroke(); }
        g.globalAlpha = 1;
        // her laser
        if (B.beam) {
          const bm = B.beam, beams = bm.twin ? [bm.a, bm.a + Math.PI] : [bm.a], L = Math.hypot(W, H);
          for (const a of beams) {
            g.save(); g.translate(B.x, B.y); g.rotate(a);
            if (bm.warn > 0) { g.strokeStyle = `rgba(255,80,200,${.3 + .4 * Math.sin(tt * 30) ** 2})`; g.lineWidth = 2; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); g.stroke(); g.setLineDash([]); }
            else { const gr = g.createLinearGradient(0, -26, 0, 26); gr.addColorStop(0, "rgba(255,60,200,0)"); gr.addColorStop(.5, "rgba(255,230,255,.95)"); gr.addColorStop(1, "rgba(255,60,200,0)"); g.fillStyle = gr; g.fillRect(0, -26, L, 52); }
            g.restore();
          }
        }
        // her
        if (!B.hidden && !(B.mode === "dead" && B.dead > 3)) {
          const r = R(), bob = Math.sin(B.wob * 2) * 6, x = B.x, y = B.y + bob;
          // the Egg Mobile under her
          g.fillStyle = "#c8ccd8"; g.beginPath(); g.ellipse(x, y + r * .7, r * 1.25, r * .42, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = "#8a90a0"; g.beginPath(); g.ellipse(x, y + r * .82, r * 1.1, r * .26, 0, 0, Math.PI); g.fill();
          g.fillStyle = "#ffcf3a"; for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * r * .85, y + r * .72, 6, 0, Math.PI * 2); g.fill(); }
          const flame = 10 + Math.sin(tt * 40) * 4; g.fillStyle = "rgba(122,216,255,.8)"; g.beginPath(); g.moveTo(x - 14, y + r * 1.05); g.lineTo(x, y + r * 1.05 + flame * 2); g.lineTo(x + 14, y + r * 1.05); g.fill();
          circlePic(eggPic, x, y, r, B.flash > 0 ? "#fff" : vulnerable() ? "#ffe066" : "#2a1838");
          // her aura
          if (!vulnerable() && B.mode !== "dead") {
            const col = ["208,123,255", "255,80,200", "255,50,80"][p];
            for (let k = 0; k < 3; k++) { g.strokeStyle = `rgba(${col},${.5 - k * .14})`; g.lineWidth = 5 - k; g.beginPath(); g.arc(x, y, r + 14 + k * 9 + Math.sin(tt * 4 + k) * 4, 0, Math.PI * 2); g.stroke(); }
            g.fillStyle = `rgba(${col},.12)`; g.beginPath(); g.arc(x, y, r + 30, 0, Math.PI * 2); g.fill();
          } else if (B.mode !== "dead") {
            g.strokeStyle = `rgba(255,224,102,${.5 + .4 * Math.sin(tt * 12)})`; g.lineWidth = 3; g.setLineDash([8, 8]); g.beginPath(); g.arc(x, y, r + 12, tt * 2, tt * 2 + Math.PI * 2); g.stroke(); g.setLineDash([]);
            if (B.stun > 0) { g.fillStyle = "#ffe066"; for (let k = 0; k < 3; k++) { const a = tt * 4 + k * 2.1; g.font = "bold 20px Inter, sans-serif"; g.fillText("★", x + Math.cos(a) * (r + 6) - 8, y - r - 8 + Math.sin(a) * 8); } }
          }
        }
        // drones
        for (const o of drones) {
          g.fillStyle = "#d83a3a"; g.beginPath(); g.ellipse(o.x, o.y, 22, 16, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = "#ffe066"; g.beginPath(); g.arc(o.x, o.y - 2, 6, 0, Math.PI * 2); g.fill();
          g.strokeStyle = "#ddd"; g.lineWidth = 2; g.beginPath(); g.moveTo(o.x - 24, o.y - 14 + Math.sin(o.t * 30) * 2); g.lineTo(o.x + 24, o.y - 14 - Math.sin(o.t * 30) * 2); g.stroke();
        }
        // missiles
        for (const o of missiles) {
          const a = Math.atan2(o.vy, o.vx); g.save(); g.translate(o.x, o.y); g.rotate(a);
          g.fillStyle = "rgba(255,140,40,.7)"; g.beginPath(); g.moveTo(-10, -5); g.lineTo(-22 - Math.random() * 8, 0); g.lineTo(-10, 5); g.fill();
          g.fillStyle = "#e8e8f0"; g.fillRect(-10, -5, 18, 10); g.fillStyle = "#d83a3a"; g.beginPath(); g.moveTo(8, -5); g.lineTo(15, 0); g.lineTo(8, 5); g.fill();
          g.restore();
        }
        // your blasts
        for (const s of shots) { g.fillStyle = "#7ad8ff"; g.shadowColor = "#7ad8ff"; g.shadowBlur = 12; g.beginPath(); g.arc(s.x, s.y, 6, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0; }
        // you
        if (state !== "intro") {
          const blink = me.inv > 0 && Math.sin(tt * 40) > 0;
          if (me.spin > 0) { g.strokeStyle = "#2f6bff"; g.lineWidth = 6; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(me.x, me.y, 30 + k * 4, tt * 30 + k, tt * 30 + k + 4); g.stroke(); } }
          if (me.dash > 0) { g.fillStyle = "rgba(122,216,255,.25)"; g.beginPath(); g.arc(me.x - me.dx * 30, me.y - me.dy * 30, 28, 0, Math.PI * 2); g.fill(); }
          g.globalAlpha = blink ? .4 : 1;
          circlePic(mePic, me.x, me.y, 26, me.shield ? "#7ad8ff" : "#fff");
          if (me.shield) { g.strokeStyle = "rgba(122,216,255,.6)"; g.lineWidth = 2; g.beginPath(); g.arc(me.x, me.y, 34, 0, Math.PI * 2); g.stroke(); }
          // the sword
          g.save(); g.translate(me.x, me.y); g.rotate(Math.atan2(me.dy, me.dx) + (me.swing > 0 ? -1.4 + (1 - me.swing / .28) * 2.8 : .6));
          g.imageSmoothingEnabled = false; g.drawImage(swordPic, 18, -16, 32, 32); g.imageSmoothingEnabled = true; g.restore();
          g.globalAlpha = 1;
          if (me.eat > 0) { g.fillStyle = "#ffd84a"; g.font = "18px sans-serif"; g.fillText("🍎", me.x - 10, me.y - 34); }
          // where your blasts go (and the sword range up close)
          if (!kbd && state === "play") { const near = Math.hypot(B.x - me.x, B.y - me.y) < R() + 70; g.strokeStyle = near ? "rgba(255,224,102,.7)" : "rgba(122,216,255,.5)"; g.lineWidth = 2; g.beginPath(); g.arc(mx, my, near ? 14 : 9, 0, Math.PI * 2); g.stroke(); }
        }
        for (const b of bits) { g.globalAlpha = clamp(b.life * 2, 0, 1); g.fillStyle = b.color; g.fillRect(b.x - b.r / 2, b.y - b.r / 2, b.r, b.r); }
        g.globalAlpha = 1;
        g.restore();
        if (stopped > 0) { g.fillStyle = `rgba(120,120,160,${.18 + .06 * Math.sin(tt * 6)})`; g.fillRect(0, 0, W, H); }
        if (me.hp <= 4 && state === "play") { const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .7); v.addColorStop(0, "rgba(255,0,0,0)"); v.addColorStop(1, `rgba(255,0,0,${.25 + .1 * Math.sin(tt * 6)})`); g.fillStyle = v; g.fillRect(0, 0, W, H); }
      }

      /* ---------- 4. the end ---------- */
      function end(won) {
        if (state === "over" || state === "end") return;
        state = "end";
        sound(won ? "win" : "lose");
        const card = el("div", "drend" + (won ? " won" : " lost"));
        const ok = el("button", "drgo", "Continue"); ok.type = "button";
        card.append(el("h2", null, won ? "Dawnverse Saved!" : "The Dawnverse Has Fallen"), el("p", null, won ? `You beat ${EG.name}!` : `${EG.name}'s aura was too strong this time.`), ok);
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
      /* ---------- 0. her entrance: she flies onto your screen, a giant aura builds around her until your game shatters, and her
         arena opens up around her (it always plays in full) ---------- */
      function entrance() {
        const ARRIVE = 1.4, AURA = 3.6, OPEN = 4.25, DONE = 5.7;
        root.classList.add("drsummon"); intro.style.visibility = "hidden"; hud.style.visibility = "hidden"; B.hidden = true;
        const home = [B.x, B.y], ease = k => 1 - Math.pow(1 - k, 3);
        let shot = null, T = -1, prev = 0, skipped = false, boomed = false, opened = false, fl = 0;
        const shards = [], sparks = [], cracks = [];
        // the arena, drawn once to reveal (without her: she's drawn on top)
        const ac = el("canvas"); ac.width = cv.width; ac.height = cv.height;
        const arena = () => { const keep = g; g = ac.getContext("2d"); draw(); g = keep; };
        function her(x, y, r, aura, tt) {
          // the giant aura: layers of rings, a glow and swirling energy
          if (aura > 0) {
            g.save(); g.globalCompositeOperation = "lighter";
            const gl = g.createRadialGradient(x, y, r * .8, x, y, r + aura); gl.addColorStop(0, "rgba(208,123,255,.55)"); gl.addColorStop(.5, "rgba(255,80,200,.25)"); gl.addColorStop(1, "rgba(208,123,255,0)");
            g.fillStyle = gl; g.fillRect(x - r - aura, y - r - aura, (r + aura) * 2, (r + aura) * 2);
            for (let k = 0; k < 6; k++) { const rr = r + 14 + (aura * (k + 1) / 6) + Math.sin(tt * 5 + k) * 6; g.strokeStyle = `rgba(${k % 2 ? "255,80,200" : "208,123,255"},${.55 - k * .07})`; g.lineWidth = 6 - k * .7;
              g.beginPath(); g.arc(x, y, rr, tt * (k % 2 ? 1.5 : -1.2), tt * (k % 2 ? 1.5 : -1.2) + Math.PI * 1.7); g.stroke(); }
            g.restore();
          }
          g.fillStyle = "#c8ccd8"; g.beginPath(); g.ellipse(x, y + r * .7, r * 1.25, r * .42, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = "#8a90a0"; g.beginPath(); g.ellipse(x, y + r * .82, r * 1.1, r * .26, 0, 0, Math.PI); g.fill();
          g.fillStyle = "#ffcf3a"; for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * r * .85, y + r * .72, 6, 0, Math.PI * 2); g.fill(); }
          const flame = 10 + Math.sin(tt * 40) * 4; g.fillStyle = "rgba(122,216,255,.8)"; g.beginPath(); g.moveTo(x - 14, y + r * 1.05); g.lineTo(x, y + r * 1.05 + flame * 2.4); g.lineTo(x + 14, y + r * 1.05); g.fill();
          circlePic(eggPic, x, y, r, "#2a1838");
        }
        function breakUp(cx, cy) {   // the screen picture, cut into shards that fly away from her
          const cols = 12, rows = 8, cw = W / cols, ch = H / rows, pts = [];
          for (let i = 0; i <= cols; i++) { pts[i] = []; for (let j = 0; j <= rows; j++) pts[i][j] = [i * cw + (i % cols ? rnd(-.35, .35) * cw : 0), j * ch + (j % rows ? rnd(-.35, .35) * ch : 0)]; }
          for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
            const a = pts[i][j], b = pts[i + 1][j], c = pts[i + 1][j + 1], d = pts[i][j + 1];
            for (const tri of (Math.random() < .5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]])) {
              const mx2 = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, my2 = (tri[0][1] + tri[1][1] + tri[2][1]) / 3, ang = Math.atan2(my2 - cy, mx2 - cx), dist = Math.hypot(mx2 - cx, my2 - cy), sp = 500 + 900 * (1 - Math.min(1, dist / Math.hypot(W, H))) + rnd(0, 300);
              shards.push({ poly: tri.map(([x, y]) => [x - mx2, y - my2]), x: mx2, y: my2, x0: mx2, y0: my2, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 150, rot: 0, spin: rnd(-6, 6), sc: 1 });
            }
          }
        }
        const skip = () => { if (T >= 0 && T < DONE - .2) { skipped = true; T = DONE - .2; if (!opened) { opened = true; arena(); themeIn(); } } };
        function frame(now) {
          if (state !== "intro") return;
          const dt = Math.min(.05, (now - prev) / 1000); prev = now; T += dt; const tt = now / 1000;
          g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
          // where she is and how big her aura is
          let x, y, r = R() * 1.45, aura = 0;
          if (T < ARRIVE) { const k = ease(Math.max(0, T) / ARRIVE), u = 1 - k, ax = W + 220, ay = -160, cxp = W * .7, cyp = H * .75, bx = W / 2, by = H * .42;
            x = u * u * ax + 2 * u * k * cxp + k * k * bx; y = u * u * ay + 2 * u * k * cyp + k * k * by; r *= .6 + .4 * k;
            if (T > 0) for (let q = 0; q < 3; q++) sparks.push({ x: x + rnd(-10, 10), y: y + r * 1.1, vx: rnd(-60, 60), vy: rnd(60, 160), life: .5, c: Math.random() < .5 ? "#7ad8ff" : "#ffcf3a", s: rnd(3, 6) }); }
          else if (T < OPEN) { x = W / 2; y = H * .42 + Math.sin(tt * 3) * 6; aura = T < AURA ? Math.pow((T - ARRIVE) / (AURA - ARRIVE), 1.6) * Math.hypot(W, H) * .55 : Math.hypot(W, H) * .55 * (1 - ease(Math.min(1, (T - AURA) / .6)) * .85); }
          else { const k = ease(Math.min(1, (T - OPEN) / 1.1)); x = W / 2 + (home[0] - W / 2) * k; y = H * .42 + (home[1] - H * .42) * k + Math.sin(tt * 3) * 6 * (1 - k); r = R() * (1.45 - .45 * k); aura = Math.hypot(W, H) * .55 * .15 * (1 - k); }
          const quake = T > ARRIVE && T < AURA ? Math.pow((T - ARRIVE) / (AURA - ARRIVE), 2) * 14 : T >= AURA && T < AURA + .4 ? 18 : 0;
          const qx = rnd(-1, 1) * quake, qy = rnd(-1, 1) * quake;
          // the back: your game (then the void, then her arena opening up from where she is)
          if (T >= AURA) { g.fillStyle = "#05030a"; g.fillRect(0, 0, W, H); }
          if (T >= OPEN) {
            if (!opened) { opened = true; arena(); sound("rise"); themeIn(); }
            const k = ease(Math.min(1, (T - OPEN) / 1)), rad = k * Math.hypot(W, H);
            g.save(); g.beginPath(); g.arc(W / 2, H * .42, rad, 0, Math.PI * 2); g.clip(); g.drawImage(ac, 0, 0, W, H); g.restore();
            g.strokeStyle = `rgba(122,216,255,${.8 * (1 - k)})`; g.lineWidth = 4; g.beginPath(); g.arc(W / 2, H * .42, rad, 0, Math.PI * 2); g.stroke();
          }
          if (T < AURA) {
            if (shot) g.drawImage(shot, qx, qy, W, H);
            const dim = T < 0 ? 0 : Math.min(.45, Math.max(0, T - ARRIVE) * .2); g.fillStyle = `rgba(20,6,30,${dim})`; g.fillRect(0, 0, W, H);
            // cracks spreading from her as the aura gets too strong
            if (T > AURA - .9) { const k = (T - (AURA - .9)) / .9;
              if (cracks.length === 0) for (let q = 0; q < 16; q++) { const a = q / 16 * Math.PI * 2 + rnd(-.15, .15), pts2 = [[0, 0]]; let px = 0, py = 0; for (let s2 = 0; s2 < 9; s2++) { px += Math.cos(a + rnd(-.4, .4)) * Math.hypot(W, H) / 16; py += Math.sin(a + rnd(-.4, .4)) * Math.hypot(W, H) / 16; pts2.push([px, py]); } cracks.push(pts2); }
              g.save(); g.translate(W / 2 + qx, H * .42 + qy); g.lineCap = "round";
              for (const c2 of cracks) { const n = Math.ceil(c2.length * k); for (const [w, col] of [[4, "rgba(0,0,0,.6)"], [1.6, "rgba(255,230,255,.95)"]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); c2.slice(0, n).forEach(([px, py], q) => q ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke(); } }
              g.restore(); }
          } else {
            if (!boomed) { boomed = true; fl = 1; if (shot) breakUp(W / 2, H * .42); sound("shatter"); sound("a-boom"); root.classList.remove("drsummon"); }
            for (const sh of shards) { sh.vy += 900 * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.rot += sh.spin * dt; sh.sc = Math.min(1.8, sh.sc + dt * .9);
              if (sh.x < -300 || sh.x > W + 300 || sh.y > H + 300) continue;
              g.save(); g.translate(sh.x, sh.y); g.rotate(sh.rot); g.scale(sh.sc, sh.sc); g.beginPath(); sh.poly.forEach(([px, py], q) => q ? g.lineTo(px, py) : g.moveTo(px, py)); g.closePath();
              g.save(); g.clip(); g.drawImage(shot, -sh.x0, -sh.y0, W, H); g.restore(); g.strokeStyle = "rgba(255,220,255,.8)"; g.lineWidth = 1.5 / sh.sc; g.stroke(); g.restore(); }
          }
          // energy being pulled into her while the aura builds, and sparks
          if (T > ARRIVE && T < AURA && Math.random() < .9) { const a = rnd(0, Math.PI * 2), d = Math.hypot(W, H) * .5; sparks.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, tx: x, ty: y, life: .7, c: Math.random() < .5 ? "#d07bff" : "#ff50c8", s: rnd(3, 7), pull: true }); }
          for (let q = sparks.length - 1; q >= 0; q--) { const sp = sparks[q]; sp.life -= dt; if (sp.life <= 0) { sparks.splice(q, 1); continue; }
            if (sp.pull) { sp.x += (sp.tx - sp.x) * Math.min(1, dt * 4); sp.y += (sp.ty - sp.y) * Math.min(1, dt * 4); } else { sp.x += sp.vx * dt; sp.y += sp.vy * dt; }
            g.globalAlpha = Math.min(1, sp.life * 2); g.fillStyle = sp.c; g.fillRect(sp.x - sp.s / 2, sp.y - sp.s / 2, sp.s, sp.s); }
          g.globalAlpha = 1;
          // lightning crackling in her aura
          if (aura > 80 && T < AURA + .3 && Math.random() < .35) { g.save(); g.globalCompositeOperation = "lighter"; g.strokeStyle = "rgba(255,200,255,.9)"; g.lineWidth = 2; g.beginPath(); let a = rnd(0, Math.PI * 2), px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; g.moveTo(px, py);
            for (let q = 0; q < 7; q++) { px += Math.cos(a + rnd(-.8, .8)) * aura / 7; py += Math.sin(a + rnd(-.8, .8)) * aura / 7; g.lineTo(px, py); } g.stroke(); g.restore(); }
          if (T >= 0) her(x + (T < AURA ? qx * .3 : 0), y + (T < AURA ? qy * .3 : 0), r, aura, tt);
          if (fl > 0) { g.fillStyle = `rgba(255,230,255,${fl * .7})`; g.fillRect(0, 0, W, H); fl = Math.max(0, fl - dt * 2.4); }
          if (T >= DONE) {   // she's in place: the fight is ready
            root.classList.remove("drsummon"); B.hidden = false;
            intro.style.visibility = hud.style.visibility = ""; draw(); drawHud();
            intro.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 500, easing: "ease-out" });
            setTimeout(() => go.focus(), 60);
            return;
          }
          raf = requestAnimationFrame(frame);
        }
        // a picture of your screen first (it's what shatters), then she comes
        const start = () => { if (T >= 0) return; T = 0; prev = performance.now(); sound("egg-summon"); raf = requestAnimationFrame(frame); };
        const fixShot = c => {   // (the snapshot can miss photos: paint the real ones back in)
          try { const g2 = c.getContext("2d"), k = c.width / innerWidth;
            for (const im of document.querySelectorAll("img")) { const r2 = im.getBoundingClientRect(); if (r2.width < 40 || r2.bottom < 0 || r2.top > innerHeight || !im.complete || !im.naturalWidth || root.contains(im)) continue;
              const s2 = Math.max(r2.width / im.naturalWidth, r2.height / im.naturalHeight), sw = r2.width / s2, sh2 = r2.height / s2;
              g2.save(); g2.scale(k, k); g2.beginPath(); g2.rect(r2.left, r2.top, r2.width, r2.height); g2.clip(); g2.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh2) / 2, sw, sh2, r2.left, r2.top, r2.width, r2.height); g2.restore(); }
          } catch { /* leave it */ }
          return c;
        };
        // she starts flying in right away over your real screen; the picture is taken meanwhile (she isn't in it) and used from then on
        if (typeof Dust !== "undefined") Dust.capture().then(c => { shot = fixShot(c); }, () => {});
        start();
      }
      size(); draw(); drawHud();
      if (!calm) { g.clearRect(0, 0, W, H); entrance(); } else themeIn();   // (a clear canvas while your screen is pictured)
      Egg.now = { B, me, hurtBoss, end, special, step, choose, get missiles() { return missiles; }, get drones() { return drones; } };   // (for testing)
    });
  }
  const Egg = { fight, now: null, SPECIALS };
  return Egg;
})();
