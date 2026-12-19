/* The Temu Dawn fight: three minigames, and you need to win two of them.
   Each minigame fills "box", calls done(won, text) once, and returns a
   function that stops it early. */
"use strict";
const ROUNDS = [
  {
    name: "Knock-off knockout", rule: "Click 14 orange knock-off boxes in 20 seconds. Don't click your own blue Product, or you lose one.",
    play(box, done) {
      let hits = 0, time = 20, next = 0;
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
    play(box, done) {
      let at = 50, time = 12, over = false;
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
    play(box, done) {
      const sizes = [12, 18, 24, 30, 36]; let found = 0, time = 14;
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

/* Runs the whole fight inside "dialog", then calls over(won). */
function temuFight(dialog, over) {
  const T = GAME.temu, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let round = 0, won = 0, lost = 0, stop = null;
  const box = h("div", { class: "round" }), score = h("p", { class: "fscore" });
  const quit = h("button", { class: "quit", onclick: () => finish(false) }, "Give up");
  dialog.replaceChildren(h("div", { class: "fhead" }, h("img", { src: calm ? T.still : T.image, alt: T.name + " with glowing red eyes, holding a phone" }), h("div", null, h("h2", null, T.name), score, quit)), box);
  const tally = () => { score.textContent = `You ${won}, ${T.name} ${lost}. First to 2 wins.`; };
  function finish(result) { stop?.(); stop = null; dialog.close(); over(result); }
  function intro() {
    const r = ROUNDS[round];
    tally();
    const go = h("button", { class: "main", onclick: settled(() => {
      box.replaceChildren(h("h3", null, r.name));
      stop = r.play(box, (ok, text) => {
        stop = null; ok ? won++ : lost++; round++; tally();
        const end = won === 2 || lost === 2;
        const next = h("button", { class: "main", onclick: settled(() => end ? finish(won === 2) : intro()) }, end ? "Finish" : "Next round");
        box.replaceChildren(h("h3", null, ok ? "You won the round" : "She won the round"), h("p", null, plain(text)), h("div", { class: "row" }, next));
        next.focus();
      });
    }) }, "Start");
    box.replaceChildren(h("h3", null, `Round ${round + 1}: ${r.name}`), h("p", null, plain(r.rule)), h("div", { class: "row" }, go));
    go.focus();
  }
  dialog.oncancel = e => e.preventDefault();          // Esc doesn't skip the fight
  intro(); dialog.showModal();
}
