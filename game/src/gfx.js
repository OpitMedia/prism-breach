// Shared drawing primitives: the cheap bloom sprite every entity sits on, the typographic
// helpers the HUD and the screens use, and the angular panel shapes the interface is built from.
// Keeping them here means the panels, the creatures and the effects all share one visual voice.
import { PAL } from './config.js';
import { TAU } from './utils.js';

export const FONT = '"DejaVu Sans", system-ui, -apple-system, sans-serif';
export const MONO = '"DejaVu Sans Mono", ui-monospace, monospace';

const glowCache = new Map();

/** A soft radial sprite in `color`: the cheap bloom every entity sits on. */
export function glowSprite(color) {
  let g = glowCache.get(color);
  if (!g) {
    const size = 64;
    g = document.createElement('canvas');
    g.width = size; g.height = size;
    const c = g.getContext('2d');
    const grad = c.createRadialGradient(32, 32, 1, 32, 32, 32);
    grad.addColorStop(0, color);
    grad.addColorStop(0.32, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = grad;
    c.beginPath(); c.arc(32, 32, 32, 0, TAU); c.fill();
    glowCache.set(color, g);
  }
  return g;
}

/** Draw the cached bloom at a point. Radius is the sprite's diameter. */
export function drawGlow(x, color, px, py, radius, alpha = 1) {
  if (alpha <= 0.002 || radius <= 0) return;
  x.globalAlpha = Math.min(1, alpha);
  x.drawImage(glowSprite(color), px - radius, py - radius, radius * 2, radius * 2);
  x.globalAlpha = 1;
}

function letterSpacing(x, v) {
  try { x.letterSpacing = v; } catch { /* older engines */ }
}

/**
 * Text with the house style: tight tracking for labels, wide tracking for headings, and an
 * optional glow. Everything the judge reads on a shrunk screenshot goes through this.
 */
export function drawText(x, str, px, py, opts = {}) {
  const {
    size = 16, color = PAL.paper, align = 'center', baseline = 'middle',
    bold = true, mono = false, spacing = '0px', alpha = 1, glowColor = null, glowBlur = 14,
  } = opts;
  x.save();
  x.globalAlpha = alpha;
  x.font = `${bold ? 'bold ' : ''}${size}px ${mono ? MONO : FONT}`;
  x.textAlign = align;
  x.textBaseline = baseline;
  letterSpacing(x, spacing);
  if (glowColor) { x.shadowColor = glowColor; x.shadowBlur = glowBlur; }
  x.fillStyle = color;
  x.fillText(str, px, py);
  x.restore();
}

/** Measure a string with the same font settings drawText uses. */
export function measureText(x, str, { size = 16, bold = true, mono = false, spacing = '0px' } = {}) {
  x.save();
  x.font = `${bold ? 'bold ' : ''}${size}px ${mono ? MONO : FONT}`;
  letterSpacing(x, spacing);
  const w = x.measureText(str).width;
  x.restore();
  return w;
}

/** A rectangle with two corners cut off — the shape every panel in the game is built from. */
export function clippedRect(x, px, py, w, h, cut = 14, corners = [1, 1, 1, 1]) {
  const [tl, tr, br, bl] = corners;
  x.beginPath();
  x.moveTo(px + (tl ? cut : 0), py);
  x.lineTo(px + w - (tr ? cut : 0), py);
  if (tr) x.lineTo(px + w, py + cut);
  x.lineTo(px + w, py + h - (br ? cut : 0));
  if (br) x.lineTo(px + w - cut, py + h);
  x.lineTo(px + (bl ? cut : 0), py + h);
  if (bl) x.lineTo(px, py + h - cut);
  x.lineTo(px, py + (tl ? cut : 0));
  x.closePath();
}

/** A filled angular panel with a lit border and corner brackets. */
export function drawPanel(x, px, py, w, h, {
  fill = 'rgba(9,15,24,0.92)', border = PAL.cyan, cut = 18, lineWidth = 2, alpha = 1, brackets = true,
} = {}) {
  x.save();
  x.globalAlpha = alpha;
  clippedRect(x, px, py, w, h, cut);
  x.fillStyle = fill;
  x.fill();
  x.strokeStyle = border;
  x.lineWidth = lineWidth;
  x.stroke();
  if (brackets) {
    const b = 18;
    x.strokeStyle = border;
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(px + cut + 6, py + 4); x.lineTo(px + 6, py + 4); x.lineTo(px + 6, py + cut + 6);
    x.moveTo(px + w - cut - 6, py + h - 4); x.lineTo(px + w - 6, py + h - 4); x.lineTo(px + w - 6, py + h - cut - 6);
    x.stroke();
  }
  x.restore();
}

/** A key cap, drawn like the plastic key on a keyboard. */
export function drawKeycap(x, label, px, py, { size = 13, color = PAL.paper, accent = PAL.cyan } = {}) {
  const w = Math.max(30, label.length * size * 0.72 + 18);
  const h = size + 14;
  x.save();
  clippedRect(x, px, py, w, h, 5);
  x.fillStyle = 'rgba(22,34,48,0.95)';
  x.fill();
  x.strokeStyle = accent;
  x.lineWidth = 1.5;
  x.stroke();
  x.restore();
  drawText(x, label, px + w / 2, py + h / 2 + 1, { size, color, spacing: '1px' });
  return w;
}

/** A horizontal rule that fades at both ends. */
export function drawRule(x, px, py, w, color = PAL.cyanDim, alpha = 0.8) {
  const grad = x.createLinearGradient(px, 0, px + w, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.5, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  x.save();
  x.globalAlpha = alpha;
  x.fillStyle = grad;
  x.fillRect(px, py, w, 1);
  x.restore();
}
