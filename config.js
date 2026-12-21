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

  /* LEADERBOARD: the address of the leaderboard server on your Pi.
     This is your Pi's Tailscale Funnel address. (If it ever says YOUR-PI,
     the Leaderboard button stays hidden.)
     "every" = how often (seconds) the game sends the player's Dawns. */
  leaderboard: { url: "https://cade-pi5.tail9d2566.ts.net", every: 60, refresh: 20 },

  /* DAWN'S FORMS, in order. The picture you click slowly fades into the next
     one as you level up. "level" = when that form is complete, "how" = the
     name of the change.
     "first" = pieces that fade in one at a time before the full picture does.
     "slide" = moves the form before it this % to the right, so the faces line up.
     "sky" = the colour behind her at the top and bottom, "land" = the hills.
     "accent" = the colour of buttons, bars and prices while she's in that form. */
  forms: [
    { name: "Normal Dawn", level: 1,  image: "images/dawn-normal.jpg",
      sky: ["#ff9e7a", "#ffe29a"], land: "#3d7a4e", accent: "#e8590c" },
    { name: "Kid Dawn",    level: 10,  image: "images/dawn-kid.jpg",    how: "Deage",
      sky: ["#59c3d8", "#ffe6a0"], land: "#1f8a78", accent: "#0b84c6" },
    { name: "Normal Dawn", level: 20, image: "images/dawn-normal.jpg", how: "Reage",
      sky: ["#f7a65e", "#fff0a8"], land: "#24563f", accent: "#d9480f" },
    { name: "Old Dawn",    level: 30, image: "images/dawn-old.jpg",    how: "Age",
      sky: ["#b39ae8", "#ffc9c2"], land: "#56548c", accent: "#7048e8" },
    { name: "Normal Dawn", level: 40, image: "images/dawn-normal.jpg", how: "Deage",
      sky: ["#f58fa8", "#ffd3a1"], land: "#2c6b8f", accent: "#c2255c" },
    { name: "Man Dawn",    level: 50, image: "images/dawn-man.jpg",    how: "Grow beard",
      sky: ["#ff8360", "#ffd27a"], land: "#b5602f", accent: "#0c8a7e" },
    { name: "Dawnsenberg", level: 60, slide: 10, image: "images/dawn-dawnsenberg.jpg", how: "Transform",
      first: ["images/dawn-glasses.webp", "images/dawn-hat.webp"],
      sky: ["#7fb0b5", "#f2d795"], land: "#7a7a35", accent: "#1c64d9" },
  ],

  /* LEVELS: every click, every Dawn earned and every Product made is 1 XP.
     "xp" = how much XP it takes to get past a level. Levels in between are
     worked out smoothly, and levels past the last one keep growing the same way.
     "rebuild" = after Temu Dawn takes over, each lost level costs this much of
     what your highest level costs (0.1 = 10%). */
  levels: {
    xp: { 1: 30, 5: 140, 10: 600, 20: 15e3, 30: 28e4, 40: 7e6, 50: 7e8, 60: 14e9, 70: 18e10, 80: 6e12, 90: 18e12, 100: 2e13, 110: 3e14, 120: 3e15, 130: 8e15, 140: 1.5e16, 150: 3e16, 160: 6e16, 170: 3.5e16, 180: 3.8e16, 190: 4.2e16, 200: 4.5e16 },
    rebuild: 0.1,
    // Dawn can't level up past "max". Beating Dawnos there shows this message.
    max: 200,
    maxMessage: "The universe is at bay for now. Rebuild your forces and get ready, because Dawn will evolve again soon!",
  },

  /* THE DAWN ARMY: a form can join as a Dawn Servant only after Dawn has moved
     on to the form after it. So the last form can't join yet; it shows up here
     by itself once you add another form after it.
     "perSecond" = what each one earns. */
  army: {
    level: 20,               // when the Army tab opens
    servants: [
      { id: "a1", form: "Kid Dawn", cost: 1500, growth: 1.08, perSecond: 20 },
      { id: "a2", form: "Old Dawn", cost: 2e7, growth: 1.08, perSecond: 1e5, distributor: true, dust: 1 },
      { id: "a3", form: "Man Dawn", cost: 3e10, growth: 1.08, perSecond: 1e8, distributor: true, dust: 4 },
      { id: "a4", form: "Dawnsenberg", cost: 2e12, growth: 1.08, perSecond: 4e9, distributor: true, dust: 15 },
      // Dawnku joins once Dawnos is beaten (Dawn has moved on to the multiverse)
      { id: "a5", form: "Dawnku", cost: 2e15, growth: 1.08, perSecond: 2.5e12, distributor: true, dust: 50 },
    ],
  },

  /* PRODUCT: made every second once Dawn becomes this form. While she is that
     form, all XP is multiplied: every "boost" Product you have adds 1 more
     (300 = x2, 600 = x3), up to "most".
     Servants marked "distributor: true" above can then be turned into
     distributors, who earn "times" as much. The first one costs "cost" times
     that servant's starting price, and each one after it costs "growth" more. */
  product: { name: "Product", form: "Dawnsenberg", perSecond: 1, boost: 300, most: 5 },
  distributors: { times: 5, cost: 3, growth: 1.08 },

  /* TEMU DAWN: shows up at this level and takes over the Product market.
     "start" = her share when she arrives, "perMinute" = how fast it grows
     while the game is open, "win" = what she gains if you lose the fight.
     (0.1 = 10%.) At 100% Dawn devolves to the form before Dawnsenberg
     and loses all of her Product, plus every servant who was a distributor. */
  temu: {
    name: "Temu Dawn", level: 100, start: 0.1, perMinute: 0.02, win: 0.2,
    image: "images/temu-dawn.webp", still: "images/temu-dawn-still.jpg", face: "images/temu-face.jpg",
  },

  /* DAWNKU: once Temu Dawn is beaten, Evolve turns Dawn into Dawnku. Every
     10 levels after that she powers up: a new aura surrounds her and her hair
     changes color to match. "aura" is the animation behind her picture,
     "sparks" the lightning in front of it.
     After evolving, Product becomes David Dust, the army becomes the Dawn Force,
     and distributors become collectors. Each collector makes David Dust every
     second: the servant's "dust" number above, so better Dawns make more.
     David Dust multiplies XP: +1 for every "boost" David Dust, up to "most". */
  dawnku: {
    name: "Dawnku", image: "images/dawnku.jpg", sky: ["#2f9e2c", "#c4eb8a"], land: "#b98a6a", accent: "#40c057",   // once she's Dawnku the game goes dark, and each aura's colour becomes the accent
    auras: [
      { level: 110, name: "Super Dawn",     image: "images/dawnku.jpg",        aura: "images/aura-yellow.webp", color: "#ffd23a", boost: 2, price: 1 },
      { level: 120, name: "Super Dawn 2",   image: "images/dawnku.jpg",        aura: "images/aura-yellow.webp", sparks: "images/sparks-blue.webp", color: "#7fd8ff", boost: 3, price: 2 },
      { level: 130, name: "Super Dawn 3",   image: "images/dawnku.jpg",        aura: "images/aura-yellow.webp", sparks: "images/sparks-yellow.webp", color: "#fff36b", boost: 4, price: 3 },
      { level: 140, name: "Dawn God",       image: "images/dawnku-red.jpg",    aura: "images/aura-pink.webp",   color: "#ff4f7a", boost: 6, price: 5 },
      { level: 150, name: "Super Dawn God", image: "images/dawnku-blue.jpg",   aura: "images/aura-blue.webp",   color: "#3ad1ff", boost: 8, price: 7 },
      { level: 160, name: "Ultra Dawn",     image: "images/dawnku-galaxy.jpg", aura: "images/aura-galaxy.webp", color: "#9b6bff", boost: 12, price: 11 },
    ],
    dust: { name: "David Dust", boost: 1000, most: 10 },
    /* AURA FARM: each aura opens in the farm once Dawn moves past it (Ultra Dawn
       at the max level). Put one kind of Dawn from the Dawn Force in an aura and
       every Dawn of that kind earns "boost" times as much (Dawns and David Dust)
       for "seconds". Then the aura regenerates for "rest" seconds.
       Price = that Dawn's earnings per second x "cost" x the aura's "price". */
    farm: { name: "Aura Farm", cost: 60000, seconds: 120, rest: 60 },
    armyName: "Dawn Force", distributor: "collector",
  },

  /* UPGRADES. "growth" = how much the price rises each time (1.15 = 15%). */
  /* DAWNOS: at level "start" (as Dawnku) Dawnos begins collecting the five
     David Stones, one at a time, and has them all at "level". Then she snaps
     the David Gauntlet unless Dawn fights her off. Losing costs half of
     everything (Dawns, David Dust, upgrades, Dawn Force, David Balls) and sends
     Dawn back to level "back".
     The fight: she flies around throwing attacks. Click her to take away her
     "health"; each attack that touches your cursor costs you "hit" of your
     "playerHealth" and kills "kill" of every kind of Dawn in the Dawn Force.
     Help for the player: green orbs heal "heal" of the health you've lost (0.2 = 20%), and every "charge" hits
     on Dawnos fill the Galaxy Blast, which does "blast" damage and clears her attacks.
     "empty" is her picture with empty stone sockets; each stone's "socket" is
     where it sits in the gauntlet (x, y, width, height in % of the picture). */
  dawnos: {
    name: "Dawnos", image: "images/dawnos.jpg", face: "images/dawnos-face.jpg",
    start: 162, level: 200, back: 100, empty: "images/dawnos-empty.jpg",
    // at "warnAt" (Ultra Dawn, after her power-up) this warning comes first
    warnAt: 160, warning: "Danger can be sensed, keep powering up to prepare for what lies ahead! It might be a good idea to stockpile your David Dust...",
    // In the game your health is your Dawns and each click hits for your Dawns per click.
    // health and hit are set for a typical player at level 200 (about 10Qa Dawns, 1.7T per click):
    // her 250T health is about 145 clicks, and her 1Qa hits take about 10 to wipe out their health.
    // playerHealth and damage are only used when there's no game (the boss-fight page). blast: clicks' worth of damage.
    fight: { health: 2.5e14, playerHealth: 1.06e16, damage: 1.74e12, hit: 1e15, kill: 0.05, heal: 0.2, blast: 15, charge: 20 },
    gauntlet: "David Gauntlet",
    // the gauntlet on its own (cut out of "empty"), for the snap: "crop" is where it sits in "empty", in pixels of that picture
    gauntletImage: "images/gauntlet.png", crop: { x: 0, y: 420, w: 490, h: 480, of: 900 },
    stones: [
      { name: "Heaven Stone", color: "#ff4fb8", socket: [12.9, 66.6, 6.9, 7.8] },
      { name: "Monika Stone", color: "#3aa8ff", socket: [25.1, 65.6, 6.5, 7.3] },
      { name: "Danny Stone",  color: "#ff3b30", socket: [38.0, 65.4, 6.0, 7.1] },
      { name: "Joey Stone",   color: "#ff9500", socket: [47.9, 66.3, 4.7, 6.5] },
      { name: "Chloe Stone",  color: "#ffd60a", socket: [34.8, 81.7, 10.2, 12.5] },
    ],
  },

  /* DAVID BALLS (optional): find all 7 between levels 160 and 200 to summon
     David, who grants one wish before the Dawnos fight. Dawn fights Dawnos at
     200 either way.
     Searching: send collectors out. Each collector adds its "dust" number of
     search power (see the servants above), and a ball is found after "search"
     power-seconds. Collectors that are out don't earn anything.
     Building: costs "build" David Dust (x "buildGrowth" for each one built) and
     takes "buildTime" seconds, and while it's being built the David Dust XP
     boost is switched off. */
  // after Dawnos, each search trip is chance-based: the party comes back with a ball (never sooner than tripMin seconds),
  // or empty-handed after tripMax seconds. Bigger, stronger parties tend to find one sooner.
  // tripLuck: the best chance any trip has of finding a ball
  balls: { tripMin: 60, tripMax: 3600, tripLuck: 0.85, name: "David Balls", count: 7, search: 450000, build: 1e6, buildGrowth: 1.5, buildTime: 600 },
  david: { name: "David", image: "images/david.png" },   // cut out, see-through background
  wishes: [
    { id: "time",   name: "Slow Dawnos down",       text: "Dawnos moves and attacks slower." },
    { id: "shield", name: "Shield the Dawn Force",  text: "Her attacks can't hurt your Dawn Force." },
    { id: "again",  name: "A second chance",        text: "Get one rematch if you lose." },
  ],

  tabs: { click: "Click", helpers: "Helpers", boosts: "Boosts", army: "Army", farm: "Aura Farm", balls: "David Balls", store: "Store" },

  /* CPS DAWN: pops up somewhere on the clicker screen every so often ("every": between this many seconds)
     and leaves after "stay" seconds. Click her for a random boost that lasts "seconds". */
  lucky: {
    name: "CPS Dawn", image: "images/cps-dawn.png", every: [120, 300], stay: 13, seconds: 30,
    boosts: [
      { id: "click", text: "Dawns per click", times: 7 },
      { id: "sec",   text: "Dawns per second", times: 7 },
      { id: "xp",    text: "XP", times: 5 },
    ],
  },

  /* STORE (after beating Dawnos): the items and prices are in cosmetics.js.
     The Shop sells for Dawns; the David Store sells its own animated items for David Dust. */
  store: { name: "Store", shop: "Shop", david: "David Store" },

  /* ACCOUNT LEVEL: never goes down. Every bit of XP counts toward it too, but each account level needs
     base × level^power XP (a curve of its own), so it climbs at its own pace. It's what the leaderboard shows. */
  account: { name: "Account Level", base: 1000, power: 8,
    // every "party" account levels, the Great Dawn Parade happens, with one of these jokes ({n} is the level).
    // After the last joke they repeat from the start.
    party: 1000,
    jokes: [
      "{n} account levels?! Dawn has been clicked so much she's legally a button now.",
      "{n} levels. Dawn has filed a formal complaint about your finger.",
      "{n}. Scientists would like to study your clicking hand.",
      "{n} levels. Dawn would like to know if you've been outside lately.",
      "{n}. At this point, Dawn is clicking YOU.",
      "{n} levels! Dawn's mouse has asked for a raise.",
    ] },

  /* THE MULTIVERSE: after beating Dawnos. Dawn starts out as Dawnbob, there's no level cap,
     and the David Balls can be found again and again; each wish is a timed boost ("times" for "minutes"). */
  multiverse: {
    cap: 210,   // the progression level stops here for now (the account level keeps going)
    name: "Dawnbob", image: "images/dawnbob.jpg", accent: "#f2cf1d", sky: ["#2f8fd6", "#7fd0f2"], land: "#3aa35a",
    title: "Dawnos is defeated!",
    message: "It appears, though, that you were supposed to lose. Because of this, the multiverse has begun colliding - discover and collect Dawns from different universes! You may also continue collecting and crafting the David balls to summon David and wish for boosts.",
    boons: [
      { id: "click", name: "Mighty clicks", text: "Dawns per click x5 for 10 minutes.", times: 5, minutes: 10 },
      { id: "sec",   name: "Dawn rush",     text: "Dawns per second x5 for 10 minutes.", times: 5, minutes: 10 },
      { id: "xp",    name: "Fast levels",   text: "XP x5 for 10 minutes.", times: 5, minutes: 10 },
    ],
  },

  /* CLICK: "adds" = extra Dawns per click. */
  click: [
    { id: "c1", name: "Dawn Tap",     icon: "hand",  cost: 15,   growth: 1.28, adds: 1,    image: "" },
    { id: "c2", name: "Dawn Grip",    icon: "glove", cost: 500,  growth: 1.28, adds: 6,   image: "" },
    { id: "c3", name: "Dawn Spark",   icon: "bolt",  cost: 12e3, growth: 1.28, adds: 45,  image: "" },
    { id: "c4", name: "Daybreak Dawn", icon: "burst", cost: 3e5,  growth: 1.28, adds: 600, image: "" },
    { id: "c5", name: "Dawn Level-Up", icon: "star", cost: 1e7, growth: 1.28, adds: 12e3,  image: "" },
    { id: "c6", name: "Hand of Dawn", icon: "sun",   cost: 6e8,  growth: 1.28,  adds: 4e5,  image: "" },
  ],

  /* HELPERS: "perSecond" = what each one earns. */
  helpers: [
    { id: "h1",  name: "Dawn Helper",   icon: "person",  cost: 15,   growth: 1.13, perSecond: 0.2,   image: "" },
    { id: "h2",  name: "Dawn Patrol",   icon: "people",  cost: 100,  growth: 1.13, perSecond: 1.5,     image: "" },
    { id: "h3",  name: "Dawn Workshop", icon: "hammer",  cost: 750, growth: 1.13, perSecond: 9,    image: "" },
    { id: "h4",  name: "Dawn Factory",  icon: "factory", cost: 6000, growth: 1.13, perSecond: 55,   image: "" },
    { id: "h5",  name: "Dawn Lab",      icon: "flask",   cost: 5e4, growth: 1.13, perSecond: 320,   image: "" },
    { id: "h6",  name: "Dawn City",     icon: "city",    cost: 4e5, growth: 1.13, perSecond: 1800,  image: "" },
    { id: "h7",  name: "Dawn Rocket",   icon: "rocket",  cost: 4e6,  growth: 1.13, perSecond: 11e3,  image: "" },
    { id: "h8",  name: "Dawn Galaxy",   icon: "planet",  cost: 4e7,  growth: 1.13, perSecond: 7e4,   image: "" },
    { id: "h9",  name: "Dawn Portal",   icon: "ring",    cost: 45e7, growth: 1.13, perSecond: 5e5,   image: "" },
    { id: "h10", name: "Second Dawn",   icon: "sun",     cost: 6e9, growth: 1.13, perSecond: 4e6,  image: "" },
  ],

  /* BOOSTS: bought once. "type": "click", "all", "helper" (with a "target" id),
     or "share" (each click also earns this part of your per-second). */
  boosts: [
    { id: "b1",  name: "Double Dawn",          icon: "hand",    cost: 500,  type: "click",  amount: 2, image: "" },
    { id: "b2",  name: "Dawn Training",        icon: "person",  cost: 600,  type: "helper", target: "h1", amount: 3, image: "" },
    { id: "b3",  name: "Dawn Patrol Radios",   icon: "people",  cost: 2500, type: "helper", target: "h2", amount: 2, image: "" },
    { id: "b4",  name: "Dawn Together",        icon: "link",    cost: 1e4,  type: "share",  amount: 0.02, image: "" },
    { id: "b5",  name: "Dawn Toolbox",         icon: "hammer",  cost: 15e3,  type: "helper", target: "h3", amount: 2, image: "" },
    { id: "b6",  name: "Good Morning, Dawn",   icon: "sun",     cost: 12e4,  type: "all",    amount: 1.5, image: "" },
    { id: "b7",  name: "Dawn Assembly Line",   icon: "factory", cost: 1e5,  type: "helper", target: "h4", amount: 2, image: "" },
    { id: "b8",  name: "Triple Dawn",          icon: "hand",    cost: 1e6,  type: "click",  amount: 3, image: "" },
    { id: "b9",  name: "Dawn Discovery",       icon: "flask",   cost: 6e5,  type: "helper", target: "h5", amount: 2, image: "" },
    { id: "b10", name: "Closer to Dawn",       icon: "link",    cost: 15e6,  type: "share",  amount: 0.03, image: "" },
    { id: "b11", name: "Dawn Skyline",         icon: "city",    cost: 6e6,  type: "helper", target: "h6", amount: 2, image: "" },
    { id: "b12", name: "Age of Dawn",          icon: "sun",     cost: 15e7,  type: "all",    amount: 2, image: "" },
    { id: "b13", name: "Dawn Rocket Fuel",     icon: "rocket",  cost: 6e7,  type: "helper", target: "h7", amount: 2, image: "" },
    { id: "b14", name: "Dawn of the Universe", icon: "planet",  cost: 6e8, type: "helper", target: "h8", amount: 2, image: "" },
    { id: "b15", name: "Dawn Keys",            icon: "key",     cost: 6e9, type: "helper", target: "h9", amount: 2, image: "" },
    { id: "b16", name: "One With Dawn",        icon: "link",    cost: 3e10, type: "share",  amount: 0.05, image: "" },
    { id: "b17", name: "Third Dawn",           icon: "sun",     cost: 1e11, type: "helper", target: "h10", amount: 3, image: "" },
    { id: "b18", name: "Endless Dawn",         icon: "infinity", cost: 6e11, type: "all",   amount: 3, image: "" },
  ],
};
