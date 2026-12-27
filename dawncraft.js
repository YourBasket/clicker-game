/* =====================================================================
   DAWNCRAFT ART: the blocky pictures for the Mine and the Crafting Table.
   Everything is drawn here as tiny 16x16 pixel pictures (then shown big and sharp),
   so there are no picture files for it:
     Pix.block(kind)      a block: "stone", "iron", "gold", "diamond" (ore in stone), "air" (dug out), "table" (crafting table)
     Pix.crack(stage)     the cracks when you hit a block (stage 1 to 9)
     Pix.item(kind, tier) an item: "ingot"/"gem" for ores, "pickaxe", "sword", "helmet", "chestplate", "leggings", "boots", "apple", "stick"
   Each gives back a data: URL for an <img> or a CSS background (made once, then kept).
   ===================================================================== */
const Pix = (() => {
  const S = 16, cache = new Map();
  // a fixed random sequence, so the same block always looks the same
  const rng = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const canvas = () => { const c = document.createElement("canvas"); c.width = c.height = S; return c; };
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
  const TIER = { iron: "#d8d8d8", gold: "#ffd84a", diamond: "#4fe8ee", wood: "#a0743a", dawnium: "#4aa8ff" };
  const ORE = { iron: ["#d8af93", "#b98d6e", "#f0d0b8"], gold: ["#fce16a", "#d8a020", "#fff3b0"], diamond: ["#5ff0ff", "#1fb8c8", "#c8ffff"], dawnium: ["#e05aff", "#9a2ac8", "#f6c8ff"] };

  function stone(x, seed) {
    const r = rng(seed);
    for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) { const v = 112 + Math.floor(r() * 4) * 9 - (r() < .12 ? 26 : 0); x.fillStyle = `rgb(${v},${v},${v + 2})`; x.fillRect(i, j, 1, 1); }
  }
  // the three ores (Dawern, Glawn and Dawmond) have their own pictures of Dawn, in images/v2/ores/
  const ORE_PICS = { iron: 1, gold: 1, diamond: 1, dawnium: 1 };
  function block(kind) {
    if (ORE_PICS[kind]) return `images/v2/ores/${kind}-block.png`;
    const key = "b:" + kind;
    if (cache.has(key)) return cache.get(key);
    const c = canvas(), x = c.getContext("2d");
    if (kind === "air") { x.fillStyle = "#14101c"; x.fillRect(0, 0, S, S); const r = rng(7); for (let k = 0; k < 18; k++) { x.fillStyle = `rgba(0,0,0,${.2 + r() * .3})`; x.fillRect(Math.floor(r() * S), Math.floor(r() * S), 1, 1); } }
    else if (kind === "table") {
      const r = rng(11);
      for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) { const v = r(); x.fillStyle = v < .3 ? "#8a5a2a" : v < .7 ? "#a0743a" : "#b88a4a"; x.fillRect(i, j, 1, 1); }
      x.fillStyle = "#5a3a1a"; x.fillRect(0, 0, S, 1); x.fillRect(0, 5, S, 1); x.fillRect(0, S - 1, S, 1); x.fillRect(0, 0, 1, S); x.fillRect(S - 1, 0, 1, S); x.fillRect(5, 0, 1, 5); x.fillRect(10, 0, 1, 5);
      x.fillStyle = "#c8c8c8"; x.fillRect(3, 8, 3, 2); x.fillRect(4, 10, 1, 4); x.fillStyle = "#7a7a7a"; x.fillRect(10, 8, 3, 3); x.fillStyle = "#6a4a2a"; x.fillRect(11, 11, 1, 3);
    } else {
      stone(x, kind === "stone" ? 3 : kind === "iron" ? 5 : kind === "gold" ? 9 : 13);
      if (ORE[kind]) {
        const [m, d, l] = ORE[kind], r = rng(kind.length * 31);
        // five small clumps of ore
        for (const [cx, cy] of [[3, 3], [10, 2], [6, 8], [12, 10], [3, 12]]) for (let k = 0; k < 5; k++) {
          const px = cx + Math.floor(r() * 3), py = cy + Math.floor(r() * 3);
          x.fillStyle = r() < .3 ? d : r() < .8 ? m : l; x.fillRect(px, py, 1, 1);
        }
      }
    }
    const url = c.toDataURL();
    cache.set(key, url);
    return url;
  }
  function crack(stage) {
    const key = "c:" + stage;
    if (cache.has(key)) return cache.get(key);
    const c = canvas(), x = c.getContext("2d"), r = rng(99);
    x.fillStyle = "rgba(0,0,0,.75)";
    // lines walking out from the middle; more and longer for later stages
    for (let k = 0; k < 7; k++) {
      let px = 7 + Math.floor(r() * 3), py = 7 + Math.floor(r() * 3);
      const dx = r() < .5 ? -1 : 1, dy = r() < .5 ? -1 : 1, len = Math.round(stage * (.6 + r() * .9));
      for (let s = 0; s < len; s++) { x.fillRect(px, py, 1, 1); if (r() < .6) px += dx; else py += dy; if (r() < .2) py -= dy; if (px < 0 || py < 0 || px >= S || py >= S) break; }
      if (k >= stage) break;
    }
    const url = c.toDataURL();
    cache.set(key, url);
    return url;
  }
  /* items: each letter is a pixel. o = outline, m = main colour, l = light, d = dark, b/B = wood, r/R = red (apple), g = green (leaf), . = nothing */
  const SHAPES = {
    ingot: ["................", "................", "................", "................", "................", "......oooooooo..", "....oolllllllo..",
      "...ollmmmmmmdo..", "..olmmmmmmmddo..", ".olmmmmmmmdddo..", ".ommmmmmmmddo...", ".oddddddddddo...", ".oooooooooooo...", "................", "................", "................"],
    gem: ["................", "................", "....oooooooo....", "...ollmllmmdo...", "..ollmmlmmmddo..", ".olllmmmlmmmddo.", ".oooooooooooooo.", "..olmmmmmmmmdo..",
      "...olmmmmmmdo...", "....olmmmmdo....", ".....olmmdo.....", "......olmo......", ".......oo.......", "................", "................", "................"],
    stick: ["................", "................", "...........bo...", "..........bBo...", ".........bBo....", "........bBo.....", ".......bBo......", "......bBo.......",
      ".....bBo........", "....bBo.........", "...bBo..........", "..bBo...........", "..oo............", "................", "................", "................"],
    sword: ["................", ".............oo.", "............olo.", "...........olmo.", "..........olmo..", ".........olmo...", "........olmo....", ".oo....olmo.....",
      ".olo..olmo......", "..olmolmo.......", "...olmmo........", "...oBbo.........", "..oBbBoo........", ".oBbo.olo.......", ".oo....oo.......", "................"],
    pickaxe: ["................", "....oooooo......", "...olmmmmmloo...", "..olmooooomldo..", ".olmo....oBbmdo.", ".omo....oBbo.omo", ".oo....oBbo...oo", "......oBbo......",
      ".....oBbo.......", "....oBbo........", "...oBbo.........", "..oBbo..........", ".oBbo...........", ".oo.............", "................", "................"],
    helmet: ["................", "................", "................", "....oooooooo....", "...ollmmmmmmo...", "..olmmmmmmmmdo..", "..olmmmmmmmmdo..", "..olmmmmmmmmdo..",
      "..olmmoooommdo..", "..olmo....omdo..", "..olmo....omdo..", "..oooo....oooo..", "................", "................", "................", "................"],
    chestplate: ["................", "..oooo....oooo..", ".olmmo....omddo.", ".olmmmoooommmdo.", ".olmmmmmmmmmmdo.", "..ooommmmmmmoo..", "....olmmmmmdo...", "....olmmmmmdo...",
      "....olmmmmmdo...", "....olmmmmmdo...", "....olmmmmmdo...", "....olmmmmmdo...", "....ooooooooo...", "................", "................", "................"],
    leggings: ["................", "....ooooooooo...", "....olmmmmmmdo..", "....olmmmmmmdo..", "....olmmoomddo..", "....olmo..omdo..", "....olmo..omdo..", "....olmo..omdo..",
      "....olmo..omdo..", "....olmo..omdo..", "....olmo..omdo..", "....oooo..oooo..", "................", "................", "................", "................"],
    boots: ["................", "................", "................", "................", "................", "...oooo..oooo...", "...olmo..olmo...", "...olmo..olmo...",
      "...olmo..olmo...", "..ollmo..ollmo..", ".olmmmo..olmmmo.", ".olmmdo..olmmdo.", ".oooooo..oooooo.", "................", "................", "................"],
    apple: ["................", "........b.......", ".......bg.......", "......bggg......", "...oooobooooo...", "..ollmmmmmmmdo..", ".olllmmmmmmmmdo.", ".ollmmmmmmmmmdo.",
      ".olmmmmmmmmmmdo.", ".ommmmmmmmmmddo.", ".ommmmmmmmmddo..", "..ommmmmmmmddo..", "...oommmmmddo...", ".....oooooo.....", "................", "................"],
    // a vial of Compound D (the blue serum)
    cd: ["................", "......oooo......", "......oBBo......", ".....oooooo.....", "......olmo......", "......olmo......", ".....olmmdo.....", "....olmmmmdo....",
      "...olmmmmmmdo...", "...olmmmmmmdo...", "...olmmmmmmdo...", "...olmmmmmmdo...", "....olmmmmdo....", ".....oooooo.....", "................", "................"],
    table: null,
  };
  function item(kind, tier = "iron") {
    const key = "i:" + kind + ":" + tier;
    if (cache.has(key)) return cache.get(key);
    if (kind === "table") return block("table");
    const c = canvas(), x = c.getContext("2d"), rows = SHAPES[kind] || SHAPES.ingot;
    const main = kind === "apple" ? "#ffd84a" : TIER[tier] || TIER.iron;
    const pal = { o: "#1a1420", m: main, l: shade(main, 1.25), d: shade(main, .7), b: "#a0743a", B: "#6a4a22", g: "#4fbf3a", r: "#e03a3a", R: "#a02020" };
    rows.forEach((row, j) => [...row].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
    const url = c.toDataURL();
    cache.set(key, url);
    return url;
  }
  // an ore's own little picture: ingots for iron and gold, a gem for diamond
  const ore = id => ORE_PICS[id] ? `images/v2/ores/${id}.png` : item("ingot", id);
  return { block, crack, item, ore, TIER };
})();
