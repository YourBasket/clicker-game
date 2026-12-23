/* DAWN ARCADE: the games. Each game draws on a canvas and tells the arcade (arcade.js) what happened:
   api.dust(units, x, y)  David Dust picked up (the arcade turns units into real David Dust)
   api.stat(key, n)       counts toward challenges ("max:" keys keep the best)
   api.sfx(name)          a sound
   api.over()             the game's finished
   Every game has: W, H (its size), update(dt), draw(ctx, t), key(name, down), pointer(type, x, y), hud() */
"use strict";
const ArcadeGames = (() => {
  // ---------- pictures ----------
  const PICS = {};
  const pic = src => { if (!PICS[src]) { const i = new Image(); i.src = src; PICS[src] = i; } return PICS[src]; };
  const FACES = {
    dawn: "images/dawn-normal.jpg", kid: "images/dawn-kid.jpg", old: "images/dawn-old.jpg", man: "images/dawn-man.jpg",
    heis: "images/dawn-dawnsenberg.jpg", temu: "images/temu-face.jpg", dawnos: "images/dawnos-face.jpg", queen: "images/queen-mawn.jpg",
    bob: "images/dawnbob.jpg", soldier: "images/soldier-dawn.jpg", dewghie: "images/dewghie.jpg",
  };
  Object.values(FACES).forEach(pic);
  // a round photo of a Dawn (faces sit a little above the middle of the photos)
  function face(ctx, who, x, y, r, { ring, alpha = 1, tint } = {}) {
    const im = pic(FACES[who] || who);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.closePath();
    ctx.fillStyle = "#2a2140"; ctx.fill();
    if (im.complete && im.naturalWidth) {
      ctx.clip();
      const s = Math.min(im.naturalWidth, im.naturalHeight) * .78, sx = (im.naturalWidth - s) / 2, sy = Math.max(0, (im.naturalHeight - s) * .3);
      ctx.drawImage(im, sx, sy, s, s, x - r, y - r, r * 2, r * 2);
      if (tint) { ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = tint; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    }
    ctx.restore();
    if (ring) { ctx.save(); ctx.globalAlpha = alpha; ctx.lineWidth = Math.max(1.5, r * .14); ctx.strokeStyle = ring; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
  }
  // a speck of David Dust: the orange David Dust triangle, glowing
  function speck(ctx, x, y, s, t = 0) {
    const k = 1 + Math.sin(t * 6 + x * .7 + y * .3) * .12;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.6);
    g.addColorStop(0, "#ffb34788"); g.addColorStop(1, "#ff8a0000");
    ctx.fillStyle = g; ctx.fillRect(-s * 1.6, -s * 1.6, s * 3.2, s * 3.2);
    const t2 = ctx.createLinearGradient(-s, -s, s, s); t2.addColorStop(0, "#ffe0b0"); t2.addColorStop(.5, "#ff9a2e"); t2.addColorStop(1, "#c45a00");
    ctx.fillStyle = t2; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * .95, s * .75); ctx.lineTo(-s * .95, s * .75); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // a David Ball: a glowing orange orb with stars
  function ball(ctx, x, y, r, t = 0) {
    ctx.save();
    const glow = ctx.createRadialGradient(x, y, r * .3, x, y, r * 2.2); glow.addColorStop(0, "#ffb52e66"); glow.addColorStop(1, "#ff7a0000");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, "#fff2c4"); g.addColorStop(.4, "#ffb52e"); g.addColorStop(1, "#c45a00");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c81e1e";
    const n = 3;
    for (let i = 0; i < n; i++) { const a = t * 1.5 + i * Math.PI * 2 / n; star(ctx, x + Math.cos(a) * r * .38, y + Math.sin(a) * r * .38, r * .2); }
    ctx.restore();
  }
  function star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function text(ctx, s, x, y, size, color = "#fff", align = "center", weight = 800) {
    ctx.save(); ctx.font = `${weight} ${size}px Inter, system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(2, size / 6); ctx.lineJoin = "round"; ctx.strokeStyle = "#000a"; ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y); ctx.restore();
  }
  // little "+5" numbers that float up from where something was picked up
  function floaters() {
    let list = [];
    return {
      add(x, y, s, color = "#ffcf7a") { list.push({ x, y, s, color, t: 0 }); },
      update(dt) { for (const f of list) f.t += dt; list = list.filter(f => f.t < 1); },
      draw(ctx) { for (const f of list) { ctx.save(); ctx.globalAlpha = 1 - f.t; text(ctx, f.s, f.x, f.y - f.t * 26, 13, f.color); ctx.restore(); } },
    };
  }
  // sparks for explosions
  function sparks() {
    let list = [];
    return {
      burst(x, y, color, n = 12, speed = 120) { for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), v = rand(speed * .3, speed); list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: rand(.3, .7), color }); } },
      update(dt) { for (const p of list) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .96; p.vy *= .96; } list = list.filter(p => p.t < p.life); },
      draw(ctx) { for (const p of list) { ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color; ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); } ctx.globalAlpha = 1; },
    };
  }
  const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  const OPP = { left: "right", right: "left", up: "down", down: "up" };

  /* =====================================================================
     DAWN-MAN (Pac-Man): eat the David Dust, dodge the Dawn Ghosts.
     A David Ball turns the ghosts blue for a while: eat them for lots of dust.
     ===================================================================== */
  const MAZE = [
    "###################",
    "#........#........#",
    "#o##.###.#.###.##o#",
    "#.................#",
    "#.##.#.#####.#.##.#",
    "#....#...#...#....#",
    "####.### # ###.####",
    "   #.#   G   #.#   ",
    "####.# ##-## #.####",
    "    .  #GGG#  .    ",
    "####.# ##### #.####",
    "   #.#       #.#   ",
    "####.# ##### #.####",
    "#........#........#",
    "#.##.###.#.###.##.#",
    "#o.#.....P.....#.o#",
    "##.#.#.#####.#.#.##",
    "#....#...#...#....#",
    "#.######.#.######.#",
    "#.................#",
    "###################",
  ];
  // the Dawn Ghosts: four new Dawns who haunt the maze
  const GHOSTS = [
    { name: "Boo Kid", face: "kid", color: "#ff4a5a", corner: [17, -1], wait: 0 },
    { name: "Phantom Dawnsenberg", face: "heis", color: "#ff8ad8", corner: [1, -1], wait: 1.5 },
    { name: "Spooky Old Dawn", face: "old", color: "#4ae2ff", corner: [18, 21], wait: 5 },
    { name: "Ghoul Man Dawn", face: "man", color: "#ffad3a", corner: [0, 21], wait: 9 },
  ];
  function dawnMan(api) {
    const T = 24, COLS = 19, ROWS = 21, TOP = 34;
    const W = COLS * T, H = ROWS * T + TOP + 8;
    let grid, dots, level = 1, lives = 3, score = 0, chain = 0, mode = "scatter", modeT = 0, fright = 0, dying = 0, ready = 1.6, clearT = 0;
    let syringe = null, eatenCount = 0, over = false;
    const fl = floaters(), sp = sparks();
    const at = (x, y) => { x = ((x % COLS) + COLS) % COLS; return y < 0 || y >= ROWS ? "#" : grid[y][x]; };
    const wall = (x, y, door) => { const c = at(x, y); return c === "#" || (c === "-" && !door); };
    const start = (ch) => { for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (MAZE[y][x] === ch) return [x, y]; };
    const P = start("P"), HOME = [9, 9], DOOR = [9, 8], OUT = [9, 7];
    let pac, ghosts;
    function newBoard() {
      grid = MAZE.map(r => r.split("").map(c => c === "P" || c === "G" ? " " : c));
      dots = 0; for (const r of grid) for (const c of r) if (c === "." || c === "o") dots++;
      syringe = null; eatenCount = 0;
    }
    function place() {
      pac = { x: P[0], y: P[1], dir: "left", next: "left", mouth: 0 };
      const homes = [[9, 7], [9, 9], [8, 9], [10, 9]];
      ghosts = GHOSTS.map((g, i) => ({ ...g, x: homes[i][0], y: homes[i][1], dir: i ? "up" : "left", state: i ? "house" : "out", wait: g.wait / (1 + (level - 1) * .25), bob: i }));
      fright = 0; chain = 0; mode = "scatter"; modeT = 0; ready = 1.6;
    }
    newBoard(); place();
    const speed = () => Math.min(9.5, 6.2 + (level - 1) * .35);
    // move something along the maze: stops at walls, turns at tile centers
    function step(e, sp, choose, door) {
      let left = sp;
      while (left > 0) {
        const [dx, dy] = DIRS[e.dir];
        // distance to the next tile center in the current direction
        const fx = e.x - Math.floor(e.x), fy = e.y - Math.floor(e.y);
        let toCenter = dx > 0 ? (fx === 0 ? 1 : 1 - fx) : dx < 0 ? (fx === 0 ? 1 : fx) : dy > 0 ? (fy === 0 ? 1 : 1 - fy) : (fy === 0 ? 1 : fy);
        const cx = Math.round(e.x), cy = Math.round(e.y);
        if (fx === 0 && fy === 0) {   // at a center: decide
          const d = choose(cx, cy);
          if (d) e.dir = d;
          const [ax, ay] = DIRS[e.dir];
          if (wall(cx + ax, cy + ay, door)) return;   // blocked
          toCenter = 1;
        }
        const [mx, my] = DIRS[e.dir], m = Math.min(left, toCenter);
        e.x += mx * m; e.y += my * m; left -= m;
        if (Math.abs(e.x - Math.round(e.x)) < 1e-6) e.x = Math.round(e.x);
        if (Math.abs(e.y - Math.round(e.y)) < 1e-6) e.y = Math.round(e.y);
        if (e.x < -.5) e.x += COLS; if (e.x > COLS - .5) e.x -= COLS;   // the tunnel
      }
    }
    function pacTurn(cx, cy) {
      const [nx, ny] = DIRS[pac.next];
      if (!wall(cx + nx, cy + ny)) return pac.next;
      return null;
    }
    function ghostChoice(g, cx, cy) {
      const door = g.state === "leave" || g.state === "eaten";
      let target;
      if (g.state === "eaten") target = cx === DOOR[0] && cy <= DOOR[1] + 1 ? HOME : OUT;
      else if (g.state === "leave") target = OUT;
      else if (fright > 0 && g.scared) target = null;
      else if (mode === "scatter") target = g.corner;
      else {
        const [pdx, pdy] = DIRS[pac.dir], px = Math.round(pac.x), py = Math.round(pac.y);
        if (g.face === "kid") target = [px, py];
        else if (g.face === "heis") target = [px + pdx * 4, py + pdy * 4];
        else if (g.face === "old") { const b = ghosts[0]; target = [px + pdx * 2 + (px + pdx * 2 - Math.round(b.x)), py + pdy * 2 + (py + pdy * 2 - Math.round(b.y))]; }
        else target = Math.hypot(px - cx, py - cy) > 8 ? [px, py] : g.corner;
      }
      const opts = Object.keys(DIRS).filter(d => d !== OPP[g.dir] && !wall(cx + DIRS[d][0], cy + DIRS[d][1], door));
      if (!opts.length) return OPP[g.dir];
      if (!target) return pick(opts);
      let best = opts[0], bd = 1e9;
      for (const d of ["up", "left", "down", "right"]) {
        if (!opts.includes(d)) continue;
        const dd = Math.hypot(cx + DIRS[d][0] - target[0], cy + DIRS[d][1] - target[1]);
        if (dd < bd) { bd = dd; best = d; }
      }
      return best;
    }
    function eat(x, y) {
      const c = grid[y]?.[x];
      if (c === "." || c === "o") {
        grid[y][x] = " "; dots--;
        if (c === ".") { score += 10; api.dust(1); api.stat("pm_dots", 1); api.sfx("a-chomp"); }
        else {
          score += 50; api.dust(5, ...px(x, y)); api.stat("pm_dots", 1); api.sfx("a-power");
          fright = Math.max(2.5, 8 - (level - 1) * .6); chain = 0;
          for (const g of ghosts) if (g.state === "out") { g.scared = true; g.dir = OPP[g.dir]; }
        }
        eatenCount++;
        if (eatenCount === 70 || eatenCount === 140) syringe = { x: 9, y: 11, t: 9 };
        if (!dots) { clearT = 2.2; api.sfx("a-level"); }
      }
      if (syringe && Math.round(pac.x) === syringe.x && Math.round(pac.y) === syringe.y) {
        score += 500; api.dust(25, ...px(syringe.x, syringe.y)); fl.add(...px(syringe.x, syringe.y), "Compound D!", "#7fd8ff"); syringe = null; api.sfx("a-bonus");
      }
    }
    const px = (x, y) => [x * T + T / 2, y * T + T / 2 + TOP];
    function update(dt) {
      fl.update(dt); sp.update(dt);
      if (over) return;
      if (clearT > 0) { clearT -= dt; if (clearT <= 0) { level++; api.dust(50); api.stat("pm_levels", 1); fl.add(W / 2, H / 2, "+ Level Bonus"); newBoard(); place(); } return; }
      if (dying > 0) { dying -= dt; if (dying <= 0) { if (lives <= 0) { over = true; api.over(); } else place(); } return; }
      if (ready > 0) { ready -= dt; return; }
      // scatter 7s, chase 20s, again and again (chasing for longer on later levels)
      modeT += dt;
      const len = mode === "scatter" ? Math.max(3, 7 - level * .5) : 20;
      if (modeT > len) { modeT = 0; mode = mode === "scatter" ? "chase" : "scatter"; for (const g of ghosts) if (g.state === "out" && !g.scared) g.dir = OPP[g.dir]; }
      if (fright > 0) { fright -= dt; if (fright <= 0) for (const g of ghosts) g.scared = false; }
      if (syringe) { syringe.t -= dt; if (syringe.t <= 0) syringe = null; }
      // Dawn-Man
      const before = [Math.round(pac.x), Math.round(pac.y)];
      // turning back is allowed any time
      if (pac.next === OPP[pac.dir]) pac.dir = pac.next;
      step(pac, speed() * dt, pacTurn);
      pac.mouth += dt * 12;
      const now = [Math.round(pac.x), Math.round(pac.y)];
      eat(now[0], now[1]); if (before[0] !== now[0] || before[1] !== now[1]) eat(before[0], before[1]);
      // the ghosts
      for (const g of ghosts) {
        if (g.state === "house") { g.wait -= dt; g.bob += dt * 4; if (g.wait <= 0) { g.state = "leave"; g.x = Math.round(g.x); g.y = Math.round(g.y); } continue; }
        const tunnel = g.y === 9 && (g.x < 4 || g.x > 14);
        const v = g.state === "eaten" ? 13 : g.scared ? 3.6 : tunnel ? 3.5 : speed() * .94;
        if (g.state === "leave" && g.x !== DOOR[0]) g.dir = g.x < DOOR[0] ? "right" : "left";
        step(g, v * dt, (cx, cy) => {
          if (g.state === "leave" && cx === DOOR[0] && cy > OUT[1]) return "up";
          if (g.state === "leave" && cx === OUT[0] && cy === OUT[1]) { g.state = "out"; return "left"; }
          if (g.state === "eaten" && cx === HOME[0] && cy === HOME[1]) { g.state = "leave"; g.scared = false; return "up"; }
          if (g.state === "eaten" && cx === DOOR[0] && cy >= OUT[1] && cy < HOME[1]) return "down";
          return ghostChoice(g, cx, cy);
        }, g.state === "leave" || g.state === "eaten");
        if (g.state === "leave" && g.x === DOOR[0] && Math.abs(g.y - OUT[1]) < .01) g.state = "out";
        // touching Dawn-Man
        if (g.state === "out" && Math.hypot(g.x - pac.x, g.y - pac.y) < .62) {
          if (g.scared) {
            g.scared = false; g.state = "eaten"; chain++;
            const pts = 200 * 2 ** (chain - 1), units = 10 * 2 ** (chain - 1);
            score += pts; api.dust(units, ...px(g.x, g.y)); api.stat("pm_ghosts", 1); api.sfx("a-ghost");
            sp.burst(...px(g.x, g.y), g.color, 16);
          } else { lives--; dying = 1.6; api.sfx("a-die"); sp.burst(...px(pac.x, pac.y), "#ffd23a", 26, 160); return; }
        }
      }
      api.stat("max:pm_score", score);
    }
    function drawGhost(ctx, g, t) {
      const [x, y] = px(g.x, g.y), r = T * .46;
      if (g.state === "eaten") { eyes(ctx, x, y, g.dir, r); return; }
      const blue = g.scared && fright > 0, flash = blue && fright < 2 && Math.floor(t * 6) % 2;
      const body = blue ? (flash ? "#f0f0ff" : "#2b3bff") : g.color;
      ctx.save();
      ctx.shadowColor = body; ctx.shadowBlur = 8;
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(x, y - r * .1, r, Math.PI, 0);
      const base = y + r * .85, waves = 4, w = r * 2 / waves, off = Math.sin(t * 10) * 2;
      ctx.lineTo(x + r, base);
      for (let i = 0; i < waves; i++) { const x0 = x + r - i * w; ctx.quadraticCurveTo(x0 - w / 2, base - 5 + (i % 2 ? off : -off), x0 - w, base); }
      ctx.closePath(); ctx.fill();
      ctx.restore();
      face(ctx, g.face, x, y - r * .12, r * .62, { tint: blue ? "#3b4bff88" : null, ring: "#0006" });
    }
    function eyes(ctx, x, y, dir, r) {
      const [dx, dy] = DIRS[dir];
      for (const s of [-1, 1]) {
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(x + s * r * .38, y - r * .1, r * .3, r * .38, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#2b3bff"; ctx.beginPath(); ctx.arc(x + s * r * .38 + dx * r * .12, y - r * .1 + dy * r * .14, r * .15, 0, Math.PI * 2); ctx.fill();
      }
    }
    function drawPac(ctx) {
      const [x, y] = px(pac.x, pac.y), r = T * .5;
      if (dying > 0) {   // shrinking away
        const k = Math.max(0, dying / 1.6);
        face(ctx, "dawn", x, y, r * k, { ring: "#ffd23a", alpha: k });
        return;
      }
      face(ctx, "dawn", x, y, r, { ring: "#ffd23a" });
      // the chomping mouth
      const open = (Math.sin(pac.mouth) * .5 + .5) * .38 + .04, a = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[pac.dir];
      ctx.fillStyle = "#07061a";
      ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r + 2, a - open * Math.PI, a + open * Math.PI); ctx.closePath(); ctx.fill();
    }
    function draw(ctx, t) {
      ctx.fillStyle = "#07061a"; ctx.fillRect(0, 0, W, H);
      // walls: neon lines on the edges that face the paths
      ctx.save(); ctx.translate(0, TOP);
      const neon = clearT > 0 && Math.floor(t * 5) % 2 ? "#ffffff" : "#8a5cff";
      ctx.strokeStyle = neon; ctx.lineWidth = 2.5; ctx.shadowColor = neon; ctx.shadowBlur = 8; ctx.lineCap = "round";
      ctx.beginPath();
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (grid[y][x] !== "#") continue;
        const X = x * T, Y = y * T, isW = (a, b) => b < 0 || b >= ROWS || a < 0 || a >= COLS || grid[b][a] === "#";
        if (!isW(x, y - 1)) { ctx.moveTo(X + 3, Y + 4); ctx.lineTo(X + T - 3, Y + 4); }
        if (!isW(x, y + 1)) { ctx.moveTo(X + 3, Y + T - 4); ctx.lineTo(X + T - 3, Y + T - 4); }
        if (!isW(x - 1, y)) { ctx.moveTo(X + 4, Y + 3); ctx.lineTo(X + 4, Y + T - 3); }
        if (!isW(x + 1, y)) { ctx.moveTo(X + T - 4, Y + 3); ctx.lineTo(X + T - 4, Y + T - 3); }
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ff8ad8"; ctx.fillRect(DOOR[0] * T + 2, DOOR[1] * T + T / 2 - 2, T - 4, 4);   // the ghost house door
      ctx.restore();
      // dust and David Balls
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const c = grid[y][x], [cx, cy] = px(x, y);
        if (c === ".") speck(ctx, cx, cy, 3.2, t);
        else if (c === "o") ball(ctx, cx, cy, 6.5 + Math.sin(t * 6) * .8, t);
      }
      if (syringe) {   // Compound D bonus: a little blue syringe
        const [x, y] = px(syringe.x, syringe.y);
        ctx.save(); ctx.translate(x, y); ctx.rotate(-.6 + Math.sin(t * 4) * .1);
        ctx.shadowColor = "#3ad1ff"; ctx.shadowBlur = 10;
        ctx.fillStyle = "#cfefff"; rr(ctx, -10, -3.5, 16, 7, 2); ctx.fill();
        ctx.fillStyle = "#2a9df4"; rr(ctx, -8, -2.5, 10, 5, 1.5); ctx.fill();
        ctx.fillStyle = "#e8f8ff"; ctx.fillRect(6, -1, 6, 2); ctx.fillRect(-14, -4, 3, 8);
        ctx.restore();
      }
      for (const g of ghosts) drawGhost(ctx, g, t);
      drawPac(ctx);
      sp.draw(ctx); fl.draw(ctx);
      if (ready > 0 && !over) text(ctx, level > 1 ? `Level ${level}` : "Ready!", W / 2, px(9, 11)[1], 18, "#ffd23a");
      if (clearT > 0) text(ctx, "Board Cleared!", W / 2, px(9, 11)[1], 18, "#7dffa8");
    }
    return {
      W, H, update, draw,
      key(k, down) { if (down && DIRS[k]) pac.next = k; },
      swipe(d) { pac.next = d; },
      hud: () => ({ score, lives, level }),
    };
  }

  /* =====================================================================
     DAWN INVADERS (Space Invaders): the Invader Dawns march down.
     Every one you shoot drops David Dust: catch it with your ship.
     ===================================================================== */
  const INVADER = [   // two frames, 11x8
    ["  #     #  ", "   #   #   ", "  #######  ", " ## ### ## ", "###########", "# ####### #", "# #     # #", "   ## ##   "],
    ["  #     #  ", "#  #   #  #", "# ####### #", "### ### ###", "###########", " ######### ", "  #     #  ", " #       # "],
  ];
  function dawnInvaders(api) {
    const W = 480, H = 600;
    const ROWS = [{ face: "dawnos", color: "#b06bff", units: 3, pts: 40 }, { face: "temu", color: "#ff7ac8", units: 2, pts: 30 }, { face: "temu", color: "#ff7ac8", units: 2, pts: 30 },
      { face: "kid", color: "#4ae2ff", units: 1, pts: 20 }, { face: "kid", color: "#4ae2ff", units: 1, pts: 20 }];
    let wave = 1, lives = 3, score = 0, over = false, dying = 0, banner = 1.5;
    let ship, inv, shots, bombs, drops, saucer, saucerT, shields, dir, stepT, frame, keys = {};
    const fl = floaters(), sp = sparks();
    function newWave() {
      inv = [];
      const top = 80 + Math.min(5, wave - 1) * 14;
      ROWS.forEach((r, row) => { for (let c = 0; c < 8; c++) inv.push({ ...r, x: 70 + c * 44, y: top + row * 38, alive: true }); });
      shots = []; bombs = []; drops = []; dir = 1; stepT = 0; frame = 0; saucer = null; saucerT = rand(12, 20);
      // four shields made of little blocks
      shields = [];
      for (let s = 0; s < 4; s++) for (let y = 0; y < 6; y++) for (let x = 0; x < 11; x++) {
        if ((y === 0 && (x < 2 || x > 8)) || (y >= 4 && x >= 3 && x <= 7)) continue;
        shields.push({ x: 48 + s * 112 + x * 5, y: H - 150 + y * 5, on: true });
      }
    }
    ship = { x: W / 2, y: H - 60, cool: 0 };
    newWave();
    const alive = () => inv.filter(i => i.alive);
    function update(dt) {
      fl.update(dt); sp.update(dt);
      if (over) return;
      if (banner > 0) { banner -= dt; }
      if (dying > 0) { dying -= dt; if (dying <= 0) { if (lives <= 0) { over = true; api.over(); return; } ship.x = W / 2; bombs = []; } else return; }
      // your ship
      const mv = (keys.left ? -1 : 0) + (keys.right ? 1 : 0);
      if (mv) ship.x += mv * 300 * dt;
      if (ship.target != null) { const d = ship.target - ship.x; ship.x += Math.sign(d) * Math.min(Math.abs(d), 420 * dt); }
      ship.x = Math.max(26, Math.min(W - 26, ship.x));
      ship.cool -= dt;
      if ((keys.fire || ship.auto) && ship.cool <= 0 && shots.length < 2) { shots.push({ x: ship.x, y: ship.y - 18 }); ship.cool = .32; api.sfx("a-shoot"); }
      // the march: faster as there are fewer of them
      const left = alive();
      if (!left.length) { wave++; api.dust(30); api.stat("si_waves", 1); fl.add(W / 2, H / 2, "+ Wave Bonus"); api.sfx("a-level"); newWave(); banner = 1.5; return; }
      stepT -= dt;
      if (stepT <= 0) {
        stepT = Math.max(.05, .55 * (left.length / inv.length) ** 1.2 - wave * .02);
        frame ^= 1;
        const minX = Math.min(...left.map(i => i.x)), maxX = Math.max(...left.map(i => i.x));
        if ((dir > 0 && maxX + 30 > W) || (dir < 0 && minX - 30 < 0)) { dir = -dir; for (const i of left) i.y += 16; }
        else for (const i of left) i.x += dir * 10;
        api.sfx("a-march");
      }
      if (left.some(i => i.y > ship.y - 30)) { lives = 0; dying = 1.4; sp.burst(ship.x, ship.y, "#ffd23a", 30, 180); api.sfx("a-die"); return; }
      // they drop bombs from the bottom of a column
      if (Math.random() < dt * (.8 + wave * .25)) {
        const cols = {};
        for (const i of left) if (!cols[i.x] || cols[i.x].y < i.y) cols[i.x] = i;
        const s = pick(Object.values(cols));
        if (s) bombs.push({ x: s.x, y: s.y + 14, v: 170 + wave * 12 });
      }
      // the Dawnos Saucer
      saucerT -= dt;
      if (!saucer && saucerT <= 0) { const from = Math.random() < .5 ? -1 : 1; saucer = { x: from < 0 ? -30 : W + 30, v: -from * 110, y: 48 }; api.sfx("a-ufo"); }
      if (saucer) { saucer.x += saucer.v * dt; if (saucer.x < -40 || saucer.x > W + 40) { saucer = null; saucerT = rand(15, 25); } }
      // your shots
      for (const s of shots) {
        s.y -= 520 * dt;
        for (const i of left) if (i.alive && Math.abs(s.x - i.x) < 17 && Math.abs(s.y - i.y) < 14) {
          i.alive = false; s.dead = true; score += i.pts; api.stat("si_kills", 1); api.sfx("a-boom");
          sp.burst(i.x, i.y, i.color, 14);
          for (let k = 0; k < i.units; k++) drops.push({ x: i.x + rand(-8, 8), y: i.y, v: rand(110, 150), sway: rand(0, 6), units: 1 });
          break;
        }
        if (!s.dead && saucer && Math.abs(s.x - saucer.x) < 26 && Math.abs(s.y - saucer.y) < 12) {
          s.dead = true; score += 300; api.stat("si_ufo", 1); api.sfx("a-bonus"); sp.burst(saucer.x, saucer.y, "#b06bff", 30, 200);
          fl.add(saucer.x, saucer.y, "Dawnos Saucer!", "#e0b0ff");
          for (let k = 0; k < 6; k++) drops.push({ x: saucer.x + rand(-20, 20), y: saucer.y, v: rand(100, 150), sway: rand(0, 6), units: 3, big: true });
          saucer = null; saucerT = rand(15, 25);
        }
        if (!s.dead) for (const b of shields) if (b.on && s.x > b.x - 2 && s.x < b.x + 7 && s.y > b.y && s.y < b.y + 6) { b.on = false; s.dead = true; break; }
        if (s.y < 30) s.dead = true;
      }
      shots = shots.filter(s => !s.dead);
      // their bombs
      for (const b of bombs) {
        b.y += b.v * dt;
        for (const k of shields) if (k.on && b.x > k.x - 3 && b.x < k.x + 8 && b.y > k.y && b.y < k.y + 6) { k.on = false; b.dead = true; break; }
        if (!b.dead && Math.abs(b.x - ship.x) < 20 && Math.abs(b.y - ship.y) < 12) {
          b.dead = true; lives--; dying = 1.3; api.sfx("a-die"); sp.burst(ship.x, ship.y, "#ffd23a", 30, 180); break;
        }
        if (b.y > H) b.dead = true;
      }
      bombs = bombs.filter(b => !b.dead);
      // falling David Dust: catch it with your ship
      for (const d of drops) {
        d.y += d.v * dt; d.sway += dt * 4; d.x += Math.sin(d.sway) * 18 * dt;
        if (Math.abs(d.x - ship.x) < 28 && Math.abs(d.y - ship.y) < 18) { d.dead = true; score += 5; api.dust(d.units, d.big ? d.x : null, d.y); api.stat("si_caught", 1); api.sfx("a-catch"); }
        if (d.y > H + 10) d.dead = true;
      }
      drops = drops.filter(d => !d.dead);
      api.stat("max:si_score", score);
    }
    function drawInvader(ctx, i, t) {
      const sh = INVADER[frame], s = 3.2, w = 11 * s, h = 8 * s, x0 = i.x - w / 2, y0 = i.y - h / 2;
      ctx.fillStyle = i.color; ctx.shadowColor = i.color; ctx.shadowBlur = 6;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++) if (sh[y][x] === "#") ctx.fillRect(x0 + x * s, y0 + y * s, s, s);
      ctx.shadowBlur = 0;
      face(ctx, i.face, i.x, i.y + 1, 7.5, { ring: "#000a" });
    }
    function drawShip(ctx) {
      const { x, y } = ship;
      if (dying > 0) { if (Math.floor(dying * 10) % 2) return; }
      ctx.save();
      ctx.shadowColor = "#7dffa8"; ctx.shadowBlur = 10;
      const g = ctx.createLinearGradient(x, y - 16, x, y + 14); g.addColorStop(0, "#c8ffd8"); g.addColorStop(1, "#1f9d55");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - 24, y + 12); ctx.lineTo(x - 20, y); ctx.lineTo(x - 8, y - 4); ctx.lineTo(x - 4, y - 16); ctx.lineTo(x + 4, y - 16); ctx.lineTo(x + 8, y - 4); ctx.lineTo(x + 20, y); ctx.lineTo(x + 24, y + 12); ctx.closePath(); ctx.fill();
      ctx.restore();
      face(ctx, "soldier", x, y + 2, 8, { ring: "#0c4a26" });
    }
    function draw(ctx, t) {
      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#05031a"); bg.addColorStop(1, "#140a30");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      for (let k = 0; k < 60; k++) { const sx = (k * 97) % W, sy = (k * 53 + t * (10 + k % 3 * 8)) % H; ctx.fillStyle = k % 5 ? "#ffffff55" : "#ffffffaa"; ctx.fillRect(sx, sy, 1.5, 1.5); }
      ctx.fillStyle = "#7dffa8";
      for (const b of shields) if (b.on) ctx.fillRect(b.x, b.y, 5, 5);
      for (const i of inv) if (i.alive) drawInvader(ctx, i, t);
      if (saucer) {
        const { x, y } = saucer;
        ctx.save(); ctx.shadowColor = "#b06bff"; ctx.shadowBlur = 14;
        ctx.fillStyle = "#6a3bd6"; ctx.beginPath(); ctx.ellipse(x, y + 4, 28, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#c9a8ff"; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.arc(x + k * 10, y + 6, 2, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
        face(ctx, "dawnos", x, y - 4, 10, { ring: "#e0b0ff" });
      }
      ctx.fillStyle = "#fff8c0"; for (const s of shots) ctx.fillRect(s.x - 1.5, s.y - 8, 3, 12);
      ctx.fillStyle = "#ff5d7a"; for (const b of bombs) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.y * .08); ctx.fillRect(-1.5, -6, 3, 12); ctx.fillRect(-4, -1.5, 8, 3); ctx.restore(); }
      for (const d of drops) speck(ctx, d.x, d.y, d.big ? 8 : 6, t);
      drawShip(ctx);
      ctx.fillStyle = "#7dffa833"; ctx.fillRect(0, H - 34, W, 2);
      sp.draw(ctx); fl.draw(ctx);
      if (banner > 0) text(ctx, `Wave ${wave}`, W / 2, H / 2, 24, "#7dffa8");
    }
    return {
      W, H, update, draw,
      key(k, down) { if (k === "left" || k === "right") { keys[k] = down; if (down) ship.target = null; } if (k === "fire" || k === "up" || k === "action") keys.fire = down; },
      pointer(type, x) { if (type === "down" || type === "move") { ship.target = x; if (type === "down") ship.auto = true; } if (type === "up") { ship.auto = false; ship.target = null; } },
      hud: () => ({ score, lives, level: wave }),
    };
  }

  /* =====================================================================
     DAWNOUT (Breakout): bounce a David Ball into the bricks.
     Bricks drop David Dust: catch it with your paddle. Dawn Bricks drop power-ups.
     ===================================================================== */
  const BRICK_COLORS = ["#ff4a5a", "#ff8a3a", "#ffd23a", "#7dffa8", "#4ae2ff", "#8a7bff", "#ff8ad8"];
  const LAYOUTS = [
    r => true,
    (r, c) => (r + c) % 2 === 0 || r < 2,
    (r, c) => Math.abs(c - 3.5) <= r * .7 + .5,
    (r, c) => r % 2 === 0 || c % 3 === 0,
  ];
  const BRICK_FACES = ["dawn", "kid", "old", "man", "heis", "queen", "bob"];
  function dawnout(api) {
    const W = 480, H = 600, COLS = 8, BW = 54, BH = 20, GAP = 4, LEFT = (W - (COLS * BW + (COLS - 1) * GAP)) / 2;
    let level = 1, lives = 3, score = 0, over = false, bricks, balls, drops, powers, paddle, wide = 0, slow = 0, banner = 1.6;
    const fl = floaters(), sp = sparks();
    function newLevel() {
      bricks = [];
      const rows = Math.min(8, 5 + Math.floor(level / 2)), lay = LAYOUTS[(level - 1) % LAYOUTS.length];
      for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) if (lay(r, c)) bricks.push({ x: LEFT + c * (BW + GAP), y: 70 + r * (BH + GAP), r, color: BRICK_COLORS[r % BRICK_COLORS.length], hits: 1 });
      // a few Dawn Bricks: two hits, and they drop a power-up
      for (let k = 0; k < Math.min(6, 2 + level); k++) { const b = pick(bricks); if (!b.dawn) { b.dawn = pick(BRICK_FACES); b.hits = 2; } }
      drops = []; powers = []; reset();
    }
    function reset() {
      paddle = { x: W / 2, y: H - 40, w: 90, target: null };
      balls = [{ x: W / 2, y: H - 58, vx: 0, vy: 0, stuck: true }];
      wide = 0; slow = 0;
    }
    newLevel();
    const ballSpeed = () => Math.min(560, 330 + level * 25) * (slow > 0 ? .7 : 1);
    function launch() {
      for (const b of balls) if (b.stuck) { b.stuck = false; const a = rand(-.5, .5) - Math.PI / 2; const v = ballSpeed(); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; api.sfx("a-paddle"); }
    }
    function hitBrick(b, ball) {
      b.hits--;
      api.sfx(b.hits ? "a-clink" : "a-brick");
      if (b.hits > 0) return;
      b.dead = true; score += 10 + b.r * 2; api.stat("bo_bricks", 1);
      sp.burst(b.x + BW / 2, b.y + BH / 2, b.color, 10, 120);
      const n = b.dawn ? 3 : 1;
      for (let k = 0; k < n; k++) drops.push({ x: b.x + BW / 2 + rand(-10, 10), y: b.y + BH / 2, v: rand(120, 170), units: 1 });
      if (b.dawn) powers.push({ x: b.x + BW / 2, y: b.y + BH / 2, kind: pick(["wide", "multi", "slow"]), face: b.dawn });
    }
    function update(dt) {
      fl.update(dt); sp.update(dt);
      if (over) return;
      if (banner > 0) banner -= dt;
      wide = Math.max(0, wide - dt); slow = Math.max(0, slow - dt);
      const pw = wide > 0 ? 140 : 90;
      paddle.w += (pw - paddle.w) * Math.min(1, dt * 8);
      const mv = (paddle.left ? -1 : 0) + (paddle.right ? 1 : 0);
      if (mv) { paddle.x += mv * 440 * dt; paddle.target = null; }
      if (paddle.target != null) paddle.x += (paddle.target - paddle.x) * Math.min(1, dt * 18);
      paddle.x = Math.max(paddle.w / 2 + 4, Math.min(W - paddle.w / 2 - 4, paddle.x));
      for (const b of balls) {
        if (b.stuck) { b.x = paddle.x; b.y = paddle.y - 18; continue; }
        // move in small steps so it never skips through a brick
        const v = Math.hypot(b.vx, b.vy), want = ballSpeed();
        if (Math.abs(v - want) > 1) { b.vx *= want / v; b.vy *= want / v; }
        const steps = Math.ceil(v * dt / 4);
        for (let s = 0; s < steps && !b.dead; s++) {
          b.x += b.vx * dt / steps; b.y += b.vy * dt / steps;
          if (b.x < 8) { b.x = 8; b.vx = Math.abs(b.vx); api.sfx("a-wall"); }
          if (b.x > W - 8) { b.x = W - 8; b.vx = -Math.abs(b.vx); api.sfx("a-wall"); }
          if (b.y < 40) { b.y = 40; b.vy = Math.abs(b.vy); api.sfx("a-wall"); }
          // the paddle: where it hits sets the angle
          if (b.vy > 0 && b.y + 8 >= paddle.y - 7 && b.y < paddle.y + 6 && Math.abs(b.x - paddle.x) < paddle.w / 2 + 8) {
            const k = Math.max(-1, Math.min(1, (b.x - paddle.x) / (paddle.w / 2))), a = -Math.PI / 2 + k * 1.05;
            b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.y = paddle.y - 15; api.sfx("a-paddle");
          }
          for (const br of bricks) {
            if (br.dead || b.x < br.x - 8 || b.x > br.x + BW + 8 || b.y < br.y - 8 || b.y > br.y + BH + 8) continue;
            // bounce off the side it came in from
            const ox = Math.min(b.x + 8 - br.x, br.x + BW - (b.x - 8)), oy = Math.min(b.y + 8 - br.y, br.y + BH - (b.y - 8));
            if (ox < oy) b.vx = -b.vx; else b.vy = -b.vy;
            hitBrick(br, b);
            break;
          }
          if (b.y > H + 10) b.dead = true;
        }
      }
      bricks = bricks.filter(b => !b.dead);
      balls = balls.filter(b => !b.dead);
      if (!balls.length) {
        lives--; api.sfx("a-die");
        if (lives <= 0) { over = true; api.over(); return; }
        reset();
      }
      for (const d of drops) {
        d.y += d.v * dt;
        if (d.y > paddle.y - 14 && d.y < paddle.y + 10 && Math.abs(d.x - paddle.x) < paddle.w / 2 + 6) { d.dead = true; score += 5; api.dust(d.units); api.stat("bo_caught", 1); api.sfx("a-catch"); }
        if (d.y > H + 10) d.dead = true;
      }
      drops = drops.filter(d => !d.dead);
      for (const p of powers) {
        p.y += 140 * dt;
        if (p.y > paddle.y - 16 && p.y < paddle.y + 10 && Math.abs(p.x - paddle.x) < paddle.w / 2 + 10) {
          p.dead = true; api.sfx("a-power");
          if (p.kind === "wide") { wide = 12; fl.add(p.x, p.y - 10, "Wide Paddle!", "#7dffa8"); }
          if (p.kind === "slow") { slow = 10; fl.add(p.x, p.y - 10, "Slow Ball!", "#4ae2ff"); }
          if (p.kind === "multi") {
            fl.add(p.x, p.y - 10, "Multi Ball!", "#ffd23a");
            const src = balls.find(b => !b.stuck) || balls[0];
            for (const a of [-.5, .5]) { const v = ballSpeed(), ang = -Math.PI / 2 + a; balls.push({ x: src.x, y: src.y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v }); }
          }
        }
        if (p.y > H + 10) p.dead = true;
      }
      powers = powers.filter(p => !p.dead);
      if (!bricks.length) { level++; api.dust(40); api.stat("bo_levels", 1); fl.add(W / 2, H / 2, "+ Wall Bonus"); api.sfx("a-level"); banner = 1.6; newLevel(); }
      api.stat("max:bo_score", score);
    }
    function draw(ctx, t) {
      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#0d0820"); bg.addColorStop(1, "#1d0f38");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#ffffff10"; ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 30) { ctx.beginPath(); ctx.moveTo(x, 36); ctx.lineTo(x, H); ctx.stroke(); }
      ctx.fillStyle = "#8a5cff"; ctx.fillRect(0, 34, W, 3);
      for (const b of bricks) {
        const g = ctx.createLinearGradient(0, b.y, 0, b.y + BH); g.addColorStop(0, "#fff8"); g.addColorStop(.25, b.color); g.addColorStop(1, b.color);
        ctx.fillStyle = b.dawn && b.hits > 1 ? "#f2b100" : b.dawn ? "#b88400" : b.color;
        rr(ctx, b.x, b.y, BW, BH, 4); ctx.fill();
        if (!b.dawn) { ctx.fillStyle = g; ctx.globalAlpha = .55; rr(ctx, b.x, b.y, BW, BH, 4); ctx.fill(); ctx.globalAlpha = 1; }
        ctx.fillStyle = "#0004"; ctx.fillRect(b.x + 3, b.y + BH - 4, BW - 6, 2);
        if (b.dawn) { face(ctx, b.dawn, b.x + BW / 2, b.y + BH / 2, 8.5, { ring: "#fff" }); if (b.hits < 2) { ctx.strokeStyle = "#0008"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(b.x + 6, b.y + 4); ctx.lineTo(b.x + 16, b.y + 12); ctx.lineTo(b.x + 12, b.y + 17); ctx.stroke(); } }
      }
      for (const d of drops) speck(ctx, d.x, d.y, 6, t);
      for (const p of powers) {
        ctx.save(); ctx.shadowColor = "#ffd23a"; ctx.shadowBlur = 12;
        ctx.fillStyle = { wide: "#1f9d55", multi: "#c98a10", slow: "#2a6fd4" }[p.kind];
        rr(ctx, p.x - 22, p.y - 10, 44, 20, 10); ctx.fill(); ctx.restore();
        face(ctx, p.face, p.x - 12, p.y, 7);
        text(ctx, { wide: "W", multi: "M", slow: "S" }[p.kind], p.x + 8, p.y + 1, 12, "#fff");
      }
      // the paddle
      ctx.save(); ctx.shadowColor = wide > 0 ? "#7dffa8" : "#8a5cff"; ctx.shadowBlur = 14;
      const pg = ctx.createLinearGradient(0, paddle.y - 7, 0, paddle.y + 7); pg.addColorStop(0, "#e9dcff"); pg.addColorStop(1, wide > 0 ? "#1f9d55" : "#6a3bd6");
      ctx.fillStyle = pg; rr(ctx, paddle.x - paddle.w / 2, paddle.y - 7, paddle.w, 14, 7); ctx.fill(); ctx.restore();
      face(ctx, "dawn", paddle.x, paddle.y, 6, { ring: "#fff" });
      for (const b of balls) ball(ctx, b.x, b.y, 8, t);
      sp.draw(ctx); fl.draw(ctx);
      if (balls.some(b => b.stuck) && !over) text(ctx, "Click or press Space to launch", W / 2, H - 110, 14, "#e9dcff", "center", 700);
      if (banner > 0) text(ctx, `Wall ${level}`, W / 2, H / 2 + 40, 24, "#ffd23a");
    }
    return {
      W, H, update, draw,
      key(k, down) { if (k === "left" || k === "right") paddle[k] = down; if (down && (k === "action" || k === "fire" || k === "up")) launch(); },
      pointer(type, x) { if (type === "move" || type === "down") paddle.target = x; if (type === "up") launch(); },
      hud: () => ({ score, lives, level }),
    };
  }

  /* =====================================================================
     DAWNTRIS (Tetris): stack the blocks and clear lines.
     Some blocks hold David Dust: clear their line to collect it.
     ===================================================================== */
  const PIECES = {
    I: { c: "#4ae2ff", s: [[0, 1], [1, 1], [2, 1], [3, 1]] }, O: { c: "#ffd23a", s: [[1, 0], [2, 0], [1, 1], [2, 1]] },
    T: { c: "#b06bff", s: [[1, 0], [0, 1], [1, 1], [2, 1]] }, S: { c: "#7dffa8", s: [[1, 0], [2, 0], [0, 1], [1, 1]] },
    Z: { c: "#ff4a5a", s: [[0, 0], [1, 0], [1, 1], [2, 1]] }, J: { c: "#4a7bff", s: [[0, 0], [0, 1], [1, 1], [2, 1]] },
    L: { c: "#ff8a3a", s: [[2, 0], [0, 1], [1, 1], [2, 1]] },
  };
  function dawntris(api) {
    const C = 10, R = 20, S = 26, BX = 16, BY = 16, W = BX * 2 + C * S + 150, H = BY * 2 + R * S;
    let board = Array.from({ length: R }, () => Array(C).fill(null));
    let bag = [], cur, next, hold = null, held = false, drop = 0, lock = 0, level = 1, lines = 0, score = 0, over = false;
    let clearing = null, das = { dir: 0, t: 0 }, soft = false, combo = 0;
    const fl = floaters(), sp = sparks();
    const take = () => { if (!bag.length) bag = Object.keys(PIECES).sort(() => Math.random() - .5); return bag.pop(); };
    function spawn(type) {
      const p = PIECES[type], size = type === "I" ? 4 : type === "O" ? 4 : 3;
      cur = { type, x: 3, y: -1, size, cells: p.s.map(([x, y]) => ({ x, y, dust: Math.random() < .18 })) };
      if (type === "O") cur.x = 3;
      held = false;
      if (hits(cur, 0, 0)) { over = true; api.sfx("a-die"); api.over(); }
    }
    next = take(); spawn(take());
    function hits(p, dx, dy, cells = p.cells) {
      for (const c of cells) { const x = p.x + c.x + dx, y = p.y + c.y + dy; if (x < 0 || x >= C || y >= R) return true; if (y >= 0 && board[y][x]) return true; }
      return false;
    }
    function rotate(dirn) {
      if (cur.type === "O") return;
      const n = cur.size - 1, cells = cur.cells.map(c => ({ ...c, x: dirn > 0 ? n - c.y : c.y, y: dirn > 0 ? c.x : n - c.x }));
      for (const [kx, ky] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [0, 1]]) if (!hits(cur, kx, ky, cells)) { cur.cells = cells; cur.x += kx; cur.y += ky; lock = Math.min(lock, .3); api.sfx("a-rotate"); return; }
    }
    function move(dx) { if (!hits(cur, dx, 0)) { cur.x += dx; api.sfx("a-move"); lock = Math.min(lock, .3); } }
    function place() {
      for (const c of cur.cells) { const y = cur.y + c.y; if (y < 0) { over = true; api.sfx("a-die"); api.over(); return; } board[y][cur.x + c.x] = { c: PIECES[cur.type].c, dust: c.dust }; }
      api.sfx("a-drop");
      const full = [];
      for (let y = 0; y < R; y++) if (board[y].every(Boolean)) full.push(y);
      if (full.length) { clearing = { rows: full, t: .32 }; }
      else { combo = 0; spawn(next); next = take(); }
    }
    function finishClear() {
      const n = clearing.rows.length;
      let specks = 0;
      for (const y of clearing.rows) for (const c of board[y]) if (c?.dust) specks++;
      for (const y of clearing.rows) { board.splice(y, 1); board.unshift(Array(C).fill(null)); }
      lines += n; combo++;
      const units = [0, 4, 12, 24, 50][n] + specks * 3 + (combo > 1 ? combo * 2 : 0);
      score += [0, 100, 300, 500, 800][n] * level;
      api.dust(units, BX + C * S / 2, BY + clearing.rows[0] * S);
      api.stat("tt_lines", n); if (n === 4) { api.stat("tt_tetris", 1); fl.add(BX + C * S / 2, BY + R * S / 2, "DAWNTRIS!", "#ffd23a"); }
      api.sfx(n === 4 ? "a-tetris" : "a-line");
      const was = level; level = 1 + Math.floor(lines / 10);
      if (level > was) { fl.add(BX + C * S / 2, BY + 80, `Level ${level}`, "#7dffa8"); api.sfx("a-level"); }
      clearing = null; spawn(next); next = take();
      api.stat("max:tt_score", score);
    }
    function hardDrop() { let d = 0; while (!hits(cur, 0, 1)) { cur.y++; d++; } score += d * 2; place(); }
    function update(dt) {
      fl.update(dt); sp.update(dt);
      if (over) return;
      if (clearing) { clearing.t -= dt; if (clearing.t <= 0) finishClear(); return; }
      // holding left or right: moves again after a moment, then quickly
      if (das.dir) { das.t -= dt; if (das.t <= 0) { move(das.dir); das.t = .05; } }
      const speed = Math.max(.06, .8 * .82 ** (level - 1)) / (soft ? 12 : 1);
      if (hits(cur, 0, 1)) { lock += dt; if (lock > .5) { lock = 0; place(); } }
      else { drop += dt; lock = 0; while (drop >= speed) { drop -= speed; if (!hits(cur, 0, 1)) { cur.y++; if (soft) score += 1; } } }
    }
    function block(ctx, x, y, color, dust, t, alpha = 1) {
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = color; rr(ctx, x + 1, y + 1, S - 2, S - 2, 4); ctx.fill();
      const g = ctx.createLinearGradient(x, y, x + S, y + S); g.addColorStop(0, "#ffffff66"); g.addColorStop(.5, "#ffffff00"); g.addColorStop(1, "#00000055");
      ctx.fillStyle = g; rr(ctx, x + 1, y + 1, S - 2, S - 2, 4); ctx.fill();
      ctx.restore();
      if (dust && alpha === 1) speck(ctx, x + S / 2, y + S / 2 + 1, 5, t);
    }
    function draw(ctx, t) {
      ctx.fillStyle = "#0b0718"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#140d28"; rr(ctx, BX - 4, BY - 4, C * S + 8, R * S + 8, 8); ctx.fill();
      ctx.strokeStyle = "#8a5cff66"; ctx.lineWidth = 2; rr(ctx, BX - 4, BY - 4, C * S + 8, R * S + 8, 8); ctx.stroke();
      ctx.strokeStyle = "#ffffff08"; ctx.lineWidth = 1;
      for (let x = 1; x < C; x++) { ctx.beginPath(); ctx.moveTo(BX + x * S, BY); ctx.lineTo(BX + x * S, BY + R * S); ctx.stroke(); }
      for (let y = 1; y < R; y++) { ctx.beginPath(); ctx.moveTo(BX, BY + y * S); ctx.lineTo(BX + C * S, BY + y * S); ctx.stroke(); }
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
        const c = board[y][x];
        if (!c) continue;
        const flash = clearing && clearing.rows.includes(y);
        block(ctx, BX + x * S, BY + y * S, flash ? (Math.floor(t * 20) % 2 ? "#ffffff" : c.c) : c.c, c.dust, t);
      }
      if (!clearing && !over) {
        // where it will land
        let gy = 0; while (!hits(cur, 0, gy + 1)) gy++;
        for (const c of cur.cells) if (cur.y + c.y + gy >= 0) block(ctx, BX + (cur.x + c.x) * S, BY + (cur.y + c.y + gy) * S, PIECES[cur.type].c, false, t, .2);
        for (const c of cur.cells) if (cur.y + c.y >= 0) block(ctx, BX + (cur.x + c.x) * S, BY + (cur.y + c.y) * S, PIECES[cur.type].c, c.dust, t);
      }
      // the side: next and held pieces, and Dawn cheering you on
      const sx = BX + C * S + 22;
      const mini = (type, y, label) => {
        text(ctx, label, sx + 58, y, 12, "#bfb3d9", "center", 700);
        ctx.fillStyle = "#140d28"; rr(ctx, sx, y + 10, 116, 68, 10); ctx.fill();
        if (!type) return;
        const p = PIECES[type], s = 18, xs = p.s.map(c => c[0]), ys = p.s.map(c => c[1]);
        const ox = sx + 58 - (Math.max(...xs) - Math.min(...xs) + 1) * s / 2 - Math.min(...xs) * s, oy = y + 44 - (Math.max(...ys) - Math.min(...ys) + 1) * s / 2 - Math.min(...ys) * s;
        for (const [x, yy] of p.s) { ctx.fillStyle = p.c; rr(ctx, ox + x * s + 1, oy + yy * s + 1, s - 2, s - 2, 3); ctx.fill(); }
      };
      mini(next, BY + 4, "Next");
      mini(hold, BY + 100, "Hold (C)");
      text(ctx, `Lines ${lines}`, sx + 58, BY + 210, 15, "#fff");
      face(ctx, "dawn", sx + 58, BY + 300, 44, { ring: "#8a5cff" });
      text(ctx, combo > 1 ? `Combo x${combo}!` : "Go Dawn!", sx + 58, BY + 362, 14, "#ffd23a");
      sp.draw(ctx); fl.draw(ctx);
    }
    return {
      W, H, update, draw,
      key(k, down) {
        if (over || clearing) { if (!down && (k === "left" || k === "right")) das.dir = 0; if (k === "down") soft = down; return; }
        if (k === "left" || k === "right") {
          const d = k === "left" ? -1 : 1;
          if (down) { move(d); das = { dir: d, t: .17 }; } else if (das.dir === d) das.dir = 0;
        }
        if (k === "down") soft = down;
        if (!down) return;
        if (k === "up" || k === "rotate") rotate(1);
        if (k === "rotateleft") rotate(-1);
        if (k === "fire" || k === "action") hardDrop();
        if (k === "hold" && !held) { const h = hold; hold = cur.type; if (h) spawn(h); else { spawn(next); next = take(); } held = true; api.sfx("a-rotate"); }
      },
      swipe(d) { if (d === "left") move(-1); if (d === "right") move(1); if (d === "up") rotate(1); if (d === "down") hardDrop(); },
      tap() { rotate(1); },
      hud: () => ({ score, lives: null, level }),
    };
  }

  /* =====================================================================
     DAWN SNAKE: Dawn eats David Dust and grows. Don't hit the walls or yourself.
     ===================================================================== */
  function dawnSnake(api) {
    const N = 22, S = 22, TOP = 10, W = N * S + 20, H = N * S + 20 + TOP;
    const X0 = 10, Y0 = 10 + TOP;
    let snake = [{ x: 8, y: 11 }, { x: 7, y: 11 }, { x: 6, y: 11 }], dir = "right", queue = [], grow = 0, t0 = 0, score = 0, over = false, dying = 0;
    let food, gold = null, goldT = rand(8, 14), eaten = 0, ready = 1.2;
    const fl = floaters(), sp = sparks();
    const free = () => { let p; do p = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) }; while (snake.some(s => s.x === p.x && s.y === p.y) || (food && food.x === p.x && food.y === p.y)); return p; };
    food = free();
    const rate = () => Math.min(15, 7 + eaten * .18);
    const at = (p) => [X0 + p.x * S + S / 2, Y0 + p.y * S + S / 2];
    function update(dt) {
      fl.update(dt); sp.update(dt);
      if (over) return;
      if (dying > 0) { dying -= dt; if (dying <= 0) { over = true; api.over(); } return; }
      if (ready > 0) { ready -= dt; return; }
      if (gold) { gold.t -= dt; if (gold.t <= 0) gold = null; } else { goldT -= dt; if (goldT <= 0) { gold = { ...free(), t: 6 }; goldT = rand(12, 18); } }
      t0 += dt;
      const every = 1 / rate();
      while (t0 >= every && !dying) {
        t0 -= every;
        while (queue.length && (queue[0] === dir || queue[0] === OPP[dir])) queue.shift();
        if (queue.length) dir = queue.shift();
        const [dx, dy] = DIRS[dir], h = { x: snake[0].x + dx, y: snake[0].y + dy };
        const hitSelf = snake.slice(0, grow > 0 ? snake.length : snake.length - 1).some(s => s.x === h.x && s.y === h.y);
        if (h.x < 0 || h.y < 0 || h.x >= N || h.y >= N || hitSelf) { dying = 1.2; api.sfx("a-die"); sp.burst(...at(snake[0]), "#ffd23a", 30, 160); return; }
        snake.unshift(h);
        if (grow > 0) grow--; else snake.pop();
        if (h.x === food.x && h.y === food.y) { eaten++; grow += 1; score += 10; api.dust(2); api.stat("sn_dust", 1); api.sfx("a-chomp"); food = free(); }
        if (gold && h.x === gold.x && h.y === gold.y) { grow += 3; score += 50; api.dust(10, ...at(gold)); api.sfx("a-power"); sp.burst(...at(gold), "#ffb52e", 18); gold = null; }
        api.stat("max:sn_len", snake.length);
      }
    }
    function draw(ctx, t) {
      ctx.fillStyle = "#07120c"; ctx.fillRect(0, 0, W, H);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { ctx.fillStyle = (x + y) % 2 ? "#0d2216" : "#0f2a1a"; ctx.fillRect(X0 + x * S, Y0 + y * S, S, S); }
      ctx.strokeStyle = "#7dffa8"; ctx.lineWidth = 2; ctx.shadowColor = "#7dffa8"; ctx.shadowBlur = 10; ctx.strokeRect(X0 - 1, Y0 - 1, N * S + 2, N * S + 2); ctx.shadowBlur = 0;
      speck(ctx, ...at(food), 8, t);
      if (gold) { ctx.save(); ctx.globalAlpha = gold.t < 2 ? (Math.floor(t * 8) % 2 ? .4 : 1) : 1; ball(ctx, ...at(gold), 9, t); ctx.restore(); }
      // the body: gold, getting smaller toward the tail
      for (let i = snake.length - 1; i > 0; i--) {
        const [x, y] = at(snake[i]), k = 1 - i / (snake.length + 6) * .45;
        const g = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, S * .55); g.addColorStop(0, "#fff2c4"); g.addColorStop(.5, i % 2 ? "#ffb52e" : "#ff9a2e"); g.addColorStop(1, "#c45a00");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, S * .48 * k, 0, Math.PI * 2); ctx.fill();
      }
      const [hx, hy] = at(snake[0]);
      if (dying > 0) face(ctx, "dawn", hx, hy, S * .62 * (dying / 1.2), { ring: "#ffd23a" });
      else face(ctx, "dawn", hx, hy, S * .62, { ring: "#ffd23a" });
      sp.draw(ctx); fl.draw(ctx);
      if (ready > 0) text(ctx, "Get Ready!", W / 2, H / 2 - 40, 20, "#7dffa8");
    }
    return {
      W, H, update, draw,
      key(k, down) { if (down && DIRS[k] && queue.length < 3) queue.push(k); },
      swipe(d) { if (queue.length < 3) queue.push(d); },
      hud: () => ({ score, lives: null, level: snake.length, levelName: "Length" }),
    };
  }

  // the list the arcade shows (keys: the controls hint; pad: the on-screen buttons on touch screens)
  const LIST = [
    { id: "dawnman", name: "Dawn-Man", inspired: "Pac-Man", make: dawnMan, face: "dawn", color: "#ffd23a",
      blurb: "Eat every speck of David Dust in the maze. Grab a David Ball and the Dawn Ghosts turn blue: eat them for even more.",
      keys: "Arrow keys or WASD to move", pad: "dpad" },
    { id: "invaders", name: "Dawn Invaders", inspired: "Space Invaders", make: dawnInvaders, face: "soldier", color: "#7dffa8",
      blurb: "Shoot the Invader Dawns before they land. Each one drops David Dust: catch it with your ship. Hit the Dawnos Saucer for a shower of it.",
      keys: "Left and right to move, Space to shoot", pad: "shooter" },
    { id: "dawnout", name: "Dawnout", inspired: "Breakout", make: dawnout, face: "kid", color: "#ff8a3a",
      blurb: "Bounce a David Ball into the bricks and catch the David Dust they drop. Dawn Bricks take two hits and drop power-ups.",
      keys: "Mouse or arrow keys to move, Space to launch", pad: "paddle" },
    { id: "dawntris", name: "Dawntris", inspired: "Tetris", make: dawntris, face: "heis", color: "#b06bff",
      blurb: "Stack the blocks and clear lines. Blocks with David Dust in them pay out when their line clears. Four lines at once is a Dawntris!",
      keys: "Left and right to move, Up to turn, Down to drop faster, Space to drop, C to hold", pad: "blocks" },
    { id: "snake", name: "Dawn Snake", inspired: "Snake", make: dawnSnake, face: "old", color: "#7dffa8",
      blurb: "Eat David Dust to grow longer. Golden David Balls are worth extra, but they don't stay long. Don't hit the walls or yourself!",
      keys: "Arrow keys or WASD to turn", pad: "dpad" },
  ];
  // a little picture of each game for its card in the arcade
  function cover(id, ctx, w, h, t = 0) {
    ctx.clearRect(0, 0, w, h);
    const g = LIST.find(x => x.id === id);
    const bg = ctx.createLinearGradient(0, 0, w, h); bg.addColorStop(0, "#0b0720"); bg.addColorStop(1, "#22103f");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    if (id === "dawnman") {
      for (let i = 0; i < 6; i++) speck(ctx, w * .44 + i * 22, h * .55, 4, t);
      face(ctx, "dawn", w * .26, h * .55, 26, { ring: "#ffd23a" });
      ctx.fillStyle = "#0b0720"; ctx.beginPath(); ctx.moveTo(w * .26, h * .55); ctx.arc(w * .26, h * .55, 28, -.6, .6); ctx.closePath(); ctx.fill();
      const gh = GHOSTS[0]; ctx.fillStyle = gh.color; ctx.beginPath(); ctx.arc(w * .82, h * .5, 20, Math.PI, 0); ctx.lineTo(w * .82 + 20, h * .5 + 20); ctx.lineTo(w * .82 - 20, h * .5 + 20); ctx.closePath(); ctx.fill();
      face(ctx, "kid", w * .82, h * .5, 13);
    } else if (id === "invaders") {
      for (let k = 0; k < 4; k++) { const x = w * .2 + k * w * .2, y = h * .35, s = 2.6; ctx.fillStyle = ["#b06bff", "#ff7ac8", "#4ae2ff", "#b06bff"][k]; for (let yy = 0; yy < 8; yy++) for (let xx = 0; xx < 11; xx++) if (INVADER[0][yy][xx] === "#") ctx.fillRect(x - 14 + xx * s, y - 10 + yy * s, s, s); face(ctx, ["dawnos", "temu", "kid", "dawnos"][k], x, y + 1, 6); }
      speck(ctx, w * .5, h * .62, 6, t);
      ctx.fillStyle = "#7dffa8"; ctx.beginPath(); ctx.moveTo(w * .5 - 20, h * .88); ctx.lineTo(w * .5, h * .74); ctx.lineTo(w * .5 + 20, h * .88); ctx.closePath(); ctx.fill();
    } else if (id === "dawnout") {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { ctx.fillStyle = BRICK_COLORS[r]; rr(ctx, 12 + c * (w - 24) / 6, 14 + r * 16, (w - 24) / 6 - 4, 12, 3); ctx.fill(); }
      ball(ctx, w * .58, h * .62, 8, t); speck(ctx, w * .3, h * .7, 5, t);
      ctx.fillStyle = "#8a5cff"; rr(ctx, w * .4, h * .86, w * .3, 9, 5); ctx.fill();
    } else if (id === "dawntris") {
      const s = 16, put = (cells, c, ox, oy) => { for (const [x, y] of cells) { ctx.fillStyle = c; rr(ctx, ox + x * s, oy + y * s, s - 2, s - 2, 3); ctx.fill(); } };
      put(PIECES.T.s, PIECES.T.c, w * .2, h * .2); put(PIECES.L.s, PIECES.L.c, w * .55, h * .45); put(PIECES.I.s, PIECES.I.c, w * .15, h * .72); put(PIECES.S.s, PIECES.S.c, w * .6, h * .12);
      speck(ctx, w * .62 + s * 1.5, h * .45 + s * 1.5, 5, t);
    } else if (id === "snake") {
      const pts = [[.2, .7], [.28, .7], [.36, .7], [.44, .66], [.5, .58], [.56, .5]];
      pts.forEach(([x, y], i) => { if (i < pts.length - 1) { ctx.fillStyle = i % 2 ? "#ffb52e" : "#ff9a2e"; ctx.beginPath(); ctx.arc(w * x, h * y, 9, 0, Math.PI * 2); ctx.fill(); } });
      face(ctx, "dawn", w * .62, h * .44, 14, { ring: "#ffd23a" });
      speck(ctx, w * .8, h * .3, 7, t);
    }
  }
  return { LIST, cover, face, speck, ball, PICS: FACES };
})();
