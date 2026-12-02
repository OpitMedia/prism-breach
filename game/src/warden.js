// WARDEN PRIME: the wave-four machine. A faceted mask of armour blades around a white-hot core,
// with a sweeping lance that has to be read and dodged. It is the one shape in the game that is
// meant to be looked at rather than shot at quickly.
import { PAL } from './config.js';
import { clamp, polygonPath, TAU } from './utils.js';
import { drawGlow } from './gfx.js';

/** One armour blade: a long tapered wedge pointing away from the hub. */
function bladePath(x, len, wide) {
  x.beginPath();
  x.moveTo(len, 0);
  x.lineTo(len * 0.35, -wide);
  x.lineTo(-len * 0.55, -wide * 0.72);
  x.lineTo(-len * 0.75, 0);
  x.lineTo(-len * 0.55, wide * 0.72);
  x.lineTo(len * 0.35, wide);
  x.closePath();
}

/** The boss body: blades, hull, core, visor and the segmented health arc. */
export function drawWarden(x, e) {
  const r = e.r;
  const hot = e.flash > 0;
  const open = e.armorOpen ?? 0;

  drawGlow(x, PAL.magenta, e.x, e.y, r * 2.1, hot ? 0.5 : 0.32);

  x.save();
  x.translate(e.x, e.y);

  // three turbine blades, turning slowly, each with a hot leading edge
  x.save();
  x.rotate(e.spin * 0.38);
  for (let i = 0; i < 3; i += 1) {
    x.save();
    x.rotate((i / 3) * TAU);
    x.translate(0, -r * 0.16);
    bladePath(x, r * 1.85 - open * r * 0.2, r * 0.56 - open * r * 0.1);
    const g = x.createLinearGradient(r * 1.8, 0, -r * 0.9, 0);
    g.addColorStop(0, hot ? '#ffffff' : '#ff9fe6');
    g.addColorStop(0.34, hot ? '#ffd0f6' : '#c241de');
    g.addColorStop(1, '#20063a');
    x.fillStyle = g;
    x.fill();
    x.strokeStyle = hot ? '#fff' : '#ff9fe6';
    x.lineWidth = 2;
    x.stroke();
    // a dark spine down the blade so it reads as armour, not a glow
    x.strokeStyle = 'rgba(24,6,40,0.75)';
    x.lineWidth = 2.4;
    x.beginPath();
    x.moveTo(r * 1.68, 0);
    x.lineTo(-r * 0.72, 0);
    x.stroke();
    // the hot leading edge
    x.strokeStyle = PAL.goldPale;
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(r * 1.8, 0);
    x.lineTo(r * 0.38, -(r * 0.54 - open * r * 0.1));
    x.stroke();
    x.restore();
  }
  x.restore();

  // hull: an octagonal mask
  x.save();
  x.rotate(-e.spin * 0.28);
  polygonPath(x, 8, r * 0.86, Math.PI / 8);
  const hull = x.createRadialGradient(0, 0, r * 0.12, 0, 0, r * 0.92);
  hull.addColorStop(0, hot ? '#ffffff' : '#f6c6ff');
  hull.addColorStop(0.38, hot ? '#ffd8fb' : '#8e2aa8');
  hull.addColorStop(1, '#1c0629');
  x.fillStyle = hull;
  x.fill();
  x.strokeStyle = hot ? '#fff' : '#e89bf5';
  x.lineWidth = 2.4;
  x.stroke();
  // facet lines on the mask
  x.strokeStyle = 'rgba(255,180,245,0.45)';
  x.lineWidth = 1.4;
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 8 + (i / 4) * TAU;
    x.beginPath();
    x.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34);
    x.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
    x.stroke();
  }
  x.restore();

  // inner dashed ring
  x.save();
  x.rotate(e.spin * 0.9);
  x.strokeStyle = 'rgba(255,220,255,0.8)';
  x.lineWidth = 2.2;
  x.setLineDash([7, 9]);
  x.beginPath();
  x.arc(0, 0, r * 0.62, 0, TAU);
  x.stroke();
  x.setLineDash([]);
  x.restore();

  // the visor: a hard horizontal slit, the thing to look for
  const visorW = r * (0.86 + open * 0.55);
  x.save();
  x.rotate(e.spin * 0.12);
  x.beginPath();
  x.moveTo(-visorW, -r * 0.12);
  x.lineTo(visorW, -r * 0.12);
  x.lineTo(visorW * 0.7, r * 0.16);
  x.lineTo(-visorW * 0.7, r * 0.16);
  x.closePath();
  x.fillStyle = hot ? '#ffffff' : (e.windup > 0 ? '#ff5a7a' : PAL.white);
  x.fill();
  x.save();
  x.globalCompositeOperation = 'lighter';
  drawGlow(x, e.windup > 0 ? PAL.coral : PAL.white, 0, 0, r * (0.55 + open * 0.3), 0.5);
  x.restore();
  x.restore();

  // the core, exposed as the armour opens
  x.save();
  x.globalCompositeOperation = 'lighter';
  const coreR = r * (0.15 + open * 0.18) * (0.85 + 0.15 * Math.sin(e.t * 9));
  const core = x.createRadialGradient(0, 0, 0, 0, 0, coreR * 2.4);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.4, PAL.goldPale);
  core.addColorStop(1, 'rgba(255,200,87,0)');
  x.fillStyle = core;
  x.beginPath(); x.arc(0, 0, coreR * 2.4, 0, TAU); x.fill();
  x.restore();

  // health: a segmented arc, one tick per point of hull
  const frac = clamp(e.hp / e.maxHp, 0, 1);
  const segs = 28;
  const lit = Math.round(frac * segs);
  for (let i = 0; i < segs; i += 1) {
    const a0 = -Math.PI / 2 + (i / segs) * TAU;
    const a1 = -Math.PI / 2 + ((i + 0.72) / segs) * TAU;
    x.beginPath();
    x.arc(0, 0, r * 1.6, a0, a1);
    x.strokeStyle = i < lit ? (i > segs * 0.72 ? PAL.coral : '#ff7ce0') : 'rgba(120,70,140,0.35)';
    x.lineWidth = 4.5;
    x.stroke();
  }

  // wind-up: converging lines show the attack about to land
  if (e.windup > 0) {
    x.save();
    x.globalCompositeOperation = 'lighter';
    x.strokeStyle = PAL.coral;
    x.lineWidth = 2.4;
    const k = 1 - e.windup / 0.7;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU + e.spin * 0.4;
      const r0 = r * (2.4 - k * 0.8);
      x.beginPath();
      x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      x.lineTo(Math.cos(a) * (r0 - 22), Math.sin(a) * (r0 - 22));
      x.stroke();
    }
    x.restore();
  }

  x.restore();
}

/** The sweeping lance: a thin telegraph line that becomes a cutting beam. */
export function drawWardenSweep(x, e) {
  if (!e.sweep) return;
  const p = clamp(e.sweepT / e.sweepDur, 0, 1);
  x.save();
  x.translate(e.x, e.y);
  x.rotate(e.sweepAngle);
  const L = 1500;
  x.globalCompositeOperation = 'lighter';
  if (p < 0.42) {
    // telegraph
    const k = p / 0.42;
    x.globalAlpha = 0.25 + 0.6 * k;
    x.strokeStyle = PAL.coral;
    x.lineWidth = 2 + k * 3;
    x.beginPath();
    x.moveTo(0, 0); x.lineTo(L, 0);
    x.stroke();
  } else {
    const k = (p - 0.42) / 0.58;
    const env = Math.sin(Math.PI * Math.min(1, k));
    x.globalAlpha = 1;
    const band = (width, color, alpha) => {
      const grad = x.createLinearGradient(0, 0, L, 0);
      grad.addColorStop(0, color);
      grad.addColorStop(0.75, color);
      grad.addColorStop(1, 'rgba(255,255,255,0.9)');
      x.globalAlpha = alpha * env;
      x.strokeStyle = grad;
      x.lineWidth = width;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(L, 0);
      x.stroke();
    };
    band(70, 'rgba(255,84,112,0.45)', 1);
    band(30, 'rgba(255,150,170,0.8)', 1);
    band(12, '#fff2f4', 1);
    x.globalAlpha = env;
    drawGlow(x, PAL.white, 0, 0, 70, 0.9);
  }
  x.restore();
}
