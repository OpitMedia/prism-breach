// Small math helpers and the seeded RNG the whole run shares: the same seed plays the same wave.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
export const len = (x, y) => Math.sqrt(x * x + y * y);
export const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
export const TAU = Math.PI * 2;

/** Frame-rate independent exponential approach: `rate` is the fraction closed per second. */
export const approach = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));

/** Picks a point just inside a wall and the inward direction, for edge spawns. */
export function edgePoint(rng, arena, inset) {
  const side = Math.floor(rng() * 4);
  const t = inset + rng() * (side < 2 ? arena.w : arena.h) - inset * 2;
  if (side === 0) return { x: arena.x + t, y: arena.y + inset, nx: 0, ny: 1 };
  if (side === 1) return { x: arena.x + t, y: arena.y + arena.h - inset, nx: 0, ny: -1 };
  if (side === 2) return { x: arena.x + inset, y: arena.y + t, nx: 1, ny: 0 };
  return { x: arena.x + arena.w - inset, y: arena.y + t, nx: -1, ny: 0 };
}

export function formatScore(n) {
  return String(Math.floor(n)).padStart(7, '0');
}
