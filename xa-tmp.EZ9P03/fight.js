/* The Temu Dawn fight: three minigames, and you need to win two of them.
   Each minigame fills "box", calls done(won, text) once, and returns a
   function that stops it early. */
"use strict";
const ROUNDS = [
  {
    name: "Knock-off knockout", rule: "Click 14 orange knock-off boxes in 20 seconds. Don't click your own blue Product, or you lose one.",
    play(box, done, k = 1) {
      let hits = 0, time = 20 * k, next = 0;
      const info = h("p", { class: "ginfo" }), cells = Array.from({ length: 9 }, () => h("button", { class: "hole", "aria-label": "Empty" }));
      const show = () => { info.textContent = title(`${hits} of 14 boxes, ${Math.ceil(time)}s left`); };
      const clear = c => { c.className = "hole"; c.kind = ""; c.replaceChildren(); c.setAttribute("aria-label", "Empty"); };
      for (const c of cells) c.onpointerdown = c.onclick = e => {
        if ((e.type === "click" && e.detail) || !c.kind) return;      // the pointer already counted
        hits = Math.max(0, hits + (c.kind === "fake" ? 1 : -1));
        clear(c); show();
        if (hits >= 14) { clearInterval(timer); done(true, "You knocked out her knock-offs!"); }
      };
      box.append(info, h("div", { class: "holes" }, cells));
      const timer = setInterval(() => {
        time -= .1; next -= .1;
        for (const c of cells) if (c.kind && (c.life -= .1) <= 0) clear(c);
        if (next <= 0) {
          const free = cells.filter(c => !c.kind), c = free[Math.floor(Math.random() * free.length)];
          if (c) {
            c.kind = Math.random() < .72 ? "fake" : "real"; c.life = 1.5; c.className = "hole " + c.kind;
            c.append(c.kind === "fake" ? boxIcon() : productIcon()); c.setAttribute("aria-label", c.kind === "fake" ? "Knock-off box" : "Your Product");
          }
          next = .6;
        }
        show();
        if (time <= 0) { clearInterval(timer); done(false, `Out of time, with ${hits} of 14 boxes.`); }
      }, 100);
      show();
      return () => clearInterval(timer);
    },
  },
  {
    name: "Price war", rule: "She pulls the customers her way. Click Pull as fast as you can, and have more than half of them after 12 seconds.",
    play(box, done, k = 1) {
      let at = 50, time = 12 * k, over = false;
      const info = h("p", { class: "ginfo" }), mine = h("i"), pull = h("button", { class: "pull" }, "Pull!");
      const end = (won, text) => { if (over) return; over = true; clearInterval(timer); done(won, text); };
      const show = () => { mine.style.width = at + "%"; info.textContent = title(`You have ${Math.round(at)}% of the customers, ${Math.ceil(time)}s left`); };
      pull.onclick = () => { at = Math.min(100, at + 3.6); show(); if (at >= 100) end(true, "Every customer came back to you!"); };
      pull.onkeydown = e => { if (e.repeat) e.preventDefault(); };
      box.append(info, h("div", { class: "tug" }, mine), pull);
      const timer = setInterval(() => {
        time -= .05; at -= (8 + (12 - time) * .42) * .05; show();
        if (at <= 0) end(false, "She took every customer.");
        else if (time <= 0) end(at > 50, at > 50 ? "You won the price war!" : "She ended up with more customers.");
      }, 50);
      show(); pull.focus();
      return () => { over = true; clearInterval(timer); };
    },
  },
  {
    name: "Find the fake", rule: "Temu Dawn is hiding among the real Dawns. Find her 5 times in 14 seconds. A wrong click costs 2 seconds.",
    play(box, done, k = 1) {
      const sizes = [12, 18, 24, 30, 36]; let found = 0, time = 14 * k;
      const info = h("p", { class: "ginfo" }), grid = h("div", { class: "crowd" });
      const show = () => { info.textContent = title(`Found ${found} of 5, ${Math.max(0, Math.ceil(time))}s left`); };
      function deal() {
        const n = sizes[found], fake = Math.floor(Math.random() * n);
        grid.replaceChildren(...Array.from({ length: n }, (_, i) => {
          const b = h("button", { "aria-label": "Face " + (i + 1) }, h("img", { src: i === fake ? GAME.temu.face : GAME.forms[0].image, alt: i === fake ? "Dawn with glowing red eyes" : "Dawn", draggable: "false" }));
          b.onclick = () => {
            if (i !== fake) { time -= 2; b.classList.add("wrong"); b.disabled = true; return show(); }
            if (++found === 5) { clearInterval(timer); show(); done(true, "You found her every time!"); } else { deal(); show(); }
          };
          return b;
        }));
      }
      box.append(info, grid);
      const timer = setInterval(() => { time -= .1; show(); if (time <= 0) { clearInterval(timer); done(false, `Out of time. You found her ${found} of 5 times.`); } }, 100);
      deal(); show();
      return () => clearInterval(timer);
    },
  },
];


/* Runs a boss fight inside "dialog", then calls over(won). "boss" has the name,
   pictures and rounds; "k" stretches the time in every round; "afterRound(won)"
   can return extra text for the end of each round (like Dawnos hurting your army). */
function bossFight(dialog, boss, over) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, k = boss.k || 1;
  let round = 0, won = 0, lost = 0, stop = null;
  const box = h("div", { class: "round" }), score = h("p", { class: "fscore" });
  const quit = h("button", { class: "quit", onclick: () => finish(false) }, "Give up");
  dialog.replaceChildren(h("div", { class: "fhead" }, h("img", { src: calm ? boss.still : boss.image, alt: boss.alt }), h("div", null, h("h2", null, boss.name), score, quit)), box);
  const tally = () => { score.textContent = `You ${won}, ${boss.name} ${lost}. First to 2 wins.`; };
  function finish(result) { stop?.(); stop = null; dialog.close(); over(result); }
  function intro() {
    const r = boss.rounds[round];
    tally();
    const go = h("button", { class: "main", onclick: settled(() => {
      box.replaceChildren(h("h3", null, r.name));
      stop = r.play(box, (ok, text) => {
        stop = null; ok ? won++ : lost++; round++; tally();
        const end = won === 2 || lost === 2, extra = boss.afterRound?.(ok);
        const next = h("button", { class: "main", onclick: settled(() => end ? finish(won === 2) : intro()) }, end ? "Finish" : "Next round");
        box.replaceChildren(...[h("h3", null, ok ? "You won the round" : `${boss.he} won the round`), h("p", null, plain(text)),
          extra && h("p", { class: "hurt" }, plain(extra)), h("div", { class: "row" }, next)].filter(Boolean));
        next.focus();
      }, k);
    }) }, "Start");
    box.replaceChildren(...[h("h3", null, `Round ${round + 1}: ${r.name}`), h("p", null, plain(r.rule)),
      k > 1 && h("p", { class: "perk" }, plain("Your wish gives you 50% more time.")), h("div", { class: "row" }, go)].filter(Boolean));
    go.focus();
  }
  dialog.oncancel = e => e.preventDefault();          // Esc doesn't skip the fight
  intro(); dialog.showModal();
}

/* The Temu Dawn fight. */
function temuFight(dialog, over) {
  const T = GAME.temu;
  bossFight(dialog, { name: T.name, he: "She", image: T.image, still: T.still, alt: T.name + " with glowing red eyes, holding a phone", rounds: ROUNDS }, over);
}

/* ---------- the Dawnos battle ----------
   First "Dawnos has arrived!", then the battle: Dawnos flies around the screen
   throwing attacks. Your cursor is Ultra Dawn: keep it away from the attacks
   (each hit costs you health and hurts your Dawn Force), and click Dawnos to
   take away her health. Calls over(won) at the end. */
// big numbers the way the game writes them (1.5Qa); plain rounding if the game isn't loaded
const num = n => typeof Core !== "undefined" && Core.fmt ? Core.fmt(n) : String(Math.round(n));

function dawnosBattle(root, o, over) {
  const X = o.boss, F = { ...X.fight, ...o.fight }, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pace = o.slow ? .6 : 1;                     // the "Slow Dawnos down" wish
  let raf = 0, timers = [], done = false;
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  let lastShot = null;   // a picture of the battle right before it was lost (for the snap)
  const close = won => {
    if (done) return; done = true;
    cancelAnimationFrame(raf); timers.forEach(clearTimeout);
    removeEventListener("resize", size); root.closeKeys?.();
    root.hidden = true; root.replaceChildren(); root.className = "arena";
    over(won, lastShot);
  };

  /* 1. "Dawnos has arrived!" */
  root.className = "arena intro" + (calm ? " calm" : "");
  const pic = h("div", { class: "arrive" }, h("img", { src: X.image, alt: X.name, draggable: "false" }));
  const words = h("h2", { class: "arrived" }, ...`You arrived at ${X.name}!`.toUpperCase().split("").map((ch, i) => { const s = h("span", null, plain(ch === " " ? "\u00a0" : ch)); s.style.setProperty("--i", i); return s; }));
  const how = h("p", { class: "how" }, plain("Your health is your Dawns, and each click on Dawnos hits her for your Dawns per click. Clicks also charge your Galaxy Blast (press Space when it's full). Grab green orbs to heal. Dodge her attacks: each hit costs health and Dawn Force members."));
  const go = h("button", { class: "main fightgo" }, "Fight!");
  root.replaceChildren(h("div", { class: "bolts" }, h("i"), h("i"), h("i")), h("div", { class: "quake" }, h("i"), h("i"), h("i")), pic, words, how, go);
  root.hidden = false;
  o.sound?.("arrive");
  later(() => { root.classList.add("ready"); go.focus(); }, calm ? 300 : 2600);
  go.onclick = settled(battle);

  /* 2. the battle */
  let canvas, ctx, W = 0, H = 0, R = 60;
  function size() {
    if (!canvas) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = root.clientWidth; H = root.clientHeight; R = Math.max(42, Math.min(W, H) * .085);
    canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + "px"; canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function battle() {
    root.className = "arena fighting" + (calm ? " calm" : "");
    const img = new Image(); img.src = X.image;
    canvas = h("canvas", { class: "battlefield", "aria-label": `${X.name} flying around the screen` });
    ctx = canvas.getContext("2d");
    const herBar = h("i"), youBar = h("i"), herNum = h("b"), youNum = h("b"), feed = h("div", { class: "feed", role: "status" });
    const blastFill = h("i"), blastBtn = h("button", { class: "blast", type: "button", "aria-label": "Galaxy Blast" }, blastFill, h("span", null, plain("Galaxy Blast")));
    // giving up has to be confirmed (she'll snap); the battle pauses while you decide
    const quit = h("button", { class: "quit", onclick: () => { if (!done && !st.paused && !root.classList.contains("over")) askQuit(); } }, "Give up");
    function askQuit() {
      st.paused = true;
      const box = h("div", { class: "quitask", role: "alertdialog", "aria-label": "Give up?" });
      const keep = h("button", { class: "main", onclick: () => { box.remove(); st.paused = false; } }, "Keep fighting");
      const yes = h("button", { onclick: () => { box.remove(); end(false, "You gave up."); } }, "Give up");
      box.append(h("div", null, h("h2", null, plain("Give up?")), h("p", null, plain(o.quitText || `${X.name} will snap the ${X.gauntlet}.`)), h("div", { class: "row" }, keep, yes)));
      root.append(box); keep.focus();
    }
    const player = h("div", { class: "player" }, h("img", { class: "paura", src: o.player.aura, alt: "", draggable: "false" }), h("img", { class: "pface", src: o.player.image, alt: "Ultra Dawn", draggable: "false" }));
    root.replaceChildren(canvas,
      h("div", { class: "hud top" }, h("span", null, plain(X.name)), h("div", { class: "hp her" }, herBar), herNum, quit),
      h("div", { class: "hud bottom" }, h("span", null, plain("Ultra Dawn")), h("div", { class: "hp you" }, youBar), youNum, blastBtn),
      feed, player);
    size(); addEventListener("resize", size);

    let freezing = false;
    const st = { hp: F.health, you: F.playerHealth, safe: 0, flash: 0, shake: 0, t: 0, next: 1.4, charge: 0, healIn: 6, wave: 0 };
    const heals = [];
    const boss = { x: W / 2, y: H * .3, tx: W / 2, ty: H * .3, dash: 0 };
    const me = { x: W / 2, y: H * .78 };
    const shots = [], sparks = [], pops = [];
    const showBlast = () => {
      blastFill.style.height = st.charge / F.charge * 100 + "%";
      blastBtn.classList.toggle("full", st.charge >= F.charge); blastBtn.setAttribute("aria-disabled", st.charge < F.charge);
    };
    // Ultra Dawn's Galaxy Blast: a big hit on Dawnos that also wipes out every attack on screen
    function blast() {
      if (done || st.charge < F.charge || root.classList.contains("over")) return;
      st.charge = 0; showBlast(); shots.length = 0;
      st.hp = Math.max(0, st.hp - F.blast * F.damage); st.flash = .4; st.wave = 1; st.shake = .4; o.sound?.("arrive");
      pops.push({ x: boss.x, y: boss.y - R, t: 0, text: `-${num(F.blast * F.damage)}` });
      for (let i = 0; i < 30; i++) sparks.push({ x: boss.x, y: boss.y, vx: (Math.random() - .5) * 700, vy: (Math.random() - .5) * 700, t: 0, c: ["#c084fc", "#60a5fa", "#f472b6", "#fff"][i % 4] });
      say(`Galaxy Blast! -${num(F.blast * F.damage)}`);
      showHp();
      if (st.hp <= 0) end(true, `${X.name} is defeated!`);
    }
    blastBtn.onclick = blast;
    const keys = e => { if (e.code === "Space") { e.preventDefault(); blast(); } };
    addEventListener("keydown", keys);
    root.closeKeys = () => removeEventListener("keydown", keys);
    const showHp = () => {
      herBar.style.width = st.hp / F.health * 100 + "%"; youBar.style.width = Math.max(0, st.you) / F.playerHealth * 100 + "%";
      herNum.textContent = `${num(Math.max(0, st.hp))}/${num(F.health)}`; youNum.textContent = `${num(Math.max(0, st.you))}/${num(F.playerHealth)}`;
    };
    root.peek = () => ({ x: boss.x, y: boss.y, hp: st.hp, you: st.you, shots: shots.length, heals: heals.map(p => [p.x, p.y]) });   // for testing
    const say = (text, bad) => { const el = h("div", { class: bad ? "bad" : "" }, plain(text)); feed.prepend(el); while (feed.children.length > 4) feed.lastChild.remove(); setTimeout(() => el.remove(), 3500); };
    showHp();

    // the cursor (or a finger) is Ultra Dawn
    const place = e => { const r = root.getBoundingClientRect(); me.x = e.clientX - r.left; me.y = e.clientY - r.top; player.style.transform = `translate(${me.x}px, ${me.y}px)`; };
    root.onpointermove = place;
    root.onpointerdown = e => {
      if (e.target.closest("button")) return;
      place(e);
      if (Math.hypot(me.x - boss.x, me.y - boss.y) < R * 1.3) {      // a hit on Dawnos (a little generous)
        st.hp = Math.max(0, st.hp - F.damage); st.flash = .12; o.sound?.("zap");
        st.charge = Math.min(F.charge, st.charge + 1); showBlast();
        pops.push({ x: me.x, y: me.y - 10, t: 0, text: `-${num(F.damage)}` });
        for (let i = 0; i < 6; i++) sparks.push({ x: me.x, y: me.y, vx: (Math.random() - .5) * 300, vy: (Math.random() - .5) * 300, t: 0, c: "#fff" });
        boss.tx = boss.x + (boss.x - me.x) * 1.5; boss.ty = boss.y + (boss.y - me.y) * 1.5;   // she flinches away
        showHp();
        if (st.hp <= 0) end(true, `${X.name} is defeated!`);
      }
    };
    player.style.transform = `translate(${me.x}px, ${me.y}px)`;

    // her attacks: aimed shots, spreads, and (once she's hurt) rings and fast volleys
    const colors = X.stones.map(s => s.color);
    const shoot = (ang, speed, r = 11) => shots.push({ x: boss.x, y: boss.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r, c: colors[Math.floor(Math.random() * colors.length)] });
    function attack() {
      // she gets faster and meaner as she loses health; below half she's enraged
      const hurt = 1 - st.hp / F.health, rage = hurt > .5, aim = Math.atan2(me.y - boss.y, me.x - boss.x), speed = (340 + hurt * 240) * pace;
      const roll = Math.random(), ring = n => { const off = Math.random() * Math.PI; for (let i = 0; i < n; i++) shoot(off + i / n * Math.PI * 2, speed * .7); };
      if (hurt > .25 && roll < .22) { ring(rage ? 16 : 12); if (rage) later(() => !done && ring(16), 350); }
      else if (roll < .5) for (const d of rage ? [-.5, -.25, 0, .25, .5] : [-.3, 0, .3]) shoot(aim + d, speed);
      else if (hurt > .4 && roll < .72) for (let i = 0; i < (rage ? 6 : 4); i++) later(() => !done && shoot(Math.atan2(me.y - boss.y, me.x - boss.x), speed * 1.2, 9), i * 120);
      else { shoot(aim, speed * 1.15, 14); shoot(aim + .9, speed, 11); shoot(aim - .9, speed, 11); }
      st.next = (1.15 - hurt * .5) / pace;
    }

    let last = performance.now();
    function frame(now) {
      if (done) return;
      if (st.paused) { last = now; raf = requestAnimationFrame(frame); return; }   // waiting on "Give up?"
      const dt = Math.min(.05, (now - last) / 1000); last = now; st.t += dt;
      // Dawnos flies to a new spot whenever she gets near the last one, and sometimes dashes
      const speed = (240 + (1 - st.hp / F.health) * 200) * pace * (boss.dash > 0 ? 2.6 : 1);
      boss.dash -= dt;
      const dx = boss.tx - boss.x, dy = boss.ty - boss.y, dist = Math.hypot(dx, dy);
      if (dist < 20) {
        boss.tx = R + Math.random() * (W - 2 * R); boss.ty = R + 50 + Math.random() * (H * .7 - R - 50);
        if (Math.random() < (st.hp < F.health / 2 ? .5 : .3)) boss.dash = .5;
      } else { boss.x += dx / dist * Math.min(dist, speed * dt); boss.y += dy / dist * Math.min(dist, speed * dt); }
      boss.x = Math.max(R, Math.min(W - R, boss.x)); boss.y = Math.max(R + 40, Math.min(H - R - 40, boss.y));
      if ((st.next -= dt) <= 0) attack();
      // move the attacks; any that touches Ultra Dawn costs health and hurts the Dawn Force
      st.safe -= dt;
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.x < -40 || s.y < -40 || s.x > W + 40 || s.y > H + 40) { shots.splice(i, 1); continue; }
        if (st.safe <= 0 && Math.hypot(s.x - me.x, s.y - me.y) < s.r + 15) {
          shots.splice(i, 1); st.you -= F.hit; st.safe = 1.2; st.shake = .3; o.sound?.("hurt");
          root.classList.remove("ouch"); void root.offsetWidth; root.classList.add("ouch");
          const lost = o.onHit?.();
          say(lost ? `Hit! -${num(F.hit)} health. ${lost}` : `Hit! -${num(F.hit)} health`, true);
          for (let k = 0; k < 10; k++) sparks.push({ x: me.x, y: me.y, vx: (Math.random() - .5) * 420, vy: (Math.random() - .5) * 420, t: 0, c: s.c });
          showHp();
          if (st.you <= 0) return end(false, "Ultra Dawn has no health left.");
        }
      }
      if ((st.healIn -= dt) <= 0) {
        heals.push({ x: 60 + Math.random() * (W - 120), y: H * .35 + Math.random() * (H * .5), t: 0 });
        st.healIn = 7 + Math.random() * 4;
      }
      for (let i = heals.length - 1; i >= 0; i--) {
        const p = heals[i]; p.t += dt;
        if (p.t > 7) { heals.splice(i, 1); continue; }
        if (Math.hypot(p.x - me.x, p.y - me.y) < 34) {
          heals.splice(i, 1);
          const gain = (F.playerHealth - st.you) * F.heal; st.you += gain;   // 20% of the health lost so far o.sound?.("zap");
          pops.push({ x: p.x, y: p.y - 10, t: 0, text: `+${num(gain)}` }); say(`Healed +${num(gain)}`);
          showHp();
        }
      }
      player.classList.toggle("blink", st.safe > 0);
      draw(img);
      raf = requestAnimationFrame(frame);
    }
    function draw(img) {
      ctx.save();
      ctx.clearRect(0, 0, W, H);
      if (st.shake > 0 && !calm) { st.shake -= 1 / 60; ctx.translate((Math.random() - .5) * 10, (Math.random() - .5) * 10); }
      // her shots
      for (const s of shots) {
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2.2);
        g.addColorStop(0, "#fff"); g.addColorStop(.35, s.c); g.addColorStop(1, "transparent");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 2.2, 0, Math.PI * 2); ctx.fill();
      }
      // healing orbs: green, pulsing, with a plus (they blink before they fade)
      for (const p of heals) {
        if (p.t > 5.5 && Math.floor(p.t * 8) % 2) continue;
        const r = 16 + Math.sin(st.t * 5) * 2, g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2);
        g.addColorStop(0, "#ecfdf5"); g.addColorStop(.4, "#22c55e"); g.addColorStop(1, "transparent");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.fillRect(p.x - 8, p.y - 2.5, 16, 5); ctx.fillRect(p.x - 2.5, p.y - 8, 5, 16);
      }
      if (st.wave > 0) {
        st.wave -= 1 / 40;
        ctx.strokeStyle = `rgba(192,132,252,${st.wave})`; ctx.lineWidth = 10 * st.wave + 2;
        ctx.beginPath(); ctx.arc(boss.x, boss.y, (1 - st.wave) * Math.max(W, H) * .8 + R, 0, Math.PI * 2); ctx.stroke();
      }
      // Dawnos, with a pulsing purple glow
      ctx.save();
      ctx.shadowColor = "#b05cff"; ctx.shadowBlur = 30 + Math.sin(st.t * 6) * 10;
      ctx.fillStyle = "#7c3aed"; ctx.beginPath(); ctx.roundRect(boss.x - R - 5, boss.y - R - 5, (R + 5) * 2, (R + 5) * 2, R * .2); ctx.fill();
      ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.roundRect(boss.x - R, boss.y - R, R * 2, R * 2, R * .16); ctx.clip();   // a square picture, like Dawn's
      if (img.complete && img.naturalWidth) ctx.drawImage(img, boss.x - R * 1.25, boss.y - R * 1.25, R * 2.5, R * 2.5);
      if (st.flash > 0) { st.flash -= 1 / 60; ctx.fillStyle = "#ffffffaa"; ctx.fillRect(boss.x - R, boss.y - R, R * 2, R * 2); }
      ctx.restore();
      // sparks and "-1"s
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i]; p.t += 1 / 60; p.x += p.vx / 60; p.y += p.vy / 60;
        if (p.t > .5) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = 1 - p.t * 2; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.font = "800 22px Inter, system-ui, sans-serif"; ctx.textAlign = "center";
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i]; p.t += 1 / 60;
        if (p.t > .7) { pops.splice(i, 1); continue; }
        ctx.globalAlpha = 1 - p.t / .7; ctx.fillStyle = "#fff"; ctx.fillText(p.text, p.x, p.y - p.t * 60);
      }
      ctx.restore();
    }
    // the end of the battle: a burst of light (or darkness), then back to the game
    function end(won, text) {
      if (done || root.classList.contains("over")) return;
      // losing: first take a picture of the battle as it is (it stays frozen meanwhile), for the snap after Continue
      if (!won && o.capture && !freezing) {
        freezing = st.paused = true;
        return o.capture(root).then(s => { lastShot = s; }, () => {}).finally(() => { freezing = "done"; end(won, text); });
      }
      cancelAnimationFrame(raf);
      root.classList.add("over", won ? "win" : "lose");
      o.sound?.(won ? "win" : "snap");   // if she wins, she snaps
      const lost = o.summary?.(won) || [];
      const cont = h("button", { class: "main endgo", onclick: settled(() => close(won)) }, "Continue");
      root.append(h("div", { class: "endtext" }, h("h2", null, won ? `${X.name} is defeated!` : `${X.name} won`), h("p", null, plain(won ? "The universe is saved!" : "Half of everything is gone...")),
        lost.length ? h("div", { class: "losses" }, h("b", null, plain("Dawn Force lost")), ...lost.map(line => h("span", null, plain(line)))) : null, cont));
      later(() => cont.focus(), 400);
    }
    raf = requestAnimationFrame(t => { last = t; frame(t); });
  }
  root.onkeydown = e => { if (e.key === "Escape") e.preventDefault(); };
}
