/* =====================================================================
   THEME FILE: this is the only file you need to edit to theme the game.

   PICTURES
   1. Put your photos in the "images" folder.
   2. Type the path between the quotes, like  image: "images/cat.jpg"
   Leave it as "" to keep the built-in placeholder.
   File names are case sensitive on GitHub and on a Pi: Cat.JPG is not cat.jpg

   NAMES AND NUMBERS
   Change any name, text, cost or amount you like.
   Don't change an "id" once people are playing: saves use it.
   ===================================================================== */

const GAME = {
  title: "Dawn Clicker",
  currency: "Dawns",
  saveKey: "my-clicker-save",

  colors: {
    background: "#e9e9ec",   // behind the clickable picture
    highlight:  "#d92d20",   // critical hits, "can buy" dots, start over box
    shop:       "#ffffff",   // upgrade panel
    ink:        "#1c1a27",   // text and outlines
    accent:     "#2456e6",   // main button, selected tab, buy prices
    onAccent:   "#ffffff",   // text on the accent colour
  },

  images: {
    clicker:    "",          // THE PICTURE YOU CLICK (square photos fit best)
    bonus:      "",          // the surprise bonus that pops up
    background: "",          // optional photo behind the clickable picture
  },

  /* "cover"   = the photo fills the rounded square (good for normal photos)
     "contain" = shows the whole image with no frame (good for cut-out PNGs) */
  pictureFit: "cover",

  /* TAB NAMES */
  tabs: {
    click:   { name: "Click",   text: "Earn more Dawns each time you click." },
    helpers: { name: "Helpers", text: "Earn Dawns every second without clicking." },
    boosts:  { name: "Boosts",  text: "Buy once to multiply what you have." },
    luck:    { name: "Luck",    text: "Critical clicks and surprise Dawns." },
    powers:  { name: "Powers",  text: "Unlock a power, then use it under the clicker." },
    stars:   { name: "Eternal", text: "Start over for Dawn upgrades that last forever." },
  },

  /* CLICK: can be bought again and again. "adds" = extra per click.
     "growth" = how much the price rises each time (1.15 = 15%). */
  click: [
    { id: "c1", name: "Dawn Tap", cost: 15,   growth: 1.16, adds: 1,    image: "" },
    { id: "c2", name: "Dawn Grip", cost: 400,  growth: 1.17, adds: 10,   image: "" },
    { id: "c3", name: "Dawn Strike", cost: 12e3, growth: 1.18, adds: 120,  image: "" },
    { id: "c4", name: "Dawn Breaker", cost: 6e5,  growth: 1.19, adds: 2500, image: "" },
  ],

  /* HELPERS: "perSecond" = what each one earns. */
  helpers: [
    { id: "h1", name: "Dawn Helper", cost: 25,    growth: 1.15, perSecond: 0.5,   image: "" },
    { id: "h2", name: "Dawn Patrol", cost: 180,   growth: 1.15, perSecond: 4,     image: "" },
    { id: "h3", name: "Dawn Workshop", cost: 1400,  growth: 1.15, perSecond: 22,    image: "" },
    { id: "h4", name: "Dawn Factory", cost: 15e3,  growth: 1.15, perSecond: 110,   image: "" },
    { id: "h5", name: "Dawn Lab", cost: 18e4,  growth: 1.15, perSecond: 650,   image: "" },
    { id: "h6", name: "Dawn City", cost: 25e5,  growth: 1.15, perSecond: 4500,  image: "" },
    { id: "h7", name: "Dawn Rocket", cost: 4e7,   growth: 1.15, perSecond: 35e3,  image: "" },
    { id: "h8", name: "Dawn Galaxy", cost: 7e8,   growth: 1.15, perSecond: 3e5,   image: "" },
  ],

  /* BOOSTS: bought once. "type" can be:
       "click"  multiplies clicks
       "helper" multiplies one helper (put its id in "target")
       "all"    multiplies everything
       "share"  each click also earns this part of your per-second (0.02 = 2%) */
  boosts: [
    { id: "b1",  name: "Double Dawn", cost: 500,   type: "click",  amount: 2, image: "" },
    { id: "b2",  name: "Dawn Training", cost: 600,   type: "helper", target: "h1", amount: 3, image: "" },
    { id: "b3",  name: "Dawn Patrol Radios", cost: 4000,  type: "helper", target: "h2", amount: 2, image: "" },
    { id: "b4",  name: "Dawn Together", cost: 2e4,   type: "share",  amount: 0.02, image: "" },
    { id: "b5",  name: "Dawn Toolbox", cost: 3e4,   type: "helper", target: "h3", amount: 2, image: "" },
    { id: "b6",  name: "Good Morning, Dawn", cost: 1e5,   type: "all",    amount: 1.5, image: "" },
    { id: "b7",  name: "Dawn Assembly Line", cost: 3e5,   type: "helper", target: "h4", amount: 2, image: "" },
    { id: "b8",  name: "Triple Dawn", cost: 1e6,   type: "click",  amount: 3, image: "" },
    { id: "b9",  name: "Dawn Discovery", cost: 4e6,   type: "helper", target: "h5", amount: 2, image: "" },
    { id: "b10", name: "Closer to Dawn", cost: 2e7,   type: "share",  amount: 0.03, image: "" },
    { id: "b11", name: "Dawn Skyline", cost: 6e7,   type: "helper", target: "h6", amount: 2, image: "" },
    { id: "b12", name: "Age of Dawn", cost: 5e8,   type: "all",    amount: 2, image: "" },
    { id: "b13", name: "Dawn Rocket Fuel", cost: 1e9,   type: "helper", target: "h7", amount: 2, image: "" },
    { id: "b14", name: "Dawn of the Universe", cost: 2e10,  type: "helper", target: "h8", amount: 2, image: "" },
  ],

  /* LUCK: "max" is the highest level. "type" can be:
       "critChance" chance for a critical click (0.02 = +2%)
       "critPower"  critical clicks multiply by this much more
       "bonusRate"  surprise bonuses show up this much more often (0.2 = 20%)
       "bonusPower" surprise bonuses are worth this much more (0.5 = 50%) */
  luck: [
    { id: "l1", name: "Lucky Dawn", cost: 300,  growth: 1.6, max: 20, type: "critChance", adds: 0.02, image: "" },
    { id: "l2", name: "Critical Dawn", cost: 900,  growth: 1.8, max: 20, type: "critPower",  adds: 1,    image: "" },
    { id: "l3", name: "Dawn Magnet", cost: 2500, growth: 2.2, max: 10, type: "bonusRate",  adds: 0.2,  image: "" },
    { id: "l4", name: "Bonus Dawns", cost: 5000, growth: 2.2, max: 15, type: "bonusPower", adds: 0.5,  image: "" },
  ],

  /* POWERS: unlock once, then use again after each cooldown.
     "type": "click", "all", or "auto" (clicks for you, "amount" times a second).
     "seconds" = how long it lasts, "cooldown" = wait before the next use. */
  powers: [
    { id: "p1", name: "Dawn Frenzy", cost: 1000, type: "click", amount: 5, seconds: 15, cooldown: 90,  image: "" },
    { id: "p2", name: "Auto Dawn", cost: 8000, type: "auto",  amount: 10, seconds: 20, cooldown: 120, image: "" },
    { id: "p3", name: "Dawn Rush", cost: 2e5,  type: "all",   amount: 3, seconds: 30, cooldown: 240, image: "" },
  ],

  /* ETERNAL DAWNS ("stars" in the code): earned by starting over.
     How many you get = square root of (Dawns this run / "needs").
     Every one ever earned adds "eachAdds" to everything (0.05 = 5%). */
  stars: {
    name: "Eternal Dawns",
    needs: 1e6,
    eachAdds: 0.05,
    perks: [
      /* "type": "all" (multiplies everything), "start" (Dawns at the start
         of a run) or "offline" (more earned while the game is closed) */
      { id: "s1", name: "Forever Dawn", cost: 2, growth: 1.7, max: 20, type: "all",     adds: 1.25, image: "" },
      { id: "s2", name: "Early Dawn", cost: 1, growth: 2,   max: 8,  type: "start",   adds: 500,  image: "" },
      { id: "s3", name: "Dusk Till Dawn", cost: 1, growth: 2,   max: 5,  type: "offline", adds: 0.1,  image: "" },
    ],
  },

  /* EARNING WHILE CLOSED */
  offline: { rate: 0.5, maxHours: 8 },   // 0.5 = half speed
};
