// Effects: shards of light, expanding shock rings, floating score numbers and the overdrive
// beam. Everything here is drawn in 'lighter' mode so it reads as light rather than paint.
import { ARENA, PAL, PLAYER } from './config.js';
import { clamp, TAU } from './utils.js';
import { drawGlow } from './gfx.js';

/** Debris and shock rings. */
export function drawEffects(x, world) {
  x.save();
  x.globalCompositeOperation = 'lighter';
  for (const q of world.particles) {
    const f = clamp(q.life / q.max, 0, 1);
    if (q.ring) {
      x.globalAlpha = f * 0.85;
      x.strokeStyle = q.color;
      x.lineWidth = 1 + 2.6 * f;
      x.beginPath();
      x.arc(q.x, q.y, q.size + (1 - f) * q.grow, 0, TAU);
      x.stroke();
    } else {
      x.globalAlpha = f;
      x.fillStyle = q.color;
      const s = q.size * (0.4 + f * 0.8);
      // shards are little diamonds, not squares
      x.beginPath();
      x.moveTo(q.x, q.y - s);
      x.lineTo(q.x + s * 0.7, q.y);
      x.lineTo(q.x, q.y + s);
      x.lineTo(q.x - s * 0.7, q.y);
      x.closePath();
      x.fill();
    }
  }
  x.restore();
  x.globalAlpha = 1;
}

/** Floating score numbers. */
export function drawFloaters(x, world) {
  for (const f of world.floaters) {
    const a = clamp(f.life / f.max, 0, 1);
    x.save();
    x.globalAlpha = a;
    x.font = `bold ${Math.round(15 * f.scale)}px "DejaVu Sans", sans-serif`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.shadowColor = f.color;
    x.shadowBlur = 10;
    x.fillStyle = f.color;
    x.fillText(f.text, f.x, f.y);
    x.restore();
  }
}

/** The overdrive beam: a wide lance of light with a prism rim and a bloom where it lands. */
export function drawBeam(x, world) {
  if (world.beam <= 0) return;
  const p = world.player;
  const prog = 1 - world.beam / PLAYER.beamTime;
  const env = Math.sin(Math.PI * clamp(prog, 0, 1));
  const dx = Math.cos(world.beamAngle);
  const dy = Math.sin(world.beamAngle);

  // distance to the wall the beam stops at
  let d = 2400;
  if (dx > 0.001) d = Math.min(d, (ARENA.x + ARENA.w - p.x) / dx);
  if (dx < -0.001) d = Math.min(d, (ARENA.x - p.x) / dx);
  if (dy > 0.001) d = Math.min(d, (ARENA.y + ARENA.h - p.y) / dy);
  if (dy < -0.001) d = Math.min(d, (ARENA.y - p.y) / dy);
  const ex = p.x + dx * d;
  const ey = p.y + dy * d;

  x.save();
  x.globalCompositeOperation = 'lighter';
  const band = (width, color, alpha) => {
    const grad = x.createLinearGradient(p.x, p.y, ex, ey);
    grad.addColorStop(0, color);
    grad.addColorStop(0.82, color);
    grad.addColorStop(1, 'rgba(255,255,255,0.95)');
    x.globalAlpha = alpha;
    x.strokeStyle = grad;
    x.lineWidth = width;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(p.x, p.y);
    x.lineTo(ex, ey);
    x.stroke();
  };
  band(118 * env, 'rgba(60,150,230,0.42)', 1);
  band(62 * env, 'rgba(126,249,255,0.72)', 1);
  band(26 * env, 'rgba(235,253,255,0.95)', 1);
  band(8 * env, '#ffffff', 1);

  // prism fringes riding the beam
  x.globalAlpha = 0.55 * env;
  x.lineWidth = 3;
  for (const [off, col] of [[-9, PAL.magenta], [9, PAL.gold]]) {
    x.strokeStyle = col;
    x.beginPath();
    x.moveTo(p.x - dy * off, p.y + dx * off);
    x.lineTo(ex - dy * off, ey + dx * off);
    x.stroke();
  }

  drawGlow(x, PAL.cyan, ex, ey, 86 * env + 26, 0.95);
  drawGlow(x, '#ffffff', p.x, p.y, 66 * env, 0.95);
  x.restore();
  x.globalAlpha = 1;
}
