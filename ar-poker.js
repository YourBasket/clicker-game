/* ============================================================================
   DAWN POKER AR — Meta Quest 3, mixed reality (passthrough), hand tracking
   ----------------------------------------------------------------------------
   The same tables, seats and David Dust as Dawn Poker, through the same Pi server,
   but at a real poker table in your room:
     1. Look where you want the table and pinch: it goes there (on the floor, or on a real table)
     2. Poke "Sit Here" at an open seat and buy in. The table turns so your seat is in front of you
     3. Play with your hands:
        - Your cards are dealt in front of you. Pinch one to pick it up, or pinch both (stacked) to hold
          them fanned in one hand. Bring a held card to the other one to gather them. Slide a fanned card
          up with your other finger to look through them
        - Bet, call or raise: pinch chips off your stacks (pinch lower to take more, or grab a whole
          stack with your fist), and put them past the line in front of you. Take your hand away to bet
        - Check: tap the table twice in front of you
        - Fold: toss your cards into the middle
        - Pick up the pamphlet next to your chips to read how to play
        - The screen that rises out of the slit by your seat is the menu: buying in, Sit Out, voice chat, Move Table, Leave Table, Exit AR
   Everyone at the table sees everyone else's head and live hands, and the cards they're holding
   (face down). All positions are shared relative to the table, so every room works.
   ========================================================================== */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

// ---------- sizes, in meters (a real 6-seat poker table, real cards and chips) ----------
const A = 1.12, B = 0.68;                   // the felt: half its length and half its width (room at every seat for your cards, chips, props, guides and the table screen)
const RAIL_R = 0.045;
const FLOOR_H = 0.74;                       // felt height when the table stands on the floor
const CARD_W = 0.063, CARD_H = 0.088, CARD_T = 0.0006;
const CHIP_R = 0.0195, CHIP_T = 0.0034;
const SEATS = 6;
const JOINTS = ["wrist",
  "thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip",
  "index-finger-metacarpal", "index-finger-phalanx-proximal", "index-finger-phalanx-intermediate", "index-finger-phalanx-distal", "index-finger-tip",
  "middle-finger-metacarpal", "middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate", "middle-finger-phalanx-distal", "middle-finger-tip",
  "ring-finger-metacarpal", "ring-finger-phalanx-proximal", "ring-finger-phalanx-intermediate", "ring-finger-phalanx-distal", "ring-finger-tip",
  "pinky-finger-metacarpal", "pinky-finger-phalanx-proximal", "pinky-finger-phalanx-intermediate", "pinky-finger-phalanx-distal", "pinky-finger-tip"];
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [8, 9], [0, 10], [10, 11], [11, 12], [12, 13], [13, 14],
  [0, 15], [15, 16], [16, 17], [17, 18], [18, 19], [0, 20], [20, 21], [21, 22], [22, 23], [23, 24], [5, 10], [10, 15], [15, 20]];
const SUIT = { s: "♠", h: "♥", d: "♦", c: "♣" }, RED = { h: 1, d: 1 };
const FACES = { J: "images/dawn-kid.jpg", Q: "images/queen-mawn.jpg", K: "images/dawn-dawnsenberg.jpg", A: "images/dawnos-face.jpg" };
const PIPS = {
  2: [[50, 14], [50, 86]], 3: [[50, 14], [50, 50], [50, 86]], 4: [[28, 14], [72, 14], [28, 86], [72, 86]],
  5: [[28, 14], [72, 14], [50, 50], [28, 86], [72, 86]], 6: [[28, 14], [72, 14], [28, 50], [72, 50], [28, 86], [72, 86]],
  7: [[28, 14], [72, 14], [50, 32], [28, 50], [72, 50], [28, 86], [72, 86]], 8: [[28, 14], [72, 14], [50, 32], [28, 50], [72, 50], [50, 68], [28, 86], [72, 86]],
  9: [[28, 14], [72, 14], [28, 38], [72, 38], [50, 50], [28, 62], [72, 62], [28, 86], [72, 86]],
  10: [[28, 14], [72, 14], [50, 26], [28, 38], [72, 38], [28, 62], [72, 62], [50, 74], [28, 86], [72, 86]],
};
// chip colors, from the smallest value up (each step is worth 10 times the one before)
const PLAYER_COLORS = ["#ff7a59", "#4fc3f7", "#ffd54f", "#81c784", "#ba68c8", "#f06292"];

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const now = () => performance.now() / 1000;

export async function supported() {
  try { return !!navigator.xr && await navigator.xr.isSessionSupported("immersive-ar"); } catch { return false; }
}

// ============================================================================
// HANDS: the hand model everyone sees, in every style from the Store and the David Store, plus accessories.
// HandKit(THREE) is also used to draw the Store's pictures of each one.
// ============================================================================
export const HAND_MODELS = ["hand-none", "hand-glove", "hand-gold", "hand-bone", "hand-robot", "hand-ghost", "hand-dawmond", "hand-galaxy", "hand-gauntlet", "hand-dawnhog", "hand-super"];
export const HAND_ACCS = ["handacc-none", "handacc-nails", "handacc-ring", "handacc-bracelet", "handacc-watch", "handacc-dawmondring", "handacc-aura", "handacc-stones", "handacc-trail", "handacc-emerald", "handacc-emeralds"];
export function HandKit(THREE) {
  const V3 = () => new THREE.Vector3(), Q4 = () => new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  // how thick each joint is (meters): wrist, then thumb, index, middle, ring, pinky (metacarpal → tip)
  const R = [0.021,
    0.0135, 0.0125, 0.0108, 0.0094,
    0.0105, 0.0098, 0.0088, 0.0079, 0.0072,
    0.0108, 0.0101, 0.0091, 0.0081, 0.0074,
    0.0102, 0.0094, 0.0084, 0.0075, 0.0069,
    0.0094, 0.0084, 0.0075, 0.0068, 0.0062];
  // the finger bones (palm bones are covered by the palm, except on the skeleton)
  const SEGS = [[1, 2], [2, 3], [3, 4], [6, 7], [7, 8], [8, 9], [11, 12], [12, 13], [13, 14], [16, 17], [17, 18], [18, 19], [21, 22], [22, 23], [23, 24]];
  const PALM_BONES = [[0, 1], [0, 5], [0, 10], [0, 15], [0, 20], [5, 6], [10, 11], [15, 16], [20, 21]];
  const TIPS = [4, 9, 14, 19, 24];
  const STONES = ["#ff4fb8", "#3aa8ff", "#ff3b30", "#ff9500", "#ffd60a"];
  // a soft environment, so metal and crystal hands have something to reflect
  let envTex = null;
  function env(renderer) {
    if (envTex || !renderer) return envTex;
    const sc = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1);
    const wall = (c, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); sc.add(m); };
    wall(0x5a5478, 0, 0, 0, 10, 10, 10); wall(0xffffff, 0, 4.9, 0, 7, .1, 7); wall(0xfff3e0, 0, 1, 4.9, 6, 4, .1); wall(0x9b8cff, -4.9, 1, 0, .1, 3, 6); wall(0xffb070, 4.9, 1, 0, .1, 3, 6);
    const pm = new THREE.PMREMGenerator(renderer); envTex = pm.fromScene(sc, 0.04).texture; pm.dispose();
    return envTex;
  }
  // a tapered tube for the bones (wide end at the knuckle), and a ball for the joints
  const segGeo = new THREE.CylinderGeometry(0.82, 1, 1, 14, 1, true); segGeo.translate(0, 0.5, 0);
  const jointGeo = new THREE.SphereGeometry(1, 16, 12);
  const facetSeg = new THREE.CylinderGeometry(0.8, 1, 1, 6, 1, true); facetSeg.translate(0, 0.5, 0);
  const facetJoint = new THREE.IcosahedronGeometry(1, 0);
  const nailGeo = new THREE.SphereGeometry(1, 12, 8);
  // ---- smooth skin: a lofted mesh (rows of rings), rebuilt every frame ----
  function Loft(N, K, mat, capStart, capEnd) {
    const C = K + 1, nv = N * C + 2, s0 = N * C, s1 = N * C + 1;
    const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const A = [], B = [];
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < K; k++) { const a = i * C + k, b = a + 1, c = a + C, d = c + 1; A.push(a, c, b, b, c, d); B.push(a, b, c, b, d, c); }
    for (let k = 0; k < K; k++) { if (capStart) { A.push(s0, k + 1, k); B.push(s0, k, k + 1); } if (capEnd) { const a = (N - 1) * C + k; A.push(s1, a, a + 1); B.push(s1, a + 1, a); } }
    for (let i = 0; i < N; i++) for (let k = 0; k <= K; k++) { uv[(i * C + k) * 2] = k / K; uv[(i * C + k) * 2 + 1] = i / (N - 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    const iA = new THREE.BufferAttribute(new Uint16Array(A), 1), iB = new THREE.BufferAttribute(new Uint16Array(B), 1); geo.setIndex(iA);
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.castShadow = true;
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), o = new THREE.Vector3();
    const pool = Array.from({ length: N }, () => Array.from({ length: K }, () => new THREE.Vector3())), info = new Array(N);
    geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
    const rad = new THREE.Vector3();
    // tubes: every row is an oval (info[i] = { ax, ay, w, d, T, z }), so the normals can be worked out directly
    function tubeNormals(nCs, nCe) {
      const n = geo.attributes.normal.array;
      for (let i = 0; i < N; i++) { const f = info[i], cz = Math.sqrt(Math.max(0, 1 - f.z * f.z));
        for (let k = 0; k <= K; k++) { const a = Math.PI * .75 - (k % K) / K * Math.PI * 2;
          rad.copy(f.ax).multiplyScalar(Math.cos(a) / f.w).addScaledVector(f.ay, Math.sin(a) / f.d).normalize().multiplyScalar(cz).addScaledVector(f.T, f.z).normalize();
          const v = (i * C + k) * 3; n[v] = rad.x; n[v + 1] = rad.y; n[v + 2] = rad.z; } }
      n[s0 * 3] = nCs.x; n[s0 * 3 + 1] = nCs.y; n[s0 * 3 + 2] = nCs.z; n[s1 * 3] = nCe.x; n[s1 * 3 + 1] = nCe.y; n[s1 * 3 + 2] = nCe.z;
      geo.attributes.normal.needsUpdate = true;
    }
    function set(rows, cs, ce, nCs, nCe) {
      rows = rows || pool;
      for (let i = 0; i < N; i++) { const r = rows[i]; for (let k = 0; k <= K; k++) { const q = r[k % K]; pos[(i * C + k) * 3] = q.x; pos[(i * C + k) * 3 + 1] = q.y; pos[(i * C + k) * 3 + 2] = q.z; } }
      if (cs) pos.set([cs.x, cs.y, cs.z], s0 * 3); if (ce) pos.set([ce.x, ce.y, ce.z], s1 * 3);
      // (left and right hands wind opposite ways: pick the winding that faces out)
      const m = Math.floor(N / 2), r = rows[m], ctr = new THREE.Vector3(); r.forEach(q => ctr.add(q)); ctr.divideScalar(K);
      e1.subVectors(rows[m + 1 < N ? m + 1 : m - 1][0], r[0]); e2.subVectors(r[1], r[0]); if (m + 1 >= N) e1.negate();
      o.crossVectors(e1, e2); const want = o.dot(e1.subVectors(r[0], ctr)) > 0 ? iA : iB;
      if (geo.index !== want) geo.setIndex(want);
      geo.attributes.position.needsUpdate = true;
      if (nCs) { tubeNormals(nCs, nCe); geo.boundingSphere = null; return; }
      geo.computeVertexNormals();
      const n = geo.attributes.normal.array;
      for (let i = 0; i < N; i++) { const a = i * C * 3, b = (i * C + K) * 3; let x = n[a] + n[b], y = n[a + 1] + n[b + 1], z = n[a + 2] + n[b + 2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; n[a] = n[b] = x; n[a + 1] = n[b + 1] = y; n[a + 2] = n[b + 2] = z; }
      geo.computeBoundingSphere();
    }
    return { mesh, geo, set, pool, info };
  }
  // a ring of K points round centre c (axes ax, ay; half sizes w, d), starting at the top on the pinky side
  function ringPts(c, ax, ay, w, d, K, out) { out = out || []; for (let k = 0; k < K; k++) { const a = Math.PI * .75 - k / K * Math.PI * 2; (out[k] || (out[k] = new THREE.Vector3())).copy(c).addScaledVector(ax, Math.cos(a) * w).addScaledVector(ay, Math.sin(a) * d); } return out; }
  const FS = 14, CAP = 4, AROWS = [0.085, 0.06, 0.038, 0.018, 0.004], BLEND = [0.34, 0.68], PROWS = [0, 0.18, 0.36, 0.54, 0.7, 0.84, 0.95, 1.02], PEND = [[1.09, .72], [1.15, .45], [1.19, .2]];
  // a starry picture for the Galaxy Hand
  let starTex = null;
  function stars() {
    if (starTex) return starTex;
    const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
    const grd = g.createLinearGradient(0, 0, 256, 256); grd.addColorStop(0, "#1a0b3d"); grd.addColorStop(.5, "#3b1c78"); grd.addColorStop(1, "#0d2a4a"); g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) { const r = Math.random(); g.fillStyle = r < .1 ? "#ff7be0" : r < .2 ? "#9cf0ff" : "#ffffff"; g.globalAlpha = .4 + Math.random() * .6; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, Math.random() * 1.4 + .3, 0, 7); g.fill(); }
    starTex = new THREE.CanvasTexture(c); starTex.colorSpace = THREE.SRGBColorSpace; starTex.wrapS = starTex.wrapT = THREE.RepeatWrapping; starTex.repeat.set(2, 2);
    return starTex;
  }
  // what each model is made of
  function look(model, tint, renderer) {
    const std = (o) => new THREE.MeshStandardMaterial({ envMap: env(renderer), ...o });
    const skin = new THREE.Color(0xf0c2a0).lerp(new THREE.Color(tint || 0xf0c2a0), 0.1);
    switch (model) {
      case "hand-glove": return { body: std({ color: 0x7a4dff, roughness: .8 }), joint: std({ color: 0x7a4dff, roughness: .8 }), nails: null, cuff: std({ color: 0xf4b13a, roughness: .35, metalness: .9 }) };
      case "hand-gold": return { body: std({ color: 0xf2c14e, roughness: .22, metalness: 1, envMapIntensity: 1.4 }), joint: std({ color: 0xf2c14e, roughness: .22, metalness: 1, envMapIntensity: 1.4 }), nails: std({ color: 0xf8d878, roughness: .12, metalness: 1, envMapIntensity: 1.6 }) };
      case "hand-bone": return { body: std({ color: 0xefe6d2, roughness: .75 }), joint: std({ color: 0xe6dcc4, roughness: .8 }), nails: null, thin: 0.55, noPalm: true, palmBones: true };
      case "hand-robot": return { body: std({ color: 0xb9c2cf, roughness: .3, metalness: .95 }), joint: std({ color: 0x23262e, roughness: .4, metalness: .8 }), nails: std({ color: 0x49d3ff, emissive: 0x49d3ff, emissiveIntensity: 2.2 }), ledNails: true };
      case "hand-ghost": { const m = std({ color: 0x9cf0ff, emissive: 0x49d3ff, emissiveIntensity: .9, transparent: true, opacity: .45, roughness: .2 }); return { body: m, joint: m, nails: null, pulse: m }; }
      case "hand-dawmond": { const m = std({ color: 0x7ff3ff, roughness: .05, metalness: .2, emissive: 0x0b6f80, emissiveIntensity: .35, flatShading: true, transparent: true, opacity: .88, envMapIntensity: 2 }); return { body: m, joint: m, nails: null, facets: true }; }
      case "hand-galaxy": { const t = stars(); const m = std({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .75, roughness: .4 }); return { body: m, joint: m, nails: std({ color: 0xff7be0, emissive: 0xff7be0, emissiveIntensity: 1.4 }), scroll: t }; }
      case "hand-dawnhog": return { body: std({ color: 0xf6f6f8, roughness: .85 }), joint: std({ color: 0xf6f6f8, roughness: .85 }), nails: null, cuff: std({ color: 0xe23a3a, roughness: .5, metalness: .1 }) };
      case "hand-super": { const m = std({ color: 0xffd84a, emissive: 0xffb52e, emissiveIntensity: .55, roughness: .3, metalness: .4, envMapIntensity: 1.3 }); return { body: m, joint: m, nails: null, pulse: m, cuff: std({ color: 0xffffff, emissive: 0xfff2b0, emissiveIntensity: .8, roughness: .3 }) }; }
      case "hand-gauntlet": return { body: std({ color: 0xe0a82e, roughness: .28, metalness: 1, envMapIntensity: 1.3 }), joint: std({ color: 0x7a1414, roughness: .35, metalness: .7 }), nails: std({ color: 0xffd56a, roughness: .2, metalness: 1 }), knuckleStones: true, cuff: std({ color: 0xb8861f, roughness: .3, metalness: 1 }) };
      default: { const sk = new THREE.MeshPhysicalMaterial({ color: skin, roughness: .52, envMap: env(renderer), envMapIntensity: .55, sheen: .5, sheenColor: new THREE.Color(0xffb59a), sheenRoughness: .55, emissive: 0x3a1208, emissiveIntensity: .18 });
        return { body: sk, joint: sk, nails: std({ color: 0xf3c4ba, roughness: .3, envMapIntensity: .5, emissive: 0x2a0e08, emissiveIntensity: .2 }) }; }
    }
  }
  function make(model, acc, { tint = null, renderer = null, accOnly = false, lod = false } = {}) {
    if (!HAND_MODELS.includes(model)) model = "hand-none";
    if (!HAND_ACCS.includes(acc)) acc = "handacc-none";
    const L = look(model, tint, renderer), g = new THREE.Group(), thin = L.thin || 1;
    // most hands are smooth skin; the robot and the skeleton keep their bones and joints
    const smooth = model !== "hand-bone" && model !== "hand-robot";
    const KR = L.facets ? 7 : lod ? 9 : 13, KP = L.facets ? 10 : lod ? 14 : 20;
    const fing = smooth ? [0, 1, 2, 3, 4].map(() => Loft(FS + CAP * 2, KR, L.body, true, true)) : [];
    const palmL = smooth ? Loft(AROWS.length + BLEND.length + PROWS.length + PEND.length, KP, L.body, true, true) : null;
    const skinMeshes = smooth ? [...fing.map(f => f.mesh), palmL.mesh] : [];
    skinMeshes.forEach(m => g.add(m));
    const tipF = [];   // each fingertip's frame, for nails
    const segs = new THREE.InstancedMesh(L.facets ? facetSeg : segGeo, L.body, SEGS.length + (L.palmBones ? PALM_BONES.length : 0));
    const joints = new THREE.InstancedMesh(L.facets ? facetJoint : jointGeo, L.joint, 25);
    [segs, joints].forEach(m => { m.frustumCulled = false; m.castShadow = true; g.add(m); });
    // the palm: a thick shape between the wrist and the knuckles, rebuilt every frame
    const palmGeo = new THREE.BufferGeometry(), PN = 8;
    palmGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PN * 2 * 3), 3));
    const idx = []; for (let i = 1; i < PN - 1; i++) { idx.push(0, i, i + 1); idx.push(PN, PN + i + 1, PN + i); }
    for (let i = 0; i < PN; i++) { const j = (i + 1) % PN; idx.push(i, j, PN + j, i, PN + j, PN + i); }
    palmGeo.setIndex(idx);
    const palm = new THREE.Mesh(palmGeo, L.body); palm.frustumCulled = false; palm.castShadow = true; palm.visible = !L.noPalm && !smooth; g.add(palm);
    if (smooth) { segs.visible = false; joints.visible = !!L.knuckleStones; }
    const nails = new THREE.InstancedMesh(nailGeo, acc === "handacc-nails" ? new THREE.MeshStandardMaterial({ color: 0x8b3dff, roughness: .15, metalness: .3, emissive: 0x3b0f99, emissiveIntensity: .3 }) : (L.nails || L.body), 5);
    nails.frustumCulled = false; nails.visible = !!(L.nails || acc === "handacc-nails"); g.add(nails);
    const arm = new THREE.Mesh(L.facets ? facetSeg : segGeo, L.body); arm.frustumCulled = false; arm.castShadow = true; arm.visible = !L.noPalm && !smooth; g.add(arm);
    const armCap = new THREE.Mesh(L.facets ? facetJoint : jointGeo, L.body); armCap.visible = arm.visible; g.add(armCap);
    const cuff = L.cuff ? new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 10, 28), L.cuff) : null; if (cuff) g.add(cuff);
    const kStones = L.knuckleStones ? new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .1, metalness: .2, emissiveIntensity: 1.2 }), 6) : null;
    if (kStones) { const cs = [...STONES, "#b06bff"]; cs.forEach((c, i) => kStones.setColorAt(i, new THREE.Color(c))); kStones.material.emissive = new THREE.Color(0x553355); kStones.frustumCulled = false; g.add(kStones); }
    // ---- accessories ----
    const A = {};
    const gold = new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: .2, metalness: 1, envMap: env(renderer), envMapIntensity: 1.4, side: THREE.DoubleSide });
    const bandGeo = new THREE.CylinderGeometry(1, 1, 0.55, 28, 1, true);   // a ring: a short band round the finger
    if (acc === "handacc-ring" || acc === "handacc-dawmondring" || acc === "handacc-emerald") { A.ring = new THREE.Mesh(bandGeo, gold); g.add(A.ring); }
    if (acc === "handacc-emerald") { A.gem = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x3dff7a, emissive: 0x18c050, emissiveIntensity: 1.1, roughness: .05, flatShading: true, envMap: env(renderer) })); g.add(A.gem); }
    if (acc === "handacc-dawmondring") { A.gem = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x9cf8ff, emissive: 0x49d3ff, emissiveIntensity: 1.1, roughness: .05, flatShading: true, envMap: env(renderer) })); g.add(A.gem); }
    if (acc === "handacc-stones" || acc === "handacc-emeralds") {
      A.rings = new THREE.InstancedMesh(bandGeo, gold, 5); A.rings.frustumCulled = false; g.add(A.rings);
      A.gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .05, flatShading: true, emissive: 0xffffff, emissiveIntensity: .6 }), 5);
      (acc === "handacc-emeralds" ? ["#3dff7a", "#4fd8ff", "#ff4f6a", "#c45cff", "#ffe14d"] : STONES).forEach((c, i) => A.gems.setColorAt(i, new THREE.Color(c))); A.gems.frustumCulled = false; g.add(A.gems);
    }
    if (acc === "handacc-watch") {
      A.band = new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 8, 30), new THREE.MeshStandardMaterial({ color: 0x3a2d63, roughness: .6 })); g.add(A.band);
      const fc = document.createElement("canvas"); fc.width = fc.height = 128; const fg = fc.getContext("2d");
      fg.fillStyle = "#0b0820"; fg.fillRect(0, 0, 128, 128); fg.fillStyle = "#f4b13a"; fg.font = "800 44px sans-serif"; fg.textAlign = "center"; fg.textBaseline = "middle"; fg.fillText("D", 64, 66);
      const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace;
      A.face = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.35, 28), [new THREE.MeshStandardMaterial({ color: 0xd9d9e3, metalness: 1, roughness: .2, envMap: env(renderer) }), new THREE.MeshBasicMaterial({ map: ft }), new THREE.MeshStandardMaterial({ color: 0xd9d9e3, metalness: 1, roughness: .2 })]);
      g.add(A.face);
    }
    if (acc === "handacc-bracelet") {
      A.beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ roughness: .35 }), 16); A.beads.frustumCulled = false;
      const bc = ["#ff4fb8", "#ffd60a", "#3aa8ff", "#2fbf6f", "#ff9500", "#a57bff", "#ffffff"]; for (let i = 0; i < 16; i++) A.beads.setColorAt(i, new THREE.Color(bc[i % bc.length])); g.add(A.beads);
    }
    // (the aura needs the skin's shape even when only the accessory shows)
    const auraFing = (!smooth && acc === "handacc-aura") ? [0, 1, 2, 3, 4].map(() => Loft(FS + CAP * 2, 12, L.body, true, true)) : null;
    const auraPalm = auraFing ? Loft(AROWS.length + BLEND.length + PROWS.length + PEND.length, 16, L.body, true, true) : null;
    if (acc === "handacc-aura") {
      const am = new THREE.MeshBasicMaterial({ color: 0xffc84a, transparent: true, opacity: .3, depthWrite: false, side: THREE.BackSide });
      am.onBeforeCompile = sh => { sh.uniforms.puff = A.puff = { value: 0.006 }; sh.vertexShader = "uniform float puff;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed += normal * puff;"); };
      const src = auraFing ? [...auraFing, auraPalm] : [...fing, palmL];
      A.aura = src.map(l => { const m = new THREE.Mesh(l.geo, am); m.frustumCulled = false; m.renderOrder = 2; g.add(m); return m; }); A.auraMat = am;
    }
    if (acc === "handacc-trail") {
      const N = 90; A.trail = { pos: new Float32Array(N * 3), life: new Float32Array(N), vel: new Float32Array(N * 3), n: 0, N };
      const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(A.trail.pos, 3)); pg.setAttribute("alpha", new THREE.BufferAttribute(A.trail.life, 1));
      const tc = document.createElement("canvas"); tc.width = tc.height = 64; const tg = tc.getContext("2d"); tg.fillStyle = "#ff9a2e"; tg.beginPath(); tg.moveTo(32, 6); tg.lineTo(58, 54); tg.lineTo(6, 54); tg.closePath(); tg.fill();
      A.points = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.011, map: new THREE.CanvasTexture(tc), transparent: true, alphaTest: .3, depthWrite: false }));
      A.points.frustumCulled = false; g.add(A.points);
    }
    const M = new THREE.Matrix4(), tmp = V3(), tq = Q4(), sc = V3();
    const place = (mesh, i, a, b, r) => {   // a tapered bone from point a to point b
      if (i == null) return;
      tmp.subVectors(b, a); const len = tmp.length(); tq.setFromUnitVectors(UP, tmp.normalize());
      M.compose(a, tq, sc.set(r, len, r)); mesh.setMatrixAt(i, M);
    };
    // fingers: [control joints], [radii]; the thumb's base is the fleshy pad at the bottom of the palm
    function skin(pts, back, F, P) {
      const dir = V3().subVectors(pts[10], pts[0]).normalize();
      const tube = (lo, ctrl, rad, w, d, K, fi) => {
        K = lo.K || K; const tp = ctrl.length - 1, end = ctrl[tp], tdir = V3().subVectors(end, ctrl[tp - 1]).normalize();
        ctrl[tp] = end.clone().addScaledVector(tdir, -rad[tp] * .95);   // (the round tip ends right at the fingertip)
        const curve = new THREE.CatmullRomCurve3(ctrl, false, "centripetal"), P = lo.pool, I = lo.info;
        let n = null, c = V3(), T = V3(), r = 0, c0, T0, r0, ay0, ax0;
        for (let s = 0; s < FS; s++) {
          const u = s / (FS - 1); curve.getPoint(u, c); curve.getTangent(u, T).normalize();
          n = n ? n.addScaledVector(T, -T.dot(n)).normalize() : back.clone().addScaledVector(T, -T.dot(back)).normalize();
          const f = u * (rad.length - 1), i0 = Math.min(rad.length - 2, Math.floor(f)), k = f - i0, sm = k * k * (3 - 2 * k);
          r = rad[i0] + (rad[i0 + 1] - rad[i0]) * sm;
          const ax = V3().crossVectors(T, n).normalize(), ay = n.clone();
          ringPts(c, ax, ay, r * w, r * d, K, P[CAP + s]); I[CAP + s] = { ax, ay, w: r * w, d: r * d, T: T.clone(), z: 0 };
          if (s === 0) { c0 = c.clone(); T0 = T.clone(); r0 = r; ax0 = ax; ay0 = ay; }
        }
        // round ends at both ends (a base that shows is a soft bump)
        const ax = V3().crossVectors(T, n).normalize(), ay = n.clone();
        for (let j = 1; j <= CAP; j++) { const a = j / (CAP + 1) * Math.PI / 2, kk = Math.cos(a), sn = Math.sin(a);
          ringPts(V3().copy(c0).addScaledVector(T0, -sn * r0 * .9), ax0, ay0, r0 * w * kk, r0 * d * kk, K, P[CAP - j]); I[CAP - j] = { ax: ax0, ay: ay0, w: r0 * w * kk, d: r0 * d * kk, T: T0, z: -sn };
          ringPts(V3().copy(c).addScaledVector(T, sn * r * .95), ax, ay, r * w * kk, r * d * kk, K, P[CAP + FS - 1 + j]); I[CAP + FS - 1 + j] = { ax, ay, w: r * w * kk, d: r * d * kk, T: T.clone(), z: sn }; }
        if (fi != null) tipF[fi] = { c: c.clone(), T: T.clone(), n: n.clone(), r, w, d };
        lo.set(null, V3().copy(c0).addScaledVector(T0, -r0 * .9), V3().copy(c).addScaledVector(T, r * .95), T0.clone().negate(), T.clone());
      };
      const th = thin * (L.facets ? 1.04 : 1);
      tube(F[0], [pts[0].clone().lerp(pts[1], .45).lerp(pts[10], .4).addScaledVector(back, -0.0095), pts[0].clone().lerp(pts[1], .8).lerp(pts[6], .08).addScaledVector(back, -0.004), pts[1].clone().lerp(pts[2], .5), pts[2].clone(), pts[3].clone(), pts[4].clone()], [0.0165, 0.0158, 0.0142, R[2] * 1.03, R[3], R[4]].map(x => x * th), 1.08, .9, F[0].K || KR, 0);
      [5, 10, 15, 20].forEach((m, i) => tube(F[i + 1], [pts[m + 1].clone().lerp(pts[m], .55).addScaledVector(back, -0.0025), pts[m + 1].clone(), pts[m + 2].clone(), pts[m + 3].clone(), pts[m + 4].clone()], [R[m + 1] * .78, R[m + 1] * .97, R[m + 2], R[m + 3], R[m + 4]].map(x => x * th), 1.06, .9, KR, i + 1));
      // the palm and forearm, as one piece
      const K = P.K || KP, rows = [];
      const ay = back.clone().addScaledVector(dir, -back.dot(dir)).normalize(); let ax = V3().crossVectors(ay, dir).normalize(); if (ax.dot(V3().subVectors(pts[6], pts[21])) < 0) ax.negate();
      const palmRow = (u) => {
        const Cs = [6, 11, 16, 21].map(kn => pts[kn - 1].clone().lerp(pts[kn], u)), mid = Cs.reduce((a, q) => a.add(q), V3()).multiplyScalar(.25);
        const spread = 1 + (1 - Math.min(1, u)) * .38; Cs.forEach(q => q.sub(mid).multiplyScalar(spread).add(mid));   // (the heel of the hand is wider than the bones)
        const ac = V3().subVectors(Cs[0], Cs[3]).normalize(), tt = (0.0118 - 0.0026 * u) * th, tb = (0.0165 - 0.005 * u) * th, eI = (0.0125 - 0.003 * u) * th, eP = (0.0165 - 0.0055 * u) * th;
        const ctrl = [Cs[3].clone().addScaledVector(back, tt * .95), Cs[2].clone().addScaledVector(back, tt * 1.06), Cs[1].clone().addScaledVector(back, tt * 1.08), Cs[0].clone().addScaledVector(back, tt),
          Cs[0].clone().addScaledVector(ac, eI), Cs[0].clone().addScaledVector(back, -tb * .9), Cs[1].clone().addScaledVector(back, -tb), Cs[2].clone().addScaledVector(back, -tb), Cs[3].clone().addScaledVector(back, -tb * 1.04), Cs[3].clone().addScaledVector(ac, -eP)];
        const cv = new THREE.CatmullRomCurve3(ctrl, true, "centripetal"), out = []; for (let k = 0; k < K; k++) out.push(cv.getPoint(k / K)); return out;
      };
      // (the wrist's rings follow the palm's first row point for point, so the join doesn't twist)
      const p0 = palmRow(0), c0 = p0.reduce((a, q) => a.add(q), V3()).multiplyScalar(1 / K);
      const ang = p0.map(q => { const v = V3().subVectors(q, c0); return Math.atan2(v.dot(ay) / 0.016, v.dot(ax) / 0.035); });
      const ell = (d) => { const c = pts[0].clone().addScaledVector(dir, -d).addScaledVector(ay, -0.002), w = (0.0265 + d * 0.06) * th, h = (0.0185 + d * 0.05) * th;
        return ang.map(a => c.clone().addScaledVector(ax, Math.cos(a) * w).addScaledVector(ay, Math.sin(a) * h)); };
      AROWS.forEach(d => rows.push(ell(d)));
      const w0 = ell(0);
      BLEND.forEach(k => rows.push(w0.map((q, i) => q.clone().lerp(p0[i], k))));
      PROWS.forEach(u => rows.push(u === 0 ? p0 : palmRow(u)));
      // (past the knuckles the palm thins into the webbing between the fingers)
      PEND.forEach(([u, k]) => { const r = palmRow(u), m = r.reduce((a, q) => a.add(q), V3()).multiplyScalar(1 / K), acr = V3().subVectors(r[3 * K / 10 | 0], r[(8 * K) / 10 | 0]).normalize();
        rows.push(r.map(q => { const v = q.sub(m), a = v.dot(acr), b = v.dot(back); return m.clone().addScaledVector(acr, a * (.82 + .18 * k)).addScaledVector(back, b * k).addScaledVector(V3().crossVectors(acr, back).normalize(), 0); })); });
      const last = rows[rows.length - 1], ce = last.reduce((a, q) => a.add(q), V3()).multiplyScalar(1 / K);
      P.set(rows, pts[0].clone().addScaledVector(dir, -AROWS[0] - 0.004), ce);
    }
    fing.forEach(f => f.K = KR); if (palmL) palmL.K = KP; auraFing?.forEach(f => f.K = 12); if (auraPalm) auraPalm.K = 16;
    let t0 = performance.now() / 1000, lastTips = null, lastPts = null;
    // pts: the 25 joint positions (in this group's space)
    function update(pts) {
      const t = performance.now() / 1000;
      SEGS.forEach(([a, b], i) => place(segs, i, pts[a], pts[b], R[a] * thin));
      if (L.palmBones) PALM_BONES.forEach(([a, b], i) => place(segs, SEGS.length + i, pts[a], pts[b], R[b] * thin * 0.8));
      segs.instanceMatrix.needsUpdate = true;
      // the joints (the wrist and the knuckle bones inside the palm are hidden, except on the skeleton)
      const hidden = j => smooth ? !(j % 5 === 2 || j % 5 === 3) || j < 2 : !L.palmBones && (j === 0 || j === 5 || j === 10 || j === 15 || j === 20);
      for (let j = 0; j < 25; j++) { const r = hidden(j) ? 0 : (j === 0 ? 0.012 : R[j]) * thin * (L.facets ? 1.12 : smooth ? 1.1 : 1); M.compose(pts[j], tq.identity(), sc.set(r, r, r)); joints.setMatrixAt(j, M); }
      joints.instanceMatrix.needsUpdate = true;
      // which way the back of the hand faces
      const across = V3().subVectors(pts[20], pts[5]), along = V3().subVectors(pts[10], pts[0]), back = V3().crossVectors(across, along).normalize();
      const flip = V3().subVectors(pts[4], pts[0]).dot(across) > 0 ? 1 : -1;   // (left and right hands are mirrored)
      back.multiplyScalar(flip);
      // (the skin is only rebuilt when the hand has moved, so still hands cost nothing)
      if ((smooth || auraFing) && (!lastPts || pts.some((q, i) => q.distanceToSquared(lastPts[i]) > 3.6e-7))) { skin(pts, back, smooth ? fing : auraFing, smooth ? palmL : auraPalm); lastPts = pts.map(q => q.clone()); }
      // the forearm, back from the wrist
      { const dir = V3().subVectors(pts[10], pts[0]).normalize(), elbow = pts[0].clone().addScaledVector(dir, -0.075).addScaledVector(back, -0.003);
        place(arm, null, elbow, pts[0].clone().addScaledVector(dir, 0.006), 0); arm.position.copy(elbow); arm.quaternion.setFromUnitVectors(UP, V3().subVectors(pts[0], elbow).normalize()); arm.scale.set(0.022, elbow.distanceTo(pts[0]) + 0.006, 0.022);
        armCap.position.copy(elbow); armCap.scale.setScalar(0.0215); }
      if (!L.noPalm) {
        // the outline: wrist (both sides), thumb base, then each knuckle round to the pinky side
        const wl = pts[0].clone().addScaledVector(across.clone().normalize(), -0.018), wr = pts[0].clone().addScaledVector(across.clone().normalize(), 0.016);
        const ring = [wl, pts[1].clone().lerp(pts[2], .35), pts[6], pts[11].clone().lerp(pts[6], .02), pts[16], pts[21], pts[20].clone().lerp(pts[21], .4), wr];
        const pa = palmGeo.attributes.position, th = 0.0105;
        ring.forEach((p, i) => { const k = i === 0 || i === 7 ? .8 : i === 1 ? .7 : 1;
          pa.setXYZ(i, p.x + back.x * th * k, p.y + back.y * th * k, p.z + back.z * th * k);
          pa.setXYZ(PN + i, p.x - back.x * th * k * .9, p.y - back.y * th * k * .9, p.z - back.z * th * k * .9); });
        pa.needsUpdate = true; palmGeo.computeVertexNormals(); palmGeo.computeBoundingSphere();
      }
      if (nails.visible && tipF.length) tipF.forEach((f, i) => {
        const b = V3().crossVectors(f.T, f.n).normalize(), p = f.c.clone().addScaledVector(f.n, f.r * f.d * .8).addScaledVector(f.T, f.r * .15);
        M.compose(p, Q4().setFromRotationMatrix(new THREE.Matrix4().makeBasis(b, f.T, f.n)), sc.set(f.r * f.w * .74, f.r * 1.08, f.r * .26)); nails.setMatrixAt(i, M);
      });
      else if (nails.visible) TIPS.forEach((tp, i) => {
        const dir = V3().subVectors(pts[tp], pts[tp - 1]).normalize(), p = pts[tp].clone().addScaledVector(back, R[tp] * .86).addScaledVector(dir, -0.0045);
        const q = Q4().setFromUnitVectors(UP, dir); M.compose(p, q, sc.set(R[tp] * .78, R[tp] * 1.05, R[tp] * .3).applyQuaternion(Q4())); // (flat, along the finger)
        const basis = new THREE.Matrix4().makeBasis(V3().crossVectors(dir, back).normalize(), dir, back);
        M.compose(p, Q4().setFromRotationMatrix(basis), sc.set(R[tp] * .78, R[tp] * 1.15, R[tp] * .32)); nails.setMatrixAt(i, M);
      });
      if (nails.visible) nails.instanceMatrix.needsUpdate = true;
      const wristAt = (d) => { const dir = V3().subVectors(pts[10], pts[0]).normalize(), ay = back.clone().addScaledVector(dir, -back.dot(dir)).normalize(), ax = V3().crossVectors(ay, dir).normalize();
        if (ax.dot(V3().subVectors(pts[6], pts[21])) < 0) ax.negate();
        return { c: pts[0].clone().addScaledVector(dir, -d), dir, ax, ay, w: 0.0265 + d * 0.06, h: 0.0185 + d * 0.05, q: Q4().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3().crossVectors(ay, dir), ay, dir)) }; };
      if (cuff) { const W = wristAt(0.03); cuff.position.copy(W.c); cuff.quaternion.copy(W.q); cuff.scale.set(W.w / 0.03 * 1.12, W.h / 0.03 * 1.18, 1); }
      if (kStones) [2, 6, 11, 16, 21].forEach((j, i) => { M.compose(pts[j].clone().addScaledVector(back, R[j] * .95), tq.identity(), sc.setScalar(0.0055)); kStones.setMatrixAt(i, M); });
      if (kStones) { const c = V3().addVectors(pts[0], pts[10]).multiplyScalar(.5).addScaledVector(back, 0.013); M.compose(c, tq.identity(), sc.setScalar(0.009)); kStones.setMatrixAt(5, M); kStones.instanceMatrix.needsUpdate = true; }
      if (L.pulse) L.pulse.emissiveIntensity = .7 + Math.sin(t * 3) * .35;
      if (L.scroll) L.scroll.offset.set((t * .02) % 1, (t * .013) % 1);
      // accessories
      const fingerRing = (mesh, i, a, b, k, r) => { const dir = V3().subVectors(pts[b], pts[a]).normalize(); M.compose(pts[a].clone().lerp(pts[b], k), Q4().setFromUnitVectors(UP, dir), sc.setScalar(r)); if (i == null) M.decompose(mesh.position, mesh.quaternion, mesh.scale); else mesh.setMatrixAt(i, M); return dir; };
      if (A.ring) fingerRing(A.ring, null, 16, 17, .4, R[16] * 1.14);
      if (A.gem) { const p = pts[16].clone().lerp(pts[17], .4).addScaledVector(back, R[16] * 1.5); A.gem.position.copy(p); A.gem.scale.setScalar(0.0058 + Math.sin(t * 4) * .0004); A.gem.rotation.y = t * 1.5; }
      if (A.rings) { [[2, 3], [6, 7], [11, 12], [16, 17], [21, 22]].forEach(([a, b], i) => { fingerRing(A.rings, i, a, b, .4, R[a] * (a < 5 ? 1.17 : 1.13)); M.compose(pts[a].clone().lerp(pts[b], .4).addScaledVector(back, R[a] * 1.35), tq.identity(), sc.setScalar(0.0045)); A.gems.setMatrixAt(i, M); }); A.rings.instanceMatrix.needsUpdate = A.gems.instanceMatrix.needsUpdate = true; A.gems.material.emissiveIntensity = .5 + Math.sin(t * 2.5) * .25; }
      if (A.band) { const W = wristAt(0.032); A.band.position.copy(W.c); A.band.quaternion.copy(W.q); A.band.scale.set(W.w * 1.07, W.h * 1.1, 0.06);
        A.face.position.copy(W.c).addScaledVector(W.ay, W.h * 1.1 + 0.003); A.face.quaternion.setFromUnitVectors(UP, W.ay); A.face.scale.set(0.012, 0.014, 0.012); }
      if (A.beads) { const W = wristAt(0.022);
        for (let i = 0; i < 16; i++) { const an = i / 16 * Math.PI * 2; M.compose(W.c.clone().addScaledVector(W.ax, Math.cos(an) * (W.w + 0.004)).addScaledVector(W.ay, Math.sin(an) * (W.h + 0.004)), tq.identity(), sc.setScalar(0.0046)); A.beads.setMatrixAt(i, M); } A.beads.instanceMatrix.needsUpdate = true; }
      if (A.aura) { A.auraMat.opacity = .28 + Math.sin(t * 2.2) * .07; if (A.puff) A.puff.value = 0.0055 + Math.sin(t * 2.2) * .0012; }
      if (A.trail) {   // David Dust falling from your fingertips as you move
        const tr = A.trail, dt = Math.min(.05, t - t0);
        TIPS.forEach((tp, i) => { const moved = lastTips ? lastTips[i].distanceTo(pts[tp]) : 0; if (moved > 0.0015 || Math.random() < (lastTips ? .08 : 1)) { const n = tr.n++ % tr.N; tr.pos.set([pts[tp].x + (Math.random() - .5) * .02, pts[tp].y - .008 - Math.random() * .02, pts[tp].z + (Math.random() - .5) * .02], n * 3); tr.vel.set([(Math.random() - .5) * .02, -.02 - Math.random() * .03, (Math.random() - .5) * .02], n * 3); tr.life[n] = 1; } });
        for (let n = 0; n < tr.N; n++) { if (tr.life[n] <= 0) { tr.pos[n * 3 + 1] = -99; continue; } tr.life[n] -= dt * 1.4; for (let k = 0; k < 3; k++) tr.pos[n * 3 + k] += tr.vel[n * 3 + k] * dt; }
        A.points.geometry.attributes.position.needsUpdate = true; lastTips = TIPS.map(tp => pts[tp].clone());
      }
      t0 = t;
    }
    // (on your own hand, with no model on: only the accessory shows, on your real hand)
    if (accOnly) { segs.visible = joints.visible = false; palm.visible = false; skinMeshes.forEach(m => m.visible = false); arm.visible = armCap.visible = false; if (acc !== "handacc-nails") nails.visible = false; if (cuff) cuff.visible = false; }
    function dispose() { [...fing, ...(auraFing || [])].forEach(f => f.geo.dispose()); palmL?.geo.dispose(); auraPalm?.geo.dispose(); g.traverse(o => { if (o.geometry && o.geometry !== segGeo && o.geometry !== jointGeo && o.geometry !== facetSeg && o.geometry !== facetJoint && o.geometry !== nailGeo) o.geometry.dispose(); }); }
    return { group: g, update, dispose, model, acc };
  }
  return { make, R };
}

// ============================================================================
export async function start(ctx) {
  // ctx: { tableId, call(path, body), fmt, say, sfx, dust, take, give, onEnd, leave, myDawn (your equipped Dawn's picture) }
  // ctx.view: an element on the page. Then there's no headset: the table is drawn in that box, for players on a computer
  // at a mixed table to watch the AR players (you look around by dragging; you play with the normal poker buttons)
  const VIEW = ctx.view || null;
  const VOICE = ctx.voice || null;   // voice chat at the table (poker-voice.js), shared with the normal poker screen
  const BJ = ctx.game === "blackjack", DEALER = 3;   // Dawn Jack: blackjack against the dealer, who sits at seat 3
  const fmt = n => String(ctx.fmt(n)).replace(/\.00(?=\D|$)/, "");
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: !VIEW });
  const boxSize = () => VIEW ? [Math.max(200, VIEW.clientWidth), Math.max(150, VIEW.clientHeight)] : [innerWidth, innerHeight];
  renderer.setPixelRatio(VIEW ? Math.min(devicePixelRatio || 1, 1.5) : 1);
  renderer.setSize(...boxSize());
  renderer.setClearColor(0x000000, 0);
  renderer.xr.enabled = !VIEW;
  if (!VIEW) renderer.xr.setReferenceSpaceType("local-floor");
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.className = VIEW ? "arview" : "arcanvas";
  (VIEW || document.body).append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(VIEW ? 50 : 70, boxSize()[0] / boxSize()[1], 0.01, 30);
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x3a2a40, 1.25));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.002;
  Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2, near: 0.1, far: 4 });
  scene.add(sun, sun.target);

  // ---------- the session (none when watching on a computer) ----------
  const session = VIEW ? null : await navigator.xr.requestSession("immersive-ar", {
    requiredFeatures: ["local-floor"],
    optionalFeatures: ["hand-tracking", "hit-test"],
  });
  if (session) await renderer.xr.setSession(session);
  let refSpace = session ? renderer.xr.getReferenceSpace() : null;
  let hitSource = null;
  if (session) try { const viewer = await session.requestReferenceSpace("viewer"); hitSource = await session.requestHitTestSource?.({ space: viewer }); } catch { hitSource = null; }
  // watching on a computer: a dark room with a floor, and the box keeps its size
  let resizer = null;
  if (VIEW) {
    scene.background = new THREE.Color(0x150f26);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x241a3d, roughness: 1 }));
    floor.receiveShadow = true; scene.add(floor);
    resizer = new ResizeObserver(() => { const [w, h] = boxSize(); renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); });
    resizer.observe(VIEW);
  }

  // ============================================================================
  // TEXT AND PICTURES (drawn on canvases)
  // ============================================================================
  // (canvases are power-of-two sized, so every GPU can make clean mipmaps; drawing still uses the logical w × h)
  const pot = n => 2 ** Math.ceil(Math.log2(Math.max(2, n)));
  function canvasTex(w, h, draw) {
    w = Math.ceil(w); h = Math.ceil(h);
    const c = document.createElement("canvas"); c.width = Math.min(2048, pot(w)); c.height = Math.min(2048, pot(h));
    const g = c.getContext("2d"); g.setTransform(c.width / w, 0, 0, c.height / h, 0, 0); draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    t.userData = { canvas: c, g, w, h };
    return t;
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const FONT = '"Inter", "Segoe UI", system-ui, sans-serif';
  // a flat label in the room; billboard ones turn to face you
  function label(text, { size = 0.05, color = "#fff", bg = "rgba(14,10,24,.82)", bold = 700, billboard = true, pad = 0.35, maxW = 1400 } = {}) {
    const fs = 96;
    const meas = document.createElement("canvas").getContext("2d"); meas.font = `${bold} ${fs}px ${FONT}`;
    const lines = String(text).split("\n");
    const w = Math.min(maxW, Math.ceil(Math.max(...lines.map(l => meas.measureText(l).width)) + fs * pad * 2)), hgt = Math.ceil(fs * (1.25 * lines.length + pad * 1.2));
    const tex = canvasTex(w, hgt, (g) => {
      if (bg) { g.fillStyle = bg; rr(g, 0, 0, w, hgt, Math.min(hgt / 2, 60)); g.fill(); }
      g.font = `${bold} ${fs}px ${FONT}`; g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle";
      lines.forEach((l, i) => g.fillText(l, w / 2, hgt / 2 + (i - (lines.length - 1) / 2) * fs * 1.25, w - fs * pad));
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size * w / hgt * lines.length, size * lines.length), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    m.renderOrder = 10; m.userData.billboard = billboard; m.userData.text = text;
    return m;
  }
  function setLabel(m, text, opts) {
    const key = text + "|" + (opts?.bg ?? "") + "|" + (opts?.size ?? "") + "|" + (opts?.color ?? "");
    if (m.userData.key === key) return m;
    m.userData.key = key;
    const n = label(text, opts); m.geometry.dispose(); m.material.map.dispose();
    m.geometry = n.geometry; m.material.map = n.material.map; m.material.needsUpdate = true; m.userData.text = text;
    return m;
  }
  const billboards = () => scene.traverse(o => { if (o.userData.billboard && o.visible) { o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(camera.getWorldQuaternion(Q()))); } });

  // ============================================================================
  // THE TABLE
  // ============================================================================
  const table = new THREE.Group(); table.visible = false; scene.add(table);
  const seatAngle = i => i * Math.PI * 2 / SEATS;
  const rimPoint = (phi, inset = 0) => { const n = new THREE.Vector2(Math.sin(phi) / A, Math.cos(phi) / B).normalize(); return new THREE.Vector3(A * Math.sin(phi) - n.x * inset, 0, B * Math.cos(phi) - n.y * inset); };
  const seatFrames = [];
  for (let i = 0; i < SEATS; i++) {
    const f = new THREE.Group(), phi = seatAngle(i), p = rimPoint(phi), n = new THREE.Vector2(Math.sin(phi) / A, Math.cos(phi) / B).normalize();
    f.position.copy(p); f.rotation.y = Math.atan2(n.x, n.y);
    table.add(f); seatFrames.push(f);
  }
  // spots in a seat (seat frame: +z toward the player, the player looks toward -z)
  const SPOT = { cards: new THREE.Vector3(0, 0, -0.17), chips: new THREE.Vector3(-0.03, 0, -0.075), bet: new THREE.Vector3(0, 0, -0.31), pamphlet: new THREE.Vector3(0.17, 0, -0.095), guides: new THREE.Vector3(0.21, 0, -0.05), button: new THREE.Vector3(-0.17, 0, -0.25) };
  const seatSpot = (i, key, out = V()) => out.copy(SPOT[key]).applyMatrix4(seatFrames[i].matrix);
  // a spot in the wooden racetrack (between the felt and the padded rail), "along" meters round it from a seat (+: to the player's right)
  const TRACK_IN = 0.0375, SLOT_ALONG = 0.52, GUIDE_ALONG = 0.22, CUP_ALONG = -0.26;
  function trackPose(i, along) {
    let phi = seatAngle(i), prev = rimPoint(phi, TRACK_IN), d = 0; const step = 0.002 * Math.sign(along || 1);
    while (d < Math.abs(along)) { phi += step; const q = rimPoint(phi, TRACK_IN); d += q.distanceTo(prev); prev = q; }
    const n = new THREE.Vector2(Math.sin(phi) / A, Math.cos(phi) / B).normalize();
    return { p: prev, yaw: Math.atan2(n.x, n.y) };
  }
  table.updateMatrixWorld(true); seatFrames.forEach(f => f.updateMatrix());

  // the felt, with the seat lines and the Dawn Poker mark printed on it
  // (the felt is the host's: see dressAll)
  const TLk = ctx.tableLooks || null;
  let feltId = "felt-classic";
  const lineRgba = al => { const hx = TLk ? TLk.lineColor(feltId) : "#ffe6a0"; return `rgba(${parseInt(hx.slice(1, 3), 16)},${parseInt(hx.slice(3, 5), 16)},${parseInt(hx.slice(5, 7), 16)},${al})`; };
  const drawFelt = (g, w, h) => {
    const sx = w / (2 * A), sz = h / (2 * B), X = x => (x + A) * sx, Z = z => (z + B) * sz;
    if (TLk) TLk.paintFelt(g, w, h, feltId);
    else { const grd = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * .62); grd.addColorStop(0, "#1d7a5a"); grd.addColorStop(.7, "#0f5a42"); grd.addColorStop(1, "#093b2c"); g.fillStyle = grd; g.fillRect(0, 0, w, h); }
    const img = g.getImageData(0, 0, w, h), d = img.data;          // the weave of the cloth
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(img, 0, 0);
    g.strokeStyle = lineRgba(.55); g.lineWidth = 5;
    g.beginPath(); g.ellipse(w / 2, h / 2, (A - .08) * sx, (B - .08) * sz, 0, 0, Math.PI * 2); g.stroke();
    if (BJ) {   // Dawn Jack: a betting circle at each player's seat, the dealer's spot, and the rules
      for (let i = 0; i < SEATS; i++) {
        if (i === DEALER) continue;
        const c = V().copy(SPOT.bet).applyMatrix4(seatFrames[i].matrix);
        g.lineWidth = 5; g.strokeStyle = lineRgba(.55); g.beginPath(); g.arc(X(c.x), Z(c.z), 0.07 * sx, 0, Math.PI * 2); g.stroke();
        g.lineWidth = 3; g.strokeStyle = lineRgba(.22); g.beginPath(); g.arc(X(c.x), Z(c.z), 0.058 * sx, 0, Math.PI * 2); g.stroke();
      }
      const dc = V().copy(SPOT.cards).applyMatrix4(seatFrames[DEALER].matrix);
      g.lineWidth = 4; g.strokeStyle = lineRgba(.35); rr(g, X(dc.x - 0.13), Z(dc.z - 0.065), 0.26 * sx, 0.13 * sz, 18); g.stroke();
      g.fillStyle = lineRgba(.16); g.font = `900 ${0.07 * sz}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("DAWN JACK", w / 2, Z(0.02)); g.font = `700 ${0.026 * sz}px ${FONT}`;
      g.fillText("BLACKJACK PAYS 3 TO 2", w / 2, Z(0.085)); g.fillText("DEALER STANDS ON ALL 17s", w / 2, Z(0.125));
      g.font = `800 ${0.022 * sz}px ${FONT}`; g.fillText("DEALER", X(dc.x), Z(dc.z - 0.09));
      return;
    }
    g.setLineDash([22, 16]); g.lineWidth = 4; g.strokeStyle = lineRgba(.5);
    for (let i = 0; i < SEATS; i++) {   // each seat's betting line
      const c = V().copy(SPOT.bet).add(new THREE.Vector3(0, 0, 0.06)).applyMatrix4(seatFrames[i].matrix), yaw = seatFrames[i].rotation.y;
      g.save(); g.translate(X(c.x), Z(c.z)); g.rotate(-yaw); g.beginPath(); g.arc(0, 0, 0.13 * sx, Math.PI * 1.18, Math.PI * 1.82); g.stroke(); g.restore();
    }
    g.setLineDash([]); g.strokeStyle = lineRgba(.35); g.lineWidth = 4;
    rr(g, X(-0.2), Z(-0.06), 0.4 * sx, 0.12 * sz, 18); g.stroke();       // the board
    g.fillStyle = lineRgba(.16); g.font = `900 ${0.07 * sz}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("DAWN POKER", w / 2, Z(0.155)); g.font = `700 ${0.028 * sz}px ${FONT}`; g.fillText("NO-LIMIT TEXAS HOLD'EM · DAVID DUST", w / 2, Z(0.21));
    g.beginPath(); g.arc(X(0), Z(-0.17), 0.1 * sx, 0, Math.PI * 2); g.strokeStyle = lineRgba(.25); g.setLineDash([10, 12]); g.stroke(); g.setLineDash([]);   // where folded cards go
    g.fillText("MUCK", X(0), Z(-0.17));
  };
  const feltTex = canvasTex(2048, Math.round(2048 * B / A), drawFelt);
  const feltShape = new THREE.Shape(); feltShape.absellipse(0, 0, A, B, 0, Math.PI * 2);
  const feltGeo = new THREE.ShapeGeometry(feltShape, 96); feltGeo.rotateX(-Math.PI / 2);
  { const uv = feltGeo.attributes.uv, pos = feltGeo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + A) / (2 * A), 1 - (pos.getZ(i) + B) / (2 * B)); }
  const felt = new THREE.Mesh(feltGeo, new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.95, metalness: 0 }));
  felt.receiveShadow = true; table.add(felt);
  const ellipseCurve = new THREE.CatmullRomCurve3(Array.from({ length: 96 }, (_, i) => { const t = i / 96 * Math.PI * 2; return new THREE.Vector3((A + RAIL_R * .55) * Math.sin(t), RAIL_R * .55, (B + RAIL_R * .55) * Math.cos(t)); }), true);
  const rail = new THREE.Mesh(new THREE.TubeGeometry(ellipseCurve, 192, RAIL_R, 20, true), new THREE.MeshStandardMaterial({ color: 0x241612, roughness: 0.55, metalness: 0.05 }));
  rail.castShadow = rail.receiveShadow = true; table.add(rail);
  const woodCurve = new THREE.CatmullRomCurve3(Array.from({ length: 96 }, (_, i) => { const t = i / 96 * Math.PI * 2; return new THREE.Vector3((A - 0.012) * Math.sin(t), 0.004, (B - 0.012) * Math.cos(t)); }), true);
  table.add(new THREE.Mesh(new THREE.TubeGeometry(woodCurve, 192, 0.012, 10, true), new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.4 })));
  // like a real casino table: a polished wooden racetrack inside the padded rail (your Dawn Brew holder, the guide slot and the
  // table screen's slot are cut into it), and stitching along the top of the rail
  { const ring = new THREE.Shape(); ring.absellipse(0, 0, A, B, 0, Math.PI * 2);
    const hole = new THREE.Path(); hole.absellipse(0, 0, A - 0.075, B - 0.075, 0, Math.PI * 2, true); ring.holes.push(hole);
    const rg = new THREE.ShapeGeometry(ring, 128); rg.rotateX(-Math.PI / 2);
    const track = new THREE.Mesh(rg, new THREE.MeshPhysicalMaterial({ color: 0x6b3d1c, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 }));
    track.position.y = 0.0016; track.receiveShadow = true; table.add(track);
    const inner = new THREE.CatmullRomCurve3(Array.from({ length: 128 }, (_, i) => { const t = i / 128 * Math.PI * 2; return new THREE.Vector3((A - 0.075) * Math.sin(t), 0.002, (B - 0.075) * Math.cos(t)); }), true);
    table.add(new THREE.Mesh(new THREE.TubeGeometry(inner, 256, 0.0035, 8, true), new THREE.MeshStandardMaterial({ color: 0xc9a15a, roughness: 0.3, metalness: 0.8 })));
    const stitch = new THREE.CatmullRomCurve3(Array.from({ length: 128 }, (_, i) => { const t = i / 128 * Math.PI * 2; return new THREE.Vector3((A + RAIL_R * .55) * Math.sin(t), RAIL_R * 1.5, (B + RAIL_R * .55) * Math.cos(t)); }), true);
    table.add(new THREE.Mesh(new THREE.TubeGeometry(stitch, 384, 0.0012, 4, true), new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.8 })));
  }
  const base = new THREE.Group(); table.add(base);   // legs: only when the table stands on the floor
  { const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.07, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x1a100c, roughness: .7, side: THREE.DoubleSide })); skirt.scale.set(A + .02, 1, B + .02); skirt.position.y = -0.04; base.add(skirt);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, FLOOR_H - 0.1, 24), new THREE.MeshStandardMaterial({ color: 0x1a100c, roughness: .6 })); ped.position.y = -(FLOOR_H) / 2 - 0.03; ped.castShadow = true; base.add(ped);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.04, 40), new THREE.MeshStandardMaterial({ color: 0x120a08, roughness: .6 })); foot.scale.z = 0.6; foot.position.y = -FLOOR_H + 0.02; base.add(foot); }
  const deckSpot = BJ ? new THREE.Vector3(0.2, 0, -0.33) : new THREE.Vector3(0.62, 0, -0.07);   // (by David, the dealer)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(CARD_W, 0.018, CARD_H), null); deck.position.copy(deckSpot).setY(0.009); deck.rotation.y = 0.3; deck.castShadow = true; table.add(deck);
  const potLabel = label("", { size: 0.034 }); potLabel.position.set(0, 0.1, -0.08); table.add(potLabel);
  const dealerBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 32), [new THREE.MeshStandardMaterial({ color: 0xeeeeee }), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#111"; g.font = `900 52px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("D", 64, 66); }) }), new THREE.MeshStandardMaterial({ color: 0xeeeeee })]);
  dealerBtn.castShadow = true; dealerBtn.position.y = 0.004; table.add(dealerBtn);

  // ============================================================================
  // CARDS
  // ============================================================================
  const imgCache = {};
  const loadImg = src => imgCache[src] || (imgCache[src] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));
  // the same cards as normal Dawn Poker (poker.js / style.css .pcard): cream faces, Georgia corners, Dawn face cards, and the purple and gold back
  const K = 256 / 60;   // (the 2D card is 60 × 84 px)
  function pmark(g, x, y, size, ring1, ring2) {   // the Dawn Poker mark: a rounded orange and gold square with two rings
    const r = size * 5 / 18;
    g.fillStyle = ring2; rr(g, x - size / 2 - 3 * K, y - size / 2 - 3 * K, size + 6 * K, size + 6 * K, r + 3 * K); g.fill();
    g.fillStyle = ring1; rr(g, x - size / 2 - 2 * K, y - size / 2 - 2 * K, size + 4 * K, size + 4 * K, r + 2 * K); g.fill();
    const grd = g.createLinearGradient(x - size / 2, y - size / 2, x + size / 2, y + size / 2); grd.addColorStop(0, "#e8590c"); grd.addColorStop(.5, "#f2b100"); grd.addColorStop(1, "#e8590c");
    g.fillStyle = grd; rr(g, x - size / 2, y - size / 2, size, size, r); g.fill();
  }
  // CARD DECKS: every player's cards are drawn in their own deck (tablelooks.js); the board, the dealer's and the shoe in the host's
  const CLASSIC = { back: { bg: "#2a1450", alt: "#3a1d6e", trim: "#f2b100", pattern: "stripes" }, face: { paper: ["#fffdf8", "#f2ece0"], black: "#1c1530", red: "#c3122e" } };
  const deckOf = id => (TLk && id ? TLk.deck(id) : null) || CLASSIC;
  const backTexCache = {};
  const backTexFor = id => backTexCache[id || "deck-classic"] || (backTexCache[id || "deck-classic"] = canvasTex(256, 358, (g, w, h) => {
    const b = deckOf(id).back;
    g.fillStyle = b.bg; rr(g, 0, 0, w, h, 7 * K); g.fill();
    g.save(); rr(g, 4 * K, 4 * K, w - 8 * K, h - 8 * K, 5 * K); g.clip();
    if (TLk) TLk.paintBack(g, 0, 0, w, h, b, K);
    else { g.fillStyle = b.bg; g.fillRect(0, 0, w, h); g.strokeStyle = b.alt; for (let x = -h; x < w + h; x += 8 * K * Math.SQRT2) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.lineWidth = 4 * K; g.stroke(); } }
    g.restore();
    g.strokeStyle = b.trim; g.lineWidth = 2 * K; rr(g, 5 * K, 5 * K, w - 10 * K, h - 10 * K, 5 * K); g.stroke();
    pmark(g, w / 2, h / 2 - 7 * K, 18 * K, b.bg, b.trim);
    g.fillStyle = b.trim; g.font = `900 ${9 * K}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
    const word = "DAWN", sp = 2 * K; let tw = [...word].reduce((a, ch) => a + g.measureText(ch).width + sp, -sp), x = w / 2 - tw / 2;
    for (const ch of word) { const cw = g.measureText(ch).width; g.fillText(ch, x + cw / 2, h / 2 + 13 * K); x += cw + sp; }
  }));
  const backTex = backTexFor("deck-classic");
  const faceTexCache = {};
  function faceTex(code, did = "deck-classic") {
    const ck = code + "|" + did;
    if (faceTexCache[ck]) return faceTexCache[ck];
    const F = deckOf(did).face, r = code[0], s2 = code[1], col = RED[s2] ? F.red : F.black, rank = r === "T" ? "10" : r;
    const draw = (g, w, h, img) => {
      g.clearRect(0, 0, w, h);
      const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, F.paper[0]); bg.addColorStop(1, F.paper[1]);
      g.fillStyle = bg; rr(g, 0, 0, w, h, 7 * K); g.fill();
      const corner = () => {   // .pcorner: rank (Georgia, 15px, 900) over the suit (13px), 4px in from the corner
        g.fillStyle = col; g.textAlign = "center"; g.textBaseline = "top";
        g.font = `900 ${15 * K}px Georgia, "Times New Roman", serif`; g.fillText(rank, 4 * K + 5.5 * K, 3 * K);
        g.font = `${13 * K}px ${FONT}`; g.fillText(SUIT[s2], 4 * K + 5.5 * K, 3 * K + 14.5 * K);
      };
      corner(); g.save(); g.translate(w, h); g.rotate(Math.PI); corner(); g.restore();
      if (FACES[r]) {   // .pface: the Dawn picture, inset 15% (the ace: an oval, inset 22% 14%)
        const ace = r === "A", ix = (ace ? .14 : .15) * w, iy = (ace ? .22 : .15) * h, pw = w - ix * 2, ph = h - iy * 2;
        g.save();
        if (ace) { g.beginPath(); g.ellipse(w / 2, h / 2, pw / 2, ph / 2, 0, 0, Math.PI * 2); } else rr(g, ix, iy, pw, ph, 4 * K);
        g.clip();
        if (img) { const k = Math.max(pw / img.width, ph / img.height); g.drawImage(img, w / 2 - img.width * k / 2, h / 2 - img.height * k / 2, img.width * k, img.height * k); } else { g.fillStyle = "#e6dfd2"; g.fillRect(0, 0, w, h); }
        g.restore();
        g.strokeStyle = col; g.lineWidth = 2 * K;
        if (ace) { g.beginPath(); g.ellipse(w / 2, h / 2, pw / 2 - K, ph / 2 - K, 0, 0, Math.PI * 2); g.stroke(); } else { rr(g, ix + K, iy + K, pw - 2 * K, ph - 2 * K, 4 * K); g.stroke(); }
        // .psuit: the suit in the picture's bottom right, with a white glow
        g.font = `${14 * K}px ${FONT}`; g.textAlign = "right"; g.textBaseline = "bottom";
        g.shadowColor = F.paper[0]; g.shadowBlur = 3 * K; g.fillStyle = col;
        for (let n = 0; n < 3; n++) g.fillText(SUIT[s2], w - ix - 2 * K, h - iy);
        g.shadowBlur = 0;
      } else {   // .ppips: inset 12% 18%, 15px suits, the bottom half upside down
        g.fillStyle = col; g.font = `${15 * K}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
        const ix = .18 * w, iy = .12 * h, pw = w - ix * 2, ph = h - iy * 2;
        for (const [x, y] of PIPS[r === "T" ? 10 : +r]) { g.save(); g.translate(ix + pw * x / 100, iy + ph * y / 100); if (y > 55) g.rotate(Math.PI); g.fillText(SUIT[s2], 0, 0); g.restore(); }
      }
    };
    const t = canvasTex(256, 358, (g, w, h) => draw(g, w, h, null));
    if (FACES[r]) loadImg(FACES[r]).then(img => { const { g, w, h } = t.userData; draw(g, w, h, img); t.needsUpdate = true; });
    return faceTexCache[ck] = t;
  }
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: .6 });
  const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: .45, alphaTest: .5 });
  deck.material = [edgeMat, edgeMat, backMat, edgeMat, edgeMat, edgeMat];
  const cardGeo = new THREE.BoxGeometry(CARD_W, CARD_T, CARD_H);
  // a card: its back is on top (+y) and its face underneath (-y), like a card lying face down
  const backMatCache = { "deck-classic": backMat };
  const backMatFor = id => backMatCache[id] || (backMatCache[id] = new THREE.MeshStandardMaterial({ map: backTexFor(id), roughness: .45, alphaTest: .5 }));
  function makeCard(did = "deck-classic") {
    const faceMat = new THREE.MeshStandardMaterial({ map: backTexFor(did), roughness: .45, alphaTest: .5 });
    const m = new THREE.Mesh(cardGeo, [edgeMat, edgeMat, backMatFor(did), faceMat, edgeMat, edgeMat]);
    m.castShadow = true; m.receiveShadow = true; m.userData = { code: "??", faceMat, deck: did };
    table.add(m); return m;
  }
  function setFace(card, code) {
    if (card.userData.code === code) return;
    card.userData.code = code;
    card.userData.faceMat.map = code && code !== "??" ? faceTex(code, card.userData.deck) : backTexFor(card.userData.deck); card.userData.faceMat.needsUpdate = true;
  }
  function setDeck(card, did) {   // (a card changes hands to someone with another deck, or they change theirs)
    did = did || "deck-classic";
    if (!card || card.userData.deck === did) return;
    card.userData.deck = did; card.material[2] = backMatFor(did);
    const code = card.userData.code; card.userData.code = null; setFace(card, code);
  }
  // a pose (position + rotation) in table space
  const FLAT_DOWN = new THREE.Quaternion(), FLAT_UP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
  const yawQ = y => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), y);
  function slotPose(seat, k) {   // where seat's card k rests, face down
    const p = V().copy(SPOT.cards).add(new THREE.Vector3(k ? 0.019 : -0.019, CARD_T / 2 + k * 0.0008, k ? 0.003 : 0)).applyMatrix4(seatFrames[seat].matrix);
    return { p, q: yawQ(seatFrames[seat].rotation.y + (k ? -0.07 : 0.07)) };
  }
  function boardPose(k) { return { p: new THREE.Vector3(-0.152 + k * 0.076, CARD_T / 2, 0), q: FLAT_UP.clone() }; }
  // a card moving somewhere: an arc, a spin, and a little flip
  function flyCard(card, to, { dur = 0.55, delay = 0, arc = 0.12, spin = 0 } = {}) {
    card.userData.phys = null;
    card.userData.fly = { fromP: card.position.clone(), fromQ: card.quaternion.clone(), toP: to.p.clone(), toQ: to.q.clone(), t0: now() + delay, dur, arc, spin };
  }
  function stepFly(card, t) {
    const f = card.userData.fly; if (!f) return false;
    const k = (t - f.t0) / f.dur;
    if (k < 0) { card.visible = !!card.userData.shownBeforeFly; return true; }
    card.visible = true;
    const e = ease(k);
    card.position.lerpVectors(f.fromP, f.toP, e); card.position.y += Math.sin(Math.PI * clamp(k, 0, 1)) * f.arc;
    card.quaternion.slerpQuaternions(f.fromQ, f.toQ, e);
    if (f.spin) card.quaternion.multiply(yawQ(f.spin * (1 - e)));
    if (k >= 1) { card.position.copy(f.toP); card.quaternion.copy(f.toQ); card.userData.fly = null; card.userData.onLand?.(); card.userData.onLand = null; }
    return true;
  }

  // ============================================================================
  // CHIPS (David Dust): every value is 10 times the one below it, starting at the big blind
  // ============================================================================
  const chipGeo = new THREE.CylinderGeometry(CHIP_R, CHIP_R, CHIP_T, 32);
  // the same David Dust chips as normal Dawn Poker (poker.js CHIPS, style.css .dchip): values in big blinds
  const CHIPS = [[200, "galaxy"], [50, "onyx"], [10, "violet"], [2, "ember"], [1, "cream"]];
  const CHIP_COLORS = { cream: ["#efe6d2", "#c9b994", "#7a3df0"], ember: ["#e8590c", "#a33a03", "#ffffff"], violet: ["#7a3df0", "#4b1fa3", "#ffffff"], onyx: ["#1b1724", "#050408", "#f2b100"], galaxy: ["#3b1c78", "#120a2c", "#ff7be0"] };
  const chipMats = {};
  function chipMat(k) {
    if (chipMats[k]) return chipMats[k];
    const kind = CHIPS[k][1], [c1, c2, edge] = CHIP_COLORS[kind];
    const top = canvasTex(256, 256, (g, w) => {
      const c = w / 2, R = w / 2, S = w / 26;   // (the 2D chip is 26 px across)
      if (kind === "galaxy") { const grd = g.createRadialGradient(c * .6, c * .6, 0, c, c, R); grd.addColorStop(0, "#8a5cff"); grd.addColorStop(.6, "#2a1260"); grd.addColorStop(1, "#0c0620"); g.fillStyle = grd; }
      else g.fillStyle = c1;
      g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fill();
      // the edge marks: 18° of the edge color in every 60°
      g.fillStyle = edge;
      for (let n = 0; n < 6; n++) { const a0 = (8 + n * 60 - 90) * Math.PI / 180; g.beginPath(); g.moveTo(c, c); g.arc(c, c, R, a0, a0 + 18 * Math.PI / 180); g.closePath(); g.fill(); }
      // the middle: inset 5px, a gradient from c1 to c2 with a thin edge-colored ring
      const ri = R - 5 * S, grd2 = g.createRadialGradient(c - ri * .2, c - ri * .3, 0, c, c, ri); grd2.addColorStop(0, c1); grd2.addColorStop(1, c2);
      g.fillStyle = edge; g.beginPath(); g.arc(c, c, ri + S, 0, Math.PI * 2); g.fill();
      g.fillStyle = grd2; g.beginPath(); g.arc(c, c, ri, 0, Math.PI * 2); g.fill();
      // the orange David Dust mark
      const tw = 10 * S, th = 9 * S, ty = c + .04 * w, tg = g.createLinearGradient(c - tw / 2, ty - th / 2, c + tw / 2, ty + th / 2); tg.addColorStop(0, "#ffd29a"); tg.addColorStop(.5, "#ff9a2e"); tg.addColorStop(1, "#c45a00");
      g.fillStyle = tg; g.beginPath(); g.moveTo(c, ty - th / 2); g.lineTo(c + tw / 2, ty + th / 2); g.lineTo(c - tw / 2, ty + th / 2); g.closePath(); g.fill();
    });
    const side = canvasTex(256, 16, (g, w, h) => { g.fillStyle = c1; g.fillRect(0, 0, w, h); g.fillStyle = edge; for (let n = 0; n < 6; n++) g.fillRect((n * 60 + 8) / 360 * w, 0, 18 / 360 * w, h); });
    const sideM = new THREE.MeshStandardMaterial({ map: side, roughness: .35 }), topM = new THREE.MeshStandardMaterial({ map: top, roughness: .35 });
    return chipMats[k] = [sideM, topM, topM];
  }
  let BB = 1;
  const chipValue = k => BB * CHIPS[k][0];
  // break an amount into chips: [[k, count], ...], biggest first. Like a dealer would: some of every small chip
  // first (so you can always bet small amounts), then the rest in the biggest chips that fit
  const SPREAD = [10, 10, 10, 10];   // how many cream, ember, violet and onyx to keep (smallest first) when there's enough
  function breakdown(amount, spread = true) {
    if (!(amount > 0)) return [];
    let left = Math.max(1, Math.floor(amount / BB + 1e-9));
    const n = CHIPS.map(() => 0), asc = CHIPS.map((c, k) => k).reverse();   // (CHIPS goes biggest first)
    if (spread) for (let a = 0; a < asc.length - 1; a++) { const k = asc[a], v = CHIPS[k][0], take = Math.min(SPREAD[a], Math.floor(left * 0.3 / v)); n[k] += take; left -= take * v; }
    CHIPS.forEach(([v], k) => { const m = Math.floor(left / v); n[k] += m; left -= m * v; });
    return n.map((c, k) => [k, c]).filter(([, c]) => c > 0);
  }
  // every chip in the room is drawn from this list each frame: [k, position, quaternion]
  const chipMeshes = new Map();   // k -> InstancedMesh
  function chipMesh(k) {
    if (!chipMeshes.has(k)) { const m = new THREE.InstancedMesh(chipGeo, chipMat(k), 600); m.castShadow = true; m.receiveShadow = true; m.count = 0; m.frustumCulled = false; table.add(m); chipMeshes.set(k, m); }
    return chipMeshes.get(k);
  }
  const chipDraw = [];
  const M4 = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);
  function flushChips() {
    const counts = new Map();
    for (const [k, p, q] of chipDraw) {
      const m = chipMesh(k), n = counts.get(k) || 0; if (n >= 600) continue;
      M4.compose(p, q, ONE); m.setMatrixAt(n, M4); counts.set(k, n + 1);
    }
    for (const [k, m] of chipMeshes) { m.count = counts.get(k) || 0; m.instanceMatrix.needsUpdate = true; }
    chipDraw.length = 0;
  }
  // a pile of chips at a spot in a seat (or the middle): towers side by side, biggest on the left
  const towerSpots = [];   // my towers this frame: { k, count, p (table space), top } for grabbing
  function drawPile(amount, center, yaw, { towers = null, spread = 0.042, maxPer = 20, skipK = null, skipN = 0 } = {}) {
    const bd = breakdown(amount, !!towers), qy = yawQ(yaw), right = new THREE.Vector3(1, 0, 0).applyQuaternion(qy);
    const cols = [];   // one stack per 20 chips (at most 3 stacks of a kind are drawn)
    bd.forEach(([k, n]) => { for (let left = n, c = 0; left > 0 && c < 3; c++) { const m = Math.min(maxPer, left); cols.push([k, m, c === 0 ? n : 0]); left -= m; } });
    cols.forEach(([k, m, real], i) => {
      const base = center.clone().addScaledVector(right, (i - (cols.length - 1) / 2) * spread);
      for (let j = 0; j < m; j++) chipDraw.push([k, base.clone().setY(CHIP_T * (j + .5)), qy]);
      if (towers) towers.push({ k, count: m, real: m, p: base, top: CHIP_T * m });
    });
    return bd;
  }
  const flyingChips = [];   // chips sliding across the table: { k, from, to, t0, dur }
  function slideChips(amount, from, to, delay = 0) {
    const bd = breakdown(amount), t = now() + delay;
    bd.forEach(([k, n], i) => { for (let j = 0; j < Math.min(n, 6); j++) flyingChips.push({ k, from: from.clone().add(new THREE.Vector3((i - 1) * 0.03, 0, 0)), to: to.clone().add(new THREE.Vector3((i - 1) * 0.03, 0, j * 0.002)), t0: t + j * 0.03 + i * 0.05, dur: 0.45, h: CHIP_T * (j + .5) }); });
  }

  // ============================================================================
  // THE PAMPHLET: a tri-fold guide at every seat. Pick it up and it opens
  // ============================================================================
  const PAN_W = 0.12, PAN_H = 0.19;
  // the pages look like the How to Play guide at the normal poker tables: green felt, gold headings, the real cards
  function pamphletPages() {
    const PW = 768, PH = 1216, GOLD = "#ffd96b", CREAM = "#fff4d6", SOFT = "#d8d1c2";
    const felt = (g, w, h) => {
      const bg = g.createRadialGradient(w / 2, 0, 20, w / 2, h * .35, h * .95); bg.addColorStop(0, "#1a5a3b"); bg.addColorStop(.6, "#0d2a1e"); bg.addColorStop(1, "#0b1712");
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = "#c9a15a"; g.lineWidth = 6; rr(g, 14, 14, w - 28, h - 28, 26); g.stroke();
      g.strokeStyle = "#5a331766"; g.lineWidth = 4; rr(g, 22, 22, w - 44, h - 44, 20); g.stroke();
    };
    const pages = [];
    const page = (draw) => { const d = (g, w, h) => { g.textBaseline = "alphabetic"; felt(g, w, h); draw(g, w, h); }; const t = canvasTex(PW, PH, d); t.userData.draw = d; pages.push(t); return t; };
    const head = (g, t, y) => { g.font = `900 34px ${FONT}`; g.fillStyle = GOLD; g.textAlign = "left"; g.fillText(t.toUpperCase().split("").join(String.fromCharCode(8202)), 48, y); };
    const wrap = (g, text, x, y, w, fs, lh, color, weight = 500) => { g.font = `${weight} ${fs}px ${FONT}`; g.fillStyle = color; g.textAlign = "left"; let line = "", yy = y;
      for (const word of text.split(" ")) { if (line && g.measureText(line + word).width > w) { g.fillText(line.trim(), x, yy); line = ""; yy += fs * lh; } line += word + " "; } g.fillText(line.trim(), x, yy); return yy + fs * lh; };
    const box = (g, x, y, w, h) => { g.fillStyle = "#00000044"; rr(g, x, y, w, h, 16); g.fill(); g.strokeStyle = "#ffffff1a"; g.lineWidth = 2; rr(g, x, y, w, h, 16); g.stroke(); };
    const mini = (g, code, x, y, w) => { const c = faceTex(code).userData.canvas, h = w * CARD_H / CARD_W; g.save(); g.shadowColor = "#0008"; g.shadowBlur = 6; g.shadowOffsetY = 2; g.drawImage(c, x, y, w, h); g.restore(); return h; };
    const badge = (g, n, x, y, r = 19) => { g.fillStyle = GOLD; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.fillStyle = "#1c1530"; g.font = `900 ${r * 1.15}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), x, y + 1); g.textBaseline = "alphabetic"; };
    const cover = page((g, w, h) => {
      pmark(g, w / 2, 330, 190, "#0d2a1e", "#f2b100");
      g.textAlign = "center"; g.fillStyle = CREAM; g.font = `900 104px ${FONT}`; g.fillText("DAWN", w / 2, 600); g.fillText("POKER", w / 2, 708);
      g.fillStyle = GOLD; g.font = `800 40px ${FONT}`; g.fillText("How to Play", w / 2, 790);
      g.fillStyle = SOFT; g.font = `500 30px ${FONT}`; g.fillText("No-Limit Texas Hold'em for David Dust", w / 2, 842);
      ["As", "Ks", "Qs", "Js", "Ts"].forEach((c, i) => mini(g, c, w / 2 - 2.5 * 92 + i * 92 + 6, 900, 80));
      g.fillStyle = "#cfc8b8"; g.font = `600 28px ${FONT}`; g.fillText("Pick me up to open", w / 2, h - 60);
    });
    const RANKS = [["Royal Flush", "A K Q J 10, all one suit", ["As", "Ks", "Qs", "Js", "Ts"]], ["Straight Flush", "Five in a row, one suit", ["9h", "8h", "7h", "6h", "5h"]],
      ["Four of a Kind", "Four of one rank", ["Kc", "Kd", "Kh", "Ks", "4d"]], ["Full House", "Three of a kind + a pair", ["Qd", "Qs", "Qh", "7c", "7d"]],
      ["Flush", "Five of one suit", ["Ad", "Jd", "8d", "6d", "2d"]], ["Straight", "Five in a row, any suits", ["Tc", "9d", "8s", "7h", "6c"]],
      ["Three of a Kind", "Three of one rank", ["Js", "Jh", "Jc", "9d", "3s"]], ["Two Pair", "Two different pairs", ["Ah", "Ac", "5s", "5d", "Kc"]],
      ["One Pair", "Two of one rank", ["Td", "Ts", "Ac", "8h", "4s"]], ["High Card", "Your highest card plays", ["Ah", "Js", "9c", "6d", "3h"]]];
    const hands = page((g, w) => {
      head(g, "Hand Rankings", 92); wrap(g, "Best at the top. Same kind of hand: the higher cards win.", 48, 132, w - 96, 24, 1.3, "#cfc8b8");
      RANKS.forEach(([n, d, cs], i) => {
        const y = 162 + i * 103, cw = 50;
        box(g, 36, y, w - 72, 95); badge(g, i + 1, 70, y + 47, 17);
        cs.forEach((c, k) => mini(g, c, 98 + k * (cw + 5), y + 10, cw));
        g.fillStyle = CREAM; g.font = `800 29px ${FONT}`; g.textAlign = "left"; g.fillText(n, 383, y + 42);
        g.fillStyle = SOFT; g.font = `500 22px ${FONT}`; g.fillText(d, 383, y + 74);
      });
    });
    const moves = page((g, w) => {
      head(g, "Using Your Hands", 92);
      let y = 124;
      for (const [t, d] of [["Look at Your Cards", "Pinch a card to pick it up and turn your hand to see it. Pinch both to hold them in one hand, then slide one up with your other finger."],
        ["Bet, Call or Raise", "Pinch chips off your stacks (lower down takes more, or grab a whole stack) and let go past your betting line. Take your hand away to bet."],
        ["Check", "Tap the table twice in front of you."], ["Fold", "Toss your cards into the middle."],
        ["Menu", "The screen by your seat: Sit Out, voice chat, Move Table, Leave Table and Exit AR."]]) {
        const top = y; g.save(); g.globalAlpha = 0; const end = wrap(g, d, 64, top + 82, w - 128, 24, 1.35, SOFT); g.restore();
        box(g, 36, top, w - 72, end - top - 6);
        g.fillStyle = CREAM; g.font = `800 30px ${FONT}`; g.textAlign = "left"; g.fillText(t, 64, top + 46);
        wrap(g, d, 64, top + 82, w - 128, 24, 1.35, SOFT); y = end + 14;
      }
      head(g, "The Dawn Cards", y + 40);
      const names = [["Jh", "Kid Dawn"], ["Qh", "Queen Mawn"], ["Kh", "Dawnsenberg"], ["Ah", "Dawnos"]];
      names.forEach(([c, n], i) => { const x = 60 + i * 168; mini(g, c, x + 16, y + 64, 104); g.fillStyle = CREAM; g.font = `700 20px ${FONT}`; g.textAlign = "center"; g.fillText(n, x + 68, y + 64 + 104 * CARD_H / CARD_W + 30); });
    });
    const STEPS = [["Blinds", "The two seats left of the dealer button put in the small and big blind."], ["Your Two Cards", "Only you can see them. First round of betting."],
      ["The Flop", "Three shared cards go face up. Betting."], ["The Turn", "A fourth shared card. Betting."], ["The River", "The fifth and last card. Last betting."],
      ["Showdown", "The best five cards from your two and the five shared win the pot."]];
    const back = page((g, w) => {
      head(g, "How a Hand Goes", 92);
      let y = 140;
      STEPS.forEach(([t, d], i) => {
        badge(g, i + 1, 70, y - 9, 19);
        g.fillStyle = CREAM; g.font = `800 30px ${FONT}`; g.textAlign = "left"; g.fillText(t, 104, y);
        y = wrap(g, d, 104, y + 36, w - 150, 24, 1.35, SOFT) + 22;
      });
      head(g, "Good to Know", y + 26);
      y += 70;
      for (const d of ["Each turn is 45 seconds. A ring of light by your bet line counts down.", "Your chips are David Dust. Leave the table and what's left goes back to your David Dust.", "Pick up your cigar or your Dawn Brew and bring it to your mouth. Let go of the cigar in your mouth or between two fingers and it stays.", "Throw the brown balls in your bowl at other players.", "Can't see your hands? Turn Hand Hiding off in the wrist menu."]) {
        g.fillStyle = GOLD; g.beginPath(); g.arc(58, y - 8, 6, 0, Math.PI * 2); g.fill();
        y = wrap(g, d, 78, y, w - 124, 24, 1.35, SOFT) + 14;
      }
    });
    if (BJ) {   // Dawn Jack's own pages
      const bjCover = page((g, w, h) => {
        pmark(g, w / 2, 330, 190, "#0d2a1e", "#f2b100");
        g.textAlign = "center"; g.fillStyle = CREAM; g.font = `900 104px ${FONT}`; g.fillText("DAWN", w / 2, 600); g.fillText("JACK", w / 2, 708);
        g.fillStyle = GOLD; g.font = `800 40px ${FONT}`; g.fillText("How to Play", w / 2, 790);
        g.fillStyle = SOFT; g.font = `500 30px ${FONT}`; g.fillText("Blackjack for David Dust", w / 2, 842);
        mini(g, "As", w / 2 - 96, 900, 90); mini(g, "Kh", w / 2 + 6, 900, 90);
        g.fillStyle = "#cfc8b8"; g.font = `600 28px ${FONT}`; g.fillText("Pick me up to open", w / 2, h - 60);
      });
      const values = page((g, w) => {
        head(g, "Card Values", 92);
        let y = 128;
        for (const [cs, t, d] of [[["Ah"], "Ace", "1 or 11, whichever helps"], [["Kh", "Qh", "Jh", "Th"], "Dawn Cards and 10s", "Worth 10"], [["7s", "4d"], "2 to 9", "Worth what they show"]]) {
          box(g, 36, y, w - 72, 128); cs.forEach((c, k) => mini(g, c, 56 + k * 46, y + 14, 66));
          g.fillStyle = CREAM; g.font = `800 29px ${FONT}`; g.textAlign = "left"; g.fillText(t, 300, y + 54); g.fillStyle = SOFT; g.font = `500 23px ${FONT}`; g.fillText(d, 300, y + 90); y += 142;
        }
        head(g, "Winning", y + 40); y += 76;
        for (const [t, d] of [["Blackjack", "An ace and a 10-value card as your first two. Pays 3 to 2."], ["Win", "Closer to 21 than the dealer, or the dealer busts. Pays 1 to 1."], ["Push", "Same as the dealer: your bet comes back."], ["Lose", "The dealer is closer to 21, or you go over 21 (bust)."]]) {
          g.fillStyle = CREAM; g.font = `800 28px ${FONT}`; g.textAlign = "left"; g.fillText(t, 48, y); y = wrap(g, d, 48, y + 34, w - 96, 23, 1.35, SOFT) + 18;
        }
      });
      const bjMoves = page((g, w) => {
        head(g, "Using Your Hands", 92);
        let y = 124;
        for (const [t, d] of [["Bet", "While bets are open, pinch chips off your stacks and let go in your betting circle. Take your hand away to bet. Pinch your bet to take it back."],
          ["Hit", "Tap the table twice in front of you to take another card."], ["Stand", "Wave your hand over your cards to keep what you have."],
          ["Double Down", "On your first two cards: put chips next to your bet, as many as your bet. You get exactly one more card."],
          ["Menu", "The screen by your seat: Sit Out, voice chat, Move Table, Leave Table and Exit AR."]]) {
          const top = y; g.save(); g.globalAlpha = 0; const end = wrap(g, d, 64, top + 82, w - 128, 24, 1.35, SOFT); g.restore();
          box(g, 36, top, w - 72, end - top - 6);
          g.fillStyle = CREAM; g.font = `800 30px ${FONT}`; g.textAlign = "left"; g.fillText(t, 64, top + 46);
          wrap(g, d, 64, top + 82, w - 128, 24, 1.35, SOFT); y = end + 14;
        }
      });
      const bjBack = page((g, w) => {
        head(g, "How a Round Goes", 92);
        let y = 140;
        [["Bets", "Everyone bets before the time runs out."], ["The Deal", "Two cards each, face up. The dealer gets one up and one face down."], ["Your Turn", "Hit, stand or double down. Over 21 and you bust."],
          ["The Dealer", "Turns over the hidden card and takes cards until 17 or more."], ["Pay Out", "Wins are paid, losses are taken, pushes come back."]].forEach(([t, d], i) => {
          badge(g, i + 1, 70, y - 9, 19);
          g.fillStyle = CREAM; g.font = `800 30px ${FONT}`; g.textAlign = "left"; g.fillText(t, 104, y);
          y = wrap(g, d, 104, y + 36, w - 150, 24, 1.35, SOFT) + 22;
        });
        head(g, "Good to Know", y + 26); y += 70;
        for (const d of ["You play against the dealer, not the other players.", "Pick up your cigar or your Dawn Brew and bring it to your mouth. Let go of the cigar in your mouth or between two fingers and it stays.", "Your chips are David Dust. Leave the table and what's left goes back to your David Dust."]) {
          g.fillStyle = GOLD; g.beginPath(); g.arc(58, y - 8, 6, 0, Math.PI * 2); g.fill();
          y = wrap(g, d, 78, y, w - 124, 24, 1.35, SOFT) + 14;
        }
      });
      const bjBlank = page((g, w, h) => { pmark(g, w / 2, h / 2 - 30, 120, "#0d2a1e", "#f2b100"); g.fillStyle = "#cfc8b8"; g.font = `700 30px ${FONT}`; g.textAlign = "center"; g.fillText("Dawn Clicker", w / 2, h / 2 + 120); });
      Promise.all(Object.values(FACES).map(src => loadImg(src).catch(() => null))).then(() => setTimeout(() => pages.forEach(t => { const u = t.userData; u.g.setTransform(u.canvas.width / u.w, 0, 0, u.canvas.height / u.h, 0, 0); u.draw(u.g, u.w, u.h); t.needsUpdate = true; }), 400));
      return { cover: bjCover, hands: values, moves: bjMoves, back: bjBack, blank: bjBlank };
    }
    const blank = page((g, w, h) => { pmark(g, w / 2, h / 2 - 30, 120, "#0d2a1e", "#f2b100"); g.fillStyle = "#cfc8b8"; g.font = `700 30px ${FONT}`; g.textAlign = "center"; g.fillText("Dawn Clicker", w / 2, h / 2 + 120); });
    // the Dawn pictures on the face cards load a moment later: draw the pages again once they're in
    Promise.all(Object.values(FACES).map(src => loadImg(src).catch(() => null))).then(() => setTimeout(() => pages.forEach(t => { const u = t.userData; u.g.setTransform(u.canvas.width / u.w, 0, 0, u.canvas.height / u.h, 0, 0); u.draw(u.g, u.w, u.h); t.needsUpdate = true; }), 400));
    return { cover, hands, moves, back, blank };
  }
  const PAGES = pamphletPages();
  function makePamphlet() {
    // three panels: left (hinged at its right edge), middle, right (hinged at its left edge). Closed: they fold over the middle.
    const g = new THREE.Group(), geo = new THREE.BoxGeometry(PAN_W, 0.0008, PAN_H);
    const mat = t => new THREE.MeshStandardMaterial({ map: t, roughness: .8 });
    const panel = (topT, botT) => { const m = new THREE.Mesh(geo, [edgeMat, edgeMat, mat(topT), mat(botT), edgeMat, edgeMat]); m.castShadow = true; m.receiveShadow = true; return m; };
    // flat open, looking down from above: [hands | moves | back]; folded closed, the cover is on top
    const mid = panel(PAGES.moves, PAGES.blank);
    const leftHinge = new THREE.Group(), left = panel(PAGES.hands, PAGES.cover); leftHinge.position.x = -PAN_W / 2; left.position.x = -PAN_W / 2; leftHinge.add(left);
    const rightHinge = new THREE.Group(), right = panel(PAGES.back, PAGES.blank); rightHinge.position.x = PAN_W / 2; right.position.x = PAN_W / 2; rightHinge.add(right);
    g.add(mid, leftHinge, rightHinge);
    g.userData = { open: 0, target: 0, leftHinge, rightHinge };
    return g;
  }
  function stepPamphlet(p, dt) {
    const u = p.userData; u.open += clamp(u.target - u.open, -dt * 2.5, dt * 2.5);
    const o = ease(u.open);
    // closed: right folds in first (under), then left folds on top so the cover shows
    u.rightHinge.rotation.z = (1 - o) * Math.PI * 0.995; u.rightHinge.position.y = (1 - o) * 0.0009;
    u.leftHinge.rotation.z = -(1 - o) * Math.PI * 0.995; u.leftHinge.position.y = (1 - o) * 0.0019;
  }
  const myPamphlet = makePamphlet(); myPamphlet.visible = false; table.add(myPamphlet);
  // the hand rankings on a single stiff card at every poker seat (not at Dawn Jack): pick it up to read it
  SPOT.rank = new THREE.Vector3(0.27, 0, -0.205);
  const RANK_W = 0.1, RANK_H = RANK_W * PAN_H / PAN_W;
  function makeRankSheet() {
    const m = new THREE.Mesh(new THREE.BoxGeometry(RANK_W, 0.0014, RANK_H), [edgeMat, edgeMat, new THREE.MeshStandardMaterial({ map: PAGES.hands, roughness: .75 }), new THREE.MeshStandardMaterial({ map: PAGES.blank, roughness: .75 }), edgeMat, edgeMat]);
    m.castShadow = true; m.receiveShadow = true; table.add(m); return m;
  }
  /* THE GUIDE SLOT: at every seat, the How to Play pamphlet and the hand rankings card stand in a slot cut into the wooden
     racetrack, leaning back toward you. Pull one out to read it; let go of it off the table (or up in the air) and it goes back. */
  const GUIDE_TILT = 0.9, GUIDE_SINK = 0.075;
  const inSlot = (i, dx, len) => {   // a card or pamphlet standing in the slot: its bottom edge down in the slot, dx along it
    const tp = trackPose(i, GUIDE_ALONG), k = len / 2 - GUIDE_SINK, q = yawQ(tp.yaw);
    const p = tp.p.clone().add(new THREE.Vector3(dx, k * Math.sin(GUIDE_TILT), -k * Math.cos(GUIDE_TILT)).applyQuaternion(q));
    return { p, q: q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), GUIDE_TILT)).multiply(yawQ(Math.PI)) };   // (turned so it reads the right way up)
  };
  const pamHome = i => inSlot(i, -0.065, PAN_H);
  const rankHome = i => inSlot(i, 0.07, RANK_H);
  const mySheet = makeRankSheet(); mySheet.visible = false;
  const otherSheets = Array.from({ length: SEATS }, (_, i) => { const m = makeRankSheet(), h = rankHome(i); m.position.copy(h.p); m.quaternion.copy(h.q); m.visible = false; return m; });
  const otherPamphlets = [];
  for (let i = 0; i < SEATS; i++) { const p = makePamphlet(); p.scale.setScalar(1); const h = pamHome(i); p.position.copy(h.p); p.quaternion.copy(h.q); table.add(p); otherPamphlets.push(p); }

  // ============================================================================
  // DAVID, THE DEALER: stands behind the table (at Dawn Jack in the dealer's place; at poker at the end of the table,
  // with the deck), deals the cards with his right hand, and looks at whoever's turn it is
  // ============================================================================
  const david = (() => {
    const g = new THREE.Group(); table.add(g);
    if (BJ) { const f = seatFrames[DEALER]; g.position.copy(new THREE.Vector3(0, 0, 0.14).applyMatrix4(f.matrix)); g.rotation.y = f.rotation.y + Math.PI; }
    else { g.position.set(A + 0.14, 0, 0); g.rotation.y = -Math.PI / 2; }
    const mat = (c, r = .7, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
    const fabric = (base, n = 18) => canvasTex(256, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let k = 0; k < 2600; k++) { const v = Math.random() * n - n / 2; c.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 400})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 1); } });
    const suitTexS = fabric("#1a1e2e"); suitTexS.wrapS = suitTexS.wrapT = THREE.RepeatWrapping; suitTexS.repeat.set(3, 3);
    const suit = new THREE.MeshPhysicalMaterial({ map: suitTexS, roughness: .78, sheen: .5, sheenRoughness: .6, sheenColor: new THREE.Color(0x48507a) });
    const pants = new THREE.MeshPhysicalMaterial({ color: 0x1d2131, roughness: .8, sheen: .4, sheenColor: new THREE.Color(0x3a4060) });
    const skin = mat(0xc49c86, .55), shirt = mat(0x767b82, .6), shoe = mat(0x0b0b0f, .3, { metalness: .2 });
    const add = (geo, m, x = 0, y = 0, z = 0, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
    // legs: tapered trousers with a crease of light, and polished shoes (feet on the floor; the felt is at 0)
    for (const x of [-0.085, 0.085]) {
      add(new THREE.CylinderGeometry(0.074, 0.056, 0.9, 20), pants, x, -FLOOR_H + 0.5, 0);
      const sh = add(new THREE.CapsuleGeometry(0.04, 0.17, 6, 14), shoe, x, -FLOOR_H + 0.035, 0.05); sh.rotation.x = Math.PI / 2; sh.scale.set(1.05, 1, 0.75);
    }
    // the jacket: one smooth shape from the hem to the collar, wider at the chest and shoulders, oval across
    const prof = [[0, 0.04], [0.162, 0.05], [0.168, 0.14], [0.156, 0.26], [0.168, 0.38], [0.186, 0.5], [0.196, 0.59], [0.19, 0.645], [0.158, 0.692], [0.1, 0.725], [0.062, 0.74], [0, 0.75]];
    const vOf = y => { for (let k = 1; k < prof.length; k++) if (y <= prof[k][1]) return (k - 1 + (y - prof[k - 1][1]) / (prof[k][1] - prof[k - 1][1])) / (prof.length - 1); return 1; };
    // painted on the jacket's front: the grey shirt in the V, the yellow striped tie with its clip, lapels, the pocket square, buttons
    const frontTex = canvasTex(1024, 512, (c, w, h) => {
      c.drawImage(suitTexS.userData.canvas, 0, 0, w, h); c.drawImage(suitTexS.userData.canvas, w / 2, 0, w / 2, h);
      const X = u => u * w, Y = y => (1 - vOf(y)) * h, M = 0.0097;   // (about 0.0097 of the way round per centimetre, at the chest)
      const cx = 0.5;
      c.fillStyle = "#767b82"; c.beginPath(); c.moveTo(X(cx - 7.5 * M), Y(0.705)); c.lineTo(X(cx + 7.5 * M), Y(0.705)); c.lineTo(X(cx), Y(0.38)); c.closePath(); c.fill();
      const tg = c.createLinearGradient(0, 0, 40, 40); c.fillStyle = "#e8c23a";
      c.beginPath(); c.moveTo(X(cx - 1.5 * M), Y(0.70)); c.lineTo(X(cx + 1.5 * M), Y(0.70)); c.lineTo(X(cx + 2.7 * M), Y(0.45)); c.lineTo(X(cx), Y(0.41)); c.lineTo(X(cx - 2.7 * M), Y(0.45)); c.closePath(); c.fill();
      c.save(); c.clip(); c.strokeStyle = "#b8901a"; c.lineWidth = 4; for (let y = Y(0.72); y < Y(0.38); y += 11) { c.beginPath(); c.moveTo(X(cx - 4 * M), y); c.lineTo(X(cx + 4 * M), y + 14); c.stroke(); } c.restore();
      c.fillStyle = "#d8b24a"; c.fillRect(X(cx - 2.4 * M), Y(0.552), 4.8 * M * w, 4);   // tie clip
      // lapels: a darker edge and a soft highlight along each side of the V
      for (const sx of [-1, 1]) { c.strokeStyle = "rgba(0,0,0,.55)"; c.lineWidth = 5; c.beginPath(); c.moveTo(X(cx + sx * 7.5 * M), Y(0.705)); c.lineTo(X(cx), Y(0.38)); c.stroke();
        c.strokeStyle = "rgba(140,150,190,.18)"; c.lineWidth = 9; c.beginPath(); c.moveTo(X(cx + sx * 10 * M), Y(0.7)); c.lineTo(X(cx + sx * 2.5 * M), Y(0.4)); c.stroke(); }
      c.strokeStyle = "rgba(0,0,0,.45)"; c.lineWidth = 3; c.beginPath(); c.moveTo(X(cx), Y(0.38)); c.lineTo(X(cx + 1 * M), Y(0.05)); c.stroke();   // where the jacket closes
      c.fillStyle = "#0a0a0e"; for (const y of [0.33, 0.24]) { c.beginPath(); c.arc(X(cx + 0.6 * M), Y(y), 5, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = "#e7c769"; c.beginPath(); c.moveTo(X(cx - 12 * M), Y(0.6)); c.lineTo(X(cx - 7 * M), Y(0.615)); c.lineTo(X(cx - 6.5 * M), Y(0.6)); c.lineTo(X(cx - 12 * M), Y(0.59)); c.closePath(); c.fill();   // pocket square
      c.strokeStyle = "rgba(0,0,0,.35)"; c.lineWidth = 2; c.strokeRect(X(cx - 13 * M), Y(0.6), 7 * M * w, 4);
    });
    const torsoGeo = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 48, Math.PI, Math.PI * 2);
    const torso = add(torsoGeo, new THREE.MeshPhysicalMaterial({ map: frontTex, roughness: .78, sheen: .5, sheenRoughness: .6, sheenColor: new THREE.Color(0x48507a) }), 0, 0, 0);
    torso.scale.set(1.08, 1, 0.64);
    // the shirt collar round his neck, and his neck
    const collarG = new THREE.Group(); collarG.position.set(0, 0.745, 0.004); collarG.rotation.y = Math.PI; g.add(collarG);   // (open at the front, where the tie is)
    add(new THREE.TorusGeometry(0.052, 0.011, 8, 24, Math.PI * 1.2), shirt, 0, 0, 0, collarG).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.047, 0.053, 0.1, 18), skin, 0, 0.775, 0);
    // his head: a skull and a jaw, his face from his picture wrapped round the front, short grey-brown hair, ears
    const head = new THREE.Group(); head.position.set(0, 0.875, 0.005); g.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 24), skin); skull.scale.set(0.86, 1.08, 0.96); skull.castShadow = true; head.add(skull);
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), skin); jaw.position.set(0, -0.05, 0.012); jaw.scale.set(0.86, 0.72, 0.95); head.add(jaw);
    const faceTexD = canvasTex(256, 352, (c, w, h) => { c.fillStyle = "#c49c86"; c.fillRect(0, 0, w, h); });
    loadImg("images/david.png").then(img => {
      if (!img) return; const u = faceTexD.userData, c = u.g, w = u.w, h = u.h; c.setTransform(u.canvas.width / w, 0, 0, u.canvas.height / h, 0, 0);
      c.save(); c.beginPath(); c.ellipse(w / 2, h * .5, w * .5, h * .5, 0, 0, Math.PI * 2); c.clip();
      c.drawImage(img, 150, 28, 128, 178, 0, 0, w, h); c.restore();
      const fade = c.createRadialGradient(w / 2, h / 2, w * .34, w / 2, h / 2, w * .56); fade.addColorStop(0, "rgba(196,156,134,0)"); fade.addColorStop(1, "rgba(196,156,134,1)");
      c.fillStyle = fade; c.fillRect(0, 0, w, h); faceTexD.needsUpdate = true;
    });
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.1015, 32, 24, Math.PI / 2 - 1.05, 2.1, 0.32, 1.95), new THREE.MeshStandardMaterial({ map: faceTexD, roughness: .6, emissiveMap: faceTexD, emissive: 0x6a6a6a }));
    face.scale.copy(skull.scale); head.add(face);
    const hairTex = fabric("#6e6155", 60);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.104, 32, 18, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0, 1.95), new THREE.MeshStandardMaterial({ map: hairTex, roughness: .95 })); hair.scale.copy(skull.scale); head.add(hair);
    for (const x of [-0.085, 0.085]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), skin); ear.scale.set(0.45, 1, 0.75); ear.position.set(x, -0.005, -0.005); head.add(ear); }
    const tag = label("David · Dealer", { size: 0.035 }); tag.position.set(0, 0.2, 0); head.add(tag);
    // arms: tapered sleeves with a rounded elbow, a shirt cuff, and a hand with a palm, four fingers and a thumb
    function makeHand(sx) {
      const hg = new THREE.Group(); g.add(hg);   // (its own z: along the fingers; its -y: the palm)
      const palm = add(new THREE.SphereGeometry(1, 16, 12), skin, 0, 0, 0.025, hg); palm.scale.set(0.037, 0.015, 0.046);
      [-0.024, -0.008, 0.008, 0.023].forEach((x, k) => {
        const len = [0.05, 0.058, 0.055, 0.045][k], f = new THREE.Group(); f.position.set(x * sx, -0.002, 0.066); f.rotation.x = 0.55; hg.add(f);
        add(new THREE.CapsuleGeometry(0.0085, len, 4, 8), skin, 0, 0, len / 2, f).rotation.x = Math.PI / 2;
      });
      const th = new THREE.Group(); th.position.set(-0.033 * sx, -0.006, 0.02); th.rotation.set(0.4, -0.7 * sx, 0); hg.add(th);
      add(new THREE.CapsuleGeometry(0.01, 0.04, 4, 8), skin, 0, 0, 0.025, th).rotation.x = Math.PI / 2;
      return hg;
    }
    const arms = [-1, 1].map(sx => {
      const sh = new THREE.Vector3(sx * 0.185, 0.655, -0.005);
      const pad = add(new THREE.SphereGeometry(0.056, 16, 12), suit, sh.x, sh.y, sh.z); pad.scale.set(1.05, 0.85, 1);
      const cyl = (r0, r1) => { const m = add(new THREE.CylinderGeometry(r1, r0, 1, 18), suit); return m; };
      const upper = cyl(0.05, 0.042), fore = cyl(0.042, 0.035), elbow = add(new THREE.SphereGeometry(0.042, 14, 10), suit);
      const cuff = add(new THREE.CylinderGeometry(0.033, 0.033, 0.022, 14), shirt);
      const hand = makeHand(sx);
      const rest = new THREE.Vector3(sx * 0.17, 0.075, 0.2);   // (hands resting on the edge of the table)
      return { sx, sh, upper, fore, elbow, cuff, hand, rest, cur: rest.clone() };
    });
    const L1 = 0.32, L2 = 0.31, UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
    function place(a, T) {
      const S = a.sh, d = T.clone().sub(S), len = clamp(d.length(), 0.08, L1 + L2 - 0.005), dir = d.normalize();
      const cosA = clamp((L1 * L1 + len * len - L2 * L2) / (2 * L1 * len), -1, 1), ang = Math.acos(cosA);
      const pole = new THREE.Vector3(a.sx * 0.6, -0.5, -0.6), axis = new THREE.Vector3().crossVectors(dir, pole).normalize();   // (elbows out, down and back)
      const E = S.clone().addScaledVector(dir.clone().applyAxisAngle(axis, ang), L1), H = S.clone().addScaledVector(dir, len);
      const bone = (m, p0, p1) => { m.position.copy(p0).lerp(p1, 0.5); m.quaternion.setFromUnitVectors(UP, p1.clone().sub(p0).normalize()); m.scale.y = p0.distanceTo(p1); };
      bone(a.upper, S, E); bone(a.fore, E, H); a.elbow.position.copy(E);
      const fd = H.clone().sub(E).normalize();
      a.cuff.position.copy(H).addScaledVector(fd, -0.012); a.cuff.quaternion.setFromUnitVectors(UP, fd);
      // the hand: along the forearm, palm down, the fingers curling onto the table
      const z = fd.clone().setY(fd.y * 0.4).normalize(), x = new THREE.Vector3().crossVectors(UP, z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
      a.hand.position.copy(H); a.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    }
    const reaches = [];   // the right hand goes out to where a card is going, and back to the deck
    const toLocal = p => g.worldToLocal(table.localToWorld(p.clone()));
    function reach(to, delay = 0) { reaches.push({ t0: now() + delay, to: to.clone() }); }
    let lookYaw = 0, lookPitch = 0;
    function step(t, dt, lookAt) {
      g.updateMatrixWorld(true);
      const deckL = toLocal(deckSpot.clone().setY(0.06));
      // the right hand: at the deck, out toward the card being dealt, back again
      let k = 0, goal = null;
      for (let i = reaches.length - 1; i >= 0; i--) { const r = reaches[i], f = (t - r.t0) / 0.5; if (f > 1) { reaches.splice(i, 1); continue; } if (f >= 0 && !goal) { k = Math.sin(Math.PI * f); goal = r.to; } }
      const R = arms[1], hold = deckL.clone().lerp(R.rest, 0.35);
      const want = goal ? hold.clone().lerp(toLocal(goal.clone().setY(0.06)), 0.45 * k) : (reaches.length ? hold : R.rest);
      R.cur.lerp(want, 1 - Math.exp(-dt * (goal ? 30 : 6)));
      arms[0].cur.lerp(arms[0].rest.clone().add(new THREE.Vector3(0, Math.sin(t * 0.7) * 0.004, 0)), 1 - Math.exp(-dt * 6));
      arms.forEach(a => place(a, a.cur));
      // his head turns to whoever's turn it is (or the card being dealt), a little breathing and swaying
      const target = goal || lookAt; let yaw = 0, pitch = -0.25;
      if (target) { const l = toLocal(target.clone().setY(0.25)).sub(head.position); yaw = clamp(Math.atan2(l.x, l.z), -1.0, 1.0); pitch = clamp(Math.atan2(l.y, Math.hypot(l.x, l.z)), -0.6, 0.2); }
      lookYaw += (yaw - lookYaw) * (1 - Math.exp(-dt * 4)); lookPitch += (pitch - lookPitch) * (1 - Math.exp(-dt * 4));
      head.rotation.set(-lookPitch, lookYaw + Math.sin(t * 0.37) * 0.04, 0, "YXZ");
      torso.scale.y = 1 + Math.sin(t * 1.6) * 0.008;
    }
    let bonkT = -9;
    const step0 = step;
    function stepAll(t, dt, lookAt) { step0(t, dt, lookAt); const f = t - bonkT; if (f < 0.6) head.rotation.x -= Math.sin(f / 0.6 * Math.PI) * 0.35 * (1 - f / 0.6); }
    return { g, step: stepAll, reach, head, bonk: t => { bonkT = t; } };
  })();

  // ============================================================================
  // BROWN BALLS: a bowl of three at every AR player's seat. Pick one up and throw it at someone
  // ============================================================================
  const BALL_R = 0.028, BALLS_PER = 3;
  SPOT.balls = new THREE.Vector3(-0.34, 0, -0.085);
  const ballTex = canvasTex(128, 64, (c, w, h) => {
    c.fillStyle = "#7a4a26"; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 400; k++) { const v = (Math.random() * 40) | 0; c.fillStyle = `rgba(${60 + v},${32 + v / 2},${14},${.25 + Math.random() * .3})`; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  });
  const ballGeo = new THREE.SphereGeometry(BALL_R, 20, 14), ballMat = new THREE.MeshStandardMaterial({ map: ballTex, roughness: .7 });
  const bowlPts = []; for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI / 2; bowlPts.push(new THREE.Vector2(0.03 + Math.sin(a) * 0.035, 0.035 - Math.cos(a) * 0.035 + 0.003)); }
  const bowlGeo = new THREE.LatheGeometry(bowlPts, 28), bowlMat = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: .55, side: THREE.DoubleSide });
  const bowlSpot = (i, k) => V().copy(SPOT.balls).add(k < 0 ? V() : new THREE.Vector3(Math.cos(k * 2.1) * 0.022, BALL_R + 0.004 + (k === 2 ? 0.012 : 0), Math.sin(k * 2.1) * 0.022)).applyMatrix4(seatFrames[i].matrix);
  const bowls = Array.from({ length: SEATS }, (_, i) => {
    const b = new THREE.Mesh(bowlGeo, bowlMat); b.position.copy(bowlSpot(i, -1)); b.castShadow = b.receiveShadow = true; table.add(b);
    const deco = Array.from({ length: BALLS_PER }, (_, k) => { const m = new THREE.Mesh(ballGeo, ballMat); m.position.copy(bowlSpot(i, k)); m.castShadow = true; table.add(m); return m; });
    return { b, deco };
  });
  // your own balls; and the balls other players throw (simulated here from where and how fast they let go)
  const myBalls = Array.from({ length: BALLS_PER }, (_, k) => { const m = new THREE.Mesh(ballGeo, ballMat); m.castShadow = true; m.visible = false; table.add(m); return { m, k, state: "bowl", p: V(), v: V(), mine: true }; });
  const flying = [];   // other players' thrown balls
  const myThrows = []; let throwN = 0;
  function throwBall(b, v) {
    b.state = "fly"; b.v.copy(v); b.hits = new Set(); b.restT = 0; b.id = ++throwN;
    myThrows.push({ id: b.id, p: b.p.clone(), v: v.clone(), t: now() });
  }
  function spawnRemoteBall(from, seat, p, v) {
    const m = new THREE.Mesh(ballGeo, ballMat); m.castShadow = true; table.add(m);
    flying.push({ m, p, v, state: "fly", from, seat, hits: new Set(), restT: 0, born: now() });
  }
  // what a ball can hit: other players' heads and bodies, David, and you
  function targets() {
    const out = [], inv = table.matrixWorld.clone().invert();
    for (const [seat, a] of remotes) if (a.g.visible) { out.push({ key: "h" + seat, name: a.name, seat, p: a.headG.getWorldPosition(V()).applyMatrix4(inv), r: 0.12 }); out.push({ key: "b" + seat, name: a.name, seat, p: a.body.getWorldPosition(V()).applyMatrix4(inv), r: 0.19 }); }
    out.push({ key: "david", name: "David", david: true, p: david.head.getWorldPosition(V()).applyMatrix4(inv), r: 0.13 });
    if (!VIEW) out.push({ key: "me", me: true, p: toTable(camera.getWorldPosition(V())), r: 0.13 });
    else if (me != null) out.push({ key: "me", me: true, p: new THREE.Vector3(0, 0.47, 0.3).applyMatrix4(seatFrames[me].matrix), r: 0.13 });   // (on a computer: your avatar in your seat)
    return out;
  }
  function stepBall(b, dt, t, tg) {
    if (b.state === "rest") return;
    for (let sub = 0; sub < 4; sub++) {
      const h = dt / 4, was = b.p.y;
      b.v.y -= 9.8 * h; b.p.addScaledVector(b.v, h);
      const overTable = (b.p.x / A) ** 2 + (b.p.z / B) ** 2 < 1;
      const floor = overTable && was >= BALL_R - 0.01 ? BALL_R : -FLOOR_H + BALL_R;
      if (b.p.y < floor) {
        b.p.y = floor;
        if (b.v.y < -0.4) { b.v.y *= -0.5; b.v.x *= 0.8; b.v.z *= 0.8; ctx.sfx("chip"); }
        else { b.v.y = 0; const f = Math.exp(-h * 2.5); b.v.x *= f; b.v.z *= f; }   // (rolling, slowing down)
      }
      for (const o of tg) {
        if (b.hits.has(o.key) || (b.mine && o.me) || (!b.mine && o.seat === b.seat)) continue;
        const d = b.p.clone().sub(o.p); if (d.length() > o.r + BALL_R) continue;
        // a hit: it bounces off them, with a bonk
        const nrm = d.normalize(); b.v.addScaledVector(nrm, -1.4 * b.v.dot(nrm)).multiplyScalar(0.45); b.p.copy(o.p).addScaledVector(nrm, o.r + BALL_R + 0.002);
        ["h", "b"].forEach(k => b.hits.add(k + (o.seat ?? ""))); b.hits.add(o.key);
        ctx.sfx("bonk");
        if (o.david) david.bonk(t);
        if (o.me) { haptic(); (VIEW ? m => ctx.say?.(m) : m => say(m, 2.5, true))(`${b.from} hit you with a brown ball!`); }
        else if (b.mine) say(`You hit ${o.name}!`, 2, true);
      }
    }
    if (b.p.y <= BALL_R + 0.001 || b.p.y <= -FLOOR_H + BALL_R + 0.001) { if (Math.hypot(b.v.x, b.v.z) < 0.03) { b.state = "rest"; b.restT = t; } }
    if (b.p.y < -5) { b.state = "rest"; b.restT = t - 10; }
  }
  function stepBalls(t, dt) {
    const tg = targets(), seated = me != null && !VIEW && mode === "play";
    myBalls.forEach(b => {
      b.m.visible = seated;
      if (!seated) { b.state = "bowl"; return; }
      if (b.state === "bowl") b.p.copy(bowlSpot(me, b.k));
      else if (b.state === "fly" || b.state === "rest") {
        stepBall(b, dt, t, tg);
        if (b.state === "rest" && t - b.restT > 4) b.state = "bowl";   // (a few seconds after it stops, it's back in your bowl)
      }
      b.m.position.copy(b.p);
    });
    for (let i = flying.length - 1; i >= 0; i--) {
      const b = flying[i]; stepBall(b, dt, t, tg); b.m.position.copy(b.p);
      if ((b.state === "rest" && t - b.restT > 4) || t - b.born > 15) { table.remove(b.m); flying.splice(i, 1); }
    }
    for (let i = myThrows.length - 1; i >= 0; i--) if (now() - myThrows[i].t > 2.5) myThrows.splice(i, 1);
    // the bowls: at the seats of players in AR, with the balls that are still in them
    bowls.forEach((w, i) => {
      const s = view?.seats[i], on = !!(s && s.ar) && mode !== "place" && !(BJ && i === DEALER);
      w.b.visible = on; w.deco.forEach((m, k) => { m.visible = on && i !== me; });
    });
  }

  // ============================================================================
  // TABLE PROPS: a cigar on an ashtray and a can of Dawn Brew at every seat. Pick them up and bring them to your mouth
  // ============================================================================
  const CIG_L = 0.13, CIG_R = 0.0072, CAN_R = 0.031, CAN_H = 0.118;
  const PROP_HOME = { can: new THREE.Vector3(-0.215, 0, -0.035), tray: new THREE.Vector3(-0.225, 0, -0.15) };
  const leafTex = canvasTex(256, 64, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, "#6b3f1f"); grd.addColorStop(.5, "#8a5430"); grd.addColorStop(1, "#5a3218");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 70; k++) { g.strokeStyle = `rgba(${40 + Math.random() * 40},${20 + Math.random() * 20},8,${.15 + Math.random() * .25})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const x = Math.random() * w; g.moveTo(x, 0); g.lineTo(x + (Math.random() - .5) * 60, h); g.stroke(); }
  });
  const bandTex = canvasTex(256, 64, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, "#f7d774"); grd.addColorStop(.5, "#c8941e"); grd.addColorStop(1, "#8a6110");
    g.fillStyle = grd; g.fillRect(0, 0, w, h); g.fillStyle = "#3b1c78"; g.fillRect(0, h * .3, w, h * .4);
    g.fillStyle = "#ffd96b"; g.font = `900 ${h * .3}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("DAWN  ·  DAWN  ·  DAWN  ·  DAWN", w / 2, h / 2);
  });
  const canTex = canvasTex(512, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, 0);   // (round the can: lighter in the middle of each half)
    ["#2a1060", "#5b2bc0", "#3b1c78", "#2a1060", "#5b2bc0", "#3b1c78", "#2a1060"].forEach((c, k, a) => grd.addColorStop(k / (a.length - 1), c));
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = "#f2b100"; g.fillRect(0, 18, w, 10); g.fillRect(0, h - 28, w, 10);
    for (const cx of [w * .25, w * .75]) {
      pmark(g, cx, h * .36, 46, "#2a1060", "#f2b100");
      g.fillStyle = "#fff4d6"; g.font = `900 46px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("DAWN", cx, h * .62);
      g.fillStyle = "#ffd96b"; g.font = `900 34px ${FONT}`; g.fillText("BREW", cx, h * .77);
    }
  });
  const silver = new THREE.MeshStandardMaterial({ color: 0xd9dde3, metalness: .9, roughness: .28 });
  function makeCan() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(CAN_R, CAN_R, CAN_H * .86, 40, 1, true), new THREE.MeshStandardMaterial({ map: canTex, metalness: .55, roughness: .3 }));
    body.position.y = CAN_H * .5;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(CAN_R * .82, CAN_R, CAN_H * .07, 40), silver); top.position.y = CAN_H * .965;
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(CAN_R, CAN_R * .8, CAN_H * .07, 40), silver); bot.position.y = CAN_H * .035;
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0012, 0.018), silver); tab.position.set(0, CAN_H + 0.001, 0.006);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.0055, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x111111 })); hole.position.set(0, CAN_H + 0.0006, -0.016); hole.visible = false;
    [body, top, bot].forEach(m => { m.castShadow = true; m.receiveShadow = true; });
    g.add(body, top, bot, tab, hole); g.userData = { hole, level: 1, open: false };
    return g;
  }
  function makeCigar() {
    // along its own z: the lit end at +z, the end you put in your mouth at -z
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(CIG_R, CIG_R, CIG_L * .9, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: leafTex, roughness: .85 }));
    body.position.z = -CIG_L * .05;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(CIG_R, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), body.material); cap.position.z = -CIG_L * .5;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(CIG_R * 1.06, CIG_R * 1.06, 0.016, 20, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: bandTex, metalness: .5, roughness: .35 })); band.position.z = -CIG_L * .34;
    const ash = new THREE.Mesh(new THREE.CylinderGeometry(CIG_R * .98, CIG_R * .98, 0.012, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a948c, roughness: 1 })); ash.position.z = CIG_L * .44;
    const emberMat = new THREE.MeshStandardMaterial({ color: 0x331008, emissive: 0xff5a14, emissiveIntensity: .6, roughness: 1 });
    const ember = new THREE.Mesh(new THREE.CircleGeometry(CIG_R * .92, 20), emberMat); ember.position.z = CIG_L * .5 + 0.0002;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex(), color: 0xff7a2a, transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.setScalar(0.028); glow.position.z = CIG_L * .5 + 0.003;
    [body, band, ash].forEach(m => { m.castShadow = true; });
    g.add(body, cap, band, ash, ember, glow); g.userData = { emberMat, glow, heat: 0 };
    return g;
  }
  function makeTray() {
    const g = new THREE.Group(), glass = new THREE.MeshStandardMaterial({ color: 0x2a2140, metalness: .2, roughness: .15, transparent: true, opacity: .85 });
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.014, 32), glass); dish.position.y = 0.007; dish.castShadow = true; dish.receiveShadow = true;
    const well = new THREE.Mesh(new THREE.CircleGeometry(0.033, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4a4440, roughness: 1 })); well.position.y = 0.0145;
    g.add(dish, well); return g;
  }
  const smokeTexs = [];
  function smokeTex(v = 0) {
    if (smokeTexs.length) return smokeTexs[v % smokeTexs.length];
    for (let n = 0; n < 4; n++) smokeTexs.push(canvasTex(128, 128, (g, w) => {
      // many soft blobs of different sizes: a puff with wisps and holes in it, fading out toward its edge
      for (let k = 0; k < 26; k++) {
        const a = Math.random() * Math.PI * 2, r0 = Math.random() ** 0.7 * w * .26, x = w / 2 + Math.cos(a) * r0, y = w / 2 + Math.sin(a) * r0 * (0.7 + n * .1), r = w * (.06 + Math.random() * .16);
        const grd = g.createRadialGradient(x, y, 0, x, y, r); const al = .1 + Math.random() * .14 * (1 - r0 / (w * .3));
        grd.addColorStop(0, `rgba(255,255,255,${al})`); grd.addColorStop(.6, `rgba(255,255,255,${al * .4})`); grd.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = grd; g.fillRect(0, 0, w, w);
      }
    }));
    return smokeTexs[v % smokeTexs.length];
  }
  // each seat's props, at home: the can, and the cigar resting across the ashtray
  const props = Array.from({ length: SEATS }, (_, i) => {
    const tray = makeTray(), cigar = makeCigar(), can = makeCan();
    table.add(tray, cigar, can);
    const yaw = seatFrames[i].rotation.y;
    const trayP = V().copy(PROP_HOME.tray).applyMatrix4(seatFrames[i].matrix); tray.position.copy(trayP); tray.rotation.y = yaw;
    const homeCig = { p: V().copy(PROP_HOME.tray).add(new THREE.Vector3(0.022, 0.018, 0.01)).applyMatrix4(seatFrames[i].matrix), q: yawQ(yaw + 1.2).multiply(Q().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.06)) };
    const homeCan = { p: trackPose(i, CUP_ALONG).p.setY(0), q: yawQ(yaw + 0.6) };   // (in its holder in the racetrack)
    cigar.position.copy(homeCig.p); cigar.quaternion.copy(homeCig.q); can.position.copy(homeCan.p); can.quaternion.copy(homeCan.q);
    return { tray, cigar, can, homeCig, homeCan, anim: null, lastA: null, pf: 0, flyCan: 0 };
  });
  // smoke: soft puffs that rise, swirl, spread out and fade. All of it is one mesh drawn in a single call: each puff is a
  // camera-facing square whose place, size, turn, see-through-ness and picture come from per-puff numbers
  const SMOKE_N = 320, smoke = [];
  const smokeAtlas = canvasTex(256, 256, g => { for (let n = 0; n < 4; n++) g.drawImage(smokeTex(n).userData.canvas, (n % 2) * 128, (n >> 1) * 128, 128, 128); });
  const smokeGeo = new THREE.InstancedBufferGeometry(); smokeGeo.copy(new THREE.PlaneGeometry(1, 1)); smokeGeo.instanceCount = 0;
  const sOff = new THREE.InstancedBufferAttribute(new Float32Array(SMOKE_N * 3), 3), sLook = new THREE.InstancedBufferAttribute(new Float32Array(SMOKE_N * 4), 4);   // look: size, alpha, turn, picture + warm
  sOff.setUsage(THREE.DynamicDrawUsage); sLook.setUsage(THREE.DynamicDrawUsage); smokeGeo.setAttribute("iOff", sOff); smokeGeo.setAttribute("iLook", sLook);
  const smokeMesh = new THREE.Mesh(smokeGeo, new THREE.ShaderMaterial({
    uniforms: { map: { value: smokeAtlas } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 iOff; attribute vec4 iLook; varying vec2 vUv; varying float vA; varying float vWarm;
      void main() {
        float c = cos(iLook.z), s = sin(iLook.z); vec2 corner = mat2(c, s, -s, c) * position.xy * iLook.x;
        float pic = floor(iLook.w); vWarm = iLook.w - pic; vA = iLook.y;
        vUv = (uv + vec2(mod(pic, 2.0), floor(pic / 2.0))) * 0.5;
        vec4 mv = modelViewMatrix * vec4(iOff, 1.0); mv.xy += corner; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vA; varying float vWarm;
      void main() { float a = texture2D(map, vUv).a * vA; if (a < 0.003) discard; gl_FragColor = vec4(mix(vec3(0.80, 0.83, 0.88), vec3(0.87, 0.85, 0.88), vWarm), a); }`,
  }));
  smokeMesh.frustumCulled = false; smokeMesh.renderOrder = 2; table.add(smokeMesh);
  for (let k = 0; k < SMOKE_N; k++) smoke.push({ on: false });
  let smokeNext = 0;
  // drag: how fast it loses the push it came out with; lift: how fast it rises once it's slowed down
  function puff(p, vel, { life = 6, s0 = 0.008, s1 = 0.12, a = 0.3, warm = false, drag = 1.6, lift = 0.025 } = {}) {
    const o = smoke[smokeNext]; smokeNext = (smokeNext + 1) % SMOKE_N;
    o.p = p.clone(); o.v = vel.clone(); o.age = 0; o.life = life * (0.75 + Math.random() * .5); o.s0 = s0; o.s1 = s1 * (0.75 + Math.random() * .5); o.a = a * (0.8 + Math.random() * .4);
    o.rot = Math.random() * 6; o.spin = (Math.random() - .5) * .35; o.seed = Math.random() * 100; o.drag = drag; o.lift = lift * (0.7 + Math.random() * .6);
    o.pic = (Math.random() * 4) | 0; o.warm = warm ? 0.9 : 0; o.on = true;
  }
  function stepSmoke(dt, t) {
    let n = 0; const off = sOff.array, look = sLook.array;
    for (const o of smoke) {
      if (!o.on) continue;
      o.age += dt; const k = o.age / o.life;
      if (k >= 1) { o.on = false; continue; }
      // it loses its push, then hangs and rises slowly, curling in slow eddies that get wider as it spreads
      const v = o.v, p = o.p, dr = Math.exp(-dt * o.drag); v.x *= dr; v.y *= dr; v.z *= dr;
      const sw = (0.012 + k * 0.03) * dt;
      v.x += (Math.sin(p.y * 7 + t * 0.6 + o.seed) + Math.sin(p.z * 11 - t * 0.4)) * sw;
      v.z += (Math.cos(p.y * 6 - t * 0.5 + o.seed * 1.3) + Math.cos(p.x * 9 + t * 0.3)) * sw;
      v.y += (o.lift - v.y * 0.5) * dt;
      p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
      const size = o.s0 + (o.s1 - o.s0) * (1 - (1 - k) ** 2.2);
      // it thins out as it spreads, so it fades slowly and lingers
      const alpha = o.a * Math.min(1, o.age * 4) * (1 - k) ** 1.2 * Math.min(1, (o.s0 * 3 / size) ** 0.45 + 0.25);
      off[n * 3] = p.x; off[n * 3 + 1] = p.y; off[n * 3 + 2] = p.z;
      look[n * 4] = size; look[n * 4 + 1] = alpha; look[n * 4 + 2] = o.rot + o.spin * o.age; look[n * 4 + 3] = o.pic + o.warm;
      n++;
    }
    smokeGeo.instanceCount = n; smokeMesh.visible = n > 0;
    if (n) { sOff.needsUpdate = true; sLook.needsUpdate = true; }
  }
  const tipOf = cig => cig.localToWorld(new THREE.Vector3(0, 0, CIG_L * .5 + 0.003)).applyMatrix4(table.matrixWorld.clone().invert());
  // the lit end smokes a little all the time, and more when someone draws on it
  function stepCigar(cig, dt, drawing) {
    const u = cig.userData;
    u.heat += ((drawing ? 1 : 0) - u.heat) * Math.min(1, dt * (drawing ? 4 : 1.2));
    const flick = 0.85 + Math.sin(now() * 13 + cig.id) * .08 + Math.sin(now() * 31 + cig.id) * .05;
    u.emberMat.emissiveIntensity = (0.5 + u.heat * 3.2) * flick; u.glow.material.opacity = (0.22 + u.heat * .6) * flick; u.glow.scale.setScalar(0.024 + u.heat * 0.03);
    if (!cig.visible) return;
    u.acc = (u.acc || 0) + dt * (4.5 + u.heat * 11);
    while (u.acc > 1) { u.acc -= 1; puff(tipOf(cig), new THREE.Vector3((Math.random() - .5) * .012, 0.06 + Math.random() * .03, (Math.random() - .5) * .012), { life: 6, s0: 0.006, s1: 0.13 + u.heat * 0.05, a: 0.3 + u.heat * .12, drag: 0.4, lift: 0.05 }); }
  }
  // breathing out after a drag: a cloud from the mouth, pushed forward, then rising
  const exhales = [];
  function exhale(mouth, dir, strength) { exhales.push({ mouth: mouth.clone(), dir: dir.clone().normalize(), t0: now(), dur: 0.7 + strength * 0.7, strength }); ctx.sfx("puff"); }
  function stepExhales(t, dt) {
    for (let k = exhales.length - 1; k >= 0; k--) {
      const e = exhales[k], f = (t - e.t0) / e.dur;
      if (f >= 1) { exhales.splice(k, 1); continue; }
      e.acc = (e.acc || 0) + dt * (20 + 40 * e.strength) * (1 - f * 0.7);   // (about 30 to 50 big puffs a breath, at any frame rate)
      const n = Math.floor(e.acc); e.acc -= n;
      for (let j = 0; j < n; j++) {
        const sp = (0.38 + Math.random() * .3) * (1 - f * .65), spread = new THREE.Vector3((Math.random() - .5), (Math.random() - .5) * .5, (Math.random() - .5)).multiplyScalar(0.16 + f * 0.2);
        puff(e.mouth.clone().addScaledVector(e.dir, 0.01), e.dir.clone().add(spread).multiplyScalar(sp), { life: 9, s0: 0.02, s1: 0.36 + e.strength * 0.14, a: 0.42, warm: true, drag: 2.4, lift: 0.018 });
      }
    }
  }
  // between your index and middle fingers: the gap at the base of the two fingers
  function fingerSlot(H) {
    if (!H?.tracked) return null;
    const js = ["index-finger-phalanx-proximal", "index-finger-phalanx-intermediate", "middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate"].map(n => J(H, n));
    if (js.some(j => !j)) return null;
    const p = js.reduce((a, j) => a.add(j.getWorldPosition(V())), V()).multiplyScalar(0.25);
    return new THREE.Matrix4().compose(p, J(H, "wrist").getWorldQuaternion(Q()), ONE);
  }
  // in AR: bring the end of the cigar to your mouth to draw on it; take it away to breathe out. Tip the can up at your lips to drink
  function stepMyProps(t, dt) {
    if (VIEW || me == null || mode !== "play") return;
    dt = dtNow;   // (real time, so a slow frame rate doesn't slow down the smoking and drinking)
    const P = props[me], mouthW = camera.localToWorld(new THREE.Vector3(0, -0.075, -0.045)), tq = table.getWorldQuaternion(Q()).invert();
    const heldCig = hands.some(H => H.tracked && H.holding?.which === "cigar"), heldCan = hands.some(H => H.tracked && H.holding?.which === "can");
    if (P.inMouth) {
      // in your mouth with your hands free: it moves with your head, glows as you breathe through it, and now and then you let out some smoke
      new THREE.Matrix4().copy(table.matrixWorld).invert().multiply(camera.matrixWorld).multiply(P.inMouth).decompose(P.cigar.position, P.cigar.quaternion, V());
      P.drawing = true; P.mouthT += dt;
      if (P.mouthT > 6.5) { P.mouthT = 0; const fwd = camera.getWorldDirection(V()).applyQuaternion(tq).add(new THREE.Vector3(0.25, -0.1, 0)); exhale(toTable(mouthW), fwd, 0.4); P.pf++; }
      P.wasIn = false; P.draw = 0;
    }
    if (P.inFingers) {
      const slot = fingerSlot(P.inFingers.H);
      if (!slot) { P.inFingers = null; flyObj(P.cigar, P.homeCig.p, P.homeCig.q, 0.45); }   // (that hand went out of view: back on the ashtray)
      else new THREE.Matrix4().copy(table.matrixWorld).invert().multiply(slot).multiply(P.inFingers.offset).decompose(P.cigar.position, P.cigar.quaternion, V());
    }
    const inMouth = !P.inMouth && (heldCig || !!P.inFingers) && P.cigar.localToWorld(new THREE.Vector3(0, 0, -CIG_L / 2)).distanceTo(mouthW) < 0.055;
    if (inMouth) { if (!P.wasIn) haptic(); P.draw = Math.min(3, (P.draw || 0) + dt); }
    else if (P.wasIn && P.draw > 0.35) {
      const fwd = camera.getWorldDirection(V()).applyQuaternion(tq).add(new THREE.Vector3(0, 0.12, 0));
      exhale(toTable(mouthW).addScaledVector(fwd.clone().normalize(), 0.035), fwd, Math.min(1, P.draw / 2)); P.pf++; P.draw = 0;
    } else if (!inMouth) P.draw = 0;
    if (!P.inMouth) { P.wasIn = inMouth; P.drawing = inMouth; }
    P.sipping = false;
    if (heldCan) {
      const c = P.can.userData, top = P.can.localToWorld(new THREE.Vector3(0, CAN_H, 0)), upY = new THREE.Vector3(0, 1, 0).applyQuaternion(P.can.getWorldQuaternion(Q())).y;
      if (top.distanceTo(mouthW) < 0.075 && upY < 0.6) {
        if (c.level > 0) { P.sipping = true; c.level = Math.max(0, c.level - dt * 0.07); P.sipT = (P.sipT || 0) + dt; if (P.sipT > 0.8) { P.sipT = 0; ctx.sfx("sip"); haptic(); } }
        else if (!P.saidEmpty) { P.saidEmpty = true; say("Empty! Put it down and you'll get a fresh Dawn Brew", 3); }
      }
    }
  }
  // a still player (on a computer) smokes or drinks: the prop goes up to their face and back
  const stillMouth = i => new THREE.Vector3(0, 0.42, 0.21).applyMatrix4(seatFrames[i].matrix);   // (their head is at (0, 0.47, 0.3) in their seat)
  function stepPropAnim(i, t) {
    const P = props[i], a = P.anim; if (!a) return false;
    const f = t - a.t0, mouth = stillMouth(i), yaw = seatFrames[i].rotation.y, fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(yawQ(yaw));
    const up = f < 0.8 ? ease(f / 0.8) : f < 2.4 ? 1 : f < 3.2 ? 1 - ease((f - 2.4) / 0.8) : 0;
    if (a.kind === "smoke") {
      // the end in their mouth goes to their mouth; the cigar points out and a little down
      const q = yawQ(yaw + Math.PI).multiply(Q().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.25));
      const atMouth = mouth.clone().add(new THREE.Vector3(0, 0, -CIG_L * .5).applyQuaternion(q).negate());
      P.cigar.position.lerpVectors(P.homeCig.p, atMouth, up); P.cigar.quaternion.slerpQuaternions(P.homeCig.q, q, up);
      a.drawing = f > 0.8 && f < 2.4;
      if (f >= 2.5 && !a.out) { a.out = true; exhale(mouth, fwd.clone().add(new THREE.Vector3(0, 0.15, 0)), 0.8); }
    } else {
      const tilt = f < 0.8 ? 0 : f < 1.2 ? ease((f - 0.8) / 0.4) : f < 2.2 ? 1 : f < 2.6 ? 1 - ease((f - 2.2) / 0.4) : 0;
      const q = yawQ(yaw).multiply(Q().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt * 1.9));
      const atMouth = mouth.clone().add(new THREE.Vector3(0, -CAN_H * 0.95, 0.025).applyQuaternion(q));
      P.can.position.lerpVectors(P.homeCan.p, atMouth, up); P.can.quaternion.slerpQuaternions(P.homeCan.q, q, up);
      if (f > 1.3 && !a.s1) { a.s1 = true; ctx.sfx("sip"); } if (f > 1.8 && !a.s2) { a.s2 = true; ctx.sfx("sip"); }
    }
    if (f > 3.3) { P.anim = null; if (a.kind === "smoke") { P.cigar.position.copy(P.homeCig.p); P.cigar.quaternion.copy(P.homeCig.q); } else { P.can.position.copy(P.homeCan.p); P.can.quaternion.copy(P.homeCan.q); } }
    return true;
  }

  // ============================================================================
  // OTHER PLAYERS: a simple body with a photo of their equipped Dawn as the face, their name, and their live hands
  // ============================================================================
  const remotes = new Map();   // seat -> avatar
  const KIT = HandKit(THREE);
  const handLook = v => { const o = { model: "hand-none", acc: "handacc-none" }; if (v && HAND_MODELS.includes(v[0])) o.model = v[0]; if (v && HAND_ACCS.includes(v[1])) o.acc = v[1]; return o; };
  const sphereGeo = new THREE.SphereGeometry(1, 12, 8), boneGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  function makeAvatar(seat, name) {
    const color = new THREE.Color(PLAYER_COLORS[seat % PLAYER_COLORS.length]);
    const g = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ color, roughness: .55, emissive: color.clone().multiplyScalar(.18) });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 16), skin); head.scale.set(.92, 1.08, 1); head.castShadow = true;
    // their face: a photo of the Dawn they have equipped, in a frame of their color
    const photoMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const photo = new THREE.Mesh(new THREE.CircleGeometry(0.085, 40), photoMat); photo.position.set(0, 0, -0.1); photo.rotation.y = Math.PI;
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.087, 0.007, 8, 40), skin); frame.position.copy(photo.position);
    // a green glow round their face while they talk in the voice chat
    const talk = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.009, 8, 48), new THREE.MeshBasicMaterial({ color: 0x3ee08a, transparent: true, opacity: .9, toneMapped: false }));
    talk.position.copy(photo.position); talk.visible = false;
    const headG = new THREE.Group(); headG.add(head, photo, frame, talk);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.28, 6, 16), new THREE.MeshStandardMaterial({ color: color.clone().multiplyScalar(.55), roughness: .8, transparent: true, opacity: .85 }));
    body.scale.set(1.15, 1, .62); body.castShadow = true;
    const tag = label(name, { size: 0.04 }); tag.position.y = 0.2;
    headG.add(tag);
    g.add(headG, body);
    // their hands: the model and accessory they have on (from the Store), rebuilt when they change it
    const hands = [0, 1].map(() => ({ model: null, key: "" }));
    const cards = [makeCard(), makeCard()]; cards.forEach(c => { c.visible = false; });
    table.add(g);
    return { seat, name, g, headG, body, tag, hands, cards, color, samples: [], held: [false, false], photoMat, pic: "", talk };
  }
  // only pictures from the game itself (images/...), never an address someone else sends
  const PIC_OK = /^images\/[\w\-./]+\.(jpe?g|png|gif|webp)$/i;
  const picTex = {};
  function setPic(a, pic) {
    a.pic = pic;
    if (!pic || !PIC_OK.test(pic) || pic.includes("..")) { a.photoMat.map = null; a.photoMat.color.copy(a.color); a.photoMat.needsUpdate = true; return; }
    if (!picTex[pic]) picTex[pic] = loadImg(pic).then(img => img && canvasTex(256, 256, (g, w) => { const k = Math.max(w / img.width, w / img.height); g.drawImage(img, w / 2 - img.width * k / 2, w * .42 - img.height * k * .42, img.width * k, img.height * k); }));
    picTex[pic].then(t => { if (a.pic !== pic || !t) return; a.photoMat.map = t; a.photoMat.color.set(0xffffff); a.photoMat.needsUpdate = true; });
  }
  function dropAvatar(a) { table.remove(a.g); a.cards.forEach(c => table.remove(c)); a.hands.forEach(H => H.model?.dispose()); }
  const unpack = (arr, i, s = 1000) => new THREE.Vector3(arr[i] / s, arr[i + 1] / s, arr[i + 2] / s);
  const unq = (arr, i) => new THREE.Quaternion(arr[i] / 1e4, arr[i + 1] / 1e4, arr[i + 2] / 1e4, arr[i + 3] / 1e4).normalize();
  // where an avatar is drawn: 0.12 s behind the newest data, sliding smoothly between the last two updates
  function stepAvatar(a, t) {
    const s = a.samples; if (!s.length) { a.g.visible = false; return; }
    a.g.visible = true;
    const rt = t - 0.15; let s0 = s[0], s1 = s[s.length - 1];
    for (let i = s.length - 1; i > 0; i--) if (s[i - 1].t <= rt) { s0 = s[i - 1]; s1 = s[i]; break; }
    const k = s1.t > s0.t ? clamp((rt - s0.t) / (s1.t - s0.t), 0, 1) : 1, P0 = s0.p, P1 = s1.p;
    if (P1.d !== a.pic) setPic(a, P1.d);
    if (!P1.h) {
      // a player on a computer at a mixed table: they sit still in their seat, looking at the table
      const f = seatFrames[a.seat], yq = yawQ(f.rotation.y);
      const hp = new THREE.Vector3(0, 0.47, 0.3).applyMatrix4(f.matrix);
      a.headG.position.copy(hp); a.headG.quaternion.copy(yq).multiply(Q().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.3));
      a.body.position.set(hp.x, hp.y - 0.42, hp.z).add(new THREE.Vector3(0, 0, 0.06).applyQuaternion(yq)); a.body.quaternion.copy(yq);
    }
    if (P1.h) {
      const hp = unpack(P0.h, 0).lerp(unpack(P1.h, 0), k), hq = unq(P0.h, 3).slerp(unq(P1.h, 3), k);
      a.headG.position.copy(hp); a.headG.quaternion.copy(hq);
      const e = new THREE.Euler().setFromQuaternion(hq, "YXZ");
      a.body.position.set(hp.x, hp.y - 0.42, hp.z).add(new THREE.Vector3(0, 0, 0.06).applyQuaternion(yawQ(e.y)));
      a.body.quaternion.copy(yawQ(e.y));
    }
    const hl = handLook(P1.hk), hkey = hl.model + "|" + hl.acc;
    ["l", "r"].forEach((side, hi) => {
      const H = a.hands[hi], j0 = P0[side], j1 = P1[side];
      if (H.key !== hkey) { if (H.model) { a.g.remove(H.model.group); H.model.dispose(); } H.model = KIT.make(hl.model, hl.acc, { tint: a.color, renderer, lod: true }); H.key = hkey; a.g.add(H.model.group); }
      if (!j1 || j1.length !== 75) { H.model.group.visible = false; return; }
      H.model.group.visible = true;
      const pts = [];
      for (let j = 0; j < 25; j++) pts.push(j0 && j0.length === 75 ? unpack(j0, j * 3).lerp(unpack(j1, j * 3), k) : unpack(j1, j * 3));
      H.model.update(pts);
    });
    // the cards they're holding (face down: nobody sees them until the showdown)
    a.held = [false, false];
    (P1.c || []).forEach((c, ci) => {
      if (!c || ci > 1) return;
      const c0 = P0.c && P0.c[ci];
      a.held[ci] = true;
      const card = a.cards[ci]; card.visible = true;
      card.position.copy(c0 ? unpack(c0, 0).lerp(unpack(c, 0), k) : unpack(c, 0));
      card.quaternion.copy(c0 ? unq(c0, 3).slerp(unq(c, 3), k) : unq(c, 3));
    });
    // their cigar and Dawn Brew: where they're holding them, and their smoke
    const PR = props[a.seat];
    if (P1.pr) {
      [["cigar", 0, "homeCig"], ["can", 1, "homeCan"]].forEach(([w, ix, home]) => {
        const o = PR[w], v1 = P1.pr[ix], v0 = P0.pr && P0.pr[ix];
        if (v1) { o.position.copy(v0 ? unpack(v0, 0).lerp(unpack(v1, 0), k) : unpack(v1, 0)); o.quaternion.copy(v0 ? unq(v0, 3).slerp(unq(v1, 3), k) : unq(v1, 3)); }
        else if (!PR.anim) { o.position.copy(PR[home].p); o.quaternion.copy(PR[home].q); }
      });
      PR.drawing = !!P1.pr[3];
      if (a.pf == null) a.pf = P1.pr[2];
      else if (P1.pr[2] > a.pf) {
        a.pf = P1.pr[2];
        const inv = table.matrixWorld.clone().invert(), m = a.headG.localToWorld(new THREE.Vector3(0, -0.06, -0.11)).applyMatrix4(inv);
        const dir = new THREE.Vector3(0, 0.12, -1).applyQuaternion(a.headG.getWorldQuaternion(Q())).applyQuaternion(table.getWorldQuaternion(Q()).invert());
        exhale(m, dir, 0.8);
      }
    } else PR.drawing = false;
    // a player on a computer pressed Smoke a Cigar or Drink a Dawn Brew
    const act = P1.a;
    if (a.lastA === undefined) a.lastA = act ? act[1] : -1;
    else if (act && act[1] !== a.lastA) { a.lastA = act[1]; PR.anim = { kind: act[0] === "drink" ? "drink" : "smoke", t0: t }; }
    // chips in their hands
    (P1.hc || []).forEach(hc => { if (!hc) return; const p = unpack(hc, 0); for (let j = 0; j < Math.min(hc[3], 12); j++) chipDraw.push([hc[4] | 0, p.clone().setY(p.y + j * CHIP_T), Q()]); });
  }

  // ============================================================================
  // YOUR HANDS: tracked by the Quest. Drawn invisibly so cards and chips go behind your real fingers
  // ============================================================================
  // (it writes clear pixels, so the passthrough shows your real hand in front of anything behind it)
  const occluder = new THREE.MeshBasicMaterial({ colorWrite: false });
  let occlusion = true; try { occlusion = localStorage.getItem("dawn-ar-occlusion") !== "off"; } catch { /* private */ }
  // your hand model and accessories: everyone else always sees them on your hands, live. On your OWN hands they're
  // hidden unless you turn them on on the table screen, so nothing gets in the way of your real hands
  let myLook = false; try { myLook = localStorage.getItem("dawn-ar-myhands") === "on"; } catch { /* private */ }
  const hands = VIEW ? [] : [0, 1].map(i => {
    const group = renderer.xr.getHand(i); scene.add(group);
    const occ = new THREE.InstancedMesh(sphereGeo, occluder, 25 + BONES.length); occ.renderOrder = -1; occ.frustumCulled = false; scene.add(occ);
    const H = { i, group, occ, side: null, tracked: false, pinch: false, grip: false, pinchPt: V(), prevPt: V(), vel: V(), frame: new THREE.Matrix4(), holding: null,
      tip: V(), tipPrevY: 1, taps: [], local: V(), palmN: V() };
    group.addEventListener("connected", e => {
      H.side = e.data.handedness; H.src = e.data;
      // a ray from your hand into the room, to aim where the table goes
      H.hit = null; session.requestHitTestSource?.({ space: e.data.targetRaySpace })?.then(s => { H.hit = s; }).catch(() => {});
    });
    group.addEventListener("disconnected", () => { H.tracked = false; H.side = null; release(H, true); });
    return H;
  });
  const J = (H, name) => H.group.joints?.[name];
  const tmpV = V(), tmpQ = Q();
  function readHand(H, dt) {
    const wrist = J(H, "wrist"), th = J(H, "thumb-tip"), ix = J(H, "index-finger-tip");
    H.tracked = !!(wrist && th && ix && J(H, "pinky-finger-tip") && wrist.visible !== false && H.side);
    if (!H.tracked) { H.occ.visible = false; if (H.view) H.view.group.visible = false; return; }
    const tp = th.getWorldPosition(V()), ip = ix.getWorldPosition(V()), d = tp.distanceTo(ip);
    H.prevPt.copy(H.pinchPt); H.pinchPt.addVectors(tp, ip).multiplyScalar(.5);
    H.vel.lerp(V().subVectors(H.pinchPt, H.prevPt).divideScalar(Math.max(dt, 1e-3)), 0.35);
    const vh = H.velHist || (H.velHist = []); vh.push([now(), H.vel.clone()]); while (vh.length && now() - vh[0][0] > 0.2) vh.shift();   // (for throws)
    const wasPinch = H.pinch; H.pinch = H.pinch ? d < 0.045 : d < 0.025;
    // a fist: the middle and ring fingertips curled in near the palm
    const wp = wrist.getWorldPosition(V()), mt = J(H, "middle-finger-tip").getWorldPosition(V()), rt2 = J(H, "ring-finger-tip").getWorldPosition(V()), mm = J(H, "middle-finger-metacarpal").getWorldPosition(V());
    const wasGrip = H.grip; H.grip = H.grip ? (mt.distanceTo(mm) < 0.07 && rt2.distanceTo(mm) < 0.075) : (mt.distanceTo(mm) < 0.055 && rt2.distanceTo(mm) < 0.06);
    H.frame.compose(H.pinch || !H.grip ? H.pinchPt : mm.clone().lerp(mt, .5), wrist.getWorldQuaternion(Q()), ONE);
    H.tip.copy(ip);
    // which way the palm faces (for the wrist menu)
    const ix0 = J(H, "index-finger-metacarpal").getWorldPosition(V()), pk0 = J(H, "pinky-finger-metacarpal").getWorldPosition(V());
    H.palmN.crossVectors(V().subVectors(ix0, wp), V().subVectors(pk0, wp)).normalize(); if (H.side === "left") H.palmN.negate();
    // the invisible copy of your hand
    let n = 0; const pts = JOINTS.map(name => J(H, name)?.getWorldPosition(V()) || wp.clone());
    // (a little bigger than your fingers, so nothing peeks over them)
    pts.forEach((p, j) => { const r = (J(H, JOINTS[j])?.jointRadius || 0.008) * 1.3; M4.compose(p, tmpQ.identity(), new THREE.Vector3(r, r, r)); H.occ.setMatrixAt(n++, M4); });
    BONES.forEach(([x, y]) => { const p = pts[x], q2 = pts[y]; M4.compose(V().addVectors(p, q2).multiplyScalar(.5), tmpQ.identity(), new THREE.Vector3(.011, .011, .011)); H.occ.setMatrixAt(n++, M4); });
    // your hand look from the Store: a model over your real hand, or just the accessory
    // (window.__dawnShowHands draws your own whole hand, for pictures of the game; players see their real hands)
    const mh = handLook(ctx.myHand ? [ctx.myHand().model, ctx.myHand().acc] : null), show = window.__dawnShowHands === true;
    const own = show || (myLook && (mh.model !== "hand-none" || mh.acc !== "handacc-none")), mkey = mh.model + "|" + mh.acc + "|" + show + "|" + own;
    if (H.lookKey !== mkey) {
      if (H.view) { scene.remove(H.view.group); H.view.dispose(); H.view = null; }
      if (own) { H.view = KIT.make(mh.model, mh.acc, { renderer, accOnly: mh.model === "hand-none" && !show }); scene.add(H.view.group); }
      H.lookKey = mkey;
    }
    if (H.view) { H.view.group.visible = true; H.view.update(pts); }
    H.occ.count = n; H.occ.instanceMatrix.needsUpdate = true; H.occ.visible = occlusion && !(H.view && (mh.model !== "hand-none" || show));
    if (H.pinch && !wasPinch) onPinch(H, "pinch");
    else if (H.grip && !wasGrip && !H.pinch && !H.holding) onPinch(H, "grip");
    if (!H.pinch && wasPinch && H.holding?.by === "pinch") release(H);
    if (!H.grip && wasGrip && H.holding?.by === "grip") release(H);
  }
  const toTable = (p, out = V()) => table.worldToLocal(out.copy(p));
  const handTableFrame = H => new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().copy(table.matrixWorld).invert(), H.frame);
  const other = H => hands[1 - H.i];

  // ============================================================================
  // GAME STATE (from the Pi)
  // ============================================================================
  let view = null, me = null, mode = "place", stopped = false, sending = false;
  let myCards = [], boardCards = [], dealtHand = -1, shownBoard = 0, prevView = null;
  let pending = 0, pendingSince = 0, awaySince = 0, prefold = false, message = "", messageUntil = 0, lastTurnSeen = -1;
  const SEAT_CARDS = Array.from({ length: SEATS }, () => [null, null]);   // cards dealt to each seat (others' are face down)
  function seatCards(i) { if (!SEAT_CARDS[i][0]) SEAT_CARDS[i] = [makeCard(), makeCard()].map(c => { c.visible = false; return c; }); return SEAT_CARDS[i]; }
  for (let k = 0; k < 5; k++) { const c = makeCard(); c.visible = false; boardCards.push(c); }
  const myTurn = () => view && me != null && view.toAct === me && view.options;
  const mySeat = () => view && me != null ? view.seats[me] : null;
  const inHand = () => { if (BJ) return false; const s = mySeat(); return s && s.inHand && !s.folded && s.cards && s.cards.length === 2; };

  async function poll() {
    if (stopped) return;
    try {
      const v = await ctx.call(`/poker/state?table=${ctx.tableId}`);
      if (v.version !== view?.version) applyState(view, v);
      view = v; view.at = now();
    } catch (e) { say(e.message, 3); }
    setTimeout(poll, 450);
  }
  function applyState(old, v) { applyState0(old, v); try { dressAll(v); } catch (e) { console.warn(e); } }
  // everyone's cards in their own deck; the board, the dealer's cards and the shoe in the host's; the host's felt on the table
  function dressAll(v) {
    const hostDeck = v.host != null && v.seats[v.host] ? v.seats[v.host].deck : "deck-classic";
    for (let i = 0; i < SEATS; i++) {
      const d = BJ && i === DEALER ? hostDeck : v.seats[i]?.deck || "deck-classic";
      (SEAT_CARDS[i] || []).forEach(c => setDeck(c, d)); (BJ_CARDS[i] || []).forEach(c => setDeck(c, d));
    }
    if (me != null && !BJ) myCards.forEach(c => setDeck(c, v.seats[me]?.deck));
    boardCards.forEach(c => setDeck(c, hostDeck));
    deck.material = [edgeMat, edgeMat, backMatFor(hostDeck), edgeMat, edgeMat, edgeMat];
    const f = v.felt || "felt-classic";
    if (f !== feltId) { feltId = f; const u = feltTex.userData; u.g.setTransform(u.canvas.width / u.w, 0, 0, u.canvas.height / u.h, 0, 0); drawFelt(u.g, u.w, u.h); feltTex.needsUpdate = true;
      if (TLk) rail.material.color.set(TLk.railColor(f)).multiplyScalar(.6); }
  }
  function applyState0(old, v) {
    if (BJ) return applyBJ(old, v);
    BB = v.bb; me = v.me;
    const t = now();
    // a new hand: the cards fly out of the deck to everyone, one at a time round the table, twice
    if (v.hand !== dealtHand && v.phase !== "waiting" && v.seats.some(s => s && s.inHand)) {
      dealtHand = v.hand; shownBoard = 0; prefold = false; pending = 0;
      boardCards.forEach(c => { c.visible = false; setFace(c, "??"); c.userData.fly = null; });
      const order = []; for (let k = 1; k <= SEATS; k++) { const i = (v.button + k) % SEATS; if (v.seats[i]?.inHand) order.push(i); }
      let n = 0;
      for (let round = 0; round < 2; round++) for (const i of order) {
        const c = seatCards(i)[round]; c.userData.held = null; c.userData.mucked = false;
        setFace(c, i === me ? (v.seats[i].cards[round] || "??") : "??");
        c.position.copy(deckSpot).setY(0.02); c.quaternion.copy(deck.quaternion); c.userData.shownBeforeFly = false; c.visible = false;
        flyCard(c, slotPose(i, round), { dur: 0.5, delay: n * 0.16, arc: 0.06, spin: Math.PI * 2 }); david.reach(slotPose(i, round).p, n * 0.16 - 0.1);
        const d = n * 160; setTimeout(() => ctx.sfx("card"), d); n++;
      }
      for (let i = 0; i < SEATS; i++) if (!order.includes(i) && SEAT_CARDS[i][0]) SEAT_CARDS[i].forEach(c => { c.visible = false; });
    }
    // my real cards (they're known once dealt)
    if (me != null && v.seats[me]?.cards?.length === 2) seatCards(me).forEach((c, k) => setFace(c, v.seats[me].cards[k]));
    // the board: flop, turn, river turn over as they come
    for (let k = shownBoard; k < v.board.length; k++) {
      const c = boardCards[k]; setFace(c, v.board[k]);
      c.position.copy(deckSpot).setY(0.02); c.quaternion.copy(FLAT_DOWN); c.userData.shownBeforeFly = false; c.visible = false;
      const delay = (k - shownBoard) * 0.25 + (k >= 3 ? 0 : 0);
      flyCard(c, boardPose(k), { dur: 0.55, delay, arc: 0.08 }); david.reach(boardPose(k).p, delay - 0.1);
      setTimeout(() => ctx.sfx("card"), delay * 1000);
    }
    shownBoard = v.board.length;
    // folded: their cards go to the muck
    v.seats.forEach((s, i) => {
      if (!s || !SEAT_CARDS[i][0]) return;
      if (s.folded && !SEAT_CARDS[i][0].userData.mucked) SEAT_CARDS[i].forEach((c, k) => { c.userData.mucked = true; c.userData.held = null; flyCard(c, { p: new THREE.Vector3(k * 0.02 - 0.01, CARD_T / 2 + 0.001 * i, -0.17 + k * 0.01), q: yawQ(Math.random() * 6) }, { dur: 0.45, arc: 0.05 }); c.userData.onLand = () => { setTimeout(() => { c.visible = false; }, 1200); }; });
      // showdown: cards turn face up where they are
      if (s.cards && s.cards.length === 2 && s.cards[0] !== "??" && i !== me && v.phase === "showdown") SEAT_CARDS[i].forEach((c, k) => { setFace(c, s.cards[k]); if (!c.userData.shown) { c.userData.shown = true; const sp = slotPose(i, k); flyCard(c, { p: sp.p, q: sp.q.multiply(FLAT_UP) }, { dur: 0.5, arc: 0.06 }); } });
      if (v.phase !== "showdown") SEAT_CARDS[i].forEach(c => { c.userData.shown = false; });
    });
    if (me != null && v.phase === "showdown" && inHandAtShow(v) && v.results?.some(r => r.hand)) seatCards(me).forEach((c, k) => { if (!c.userData.shown && !c.userData.held) { c.userData.shown = true; const sp = slotPose(me, k); flyCard(c, { p: sp.p, q: sp.q.multiply(FLAT_UP) }, { dur: 0.5, arc: 0.06 }); } });
    // chips: new bets slide from the stacks to the line; at the end of a round they slide into the pot; the pot goes to the winner
    if (old) {
      v.seats.forEach((s, i) => {
        const o = old.seats[i]; if (!s || !o) return;
        if (s.bet > o.bet && i !== me) { slideChips(s.bet - o.bet, seatSpot(i, "chips"), seatSpot(i, "bet")); ctx.sfx("chip"); }
        if (s.bet < o.bet && o.bet > 0) slideChips(o.bet, seatSpot(i, "bet"), new THREE.Vector3(0, 0, -0.08), 0.15);
      });
      if (v.results?.length && !old.results?.length) {
        v.results.forEach((r, n) => slideChips(r.amount, new THREE.Vector3(0, 0, -0.08), seatSpot(r.seat, "chips"), 0.6 + n * .3));
        setTimeout(() => ctx.sfx("chips", 8), 700);
        const top = v.results[0]; say(`${top.name} wins ${fmt(top.amount)}${top.hand ? " with " + top.hand : ""}`, 5, true);
      }
      const s = v.seats[me];
      if (s && old.seats[me] && s.last && s.last !== old.seats[me].last && /fold|check|call|bet|raise|all/i.test(s.last)) haptic();
    }
    if (me != null && v.toAct === me && lastTurnSeen !== v.version && (!old || old.toAct !== me)) { lastTurnSeen = v.version; ctx.sfx("notice"); say(v.options?.canCheck ? "Your turn: tap the table twice to check, or bet" : `Your turn: ${fmt(v.options?.toCall || 0)} to call`, 3); haptic(); }
    if (me == null || v.phase === "waiting" || v.phase === "showdown" || v.hand !== dealtHand) prefold = false;
    if (prefold && me != null && v.toAct === me) { prefold = false; act("fold"); }
    if (me != null && v.seats[me]?.out && !(old?.seats[me]?.out)) say("You're sitting out. Poke I'm Back on the screen by your seat", 5);
    prevView = v;
  }
  // ---------- DAWN JACK: cards are dealt face up in front of each player; the dealer's hole card turns over later ----------
  const BJ_CARDS = Array.from({ length: SEATS }, () => []), bjGone = [];
  let bjRound = -1;
  function bjPose(i, k, up = true) {
    const f = seatFrames[i], p = new THREE.Vector3(-0.03 + k * 0.024, CARD_T / 2 + k * 0.0008, k * 0.004).add(SPOT.cards).applyMatrix4(f.matrix);
    return { p, q: up ? yawQ(f.rotation.y).multiply(FLAT_UP) : yawQ(f.rotation.y) };
  }
  function bjSweep(instant) {
    BJ_CARDS.forEach(arr => {
      arr.forEach((c, k) => {
        if (instant) { table.remove(c); return; }
        c.userData.shownBeforeFly = true; bjGone.push(c);
        c.userData.onLand = () => { table.remove(c); bjGone.splice(bjGone.indexOf(c), 1); };
        flyCard(c, { p: deckSpot.clone().setY(0.02 + k * 0.001), q: deck.quaternion.clone() }, { dur: 0.5, delay: k * 0.05, arc: 0.07 });
      });
      arr.length = 0;
    });
  }
  const bjWords = (v, r) => r.amount > 0 ? `${/^Blackjack/.test(r.hand) ? "Blackjack! " : ""}You win ${fmt(r.amount)}` : r.amount < 0 ? `${r.hand}: you lose ${fmt(-r.amount)}` : "Push: your bet comes back";
  function applyBJ(old, v) {
    BB = v.bb; me = v.me;
    const live = v.phase === "playing" || v.phase === "dealer" || v.phase === "done";
    if (!live) { if (BJ_CARDS.some(a => a.length)) bjSweep(false); }
    else {
      if (v.hand !== bjRound) { bjSweep(!old); bjRound = v.hand; }
      // new cards fly out of the shoe, round the table in turn: the players, then the dealer
      const hs = { [DEALER]: v.dealer };
      v.seats.forEach((st, i) => { if (st && i !== DEALER && st.cards?.length) hs[i] = st.cards; });
      const order = [0, 1, 2, 4, 5, DEALER].filter(i => hs[i]);
      let n = 0;
      const most = Math.max(0, ...order.map(i => hs[i].length));
      for (let k = 0; k < most; k++) for (const i of order) {
        const code = hs[i][k]; if (!code) continue;
        let c = BJ_CARDS[i][k];
        if (!c) {
          c = makeCard(); BJ_CARDS[i][k] = c; setFace(c, code);
          c.position.copy(deckSpot).setY(0.02); c.quaternion.copy(deck.quaternion); c.visible = false; c.userData.shownBeforeFly = false;
          flyCard(c, bjPose(i, k, code !== "??"), { dur: 0.5, delay: n * 0.2, arc: 0.06, spin: Math.PI * 2 }); david.reach(bjPose(i, k).p, n * 0.2 - 0.1);
          const d = n * 200; setTimeout(() => ctx.sfx("card"), d); n++;
        } else if (c.userData.code !== code) {   // the dealer turns over the hidden card
          setFace(c, code); flyCard(c, bjPose(i, k, true), { dur: 0.45, arc: 0.07, delay: n * 0.2 }); ctx.sfx("card"); n++;
        }
      }
    }
    if (old) {
      v.seats.forEach((st, i) => { const o = old.seats[i]; if (st && o && st.bet > o.bet && i !== me) { slideChips(st.bet - o.bet, seatSpot(i, "chips"), seatSpot(i, "bet")); ctx.sfx("chip"); } });
      // paying out: losing bets go to the dealer; wins come from the dealer, and the bet and the win go back to the player
      if (v.results?.length && !old.results?.length) {
        const dSpot = seatSpot(DEALER, "cards");
        v.results.forEach(r => {
          const b = seatSpot(r.seat, "bet"), c = seatSpot(r.seat, "chips");
          if (r.amount < 0) slideChips(r.bet, b, dSpot);
          else { slideChips(r.bet, b, c); if (r.amount > 0) slideChips(r.amount, dSpot, c, 0.15); }
        });
        setTimeout(() => ctx.sfx("chips", 8), 300);
        const mine = v.results.find(r => r.seat === me);
        if (mine) { say(bjWords(v, mine), 4, true); if (mine.amount > 0) haptic(); }
        else { const best = v.results.filter(r => r.amount > 0).sort((a, b) => b.amount - a.amount)[0]; if (best) say(`${best.name} wins ${fmt(best.amount)}`, 3); }
      }
      if (me != null && v.phase === "betting" && old.phase !== "betting") say(v.seats[me]?.out ? "Bets are open. You're sitting out" : "Place your bet: chips in your circle", 3);
    }
    if (me != null && v.toAct === me && lastTurnSeen !== v.version && (!old || old.toAct !== me)) {
      lastTurnSeen = v.version; ctx.sfx("notice"); haptic();
      say(`Your turn: ${v.options?.total}. Tap twice to hit, wave over your cards to stand${v.options?.canDouble ? ", or add chips to double down" : ""}`, 4);
    }
    if (me != null && v.seats[me]?.out && !(old?.seats[me]?.out)) say("You're sitting out. Poke I'm Back on the screen by your seat", 5);
    prevView = v;
  }
  // STAND: wave your hand over your cards (palm down, side to side)
  let lastStand = -9;
  function stepWave(t) {
    if (!BJ || me == null || mode !== "play") return;
    const inv = seatFrames[me].matrix.clone().invert();
    for (const H of hands) {
      if (!H.tracked || H.holding || H.pinch || H.palmN.y > -0.4) { H.wave = null; continue; }
      const lp = toTable(V().setFromMatrixPosition(H.frame)).applyMatrix4(inv);
      if (Math.abs(lp.x) > 0.22 || lp.z < -0.34 || lp.z > -0.02 || lp.y < 0.025 || lp.y > 0.26) { H.wave = null; continue; }
      const w = H.wave || (H.wave = { ext: lp.x, dir: 0, swings: 0, last: t });
      if (t - w.last > 0.7) { w.swings = 0; w.dir = 0; w.ext = lp.x; w.last = t; }
      const d = lp.x - w.ext;
      if (!w.dir) { if (Math.abs(d) > 0.035) { w.dir = Math.sign(d); w.ext = lp.x; w.last = t; } }
      else if (Math.sign(d) === w.dir) w.ext = lp.x;
      else if (Math.abs(d) > 0.035) { w.swings++; w.dir = -w.dir; w.ext = lp.x; w.last = t; }
      if (w.swings >= 2) {
        H.wave = null;
        if (myTurn()) { act("stand"); say("Stand", 1.2); haptic(); lastStand = t; }
        else if (t - lastStand > 2 && (view?.phase === "playing" || view?.phase === "betting")) say("Wait for your turn", 1.5);
      }
    }
  }
  const inHandAtShow = v => { const s = v.seats[me]; return s && s.inHand && !s.folded; };
  async function act(action, amount = 0) {
    if (sending) return false; sending = true;
    try { await ctx.call("/poker/act", { action, amount }); ctx.sfx(action === "fold" || action === "hit" ? "card" : action === "check" || action === "stand" ? "chip" : "chips", 3); return true; }
    catch (e) { say(e.message, 3); return false; } finally { sending = false; setTimeout(poll0, 50); }
  }
  let poll0 = () => {};
  function haptic() { for (const H of hands) H.src?.gamepad?.hapticActuators?.[0]?.pulse?.(0.4, 60); }

  // ============================================================================
  // GRABBING AND LETTING GO
  // ============================================================================
  function onPinch(H, by) {
    if (mode !== "play") return;   // (placing and sitting down use pokes and pinches of their own)
    if (H.holding) return;
    const lp = toTable(H.pinchPt), mine = me != null ? seatCards(me) : [];
    // the pamphlet
    if (me != null && !VIEW) {   // a brown ball (from your bowl, or one lying about)
      const b = myBalls.find(x => (x.state === "bowl" || x.state === "rest") && x.p.distanceTo(lp) < BALL_R + 0.025 && !hands.some(o => o.holding?.ball === x));
      if (b) { b.state = "held"; H.holding = { type: "ball", ball: b, by }; ctx.sfx("chip"); return; }
    }
    if (me != null) {   // your cigar or your Dawn Brew
      const P = props[me], cl = P.cigar.worldToLocal(H.pinchPt.clone()), kl = P.can.worldToLocal(H.pinchPt.clone());
      const nearCig = Math.abs(cl.z) < CIG_L / 2 + 0.012 && Math.hypot(cl.x, cl.y) < 0.024 && !hands.some(o => o.holding?.which === "cigar");
      const nearCan = Math.hypot(kl.x, kl.z) < CAN_R + 0.024 && kl.y > -0.012 && kl.y < CAN_H + 0.02 && !hands.some(o => o.holding?.which === "can");
      if (nearCig || nearCan) {
        const o = nearCig ? P.cigar : P.can;
        for (let k = flyingObjs.length - 1; k >= 0; k--) if (flyingObjs[k].o === o) flyingObjs.splice(k, 1);
        if (nearCig && P.inMouth) { P.inMouth = null; P.draw = Math.max(P.draw || 0, 0.8); P.wasIn = true; }   // (taking it out of your mouth: you breathe out)
        if (nearCig) P.inFingers = null;
        H.holding = { type: "prop", which: nearCig ? "cigar" : "can", obj: o, by, offset: handTableFrame(H).invert().multiply(o.matrix.clone()) };
        if (nearCan && !o.userData.open) { o.userData.open = true; o.userData.hole.visible = true; ctx.sfx("pssh"); } else ctx.sfx("chip");
        haptic(); return;
      }
    }
    if (mySheet.visible && !hands.some(o => o.holding?.type === "sheet")) {
      const sl = mySheet.worldToLocal(H.pinchPt.clone());
      if (Math.abs(sl.x) < RANK_W / 2 + 0.015 && Math.abs(sl.z) < RANK_H / 2 + 0.015 && Math.abs(sl.y) < 0.03) {
        for (let k = flyingObjs.length - 1; k >= 0; k--) if (flyingObjs[k].o === mySheet) flyingObjs.splice(k, 1);
        H.holding = { type: "sheet", by, offset: handTableFrame(H).invert().multiply(mySheet.matrix.clone()) }; ctx.sfx("card"); return;
      }
    }
    if (myPamphlet.visible && myPamphlet.position.distanceTo(lp) < 0.1) { H.holding = { type: "pamphlet", by, offset: handTableFrame(H).invert().multiply(myPamphlet.matrix.clone()) }; myPamphlet.userData.target = 1; return; }
    // your cards and your chip stacks: whichever is closest to your pinch
    let cardHit = null, cardD = 1, towerHit = null, towerD = 1;
    if (inHand()) for (const c of mine) {
      if (!c.visible || c.userData.mucked || c.userData.fly) continue;
      const d = cardDist(c, lp); if (d < (c.userData.held ? 0.05 : 0.03) && d < cardD) { cardD = d; cardHit = c; }
    }
    if (me != null) for (const tw of towerSpots) {
      const d = Math.max(0, V().copy(tw.p).setY(0).distanceTo(lp.clone().setY(0)) - CHIP_R);
      if (d < 0.018 && lp.y < tw.top + 0.025 && d < towerD) { towerD = d; towerHit = tw; }
    }
    if (cardHit && (!towerHit || cardD <= towerD)) {
      let take = [cardHit];
      // the two cards lying on top of each other: pinch where they overlap and you pick both up, fanned
      const otherCard = mine.find(c => c !== cardHit);
      if (!cardHit.userData.held && otherCard && !otherCard.userData.held && !otherCard.userData.fly && !otherCard.userData.mucked && cardDist(otherCard, lp) < 0.012) take = [cardHit, otherCard];
      for (const c of take) if (c.userData.held && c.userData.held !== H) dropFrom(c.userData.held, c);
      grabCards(H, take, by);
      ctx.sfx("card"); return;
    }
    // chips lying loose on the table (ones you let go of): pinch a pile low to take more of it, or grab it all
    if (me != null) {
      let near = null, nd = 1;
      for (const c of loose) { if (c.lock) continue; const d = Math.hypot(c.p.x - lp.x, c.p.z - lp.z); if (d < CHIP_R * 1.25 && c.p.y < lp.y + 0.02 && d < nd) { nd = d; near = c; } }
      if (near && (!towerHit || nd < towerD + CHIP_R)) {
        const take = loose.filter(c => !c.lock && Math.hypot(c.p.x - near.p.x, c.p.z - near.p.z) < CHIP_R * 1.3 && (by === "grip" || c.p.y >= lp.y - CHIP_T * 1.5)).sort((a, b) => a.p.y - b.p.y);
        if (take.length) {
          take.forEach(c => loose.splice(loose.indexOf(c), 1)); loose.forEach(c => { c.rest = false; });   // (anything that was on them falls)
          H.holding = { type: "chips", by, chips: take.map(c => c.k), amount: take.reduce((a, c) => a + chipValue(c.k), 0) };
          ctx.sfx("chip"); haptic(); return;
        }
      }
    }
    // Dawn Jack: pinch the bet you've placed to take it back while bets are open
    if (BJ && pending === 0 && view?.phase === "betting" && mySeat()?.bet > 0 && V().copy(seatSpot(me, "bet")).setY(0).distanceTo(lp.clone().setY(0)) < 0.07 && lp.y < 0.06) {
      const amount = mySeat().bet, chips = breakdown(amount, false).flatMap(([k, n]) => Array(n).fill(k)).slice(0, 40);
      act("bet", 0); H.holding = { type: "chips", by, chips, amount: chips.reduce((a, k) => a + chipValue(k), 0) }; ctx.sfx("chip"); return;
    }
    // your chip stacks: the chips come off the top. Pinch lower to take more, or grab the whole stack with your fist
    if (towerHit) {
      const tw = towerHit.tw, left = tw.count - tw.taken;
      const n = by === "grip" ? Math.min(left, 20) : clamp(Math.ceil((towerHit.top - Math.max(0, lp.y - 0.004)) / CHIP_T), 1, Math.min(left, 20));
      if (n <= 0) return;
      tw.taken += n;
      H.holding = { type: "chips", by, chips: Array(n).fill(tw.k), amount: n * chipValue(tw.k) };
      ctx.sfx("chip"); return;
    }
  }
  const cardDist = (c, lp) => { const d = lp.clone().sub(c.position).applyQuaternion(c.quaternion.clone().invert()); return Math.hypot(Math.max(0, Math.abs(d.x) - CARD_W / 2), Math.max(0, Math.abs(d.z) - CARD_H / 2), Math.abs(d.y)); };
  // holding cards: one card where you pinched it; two cards fanned, like a real hand of cards
  function grabCards(H, cards, by) {
    const prev = H.holding?.type === "cards" ? H.holding : null;
    const all = [...new Set([...(prev ? prev.cards : []), ...cards])];
    all.forEach(c => { c.userData.held = H; c.userData.fly = null; c.userData.phys = null; c.userData.slide = 0; });
    H.holding = { type: "cards", by, cards: all, offsets: [], from: all[0].position.clone(), armed: prev ? prev.armed : false, gripQ: prev?.gripQ || null, gripP: prev?.gripP || null };
  }
  // how a hand really holds cards: pinched near the bottom edge between your thumb and index finger, the card standing out
  // past your fingertips (never back through your hand or wrist), its face turned toward you. Two cards: a fan.
  const _gm = new THREE.Matrix4(), _gq = new THREE.Quaternion();
  function holdCards(H, hd, dt) {
    const th = J(H, "thumb-phalanx-distal"), ix = J(H, "index-finger-phalanx-distal"), wr = J(H, "wrist");
    if (!th || !ix || !wr) return;
    const P = toTable(H.pinchPt), w = toTable(wr.getWorldPosition(V())), head = toTable(camera.getWorldPosition(V()));
    const n = toTable(ix.getWorldPosition(V())).sub(toTable(th.getWorldPosition(V()))).normalize();   // across the grip: thumb to finger
    const out = P.clone().sub(w); out.addScaledVector(n, -out.dot(n));
    if (out.lengthSq() < 1e-6) out.set(0, 1, 0); out.normalize();                                     // away from your wrist, through your fingertips
    const y = head.clone().sub(P).dot(n) > 0 ? n.clone().negate() : n.clone();   // (the face, the card's -y, toward your eyes)
    const z = out.clone().negate(), x = new THREE.Vector3().crossVectors(y, z).normalize();
    _gm.makeBasis(x, y, z); _gq.setFromRotationMatrix(_gm);
    // smoothed a little, so tracking wobble doesn't shake the cards
    const k = 1 - Math.exp(-dt * 22);
    if (!hd.gripQ) { hd.gripQ = _gq.clone(); hd.gripP = P.clone(); } else { hd.gripQ.slerp(_gq, k); hd.gripP.lerp(P, Math.min(1, k * 1.6)); }
    const N = hd.cards.length;
    hd.cards.forEach((c, i) => {
      const fan = N > 1 ? (i - (N - 1) / 2) * 0.3 : 0;
      const q = hd.gripQ.clone().multiply(yawQ(fan));
      // the pivot is where you pinch, a centimetre up from the bottom edge; the card hangs out from there
      c.position.copy(hd.gripP).add(new THREE.Vector3(0, -i * 0.0009, -(CARD_H / 2 - 0.011)).applyQuaternion(q));
      c.quaternion.copy(q);
    });
  }
  // a card let go of in the air: it floats down (air pushes back on a card a lot), turns flat, lands and slides a little
  function stepCardPhys(c, dt) {
    const ph = c.userData.phys; if (!ph) return;
    for (let s2 = 0; s2 < 2; s2++) {
      const h = dt / 2;
      ph.v.y -= 9.8 * h; ph.v.multiplyScalar(Math.exp(-h * (ph.landed ? 0 : 3.2)));
      c.position.addScaledVector(ph.v, h);
      const want = ph.faceUp ? yawQ(ph.yaw).multiply(FLAT_UP) : yawQ(ph.yaw);
      c.quaternion.slerp(want, Math.min(1, h * (ph.landed ? 18 : 5)));
      const floor = CARD_T / 2 + ph.layer * 0.0008;
      if (c.position.y <= floor) {
        c.position.y = floor; ph.v.y = 0; if (!ph.landed) { ph.landed = true; ctx.sfx("card"); }
        const sp = Math.hypot(ph.v.x, ph.v.z), keep = sp > 1e-6 ? Math.max(0, sp - 2.5 * h) / sp : 0; ph.v.x *= keep; ph.v.z *= keep;
      }
    }
    if (!onFelt(c.position) && c.position.y < 0.05) { c.userData.phys = null; const i = SEAT_CARDS[me ?? 0]?.indexOf(c); flyCard(c, slotPose(me ?? 0, Math.max(0, i)), { dur: 0.45, arc: 0.05 }); return; }   // (slid off the felt: back to your spot)
    if (ph.landed && Math.hypot(ph.v.x, ph.v.z) < 0.01) { c.quaternion.copy(ph.faceUp ? yawQ(ph.yaw).multiply(FLAT_UP) : yawQ(ph.yaw)); c.userData.phys = null; }
  }
  function dropFrom(H, card) {
    if (H.holding?.type !== "cards") return;
    const i = H.holding.cards.indexOf(card); if (i < 0) return;
    H.holding.cards.splice(i, 1); H.holding.offsets.splice(i, 1);
    if (!H.holding.cards.length) H.holding = null;
  }
  const heldChips = () => hands.reduce((a, H) => a + (H.holding?.type === "chips" ? H.holding.amount : 0), 0);
  const myBehind = () => { const s = mySeat(); return s ? Math.max(0, s.stack - looseValue(loose) - heldChips()) : 0; };
  function release(H, lost = false) {
    const hd = H.holding; if (!hd) return; H.holding = null;
    if (hd.type === "ball") {
      const b = hd.ball;
      if (lost) { b.state = "bowl"; return; }
      // the fastest your hand moved in the last tenth of a second (hand tracking smooths it, and you slow as you let go)
      let best = H.vel; for (const [tt, vv] of H.velHist || []) if (now() - tt < 0.12 && vv.length() > best.length()) best = vv;
      const v = best.clone().applyQuaternion(table.getWorldQuaternion(Q()).invert()).multiplyScalar(1.15);
      if (v.length() > 9) v.setLength(9);
      throwBall(b, v); return;
    }
    if (hd.type === "sheet") {
      const p = mySheet.position;
      if (lost || !onFelt(p) || p.y > 0.3) { const h = rankHome(me ?? 0); flyObj(mySheet, h.p, h.q, 0.45); }
      else { const up = V(0, 1, 0).applyQuaternion(mySheet.quaternion).y > -0.2, yaw = new THREE.Euler().setFromQuaternion(mySheet.quaternion, "YXZ").y; flyObj(mySheet, p.clone().setY(0.0008), up ? yawQ(yaw) : yawQ(yaw).multiply(FLAT_UP), 0.2 + p.y); }
      ctx.sfx("card"); return;
    }
    if (hd.type === "prop") {
      const P = props[me ?? 0], home = hd.which === "cigar" ? P.homeCig : P.homeCan, o = hd.obj;
      // let go of the cigar while it's in your mouth: it stays there
      if (!lost && hd.which === "cigar" && !VIEW && o.localToWorld(new THREE.Vector3(0, 0, -CIG_L / 2)).distanceTo(camera.localToWorld(new THREE.Vector3(0, -0.075, -0.045))) < 0.06) {
        P.inMouth = new THREE.Matrix4().copy(camera.matrixWorld).invert().multiply(o.matrixWorld); P.mouthT = 0; haptic(); return;
      }
      // let go of it lying across the gap between your index and middle fingers (either hand): they hold it
      if (!lost && hd.which === "cigar" && !VIEW) {
        for (const F of hands) {
          const slot = fingerSlot(F); if (!slot) continue;
          const sl = o.worldToLocal(V().setFromMatrixPosition(slot));
          if (Math.hypot(sl.x, sl.y) < 0.022 && Math.abs(sl.z) < CIG_L / 2 - 0.01) {
            P.inFingers = { H: F, offset: slot.clone().invert().multiply(o.matrixWorld) }; haptic(); ctx.sfx("chip"); return;
          }
        }
      }
      flyObj(o, home.p, home.q, 0.45);
      if (hd.which === "can" && o.userData.level <= 0) setTimeout(() => { o.userData.level = 1; o.userData.open = false; o.userData.hole.visible = false; P.saidEmpty = false; if (!stopped && me != null) say("A fresh Dawn Brew", 1.8); }, 3000);
      return;
    }
    if (hd.type === "pamphlet") {
      myPamphlet.userData.target = 0;
      const p = myPamphlet.position;
      if (lost || !onFelt(p) || p.y > 0.25) { const h = pamHome(me ?? 0); flyObj(myPamphlet, h.p, h.q); }
      else flyObj(myPamphlet, p.clone().setY(0.002), yawQ(new THREE.Euler().setFromQuaternion(myPamphlet.quaternion, "YXZ").y));
      return;
    }
    if (hd.type === "cards") {
      const c0 = hd.cards[0], p = c0.position.clone(), v = H.vel.clone().applyQuaternion(table.getWorldQuaternion(Q()).invert());
      const toMiddle = V().sub(p).setY(0);
      // a toss: let go in the air (not setting them down), moving quickly toward the middle; or dropped onto the muck
      const flat = v.clone().setY(0);
      const tossed = !lost && p.y > 0.05 && flat.length() > 0.9 && flat.normalize().dot(toMiddle.normalize()) > 0.7;
      const inMuck = !lost && Math.hypot(p.x, p.z + 0.17) < 0.12 && p.y < 0.2;
      hd.cards.forEach(c => { c.userData.held = null; });
      if ((tossed || inMuck) && inHand()) {   // FOLD
        hd.cards.forEach((c, k) => flyCard(c, { p: new THREE.Vector3(k * 0.02, CARD_T + 0.002, -0.17), q: yawQ(Math.random() * 6) }, { dur: 0.4, arc: 0.04 }));
        const other2 = seatCards(me).find(c => !hd.cards.includes(c));
        if (other2) { other2.userData.held && dropFrom(other2.userData.held, other2); other2.userData.held = null; flyCard(other2, { p: new THREE.Vector3(0.015, CARD_T + 0.003, -0.16), q: yawQ(2) }, { dur: 0.5, arc: 0.06 }); }
        seatCards(me).forEach(c => { c.userData.mucked = true; c.userData.onLand = () => setTimeout(() => { if (c.userData.mucked) c.visible = false; }, 1200); });
        if (myTurn()) act("fold"); else { prefold = true; say("You'll fold when it's your turn", 2.5); }
        return;
      }
      hd.cards.forEach((c, k) => {
        const lp = c.position.clone();
        const faceUp = V(0, 1, 0).applyQuaternion(c.quaternion).y < -0.2;   // (its face was showing toward the ceiling)
        const yaw = new THREE.Euler().setFromQuaternion(c.quaternion, "YXZ").y;
        if (!lost && onFelt(lp) && lp.y < 0.035) flyCard(c, { p: lp.setY(CARD_T / 2 + k * 0.0008), q: faceUp ? yawQ(yaw).multiply(FLAT_UP) : yawQ(yaw) }, { dur: 0.15 + lp.y * 2, arc: 0.0 });
        else if (!lost && onFelt(lp) && lp.y < 0.45) c.userData.phys = { v: v.clone().multiplyScalar(0.7), faceUp, yaw, layer: k, landed: false };
        else flyCard(c, slotPose(me, seatCards(me).indexOf(c)), { dur: 0.45, arc: 0.05 });
      });
      ctx.sfx("card");
      return;
    }
    if (hd.type === "chips") {
      if (lost || !hd.poses) { hd.chips.forEach(k => giveBack(k)); return; }   // (your hand went out of view: they go back on your stacks)
      const v = H.vel.clone().applyQuaternion(table.getWorldQuaternion(Q()).invert());
      if (v.length() > 2.5) v.setLength(2.5);
      hd.chips.forEach((k, j) => {
        const [p, q] = hd.poses[j] || hd.poses[hd.poses.length - 1];
        loose.push({ k, p: p.clone(), q: q.clone(), v: v.clone().add(new THREE.Vector3((Math.random() - .5) * .04, 0, (Math.random() - .5) * .04)),
          w: new THREE.Vector3((Math.random() - .5) * 3, (Math.random() - .5) * 2, (Math.random() - .5) * 3), ground: false, rest: false, restT: 0 });
      });
      if (inBetArea(hd.poses[0][0]) && !betAllowed()) say(BJ ? (myTurn() ? "You can only double down on your first two cards" : "Bets are closed. Wait for the next round") : "Wait for your turn to bet", 2.5);
    }
  }
  const onFelt = p => (p.x / (A - 0.04)) ** 2 + (p.z / (B - 0.04)) ** 2 < 1;
  const flyingObjs = [];
  function flyObj(o, p, q, dur = 0.35) { flyingObjs.push({ o, fromP: o.position.clone(), fromQ: o.quaternion.clone(), toP: p.clone(), toQ: q.clone(), t0: now(), dur }); }

  // ============================================================================
  // YOUR CHIPS: stacks you really take from, and loose chips that fall, bounce and settle where you drop them
  // ============================================================================
  let myTowers = [], towersFor = null, clinkAt = 0;
  const loose = [];   // { k, p, q, v, w (spin), ground, rest, restT, lock }
  const looseValue = list => list.reduce((a, c) => a + chipValue(c.k), 0);
  const inBetArea = p => { if (me == null) return false; const b = seatSpot(me, "bet"); return Math.hypot(p.x - b.x, p.z - b.z) < 0.13 && p.y < 0.2; };
  const betAllowed = () => BJ ? (view?.phase === "betting" || !!(myTurn() && view.options?.canDouble)) : !!myTurn();
  const betLoose = () => loose.filter(c => !c.lock && inBetArea(c.p));
  // your stacks, laid out again only when your chips change at the table (a bet goes in, a pot comes back)
  function layoutTowers() {
    const s = mySeat(); myTowers = []; towersFor = s ? s.stack : null; if (!s) return;
    const amount = Math.max(0, s.stack - looseValue(loose) - heldChips());
    const center = seatSpot(me, "chips"), right = new THREE.Vector3(1, 0, 0).applyQuaternion(yawQ(seatFrames[me].rotation.y));
    breakdown(amount, true).forEach(([k, n]) => { for (let left = n, c = 0; left > 0 && c < 3; c++) { const m = c < 2 ? Math.min(20, left) : left; myTowers.push({ k, count: m, taken: 0 }); left -= m; } });
    myTowers.forEach((tw, i) => { tw.p = center.clone().addScaledVector(right, (i - (myTowers.length - 1) / 2) * 0.041); });
  }
  // a chip comes back to your stacks: onto a stack of its kind it came from, or the stacks are laid out again
  function giveBack(k) { const tw = myTowers.find(t => t.k === k && t.taken > 0); if (tw) tw.taken--; else towersFor = null; }
  function drawMyTowers() {
    for (const tw of myTowers) {
      const n = Math.min(20, tw.count - tw.taken), q = yawQ(seatFrames[me].rotation.y);
      for (let j = 0; j < n; j++) chipDraw.push([tw.k, tw.p.clone().setY(CHIP_T * (j + .5)), q]);
      if (n > 0) towerSpots.push({ tw, k: tw.k, p: tw.p, top: CHIP_T * n, count: n, real: tw.count - tw.taken });
    }
  }
  // the chips in your fingers: a little stack held at the edge, tilting with your hand
  function drawHeld(H) {
    const hd = H.holding, p = V(), q = Q(); handTableFrame(H).decompose(p, q, V());
    const yaw = new THREE.Euler().setFromQuaternion(q, "YXZ").y, hq = yawQ(yaw).slerp(q, 0.45), axis = new THREE.Vector3(0, 1, 0).applyQuaternion(hq);
    const pin = toTable(H.pinchPt), side = new THREE.Vector3(0, 0, CHIP_R * 0.8).applyQuaternion(hq);
    const n = hd.chips.length; hd.poses = [];
    hd.chips.forEach((k, j) => {
      const cp = pin.clone().add(side).addScaledVector(axis, (j - n + 0.5) * CHIP_T + CHIP_T * 0.5);
      hd.poses.push([cp, hq.clone()]); chipDraw.push([k, cp, hq]);
    });
  }
  function stepLoose(dt, t) {
    const R = CHIP_R, rnd = () => Math.random() - .5;
    const steps = Math.min(24, Math.ceil(dt / 0.003));   // (small steps, so a falling chip can't pass through the one under it)
    for (let sub = 0; sub < steps; sub++) {
      const h = dt / steps;
      for (const c of loose) {
        if (c.rest) continue;
        const was = c.p.y;
        c.v.y -= 9.8 * h; c.p.addScaledVector(c.v, h);
        const wl = c.w.length(); if (wl > 1e-4) c.q.premultiply(Q().setFromAxisAngle(c.w.clone().divideScalar(wl), wl * h));
        // what's under it: chips lying there, or the felt (only over the table)
        let ground = (c.p.x / (A + 0.03)) ** 2 + (c.p.z / (B + 0.03)) ** 2 < 1 ? 0 : -9, sup = null;
        // (only chips it was above a moment ago: a fast chip can't fall through one and land under it)
        for (const o of loose) if (o !== c && o.ground && o.p.y + CHIP_T * 0.6 < was) { const d = Math.hypot(o.p.x - c.p.x, o.p.z - c.p.z); if (d < R * 1.8 && o.p.y + CHIP_T / 2 > ground) { ground = o.p.y + CHIP_T / 2; sup = o; } }
        if (c.p.y - CHIP_T / 2 > ground + 0.0002) { c.ground = false; continue; }
        c.p.y = ground + CHIP_T / 2;
        if (c.v.y < -0.3) {   // a bounce, and a click
          c.v.y *= -0.22; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.4).add(new THREE.Vector3(rnd() * 5, rnd() * 3, rnd() * 5));
          if (t - clinkAt > 0.07) { clinkAt = t; ctx.sfx("chip"); }
        } else c.v.y = Math.max(0, c.v.y);
        c.ground = true;
        // the felt grips: sliding chips stop within a centimetre or so
        const sp = Math.hypot(c.v.x, c.v.z), keep = sp > 1e-6 ? Math.max(0, sp - 6 * h) / sp * Math.exp(-h * 4) : 0; c.v.x *= keep; c.v.z *= keep; c.w.multiplyScalar(Math.exp(-h * 12));
        const yaw = new THREE.Euler().setFromQuaternion(c.q, "YXZ").y; c.q.slerp(yawQ(yaw), Math.min(1, h * 16));   // it falls flat
        let onEdge = false;
        if (sup) { const dx = c.p.x - sup.p.x, dz = c.p.z - sup.p.z, d = Math.hypot(dx, dz) || 1e-6; if (d > R * 0.9) { onEdge = true; c.v.x += dx / d * 1.4 * h; c.v.z += dz / d * 1.4 * h; c.q.premultiply(Q().setFromAxisAngle(new THREE.Vector3(dz / d, 0, -dx / d), h * 6)); } }   // half off the chip below: it tips and slides off
        if (!onEdge && Math.hypot(c.v.x, c.v.y, c.v.z) < 0.02 && c.w.length() < 0.5) { c.rest = true; c.restT = t; c.q.copy(yawQ(yaw)); c.v.set(0, 0, 0); c.w.set(0, 0, 0); }
      }
    }
    for (let i = loose.length - 1; i >= 0; i--) {
      const c = loose[i]; if (c.lock) continue;
      // fell off the table, or left lying where they can't be bet: back onto your stacks
      const back = c.p.y < -0.6 || (c.rest && t - c.restT > 1.3 && !(inBetArea(c.p) && betAllowed()));
      if (!back) continue;
      loose.splice(i, 1); loose.forEach(o => { if (o.p.y > c.p.y) o.rest = false; });
      const tw = myTowers.find(x => x.k === c.k) || myTowers[0];
      if (c.p.y > -0.6 && tw) flyingChips.push({ k: c.k, from: c.p.clone(), to: tw.p.clone(), t0: now(), dur: 0.4, h: CHIP_T * 3 });
      giveBack(c.k);
    }
    for (const c of loose) chipDraw.push([c.k, c.p, c.q]);
  }

  // the chips you put past your line: they're bet once your hand is away for a moment
  function stepPending(t) {
    if (!(pending > 0) || me == null) { awaySince = 0; return null; }
    const o = view?.options, s = mySeat();
    if (BJ && s) {
      let what, ok = true, action, amount = 0;
      if (view.phase === "betting") { const to = s.bet + pending; amount = to; action = "bet"; if (to < view.minBet) { what = `Bet at least ${fmt(view.minBet)}`; ok = false; } else what = s.bet ? `Change your bet to ${fmt(to)}` : `Bet ${fmt(to)}`; }
      else if (myTurn() && o?.canDouble) { action = "double"; if (pending < s.bet) { what = `Double Down: add ${fmt(s.bet - pending)} more`; ok = false; } else what = `Double Down (${fmt(s.bet)})`; }
      else return { text: "Bets are closed", ok: false };
      const spot = seatSpot(me, "bet"), near = hands.some(H => H.tracked && Math.hypot(toTable(H.pinchPt).x - spot.x, toTable(H.pinchPt).z - spot.z) < 0.13);
      if (!ok || near) { awaySince = 0; return { text: what + (ok ? "\nTake your hand away to bet" : ""), ok, k: 0 }; }
      if (!awaySince) awaySince = t;
      const k = (t - awaySince) / 0.9;
      if (k >= 1) { awaySince = 0; commitBet(action, amount); return null; }
      return { text: what, ok, k };
    }
    if (!myTurn() || !o || !s) return { text: "Wait for your turn", ok: false };
    const bet = seatSpot(me, "bet"), near = hands.some(H => H.tracked && Math.hypot(toTable(H.pinchPt).x - bet.x, toTable(H.pinchPt).z - bet.z) < 0.13);
    const all = pending >= s.stack - BB * 0.999, to = s.bet + pending;   // (all your chips: the last half big blind goes in too)
    let what, ok = true, action, amount = 0;
    if (all) { what = "All In"; action = "allin"; }
    else if (pending < o.toCall) { what = `${fmt(o.toCall)} to call: add ${fmt(o.toCall - pending)}`; ok = false; }
    else if (o.toCall > 0 && to < o.minTo) { what = `Call ${fmt(o.toCall)}`; action = "call"; }
    else if (o.toCall === 0 && pending < o.minTo - s.bet) { what = `Bet at least ${fmt(o.minTo - s.bet)}`; ok = false; }
    else if (!o.canRaise) { what = `Call ${fmt(o.toCall)}`; action = "call"; }
    else { what = o.betting ? `Bet ${fmt(to)}` : `Raise to ${fmt(to)}`; action = "raise"; amount = to; }
    if (!ok || near) { awaySince = 0; return { text: what + (ok ? "\nTake your hand away to bet" : ""), ok, k: 0 }; }
    if (!awaySince) awaySince = t;
    const k = (t - awaySince) / 0.9;
    if (k >= 1) { awaySince = 0; commitBet(action, amount); return null; }
    return { text: what, ok, k };
  }
  function commitBet(action, amount) {
    const batch = betLoose(); batch.forEach(c => { c.lock = true; }); pending = 0;
    act(action, amount).then(ok => {
      if (!ok) { batch.forEach(c => { c.lock = false; }); return; }
      const to = seatSpot(me ?? 0, "bet");
      batch.forEach((c, j) => { const i = loose.indexOf(c); if (i >= 0) loose.splice(i, 1); flyingChips.push({ k: c.k, from: c.p.clone(), to: to.clone().add(new THREE.Vector3((Math.random() - .5) * .02, 0, (Math.random() - .5) * .02)), t0: now() + j * 0.01, dur: 0.3, h: CHIP_T * (0.5 + (j % 8)) }); });
    });
  }
  // CHECK: tap the table twice in front of you
  function stepTaps(t) {
    if (me == null || mode !== "play") return;
    for (const H of hands) {
      if (!H.tracked || H.holding || H.pinch) { H.tapHist = []; H.tapArmed = false; continue; }
      const lp = toTable(H.tip), area = seatSpot(me, "cards");
      const inArea = Math.hypot(lp.x - area.x, lp.z - area.z) < 0.28;
      const hist = H.tapHist || (H.tapHist = []), prev = hist[hist.length - 1];
      hist.push([t, lp.y]); while (hist.length && t - hist[0][0] > 0.45) hist.shift();
      if (lp.y > 0.025) H.tapArmed = true;   // (your finger has come up off the table)
      if (!prev || !(lp.y < 0.012 && prev[1] >= 0.012)) continue;
      // a real tap: your finger came up off the table just before, and comes down quickly (resting your hand there, or the
      // tracking wobbling while your hand is near the table, doesn't count)
      const peak = Math.max(prev[1], ...hist.map(x => x[1])), gap = t - prev[0], vy = (lp.y - prev[1]) / Math.max(0.005, gap);
      const quick = vy < -0.15 || (gap > 0.08 && prev[1] > 0.025);   // (on a slow frame, it was clearly up off the table the frame before)
      if (!H.tapArmed || peak < 0.025 || !quick || !inArea) continue;
      H.tapArmed = false;
      H.taps = H.taps.filter(x => t - x < 0.8); H.taps.push(t);
      ctx.sfx("chip");
      if (H.taps.length >= 2) {
        H.taps = [];
        const o = myTurn() && view.options;
        if (pending > 0) continue;
        if (BJ) { if (o) { act("hit"); say("Hit", 1.2); } else say(view?.phase === "betting" ? "Put chips in your circle to bet" : "Wait for your turn", 1.5); continue; }
        if (o && o.canCheck) { act("check"); say("Check", 1.2); }
        else if (o) say(`You can't check: ${fmt(o.toCall)} to call. Bet, call or fold`, 2.5);
        else say("Wait for your turn", 1.5);
      }
    }
  }

  // ============================================================================
  // BUTTONS YOU POKE (with your index fingertip)
  // ============================================================================
  const buttons = [];
  function button(text, onPress, { w = 0.16, h = 0.05, color = "#7b3fe4", parent = scene } = {}) {
    const tex = canvasTex(Math.round(w * 2000), Math.round(h * 2000), () => {});
    const paint = (txt, hover, disabled) => { const { g, w: cw, h: ch } = tex.userData, c = { width: cw, height: ch }; g.clearRect(0, 0, c.width, c.height); g.fillStyle = disabled ? "#4a4458" : hover ? "#a98bff" : color; rr(g, 4, 4, c.width - 8, c.height - 8, c.height / 2.4); g.fill(); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 4; g.stroke(); g.fillStyle = "#fff"; g.font = `800 ${c.height * .42}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, c.width / 2, c.height / 2 + 2, c.width - 30); tex.needsUpdate = true; };
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.012), [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: 0x2a2140 })).concat([new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), new THREE.MeshStandardMaterial({ color: 0x2a2140 })]));
    m.userData = { button: true, w, h, onPress, text, paint, pressedAt: 0, disabled: false };
    paint(text); parent.add(m); buttons.push(m);
    m.setText = t => { if (m.userData.text !== t) { m.userData.text = t; paint(t, false, m.userData.disabled); } };
    m.setDisabled = d => { if (m.userData.disabled !== d) { m.userData.disabled = d; paint(m.userData.text, false, d); } };
    return m;
  }
  function stepButtons(t) {
    for (const b of buttons) {
      if (!b.visible || !visibleUp(b)) { b.userData.wasIn = false; continue; }
      const inv = b.matrixWorld.clone().invert(); let hit = false;
      for (const H of hands) {
        if (!H.tracked) continue;
        const p = H.tip.clone().applyMatrix4(inv);
        if (Math.abs(p.x) < b.userData.w / 2 && Math.abs(p.y) < b.userData.h / 2 && p.z < 0.012 && p.z > -0.03) hit = true;
      }
      if (hit && !b.userData.wasIn && t - b.userData.pressedAt > 0.5 && !b.userData.disabled) {
        b.userData.pressedAt = t; b.position.z -= 0.006; setTimeout(() => { b.position.z += 0.006; }, 120);
        ctx.sfx("chip"); haptic(); b.userData.onPress();
      }
      b.userData.wasIn = hit;
    }
  }
  const visibleUp = o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };

  // a message in front of you that follows your gaze lazily
  const hud = label(" ", { size: 0.032 }); hud.userData.billboard = true; hud.visible = false; scene.add(hud);
  function say(text, secs = 2.5, big = false) { message = text; messageUntil = now() + secs; if (VIEW) return; setLabel(hud, text, { size: big ? 0.04 : 0.032 }); hud.visible = true; }

  // ============================================================================
  // 1. PLACING THE TABLE
  // ============================================================================
  const reticle = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true, opacity: .9 }));
  reticle.visible = false; scene.add(reticle);
  let placePose = null, placeSurface = false, placeYaw = 0, pinchHeld = false;
  const aimRay = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V()]), new THREE.LineBasicMaterial({ color: 0xffd34a, transparent: true, opacity: .8 }));
  aimRay.visible = false; scene.add(aimRay);
  // while you're choosing a spot, the table is see-through
  function ghost(on) {
    table.traverse(o => {
      if (!o.material || o.userData.billboard) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m || m === occluder) continue;
        if (m.userData.op == null) m.userData.op = [m.transparent, m.opacity, m.depthWrite];
        m.transparent = on || m.userData.op[0]; m.opacity = on ? 0.45 : m.userData.op[1]; m.depthWrite = on ? false : m.userData.op[2]; m.needsUpdate = true;
      }
    });
  }
  function stepPlacing(frame) {
    const head = camera.getWorldPosition(V()), fwd = camera.getWorldDirection(V()).setY(0).normalize();
    let p = null, surface = false, from = null;
    // aim with your hand (a ray from your palm) at the floor or a table in your room
    for (const H of [...hands].sort((a, b) => (b.side === "right") - (a.side === "right"))) {
      if (!H.hit || !H.tracked) continue;
      const hits = frame.getHitTestResults(H.hit);
      if (hits.length) { const pose = hits[0].getPose(refSpace); if (pose) { p = new THREE.Vector3().copy(pose.transform.position); from = J(H, "wrist").getWorldPosition(V()); break; } }
    }
    // or where you're looking
    if (!p && hitSource) {
      const hits = frame.getHitTestResults(hitSource);
      if (hits.length) { const pose = hits[0].getPose(refSpace); if (pose) { p = new THREE.Vector3().copy(pose.transform.position); } }
    }
    aimRay.visible = !!from;
    if (from) { aimRay.geometry.setFromPoints([from, p]); }
    if (!p) p = head.clone().addScaledVector(fwd, 1.1).setY(0);
    // a real table or desk (above knee height): the felt goes on it. The floor: the table stands on legs
    surface = p.y > 0.45 && p.y < 1.2;
    const y = surface ? p.y + 0.004 : FLOOR_H;
    // keep the table in front of you, with its nearest seat (yours, if you have one) toward you
    const toHead = V().subVectors(head, p).setY(0);
    const center = p.clone(); center.y = y;
    if (toHead.length() < B + 0.35) center.addScaledVector(toHead.clone().normalize(), -(B + 0.35 - toHead.length()));
    placeYaw = Math.atan2(head.x - center.x, head.z - center.z) - seatFrames[me ?? 0].rotation.y;
    placePose = center; placeSurface = surface;
    reticle.visible = true; reticle.position.copy(p).setY(p.y + 0.002);
    table.visible = true; table.position.copy(center); table.quaternion.copy(yawQ(placeYaw)); base.visible = !surface;
    if (!ghostOn) { ghost(true); ghostOn = true; }
    say(surface ? "Pinch to put the table on this surface" : "Point at the floor where you want the table, then pinch", 0.3);
    // pinch to set it down (also: the spot has to be in your space: not too far away)
    if (V().subVectors(center, head).setY(0).length() > 4) { say("That's too far away: pick a spot closer to you", 0.3); pinchHeld = hands.some(H => H.tracked && H.pinch); return; }
    const pinching = hands.some(H => H.tracked && H.pinch);
    if (pinching && !pinchHeld) placeTable();
    pinchHeld = pinching;
  }
  let ghostOn = false;
  function placeTable() {
    reticle.visible = false; aimRay.visible = false; ghost(false); ghostOn = false; ctx.sfx("chips", 4); haptic();
    mode = me == null ? "seat" : "play";
    if (mode === "seat") say("Poke Sit Here at an open seat", 4);
    else say("Welcome back to the table", 2.5);
  }

  // ============================================================================
  // 2. SITTING DOWN AND BUYING IN
  // ============================================================================
  const seatUI = Array.from({ length: SEATS }, (_, i) => {
    const g = new THREE.Group(); seatFrames[i].add(g); g.position.set(0, 0.16, 0.06);
    const b = button("Sit Here", () => openBuy(i), { w: 0.15, h: 0.05, parent: g });
    const tag = label("", { size: 0.032 }); tag.position.y = 0.06; g.add(tag);
    const pad = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.115, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true, opacity: .6 }));
    pad.position.set(0, -0.155, -0.17); g.add(pad);
    return { g, b, tag, pad };
  });
  /* THE TABLE SCREEN: a little screen that rises out of a slit in the felt beside your seat. Everything you press in AR is on it:
     buying in when you pick a seat, and (once you're sitting) Sit Out, voice chat, your hand items, moving or leaving the table and
     leaving AR. It sinks back into the table while you're choosing a seat. Every seat has its slit. */
  const SW = 0.3, SH = 0.2;
  for (let i = 0; i < SEATS; i++) {
    if (BJ && i === DEALER) continue;
    // both slots are cut into the wooden racetrack: the table screen's (further right) and the guide slot (for the pamphlet and rankings card)
    const cut = (along, w, gold) => { const tp = trackPose(i, along), g = new THREE.Group(); g.position.copy(tp.p); g.rotation.y = tp.yaw; table.add(g);
      const slitM = new THREE.Mesh(new THREE.BoxGeometry(w, 0.003, 0.014), new THREE.MeshStandardMaterial({ color: 0x07050c, roughness: .35, metalness: .6 })); slitM.position.y = 0.0028; g.add(slitM);
      const lipM = new THREE.Mesh(new THREE.BoxGeometry(w + 0.012, 0.002, 0.024), new THREE.MeshStandardMaterial({ color: gold, roughness: .3, metalness: .85 })); lipM.position.y = 0.0022; g.add(lipM); };
    cut(SLOT_ALONG, SW + 0.02, 0xc9a15a); cut(GUIDE_ALONG, 0.27, 0xb8935a);
    const cup = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.005, 10, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb8a070, roughness: .3, metalness: .85 }));
    const cupAt = trackPose(i, CUP_ALONG).p; cup.position.copy(cupAt).setY(0.003); table.add(cup);   // (the Dawn Brew holder, in the racetrack too)
    const well = new THREE.Mesh(new THREE.CircleGeometry(0.034, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x120c08, roughness: .9 }));
    well.position.copy(cupAt).setY(0.0024); table.add(well);
  }
  const slot = new THREE.Group(); slot.visible = false; slot.rotation.order = "YXZ";
  const screen = new THREE.Group(); slot.add(screen); screen.rotation.order = "YXZ";
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(SW + 0.016, SH + 0.016, 0.01), new THREE.MeshStandardMaterial({ color: 0x15111f, roughness: .35, metalness: .7 }));
  bezel.position.set(0, SH / 2 + 0.008, -0.006); screen.add(bezel);
  const glass = canvasTex(SW * 2400, SH * 2400, () => {});
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: glass, toneMapped: false })); disp.position.set(0, SH / 2 + 0.008, 0); screen.add(disp);
  const glow = new THREE.PointLight(0x9b7bff, 0.25, 0.4); glow.position.set(0, SH / 2, 0.08); screen.add(glow);
  let slotSeat = null, slotK = 0, slotPage = "", slotHead = "";
  function paintScreen(title, lines = [], big = "") {
    const key = [title, big, ...lines].join("|"); if (key === slotHead) return; slotHead = key;
    const { g, w, h } = glass.userData;
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#1d1538"); bg.addColorStop(1, "#0b0818");
    g.clearRect(0, 0, w, h); g.fillStyle = bg; rr(g, 0, 0, w, h, 26); g.fill();
    g.strokeStyle = "#7b5cff55"; g.lineWidth = 4; rr(g, 6, 6, w - 12, h - 12, 22); g.stroke();
    pmark(g, 50, 46, 34, "#1d1538", "#f2b100");
    g.fillStyle = "#fff4d6"; g.font = `800 34px ${FONT}`; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(title, 86, 46);
    if (big) { g.fillStyle = "#ffd34a"; g.font = `900 56px ${FONT}`; g.textAlign = "center"; g.fillText(big, w / 2, 118); }
    g.fillStyle = "#cfc6e6"; g.font = `600 22px ${FONT}`; g.textAlign = "center";
    lines.forEach((l, k) => g.fillText(l, w / 2, (big ? 164 : 96) + k * 28));
    glass.needsUpdate = true;
  }
  const onScreen = (b, x, y) => { b.position.set(x, y + 0.008, 0.007); return b; };
  // buying in
  let buySeat = null, buyAmount = 0;
  const presets = [["Min", () => view.minBuy], [BJ ? "100 Bets" : "100 BB", () => 100 * view.bb], ["¼ Dust", () => Math.floor(ctx.dust() / 4)], ["½ Dust", () => Math.floor(ctx.dust() / 2)], ["All Dust", () => Math.floor(ctx.dust())]];
  const buyBtns = presets.map(([t, f], i) => onScreen(button(t, () => { buyAmount = clamp(Math.floor(f()), view.minBuy, Math.min(view.maxBuy, Math.floor(ctx.dust()))); drawBuy(); }, { w: 0.054, h: 0.03, color: "#3a2d63", parent: screen }), -0.116 + i * 0.058, 0.07));
  const buyCancel = onScreen(button("Cancel", () => { buySeat = null; }, { w: 0.1, h: 0.034, color: "#4a4458", parent: screen }), -0.075, 0.027);
  const buyGo = onScreen(button("Sit Down", () => join(), { w: 0.15, h: 0.034, parent: screen }), 0.058, 0.027);
  buyBtns.push(buyCancel, buyGo);
  function drawBuy() {
    const most = Math.min(view.maxBuy, Math.floor(ctx.dust()));
    paintScreen(`Buy In at ${view.name}`, [`You have ${fmt(Math.floor(ctx.dust()))} David Dust. ${BJ ? `Bets from ${fmt(view.minBet)}` : `Blinds ${fmt(view.sb)} / ${fmt(view.bb)}`}.`, "What you have left comes back when you stand up."],
      most < view.minBuy ? "Not Enough David Dust" : `${fmt(buyAmount)} David Dust`);
    buyGo.setDisabled(most < view.minBuy);
  }
  function openBuy(i) {
    if (!view || view.seats[i]) return;
    buySeat = i; buyAmount = clamp(100 * view.bb, view.minBuy, Math.max(view.minBuy, Math.min(view.maxBuy, Math.floor(ctx.dust()))));
    slotHead = ""; drawBuy(); say("Choose your buy-in on the screen by your seat", 3);
  }
  async function join() {
    if (sending || buySeat == null) return;
    const amount = Math.floor(buyAmount);
    if (!ctx.take(amount)) return say("You don't have that much David Dust", 2.5);
    sending = true;
    try {
      await ctx.call("/poker/join", { table: ctx.tableId, seat: buySeat, buyin: amount, ar: true, look: ctx.tableLook?.() });
      const seat = buySeat; buySeat = null;
      say(`You sat down with ${fmt(amount)} David Dust`, 3); ctx.sfx("chips", 6); haptic();
      // the table turns so your seat is right in front of you
      turnTableTo(seat);
      mode = "play";
    } catch (e) { ctx.give(amount); say(e.message, 3); }
    sending = false; setTimeout(poll0, 30);
  }
  let turn = null;
  function turnTableTo(seat) {
    const head = camera.getWorldPosition(V());
    const want = Math.atan2(head.x - table.position.x, head.z - table.position.z) - seatFrames[seat].rotation.y;
    let from = new THREE.Euler().setFromQuaternion(table.quaternion, "YXZ").y, d = ((want - from) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    turn = { from, d, t0: now(), dur: 1.4 };
  }

  // ============================================================================
  // THE TABLE SCREEN, ONCE YOU'RE SITTING: the menu
  // ============================================================================
  const MB = { w: 0.138, h: 0.03, color: "#3a2d63", parent: screen };
  const mSit = onScreen(button("Sit Out", () => { const s = mySeat(); act(s?.out ? "back" : "sitout"); }, MB), -0.072, 0.126);
  // voice chat: join, mute, leave (it keeps going on the normal poker screen too)
  const mVoice = onScreen(button("Join Voice Chat", async () => {
    if (!VOICE) return;
    if (VOICE.on()) { VOICE.stop(); say("You left the voice chat", 2); return; }
    try { await VOICE.start(); say("You joined the voice chat", 2.5); } catch (e) { say(e.message + ". You can also join on the poker screen before going into AR", 5); }
  }, { ...MB, color: "#1f7a52" }), 0.072, 0.126);
  const mMute = onScreen(button("Mute Mic", () => VOICE?.setMuted(!VOICE.muted()), MB), 0.072, 0.09);
  // your hand model and accessories on your own hands (other players always see them); cards and chips go behind your real hands
  const mLook = onScreen(button("My Hand Items: Hidden", () => { myLook = !myLook; try { localStorage.setItem("dawn-ar-myhands", myLook ? "on" : "off"); } catch { /* private */ } }, MB), -0.072, 0.09);
  const mOcc = onScreen(button("Hand Hiding: On", () => { occlusion = !occlusion; try { localStorage.setItem("dawn-ar-occlusion", occlusion ? "on" : "off"); } catch { /* private */ } }, MB), -0.072, 0.054);
  const mMove = onScreen(button("Move Table", () => { mode = "place"; pinchHeld = true; }, MB), 0.072, 0.054);
  const mLeave = onScreen(button("Leave Table", () => leaveTable(), { ...MB, color: "#a33a3a" }), -0.072, 0.018);
  const mExit = onScreen(button("Exit AR", () => end(), { ...MB, color: "#4a4458" }), 0.072, 0.018);
  const menuBtns = [mSit, mVoice, mMute, mLook, mOcc, mMove, mLeave, mExit];
  let dtNow = 0.016;
  function stepSlot(t) {
    // which seat's screen is up: the one you're buying in at, or yours once you're sitting (none while you choose a seat or move the table)
    const want = VIEW ? null : buySeat != null ? buySeat : me != null && mode === "play" ? me : null;
    if (want !== slotSeat && slotK <= 0.02) { slotSeat = want; if (want != null) { const tp = trackPose(want, SLOT_ALONG); table.add(slot); slot.position.copy(tp.p); slot.rotation.set(0, tp.yaw, 0); screen.rotation.set(-0.62, -0.28, 0); } }
    const up = want != null && want === slotSeat;
    slotK = up ? Math.min(1, slotK + dtNow * 2.4) : Math.max(0, slotK - dtNow * 3.2);   // (rises in under half a second, sinks a bit faster)
    slot.visible = slotK > 0.02 && slotSeat != null;
    // it slides up out of the slit (below the felt it's hidden by the table), with a little overshoot
    const k = slotK < 1 ? ease(slotK) : 1; screen.position.y = 0.018 - (SH + 0.05) * (1 - k) + Math.sin(Math.min(1, slotK) * Math.PI) * 0.004;
    const page = buySeat != null ? "buy" : "menu";
    if (page !== slotPage) { slotPage = page; slotHead = ""; }
    buyBtns.forEach(b => { b.visible = page === "buy"; });
    menuBtns.forEach(b => { b.visible = page === "menu"; });
    if (!slot.visible) return;
    if (page === "buy") { if (view) drawBuy(); return; }
    const st = mySeat();
    paintScreen(view?.name || "Dawn Poker", [st ? `${st.name} · ${fmt(st.stack)} chips${st.out ? " · Sitting Out" : ""}` : ""]);
    mSit.setText(st?.out ? "I'm Back" : "Sit Out");
    mVoice.visible = !!VOICE; mVoice.setText(VOICE?.on() ? "Leave Voice Chat" : "Join Voice Chat");
    mMute.visible = !!VOICE?.on(); mMute.setText(VOICE?.muted() ? "Unmute Mic" : "Mute Mic"); mOcc.setText(occlusion ? "Hand Hiding: On" : "Hand Hiding: Off");
    const hl = ctx.myHand?.() || {}; mLook.setDisabled(!((hl.model && hl.model !== "hand-none") || (hl.acc && hl.acc !== "handacc-none"))); mLook.setText(myLook ? "My Hand Items: Shown" : "My Hand Items: Hidden");
  }
  async function leaveTable() {
    if (me == null) return;
    const seat = me;   // (remembered: once you've left, you have no seat)
    myTotal.visible = false;
    hands.forEach(H => { if (H.holding?.type === "prop" || H.holding?.type === "sheet") release(H, true); H.holding = null; }); pending = 0; prefold = false; loose.length = 0; towersFor = null;
    seatCards(seat).forEach(c => { c.visible = false; c.userData.held = null; c.userData.fly = null; });
    await ctx.leave(); say("You left the table. Your chips go back to your David Dust", 3);
    mode = "seat"; myPamphlet.userData.placed = false;
  }

  // ============================================================================
  // SHARING YOU WITH THE TABLE: your head, hands, held cards and chips, 10 times a second
  // ============================================================================
  const pk = (v, s = 1000) => [Math.round(v.x * s), Math.round(v.y * s), Math.round(v.z * s)];
  const pq = q => [Math.round(q.x * 1e4), Math.round(q.y * 1e4), Math.round(q.z * 1e4), Math.round(q.w * 1e4)];
  let poseBusy = false, lastPose = 0;
  async function sendPose(t) {
    if (poseBusy || t - lastPose < 0.1 || mode === "place" || (me == null && !VIEW)) return;
    lastPose = t; poseBusy = true;
    if (VIEW) {
      const mh = ctx.myHand?.() || {};
      const body = me == null ? { watch: true, table: ctx.tableId } : { pose: { d: String(ctx.myDawn?.() || "").slice(0, 80), hk: [String(mh.model || "hand-none").slice(0, 24), String(mh.acc || "handacc-none").slice(0, 24)] } };
      if (me != null && ctx.act?.()) body.pose.a = ctx.act();
      try { gotOthers(await ctx.call("/poker/pose", body)); } catch { /* try again next time */ }
      poseBusy = false; return;
    }
    const tq = table.getWorldQuaternion(Q()).invert();
    const head = toTable(camera.getWorldPosition(V())), hq = tq.clone().multiply(camera.getWorldQuaternion(Q()));
    const mh = ctx.myHand?.() || {};
    const pose = { h: [...pk(head), ...pq(hq)], d: String(ctx.myDawn?.() || "").slice(0, 80), hk: [String(mh.model || "hand-none").slice(0, 24), String(mh.acc || "handacc-none").slice(0, 24)] };
    for (const H of hands) {
      if (!H.tracked) continue;
      pose[H.side === "left" ? "l" : "r"] = JOINTS.flatMap(n => pk(toTable(J(H, n).getWorldPosition(V()))));
    }
    const mine = seatCards(me);
    const c = mine.map(card => card.userData.held || (card.visible && !card.userData.mucked && card.position.distanceTo(slotPose(me, mine.indexOf(card)).p) > 0.01) ? [...pk(card.position), ...pq(card.quaternion)] : null);
    if (c.some(Boolean)) pose.c = c;
    { const P = props[me], off = (o, h) => o.position.distanceTo(h.p) > 0.004 || o.quaternion.angleTo(h.q) > 0.02;
      if (myThrows.length) pose.bt = myThrows.map(x => [x.id, ...pk(x.p), ...pk(x.v)]);
      pose.pr = [off(P.cigar, P.homeCig) ? [...pk(P.cigar.position), ...pq(P.cigar.quaternion)] : 0, off(P.can, P.homeCan) ? [...pk(P.can.position), ...pq(P.can.quaternion)] : 0, P.pf, P.drawing ? 1 : 0]; }
    const hc = hands.filter(H => H.holding?.type === "chips").map(H => [...pk(toTable(H.pinchPt).add(new THREE.Vector3(0, -CHIP_T * H.holding.chips.length, 0))), Math.min(20, H.holding.chips.length), H.holding.chips[0]]);
    if (hc.length) pose.hc = hc;
    try { gotOthers(await ctx.call("/poker/pose", { pose })); } catch { /* try again next time */ }
    poseBusy = false;
  }
  function gotOthers(d) {
    {
      const tt = now(), seen = new Set();
      for (const o of d.others || []) {
        seen.add(o.seat);
        let a = remotes.get(o.seat);
        if (!a || a.name !== o.name) { if (a) dropAvatar(a); a = makeAvatar(o.seat, o.name); remotes.set(o.seat, a); }
        // a brown ball they just threw (each throw once; ones already flying when you first see them are skipped)
        if (!a.balls) a.balls = new Set((o.pose?.bt || []).map(x => x[0]));
        for (const x of o.pose?.bt || []) if (Array.isArray(x) && x.length === 7 && !a.balls.has(x[0])) { a.balls.add(x[0]); spawnRemoteBall(o.name, o.seat, unpack(x, 1), unpack(x, 4)); }
        const last = a.samples[a.samples.length - 1], js = JSON.stringify(o.pose);
        // (kept in time order, so a late update never pulls them backward)
        if (!last || last.js !== js) { a.samples.push({ t: Math.max(tt - (o.age || 0), last ? last.t + 0.02 : 0), p: o.pose, js }); if (a.samples.length > 8) a.samples.shift(); }
      }
      for (const [s, a] of remotes) if (!seen.has(s)) { dropAvatar(a); remotes.delete(s); }
    }
  }

  // ============================================================================
  // EVERY FRAME
  // ============================================================================
  const turnRing = new THREE.Mesh(new THREE.RingGeometry(0.135, 0.15, 64, 1, 0, Math.PI * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true, opacity: .85, depthWrite: false })); turnRing.visible = false; table.add(turnRing);
  let ringK = -1;
  const betLabel = label(" ", { size: 0.026 }); betLabel.visible = false; table.add(betLabel);
  const commitRing = new THREE.Mesh(new THREE.RingGeometry(0.085, 0.097, 48, 1, 0, 0.01).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7dffa8, depthWrite: false, transparent: true })); commitRing.visible = false; table.add(commitRing);
  const dealerAv = null;   // (the dealer is David now: see DAVID, THE DEALER)
  const myTotal = label(" ", { size: 0.026 }); myTotal.visible = false; table.add(myTotal);
  const seatTags = Array.from({ length: SEATS }, (_, i) => { const l = label(" ", { size: 0.028 }); l.visible = false; table.add(l); return l; });
  let lastT = now();
  let frames = 0;
  /* ON A COMPUTER you sit in your seat (or, before you sit down, stand at the end of the table) and look around as you please:
     drag to turn your head, scroll to zoom in and out, double-click to look back at the table. You can't leave your seat. */
  const cam = { yaw: 0, pitch: -0.5, fov: 55, aimed: -2 };
  // (the small pane beside the flat table instead circles round the whole table: ctx.orbit)
  const orb = { yaw: 0, pitch: 0.62, dist: 1.55, aimed: -2, dragged: false };
  if (VIEW && ctx.orbit) {
    const el = renderer.domElement; let drag = null;
    el.style.touchAction = "none"; el.style.cursor = "grab";
    el.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, yaw: orb.yaw, pitch: orb.pitch }; el.setPointerCapture(e.pointerId); el.style.cursor = "grabbing"; });
    el.addEventListener("pointermove", e => { if (!drag) return; orb.dragged = true; orb.yaw = drag.yaw - (e.clientX - drag.x) * 0.006; orb.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.004, 0.15, 1.35); });
    const up = () => { drag = null; el.style.cursor = "grab"; };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", e => { e.preventDefault(); orb.dist = clamp(orb.dist * (e.deltaY > 0 ? 1.08 : 1 / 1.08), 0.7, 2.6); }, { passive: false });
    el.addEventListener("dblclick", () => { orb.dragged = false; orb.aimed = -2; });
  }
  function stepOrbitCamera() {
    const seat = me ?? 0;
    if (!orb.dragged && orb.aimed !== seat) { const p = seatFrames[seat].position; orb.yaw = Math.atan2(p.x, p.z); orb.pitch = 0.62; orb.dist = 1.55; orb.aimed = seat; }
    const c = table.position.clone().add(new THREE.Vector3(0, 0.05, 0));
    camera.position.set(c.x + Math.sin(orb.yaw) * Math.cos(orb.pitch) * orb.dist, c.y + Math.sin(orb.pitch) * orb.dist, c.z + Math.cos(orb.yaw) * Math.cos(orb.pitch) * orb.dist);
    camera.lookAt(c.x, c.y - 0.05, c.z);
    if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
  }
  if (VIEW && !ctx.orbit) {
    const el = renderer.domElement; let drag = null;
    el.style.touchAction = "none"; el.style.cursor = "grab";
    el.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch }; el.setPointerCapture(e.pointerId); el.style.cursor = "grabbing"; });
    el.addEventListener("pointermove", e => { if (!drag) return; cam.yaw = drag.yaw + (e.clientX - drag.x) * 0.005; cam.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.004, -1.35, 0.6); });
    const up = () => { drag = null; el.style.cursor = "grab"; };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", e => { e.preventDefault(); cam.fov = clamp(cam.fov * (e.deltaY > 0 ? 1.06 : 1 / 1.06), 28, 75); }, { passive: false });
    el.addEventListener("dblclick", () => { cam.aimed = -2; });
  }
  function stepWatchCamera() {
    if (ctx.orbit) return stepOrbitCamera();
    // your eyes, in your seat (seated height, a little back from the rail); looking at the middle of the table to start with
    const seated = me != null, key = seated ? me : -1;
    let eye;
    if (seated) { const p = seatFrames[me].position, d = Math.hypot(p.x, p.z) || 1; eye = new THREE.Vector3(p.x * (1 + 0.3 / d), 0.44, p.z * (1 + 0.3 / d)); }
    else eye = new THREE.Vector3(0, 0.62, B + 0.75);   // (not sitting yet: standing at the side of the table)
    const toMid = Math.atan2(-eye.x, -eye.z);
    if (cam.aimed !== key) { cam.yaw = 0; cam.pitch = seated ? -0.5 : -0.55; cam.fov = seated ? 58 : 55; cam.aimed = key; }
    const yaw = toMid + cam.yaw;
    const w = table.localToWorld(eye.clone());
    camera.position.copy(w);
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(yaw) * Math.cos(cam.pitch));
    const tgt = table.localToWorld(eye.clone().add(dir));
    camera.lookAt(tgt);
    if (camera.fov !== cam.fov) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  }
  renderer.setAnimationLoop((time, frame) => {
    frames++;
    if (stopped) return;
    const t = now(), realDt = t - lastT, dt = Math.min(0.05, realDt); lastT = t; dtNow = Math.min(0.25, realDt);
    if (VIEW) { if (!VIEW.isConnected) return end(); stepWatchCamera(); }
    else refSpace = renderer.xr.getReferenceSpace();
    if (renderer.xr.isPresenting && renderer.xr.updateCamera) renderer.xr.updateCamera(camera);
    table.updateMatrixWorld(true);
    hands.forEach(H => readHand(H, dt));
    if (mode === "place" && frame) stepPlacing(frame);
    if (turn) { const k = ease((t - turn.t0) / turn.dur); table.quaternion.copy(yawQ(turn.from + turn.d * k)); if (k >= 1) turn = null; }
    // seats: open ones offer "Sit Here" while you're choosing; taken ones show who's there
    seatUI.forEach((u, i) => {
      const s = view?.seats[i];
      u.g.visible = mode === "seat" && !!view && !(BJ && i === DEALER);
      u.b.visible = !s; u.pad.visible = !s;
      setLabel(u.tag, s ? s.name : "Open Seat", { size: 0.032 });
      u.tag.position.y = s ? 0.02 : 0.06;
      // the "Sit Here" button turns to face you, wherever you're standing
      if (u.g.visible) { const head = u.g.parent.worldToLocal(camera.getWorldPosition(V())); u.g.rotation.y = Math.atan2(head.x - u.g.position.x, head.z - u.g.position.z); }
    });
    // held things follow your hands
    for (const H of hands) {
      const hd = H.holding; if (!hd || !H.tracked) continue;
      const hf = handTableFrame(H);
      if (hd.type === "cards") {
        // looking through the fan: your other index finger slides the card under it up (only that one)
        const O = other(H); let under = null, best = 1;
        if (hd.cards.length > 1 && O.tracked && !O.holding) hd.cards.forEach(c => {
          const tipL = c.worldToLocal(O.tip.clone());
          if (Math.abs(tipL.x) < CARD_W / 2 && Math.abs(tipL.y) < 0.02 && tipL.z > -CARD_H / 2 && tipL.z < CARD_H / 2 + 0.03 && Math.abs(tipL.x) < best) { best = Math.abs(tipL.x); under = c; }
        });
        holdCards(H, hd, dtNow);
        hd.cards.forEach((c, n) => {
          if (hd.cards.length > 1) {
            let slide = c.userData.slide || 0;
            if (c === under) { const tipL = c.worldToLocal(O.tip.clone()); slide = clamp(CARD_H / 2 + 0.02 - tipL.z, 0, 0.035); }
            else if (!O.tracked || O.holding) slide = Math.max(0, slide - 0.004);   // (it slides back when you let go of it)
            c.userData.slide = slide; c.position.add(new THREE.Vector3(0, 0, -slide).applyQuaternion(c.quaternion));
          }
        });
        // bring a held card to your other card (on the table or in your other hand): they gather into this hand
        if (hd.cards.length === 1 && inHand()) {
          const c = hd.cards[0], o2 = seatCards(me).find(x => x !== c);
          if (!hd.armed && c.position.distanceTo(hd.from) > 0.06) hd.armed = true;   // (you've moved it away from where it was)
          if (!hd.armed) continue;
          if (o2 && !o2.userData.fly && !o2.userData.mucked && Math.hypot(o2.position.x - c.position.x, o2.position.z - c.position.z) < 0.05 && Math.abs(o2.position.y - c.position.y) < 0.035) { if (o2.userData.held) dropFrom(o2.userData.held, o2); grabCards(H, [o2], hd.by); ctx.sfx("card"); haptic(); }
        }
      } else if (hd.type === "pamphlet") hf.clone().multiply(hd.offset).decompose(myPamphlet.position, myPamphlet.quaternion, V());
      else if (hd.type === "prop") hf.clone().multiply(hd.offset).decompose(hd.obj.position, hd.obj.quaternion, V());
      else if (hd.type === "sheet") hf.clone().multiply(hd.offset).decompose(mySheet.position, mySheet.quaternion, V());
      else if (hd.type === "ball") { hd.ball.p.copy(hd.by === "grip" ? toTable(V().setFromMatrixPosition(H.frame)) : toTable(H.pinchPt)); hd.ball.m.position.copy(hd.ball.p); }
    }
    // cards
    const allCards = [...boardCards, ...SEAT_CARDS.flat().filter(Boolean), ...BJ_CARDS.flat(), ...bjGone];
    david.step(t, dtNow, view && view.toAct != null ? seatSpot(view.toAct, "cards") : null);
    for (const c of allCards) if (!c.userData.held) { if (c.userData.phys) stepCardPhys(c, dt); else stepFly(c, t); }
    for (let i = flyingObjs.length - 1; i >= 0; i--) { const f = flyingObjs[i], k = ease((t - f.t0) / f.dur); f.o.position.lerpVectors(f.fromP, f.toP, k); f.o.quaternion.slerpQuaternions(f.fromQ, f.toQ, k); if (k >= 1) flyingObjs.splice(i, 1); }
    // other players' held cards take the place of the ones on their table spot
    for (const [s, a] of remotes) {
      stepAvatar(a, t);
      a.talk.visible = !!(VOICE?.on() && VOICE.inVoice().has(s) && VOICE.talking(s));
      if (a.talk.visible) a.talk.scale.setScalar(1 + Math.sin(t * 12) * 0.03);
      const sc = SEAT_CARDS[s][0] ? SEAT_CARDS[s] : null;
      a.cards.forEach((c, k) => { if (!a.held[k] || !sc || sc[k].userData.mucked || !view?.seats[s]?.inHand) c.visible = false; });
      if (sc) sc.forEach((c, k) => { if (!c.userData.fly && !c.userData.mucked && view?.seats[s]?.inHand && view.phase !== "showdown") c.visible = !a.held[k]; });
    }
    // the cigars, cans and smoke
    props.forEach((P, i) => {
      const seated = !!view?.seats[i] && !(BJ && i === DEALER) && mode !== "place";
      P.tray.visible = P.cigar.visible = P.can.visible = seated;
      if (!seated || (i === me && mode !== "play")) { P.inMouth = null; P.inFingers = null; }
      if (!seated) { P.anim = null; P.drawing = false; P.cigar.position.copy(P.homeCig.p); P.cigar.quaternion.copy(P.homeCig.q); P.can.position.copy(P.homeCan.p); P.can.quaternion.copy(P.homeCan.q); }
      if (VIEW && i === me) { const a = ctx.act?.(); const n = a ? a[1] : -1; if (P.myA !== undefined && n !== P.myA && a) P.anim = { kind: a[0], t0: t }; P.myA = n; }
      stepPropAnim(i, t);
      stepCigar(P.cigar, dt, P.drawing || (P.anim?.kind === "smoke" && P.anim.drawing));
    });
    stepMyProps(t, dt); stepExhales(t, dtNow); stepSmoke(dt, t); stepBalls(t, Math.min(dtNow, 0.05));
    // pamphlets: yours can be picked up; the others lie at their seats
    stepPamphlet(myPamphlet, dt);
    myPamphlet.visible = me != null && mode === "play";
    mySheet.visible = !BJ && me != null && mode === "play";
    if (mySheet.visible && !mySheet.userData.placed) { mySheet.userData.placed = true; const h = rankHome(me); mySheet.position.copy(h.p); mySheet.quaternion.copy(h.q); }
    if (!mySheet.visible) mySheet.userData.placed = false;
    otherSheets.forEach((m, i) => { m.visible = !BJ && i !== me && !!view?.seats[i] && mode !== "place"; });
    if (myPamphlet.visible && !myPamphlet.userData.placed) { myPamphlet.userData.placed = true; const h = pamHome(me); myPamphlet.position.copy(h.p); myPamphlet.quaternion.copy(h.q); }
    if (me == null) myPamphlet.userData.placed = false;
    otherPamphlets.forEach((p, i) => { p.visible = i !== me && !!view?.seats[i] && mode !== "place"; stepPamphlet(p, dt); });
    // chips: stacks, bets, the pot, and chips sliding about
    towerSpots.length = 0;
    if (view) {
      view.seats.forEach((s, i) => {
        if (!s) { seatTags[i].visible = false; return; }
        const yaw = seatFrames[i].rotation.y;
        if (i === me) { if (towersFor !== s.stack || !myTowers.length) layoutTowers(); drawMyTowers(); }
        else drawPile(s.stack, seatSpot(i, "chips"), yaw, { towers: [], spread: 0.041 });
        if (s.bet > 0 && !(BJ && view.phase === "done")) drawPile(s.bet, seatSpot(i, "bet"), yaw, { spread: 0.04 });
        // name and stack over remote seats; what they did last
        const tag = seatTags[i];
        tag.visible = i !== me;
        const bjLine = BJ && s.cards?.length ? `\n${s.total > 21 ? "Bust" : s.total}${s.last && !/^(Bets|Hits|Stands)/.test(s.last) ? " · " + s.last : ""}` : "";
        if (tag.visible) { setLabel(tag, BJ ? `${s.name} · ${fmt(s.stack)}${bjLine || (s.out ? "\nSitting Out" : "")}` : `${s.name} · ${fmt(s.stack)}${s.last ? "\n" + s.last : s.out ? "\nSitting Out" : ""}`, { size: 0.026, bg: view.toAct === i ? "rgba(90,50,10,.9)" : "rgba(14,10,24,.8)" }); tag.position.copy(seatSpot(i, "cards")).setY(0.07); }
      });
      if (me != null) { stepLoose(dt, t); pending = betAllowed() ? looseValue(betLoose()) : 0; } else { loose.length = 0; myTowers = []; towersFor = null; pending = 0; }
      if (BJ) {
        // the dealer's total over the dealer's cards, and yours in front of you
        const d = view.dealer || [], bt = view.phase === "betting" ? Math.ceil(Math.max(0, view.timeLeft - (t - view.at))) : 0;
        const text = view.phase === "waiting" ? "Waiting for players" : view.phase === "betting" ? `Place your bets · ${bt}s` : d.length ? `Dealer · ${d.includes("??") ? "Shows " + view.dealerTotal : view.dealerTotal > 21 ? "Bust" : view.dealerTotal}` : " ";
        setLabel(potLabel, text, { size: 0.032 }); potLabel.visible = text !== " "; potLabel.position.copy(seatSpot(DEALER, "cards")).setY(0.11);
        dealerBtn.visible = false;
        const ms = mySeat();
        myTotal.visible = !!(ms && ms.cards?.length && mode === "play");
        if (myTotal.visible) { setLabel(myTotal, ms.total > 21 ? `${ms.total} · Bust` : ms.total === 21 && ms.cards.length === 2 ? "Blackjack" : String(ms.total), { size: 0.026, bg: ms.total > 21 ? "rgba(120,30,30,.9)" : "rgba(14,10,24,.82)" }); myTotal.position.copy(seatSpot(me, "cards")).setY(0.05); }
      } else {
        const inBets = view.seats.reduce((a, s) => a + (s ? s.bet : 0), 0), pot = Math.max(0, view.pot - inBets);
        if (pot > 0) drawPile(pot, new THREE.Vector3(0, 0, -0.08), 0, { spread: 0.045 });
        setLabel(potLabel, pot > 0 ? `Pot ${fmt(view.pot)}` : view.phase === "waiting" ? "Waiting for players" : " ", { size: 0.032 }); potLabel.visible = pot > 0 || view.phase === "waiting";
        dealerBtn.visible = view.seats[view.button] != null; if (dealerBtn.visible) dealerBtn.position.copy(seatSpot(view.button, "button")).setY(0.004);
      }
      // whose turn: a ring of light at their betting line that runs down with their time
      if (view.toAct != null) {
        const left = Math.max(0, view.timeLeft - (t - view.at)), k = clamp(left / view.turnTime, 0, 1), kk = Math.round(k * 60) / 60;
        if (kk !== ringK) { ringK = kk; turnRing.geometry.dispose(); turnRing.geometry = new THREE.RingGeometry(0.135, 0.15, 64, 1, Math.PI / 2, Math.max(0.01, k * Math.PI * 2)).rotateX(-Math.PI / 2); }
        turnRing.visible = true; turnRing.position.copy(seatSpot(view.toAct, "bet")).setY(0.002); turnRing.material.color.set(k < 0.25 ? 0xff5a4a : view.toAct === me ? 0x7dffa8 : 0xffd34a);
      } else turnRing.visible = false;
    }
    for (const H of hands) if (H.holding?.type === "chips" && H.tracked) drawHeld(H);
    for (let i = flyingChips.length - 1; i >= 0; i--) { const f = flyingChips[i], k = (t - f.t0) / f.dur; if (k < 0) continue; const e = ease(k); const p = V().lerpVectors(f.from, f.to, e); p.y = f.h + Math.sin(Math.PI * clamp(k, 0, 1)) * 0.03; chipDraw.push([f.k, p, Q()]); if (k >= 1) flyingChips.splice(i, 1); }
    // the bet you're putting out
    const pend = mode === "play" ? stepPending(t) : null;
    betLabel.visible = !!pend; commitRing.visible = !!(pend && pend.ok && pend.k > 0);
    if (pend) { setLabel(betLabel, pend.text, { size: 0.024, bg: pend.ok ? "rgba(10,60,30,.9)" : "rgba(80,20,20,.9)" }); betLabel.position.copy(seatSpot(me, "bet")).setY(0.09); }
    if (commitRing.visible) { commitRing.geometry.dispose(); commitRing.geometry = new THREE.RingGeometry(0.085, 0.097, 48, 1, Math.PI / 2, Math.max(0.01, pend.k * Math.PI * 2)).rotateX(-Math.PI / 2); commitRing.position.copy(seatSpot(me, "bet")).setY(0.003); }
    stepTaps(t); stepWave(t); stepButtons(t); stepSlot(t);
    // the message in front of you
    if (hud.visible) {
      if (t > messageUntil) hud.visible = false;
      const head = camera.getWorldPosition(V()), fwd = camera.getWorldDirection(V()), want = head.clone().addScaledVector(fwd.setY(Math.max(-0.2, Math.min(0.2, fwd.y))).normalize(), 0.75).add(new THREE.Vector3(0, 0.14, 0));
      hud.position.lerp(want, hud.userData.placed ? 0.06 : 1); hud.userData.placed = true;
    }
    // the light comes from above the table, so cards and chips cast soft shadows on the felt
    sun.position.copy(table.position).add(new THREE.Vector3(0.3, 1.6, 0.4)); sun.target.position.copy(table.position);
    flushChips(); billboards();
    sendPose(t);
    if (VOICE?.on() && !VIEW) {
      const head = camera.getWorldPosition(V()), fwd = camera.getWorldDirection(V()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(Q()));
      VOICE.spatialize(head, fwd, up, s => { const a = remotes.get(s); return a?.g.visible ? a.headG.getWorldPosition(V()) : view?.seats[s] ? seatFrames[s].getWorldPosition(V()).add(new THREE.Vector3(0, 0.45, 0)) : null; });
    }
    if (!VIEW || VIEW.offsetParent !== null) renderer.render(scene, camera);   // (not while the box is hidden)
  });

  // ============================================================================
  // ENDING
  // ============================================================================
  const finish = () => {
    if (stopped) return;
    stopped = true; renderer.setAnimationLoop(null); resizer?.disconnect();
    if (!VIEW) VOICE?.plain();   // (back on the normal screen, voices sound normal again)
    renderer.domElement.remove(); renderer.dispose();
    ctx.onEnd?.();
  };
  function end() { if (VIEW) finish(); else if (!stopped) session.end().catch(() => {}); }
  session?.addEventListener("end", finish);
  poll0 = async () => { try { const v = await ctx.call(`/poker/state?table=${ctx.tableId}`); if (v.version !== view?.version) applyState(view, v); view = v; view.at = now(); } catch { /* the next poll */ } };
  await poll0(); poll();
  if (VIEW) { table.visible = true; table.position.set(0, FLOOR_H, 0); base.visible = true; mode = "play"; }
  else say("Point your hand where you want the poker table, then pinch", 4);
  return { end, debug: { said: () => message, frames: () => frames, hands, table, view: () => view, scene, camera, seatCards, myPamphlet, pending: () => pending, mySheet, david, myBalls, flying, cam,
    throwAt: (x, y, z) => { const b = myBalls.find(q => q.state === "bowl"); if (!b) return false; const tp = toTable(new THREE.Vector3(x, y, z)), d = tp.clone().sub(b.p), T = d.length() / 4; throwBall(b, d.divideScalar(T).add(new THREE.Vector3(0, 4.9 * T, 0))); return true; }, loose, myTowers: () => myTowers, betDbg: () => [betAllowed(), loose.map(c => [inBetArea(c.p), !!c.lock, +c.p.x.toFixed(3), +c.p.z.toFixed(3)]), seatSpot(me ?? 0, "bet").toArray().map(x => +x.toFixed(3)), message], mode: () => mode, buttons, towerSpots, seatSpot, remotes, boardCards,
    props, smokeOn: () => smoke.filter(o => o.on).length,
    bjCards: () => BJ_CARDS.map(a => a.map(c => [c.userData.code, c.visible, +c.position.x.toFixed(3), +c.position.z.toFixed(3), c.userData.fly ? 1 : 0])), dealerAv, said2: () => message,
    btn: text => buttons.filter(b => b.userData.text === text && visibleUp(b)).map(b => { const v = b.getWorldPosition(V()); return [v.x, v.y, v.z]; }) } };
}
