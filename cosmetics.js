/* STORE ITEMS (after beating Dawnos). Each has an id, a kind, a name and a price:
     dawns: costs Dawns (the Shop) · dust: costs David Dust (the David Store, its own cooler, animated items)
   - skin: a picture for Dawn (aura: the aura behind her, like Dawnku's)
   - style: a color effect on her picture ("style-..." classes in style.css)
   - border: the frame around her picture ("border-..." classes in style.css)
   - fx: what flies out when you click Dawn
   - bg / font: the look of the whole site ("bg-..." / "font-..." classes in style.css)
   - music: the soundtrack on the main screen (a song from songs.js)
   "free" ones everyone has. Prices are easy to change here. */
"use strict";
const COSMETICS = (() => {
  const L = [
    // ---- skins ----
    { id: "skin-dawnbob", kind: "skin", name: "Dawnbob", image: "images/dawnbob.jpg", free: true },
    { id: "skin-normal", kind: "skin", name: "Normal Dawn", dawns: 1e16, image: "images/dawn-normal.jpg" },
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

    // ---- whole-site backgrounds (the CSS is in style.css, "bg-..." classes) ----
    { id: "bg-none", kind: "bg", name: "Stage colors", free: true },
    { id: "bg-sunset", kind: "bg", name: "Sunset", dawns: 2e16 },
    { id: "bg-ocean", kind: "bg", name: "Ocean", dawns: 5e16 },
    { id: "bg-candy", kind: "bg", name: "Candy", dawns: 1e17 },
    { id: "bg-synthwave", kind: "bg", name: "Synthwave", dawns: 3e17 },
    { id: "bg-galaxy", kind: "bg", name: "Galaxy", dawns: 8e17 },

    // ---- fonts (from Google Fonts) ----
    { id: "font-none", kind: "font", name: "Inter", free: true },
    { id: "font-bubbly", kind: "font", name: "Bubbly", dawns: 1e16, family: "Fredoka", url: "Fredoka:wght@400;600;700" },
    { id: "font-comic", kind: "font", name: "Comic", dawns: 3e16, family: "Comic Neue", url: "Comic+Neue:wght@400;700" },
    { id: "font-arcade", kind: "font", name: "Arcade", dawns: 1e17, family: "Press Start 2P", url: "Press+Start+2P", small: true },
    { id: "font-hero", kind: "font", name: "Hero", dawns: 3e17, family: "Bangers", url: "Bangers" },
    // ---- borders around her picture ----
    { id: "border-none", kind: "border", name: "Stage frame", free: true },
    { id: "border-silver", kind: "border", name: "Silver", dawns: 1e16 },
    { id: "border-gold", kind: "border", name: "Gold", dawns: 4e16 },
    { id: "border-rose", kind: "border", name: "Rose", dawns: 8e16 },
    { id: "border-mint", kind: "border", name: "Mint", dawns: 1.5e17 },
    { id: "border-rainbow", kind: "border", name: "Rainbow", dawns: 5e17 },

    // ---- soundtracks (songs from songs.js) ----
    { id: "music-none", kind: "music", name: "Dawn's own theme", free: true },
    { id: "music-normal", kind: "music", name: "Normal Dawn", song: "Normal Dawn", dawns: 1e16 },
    { id: "music-kid", kind: "music", name: "Kid Dawn", song: "Kid Dawn", dawns: 2e16 },
    { id: "music-old", kind: "music", name: "Old Dawn", song: "Old Dawn", dawns: 4e16 },
    { id: "music-man", kind: "music", name: "Man Dawn", song: "Man Dawn", dawns: 8e16 },
    { id: "music-dawnsenberg", kind: "music", name: "Dawnsenberg", song: "Dawnsenberg", dawns: 1.5e17 },
    { id: "music-temu", kind: "music", name: "Temu Dawn", song: "Temu Dawn", dawns: 3e17 },
    { id: "music-dawnos", kind: "music", name: "Dawnos", song: "Dawnos", dawns: 6e17 },
    { id: "music-battle", kind: "music", name: "Dawnos Battle", song: "Dawnos Battle", dawns: 1e18 },

    // ---- THE DAVID STORE: exclusive, animated, paid in David Dust ----
    { id: "border-galaxy", kind: "border", name: "Galaxy Swirl", dust: 5e7, david: true },
    { id: "border-inferno", kind: "border", name: "Inferno", dust: 1e8, david: true },
    { id: "border-thunder", kind: "border", name: "Thunder", dust: 2e8, david: true },
    { id: "border-prism", kind: "border", name: "Prism", dust: 4e8, david: true },
    { id: "border-david", kind: "border", name: "David's Gold", dust: 1e9, david: true },
    { id: "bg-aurora", kind: "bg", name: "Aurora", dust: 5e7, david: true },
    { id: "bg-starfield", kind: "bg", name: "Starfield", dust: 1e8, david: true },
    { id: "bg-lava", kind: "bg", name: "Lava Lamp", dust: 2e8, david: true },
    { id: "bg-matrix", kind: "bg", name: "Dawn Code", dust: 4e8, david: true },
    { id: "bg-realm", kind: "bg", name: "David's Realm", dust: 1e9, david: true },
    { id: "music-davidtheme", kind: "music", name: "David's Theme", song: "David's Theme", dust: 1e8, david: true },
    { id: "music-groove", kind: "music", name: "Multiverse Groove", song: "Multiverse Groove", dust: 3e8, david: true },
    { id: "music-duststorm", kind: "music", name: "Dust Storm", song: "Dust Storm", dust: 8e8, david: true },
  ];
  const by = Object.fromEntries(L.map(c => [c.id, c]));
  return { list: L, get: id => by[id], kinds: { skin: "Skins", border: "Borders", style: "Color Styles", fx: "Click Effects", bg: "Backgrounds", font: "Fonts", music: "Soundtracks" } };
})();
