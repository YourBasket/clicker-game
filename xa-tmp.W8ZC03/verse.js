"use strict";
/* THE INJECTION (the Dawnverse): the syringe injects the Dawn you picked with Compound D, then a chest-laser
   bursts out of the screen and blows the whole game apart, and Soldier Dawn appears through the smoke.
   Verse.inject({ dawn, soldier, sound }) plays it all and resolves when Soldier Dawn is on screen. */
const Verse = (() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

  const ease = { out: "cubic-bezier(.16,1,.3,1)", inOut: "cubic-bezier(.65,0,.35,1)", in: "cubic-bezier(.55,0,1,.45)" };
  async function inject({ dawn, soldier, sound = () => {} }) {
    // a picture of the game first, so it can be blown apart later
    const shot = calm() ? null : Dust.capture(document.body).catch(() => null);
    const fx = el("div", "versefx"); fx.id = "versefx";
    document.body.append(fx);
    if (calm()) return handOff(fx);

    /* 1. the injection */
    const who = el("div", "vdawn"), fill = el("i", "vfill"), front = el("i", "vfront");
    who.append(Object.assign(new Image(), { src: dawn.image, alt: "" }), fill, front);
    const name = el("p", "vname"); name.textContent = `Injecting ${dawn.name}`;
    // the syringe lies along a tilted line pointing at her; it only ever moves along that line
    const axis = el("div", "vaxis"), syr = el("div", "vsyr",
      '<span class="needle"></span><span class="tip"></span><span class="barrel"><span class="tube"><i class="serum"></i><i class="shine"></i></span>' +
      '<span class="push"><i class="stopper"></i><i class="rod"></i><i class="thumb"></i></span></span>');
    axis.append(syr);
    fx.append(who, axis, name);
    const at = (x, ms, e, extra = {}) => syr.animate([{ transform: `translateX(${x[0]})` }, { transform: `translateX(${x[1]})` }], { duration: ms, easing: e, fill: "forwards", ...extra });
    fx.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: ease.out, fill: "forwards" });
    who.animate([{ transform: "scale(.7)", opacity: 0, filter: "blur(6px)" }, { transform: "scale(1)", opacity: 1, filter: "blur(0)" }], { duration: 900, easing: ease.out, fill: "forwards" });
    name.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 700, delay: 300, easing: ease.out, fill: "forwards" });
    await wait(450);
    // it glides in and lines up with her...
    sound("whoosh");
    at(["90vmax", "var(--near)"], 900, ease.out);
    await wait(1050);
    // ...then pushes its needle in (it disappears behind her picture)
    at(["var(--near)", "var(--to)"], 180, ease.in);
    await wait(150);
    sound("pierce");
    who.animate([{ transform: "scale(1) rotate(0)" }, { transform: "scale(.965) rotate(-1.5deg)" }, { transform: "scale(1) rotate(0)" }], { duration: 420, easing: ease.out });
    front.animate([{ transform: "translate(-50%,-50%) scale(0)", opacity: 1 }, { transform: "translate(-50%,-50%) scale(.12)", opacity: .9 }], { duration: 300, easing: ease.out, fill: "forwards" });
    await wait(320);
    // the plunger pushes down: the serum leaves the syringe from the top down and flows into her from the needle
    const serum = syr.querySelector(".serum"), push = syr.querySelector(".push"), D = 1900;
    sound("inject", D / 1000);
    serum.animate([{ width: "100%" }, { width: "0%" }], { duration: D, easing: ease.inOut, fill: "forwards" });
    push.animate([{ left: "100%" }, { left: "0%" }], { duration: D, easing: ease.inOut, fill: "forwards" });
    fill.animate([{ clipPath: "circle(0% at 83% 32%)" }, { clipPath: "circle(16% at 83% 32%)", offset: .2 }, { clipPath: "circle(115% at 83% 32%)" }], { duration: D + 200, easing: ease.inOut, fill: "forwards" });
    front.animate([{ transform: "translate(-50%,-50%) scale(.12)", opacity: .9 }, { transform: "translate(-50%,-50%) scale(2.3)", opacity: 0 }], { duration: D + 200, easing: ease.inOut, fill: "forwards" });
    who.animate([{ boxShadow: "0 0 50px #3ad1ff55" }, { boxShadow: "0 0 120px #3ad1ffdd, 0 0 34px #b8f6ff" }], { duration: D, easing: ease.inOut, fill: "forwards" });
    await wait(D + 150);
    // it pulls out and flies away; she's charged up
    at(["var(--to)", "var(--near)"], 220, ease.out);
    await wait(200);
    at(["var(--near)", "90vmax"], 700, ease.in);
    syr.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: ease.in, fill: "forwards" });
    sound("surge");
    name.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: "forwards" }).onfinish = () => {
      name.textContent = `${dawn.name} is full of Compound D`;
      name.animate([{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "scale(1)" }], { duration: 450, easing: ease.out, fill: "forwards" });
    };
    who.classList.add("charged");
    who.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }], { duration: 900, easing: ease.inOut });
    await wait(1500);

    /* 2. the chest-laser: energy gets pulled into her chest and it cracks through her, then a beam bursts out of her at you */
    name.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" });
    const C = 1300;   // how long it charges
    const core = el("div", "vcore"), beam = el("div", "vbeam"), flare = el("div", "vflare"), cracks = el("i", "vcracks"), rays = el("div", "vrays"), shock = el("div", "vshock");
    const sparks = laserSparks(fx, C);
    who.append(cracks);
    fx.append(rays, core, beam, shock, flare);
    sound("lasercharge", C / 1000);
    // she heats up from blue to orange and trembles harder and harder
    who.animate([{ filter: "brightness(1)", boxShadow: "0 0 120px #3ad1ffdd" }, { filter: "brightness(1.15) saturate(1.3)", boxShadow: "0 0 90px #ffb14e", offset: .6 }, { filter: "brightness(1.5) saturate(1.5)", boxShadow: "0 0 160px #ff7a1a, 0 0 40px #fff" }],
      { duration: C, easing: ease.in, fill: "forwards" });
    who.animate([0, -2, 2, -3, 3, -4, 4, -5, 5, 0].map((p, i) => ({ transform: `translate(${p}px, ${i % 2 ? -p / 2 : p / 2}px)` })), { duration: C, easing: "linear", composite: "add" });
    cracks.animate([{ opacity: 0, transform: "scale(.15) rotate(-25deg)" }, { opacity: .6, transform: "scale(.55) rotate(-8deg)", offset: .5 }, { opacity: 1, transform: "scale(1.05) rotate(0)" }], { duration: C, easing: ease.in, fill: "forwards" });
    rays.animate([{ opacity: 0, transform: "translate(-50%,-50%) scale(.25) rotate(0deg)" }, { opacity: .9, transform: "translate(-50%,-50%) scale(.5) rotate(70deg)" }], { duration: C, easing: ease.in, fill: "forwards" });
    core.animate([{ transform: "translate(-50%,-50%) scale(.05)", opacity: 0 }, { transform: "translate(-50%,-50%) scale(.45)", opacity: 1, offset: .5 }, { transform: "translate(-50%,-50%) scale(.38)", opacity: 1, offset: .62 },
      { transform: "translate(-50%,-50%) scale(.8)", opacity: 1, offset: .85 }, { transform: "translate(-50%,-50%) scale(.7)", opacity: 1, offset: .93 }, { transform: "translate(-50%,-50%) scale(1.1)", opacity: 1 }],
      { duration: C, easing: "ease-in", fill: "forwards" });
    // rings of energy closing in on her chest
    for (let k = 0; k < 4; k++) {
      const r = el("div", "vring"); fx.append(r);
      r.animate([{ transform: "translate(-50%,-50%) scale(2.6)", opacity: 0 }, { opacity: .9, offset: .4 }, { transform: "translate(-50%,-50%) scale(.15)", opacity: 0 }],
        { duration: 650, delay: k * 220, easing: ease.in, fill: "both" }).onfinish = () => r.remove();
    }
    await wait(C);
    // FIRE: a white-hot flash in her chest, the beam blasts out at you with rays, streaks and a shockwave
    sound("laserblast");
    sparks.burst();
    core.animate([{ transform: "translate(-50%,-50%) scale(1.1)" }, { transform: "translate(-50%,-50%) scale(4)", opacity: 1 }], { duration: 500, easing: ease.out, fill: "forwards" });
    rays.animate([{ opacity: .9, transform: "translate(-50%,-50%) scale(.5) rotate(70deg)" }, { opacity: 1, transform: "translate(-50%,-50%) scale(2.4) rotate(110deg)" }], { duration: 600, easing: ease.out, fill: "forwards" });
    beam.animate([{ transform: "translate(-50%,-50%) scale(.08, .03)", opacity: 1 }, { transform: "translate(-50%,-50%) scale(1.3, .8)", opacity: 1, offset: .3 }, { transform: "translate(-50%,-50%) scale(10, 7)", opacity: 1 }],
      { duration: 650, easing: ease.in, fill: "forwards" });
    shock.animate([{ transform: "translate(-50%,-50%) scale(.1)", opacity: 1 }, { transform: "translate(-50%,-50%) scale(6)", opacity: 0 }], { duration: 700, easing: ease.out, fill: "forwards" });
    flare.animate([{ opacity: 0 }, { opacity: .35, offset: .2 }, { opacity: 1, offset: .75 }, { opacity: 1 }], { duration: 720, easing: ease.in, fill: "forwards" });
    fx.animate([{ transform: "translate(0,0)" }, { transform: "translate(-16px,10px)" }, { transform: "translate(14px,-12px)" }, { transform: "translate(-10px,7px)" }, { transform: "translate(7px,-4px)" }, { transform: "translate(-3px,2px)" }, { transform: "translate(0,0)" }],
      { duration: 700, easing: "linear" });
    await wait(740);
    sparks.stop(); rays.remove(); shock.remove();

    /* 3. the game blows apart (the picture taken at the start breaks into burning pieces) */
    who.remove(); core.remove(); beam.remove(); axis.remove(); name.remove();
    const picture = await shot;
    flare.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: ease.out, fill: "forwards" });
    if (picture) await blowUp(fx, picture, sound);

    /* 4. the fight's intro takes over from here (Soldier Dawn is pissed off, then she arrives) */
    return handOff(fx);
  }
  // the fight's intro fades in on top of this dark screen, then this goes away (so the game never flashes back in between)
  function handOff(fx) {
    fx.classList.add("dark");
    fx.replaceChildren();
    setTimeout(() => fx.remove(), 1500);
  }

  // sparks for the laser: they get pulled into her chest while it charges, then streak out when it fires
  function laserSparks(fx, charge) {
    const c = el("canvas", "vsparks"), W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    c.width = W * dpr; c.height = H * dpr; fx.append(c);
    const g = c.getContext("2d"); g.scale(dpr, dpr);
    const box = fx.querySelector(".vdawn")?.getBoundingClientRect(), cx = box ? box.left + box.width / 2 : W / 2, cy = box ? box.top + box.height * .72 : H * .55;
    const R = Math.max(W, H) * .45, ps = [];
    let mode = "in", stopped = false, t0 = performance.now();
    const spawn = () => { const a = Math.random() * Math.PI * 2, d = R * (.6 + Math.random() * .5); ps.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, a, d, sp: .6 + Math.random() * .8, w: 1 + Math.random() * 2 }); };
    (function frame(now) {
      if (stopped) return;
      const t = (now - t0) / 1000;
      g.clearRect(0, 0, W, H); g.globalCompositeOperation = "lighter";
      if (mode === "in") {
        for (let k = 0; k < 2 + t * 10; k++) if (ps.length < 220) spawn();
        for (let i = ps.length - 1; i >= 0; i--) {
          const p = ps[i], old = p.d;
          p.d -= (120 + p.d * 2.6) * p.sp / 60 * (1 + t * 1.5);
          if (p.d < 12) { ps.splice(i, 1); continue; }
          const x1 = cx + Math.cos(p.a) * old, y1 = cy + Math.sin(p.a) * old, x2 = cx + Math.cos(p.a) * p.d, y2 = cy + Math.sin(p.a) * p.d;
          g.strokeStyle = `rgba(255,${190 + Math.random() * 50 | 0},${110 + Math.random() * 80 | 0},${Math.min(1, .3 + (1 - p.d / R))})`; g.lineWidth = p.w;
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        }
      } else {
        for (let i = ps.length - 1; i >= 0; i--) {
          const p = ps[i], old = p.d; p.d += p.sp * (1400 + p.d * 3) / 60; p.life -= 1 / 60;
          if (p.life <= 0) { ps.splice(i, 1); continue; }
          const x1 = cx + Math.cos(p.a) * old * .6, y1 = cy + Math.sin(p.a) * old * .6, x2 = cx + Math.cos(p.a) * p.d, y2 = cy + Math.sin(p.a) * p.d;
          g.strokeStyle = `rgba(255,${220 - (1 - p.life) * 120 | 0},${150 - (1 - p.life) * 120 | 0},${p.life})`; g.lineWidth = p.w * 2;
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        }
      }
      g.globalCompositeOperation = "source-over";
      requestAnimationFrame(frame);
    })(t0);
    return {
      burst() { mode = "out"; ps.length = 0; for (let k = 0; k < 140; k++) ps.push({ a: Math.random() * Math.PI * 2, d: 10 + Math.random() * 40, sp: .5 + Math.random(), w: 1 + Math.random() * 2.5, life: .5 + Math.random() * .4 }); },
      stop() { stopped = true; c.remove(); },
    };
  }

  // the picture of the game, cut into pieces that fly out from the middle, burning
  function blowUp(fx, picture, sound) {
    const c = el("canvas", "vblast"), W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    c.width = W * dpr; c.height = H * dpr; fx.append(c);
    const g = c.getContext("2d"); g.scale(dpr, dpr);
    const cols = 14, rows = 9, pw = W / cols, ph = H / rows, cx = W / 2, cy = H * .55;
    const bits = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const mx = x * pw + pw / 2, my = y * ph + ph / 2, dx = mx - cx, dy = my - cy, d = Math.hypot(dx, dy) || 1;
      const speed = 380 + Math.random() * 700;
      bits.push({ sx: x * pw, sy: y * ph, x: mx, y: my, vx: dx / d * speed * (.6 + Math.random() * .6), vy: dy / d * speed * (.6 + Math.random() * .6) - 200, r: 0, vr: (Math.random() - .5) * 12, delay: d / Math.hypot(W, H) * .06 });
    }
    const embers = Array.from({ length: 160 }, () => ({ x: cx, y: cy, vx: (Math.random() - .5) * 2200, vy: (Math.random() - .7) * 1800, life: .6 + Math.random() * .9 }));
    sound("shatter");
    return new Promise(done => {
      const t0 = performance.now();
      (function frame(now) {
        const t = (now - t0) / 1000;
        g.clearRect(0, 0, W, H);
        g.fillStyle = `rgba(20,6,2,${Math.min(1, t * .9)})`; g.fillRect(0, 0, W, H);
        for (const b of bits) {
          const k = Math.max(0, t - b.delay);
          const x = b.x + b.vx * k, y = b.y + b.vy * k + 420 * k * k, r = b.vr * k * .6;
          g.save(); g.translate(x, y); g.rotate(r); g.globalAlpha = Math.max(0, 1 - k * .55);
          g.drawImage(picture, b.sx * picture.width / W, b.sy * picture.height / H, pw * picture.width / W, ph * picture.height / H, -pw / 2, -ph / 2, pw, ph);
          g.globalCompositeOperation = "source-atop"; g.fillStyle = `rgba(255,${Math.max(40, 160 - k * 120)},20,${Math.min(.8, .45 + k * 1.2)})`; g.fillRect(-pw / 2, -ph / 2, pw, ph);   // already glowing hot from the blast
          g.restore();
        }
        g.globalCompositeOperation = "lighter";
        for (const e of embers) {
          if (t > e.life) continue;
          const x = e.x + e.vx * t, y = e.y + e.vy * t + 700 * t * t, a = 1 - t / e.life;
          g.fillStyle = `rgba(255,${150 + 80 * a | 0},60,${a})`; g.beginPath(); g.arc(x, y, 2 + 3 * a, 0, Math.PI * 2); g.fill();
        }
        g.globalCompositeOperation = "source-over";
        if (t < 1.8) requestAnimationFrame(frame); else { c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: "ease-out", fill: "forwards" }); done(); }
      })(t0);
    });
  }

  return { inject };
})();
