/* THE DEVELOPER'S OWN ITEMS (made in the Dev Panel, kept on the Pi): banners, gift Dawns and badges.
   Every game needs to know about them (so everyone sees them on the leaderboard and in profiles), so this keeps the last list it
   saw, puts those items into the game before your save loads, then checks the Pi for new ones. They can only be gifted. */
"use strict";
const CustomItems = (() => {
  const KEY = "dawn-clicker-custom-items", url = () => (GAME.leaderboard?.url || "").replace(/\/$/, "");
  const isCustom = id => typeof id === "string" && /^(banner-c-|c-dawn-|c-badge-)[0-9a-f]{8}$/.test(id);
  let items = [];
  try { items = JSON.parse(localStorage.getItem(KEY) || "[]"); if (!Array.isArray(items)) items = []; } catch { items = []; }
  const pic = f => typeof f === "string" && /^[0-9a-f]{16}\.(webp|jpg|png)$/.test(f) ? `${url()}/items/img/${f}` : "";
  function add(it) {
    if (!it || !isCustom(it.id) || typeof it.name !== "string") return;
    if (it.kind === "banner") {
      const cols = (Array.isArray(it.cols) ? it.cols : []).filter(c => /^#[0-9a-fA-F]{6}$/.test(c));
      COSMETICS.add({ id: it.id, kind: "banner", name: it.name, gift: true, custom: true, anim: ["shine", "flicker", "drift", "glory", "scan"].includes(it.anim) ? it.anim : undefined,
        text: typeof it.text === "string" && it.text ? it.text : undefined, img: pic(it.img) || undefined, bg: `linear-gradient(90deg, ${(cols.length > 1 ? cols : [cols[0] || "#3b1d6e", "#a855f7"]).join(", ")})` });
    } else if (it.kind === "dawn" && pic(it.img) && !GAME.mydawns.dawns.some(d => d.id === it.id)) {
      GAME.mydawns.dawns.push({ id: it.id, name: it.name, image: pic(it.img), ability: "none", per: 0, gift: true, custom: true });
    } else if (it.kind === "badge" && pic(it.img) && !GAME.badges.some(b => b.id === it.id)) {
      GAME.badges.push({ id: it.id, name: it.name, image: pic(it.img), how: typeof it.how === "string" ? it.how : "A gift from the developer", gift: true, custom: true });
    }
  }
  items.forEach(add);
  // new items from the Pi (then: onNew, so the game can redraw)
  async function refresh(onNew) {
    if (!url() || url().includes("YOUR-PI")) return items;
    try {
      const r = await fetch(url() + "/items", { cache: "no-store" }), d = await r.json();
      if (!Array.isArray(d.items)) return items;
      const before = new Set(items.map(i => i.id));
      items = d.items; d.items.forEach(add);
      try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* private */ }
      if (onNew && items.some(i => !before.has(i.id))) onNew();
    } catch { /* offline: the ones from last time still work */ }
    return items;
  }
  return { isCustom, refresh, list: () => items, pic };
})();
