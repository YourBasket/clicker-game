/* The three mini games. Each one fills "box" and calls done(score) with 0 to 1.
   Each returns a function that stops it early. */
"use strict";
const GAMES = {
  spot(box, done) {
    let hits = 0, time = 20, timer, lit = [];
    const info = h("p", { class: "ginfo" });
    const cells = Array.from({ length: 9 }, (_, i) => h("button", { class: "hole", "aria-label": "Spot " + (i + 1) + ", empty" }));
    const show = () => { info.textContent = `${Math.ceil(time)}s left, ${hits} caught`; };
    function clear(c) { c.className = "hole"; c.replaceChildren(); c.kind = ""; c.setAttribute("aria-label", "Empty"); }
    cells.forEach(c => c.onpointerdown = c.onclick = e => {
      if (e.type === "click" && e.detail) return;      // the pointer already counted
      if (!c.kind) return;
      hits = Math.max(0, hits + (c.kind === "sun" ? 1 : -2));
      clear(c); show();
    });
    box.append(info, h("div", { class: "holes" }, cells));
    let next = 0;
    timer = setInterval(() => {
      time -= .1; next -= .1;
      for (const c of cells) if (c.kind && (c.life -= .1) <= 0) clear(c);
      if (next <= 0) {
        const free = cells.filter(c => !c.kind), c = free[Math.floor(Math.random() * free.length)];
        if (c) {
          c.kind = Math.random() < .72 ? "sun" : "moon"; c.life = 1.35 - (20 - time) * .025;
          c.className = "hole " + c.kind; c.append(icon(c.kind)); c.setAttribute("aria-label", c.kind);
        }
        next = .55 - (20 - time) * .012;
      }
      show();
      if (time <= 0) { clearInterval(timer); cells.forEach(clear); done(Math.min(1, hits / 28), `${hits} suns caught`); }
    }, 100);
    show();
    return () => clearInterval(timer);
  },

  pairs(box, done) {
    const names = ["sun", "leaf", "rocket", "crown", "drop", "heart", "bell", "gem"];
    const deck = [...names, ...names];
    for (let i = deck.length - 1; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    let open = [], turns = 0, found = 0, wait;
    const info = h("p", { class: "ginfo" }, "Turn over two cards");
    const face = (c, up) => { c.classList.toggle("up", up); c.replaceChildren(...(up ? [icon(c.kind)] : [])); c.setAttribute("aria-label", up ? c.kind : "Card, face down"); };
    const cards = deck.map(kind => {
      const c = h("button", { class: "card", "aria-label": "Card, face down" });
      c.kind = kind;
      c.onclick = () => {
        if (c.classList.contains("up")) return;
        if (open.length === 2) { clearTimeout(wait); open.forEach(o => face(o, false)); open = []; }
        face(c, true); open.push(c);
        if (open.length < 2) return;
        turns++; info.textContent = `${turns} turns, ${8 - found} pairs left`;
        if (open[0].kind === open[1].kind) {
          open.forEach(o => o.classList.add("won")); open = [];
          info.textContent = `${turns} turns, ${8 - ++found} pairs left`;
          if (found === 8) wait = setTimeout(() => done(Math.min(1, Math.max(.2, 1 - (turns - 12) / 20)), `Done in ${turns} turns`), 500);
        } else wait = setTimeout(() => { open.forEach(o => face(o, false)); open = []; }, 900);
      };
      return c;
    });
    box.append(info, h("div", { class: "cards" }, cards));
    return () => clearTimeout(wait);
  },

  timing(box, done) {
    let round = 0, score = 0, t = Math.random() * 6, frame, last = performance.now(), hold = 0, y = 0, dead = false;
    const info = h("p", { class: "ginfo" }, "Try 1 of 5");
    const ball = h("i", { class: "tsun" }), sky = h("div", { class: "tsky" }, h("i", { class: "tline" }), ball);
    const btn = h("button", { class: "main big", onclick: stop }, "Stop");
    box.append(info, sky, btn);
    function stop() {
      if (hold > 0 || round >= 5) return;
      const p = Math.max(0, 1 - Math.abs(y) / .5);
      score += p; round++; hold = .8;
      info.textContent = (p > .9 ? "Perfect" : p > .6 ? "Close" : p > .2 ? "Not bad" : "Missed") + (round < 5 ? `, try ${round + 1} of 5` : "");
    }
    function step(now) {
      if (dead) return;
      const dt = Math.min(.05, (now - last) / 1e3); last = now;
      if (hold > 0) { hold -= dt; if (hold <= 0 && round === 5) return done(score / 5, `${Math.round(score * 20)} out of 100`); }
      else t += dt * (2 + round * .7);
      y = Math.sin(t);
      ball.style.top = 50 + y * 40 + "%";
      frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => { dead = true; cancelAnimationFrame(frame); };
  },
};
