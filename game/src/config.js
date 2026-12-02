// PRISM BREACH — tuning constants. One place for every number the feel depends on.
export const VIEW = { width: 1280, height: 800 };

// The playfield inside the view: bullets and ships bounce off its walls.
export const ARENA = { x: 56, y: 92, w: 1168, h: 660 };

export const PLAYER = {
  radius: 15,
  accel: 2600,        // px/s^2 held toward the move direction
  friction: 6.5,      // exponential drag per second
  maxSpeed: 360,
  fireInterval: 0.125, // seconds between shots
  bulletSpeed: 720,
  bulletLife: 1.7,    // seconds a bullet lives
  bulletBounces: 3,   // wall ricochets before it dies
  dashSpeed: 1350,
  dashTime: 0.16,
  dashCooldown: 2.6,
  dashInvuln: 0.30,
  hitInvuln: 2.0,
  beamTime: 1.15,     // overdrive channel
  beamDamage: 46,     // damage per second inside the beam
};

export const BULLET = { radius: 4.5, damage: 1, orbRadius: 6 };

export const GRAZE = { radius: 34, score: 10, charge: 0.10 };

export const COMBO = { window: 2.5, killsPerStep: 5, maxMult: 9 };

export const OVERDRIVE = { max: 1.0, killCharge: 0.055, bankKillCharge: 0.10 };

export const LIVES = { start: 3, max: 4 };

export const WAVES = {
  first: 1,
  intermission: 2.4,     // seconds between waves
  banner: 1.6,           // seconds the wave banner stays bright
  budgetBase: 5,         // spawn budget: wave n gets budgetBase + n*2 points
  budgetPerWave: 2,
  spawnGap: 0.85,        // seconds between spawn telegraphs, shrinks with waves
  spawnGapFloor: 0.34,
  eliteEvery: 4,         // every Nth wave is a Warden assault
};

export const ENEMY = {
  chaser: { hp: 2, speedBase: 95, speedPerWave: 7, speedMax: 235, accel: 620, radius: 13, score: 100, cost: 1 },
  shard: { hp: 1, speed: 205, radius: 7, score: 50, cost: 0 },
  splitter: { hp: 3, speed: 62, radius: 17, score: 150, cost: 2, shards: 3 },
  orbiter: { hp: 2, radius: 14, score: 200, cost: 2, orbit: 250, orbitSpeed: 1.15, fireEvery: 2.3 },
  orb: { speed: 250, radius: 6, score: 25 },
  warden: { hpBase: 42, hpPerVisit: 14, radius: 34, score: 2500, speed: 46, fireEvery: 1.45 },
};

export const POWERS = {
  trinity: { time: 8, label: 'TRINITY' },   // three-way shot
  aegis: { time: 12, label: 'AEGIS' },      // absorbs one hit
  tempo: { time: 4.5, label: 'TEMPO' },     // world slows, you do not
  dropChance: 0.13,                          // per non-shard kill
  coreChance: 0.035,                         // rare +1 life prism core
};

export const COLORS = {
  player: '#5df2ff',
  playerCore: '#ffffff',
  bullet: '#8ef9ff',
  banked: '#ffd166',
  chaser: '#ff4d6d',
  shard: '#ffb020',
  splitter: '#ffb020',
  orbiter: '#7c6bff',
  orb: '#b48bff',
  warden: '#ff3ce0',
  power: '#69ff9e',
  core: '#ff6bd6',
  grid: '#1b3350',
  gridHot: '#2e5f8a',
  wall: '#3fd4ff',
  wallHot: '#9ff3ff',
  text: '#d7f4ff',
  textDim: '#7fa6bd',
  gold: '#ffd166',
  danger: '#ff4d6d',
};
