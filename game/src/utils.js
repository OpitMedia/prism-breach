// Small math helpers and the seeded RNG the whole run shares: the same seed plays the same wave.
// Nothing here knows about the game itself.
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

/** Shortest signed angle from `a` to `b`, in (-PI, PI]. */
export function angleDelta(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** Picks a point just inside a wall and the inward direction, for edge spawns. */
export function edgePoint(rng, arena, inset) {
  const side = Math.floor(rng() * 4);
  const t = inset + rng() * (side < 2 ? arena.w : arena.h) - inset * 2;
  if (side === 0) return { x: arena.x + t, y: arena.y + inset, nx: 0, ny: 1 };
  if (side === 1) return { x: arena.x + t, y: arena.y + arena.h - inset, nx: 0, ny: -1 };
  if (side === 2) return { x: arena.x + inset, y: arena.y + t, nx: 1, ny: 0 };
  return { x: arena.x + arena.w - inset, y: arena.y + t, nx: -1, ny: 0 };
}

/** Score with leading zeros, so the width of the number never jumps as it climbs. */
export function formatScore(n) {
  return String(Math.floor(n)).padStart(7, '0');
}

/** A regular polygon path on the current canvas context. */
export function polygonPath(x, sides, radius, rotation = 0) {
  x.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rotation + (i / sides) * TAU;
    const px = Math.cos(a) * radius;
    const py = Math.sin(a) * radius;
    if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
  }
  x.closePath();
}

/** An irregular crystal hull: a polygon whose radii wobble around `radius`. */
export function crystalPath(x, sides, radius, rotation, wobble) {
  x.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rotation + (i / sides) * TAU;
    const r = radius * (1 + Math.sin(i * 2.4 + wobble) * 0.16);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
  }
  x.closePath();
}
