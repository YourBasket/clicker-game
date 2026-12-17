/* =====================================================================
   THEME FILE: names, pictures, colours and prices all live here.

   ADDING PICTURES
   1. Put your photos in the "images" folder.
   2. Type the path between the quotes, like  image: "images/cat.jpg"
   Leave it as "" to keep the drawn icon.
   File names are case sensitive on GitHub: Cat.JPG is not cat.jpg

   Change any name, text or number you like.
   Don't change an "id" once people are playing: saves use it.
   Numbers can be short: 25e5 means 25 followed by 5 zeros (2,500,000).
   ===================================================================== */

const GAME = {
  title: "Dawn Clicker",
  currency: "Dawns",
  saveKey: "my-clicker-save",

  images: {
    clicker:    "",          // THE PICTURE YOU CLICK (square photos fit best)
    bonus:      "",          // the surprise that pops up
    background: "",          // optional photo in place of the drawn landscape
  },
  /* "cover"   = the photo fills the rounded square (normal photos)
     "contain" = the whole image with no frame (cut-out PNGs) */
  pictureFit: "cover",

  colors: {
    panel:     "#ffffff",    // the right side
    ink:       "#2a1533",    // text and outlines
    accent:    "#cf3518",    // prices, main buttons, critical hits
    onAccent:  "#ffffff",    // text on the accent colour
    highlight: "#ffc63a",    // icon tiles, bars, the sun
  },

  /* THE SECTIONS. "night" = which night you must reach to unlock it. */
  sections: {
    build:   { name: "Build",   icon: "wrench", night: 1,  text: "Spend Dawns to earn more Dawns." },
    nights:  { name: "Nights",  icon: "moon",   night: 1,  text: "Every Dawn you earn pushes back the night. Each place you free adds 10% to everything." },
    goals:   { name: "Goals",   icon: "flag",   night: 1,  text: "Finish goals for dew. Trophies add 2% to everything." },
    play:    { name: "Play",    icon: "play",   night: 3,  text: "Mini games that pay out every few minutes." },
    garden:  { name: "Garden",  icon: "leaf",   night: 4,  text: "Grow dew. Every click on the picture waters all plants." },
    relics:  { name: "Relics",  icon: "gem",    night: 6,  text: "Find relics for bonuses that never go away. Repeats level them up." },
    trips:   { name: "Trips",   icon: "map",    night: 8,  text: "Send crews to find dew and relics. Every click hurries them along." },
    eternal: { name: "Eternal", icon: "star",   night: 11, text: "Start over for Dawn upgrades that last forever." },
  },
  buildTabs: { click: "Click", helpers: "Helpers", boosts: "Boosts", luck: "Luck", powers: "Powers" },

  /* ---------------------------------------------------------------- BUILD */

  /* CLICK: "adds" = extra per click. "growth" = price rise (1.15 = 15%). */
  click: [
    { id: "c1", name: "Dawn Tap",     icon: "hand",  cost: 25,   growth: 1.3, adds: 1,    image: "" },
    { id: "c2", name: "Dawn Grip",    icon: "glove", cost: 2500,  growth: 1.35, adds: 6,   image: "" },
    { id: "c3", name: "Dawn Strike",  icon: "bolt",  cost: 15e4, growth: 1.4, adds: 45,  image: "" },
    { id: "c4", name: "Dawn Breaker", icon: "burst", cost: 2e7,  growth: 1.4, adds: 600, image: "" },
    { id: "c5", name: "Dawn Hammer",  icon: "hammer", cost: 4e9, growth: 1.45, adds: 12e3,  image: "" },
    { id: "c6", name: "Hand of Dawn", icon: "sun",   cost: 2e12,  growth: 1.45,  adds: 4e5,  image: "" },
  ],

  /* HELPERS: "perSecond" = what each one earns.
     Every helper doubles at level 25, 50, 100, then every 100 levels. */
  helpers: [
    { id: "h1",  name: "Dawn Helper",   icon: "person",  cost: 20,   growth: 1.15, perSecond: 0.2,   image: "" },
    { id: "h2",  name: "Dawn Patrol",   icon: "people",  cost: 220,  growth: 1.15, perSecond: 1.5,     image: "" },
    { id: "h3",  name: "Dawn Workshop", icon: "hammer",  cost: 3000, growth: 1.15, perSecond: 9,    image: "" },
    { id: "h4",  name: "Dawn Factory",  icon: "factory", cost: 5e4, growth: 1.15, perSecond: 55,   image: "" },
    { id: "h5",  name: "Dawn Lab",      icon: "flask",   cost: 1e6, growth: 1.15, perSecond: 320,   image: "" },
    { id: "h6",  name: "Dawn City",     icon: "city",    cost: 2e7, growth: 1.15, perSecond: 1800,  image: "" },
    { id: "h7",  name: "Dawn Rocket",   icon: "rocket",  cost: 5e8,  growth: 1.15, perSecond: 11e3,  image: "" },
    { id: "h8",  name: "Dawn Galaxy",   icon: "planet",  cost: 15e9,  growth: 1.15, perSecond: 7e4,   image: "" },
    { id: "h9",  name: "Dawn Portal",   icon: "ring",    cost: 5e11, growth: 1.15, perSecond: 5e5,   image: "" },
    { id: "h10", name: "Second Dawn",   icon: "sun",     cost: 2e13, growth: 1.15, perSecond: 4e6,  image: "" },
  ],

  /* BOOSTS: bought once. "type": "click", "all", "helper" (with a "target" id),
     or "share" (each click also earns this part of your per-second). */
  boosts: [
    { id: "b1",  name: "Double Dawn",          icon: "hand",    cost: 1500,  type: "click",  amount: 2, image: "" },
    { id: "b2",  name: "Dawn Training",        icon: "person",  cost: 2000,  type: "helper", target: "h1", amount: 3, image: "" },
    { id: "b3",  name: "Dawn Patrol Radios",   icon: "people",  cost: 15e3, type: "helper", target: "h2", amount: 2, image: "" },
    { id: "b4",  name: "Dawn Together",        icon: "link",    cost: 1e5,  type: "share",  amount: 0.02, image: "" },
    { id: "b5",  name: "Dawn Toolbox",         icon: "hammer",  cost: 2e5,  type: "helper", target: "h3", amount: 2, image: "" },
    { id: "b6",  name: "Good Morning, Dawn",   icon: "sun",     cost: 3e6,  type: "all",    amount: 1.5, image: "" },
    { id: "b7",  name: "Dawn Assembly Line",   icon: "factory", cost: 2e6,  type: "helper", target: "h4", amount: 2, image: "" },
    { id: "b8",  name: "Triple Dawn",          icon: "hand",    cost: 5e7,  type: "click",  amount: 3, image: "" },
    { id: "b9",  name: "Dawn Discovery",       icon: "flask",   cost: 3e7,  type: "helper", target: "h5", amount: 2, image: "" },
    { id: "b10", name: "Closer to Dawn",       icon: "link",    cost: 3e9,  type: "share",  amount: 0.03, image: "" },
    { id: "b11", name: "Dawn Skyline",         icon: "city",    cost: 5e8,  type: "helper", target: "h6", amount: 2, image: "" },
    { id: "b12", name: "Age of Dawn",          icon: "sun",     cost: 1e11,  type: "all",    amount: 2, image: "" },
    { id: "b13", name: "Dawn Rocket Fuel",     icon: "rocket",  cost: 1e10,  type: "helper", target: "h7", amount: 2, image: "" },
    { id: "b14", name: "Dawn of the Universe", icon: "planet",  cost: 3e11, type: "helper", target: "h8", amount: 2, image: "" },
    { id: "b15", name: "Dawn Keys",            icon: "key",     cost: 1e13, type: "helper", target: "h9", amount: 2, image: "" },
    { id: "b16", name: "One With Dawn",        icon: "link",    cost: 8e13, type: "share",  amount: 0.05, image: "" },
    { id: "b17", name: "Third Dawn",           icon: "sun",     cost: 4e14, type: "helper", target: "h10", amount: 3, image: "" },
    { id: "b18", name: "Endless Dawn",         icon: "infinity", cost: 1e16, type: "all",   amount: 3, image: "" },
  ],

  /* LUCK: "max" = highest level. */
  luck: [
    { id: "l1", name: "Lucky Dawn",    icon: "clover", cost: 600,  growth: 2.6, max: 15, type: "critChance", adds: 0.02, image: "" },
    { id: "l2", name: "Critical Dawn", icon: "burst",  cost: 3000,  growth: 3.2, max: 15, type: "critPower",  adds: 0.5,    image: "" },
    { id: "l3", name: "Dawn Magnet",   icon: "magnet", cost: 8000, growth: 4, max: 10, type: "bonusRate",  adds: 0.2,  image: "" },
    { id: "l4", name: "Bonus Dawns",   icon: "gift",   cost: 2e4, growth: 3.4, max: 15, type: "bonusPower", adds: 0.3,  image: "" },
  ],

  /* POWERS: "type": "click", "all", "auto" (free clicks a second),
     or "hurry" (skips this many seconds for plants and trips). */
  powers: [
    { id: "p1", name: "Dawn Frenzy", icon: "bolt",  cost: 1500, type: "click", amount: 5,   seconds: 15, cooldown: 90,  image: "" },
    { id: "p2", name: "Auto Dawn",   icon: "hand",  cost: 2e4, type: "auto",  amount: 10,  seconds: 20, cooldown: 120, image: "" },
    { id: "p3", name: "Dawn Rush",   icon: "sun",   cost: 1e6,  type: "all",   amount: 3,   seconds: 30, cooldown: 240, image: "" },
    { id: "p4", name: "Skip to Dawn", icon: "clock", cost: 2e7, type: "hurry", amount: 600, seconds: 0,  cooldown: 600, image: "" },
  ],

  /* --------------------------------------------------------------- NIGHTS
     Five nights per place. The fifth is a Long Night with a time limit.
     "sky" = colour at the top and bottom at sunrise, "land" = the hills.
     After the last place they start again, tougher. */
  nights: { health: 220, growth: 1.7, bossHealth: 4, bossSeconds: 30, placeBonus: 0.1 },
  places: [
    { name: "Dawn Meadow",    sky: ["#ff9e7a", "#ffe29a"], land: "#3d7a4e" },
    { name: "Dawn Harbor",    sky: ["#f58fa8", "#ffd3a1"], land: "#2c6b8f" },
    { name: "Dawn Forest",    sky: ["#f7a65e", "#fff0a8"], land: "#24563f" },
    { name: "Dawn Desert",    sky: ["#ff8360", "#ffd27a"], land: "#b5602f" },
    { name: "Dawn Mountains", sky: ["#b39ae8", "#ffc9c2"], land: "#56548c" },
    { name: "Dawn City",      sky: ["#e87ba8", "#ffc48f"], land: "#54345f" },
    { name: "Dawn Island",    sky: ["#59c3d8", "#ffe6a0"], land: "#1f8a78" },
    { name: "Dawn Tundra",    sky: ["#9fc4f2", "#ffe0e6"], land: "#6f93b5" },
    { name: "Dawn Volcano",   sky: ["#e0533f", "#ffb35c"], land: "#4a2230" },
    { name: "Above the Dawn", sky: ["#7c7fe0", "#ffb9d9"], land: "#f4d9ee" },
  ],

  /* --------------------------------------------------------------- GARDEN
     "dew" = dew you get. "minutes" = also pays this many minutes of your
     per-second. "relics" = also finds this many relics. */
  garden: {
    startPlots: 3, maxPlots: 9, plotCost: 30, plotGrowth: 1.9,
    clickSeconds: 0.5,       // how much each click speeds up plants and trips
    seeds: [
      { id: "g1", name: "Dawn Daisy",  seconds: 30,    dew: 2,   night: 4,  color: "#ffffff" },
      { id: "g2", name: "Dawn Clover", seconds: 180,   dew: 9,   night: 7,  color: "#ff9ac1" },
      { id: "g3", name: "Dawn Glory",  seconds: 600,   dew: 18,  minutes: 1, night: 12, color: "#8f7bff" },
      { id: "g4", name: "Dawn Rose",   seconds: 1800,  dew: 60,  night: 17, color: "#e8304f" },
      { id: "g5", name: "Dawn Lily",   seconds: 7200,  dew: 150, minutes: 8, night: 22, color: "#ffb01f" },
      { id: "g6", name: "Dawn Orchid", seconds: 28800, dew: 400, relics: 2, night: 30, color: "#d64fd0" },
    ],
  },

  /* ---------------------------------------------------------------- TRIPS
     "relics" below 1 is a chance: 0.4 = 40%. */
  trips: {
    startCrews: 1, maxCrews: 5, crewCost: 60, crewGrowth: 2.4,
    crewNames: ["Dawn Scouts", "Dawn Riders", "Dawn Sailors", "Dawn Climbers", "Dawn Pilots"],
    levelBonus: 0.05,        // extra rewards for each crew level
    routes: [
      { id: "t1", name: "Dawn Errand",     seconds: 60,    dew: 5,   relics: 0.1, night: 8 },
      { id: "t2", name: "Dawn Walk",       seconds: 300,   dew: 16,  relics: 0.25, minutes: 0.5, night: 10 },
      { id: "t3", name: "Dawn Voyage",     seconds: 1200,  dew: 45,  relics: 0.5, minutes: 2, night: 15 },
      { id: "t4", name: "Dawn Climb",      seconds: 3600,  dew: 110, relics: 1, minutes: 8, night: 20 },
      { id: "t5", name: "Dawn Crossing",   seconds: 14400, dew: 340, relics: 2, minutes: 25, night: 25 },
      { id: "t6", name: "Edge of Dawn",    seconds: 28800, dew: 600, relics: 3, minutes: 45, night: 35 },
    ],
  },

  /* --------------------------------------------------------------- RELICS
     "adds" is per level. Types: all, click, helpers, light (night damage),
     critChance, critPower, combo, dew, grow, trip, bonusRate, boss. */
  relics: {
    chestCost: 25, chestAdds: 2, maxLevel: 10,
    rarities: [
      { name: "Common", chance: 0.6,  color: "#b9c7d6" },
      { name: "Rare",   chance: 0.27, color: "#7db8ff" },
      { name: "Epic",   chance: 0.1,  color: "#cf95ff" },
      { name: "Mythic", chance: 0.03, color: "#ffc63a" },
    ],
    list: [
      { id: "r1",  rarity: 0, name: "Dawn Lantern",   icon: "lantern", type: "light",      adds: 0.05 },
      { id: "r2",  rarity: 0, name: "Dawn Feather",   icon: "feather", type: "click",      adds: 0.05 },
      { id: "r3",  rarity: 0, name: "Dawn Bell",      icon: "bell",    type: "helpers",    adds: 0.05 },
      { id: "r4",  rarity: 0, name: "Dawn Cup",       icon: "cup",     type: "dew",        adds: 0.04 },
      { id: "r5",  rarity: 0, name: "Dawn Compass",   icon: "compass", type: "trip",       adds: 0.04 },
      { id: "r6",  rarity: 0, name: "Dawn Seed",      icon: "leaf",    type: "grow",       adds: 0.04 },
      { id: "r7",  rarity: 0, name: "Dawn Clover",    icon: "clover",  type: "critChance", adds: 0.005 },
      { id: "r8",  rarity: 0, name: "Dawn Magnet",    icon: "magnet",  type: "bonusRate",  adds: 0.04 },
      { id: "r9",  rarity: 1, name: "Dawn Drum",      icon: "drum",    type: "combo",      adds: 3 },
      { id: "r10", rarity: 1, name: "Dawn Gloves",    icon: "glove",   type: "click",      adds: 0.12 },
      { id: "r11", rarity: 1, name: "Dawn Whistle",   icon: "people",  type: "helpers",    adds: 0.12 },
      { id: "r12", rarity: 1, name: "Dawn Hourglass", icon: "clock",   type: "boss",       adds: 2 },
      { id: "r13", rarity: 1, name: "Dawn Torch",     icon: "lantern", type: "light",      adds: 0.12 },
      { id: "r14", rarity: 1, name: "Dawn Spring",    icon: "drop",    type: "dew",        adds: 0.08 },
      { id: "r15", rarity: 2, name: "Dawn Crown",     icon: "crown",   type: "all",        adds: 0.1 },
      { id: "r16", rarity: 2, name: "Dawn Blade",     icon: "bolt",    type: "critPower",  adds: 1 },
      { id: "r17", rarity: 2, name: "Dawn Book",      icon: "book",    type: "helpers",    adds: 0.25 },
      { id: "r18", rarity: 2, name: "Dawn Key",       icon: "key",     type: "click",      adds: 0.25 },
      { id: "r19", rarity: 3, name: "Heart of Dawn",  icon: "heart",   type: "all",        adds: 0.3 },
      { id: "r20", rarity: 3, name: "The First Dawn", icon: "sun",     type: "light",      adds: 0.5 },
    ],
  },

  /* ----------------------------------------------------------- MINI GAMES */
  play: {
    cooldown: 180, dew: 15, minutes: 2,    // best possible prize
    games: [
      { id: "spot",   name: "Dawn Spotter", icon: "sun",   text: "Hit the suns, skip the moons. 20 seconds." },
      { id: "pairs",  name: "Dawn Pairs",   icon: "cards", text: "Find all 8 pairs in as few flips as you can." },
      { id: "timing", name: "Perfect Dawn", icon: "clock", text: "Stop the sun on the line. Five tries, faster each time." },
    ],
  },

  /* ---------------------------------------------------------------- GOALS
     {n} is replaced by the number. "grows" = how much harder each time. */
  goals: [
    { stat: "clicks",   text: "Click the picture {n} times",  n: 80, grows: 0.15, section: "build" },
    { stat: "buys",     text: "Buy {n} upgrade levels",       n: 12, grows: 0.15, section: "build" },
    { stat: "crits",    text: "Land {n} critical clicks",     n: 4,  grows: 0.25, section: "build" },
    { stat: "nights",   text: "Beat {n} nights",              n: 2,  grows: 0,    section: "nights" },
    { stat: "bonuses",  text: "Catch {n} surprise bonuses",   n: 1,  grows: 0.04, section: "build" },
    { stat: "harvests", text: "Harvest {n} plants",           n: 4,  grows: 0.08, section: "garden" },
    { stat: "tripsDone", text: "Finish {n} trips",            n: 1,  grows: 0.05, section: "trips" },
    { stat: "plays",    text: "Play {n} mini games",          n: 1,  grows: 0.03, section: "play" },
  ],
  trophies: [
    { stat: "clicks",    name: "Dawn Fingers",   text: "clicks",            at: [100, 1000, 5000, 25e3, 1e5] },
    { stat: "total",     name: "Dawn Fortune",   text: "Dawns earned",      at: [1e4, 1e7, 1e10, 1e14, 1e18] },
    { stat: "nights",    name: "Night's End",    text: "nights beaten",     at: [5, 15, 30, 50, 100] },
    { stat: "crits",     name: "Critical Dawn",  text: "critical clicks",   at: [10, 100, 1000, 5000, 25e3] },
    { stat: "bestCombo", name: "Dawn Streak",    text: "best combo",        at: [25, 50, 60, 75, 100] },
    { stat: "bonuses",   name: "Dawn Chaser",    text: "bonuses caught",    at: [1, 10, 50, 150, 500] },
    { stat: "harvests",  name: "Dawn Gardener",  text: "plants harvested",  at: [5, 50, 250, 1000, 5000] },
    { stat: "tripsDone", name: "Dawn Traveler",  text: "trips finished",    at: [1, 10, 50, 200, 1000] },
    { stat: "found",     name: "Dawn Collector", text: "relics found",      at: [1, 10, 40, 100, 200] },
    { stat: "plays",     name: "Dawn Player",    text: "mini games played", at: [1, 10, 30, 100, 300] },
    { stat: "goalsDone", name: "Dawn Achiever",  text: "goals finished",    at: [3, 15, 50, 150, 500] },
    { stat: "restarts",  name: "New Dawn",       text: "times started over", at: [1, 3, 8, 20, 50] },
  ],
  trophyBonus: 0.02,

  /* ---------------------------------------------------------- ETERNAL DAWNS
     Earned by starting over: (Dawns this run / "needs") to the power of "power".
     Every one ever earned adds "eachAdds" to everything. */
  stars: {
    name: "Eternal Dawns",
    needs: 1e7,
    power: 0.35,
    eachAdds: 0.03,
    perks: [
      { id: "s1", name: "Forever Dawn",     icon: "infinity", cost: 2,  growth: 1.7, max: 20, type: "all",     adds: 1.25, image: "" },
      { id: "s2", name: "Early Dawn",       icon: "gift",     cost: 1,  growth: 2,   max: 8,  type: "start",   adds: 500,  image: "" },
      { id: "s3", name: "Dusk Till Dawn",   icon: "moon",     cost: 1,  growth: 2,   max: 5,  type: "offline", adds: 0.1,  image: "" },
      { id: "s4", name: "Dawn by Itself",   icon: "hand",     cost: 3,  growth: 2,   max: 10, type: "auto",    adds: 1,    image: "" },
      { id: "s5", name: "Dawn Gardener",    icon: "leaf",     cost: 8,  growth: 1,   max: 1,  type: "harvest", adds: 1,    image: "" },
      { id: "s6", name: "Unbroken Dawn",    icon: "drum",     cost: 3,  growth: 1.8, max: 10, type: "combo",   adds: 10,   image: "" },
      { id: "s7", name: "Light of Dawn",    icon: "lantern",  cost: 4,  growth: 1.8, max: 15, type: "light",   adds: 0.25, image: "" },
      { id: "s8", name: "Dawn Dew",         icon: "drop",     cost: 4,  growth: 1.9, max: 10, type: "dew",     adds: 0.2,  image: "" },
    ],
  },

  /* COMBO: keep clicking to build it. Each step adds "adds" to clicks. */
  combo: { max: 50, adds: 0.02, seconds: 1.6 },

  /* EARNING WHILE CLOSED: 0.5 = half speed. Plants and trips keep going. */
  offline: { rate: 0.5, maxHours: 8 },
};
