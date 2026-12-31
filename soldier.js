/* =====================================================================
   SOLDIER DAWN'S FIGHT (after a Dawn is injected). It plays like the Dawnos battle:
   your Dawn follows your cursor (or finger), Soldier Dawn moves around the arena,
   and you click her to hit her. Clicks charge your Compound Surge (Space, or its button).
   Blue Compound D orbs heal you. A hit makes you flash for a moment, and you can't be hit again while you flash.
   Her health decides the phase, and she gets faster as she gets hurt:
   1 Soldier:  rifle bursts, and punches that land where you are. Move away before the red ring
               closes, or click the fist to block it (and hit her back).
   2 Overheat: her chest laser. A red line shows where it will fire; get off the line.
   3 Meltdown: she throws pieces of the broken screen at you (click them to smash them),
               sweeps her laser, and fires rings of bullets.
   Soldier.fight({...}) gives back a promise: true if you won, false if you lost.
   ===================================================================== */
const Soldier = (() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const JUNK = ["Store", "Locker", "Chat", "Boosts", "Dawn Force", "Level Up", "Click", "Helpers", "+1 Dawn", "Leaderboard", "Aura Farm", "Phase Up"];
  // how far point (px, py) is from the line through (x, y) at angle a (only in front of it)
  const fromLine = (px, py, x, y, a) => { const dx = px - x, dy = py - y, along = dx * Math.cos(a) + dy * Math.sin(a); return along < 0 ? Infinity : Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)); };

  function fight({ soldier: SD, dawn, hit, playerHp, level, pissed = false, onImpact = () => {}, sound = () => {}, fmt = n => Math.round(n), quitText = "Giving up counts as a loss." }) {
    return new Promise(finish => {
      const MAX = playerHp || MAX;   // your health (from your Dawn's level)
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const root = el("div", "sdfight sdintro");
      root.setAttribute("role", "dialog"); root.setAttribute("aria-label", `Fight ${SD.name}`);
      document.body.append(root);
      root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "ease-out" });
      let raf = 0, done = false;

      /* ---------- 1. "Soldier Dawn is pissed off!" (after the injection), then she arrives ---------- */
      const letters = (cls, text) => { const h = el("h2", cls); [...text.toUpperCase()].forEach((ch, i) => { const sp = el("span", null, ch === " " ? "\u00a0" : ch); sp.style.setProperty("--i", i); h.append(sp); }); return h; };
      const pic = el("div", "sdarrive"); pic.append(Object.assign(new Image(), { src: SD.image, alt: SD.name, draggable: false }));
      const words = letters("sdarrived", `${SD.name} has arrived!`);
      const how = el("p", "sdhow", `Move with your cursor and click ${SD.name} to hit her. Clicks charge your Compound Surge (Space). Grab blue orbs to heal. Dodge everything she throws at you.`);
      const stats = el("p", "sdstats", `${level != null ? `${dawn.name}, Lv ${level}: ` : ""}${MAX} health, ${fmt(Math.round(hit * 10) / 10)} damage per click`);
      const go = el("button", "sdgofight", "Fight!"); go.type = "button";
      root.append(pic, words, how, stats, go);
      const ready = () => { root.classList.add("ready"); go.focus(); };
      // the impact when she lands: a flash, a shockwave and a shake (her fight song starts right after)
      function impact() {
        sound(pissed ? "impact" : "arrive");
        const wave = el("i", "sdwave"), flash = el("i", "sdflash");
        root.append(wave, flash);
        wave.animate([{ transform: "translate(-50%,-50%) scale(.2)", opacity: 1 }, { transform: "translate(-50%,-50%) scale(5)", opacity: 0 }], { duration: 900, easing: "cubic-bezier(.1,.7,.3,1)", fill: "forwards" }).onfinish = () => wave.remove();
        flash.animate([{ opacity: .85 }, { opacity: 0 }], { duration: 500, easing: "ease-out", fill: "forwards" }).onfinish = () => flash.remove();
        root.animate([{ transform: "translate(0,0)" }, { transform: "translate(-10px,6px)" }, { transform: "translate(8px,-8px)" }, { transform: "translate(-5px,4px)" }, { transform: "translate(0,0)" }], { duration: 420 });
        pic.animate([{ transform: "scale(1.12)" }, { transform: "scale(1)" }], { duration: 500, easing: "cubic-bezier(.2,1.6,.4,1)" });
        onImpact();
      }
      if (calm) { root.classList.add("still"); if (pissed) root.prepend(letters("sdpissed", `${SD.name} is pissed off!`)); onImpact(); setTimeout(ready, 200); }
      else if (pissed) {
        root.classList.add("pissed");   // her picture and "has arrived" wait for their turn
        const angry = letters("sdpissed", `${SD.name} is pissed off!`);
        root.prepend(angry);
        sound("rumble");
        setTimeout(() => {   // she comes at the screen out of the dark
          sound("flyin", .9);
          pic.animate([{ opacity: 0, transform: "scale(.15) translateY(-40px)", filter: "brightness(0) blur(8px)" }, { opacity: 1, offset: .35 }, { opacity: 1, transform: "scale(1.12) translateY(0)", filter: "brightness(1.2) blur(0)" }],
            { duration: 900, easing: "cubic-bezier(.55,0,.85,.35)", fill: "forwards" });
        }, 1500);
        setTimeout(() => { root.classList.add("landed"); impact(); }, 2400);
        setTimeout(ready, 3900);
      } else {
        sound("arrive");
        setTimeout(() => { onImpact(); }, 1000);
        setTimeout(ready, 2200);
      }
      go.onclick = () => { if (root.classList.contains("ready")) battle(); };

      /* ---------- 2. the battle ---------- */
      function battle() {
        root.className = "sdfight on";
        root.replaceChildren();
        const canvas = el("canvas", "sdcanvas"), ctx = canvas.getContext("2d");
        const bossImg = Object.assign(new Image(), { src: SD.image });
        const herBar = el("i"), youBar = el("i"), herNum = el("b"), youNum = el("b"), phaseTag = el("span", "sdphase"), feed = el("div", "sdfeed");
        feed.setAttribute("role", "status");
        const surgeFill = el("i"), surge = el("button", "sdsurge"); surge.type = "button"; surge.append(surgeFill, el("span", null, "Compound Surge"));
        const quit = el("button", "sdquit", "Give Up"); quit.type = "button";
        const top = el("div", "sdhud top"), bottom = el("div", "sdhud bottom");
        const herHp = el("div", "sdhp her"), youHp = el("div", "sdhp you"); herHp.append(herBar); youHp.append(youBar);
        top.append(el("span", "sdname", SD.name), phaseTag, herHp, herNum, quit);
        bottom.append(el("span", "sdname", level != null ? `${dawn.name} · Lv ${level}` : dawn.name), youHp, youNum, surge);
        const player = el("div", "sdplayer"); player.append(Object.assign(new Image(), { src: dawn.image, alt: dawn.name, draggable: false }));
        root.append(canvas, top, bottom, feed, player);

        let W = 0, H = 0, R = 60;
        function size() {
          const dpr = Math.min(2, devicePixelRatio || 1);
          W = root.clientWidth; H = root.clientHeight; R = Math.max(44, Math.min(W, H) * .09);
          canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + "px"; canvas.style.height = H + "px";
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        size(); addEventListener("resize", size);

        const st = { hp: SD.hp, you: MAX, safe: 0, flash: 0, shake: 0, t: 0, charge: 0, healIn: 7, wave: 0, phase: -1, pause: 1.2, paused: false, hot: 0 };
        const next = { shot: 1.2, punch: 2, laser: 3, junk: 1.5 };
        const boss = { x: W / 2, y: H * .28, tx: W / 2, ty: H * .28, dash: 0 };
        const me = { x: W / 2, y: H * .8 };
        const shots = [], fists = [], lasers = [], junk = [], heals = [], sparks = [], pops = [];
        const part = () => st.hp / SD.hp;
        const rage = () => 1 + (1 - part()) * 1.1;   // she gets faster as she gets hurt

        const showHp = () => {
          herBar.style.width = Math.max(0, part()) * 100 + "%"; youBar.style.width = Math.max(0, st.you) / MAX * 100 + "%";
          herNum.textContent = `${fmt(Math.max(0, Math.ceil(st.hp)))}/${fmt(SD.hp)}`; youNum.textContent = `${Math.max(0, Math.ceil(st.you))}/${MAX}`;
          youHp.classList.toggle("low", st.you <= MAX * .3);
        };
        const showSurge = () => { surgeFill.style.height = st.charge / SD.charge * 100 + "%"; surge.classList.toggle("full", st.charge >= SD.charge); surge.setAttribute("aria-disabled", String(st.charge < SD.charge)); };
        const say = (text, bad) => { const d = el("div", bad ? "bad" : "", text); feed.prepend(d); while (feed.children.length > 4) feed.lastChild.remove(); setTimeout(() => d.remove(), 3200); };
        const burst = (x, y, n, c, sp = 320) => { for (let i = 0; i < n; i++) sparks.push({ x, y, vx: (Math.random() - .5) * sp, vy: (Math.random() - .5) * sp, t: 0, c }); };
        showHp(); showSurge();

        function banner(big, small) {
          const b = el("div", "sdbanner"); b.append(el("b", null, big), el("small", null, small));
          root.append(b);
          b.animate([{ opacity: 0, transform: "translate(-50%,-50%) scale(.8)" }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)", offset: .15 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration: 2000, fill: "forwards" }).onfinish = () => b.remove();
        }
        function setPhase(p) {
          st.phase = p; st.pause = 1.6; root.dataset.phase = p;
          phaseTag.textContent = `Phase ${p + 1}: ${SD.phases[p]}`;
          banner(`Phase ${p + 1}`, SD.phases[p]);
          sound(p ? "rise" : "arrive");
          shots.length = fists.length = lasers.length = junk.length = 0;   // a clean start for each phase
        }
        function damage(n, x, y) {
          st.hp = Math.max(0, st.hp - n); st.flash = .12;
          pops.push({ x, y, t: 0, text: `-${fmt(Math.ceil(n))}`, c: "#ffd27a" });
          showHp();
          if (st.hp <= 0) end(true);
        }
        function hurt(n, why, c = "#ff5a6e") {
          if (st.safe > 0 || done) return;
          st.you -= n; st.safe = 1.1; st.shake = .3; sound("hurt");
          root.classList.remove("ow"); void root.offsetWidth; root.classList.add("ow");
          burst(me.x, me.y, 12, c, 420);
          say(`${why} -${n}`, true);
          showHp();
          if (st.you <= 0) end(false);
        }

        /* her attacks */
        const shoot = (a, speed, r = 9) => shots.push({ x: boss.x, y: boss.y + R * .2, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r });
        const aim = () => Math.atan2(me.y - boss.y, me.x - boss.x);
        function rifle() {   // a quick burst of aimed bullets
          const n = st.phase === 2 ? 5 : 3, speed = 380 * rage();
          for (let i = 0; i < n; i++) setTimeout(() => !done && !st.paused && shoot(aim() + rnd(-.08, .08), speed), i * 110);
        }
        function ring() { const n = 14, off = Math.random() * Math.PI; for (let i = 0; i < n; i++) shoot(off + i / n * Math.PI * 2, 230 * rage(), 10); }
        function punch() {   // lands where you are now
          fists.push({ x: me.x + rnd(-20, 20), y: me.y + rnd(-20, 20), t: 0, time: Math.max(.7, 1.15 / rage()), r: 58 });
        }
        function laser() {
          const sweep = st.phase === 2 && Math.random() < .5;
          lasers.push({ a: aim() + (sweep ? -.55 : 0), spin: sweep ? 1.1 : 0, t: 0, warn: Math.max(.6, 1.05 / rage()), fire: sweep ? .9 : .35, w: 26 });
          sound("charge");
        }
        function throwJunk() {
          const a = aim() + rnd(-.15, .15), speed = rnd(260, 330) * rage();
          junk.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, spin: rnd(-5, 5), r: 0, text: JUNK[Math.floor(Math.random() * JUNK.length)] });
        }

        /* you */
        const place = e => { const r = root.getBoundingClientRect(); me.x = e.clientX - r.left; me.y = e.clientY - r.top; player.style.transform = `translate(${me.x}px, ${me.y}px)`; };
        root.onpointermove = e => { if (!st.paused) place(e); };
        root.onpointerdown = e => {
          if (done || st.paused || e.target.closest("button")) return;
          place(e);
          // smash flying junk, block a fist, or hit her
          for (let i = junk.length - 1; i >= 0; i--) {
            const j = junk[i];
            if (Math.hypot(me.x - j.x, me.y - j.y) < 48) { junk.splice(i, 1); sound("snap"); burst(j.x, j.y, 14, "#9fb3c8"); pops.push({ x: j.x, y: j.y, t: 0, text: "Smashed!", c: "#7dffb0" }); damage(hit * 2, boss.x, boss.y - R); st.charge = Math.min(SD.charge, st.charge + 2); showSurge(); return; }
          }
          for (let i = fists.length - 1; i >= 0; i--) {
            const f = fists[i];
            if (Math.hypot(me.x - f.x, me.y - f.y) < 40) { fists.splice(i, 1); sound("hit"); burst(f.x, f.y, 14, "#ffcf9e"); pops.push({ x: f.x, y: f.y, t: 0, text: "Blocked!", c: "#7dffb0" }); damage(hit * SD.block, boss.x, boss.y - R); st.charge = Math.min(SD.charge, st.charge + 3); showSurge(); return; }
          }
          if (st.pause <= 0 && Math.hypot(me.x - boss.x, me.y - boss.y) < R * 1.25) {
            sound("zap"); burst(me.x, me.y, 6, "#fff", 300);
            boss.tx = boss.x + (boss.x - me.x) * 1.6; boss.ty = boss.y + (boss.y - me.y) * 1.6;   // she flinches away
            st.charge = Math.min(SD.charge, st.charge + 1); showSurge();
            damage(hit, me.x, me.y - 12);
          }
        };
        function blast() {   // Compound Surge: a big hit that also wipes out everything on screen
          if (done || st.paused || st.charge < SD.charge) return;
          st.charge = 0; showSurge();
          shots.length = fists.length = lasers.length = junk.length = 0;
          st.wave = 1; st.shake = .4; sound("arrive");
          burst(boss.x, boss.y, 34, "#6ee7ff", 700);
          say(`Compound Surge! -${fmt(hit * SD.surge)}`);
          damage(hit * SD.surge, boss.x, boss.y - R);
        }
        surge.onclick = blast;
        const keys = e => { if (e.code === "Space") { e.preventDefault(); blast(); } };
        addEventListener("keydown", keys);
        quit.onclick = () => {
          if (done || st.paused) return;
          st.paused = true;
          const box = el("div", "sdask"), card = el("div"), row = el("div", "row");
          const keep = el("button", "main", "Keep Fighting"), yes = el("button", null, "Give Up");
          keep.type = yes.type = "button";
          keep.onclick = () => { box.remove(); st.paused = false; };
          yes.onclick = () => { box.remove(); st.paused = false; st.you = 0; showHp(); end(false); };
          row.append(keep, yes); card.append(el("h2", null, "Give up?"), el("p", null, quitText), row); box.append(card);
          root.append(box); keep.focus();
        };
        player.style.transform = `translate(${me.x}px, ${me.y}px)`;
        root.peek = () => ({ x: boss.x, y: boss.y, hp: st.hp, you: st.you, phase: st.phase, fists: fists.map(f => [f.x, f.y]), junk: junk.map(j => [j.x, j.y]) });   // for testing
        root.hurt = n => damage(n, boss.x, boss.y);   // (for testing)

        /* the clock */
        let last = performance.now();
        function frame(now) {
          if (done) return;
          const dt = Math.min(.05, (now - last) / 1000); last = now;
          if (st.paused) { raf = requestAnimationFrame(frame); return; }
          st.t += dt;
          const n = SD.phases.length, p = Math.min(n - 1, Math.floor((1 - part()) * n));   // her health decides the phase (3 for Soldier Dawn, 2 for Dawnlander)
          if (p !== st.phase) setPhase(p);
          const r = rage();

          // she moves to a new spot whenever she gets near the last one, and sometimes dashes
          const speed = (200 + (1 - part()) * 220) * (boss.dash > 0 ? 2.6 : 1) * (lasers.length ? .25 : 1);
          boss.dash -= dt;
          const dx = boss.tx - boss.x, dy = boss.ty - boss.y, dist = Math.hypot(dx, dy);
          if (dist < 20) { boss.tx = rnd(R, W - R); boss.ty = rnd(R + 60, H * .62); if (Math.random() < .25 + st.phase * .12) boss.dash = .45; }
          else { boss.x += dx / dist * Math.min(dist, speed * dt); boss.y += dy / dist * Math.min(dist, speed * dt); }
          boss.x = Math.max(R, Math.min(W - R, boss.x)); boss.y = Math.max(R + 56, Math.min(H - R - 70, boss.y));

          if (st.pause > 0) st.pause -= dt;
          else {
            if ((next.shot -= dt * r) <= 0) { if (st.phase === 2 && Math.random() < .4) ring(); else rifle(); next.shot = [1.6, 2.4, 1.7][st.phase] + rnd(-.3, .3); }
            if ((next.punch -= dt * r) <= 0) { punch(); next.punch = [1.5, 2.6, 3.2][st.phase] + rnd(-.3, .3); }
            if (st.phase >= 1 && (next.laser -= dt * r) <= 0) { laser(); next.laser = [9, 2.9, 3.4][st.phase] + rnd(-.4, .4); }
            if (st.phase === 2 && (next.junk -= dt * r) <= 0) { throwJunk(); next.junk = .95 + rnd(-.2, .2); }
          }
          st.safe -= dt;

          for (let i = shots.length - 1; i >= 0; i--) {
            const s = shots[i]; s.x += s.vx * dt; s.y += s.vy * dt;
            if (s.x < -40 || s.y < -40 || s.x > W + 40 || s.y > H + 40) { shots.splice(i, 1); continue; }
            if (st.safe <= 0 && Math.hypot(s.x - me.x, s.y - me.y) < s.r + 16) { shots.splice(i, 1); hurt(SD.shot, "Shot!", "#ffb15c"); }
          }
          for (let i = fists.length - 1; i >= 0; i--) {
            const f = fists[i];
            if ((f.t += dt) < f.time) continue;
            fists.splice(i, 1); burst(f.x, f.y, 10, "#ff8a5c", 260); sound("hit");
            if (Math.hypot(me.x - f.x, me.y - f.y) < f.r) hurt(SD.punch, "Punched!");
          }
          st.hot = 0;
          for (let i = lasers.length - 1; i >= 0; i--) {
            const l = lasers[i]; l.t += dt;
            if (l.t < l.warn) { st.hot = Math.max(st.hot, l.t / l.warn); continue; }
            if (!l.fired) { l.fired = true; sound("zap"); st.shake = .2; }
            st.hot = 1;
            l.a += l.spin * dt;
            if (fromLine(me.x, me.y, boss.x, boss.y, l.a) < l.w + 14) hurt(SD.laser, "Laser!");
            if (l.t > l.warn + l.fire) lasers.splice(i, 1);
          }
          for (let i = junk.length - 1; i >= 0; i--) {
            const j = junk[i]; j.x += j.vx * dt; j.y += j.vy * dt; j.r += j.spin * dt;
            if (j.x < -80 || j.y < -80 || j.x > W + 80 || j.y > H + 80) { junk.splice(i, 1); continue; }
            if (st.safe <= 0 && Math.hypot(j.x - me.x, j.y - me.y) < 38) { junk.splice(i, 1); hurt(SD.junk, "Hit by junk!", "#9fb3c8"); }
          }
          if ((st.healIn -= dt) <= 0) { heals.push({ x: rnd(60, W - 60), y: rnd(H * .4, H * .85), t: 0 }); st.healIn = rnd(8, 11); }
          for (let i = heals.length - 1; i >= 0; i--) {
            const o = heals[i]; o.t += dt;
            if (o.t > 6) { heals.splice(i, 1); continue; }
            if (Math.hypot(o.x - me.x, o.y - me.y) < 34) {
              heals.splice(i, 1);
              const gain = Math.ceil((MAX - st.you) * SD.heal); st.you += gain; sound("rise");
              pops.push({ x: o.x, y: o.y - 10, t: 0, text: `+${gain}`, c: "#6ee7ff" }); say(`Healed +${gain}`);
              showHp();
            }
          }
          player.classList.toggle("blink", st.safe > 0);
          draw();
          raf = requestAnimationFrame(frame);
        }

        function draw() {
          ctx.save();
          ctx.clearRect(0, 0, W, H);
          if (st.shake > 0 && !calm) { st.shake -= 1 / 60; ctx.translate(rnd(-6, 6), rnd(-6, 6)); }
          // lasers: a thin red warning line, then the beam
          for (const l of lasers) {
            const len = Math.hypot(W, H) * 1.2, ex = boss.x + Math.cos(l.a) * len, ey = boss.y + Math.sin(l.a) * len;
            if (l.t < l.warn) {
              ctx.strokeStyle = `rgba(255,60,40,${.25 + .5 * (Math.floor(l.t * 10) % 2)})`; ctx.lineWidth = 3; ctx.setLineDash([14, 10]);
              ctx.beginPath(); ctx.moveTo(boss.x, boss.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
              ctx.strokeStyle = "rgba(255,60,40,.08)"; ctx.lineWidth = l.w * 2; ctx.beginPath(); ctx.moveTo(boss.x, boss.y); ctx.lineTo(ex, ey); ctx.stroke();
            } else {
              ctx.save(); ctx.shadowColor = "#ff3b1f"; ctx.shadowBlur = 40;
              ctx.strokeStyle = "#ff3b1f"; ctx.lineWidth = l.w * 2; ctx.beginPath(); ctx.moveTo(boss.x, boss.y); ctx.lineTo(ex, ey); ctx.stroke();
              ctx.strokeStyle = "#fff4dc"; ctx.lineWidth = l.w * .7; ctx.beginPath(); ctx.moveTo(boss.x, boss.y); ctx.lineTo(ex, ey); ctx.stroke();
              ctx.restore();
            }
          }
          // fists: where the punch lands, with a red ring closing in
          for (const f of fists) {
            const k = f.t / f.time;
            ctx.fillStyle = `rgba(255,40,40,${.08 + k * .18})`; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "#ff3b3b"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (2.4 - 1.4 * k), 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = "#ff3b3b88"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.stroke();
            ctx.font = "34px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("👊", f.x, f.y);
          }
          // healing orbs: blue Compound D, blinking before they fade
          for (const o of heals) {
            if (o.t > 4.5 && Math.floor(o.t * 8) % 2) continue;
            const rr = 15 + Math.sin(st.t * 5) * 2, g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, rr * 2);
            g.addColorStop(0, "#eafcff"); g.addColorStop(.4, "#2fa8ff"); g.addColorStop(1, "transparent");
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(o.x, o.y, rr * 2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#fff"; ctx.fillRect(o.x - 8, o.y - 2.5, 16, 5); ctx.fillRect(o.x - 2.5, o.y - 8, 5, 16);
          }
          // bullets
          for (const s of shots) {
            const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2.2);
            g.addColorStop(0, "#fff"); g.addColorStop(.35, "#ff9a3d"); g.addColorStop(1, "transparent");
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 2.2, 0, Math.PI * 2); ctx.fill();
          }
          // flying junk
          ctx.font = "800 13px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          for (const j of junk) {
            const w = ctx.measureText(j.text).width + 22;
            ctx.save(); ctx.translate(j.x, j.y); ctx.rotate(j.r);
            ctx.shadowColor = "#000"; ctx.shadowBlur = 12;
            ctx.fillStyle = "#2a2f3a"; ctx.beginPath(); ctx.roundRect(-w / 2, -15, w, 30, 9); ctx.fill();
            ctx.shadowBlur = 0; ctx.strokeStyle = "#ff6a3d"; ctx.lineWidth = 2; ctx.stroke();
            ctx.fillStyle = "#fff"; ctx.fillText(j.text, 0, 1);
            ctx.restore();
          }
          if (st.wave > 0) {
            st.wave -= 1 / 40;
            ctx.strokeStyle = `rgba(110,231,255,${st.wave})`; ctx.lineWidth = 10 * st.wave + 2;
            ctx.beginPath(); ctx.arc(boss.x, boss.y, (1 - st.wave) * Math.max(W, H) * .8 + R, 0, Math.PI * 2); ctx.stroke();
          }
          // Soldier Dawn, with a fiery glow (and her chest heating up before a laser)
          ctx.save();
          ctx.shadowColor = "#ff4a1f"; ctx.shadowBlur = 26 + Math.sin(st.t * 6) * 8;
          ctx.fillStyle = "#b3260e"; ctx.beginPath(); ctx.roundRect(boss.x - R - 5, boss.y - R - 5, (R + 5) * 2, (R + 5) * 2, R * .2); ctx.fill();
          ctx.restore();
          ctx.save(); ctx.beginPath(); ctx.roundRect(boss.x - R, boss.y - R, R * 2, R * 2, R * .16); ctx.clip();
          if (bossImg.complete && bossImg.naturalWidth) ctx.drawImage(bossImg, boss.x - R, boss.y - R, R * 2, R * 2);
          if (st.flash > 0) { st.flash -= 1 / 60; ctx.fillStyle = "#ffffffaa"; ctx.fillRect(boss.x - R, boss.y - R, R * 2, R * 2); }
          ctx.restore();
          if (st.hot > 0) {
            const cy = boss.y + R * .3, rr = R * (.25 + st.hot * .25) * (1 + Math.sin(st.t * 30) * .08), g = ctx.createRadialGradient(boss.x, cy, 0, boss.x, cy, rr);
            g.addColorStop(0, "#fff"); g.addColorStop(.3, "#ffd27a"); g.addColorStop(.6, "#ff4a1f"); g.addColorStop(1, "transparent");
            ctx.globalAlpha = Math.min(1, st.hot * 1.5); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(boss.x, cy, rr, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
          }
          // sparks and numbers
          for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i]; s.t += 1 / 60; s.x += s.vx / 60; s.y += s.vy / 60;
            if (s.t > .5) { sparks.splice(i, 1); continue; }
            ctx.globalAlpha = 1 - s.t * 2; ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalAlpha = 1; ctx.font = "800 20px Inter, system-ui, sans-serif";
          for (let i = pops.length - 1; i >= 0; i--) {
            const o = pops[i]; o.t += 1 / 60;
            if (o.t > .75) { pops.splice(i, 1); continue; }
            ctx.globalAlpha = 1 - o.t / .75; ctx.fillStyle = o.c; ctx.fillText(o.text, o.x, o.y - o.t * 60);
          }
          ctx.restore();
        }

        /* the end */
        function end(won) {
          if (done) return;
          done = true;
          cancelAnimationFrame(raf);
          removeEventListener("keydown", keys); removeEventListener("resize", size);
          draw();
          root.classList.add("over", won ? "win" : "lose");
          sound(won ? "win" : "lose");
          const box = el("div", "sdend"), cont = el("button", "sdgofight", "Continue"); cont.type = "button";
          box.append(el("h2", null, won ? `${SD.name} is defeated!` : `${SD.name} won`), el("p", null, won ? "You did it!" : "She was too strong this time."), cont);
          root.append(box);
          setTimeout(() => cont.focus(), 400);
          cont.onclick = async () => {
            await root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" }).finished;
            root.remove();
            finish(won);
          };
        }
        raf = requestAnimationFrame(t => { last = t; frame(t); });
      }
    });
  }

  return { fight };
})();
