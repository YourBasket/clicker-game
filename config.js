/* =====================================================================
   Names, photos, colours and prices. This is the file to edit.

   Photos go in the "images" folder, typed like  image: "images/cat.jpg"
   Leave an upgrade's image as "" to keep its drawn icon.
   File names are case sensitive on GitHub: Cat.JPG is not cat.jpg

   Don't change an "id" once people are playing: saves use it.
   Numbers can be short: 25e5 means 25 followed by 5 zeros (2,500,000).
   ===================================================================== */

const GAME = {
  title: "Dawn Clicker",
  currency: "Dawns",
  saveKey: "my-clicker-save",

  colors: {
    panel:     "#ffffff",    // the right side
    ink:       "#2a1533",    // text and outlines
    accent:    "#cf3518",    // prices and main buttons
    onAccent:  "#ffffff",    // text on the accent colour
    highlight: "#ffc63a",    // icon tiles, bars, the sun
  },

  /* DAWN'S FORMS, in order. The picture you click slowly fades into the next
     one as you level up. "level" = when that form is complete, "how" = the
     name of the change.
     "first" = pieces that fade in one at a time before the full picture does.
     "slide" = moves the form before it this % to the right, so the faces line up.
     "sky" = the colour behind her at the top and bottom, "land" = the hills. */
  forms: [
    { name: "Normal Dawn", level: 1,  image: "images/dawn-normal.jpg",
      sky: ["#ff9e7a", "#ffe29a"], land: "#3d7a4e" },
    { name: "Kid Dawn",    level: 5,  image: "images/dawn-kid.jpg",    how: "Deage",
      sky: ["#59c3d8", "#ffe6a0"], land: "#1f8a78" },
    { name: "Normal Dawn", level: 12, image: "images/dawn-normal.jpg", how: "Reage",
      sky: ["#f7a65e", "#fff0a8"], land: "#24563f" },
    { name: "Old Dawn",    level: 22, image: "images/dawn-old.jpg",    how: "Age",
      sky: ["#b39ae8", "#ffc9c2"], land: "#56548c" },
    { name: "Normal Dawn", level: 35, image: "images/dawn-normal.jpg", how: "Deage",
      sky: ["#f58fa8", "#ffd3a1"], land: "#2c6b8f" },
    { name: "Man Dawn",    level: 50, image: "images/dawn-man.jpg",    how: "Grow beard",
      sky: ["#ff8360", "#ffd27a"], land: "#b5602f" },
    { name: "Dawnsenberg", level: 60, slide: 10, image: "images/dawn-dawnsenberg.jpg", how: "Transform",
      first: ["images/dawn-glasses.webp", "images/dawn-hat.webp"],
      sky: ["#7fb0b5", "#f2d795"], land: "#7a7a35" },
  ],

  /* LEVELS: clicking and buying give XP. The first level needs "first" XP,
     and each one after it needs "growth" times more, up to "most". */
  levels: { first: 60, growth: 1.05, most: 400, clickXp: 1, buyXp: 2 },

  /* THE DAWN ARMY: a form can join as a Dawn Servant only after Dawn has moved
     on to the form after it. So the last form can't join yet; it shows up here
     by itself once you add another form after it.
     "perSecond" = what each one earns. */
  army: {
    level: 12,               // when the Army tab opens
    servants: [
      { id: "a1", form: "Kid Dawn", cost: 3e3, growth: 1.1, perSecond: 20 },
      { id: "a2", form: "Old Dawn", cost: 3e7, growth: 1.1, perSecond: 4e4, distributor: true },
      { id: "a3", form: "Man Dawn", cost: 3e11, growth: 1.1, perSecond: 1e8, distributor: true },
      { id: "a4", form: "Dawnsenberg", cost: 5e12, growth: 1.1, perSecond: 1.5e9, distributor: true },
    ],
  },

  /* PRODUCT: made every second once Dawn becomes this form.
     Servants marked "distributor: true" above can then be turned into
     distributors, who earn "times" as much. The first one costs "cost" times
     that servant's starting price, and each one after it costs "growth" more. */
  product: { name: "Product", form: "Dawnsenberg", perSecond: 1 },
  distributors: { times: 5, cost: 5, growth: 1.1 },

  /* TEMU DAWN: shows up at this level and takes over the Product market.
     "start" = her share when she arrives, "perMinute" = how fast it grows
     while the game is open, "win" = what she gains if you lose the fight.
     (0.1 = 10%.) At 100% Dawn devolves to the form before Dawnsenberg. */
  temu: {
    name: "Temu Dawn", level: 100, start: 0.1, perMinute: 0.02, win: 0.2,
    image: "images/temu-dawn.webp", still: "images/temu-dawn-still.jpg", face: "images/temu-face.jpg",
  },

  /* UPGRADES. "growth" = how much the price rises each time (1.15 = 15%). */
  tabs: { click: "Click", helpers: "Helpers", boosts: "Boosts", army: "Army" },

  /* CLICK: "adds" = extra Dawns per click. */
  click: [
    { id: "c1", name: "Dawn Tap",     icon: "hand",  cost: 25,   growth: 1.35, adds: 1,    image: "" },
    { id: "c2", name: "Dawn Grip",    icon: "glove", cost: 1200,  growth: 1.35, adds: 6,   image: "" },
    { id: "c3", name: "Dawn Spark",   icon: "bolt",  cost: 4e4, growth: 1.35, adds: 45,  image: "" },
    { id: "c4", name: "Daybreak Dawn", icon: "burst", cost: 1e6,  growth: 1.35, adds: 600, image: "" },
    { id: "c5", name: "Dawn Level-Up", icon: "star", cost: 4e7, growth: 1.35, adds: 12e3,  image: "" },
    { id: "c6", name: "Hand of Dawn", icon: "sun",   cost: 3e9,  growth: 1.35,  adds: 4e5,  image: "" },
  ],

  /* HELPERS: "perSecond" = what each one earns. */
  helpers: [
    { id: "h1",  name: "Dawn Helper",   icon: "person",  cost: 20,   growth: 1.15, perSecond: 0.2,   image: "" },
    { id: "h2",  name: "Dawn Patrol",   icon: "people",  cost: 150,  growth: 1.15, perSecond: 1.5,     image: "" },
    { id: "h3",  name: "Dawn Workshop", icon: "hammer",  cost: 1200, growth: 1.15, perSecond: 9,    image: "" },
    { id: "h4",  name: "Dawn Factory",  icon: "factory", cost: 1e4, growth: 1.15, perSecond: 55,   image: "" },
    { id: "h5",  name: "Dawn Lab",      icon: "flask",   cost: 9e4, growth: 1.15, perSecond: 320,   image: "" },
    { id: "h6",  name: "Dawn City",     icon: "city",    cost: 8e5, growth: 1.15, perSecond: 1800,  image: "" },
    { id: "h7",  name: "Dawn Rocket",   icon: "rocket",  cost: 8e6,  growth: 1.15, perSecond: 11e3,  image: "" },
    { id: "h8",  name: "Dawn Galaxy",   icon: "planet",  cost: 9e7,  growth: 1.15, perSecond: 7e4,   image: "" },
    { id: "h9",  name: "Dawn Portal",   icon: "ring",    cost: 1e9, growth: 1.15, perSecond: 5e5,   image: "" },
    { id: "h10", name: "Second Dawn",   icon: "sun",     cost: 15e9, growth: 1.15, perSecond: 4e6,  image: "" },
  ],

  /* BOOSTS: bought once. "type": "click", "all", "helper" (with a "target" id),
     or "share" (each click also earns this part of your per-second). */
  boosts: [
    { id: "b1",  name: "Double Dawn",          icon: "hand",    cost: 1500,  type: "click",  amount: 2, image: "" },
    { id: "b2",  name: "Dawn Training",        icon: "person",  cost: 2000,  type: "helper", target: "h1", amount: 3, image: "" },
    { id: "b3",  name: "Dawn Patrol Radios",   icon: "people",  cost: 8e3, type: "helper", target: "h2", amount: 2, image: "" },
    { id: "b4",  name: "Dawn Together",        icon: "link",    cost: 3e4,  type: "share",  amount: 0.02, image: "" },
    { id: "b5",  name: "Dawn Toolbox",         icon: "hammer",  cost: 5e4,  type: "helper", target: "h3", amount: 2, image: "" },
    { id: "b6",  name: "Good Morning, Dawn",   icon: "sun",     cost: 4e5,  type: "all",    amount: 1.5, image: "" },
    { id: "b7",  name: "Dawn Assembly Line",   icon: "factory", cost: 3e5,  type: "helper", target: "h4", amount: 2, image: "" },
    { id: "b8",  name: "Triple Dawn",          icon: "hand",    cost: 3e6,  type: "click",  amount: 3, image: "" },
    { id: "b9",  name: "Dawn Discovery",       icon: "flask",   cost: 2e6,  type: "helper", target: "h5", amount: 2, image: "" },
    { id: "b10", name: "Closer to Dawn",       icon: "link",    cost: 5e7,  type: "share",  amount: 0.03, image: "" },
    { id: "b11", name: "Dawn Skyline",         icon: "city",    cost: 2e7,  type: "helper", target: "h6", amount: 2, image: "" },
    { id: "b12", name: "Age of Dawn",          icon: "sun",     cost: 5e8,  type: "all",    amount: 2, image: "" },
    { id: "b13", name: "Dawn Rocket Fuel",     icon: "rocket",  cost: 2e8,  type: "helper", target: "h7", amount: 2, image: "" },
    { id: "b14", name: "Dawn of the Universe", icon: "planet",  cost: 2e9, type: "helper", target: "h8", amount: 2, image: "" },
    { id: "b15", name: "Dawn Keys",            icon: "key",     cost: 2e10, type: "helper", target: "h9", amount: 2, image: "" },
    { id: "b16", name: "One With Dawn",        icon: "link",    cost: 1e11, type: "share",  amount: 0.05, image: "" },
    { id: "b17", name: "Third Dawn",           icon: "sun",     cost: 3e11, type: "helper", target: "h10", amount: 3, image: "" },
    { id: "b18", name: "Endless Dawn",         icon: "infinity", cost: 2e12, type: "all",   amount: 3, image: "" },
  ],
};
