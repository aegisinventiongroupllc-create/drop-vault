/**
 * Galaxy fighter preview: one short flight to the visitor's country planet.
 * Pure rules only (no drawing), so the round can be tested. Nobody can lose,
 * nothing is saved and nothing is won: it is a look at a future game.
 */
export const FLIGHT = {
  seconds: 24,          // whole flight
  approach: 6,          // the planet rises during the last seconds
  quiet: 2.5,           // no new meteors this close to arrival
  fireEvery: 0.19,
  boltSpeed: 640,
  shipLine: 0.78,       // ship height as a share of the screen
  shipReach: 20,        // how close a meteor must come to bump the ship
  edge: 26,
} as const;

export type Meteor = { id: number; x: number; y: number; r: number; vx: number; vy: number; rot: number; spin: number; hp: number; shape: number[] };
export type Bolt = { x: number; y: number };
export type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number };
export type Flight = {
  w: number; h: number; t: number;
  shipX: number; targetX: number;
  bolts: Bolt[]; meteors: Meteor[]; sparks: Spark[];
  cleared: number; bumps: number;
  fireIn: number; spawnIn: number; flash: number; nextId: number; arrived: boolean;
};

export function newFlight(w: number, h: number): Flight {
  return { w, h, t: 0, shipX: w / 2, targetX: w / 2, bolts: [], meteors: [], sparks: [], cleared: 0, bumps: 0, fireIn: 0.3, spawnIn: 0.9, flash: 0, nextId: 1, arrived: false };
}

export const flightProgress = (flight: Flight): number => Math.max(0, Math.min(1, flight.t / FLIGHT.seconds));
export const shipHeight = (flight: Flight): number => flight.h * FLIGHT.shipLine;

/** Steer toward a finger or key position; the fighter never leaves the screen. */
export function steer(flight: Flight, x: number): void {
  flight.targetX = Math.max(FLIGHT.edge, Math.min(flight.w - FLIGHT.edge, x));
}

function burst(flight: Flight, x: number, y: number, count: number, random: () => number): void {
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2, speed = 60 + random() * 220, max = 0.35 + random() * 0.45;
    flight.sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: max, max, size: 1.5 + random() * 2.5 });
  }
  if (flight.sparks.length > 220) flight.sparks.splice(0, flight.sparks.length - 220);
}

function spawnMeteor(flight: Flight, random: () => number): void {
  const r = 14 + random() * 15, pace = flight.h / 700;
  flight.meteors.push({
    id: flight.nextId++, r, x: r + random() * (flight.w - r * 2), y: -r - 4,
    vx: (random() - 0.5) * 60, vy: (150 + random() * 120 + flightProgress(flight) * 70) * pace,
    rot: random() * Math.PI * 2, spin: (random() - 0.5) * 2.4, hp: r > 23 ? 2 : 1,
    shape: Array.from({ length: 9 }, () => 0.74 + random() * 0.26),
  });
}

/** Advance the round by dt seconds. */
export function stepFlight(flight: Flight, dt: number, random: () => number = Math.random): void {
  if (flight.arrived) return;
  flight.t += dt;
  flight.flash = Math.max(0, flight.flash - dt);
  flight.shipX += (flight.targetX - flight.shipX) * Math.min(1, dt * 14);
  const shipY = shipHeight(flight), left = FLIGHT.seconds - flight.t;

  if (left > 1.2) {
    flight.fireIn -= dt;
    if (flight.fireIn <= 0) { flight.fireIn += FLIGHT.fireEvery; flight.bolts.push({ x: flight.shipX, y: shipY - 34 }); }
  }
  if (left > FLIGHT.quiet) {
    flight.spawnIn -= dt;
    if (flight.spawnIn <= 0) { flight.spawnIn += 0.72 - flightProgress(flight) * 0.36; spawnMeteor(flight, random); }
  }

  for (const bolt of flight.bolts) bolt.y -= FLIGHT.boltSpeed * dt;
  flight.bolts = flight.bolts.filter(bolt => bolt.y > -20);

  for (const meteor of flight.meteors) {
    meteor.x += meteor.vx * dt; meteor.y += meteor.vy * dt; meteor.rot += meteor.spin * dt;
    if (meteor.x < meteor.r || meteor.x > flight.w - meteor.r) meteor.vx = -meteor.vx;
    for (const bolt of flight.bolts) {
      if (meteor.hp <= 0 || bolt.y < -1000) continue;
      if (Math.hypot(bolt.x - meteor.x, bolt.y - meteor.y) < meteor.r + 7) {
        burst(flight, bolt.x, bolt.y, 4, random);
        bolt.y = -9999; meteor.hp -= 1;
        if (meteor.hp <= 0) { flight.cleared += 1; burst(flight, meteor.x, meteor.y, 16, random); }
      }
    }
    if (meteor.hp > 0 && Math.hypot(flight.shipX - meteor.x, shipY - meteor.y) < meteor.r + FLIGHT.shipReach) {
      meteor.hp = 0; flight.bumps += 1; flight.flash = 0.35; burst(flight, meteor.x, meteor.y, 12, random);
    }
  }
  flight.bolts = flight.bolts.filter(bolt => bolt.y > -1000);
  // The last meteors drift off before the planet arrives; none follow the fighter in.
  flight.meteors = flight.meteors.filter(meteor => meteor.hp > 0 && meteor.y < flight.h + meteor.r + 10);

  for (const spark of flight.sparks) { spark.x += spark.vx * dt; spark.y += spark.vy * dt; spark.life -= dt; }
  flight.sparks = flight.sparks.filter(spark => spark.life > 0);

  if (flight.t >= FLIGHT.seconds) { flight.arrived = true; flight.bolts = []; flight.meteors = []; }
}

/** Words on the preview page. English sources; saved translations live in i18n/galaxyCatalog.json. */
export const GALAXY_COPY = {
  kicker: "A LOOK AT WHAT'S COMING",
  heroKicker: "FREE GAME PREVIEW",
  title: "DTT SPACE GALAXY",
  intro: "Fly your fighter to your country's planet.",
  how: "Slide your finger to steer. Your fighter fires on its own.",
  start: "START FLIGHT",
  cleared: "METEORS CLEARED",
  warp: "WARP TO",
  home: "YOUR PLANET",
  arrived: "YOU REACHED PLANET",
  planets: "Every country gets its own planet on DTT.",
  creators: "Creators: founding places are open now. Limited in each country.",
  claim: "CLAIM A FOUNDING PLACE",
  fans: "JOIN THE FREE FAN LIST",
  again: "FLY AGAIN",
  share: "SHARE THIS FLIGHT",
  copied: "Link copied.",
  note: "Preview of a future DTT game. No prizes, nothing to buy.",
  open: "DOGFIGHT IN THE CREATOR & FAN GALAXY",
  cockpitIntro: "Pick your DTT craft, climb into its cockpit and clear three waves in the pink galaxy.",
  howTouch: "Left thumb steers. Hold the two gun buttons to shoot.",
  lockHelp: "Third weapon: press once for the green target box. Keep it on a jet for 3 seconds until it turns red, then press again to fire.",
  chase: "Chase jets that turn and run, and dodge the fast debris flying at you.",
  howKeys: "Mouse aims. W/S speed, A/D slide, Q/E roll, Shift boost, Space fires, R fires the second gun, right-click launches the third weapon, 1-2-3 sets power.",
  boost: "BOOST",
  steer: "STEER",
  holdFire: "HOLD TO FIRE",
  tapLaunch: "TAP TO LAUNCH",
  tapArm: "TAP TO ARM",
  locking: "LOCKING",
  locked: "LOCKED",
  incoming: "INCOMING DEBRIS",
  torpedo: "INCOMING TORPEDO",
  spin: "SPIN",
  stop: "STOP",
  flip: "FLIP",
  spinNow: "SPIN NOW",
  spinHelp: "Torpedo on your tail? Look back and press SPIN just before it hits. Too early and it still hits.",
  powerTo: "POWER",
  radar: "RADAR",
  radarSteer: "DRAG RADAR TO STEER",
  evolving: "DTT Space Galaxy keeps evolving. Every update makes it bigger and more epic, so keep coming back.",
  wave: "WAVE",
  waveCleared: "WAVE CLEARED",
  downed: "ENEMIES DOWN",
  liveMatch: "REAL PILOTS IN THIS FIGHT",
  lost: "FIGHTER DOWN",
  sideways: "Turn your phone sideways for the full cockpit.",
  sound: "SOUND",
  tilt: "Tilt the phone toward you to fly faster, away from you to slow down.",
  speedBar: "Or slide the speed bar up and down.",
  rear: "LOOK BACK",
  cockpitView: "COCKPIT VIEW",
  aerialView: "VIEW FROM ABOVE",
  crystal: "Enemy on your tail? Shoot a pink asteroid apart and its debris flies back at them. They will try to dodge it.",
  dodged: "DODGED",
  crystalHit: "CRYSTAL HIT",
  shotBy: "SHOT DOWN BY",
  cpu: "Computer pilot",
  rockCrash: "You flew into an asteroid.",
  solidCrash: "You crashed into a solid object.",
  asteroidWarning: "ASTEROID AHEAD · FIRE",
  respawning: "WORMHOLE RESPAWN",
  total: "YOUR TOTAL",
  best: "BEST FLIGHT",
  records: "COUNTRY RECORDS",
  recordsGuest: "Sign in so your flights count for your country.",
  hangar: "CHOOSE YOUR CRAFT",
  profileGlow: "MY PROFILE COLOR",
  weapons: "WEAPONS",
  plasma: "NEON LIGHTS",
  representing: "REPRESENTING",
  pilot: "PILOT",
  speed: "SPEED",
  turning: "TURNING",
  armor: "ARMOR",
  firepower: "FIREPOWER",
  missiles: "LASER TORPEDOES",
  linkJets: "LINK JETS",
  unlinkJets: "UNLINK JETS",
  gunnerSeat: "GUNNER SEAT · WINGMAN FLYING",
  linkHelp: "LINK JETS locks a wingman's craft under yours. The pair flies faster inside a shared shield while you take the glass gunner seat, turn a full circle and fire endless lasers at anything behind you. For now the wingman is a computer pilot.",
  bullets: "LASERS",
  saved: "Your fighter is saved on this device.",
  neonWheel: "Touch the wheel to pick any neon color.",
  pilotStyle: "CHOOSE YOUR LOOK",
  pilotReal: "THE REAL YOU",
  pilotLogo: "DTT LOGO",
  pilotSnap: "SNAP YOUR PILOT PORTRAIT",
  pilotRetake: "RETAKE PORTRAIT",
  pilotRemove: "REMOVE PORTRAIT",
  pilotSave: "SAVE PORTRAIT",
  pilotSaved: "PORTRAIT SAVED",
  pilotPrivate: "Your photo is used only to make your portrait and is not kept. The portrait stays on this device.",
  pilotFailed: "Your portrait could not be made. Try another photo.",
  dock: "DOCK AT A STATION",
  globalOrbit: "GLOBAL ORBIT",
  station: "STATION",
  featured: "FEATURED CREATOR",
  spaceOpen: "SPACE OPEN",
  openFeed: "OPEN TEASER FEED",
  mode: "MODE",
  findMatch: "FIND MATCH",
  explore: "EXPLORE THE GALAXY",
  exploreMode: "EXPLORE MODE",
  fightMode: "FIGHT MODE",
  pickGate: "PICK ANY COUNTRY",
  jump: "JUMP",
  exploreHelp: "Peaceful flight. Fly into a country wormhole on the outer edge.",
  lightSpeed: "LIGHT SPEED",
  landPad: "LAND ON THE PAD TO OPEN THE FEED",
  landNow: "LAND AND OPEN THE FEED",
  screenOpen: "OPEN SPOTS. BE THE FIRST CREATOR HERE.",
  screenNote: "CREATORS: FANS WILL SEE YOUR LIVE FEED HERE WHILE THEY EXPLORE",
  partsShip: "PARTS SHIP",
  landShip: "LAND ON THE PARTS SHIP",
  restock: "WAITING TO RESTOCK",
  restockHelp: "The latest parts will be shown here. Check back soon.",
  boostLocked: "BOOST LOCKED",
  backToExplore: "DEPLOY BACK TO EXPLORE",
  searching: "SEARCHING COUNTRY STATION LOBBIES",
  cancel: "CANCEL",
  creatorBadge: "CREATOR",
  fanBadge: "FAN",
  matchFound: "MATCH FOUND",
  deploying: "DEPLOYING TO ORBIT",
  backfill: "Open seats are filled by computer pilots.",
  lockingOn: "ENEMY LOCKING ON",
  demoJoin: "SIGN UP OR SIGN IN",
  suggest: "SUGGESTION BOX",
  halo: "RECHARGE PAD: SHIELDED, RECHARGING",
  hubCatch: "Fly onto a RECHARGE PAD at any speed: it sets you down, nothing can hurt you there, and your shield, hull, laser torpedoes and gun heat are full again in 10 seconds.",
  lowSupplies: "LOW SUPPLIES: LAND ON A RECHARGE PAD",
  zoom: "ZOOM",
  zoomHelp: "ZOOM pulls the view in on your target. Your craft turns slowly for fine aim and a torpedo lock builds faster.",
  hitHelp: "A red arc shows which side a hit came from, so you know which way to break. Stay clear of fire for 3 seconds and your shield refills fast.",
  haloHelp: "Recharge pads float on the outer edge under a beam of pink light. When your hull or laser torpedoes run low, a warning points the way to the nearest one. Every craft carries 4 laser torpedoes and endless lasers; the double-torpedo perk adds 4 more.",
  stationNote: "The more gamers and creators join DTT in your country, the bigger your country's space station grows. Tap to see every station.",
  thanksPilot: "Thank you for helping your country's space station grow. Keep flying while your profile is reviewed.",
  activeMembers: "ACTIVE MEMBERS",
  activeNote: "Active members signed in to DTT during the last 30 days.",
  roster: "PILOTS IN THIS MATCH",
  scoreboard: "SCOREBOARD",
  mostKills: "MOST KILLS",
  mostDeaths: "MOST DEATHS",
  you: "YOU",
  level: "LEVEL",
  levelUp: "LEVEL UP",
  flights: "YOUR FLIGHTS",
  dockNow: "DOCK AT STATION",
  docked: "DOCKED",
  deploy: "DEPLOY TO SPACE",
  anyCountry: "ANOTHER COUNTRY",
  dockHelp: "Fly to the station and press DOCK to open that country's teaser feed, shown only for the creator types you picked, or deploy to another country's station.",
  talkNow: "OPEN COMMS",
  commsTitle: "PILOTS STOPPED HERE",
  commsEmpty: "No one else has stopped here yet.",
  commsPicks: "Choose who you are looking for above, so you only meet pilots who match.",
  seek: "WHO ARE YOU LOOKING FOR?",
  seekWomen: "WOMEN",
  seekMen: "MEN",
  seekBoth: "BOTH",
  seekTransWomen: "TRANS WOMEN",
  seekTransMen: "TRANS MEN",
  write: "WRITE A MESSAGE",
  send: "SEND",
  shareLink: "SHARE MY LIBRARY LINK",
  viewLibrary: "VIEW LIBRARY",
  backToFlight: "BACK TO FLIGHT",
  commsHelp: "Come to a full stop in space and open comms to write to other stopped pilots who match your picks. Creators can share their library link.",
  commsVerify: "Meeting other pilots opens once DTT has confirmed you are 18 or older. You can keep flying and fighting in the meantime.",
  verifyCta: "VERIFY MY AGE",
  aboutMe: "ABOUT ME",
  aboutNote: "Only creators you meet in space see this.",
  aboutBio: "A few words about you",
  aboutInto: "I'M INTO",
  aboutAge: "AGE",
  aboutSave: "SAVE",
  aboutSaved: "SAVED",
  intoGaming: "GAMING",
  intoMusic: "MUSIC",
  intoFitness: "FITNESS",
  intoTravel: "TRAVEL",
  intoMovies: "MOVIES",
  intoSports: "SPORTS",
  intoCars: "CARS",
  intoFood: "FOOD",
  block: "BLOCK",
  blockConfirm: "BLOCK AND REPORT?",
  incognito: "INCOGNITO",
  talking: "TALKING",
  talk: "TALK",
  endTalk: "END TALK",
  waitTurn: "WAITING FOR YOUR TURN",
  creatorIdle: "Fans ask to talk with you one at a time. Their messages appear here.",
  howToWin: "HOW TO WIN",
  howTdm: "Shoot down all three enemy waves to win. You are out if you are shot down.",
  howCtf: "Fly to the gold beacon to pick it up, then carry it onto any recharge pad. Deliver 3 beacons to win.",
  howHardpoint: "Fly into the gold zone and stay inside it. Hold it for 45 seconds in total to win. The zone moves, so follow it.",
  howCvf: "Creators against fans, 10 against 10, with pilots from every country. Every pilot has one life. The last team flying wins.",
  deployNow: "DEPLOY NOW",
  waitNote: "Check your stats or open a creator's library while you wait.",
  objBeacon: "BEACON",
  objCarry: "BEACON ON BOARD: FLY TO A RECHARGE PAD",
  objZone: "HOLD THE ZONE",
  teamCreators: "CREATORS",
  teamFans: "FANS",
  perkHelp: "A few asteroids hide a perk. Shoot one apart and it is yours for one minute: nothing can hurt you, double laser torpedoes with both guns firing together, or invisible.",
  pilotCardNote: "Pictures and live clips stay on each pilot's own device, so only your own shows here.",
  backToMatch: "BACK TO MATCH",
  tapPilot: "Tap a pilot to open their card.",
  funFacts: "FUN FACTS",
  factGame: "FAVORITE GAME",
  factSince: "GAMING SINCE",
  factSnack: "GAMING SNACK",
  factSong: "HYPE SONG",
  factTalent: "SECRET TALENT",
  funNote: "Fans and creators you meet in the game see your fun facts.",
  funEdit: "EDIT FUN FACTS",
  funNone: "No fun facts yet.",
  viewProfile: "VIEW PROFILE",
  guide: "GAME GUIDE",
  guideShort: "GAMING",
  laserSound: "LASER SOUND · TAP TO HEAR",
  laserBlaster: "Movie blaster",
  laserCannon: "Battleship cannon",
  laserPulse: "Pulse rifle",
  laserIon: "Ion cannon",
  neonJet: "JET",
  neonSuit: "SUIT",
  neonHalo: "HALO RING",
  neonMatch: "MATCH ALL THREE",
  neonMore: "MORE COLORS",
  neonSuitNote: "Open CYBER PILOT SUIT and save again to wear a new suit color.",
  myProfile: "MY PROFILE",
  shareProfile: "SHARE MY PROFILE",
  backToProfile: "BACK TO MY DTT PROFILE",
  profileSignIn: "Sign in to add your bio and what you like.",
  linkReady: "LINK READY",
  sharedNote: "Pilot card shared from DTT Space Galaxy. Photos stay on the pilot's own device.",
  flyNow: "FLY NOW",
} as const;
