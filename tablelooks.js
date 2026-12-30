/* TABLE LOOKS: the Casino's table felts and card decks (items in cosmetics.js, kinds "felt" and "deck").
   - Every player's cards are drawn in their own equipped deck, for everyone at the table to see.
   - The table's felt is the host's (whoever's been sitting there the longest).
   Used by the 2D tables (poker.js: CSS variables and classes) and the 3D/AR table (ar-poker.js: painted on canvases),
   so a deck or felt looks the same everywhere. */
"use strict";
const TableLooks = (() => {
  const get = (kind, id) => { const c = COSMETICS.get(id); return c && c.kind === kind ? c : COSMETICS.get(kind + "-classic"); };
  const deck = id => get("deck", id).deck, felt = id => get("felt", id).felt;
  const a = (hex, al) => hex + Math.round(al * 255).toString(16).padStart(2, "0");   // (#rrggbb plus see-through)

  // ---------- CSS (the 2D tables, and item pictures in the Store and Locker) ----------
  function backCss(b) {
    const { bg, alt } = b;
    return {
      stripes: `repeating-linear-gradient(45deg, ${alt} 0 4px, ${bg} 4px 8px)`,
      dots: `radial-gradient(${alt} 1.3px, transparent 1.8px) 0 0 / 7px 7px, ${bg}`,
      stars: `radial-gradient(${alt} .9px, transparent 1.4px) 0 0 / 9px 11px, radial-gradient(${a(alt, .7)} .7px, transparent 1.2px) 4px 5px / 13px 9px, ${bg}`,
      checks: `conic-gradient(${alt} 25%, ${bg} 0 50%, ${alt} 0 75%, ${bg} 0) 0 0 / 8px 8px`,
      rays: `repeating-conic-gradient(from 0deg at 50% 50%, ${alt} 0 9deg, ${bg} 9deg 18deg)`,
      grid: `linear-gradient(${a(alt, .55)} 1px, transparent 1px) 0 0 / 7px 7px, linear-gradient(90deg, ${a(alt, .55)} 1px, transparent 1px) 0 0 / 7px 7px, ${bg}`,
    }[b.pattern] || bg;
  }
  // put a deck on a card (or anything holding cards: the variables are inherited)
  function dressCard(el, id) {
    const d = deck(id);
    el.style.setProperty("--dk-bg", d.back.bg); el.style.setProperty("--dk-trim", d.back.trim); el.style.setProperty("--dk-back", backCss(d.back));
    el.style.setProperty("--dk-paper1", d.face.paper[0]); el.style.setProperty("--dk-paper2", d.face.paper[1]);
    el.style.setProperty("--dk-black", d.face.black); el.style.setProperty("--dk-red", d.face.red);
    return el;
  }
  function feltCss(id) {
    const f = felt(id), [c1, c2, c3] = f.cloth, line = f.line;
    const pat = {
      stars: `radial-gradient(${a(line, .55)} 1px, transparent 1.6px) 0 0 / 38px 42px, radial-gradient(${a(line, .35)} 1px, transparent 1.5px) 17px 21px / 53px 47px, `,
      grid: `linear-gradient(${a(line, .16)} 1px, transparent 1px) 0 0 / 34px 34px, linear-gradient(90deg, ${a(line, .16)} 1px, transparent 1px) 0 0 / 34px 34px, `,
      rays: `repeating-conic-gradient(from 0deg at 50% 50%, ${a(line, .07)} 0 6deg, transparent 6deg 12deg), `,
      diamonds: `repeating-linear-gradient(45deg, ${a(line, .1)} 0 2px, transparent 2px 28px), repeating-linear-gradient(-45deg, ${a(line, .1)} 0 2px, transparent 2px 28px), `,
    }[f.pattern] || "";
    return { felt: `${pat}radial-gradient(ellipse at 50% 40%, ${c1}, ${c2} 55%, ${c3})`, line: a(line, .3), rail: f.rail };
  }
  function dressFelt(el, id) {
    const f = feltCss(id);
    el.style.setProperty("--ft-bg", f.felt); el.style.setProperty("--ft-line", f.line); el.style.setProperty("--ft-rail", f.rail);
    return el;
  }

  // ---------- canvases (the 3D table) ----------
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // a card's back pattern, filling the box (already clipped by the caller); K = pixels per CSS pixel
  function paintBack(g, x, y, w, h, b, K = 1) {
    g.fillStyle = b.bg; g.fillRect(x, y, w, h);
    g.fillStyle = b.alt; g.strokeStyle = b.alt;
    const p = b.pattern;
    if (p === "stripes") { g.lineWidth = 4 * K; for (let s = -h; s < w + h; s += 8 * K * Math.SQRT2) { g.beginPath(); g.moveTo(x + s, y + h); g.lineTo(x + s + h, y); g.stroke(); } }
    else if (p === "dots") { for (let yy = y; yy < y + h; yy += 7 * K) for (let xx = x; xx < x + w; xx += 7 * K) { g.beginPath(); g.arc(xx + 3.5 * K, yy + 3.5 * K, 1.4 * K, 0, 7); g.fill(); } }
    else if (p === "stars") { let n = 0; for (let yy = y; yy < y + h; yy += 5.5 * K) for (let xx = x + (n++ % 2) * 4 * K; xx < x + w; xx += 9 * K) { g.beginPath(); g.arc(xx, yy, (n % 3 ? .8 : 1.2) * K, 0, 7); g.fill(); } }
    else if (p === "checks") { for (let yy = 0; yy * 4 * K < h; yy++) for (let xx = 0; xx * 4 * K < w; xx++) if ((xx + yy) % 2) g.fillRect(x + xx * 4 * K, y + yy * 4 * K, 4 * K, 4 * K); }
    else if (p === "rays") { const cx = x + w / 2, cy = y + h / 2, R = Math.hypot(w, h); for (let k = 0; k < 40; k += 2) { g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, k * Math.PI / 20, (k + 1) * Math.PI / 20); g.closePath(); g.fill(); } }
    else if (p === "grid") { g.globalAlpha = .55; g.lineWidth = K; for (let s = 0; s < w; s += 7 * K) { g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + s, y + h); g.stroke(); } for (let s = 0; s < h; s += 7 * K) { g.beginPath(); g.moveTo(x, y + s); g.lineTo(x + w, y + s); g.stroke(); } g.globalAlpha = 1; }
  }
  // the felt's cloth and its pattern, on a w × h canvas
  function paintFelt(g, w, h, id) {
    const f = felt(id), [c1, c2, c3] = f.cloth;
    const grd = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * .62); grd.addColorStop(0, c1); grd.addColorStop(.7, c2); grd.addColorStop(1, c3);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.save();
    if (f.pattern === "stars") { for (let k = 0; k < 520; k++) { g.globalAlpha = .15 + Math.random() * .5; g.fillStyle = f.line; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, .8 + Math.random() * 2.2, 0, 7); g.fill(); } }
    else if (f.pattern === "grid") { g.globalAlpha = .14; g.strokeStyle = f.line; g.lineWidth = 2; for (let x = 0; x < w; x += 56) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 56) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
    else if (f.pattern === "rays") { g.globalAlpha = .07; g.fillStyle = f.line; const R = Math.hypot(w, h); for (let k = 0; k < 60; k += 2) { g.beginPath(); g.moveTo(w / 2, h / 2); g.arc(w / 2, h / 2, R, k * Math.PI / 30, (k + 1) * Math.PI / 30); g.closePath(); g.fill(); } }
    else if (f.pattern === "diamonds") { g.globalAlpha = .1; g.strokeStyle = f.line; g.lineWidth = 3; for (let s = -h; s < w + h; s += 46) { g.beginPath(); g.moveTo(s, 0); g.lineTo(s + h, h); g.stroke(); g.beginPath(); g.moveTo(s + h, 0); g.lineTo(s, h); g.stroke(); } }
    g.restore();
  }
  return { deck, felt, backCss, dressCard, feltCss, dressFelt, paintBack, paintFelt, rr, lineColor: id => felt(id).line, railColor: id => felt(id).rail };
})();
