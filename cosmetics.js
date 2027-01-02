/* STORE ITEMS (after beating Dawnos). Each has an id, a kind, a name and a price:
     dawns: costs Dawns (the Shop) · dust: costs David Dust (the David Store, its own cooler, animated items)
   - skin: a picture for Dawn (aura: the aura behind her, like Dawnku's)
   - style: a color effect on her picture ("style-..." classes in style.css)
   - border: the frame around her picture ("border-..." classes in style.css)
   - fx: what flies out when you click Dawn
   - bg: the background of Dawn's pane ("bg-..." classes in style.css)
   - cursor: the mouse pointer over the whole game (David Store ones leave a sparkly trail)
   - banner: your row's background on the leaderboard (art on the right, fading across the whole row)
   - gif: a GIF you can send in Global Chat (bought once, nothing to equip)
   - music: the soundtrack on the main screen (a song from songs.js)
   - hand: your hand model at the AR poker table (everyone sees it; pictures in images/hands/)
   - handacc: an accessory on your hands at the AR poker table
   - felt: the cloth on a Poker or Dawn Jack table (the host's: whoever's been sitting there the longest)
   - deck: your cards at the Poker and Dawn Jack tables (everyone at the table sees your cards in your deck)
   "wheel: N" ones (gift: true) are only won on the Casino's Daily Wheel, once it's at level N
   "free" ones everyone has. Prices are easy to change here.
   SEASONAL items have season: "christmas" etc. (see SEASONS at the bottom): they're only sold in the
   Seasonal shop while that season or holiday is on (by the real date), but you keep them after. */
"use strict";
const COSMETICS = (() => {
  const L = [
    // ---- skins ----
    { id: "skin-dawnbob", kind: "skin", name: "Dawnbob", image: "images/dawnbob.jpg", free: true },
    { id: "skin-normal", kind: "skin", name: "Dawn", dawns: 1e16, image: "images/dawn-normal.jpg" },
    { id: "skin-kid", kind: "skin", name: "Kid Dawn", dawns: 2e16, image: "images/dawn-kid.jpg" },
    { id: "skin-old", kind: "skin", name: "Old Dawn", dawns: 4e16, image: "images/dawn-old.jpg" },
    { id: "skin-man", kind: "skin", name: "Man Dawn", dawns: 8e16, image: "images/dawn-man.jpg" },
    { id: "skin-dawnsenberg", kind: "skin", name: "Dawnsenberg", dawns: 1.5e17, image: "images/dawn-dawnsenberg.jpg" },
    { id: "skin-temu", kind: "skin", name: "Temu Dawn", dawns: 3e17, image: "images/temu-dawn-still.jpg" },
    { id: "skin-cps", kind: "skin", name: "CPS Dawn", dawns: 5e17, image: "images/cps-dawn.png", fit: "contain" },
    { id: "skin-dawnku", kind: "skin", name: "Dawnku", dawns: 1e18, image: "images/dawnku.jpg" },
    { id: "skin-dawngod", kind: "skin", name: "Dawn God", dawns: 2e18, image: "images/dawnku-red.jpg", aura: "images/aura-pink.webp" },
    { id: "skin-superdawngod", kind: "skin", name: "Super Dawn God", dawns: 4e18, image: "images/dawnku-blue.jpg", aura: "images/aura-blue.webp" },
    { id: "skin-ultra", kind: "skin", name: "Ultra Dawn", dawns: 1e19, image: "images/dawnku-galaxy.jpg", aura: "images/aura-galaxy.webp" },
    { id: "skin-67", kind: "skin", name: "67 Dawn", dawns: 6.7e17, image: "images/dawn-67.jpg" },

    // ---- borders around Dawn's picture ----
    { id: "border-none", kind: "border", name: "No border", free: true },
    { id: "border-silver", kind: "border", name: "Silver", dawns: 1e16 },
    { id: "border-gold", kind: "border", name: "Gold", dawns: 3e16 },
    { id: "border-rose", kind: "border", name: "Rose", dawns: 5e16 },
    { id: "border-mint", kind: "border", name: "Mint", dawns: 8e16 },
    { id: "border-rainbow", kind: "border", name: "Rainbow", dawns: 2e17 },

    // ---- color styles ----
    { id: "style-none", kind: "style", name: "No style", free: true },
    { id: "style-gold", kind: "style", name: "Gold", dawns: 2e16 },
    { id: "style-neon", kind: "style", name: "Neon", dawns: 5e16 },
    { id: "style-retro", kind: "style", name: "Retro", dawns: 1e17 },
    { id: "style-frozen", kind: "style", name: "Frozen", dawns: 2e17 },
    { id: "style-glitch", kind: "style", name: "Glitch", dawns: 6e17 },

    // ---- click effects ----
    { id: "fx-none", kind: "fx", name: "Just the numbers", free: true },
    { id: "fx-sparkles", kind: "fx", name: "Sparkles", dawns: 1e16, glyphs: ["✦", "✧"], colors: ["#fff6a8", "#ffd84a", "#ffffff"] },
    { id: "fx-hearts", kind: "fx", name: "Hearts", dawns: 3e16, glyphs: ["♥"], colors: ["#ff4f8b", "#ff7aa8", "#ff2e63"] },
    { id: "fx-stars", kind: "fx", name: "Stars", dawns: 8e16, glyphs: ["★"], colors: ["#ffd23a", "#ffe680", "#ffb300"] },
    { id: "fx-confetti", kind: "fx", name: "Confetti", dawns: 2e17, glyphs: ["▬", "■", "▲"], colors: ["#ff4f7a", "#3ad1ff", "#ffd23a", "#40c057", "#9b6bff"] },
    { id: "fx-lightning", kind: "fx", name: "Lightning", dawns: 5e17, glyphs: ["ϟ"], colors: ["#7fd8ff", "#ffffff", "#ffe14d"] },

    // ---- cursors (svg: a 32x32 picture, hot: where it clicks) ----
    { id: "cursor-none", kind: "cursor", name: "Normal cursor", free: true },
    { id: "cursor-gold", kind: "cursor", name: "Golden Arrow", dawns: 1e16, hot: [3,2],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><defs><linearGradient id=\"g\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#fff3b0\"/><stop offset=\".45\" stop-color=\"#f5c542\"/><stop offset=\"1\" stop-color=\"#a87a12\"/></linearGradient></defs><path d=\"M3 2 L3 24 L9 18.5 L13 28 L17 26.3 L13.2 17 L21 17 Z\" fill=\"url(#g)\" stroke=\"#5a3d00\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/><path d=\"M5.5 6 L5.5 14\" stroke=\"#fffbe6\" stroke-width=\"1.4\" stroke-linecap=\"round\" opacity=\".8\"/></svg>" },
    { id: "cursor-pixel", kind: "cursor", name: "Pixel Arrow", dawns: 3e16, hot: [2,1],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><g shape-rendering=\"crispEdges\"><rect x=\"2.0\" y=\"1.0\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"2.7\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"3.7\" y=\"2.7\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"4.4\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"3.7\" y=\"4.4\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"5.4\" y=\"4.4\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"6.1\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"3.7\" y=\"6.1\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"5.4\" y=\"6.1\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"7.1\" y=\"6.1\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"7.8\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"3.7\" y=\"7.8\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"5.4\" y=\"7.8\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"7.1\" y=\"7.8\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"8.8\" y=\"7.8\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"9.5\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"3.7\" y=\"9.5\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"5.4\" y=\"9.5\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"7.1\" y=\"9.5\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"8.8\" y=\"9.5\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"10.5\" y=\"9.5\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"11.2\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"3.7\" y=\"11.2\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"5.4\" y=\"11.2\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"7.1\" y=\"11.2\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"8.8\" y=\"11.2\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"10.5\" y=\"11.2\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"12.2\" y=\"11.2\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"12.9\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"3.7\" y=\"12.9\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"5.4\" y=\"12.9\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"7.1\" y=\"12.9\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"8.8\" y=\"12.9\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"10.5\" y=\"12.9\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"12.2\" y=\"12.9\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"13.9\" y=\"12.9\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"14.6\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"3.7\" y=\"14.6\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"5.4\" y=\"14.6\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"7.1\" y=\"14.6\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"8.8\" y=\"14.6\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"10.5\" y=\"14.6\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"12.2\" y=\"14.6\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"13.9\" y=\"14.6\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"15.6\" y=\"14.6\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"16.3\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"3.7\" y=\"16.3\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"5.4\" y=\"16.3\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"7.1\" y=\"16.3\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"8.8\" y=\"16.3\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"10.5\" y=\"16.3\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"12.2\" y=\"16.3\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"13.9\" y=\"16.3\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"15.6\" y=\"16.3\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"17.3\" y=\"16.3\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"18.0\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"3.7\" y=\"18.0\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"5.4\" y=\"18.0\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"7.1\" y=\"18.0\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"8.8\" y=\"18.0\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"10.5\" y=\"18.0\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"12.2\" y=\"18.0\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"13.9\" y=\"18.0\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"15.6\" y=\"18.0\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"17.3\" y=\"18.0\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"19.0\" y=\"18.0\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"19.7\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"3.7\" y=\"19.7\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"5.4\" y=\"19.7\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"7.1\" y=\"19.7\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"8.8\" y=\"19.7\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"10.5\" y=\"19.7\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"12.2\" y=\"19.7\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"21.4\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"3.7\" y=\"21.4\" width=\"1.8\" height=\"1.8\" fill=\"#bff2ff\"/><rect x=\"5.4\" y=\"21.4\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"8.8\" y=\"21.4\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"10.5\" y=\"21.4\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"12.2\" y=\"21.4\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"13.9\" y=\"21.4\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"23.1\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"3.7\" y=\"23.1\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"8.8\" y=\"23.1\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"10.5\" y=\"23.1\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"12.2\" y=\"23.1\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"13.9\" y=\"23.1\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"2.0\" y=\"24.8\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"10.5\" y=\"24.8\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"12.2\" y=\"24.8\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"13.9\" y=\"24.8\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"15.6\" y=\"24.8\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"10.5\" y=\"26.5\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"12.2\" y=\"26.5\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"13.9\" y=\"26.5\" width=\"1.8\" height=\"1.8\" fill=\"#3ad1ff\"/><rect x=\"15.6\" y=\"26.5\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"12.2\" y=\"28.2\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/><rect x=\"13.9\" y=\"28.2\" width=\"1.8\" height=\"1.8\" fill=\"#0b1020\"/></g></svg>" },
    { id: "cursor-heart", kind: "cursor", name: "Heart Arrow", dawns: 6e16, hot: [3,2],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><path d=\"M3 2 L3 24 L9 18.5 L13 28 L17 26.3 L13.2 17 L21 17 Z\" fill=\"#ff4f8b\" stroke=\"#7a0030\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/><path d=\"M22 20c0-2.2 3.2-3 4 -.6c.8-2.4 4-1.6 4 .6c0 2.4-4 5-4 5s-4-2.6-4-5z\" fill=\"#ff2e63\" stroke=\"#fff\" stroke-width=\"1\"/></svg>" },
    { id: "cursor-star", kind: "cursor", name: "Star Arrow", dawns: 1e17, hot: [3,2],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><path d=\"M3 2 L3 24 L9 18.5 L13 28 L17 26.3 L13.2 17 L21 17 Z\" fill=\"#fff\" stroke=\"#1d1d3a\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/><path d=\"M24 15l1.6 3.4 3.7.4-2.8 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.8-2.5 3.7-.4z\" fill=\"#ffd23a\" stroke=\"#a86b00\" stroke-width=\"1\"/></svg>" },
    { id: "cursor-wand", kind: "cursor", name: "Magic Wand", dawns: 3e17, hot: [23,8],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><path d=\"M4 28 L19 13\" stroke=\"#2a1a4a\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M4 28 L19 13\" stroke=\"#8a5cff\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M15 17 L19 13\" stroke=\"#fff\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M23 2l1.4 4.6L29 8l-4.6 1.4L23 14l-1.4-4.6L17 8l4.6-1.4z\" fill=\"#fff6a8\" stroke=\"#c99a00\" stroke-width=\".9\"/><circle cx=\"29\" cy=\"15\" r=\"1.3\" fill=\"#ffd84a\"/><circle cx=\"16\" cy=\"4\" r=\"1\" fill=\"#ffd84a\"/></svg>" },
    { id: "cursor-sword", kind: "cursor", name: "Sword", dawns: 7e17, hot: [3,3],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><path d=\"M3 3 L19 19\" stroke=\"#2b2f3a\" stroke-width=\"5.2\" stroke-linecap=\"round\"/><path d=\"M3 3 L19 19\" stroke=\"#dfe6f0\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M4 4 L18 18\" stroke=\"#fff\" stroke-width=\"1\" stroke-linecap=\"round\"/><path d=\"M15 23 L23 15\" stroke=\"#6b3d12\" stroke-width=\"3.4\" stroke-linecap=\"round\"/><path d=\"M20 20 L27 27\" stroke=\"#8a5a2b\" stroke-width=\"3.4\" stroke-linecap=\"round\"/><circle cx=\"28\" cy=\"28\" r=\"2.4\" fill=\"#f5c542\" stroke=\"#6b4a00\"/></svg>" },

    // ---- backgrounds for Dawn's pane (the CSS is in style.css, "bg-..." classes) ----
    { id: "bg-none", kind: "bg", name: "Stage colors", free: true },
    { id: "bg-sunset", kind: "bg", name: "Sunset", dawns: 2e16 },
    { id: "bg-ocean", kind: "bg", name: "Ocean", dawns: 5e16 },
    { id: "bg-candy", kind: "bg", name: "Candy", dawns: 1e17 },
    { id: "bg-synthwave", kind: "bg", name: "Synthwave", dawns: 3e17 },
    { id: "bg-galaxy", kind: "bg", name: "Galaxy", dawns: 8e17 },

    // ---- leaderboard banners: bg = the art (on the right), emoji = a pattern, img = a picture on the right ----
    { id: "banner-none", kind: "banner", name: "Plain", free: true },
    { id: "banner-sunset", kind: "banner", name: "Sunset", dawns: 2e16, bg: "linear-gradient(90deg, #2b1055, #d53a9d 60%, #ffb347)" },
    { id: "banner-ocean", kind: "banner", name: "Ocean", dawns: 4e16, bg: "linear-gradient(90deg, #031529, #0a4f8a 55%, #3fc5ff)", emoji: "🌊" },
    { id: "banner-neon", kind: "banner", name: "Neon Grid", dawns: 8e16, bg: "repeating-linear-gradient(90deg, #ff2bd655 0 2px, transparent 2px 22px), repeating-linear-gradient(0deg, #3ad1ff44 0 2px, transparent 2px 22px), linear-gradient(90deg, #120024, #3b0a5c)" },
    { id: "banner-gold", kind: "banner", name: "Gold Bars", dawns: 2e17, bg: "repeating-linear-gradient(115deg, #a87a12 0 14px, #f5c542 14px 30px, #fff3b0 30px 34px)" },
    { id: "banner-dawn", kind: "banner", name: "Dawn Fan", dawns: 4e17, bg: "linear-gradient(90deg, #1b2133, #f2a65a)", img: "images/dawn-normal.jpg" },
    { id: "banner-dawnbob", kind: "banner", name: "Bikini Bottom", dawns: 6e17, bg: "linear-gradient(90deg, #0a4f8a, #7fd0f2)", img: "images/dawnbob.jpg" },

    // ---- Global Chat GIFs (the free ones are listed in chat.js) ----
    { id: "gif-doom-dawn", kind: "gif", name: "Doom Dawn", gif: "doom-dawn", dawns: 1e16 },
    { id: "gif-bearded-dawn", kind: "gif", name: "Bearded Dawn", gif: "bearded-dawn", dawns: 1e16 },
    { id: "gif-cool-dawn", kind: "gif", name: "Cool Dawn", gif: "cool-dawn", dawns: 2e16 },
    { id: "gif-hero-dawn", kind: "gif", name: "Hero Dawn", gif: "hero-dawn", dawns: 3e16 },
    { id: "gif-professor-dawn", kind: "gif", name: "Professor Dawn", gif: "professor-dawn", dawns: 3e16 },
    { id: "gif-business-dawn", kind: "gif", name: "Business Dawn", gif: "business-dawn", dawns: 4e16 },
    { id: "gif-sparkle-dawn", kind: "gif", name: "Sparkle Dawn", gif: "sparkle-dawn", dawns: 5e16 },
    { id: "gif-ultimate-dawn", kind: "gif", name: "Ultimate Dawn", gif: "ultimate-dawn", dawns: 1e17 },
    { id: "gif-67-dawn", kind: "gif", name: "67 Dawn", gif: "67-dawn", dawns: 6.7e16 },
    { id: "gif-dewghie", kind: "gif", name: "Uh... Dewghie", gif: "dewghie", dawns: 5e17, clears: 0 },
    { id: "gif-dawnchi", kind: "gif", name: "Oui Oui Dawnchi", gif: "dawnchi", dawns: 2e18, clears: 2 },
    { id: "gif-dawniko", kind: "gif", name: "Kiai Dawniko", gif: "dawniko", dawns: 5e18, clears: 3 },
    { id: "gif-dawnlight", kind: "gif", name: "Shine On", gif: "dawnlight", dawns: 1e19, clears: 4 },
    { id: "gif-the-deawn", kind: "gif", name: "Blub Blub", gif: "the-deawn", dawns: 3e19, clears: 6 },
    { id: "gif-queen-mawn", kind: "gif", name: "Queen Slash", gif: "queen-mawn", dawns: 8e19, clears: 7 },
    { id: "gif-sister-dawn", kind: "gif", name: "Big Brain", gif: "sister-dawn", dawns: 2e20, clears: 8 },

    // ---- soundtracks (songs from songs.js) ----
    { id: "music-none", kind: "music", name: "Dawn's own theme", free: true },
    // ---- hands at the AR poker table: models (cost more) and accessories ----
    { id: "hand-none", kind: "hand", name: "Your Hand", free: true },
    { id: "handacc-none", kind: "handacc", name: "No Accessory", free: true },
    { id: "handacc-nails", kind: "handacc", name: "Purple Nails", dawns: 1.5e16 },
    { id: "handacc-ring", kind: "handacc", name: "Gold Ring", dawns: 2e16 },
    { id: "handacc-bracelet", kind: "handacc", name: "Friendship Bracelet", dawns: 2.5e16 },
    { id: "handacc-watch", kind: "handacc", name: "Dawn Watch", dawns: 4e16 },
    { id: "hand-glove", kind: "hand", name: "Dawn Glove", dawns: 1.5e17 },
    { id: "hand-bone", kind: "hand", name: "Skeleton Hand", dawns: 2.5e17 },
    { id: "hand-gold", kind: "hand", name: "Golden Hand", dawns: 4e17 },
    { id: "hand-robot", kind: "hand", name: "Robot Hand", dawns: 6e17 },
    { id: "music-normal", kind: "music", name: "Dawn", song: "Normal Dawn", dawns: 1e16 },
    { id: "music-kid", kind: "music", name: "Kid Dawn", song: "Kid Dawn", dawns: 2e16 },
    { id: "music-old", kind: "music", name: "Old Dawn", song: "Old Dawn", dawns: 4e16 },
    { id: "music-man", kind: "music", name: "Man Dawn", song: "Man Dawn", dawns: 8e16 },
    { id: "music-dawnsenberg", kind: "music", name: "Dawnsenberg", song: "Dawnsenberg", dawns: 1.5e17 },
    { id: "music-temu", kind: "music", name: "Temu Dawn", song: "Temu Dawn", dawns: 3e17 },
    { id: "music-dawnos", kind: "music", name: "Dawnos", song: "Dawnos", dawns: 6e17 },
    { id: "music-battle", kind: "music", name: "Dawnos Battle", song: "Dawnos Battle", dawns: 1e18 },

    // ---- THE DAVID STORE: exclusive, animated, paid in David Dust ----
    // ---- hands at the AR poker table (animated) ----
    { id: "handacc-dawmondring", kind: "handacc", name: "Dawmond Ring", dust: 8e6, david: true },
    { id: "handacc-aura", kind: "handacc", name: "Golden Aura", dust: 1.5e7, david: true },
    { id: "handacc-trail", kind: "handacc", name: "David Dust Trail", dust: 2.5e7, david: true },
    { id: "handacc-stones", kind: "handacc", name: "David Stone Rings", dust: 4e7, david: true },
    { id: "hand-ghost", kind: "hand", name: "Ghost Hand", dust: 5e7, david: true },
    { id: "hand-dawmond", kind: "hand", name: "Dawmond Hand", dust: 8e7, david: true },
    { id: "hand-galaxy", kind: "hand", name: "Galaxy Hand", dust: 1.2e8, david: true },
    { id: "hand-gauntlet", kind: "hand", name: "David Gauntlet", dust: 2e8, david: true },
    { id: "border-galaxy", kind: "border", name: "Galaxy Swirl", dust: 5e6, david: true },
    { id: "border-inferno", kind: "border", name: "Inferno", dust: 1e7, david: true },
    { id: "border-thunder", kind: "border", name: "Thunder", dust: 2e7, david: true },
    { id: "border-prism", kind: "border", name: "Prism", dust: 4e7, david: true },
    { id: "border-david", kind: "border", name: "David's Gold", dust: 1e8, david: true },
    { id: "bg-aurora", kind: "bg", name: "Aurora", dust: 5e6, david: true },
    { id: "bg-starfield", kind: "bg", name: "Starfield", dust: 1e7, david: true },
    { id: "bg-lava", kind: "bg", name: "Lava Lamp", dust: 2e7, david: true },
    { id: "bg-matrix", kind: "bg", name: "Dawn Code", dust: 4e7, david: true },
    { id: "bg-realm", kind: "bg", name: "David's Realm", dust: 1e8, david: true },
    { id: "cursor-gauntlet", kind: "cursor", name: "David Gauntlet", dust: 5e6, david: true, hot: [3,2], trail: ["#ff3b3b","#3a8bff","#40d060","#b84dff","#ff9a1a"],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><path d=\"M3 2 L3 24 L9 18.5 L13 28 L17 26.3 L13.2 17 L21 17 Z\" fill=\"#d9a520\" stroke=\"#4a2f00\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/><circle cx=\"7\" cy=\"12\" r=\"1.7\" fill=\"#ff3b3b\"/><circle cx=\"7\" cy=\"17\" r=\"1.7\" fill=\"#3a8bff\"/><circle cx=\"11\" cy=\"16.5\" r=\"1.7\" fill=\"#40d060\"/><circle cx=\"10.5\" cy=\"21.5\" r=\"1.7\" fill=\"#b84dff\"/><circle cx=\"15\" cy=\"24.5\" r=\"1.5\" fill=\"#ff9a1a\"/></svg>" },
    { id: "cursor-ball", kind: "cursor", name: "David Ball", dust: 1e7, david: true, hot: [3,2], trail: ["#ffb52e","#ff7a00","#fff2c4"],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><defs><radialGradient id=\"o\" cx=\".35\" cy=\".3\" r=\".75\"><stop offset=\"0\" stop-color=\"#fff2c4\"/><stop offset=\".35\" stop-color=\"#ffb52e\"/><stop offset=\"1\" stop-color=\"#c45a00\"/></radialGradient></defs><path d=\"M3 2 L3 15 L7 11 Z\" fill=\"#fff\" stroke=\"#3a1c00\" stroke-width=\"1.4\" stroke-linejoin=\"round\"/><circle cx=\"18\" cy=\"18\" r=\"11\" fill=\"url(#o)\" stroke=\"#6b2d00\" stroke-width=\"1.4\"/><path d=\"M15 16.5l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3zM21.5 12.5l.8 1.6 1.8.2-1.3 1.2.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.2 1.8-.2zM21.5 19.5l.8 1.6 1.8.2-1.3 1.2.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.2 1.8-.2z\" fill=\"#e0281a\"/><ellipse cx=\"14\" cy=\"12.5\" rx=\"3\" ry=\"1.6\" fill=\"#fff\" opacity=\".7\" transform=\"rotate(-30 14 12.5)\"/></svg>" },
    { id: "cursor-comet", kind: "cursor", name: "Comet", dust: 2e7, david: true, hot: [7,7], trail: ["#9fe8ff","#3ad1ff","#ffffff"],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><defs><radialGradient id=\"c\" cx=\".4\" cy=\".4\"><stop offset=\"0\" stop-color=\"#fff\"/><stop offset=\".5\" stop-color=\"#9fe8ff\"/><stop offset=\"1\" stop-color=\"#2a7bff\"/></radialGradient></defs><path d=\"M6 6 L30 22 L22 30 Z\" fill=\"#3ad1ff\" opacity=\".35\"/><path d=\"M6 6 L26 20 L20 26 Z\" fill=\"#7fe0ff\" opacity=\".5\"/><circle cx=\"7\" cy=\"7\" r=\"5\" fill=\"url(#c)\" stroke=\"#fff\" stroke-width=\"1\"/></svg>" },
    { id: "cursor-bolt", kind: "cursor", name: "Lightning Bolt", dust: 4e7, david: true, hot: [15,1], trail: ["#ffe14d","#ffffff","#7fd8ff"],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><path d=\"M15 1 L4 18 L12 18 L8 31 L26 11 L17 11 L22 1 Z\" fill=\"#ffe14d\" stroke=\"#7a4b00\" stroke-width=\"1.5\" stroke-linejoin=\"round\"/><path d=\"M16 3 L8 16\" stroke=\"#fff\" stroke-width=\"1.4\" stroke-linecap=\"round\" opacity=\".8\"/></svg>" },
    { id: "cursor-dragon", kind: "cursor", name: "Cosmic Orb", dust: 1e8, david: true, hot: [3,2], trail: ["#ff4fd8","#9b6bff","#ffffff","#3ad1ff"],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><defs><radialGradient id=\"d\" cx=\".4\" cy=\".35\"><stop offset=\"0\" stop-color=\"#ffe7f6\"/><stop offset=\".4\" stop-color=\"#ff4fd8\"/><stop offset=\"1\" stop-color=\"#5a0b8a\"/></radialGradient></defs><path d=\"M3 2 L3 24 L9 18.5 L13 28 L17 26.3 L13.2 17 L21 17 Z\" fill=\"#1a0b2e\" stroke=\"#ff9cf0\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/><circle cx=\"24\" cy=\"24\" r=\"6.5\" fill=\"url(#d)\" stroke=\"#fff\" stroke-width=\"1\"/><path d=\"M24 20.5l1 2.4 2.5.2-1.9 1.6.6 2.5-2.2-1.4-2.2 1.4.6-2.5-1.9-1.6 2.5-.2z\" fill=\"#fff\"/></svg>" },
    { id: "banner-galaxy", kind: "banner", name: "Galaxy", dust: 6e6, david: true, anim: "drift", bg: "radial-gradient(1.5px 1.5px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 60% 70%, #fff, transparent), radial-gradient(1.5px 1.5px at 80% 40%, #fff, transparent), linear-gradient(90deg, #07031a, #6d28d9 55%, #db2777)" },
    { id: "banner-inferno", kind: "banner", name: "Inferno", dust: 1.5e7, david: true, anim: "flicker", bg: "radial-gradient(ellipse at 85% 120%, #ffe14d, #ff7a00 30%, #d62800 55%, #3a0010 80%)", emoji: "🔥" },
    { id: "banner-storm", kind: "banner", name: "Thunderstorm", dust: 3e7, david: true, anim: "zap", bg: "linear-gradient(90deg, #0b1b4d, #1d3b8a 60%, #7fd8ff)", emoji: "⚡" },
    { id: "banner-david", kind: "banner", name: "David's Gold", dust: 1e8, david: true, anim: "shine", bg: "linear-gradient(110deg, #6b4a00, #f5c542 50%, #fff6c8 60%, #f5c542 70%, #b8860b)", img: "images/david.png" },
    // a gift, never sold: for the players whose Dawns went infinite before the David upgrades were taken out
    // the developer's own banner: only the player named in GAME.gifts gets it (and the Pi only lets that name show it)
    { id: "banner-dev", kind: "banner", name: "Developer", gift: true, anim: "shine", text: "I AM DAWN CLICKER", emoji: "👑",
      bg: "linear-gradient(110deg, #2a0a5e 0%, #6a3df0 30%, #ffd77a 45%, #fff6c8 50%, #ffd77a 55%, #6a3df0 70%, #2a0a5e 100%)" },
    // super rare finds in the Dawn Mine (dawncraft.rare in config.js): each banner comes with its chat GIF
    { id: "banner-yearn", kind: "banner", name: "I Yearn for the Mines", gift: true, mined: true, anim: "flicker", text: "I YEARN FOR THE MINES", emoji: "⛏️", img: "images/v2/dawncraft/dawnlager.jpg",
      bg: "radial-gradient(ellipse at 85% 50%, #ffb34766, transparent 55%), repeating-linear-gradient(90deg, #26201c 0 34px, #2e2722 34px 36px), linear-gradient(90deg, #0d0a08, #3a2c22)" },
    { id: "gif-yearn", kind: "gif", name: "I Yearn for the Mines", gif: "yearn-mines", gift: true, mined: true },
    { id: "banner-deve", kind: "banner", name: "I... Am Deve", gift: true, mined: true, anim: "shine", text: "I... AM DEVE", img: "images/v2/dawncraft/deve.jpg",
      bg: "linear-gradient(110deg, #04202a, #0b4a5e 40%, #2a8fb0 50%, #0b4a5e 60%, #1f5a1a 88%, #2f6b20)" },
    { id: "gif-am-deve", kind: "gif", name: "I... Am Deve", gif: "am-deve", gift: true, mined: true },
    { id: "banner-dawnpocalypse", kind: "banner", name: "Dawnpocalypse", gift: true, anim: "flicker", text: "I Caused the Dawnpocalypse",
      bg: "radial-gradient(ellipse at 70% 130%, #ffd27a 0, #ff6a00 18%, transparent 45%), radial-gradient(ellipse at 95% -30%, #ff3b1f99, transparent 50%), linear-gradient(90deg, #120202, #4a0703 40%, #a3160a 68%, #ff4d00 88%, #ffb400)" },
    { id: "gif-dawnslayer", kind: "gif", name: "DawnSlayer", gif: "dawnslayer", dust: 8e6, david: true },
    { id: "gif-royal-dawn", kind: "gif", name: "Royal Dawn", gif: "royal-dawn", dust: 1.5e7, david: true },
    { id: "gif-dawnbob-party", kind: "gif", name: "Dawnbob Party", gif: "dawnbob-party", dust: 2.5e7, david: true },
    // GIFs of the Dawns after Dawnos: each one can only be bought once Dawn has moved on from every Dawn in it
    // ("clears" = the stage of the latest Dawn in it, 0 = Dewghie; "after": "soldier" = once Soldier Dawn is beaten)
    { id: "gif-dawns-milk", kind: "gif", name: "Milk Time", gif: "dawns-milk", dust: 2e7, david: true, clears: 1 },
    { id: "gif-donnie-butcher", kind: "gif", name: "Oi! Butcher", gif: "donnie-butcher", dust: 3e7, david: true, clears: 5 },
    { id: "gif-oi-dewghie", kind: "gif", name: "Oi Dewghie", gif: "oi-dewghie", dust: 3.5e7, david: true, clears: 5 },
    { id: "gif-dawn-train", kind: "gif", name: "Zoom Train", gif: "dawn-train", dust: 4.5e7, david: true, clears: 9 },
    { id: "gif-dawnfront", kind: "gif", name: "Stormfront", gif: "dawnfront", dust: 6e7, david: true, clears: 10 },
    { id: "gif-dawn-noir", kind: "gif", name: "Silent Noir", gif: "dawn-noir", dust: 8e7, david: true, clears: 11 },
    { id: "gif-dawnlander", kind: "gif", name: "Laser Eyes", gif: "dawnlander", dust: 1e8, david: true, after: "soldier" },   // Dawnlander is the last stage, so Dawn has moved on from her once Soldier Dawn is beaten
    { id: "gif-soldier-dawn", kind: "gif", name: "Soldier Boom", gif: "soldier-dawn", dust: 2e8, david: true, after: "soldier" },
    // ---- THE ARCADE: never sold, only won from arcade challenges (see arcade.js) ----
    { id: "gif-dawn-man", kind: "gif", name: "Dawn-Man", gif: "dawn-man", gift: true, arcade: true },
    { id: "gif-dawn-ghosts", kind: "gif", name: "Dawn Ghosts", gif: "dawn-ghosts", gift: true, arcade: true },
    { id: "gif-invader-dawn", kind: "gif", name: "Invader Dawn", gif: "invader-dawn", gift: true, arcade: true },
    { id: "gif-dawntris", kind: "gif", name: "Dawntris", gif: "dawntris", gift: true, arcade: true },
    { id: "gif-snake-dawn", kind: "gif", name: "Snake Dawn", gif: "snake-dawn", gift: true, arcade: true },
    { id: "banner-haunted-maze", kind: "banner", name: "Haunted Maze", gift: true, arcade: true, anim: "drift", emoji: "👻",
      bg: "linear-gradient(90deg, transparent 0 46%, #8a5cff 46% 54%, transparent 54%) 0 0 / 40px 40px, linear-gradient(0deg, transparent 0 46%, #8a5cff 46% 54%, transparent 54%) 20px 20px / 40px 40px, linear-gradient(90deg, #07061a, #1a1060 60%, #3b1c78)" },
    { id: "banner-brick-wall", kind: "banner", name: "Brick Wall", gift: true, arcade: true, emoji: "🧱",
      bg: "linear-gradient(0deg, #2a0f0a 0 3px, transparent 3px) 0 0 / 100% 18px, linear-gradient(90deg, #2a0f0a 0 3px, transparent 3px) 0 0 / 36px 36px, linear-gradient(90deg, #2a0f0a 0 3px, transparent 3px) 18px 18px / 36px 36px, linear-gradient(90deg, #ff4a5a, #ff8a3a 35%, #ffd23a 60%, #7dffa8 80%, #4ae2ff)" },
    { id: "banner-falling-blocks", kind: "banner", name: "Falling Blocks", gift: true, arcade: true, anim: "drift", emoji: "🟪",
      bg: "conic-gradient(from 90deg at 2px 2px, #0b0718 90deg, transparent 0) 0 0 / 24px 24px, linear-gradient(90deg, #0b0718 30%, #b06bff 50%, #4ae2ff 62%, #ffd23a 74%, #ff4a5a 86%, #7dffa8)" },
    { id: "banner-arcade-neon", kind: "banner", name: "Arcade Neon", gift: true, arcade: true, anim: "zap", emoji: "🕹️",
      bg: "repeating-linear-gradient(90deg, #ff2bd666 0 2px, transparent 2px 26px), repeating-linear-gradient(0deg, #3ad1ff55 0 2px, transparent 2px 26px), linear-gradient(90deg, #12002a, #5a0a6a 55%, #ff2bd6 85%, #ffd23a)" },
    { id: "banner-token-gold", kind: "banner", name: "Token Gold", gift: true, arcade: true, emoji: "🪙",
      bg: "radial-gradient(circle at 78% 50%, #fff6c8 0 6%, #f5c542 7% 13%, #b8860b 14% 16%, transparent 17%), radial-gradient(circle at 90% 30%, #f5c542 0 5%, #b8860b 6% 7%, transparent 8%), linear-gradient(110deg, #3a2600, #a87a12 45%, #f5c542 70%, #fff3b0)" },
    { id: "cursor-joystick", kind: "cursor", name: "Joystick", gift: true, arcade: true, hot: [16, 3], trail: ["#ff2bd6", "#3ad1ff", "#ffd23a"],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><rect x=\"5\" y=\"22\" width=\"22\" height=\"8\" rx=\"3\" fill=\"#2a1a4a\" stroke=\"#0b0718\" stroke-width=\"1.4\"/><rect x=\"7\" y=\"23\" width=\"18\" height=\"3\" rx=\"1.5\" fill=\"#5a3bb0\"/><rect x=\"14.5\" y=\"9\" width=\"3\" height=\"14\" rx=\"1.5\" fill=\"#c9c2d9\" stroke=\"#0b0718\" stroke-width=\"1\"/><circle cx=\"16\" cy=\"8\" r=\"6\" fill=\"#ff2b5a\" stroke=\"#5a0018\" stroke-width=\"1.4\"/><circle cx=\"14\" cy=\"6\" r=\"2\" fill=\"#ffc2d0\"/><circle cx=\"23\" cy=\"26\" r=\"1.6\" fill=\"#3ad1ff\"/></svg>" },
    { id: "music-davidtheme", kind: "music", name: "David's Theme", song: "David's Theme", dust: 1e7, david: true },
    { id: "music-groove", kind: "music", name: "Multiverse Groove", song: "Multiverse Groove", dust: 3e7, david: true },
    { id: "music-duststorm", kind: "music", name: "Dust Storm", song: "Dust Storm", dust: 8e7, david: true },

    // ---- DAWNCRAFT and the DAWN STOCK EXCHANGE (Verse 2). "after": "v2:N" = reached Dawncraft phase N+1, "dragon" = beat the Ender Dragdawn, "stocks" = bought shares ----
    // the Shop (Dawns)
    { id: "border-grass", kind: "border", name: "Grass Block", dawns: 5e21, after: "v2:1" },
    { id: "border-obsidian", kind: "border", name: "Obsidian", dawns: 3e24, after: "v2:4" },
    { id: "bg-overworld", kind: "bg", name: "Overworld", dawns: 8e21, after: "v2:1" },
    { id: "bg-mineshaft", kind: "bg", name: "Mineshaft", dawns: 5e25, after: "v2:5" },
    { id: "fx-blocks", kind: "fx", name: "Block Break", dawns: 1e22, after: "v2:2", glyphs: ["■", "▪"], colors: ["#5fae3a", "#8b5a2b", "#7a7a7a", "#3f8f2a"] },
    { id: "fx-xp", kind: "fx", name: "XP Orbs", dawns: 2e26, after: "v2:6", glyphs: ["●", "•"], colors: ["#c8ff3a", "#7dff4a", "#fff36b"] },
    { id: "banner-creeper", kind: "banner", name: "Creeper", dawns: 2e22, after: "v2:2", bg: "repeating-linear-gradient(90deg, #3f8f2a 0 14px, #5fae3a 14px 28px, #2f6b20 28px 36px), repeating-linear-gradient(0deg, #00000022 0 14px, transparent 14px 28px)", img: "images/v2/dawncraft/deeper.jpg" },
    { id: "banner-villager", kind: "banner", name: "Villager Trade", dawns: 3e23, after: "v2:3", bg: "linear-gradient(90deg, #2a1a0e, #6b4a2a 55%, #c8a06b)", img: "images/v2/dawncraft/dawnlager.jpg" },
    { id: "banner-ticker", kind: "banner", name: "Stock Ticker", dawns: 5e21, after: "stocks", bg: "repeating-linear-gradient(90deg, #3ddc8422 0 2px, transparent 2px 26px), linear-gradient(170deg, transparent 45%, #3ddc84 46%, transparent 48%), linear-gradient(90deg, #04140b, #0b3a22)", emoji: "📈" },
    { id: "gif-dawnbie", kind: "gif", name: "Brains", gif: "dawnbie", dawns: 1e23, after: "v2:3" },
    { id: "gif-spawn", kind: "gif", name: "Ssspawn", gif: "spawn", dawns: 1e24, after: "v2:6" },
    { id: "music-dawncraft", kind: "music", name: "Dawncraft", song: "Dawncraft", dawns: 5e22, after: "v2:1" },
    // new in the AR Poker update
    { id: "fx-suits", kind: "fx", name: "Card Suits", dawns: 6e21, after: "v2:1", glyphs: ["♠", "♥", "♦", "♣"], colors: ["#1c1530", "#c3122e", "#fffdf8", "#f2b100"] },
    { id: "fx-chips", kind: "fx", name: "Poker Chips", dawns: 2e22, after: "v2:2", glyphs: ["●", "◉"], colors: ["#efe6d2", "#e8590c", "#7a3df0", "#1b1724", "#ff7be0"] },
    { id: "fx-dawern", kind: "fx", name: "Dawern Sparks", dawns: 4e22, after: "v2:2", glyphs: ["✸", "•"], colors: ["#d7d9e0", "#9aa0ad", "#ffffff"] },
    { id: "banner-felt", kind: "banner", name: "Poker Felt", dawns: 8e21, after: "v2:1", bg: "radial-gradient(ellipse at 50% 60%, #1d7a5a, #0f5a42 60%, #093b2c), repeating-linear-gradient(90deg, #ffffff08 0 2px, transparent 2px 6px)", emoji: "🃏" },
    { id: "banner-glawn", kind: "banner", name: "Glawn Vein", dawns: 4e23, after: "v2:3", bg: "linear-gradient(115deg, #3a2a06, #8a6410 35%, #f2c64a 50%, #8a6410 65%, #3a2a06)", emoji: "✨" },
    // the Dawn Mine: from the Crafting Table and the deep
    { id: "fx-ores", kind: "fx", name: "Ore Chunks", dawns: 8e22, after: "v2:2", glyphs: ["◆", "■"], colors: ["#d8d8d8", "#ffd84a", "#5ff0ff", "#8a8a90"] },
    { id: "cursor-pick-dawern", kind: "cursor", name: "Dawern Pickaxe", dawns: 2e23, after: "v2:2", hot: [3,13],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><path d=\"M28 28 L10 10\" stroke=\"#2a160a\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M28 28 L10 10\" stroke=\"#8a5a2b\" stroke-width=\"2.8\" stroke-linecap=\"round\"/><path d=\"M2 14 Q5 4 15 2 L18 5 Q9 8 5 17 Z\" fill=\"#d8d8d8\" stroke=\"#4a4a52\" stroke-width=\"1.4\" stroke-linejoin=\"round\"/><path d=\"M4 12 Q7 6 13 4\" stroke=\"#ffffff\" stroke-width=\"1.2\" fill=\"none\" stroke-linecap=\"round\"/></svg>" },
    { id: "banner-workshop", kind: "banner", name: "Workshop", dawns: 6e23, after: "v2:3", bg: "repeating-linear-gradient(0deg, #5a3a1c 0 2px, transparent 2px 18px), repeating-linear-gradient(90deg, #8a5a2b 0 46px, #7a4e24 46px 48px), linear-gradient(90deg, #3a2410, #a8743a)", emoji: "⚒️" },
    { id: "banner-reality", kind: "banner", name: "Mixed Reality", dawns: 1e24, after: "v2:4", bg: "linear-gradient(120deg, #2a1260, #7b3fe4 45%, #4fc3f7)", emoji: "🥽" },
    // the David Store (David Dust): animated
    { id: "border-enchanted", kind: "border", name: "Enchanted Glint", dust: 3e8, david: true, after: "v2:1" },
    { id: "border-endportal", kind: "border", name: "End Portal", dust: 1.2e9, david: true, after: "v2:7" },
    { id: "bg-diamondcave", kind: "bg", name: "Dawmond Cave", dust: 4.5e8, david: true, after: "v2:3" },
    { id: "bg-theend", kind: "bg", name: "The End", dust: 1.5e9, david: true, after: "dragon" },
    { id: "cursor-dsword", kind: "cursor", name: "Dawmond Sword", dust: 3.8e8, david: true, after: "v2:2", hot: [1,1], trail: ["#4ae3e0","#c9fffb","#ffffff"],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\" shape-rendering=\"crispEdges\"><rect x=\"0\" y=\"0\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"2\" y=\"0\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"0\" y=\"2\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"2\" y=\"2\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"4\" y=\"2\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"6\" y=\"2\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"0\" y=\"4\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"2\" y=\"4\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"4\" y=\"4\" width=\"2\" height=\"2\" fill=\"#c9fffb\"/><rect x=\"6\" y=\"4\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"8\" y=\"4\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"2\" y=\"6\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"4\" y=\"6\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"6\" y=\"6\" width=\"2\" height=\"2\" fill=\"#c9fffb\"/><rect x=\"8\" y=\"6\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"10\" y=\"6\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"4\" y=\"8\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"6\" y=\"8\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"8\" y=\"8\" width=\"2\" height=\"2\" fill=\"#c9fffb\"/><rect x=\"10\" y=\"8\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"12\" y=\"8\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"6\" y=\"10\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"8\" y=\"10\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"10\" y=\"10\" width=\"2\" height=\"2\" fill=\"#c9fffb\"/><rect x=\"12\" y=\"10\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"14\" y=\"10\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"8\" y=\"12\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"10\" y=\"12\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"12\" y=\"12\" width=\"2\" height=\"2\" fill=\"#c9fffb\"/><rect x=\"14\" y=\"12\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"16\" y=\"12\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"10\" y=\"14\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"12\" y=\"14\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"14\" y=\"14\" width=\"2\" height=\"2\" fill=\"#c9fffb\"/><rect x=\"16\" y=\"14\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"18\" y=\"14\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"12\" y=\"16\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"14\" y=\"16\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"16\" y=\"16\" width=\"2\" height=\"2\" fill=\"#c9fffb\"/><rect x=\"18\" y=\"16\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"20\" y=\"16\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"14\" y=\"18\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"16\" y=\"18\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"18\" y=\"18\" width=\"2\" height=\"2\" fill=\"#c9fffb\"/><rect x=\"20\" y=\"18\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"22\" y=\"18\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"26\" y=\"18\" width=\"2\" height=\"2\" fill=\"#6b4a2a\"/><rect x=\"28\" y=\"18\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"16\" y=\"20\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"18\" y=\"20\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"20\" y=\"20\" width=\"2\" height=\"2\" fill=\"#c9fffb\"/><rect x=\"22\" y=\"20\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"24\" y=\"20\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"26\" y=\"20\" width=\"2\" height=\"2\" fill=\"#6b4a2a\"/><rect x=\"28\" y=\"20\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"18\" y=\"22\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"20\" y=\"22\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"22\" y=\"22\" width=\"2\" height=\"2\" fill=\"#4ae3e0\"/><rect x=\"24\" y=\"22\" width=\"2\" height=\"2\" fill=\"#6b4a2a\"/><rect x=\"26\" y=\"22\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"20\" y=\"24\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"22\" y=\"24\" width=\"2\" height=\"2\" fill=\"#6b4a2a\"/><rect x=\"24\" y=\"24\" width=\"2\" height=\"2\" fill=\"#6b4a2a\"/><rect x=\"26\" y=\"24\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"18\" y=\"26\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"20\" y=\"26\" width=\"2\" height=\"2\" fill=\"#6b4a2a\"/><rect x=\"22\" y=\"26\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"24\" y=\"26\" width=\"2\" height=\"2\" fill=\"#a8a8a8\"/><rect x=\"26\" y=\"26\" width=\"2\" height=\"2\" fill=\"#6b4a2a\"/><rect x=\"28\" y=\"26\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"16\" y=\"28\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"18\" y=\"28\" width=\"2\" height=\"2\" fill=\"#6b4a2a\"/><rect x=\"20\" y=\"28\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"24\" y=\"28\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"26\" y=\"28\" width=\"2\" height=\"2\" fill=\"#a8a8a8\"/><rect x=\"28\" y=\"28\" width=\"2\" height=\"2\" fill=\"#a8a8a8\"/><rect x=\"30\" y=\"28\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"18\" y=\"30\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"26\" y=\"30\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/><rect x=\"28\" y=\"30\" width=\"2\" height=\"2\" fill=\"#0b2a33\"/></svg>" },
    { id: "cursor-pearl", kind: "cursor", name: "Ender Pearl", dust: 9e8, david: true, after: "v2:7", hot: [10,10], trail: ["#c45cff","#46d6a6","#ffffff"],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\" shape-rendering=\"crispEdges\"><rect x=\"12\" y=\"0\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"14\" y=\"0\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"16\" y=\"0\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"18\" y=\"0\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"8\" y=\"2\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"10\" y=\"2\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"12\" y=\"2\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"14\" y=\"2\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"16\" y=\"2\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"18\" y=\"2\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"20\" y=\"2\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"22\" y=\"2\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"6\" y=\"4\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"8\" y=\"4\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"10\" y=\"4\" width=\"2\" height=\"2\" fill=\"#2fae8f\"/><rect x=\"12\" y=\"4\" width=\"2\" height=\"2\" fill=\"#2fae8f\"/><rect x=\"14\" y=\"4\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"16\" y=\"4\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"18\" y=\"4\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"20\" y=\"4\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"22\" y=\"4\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"4\" y=\"6\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"6\" y=\"6\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"8\" y=\"6\" width=\"2\" height=\"2\" fill=\"#2fae8f\"/><rect x=\"10\" y=\"6\" width=\"2\" height=\"2\" fill=\"#c6ffe9\"/><rect x=\"12\" y=\"6\" width=\"2\" height=\"2\" fill=\"#2fae8f\"/><rect x=\"14\" y=\"6\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"16\" y=\"6\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"18\" y=\"6\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"20\" y=\"6\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"22\" y=\"6\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"24\" y=\"6\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"4\" y=\"8\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"6\" y=\"8\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"8\" y=\"8\" width=\"2\" height=\"2\" fill=\"#2fae8f\"/><rect x=\"10\" y=\"8\" width=\"2\" height=\"2\" fill=\"#2fae8f\"/><rect x=\"12\" y=\"8\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"14\" y=\"8\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"16\" y=\"8\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"18\" y=\"8\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"20\" y=\"8\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"22\" y=\"8\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"24\" y=\"8\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"2\" y=\"10\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"4\" y=\"10\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"6\" y=\"10\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"8\" y=\"10\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"10\" y=\"10\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"12\" y=\"10\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"14\" y=\"10\" width=\"2\" height=\"2\" fill=\"#46d6a6\"/><rect x=\"16\" y=\"10\" width=\"2\" height=\"2\" fill=\"#46d6a6\"/><rect x=\"18\" y=\"10\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"20\" y=\"10\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"22\" y=\"10\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"24\" y=\"10\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"26\" y=\"10\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"2\" y=\"12\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"4\" y=\"12\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"6\" y=\"12\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"8\" y=\"12\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"10\" y=\"12\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"12\" y=\"12\" width=\"2\" height=\"2\" fill=\"#46d6a6\"/><rect x=\"14\" y=\"12\" width=\"2\" height=\"2\" fill=\"#e9fff6\"/><rect x=\"16\" y=\"12\" width=\"2\" height=\"2\" fill=\"#46d6a6\"/><rect x=\"18\" y=\"12\" width=\"2\" height=\"2\" fill=\"#46d6a6\"/><rect x=\"20\" y=\"12\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"22\" y=\"12\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"24\" y=\"12\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"26\" y=\"12\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"2\" y=\"14\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"4\" y=\"14\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"6\" y=\"14\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"8\" y=\"14\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"10\" y=\"14\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"12\" y=\"14\" width=\"2\" height=\"2\" fill=\"#46d6a6\"/><rect x=\"14\" y=\"14\" width=\"2\" height=\"2\" fill=\"#46d6a6\"/><rect x=\"16\" y=\"14\" width=\"2\" height=\"2\" fill=\"#46d6a6\"/><rect x=\"18\" y=\"14\" width=\"2\" height=\"2\" fill=\"#46d6a6\"/><rect x=\"20\" y=\"14\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"22\" y=\"14\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"24\" y=\"14\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"26\" y=\"14\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"2\" y=\"16\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"4\" y=\"16\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"6\" y=\"16\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"8\" y=\"16\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"10\" y=\"16\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"12\" y=\"16\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"14\" y=\"16\" width=\"2\" height=\"2\" fill=\"#46d6a6\"/><rect x=\"16\" y=\"16\" width=\"2\" height=\"2\" fill=\"#46d6a6\"/><rect x=\"18\" y=\"16\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"20\" y=\"16\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"22\" y=\"16\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"24\" y=\"16\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"26\" y=\"16\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"4\" y=\"18\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"6\" y=\"18\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"8\" y=\"18\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"10\" y=\"18\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"12\" y=\"18\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"14\" y=\"18\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"16\" y=\"18\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"18\" y=\"18\" width=\"2\" height=\"2\" fill=\"#1d8c6e\"/><rect x=\"20\" y=\"18\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"22\" y=\"18\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"24\" y=\"18\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"4\" y=\"20\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"6\" y=\"20\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"8\" y=\"20\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"10\" y=\"20\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"12\" y=\"20\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"14\" y=\"20\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"16\" y=\"20\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"18\" y=\"20\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"20\" y=\"20\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"22\" y=\"20\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"6\" y=\"22\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"8\" y=\"22\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"10\" y=\"22\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"12\" y=\"22\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"14\" y=\"22\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"16\" y=\"22\" width=\"2\" height=\"2\" fill=\"#0e6b5c\"/><rect x=\"18\" y=\"22\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"20\" y=\"22\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"10\" y=\"24\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"12\" y=\"24\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"14\" y=\"24\" width=\"2\" height=\"2\" fill=\"#06231f\"/><rect x=\"16\" y=\"24\" width=\"2\" height=\"2\" fill=\"#06231f\"/></svg>" },
    { id: "fx-diamonds", kind: "fx", name: "Dawmond Shower", dust: 6e8, david: true, after: "v2:3", glyphs: ["◆", "◇"], colors: ["#4ae3e0", "#c9fffb", "#ffffff"] },
    { id: "fx-ender", kind: "fx", name: "Ender Particles", dust: 1.2e9, david: true, after: "v2:8", glyphs: ["✦", "▪", "✧"], colors: ["#c45cff", "#ff8afc", "#7a2bff"] },
    { id: "fx-anvil", kind: "fx", name: "Anvil Sparks", dust: 7.5e8, david: true, after: "v2:3", glyphs: ["✦", "•", "✧"], colors: ["#ffb52e", "#ff7a00", "#fff2c4", "#ffe14d"] },
    { id: "cursor-pick-dawmond", kind: "cursor", name: "Dawmond Pickaxe", dust: 6e8, david: true, after: "v2:4", hot: [3,13], trail: ["#5ff0ff","#c9fffb","#ffffff"],
      svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><path d=\"M28 28 L10 10\" stroke=\"#2a160a\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M28 28 L10 10\" stroke=\"#8a5a2b\" stroke-width=\"2.8\" stroke-linecap=\"round\"/><path d=\"M2 14 Q5 4 15 2 L18 5 Q9 8 5 17 Z\" fill=\"#5ff0ff\" stroke=\"#0b4a55\" stroke-width=\"1.4\" stroke-linejoin=\"round\"/><path d=\"M4 12 Q7 6 13 4\" stroke=\"#e8ffff\" stroke-width=\"1.2\" fill=\"none\" stroke-linecap=\"round\"/></svg>" },
    { id: "banner-forge", kind: "banner", name: "Master Forge", dust: 1.1e9, david: true, after: "v2:5", anim: "flicker", bg: "radial-gradient(ellipse at 88% 110%, #ffe14d, #ff7a00 25%, #b83200 45%, transparent 70%), repeating-linear-gradient(90deg, #2a2a30 0 40px, #33333a 40px 42px), linear-gradient(90deg, #121216, #2a2a30)", emoji: "⚒️" },
    { id: "banner-diamonds", kind: "banner", name: "Dawmond Rush", dust: 4.5e8, david: true, after: "v2:3", anim: "shine", bg: "linear-gradient(110deg, #062a33, #1a8a9a 40%, #c9fffb 50%, #4ae3e0 60%, #062a33)", emoji: "💎" },
    { id: "banner-bull", kind: "banner", name: "Bull Market", dust: 7.5e8, david: true, after: "stocks", anim: "drift", bg: "linear-gradient(160deg, transparent 40%, #3ddc84 41%, transparent 43%), linear-gradient(150deg, transparent 55%, #7ff0b0 56%, transparent 58%), radial-gradient(ellipse at 90% 0%, #3ddc8466, transparent 60%), linear-gradient(90deg, #02140a, #0b4a2a)", emoji: "🐂" },
    { id: "banner-dragdawn", kind: "banner", name: "Ender Dragdawn", dust: 3e9, david: true, after: "dragon", anim: "drift", bg: "radial-gradient(1.5px 1.5px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 55% 70%, #e9c8ff, transparent), radial-gradient(1.5px 1.5px at 35% 60%, #fff, transparent), radial-gradient(ellipse at 80% 50%, #c45cff88, transparent 60%), linear-gradient(90deg, #06020e, #2a0a44)", img: "images/v2/dawncraft/ender-dragdawn.jpg" },
    { id: "gif-ender-dawn", kind: "gif", name: "Ender Stare", gif: "ender-dawn", dust: 1.1e9, david: true, after: "v2:7" },
    { id: "gif-dawnularmmos", kind: "gif", name: "Dawnular King", gif: "dawnularmmos", dust: 1.4e9, david: true, after: "v2:9" },
    { id: "gif-dragdawn", kind: "gif", name: "Dragdawn Roar", gif: "ender-dragdawn", dust: 2.2e9, david: true, after: "dragon" },
    { id: "music-dragdawn", kind: "music", name: "Ender Dragdawn", song: "Ender Dragdawn", dust: 1.5e9, david: true, after: "dragon" },
    // The Dawnhogs (Verse 2, Stage 2): the Shop
    { id: "style-speed", kind: "style", name: "Speed Blur", dawns: 2e37, after: "v2:11" },
    { id: "border-rings", kind: "border", name: "Golden Rings", dawns: 6e37, after: "v2:12" },
    { id: "fx-rings", kind: "fx", name: "Ring Burst", dawns: 1.5e37, after: "v2:11", glyphs: ["○", "◯"], colors: ["#ffd84a", "#fff2a8", "#ffb52e"] },
    { id: "bg-greenhill", kind: "bg", name: "Dawn Hill Zone", dawns: 8e37, after: "v2:12" },
    { id: "cursor-ring", kind: "cursor", name: "Golden Ring", dawns: 1e38, after: "v2:13", hot: [14,14], svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><ellipse cx=\"14\" cy=\"14\" rx=\"11\" ry=\"12\" fill=\"none\" stroke=\"#7a4a00\" stroke-width=\"6\"/><ellipse cx=\"14\" cy=\"14\" rx=\"11\" ry=\"12\" fill=\"none\" stroke=\"#ffd84a\" stroke-width=\"3.4\"/><path d=\"M8 8 Q11 5 15 5\" stroke=\"#fff8c8\" stroke-width=\"1.6\" fill=\"none\" stroke-linecap=\"round\"/></svg>" },
    { id: "banner-speed", kind: "banner", name: "Speed Lines", dawns: 1.2e38, after: "v2:13", bg: "repeating-linear-gradient(90deg, transparent 0 60px, #ffffff22 60px 110px, transparent 110px 160px), linear-gradient(90deg, #0a2a8a, #2f6bff 60%, #7ad8ff)", emoji: "💨" },
    { id: "gif-spin-dash", kind: "gif", name: "Gotta Go Fast", gif: "spin-dash", dawns: 5e37, after: "v2:12" },
    { id: "music-dawnhill", kind: "music", name: "Dawn Hill Zone", song: "Dawn Hill Zone", dawns: 3e37, after: "v2:11" },
    { id: "hand-dawnhog", kind: "hand", name: "Dawnhog Glove", dawns: 1.5e38, after: "v2:14" },
    { id: "handacc-emerald", kind: "handacc", name: "Emerald Ring", dawns: 2e38, after: "v2:14" },
    // The Dawnhogs: the David Store (animated)
    { id: "style-chaos", kind: "style", name: "Chaos Glow", dust: 6e9, david: true, after: "v2:13" },
    { id: "border-emeralds", kind: "border", name: "Chaos Emeralds", dust: 9e9, david: true, after: "v2:14" },
    { id: "fx-emeralds", kind: "fx", name: "Chaos Emeralds", dust: 4.5e9, david: true, after: "v2:12", glyphs: ["◆", "✦"], colors: ["#3dff7a", "#4fd8ff", "#ff4f6a", "#c45cff", "#ffe14d", "#ffffff", "#9aa0ad"] },
    { id: "bg-eggbase", kind: "bg", name: "Egg Base", dust: 1.2e10, david: true, after: "v2:14" },
    { id: "cursor-emerald", kind: "cursor", name: "Chaos Emerald", dust: 7.5e9, david: true, after: "v2:13", hot: [13,2], trail: ["#3dff7a","#a8ffc4","#ffffff"], svg: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\"><path d=\"M6 2 L20 2 L26 10 L13 30 L0 10 Z\" fill=\"#0a3a1a\"/><path d=\"M7 4 L19 4 L23.5 10 L13 26.5 L2.5 10 Z\" fill=\"#2fe06a\"/><path d=\"M7 4 L19 4 L16 10 L10 10 Z\" fill=\"#a8ffc4\"/><path d=\"M2.5 10 L10 10 L13 26.5 Z\" fill=\"#18a848\"/><path d=\"M16 10 L23.5 10 L13 26.5 Z\" fill=\"#1fc458\"/></svg>" },
    { id: "banner-chaos", kind: "banner", name: "Chaos Control", dust: 1.8e10, david: true, after: "v2:15", anim: "flicker", bg: "radial-gradient(ellipse at 85% 50%, #ff2a3a, #6a0010 35%, transparent 65%), repeating-conic-gradient(from 0deg at 85% 50%, #ffffff10 0 4deg, transparent 4deg 18deg), linear-gradient(90deg, #08060c, #2a0610)", emoji: "🌀" },
    { id: "banner-saved", kind: "banner", name: "Dawnverse Saved", dust: 3e10, david: true, after: "egg", anim: "shine", bg: "linear-gradient(110deg, #2a0a26, #ff5ac8 35%, #fff2c4 50%, #7ad8ff 65%, #0a1a4a)", emoji: "🥚" },
    { id: "gif-chaos-control", kind: "gif", name: "Chaos Control", gif: "chaos-control", dust: 1.1e10, david: true, after: "v2:15" },
    { id: "music-egg", kind: "music", name: "Dr. Egg Dawn", song: "Dr. Egg Dawn", dust: 2.2e10, david: true, after: "egg" },
    { id: "hand-super", kind: "hand", name: "Super Dawnhog Hand", dust: 2.7e10, david: true, after: "v2:15" },
    { id: "handacc-emeralds", kind: "handacc", name: "Chaos Emerald Rings", dust: 1.4e10, david: true, after: "v2:15" },
    // new in the AR Poker update (animated)
    { id: "fx-glawncoins", kind: "fx", name: "Glawn Coins", dust: 4.5e8, david: true, after: "v2:3", glyphs: ["◎", "●", "✦"], colors: ["#ffd34a", "#f2b100", "#fff3b0"] },
    { id: "fx-royalflush", kind: "fx", name: "Royal Flush", dust: 7.5e8, david: true, after: "v2:5", glyphs: ["A", "K", "Q", "J", "10"], colors: ["#c3122e", "#fffdf8", "#ffd34a"] },
    { id: "banner-highroller", kind: "banner", name: "High Roller", dust: 6e8, david: true, after: "v2:2", anim: "shine", bg: "linear-gradient(110deg, #1b1724, #3b1c78 40%, #ffd34a 50%, #3b1c78 60%, #1b1724)", emoji: "🎰" },
    { id: "banner-handtracked", kind: "banner", name: "Hand Tracked", dust: 9e8, david: true, after: "v2:4", anim: "drift", bg: "radial-gradient(1.5px 1.5px at 25% 35%, #fff, transparent), radial-gradient(1px 1px at 65% 60%, #c9fffb, transparent), linear-gradient(135deg, #120a2c, #3b1c78 50%, #12394a)", emoji: "🖐️" },

    // ---- THE SEASONAL SHOP: only sold while its season or holiday is on (see SEASONS) ----
    // Christmas
    { id: "skin-santa", kind: "skin", name: "Santa Dawn", dawns: 2.5e16, season: "christmas", image: "images/dawn-santa.jpg" },
    { id: "border-lights", kind: "border", name: "Christmas Lights", dawns: 1.5e16, season: "christmas" },
    { id: "fx-presents", kind: "fx", name: "Presents", dawns: 1e16, season: "christmas", glyphs: ["🎁", "🎄", "⭐"], colors: ["#fff"] },
    { id: "cursor-candycane", kind: "cursor", name: "Candy Cane", dawns: 1e16, season: "christmas", hot: [4, 3], svg: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M9 30 L9 10 a7 7 0 0 1 14 0 v3" fill="none" stroke="#5a0000" stroke-width="7" stroke-linecap="round"/><path d="M9 30 L9 10 a7 7 0 0 1 14 0 v3" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M9 30 L9 10 a7 7 0 0 1 14 0 v3" fill="none" stroke="#e01b2c" stroke-width="5" stroke-linecap="round" stroke-dasharray="3 3"/></svg>' },
    { id: "bg-snow", kind: "bg", name: "Snowy Night", dawns: 3e16, season: "christmas" },
    { id: "banner-christmas", kind: "banner", name: "Candy Cane Lane", dawns: 2e16, season: "christmas", bg: "repeating-linear-gradient(135deg, #e01b2c 0 14px, #fff 14px 28px)", emoji: "🎄" },
    { id: "gif-santa-dawn", kind: "gif", name: "Santa Dawn", gif: "santa-dawn", dawns: 1.5e16, season: "christmas" },
    // Winter
    { id: "banner-frost", kind: "banner", name: "Frost", dawns: 1.5e16, season: "winter", bg: "linear-gradient(90deg, #0d2238, #6fb6e8 60%, #e8f8ff)", emoji: "❄️" },
    { id: "fx-snowflakes", kind: "fx", name: "Snowflakes", dawns: 1e16, season: "winter", glyphs: ["❄", "❅", "❆"], colors: ["#e8f8ff", "#bfe9ff", "#ffffff"] },
    // New Year
    { id: "banner-newyear", kind: "banner", name: "Midnight Fireworks", dawns: 2e16, season: "newyear", bg: "radial-gradient(circle at 80% 40%, #ffd23a55, transparent 30%), linear-gradient(90deg, #05031a, #1d1650)", emoji: "🎆" },
    { id: "fx-fireworks", kind: "fx", name: "Fireworks", dawns: 1e16, season: "newyear", glyphs: ["🎆", "🎇", "✨"], colors: ["#fff"] },
    // Valentine's Day
    { id: "banner-valentine", kind: "banner", name: "Sweethearts", dawns: 2e16, season: "valentine", bg: "linear-gradient(90deg, #3a0018, #ff4f8b 60%, #ffc2d6)", emoji: "💘" },
    { id: "fx-love", kind: "fx", name: "Love Letters", dawns: 1e16, season: "valentine", glyphs: ["💌", "💖", "💘"], colors: ["#fff"] },
    // St. Patrick's Day
    { id: "banner-shamrock", kind: "banner", name: "Lucky Clovers", dawns: 2e16, season: "stpatrick", bg: "linear-gradient(90deg, #062e14, #1f9d55 60%, #a8f0b8)", emoji: "☘️" },
    { id: "fx-clovers", kind: "fx", name: "Four-Leaf Clovers", dawns: 1e16, season: "stpatrick", glyphs: ["🍀", "☘️", "🪙"], colors: ["#fff"] },
    // Spring
    { id: "banner-blossom", kind: "banner", name: "Cherry Blossoms", dawns: 1.5e16, season: "spring", bg: "linear-gradient(90deg, #2a1730, #f7a8c8 60%, #fff0f6)", emoji: "🌸" },
    { id: "fx-flowers", kind: "fx", name: "Flowers", dawns: 1e16, season: "spring", glyphs: ["🌸", "🌷", "🌼"], colors: ["#fff"] },
    // Fourth of July
    { id: "banner-usa", kind: "banner", name: "Stars and Stripes", dawns: 2e16, season: "july4", bg: "repeating-linear-gradient(0deg, #b22234 0 9px, #fff 9px 18px)", emoji: "⭐" },
    { id: "fx-sparklers", kind: "fx", name: "Sparklers", dawns: 1e16, season: "july4", glyphs: ["🎆", "⭐", "🎇"], colors: ["#fff"] },
    // Summer
    { id: "banner-beach", kind: "banner", name: "Beach Day", dawns: 1.5e16, season: "summer", bg: "linear-gradient(180deg, #7fd0f2 0 55%, #2a9df4 55% 70%, #f2d49b 70%)", emoji: "🌴" },
    { id: "fx-sun", kind: "fx", name: "Sunshine", dawns: 1e16, season: "summer", glyphs: ["☀️", "😎", "🍉"], colors: ["#fff"] },
    // Halloween
    { id: "banner-spooky", kind: "banner", name: "Haunted Night", dawns: 2e16, season: "halloween", bg: "radial-gradient(circle at 82% 35%, #ffe680 0 9%, transparent 10%), linear-gradient(90deg, #0d0518, #3b1060 60%, #ff7a00)", emoji: "🦇" },
    { id: "fx-spooky", kind: "fx", name: "Spooky", dawns: 1e16, season: "halloween", glyphs: ["🎃", "👻", "🦇"], colors: ["#fff"] },
    // Fall
    { id: "banner-autumn", kind: "banner", name: "Autumn Leaves", dawns: 1.5e16, season: "fall", bg: "linear-gradient(90deg, #2a1200, #c2410c 60%, #f59e0b)", emoji: "🍂" },
    { id: "fx-leaves", kind: "fx", name: "Falling Leaves", dawns: 1e16, season: "fall", glyphs: ["🍂", "🍁", "🍃"], colors: ["#fff"] },
    // ---- NEW DAWNYEARS (the event: only while it's on). The first eight cost Dawns, the rest cost Shop Coupons from the event's challenges ----
    { id: "banner-ndy-countdown", kind: "banner", name: "Countdown", dawns: 2e16, season: "newdawn", bg: "radial-gradient(circle at 85% 50%, #ffd76a44, transparent 35%), linear-gradient(90deg, #07051a, #1a1240 60%, #3a2a00)", emoji: "⏳" },
    { id: "banner-ndy-confetti", kind: "banner", name: "Confetti Drop", dawns: 2.5e16, season: "newdawn", bg: "radial-gradient(circle at 70% 30%, #ff4fd855 0 3px, transparent 4px) 0 0 / 22px 18px, radial-gradient(circle at 30% 70%, #3ad1ff55 0 3px, transparent 4px) 0 0 / 26px 20px, linear-gradient(90deg, #120a2a, #4c1d95 60%, #f0abfc)", emoji: "🎊" },
    { id: "fx-ndy-confetti", kind: "fx", name: "New Year Confetti", dawns: 1.2e16, season: "newdawn", glyphs: ["🎊", "🎉", "✨"], colors: ["#fff"] },
    { id: "fx-ndy-midnight", kind: "fx", name: "Midnight", dawns: 1.5e16, season: "newdawn", glyphs: ["🕛", "⭐", "🌙"], colors: ["#fff"] },
    { id: "cursor-ndy-sparkler", kind: "cursor", name: "Sparkler", dawns: 1.2e16, season: "newdawn", hot: [5, 5], svg: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M9 9 L28 28" stroke="#6b6b6b" stroke-width="3" stroke-linecap="round"/><path d="M9 9 L16 16" stroke="#3a3a3a" stroke-width="3.4" stroke-linecap="round"/><g stroke="#ffd76a" stroke-width="1.6" stroke-linecap="round"><path d="M7 7 L2 2M7 7 L7 1M7 7 L1 7M7 7 L11 3M7 7 L3 11"/></g><circle cx="7" cy="7" r="2.6" fill="#fff6c8"/></svg>' },
    { id: "bg-ndy-skyline", kind: "bg", name: "Midnight Skyline", dawns: 3e16, season: "newdawn" },
    { id: "border-ndy-gold", kind: "border", name: "Golden Midnight", dawns: 2e16, season: "newdawn" },
    { id: "style-ndy-glitter", kind: "style", name: "Glitter", dawns: 2.5e16, season: "newdawn" },
    { id: "banner-ndy-2027", kind: "banner", name: "Hello 2027", coupons: 4, season: "newdawn", text: "2027", bg: "radial-gradient(circle at 90% 50%, #ffd76a66, transparent 30%), linear-gradient(90deg, #0a0620, #2a1a60 55%, #c79a1e)", emoji: "🥳" },
    { id: "border-ndy-fireworks", kind: "border", name: "Fireworks Frame", coupons: 6, season: "newdawn" },
    { id: "bg-ndy-fireworks", kind: "bg", name: "Fireworks Show", coupons: 8, season: "newdawn" },
    { id: "fx-ndy-poppers", kind: "fx", name: "Party Poppers", coupons: 3, season: "newdawn", glyphs: ["🎉", "🎆", "🎇"], colors: ["#fff"] },
    { id: "gif-ndy-happy", kind: "gif", name: "Happy New Dawn", gif: "happy-new-dawn", coupons: 4, season: "newdawn" },
    { id: "music-ndy", kind: "music", name: "Auld Lang Dawn", song: "Auld Lang Dawn", coupons: 5, season: "newdawn" },
    { id: "cursor-ndy-star", kind: "cursor", name: "Shooting Star", coupons: 2, season: "newdawn", hot: [26, 6], svg: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><defs><linearGradient id="t" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#9b6bff" stop-opacity="0"/><stop offset="1" stop-color="#ffd76a"/></linearGradient></defs><path d="M2 30 L24 8" stroke="url(#t)" stroke-width="5" stroke-linecap="round"/><path d="M26 1.5l1.6 3.4 3.7.5-2.7 2.6.7 3.7-3.3-1.8-3.3 1.8.7-3.7-2.7-2.6 3.7-.5z" fill="#ffd76a" stroke="#7a4a00" stroke-width=".8"/></svg>' },
    { id: "style-ndy-midnight", kind: "style", name: "Midnight Glow", coupons: 3, season: "newdawn" },
    // ---- THE ADAWNGERS (Verse 2, Stage 3): in the Shop for Dawns, and in the David Store for David Dust ----
    { id: "border-hero", kind: "border", name: "Hero Frame", dawns: 2e39, after: "v2:16" },
    { id: "style-hero", kind: "style", name: "Hero Gold", dawns: 4e39, after: "v2:17" },
    { id: "fx-pow", kind: "fx", name: "Comic Pow", dawns: 3e39, after: "v2:16", glyphs: ["POW!", "BAM!", "ZAP!"], colors: ["#ffd34a", "#ff4a4a", "#3ad1ff"] },
    { id: "bg-herocity", kind: "bg", name: "Hero City", dawns: 8e39, after: "v2:18" },
    { id: "cursor-herostar", kind: "cursor", name: "Hero Star", dawns: 5e39, after: "v2:19", hot: [4,2], svg: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M4 2 L10 22 L13 15 L21 19 Z" fill="#e8eef8" stroke="#1a2a4a" stroke-width="1.6" stroke-linejoin="round"/><path d="M24 4 l1.6 3.4 3.6.4-2.7 2.4.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.7-2.4 3.6-.4z" fill="#ffd34a"/></svg>' },
    { id: "banner-unite", kind: "banner", name: "Heroes Unite", dawns: 2e40, after: "v2:20", anim: "shine", bg: "linear-gradient(110deg, #0a1a4a, #3a6bff 40%, #ffd34a 55%, #c8452e 70%, #2a0a0a)", text: "HEROES" },
    { id: "border-stones", kind: "border", name: "Stone Ring", dust: 2e10, david: true, after: "v2:16" },
    { id: "style-stones", kind: "style", name: "Stone Shift", dust: 3e10, david: true, after: "v2:17" },
    { id: "fx-stones", kind: "fx", name: "David Stones", dust: 2.5e10, david: true, after: "v2:16", glyphs: ["◆", "⬢", "✦"], colors: ["#ff4fb8", "#3aa8ff", "#ff3b30", "#ff9500", "#ffd60a"] },
    { id: "bg-rift", kind: "bg", name: "Rift Storm", dust: 5e10, david: true, after: "v2:19" },
    { id: "cursor-stone", kind: "cursor", name: "Stone Pointer", dust: 3.5e10, david: true, after: "v2:18", hot: [3,2], trail: ["#ff4fb8","#3aa8ff","#ff3b30","#ff9500","#ffd60a"], svg: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M3 2 L9 21 L12.5 14.5 L20 18 Z" fill="#c45cff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><path d="M24 8 l5 3 v6 l-5 3 -5-3 v-6z" fill="#ff4fb8" stroke="#fff" stroke-width="1"/></svg>' },
    { id: "banner-collapse", kind: "banner", name: "Dawnverse Collapse", dust: 8e10, david: true, after: "v2:21", anim: "flicker", bg: "radial-gradient(circle at 80% 50%, #ff4fd8aa, transparent 35%), repeating-linear-gradient(115deg, #12061e 0 18px, #2a0a3a 18px 20px), linear-gradient(90deg, #05020a, #3a0a4a)", emoji: "⬢" },
    // ---- DOOMSDAWN (Verse 2, Stage 4): in the Shop for Dawns, and in the David Store for David Dust. each opens at its phase ----
    { id: "border-web", kind: "border", name: "Web Slinger", dawns: 5e41, after: "v2:23" },
    { id: "style-adamant", kind: "style", name: "Adamantium", dawns: 9e41, after: "v2:24" },
    { id: "fx-webs", kind: "fx", name: "Thwip!", dawns: 7e41, after: "v2:23", glyphs: ["🕸️", "🕷️", "THWIP!"], colors: ["#fff"] },
    { id: "bg-doomsky", kind: "bg", name: "Doom Skies", dawns: 3e42, after: "v2:25" },
    { id: "cursor-web", kind: "cursor", name: "Web Shooter", dawns: 1.5e42, after: "v2:24", hot: [3,2], svg: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M3 2 L9 21 L12.5 14.5 L20 18 Z" fill="#e8403a" stroke="#1a1030" stroke-width="1.5" stroke-linejoin="round"/><g stroke="#fff" stroke-width=".9" fill="none" opacity=".9"><path d="M22 20 L31 20 M22 20 L29 27 M22 20 L22 31 M22 20 L29 13"/><path d="M26 20 a4 4 0 0 1 -1.2 2.8 a4 4 0 0 1 -2.8 1.2"/><path d="M29 20 a7 7 0 0 1 -2 5 a7 7 0 0 1 -5 2"/></g></svg>' },
    { id: "banner-doomsdawn", kind: "banner", name: "Doomsdawn", dawns: 6e42, after: "v2:26", anim: "shine", bg: "radial-gradient(circle at 85% 50%, #3ac85a66, transparent 35%), linear-gradient(110deg, #05100a, #12301c 45%, #8a96a8 55%, #12301c 65%, #05100a)", text: "DOOMSDAWN" },
    { id: "gif-spider-dawn", kind: "gif", name: "Spidey Sense", gif: "spider-dawn", dawns: 8e41, after: "v2:24" },
    { id: "music-doomsdawn", kind: "music", name: "Doomsdawn", song: "Doomsdawn", dawns: 1.2e43, after: "v2:27" },
    { id: "felt-vibranium", kind: "felt", name: "Vibranium Weave", dawns: 1.5e43, after: "v2:28", felt: { cloth: ["#3a1a5a", "#24103e", "#120822"], line: "#c8a0ff", rail: "#1a1024", pattern: "diamonds" } },
    { id: "deck-timekeeper", kind: "deck", name: "Timekeeper", dawns: 6e43, after: "v2:31", deck: { back: { bg: "#3a1e08", alt: "#ff8a2a", trim: "#ffd7a0", pattern: "grid" }, face: { paper: ["#fff4e4", "#ffe6c4"], black: "#3a1e08", red: "#d0451e" } } },
    { id: "border-tenrings", kind: "border", name: "Ten Rings", dust: 3e11, david: true, after: "v2:29" },
    { id: "style-optic", kind: "style", name: "Optic Blast", dust: 1.8e11, david: true, after: "v2:25" },
    { id: "fx-magic", kind: "fx", name: "Glorious Purpose", dust: 4e11, david: true, after: "v2:31", glyphs: ["✦", "✧", "❈"], colors: ["#3ac85a", "#c8f0a0", "#ffd34a"] },
    { id: "bg-sunkencity", kind: "bg", name: "Sunken City", dust: 3.5e11, david: true, after: "v2:28" },
    { id: "cursor-claw", kind: "cursor", name: "Adamantium Claws", dust: 1.5e11, david: true, after: "v2:24", hot: [4,4], trail: ["#e8eef8", "#8a96a8", "#f2c230"], svg: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><g stroke="#e8eef8" stroke-width="2.4" stroke-linecap="round" fill="none"><path d="M4 4 C 10 12, 14 18, 16 28"/><path d="M9 2 C 15 10, 19 16, 22 26"/><path d="M14 1 C 20 8, 24 13, 28 22"/></g><g stroke="#8a96a8" stroke-width=".8" fill="none"><path d="M4 4 C 10 12, 14 18, 16 28"/><path d="M9 2 C 15 10, 19 16, 22 26"/><path d="M14 1 C 20 8, 24 13, 28 22"/></g></svg>' },
    { id: "banner-multiverse", kind: "banner", name: "Dawncursion", dust: 6e11, david: true, after: "v2:30", anim: "flicker", bg: "radial-gradient(circle at 80% 50%, #ff8a2aaa, transparent 30%), repeating-radial-gradient(circle at 80% 50%, #ff8a2a22 0 6px, transparent 6px 18px), linear-gradient(90deg, #0a0608, #2a1208)", text: "DAWNCURSION" },
    { id: "felt-doomthrone", kind: "felt", name: "Doom Throne", dust: 5e11, david: true, after: "v2:31", felt: { cloth: ["#1a4a2a", "#0e2e1a", "#06180c"], line: "#c8d4de", rail: "#4a5058", pattern: "grid" } },
    { id: "deck-vibranium", kind: "deck", name: "Wakandawn", dust: 2.5e11, david: true, after: "v2:27", deck: { back: { bg: "#14082a", alt: "#a24aff", trim: "#e8d2ff", pattern: "stripes" }, face: { paper: ["#f8f4ff", "#ece2ff"], black: "#14082a", red: "#c8306a" } } },
    // ---- THE NEW DAWNYEAR PASS (the Into the New Dawnyear event): rewards you can only get from the pass ----
    { id: "fx-pass-confetti", kind: "fx", name: "Pass Confetti", gift: true, pass: "intonew", glyphs: ["🎊", "✨", "🎉"], colors: ["#fff"] },
    { id: "fx-pass-clock", kind: "fx", name: "Clock Strike", gift: true, pass: "intonew", glyphs: ["🕛", "🔔", "✨"], colors: ["#fff"] },
    { id: "fx-pass-starfall", kind: "fx", name: "Starfall", gift: true, pass: "intonew", glyphs: ["★", "✦", "✧"], colors: ["#ffd76a", "#fff", "#c4b5fd"] },
    { id: "border-pass-countdown", kind: "border", name: "Countdown Ring", gift: true, pass: "intonew" },
    { id: "border-pass-gilded", kind: "border", name: "Gilded 2027", gift: true, pass: "intonew" },
    { id: "border-pass-crown", kind: "border", name: "Starlit Crown", gift: true, pass: "intonew" },
    { id: "style-pass-champagne", kind: "style", name: "Champagne Gold", gift: true, pass: "intonew" },
    { id: "style-pass-frostfire", kind: "style", name: "Frostfire", gift: true, pass: "intonew" },
    { id: "style-pass-aurora", kind: "style", name: "Aurora Bloom", gift: true, pass: "intonew" },
    { id: "bg-pass-firstlight", kind: "bg", name: "First Light", gift: true, pass: "intonew" },
    { id: "bg-pass-ballroom", kind: "bg", name: "New Year Ballroom", gift: true, pass: "intonew" },
    { id: "bg-pass-dawn2027", kind: "bg", name: "Dawn of 2027", gift: true, pass: "intonew" },
    { id: "cursor-pass-horn", kind: "cursor", name: "Party Horn", gift: true, pass: "intonew", hot: [3,3], svg: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M3 3 L14 9 L26 4 L22 16 L28 28 L16 22 L9 27 Z" fill="#ff4fd8" stroke="#fff" stroke-width="1.5"/><path d="M3 3 L14 9 L9 27" fill="#ffd76a"/></svg>' },
    { id: "cursor-pass-key", kind: "cursor", name: "Golden Key", gift: true, pass: "intonew", hot: [4,4], svg: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="9" cy="9" r="6" fill="none" stroke="#ffd76a" stroke-width="3"/><path d="M13 13 L28 28 M22 22 L25 19 M25 25 L28 22" stroke="#ffd76a" stroke-width="3" stroke-linecap="round"/><circle cx="9" cy="9" r="2" fill="#fff"/></svg>' },
    { id: "banner-pass-into", kind: "banner", name: "Into the New Dawnyear", gift: true, pass: "intonew", bg: "radial-gradient(circle at 88% 50%, #ffd76a55, transparent 32%), linear-gradient(90deg, #07051a, #241a5a 55%, #6b4ad8)", emoji: "🥂" },
    { id: "banner-pass-year", kind: "banner", name: "Year of Dawn", gift: true, pass: "intonew", anim: "drift", bg: "radial-gradient(1.5px 1.5px at 20% 30%, #fff, transparent), radial-gradient(1.5px 1.5px at 60% 70%, #ffd76a, transparent), linear-gradient(90deg, #0a0620, #3a1a6a 50%, #ff8a3a)", text: "2027" },
    { id: "banner-pass-legend", kind: "banner", name: "Pass Legend", gift: true, pass: "intonew", anim: "shine", bg: "linear-gradient(110deg, #3a2400, #ffd76a 40%, #fff6c8 50%, #ff4fd8 62%, #6b4ad8 78%, #0a0620)", text: "LEGEND" },
    // Thanksgiving
    { id: "banner-harvest", kind: "banner", name: "Harvest", dawns: 2e16, season: "thanksgiving", bg: "linear-gradient(90deg, #2a1200, #92400e 55%, #fbbf24)", emoji: "🦃" },
    { id: "fx-feast", kind: "fx", name: "Feast", dawns: 1e16, season: "thanksgiving", glyphs: ["🦃", "🥧", "🌽"], colors: ["#fff"] },

    // ---- CASINO: table felts (the host's covers the table) and card decks (everyone at the table sees your cards in yours) ----
    // felt: cloth = [middle, between, edge], line = the printed lines, rail = the wood round it, pattern = "" | stars | grid | rays | diamonds
    { id: "felt-classic", kind: "felt", name: "Classic Green", free: true, felt: { cloth: ["#1d7a5a", "#0f5a42", "#093b2c"], line: "#ffe6a0", rail: "#5a3a1e" } },
    { id: "felt-royal", kind: "felt", name: "Royal Purple", dawns: 2e16, felt: { cloth: ["#5a2a8a", "#3d1a66", "#220c40"], line: "#f2d27a", rail: "#3a2214" } },
    { id: "felt-midnight", kind: "felt", name: "Midnight Blue", dawns: 3e16, felt: { cloth: ["#1f4f8f", "#143a6e", "#0a2247"], line: "#cfe3ff", rail: "#2a2a34" } },
    { id: "felt-crimson", kind: "felt", name: "Crimson Velvet", dawns: 5e16, felt: { cloth: ["#9a1f2e", "#701524", "#420a14"], line: "#ffd6a0", rail: "#2a160e" } },
    { id: "felt-teal", kind: "felt", name: "Ocean Teal", dawns: 8e16, felt: { cloth: ["#11888a", "#0a6466", "#043c40"], line: "#d8fff6", rail: "#4a3a2a" } },
    { id: "felt-noir", kind: "felt", name: "Noir", dawns: 1.2e17, felt: { cloth: ["#34343c", "#22222a", "#111116"], line: "#e8c46a", rail: "#0c0c10" } },
    { id: "felt-gold", kind: "felt", name: "Dawn Gold", dust: 1e7, david: true, felt: { cloth: ["#a8781a", "#7a5410", "#4a3006"], line: "#fff1c2", rail: "#2a1a08", pattern: "rays" } },
    { id: "felt-galaxy", kind: "felt", name: "Galaxy", dust: 2e7, david: true, felt: { cloth: ["#3a2a7a", "#1e1650", "#0a0824"], line: "#c8b6ff", rail: "#141024", pattern: "stars" } },
    { id: "felt-neon", kind: "felt", name: "Neon Grid", dust: 3e7, david: true, felt: { cloth: ["#14142e", "#0c0c22", "#050512"], line: "#3affd8", rail: "#1a0a2a", pattern: "grid" } },
    { id: "felt-dawnverse", kind: "felt", name: "Dawnverse", gift: true, wheel: 3, felt: { cloth: ["#8a2a7a", "#4a1a66", "#160a30"], line: "#ffc6f0", rail: "#1e0e2a", pattern: "stars" } },
    { id: "felt-jackpot", kind: "felt", name: "Jackpot", gift: true, wheel: 5, felt: { cloth: ["#1a6a3a", "#0e4a26", "#052614"], line: "#ffd34a", rail: "#3a2a06", pattern: "diamonds" } },
    // deck: back = { bg, alt (its pattern's color), trim, pattern: stripes | dots | stars | checks | rays | grid }, face = { paper: [top, bottom], black, red }
    { id: "deck-classic", kind: "deck", name: "Classic Dawn", free: true, deck: { back: { bg: "#2a1450", alt: "#3a1d6e", trim: "#f2b100", pattern: "stripes" }, face: { paper: ["#fffdf8", "#f2ece0"], black: "#1c1530", red: "#c3122e" } } },
    { id: "deck-ruby", kind: "deck", name: "Ruby", dawns: 2e16, deck: { back: { bg: "#7a0e1e", alt: "#9a1a2e", trim: "#ffd6a0", pattern: "checks" }, face: { paper: ["#fffaf6", "#f6e6e0"], black: "#2a0e14", red: "#d0102a" } } },
    { id: "deck-emerald", kind: "deck", name: "Emerald", dawns: 3e16, deck: { back: { bg: "#0c4a32", alt: "#14603f", trim: "#e8d28a", pattern: "dots" }, face: { paper: ["#fbfff9", "#e9f3e6"], black: "#0c241a", red: "#c0262e" } } },
    { id: "deck-arctic", kind: "deck", name: "Arctic", dawns: 5e16, deck: { back: { bg: "#dceeff", alt: "#b8d8f6", trim: "#2a6ab8", pattern: "stripes" }, face: { paper: ["#ffffff", "#eef6ff"], black: "#12345a", red: "#d42a5a" } } },
    { id: "deck-sunset", kind: "deck", name: "Sunset", dawns: 8e16, deck: { back: { bg: "#d2502a", alt: "#f08a3a", trim: "#fff0c8", pattern: "rays" }, face: { paper: ["#fff8ee", "#ffe8d0"], black: "#3a1a0a", red: "#d8301e" } } },
    { id: "deck-noir", kind: "deck", name: "Noir", dawns: 1.2e17, deck: { back: { bg: "#121216", alt: "#1e1e26", trim: "#e8c46a", pattern: "grid" }, face: { paper: ["#24242c", "#18181e"], black: "#f2efe6", red: "#ff5a6a" } } },
    { id: "deck-gold", kind: "deck", name: "Gold Foil", dust: 1e7, david: true, deck: { back: { bg: "#a87a1a", alt: "#e8c04a", trim: "#fff4c8", pattern: "rays" }, face: { paper: ["#fffbea", "#f6eccc"], black: "#3a2a06", red: "#c0262e" } } },
    { id: "deck-cosmic", kind: "deck", name: "Cosmic", dust: 2e7, david: true, deck: { back: { bg: "#120c34", alt: "#c8b6ff", trim: "#8a6aff", pattern: "stars" }, face: { paper: ["#f8f6ff", "#e8e2ff"], black: "#1a1240", red: "#d0206a" } } },
    { id: "deck-neon", kind: "deck", name: "Neon", dust: 3e7, david: true, deck: { back: { bg: "#08081a", alt: "#3affd8", trim: "#ff3ad8", pattern: "grid" }, face: { paper: ["#12122a", "#0a0a1e"], black: "#3affd8", red: "#ff4ad8" } } },
    { id: "deck-dawnos", kind: "deck", name: "Dawnos", gift: true, wheel: 4, deck: { back: { bg: "#2a0610", alt: "#5a0e1e", trim: "#ff4a3a", pattern: "checks" }, face: { paper: ["#1e0a10", "#14060a"], black: "#ffd6c8", red: "#ff4a3a" } } },
    // ---- earned with the update's new things (GAME.earnLooks says how): never sold ----
    { id: "banner-assembled", kind: "banner", name: "Assembled", gift: true, earn: true, anim: "glory", bg: "linear-gradient(90deg, #0a1230, #2a1460 35%, #8a1a3a 62%, #d0801a 85%, #f4b13a)", img: "images/banners/assembled.svg", text: "ASSEMBLED" },
    { id: "banner-scour-master", kind: "banner", name: "Scour Master", gift: true, earn: true, anim: "scan", bg: "radial-gradient(circle at 78% 50%, #3affd866, transparent 38%), linear-gradient(95deg, #02101a, #06303e 55%, #0d6a78 85%, #3affd8)", img: "images/banners/scour-master.svg", text: "SCOUR MASTER" },
    { id: "banner-last-standing", kind: "banner", name: "Last Dawn Standing", gift: true, earn: true, anim: "glory", bg: "linear-gradient(90deg, #12061f, #4a0e4a 40%, #a01a6a 65%, #e0802a 88%, #ffb347)", img: "images/banners/last-standing.svg", text: "VICTORY" },
    { id: "cursor-dawn-slap", kind: "cursor", name: "Dawn Slap", gift: true, earn: true, hot: [6, 4], svg: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M9 30c-3-4-6-8-6-12 0-2 2-3 3-1l2 3V6c0-1.5 2.5-1.5 2.5 0v9V3.5c0-1.5 2.5-1.5 2.5 0V15V5c0-1.5 2.5-1.5 2.5 0v10V8c0-1.5 2.5-1.5 2.5 0v12c0 4-2 7-4 10z" fill="#f2c9a8" stroke="#7a4a32" stroke-width="1.4" stroke-linejoin="round"/><path d="M24 6l4-3M25 11h5M24 16l4 3" stroke="#ffd34a" stroke-width="2" stroke-linecap="round"/></svg>' },
    { id: "fx-knockout", kind: "fx", name: "Knockout", gift: true, earn: true, glyphs: ["💥", "👊", "KO!"], colors: ["#ff4a6a", "#ffd34a", "#ffffff"] },
    { id: "fx-jackpot", kind: "fx", name: "Jackpot", gift: true, earn: true, glyphs: ["★", "7", "💎"], colors: ["#ffd34a", "#ff8a3d", "#e879f9"] },
    { id: "felt-high-roller", kind: "felt", name: "High Roller", gift: true, earn: true, felt: { cloth: ["#4a1a6a", "#2a0e44", "#14061f"], line: "#ffd34a", rail: "#1a0a10", pattern: "diamonds" } },
    { id: "felt-battlefield", kind: "felt", name: "Battlefield", gift: true, earn: true, felt: { cloth: ["#5a1a2a", "#3a0e1a", "#1a050c"], line: "#e879f9", rail: "#120608", pattern: "grid" } },
    { id: "deck-royal-flush", kind: "deck", name: "Royal Flush", gift: true, earn: true, deck: { back: { bg: "#3a0e5a", alt: "#ffd34a", trim: "#ffd34a", pattern: "rays" }, face: { paper: ["#fffbea", "#f6eccc"], black: "#2a0e44", red: "#c0262e" } } },
    { id: "deck-triple-david", kind: "deck", name: "Triple David", gift: true, earn: true, deck: { back: { bg: "#1a0f2a", alt: "#f2b100", trim: "#f2b100", pattern: "checks" }, face: { paper: ["#fff8ee", "#ffe8d0"], black: "#2a1408", red: "#d8301e" } } },
    { id: "felt-crystal-caverns", kind: "felt", name: "Crystal Caverns", gift: true, earn: true, felt: { cloth: ["#1a5a7a", "#0e3a52", "#06202e"], line: "#bff0ff", rail: "#0a1a24", pattern: "diamonds" } },
    { id: "deck-dawn-core", kind: "deck", name: "Dawn Core", gift: true, earn: true, deck: { back: { bg: "#3a1a04", alt: "#ffb020", trim: "#ffe08a", pattern: "rays" }, face: { paper: ["#fff6e0", "#ffe6b8"], black: "#3a1a04", red: "#d0301e" } } },
    { id: "banner-the-deep", kind: "banner", name: "The Deep", gift: true, earn: true, anim: "glory", bg: "linear-gradient(90deg, #8a6a4a, #4a5a7a 30%, #e0602a 52%, #7dd3fc 72%, #ffd34a 86%, #c084fc)", text: "THE DEEP", emoji: "⛏️" },
    { id: "deck-card-shark", kind: "deck", name: "Card Shark", gift: true, earn: true, deck: { back: { bg: "#062a3a", alt: "#38bdf8", trim: "#e0f2fe", pattern: "stripes" }, face: { paper: ["#f6fdff", "#e0f4fa"], black: "#06202a", red: "#e0245a" } } },
    { id: "deck-diamond", kind: "deck", name: "Diamond", gift: true, wheel: 2, deck: { back: { bg: "#0a3a5a", alt: "#6ae8ff", trim: "#e8fbff", pattern: "dots" }, face: { paper: ["#f6fdff", "#e0f4fa"], black: "#0a2a3a", red: "#d42a5a" } } },
  ];
  /* SEASONS and holidays in the United States, by date: from / to = [month, day] (both days included).
     Holidays are listed first. Several can be on at once (like Christmas and Winter). */
  const SEASONS = [
    // events run at exact times (see GAME.events), not by the date
    ...(typeof GAME !== "undefined" ? GAME.events || [] : []).map(e => ({ id: e.id, name: e.name, at: [Date.parse(e.from), Date.parse(e.to)], to: [new Date(e.to).getMonth() + 1, new Date(e.to).getDate()] })),
    { id: "newyear", name: "New Year", from: [12, 27], to: [1, 7] },
    { id: "valentine", name: "Valentine's Day", from: [2, 1], to: [2, 15] },
    { id: "stpatrick", name: "St. Patrick's Day", from: [3, 10], to: [3, 18] },
    { id: "july4", name: "Fourth of July", from: [6, 27], to: [7, 6] },
    { id: "halloween", name: "Halloween", from: [10, 1], to: [10, 31] },
    { id: "thanksgiving", name: "Thanksgiving", from: [11, 15], to: [11, 30] },
    { id: "christmas", name: "Christmas", from: [12, 1], to: [12, 26] },
    { id: "winter", name: "Winter", from: [12, 21], to: [3, 19] },
    { id: "spring", name: "Spring", from: [3, 20], to: [6, 20] },
    { id: "summer", name: "Summer", from: [6, 21], to: [9, 21] },
    { id: "fall", name: "Fall", from: [9, 22], to: [12, 20] },
  ];
  const md = d => (d.getMonth() + 1) * 100 + d.getDate();
  function seasonsNow(date = new Date()) {
    const t = md(date);
    return SEASONS.filter(s => { if (s.at) return +date >= s.at[0] && +date <= s.at[1]; const a = s.from[0] * 100 + s.from[1], b = s.to[0] * 100 + s.to[1]; return a <= b ? t >= a && t <= b : t >= a || t <= b; });
  }
  const by = Object.fromEntries(L.map(c => [c.id, c]));
  return { list: L, get: id => by[id], add: c => { if (c && c.id && !by[c.id]) { L.push(c); by[c.id] = c; } }, seasons: SEASONS, seasonsNow, inSeason: c => !c.season || seasonsNow().some(s => s.id === c.season),
    kinds: { skin: "Skins", border: "Borders", style: "Color Styles", fx: "Click Effects", bg: "Backgrounds", cursor: "Cursors", banner: "Leaderboard Banners", gif: "Chat GIFs", music: "Soundtracks", hand: "Hand Models", handacc: "Hand Accessories", felt: "Table Felts", deck: "Card Decks" } };
})();
