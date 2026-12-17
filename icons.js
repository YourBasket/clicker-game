/* Small drawn icons, used wherever an upgrade has no picture of its own. */
"use strict";
const ICONS = {
  wrench: "M14.5 6.5a4 4 0 0 1 5-3.8l-2.6 2.6 1.8 1.8 2.6-2.6a4 4 0 0 1-5.3 5L8 17.5 6.5 19 5 17.5 13.5 9a4 4 0 0 1 1-2.5zM5 17.5l-1.5 1.5L5 20.5 6.5 19",
  moon: "M20 14A8.5 8.5 0 1 1 10 4a7 7 0 0 0 10 10z",
  flag: "M5 21V4M5 4h13l-3 4 3 4H5",
  play: "M8 5l11 7-11 7z",
  leaf: "M12 21v-9M12 12C12 7 8 5 4 5c0 5 3 7 8 7zM12 15c0-5 4-7 8-7 0 5-3 7-8 7z",
  gem: "M7 4h10l4 5-9 11L3 9zM3 9h18M9.5 9 12 20l2.5-11L12 4z",
  map: "M9 5 3 7.500v12L9 17l6 2.500 6-2.500V5l-6 2.500zM9 5v12M15 7.500v12",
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
  clover: "M12 12c-5 1-7-1-7-3.500S8 5 9 6.500C9 4 10.500 3 12 3s3 1 3 3.500C16 5 19 6 19 8.500S17 13 12 12zM12 12c-4 0-6 3-4.500 5S12 17 12 12zM12 12c4 0 6 3 4.500 5S12 17 12 12zM12 14v7",
  magnet: "M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0zM5 8h4M15 8h4",
  gift: "M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C9 7 7 6 7 4.500S10.500 2.500 12 7c1.500-4.500 5-4 5-2.500S15 7 12 7",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.500 2",
  lantern: "M9 6h6M12 6V3M8 6l-1.500 4v8h11v-8L16 6M6 21h12M12 10c2 2 2 5 0 5s-2-3 0-5z",
  feather: "M4 20 15 9M19.500 4.500c-5-1-12 3-12 9V16H10c6 0 10.500-6.500 9.500-11.500zM9 15h5",
  bell: "M6 17V11a6 6 0 0 1 12 0v6l2 1.500H4zM10 21h4M12 5V3",
  cup: "M6 4h12v6a6 6 0 0 1-12 0zM6 6H3c0 4 1 5 3.500 5M18 6h3c0 4-1 5-3.500 5M12 16v4M8 20h8",
  compass: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.500 8.500 13.500 13.500 8.500 15.500 10.500 10.500z",
  drum: "M4 9v7c0 2 3.500 4 8 4s8-2 8-4V9M12 5C7.500 5 4 6.700 4 9s3.500 4 8 4 8-1.700 8-4-3.500-4-8-4zM14 8l7-6M8 12.500v7M16 12.500v7",
  drop: "M12 3c4 5 6.500 8 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 11 8 8 12 3z",
  crown: "M3 7l4.500 4L12 4l4.500 7L21 7l-2 11H5zM5 21h14",
  book: "M12 6C10 4.500 7 4 3 4v14c4 0 7 .500 9 2 2-1.500 5-2 9-2V4c-4 0-7 .500-9 2zM12 6v14",
  heart: "M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 12 19 15 12 20z",
  cards: "M8 7h11v14H8zM5 17V3h11M13.500 11.500l2 2.500-2 2.500-2-2.500z",
  lock: "M6 11h12v10H6zM8.500 11V7.500a3.500 3.500 0 0 1 7 0V11",
  check: "M5 12.500 10 17.500 19.500 7",
  boat: "M3 15h18l-3 5H6zM12 15V3l6 9h-6M10 6v6H6z",
};
function icon(name) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS(s.namespaceURI, "path");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round", "aria-hidden": "true" })) s.setAttribute(k, v);
  p.setAttribute("d", ICONS[name] || ICONS.star);
  s.append(p);
  return s;
}
/* h("div", {class:"x", onclick:fn}, child, "text") makes an element. Text is always plain text. */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (tag === "button") el.type = "button";
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith("on")) el[k] = v;
    else if (k.startsWith("--")) el.style.setProperty(k, v);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
}
