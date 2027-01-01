/* Small drawn icons, used wherever an upgrade has no picture of its own. */
"use strict";
const ICONS = {
  bag: "M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  star: "M12 3l2.700 5.800 6.300.800-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.800z",
  hand: "M8 12V5.500a1.500 1.500 0 0 1 3 0V11V4.500a1.500 1.500 0 0 1 3 0V11V6.500a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-6 6c-3 0-4.500-1.500-6-4l-2-3.500a1.500 1.500 0 0 1 2.600-1.500L8 14",
  glove: "M7 20h10v-5l2-3V7a1.500 1.500 0 0 0-3 0 1.500 1.500 0 0 0-3-1.500A1.500 1.500 0 0 0 10 7a1.500 1.500 0 0 0-3 0v6M7 17h10",
  bolt: "M13 3 5 14h6l-1 7 8-11h-6z",
  burst: "M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.500 3.500M15.500 15.500 19 19M19 5l-3.500 3.500M8.500 15.500 5 19",
  hammer: "M4 20l9-9M10 6l4-3 6 6-3 4zM10 6l7 7",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300 19 19M19 5l-1.700 1.700M6.700 17.300 5 19",
  person: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.500 21c0-4 3-6.500 7.500-6.500s7.500 2.500 7.500 6.500",
  people: "M9 5a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM2.500 20c0-3.500 2.500-5.500 6.500-5.500s6.500 2 6.500 5.500M16 5.500a3.200 3.200 0 0 1 0 6M18 14.800c2.200.700 3.500 2.500 3.500 5.200",
  factory: "M3 20V10l6 4v-4l6 4V4h4v16zM8 17h2M13 17h2",
  flask: "M9 3h6M10 3v6L4.500 18.500A1.700 1.700 0 0 0 6 21h12a1.700 1.700 0 0 0 1.500-2.500L14 9V3M7.500 14h9",
  city: "M3 21V9h6v12M9 21V4h7v17M16 21v-9h5v9M2 21h20M12 8h1M12 12h1M12 16h1",
  rocket: "M12 2c4 3 5 7 4 12H8C7 9 8 5 12 2zM8 11l-3 4v3l3-2M16 11l3 4v3l-3-2M10.500 17 12 21l1.500-4M12 7.500v1.500",
  planet: "M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM6.500 14.500C3.500 17 2 19 3 20c1.500 1.500 7-2 11-6s7.500-9.500 6-11c-1-1-3 .500-5.500 3",
  ring: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9z",
  link: "M10 14a4 4 0 0 0 6 .500l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6-.500l-3 3a4 4 0 0 0 6 6l1-1",
  key: "M8 8a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM11.500 9.500 20 3M17 5.500l2.500 3M14.500 7.500l2 2.500",
  infinity: "M12 12c-2-3-3.500-4.500-5.500-4.500a4.500 4.500 0 0 0 0 9c2 0 3.500-1.500 5.500-4.500s3.500-4.500 5.500-4.500a4.500 4.500 0 0 1 0 9c-2 0-3.500-1.500-5.500-4.500z",
  lock: "M6 11h12v10H6zM8.500 11V7.500a3.500 3.500 0 0 1 7 0V11",
};
function icon(name) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS(s.namespaceURI, "path");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round", "aria-hidden": "true" })) s.setAttribute(k, v);
  p.setAttribute("d", ICONS[name] || ICONS.sun);
  s.append(p);
  return s;
}
// A little pile of blue powder.
function productIcon(c = ["#45b6ee", "#1f86c4", "#b5e6ff", "#dff5ff"]) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 48 36"); s.setAttribute("aria-hidden", "true");
  s.innerHTML = `<path d="M2 32C7 30 10 24 14 18 17 13 20 6 24 6S31 12 34 17C38 23 41 30 46 32 40 35 8 35 2 32Z" fill="${c[0]}"/><path d="M24 6C28 6 31 12 34 17 38 23 41 30 46 32 41 34.500 31 35 24 35 31 28 28 16 24 6Z" fill="${c[1]}"/><path d="M14 24C17 18 19 12 22 10 22 15 19 20 17 25Z" fill="${c[2]}"/><g fill="${c[3]}"><circle cx="25" cy="17" r="1.300"/><circle cx="30" cy="25" r="1.300"/><circle cx="22" cy="28" r="1.500"/><circle cx="36" cy="29" r="1.200"/><circle cx="11" cy="30" r="1.300"/></g><g fill="${c[0]}"><circle cx="5" cy="27" r="1.400"/><circle cx="43" cy="26" r="1.500"/><circle cx="39" cy="20" r="1.100"/></g>`;
  return s;
}
function boxIcon() {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 48 44"); s.setAttribute("aria-hidden", "true");
  s.innerHTML = `<path d="M4 12 24 4 44 12 24 20Z" fill="#ffb066"/><path d="M4 12 24 20V42L4 33Z" fill="#f47b20"/><path d="M44 12 24 20V42L44 33Z" fill="#c95c0c"/><path d="M14 8 34 16V23L29 21V18L9 10Z" fill="#ffe0bd"/>`;
  return s;
}
/* h("div", {class:"x", onclick:fn}, child, "text") makes an element. Text is always plain text. */
/* Title case for everything shown on screen: each lowercase word gets a capital,
   except short words like "of", "the" and "per" in the middle of a phrase.
   Words that already have capitals (XP, Dawnku) and things like "x6.0" stay as they are. */
const SMALL = new Set("a an the and but or nor for so yet of to in on at by per from with as vs via".split(" "));
function title(text) {
  if (typeof text !== "string") return text;
  const parts = text.split(/(\s+)/), last = parts.length - 1 - (/^\s*$/.test(parts[parts.length - 1]) ? 1 : 0);
  let start = true;
  return parts.map((w, i) => {
    if (!w.trim()) return w;
    const m = w.match(/^([^\p{L}\p{N}]*)(\p{L})(.*)$/su);
    let out = w;
    if (m && m[2] !== m[2].toUpperCase() && !/^\d/.test(m[3])) {
      const word = (m[2] + m[3]).replace(/[^\p{L}]+$/u, "").toLowerCase();
      if (start || i === last || m[1].includes("(") || !SMALL.has(word)) out = m[1] + m[2].toUpperCase() + m[3];
    }
    start = /[.!?:]["')\]]*$/.test(w);
    return out;
  }).join("");
}
// A David Stone: a cut gem in the stone's colour.
function stoneIcon(color) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 40 40"); s.setAttribute("aria-hidden", "true");
  s.innerHTML = `<path d="M20 3 35 14 30 34H10L5 14Z" fill="${color}"/><path d="M20 3 27 15H13ZM5 14h8l7 20M35 14h-8l-7 20" fill="#fff" opacity=".28"/><path d="M13 15h14l-7 19Z" fill="#000" opacity=".12"/><path d="M15 9l3-2" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>`;
  return s;
}
// A David Ball: a glowing glass orb with its number.
function ballIcon(n, found) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 40 40"); s.setAttribute("aria-hidden", "true");
  s.innerHTML = found
    ? `<defs><radialGradient id="db${n}" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#e9fff9"/><stop offset=".45" stop-color="#2ec4b6"/><stop offset="1" stop-color="#0b5d6b"/></radialGradient></defs><circle cx="20" cy="20" r="17" fill="url(#db${n})" stroke="#f2c14e" stroke-width="2"/><ellipse cx="14" cy="12" rx="5" ry="3" fill="#fff" opacity=".7"/><text x="20" y="26" text-anchor="middle" font-size="16" font-weight="800" fill="#f2c14e" font-family="Inter, system-ui, sans-serif">${n}</text>`
    : `<circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4" opacity=".5"/><text x="20" y="25.5" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor" opacity=".5" font-family="Inter, system-ui, sans-serif">${n}</text>`;
  return s;
}

// Explanations (full sentences) stay in normal sentence case: wrap them in plain().
const plain = text => document.createTextNode(text);
// Title-cases all the text already written in the page.
function titlePage(root = document.body) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) if (n.nodeValue.trim() && !n.parentElement.closest("script, style")) n.nodeValue = title(n.nodeValue);
}

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (tag === "button") el.type = "button";
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith("on")) el[k] = v;
    else if (k.startsWith("--")) el.style.setProperty(k, v);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false).map(title));
  return el;
}
/* morph(parent, kids): like parent.replaceChildren(...kids), but it updates what's already there instead of swapping it out when
   the new content has the same shape. Used for the parts of the page that refresh many times a second (stats, HUDs), so they don't
   flicker, images don't reload, and a button under your finger stays the same button (hover and clicks aren't lost). */
const MORPH_ON = ["onclick", "onpointerdown", "onpointerup", "onpointerenter", "onpointerleave", "onmouseenter", "onmouseleave", "oninput", "onchange", "onkeydown", "onfocus", "onblur"];
function morph(parent, kids) {
  const nodes = kids.flat().filter(k => k != null && k !== false && k !== "").map(k => typeof k === "string" || typeof k === "number" ? document.createTextNode(String(k)) : k);
  const old = [...parent.childNodes];
  nodes.forEach((n, i) => {
    const o = old[i];
    if (!o) parent.appendChild(n);
    else if (o === n) return;
    else if (o.nodeType === n.nodeType && (o.nodeType === 3 || (o.nodeName === n.nodeName && o.nodeName !== "CANVAS" && o.nodeName !== "VIDEO" && o.dataset.k === n.dataset.k))) morphNode(o, n);   // (a different data-k: a fresh element, so its pop-in animation plays again)
    else parent.replaceChild(n, o);
  });
  for (let i = nodes.length; i < old.length; i++) old[i].remove();
}
function morphNode(o, n) {
  if (o.nodeType === 3) { if (o.data !== n.data) o.data = n.data; return; }
  for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
  for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
  for (const k of MORPH_ON) if (o[k] !== n[k]) o[k] = n[k];
  if ("disabled" in n && o.disabled !== n.disabled) o.disabled = n.disabled;
  if (o.nodeName === "INPUT" && document.activeElement !== o && o.value !== n.value) o.value = n.value;
  morph(o, [...n.childNodes]);
}
/* For buttons that can appear under a fast-clicking mouse: ignores the first half second. */
function settled(fn) { const from = performance.now() + 500; return e => { if (performance.now() >= from) fn(e); }; }
