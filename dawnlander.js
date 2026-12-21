/* =====================================================================
   THE DAWNLANDER FIGHT: a quick mini fight before Dawn can move on from Donnie Butcher.
   It's a small card, not a full battle:
   - Dawnlander's eyes glow and lock onto one of 3 lanes, then fire a laser down it.
     Move your Dawn to another lane (click a lane, or use the arrow keys / A and D).
   - Gold stars pop up on her picture for a moment: click them to hit her.
   - Beat her before the clock runs out. Your hearts and how hard each star hits come from your Dawn's level.
   Mini.fight({...}) gives back a promise: true if you won, false if you lost.
   ===================================================================== */
const Mini = (() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  function fight({ boss, dawn, level = 0, hearts = 3, dmg = 1, sound = () => {} }) {
    return new Promise(finish => {
      const back = el("div", "dlback"), card = el("div", "dlcard");
      card.setAttribute("role", "dialog"); card.setAttribute("aria-label", `Fight ${boss.name}`);
      // the top: her name, health and the clock
      const hpFill = el("i"), clock = el("b", "dlclock"), head = el("div", "dlhead"), hp = el("div", "dlhp");
      hp.append(hpFill); head.append(el("span", "dlname", boss.name), hp, clock);
      // her picture (stars pop up on it), with her eyes glowing before a laser
      const face = el("div", "dlface"), pic = Object.assign(new Image(), { src: boss.image, alt: boss.name, draggable: false }), eyes = el("i", "dleyes");
      face.append(pic, eyes);
      // the 3 lanes, with your Dawn at the bottom of one
      const lanes = el("div", "dllanes"), cols = [0, 1, 2].map(i => { const l = el("button", "dllane"); l.type = "button"; l.setAttribute("aria-label", `Move to lane ${i + 1}`); l.onclick = () => move(i); lanes.append(l); return l; });
      const me = el("div", "dlme"); me.append(Object.assign(new Image(), { src: dawn.image, alt: dawn.name, draggable: false })); lanes.append(me);
      const foot = el("div", "dlfoot"), heartRow = el("span", "dlhearts"), tip = el("span", "dltip", "Click the stars to hit her. Move out of the red lane!");
      foot.append(heartRow, tip);
      const intro = el("div", "dlintro"), go = el("button", "dlgo", "Fight!"); go.type = "button";
      intro.append(el("h2", null, `${boss.name} is in the way!`), el("p", null, `${dawn.name}, Lv ${level}: ${hearts} hearts, ${Math.round(dmg * 10) / 10} damage per star. Beat her in ${boss.time} seconds.`), go);
      card.append(head, face, lanes, foot, intro);
      back.append(card); document.body.append(back);
      back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      card.animate([{ transform: "scale(.9)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 400, easing: "cubic-bezier(.16,1,.3,1)" });
      sound("notice"); go.focus();

      let hpLeft = boss.hp, life = hearts, lane = 1, time = boss.time, over = true, raf = 0, last = 0;
      let nextLaser = 1.4, nextStar = .5, shot = null;
      const stars = [];
      function draw() {
        hpFill.style.width = Math.max(0, hpLeft / boss.hp) * 100 + "%";
        clock.textContent = Math.ceil(Math.max(0, time)) + "s";
        clock.classList.toggle("low", time <= 8);
        heartRow.replaceChildren(...Array.from({ length: hearts }, (_, i) => el("i", i < life ? "on" : "")));
        me.style.left = (lane * 2 + 1) * 100 / 6 + "%";
      }
      function move(i) { if (over) return; lane = Math.max(0, Math.min(2, i)); draw(); }
      const keys = e => {
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { e.preventDefault(); move(lane - 1); }
        if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { e.preventDefault(); move(lane + 1); }
      };
      addEventListener("keydown", keys);

      function star() {   // a gold star on her picture for a moment
        const s = el("button", "dlstar"); s.type = "button"; s.setAttribute("aria-label", "Hit her");
        s.style.left = rnd(12, 88) + "%"; s.style.top = rnd(14, 86) + "%";
        face.append(s);
        const o = { el: s, life: Math.max(.75, 1.25 - (1 - hpLeft / boss.hp) * .4) };
        s.onclick = () => {
          if (over) return;
          s.remove(); stars.splice(stars.indexOf(o), 1);
          hpLeft -= dmg; sound("zap");
          const n = el("span", "dlpop", `-${Math.round(dmg * 10) / 10}`); n.style.left = s.style.left; n.style.top = s.style.top; face.append(n);
          n.animate([{ opacity: 1, transform: "translate(-50%,-50%)" }, { opacity: 0, transform: "translate(-50%,-160%)" }], { duration: 600 }).onfinish = () => n.remove();
          pic.animate([{ filter: "brightness(1.8)" }, { filter: "brightness(1)" }], { duration: 160 });
          draw();
          if (hpLeft <= 0) end(true);
        };
        stars.push(o);
      }
      function laser() {   // her eyes lock onto a lane (usually yours), then fire down it
        const at = Math.random() < .7 ? lane : Math.floor(Math.random() * 3), warn = Math.max(.55, .9 - (1 - hpLeft / boss.hp) * .3);
        cols[at].classList.add("warn"); eyes.classList.add("on"); sound("charge");
        shot = { at, t: 0, warn, fired: false };
      }

      function frame(now) {
        if (over) return;
        const dt = Math.min(.05, (now - last) / 1000); last = now;
        time -= dt;
        if ((nextStar -= dt) <= 0) { star(); nextStar = rnd(.55, .85); }
        for (let i = stars.length - 1; i >= 0; i--) if ((stars[i].life -= dt) <= 0) { stars[i].el.remove(); stars.splice(i, 1); }
        if (!shot && (nextLaser -= dt) <= 0) laser();
        if (shot) {
          shot.t += dt;
          if (!shot.fired && shot.t >= shot.warn) {
            shot.fired = true; sound("hurt");
            cols[shot.at].classList.remove("warn"); cols[shot.at].classList.add("fire");
            if (shot.at === lane) {
              life--; card.animate([{ transform: "translate(0,0)" }, { transform: "translate(-8px,4px)" }, { transform: "translate(6px,-4px)" }, { transform: "translate(0,0)" }], { duration: 260 });
              me.classList.remove("ow"); void me.offsetWidth; me.classList.add("ow");
              draw();
              if (life <= 0) return end(false, "She got you!");
            }
          }
          if (shot.t >= shot.warn + .3) {
            cols[shot.at].classList.remove("fire"); eyes.classList.remove("on"); shot = null;
            nextLaser = Math.max(.5, 1.3 - (1 - hpLeft / boss.hp) * .6) + rnd(-.2, .2);
          }
        }
        if (time <= 0) return end(false, "Out of time!");
        draw();
        raf = requestAnimationFrame(frame);
      }
      go.onclick = () => {
        intro.remove(); over = false; draw();
        last = performance.now(); raf = requestAnimationFrame(frame);
      };

      function end(won, why) {
        if (over) return;
        over = true; cancelAnimationFrame(raf); removeEventListener("keydown", keys);
        stars.forEach(s => s.el.remove()); cols.forEach(c => c.classList.remove("warn", "fire")); eyes.classList.remove("on");
        sound(won ? "win" : "lose");
        const box = el("div", "dlintro " + (won ? "won" : "lost")), ok = el("button", "dlgo", "Continue"); ok.type = "button";
        box.append(el("h2", null, won ? `You beat ${boss.name}!` : `${boss.name} won`), el("p", null, won ? "Dawn can move on now." : `${why} Level up your Dawn for more hearts and damage, then try again.`), ok);
        card.append(box); setTimeout(() => ok.focus(), 300);
        ok.onclick = async () => {
          await back.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }).finished;
          back.remove(); finish(won);
        };
      }
      draw();
    });
  }
  return { fight };
})();
