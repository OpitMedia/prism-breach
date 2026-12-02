// The screenshot scenes behind ?shot=start|play|boss|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by an autopilot that reads the same
// world a player sees, so a staged frame is what that moment of a real run looks like — and the
// same seed always gives the same frame.
import { ARENA, ENEMY, OVERDRIVE, PLAYER } from './config.js';
import { dist2, TAU } from './utils.js';
import { step } from './world.js';

const STEP = 1 / 60;
const PLAY_SECONDS = 46;
const BOSS_MAX_SECONDS = 150;
const END_LIMIT_SECONDS = 420;
/** How far ahead the pilots look: play keeps its distance, end plays carelessly and dies. */
const HORIZON_PLAY = 0.7;
const HORIZON_END = 0.16;
const DIRS = [
  [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1],
  [0.71, 0.71], [-0.71, 0.71], [0.71, -0.71], [-0.71, -0.71],
];

/** Danger the ship walks into if it keeps moving with velocity (mx, my) for `horizon` seconds. */
function dangerAt(w, x, y, mx, my, horizon) {
  let risk = 0;
  const px = x + mx * PLAYER.maxSpeed * horizon;
  const py = y + my * PLAYER.maxSpeed * horizon;
  for (const e of w.enemies) {
    const d2 = dist2(px, py, e.x, e.y);
    const reach = 72 + e.r + (e.type === 'shard' ? 30 : 0);
    if (d2 < reach * reach) risk += e.type === 'warden' ? 1.6 : 2.2 * (1 - d2 / (reach * reach));
  }
  for (const o of w.orbs) {
    const ox = o.x + o.vx * horizon; const oy = o.y + o.vy * horizon;
    const d2 = dist2(px, py, ox, oy);
    if (d2 < 66 * 66) risk += 3.0 * (1 - d2 / (66 * 66));
  }
  // Walls: hugging a wall or corner is how runs end, and it reads badly, too.
  const WALL = 120;
  const dLeft = px - ARENA.x; const dRight = ARENA.x + ARENA.w - px;
  const dTop = py - ARENA.y; const dBottom = ARENA.y + ARENA.h - py;
  const dMin = Math.min(dLeft, dRight, dTop, dBottom);
  if (dMin < WALL) risk += ((WALL - dMin) / WALL) * 1.6;
  // Corners are worse: two close walls multiply the trouble.
  const close = [dLeft, dRight, dTop, dBottom].filter((d) => d < WALL).length;
  if (close >= 2) risk += 0.9;
  return risk;
}

export function autopilot(w, horizon) {
  const p = w.player;
  // Move: the safest of the nine directions, nudged toward pickups and the arena middle.
  let best = DIRS[0]; let bestRisk = Infinity;
  for (const [dx, dy] of DIRS) {
    const risk = dangerAt(w, p.x, p.y, dx, dy, horizon)
      + (dx === 0 && dy === 0 ? 0.12 : 0) // prefer drifting to standing still
      - (w.pickups.length ? 0.35 * Math.max(0, 1 - Math.sqrt(dist2(p.x + dx * 120, p.y + dy * 120, w.pickups[0].x, w.pickups[0].y)) / 400) : 0);
    if (risk < bestRisk) { bestRisk = risk; best = [dx, dy]; }
  }
  // Aim: the biggest threat, warden first, then whoever is closest; lead it a little.
  let target = null; let bestScore = -Infinity;
  for (const e of w.enemies) {
    const d = Math.sqrt(dist2(p.x, p.y, e.x, e.y));
    const s = (e.type === 'warden' ? 900 : 0) + (e.type === 'orbiter' ? 240 : 0) - d;
    if (s > bestScore) { bestScore = s; target = e; }
  }
  let aimX = p.x + Math.cos(p.angle) * 100; let aimY = p.y + Math.sin(p.angle) * 100;
  if (target) {
    const d = Math.sqrt(dist2(p.x, p.y, target.x, target.y));
    const tLead = d / PLAYER.bulletSpeed;
    aimX = target.x + target.vx * tLead * 0.8;
    aimY = target.y + target.vy * tLead * 0.8;
  }
  let actions = 0;
  if (target) actions |= 1; // fire
  if (bestRisk > 2.6 && w.dashCd <= 0 && w.dashT <= 0) actions |= 2; // dash out of trouble
  const crowd = w.enemies.length + w.orbs.length * 0.5;
  if (w.overdrive >= OVERDRIVE.max && (crowd >= 3 || w.enemies.some((e) => e.type === 'warden'))) actions |= 4; // beam
  return { moveX: best[0], moveY: best[1], aimX, aimY, actions };
}

function simulate(w, seconds, horizon, stopWhen) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (w.state === 'over') break;
    const input = horizon > 0 ? autopilot(w, horizon) : { moveX: 0, moveY: 0, aimX: w.player.x + 100, aimY: w.player.y, actions: 0 };
    step(w, STEP, input);
    w.sounds = [];
    if (stopWhen && stopWhen(w)) return true;
  }
  return false;
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  if (name === 'start') {
    // The title over a quiet arena; advance the visual clock so glows and beams are mid-pulse.
    simulate(world, 2.4, 0, null);
    return { screen: 'title' };
  }
  world.state = 'play';
  if (name === 'play') {
    simulate(world, PLAY_SECONDS, HORIZON_PLAY, null);
    return { screen: world.state === 'over' ? 'over' : 'play' };
  }
  if (name === 'boss') {
    // Two phases: reach the Warden assault first, then hold the moment the beam fires.
    simulate(world, BOSS_MAX_SECONDS, HORIZON_PLAY, (s) => s.enemies.some((e) => e.type === 'warden'));
    if (world.state !== 'over') simulate(world, 90, HORIZON_PLAY, (s) => s.beam > 0.55);
    if (world.state === 'over') return { screen: 'over' };
    return { screen: 'play' };
  }
  // 'end': a hurried pilot eventually slips; the real game-over screen carries the real score.
  simulate(world, END_LIMIT_SECONDS, HORIZON_END, null);
  return { screen: 'over' };
}
