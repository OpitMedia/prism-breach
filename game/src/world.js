// The simulated world: the pilot, their bolts, the hostiles, the waves and the scoring. It runs
// in fixed steps and is deterministic for a given seed and input sequence, which is what the
// screenshot staging and the autopilot rely on.
import {
  ARENA, BULLET, COMBO, ENEMY, GRAZE, LIVES, OVERDRIVE, PLAYER, POWERS, REFRACT, SPECTRUM, VIEW, WAVES, WAVE_TABLE,
} from './config.js';
import { angleTo, clamp, dist2, edgePoint, len, TAU } from './utils.js';

export const EV_OVER = 1; // the run ended this step

const TELEGRAPH = 0.7;
const WARDEN_PATTERNS = ['burst', 'fan', 'spiral', 'sweep', 'charge'];

export function createWorld(rng) {
  const w = {
    rng,
    t: 0,
    state: 'title',            // title | play | over
    score: 0,
    lives: LIVES.start,
    wave: 0,
    waveState: 'intermission', // intermission | active
    waveTimer: 1.2,
    budget: 0,
    spawnTimer: 0,
    bannerT: 0,
    bannerText: '',
    bannerSub: '',
    player: null,
    bullets: [],   // the pilot's bolts and the spectrum rays they throw
    orbs: [],      // hostile fire
    enemies: [],
    telegraphs: [],
    pickups: [],
    particles: [],
    floaters: [],
    combo: 0,
    comboTimer: 0,
    mult: 1,
    overdrive: 0,
    beam: 0,                 // seconds left in the prism lance
    beamAngle: 0,
    powers: { trinity: 0, tempo: 0 },
    shield: false,
    shake: 0,
    flash: 0,
    hitstop: 0,
    sounds: [],
    deathCause: null,
    stats: { kills: 0, banks: 0, maxCombo: 0, grazes: 0, waves: 0, refractions: 0 },
    fireCd: 0,
    dashT: 0, dashCd: 0,
    invuln: 0,
  };
  w.player = { x: ARENA.x + ARENA.w / 2, y: ARENA.y + ARENA.h / 2, vx: 0, vy: 0, angle: -Math.PI / 2 };
  return w;
}

// --- spawning ---------------------------------------------------------------

/** Which shapes this wave is allowed to field, and how likely each one is to turn up. */
function poolFor(wave) {
  const pool = [];
  for (const [type, from] of Object.entries(WAVE_TABLE)) {
    if (wave >= from) pool.push([type, type === 'shardling' ? 4 : 2]);
  }
  if (pool.length === 0) pool.push(['shardling', 1]);
  return pool;
}

function pickSpawn(w, pool, totalWeight) {
  let roll = w.rng() * totalWeight;
  for (const [type, weight] of pool) {
    roll -= weight;
    if (roll <= 0) return type;
  }
  return 'shardling';
}

function scheduleSpawn(w, type) {
  const spec = ENEMY[type];
  const p = edgePoint(w.rng, ARENA, 46);
  // Telegraphs never sit on the player.
  if (dist2(p.x, p.y, w.player.x, w.player.y) < 180 * 180) p.x = ARENA.x + ARENA.w - (p.x - ARENA.x);
  w.telegraphs.push({ x: p.x, y: p.y, t: 0, total: TELEGRAPH, type, spec });
  w.budget -= spec.cost;
}

function spawnEnemy(w, type, x, y) {
  const base = ENEMY[type];
  const e = {
    type, x, y, vx: 0, vy: 0, hp: base.hp, maxHp: base.hp, r: base.radius,
    t: 0, flash: 0, spin: w.rng() * TAU,
  };
  if (type === 'shardling') {
    const s = Math.min(base.speedBase + w.wave * base.speedPerWave, base.speedMax);
    e.speed = s; e.wobble = w.rng() * TAU;
  } else if (type === 'geode') { e.speed = base.speed; e.sway = w.rng() * TAU; }
  else if (type === 'splinter') { e.speed = base.speed; e.heading = w.rng() * TAU; e.reroll = 0.4; }
  else if (type === 'gyro') {
    e.orbitAngle = angleTo(w.player.x, w.player.y, x, y);
    e.fireT = base.fireEvery * (0.6 + w.rng() * 0.5);
    e.windup = 0;
  } else if (type === 'lance') {
    e.mode = 'stalk'; e.heading = angleTo(x, y, w.player.x, w.player.y);
    e.stalkT = 1.4 + w.rng() * 0.8; e.chargeT = 0;
  } else if (type === 'cinder') {
    e.fireT = base.fireEvery * (0.7 + w.rng() * 0.6); e.windup = 0; e.speed = base.speed;
  } else if (type === 'warden') {
    const visits = Math.floor(w.wave / WAVES.eliteEvery);
    e.hp = e.maxHp = base.hpBase + base.hpPerVisit * (visits - 1);
    e.patternT = 2.2; e.patternIndex = -1; e.nextPattern = 'burst';
    e.spiral = 0; e.windup = 0; e.armorOpen = 0;
    e.sweep = false; e.sweepT = 0; e.sweepDur = 2.0; e.sweepAngle = 0; e.sweepDir = 1;
    e.chargeT = 0; e.heading = Math.PI / 2;
  }
  w.enemies.push(e);
}

/** Hostile fire. `arc` lifts the shell visually without changing where it can hit. */
function spawnEmber(w, x, y, angle, speed, arc = 0) {
  if (w.orbs.length >= 48) return;
  w.orbs.push({
    x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    r: ENEMY.ember.radius, grazed: false, t: 0, arc, arcSpan: 1,
  });
}

// --- effects ----------------------------------------------------------------

export function burst(w, x, y, color, count, speed, size, life = 0.5) {
  if (w.particles.length > 420) count = Math.min(count, 24);
  for (let i = 0; i < count; i += 1) {
    const a = w.rng() * TAU;
    const v = speed * (0.35 + w.rng() * 0.75);
    w.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.6 + w.rng() * 0.7), max: life, size: size * (0.5 + w.rng() * 0.9), color, drag: 3.2,
    });
  }
}

export function ring(w, x, y, color, max = 60, life = 0.4) {
  w.particles.push({ ring: true, x, y, life, max: life, size: 6, grow: max, color });
}

function floater(w, x, y, text, color, scale = 1) {
  if (w.floaters.length > 40) w.floaters.shift();
  w.floaters.push({ x, y, text, color, life: 0.9, max: 0.9, scale });
}

// --- scoring ----------------------------------------------------------------

function addScore(w, base, x, y, banked) {
  const total = base * w.mult * (banked ? 2 : 1);
  w.score += total;
  floater(w, x, y, `+${total}`, banked ? PAL_GOLD : PAL_CYAN, banked ? 1.15 : 1);
  return total;
}

// The two colours the score text uses. Kept here so the simulation and the renderer agree.
const PAL_GOLD = '#ffc857';
const PAL_CYAN = '#9beaff';

function bumpCombo(w) {
  w.combo += 1;
  w.comboTimer = COMBO.window;
  w.mult = Math.min(1 + Math.floor(w.combo / COMBO.killsPerStep), COMBO.maxMult);
  if (w.combo > w.stats.maxCombo) w.stats.maxCombo = w.combo;
}

function dropPickup(w, x, y) {
  const roll = w.rng();
  if (roll < POWERS.coreChance && w.lives < LIVES.max) {
    w.pickups.push({ kind: 'core', x, y, vx: 0, vy: 0, t: 0, life: 9 });
  } else if (roll < POWERS.coreChance + POWERS.dropChance) {
    const kinds = ['trinity', 'aegis', 'tempo'];
    const kind = kinds[Math.floor(w.rng() * kinds.length)];
    w.pickups.push({ kind, x, y, vx: (w.rng() - 0.5) * 40, vy: (w.rng() - 0.5) * 40, t: 0, life: 9 });
  }
}

// --- kills ------------------------------------------------------------------

export function damageEnemy(w, e, dmg, banked, hitX, hitY) {
  // The Warden's core is only exposed during its wind-up: that is the reward for patience.
  const exposed = e.type === 'warden' && (e.armorOpen ?? 0) > 0.5;
  const total = exposed ? dmg * 2 : dmg;
  e.hp -= total;
  e.flash = 0.09;
  burst(w, hitX ?? e.x, hitY ?? e.y, e.type === 'warden' ? '#ff9ff0' : '#ffe9a8', 4, 160, 2.4, 0.3);
  if (exposed) floater(w, e.x, e.y - e.r - 10, 'CORE EXPOSED', PAL_GOLD, 1.1);
  if (e.hp > 0) return;
  killEnemy(w, e, banked);
}

function killEnemy(w, e, banked) {
  e.dead = true;
  w.stats.kills += 1;
  if (banked) w.stats.banks += 1;
  bumpCombo(w);
  addScore(w, ENEMY[e.type].score, e.x, e.y, banked);
  w.overdrive = Math.min(OVERDRIVE.max, w.overdrive + (banked ? OVERDRIVE.bankKillCharge : OVERDRIVE.killCharge));

  if (e.type === 'warden') {
    w.sounds.push('bigKill');
    w.hitstop = Math.max(w.hitstop, 0.12);
    w.shake = Math.min(1, w.shake + 0.85);
    w.flash = Math.max(w.flash, 0.55);
    burst(w, e.x, e.y, '#d24bff', 90, 460, 3.4, 0.9);
    ring(w, e.x, e.y, '#d24bff', 190, 0.6);
    ring(w, e.x, e.y, '#ffffff', 90, 0.4);
    w.pickups.push({ kind: 'power', x: e.x, y: e.y, vx: 0, vy: 0, t: 0, life: 11 });
    if (w.lives < LIVES.max && w.rng() < 0.5) {
      w.pickups.push({ kind: 'core', x: e.x + 30, y: e.y, vx: 0, vy: 0, t: 0, life: 11 });
    }
  } else {
    w.sounds.push('kill');
    w.shake = Math.min(1, w.shake + 0.12);
    w.hitstop = Math.max(w.hitstop, e.type === 'geode' ? 0.045 : 0.028);
    const tint = { shardling: '#ff9f43', geode: '#ff5470', gyro: '#a56bff', splinter: '#ffc857', lance: '#ffe9c0', cinder: '#ff6b35' }[e.type];
    burst(w, e.x, e.y, tint, e.type === 'splinter' ? 10 : 20, e.type === 'splinter' ? 260 : 340, 2.8, 0.5);
    ring(w, e.x, e.y, tint, 44, 0.32);
    if (e.type !== 'gyro' && e.type !== 'splinter') dropPickup(w, e.x, e.y);
  }

  if (e.type === 'geode') {
    for (let i = 0; i < ENEMY.geode.shards; i += 1) {
      const a = (i / ENEMY.geode.shards) * TAU + w.rng();
      spawnEnemy(w, 'splinter', e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14);
      const s = w.enemies[w.enemies.length - 1];
      s.vx = Math.cos(a) * ENEMY.splinter.speed;
      s.vy = Math.sin(a) * ENEMY.splinter.speed;
    }
  }
}

// --- wave flow --------------------------------------------------------------

function startWave(w) {
  w.wave += 1;
  w.waveState = 'active';
  const elite = w.wave % WAVES.eliteEvery === 0;
  w.budget = elite
    ? Math.floor(WAVES.budgetBase * 0.6 + w.wave * WAVES.budgetPerWave * 0.5)
    : WAVES.budgetBase + w.wave * WAVES.budgetPerWave;
  w.spawnTimer = 0.5;
  w.bannerT = WAVES.banner;
  w.bannerText = elite ? `WARDEN WAVE ${String(w.wave).padStart(2, '0')}` : `WAVE ${String(w.wave).padStart(2, '0')}`;
  // name the new shape the wave introduces, so the escalation is readable
  const newcomer = Object.entries(WAVE_TABLE).find(([type, from]) => from === w.wave);
  w.bannerSub = elite ? 'WARDEN PRIME ONLINE' : newcomer ? `NEW HOSTILE: ${ENEMY[newcomer[0]].name}` : '';
  w.sounds.push(elite ? 'elite' : 'wave');
  if (elite) {
    w.telegraphs.push({
      x: ARENA.x + ARENA.w / 2, y: ARENA.y + 130, t: -0.35,
      total: TELEGRAPH + 0.35, type: 'warden', spec: ENEMY.warden,
    });
  }
}

// --- the pilot --------------------------------------------------------------

function updatePlayer(w, dt, input) {
  const p = w.player;
  p.angle = angleTo(p.x, p.y, input.aimX, input.aimY);

  if ((input.actions & 2) && w.dashCd <= 0 && w.dashT <= 0 && w.beam <= 0) {
    const mx = input.moveX; const my = input.moveY;
    const l = len(mx, my);
    const a = l > 0.1 ? Math.atan2(my, mx) : p.angle;
    p.vx = Math.cos(a) * PLAYER.dashSpeed;
    p.vy = Math.sin(a) * PLAYER.dashSpeed;
    w.dashT = PLAYER.dashTime;
    w.dashCd = PLAYER.dashCooldown;
    w.invuln = Math.max(w.invuln, PLAYER.dashInvuln);
    w.sounds.push('dash');
    burst(w, p.x, p.y, '#7ef9ff', 14, 240, 2.6, 0.35);
  }
  if (w.dashT > 0) {
    w.dashT -= dt;
    if (w.particles.length < 400) burst(w, p.x, p.y, '#7ef9ff', 2, 60, 2.2, 0.3);
  } else {
    p.vx += input.moveX * PLAYER.accel * dt;
    p.vy += input.moveY * PLAYER.accel * dt;
    const drag = Math.exp(-PLAYER.friction * dt);
    p.vx *= drag; p.vy *= drag;
    const sp = len(p.vx, p.vy);
    if (sp > PLAYER.maxSpeed) { p.vx *= PLAYER.maxSpeed / sp; p.vy *= PLAYER.maxSpeed / sp; }
  }
  w.dashCd = Math.max(0, w.dashCd - dt);

  p.x = clamp(p.x + p.vx * dt, ARENA.x + PLAYER.radius, ARENA.x + ARENA.w - PLAYER.radius);
  p.y = clamp(p.y + p.vy * dt, ARENA.y + PLAYER.radius, ARENA.y + ARENA.h - PLAYER.radius);

  w.invuln = Math.max(0, w.invuln - dt);

  // engine trail
  if (w.particles.length < 380 && (len(p.vx, p.vy) > 40 || w.dashT > 0) && w.rng() < 0.6) {
    const back = p.angle + Math.PI;
    w.particles.push({
      x: p.x + Math.cos(back) * 10, y: p.y + Math.sin(back) * 10,
      vx: Math.cos(back) * 60 + (w.rng() - 0.5) * 30, vy: Math.sin(back) * 60 + (w.rng() - 0.5) * 30,
      life: 0.3, max: 0.3, size: 2.4, color: '#7ef9ff', drag: 4,
    });
  }

  // the prism lance
  if (w.beam > 0) {
    w.beam -= dt;
    w.invuln = Math.max(w.invuln, 0.06);
    const dx = Math.cos(w.beamAngle); const dy = Math.sin(w.beamAngle);
    for (const e of w.enemies) {
      const relx = e.x - p.x; const rely = e.y - p.y;
      const along = relx * dx + rely * dy;
      if (along < 0) continue;
      const perp = Math.abs(relx * dy - rely * dx);
      if (perp < 26 + e.r) damageEnemy(w, e, PLAYER.beamDamage * dt, false, e.x - dx * e.r, e.y - dy * e.r);
    }
    w.orbs = w.orbs.filter((o) => {
      const relx = o.x - p.x; const rely = o.y - p.y;
      const along = relx * dx + rely * dy;
      const perp = Math.abs(relx * dy - rely * dx);
      if (along > 0 && perp < 24) {
        burst(w, o.x, o.y, '#ff6b35', 5, 150, 2, 0.3);
        addScore(w, ENEMY.ember.score, o.x, o.y, false);
        return false;
      }
      return true;
    });
    if (w.rng() < 0.7) {
      const d = 60 + w.rng() * 700;
      w.particles.push({
        x: p.x + dx * d, y: p.y + dy * d,
        vx: (w.rng() - 0.5) * 120, vy: (w.rng() - 0.5) * 120,
        life: 0.3, max: 0.3, size: 2.6, color: '#d6fdff', drag: 2,
      });
    }
    w.shake = Math.min(1, w.shake + 0.05);
  } else if ((input.actions & 4) && w.overdrive >= OVERDRIVE.max) {
    w.beam = PLAYER.beamTime;
    w.beamAngle = p.angle;
    w.overdrive = 0;
    w.sounds.push('beam');
    w.shake = Math.min(1, w.shake + 0.5);
    w.flash = Math.max(w.flash, 0.35);
  }

  // fire
  w.fireCd -= dt;
  if ((input.actions & 1) && w.fireCd <= 0 && w.beam <= 0 && w.bullets.length < 120) {
    w.fireCd = PLAYER.fireInterval;
    const spread = w.powers.trinity > 0 ? [-0.16, 0, 0.16] : [0];
    for (const off of spread) {
      const a = p.angle + off;
      w.bullets.push({
        x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18,
        vx: Math.cos(a) * PLAYER.bulletSpeed, vy: Math.sin(a) * PLAYER.bulletSpeed,
        life: PLAYER.bulletLife, bounces: 0, banked: false, kind: 'bolt',
        splits: 0, pierce: 0, spectrum: null, px: p.x, py: p.y,
      });
    }
    p.vx -= Math.cos(p.angle) * 26; p.vy -= Math.sin(p.angle) * 26; // recoil
    w.sounds.push('shoot');
  }

  for (const k of Object.keys(w.powers)) w.powers[k] = Math.max(0, w.powers[k] - dt);
}

// --- the hostiles ------------------------------------------------------------

function updateEnemies(w, dt) {
  const p = w.player;
  const ts = w.powers.tempo > 0 ? 0.42 : 1; // TEMPO slows the world, not you
  for (const e of w.enemies) {
    e.t += dt; e.flash = Math.max(0, e.flash - dt);
    e.spin += dt * (e.type === 'warden' ? 0.7 : 2.2);
    const edt = dt * ts;

    if (e.type === 'shardling') {
      e.wobble += edt * 3.1;
      const a = angleTo(e.x, e.y, p.x, p.y) + Math.sin(e.wobble) * 0.35;
      e.vx += Math.cos(a) * ENEMY.shardling.accel * edt;
      e.vy += Math.sin(a) * ENEMY.shardling.accel * edt;
      const sp = len(e.vx, e.vy);
      if (sp > e.speed) { e.vx *= e.speed / sp; e.vy *= e.speed / sp; }
    } else if (e.type === 'splinter') {
      e.reroll -= edt;
      if (e.reroll <= 0) {
        e.heading = angleTo(e.x, e.y, p.x, p.y) + (w.rng() - 0.5) * 1.2;
        e.reroll = 0.3 + w.rng() * 0.3;
      }
      e.vx += (Math.cos(e.heading) * e.speed - e.vx) * Math.min(1, 4 * edt);
      e.vy += (Math.sin(e.heading) * e.speed - e.vy) * Math.min(1, 4 * edt);
    } else if (e.type === 'geode') {
      e.sway += edt * 1.7;
      const a = angleTo(e.x, e.y, p.x, p.y);
      e.vx += (Math.cos(a) * e.speed + Math.cos(e.sway) * 40 - e.vx) * Math.min(1, 2 * edt);
      e.vy += (Math.sin(a) * e.speed + Math.sin(e.sway) * 40 - e.vy) * Math.min(1, 2 * edt);
    } else if (e.type === 'gyro') {
      const want = ENEMY.gyro.orbit;
      const d = len(p.x - e.x, p.y - e.y) || 1;
      const ra = angleTo(e.x, e.y, p.x, p.y);
      e.orbitAngle += ENEMY.gyro.orbitSpeed * edt;
      const tx = p.x - Math.cos(ra) * want + Math.cos(e.orbitAngle) * 60;
      const ty = p.y - Math.sin(ra) * want + Math.sin(e.orbitAngle) * 60;
      e.vx += (tx - e.x) * 2.4 * edt * 4;
      e.vy += (ty - e.y) * 2.4 * edt * 4;
      const sp = len(e.vx, e.vy);
      if (sp > 210) { e.vx *= 210 / sp; e.vy *= 210 / sp; }
      e.fireT -= edt;
      if (e.fireT <= 0.42 && e.windup === 0) e.windup = 0.42;
      if (e.windup > 0) {
        e.windup -= edt;
        if (e.windup <= 0) {
          e.fireT = ENEMY.gyro.fireEvery;
          spawnEmber(w, e.x, e.y, angleTo(e.x, e.y, p.x, p.y), ENEMY.ember.speed);
        }
      }
    } else if (e.type === 'lance') {
      // stalk, wind up a lane, then tear down it
      if (e.mode === 'stalk') {
        e.stalkT -= edt;
        const a = angleTo(e.x, e.y, p.x, p.y);
        e.vx += (Math.cos(a) * 70 - e.vx) * Math.min(1, 2 * edt);
        e.vy += (Math.sin(a) * 70 - e.vy) * Math.min(1, 2 * edt);
        e.heading = angleTo(e.x, e.y, p.x, p.y);
        if (e.stalkT <= 0) {
          e.mode = 'wind';
          e.windup = ENEMY.lance.windup;
          e.heading = angleTo(e.x, e.y, p.x, p.y);
          w.telegraphs.push({
            x: e.x, y: e.y, t: 0, total: ENEMY.lance.windup,
            type: 'lance', noSpawn: true, lane: { angle: e.heading, length: 900, width: 46 },
          });
          w.sounds.push('charge');
        }
      } else if (e.mode === 'wind') {
        e.windup -= edt;
        e.vx *= Math.exp(-6 * edt); e.vy *= Math.exp(-6 * edt);
        if (e.windup <= 0) {
          e.mode = 'charge';
          e.chargeT = 0.7;
          e.vx = Math.cos(e.heading) * ENEMY.lance.chargeSpeed;
          e.vy = Math.sin(e.heading) * ENEMY.lance.chargeSpeed;
        }
      } else {
        e.chargeT -= edt;
        if (w.rng() < 0.8) burst(w, e.x, e.y, '#ffe9c0', 1, 60, 2.4, 0.3);
        if (e.chargeT <= 0) { e.mode = 'stalk'; e.stalkT = 1.8 + w.rng() * 0.8; }
      }
    } else if (e.type === 'cinder') {
      const a = angleTo(e.x, e.y, p.x, p.y);
      e.vx += (Math.cos(a) * e.speed - e.vx) * Math.min(1, 1.4 * edt);
      e.vy += (Math.sin(a) * e.speed - e.vy) * Math.min(1, 1.4 * edt);
      e.fireT -= edt;
      if (e.fireT <= 0.5 && e.windup === 0) e.windup = 0.5;
      if (e.windup > 0) {
        e.windup -= edt;
        if (e.windup <= 0) {
          e.fireT = ENEMY.cinder.fireEvery;
          const base = angleTo(e.x, e.y, p.x, p.y);
          for (let k = -1; k <= 1; k += 1) {
            spawnEmber(w, e.x, e.y, base + k * 0.26, ENEMY.ember.speed * 0.78, 26);
          }
          w.sounds.push('mortar');
        }
      }
    } else if (e.type === 'warden') {
      updateWarden(w, e, edt, dt);
    }

    e.x = clamp(e.x + e.vx * edt, ARENA.x + e.r, ARENA.x + ARENA.w - e.r);
    e.y = clamp(e.y + e.vy * edt, ARENA.y + e.r, ARENA.y + ARENA.h - e.r);

    // touch damage
    const rr = e.r + PLAYER.radius;
    if (w.invuln <= 0 && dist2(e.x, e.y, p.x, p.y) < rr * rr) {
      w.deathCause = ENEMY[e.type].name;
      hurtPlayer(w);
    }
  }
  w.enemies = w.enemies.filter((e) => !e.dead);
}

/** The Warden: it winds up, opens its armour, then attacks on a rotating cycle. */
function updateWarden(w, e, edt, dt) {
  const p = w.player;

  if (e.sweep) {
    e.sweepT -= dt;
    e.sweepAngle += e.sweepDir * 0.78 * dt;
    // the lance cuts whatever stands in its line
    const dx = Math.cos(e.sweepAngle); const dy = Math.sin(e.sweepAngle);
    const relx = p.x - e.x; const rely = p.y - e.y;
    const along = relx * dx + rely * dy;
    const perp = Math.abs(relx * dy - rely * dx);
    if (along > 0 && perp < 26 && w.invuln <= 0) {
      w.deathCause = 'WARDEN LANCE';
      hurtPlayer(w);
    }
    if (e.sweepT <= 0) e.sweep = false;
  }

  if (e.chargeT > 0) {
    e.chargeT -= dt;
    if (w.rng() < 0.9) burst(w, e.x, e.y, '#d24bff', 2, 120, 3, 0.4);
  } else {
    const cx = ARENA.x + ARENA.w / 2; const cy = ARENA.y + ARENA.h / 2;
    const tx = cx + Math.cos(e.t * 0.5) * 190;
    const ty = cy + Math.sin(e.t * 0.4) * 110;
    e.vx += (tx - e.x) * 0.9 * edt * 3;
    e.vy += (ty - e.y) * 0.9 * edt * 3;
    const sp = len(e.vx, e.vy);
    if (sp > ENEMY.warden.speed * 3) {
      e.vx *= ENEMY.warden.speed * 3 / sp; e.vy *= ENEMY.warden.speed * 3 / sp;
    }
  }

  if (e.windup > 0) {
    e.windup -= edt;
    e.armorOpen = Math.min(1, e.armorOpen + edt * 3.4);
    if (e.windup <= 0) {
      e.windup = 0;
      e.armorOpen = 0;
      runWardenPattern(w, e);
    }
  } else {
    e.armorOpen = Math.max(0, e.armorOpen - edt * 3.4);
    e.patternT -= edt;
    if (e.patternT <= 0) {
      e.windup = 0.7;
      e.patternIndex = (e.patternIndex + 1) % WARDEN_PATTERNS.length;
      e.nextPattern = WARDEN_PATTERNS[e.patternIndex];
      w.sounds.push('warden');
    }
  }
}

/** One Warden attack. The armour is open during the wind-up, so a patient shot lands double. */
function runWardenPattern(w, e) {
  const p = w.player;
  if (e.nextPattern === 'burst') {
    const n = 14;
    const off = w.rng() * TAU;
    for (let i = 0; i < n; i += 1) spawnEmber(w, e.x, e.y, off + (i / n) * TAU, ENEMY.ember.speed * 0.84);
    e.patternT = Math.max(0.9, ENEMY.warden.fireEvery - w.wave * 0.03);
  } else if (e.nextPattern === 'fan') {
    const base = angleTo(e.x, e.y, p.x, p.y);
    for (let k = -2; k <= 2; k += 1) spawnEmber(w, e.x, e.y, base + k * 0.18, ENEMY.ember.speed * 1.14);
    e.patternT = Math.max(0.8, ENEMY.warden.fireEvery * 0.85);
  } else if (e.nextPattern === 'spiral') {
    e.spiral = 0;
    for (let k = 0; k < 9; k += 1) spawnEmber(w, e.x, e.y, e.spin * 2.4 + k * 0.5, ENEMY.ember.speed * 0.74);
    e.patternT = Math.max(0.8, ENEMY.warden.fireEvery * 0.9);
  } else if (e.nextPattern === 'sweep') {
    e.sweep = true;
    e.sweepDur = 2.1;
    e.sweepT = e.sweepDur;
    e.sweepDir = w.rng() < 0.5 ? 1 : -1;
    e.sweepAngle = angleTo(e.x, e.y, p.x, p.y) - e.sweepDir * 0.75;
    e.patternT = e.sweepDur + 0.4;
    w.sounds.push('sweep');
  } else {
    e.chargeT = 0.9;
    e.heading = angleTo(e.x, e.y, p.x, p.y);
    e.vx = Math.cos(e.heading) * ENEMY.warden.speed * 8;
    e.vy = Math.sin(e.heading) * ENEMY.warden.speed * 8;
    e.patternT = 1.4;
  }
}

function updateOrbs(w, dt) {
  const p = w.player;
  const ts = w.powers.tempo > 0 ? 0.42 : 1;
  const edt = dt * ts;
  for (const o of w.orbs) {
    o.t += edt;
    o.x += o.vx * edt; o.y += o.vy * edt;
    if (o.x < ARENA.x + o.r || o.x > ARENA.x + ARENA.w - o.r) { o.vx *= -1; o.bounced = (o.bounced ?? 0) + 1; }
    if (o.y < ARENA.y + o.r || o.y > ARENA.y + ARENA.h - o.r) { o.vy *= -1; o.bounced = (o.bounced ?? 0) + 1; }
    o.x = clamp(o.x, ARENA.x + o.r, ARENA.x + ARENA.w - o.r);
    o.y = clamp(o.y, ARENA.y + o.r, ARENA.y + ARENA.h - o.r);
    if ((o.bounced ?? 0) > 2) o.dead = true;

    // graze: passing close to hostile fire charges the lance
    const gr = GRAZE.radius + o.r;
    if (!o.grazed && dist2(o.x, o.y, p.x, p.y) < gr * gr) {
      o.grazed = true;
      w.stats.grazes += 1;
      w.overdrive = Math.min(OVERDRIVE.max, w.overdrive + GRAZE.charge);
      w.score += GRAZE.score;
      w.sounds.push('graze');
      burst(w, (o.x + p.x) / 2, (o.y + p.y) / 2, '#d6fdff', 3, 90, 1.8, 0.25);
    }
    if (w.invuln <= 0 && dist2(o.x, o.y, p.x, p.y) < (o.r + PLAYER.radius) * (o.r + PLAYER.radius)) {
      o.dead = true;
      if (!w.deathCause) w.deathCause = 'HOSTILE FIRE';
      hurtPlayer(w);
    }
  }
  w.orbs = w.orbs.filter((o) => !o.dead && o.t < 14);
}

function hurtPlayer(w) {
  const p = w.player;
  if (w.invuln > 0 || w.dashT > 0) return;
  if (w.shield) {
    w.shield = false;
    w.invuln = 1.0;
    w.sounds.push('power');
    ring(w, p.x, p.y, '#7ef9ff', 120, 0.5);
    burst(w, p.x, p.y, '#7ef9ff', 24, 300, 3, 0.5);
    w.shake = Math.min(1, w.shake + 0.4);
    return;
  }
  w.lives -= 1;
  w.combo = 0; w.mult = 1;
  w.invuln = PLAYER.hitInvuln;
  w.shake = 1;
  w.flash = 0.8;
  w.hitstop = Math.max(w.hitstop, 0.1);
  w.sounds.push('hurt');
  burst(w, p.x, p.y, '#ff5470', 46, 420, 3.2, 0.7);
  ring(w, p.x, p.y, '#ff5470', 150, 0.5);
  // Fairness: clear orbs right around the player so a respawn is survivable.
  w.orbs = w.orbs.filter((o) => dist2(o.x, o.y, p.x, p.y) > 130 * 130);
  if (w.lives <= 0) {
    w.lives = 0;
    w.state = 'over';
    w.sounds.push('over');
    burst(w, p.x, p.y, '#7ef9ff', 80, 480, 3.4, 1.0);
    ring(w, p.x, p.y, '#7ef9ff', 220, 0.8);
  }
}

// --- bolts ------------------------------------------------------------------

/**
 * REFRACTION. A bolt that reflects off the bulkhead shatters: the reflected bolt keeps the bank
 * bonus and two spectrum rays peel away, each of them able to pass through one hostile. A single
 * well-placed ricochet can carve through a formation.
 */
function shatter(w, b) {
  if (b.kind !== 'bolt' || b.splits >= REFRACT.maxSplits) return;
  if (w.bullets.length > 70) return;
  b.splits += 1;
  const base = Math.atan2(b.vy, b.vx);
  for (let i = 0; i < 2; i += 1) {
    const a = base + (i === 0 ? -1 : 1) * REFRACT.childSpread;
    w.bullets.push({
      x: b.x, y: b.y,
      vx: Math.cos(a) * REFRACT.childSpeed, vy: Math.sin(a) * REFRACT.childSpeed,
      life: REFRACT.childLife, bounces: 0, banked: false, kind: 'ray',
      splits: b.splits, pierce: REFRACT.childPierce,
      spectrum: SPECTRUM[(b.splits + i) % SPECTRUM.length], px: b.x, py: b.y,
    });
  }
  w.stats.refractions += 1;
  w.sounds.push('refract');
  burst(w, b.x, b.y, SPECTRUM[b.splits % SPECTRUM.length], 6, 150, 2.2, 0.32);
  ring(w, b.x, b.y, PAL_GOLD, 34, 0.26);
}

function updateBullets(w, dt) {
  for (const b of w.bullets) {
    b.px = b.x; b.py = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.life -= dt;
    let bounced = false;
    if (b.x < ARENA.x + BULLET.radius) { b.x = ARENA.x + BULLET.radius; b.vx = Math.abs(b.vx); bounced = true; }
    else if (b.x > ARENA.x + ARENA.w - BULLET.radius) { b.x = ARENA.x + ARENA.w - BULLET.radius; b.vx = -Math.abs(b.vx); bounced = true; }
    if (b.y < ARENA.y + BULLET.radius) { b.y = ARENA.y + BULLET.radius; b.vy = Math.abs(b.vy); bounced = true; }
    else if (b.y > ARENA.y + ARENA.h - BULLET.radius) { b.y = ARENA.y + ARENA.h - BULLET.radius; b.vy = -Math.abs(b.vy); bounced = true; }
    if (bounced) {
      b.bounces += 1;
      if (b.bounces > PLAYER.bulletBounces) b.dead = true;
      else {
        b.banked = true;
        burst(w, b.x, b.y, '#ffc857', 4, 130, 2, 0.25);
        shatter(w, b);
      }
    }
    if (b.life <= 0) b.dead = true;

    // hostile hits
    for (const e of w.enemies) {
      if (e.dead) continue;
      const rr = e.r + BULLET.radius;
      if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
        if (b.banked) w.sounds.push('bank');
        damageEnemy(w, e, BULLET.damage * (b.banked ? 2 : 1), b.banked, b.x, b.y);
        if (b.pierce > 0) { b.pierce -= 1; } else { b.dead = true; }
        break;
      }
    }
    if (b.dead) continue;
    for (const o of w.orbs) {
      if (o.dead) continue;
      const rr = o.r + BULLET.radius + 1;
      if (dist2(b.x, b.y, o.x, o.y) < rr * rr) {
        o.dead = true;
        b.dead = true;
        addScore(w, ENEMY.ember.score, o.x, o.y, false);
        burst(w, o.x, o.y, '#ff6b35', 6, 170, 2, 0.3);
        break;
      }
    }
  }
  w.bullets = w.bullets.filter((b) => !b.dead);
}

function updateTelegraphs(w, dt) {
  for (const tg of w.telegraphs) {
    tg.t += dt * (w.powers.tempo > 0 ? 0.42 : 1);
    if (tg.t >= tg.total) {
      tg.done = true;
      if (tg.noSpawn) continue;
      spawnEnemy(w, tg.type, tg.x, tg.y);
      ring(w, tg.x, tg.y, tg.type === 'warden' ? '#d24bff' : '#ff9f43', 60, 0.35);
    }
  }
  w.telegraphs = w.telegraphs.filter((t) => !t.done);
}

function updatePickups(w, dt) {
  const p = w.player;
  for (const k of w.pickups) {
    k.t += dt;
    k.life -= dt;
    k.x += k.vx * dt; k.y += k.vy * dt;
    k.vx *= Math.exp(-1.4 * dt); k.vy *= Math.exp(-1.4 * dt);
    const d2 = dist2(k.x, k.y, p.x, p.y);
    if (d2 < 120 * 120) {
      const a = angleTo(k.x, k.y, p.x, p.y);
      k.vx += Math.cos(a) * 300 * dt; k.vy += Math.sin(a) * 300 * dt;
    }
    if (d2 < (PLAYER.radius + 12) * (PLAYER.radius + 12)) {
      k.dead = true;
      if (k.kind === 'core') {
        w.lives = Math.min(LIVES.max, w.lives + 1);
        w.sounds.push('core');
        floater(w, p.x, p.y - 26, '+1 CORE', '#d24bff', 1.2);
        ring(w, p.x, p.y, '#d24bff', 90, 0.45);
      } else {
        const kind = k.kind === 'power' ? (['trinity', 'aegis', 'tempo'])[Math.floor(w.rng() * 3)] : k.kind;
        w.powers[kind] = POWERS[kind].time;
        if (kind === 'aegis') w.shield = true;
        w.sounds.push('power');
        floater(w, p.x, p.y - 26, POWERS[kind].label, '#7ef9ff', 1.2);
        ring(w, p.x, p.y, '#7ef9ff', 90, 0.45);
      }
    }
  }
  w.pickups = w.pickups.filter((k) => !k.dead && k.life > 0);
}

function updateParticles(w, dt) {
  for (const q of w.particles) {
    q.life -= dt;
    if (q.ring) continue;
    q.x += q.vx * dt; q.y += q.vy * dt;
    const drag = Math.exp(-(q.drag ?? 3) * dt);
    q.vx *= drag; q.vy *= drag;
  }
  w.particles = w.particles.filter((q) => q.life > 0);
  for (const f of w.floaters) {
    f.life -= dt;
    f.y -= 44 * dt;
  }
  w.floaters = w.floaters.filter((f) => f.life > 0);
}

// --- the step ---------------------------------------------------------------

export function step(w, dt, input) {
  w.sounds = [];
  if (w.hitstop > 0) { w.hitstop -= dt; dt *= 0.05; } // hit-stop: the world nearly freezes, the feel does not

  w.t += dt;
  w.shake = Math.max(0, w.shake - dt * 2.2);
  w.flash = Math.max(0, w.flash - dt * 2.6);
  updateParticles(w, dt);

  if (w.state === 'over') return 0;

  if (w.state === 'play') {
    if (w.waveState === 'intermission') {
      w.waveTimer -= dt;
      if (w.waveTimer <= 0) startWave(w);
    } else {
      w.bannerT = Math.max(0, w.bannerT - dt);
      if (w.budget > 0) {
        w.spawnTimer -= dt;
        if (w.spawnTimer <= 0) {
          const pool = poolFor(w.wave);
          const total = pool.reduce((s, p) => s + p[1], 0);
          scheduleSpawn(w, pickSpawn(w, pool, total));
          const gap = Math.max(WAVES.spawnGapFloor, WAVES.spawnGap - w.wave * 0.05);
          w.spawnTimer = gap * (0.55 + w.rng() * 0.9);
        }
      } else if (w.enemies.length === 0 && w.telegraphs.length === 0) {
        w.stats.waves += 1;
        const bonus = 250 * w.wave;
        w.score += bonus;
        floater(w, w.player.x, w.player.y - 40, `WAVE CLEAR +${bonus}`, PAL_GOLD, 1.3);
        w.waveState = 'intermission';
        w.waveTimer = WAVES.intermission;
      }
    }
    updatePlayer(w, dt, input);
    updateTelegraphs(w, dt);
    updateEnemies(w, dt);
    updateOrbs(w, dt);
    updateBullets(w, dt);
    updatePickups(w, dt);

    w.comboTimer -= dt;
    if (w.comboTimer <= 0 && w.combo > 0) { w.combo = 0; w.mult = 1; }
  }

  let ev = 0;
  if (w.state === 'over') ev |= EV_OVER;
  return ev;
}

export function beginRun(w) {
  w.state = 'play';
  w.waveState = 'intermission';
  w.waveTimer = 1.1;
  w.deathCause = null;
}
