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
    { name: "Dawn", level: 1,  image: "images/dawn-normal.jpg",
      sky: ["#ff9e7a", "#ffe29a"], land: "#3d7a4e", accent: "#e8590c" },
    { name: "Kid Dawn",    level: 10,  image: "images/dawn-kid.jpg",    how: "Deage",
      sky: ["#59c3d8", "#ffe6a0"], land: "#1f8a78", accent: "#0b84c6" },
    { name: "Dawn", level: 20, image: "images/dawn-normal.jpg", how: "Reage",
      sky: ["#f7a65e", "#fff0a8"], land: "#24563f", accent: "#d9480f" },
    { name: "Old Dawn",    level: 30, image: "images/dawn-old.jpg",    how: "Age",
      sky: ["#b39ae8", "#ffc9c2"], land: "#56548c", accent: "#7048e8" },
    { name: "Dawn", level: 40, image: "images/dawn-normal.jpg", how: "Deage",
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
    // one time, anyone above "cutTo" goes back to cutTo plus the last three digits of their level
    // (32,292 becomes 10,292), then they keep leveling up as normal
    cutTo: 10000,
    // one time, no exceptions: anyone above pushAbove goes down to pushTo plus the last three digits of their level
    // (19,232 becomes 3,232). Not a cap: they keep levelling after.
    pushAbove: 4000,
    pushTo: 3000,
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
      { id: "a0", form: "Dawn", after: "Man Dawn", cost: 4e11, growth: 1.08, perSecond: 8e8 },   // (joins once Dawn moves on from Man Dawn, when she becomes Dawnsenberg)
      { id: "a4", form: "Dawnsenberg", cost: 2e12, growth: 1.08, perSecond: 4e9, distributor: true, dust: 15 },
      // Dawnku joins once Dawnos is beaten (Dawn has moved on to the multiverse)
      { id: "a5", form: "Dawnku", cost: 2e15, growth: 1.08, perSecond: 2.5e12, distributor: true, dust: 50 },
      // The Dawnverse (after Dawnos): each one joins once Dawn moves on from that stage
      // the Dawns between Dawnos and the Dawnverse (they join once Dawn moves on from them)
      { id: "a13", form: "Dewghie",        cost: 4e15,   growth: 1.09, perSecond: 5e12,   distributor: true, dust: 60 },
      { id: "a14", form: "Dawn's Milk",     cost: 8e15,   growth: 1.09, perSecond: 8e12,   distributor: true, dust: 70 },
      { id: "a15", form: "Dawnchi",        cost: 1.5e16, growth: 1.09, perSecond: 1.2e13, distributor: true, dust: 80 },
      { id: "a16", form: "Dawniko",        cost: 2.5e16, growth: 1.09, perSecond: 1.6e13, distributor: true, dust: 90 },
      { id: "a17", form: "Dawnlight",      cost: 4e16,   growth: 1.09, perSecond: 2.1e13, distributor: true, dust: 100 },
      { id: "a18", form: "Donny Butcher", cost: 5e16,   growth: 1.09, perSecond: 2.6e13, distributor: true, dust: 110 },
      { id: "a6",  form: "The Deawn",   cost: 6e16, growth: 1.09, perSecond: 3e13, distributor: true, dust: 120 },
      { id: "a7",  form: "Queen Mawn",  cost: 2e18, growth: 1.09, perSecond: 4e14, distributor: true, dust: 300 },
      { id: "a8",  form: "Sister Dawn", cost: 6e19, growth: 1.09, perSecond: 5e15, distributor: true, dust: 750 },
      { id: "a9",  form: "Dawn Train",  cost: 2e21, growth: 1.09, perSecond: 6e16, distributor: true, dust: 1800 },
      { id: "a10", form: "Dawnfront",   cost: 6e22, growth: 1.09, perSecond: 8e17, distributor: true, dust: 4500 },
      { id: "a11", form: "Dawn Noir",   cost: 2e24, growth: 1.09, perSecond: 1e19, distributor: true, dust: 11000 },
      { id: "a12", form: "Dawnlander",  cost: 6e25, growth: 1.09, perSecond: 1.3e20, distributor: true, dust: 27000 },
      // THE DAWNHOGS (Verse 2, Stage 2): each joins once you reach her phase ("v2" = that Verse 2 phase). Send them to the
      // Resistance Force (in the Power Chamber) instead of the mine: each one there slows Dr. Egg Dawn down by "resist".
      { id: "a19", form: "Dawnic",      v2: 11, cost: 2e33,   growth: 1.09, perSecond: 5e27,   distributor: false, resist: 1 },
      { id: "a20", form: "Dawnkles",    v2: 12, cost: 1e34,   growth: 1.09, perSecond: 6.5e28, distributor: false, resist: 2 },
      { id: "a21", form: "Tawn",        v2: 13, cost: 5e34,   growth: 1.09, perSecond: 8.5e29, distributor: false, resist: 4 },
      { id: "a22", form: "Dawnmy Rose", v2: 14, cost: 2.5e35, growth: 1.09, perSecond: 1.1e31, distributor: false, resist: 8 },
      { id: "a23", form: "Shadawn",     v2: 15, cost: 1.25e36, growth: 1.09, perSecond: 1.4e32, distributor: false, resist: 16 },
      // THE ADAWNGERS (Verse 2, Stage 3): each joins once you reach her phase, like the Dawnhogs
      { id: "a24", form: "Dawn Rogers", v2: 16, cost: 6e36, growth: 1.09, perSecond: 1.5e33, distributor: false },
      { id: "a25", form: "Carol Dawnverse", v2: 17, cost: 2.7e37, growth: 1.09, perSecond: 1.05e34, distributor: false },
      { id: "a26", form: "Natasha Romadawn", v2: 18, cost: 1.21e38, growth: 1.09, perSecond: 7.35e34, distributor: false },
      { id: "a27", form: "Clint Dawnton", v2: 19, cost: 5.47e38, growth: 1.09, perSecond: 5.14e35, distributor: false },
      { id: "a28", form: "Bruce Dawner", v2: 20, cost: 2.46e39, growth: 1.09, perSecond: 3.6e36, distributor: false },
      { id: "a29", form: "Dowr Dawnson", v2: 21, cost: 1.11e40, growth: 1.09, perSecond: 2.52e37, distributor: false },
      { id: "a30", form: "Dony Stawn", v2: 22, cost: 4.98e40, growth: 1.09, perSecond: 1.76e38, distributor: false },
      // DOOMSDAWN (Verse 2, Stage 4): each joins once Dawn moves on from her phase ("v2" = the phase after hers)
      { id: "a31", form: "Spider-Dawn",    v2: 24, cost: 2.24e41, growth: 1.09, perSecond: 1.23e39, distributor: false },
      { id: "a32", form: "Dawnverine",     v2: 25, cost: 1.01e42, growth: 1.09, perSecond: 8.62e39, distributor: false },
      { id: "a33", form: "Dawnclops",      v2: 26, cost: 4.54e42, growth: 1.09, perSecond: 6.04e40, distributor: false },
      { id: "a34", form: "Professor Dawn", v2: 27, cost: 2.04e43, growth: 1.09, perSecond: 4.23e41, distributor: false },
      { id: "a35", form: "Dawri",          v2: 28, cost: 9.19e43, growth: 1.09, perSecond: 2.96e42, distributor: false },
      { id: "a36", form: "Dawnmor",        v2: 29, cost: 4.14e44, growth: 1.09, perSecond: 2.07e43, distributor: false },
      { id: "a37", form: "Dawn-Chi",       v2: 30, cost: 1.86e45, growth: 1.09, perSecond: 1.45e44, distributor: false },
      { id: "a38", form: "Deed Richawn",   v2: 31, cost: 8.38e45, growth: 1.09, perSecond: 1.01e45, distributor: false },
      { id: "a39", form: "Dawnbius",       v2: 32, cost: 3.77e46, growth: 1.09, perSecond: 7.1e45,  distributor: false },
      { id: "a40", form: "Dawnki",         v2: 33, cost: 1.7e47,  growth: 1.09, perSecond: 4.97e46, distributor: false },   // (once Dawn moves on from Dawnki)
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

  tabs: { click: "Click", helpers: "Helpers", boosts: "Boosts", army: "Army", farm: "Aura Farm", balls: "David Balls", mine: "Mine", scour: "Scour", store: "Store" },
  // after Dawnos these tabs take the place of Boosts and David Balls
  dawnverseTabs: { balls: "Compound D" },
  verse2Tabs: { balls: "Power Chamber", mine: "Dawn Mine" },   // (Boosts goes away: each Dawn's level and ability are in the Dawn Force)

  /* CPS DAWN: pops up somewhere on the clicker screen every so often ("every": between this many seconds)
     and leaves after "stay" seconds. Click her for a random boost that lasts "seconds". */
  lucky: {
    name: "CPS Dawn", image: "images/cps-dawn.png", every: [120, 300], stay: 13, seconds: 30, secondsMin: 20, secondsMax: 120,   // (each boost runs its own random time, 20 seconds to 2 minutes)
    phaseBoost: 0.05,   // (her boosts are this much stronger for every step of progress you've made, in every verse, so she always keeps up)
    /* HER BOOSTS: one at random from the ones that fit where you are ("need": after Dawnos = verse, making David Dust = dust,
       Verse 2's Dawn Mine = mine, Doomsdawn = doom). She gets stronger as you go further, up to "max" (stacks of one kind add up,
       to 1.5x "max" at most), so she's always worth catching and never game-breaking. */
    boosts: [
      { id: "click",   text: "Dawns per click", times: 7, max: 30 },
      { id: "sec",     text: "Dawns per second", times: 7, max: 30 },
      { id: "xp",      text: "XP", times: 5, max: 20 },
      { id: "force",   text: "Dawn Force earnings", times: 3, max: 8, need: "verse" },
      { id: "cd",      text: "Compound D", times: 3, max: 8, need: "verse" },
      { id: "dust",    text: "David Dust", times: 3, max: 8, need: "dust" },
      { id: "prog",    text: "Phase progress", times: 1.5, max: 2.5, need: "verse" },
      { id: "ores",    text: "Digging speed", times: 1.5, max: 2.5, need: "mine" },
      { id: "protect", text: "Protector strength", times: 1.3, max: 1.8, need: "doom" },
    ],
  },

  /* THE MULTIVERSE: after beating Dawnos. Dawn starts out as Dawnbob, there's no level cap,
     and the David Balls can be found again and again; each wish is a timed boost ("times" for "minutes"). */
  multiverse: {
    name: "Dawnbob", image: "images/dawnbob.jpg", accent: "#f2cf1d", sky: ["#2f8fd6", "#7fd0f2"], land: "#3aa35a",
    title: "Dawnos is defeated!",
    message: "It appears, though, that you were supposed to lose. Because of this, the multiverse has begun colliding - discover and collect Dawns from different universes! You may also continue collecting and crafting the David balls to summon David and wish for boosts.",
    boons: [
      { id: "click", name: "Mighty clicks", text: "Dawns per click x5 for 10 minutes.", times: 5, minutes: 10 },
      { id: "sec",   name: "Dawn rush",     text: "Dawns per second x5 for 10 minutes.", times: 5, minutes: 10 },
      { id: "xp",    name: "Fast levels",   text: "XP x5 for 10 minutes.", times: 5, minutes: 10 },
    ],
  },
  /* THE DAWNVERSE: after Dawnos. Dawn's stage no longer follows her level: Stage Up costs Dawns and
     Compound D (each stage costs "growth" times more). The Dawn she leaves can join the Dawn Force
     (and so the Aura Farm). The pictures and colours of each stage are below. */
  // the countdown to the live event (4pm EST on December 28th), shown on the top bar and in the Compound D tab.
  // When it ends, the Into the Dawnverse event plays (event.js); anyone who opens the game afterwards sees its final screen.
  // Set over: true when the next Dawnverse comes out, so the game plays normally again.
  event: { at: "2026-12-28T21:00:00Z", name: "Into the Dawnverse", over: false },
  dawnverse: {
    name: "The Dawnverse",
    title: "The Dawnverse takes over!",
    message: "With Dawnos gone, the Dawnverse has taken over. Dawn's phase no longer follows her level: Phase Up with Dawns and Compound D, the blue serum your collectors now search for. Level up every Dawn you've collected in My Dawns, and fill the syringe in the Compound D tab...",
    stageUp: { dawns: 1e19, dawnsGrowth: 6.3, cd: 4e7, cdGrowth: 3.45 },   // (steeper since the AR Poker update added more upgrades)
    stages: [
      { name: "Dewghie",        image: "images/dewghie.jpg",        accent: "#c98a4a", sky: ["#1a120a", "#6b4a2a"], land: "#2a1c10" },
      { name: "Dawn's Milk",     image: "images/dawns-milk.jpg",     accent: "#d4af37", sky: ["#120d08", "#5a3e1e"], land: "#1e1509" },
      { name: "Dawnchi",        image: "images/dawnchi.jpg",        accent: "#8a9a5b", sky: ["#0e120a", "#4a5530"], land: "#1a2010" },
      { name: "Dawniko",        image: "images/dawniko.jpg",        accent: "#b3473f", sky: ["#14090a", "#5e2422"], land: "#220e0e" },
      { name: "Dawnlight",      image: "images/dawnlight.jpg",      accent: "#f2d06b", sky: ["#1a1a2e", "#c9a84a"], land: "#2a2440" },
      { name: "Donny Butcher", image: "images/donnie-butcher.jpg", accent: "#a33a2a", sky: ["#0d0a08", "#4a2418"], land: "#1a100c" },
      { name: "The Deawn",   image: "images/the-deawn.jpg",   accent: "#1fb59c", sky: ["#0b4f5c", "#3fb8a8"], land: "#0f3d3a" },
      { name: "Queen Mawn",  image: "images/queen-mawn.jpg",  accent: "#c9773a", sky: ["#3a1a10", "#b0562a"], land: "#4a2a18" },
      { name: "Sister Dawn", image: "images/sister-dawn.jpg", accent: "#d9a520", sky: ["#2a1d08", "#a8781c"], land: "#3b2a10" },
      { name: "Dawn Train",  image: "images/dawn-train.jpg",  accent: "#3a7bff", sky: ["#0a1a4a", "#2f6bff"], land: "#0d2266" },
      { name: "Dawnfront",   image: "images/dawnfront.jpg",   accent: "#d33a3a", sky: ["#1a0a12", "#7a1f2c"], land: "#2a0d14" },
      { name: "Dawn Noir",   image: "images/dawn-noir.jpg",   accent: "#9aa3b2", sky: ["#050608", "#2a2e36"], land: "#0b0c10" },
      { name: "Dawnlander",  image: "images/dawnlander.jpg",  accent: "#e0b23c", sky: ["#0d1b3d", "#7a1f2c"], land: "#1a2340" },
    ],
    // THE DAWNLANDER FIGHT (dawnlander.js): before Dawn can move on from stage "at" (Donny Butcher), she has to beat Dawnlander in a quick mini fight.
    // Click the stars on her picture to hit her ("hp" hits at 1 damage each) and dodge her eye lasers, within "time" seconds.
    // The Dawn you're clicking as decides your hearts ("hearts" + 1 for every "levelsPerHeart" of her levels, up to "mostHearts")
    // and how hard each star hits (1 + "dmgPerLevel" for each of her levels).
    // LOSING (or leaving the page mid-fight): you lose "loseCd" of your Compound D and "loseDawns" of your Dawns,
    // and she rests for "cooldown" seconds before you can fight her again.
    gate: { at: 5, name: "Dawnlander", image: "images/dawnlander.jpg", hp: 30, time: 30, hearts: 2, levelsPerHeart: 4, mostHearts: 8, dmgPerLevel: 0.08,
      loseCd: 0.2, loseDawns: 0.1, cooldown: 180 },
    // How much the Dawn Force earns after Dawnos (1 = full). Lower, so clicks, helpers and My Dawns matter too.
    forceTimes: 0.35,
  },

  /* COMPOUND D (after Dawnos): the blue serum. Collectors search for it instead of making David Dust
     (they still bring back "dustShare" of it as David Dust, which is only for the Store now).
     It multiplies XP (+1 for every "boost", up to "most") and makes CPS Dawn show up more often.
     THE SYRINGE fills as collectors bring it in ("need" to fill, "stageBonus" faster for every stage).
     Once it's full, inject a Dawnverse Dawn: it costs "inject" Compound D, "injectGrowth" times more for each later stage. */
  compound: {
    name: "Compound D", boost: 3e6, most: 12, dustShare: 0.25,
    syringe: 4e7, stageBonus: 0.17, inject: 1.5e7, injectGrowth: 1.6,
    // THE SYRINGE'S SPEED LIMIT: it never fills faster than this. Right after Dawnos it takes at least "slowStart" seconds,
    // and that shortens with every stage down to "slowEnd" seconds at the last stage. Sister Dawn's syringe ability
    // can cut up to "abilityCut" off that (a third: 15 minutes → 10 at the end).
    slowStart: 18000, slowEnd: 900, abilityCut: 1 / 3,
    // MORE INJECTIONS (after Soldier Dawn is beaten): the syringe fills up again, more slowly each time, and you can inject
    // another Dawnverse Dawn. Soldier Dawn MIGHT get mad and come for you: "madStart" chance for the second Dawn, "madStep" more
    // for every Dawn after that (never above "madMost"). Win the fight to finish the injection; lose it and the injection is lost
    // (the Compound D it took is gone), so refill and try again.
    // A boosted Dawn: her ability is "boosted" times stronger (in Dawn Levels), her kind in the Dawn Force earns "force" times as much
    // (Dawns and the Compound D its collectors find), and she earns "xp" times the Dawn Level XP.
    again: { fill: 5400, fillGrowth: 1.3, cost: 5e13, costGrowth: 1.5, madStart: 0.15, madStep: 0.12, madMost: 0.85, force: 2, xp: 1.5,
      refill: "The syringe is full again!", refillText: "Your collectors filled the syringe with Compound D. Inject another Dawn from the Compound D tab to boost her too. Soldier Dawn might not like it.",
      // shown once: after beating Soldier Dawn, or the first time a player who already beat her loads this update
      told: "Compound D Has Changed",
      toldText: "Compound D now works a little differently since you've beaten Soldier Dawn. Go to the Compound D tab to see how it works now.",
      mad: "Soldier Dawn is pissed off again!",
      madText: "She saw you inject another Dawn and she's coming for you. Beat her to finish the injection. If you lose, the injection is lost." },
    angry: "Soldier Dawn is pissed off!",
    angryText: "The syringe is full of Compound D. Inject one of your Dawnverse Dawns from the Compound D tab when you're ready to face her. Later phases take more Compound D.",
    early: "There are still stronger Dawns to be found!",
    earlyText: "You haven't reached Dawnlander yet. You can inject now, but any Dawn you reach after this can't be injected after the Soldier Dawn fight.",
  },
  /* SOLDIER DAWN'S FIGHT (after the injection): it plays like the Dawnos battle (soldier.js has the details).
     It all depends on the level of the Dawn you inject, so leveling her up pays off (a low-level Dawn barely stands a chance):
     - your health = "playerHp" + "hpPerLevel" for each of her levels
     - each click hits Soldier Dawn (who has "hp" health) for "hit" x (1 + "hitPerLevel" for each of her levels) x (1 + "stageBonus" per stage of that Dawn)
     Your Dawn follows your cursor; click Soldier Dawn to hit her. Clicks charge the Compound Surge ("charge" clicks; it hits for "surge" clicks).
     Her attacks cost you "shot", "punch", "laser" or "junk" health. Blocking a fist hits her for "block" clicks; blue orbs heal "heal" of the health you've lost.
     Win: the whole game earns "winTimes" more (1 = no bonus), and Compound D becomes a boost to CPS Dawn (how often she shows, and how strong).
     Lose (or give up, or leave the page mid-fight): you lose all your Compound D and half your collectors, and have to refill the syringe and fight again. */
  soldier: {
    name: "Soldier Dawn", image: "images/soldier-dawn.jpg",
    hp: 2400, playerHp: 50, hpPerLevel: 10, hit: 2, hitPerLevel: 0.15, stageBonus: 0.075,
    shot: 9, punch: 16, laser: 24, junk: 12, block: 6,
    charge: 40, surge: 60, heal: 0.3,
    winTimes: 1, luckyEvery: 6, luckyPower: 10,
    phases: ["Soldier", "Overheat", "Meltdown"],
    // the first win: a reward of "winDust" David Dust. Two alerts follow it: the win and its rewards, then where Compound D stands now.
    winDust: 1e8,
    winTitle: "You beat Soldier Dawn!",
    winText: "Congratulations, you beat Soldier Dawn! Here's what you get:",
    // each reward: its words, and the picture beside it ("badge" = the Soldier Down badge, "dust" = David Dust, "cps" = CPS Dawn, "dawn" = the injected Dawn)
    winRewards: [
      { text: "The Dawn you injected is boosted by Compound D forever", icon: "dawn" },
      { text: "The Soldier Down badge on your leaderboard profile", icon: "badge" },
      { text: "100M David Dust", icon: "dust" },
      { text: "Compound D makes CPS Dawn show up more often and hit harder", icon: "cps" },
    ],
    nextTitle: "Compound D Has Changed",
    nextText: "Compound D now works a little differently since you've beaten Soldier Dawn. Go to the Compound D tab to see how it works now.",
    loseTitle: "Soldier Dawn won",
    loseText: "You lost all your Compound D and half of your collectors. Refill the syringe and inject a Dawn to fight her again.",
  },

  /* VERSE 1'S FINISH LINE (after Soldier Dawn): reach all three goals to Verse-Up to Verse 2.
     Verse 1 has no level cap. "cap" is only used for old games: players who were above it before an earlier update keep
     their level. Profiles show the level each finished verse ended at.
     A VERSE-UP: level back to 1, Dawn's stage, upgrades, helpers and the Dawn Force start over, "dust" of your Dawns
     become David Dust (the rest are gone), "chamber" of your Compound D goes into the Power Chamber (the rest is gone).
     Your Dawns keep their levels, but they're held back in Verse 2 (see verse2.suppress). Store items, badges, the arcade
     and David Dust all stay. */
  verseUp: {
    cap: 5100,
    need: { level: 5000, dawns: 1e33, cd: 5e14 },   // (all three come within about an hour of first beating Soldier Dawn; there's no level cap)
    dust: 0.10, chamber: 0.30,
    readyTitle: "You're Ready for Verse 2!",
    readyText: "You've reached every goal to break into the next Dawnverse. Go to the Compound D tab when you're ready to Verse-Up.",
    cardTitle: "Break Into Verse 2",
    cardText: "The Dawnverse is cracked. Reach all three goals and Dawn can break through into the next one.",
    button: "Move On to Verse 2",
    askTitle: "Move On to Verse 2?",
    askText: "Here's what comes with a Verse-Up:",
    perks: [
      "You begin Verse 2 at level 1",
      "10% of your Dawns become David Dust, then your Dawns start over",
      "30% of your Compound D goes into the Power Chamber, a new way to boost your Dawns",
      "Dawn's phase, your upgrades, helpers and the Dawn Force start over",
      "Your Dawns keep their levels, but they're held back until you get further in Verse 2",
      "You keep your store items, badges, arcade progress and David Dust",
      "You can't inject any more of your Dawns with Compound D after you move on, so inject the ones you want first",
    ],
  },
  /* VERSE 2: Dawn's phases here work like the Dawnverse's (Phase Up costs Dawns and Compound D, each phase "growth" times more).
     YOUR DAWNS ARE HELD BACK: in Verse 2 their abilities count "suppress.start" as much at the first stage, rising to full strength
     at the last stage (a Dawn in a full Power Chamber station isn't held back). */
  verse2: {
    name: "Verse 2",
    // PHASE UP in Verse 2 needs the Dawns you've earned in the phase, and ORES, which are spent: "ores" for each phase (from the
    // first; the last one keeps going if there are more phases). Compound D isn't needed here: it goes to the Power Chamber.
    // ("hogs": The Dawnhogs' own Dawn costs, from Dawnic on)
    stageUp: { dawns: 4e20, dawnsGrowth: 7, cd: 3.6e9, cdGrowth: 4.6, hogs: { dawns: 2.5e38, dawnsGrowth: 1.25 }, heroes: { times: 3, growth: 2.2 },   // (retuned Jan 2027 with a Verse 2 play sim, from a real Verse-Up, playing actively: Dawncraft takes about 5 hours, The Dawnhogs about 3½ and The Adawngers about 9½. Ores count when they're collected during a phase, and aren't spent)
      /* CRAFTED GEAR NEEDED TO PHASE UP (after the Ender Dragdawn): to move on from a phase (by its number, counting from 0),
         you need to have crafted this item. So the Dawnium gear isn't just nice to have: it's how you get through The Dawnhogs
         and The Adawngers. */
      craft: { 11: "pick-dawnium", 12: "sword-dawnium", 13: "helmet-dawnium", 14: "boots-dawnium", 16: "legs-dawnium", 18: "chest-dawnium" },
      ores: [{ iron: 6 }, { iron: 9 }, { iron: 12, gold: 3 }, { iron: 15, gold: 5 }, { iron: 18, gold: 8 }, { iron: 21, gold: 9, diamond: 2 },
        { iron: 24, gold: 12, diamond: 3 }, { iron: 27, gold: 15, diamond: 5 }, { iron: 30, gold: 18, diamond: 6 }, { iron: 36, gold: 21, diamond: 8 },
        // The Dawnhogs (the first one, into Dawnic, once the Ender Dragdawn is beaten)
        { iron: 21, gold: 13, diamond: 5 }, { gold: 23, diamond: 9, dawnium: 3 }, { gold: 29, diamond: 13, dawnium: 7 }, { gold: 35, diamond: 16, dawnium: 9 }, { gold: 41, diamond: 20, dawnium: 12 },
        // The Adawngers (the first one, into Dawn Rogers, once Dr. Egg Dawn is beaten)
        { gold: 30, diamond: 15, dawnium: 9 }, { gold: 34, diamond: 18, dawnium: 11 }, { gold: 37, diamond: 19, dawnium: 12 }, { gold: 41, diamond: 21, dawnium: 13 },
        { gold: 45, diamond: 24, dawnium: 15 }, { gold: 51, diamond: 26, dawnium: 16 }, { gold: 56, diamond: 30, dawnium: 19 },
        // Doomsdawn (the first one, into Spider-Dawn, once Dawnos is beaten): more than before, so the Dawn Mine still needs miners here
        { gold: 37, diamond: 19, dawnium: 11 }, { gold: 41, diamond: 20, dawnium: 12 }, { gold: 45, diamond: 22, dawnium: 14 }, { gold: 48, diamond: 25, dawnium: 15 },
        { gold: 52, diamond: 27, dawnium: 16 }, { gold: 56, diamond: 29, dawnium: 17 }, { gold: 60, diamond: 31, dawnium: 19 }, { gold: 64, diamond: 33, dawnium: 20 },
        { gold: 69, diamond: 36, dawnium: 22 }, { gold: 74, diamond: 38, dawnium: 25 }],
      // Doomsdawn's Dawn costs: they pick up from the last Adawnger's and grow "growth" times each phase
      doom: { growth: 1.6 } },
    suppress: { start: 0.2 },
    // VERSE 2, STAGE 1: DAWNCRAFT. Its 11 Dawns, in order (the pictures are in images/v2/dawncraft).
    // After the last one, beat the Ender Dragdawn (see "dawncraft" below) to clear the stage.
    stages: [
      { name: "Dawnlager",    image: "images/v2/dawncraft/dawnlager.jpg",    accent: "#b87a4a", sky: ["#2a1a0e", "#c8a06b"], land: "#5a3a1e" },
      { name: "Deve",         image: "images/v2/dawncraft/deve.jpg",         accent: "#2ec4c4", sky: ["#1a3a6b", "#7fb8ff"], land: "#3f7a22" },
      { name: "Dawnex",       image: "images/v2/dawncraft/dawnex.jpg",       accent: "#ff8a2e", sky: ["#1a2a4a", "#e08a4a"], land: "#3a6b22" },
      { name: "Dawnbie",      image: "images/v2/dawncraft/dawnbie.jpg",      accent: "#7fbf5a", sky: ["#0c1408", "#3f5a2a"], land: "#2a3a1a" },
      { name: "Deeper",       image: "images/v2/dawncraft/deeper.jpg",       accent: "#5fe04a", sky: ["#0a1a08", "#2f6b22"], land: "#1d3a14" },
      { name: "Dawnlaten",    image: "images/v2/dawncraft/dawnlaten.jpg",    accent: "#e8e2d6", sky: ["#14141a", "#55556a"], land: "#3a3a44" },
      { name: "Spawn",        image: "images/v2/dawncraft/spawn.jpg",        accent: "#ff4a4a", sky: ["#14080a", "#4a1d22"], land: "#2a1a14" },
      { name: "Ender Dawn",   image: "images/v2/dawncraft/ender-dawn.jpg",   accent: "#c45cff", sky: ["#0e0618", "#4b1d6b"], land: "#d8d29a" },
      { name: "Dawnpy",       image: "images/v2/dawncraft/dawnpy.jpg",       accent: "#ffa62e", sky: ["#2a1606", "#a8621c"], land: "#3b2410" },
      { name: "DawnularMMOs", image: "images/v2/dawncraft/dawnularmmos.jpg", accent: "#43e3e0", sky: ["#120d26", "#4a3a8a"], land: "#2a2a36" },
      { name: "DawnTDM",      image: "images/v2/dawncraft/dawntdm.jpg",      accent: "#49c6ff", sky: ["#061426", "#1d4f8a"], land: "#0b1a2e" },
      // VERSE 2, STAGE 2: THE DAWNHOGS (pictures in images/v2/dawnhogs). Dr. Egg Dawn takes over your Power Chamber (see "egg" below)
      { name: "Dawnic",      image: "images/v2/dawnhogs/dawnic.jpg",      accent: "#2f6bff", sky: ["#0a1a4a", "#3f8fff"], land: "#2a8a3a" },
      { name: "Dawnkles",    image: "images/v2/dawnhogs/dawnkles.jpg",    accent: "#ff3a3a", sky: ["#2a0a0a", "#c83a2a"], land: "#3a5a1a" },
      { name: "Tawn",        image: "images/v2/dawnhogs/tawn.jpg",        accent: "#ffa22e", sky: ["#3a1a06", "#ffb24a"], land: "#4a7a22" },
      { name: "Dawnmy Rose", image: "images/v2/dawnhogs/dawnmy-rose.jpg", accent: "#ff6ac8", sky: ["#14082a", "#6a2a8a"], land: "#2a1a3a" },
      { name: "Shadawn",     image: "images/v2/dawnhogs/shadawn.jpg",     accent: "#ff2a3a", sky: ["#08060c", "#3a0a14"], land: "#14080c" },
      // VERSE 2, STAGE 3: THE ADAWNGERS (pictures in images/v2/adawngers). Halfway through each phase, its Dawn transforms into
      // her hero form ("hero"): her name, picture and colors change for good, with her own transformation ("fx").
      { name: "Dawn Rogers", image: "images/v2/adawngers/deve-dawngers.jpg", accent: "#6f8fb8", sky: ["#1a2230", "#6b7f99"], land: "#3a2a20",
        hero: { name: "Captain Adawnica", image: "images/v2/adawngers/captain-adawnica.jpg", accent: "#3a6bff", sky: ["#0a1a4a", "#c8452e"], land: "#1a2a4a", fx: "stars" } },
      { name: "Carol Dawnverse", image: "images/v2/adawngers/darol-dawnvers.jpg", accent: "#c8a06b", sky: ["#2a241e", "#8a8070"], land: "#3a3632",
        hero: { name: "Captain Dawnvel", image: "images/v2/adawngers/captain-dawnvel.jpg", accent: "#ffc23a", sky: ["#05061a", "#3a2a8a"], land: "#0a0a2a", fx: "cosmic" } },
      { name: "Natasha Romadawn", image: "images/v2/adawngers/dawntasha-romandawn.jpg", accent: "#d0602e", sky: ["#2a1a14", "#6b4a3a"], land: "#2a2220",
        hero: { name: "Black Dawndow", image: "images/v2/adawngers/black-dawndow.jpg", accent: "#ff2a3a", sky: ["#05060c", "#2a0a14"], land: "#0a0a12", fx: "sting" } },
      { name: "Clint Dawnton", image: "images/v2/adawngers/dlint-dawnton.jpg", accent: "#a08a6a", sky: ["#3a3428", "#a8a088"], land: "#4a4030",
        hero: { name: "Dawneye", image: "images/v2/adawngers/dawneye.jpg", accent: "#a24aff", sky: ["#14082a", "#e08a4a"], land: "#1a1424", fx: "arrows" } },
      { name: "Bruce Dawner", image: "images/v2/adawngers/duce-dawner.jpg", accent: "#8a6ab8", sky: ["#1a1626", "#4a4060"], land: "#24202e",
        hero: { name: "The Daulk", image: "images/v2/adawngers/the-daulk.jpg", accent: "#5fd23a", sky: ["#0c140a", "#4a3a2a"], land: "#2a2a22", fx: "smash" } },
      { name: "Dowr Dawnson", image: "images/v2/adawngers/dawor-dawnson.jpg", accent: "#c84a3a", sky: ["#2a3038", "#8a96a8"], land: "#3a2a22",
        hero: { name: "Dowr", image: "images/v2/adawngers/dawor.jpg", accent: "#6ac8ff", sky: ["#060c1a", "#3a4a6a"], land: "#141a24", fx: "thunder" } },
      { name: "Dony Stawn", image: "images/v2/adawngers/dony-stawn.jpg", accent: "#d8a040", sky: ["#1a2a3a", "#7fa8c8"], land: "#3a3a40",
        hero: { name: "Iron Dawn", image: "images/v2/adawngers/iron-dawn.jpg", accent: "#ff3a2a", sky: ["#2a0e06", "#ffb24a"], land: "#3a1a0e", fx: "armor" } },
      // VERSE 2, STAGE 4: DOOMSDAWN (pictures in images/v2/doomsdawn). "fx": the effect that runs over the whole site during her phase.
      { name: "Spider-Dawn",    image: "images/v2/doomsdawn/spider-dawn.jpg",    accent: "#e8403a", sky: ["#1a1030", "#e07a4a"], land: "#2a1a22", fx: "webs" },
      { name: "Dawnverine",     image: "images/v2/doomsdawn/dawnverine.jpg",     accent: "#f2c230", sky: ["#0c1420", "#6a8aa8"], land: "#c8d4de", fx: "snow" },
      { name: "Dawnclops",      image: "images/v2/doomsdawn/dawnclops.jpg",      accent: "#ff3a2a", sky: ["#0a0c14", "#2a2a3a"], land: "#1a1a22", fx: "laser" },
      { name: "Professor Dawn", image: "images/v2/doomsdawn/professor-dawn.jpg", accent: "#d8a040", sky: ["#1a0e08", "#6a3a1a"], land: "#2a1a10", fx: "mind" },
      { name: "Dawri",          image: "images/v2/doomsdawn/dawri.jpg",          accent: "#a24aff", sky: ["#12061e", "#4a1a6a"], land: "#1a1024", fx: "vibranium" },
      { name: "Dawnmor",        image: "images/v2/doomsdawn/dawnmor.jpg",        accent: "#2ad0b0", sky: ["#021218", "#0a4a5a"], land: "#04222a", fx: "bubbles" },
      { name: "Dawn-Chi",       image: "images/v2/doomsdawn/dawn-chi.jpg",       accent: "#ffb02e", sky: ["#1a0e14", "#d8704a"], land: "#1a2a2a", fx: "rings" },
      { name: "Deed Richawn",   image: "images/v2/doomsdawn/deed-richawn.jpg",   accent: "#3a7aff", sky: ["#0a1424", "#4a6a9a"], land: "#1a2230", fx: "cosmic" },
      { name: "Dawnbius",       image: "images/v2/doomsdawn/dawnbius.jpg",       accent: "#ff8a2a", sky: ["#1a1008", "#8a5a2a"], land: "#2a1a0e", fx: "time" },
      { name: "Dawnki",         image: "images/v2/doomsdawn/dawnki.jpg",         accent: "#3ac85a", sky: ["#06140a", "#2a5a2a"], land: "#0a1a0c", fx: "magic" },
    ],
    // Verse 2's stages (more come later): which phases each one has, and the boss that clears it
    parts: [
      { name: "Dawncraft", from: 0, to: 10, boss: "dragon" },
      { name: "The Dawnhogs", from: 11, to: 15, boss: "egg" },
      { name: "The Adawngers", from: 16, to: 22, boss: "dawnos2",
        // what you're told when you reach it (after beating Dr. Egg Dawn)
        introTitle: "The Dawnverse Is Collapsing!",
        introText: "Dr. Egg Dawn is beaten, but the damage is done: the Dawnverse is starting to collapse, and you can't hold it together alone. Extra help is needed. Gather all the Adawngers to have a chance of saving the Dawnverse! Each phase brings a new Dawn, and halfway through her phase she becomes a hero." },
      { name: "Doomsdawn", from: 23, to: 32, boss: "doom",
        introTitle: "Welcome to Doomsdawn",
        introText: "Two Dawnverses are on a collision course; a dawncursion is about to happen! Dawnverses being this close is causing major problems: evil Dawns from all over the Dawnverse are going after other Dawnverses. Recruit protectors from your Dawn Force to protect your Dawnverse and everything you have earned.\nGather new Dawns to have a chance at stopping these dawncursions! The fate of the Dawnverse rests in your hands." },
    ],
    placeholder: "images/v2/dawncraft/dawnlager.jpg",
    title: "Welcome to Verse 2!",
    message: "You broke through into Verse 2! Its first stage is Dawncraft: your collectors become miners, so send them into the Dawn Mine, dig out the ores they find, and craft gear at the Crafting Table to get ready for the Ender Dragdawn at the end. Your level, Dawns and upgrades start over here, and your Dawns are held back until you get further. Power them up in the Power Chamber.",
  },
  /* DAWNOS RETURNS (Verse 2, Stage 3: The Adawngers). This time YOU collect the David Stones (the same five as in Verse 1, "dawnos.stones").
     SCOUR (its own tab, from the first Adawngers phase): send collectors out to a region of the Verse 2 universe. When they're back,
     you get scans: tap the region's map to scan a spot, and it shows how close the stone's signal is. Find the spot to get the stone.
     Each region keeps the spots you've scanned, so every trip gets you closer. Five regions hold a stone; every other one hides an energy cache (its signal shows in cyan), which powers your stones up a bit.
     A trip takes longer for a small party: "tripMax" seconds for one collector's worth of "power", down to "tripMin". Scans: "scans"
     plus one for each ten times more power ("scansMost" at most).
     THE DAWN MINE: each ore you dig out has a "mineChance" of turning up a stone instead (very rare).
     POWER THEM UP: a stone is found gray. Pour energy into it in the Power Chamber: "charge" full stations' worth gives it its color.
     THE PEDESTAL: at the last phase (Dony Stawn), place all five powered stones on it to summon Dawnos, and fight her.
     Win: everything earns "winTimes" more. Lose: she rests for "rest" seconds, then you can summon her again (nothing is lost). */
  dawnos2: {
    name: "Dawnos", image: "images/dawnos.jpg", face: "images/dawnos-face.jpg", stage: "The Adawngers",
    tab: "Scour",
    // A region opens at its Verse 2 phase ("opens"), so the search goes along with the stage. Each kind of Adawnger you've recruited
    // brings "heroScans" more scans on every trip. A Wide Scan (once per trip) scans a 3 by 3 area for "wideCost" scans.
    // The Dawn Mine's chance grows "mineLevelBoost" for each Dawn Mine level.
    /* WITH YOUR PROGRESSION: a party is measured by its SHARE of all your collectors' strength ("f", 0 to 1), so sending more of your
       force is faster and brings more scans. A trip takes "tripMax" x (1 - "shareCut" x f), plus "farther" seconds for each phase later
       the region opens, down to "tripMin". Scans: "scans" + "shareScans" x f, up to "scansMost" (before Scour Gear and the Adawngers).
       THE HAUL: a party brings back "haulOres" x f of each ore your next Phase Up needs, and "haulDawns" x f seconds of what you
       make, so sending collectors never costs you.
       SCOUR GEAR, bought with Dawns: each level costs "gearCost" x your next Phase Up's Dawns x "gearGrowth" per level.
       Each POWERED David Stone boosts everything you earn "stoneTimes" more. */
    scour: { tripMin: 90, tripMax: 1200, shareCut: 0.75, farther: 40, shareScans: 4, scans: 3, scansMost: 7, grid: 7, heroScans: 1, wideCost: 2, mineLevelBoost: 0.1,
      haulOres: 0.35, haulDawns: 240, haulDust: 150, haulCd: 150, haulTokens: 1, gearCost: 0.04, gearGrowth: 2.4, stoneTimes: 1.08,
      gear: [
        { id: "scan",  name: "Better Scanners", max: 5, text: "+1 scan on every trip" },
        { id: "boots", name: "Swift Boots",     max: 5, text: "Trips take 12% less time" },
        { id: "haul",  name: "Bigger Hauls",    max: 5, text: "Parties bring back 25% more" },
      ],
      regions: [
        // Verse 2
        { id: "overworld", opens: 16, name: "The Overworld",        from: "Dawncraft",     bg: "bg-overworld",   text: "Grassy plains and blocky hills, where Verse 2 began." },
        { id: "deep",      opens: 17, name: "The Deep Mines",       from: "Dawncraft",     bg: "bg-mineshaft",   text: "Old tunnels far below the Dawn Mine." },
        { id: "end",       opens: 18, name: "The End",              from: "Dawncraft",     bg: "bg-theend",      text: "The dark islands where the Ender Dragdawn ruled." },
        { id: "hills",     opens: 19, name: "Green Hills",          from: "The Dawnhogs",  bg: "bg-greenhill",   text: "Loops, rings and checkered dirt." },
        { id: "eggbase",   opens: 20, name: "Egg Base Ruins",       from: "The Dawnhogs",  bg: "bg-eggbase",     text: "What's left of Dr. Egg Dawn's base." },
        { id: "city",      opens: 21, name: "New Dawn City",        from: "The Adawngers", bg: "bg-ndy-skyline", text: "The city the Adawngers protect." },
        // Verse 1
        { id: "street",    opens: 16, name: "Dawn Street",          from: "Verse 1",       bg: "bg-sunset",      text: "Where Dawn clicked for the very first time." },
        { id: "lab",       opens: 17, name: "Dawnsenberg's Lab",    from: "Verse 1",       bg: "bg-matrix",      text: "Beakers, burners and a lot of green." },
        { id: "rift",      opens: 18, name: "The Dawnverse Rift",   from: "Verse 1",       bg: "bg-galaxy",      text: "The crack Dawn broke through into Verse 2." },
        { id: "palace",    opens: 19, name: "Queen Mawn's Palace",  from: "Verse 1",       bg: "bg-realm",       text: "Golden halls, still shining." },
        { id: "rails",     opens: 20, name: "The Dawn Train Line",  from: "Verse 1",       bg: "bg-synthwave",   text: "Tracks that run all the way across the Dawnverse." },
        { id: "gate",      opens: 21, name: "Dawnlander's Gate",    from: "Verse 1",       bg: "bg-lava",        text: "Where Dawnlander once stood guard." },
      ] },
    mineChance: 0.0006,
    cache: 1.5,   // an energy cache: this many full stations' worth of energy
    charge: 4,
    rest: 180, winTimes: 1.6,
    introTitle: "Dawnos Is Coming Back!",
    introText: "The Dawnverse is collapsing because Dawnos has returned, and she's out to destroy it. This time, YOU have to collect the David Stones. Send any of your collectors to scour the Dawnverse in the new Scour tab (the Dawn Mine might turn one up too, but rarely). Power each stone up with energy in the Power Chamber, then place them all on the pedestal at the end of this stage to summon Dawnos and stop her.",
    summonTitle: "Summon Dawnos?",
    summonText: "Your five David Stones are powered up. Place them on the pedestal to summon Dawnos and fight her. During the fight, your stones are your powers.",
    winTitle: "Dawnos Is Beaten!",
    winText: "The David Stones sealed Dawnos away, and the Dawnverse stopped collapsing... for now. Everything you earn is boosted from now on.",
    winRewards: ["Everything you earn is boosted 1.6x for good", "The Stone Keeper badge"],
    loseTitle: "Dawnos Was Too Strong",
    loseText: "Dawnos knocked you back, but your stones are safe. She needs a few minutes to recover, then you can summon her again.",
    // the fight (dawnos2.js): her health, your hearts (from the Dawn Mine gear, like the other Verse 2 fights) and how hard she hits
    fight: { hp: 900, phases: [0.6, 0.3], blast: 6, beam: 2.4, finish: 5 },
    // HOW LONG YOU LAST: your hearts and armor from the Dawn Mine (like the Ender Dragdawn's fight), and on top of that:
    // DAWN GUARD shields (each blocks a whole hit): one for every "guardLevels" of your Dawns' levels, up to "mostGuard";
    // +1 heart for each ten times bigger your Dawn Force is (from "forceFrom" Dawn Servants, up to "mostForce");
    // +1 heart and "heroBlock" more blocking for each kind of Adawnger you've recruited (from this stage's phases);
    // +1 heart for every "mineLevels" Dawn Mine levels (up to "mostMine").
    survive: { guardLevels: 60, mostGuard: 5, forceFrom: 100, mostForce: 4, heroBlock: 0.02, mineLevels: 3, mostMine: 4 },
  },
  /* DOOMSDAWN (Verse 2, Stage 4). After Dawnos is beaten, a portal opens: Dawn travels through space, sees two Dawn Planets about to
     collide, and comes back through another portal to begin this stage. At its end, Dr. Monika von Dawn arrives (her fight comes later). */
  doom: {
    name: "Dr. Monika von Dawn", image: "images/v2/doomsdawn/monika-von-dawn.jpg", stage: "Doomsdawn",
    soonTitle: "She's Almost Here",
    soonText: "She's on her way. Keep your Protectors sharp until she lands.",
    // the trip: two DAWNVERSES (whole universes in bubbles): the face in each one's core, and Dawns of that verse orbiting inside
    verses: [
      { face: "images/dawn-normal.jpg", orbs: ["images/dawn-kid.jpg", "images/dawn-old.jpg", "images/dawn-man.jpg", "images/dawn-dawnsenberg.jpg", "images/dawnku.jpg", "images/dewghie.jpg", "images/queen-mawn.jpg", "images/dawnlander.jpg"] },
      { face: "images/v2/dawncraft/dawnlager.jpg", orbs: ["images/v2/dawncraft/deve.jpg", "images/v2/dawncraft/ender-dawn.jpg", "images/v2/dawnhogs/dawnic.jpg", "images/v2/dawnhogs/shadawn.jpg", "images/v2/adawngers/captain-adawnica.jpg", "images/v2/adawngers/iron-dawn.jpg", "images/v2/adawngers/the-daulk.jpg", "images/v2/adawngers/dawor.jpg"] },
    ],
    tripTitle: "Two Dawnverses... Colliding?!",
    tripText: "They're being dragged together. Nothing can stop it now.",
    crashTitle: "Someone is pulling them together.",
    crashText: "And they won't stop there.",
  },
  /* DAWNCURSION (its own tab in Doomsdawn, in place of Scour). Evil Dawns from across the whole Dawnverse raid you to take what
     you've built. Recruit PROTECTORS to stop them: every Dawn you have (not gift Dawns) can have her own Protectors.
     RAIDS: one comes every "every" seconds of play (a random time in that range; it doesn't count down while the game is closed or
     during a fight), and you see her coming "warn" seconds ahead. Her strength: "power" for each Doomsdawn phase (from Spider-Dawn),
     growing toward the next one as you fill the phase, times a random "spread" either way.
     STOPPED (your Protectors' strength is at least hers): you get "spoils" seconds of what you make.
     GETS THROUGH: she takes some of ONE random thing: Dawns, David Dust, Compound D, ores, phase progress or a crafted item. How much is
     random too: up to "take" of it (less the closer your Protectors came), never less than "least" of that.
     PROTECTORS ARE YOUR RECRUITED DAWN FORCE: every collector who isn't in the Dawn Mine (or out anywhere) guards you. Recruit more
     right here (it's the same as making collectors in the Dawn Force). Each one is worth "power" x (1 + "kindPower" x log10 of her kind's
     strength), plus "levelPower" for each of her Dawn's levels (high levels count less, like everywhere), times her ROLE (from her Dawn's ability):
       Strikers (click, force, all, helpers, luckyPower): x "striker".
       Guards (cd, dust, xp, syringe, stage, shield): what a raid takes is cut by up to "guardCut", by your Guards' share of her strength.
       Scouts (everything else): raids come up to "scoutSlow" less often, by your Scouts' share of her strength.
     THE POWER CHAMBER: a Dawn in a station makes her Protectors up to "chamber" times stronger, with her station's energy. */
  dawncursion: {
    tab: "Dawncursion",
    every: [300, 540], first: 360, warn: 60, spread: 0.3,
    power: [18000, 26000, 36000, 48000, 62000, 78000, 96000, 118000, 142000, 170000, 200000],   // (tuned with the play sim: about what a player's recruited Dawn Force is worth, if they keep half of it out of the mine)
    spoils: 120, least: 0.3,
    take: { dawns: 0.2, dust: 0.2, cd: 0.25, ores: 0.3, prog: 0.15, item: 1 },
    protector: { power: 1, kindPower: 0.6, levelPower: 0.1 },
    striker: 1.3, guardCut: 0.5, scoutSlow: 0.5, chamber: 2.5,
    // what each raider is after (shown with Professor Dawn's Mind Reader)
    what: { dawns: "Your Dawns", dust: "Your David Dust", cd: "Your Compound D", ores: "Your ores", prog: "Your phase progress", item: "A crafted item", look: "A locker item" },
    // FIGHTING BACK: while you're playing (not in AFK Mode), each click during a raid's warning weakens her by "rallyPer", up to
    // "rallyMost". Dawnclops' Optic Blast doubles that, up to "blastMost". In AFK Mode raids still come: your Protectors are on their own.
    rallyPer: 0.002, rallyMost: 0.2, blastMost: 0.4, blastPer: 0.004,
    introTitle: "Dawncursion",
    introText: "Evil Dawns from every corner of the Dawnverse want your loot. Your recruited Dawn Force are your Protectors: every collector who isn't busy in the Dawn Mine stands guard. Recruit more to hold them off. If a raider beats your Protectors, she grabs something random: Dawns, David Dust, Compound D, ores, phase progress, gear, or even something from the Store.",
  },

  /* DR. EGG DAWN (Verse 2, Stage 2: The Dawnhogs): once you reach Dawnic she takes over your Power Chamber and drains it, farming its
     power for an all-powerful aura that would end the Dawnverse. A full chamber drains in "drainSecs" with nobody resisting; the
     Resistance Force slows her: the drain is divided by (1 + √strength / "resistK"), where strength = each Dawnhog there x her "resist".
     Pouring in Compound D (crafted from Dawnium) fills it back up. Making energy drains it too: each press makes one full station's worth and costs "energyDrain".
     When it's empty she comes for the Dawnverse: beat her in the fight, or lose ALL of your Verse 2 progress (a wish can give you a rematch).
     Tuned so that recruiting Dawnhogs and pouring Compound D as you go, the chamber runs dry during Shadawn, the last phase. */
  egg: {
    name: "Dr. Egg Dawn", image: "images/v2/dawnhogs/dr-egg-dawn.jpg", stage: "The Dawnhogs",
    drainSecs: 9000, resistK: 35, energyDrain: 0.015,
    takeTitle: "Dr. Egg Dawn has taken over your Power Chamber!",
    takeText: "Dr. Egg Dawn has seized your Power Chamber and is draining its power to build herself an all-powerful aura, one strong enough to end the entire Dawnverse! Recruit Dawnhogs into your Dawn Force and send them to the Resistance Force to slow her down. Dawnium can now be found in the Dawn Mine: craft it into Compound D and pour it back into the chamber. Making energy still works, but it drains the chamber too. When the chamber runs dry, she comes for the Dawnverse!",
    comeTitle: "Dr. Egg Dawn has drained your Power Chamber!",
    comeText: "Her all-powerful aura is complete, and she's coming to destroy the Dawnverse! Beat her, or lose everything you've done in Verse 2.",
    winTitle: "You saved the Dawnverse!",
    winText: "Dr. Egg Dawn's aura shatters and the Power Chamber is yours again! The Dawnhogs cheer: your Dawn Force earns x2 for good.",
    loseTitle: "The Dawnverse has fallen...",
    loseText: "Dr. Egg Dawn's aura swallowed the Dawnverse. Verse 2 starts over from the very beginning.",
    winTimes: 2,
    // THE FIGHT: her health, and how hard each thing hits (your hearts and sword come from your gear at the Crafting Table)
    fight: { hp: 4000, phases: [0.66, 0.33] },
    // the wishes the 7 David Balls can grant for the fight
    wishes: [
      { id: "slow",   name: "Slow Dr. Egg Dawn down", text: "Her attacks come slower and her missiles fly slower." },
      { id: "shield", name: "A Dawnhog shield",       text: "Start the fight with a shield that blocks 3 hits." },
      { id: "again",  name: "A second chance",        text: "If you lose, fight her again instead of losing Verse 2." },
    ],
  },

  /* THE POWER CHAMBER (Verse 2, replaces the Compound D tab): the Compound D you earn fills the silo; Make Energy turns it into energy.
     STATIONS: drag energy into a station (as little as you like, up to a full station), then drag a Dawn into it (a station needs
     some energy first). How much she's boosted depends on how much energy is powering her station: a little, a little; full, she
     isn't held back at all, her ability is "power" times stronger and her kind in the Dawn Force earns "force" times more.
     A FULL STATION holds what "cost" x "costGrowth" per level would be for your highest-level Dawn, so the most it can do keeps
     pace with your Dawns and never runs away with progression.
     She's in the station for "minutes" (always), at the same boost the whole time (you can add energy while she's in), then the
     energy is used up and she cools down for "cooldown" minutes (always, even if you take her out early).
     One station at first: one more at each stage in "slots" (Verse 2 stage numbers, from 0). */
  chamber: {
    name: "Power Chamber",
    minutes: 10, cooldown: 30, power: 2.2, force: 2.2,   // (the station drains over the 10 minutes, and her boost trickles down with it)
    cost: 2e10, costGrowth: 1.15,
    slots: [0, 3, 6],
    pour: 0.5,   // (no longer used: Compound D now flows into the silo by itself)
    // THE SILO: the Compound D you earn in Verse 2 flows into it by itself; Make Energy turns it into energy for the stations.
    // It holds "silo" full stations' worth (so it grows as your Dawns level up);
    // when it's full, Compound D goes back to piling up as usual.
    silo: 12,
    energyPer: 1,   // Make Energy: each Compound D in the silo becomes this much energy
    intro: "Make energy from the Compound D in the silo, drag it into a station, then drag a Dawn in. The more energy in her station, the more she's boosted.",
  },

  /* DAWNCRAFT (Verse 2, stage 1): YOUR COLLECTORS BECOME MINERS.
     In the Mine tab you choose how many to send into the mine. Miners in the mine don't bring in Compound D,
     but they find ores: each ore is found about once every "every" seconds with a full crew ("crew" miners gets about 63% of that,
     more miners get closer to full speed). A found ore waits in the mine until you dig it out ("hits" clicks, fewer with a better
     pickaxe); at most "waiting" can wait at once, then the miners stop finding more until you dig some out.
     THE CRAFTING TABLE turns ores into gear. Everything you craft helps for good:
       pickaxes: ores are found faster ("find") and dug out in fewer clicks ("dig")
       swords:   clicks earn "clicks" times more; in the dragon fight they hit for "damage" and give "hearts" more health
       armor:    everything earns +"earn"; in the dragon fight its "armor" points give health and block damage
       golden apples: eaten in the dragon fight (E) to heal "heal" hearts (you can carry "most")
     In the fight you use the best sword and the best piece of each kind of armor you own. */
  dawncraft: {
    name: "Dawncraft", miner: "miner",
    crew: 25, waiting: 60,   // (at most this many ores waiting in the mine at once)
    digCrew: 0.25,   // each ore being dug out takes this share of your miners away from searching (4 at once: nobody's searching)
    // MINE LEVELS: each level lets more miners into the mine and makes good ores (gold and diamond) turn up more often.
    // Moving on through Dawncraft needs the mine to keep up: phase N+1 needs mine level "phaseNeeds[N]".
    // Upgrading costs Dawns and ores you've dug out. (level 1 is where everyone starts)
    levels: [
      { miners: 15,  luck: { iron: 1,    gold: 1,   diamond: 1 } },
      { miners: 30,  luck: { iron: 1.05, gold: 1.2, diamond: 1.3 }, cost: { dawns: 2e20,   iron: 6 } },
      { miners: 50,  luck: { iron: 1.1,  gold: 1.4, diamond: 1.6 }, cost: { dawns: 1.4e21,   iron: 9 } },
      { miners: 75,  luck: { iron: 1.15, gold: 1.6, diamond: 1.9 }, cost: { dawns: 9.8e21,   iron: 12, gold: 2 } },
      { miners: 110, luck: { iron: 1.2,  gold: 1.8, diamond: 2.2 }, cost: { dawns: 6.9e22, iron: 15, gold: 4 } },
      { miners: 150, luck: { iron: 1.25, gold: 2,   diamond: 2.5 }, cost: { dawns: 4.8e23,   iron: 18, gold: 6 } },
      { miners: 200, luck: { iron: 1.3,  gold: 2.2, diamond: 2.8 }, cost: { dawns: 3.4e24,   iron: 21, gold: 8, diamond: 1 } },
      { miners: 260, luck: { iron: 1.35, gold: 2.4, diamond: 3.1 }, cost: { dawns: 2.4e25,   iron: 24, gold: 10, diamond: 2 } },
      { miners: 330, luck: { iron: 1.4,  gold: 2.6, diamond: 3.4 }, cost: { dawns: 1.6e26,   iron: 27, gold: 12, diamond: 3 } },
      { miners: 420, luck: { iron: 1.5,  gold: 2.8, diamond: 3.8 }, cost: { dawns: 1.2e27,   iron: 30, gold: 14, diamond: 4 } },
    ],
    phaseNeeds: [1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    ores: [
      { id: "iron",    name: "Dawern",    every: 90, hits: 8,  secs: 20,  color: "#d8d8d8", dark: "#a8a8a8" },
      { id: "gold",    name: "Glawn",    every: 480, every2: 190, hits: 11, secs: 60, color: "#ffd84a", dark: "#d8a020" },
      { id: "diamond", name: "Dawmond", every: 1200, every2: 480, hits: 15, secs: 240, color: "#5ff0ff", dark: "#1fb8c8" },
      // found only in Stage 2 (The Dawnhogs): it's what Compound D is made from (see "Compound D" in items)
      { id: "dawnium", name: "Dawnium", every: 300, every2: 170, hits: 12, secs: 90, color: "#e05aff", dark: "#9a2ac8", stage2: true },
    ],
    items: [
      { id: "pick-iron",    kind: "pickaxe", tier: "iron",    name: "Dawern Pickaxe",    cost: { iron: 3 },    find: 1.3, dig: 1.4 },
      { id: "pick-gold",    kind: "pickaxe", tier: "gold",    name: "Glawn Pickaxe",  cost: { gold: 3 },    find: 1.5, dig: 2 },
      { id: "pick-diamond", kind: "pickaxe", tier: "diamond", name: "Dawmond Pickaxe", cost: { diamond: 3 }, find: 2, dig: 2.5 },
      { id: "sword-iron",    kind: "sword", tier: "iron",    name: "Dawern Sword",    cost: { iron: 2 },    clicks: 1.2, damage: 6, hearts: 1 },
      { id: "sword-gold",    kind: "sword", tier: "gold",    name: "Glawn Sword",  cost: { gold: 2 },    clicks: 1.4, damage: 4, hearts: 1 },
      { id: "sword-diamond", kind: "sword", tier: "diamond", name: "Dawmond Sword", cost: { diamond: 2 }, clicks: 1.3, damage: 9, hearts: 2 },
      { id: "helmet-iron",     kind: "helmet",     tier: "iron",    name: "Dawern Helmet",          cost: { iron: 5 },    armor: 2, earn: .04 },
      { id: "chest-iron",      kind: "chestplate", tier: "iron",    name: "Dawern Chestplate",      cost: { iron: 8 },    armor: 6, earn: .06 },
      { id: "legs-iron",       kind: "leggings",   tier: "iron",    name: "Dawern Leggings",        cost: { iron: 7 },    armor: 5, earn: .05 },
      { id: "boots-iron",      kind: "boots",      tier: "iron",    name: "Dawern Boots",           cost: { iron: 4 },    armor: 2, earn: .03 },
      { id: "helmet-gold",     kind: "helmet",     tier: "gold",    name: "Glawn Helmet",        cost: { gold: 5 },    armor: 2, earn: .07 },
      { id: "chest-gold",      kind: "chestplate", tier: "gold",    name: "Glawn Chestplate",    cost: { gold: 8 },    armor: 5, earn: .11 },
      { id: "legs-gold",       kind: "leggings",   tier: "gold",    name: "Glawn Leggings",      cost: { gold: 7 },    armor: 3, earn: .09 },
      { id: "boots-gold",      kind: "boots",      tier: "gold",    name: "Glawn Boots",         cost: { gold: 4 },    armor: 1, earn: .05 },
      { id: "helmet-diamond",  kind: "helmet",     tier: "diamond", name: "Dawmond Helmet",       cost: { diamond: 5 }, armor: 3, earn: .05 },
      { id: "chest-diamond",   kind: "chestplate", tier: "diamond", name: "Dawmond Chestplate",   cost: { diamond: 8 }, armor: 8, earn: .08 },
      { id: "legs-diamond",    kind: "leggings",   tier: "diamond", name: "Dawmond Leggings",     cost: { diamond: 7 }, armor: 6, earn: .06 },
      { id: "boots-diamond",   kind: "boots",      tier: "diamond", name: "Dawmond Boots",        cost: { diamond: 4 }, armor: 3, earn: .03 },
      /* DAWNIUM GEAR: made from Dawnium (it turns up after the Ender Dragdawn) and Dawmond. The best tools, weapons and armor:
         more Dawns and clicks for the rest of Verse 2, more ores, and much better odds against Dr. Egg Dawn. */
      { id: "pick-dawnium", kind: "pickaxe", tier: "dawnium", name: "Dawnium Pickaxe", cost: { dawnium: 3, diamond: 2 }, find: 2.8, dig: 3.5, stage2: true },
      { id: "sword-dawnium", kind: "sword", tier: "dawnium", name: "Dawnium Sword", cost: { dawnium: 2, diamond: 2 }, clicks: 1.8, damage: 14, hearts: 3, stage2: true },
      { id: "helmet-dawnium", kind: "helmet", tier: "dawnium", name: "Dawnium Helmet", cost: { dawnium: 5, diamond: 1 }, armor: 4, earn: 0.12, stage2: true },
      { id: "chest-dawnium", kind: "chestplate", tier: "dawnium", name: "Dawnium Chestplate", cost: { dawnium: 8, diamond: 1 }, armor: 10, earn: 0.2, stage2: true },
      { id: "legs-dawnium", kind: "leggings", tier: "dawnium", name: "Dawnium Leggings", cost: { dawnium: 7, diamond: 1 }, armor: 8, earn: 0.16, stage2: true },
      { id: "boots-dawnium", kind: "boots", tier: "dawnium", name: "Dawnium Boots", cost: { dawnium: 4, diamond: 1 }, armor: 4, earn: 0.1, stage2: true },
      { id: "apple", kind: "apple", tier: "gold", name: "Glawn Apple", cost: { gold: 4 }, heal: 4, most: 5 },
      // THE DAWNHOGS: Compound D made from Dawnium. Pour it into the Power Chamber to fill it back up ("fill" of a full chamber each)
      { id: "cd", kind: "cd", tier: "dawnium", name: "Compound D", cost: { dawnium: 4 }, fill: 0.015, most: 12, stage2: true },
    ],
    /* CRAFTING TAKES TIME at a crafting table. An item's time on its own (no helpers): "kind" seconds for what it is,
       x "ore" for what it's made of, x (1 + its stats x "stat" each), so better gear takes longer.
       (Dawern Helmet: about 3½ minutes; Dawmond Chestplate: about 40 minutes.)
       HELPERS: put Dawns from your Dawn Force at a table (up to "helpers" at each). Each one speeds it up by her level x "perLevel"
       (three level-30 Dawns: x5.5 as fast). A Dawn helping at a table can't go in a Power Chamber station at the same time.
       TABLES: everyone has one; you can buy up to "most" with ores ("tableCost": the 2nd, then the 3rd). */
    craftTime: {
      kind: { pickaxe: 150, sword: 120, helmet: 160, chestplate: 300, leggings: 240, boots: 130, apple: 60, cd: 120 },
      ore: { iron: 1, gold: 2, diamond: 4, dawnium: 1.5 },
      stat: { armor: 0.08, damage: 0.05, hearts: 0.15, find: 0.6, dig: 0.3, earn: 3, clicks: 1.5, heal: 0.1 },
    },
    helpers: 3, perLevel: 0.05,
    tables: 3, tableCost: [{ iron: 30, gold: 12 }, { iron: 45, gold: 20, diamond: 6 }],
    /* YOUR GEAR: what you craft goes into your inventory. Drag a sword and armor onto the slots to wear them: what you wear is what
       you fight the Ender Dragdawn with, and gives a small boost (a sword's "clicks", armor's "earn"). Pickaxes work just by owning them. */
    slots: ["sword", "helmet", "chestplate", "leggings", "boots"],
    /* SELLING ORES you don't need: for Dawns or David Dust (you choose). Each ore is worth "dawns" seconds of what you earn in Dawns,
       or "dust" seconds of the David Dust you make: a lot more Dawns than David Dust. */
    sell: { iron: { dawns: 120, dust: 12 }, gold: { dawns: 360, dust: 36 }, diamond: { dawns: 1500, dust: 150 }, dawnium: { dawns: 900, dust: 90 } },
    /* SUPER RARE FINDS: each ore your miners dig out has a "chance" (x "oreTimes" for better ores) of turning up one of these,
       one you don't have yet. Very unlikely, but possible: about one in every 600 ores. Each find is a Dawn, or a matching
       leaderboard banner and Global Chat GIF. */
    // DAVID BALLS (The Dawnhogs): send collectors from the Dawn Mine to search for them. A trip takes "tripMin" seconds at least and
    // comes back empty-handed after "tripMax"; more and stronger collectors (their Compound D a second) find one sooner, up to "luck"
    // odds a trip. All 7: make a wish for the Dr. Egg Dawn fight (see egg.wishes)
    balls: { count: 7, search: 1.5e10, tripMin: 120, tripMax: 3600, luck: 0.85 },
    // a dug-out ore now and then turns up Dawn Tokens or David Dust (secs: that many seconds of your David Dust)
    // THE DEPTH METER: every ore your miners dig out takes the mine deeper (meters for each ore, times your mine level's "deeper").
    // Each layer you reach makes rare finds, Dawn Tokens and David Dust turn up more often ("luck"), and the deepest layers hold
    // items you can only find down there (GAME.earnLooks)
    depth: { per: { iron: 1, gold: 2, diamond: 4, dawnium: 3 }, deeper: 0.08,
      layers: [
        { at: 0,    name: "Topsoil",          color: "#8a6a4a", luck: 1 },
        { at: 60,   name: "Stone Layer",      color: "#7a7a86", luck: 1.3 },
        { at: 180,  name: "Deep Caves",       color: "#4a5a7a", luck: 1.7 },
        { at: 420,  name: "Lava Lakes",       color: "#e0602a", luck: 2.2 },
        { at: 800,  name: "Crystal Caverns",  color: "#7dd3fc", luck: 2.8 },
        { at: 1400, name: "The Dawn Core",    color: "#ffd34a", luck: 3.5 },
        { at: 2400, name: "Below the Dawnverse", color: "#c084fc", luck: 4.5 },
      ] },
    bonus: { tokens: { chance: 0.005, min: 1, max: 2 }, dust: { chance: 0.025, secs: [180, 900] } },
    rare: {
      chance: 0.0016, oreTimes: { iron: 1, gold: 1.5, diamond: 3, dawnium: 2 },
      finds: [
        { id: "herobrine", name: "Herobrine Dawn", dawn: "herobrine", text: "Your miners dug too deep and found something staring back: Herobrine Dawn, a super rare Dawn! Equip her in the Dawn Force." },
        { id: "yearn", name: "I Yearn for the Mines", looks: ["banner-yearn", "gif-yearn"], text: "Your miners dug up a super rare find: the I YEARN FOR THE MINES banner and chat GIF! Put the banner on in the Locker, and send the GIF in Global Chat." },
        { id: "deve", name: "I... Am Deve", looks: ["banner-deve", "gif-am-deve"], text: "Your miners dug up a super rare find: the I... AM DEVE banner and chat GIF! Put the banner on in the Locker, and send the GIF in Global Chat." },
      ],
    },
    /* THE ENDER DAWN DRAGON: the boss at the end of Dawncraft (after its last phase).
       YOUR HEALTH (in hearts): "baseHearts", +1 for every "levelsPerHeart" levels (up to "mostLevelHearts"), +1 for every 2 phases you've reached,
       + your sword's hearts, + 1 for every "armorPerHeart" armor points. Armor also blocks "block" of the damage per point (up to 20 points).
       YOUR DAMAGE: arrows hit for "arrow" + your level / "levelPerDamage"; sword strikes (click her while she's perched and you're under her)
       hit for your sword's damage (your fists: "fist") x (1 + your level / "levelPerSword").
       Her "hp"; each End Crystal still standing heals her "heal" a second. She's angrier below half her health.
       LOSING: you lose "loseDawns" of your Dawns and she rests "rest" seconds before you can fight again.
       WINNING: everything earns "winTimes" times more for good, and Dawncraft is cleared. */
    dragon: {
      name: "Ender Dragdawn", image: "images/v2/dawncraft/ender-dragdawn.jpg",
      hp: 900, crystals: 6, heal: 0.5,
      baseHearts: 6, levelsPerHeart: 250, mostLevelHearts: 6, armorPerHeart: 4, block: 0.03,
      arrow: 2, fist: 1, levelPerDamage: 1600, levelPerSword: 3000,
      loseDawns: 0.05, rest: 180, winTimes: 2,
      winTitle: "The End!", winText: "You beat the Ender Dragdawn and cleared Dawncraft! Here's what you get:",
      winRewards: ["Everything earns x2 for good", "The Ender Dragdawn badge", "Dawncraft is cleared on Dawnverse"],
      loseTitle: "You Died!", loseText: "The Ender Dragdawn won this time, and you lost every item you crafted in the Dawn Mine. Craft them all again, then fight her again.",
    },
  },

  /* YOUR DAWNS' LEVELS (after Dawnos, in the Dawn Force tab; Boosts goes away): every Dawn you've collected
     has a level and an ability, and levels up by herself when she has enough XP ("xp" for level 1, "xpGrowth" more each level).
     Each Dawn only earns XP for her OWN part in your progress:
     - the Dawn you equip (the one you click) gets "clickXp" XP per click
     - each kind in the Dawn Force gets XP every second from what it earns for you: "earnXp" x (digits of its Dawns per second
       + digits of its Compound D per second), so more of them and collectors level her faster.
       Just sitting in the Dawn Force is slow on purpose; Aura Farming her uses "farmXp" instead, times the aura's boost.
     The hands-on ways (clicking her while she's equipped, and Aura Farming) are where most levels come from.
     "reset": bump this number to set every Dawn back to level 0 the next time a player loads the game.
     "per" = how much stronger the ability gets per level.
     Ability types: click, helpers (helpers and the Dawnverse helpers' support), force, xp (XP, and every Dawn's level XP), cd (Compound D),
     dust (David Dust), all, stage (cheaper stage-ups), syringe (fills faster), lucky (CPS Dawn shows up more), luckyPower (her boosts are stronger),
     farm (stronger auras), farmCost (cheaper auras), farmTime (auras last longer), collectCost (cheaper collectors, up to 60% off). */
  mydawns: {
    name: "Dawn Levels", xp: 60, xpGrowth: 1.4, clickXp: 3, earnXp: 0.006, farmXp: 0.06, reset: 2,
    // HIGH LEVELS: abilities (and fight strength) grow fully up to level "soft", then level off, so no single Dawn
    // takes over the game: past it, each level adds less (level 30 counts like 22, level 50 like 27, level 100 like 31).
    soft: 15, softRate: 6,
    // the Dawn who beat Soldier Dawn is boosted by Compound D forever: her ability is "boosted" times stronger
    boosted: 1.5,
    dawns: [
      { id: "normal", name: "Dawn", image: "images/dawn-normal.jpg", ability: "click", per: 0.15, perk: "click", perkX: 1.5, equipName: "Home Turf", equipText: "Dawns per click x1.5" },
      { id: "kid", name: "Kid Dawn", image: "images/dawn-kid.jpg", ability: "helpers", per: 0.10, perk: "sec", perkX: 1.4, equipName: "Playtime", equipText: "Dawns per second x1.4" },
      { id: "old", name: "Old Dawn", image: "images/dawn-old.jpg", ability: "xp", per: 0.06, perk: "xp", perkX: 1.5, equipName: "Old Wisdom", equipText: "XP x1.5" },
      { id: "man", name: "Man Dawn", image: "images/dawn-man.jpg", ability: "force", per: 0.08, perk: "force", perkX: 1.4, equipName: "Heavy Lifting", equipText: "Your Dawn Force earns x1.4" },
      { id: "dawnsenberg", name: "Dawnsenberg", image: "images/dawn-dawnsenberg.jpg", ability: "cd", per: 0.06, perk: "cd", perkX: 1.5, equipName: "Cook Time", equipText: "Compound D x1.5" },
      { id: "temu", name: "Temu Dawn", image: "images/temu-dawn-still.jpg", ability: "click", per: 0.12, perk: "cost", perkX: 0.85, equipName: "Flash Sale", equipText: "Upgrades and Dawn Servants cost 15% less" },
      { id: "dawnku", name: "Dawnku", image: "images/dawnku.jpg", ability: "all", per: 0.05, perk: "all", perkX: 1.2, equipName: "Super Form", equipText: "Everything earns x1.2" },
      { id: "dewghie", name: "Dewghie", image: "images/dewghie.jpg", ability: "xp", per: 0.08, perk: "mineXp", perkX: 2, equipName: "Study Session", equipText: "Your Dawns level up twice as fast", stage: 0 },
      { id: "milk", name: "Dawn's Milk", image: "images/dawns-milk.jpg", ability: "cd", per: 0.08, perk: "luckyLong", perkX: 1.5, equipName: "Milk Break", equipText: "CPS Dawn's boosts last 50% longer", stage: 1 },
      { id: "dawnchi", name: "Dawnchi", image: "images/dawnchi.jpg", ability: "force", per: 0.12, perk: "dust", perkX: 1.4, equipName: "Dust Chef", equipText: "David Dust x1.4", stage: 2 },
      { id: "dawniko", name: "Dawniko", image: "images/dawniko.jpg", ability: "farm", per: 0.08, perk: "farm", perkX: 1.4, equipName: "Kiai Focus", equipText: "Auras are 40% stronger", stage: 3 },
      { id: "dawnlight", name: "Dawnlight", image: "images/dawnlight.jpg", ability: "luckyPower", per: 0.10, perk: "luckyOften", perkX: 1.5, equipName: "Shine Bright", equipText: "CPS Dawn shows up 50% more often", stage: 4 },
      { id: "butcher", name: "Donny Butcher", image: "images/donnie-butcher.jpg", ability: "click", per: 0.18, perk: "click", perkX: 1.6, equipName: "The Cleaver", equipText: "Dawns per click x1.6", stage: 5 },
      { id: "deawn", name: "The Deawn", image: "images/the-deawn.jpg", ability: "cd", per: 0.10, perk: "dig", perkX: 1.4, equipName: "Deep Dive", equipText: "Digging in the Dawn Mine is 40% faster", stage: 6 },
      { id: "mawn", name: "Queen Mawn", image: "images/queen-mawn.jpg", ability: "stage", per: 0.04, perk: "phase", perkX: 0.9, equipName: "Royal Decree", equipText: "Phase Ups need 10% fewer Dawns", stage: 7 },
      { id: "sister", name: "Sister Dawn", image: "images/sister-dawn.jpg", ability: "syringe", per: 0.10, perk: "xp", perkX: 1.6, equipName: "Big Brain", equipText: "XP x1.6", stage: 8 },
      { id: "train", name: "Dawn Train", image: "images/dawn-train.jpg", ability: "click", per: 0.22, perk: "sec", perkX: 1.5, equipName: "Full Steam", equipText: "Dawns per second x1.5", stage: 9 },
      { id: "front", name: "Dawnfront", image: "images/dawnfront.jpg", ability: "helpers", per: 0.15, perk: "force", perkX: 1.5, equipName: "Front Line", equipText: "Your Dawn Force earns x1.5", stage: 10 },
      { id: "noir", name: "Dawn Noir", image: "images/dawn-noir.jpg", ability: "lucky", per: 0.08, perk: "luckyPower", perkX: 1.3, equipName: "Noir Luck", equipText: "CPS Dawn's boosts are 30% stronger", stage: 11 },
      { id: "lander", name: "Dawnlander", image: "images/dawnlander.jpg", ability: "all", per: 0.10, perk: "all", perkX: 1.25, equipName: "Gatekeeper", equipText: "Everything earns x1.25", stage: 12 },
      // DOOMSDAWN (Verse 2, Stage 4): yours once Dawn moves on from her phase ("v2at"). "ability" works all the time (it grows with her
      // level, like every Dawn's); "equip" only works while you're clicking as her, and only in Doomsdawn (see "dawncursion").
      { id: "spider",    name: "Spider-Dawn",    image: "images/v2/doomsdawn/spider-dawn.jpg",    ability: "protect", per: 0.08, v2at: 23, equip: "sense",   equipName: "Spider Sense",      equipText: "You see raids coming twice as early, and they come 25% less often" },
      { id: "verine",    name: "Dawnverine",     image: "images/v2/doomsdawn/dawnverine.jpg",     ability: "shield",  per: 0.06, v2at: 24, equip: "heal",    equipName: "Healing Factor",    equipText: "You get back half of whatever a raid takes" },
      { id: "clops",     name: "Dawnclops",      image: "images/v2/doomsdawn/dawnclops.jpg",      ability: "click",   per: 0.25, v2at: 25, equip: "blast",   equipName: "Optic Blast",       equipText: "Your clicks hit raiders twice as hard (up to 40% weaker)" },
      { id: "professor", name: "Professor Dawn", image: "images/v2/doomsdawn/professor-dawn.jpg", ability: "xp",      per: 0.12, v2at: 26, equip: "mind",    equipName: "Mind Reader",       equipText: "See what every raider is after, and your Protectors are 20% stronger" },
      { id: "dawri",     name: "Dawri",          image: "images/v2/doomsdawn/dawri.jpg",          ability: "force",   per: 0.18, v2at: 27, equip: "tech",    equipName: "Vibranium Tech",    equipText: "Recruiting collectors (your Protectors) costs 30% less" },
      { id: "dawnmor",   name: "Dawnmor",        image: "images/v2/doomsdawn/dawnmor.jpg",        ability: "cd",      per: 0.12, v2at: 28, equip: "tide",    equipName: "Tidal Spoils",      equipText: "Raids you stop bring back 3x the spoils" },
      { id: "dawnchi2",  name: "Dawn-Chi",       image: "images/v2/doomsdawn/dawn-chi.jpg",       ability: "all",     per: 0.12, v2at: 29, equip: "rings",   equipName: "The Ten Rings",     equipText: "Protectors are 50% stronger" },
      { id: "richawn",   name: "Deed Richawn",   image: "images/v2/doomsdawn/deed-richawn.jpg",   ability: "stage",   per: 0.05, v2at: 30, equip: "stretch", equipName: "Stretched Thin",    equipText: "Raiders come in 20% weaker" },
      { id: "dawnbius",  name: "Dawnbius",       image: "images/v2/doomsdawn/dawnbius.jpg",       ability: "lucky",   per: 0.10, v2at: 31, equip: "rewind",  equipName: "Time Variance",     equipText: "A raid that gets through has a 50% chance to be rewound and fought again" },
      { id: "dawnki",    name: "Dawnki",         image: "images/v2/doomsdawn/dawnki.jpg",         ability: "luckyPower", per: 0.12, v2at: 32, equip: "purpose", equipName: "Glorious Purpose", equipText: "Raids that get through take half as much, and never your phase progress" },
      // (every Dawn above has a PERK that only works while you're clicking as her: "perk" is what it boosts, "perkX" by how much)
      // event Dawns: the prize for an event's final challenge (yours for good once you claim it)
      { id: "grape", name: "Grape Dawn", image: "images/grape-dawn.jpg", ability: "click", per: 0.15, perk: "dust", perkX: 1.5, equipName: "Grape Harvest", equipText: "David Dust x1.5", event: "newdawn", prize: "nd-final" },
      // gift Dawns: never earned, only given (see "gifts" below)
      { id: "pearl", name: "Dawn Pearl", image: "images/dawn-pearl.jpg", ability: "none", per: 0, gift: true },   // just a look: no ability
      { id: "hat", name: "Dawn in the Hat", image: "images/dawn-in-the-hat.jpg", ability: "none", per: 0, gift: true },   // just a look: no ability
      { id: "herobrine", name: "Herobrine Dawn", image: "images/herobrine-dawn.jpg", ability: "none", per: 0, gift: true, mined: true },   // a super rare find in the Dawn Mine (see dawncraft.rare)
    ],
  },
  /* GIFTS FROM THE DEVELOPER: a gift Dawn for one player, by their leaderboard name (capital letters don't matter).
     They get it, with a popup, the first time they play with that name. */
  gifts: [
    { dawn: "pearl", to: "Tom Pearl", title: "A Gift From the Developer",
      text: "The developer sent you a gift: Dawn Pearl, a one-of-a-kind Dawn that only you have! She's yours to keep, and you can equip her in Dawn Force." },
    { badge: "og-designer", to: "Rimuru Tempest", title: "A Badge From the Developer",
      text: "The developer gave you a special badge: OG Dawn Designer, for the original Dawn designer. Only you have it, and it shows on your profile." },
    { dawn: "hat", to: "Rimuru Tempest", title: "A Gift From the Developer",
      text: "The developer sent you a gift: Dawn in the Hat, a one-of-a-kind Dawn that only you have! She's yours to keep, and you can equip her in Dawn Force." },
    { look: "banner-dev", to: "Cade", title: "Developer Banner",
      text: "You made Dawn Clicker, so you get a banner nobody else can have: I AM DAWN CLICKER. It's equipped on the leaderboard now." },
  ],

  /* DAVID STORE UPGRADES (after Dawnos): bought with David Dust, again and again. Each level multiplies
     clicks or helpers by "times", so clicking and helpers stay useful the whole game. */
  /* THE INFINITE DAWNS ALERT: shown once, when someone who was level 10,000+ with infinite Dawns first loads this update.
     "image" is optional (leave it "" for none). */
  fixAlert: {
    title: "Reworking David Upgrades & Finetuning Progression",
    text: "The buyable David upgrades and David's Boosts were a lot more powerful than expected, so they have been reworked and reset; the David Dust that you spent on them has been refunded, so you can buy the new versions. Everyone above level 10,000 has had their level reduced to 10,000 plus the hundredth level. Everyone affected by this has been compensated with 1 billion David Dust and a special banner. Thank you for understanding!",
    button: "Okay",
    image: "images/dawnlander-overpowered.jpg",
    dust: 1e9,                    // what everyone it's shown to gets
    banner: "banner-dawnpocalypse",
    badge: "dawnpocalypse",
    takeDawns: 0.2,               // share of their Dawns quietly taken away (not shown anywhere)
  },
  /* BADGES: coins on a player's profile on the leaderboard (their badges pane scrolls sideways).
     Each is earned once and kept for good; the rules for earning them are in core.js (BADGE_RULES).
     "how" shows when you hover a badge. "gift" ones can't be earned, only given. */
  // THE NEWS TAB: update notes that ship with the game (newest first). The developer's own posts come live from the Pi.
  news: [
    { t: "2026-12-24T09:45:00Z", tag: "Update", title: "Into the Dawnverse: Verse 2 Is Here",
      text: "The Dawnverse cracked open! Once you reach the goals in Verse 1, open the Compound D tab and press Move On to Verse 2 to see the event and step into the light.\n\nVerse 2 starts with Dawncraft: your collectors become miners, you dig out Dawern, Glawn and Dawmond, craft gear at the Crafting Table, and take on the Ender Dragdawn.\n\nAlso new: the Dawn Stock Exchange (trade Dawn stocks with David Dust), new badges, new Shop and David Store items with a Featured tab, a new look for chat with your clicking Dawn as your picture, and you can now install Dawn Clicker as an app from Settings." },
    { t: "2026-12-24T16:00:00Z", tag: "Fix", title: "Helpers Now Keep Working While You're Away",
      text: "If you switched tabs, closed the game or your computer went to sleep, your helpers and Dawn Force stopped earning. Now, when you come back, you get everything they earned while you were gone (up to 12 hours), and a popup shows how much.\n\nThe big name on Dawn's card now shows the Dawn you're clicking as, and there's this News tab, where updates and news from the developer show up live." },
    { t: "2026-12-25T12:00:00Z", tag: "Update", title: "Further Into the Dawnverse",
      text: "Dawn Poker comes into your room: play at the new AR table on a Meta Quest 3 with your hands, and dress them up with new hand models and accessories. You can also link your computer and your Quest to play the same game on both, and there are new upgrades, shop items and Phase Up changes.",
      link: "notes/further-into-the-dawnverse.html", linkText: "Read the Update Notes" },
    { t: "2026-12-27T20:00:00Z", tag: "Update", title: "The Dawnhogs Update (Verse 2, Stage 2)",
      text: "Stage 2 of Verse 2 is here, after the Ender Dragdawn! There are new upgrades and shop items, redesigned player profiles where you choose what others see and add a GIF, a big Dawn Mine update, a new Power Chamber and more for AR Poker.",
      link: "notes/the-dawnhogs-update.html", linkText: "Read the Update Notes" },
    { t: "2026-12-28T16:00:00Z", tag: "Update", title: "New Dawnyears Update",
      text: "The New Dawnyears event is on! Everything you earn is boosted 1.5x, the Seasonal Store has new items, and challenges all across Dawn Clicker give Shop Coupons. Also new: Dawns and Level leaderboards, Global Stats in the Dawnverse, Poker and Blackjack on phones, and lower David Store prices.",
      link: "notes/new-dawnyears-update.html", linkText: "Read the Update Notes" },
    { t: "2026-12-30T08:00:00Z", tag: "Update", title: "The Adawngers (Verse 2, Stage 3)",
      text: "Stage 3 of Verse 2 is here! Beat Dr. Egg Dawn and the Dawnverse starts to fall even more apart: seven new phases, new Dawns for your Dawn Force, a new Scour tab to explore and a big fight at the end. Plus the new Dawn Casino (a Daily Wheel, Dawn Slots, the Arcade and the card tables, with your own Casino Level), Dawn Wars and Super Dawn Bros in the new Battle tab, card decks and table felts, a live 3D card table, AFK Mode, and the Into the New Dawnyear event and its Pass, starting January 3!",
      link: "notes/the-adawngers.html", linkText: "Read the Update Notes" },
    { t: "2027-01-01T22:00:00Z", tag: "Update", title: "Doomsdawn (Verse 2, Stage 4)",
      text: "Stage 4 of Verse 2 is here! Beat Dawnos and see what happens next: ten new phases, Dawncursion (evil Dawns are coming for your loot, and your recruited Dawn Force stands guard), new Dawns with their own perks, and Boss Replay in Battle. Plus a new Locker, Store, profiles and top bar.",
      link: "notes/doomsdawn.html", linkText: "Read the Update Notes" },
  ],
  badges: [
    { id: "temu",          name: "Temu Takedown",     image: "images/badges/temu.png",          how: "Beat Temu Dawn" },
    { id: "dawnku",        name: "Evolved",           image: "images/badges/dawnku.png",        how: "Evolve Dawn into Dawnku" },
    { id: "dawnos",        name: "Dawnos Slayer",     image: "images/badges/dawnos.png",        how: "Beat Dawnos" },
    { id: "dawnlander",    name: "Lander Down",       image: "images/badges/dawnlander.png",    how: "Beat Dawnlander" },
    { id: "injected",      name: "Serum Shot",        image: "images/badges/injected.png",      how: "Inject a Dawn with Compound D" },
    { id: "fully-boosted", name: "Fully Boosted",     image: "images/badges/fully-boosted.png", how: "Boost every Dawnverse phase's Dawn with Compound D" },
    { id: "soldier",       name: "Soldier Down",      image: "images/badges/soldier.png",       how: "Beat Soldier Dawn" },
    { id: "dragon",        name: "The End",           image: "images/badges/dragon.png",        how: "Beat the Ender Dragdawn" },
    { id: "egg",           name: "Dawnverse Saved",   image: "images/badges/egg.png",           how: "Beat Dr. Egg Dawn" },
    { id: "stones2",       name: "Stone Keeper",      image: "images/badges/stones2.png",       how: "Beat Dawnos in Verse 2" },
    { id: "pass-legend",   name: "Pass Legend",       image: "images/badges/pass-legend.png",   how: "Finish the New Dawnyear Pass", gift: true },
    // The Adawngers update: Stage 3, Scour, the Casino, the card tables and Battle
    { id: "assembled",     name: "Assembled",         image: "images/badges/assembled.png",     how: "Transform all seven Dawns of The Adawngers" },
    { id: "fully-geared",  name: "Fully Geared",      image: "images/badges/fully-geared.png",  how: "Max out all your Scour Gear" },
    { id: "high-roller",   name: "High Roller",       image: "images/badges/high-roller.png",   how: "Reach Casino Level 10" },
    { id: "wheel-of-dawn", name: "Wheel of Dawn",     image: "images/badges/wheel-of-dawn.png", how: "Spin the Daily Wheel on 7 days" },
    { id: "triple-david",  name: "Triple David",      image: "images/badges/triple-david.png",  how: "Line up three Davids in Dawn Slots" },
    { id: "house-rules",   name: "House Rules",       image: "images/badges/house-rules.png",   how: "Host a card table with your own felt on it" },
    { id: "card-shark",    name: "Card Shark",        image: "images/badges/card-shark.png",    how: "Win 25 pots at Dawn Poker or 25 hands at Dawn Jack" },
    { id: "last-standing", name: "Last Dawn Standing", image: "images/badges/last-standing.png", how: "Win a battle in Dawn Wars" },
    { id: "dawn-wars-champ", name: "Dawn Wars Champion", image: "images/badges/dawn-wars-champ.png", how: "Win 10 battles in Dawn Wars" },
    // The Doomsdawn update: Stage 4 and Dawncursion
    { id: "portal-hopper",   name: "Portal Hopper",    image: "images/badges/portal-hopper.png",   how: "Go through the portal to Doomsdawn" },
    { id: "hold-the-line",   name: "Hold the Line",    image: "images/badges/hold-the-line.png",   how: "Stop your first raid in Dawncursion" },
    { id: "unbreakable",     name: "Unbreakable",      image: "images/badges/unbreakable.png",     how: "Stop 50 raids in Dawncursion" },
    { id: "bodyguard-squad", name: "Bodyguard Squad",  image: "images/badges/bodyguard-squad.png", how: "Have 1,000 Protectors standing guard" },
    { id: "charged-up",      name: "Charged Up",       image: "images/badges/charged-up.png",      how: "Power up a Dawn with 25 or more Protectors in the Power Chamber" },
    { id: "time-keeper",     name: "Time Keeper",      image: "images/badges/time-keeper.png",     how: "Have Dawnbius rewind a raid" },
    { id: "doom-ready",      name: "Ready for Doom",   image: "images/badges/doom-ready.png",      how: "Reach the last phase of Doomsdawn" },
    { id: "knockout-artist", name: "Knockout Artist", image: "images/badges/knockout-artist.png", how: "Knock out 50 Dawns in Dawn Wars" },
    { id: "first-ore",     name: "Strike the Earth",  image: "images/badges/first-ore.png",     how: "Dig an ore out of the Dawn Mine" },
    { id: "diamonds",      name: "Dawmonds!",         image: "images/badges/diamonds.png",      how: "Dig out a Dawmond" },
    { id: "crafter",       name: "Crafter",           image: "images/badges/crafter.png",       how: "Craft something at the Crafting Table" },
    { id: "full-diamond",  name: "Suit Up",           image: "images/badges/full-diamond.png",  how: "Craft a full set of Dawmond armor" },
    { id: "deep-dawncraft", name: "Into the Deep",    image: "images/badges/deep-dawncraft.png", how: "Reach the last Dawncraft phase" },
    { id: "full-crew",      name: "Full Crew",        image: "images/badges/full-crew.png",      how: "Fill a crafting table with Dawn Force helpers" },
    { id: "three-tables",   name: "Master Workshop",  image: "images/badges/three-tables.png",   how: "Own 3 crafting tables" },
    { id: "geared-up",      name: "Armed and Ready",  image: "images/badges/geared-up.png",      how: "Wear a sword and all four pieces of armor" },
    { id: "ore-trader",     name: "Ore Trader",       image: "images/badges/ore-trader.png",     how: "Sell 50 ores" },
    { id: "mine-max",       name: "Bedrock",          image: "images/badges/mine-max.png",       how: "Upgrade the Dawn Mine to its last level" },
    { id: "master-crafter", name: "Master Crafter",   image: "images/badges/master-crafter.png", how: "Craft every tool, weapon and piece of armor" },
    { id: "shareholder",   name: "Shareholder",       image: "images/badges/shareholder.png",   how: "Buy shares on the Dawn Stock Exchange" },
    { id: "dawn-street",   name: "Wolf of Dawn Street", image: "images/badges/dawn-street.png", how: "Sell shares for a profit 10 times" },
    { id: "dawnverse",     name: "End of the Dawnverse", image: "images/badges/dawnverse.png",  how: "Reach the last Dawnverse phase" },
    { id: "level-500",     name: "Level 500",         image: "images/badges/level-500.png",     how: "Reach level 500" },
    { id: "level-1000",    name: "Level 1,000",       image: "images/badges/level-1000.png",    how: "Reach level 1,000" },
    { id: "level-5000",    name: "Level 5,000",       image: "images/badges/level-5000.png",    how: "Reach level 5,000" },
    { id: "level-10000",   name: "Level 10,000",      image: "images/badges/level-10000.png",   how: "Reach level 10,000" },
    { id: "force",         name: "Army of Dawns",     image: "images/badges/force.png",         how: "Have 1,000 Dawns in the Dawn Force" },
    { id: "collectors",    name: "Big Collector",     image: "images/badges/collectors.png",    how: "Make 500 collectors" },
    { id: "style",         name: "Dressed to Impress", image: "images/badges/style.png",        how: "Own 10 items from the Store" },
    // the Arcade
    { id: "arcade-coin",      name: "Insert Coin",       image: "images/badges/arcade-coin.png",      how: "Play a game in the Arcade" },
    { id: "arcade-dawnman",   name: "Dawn-Man Master",   image: "images/badges/arcade-dawnman.png",   how: "Clear 3 boards in Dawn-Man" },
    { id: "arcade-ghosts",    name: "Ghostbuster",       image: "images/badges/arcade-ghosts.png",    how: "Eat 50 Dawn Ghosts in Dawn-Man" },
    { id: "arcade-invaders",  name: "Earth Defender",    image: "images/badges/arcade-invaders.png",  how: "Clear 5 waves in Dawn Invaders" },
    { id: "arcade-dawnout",   name: "Brick Breaker",     image: "images/badges/arcade-dawnout.png",   how: "Clear 3 walls in Dawnout" },
    { id: "arcade-dawntris",  name: "Dawntris Pro",      image: "images/badges/arcade-dawntris.png",  how: "Clear 100 lines in Dawntris" },
    { id: "arcade-snake",     name: "Longest Dawn",      image: "images/badges/arcade-snake.png",     how: "Grow Dawn Snake to 40 long" },
    { id: "arcade-champion",  name: "Arcade Champion",   image: "images/badges/arcade-champion.png",  how: "Finish every Arcade challenge" },
    { id: "dawnpocalypse", name: "Dawnpocalypse",     image: "images/badges/dawnpocalypse.png", how: "Was there when the Dawns went infinite", gift: true },
    { id: "og-designer", name: "OG Dawn Designer",     image: "images/badges/og-dawn-designer.png", how: "The original Dawn designer", gift: true },
  ],
  // THE REFUND ALERT: everyone else who got David Dust back sees this once, then what they got
  refundAlert: {
    title: "David Upgrades Reworked",
    text: "All David clicks, helpers, and boosts have been reworked and reset due to progression balancing issues. You've been reimbursed for the David Dust you spent on them, so you can buy the new versions. Thank you for understanding!",
    button: "Okay",
  },
  // THE DAVID ALERT: anyone who had David upgrades when they were capped at level 5 and made more expensive sees this once
  davidAlert: {
    title: "David Upgrades Changed",
    text: "David's clicks, helpers, and boosts have been changed: David clicks and helpers now only go up to level 5, and all David upgrades cost a lot more. Your David upgrades have been removed, and you've been refunded all the David Dust you spent on them.",
    button: "Okay",
  },
  // David Dust refunded for each removed David upgrade a player had unlocked (what it used to cost)
  davidRefund: { d1: 1e6, d2: 1e8, d3: 5e9, d7: 2e11, d8: 1e13, d4: 1e6, d5: 1e8, d6: 5e9, d9: 2e11, d10: 1e13 },

  /* DAVID STORE UPGRADES (after Dawnos): "unlock" = the David Dust it costs in the David Store; then it shows up in the Click or
     Helpers tab, where you level it up with Dawns: each level costs "cost" Dawns ("growth" times more each level).
     Each level adds ("times" - 1) to its multiplier (1.005 = +0.5% a level); it never multiplies on itself, so it can't run away.
     Click ones make every click stronger (the Dawnverse clicks' share too); helper ones make helpers and the Dawnverse helpers' support stronger.
     They're a bonus: the game is balanced without them, and they make it a bit faster. */
  // Each one only goes up to level davidMax, and they're very expensive (in David Dust to unlock, in Dawns to level up).
  /* EVENTS: limited-time events. While one is on, everything you earn is multiplied by "times" (Dawns from clicks and every second,
     David Dust, Compound D and XP). Challenges give Shop Coupons, spent on the event's coupon items in the Store or on the event page.
     Times are UTC: New Dawnyears runs from Dec 28 at 11:00 AM to Jan 2 at 11:59 PM, Indiana time.
     A challenge only shows once you can do it ("need"); everything here works on a computer, a phone or a tablet. */
  /* ITEMS YOU EARN (cosmetics.js, gift: true): each is yours once you do what "how" says (core.js: EARN_RULES), and shows in your Locker */
  earnLooks: [
    { look: "banner-assembled", how: "Transform all seven Dawns of The Adawngers" },
    { look: "banner-scour-master", how: "Max out all your Scour Gear" },
    { look: "felt-high-roller", how: "Reach Casino Level 10" },
    { look: "deck-royal-flush", how: "Reach Casino Level 20" },
    { look: "deck-triple-david", how: "Line up three Davids in Dawn Slots" },
    { look: "fx-jackpot", how: "Land on the Daily Wheel's jackpot" },
    { look: "banner-last-standing", how: "Win a battle in Dawn Wars" },
    { look: "cursor-dawn-slap", how: "Reach Battle Level 5" },
    { look: "fx-knockout", how: "Knock out 50 Dawns in Dawn Wars" },
    { look: "felt-battlefield", how: "Reach Battle Level 10" },
    { look: "deck-card-shark", how: "Win 25 pots at Dawn Poker or 25 hands at Dawn Jack" },
    { look: "felt-crystal-caverns", how: "Dig down to the Crystal Caverns in the Dawn Mine" },
    { look: "deck-dawn-core", how: "Dig down to the Dawn Core in the Dawn Mine" },
    { look: "banner-the-deep", how: "Dig down Below the Dawnverse in the Dawn Mine" },
  ],
  /* BATTLE: Dawn Wars, a battle royale against other players (and bot Dawns), on the Pi (battle.py). Your own Battle Level from Battle XP.
     David Dust is in seconds of your own David Dust (at least 100K a second). */
  battle: {
    dust: { win: 1200, second: 400, third: 200, kill: 60, played: 0 },   // (nothing just for playing: win, place or knock Dawns out)
    xp: { played: 40, kill: 25, win: 160, top3: 60, base: 150, step: 60, max: 100, dustEvery: 300 },
    // SUPER DAWN BROS (bros.js), the 1v1 fight: David Dust (seconds) for winning (less against a bot Dawn) and each knockout against a
    // player (none against a bot), and Battle XP for the same Battle Level. Nothing just for playing.
    duel: { dust: { win: 500, winBot: 120, ko: 40 }, xp: { played: 30, win: 110, ko: 15 } },
    /* DAWNBIE SIEGE (dawnbies.js): a 2D survival mode against waves of Dawnbies, played right here (no Pi needed). Pick a Dawn (each
       with her own ability) and a weapon. Weapons level up from playing them: better stats each level, and perk slots to fill.
       Pays David Dust and Compound D (seconds of your own, like the main game) for the waves you survive, and Battle XP. */
    zb: {
      dust: { wave: 14, kill: .6, most: 2400 },   // (seconds of David Dust)
      cd: { wave: 10, most: 900 },                // (seconds of Compound D, only once you make it)
      xp: { wave: 7, most: 350 },                 // (Battle XP)
      hpPerLevel: 0.1,   // (your Dawn's health: her base health, plus this much of it for every level she has in the game's My Dawns)
      dawns: [
        { id: "dawn", my: "normal", name: "Dawn", image: "images/dawn-normal.jpg", hp: 100, speed: 250, ability: "Dawn Dash", text: "Dash through the horde, hurting every Dawnbie in your path", cd: 5 },
        { id: "kid", my: "kid", name: "Kid Dawn", image: "images/dawn-kid.jpg", hp: 80, speed: 285, ability: "Tantrum", text: "A stomping shockwave that knocks every nearby Dawnbie back", cd: 7 },
        { id: "ku", my: "dawnku", name: "Dawnku", image: "images/dawnku.jpg", hp: 110, speed: 240, ability: "Kamehawn", text: "A huge beam that tears through a whole line of Dawnbies", cd: 9 },
        { id: "heis", my: "dawnsenberg", name: "Dawnsenberg", image: "images/dawn-dawnsenberg.jpg", hp: 95, speed: 245, ability: "Crystal Storm", text: "Blue crystals rain down on the Dawnbies around you", cd: 10 },
        { id: "temu", my: "temu", name: "Temu Dawn", image: "images/temu-dawn-still.jpg", hp: 90, speed: 255, ability: "Temu Lasers", text: "Two lasers sweep all the way around you", cd: 8 },
      ],
      guns: [
        { id: "blaster", name: "Dawn Blaster", col: "#ffd34a", dmg: 24, rate: 4.2, speed: 820, shots: 1, spread: 0, size: 6, text: "Steady bolts of Dawn energy" },
        { id: "scatter", name: "David Dust Scatter", col: "#ff9a2e", dmg: 11, rate: 1.6, speed: 700, shots: 6, spread: .5, size: 5, range: .45, text: "Six shards at once. Brutal up close" },
        { id: "rifle", name: "Dawnchine Gun", col: "#7dffa8", dmg: 10, rate: 11, speed: 900, shots: 1, spread: .09, size: 4, text: "Dawn's machine gun. Never stops" },
        { id: "launcher", name: "David Stone Launcher", col: "#c084fc", dmg: 45, rate: 1.1, speed: 560, shots: 1, spread: 0, size: 9, boom: 90, text: "Exploding David Stones for crowds" },
      ],
      // weapon levels: Weapon XP from kills and waves with it; each level adds damage and fire rate, and some levels open a perk slot
      level: { max: 20, base: 80, grow: 1.35, dmg: .08, rate: .025, slots: [3, 7, 12, 18] },
      perks: [
        { id: "frost", name: "Frost Dust", at: 2, text: "Hits slow Dawnbies down" },
        { id: "pierce", name: "Piercing", at: 4, text: "Shots go through one more Dawnbie" },
        { id: "vamp", name: "Dawn Drain", at: 5, text: "Heal a little with every knockout" },
        { id: "burn", name: "Dawn Fire", at: 6, text: "Hits set Dawnbies on fire" },
        { id: "multi", name: "Extra Shot", at: 8, text: "Fire one more shot each time" },
        { id: "big", name: "Big Shots", at: 9, text: "Bigger shots that hit harder" },
        { id: "crit", name: "Critical Dawn", at: 11, text: "Some hits deal triple damage" },
        { id: "chain", name: "Chain Spark", at: 13, text: "Hits can arc to another Dawnbie" },
        { id: "bounce", name: "Ricochet", at: 15, text: "Shots bounce off the walls" },
        { id: "nova", name: "Dawnbie Pop", at: 17, text: "Knocked-out Dawnbies explode" },
      ],
    },
    bots: [["Kid Dawn", "images/dawn-kid.jpg"], ["Old Dawn", "images/dawn-old.jpg"], ["Man Dawn", "images/dawn-man.jpg"], ["Dawnsenberg", "images/dawn-dawnsenberg.jpg"],
      ["Dawnku", "images/dawnku.jpg"], ["Dewghie", "images/dewghie.jpg"], ["Temu Dawn", "images/temu-dawn-still.jpg"], ["Dawnbie", "images/v2/dawncraft/dawnbie.jpg"],
      ["Dawnlander", "images/dawnlander.jpg"], ["Queen Mawn", "images/queen-mawn.jpg"], ["Dawn God", "images/dawnku-red.jpg"], ["Dawnbob", "images/dawnbob.jpg"]],
  },
  /* THE CASINO (after Dawnos, in place of the Arcade and Dawn Poker buttons): the arcade, the card tables, the Daily Wheel and Dawn Slots.
     Amounts of David Dust are in seconds of your own David Dust (at least 100K a second), so they keep up with you. */
  casino: {
    // YOUR CASINO LEVEL: Casino XP for playing (for: XP for each of these), and its own levels (base + step × (level − 1) XP each).
    // Each level: "tokens" Dawn Tokens plus one more every "tokensEvery" levels, and every 5th level dustEvery5 × level seconds of David Dust
    xp: { base: 120, step: 40, max: 100, tokens: 1, tokensEvery: 10, dustEvery5: 120,
      for: { wheel_spins: 40, wheel_jackpots: 30, sl_spins: 8, sl_wins: 6, played: 15, pk_hands: 12, pk_wins: 10, bj_rounds: 12, bj_blackjacks: 10, challenge: 50, daily: 20 } },
    // THE DAILY WHEEL: one spin a day (a new one at midnight, your time), for a few minutes of David Dust. Its 8 prizes change every day,
    // and it levels up as you get further through the game (cooler prizes, and the wheel's own items at levels 2 to 5)
    wheel: {
      cost: 300,
      levels: [
        { name: "Bronze Wheel", need: "Beat Dawnos", color: "#c07a3a" },
        { name: "Silver Wheel", need: "Reach Phase 7 of Verse 1", color: "#b8c4d6" },
        { name: "Gold Wheel", need: "Reach Verse 2", color: "#f2c14e" },
        { name: "Dawnium Wheel", need: "Reach The Dawnhogs (Verse 2, Stage 2)", color: "#7dd3fc" },
        { name: "David Wheel", need: "Reach The Adawngers (Verse 2, Stage 3)", color: "#c084fc" },
      ],
      // what each slice can be, by level (n: Dawn Tokens; dust / dawns: seconds of your David Dust / Dawns). w: how likely
      prizes: [
        { kind: "tokens", n: [1, 3], w: 22 }, { kind: "tokens", n: [3, 5], w: 9, from: 2 }, { kind: "tokens", n: [6, 10], w: 4, from: 4 },
        { kind: "dust", secs: [240, 480], w: 22 }, { kind: "dust", secs: [600, 1200], w: 10, from: 2 }, { kind: "dust", secs: [1800, 3600], w: 4, from: 3 },
        { kind: "dawns", secs: [900, 1800], w: 14 }, { kind: "dawns", secs: [3600, 7200], w: 6, from: 3 },
        { kind: "look", w: 2, from: 2 },   // the jackpot: one of the wheel's own items you don't have yet (or a big pile of David Dust)
      ],
      jackpotDust: 7200,
    },
    // DAWN SLOTS: 1 Dawn Token a spin, plus your bet in David Dust (a bet is "bet" seconds of your David Dust, times what you pick)
    slots: {
      bet: 20, bets: [1, 2, 5, 10, 25],
      symbols: [
        { id: "dawn", name: "Dawn", image: "images/dawn-normal.jpg", w: 6, three: 8 },
        { id: "kid", name: "Kid Dawn", image: "images/dawn-kid.jpg", w: 5, three: 10 },
        { id: "old", name: "Old Dawn", image: "images/dawn-old.jpg", w: 4, three: 18 },
        { id: "dawnsenberg", name: "Dawnsenberg", image: "images/dawn-dawnsenberg.jpg", w: 3, three: 36, two: 1 },
        { id: "gem", name: "David Stone", w: 2, three: 100, two: 2 },
        { id: "david", name: "David", image: "images/david.png", w: 1, three: 300, two: 5, one: 1 },
      ],
    },
  },
  events: [
    { id: "newdawn", name: "New Dawnyears", from: "2026-12-28T16:00:00Z", to: "2027-01-03T04:59:59Z", times: 1.5,
      blurb: "Ring in the new year with Dawn: everything you earn is boosted, the Seasonal Store has new items, and challenges give Shop Coupons.",
      // Shop Coupons can also buy a Store discount: each "cost" coupons takes "step"% off everything in the Store that costs Dawns or
      // David Dust, up to "most"%. Coupon items keep their coupon price. The discount ends with the event.
      discount: { step: 5, most: 50, cost: 1 },
      /* challenges open over the event ("day": days after it starts, 0 = right away), and progress only counts from when one opens,
         so they can't all be done on the first day. "daily": count the days you did it at least that many times.
         Upgrades count each purchase (buying x10 or Max is one), not each level bought. */
      challenges: [
        // everyone
        { id: "nd-clicks1", area: "Clicking", name: "First Taps of the Year", desc: "Click Dawn 2,500 times.", stat: "clicks", goal: 2500, coupons: 1, day: 0 },
        { id: "nd-clicks2", area: "Clicking", name: "Countdown Clicker", desc: "Click Dawn 25,000 times.", stat: "clicks", goal: 25000, coupons: 3, day: 1 },
        { id: "nd-levels1", area: "Levels", name: "Level Up the Year", desc: "Gain 50 levels.", stat: "levels", goal: 50, coupons: 1, day: 0 },
        { id: "nd-levels2", area: "Levels", name: "Climbing Into 2027", desc: "Gain 300 levels.", stat: "levels", goal: 300, coupons: 3, day: 2 },
        { id: "nd-buys1", area: "Upgrades", name: "Shopping Spree", desc: "Buy Click, Helper or Boost upgrades 75 times.", stat: "buys", goal: 75, coupons: 1, day: 0 },
        { id: "nd-buys2", area: "Upgrades", name: "Resolution: More Upgrades", desc: "Buy Click, Helper or Boost upgrades 400 times.", stat: "buys", goal: 400, coupons: 2, day: 2 },
        { id: "nd-time", area: "Playing", name: "Stay Up Till Midnight", desc: "Play for 3 hours.", stat: "time", goal: 10800, coupons: 2, day: 1 },
        { id: "nd-days", area: "Playing", name: "Every Day of the New Year", desc: "Play on 5 different days during the event.", stat: "days", goal: 5, coupons: 3, day: 0 },
        { id: "nd-chat", area: "Chat", name: "Happy New Dawn!", desc: "Send a message in Global Chat on 3 different days.", stat: "chat", daily: 1, goal: 3, coupons: 1, need: "name", day: 0 },
        // after Dawnos
        { id: "nd-look", area: "Store", name: "New Year, New Look", desc: "Buy 3 items in the Store.", stat: "looks", goal: 3, coupons: 1, need: "dawnos", day: 1 },
        { id: "nd-arcade1", area: "Arcade", name: "Arcade Night", desc: "Play 5 arcade games.", stat: "arcade", goal: 5, coupons: 1, need: "dawnos", day: 0 },
        { id: "nd-arcade2", area: "Arcade", name: "Arcade Regulars", desc: "Play 2 or more arcade games on 4 different days.", stat: "arcade", daily: 2, goal: 4, coupons: 2, need: "dawnos", day: 1 },
        { id: "nd-stocks", area: "Stocks", name: "New Year's Portfolio", desc: "Make 3 or more stock trades on 3 different days.", stat: "trades", daily: 3, goal: 3, coupons: 2, need: "dawnos", day: 0 },
        { id: "nd-poker", area: "Poker", name: "Card Nights", desc: "Play 5 or more hands of poker on 3 different days.", stat: "poker", daily: 5, goal: 3, coupons: 2, need: "poker", day: 1 },
        // Dawnku and the Dawnverse
        { id: "nd-farm", area: "Aura Farm", name: "Fresh Auras", desc: "Start 12 farms in the Aura Farm.", stat: "farms", goal: 12, coupons: 2, need: "ku", day: 0 },
        { id: "nd-recruit", area: "Dawn Force", name: "Recruiting Season", desc: "Recruit 250 Dawns into the Dawn Force.", stat: "recruits", goal: 250, coupons: 2, need: "verse", day: 1 },
        { id: "nd-inject", area: "Compound D", name: "A Fresh Dose", desc: "Boost a Dawn with Compound D.", stat: "injects", goal: 1, coupons: 2, need: "inject", day: 2 },
        { id: "nd-phase", area: "Dawnverse", name: "Into the Next Phase", desc: "Phase Up once.", stat: "phases", goal: 1, coupons: 3, need: "phase", day: 2 },
        // Verse 2
        { id: "nd-charge", area: "Power Chamber", name: "Fully Charged for 2027", desc: "Put Dawns in Power Chamber stations 20 times.", stat: "charges", goal: 20, coupons: 2, need: "v2", day: 1 },
        { id: "nd-dig", area: "Dawn Mine", name: "Mining the New Year", desc: "Dig up 300 ores in the Dawn Mine.", stat: "dug", goal: 300, coupons: 2, need: "v2", day: 0 },
        // the final challenge: claim all the others you can see, and Grape Dawn joins your Dawn Force
        { id: "nd-final", area: "Grand Finale", name: "Grape Expectations", desc: "Claim every other New Dawnyears challenge open to you.", final: true, dawn: "grape", coupons: 0, need: "verse" },
        { id: "nd-craft", area: "Dawn Mine", name: "Crafted Resolutions", desc: "Craft 6 things at a Crafting Table.", stat: "crafts", goal: 6, coupons: 2, need: "v2", day: 1 },
      ] },
    /* INTO THE NEW DAWNYEAR (Jan 3 at 10:00 AM to Jan 17 at 11:59 PM, Indiana time): an event with a PASS. Everything you do while it's on
       earns pass XP ("xp": XP for each one of that stat; "active" is a second of actually playing, so a tab left open doesn't count;
       "days": each day you play during it). No daily limits. Tier k (from 0) costs "base" + "step" x k XP: 11,080 XP for all 40.
       Tuned with a simulated hour of steady play: about 7 to 8 days at two hours a day for an average player (a little sooner in
       Verse 2), and about 12 to 13 days at one hour a day, so it can be finished well inside the two weeks.
       Rewards: "look" (a pass-only item that can't be bought), "dawns"/"dust" (that many seconds of what you make right now),
       "tokens" (Dawn Tokens) and "badge". Tiers you reached but didn't claim are given to you when the event ends. */
    { id: "intonew", name: "Into the New Dawnyear", from: "2027-01-03T15:00:00Z", to: "2027-01-18T04:59:59Z", times: 1,
      blurb: "The New Dawnyear Pass is here! Everything you do in Dawn Clicker earns pass XP. Level up the pass for rewards you can't get anywhere else.",
      challenges: [],
      pass: { name: "New Dawnyear Pass", base: 160, step: 6,
        xp: { active: 0.1, clicks: 0.034, buys: 0.12, levels: 0.15, recruits: 0.05, phases: 100, arcade: 15, farms: 8, dug: 1, crafts: 10, charges: 8, trades: 3, poker: 3, looks: 25, injects: 50, chat: 10, days: 300 },
        tiers: [
        { dawns: 1800 }, { tokens: 10 }, { look: "fx-pass-confetti" }, { look: "border-pass-countdown" },
        { dust: 1200 }, { look: "style-pass-champagne" }, { dawns: 3600 }, { look: "bg-pass-firstlight" },
        { tokens: 15 }, { look: "cursor-pass-horn" }, { dust: 2400 }, { look: "banner-pass-into" },
        { dawns: 7200 }, { look: "border-pass-gilded" }, { tokens: 20 }, { look: "fx-pass-clock" },
        { dust: 3600 }, { dawns: 10800 }, { tokens: 25 }, { look: "style-pass-frostfire" },
        { dust: 5400 }, { look: "bg-pass-ballroom" }, { dawns: 14400 }, { look: "banner-pass-year" },
        { tokens: 30 }, { look: "cursor-pass-key" }, { dust: 7200 }, { look: "border-pass-crown" },
        { dawns: 18000 }, { look: "fx-pass-starfall" }, { tokens: 40 }, { dust: 10800 },
        { dawns: 21600 }, { look: "style-pass-aurora" }, { tokens: 50 }, { dust: 14400 },
        { dawns: 28800 }, { look: "bg-pass-dawn2027" }, { dust: 21600 }, { look: "banner-pass-legend", badge: "pass-legend" },
        ] } },
  ],
  davidMax: 5,
  afkTimes: 1,   // AFK MODE: how much of normal you earn while it's on (all of it)
  davidUps: [
    { id: "d1",  name: "David's Fist",          icon: "hand",     type: "click",   times: 1.02,  unlock: 2e7, cost: 1e25, growth: 12 },
    { id: "d2",  name: "David's Grip",          icon: "glove",    type: "click",   times: 1.025, unlock: 1e8, cost: 1e29, growth: 12 },
    { id: "d3",  name: "David's Lightning",     icon: "bolt",     type: "click",   times: 1.03,  unlock: 5e8, cost: 1e33, growth: 12 },
    { id: "d7",  name: "David's Thunderclap",   icon: "burst",    type: "click",   times: 1.04,  unlock: 2.5e9, cost: 1e37, growth: 12 },
    { id: "d8",  name: "David's Infinity Hand", icon: "infinity", type: "click",   times: 1.05,  unlock: 1.2e10, cost: 1e41, growth: 12 },
    { id: "d4",  name: "David's Helpers",       icon: "people",   type: "helpers", times: 1.02,  unlock: 2e7, cost: 1e25, growth: 12 },
    { id: "d5",  name: "David's Workshop",      icon: "factory",  type: "helpers", times: 1.025, unlock: 1e8, cost: 1e29, growth: 12 },
    { id: "d6",  name: "David's City",          icon: "city",     type: "helpers", times: 1.03,  unlock: 5e8, cost: 1e33, growth: 12 },
    { id: "d9",  name: "David's Rocket Fleet",  icon: "rocket",   type: "helpers", times: 1.04,  unlock: 2.5e9, cost: 1e37, growth: 12 },
    { id: "d10", name: "David's Galaxy",        icon: "planet",   type: "helpers", times: 1.05,  unlock: 1.2e10, cost: 1e41, growth: 12 },
  ],

  /* DAVID'S BOOSTS (after Dawnos): bought once in the David Store with David Dust, then they show in the Boosts tab and stay on.
     "type": "all" = everything earns more, "click" = Dawns per click, "helpers" = helpers earn more,
     "force" = the Dawn Force earns more, "share" = each click also earns this share of your Dawns per second. */
  // (Like the upgrades, they're a bonus on top of a balanced game, so they're small.)
  davidBoosts: [
    { id: "db1",  name: "David's Blessing",  icon: "sun",      type: "all",     amount: 1.05, cost: 3e6 },
    { id: "db2",  name: "David's Knuckles",  icon: "hand",     type: "click",   amount: 1.15, cost: 7e6 },
    { id: "db3",  name: "Dawn Force Drills", icon: "people",   type: "force",   amount: 1.08, cost: 1.6e7 },
    { id: "db4",  name: "David's Toolbelt",  icon: "hammer",   type: "helpers", amount: 1.15, cost: 4e7 },
    { id: "db5",  name: "David's Crown",     icon: "star",     type: "all",     amount: 1.06, cost: 9e7 },
    { id: "db6",  name: "David's Bond",      icon: "link",     type: "share",   amount: 0.02, cost: 2e8 },
    { id: "db7",  name: "David's Army",      icon: "people",   type: "force",   amount: 1.1,  cost: 5e8 },
    { id: "db8",  name: "David's Hammer",    icon: "burst",    type: "click",   amount: 1.2,  cost: 1.2e9 },
    { id: "db9",  name: "David's Sunrise",   icon: "sun",      type: "all",     amount: 1.08, cost: 2.5e9 },
    { id: "db10", name: "Endless David",     icon: "infinity", type: "all",     amount: 1.1,  cost: 6e9 },
  ],
  // David Dust refunded for each removed David's Boost a player had bought (what it cost)
  davidBoostRefund: { db1: 2e6, db2: 8e6, db3: 4e7, db4: 2e8, db5: 1e9, db6: 6e9, db7: 4e10, db8: 3e11, db9: 2e12, db10: 2e13 },

  /* STORE (after beating Dawnos): the items and prices are in cosmetics.js.
     The Shop sells for Dawns; the David Store sells its own animated items for David Dust. */
  store: { name: "Store", shop: "Shop", david: "David Store", seasonal: "Seasonal",
    priceTimes: 3 },   // every price in cosmetics.js is multiplied by this (raise it to make the Store harder)


  /* CLICK: "adds" = extra Dawns per click. */
  click: [
    { id: "c1", name: "Dawn Tap",     icon: "hand",  cost: 15,   growth: 1.28, adds: 1,    image: "" },
    { id: "c2", name: "Dawn Grip",    icon: "glove", cost: 500,  growth: 1.28, adds: 6,   image: "" },
    { id: "c3", name: "Dawn Spark",   icon: "bolt",  cost: 12e3, growth: 1.28, adds: 45,  image: "" },
    { id: "c4", name: "Daybreak Dawn", icon: "burst", cost: 3e5,  growth: 1.28, adds: 600, image: "" },
    { id: "c5", name: "Dawn Level-Up", icon: "star", cost: 1e7, growth: 1.28, adds: 12e3,  image: "" },
    { id: "c6", name: "Hand of Dawn", icon: "sun",   cost: 6e8,  growth: 1.28,  adds: 4e5,  image: "" },
    // THE DAWNVERSE CLICKS (after Dawnos): each shows up once Dawn reaches Dawnverse stage "verse". Every level makes each click
    // also earn "share" of your Dawns per second (0.002 = 0.2% per level), so clicking keeps up with everything else.
    { id: "c7",  name: "Dawnverse Tap",   icon: "hand",  cost: 5e16, growth: 1.25, adds: 0, share: 0.005, verse: 0, image: "" },
    { id: "c8",  name: "Serum Fist",      icon: "glove", cost: 1e20, growth: 1.25, adds: 0, share: 0.006, verse: 3, image: "" },
    { id: "c9",  name: "Butcher Chop",    icon: "bolt",  cost: 1e22, growth: 1.25, adds: 0, share: 0.015, verse: 6, image: "" },
    { id: "c10", name: "Dawnlander Slam", icon: "burst", cost: 5e23, growth: 1.25, adds: 0, share: 0.02, verse: 9, image: "" },
    { id: "c11", name: "Dawnku Kick",     icon: "star",  cost: 2e18, growth: 1.25, adds: 0, share: 0.004, verse: 1, image: "" },
    { id: "c12", name: "Milk Splash",     icon: "sun",   cost: 2e22, growth: 1.25, adds: 0, share: 0.01, verse: 5, image: "" },
    { id: "c13", name: "Railway Punch",   icon: "glove", cost: 2e24, growth: 1.25, adds: 0, share: 0.015, verse: 8, image: "" },
    { id: "c14", name: "Soldier Strike",  icon: "bolt",  cost: 1e26, growth: 1.25, adds: 0, share: 0.02, verse: 11, image: "" },
    { id: "c15", name: "Verse Breaker",   icon: "burst", cost: 1e28, growth: 1.25, adds: 0, share: 0.025, verse: 12, image: "" },
    // The Dawnhogs (Verse 2, Stage 2): "v2" = the Verse 2 phase they show up at
    { id: "c16", name: "Spin Dash",       icon: "burst", cost: 1e36, growth: 1.25, adds: 0, share: 0.03, v2: 11, image: "" },
    { id: "c17", name: "Homing Attack",   icon: "bolt",  cost: 2e37, growth: 1.25, adds: 0, share: 0.035, v2: 13, image: "" },
    { id: "c18", name: "Chaos Spear",     icon: "star",  cost: 3e38, growth: 1.25, adds: 0, share: 0.04, v2: 15, image: "" },
    // The Adawngers (Verse 2, Stage 3)
    { id: "c19", name: "Hero Punch",      icon: "hand",  cost: 5e39, growth: 1.25, adds: 0, share: 0.045, v2: 16, image: "" },
    { id: "c20", name: "Power Strike",    icon: "burst", cost: 8e40, growth: 1.25, adds: 0, share: 0.05, v2: 18, image: "" },
    { id: "c21", name: "Stone Smash",     icon: "bolt",  cost: 1.5e42, growth: 1.25, adds: 0, share: 0.055, v2: 20, image: "" },
    { id: "c22", name: "Final Blow",      icon: "star",  cost: 3e43, growth: 1.25, adds: 0, share: 0.06, v2: 22, image: "" },
    // Doomsdawn (Verse 2, Stage 4)
    { id: "c23", name: "Web Sling",       icon: "hand",  cost: 6e44, growth: 1.25, adds: 0, share: 0.065, v2: 24, image: "" },
    { id: "c24", name: "Optic Punch",     icon: "burst", cost: 1.2e46, growth: 1.25, adds: 0, share: 0.07, v2: 27, image: "" },
    { id: "c25", name: "Doom Breaker",    icon: "bolt",  cost: 2.4e47, growth: 1.25, adds: 0, share: 0.075, v2: 30, image: "" },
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
    // THE DAWNVERSE HELPERS (after Dawnos): each shows up once Dawn reaches Dawnverse stage "verse" (0 = right after Dawnos).
    // They don't earn Dawns themselves: every level makes the whole Dawn Force (its Dawns AND the Compound D its collectors find)
    // "support" stronger (0.01 = +1% per level, added up; Kid Dawn's and Dawnfront's helper abilities make it stronger too).
    { id: "h11", name: "Dawnverse Outpost", icon: "city",    cost: 3e16, growth: 1.15, perSecond: 0, support: 0.004, verse: 0, image: "" },
    { id: "h12", name: "Milk Bar",          icon: "people",  cost: 1e19, growth: 1.15, perSecond: 0, support: 0.005, verse: 2, image: "" },
    { id: "h13", name: "Dawn Dojo",         icon: "burst",   cost: 1e21, growth: 1.15, perSecond: 0, support: 0.006, verse: 4, image: "" },
    { id: "h14", name: "Serum Lab",         icon: "flask",   cost: 5e22, growth: 1.15, perSecond: 0, support: 0.008, verse: 6, image: "" },
    { id: "h15", name: "Dawn Railway",      icon: "rocket",  cost: 1e24, growth: 1.15, perSecond: 0, support: 0.01, verse: 8, image: "" },
    { id: "h16", name: "Dawnverse Core",    icon: "planet",  cost: 3e25, growth: 1.15, perSecond: 0, support: 0.012, verse: 10, image: "" },
    { id: "h17", name: "Dawnku Gym",        icon: "person",  cost: 5e17, growth: 1.15, perSecond: 0, support: 0.003, verse: 1, image: "" },
    { id: "h18", name: "Dewghie Diner",     icon: "factory", cost: 2e20, growth: 1.15, perSecond: 0, support: 0.004, verse: 3, image: "" },
    { id: "h19", name: "Dawniko Studio",    icon: "hammer",  cost: 2e22, growth: 1.15, perSecond: 0, support: 0.006, verse: 5, image: "" },
    { id: "h20", name: "Mawn Palace",       icon: "city",    cost: 3e24, growth: 1.15, perSecond: 0, support: 0.009, verse: 9, image: "" },
    { id: "h21", name: "Soldier Barracks",  icon: "people",  cost: 1e26, growth: 1.15, perSecond: 0, support: 0.011, verse: 11, image: "" },
    { id: "h22", name: "Dawnverse Gate",    icon: "ring",    cost: 2e27, growth: 1.15, perSecond: 0, support: 0.013, verse: 12, image: "" },
    // The Dawnhogs (Verse 2, Stage 2)
    { id: "h23", name: "Ring Collector",    icon: "ring",    cost: 5e35, growth: 1.15, perSecond: 0, support: 0.015, v2: 11, image: "" },
    { id: "h24", name: "Tawn's Workshop",   icon: "hammer",  cost: 1e37, growth: 1.15, perSecond: 0, support: 0.017, v2: 13, image: "" },
    { id: "h25", name: "Emerald Shrine",    icon: "city",    cost: 2e38, growth: 1.15, perSecond: 0, support: 0.02, v2: 15, image: "" },
    // The Adawngers (Verse 2, Stage 3)
    { id: "h26", name: "Hero Headquarters", icon: "city",    cost: 2e39, growth: 1.15, perSecond: 0, support: 0.022, v2: 16, image: "" },
    { id: "h27", name: "Training Grounds",  icon: "people",  cost: 4e40, growth: 1.15, perSecond: 0, support: 0.024, v2: 18, image: "" },
    { id: "h28", name: "Sky Fortress",      icon: "rocket",  cost: 8e41, growth: 1.15, perSecond: 0, support: 0.026, v2: 20, image: "" },
    { id: "h29", name: "Stone Vault",       icon: "planet",  cost: 1.5e43, growth: 1.15, perSecond: 0, support: 0.028, v2: 22, image: "" },
    // Doomsdawn (Verse 2, Stage 4)
    { id: "h30", name: "Protector Barracks", icon: "people", cost: 3e44, growth: 1.15, perSecond: 0, support: 0.03, v2: 24, image: "" },
    { id: "h31", name: "Sunken Outpost",     icon: "city",   cost: 6e45, growth: 1.15, perSecond: 0, support: 0.032, v2: 27, image: "" },
    { id: "h32", name: "Time Vault",         icon: "planet", cost: 1.2e47, growth: 1.15, perSecond: 0, support: 0.034, v2: 30, image: "" },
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
    // THE DAWNVERSE BOOSTS (after Dawnos): bought once, each shows up at Dawnverse stage "verse".
    // New types: "force" = the Dawn Force earns more (its Dawns and the Compound D its collectors find), "cd" = collectors find more Compound D.
    { id: "b19", name: "Dawnverse Rally",   icon: "sun",      cost: 1e19,   type: "all",   amount: 1.5,  verse: 1,  image: "" },
    { id: "b20", name: "Serum Recipe",      icon: "flask",    cost: 6e19,   type: "cd",    amount: 1.5,  verse: 2,  image: "" },
    { id: "b21", name: "Force Drills",      icon: "people",   cost: 3e20,   type: "force", amount: 1.5,  verse: 3,  image: "" },
    { id: "b22", name: "Helping Hands",     icon: "link",     cost: 2e21,   type: "share", amount: 0.05, verse: 4,  image: "" },
    { id: "b23", name: "Milk Run",          icon: "rocket",   cost: 5e22,   type: "cd",    amount: 1.5,  verse: 6,  image: "" },
    { id: "b24", name: "Dawn Discipline",   icon: "hammer",   cost: 1.5e24, type: "force", amount: 1.5,  verse: 8,  image: "" },
    { id: "b25", name: "Dawnverse Unity",   icon: "star",     cost: 1e25,   type: "all",   amount: 1.5,  verse: 10, image: "" },
    { id: "b26", name: "Last Push",         icon: "burst",    cost: 2e26,   type: "cd",    amount: 1.5,  verse: 11, image: "" },
    { id: "b27", name: "Dawnku Spirit",     icon: "sun",      cost: 3e17,   type: "all",   amount: 1.25, verse: 0,  image: "" },
    { id: "b28", name: "Compound Still",    icon: "flask",    cost: 5e18,   type: "cd",    amount: 1.25, verse: 1,  image: "" },
    { id: "b29", name: "Force Formation",   icon: "people",   cost: 1e22,   type: "force", amount: 1.25, verse: 5,  image: "" },
    { id: "b30", name: "Shared Sunrise",    icon: "link",     cost: 3e23,   type: "share", amount: 0.03, verse: 7,  image: "" },
    { id: "b31", name: "Railway Rush",      icon: "rocket",   cost: 4e24,   type: "cd",    amount: 1.25, verse: 9,  image: "" },
    { id: "b32", name: "Dawnlander Drive",  icon: "hammer",   cost: 3e25,   type: "force", amount: 1.25, verse: 10, image: "" },
    { id: "b33", name: "Soldier's Salute",  icon: "star",     cost: 3e27,   type: "all",   amount: 1.3,  verse: 12, image: "" },
    // The Dawnhogs (Verse 2, Stage 2)
    { id: "b34", name: "Gotta Go Fast",     icon: "rocket",   cost: 3e36,   type: "all",   amount: 1.3,  v2: 11, image: "" },
    { id: "b35", name: "Resistance Rally",  icon: "people",   cost: 2e37,   type: "force", amount: 1.3,  v2: 12, image: "" },
    { id: "b36", name: "Emerald Energy",    icon: "bolt",     cost: 1e38,   type: "cd",    amount: 1.3,  v2: 13, image: "" },
    { id: "b37", name: "Super Form",        icon: "star",     cost: 1e39,   type: "all",   amount: 1.35, v2: 15, image: "" },
    // The Adawngers (Verse 2, Stage 3)
    { id: "b38", name: "Heroes Unite",      icon: "star",     cost: 1e40,   type: "all",   amount: 1.35, v2: 16, image: "" },
    { id: "b39", name: "Team Spirit",       icon: "people",   cost: 5e40,   type: "force", amount: 1.35, v2: 17, image: "" },
    { id: "b40", name: "Stone Energy",      icon: "bolt",     cost: 4e41,   type: "cd",    amount: 1.35, v2: 19, image: "" },
    { id: "b41", name: "Save the Dawnverse", icon: "sun",     cost: 4e42,   type: "all",   amount: 1.4,  v2: 21, image: "" },
    // Doomsdawn (Verse 2, Stage 4)
    { id: "b42", name: "Hold the Line",     icon: "star",     cost: 4e43,   type: "all",   amount: 1.4,  v2: 23, image: "" },
    { id: "b43", name: "Protector Pride",   icon: "people",   cost: 3e44,   type: "force", amount: 1.4,  v2: 26, image: "" },
    { id: "b44", name: "Vibranium Flow",    icon: "bolt",     cost: 2e45,   type: "cd",    amount: 1.4,  v2: 29, image: "" },
    { id: "b45", name: "Brace for Doom",    icon: "sun",      cost: 2e46,   type: "all",   amount: 1.45, v2: 32, image: "" },
  ],
};
