/* =====================================================================
   DAWNOS RETURNS: the boss at the end of The Adawngers (Verse 2, stage 3).
   You summoned her with the five David Stones, and now they're your powers. Real-time fight:
   - MOVE: your Dawn follows your mouse or finger (or WASD / the arrow keys). DASH with Space or a right click.
   - CLICK or TAP to fire Dawn blasts. Glowing cracks on Dawnos take much more damage.
   - THE STONES (keys 1 to 5, or the buttons along the bottom), each with its own way to use it:
       Heaven Stone: heals you and clears what's around you.
       Monika Stone: stops time for a few seconds.
       Danny Stone: HOLD it to charge a beam, let go to fire. The longer you hold, the harder it hits.
       Joey Stone: shows five weak spots on her: tap them all before they fade.
       Chloe Stone: a mirror around you that sends her shots back at her.
   - HER ATTACKS: stone volleys, gauntlet slams (red rings show where), and the Snap: a wave from her hand with one safe gap.
     From 60% health she tries to rip a stone away from you (mash it to hold on); from 30% meteors rain down (tap them to smash them).
   - At zero health she isn't beaten yet: SEAL HER by pressing the stones in the order they light up.
   Dawnos2.fight({ boss, dawn, stats, stones, sound, fmt }) gives back a promise: true if you won.
   ===================================================================== */
const Dawnos2 = (() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const img = src => Object.assign(new Image(), { src, draggable: false });
  // each stone's power: its name, what it does, and how long until it can be used again
  const POWERS = [
    { name: "Heaven's Light",  cd: 20, text: "Heals you and clears what's around you" },
    { name: "Time Lock",       cd: 26, text: "Stops time for 4 seconds" },
    { name: "Power Surge",     cd: 16, text: "Hold to charge a beam, let go to fire" },
    { name: "Soul Sight",      cd: 22, text: "Shows 5 weak spots: tap them all" },
    { name: "Reality Mirror",  cd: 15, text: "Sends her shots back at her" },
  ];

  function fight({ boss: BS, dawn, stats, stones, sound = () => {}, fmt = n => Math.round(n), onPhase = () => {} }) {
    return new Promise(finish => {
      const F = BS.fight;
      const root = el("div", "drfight dnfight"); root.setAttribute("role", "dialog"); root.setAttribute("aria-label", `Fight ${BS.name}`);
      const cv = el("canvas", "drcanvas"), g = cv.getContext("2d");
      root.append(cv); document.body.append(root);
      const bossPic = img(BS.image), mePic = img(dawn.image);
      let W = 0, H = 0, dpr = 1, placed = false;
      function size() {
        dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
        cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (!placed) { me.x = W / 2; me.y = H * .76; mx = me.x; my = me.y; B.x = B.tx = W / 2; B.y = B.ty = H * .26; placed = true; }
        B.tx = clamp(B.tx, W * .2, W * .8); me.x = clamp(me.x, 30, W - 30); me.y = clamp(me.y, H * .42, H - 120);
      }
      const stars = Array.from({ length: 180 }, () => [Math.random(), Math.random(), Math.random() * 1.6 + .3, Math.random() * 6]);

      /* ---------- the fight's state ---------- */
      const MAXHP = stats.hearts * 2;   // in half hearts
      const me = { x: 0, y: 0, hp: MAXHP, guard: stats.guard || 0, inv: 0, dash: 0, dashCd: 0, dx: 0, dy: -1, shot: 0, mirror: 0, charge: -1 };
      const B = { x: 0, y: 0, tx: 0, ty: 0, hp: F.hp, t: 0, next: 2.4, flash: 0, phase: 0, mode: "fight", grab: null, sealT: 0, wob: 0 };
      let orbs = [], slams = [], waves = [], meteors = [], shots = [], beams = [], bits = [], weak = [], texts = [];
      let mx = 0, my = 0, keys = {}, kbd = false, raf = 0, last = 0, state = "intro", shake = 0, frozen = 0, quitArmed = 0, flashScreen = 0;
      // the cool stuff: her entrance, the slow motion and banner when a phase starts, lightning, and the seal's finale
      let enter = 0, slowmo = 0, banner = null, bolt = 0, sealBurst = false, cracks = [], neb = null, nebT = -1;
      const debris = Array.from({ length: 14 }, () => ({ x: Math.random(), y: Math.random(), r: 4 + Math.random() * 14, s: .02 + Math.random() * .05, a: Math.random() * 6, spin: (Math.random() - .5) * 2 }));
      const cds = POWERS.map(() => 2), lost = POWERS.map(() => 0);   // (cooldowns, and a stone she ripped away for a while)
      const phaseOf = () => B.hp <= F.hp * F.phases[1] ? 2 : B.hp <= F.hp * F.phases[0] ? 1 : 0;
      const R = () => Math.min(W, H) * .11 + 36;   // her size

      /* ---------- the screen around the fight ---------- */
      const hud = el("div", "drhud"), bossBox = el("div", "drboss"), bossName = el("b", null, BS.name), bossBar = el("span", "drbar"), bossFill = el("i"), bossState = el("small", "drcryst");
      bossBar.append(bossFill); bossBox.append(bossName, bossBar, bossState);
      const life = el("div", "drlife"), heartsRow = el("div", "drhearts"), guardRow = el("div", "eggshield dnguard"); life.append(guardRow, heartsRow);
      const hint = el("p", "drhint"), quit = el("button", "drquit", "Give Up"); quit.type = "button";
      const bar = el("div", "eggspecials dnstones");
      const stoneBtns = stones.map((st, i) => {
        const b = el("button", "eggsp dnsp"); b.type = "button"; b.style.setProperty("--gc", st.color);
        const gem = el("i", "gem"); gem.style.setProperty("--gc", st.color);
        b.append(gem, el("b", null, POWERS[i].name), el("kbd", null, String(i + 1)), el("i", "eggcd"), el("span", "dngrab"));
        b.title = `${st.name}: ${POWERS[i].text}`;
        // the Danny Stone is held down; the rest are pressed
        b.addEventListener("pointerdown", e => { e.preventDefault(); press(i); });
        b.addEventListener("pointerup", () => release(i)); b.addEventListener("pointerleave", () => release(i)); b.addEventListener("pointercancel", () => release(i));
        b.addEventListener("click", e => { if (e.detail === 0) { press(i); release(i); } });   // (the keyboard's Enter)
        bar.append(b); return b;
      });
      hud.append(bossBox, life, bar, hint, quit);
      root.append(hud);
      function drawHud() {
        bossFill.style.width = clamp(B.hp / F.hp, 0, 1) * 100 + "%";
        bossBox.classList.toggle("angry", phaseOf() > 0);
        bossState.textContent = B.mode === "seal" ? "SEAL HER! Press the stones in order" : B.grab ? "She's grabbing a stone! Mash it!" : frozen > 0 ? "Time is stopped!" : ["Hit the glowing cracks", "She's after your stones", "The Dawnverse is breaking!"][phaseOf()];
        const full = Math.floor(me.hp / 2), half = me.hp % 2, n = stats.hearts;
        if (heartsRow.childElementCount !== n) heartsRow.replaceChildren(...Array.from({ length: n }, () => el("i", "drheart")));
        [...heartsRow.children].forEach((h, k) => { h.className = "drheart" + (k < full ? "" : k === full && half ? " half" : " empty"); });
        heartsRow.classList.toggle("low", me.hp <= 4);
        if (guardRow.childElementCount !== me.guard) guardRow.replaceChildren(...Array.from({ length: me.guard }, () => el("i")));
        stoneBtns.forEach((b, i) => {
          const k = lost[i] > 0 ? 1 : clamp(cds[i] / POWERS[i].cd, 0, 1);
          b.disabled = B.mode !== "seal" && !B.grab && k > 0 && me.charge < 0;
          b.classList.toggle("stolen", lost[i] > 0); b.classList.toggle("grabbed", B.grab?.i === i); b.classList.toggle("charging", i === 2 && me.charge >= 0);
          b.querySelector(".eggcd").style.height = (B.mode === "seal" ? 0 : k) * 100 + "%";
          b.querySelector(".dngrab").style.width = B.grab?.i === i ? clamp(B.grab.hold, 0, 1) * 100 + "%" : "0";
        });
      }
      function setHint(t) { if (hint.textContent !== t) { hint.textContent = t; hint.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 300 }); } }

      /* ---------- 1. the intro ---------- */
      const intro = el("div", "drintro dnintro");
      // her arrival: a swirling portal behind her, stone embers orbiting, and her name glitching in
      const pic = el("div", "drpic"); pic.append(img(BS.image));
      const portal = el("div", "dnportal"); for (let k = 0; k < 5; k++) { const e = el("i"); e.style.setProperty("--k", k); e.style.setProperty("--c", stones[k]?.color || "#c084fc"); portal.append(e); }
      portal.append(pic);
      const how = el("ul", "drhow");
      for (const t of ["Move with your mouse or finger (or WASD). Dash with Space or a right click: you can't be hit while dashing.",
        "Click or tap to fire Dawn blasts. Her glowing cracks take much more damage.",
        "Your David Stones are your powers: press 1 to 5, or tap them. Hold the Danny Stone to charge it.",
        "Dodge her volleys and slams, and find the gap in her Snap.",
        "When her health runs out, seal her with your stones!"]) how.append(el("li", null, t));
      const st = el("div", "drstats");
      const stat = (k, v) => { const d = el("div"); d.append(el("small", null, k), el("b", null, v)); st.append(d); };
      const P = stats.parts || {};
      stat("Health", `${stats.hearts} hearts`); stat("Armor", `${stats.armor} (blocks ${Math.round(stats.block * 100)}%)`);
      stat("Dawn Guard", `${stats.guard || 0} shield${stats.guard === 1 ? "" : "s"} (your Dawns' levels)`);
      stat("Extra Hearts", `+${P.force || 0} Dawn Force · +${P.heroes || 0} Adawngers · +${P.mine || 0} Dawn Mine`);
      stat("Your Stones", stones.map(x => x.name.replace(" Stone", "")).join(", "));
      const go = el("button", "drgo", "Stop Dawnos"); go.type = "button";
      const ttl = el("h2", "drtitle dnglitch"); ttl.dataset.t = BS.name; BS.name.split("").forEach((ch, k) => { const sp = el("span", null, ch); sp.style.setProperty("--k", k); ttl.append(sp); });
      intro.append(portal, ttl, el("p", "drwho", "She's out to destroy the Dawnverse. Your stones are your only chance."), how, st, go);
      root.append(intro);
      setTimeout(() => go.focus(), 50);
      sound("rumble");
      go.onclick = () => {
        sound("arrive"); shake = .4; flashScreen = .5;
        // the intro rushes past you into the fight, and she swoops down from above with a shockwave
        intro.animate([{ opacity: 1, transform: "scale(1)", filter: "blur(0)" }, { opacity: 0, transform: "scale(1.6)", filter: "blur(10px)" }], { duration: 650, easing: "cubic-bezier(.6, 0, .9, .4)", fill: "forwards" }).onfinish = () => intro.remove();
        enter = 1.3; B.y = -R() * 2; B.next = 3;
        state = "play"; last = performance.now(); raf = requestAnimationFrame(loop);
        setHint("Fire at her glowing cracks!");
      };

      /* ---------- controls ---------- */
      const onMove = e => { mx = e.clientX; my = e.clientY; kbd = false; };
      const onDown = e => {
        if (state !== "play" || e.button > 0) return;
        mx = e.clientX; my = e.clientY; kbd = false;
        // a meteor or a weak spot under the finger comes first
        const m = meteors.find(o => !o.dead && Math.hypot(o.x - e.clientX, o.y - e.clientY) < o.r + 18);
        if (m) return smashMeteor(m);
        const w = weak.find(o => !o.hit && Math.hypot(B.x + o.dx - e.clientX, B.y + o.dy - e.clientY) < 30);
        if (w) return hitWeak(w);
        fire(e.clientX, e.clientY);
      };
      const onKey = e => {
        const k = e.key.toLowerCase();
        if (e.repeat && k !== "3") return;
        if (e.type === "keydown") {
          if (k === " ") { e.preventDefault(); dash(); }
          if (k === "enter" && state === "play") fire(B.x, B.y);
          if (k === "escape") giveUp();
          const n = parseInt(k, 10); if (n >= 1 && n <= 5 && !e.repeat) press(n - 1);
          if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) { kbd = true; e.preventDefault(); }
        } else { const n = parseInt(k, 10); if (n >= 1 && n <= 5) release(n - 1); }
        keys[k] = e.type === "keydown";
      };
      addEventListener("pointermove", onMove); cv.addEventListener("pointerdown", onDown); addEventListener("keydown", onKey); addEventListener("keyup", onKey); addEventListener("resize", size);
      cv.addEventListener("contextmenu", e => { e.preventDefault(); dash(); });
      quit.onclick = giveUp;
      function giveUp() {
        if (state !== "play") return;
        if (performance.now() < quitArmed) return end(false);
        quitArmed = performance.now() + 2500; quit.textContent = "Sure? Give up"; setTimeout(() => { quit.textContent = "Give Up"; }, 2500);
      }
      function dash() {
        if (state !== "play" || me.dashCd > 0) return;
        let dx = mx - me.x, dy = my - me.y;
        if (kbd) { dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0); dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0); }
        const l = Math.hypot(dx, dy); if (l < 1) { dx = me.dx; dy = me.dy; } else { dx /= l; dy /= l; }
        me.dx = dx; me.dy = dy; me.dash = .22; me.dashCd = 1; sound("whoosh", .5);
      }
      function fire(x, y) {
        if (state !== "play" || me.shot > 0 || B.mode === "seal") return;
        me.shot = .16;
        const a = Math.atan2(y - me.y, x - me.x);
        shots.push({ x: me.x, y: me.y, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820, life: 1.3 });
        sound("a-shoot", .3);
      }

      /* ---------- the stones ---------- */
      function press(i) {
        if (state !== "play") return;
        if (B.mode === "seal") return sealPress(i);
        if (B.grab && B.grab.i === i) { B.grab.hold += .11; burst(me.x, me.y - 30, stones[i].color, 3); sound("a-token", .4); return; }   // holding on to it
        if (lost[i] > 0) return setHint(`Dawnos has the ${stones[i].name}! It comes back soon`);
        if (cds[i] > 0) return;
        if (i === 2) { me.charge = 0; sound("charge"); return; }   // the Danny Stone: start charging
        use(i);
      }
      function release(i) { if (i === 2 && me.charge >= 0 && state === "play") { const c = me.charge; me.charge = -1; use(2, c); } }
      function use(i, charge = 0) {
        cds[i] = POWERS[i].cd; const c = stones[i].color;
        const pop = t => { setHint(`${stones[i].name}: ${t}`); sound("a-power"); };
        if (i === 0) {   // Heaven's Light
          me.hp = Math.min(MAXHP, me.hp + 4); me.inv = Math.max(me.inv, 1);
          for (const o of orbs) if (Math.hypot(o.x - me.x, o.y - me.y) < 260) { o.dead = true; burst(o.x, o.y, c, 5); }
          ring(me.x, me.y, c, 260); pop("Healed!");
        }
        if (i === 1) { frozen = 4; ring(W / 2, H / 2, c, Math.max(W, H)); pop("Time is stopped!"); sound("zap"); }
        if (i === 2) {   // Power Surge: a beam, stronger the longer it charged
          const k = clamp(charge / 2, .15, 1), dmg = 18 + 72 * k;
          beams.push({ x: me.x, y: me.y, life: .5, w: 10 + 26 * k, c });
          hurtBoss(dmg, true); shake = Math.max(shake, .3 + .5 * k);
          pop(k >= 1 ? "FULL POWER SURGE!" : "Power Surge!");
        }
        if (i === 3) {   // Soul Sight: five weak spots to tap
          const r = R();
          weak = Array.from({ length: 5 }, (_, k) => { const a = -Math.PI / 2 + k * Math.PI * 2 / 5 + rnd(-.3, .3), d = r * rnd(.35, .85); return { dx: Math.cos(a) * d, dy: Math.sin(a) * d, t: 3.6, hit: false, soul: true }; });
          pop("Tap all 5 weak spots!");
        }
        if (i === 4) { me.mirror = 2.2; ring(me.x, me.y, c, 90); pop("Her shots will bounce back!"); }
      }

      /* ---------- hits ---------- */
      function hurtBoss(n, big) {
        if (B.mode !== "fight") return;
        B.hp -= n; B.flash = .15; shake = Math.max(shake, big ? .3 : .05);
        texts.push({ x: B.x + rnd(-40, 40), y: B.y - R() * .4, t: 1, s: fmt(Math.round(n * 10)), big });
        burst(B.x + rnd(-30, 30), B.y + rnd(-30, 30), big ? "#ffe066" : "#c89aff", big ? 16 : 5);
        const p = phaseOf();
        if (p > B.phase) {
          B.phase = p; B.next = 2.2; sound("surge"); shake = 1; flashScreen = .7; slowmo = .9; onPhase(p);
          banner = { t: 0, big: p === 1 ? "PHASE 2" : "FINAL PHASE", small: p === 1 ? "She's after your stones" : "The Dawnverse is breaking apart", c: p === 1 ? "#ff6ad8" : "#ff4a4a" };
          for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + rnd(-.2, .2); cracks.push({ a, len: 0, max: rnd(.4, .8) * Math.max(W, H), seg: Array.from({ length: 6 }, () => rnd(-.35, .35)) }); }
          ring(B.x, B.y, "#fff", Math.max(W, H)); burst(B.x, B.y, "#fff", 40);
          setHint(p === 1 ? "She's going after your stones! Mash a stone she grabs to keep it" : "The Dawnverse is breaking apart! Tap the meteors");
        }
        if (B.hp <= 0) startSeal();
      }
      function hitWeak(w) {
        w.hit = true; sound("a-catch"); burst(B.x + w.dx, B.y + w.dy, w.soul ? "#ff9500" : "#ffe066", 12);
        hurtBoss(w.soul ? 14 : 10, true);
        if (w.soul && weak.filter(o => o.soul).every(o => o.hit)) { hurtBoss(20, true); setHint("Every weak spot! Huge damage!"); }
      }
      function smashMeteor(m) { m.dead = true; burst(m.x, m.y, "#ff7a3a", 14); sound("a-brick"); shake = Math.max(shake, .15); }
      function hurtMe(halves) {
        if (state !== "play" || me.inv > 0 || me.dash > 0 || B.mode === "seal") return;
        me.inv = 1;
        if (me.guard > 0) { me.guard--; sound("a-clink"); burst(me.x, me.y, "#7ad8ff", 14); setHint(`Dawn Guard blocked it! ${me.guard} left`); return; }   // (your Dawns protect you)
        const n = Math.max(1, Math.round(halves * (1 - stats.block)));
        me.hp -= n; sound("hurt"); shake = Math.max(shake, .35);
        if (me.hp <= 0) { me.hp = 0; end(false); }
      }

      /* ---------- her attacks ---------- */
      function choose() {
        const p = B.phase, list = ["volley", "slam", "snap", "volley", "slam"];
        if (p >= 1 && !B.grab && lost.some(x => x <= 0) && Math.random() < .35) return grab();
        if (p >= 2 && Math.random() < .4) return rain();
        const k = list[Math.floor(Math.random() * list.length)];
        if (k === "volley") volley(); else if (k === "slam") slam(); else snap();
      }
      function volley() {
        const n = 6 + B.phase * 3, base = Math.atan2(me.y - B.y, me.x - B.x);
        for (let k = 0; k < n; k++) {
          const st = stones[k % stones.length], a = base + (k - (n - 1) / 2) * .16, sp = 240 + B.phase * 50;
          orbs.push({ x: B.x, y: B.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c: st.color, delay: k * .06, life: 6 });
        }
        sound("zap", .6); B.next = 2.2 - B.phase * .35;
      }
      function slam() {
        const n = 3 + B.phase * 2;
        for (let k = 0; k < n; k++) slams.push({ x: clamp(me.x + rnd(-170, 170) * (k ? 1 : .2), 40, W - 40), y: clamp(me.y + rnd(-110, 110) * (k ? 1 : .2), H * .4, H - 90), r: 62, t: 1.15 + k * .12 });
        sound("rumble", .5); B.next = 2.4 - B.phase * .35;
      }
      function snap() {
        const gap = Math.atan2(rnd(H * .5, H) - B.y, rnd(W * .15, W * .85) - B.x);
        waves.push({ r: 0, warn: 1.1, gap, gw: .42 - B.phase * .05 });
        setHint("THE SNAP! Get to the gap in the wave"); sound("surge", .5); B.next = 3 - B.phase * .4;
      }
      function grab() {
        const can = stones.map((_, i) => i).filter(i => lost[i] <= 0);
        const i = can[Math.floor(Math.random() * can.length)];
        B.grab = { i, hold: .35, t: 3.2 }; sound("surge"); setHint(`She's grabbing the ${stones[i].name}! Mash it to hold on!`);
        B.next = 4;
      }
      function rain() {
        const n = 5 + Math.floor(Math.random() * 3);
        for (let k = 0; k < n; k++) meteors.push({ x: rnd(50, W - 50), y: -40 - k * 90, tx: 0, ty: rnd(H * .5, H - 80), vy: 0, r: 22, warn: 1 + k * .25, t: 0 });
        for (const m of meteors) if (!m.tx) { m.tx = m.x; }
        sound("rumble", .6); B.next = 3.2;
      }

      /* ---------- 3. sealing her ---------- */
      let order = [], at = 0, showT = 0;
      function startSeal() {
        B.mode = "seal"; B.hp = 0; lost.fill(0); orbs = []; slams = []; waves = []; meteors = []; B.grab = null; weak = []; me.charge = -1;
        order = Array.from({ length: F.finish }, () => Math.floor(Math.random() * stones.length)); at = 0; showT = 0;
        sound("shatter"); shake = 1; flashScreen = .7;
        setHint("SEAL HER! Watch the stones light up, then press them in that order");
      }
      function sealPress(i) {
        if (showT < order.length * .6 + .4) return;   // (still showing the order)
        if (i === order[at]) {
          at++; sound("a-token"); burst(me.x, me.y - 40, stones[i].color, 16);
          beams.push({ x: me.x, y: me.y, life: .45, w: 14, c: stones[i].color });
          if (at >= order.length) win();
        } else {
          sound("hurt"); shake = .6;
          B.mode = "fight"; B.hp = F.hp * .12; B.next = 1.5; B.phase = 2;
          setHint("Wrong stone! She broke free. Wear her down again");
        }
      }
      function win() {
        state = "dying"; B.sealT = 0; sound("rise"); flashScreen = 1; slowmo = 1.2; onPhase(9);
        setHint("Dawnos is sealed!");
        setTimeout(() => end(true), 3600);
      }

      /* ---------- the loop ---------- */
      function burst(x, y, c, n) { for (let k = 0; k < n; k++) { const a = rnd(0, Math.PI * 2), sp = rnd(60, 320); bits.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c, life: rnd(.3, .8) }); } }
      function ring(x, y, c, r) { bits.push({ ring: true, x, y, c, r, life: .6, t: 0 }); }
      function step(dt) {
        const slow = frozen > 0 ? 0 : 1;
        frozen = Math.max(0, frozen - dt); shake = Math.max(0, shake - dt * 1.6); flashScreen = Math.max(0, flashScreen - dt);
        // you
        me.inv = Math.max(0, me.inv - dt); me.dash = Math.max(0, me.dash - dt); me.dashCd = Math.max(0, me.dashCd - dt); me.shot = Math.max(0, me.shot - dt); me.mirror = Math.max(0, me.mirror - dt);
        if (me.charge >= 0) { me.charge += dt; if (me.charge > .05 && Math.random() < .5) burst(me.x, me.y, stones[2].color, 1); }
        cds.forEach((c, i) => { cds[i] = Math.max(0, c - dt); lost[i] = Math.max(0, lost[i] - dt); });
        const speed = (me.dash > 0 ? 1500 : 520) * (me.charge >= 0 ? .45 : 1);
        if (kbd) {
          const dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0), l = Math.hypot(dx, dy);
          if (me.dash > 0) { me.x += me.dx * speed * dt; me.y += me.dy * speed * dt; } else if (l) { me.x += dx / l * speed * dt; me.y += dy / l * speed * dt; me.dx = dx / l; me.dy = dy / l; }
        } else if (me.dash > 0) { me.x += me.dx * speed * dt; me.y += me.dy * speed * dt; }
        else { const dx = mx - me.x, dy = my - me.y, l = Math.hypot(dx, dy); if (l > 2) { const m = Math.min(l, speed * dt); me.x += dx / l * m; me.y += dy / l * m; } }
        me.x = clamp(me.x, 30, W - 30); me.y = clamp(me.y, H * .42, H - 120);
        // her
        B.t += dt * slow; B.flash = Math.max(0, B.flash - dt); B.wob += dt;
        if (B.mode === "fight") {
          if (Math.abs(B.x - B.tx) < 8) B.tx = rnd(W * .25, W * .75);
          B.x += (B.tx - B.x) * Math.min(1, dt * .8 * slow); B.y = B.ty + Math.sin(B.t * 1.3) * 10;
          B.next -= dt * slow * (1 + B.phase * .2);
          if (B.next <= 0) choose();
          // her glowing cracks come and go
          if (slow && weak.filter(o => !o.soul && !o.hit).length < 1 + B.phase && Math.random() < dt * .9) {
            const a = rnd(0, Math.PI * 2), d = R() * rnd(.3, .8); weak.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, t: rnd(2.2, 3.2), hit: false });
          }
        }
        weak.forEach(o => o.t -= dt * (o.soul ? 1 : slow)); weak = weak.filter(o => o.t > 0 && !o.hit);
        // a stone she's grabbing: mash it, or she takes it for a while
        if (B.grab) {
          B.grab.t -= dt * slow; B.grab.hold -= dt * .28 * slow;
          if (B.grab.hold >= 1) { setHint(`You held on to the ${stones[B.grab.i].name}!`); sound("a-power"); B.flash = .2; hurtBoss(12, true); B.grab = null; }
          else if (B.grab.t <= 0 || B.grab.hold <= 0) { lost[B.grab.i] = 12; setHint(`Dawnos took the ${stones[B.grab.i].name}! It comes back in 12 seconds`); sound("shatter"); B.hp = Math.min(F.hp, B.hp + F.hp * .03); B.grab = null; }
        }
        // her shots
        for (const o of orbs) {
          if (o.delay > 0) { o.delay -= dt * slow; continue; }
          o.x += o.vx * dt * slow; o.y += o.vy * dt * slow; o.life -= dt * slow;
          if (o.back) { if (Math.hypot(o.x - B.x, o.y - B.y) < R()) { o.dead = true; hurtBoss(6, false); } continue; }
          const d = Math.hypot(o.x - me.x, o.y - me.y);
          if (me.mirror > 0 && d < 64) { const a = Math.atan2(B.y - o.y, B.x - o.x), sp = 620; o.vx = Math.cos(a) * sp; o.vy = Math.sin(a) * sp; o.back = true; o.c = stones[4].color; sound("a-clink", .4); continue; }
          if (d < 24) { o.dead = true; hurtMe(2); }
        }
        orbs = orbs.filter(o => !o.dead && o.life > 0 && o.x > -50 && o.x < W + 50 && o.y > -50 && o.y < H + 50);
        for (const o of slams) { o.t -= dt * slow; if (o.t <= 0 && !o.done) { o.done = true; o.boom = .35; shake = Math.max(shake, .3); burst(o.x, o.y, "#ff4a4a", 14); if (Math.hypot(o.x - me.x, o.y - me.y) < o.r) hurtMe(3); } if (o.done) o.boom -= dt; }
        slams = slams.filter(o => !o.done || o.boom > 0);
        for (const o of waves) {
          if (o.warn > 0) { o.warn -= dt * slow; continue; }
          const was = o.r; o.r += 560 * dt * slow;
          const d = Math.hypot(me.x - B.x, me.y - B.y);
          if (d > was - 16 && d < o.r + 16 && !o.hitMe) {
            let da = Math.abs(Math.atan2(me.y - B.y, me.x - B.x) - o.gap); if (da > Math.PI) da = Math.PI * 2 - da;
            if (da > o.gw) { o.hitMe = true; hurtMe(4); }
          }
        }
        waves = waves.filter(o => o.r < Math.hypot(W, H));
        for (const m of meteors) {
          if (m.warn > 0) { m.warn -= dt * slow; continue; }
          m.vy += 1400 * dt * slow; m.y += m.vy * dt * slow;
          if (m.y >= m.ty && !m.dead) { m.dead = true; burst(m.x, m.ty, "#ff7a3a", 16); shake = Math.max(shake, .25); if (Math.hypot(m.x - me.x, m.ty - me.y) < 70) hurtMe(3); }
        }
        meteors = meteors.filter(m => !m.dead);
        // your shots
        for (const o of shots) {
          o.x += o.vx * dt; o.y += o.vy * dt; o.life -= dt;
          const w = weak.find(k => !k.hit && Math.hypot(B.x + k.dx - o.x, B.y + k.dy - o.y) < 26);
          if (w && B.mode === "fight") { o.dead = true; hitWeak(w); continue; }
          const m = meteors.find(k => k.warn <= 0 && Math.hypot(k.x - o.x, k.y - o.y) < k.r + 6);
          if (m) { o.dead = true; smashMeteor(m); continue; }
          if (Math.hypot(o.x - B.x, o.y - B.y) < R() && B.mode === "fight") { o.dead = true; hurtBoss(F.blast / 3, false); }
        }
        shots = shots.filter(o => !o.dead && o.life > 0);
        for (const o of beams) o.life -= dt; beams = beams.filter(o => o.life > 0);
        for (const o of bits) { if (o.ring) { o.t += dt; continue; } o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= .94; o.vy *= .94; o.life -= dt; }
        bits = bits.filter(o => o.ring ? o.t < o.life : o.life > 0);
        for (const o of texts) { o.t -= dt; o.y -= 40 * dt; } texts = texts.filter(o => o.t > 0);
        if (B.mode === "seal") showT += dt;
        if (state === "dying") B.sealT += dt;
      }
      function loop(now) {
        const dt = Math.min(.05, (now - last) / 1000); last = now;
        slowmo = Math.max(0, slowmo - dt); bolt = Math.max(0, bolt - dt); if (banner) { banner.t += dt; if (banner.t > 2.4) banner = null; }
        for (const c of cracks) { c.len = Math.min(c.max, c.len + dt * 2600); c.life = (c.life ?? 1.6) - dt; }
        cracks = cracks.filter(c => c.life > 0);
        if (flashScreen > 0 && slowmo > 0) flashScreen = Math.max(0, flashScreen - dt * 1.5);   // (the flash clears at full speed even in slow motion)
        if (enter > 0) { enter = Math.max(0, enter - dt); B.y += (B.ty - B.y) * Math.min(1, dt * 7); if (enter === 0) { shake = .8; flashScreen = .3; ring(B.x, B.y, "#c45cff", Math.max(W, H) * .8); burst(B.x, B.y, "#c45cff", 30); sound("a-boom"); } }
        if (B.phase >= 2 && state === "play" && Math.random() < dt * .35) { bolt = .25; sound("a-boom"); }
        if (state === "dying" && B.sealT > 2.1 && !sealBurst) { sealBurst = true; flashScreen = 1; shake = 1; for (let k = 0; k < stones.length; k++) burst(B.x, B.y, stones[k].color, 24); burst(B.x, B.y, "#fff", 50); ring(B.x, B.y, "#fff", Math.max(W, H)); sound("shatter"); }
        if (state === "play" || state === "dying") step(slowmo > 0 ? dt * .3 : dt);   // (slow motion when a phase starts, and while she's sealed)
        draw(); drawHud();
        if (state !== "over") raf = requestAnimationFrame(loop);
      }

      /* ---------- drawing ---------- */
      function circlePic(p, x, y, r) { g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip(); if (p.complete && p.naturalWidth) g.drawImage(p, x - r, y - r, r * 2, r * 2); else { g.fillStyle = "#333"; g.fill(); } g.restore(); }
      function draw() {
        const t = performance.now() / 1000;
        g.save();
        if (shake > 0) g.translate(rnd(-1, 1) * shake * 14, rnd(-1, 1) * shake * 14);
        // space, breaking apart as she gets stronger
        const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, ["#0a0420", "#1a0628", "#2a0612"][B.phase]); sky.addColorStop(1, "#02010a");
        g.fillStyle = sky; g.fillRect(-20, -20, W + 40, H + 40);
        for (const [sx, sy, sr, sp] of stars) { g.globalAlpha = .4 + .6 * Math.abs(Math.sin(t * .8 + sp)); g.fillStyle = "#fff"; g.fillRect(sx * W, sy * H, sr, sr); }
        g.globalAlpha = 1;
        // a slow nebula swirling behind her (its color follows her phase), and broken bits of the Dawnverse drifting past
        // (drawn small on its own canvas a few times a second, then stretched: it's soft anyway, and that keeps the fight smooth)
        if (!neb || t - nebT > .15) { nebT = t; neb ||= Object.assign(document.createElement("canvas"), { width: 160, height: 90 }); const n = neb.getContext("2d"); n.clearRect(0, 0, 160, 90); n.globalCompositeOperation = "lighter";
          for (let k = 0; k < 3; k++) { const a = t * .07 + k * 2.1, nx = 80 + Math.cos(a) * 45, ny = 32 + Math.sin(a * 1.3) * 14, rr = 70 + k * 12;
            const ng = n.createRadialGradient(nx, ny, 0, nx, ny, rr); ng.addColorStop(0, [["#5b21b666", "#be185d66", "#b91c1c70"], ["#1d4ed844", "#7c3aed55", "#ea580c55"], ["#a21caf44", "#db277744", "#7f1d1d66"]][k][B.phase]); ng.addColorStop(1, "transparent");
            n.fillStyle = ng; n.fillRect(0, 0, 160, 90); } }
        g.drawImage(neb, 0, 0, W, H);
        if (B.phase >= 1) for (const d2 of debris) { const x = ((d2.x + t * d2.s * .3) % 1.1 - .05) * W, y = (d2.y + Math.sin(t * .4 + d2.a) * .03) * H;
          g.save(); g.translate(x, y); g.rotate(t * d2.spin); g.fillStyle = B.phase >= 2 ? "#3a0d14" : "#1e1033"; g.strokeStyle = B.phase >= 2 ? "#ff4a4a66" : "#a57bff55"; g.lineWidth = 1.5;
            g.beginPath(); g.moveTo(-d2.r, 0); g.lineTo(-d2.r * .3, -d2.r * .8); g.lineTo(d2.r * .7, -d2.r * .5); g.lineTo(d2.r, d2.r * .3); g.lineTo(0, d2.r * .9); g.closePath(); g.fill(); g.stroke(); g.restore(); }
        if (bolt > 0) { g.fillStyle = `rgba(255,200,220,${bolt * .6})`; g.fillRect(0, 0, W, H); g.strokeStyle = "#ffe4ef"; g.lineWidth = 3; g.shadowColor = "#ff4a6a"; g.shadowBlur = 20; g.beginPath();
          let bx = rnd(.1, .9) * W, by = 0; g.moveTo(bx, by); while (by < H * .7) { bx += rnd(-40, 40); by += rnd(30, 70); g.lineTo(bx, by); } g.stroke(); g.shadowBlur = 0; }
        // the cracks when a phase starts: they shoot out from her across the screen
        for (const c of cracks) { g.globalAlpha = Math.min(1, c.life / .6); g.strokeStyle = "#ffffffaa"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(B.x, B.y);
          let px = B.x, py = B.y; const n = c.seg.length; for (let k = 0; k < n; k++) { const f = c.len / n, a = c.a + c.seg[k]; px += Math.cos(a) * f; py += Math.sin(a) * f; g.lineTo(px, py); } g.stroke(); g.globalAlpha = 1; }
        if (B.phase >= 2) { g.strokeStyle = "#ff4a6a55"; g.lineWidth = 2; for (let k = 0; k < 5; k++) { g.beginPath(); const x0 = (k * 0.23 + .05) * W; g.moveTo(x0, 0); g.lineTo(x0 + 30, H * .3); g.lineTo(x0 - 20, H * .55); g.lineTo(x0 + 40, H); g.stroke(); } }
        if (frozen > 0) { g.fillStyle = `rgba(58,168,255,${.12 + .05 * Math.sin(t * 6)})`; g.fillRect(0, 0, W, H); }
        // slam warnings
        for (const o of slams) {
          if (!o.done) { const k = 1 - clamp(o.t / 1.2, 0, 1); g.strokeStyle = "#ff3b30"; g.lineWidth = 3; g.globalAlpha = .5 + .5 * k; g.beginPath(); g.arc(o.x, o.y, o.r, 0, Math.PI * 2); g.stroke();
            g.fillStyle = "#ff3b3044"; g.beginPath(); g.arc(o.x, o.y, o.r * k, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
          else { g.fillStyle = `rgba(255,120,60,${o.boom * 2})`; g.beginPath(); g.arc(o.x, o.y, o.r * (1.3 - o.boom), 0, Math.PI * 2); g.fill(); }
        }
        // the Snap: a warning, then the wave with its one safe gap
        for (const o of waves) {
          g.save(); g.translate(B.x, B.y);
          if (o.warn > 0) { g.strokeStyle = "#7dffb0"; g.lineWidth = 6; g.globalAlpha = .4 + .4 * Math.sin(t * 20); g.beginPath(); g.arc(0, 0, Math.max(W, H), o.gap - o.gw, o.gap + o.gw); g.lineTo(0, 0); g.closePath(); g.fillStyle = "#7dffb022"; g.fill(); g.globalAlpha = 1; }
          else { g.strokeStyle = "#c45cff"; g.lineWidth = 16; g.shadowColor = "#c45cff"; g.shadowBlur = 24; g.beginPath(); g.arc(0, 0, o.r, o.gap + o.gw, o.gap - o.gw + Math.PI * 2); g.stroke(); }
          g.restore();
        }
        // her
        const r = R(), sealK = state === "dying" ? clamp(B.sealT / 2.2, 0, 1) : 0;
        g.save(); g.globalAlpha = 1 - sealK;
        const aura = g.createRadialGradient(B.x, B.y, r * .6, B.x, B.y, r * 1.9); aura.addColorStop(0, ["#9b6bff88", "#ff4fd888", "#ff3b3099"][B.phase]); aura.addColorStop(1, "transparent");
        g.fillStyle = aura; g.beginPath(); g.arc(B.x, B.y, r * (1.9 + .06 * Math.sin(t * 3)), 0, Math.PI * 2); g.fill();
        // her rune ring, turning around her, and flames licking up from her aura
        g.save(); g.translate(B.x, B.y); g.rotate(t * (B.phase >= 2 ? 1.4 : .6)); g.strokeStyle = ["#b48bff", "#ff6ad8", "#ff4a4a"][B.phase]; g.globalAlpha = .55 * (1 - sealK); g.lineWidth = 3; g.setLineDash([14, 10]);
        g.beginPath(); g.arc(0, 0, r * 1.32, 0, Math.PI * 2); g.stroke(); g.rotate(-t * 1.6); g.setLineDash([4, 18]); g.lineWidth = 6; g.beginPath(); g.arc(0, 0, r * 1.5, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); g.restore();
        if (state === "play" && Math.random() < .5) { const a = rnd(0, Math.PI * 2); bits.push({ x: B.x + Math.cos(a) * r, y: B.y + Math.sin(a) * r, vx: Math.cos(a) * 30, vy: -rnd(60, 160), c: ["#c89aff", "#ff8ad8", "#ff6a4a"][B.phase], life: rnd(.4, .9) }); }
        circlePic(bossPic, B.x, B.y, r * (1 - sealK * .6) * (1 + enter * .5));
        g.lineWidth = 5; g.strokeStyle = B.flash > 0 ? "#fff" : ["#b48bff", "#ff6ad8", "#ff4a4a"][B.phase]; g.beginPath(); g.arc(B.x, B.y, r * (1 - sealK * .6), 0, Math.PI * 2); g.stroke();
        if (B.flash > 0) { g.fillStyle = `rgba(255,255,255,${B.flash * 2.5})`; g.beginPath(); g.arc(B.x, B.y, r, 0, Math.PI * 2); g.fill(); }
        g.restore();
        if (state === "dying" && B.sealT < 2.1) for (let k = 0; k < stones.length; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 5 + B.sealT, sx = B.x + Math.cos(a) * r * 3, sy = B.y + Math.sin(a) * r * 3;   // five beams of stone light locking onto her
          g.strokeStyle = stones[k].color; g.shadowColor = stones[k].color; g.shadowBlur = 24; g.globalAlpha = .8; g.lineWidth = 6 + sealK * 10; g.beginPath(); g.moveTo(sx, sy); g.lineTo(B.x, B.y); g.stroke(); g.lineWidth = 2; g.strokeStyle = "#fff"; g.stroke(); g.globalAlpha = 1; g.shadowBlur = 0; }
        if (state === "dying") { for (let k = 0; k < stones.length; k++) { const a = t * 2 + k * Math.PI * 2 / 5, d = r * (1.8 - sealK * 1.6); g.fillStyle = stones[k].color; g.shadowColor = stones[k].color; g.shadowBlur = 20; g.beginPath(); g.arc(B.x + Math.cos(a) * d, B.y + Math.sin(a) * d, 12, 0, Math.PI * 2); g.fill(); } g.shadowBlur = 0; }
        // her weak spots
        for (const o of weak) { const x = B.x + o.dx, y = B.y + o.dy, k = .7 + .3 * Math.sin(t * 10); g.fillStyle = o.soul ? "#ff9500" : "#ffe066"; g.shadowColor = g.fillStyle; g.shadowBlur = 18; g.globalAlpha = Math.min(1, o.t * 2);
          g.beginPath(); g.arc(x, y, (o.soul ? 15 : 11) * k, 0, Math.PI * 2); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1; g.shadowBlur = 0; }
        // sealing: the order the stones light up in
        if (B.mode === "seal") {
          const k = Math.floor(showT / .6), on = showT < order.length * .6 ? order[k] : -1;
          stones.forEach((s2, i) => { const a = -Math.PI / 2 + i * Math.PI * 2 / 5, x = B.x + Math.cos(a) * r * 1.6, y = B.y + Math.sin(a) * r * 1.6;
            g.fillStyle = s2.color; g.globalAlpha = on === i ? 1 : .25; g.shadowColor = s2.color; g.shadowBlur = on === i ? 40 : 0;
            g.beginPath(); g.arc(x, y, on === i ? 22 : 14, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; g.shadowBlur = 0; });
          g.fillStyle = "#fff"; g.font = "700 18px system-ui"; g.textAlign = "center";
          g.fillText(showT < order.length * .6 + .4 ? "Watch the order..." : `Your turn: ${at} of ${order.length}`, B.x, B.y + r * 1.6 + 46);
        }
        // meteors
        for (const m of meteors) {
          g.fillStyle = "#0008"; g.beginPath(); g.ellipse(m.x, m.ty, m.r * (m.warn > 0 ? .6 : 1.2), m.r * .4, 0, 0, Math.PI * 2); g.fill();
          if (m.warn <= 0) { const gr = g.createRadialGradient(m.x, m.y, 2, m.x, m.y, m.r); gr.addColorStop(0, "#fff1b0"); gr.addColorStop(.5, "#ff7a3a"); gr.addColorStop(1, "#6a1a0a"); g.fillStyle = gr;
            g.beginPath(); g.arc(m.x, m.y, m.r, 0, Math.PI * 2); g.fill(); g.strokeStyle = "#ff7a3a88"; g.lineWidth = m.r; g.beginPath(); g.moveTo(m.x, m.y - m.r); g.lineTo(m.x, m.y - m.r * 4); g.stroke(); }
        }
        // her shots
        for (const o of orbs) { if (o.delay > 0) continue; g.fillStyle = o.c; g.shadowColor = o.c; g.shadowBlur = 14; g.beginPath(); g.arc(o.x, o.y, o.back ? 11 : 9, 0, Math.PI * 2); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(o.x, o.y, 3.5, 0, Math.PI * 2); g.fill(); }
        g.shadowBlur = 0;
        // your shots and beams
        g.fillStyle = "#9fe8ff"; for (const o of shots) { g.beginPath(); g.arc(o.x, o.y, 5, 0, Math.PI * 2); g.fill(); }
        for (const o of beams) { g.strokeStyle = o.c; g.shadowColor = o.c; g.shadowBlur = 30; g.globalAlpha = clamp(o.life * 2.5, 0, 1); g.lineWidth = o.w; g.lineCap = "round";
          g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(B.x, B.y); g.stroke(); g.lineWidth = o.w * .35; g.strokeStyle = "#fff"; g.stroke(); g.globalAlpha = 1; g.shadowBlur = 0; }
        // you
        const mr = 30;
        if (me.charge >= 0) { const k = clamp(me.charge / 2, 0, 1); g.strokeStyle = stones[2].color; g.shadowColor = stones[2].color; g.shadowBlur = 20; g.lineWidth = 5; g.beginPath(); g.arc(me.x, me.y, mr + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.stroke(); g.shadowBlur = 0; }
        if (me.mirror > 0) { g.strokeStyle = stones[4].color; g.lineWidth = 4; g.globalAlpha = .6 + .4 * Math.sin(t * 14); g.beginPath(); g.arc(me.x, me.y, 64, 0, Math.PI * 2); g.stroke(); g.fillStyle = "#ffd60a22"; g.fill(); g.globalAlpha = 1; }
        g.globalAlpha = me.inv > 0 && Math.floor(t * 16) % 2 ? .45 : 1;
        circlePic(mePic, me.x, me.y, mr); g.lineWidth = 3; g.strokeStyle = me.dash > 0 ? "#9fe8ff" : "#fff"; g.beginPath(); g.arc(me.x, me.y, mr, 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 1;
        // sparks, rings, damage numbers
        for (const o of bits) {
          if (o.ring) { g.strokeStyle = o.c; g.lineWidth = 4; g.globalAlpha = 1 - o.t / o.life; g.beginPath(); g.arc(o.x, o.y, o.r * (o.t / o.life), 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; continue; }
          g.fillStyle = o.c; g.globalAlpha = clamp(o.life * 2, 0, 1); g.fillRect(o.x - 2, o.y - 2, 4, 4); g.globalAlpha = 1;
        }
        g.textAlign = "center";
        for (const o of texts) { g.globalAlpha = clamp(o.t * 2, 0, 1); g.font = `800 ${o.big ? 24 : 15}px system-ui`; g.fillStyle = o.big ? "#ffe066" : "#e8dcff"; g.strokeStyle = "#000a"; g.lineWidth = 3; g.strokeText(o.s, o.x, o.y); g.fillText(o.s, o.x, o.y); g.globalAlpha = 1; }
        g.restore();
        if (banner) {   // PHASE 2 / FINAL PHASE: slams in, holds, fades
          const k = banner.t, pop = k < .25 ? 1.8 - k / .25 * .8 : 1 + (k - .25) * .03, al = k > 1.9 ? Math.max(0, 1 - (k - 1.9) / .5) : 1;
          g.save(); g.globalAlpha = al; g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(0, H * .36, W, H * .2);
          g.translate(W / 2, H * .44); g.scale(pop, pop); g.textAlign = "center"; g.textBaseline = "middle";
          g.font = `900 ${Math.min(96, W / 8)}px system-ui, sans-serif`; g.lineWidth = 10; g.strokeStyle = "#1a0410"; g.strokeText(banner.big, 0, 0);
          if (k < .35) { g.fillStyle = "#0ff8"; g.fillText(banner.big, -4, 0); g.fillStyle = "#f0f8"; g.fillText(banner.big, 4, 0); }
          g.fillStyle = banner.c; g.shadowColor = banner.c; g.shadowBlur = 30; g.fillText(banner.big, 0, 0); g.shadowBlur = 0;
          g.font = "700 18px system-ui, sans-serif"; g.fillStyle = "#fff"; g.fillText(banner.small.toUpperCase(), 0, Math.min(96, W / 8) * .62); g.restore();
        }
        if (slowmo > 0) { const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .7); v.addColorStop(0, "transparent"); v.addColorStop(1, `rgba(0,0,0,${Math.min(.55, slowmo * .6)})`); g.fillStyle = v; g.fillRect(0, 0, W, H); }
        if (flashScreen > 0) { g.fillStyle = `rgba(255,255,255,${flashScreen * .8})`; g.fillRect(0, 0, W, H); }
      }

      /* ---------- the end ---------- */
      function end(won) {
        if (state === "over" || state === "end") return;
        state = "end";
        sound(won ? "dn-victory" : "lose");
        const card = el("div", "drend" + (won ? " won" : " lost"));
        const ok = el("button", "drgo", "Continue"); ok.type = "button";
        card.append(el("h2", null, won ? "Dawnos Is Sealed!" : "Dawnos Was Too Strong"), el("p", null, won ? "Your David Stones sealed her away." : "Your stones are safe. Summon her again once she's recovered."), ok);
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
      size(); draw(); drawHud();
      Dawnos2.now = { B, me, hurtBoss, end, press, release, use, step, choose, volley, slam, snap, grab, rain, startSeal, sealPress, get order() { return order; }, get showT() { return showT; }, set showT(v) { showT = v; }, get state() { return state; } };   // (for testing)
    });
  }
  const Dawnos2 = { fight, now: null, POWERS };
  return Dawnos2;
})();
