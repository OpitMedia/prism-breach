// The screenshot scenes behind ?shot=play|combat|boss|end|title. Each one plays the real rules
// forward from a fresh world, steered by an autopilot that reads the same world a player sees,
// so a staged frame is what that moment of a real run looks like — and the same seed always
// gives the same frame.
//
// The autopilot knows the one thing that matters for this game: a shot that banks off the
// bulkhead hits double and throws a prism fan, so it aims at the mirror of a hostile across the
// nearest wall whenever that is a shorter, cleaner line than a direct shot.
import { ARENA, ENEMY, OVERDRIVE, PLAYER, VIEW, WAVES } from './config.js';
import { dist2, TAU } from './utils.js';
import { beginRun, step } from './world.js';

const STEP = 1 / 60;
const DIRS = [];
for (let i = 0; i < 16; i += 1) DIRS.push([Math.cos((i / 16) * TAU), Math.sin((i / 16) * TAU)]);

/** Danger the ship walks into if it keeps moving with velocity (mx, my) for `horizon` seconds. */
function dangerAt(w, x, y, mx, my, horizon) {
  let risk = 0;
  const px = x + mx * PLAYER.maxSpeed * horizon;
  const py = y + my * PLAYER.maxSpeed * horizon;
  for (const e of w.enemies) {
    const d2 = dist2(px, py, e.x, e.y);
    const reach = 78 + e.r + (e.type === 'splinter' ? 34 : 0) + (e.type === 'lance' && e.mode === 'charge' ? 120 : 0);
    if (d2 < reach * reach) risk += e.type === 'warden' ? 1.4 : 2.4 * (1 - d2 / (reach * reach));
  }
  for (const o of w.orbs) {
    const ox = o.x + o.vx * horizon; const oy = o.y + o.vy * horizon;
    const d2 = dist2(px, py, ox, oy);
    if (d2 < 70 * 70) risk += 3.0 * (1 - d2 / (70 * 70));
  }
  // Walls: hugging a wall or corner is how runs end, and it reads badly, too.
  const WALL = 118;
  const dLeft = px - ARENA.x; const dRight = ARENA.x + ARENA.w - px;
  const dTop = py - ARENA.y; const dBottom = ARENA.y + ARENA.h - py;
  const dMin = Math.min(dLeft, dRight, dTop, dBottom);
  if (dMin < WALL) risk += ((WALL - dMin) / WALL) * 1.7;
  const close = [dLeft, dRight, dTop, dBottom].filter((d) => d < WALL).length;
  if (close >= 2) risk += 1.0;
  return risk;
}

/** The aim point that makes a shot bank off a wall and still reach the target. */
function mirroredAim(p, e) {
  const walls = [
    { axis: 'x', v: ARENA.x, lo: ARENA.y, hi: ARENA.y + ARENA.h },
    { axis: 'x', v: ARENA.x + ARENA.w, lo: ARENA.y, hi: ARENA.y + ARENA.h },
    { axis: 'y', v: ARENA.y, lo: ARENA.x, hi: ARENA.x + ARENA.w },
    { axis: 'y', v: ARENA.y + ARENA.h, lo: ARENA.x, hi: ARENA.x + ARENA.w },
  ];
  let best = null;
  for (const wall of walls) {
    const gap = wall.axis === 'x' ? Math.abs(e.x - wall.v) : Math.abs(e.y - wall.v);
    if (gap > 330) continue;
    const mx = wall.axis === 'x' ? 2 * wall.v - e.x : e.x;
    const my = wall.axis === 'y' ? 2 * wall.v - e.y : e.y;
    // the crossing point has to land on the wall itself, not past its end
    const t = wall.axis === 'x' ? (wall.v - p.x) / (mx - p.x || 1e-6) : (wall.v - p.y) / (my - p.y || 1e-6);
    if (t <= 0 || t >= 1) continue;
    const cross = wall.axis === 'x' ? p.y + (my - p.y) * t : p.x + (mx - p.x) * t;
    if (cross < wall.lo + 20 || cross > wall.hi - 20) continue;
    const d = Math.hypot(mx - p.x, my - p.y);
    if (!best || d < best.d) best = { x: mx, y: my, d };
  }
  return best;
}

/** Read the world and decide what to do: where to go, where to aim, what to fire. */
export function autopilot(w, horizon) {
  const p = w.player;

  // Move: the safest of sixteen directions, nudged toward pickups and the middle of the room.
  let best = DIRS[0]; let bestRisk = Infinity;
  for (const [dx, dy] of DIRS) {
    let risk = dangerAt(w, p.x, p.y, dx, dy, horizon);
    if (w.pickups.length) {
      const k = w.pickups[0];
      risk -= 0.4 * Math.max(0, 1 - Math.sqrt(dist2(p.x + dx * 130, p.y + dy * 130, k.x, k.y)) / 420);
    }
    // stay off the rim: the centre is where the room is
    const edge = Math.min(p.x - ARENA.x, ARENA.x + ARENA.w - p.x, p.y - ARENA.y, ARENA.y + ARENA.h - p.y);
    if (edge < 160) risk += (160 - edge) / 160 * 0.25;
    if (risk < bestRisk) { bestRisk = risk; best = [dx, dy]; }
  }

  // Aim: the Warden first, then whatever is closest.
  let target = null; let bestScore = -Infinity;
  for (const e of w.enemies) {
    const d = Math.sqrt(dist2(p.x, p.y, e.x, e.y));
    const s = (e.type === 'warden' ? 1200 : 0) + (e.type === 'gyro' ? 260 : 0) + (e.type === 'lance' ? 300 : 0) - d;
    if (s > bestScore) { bestScore = s; target = e; }
  }

  let aimX = p.x + Math.cos(p.angle) * 100;
  let aimY = p.y + Math.sin(p.angle) * 100;
  if (target) {
    const direct = Math.sqrt(dist2(p.x, p.y, target.x, target.y));
    const lead = direct / PLAYER.bulletSpeed * 0.85;
    aimX = target.x + target.vx * lead;
    aimY = target.y + target.vy * lead;
    // A banked shot hits double and throws a prism fan. Take it when the geometry is clean.
    if (direct > 120 && target.type !== 'warden') {
      const mirror = mirroredAim(p, target);
      if (mirror && mirror.d < direct * 2.3) { aimX = mirror.x; aimY = mirror.y; }
    }
  }

  let actions = 0;
  if (target) actions |= 1;
  if (bestRisk > 2.4 && w.dashCd <= 0 && w.dashT <= 0) actions |= 2;
  const crowd = w.enemies.length + w.orbs.length * 0.5;
  if (w.overdrive >= OVERDRIVE.max && (crowd >= 3 || target?.type === 'warden')) actions |= 4;
  return { moveX: best[0], moveY: best[1], aimX, aimY, actions };
}

/** Step the world forward with the autopilot at the controls. */
function simulate(w, seconds, horizon, stopWhen) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (w.state === 'over') return false;
    const input = horizon > 0 ? autopilot(w, horizon) : { moveX: 0, moveY: 0, aimX: w.player.x + 100, aimY: w.player.y, actions: 0 };
    step(w, STEP, input);
    w.sounds = [];
    if (stopWhen && stopWhen(w)) return true;
  }
  return false;
}

/** How many distinct hostile shapes are on the floor right now. */
function distinctTypes(w) {
  const set = new Set();
  for (const e of w.enemies) set.add(e.type);
  return set.size;
}

/** How many prism rays are in flight right now. */
function rayCount(w) {
  let n = 0;
  for (const b of w.bullets) if (b.kind === 'ray') n += 1;
  return n;
}

/** The moment we want to photograph, for each of the four pictures. */
const TARGETS = {
  // 1 — signature gameplay: a busy, readable floor of hostiles with the pilot working the room
  play: (w) => w.wave >= 3 && w.enemies.length >= 7 && distinctTypes(w) >= 2
    && (w.bullets.length >= 2 || rayCount(w) >= 1) && w.score >= 8000,
  // 2 — advanced combat: a late wave, a live multiplier, a prism fan in the air
  combat: (w) => w.wave >= 5 && w.enemies.length >= 7 && distinctTypes(w) >= 3
    && w.mult >= 2 && (rayCount(w) >= 1 || w.beam > 0.3) && w.score >= 20000,
  // 3 — the boss: the Warden in the room, mid-attack
  boss: (w) => {
    const wd = w.enemies.find((e) => e.type === 'warden');
    if (!wd) return false;
    const attacking = wd.sweep || (wd.windup > 0 && w.orbs.length >= 8) || w.orbs.length >= 12;
    return attacking && w.enemies.length >= 5 && w.score >= 15000;
  },
  // 4 — the report: a run that went deep enough for the numbers to mean something
  end: (w) => w.state === 'over' && w.wave >= 4 && w.score >= 8000,
};

const TIME_BUDGET = {
  play: 150,
  combat: 300,
  boss: 420,
  end: 480,
};

/**
 * Set up the named scene and return the world to draw and the screen to draw over it. If the run
 * ends early the scene is staged again from a fresh seed, so a picture is never a corpse.
 */
export function stageShot(name, makeWorld) {
  if (name === 'title') {
    const world = makeWorld(7);
    simulate(world, 2.4, 0, null);
    return { world, screen: 'title' };
  }

  const target = TARGETS[name] ?? TARGETS.play;
  const budget = TIME_BUDGET[name] ?? 150;
  let world = null;
  let screen = 'play';

  for (let attempt = 0; attempt < 14; attempt += 1) {
    const seed = (7 + attempt * 1013) >>> 0;
    world = makeWorld(seed);
    beginRun(world);
    const reached = simulate(world, budget, 0.62, target);
    if (reached) {
      screen = world.state === 'over' ? 'over' : 'play';
      break;
    }
    // the run ended before the moment came: try again with a different pattern
    if (world.state === 'over' && name !== 'end') continue;
    // the moment never arrived, but the pilot is alive and the room is busy: use what we have
    if (world.state === 'play' && world.enemies.length >= 2) {
      screen = 'play';
      break;
    }
  }

  if (name === 'end') {
    // The report needs a run that actually ended. If it somehow survived, finish it by flying
    // into the hostiles: the game ends the same way it always does.
    if (world.state !== 'over') {
      simulate(world, 240, 0.12, (s) => s.state === 'over');
    }
    screen = 'over';
  }

  return { world, screen };
}
