// PRISM BREACH — the tuning contract. Every number the feel depends on lives here, and every
// name the world and the renderer share. The palette is deliberately two-temperature: the pilot
// and their shots are cool (cyan), everything that can kill them is warm (amber, coral, ember),
// so the eye always finds the nearest threat first.

export const VIEW = { width: 1280, height: 800 };

// The playfield inside the view. Bolts and ships bounce off its walls.
export const ARENA = { x: 56, y: 92, w: 1168, h: 660 };

export const PAL = {
  voidTop: '#080d16',
  voidBottom: '#03060b',
  floor: '#101a28',
  floorSeam: '#192636',
  floorSeamHot: '#26405c',
  bulkhead: '#1d2a3b',
  bulkheadLit: '#33485f',
  bulkheadDark: '#0d141f',
  hazard: '#c9791d',
  hazardLit: '#f3bd52',
  cyan: '#7ef9ff',
  cyanDim: '#2b8299',
  cyanPale: '#d6fdff',
  gold: '#ffc857',
  goldPale: '#ffe6a8',
  amber: '#ff9f43',
  coral: '#ff5470',
  violet: '#a56bff',
  magenta: '#d24bff',
  bone: '#ffe9c0',
  ember: '#ff6b35',
  paper: '#e8f4ff',
  paperDim: '#7f9bb5',
  white: '#ffffff',
};

export const PLAYER = {
  radius: 17,
  accel: 2600,          // px/s^2 held toward the move direction
  friction: 6.5,        // exponential drag per second
  maxSpeed: 360,
  fireInterval: 0.125,  // seconds between shots
  bulletSpeed: 720,
  bulletLife: 1.7,      // seconds a bolt lives
  bulletBounces: 3,     // wall ricochets before it dies
  dashSpeed: 1350,
  dashTime: 0.16,
  dashCooldown: 2.6,
  dashInvuln: 0.30,
  hitInvuln: 2.0,
  beamTime: 1.15,       // overdrive channel length
  beamDamage: 46,       // damage per second inside the beam
};

// REFRACTION is the signature mechanic. A bolt that reflects off a bulkhead does not simply
// bounce: it shatters into a prism fan. The reflected parent keeps the bank bonus (double
// damage); the two spectrum rays it throws off pierce what they meet and keep going. Set up one
// good ricochet and a single shot can carve through a whole formation.
export const REFRACT = {
  maxSplits: 1,        // a bolt shatters once; the rays it throws never shatter again
  childSpeed: 520,
  childLife: 0.72,
  childSpread: 0.34,    // radians either side of the reflected heading
  childDamage: 1,
  childPierce: 2,      // a spectrum ray passes through this many hostiles
  childSize: 3.2,
};

/** The three colours a refracted ray can take. */
export const SPECTRUM = ['#7ef9ff', '#d24bff', '#ffc857'];

export const BULLET = { radius: 4.5, damage: 1 };

export const GRAZE = { radius: 34, score: 10, charge: 0.10 };

export const COMBO = { window: 2.5, killsPerStep: 5, maxMult: 9 };

export const OVERDRIVE = { max: 1.0, killCharge: 0.055, bankKillCharge: 0.10, grazeBonus: 0.05 };

export const LIVES = { start: 3, max: 4 };

export const WAVES = {
  intermission: 2.4,     // seconds between waves
  banner: 1.6,           // seconds the wave banner stays bright
  budgetBase: 8,         // spawn budget: wave n gets budgetBase + n*3 points
  budgetPerWave: 3,
  spawnGap: 0.72,        // seconds between spawn telegraphs, shrinks with waves
  spawnGapFloor: 0.30,
  eliteEvery: 4,         // every Nth wave is a Warden assault
};

// One row per hostile shape. `name` is the label the game-over report uses to say what killed
// the run — the player should never have to guess why the run ended.
export const ENEMY = {
  shardling: { hp: 2, speedBase: 95, speedPerWave: 7, speedMax: 235, accel: 620, radius: 16, score: 100, cost: 1, name: 'SHARDLING' },
  geode: { hp: 3, speed: 62, radius: 21, score: 150, cost: 2, shards: 3, name: 'GEODE' },
  gyro: { hp: 2, radius: 18, score: 200, cost: 2, orbit: 250, orbitSpeed: 1.15, fireEvery: 2.3, name: 'GYRO' },
  splinter: { hp: 1, speed: 205, radius: 9, score: 50, cost: 0, name: 'SPLINTER' },
  lance: { hp: 2, speed: 340, radius: 15, score: 180, cost: 2, chargeSpeed: 780, windup: 0.55, name: 'LANCE' },
  cinder: { hp: 3, speed: 42, radius: 19, score: 220, cost: 2, fireEvery: 2.6, name: 'CINDER' },
  ember: { hp: 1, speed: 150, radius: 6, score: 30, cost: 0, name: 'EMBER' },
  warden: { hpBase: 46, hpPerVisit: 16, radius: 44, score: 2500, speed: 46, fireEvery: 1.45, name: 'WARDEN PRIME' },
};

export const POWERS = {
  trinity: { time: 8, label: 'TRINITY' },   // three-way shot
  aegis: { time: 12, label: 'AEGIS' },      // absorbs one hit
  tempo: { time: 4.5, label: 'TEMPO' },     // world slows, you do not
  dropChance: 0.13,                         // per non-splinter kill
  coreChance: 0.035,                        // rare +1 life prism core
};

// Which shapes each wave is allowed to field. The table is the progression the player learns:
// shardlings alone, then the armoured geode, then the gyro that shoots back, then the lance that
// charges, then the cinder that lobs shells. Every fourth wave the Warden takes the floor.
export const WAVE_TABLE = {
  shardling: 1,
  geode: 2,
  gyro: 3,
  lance: 5,
  cinder: 6,
};
