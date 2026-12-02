// All drawing: layered background, glow sprites, entities, effects, HUD and screens.
// Glow is faked cheaply with pre-rendered radial-gradient sprites drawn in 'lighter' mode.
import { ARENA, BULLET, COLORS, COMBO, GRAZE, LIVES, OVERDRIVE, PLAYER, POWERS, VIEW, WAVES } from './config.js';
import { clamp, formatScore, len, TAU } from './utils.js';

const FONT = '"DejaVu Sans", system-ui, sans-serif';
const MONO = '"DejaVu Sans Mono", monospace';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

const glowCache = new Map();
/** A soft radial sprite in `color`: the cheap bloom every entity sits on. */
function glow(color) {
  let g = glowCache.get(color);
  if (!g) {
    const size = 64;
    g = makeCanvas(size, size);
    const x = g.getContext('2d');
    const grad = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, color);
    grad.addColorStop(0.35, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    // Fade the sprite's own colour outwards by scaling alpha.
    x.globalAlpha = 1;
    x.fillStyle = grad;
    x.beginPath(); x.arc(32, 32, 32, 0, TAU); x.fill();
    glowCache.set(color, g);
  }
  return g;
}

function drawGlow(x, color, px, py, radius, alpha = 1) {
  x.globalAlpha = alpha;
  x.drawImage(glow(color), px - radius, py - radius, radius * 2, radius * 2);
  x.globalAlpha = 1;
}

export function createRenderer(canvas) {
  const x = canvas.getContext('2d');

  // --- static background: deep space gradient with two drifting nebulae -----
  const bg = makeCanvas(VIEW.width, VIEW.height);
  {
    const b = bg.getContext('2d');
    const grad = b.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, '#0a101f');
    grad.addColorStop(0.55, '#070b16');
    grad.addColorStop(1, '#04060c');
    b.fillStyle = grad;
    b.fillRect(0, 0, VIEW.width, VIEW.height);
    const blob = (cx, cy, r, color, alpha) => {
      const g = b.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      b.globalAlpha = alpha;
      b.fillStyle = g;
      b.fillRect(cx - r, cy - r, r * 2, r * 2);
      b.globalAlpha = 1;
    };
    blob(300, 190, 420, '#123a5e', 0.30);
    blob(1050, 620, 460, '#3a1152', 0.30);
    blob(760, 380, 380, '#0b2f4a', 0.22);
    blob(180, 660, 300, '#301048', 0.20);
  }

  // --- the arena grid, pre-rendered once -----------------------------------
  const grid = makeCanvas(ARENA.w, ARENA.h);
  {
    const g = grid.getContext('2d');
    g.strokeStyle = COLORS.grid;
    g.lineWidth = 1;
    g.beginPath();
    for (let gx = 0; gx <= ARENA.w; gx += 64) { g.moveTo(gx + 0.5, 0); g.lineTo(gx + 0.5, ARENA.h); }
    for (let gy = 0; gy <= ARENA.h; gy += 64) { g.moveTo(0, gy + 0.5); g.lineTo(ARENA.w, gy + 0.5); }
    g.stroke();
    g.strokeStyle = COLORS.gridHot;
    g.globalAlpha = 0.55;
    g.beginPath();
    for (let gx = 0; gx <= ARENA.w; gx += 256) { g.moveTo(gx + 0.5, 0); g.lineTo(gx + 0.5, ARENA.h); }
    for (let gy = 0; gy <= ARENA.h; gy += 256) { g.moveTo(0, gy + 0.5); g.lineTo(ARENA.w, gy + 0.5); }
    g.stroke();
  }

  // --- vignette --------------------------------------------------------------
  const vignette = makeCanvas(VIEW.width, VIEW.height);
  {
    const v = vignette.getContext('2d');
    const g = v.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.44, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.85);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    v.fillStyle = g;
    v.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  // --- starfield --------------------------------------------------------------
  const stars = [];
  let sr = 1337;
  const srand = () => { sr = (sr * 1664525 + 1013904223) >>> 0; return sr / 4294967296; };
  for (let i = 0; i < 110; i += 1) {
    stars.push({ x: srand() * VIEW.width, y: srand() * VIEW.height, s: 0.6 + srand() * 1.7, a: 0.25 + srand() * 0.6, ph: srand() * TAU, deep: srand() < 0.5 });
  }

  const letterSpacing = (v) => { try { x.letterSpacing = v; } catch { /* older engines */ } };

  function text(str, px, py, { size = 16, color = COLORS.text, align = 'center', bold = true, mono = false, spacing = '0px', alpha = 1, glowColor = null } = {}) {
    x.save();
    x.globalAlpha = alpha;
    x.font = `${bold ? 'bold ' : ''}${size}px ${mono ? MONO : FONT}`;
    x.textAlign = align;
    x.textBaseline = 'middle';
    letterSpacing(spacing);
    if (glowColor) { x.shadowColor = glowColor; x.shadowBlur = 14; }
    x.fillStyle = color;
    x.fillText(str, px, py);
    x.restore();
  }

  // --- entity painters ---------------------------------------------------------

  function drawPlayer(p, w) {
    const blink = w.invuln > 0 && Math.floor(w.t * 18) % 2 === 0;
    // motion streak
    const sp = len(p.vx, p.vy);
    if (sp > 60) {
      x.save();
      x.globalCompositeOperation = 'lighter';
      x.strokeStyle = COLORS.player;
      x.globalAlpha = clamp(sp / 700, 0.08, 0.4);
      x.lineWidth = 7;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(p.x, p.y);
      x.lineTo(p.x - p.vx * 0.055, p.y - p.vy * 0.055);
      x.stroke();
      x.restore();
    }
    drawGlow(x, COLORS.player, p.x, p.y, 48, blink ? 0.25 : 0.85);
    x.save();
    x.translate(p.x, p.y);
    x.rotate(p.angle);
    x.globalAlpha = blink ? 0.35 : 1;
    // hull: a notched dart, sized off the ship radius
    const R = PLAYER.radius;
    x.beginPath();
    x.moveTo(R * 1.25, 0);
    x.lineTo(-R * 0.78, -R * 0.82);
    x.lineTo(-R * 0.36, 0);
    x.lineTo(-R * 0.78, R * 0.82);
    x.closePath();
    const hull = x.createLinearGradient(17, 0, -11, 0);
    hull.addColorStop(0, '#eafeff');
    hull.addColorStop(0.5, COLORS.player);
    hull.addColorStop(1, '#0e5d70');
    x.fillStyle = hull;
    x.fill();
    x.strokeStyle = '#d9ffff';
    x.lineWidth = 1.6;
    x.stroke();
    // cockpit core
    x.beginPath();
    x.arc(3, 0, 3.4, 0, TAU);
    x.fillStyle = '#ffffff';
    x.fill();
    // dash charge ring
    if (w.dashCd > 0) {
      const frac = 1 - w.dashCd / PLAYER.dashCooldown;
      x.beginPath();
      x.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
      x.strokeStyle = 'rgba(93,242,255,0.5)';
      x.lineWidth = 2;
      x.stroke();
    }
    x.restore();
    x.globalAlpha = 1;
    if (w.shield) {
      x.save();
      x.globalCompositeOperation = 'lighter';
      const r = 26 + Math.sin(w.t * 6) * 2;
      x.beginPath(); x.arc(p.x, p.y, r, 0, TAU);
      x.strokeStyle = 'rgba(105,255,158,0.85)'; x.lineWidth = 2.4; x.stroke();
      drawGlow(x, COLORS.power, p.x, p.y, 40, 0.5);
      x.restore();
    }
  }

  function drawEnemy(e, w) {
    const windup = e.windup > 0 || e.pattern === 0;
    const base = { chaser: COLORS.chaser, shard: COLORS.shard, splitter: COLORS.splitter, orbiter: COLORS.orbiter, warden: COLORS.warden }[e.type];
    // A hit tints toward white but keeps the enemy's hue, so nothing blooms into a white blob.
    const col = e.flash > 0 ? { chaser: '#ffc2cd', shard: '#ffe3b3', splitter: '#ffe3b3', orbiter: '#d3cbff', warden: '#ff9df0' }[e.type] : base;
    drawGlow(x, e.flash > 0 ? col : base, e.x, e.y, e.r * (e.type === 'warden' ? 2.8 : 2.6), e.type === 'warden' ? (e.flash > 0 ? 0.7 : 0.62) : 0.62);
    x.save();
    x.translate(e.x, e.y);
    const poly = (n, r, rot) => {
      x.beginPath();
      for (let i = 0; i < n; i += 1) {
        const a = rot + (i / n) * TAU;
        const px = Math.cos(a) * r; const py = Math.sin(a) * r;
        if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.closePath();
    };
    if (e.type === 'chaser') {
      x.rotate(Math.atan2(e.vy, e.vx));
      x.beginPath();
      x.moveTo(e.r + 5, 0); x.lineTo(-e.r, -e.r * 0.9); x.lineTo(-e.r * 0.45, 0); x.lineTo(-e.r, e.r * 0.9);
      x.closePath();
      x.fillStyle = col; x.fill();
      x.strokeStyle = '#ffd7de'; x.lineWidth = 1.4; x.stroke();
      x.beginPath(); x.arc(2, 0, 2.4, 0, TAU); x.fillStyle = '#fff'; x.fill();
    } else if (e.type === 'splitter' || e.type === 'shard') {
      x.rotate(e.spin);
      const r = e.r;
      x.beginPath();
      x.moveTo(r, 0); x.lineTo(0, r); x.lineTo(-r, 0); x.lineTo(0, -r);
      x.closePath();
      x.fillStyle = col; x.fill();
      x.strokeStyle = '#ffe9c2'; x.lineWidth = 1.4; x.stroke();
      x.beginPath();
      const r2 = r * 0.45;
      x.moveTo(r2, 0); x.lineTo(0, r2); x.lineTo(-r2, 0); x.lineTo(0, -r2);
      x.closePath();
      x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 1.2; x.stroke();
    } else if (e.type === 'orbiter') {
      x.rotate(-e.spin * 0.6);
      poly(6, e.r, 0);
      x.fillStyle = col; x.fill();
      x.strokeStyle = '#e4deff'; x.lineWidth = 1.4; x.stroke();
      x.rotate(e.spin * 1.6);
      poly(3, e.r * 0.5, 0);
      x.strokeStyle = '#ffffff'; x.lineWidth = 1.4; x.stroke();
      if (windup) {
        x.rotate(-e.spin * 1.0);
        x.beginPath(); x.arc(0, 0, e.r + 6, 0, TAU);
        x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 2; x.stroke();
      }
    } else if (e.type === 'warden') {
      x.rotate(e.spin * 0.5);
      poly(8, e.r, 0);
      const body = x.createRadialGradient(0, 0, 4, 0, 0, e.r);
      body.addColorStop(0, '#ffd6f6');
      body.addColorStop(0.55, col);
      body.addColorStop(1, '#5c0f52');
      x.fillStyle = body; x.fill();
      x.strokeStyle = '#ffc4ef'; x.lineWidth = 2; x.stroke();
      x.rotate(-e.spin * 1.3);
      poly(8, e.r * 0.62, Math.PI / 8);
      x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 1.6; x.stroke();
      x.beginPath(); x.arc(0, 0, 6 + Math.sin(e.t * 5) * 1.5, 0, TAU);
      x.fillStyle = '#ffffff'; x.fill();
      x.rotate(e.spin * 0.8);
      // hp arc
      const frac = e.hp / e.maxHp;
      x.beginPath(); x.arc(0, 0, e.r + 10, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
      x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 2.6; x.stroke();
      if (windup) {
        x.beginPath(); x.arc(0, 0, e.r + 16, 0, TAU);
        x.strokeStyle = 'rgba(255,60,224,0.9)'; x.lineWidth = 2.4; x.stroke();
      }
    }
    x.restore();
  }

  function drawTelegraph(tg) {
    if (tg.t < 0) return;
    const p = tg.t / tg.total;
    const col = tg.type === 'warden' ? COLORS.warden : COLORS.chaser;
    x.save();
    x.translate(tg.x, tg.y);
    x.globalCompositeOperation = 'lighter';
    x.strokeStyle = col;
    x.globalAlpha = 0.25 + 0.55 * p;
    x.setLineDash([6, 6]);
    x.lineDashOffset = -w_t * 40;
    x.beginPath(); x.arc(0, 0, 10 + (1 - p) * 26, 0, TAU); x.lineWidth = 2; x.stroke();
    x.setLineDash([]);
    x.beginPath(); x.arc(0, 0, 4 + p * 6, 0, TAU); x.fillStyle = col; x.globalAlpha = 0.5 + 0.4 * Math.sin(w_t * 20); x.fill();
    x.restore();
    x.globalAlpha = 1;
  }

  function drawPickup(k) {
    const bob = Math.sin(k.t * 3.4) * 3;
    const col = k.kind === 'core' ? COLORS.core : COLORS.power;
    const label = k.kind === 'core' ? '+' : { trinity: 'T', aegis: 'A', tempo: 'S', power: '?' }[k.kind];
    x.save();
    x.globalCompositeOperation = 'lighter';
    drawGlow(x, col, k.x, k.y + bob, 30, 0.85);
    x.restore();
    x.save();
    x.translate(k.x, k.y + bob);
    x.rotate(Math.sin(k.t * 1.8) * 0.18);
    x.beginPath();
    const r = 11;
    x.moveTo(r, 0); x.lineTo(0, r); x.lineTo(-r, 0); x.lineTo(0, -r);
    x.closePath();
    x.fillStyle = 'rgba(8,16,24,0.92)';
    x.fill();
    x.strokeStyle = col; x.lineWidth = 2; x.stroke();
    x.restore();
    text(label, k.x, k.y + bob + 0.5, { size: 12, color: col, spacing: '0px', glowColor: col });
    if (k.life < 2.5) { /* blink */ }
  }

  function drawBeam(w) {
    if (w.beam <= 0) return;
    const p = w.player;
    const prog = 1 - w.beam / PLAYER.beamTime;
    const env = Math.sin(Math.PI * clamp(prog, 0, 1));
    const dx = Math.cos(w.beamAngle); const dy = Math.sin(w.beamAngle);
    // where the beam meets the arena wall
    let d = 2400;
    if (dx > 0.001) d = Math.min(d, (ARENA.x + ARENA.w - p.x) / dx);
    if (dx < -0.001) d = Math.min(d, (ARENA.x - p.x) / dx);
    if (dy > 0.001) d = Math.min(d, (ARENA.y + ARENA.h - p.y) / dy);
    if (dy < -0.001) d = Math.min(d, (ARENA.y - p.y) / dy);
    const ex = p.x + dx * d; const ey = p.y + dy * d;
    x.save();
    x.globalCompositeOperation = 'lighter';
    const band = (width, color, alpha) => {
      const grad = x.createLinearGradient(p.x, p.y, ex, ey);
      grad.addColorStop(0, color);
      grad.addColorStop(0.8, color);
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
    band(120 * env, 'rgba(80,190,255,0.5)', 1);
    band(64 * env, 'rgba(140,246,255,0.8)', 1);
    band(30 * env, 'rgba(235,253,255,1)', 1);
    band(9 * env, '#ffffff', 1);
    // flicker streaks riding the beam
    for (let i = 0; i < 5; i += 1) {
      const t = ((w_t * (2.2 + i * 0.6) + i * 0.37) % 1);
      const fx = p.x + dx * d * t; const fy = p.y + dy * d * t;
      drawGlow(x, '#eafeff', fx, fy, 22 * env, 0.7);
    }
    drawGlow(x, '#aef6ff', ex, ey, 90 * env + 30, 1);
    drawGlow(x, '#ffffff', p.x, p.y, 70 * env, 1);
    x.restore();
  }

  // --- HUD -------------------------------------------------------------------

  function chip(px, py, w, h, color, alpha = 1) {
    x.save();
    x.globalAlpha = alpha;
    x.beginPath();
    x.roundRect(px, py, w, h, 6);
    x.fillStyle = 'rgba(6,12,20,0.78)';
    x.fill();
    x.strokeStyle = color;
    x.lineWidth = 1.4;
    x.stroke();
    x.restore();
  }

  function drawHUD(w) {
    // top band
    const band = x.createLinearGradient(0, 0, 0, 78);
    band.addColorStop(0, 'rgba(4,8,14,0.85)');
    band.addColorStop(1, 'rgba(4,8,14,0)');
    x.fillStyle = band;
    x.fillRect(0, 0, VIEW.width, 78);

    // lives, top-left
    text('LIVES', 24, 24, { size: 11, color: COLORS.textDim, align: 'left', spacing: '3px' });
    for (let i = 0; i < LIVES.max; i += 1) {
      const px = 30 + i * 30;
      const py = 48;
      x.save();
      x.translate(px, py);
      x.beginPath();
      x.moveTo(11, 0); x.lineTo(-8, -8); x.lineTo(-4, 0); x.lineTo(-8, 8);
      x.closePath();
      if (i < w.lives) {
        x.fillStyle = COLORS.player;
        x.shadowColor = COLORS.player; x.shadowBlur = 8;
        x.fill();
      } else {
        x.strokeStyle = 'rgba(93,242,255,0.28)';
        x.lineWidth = 1.4;
        x.stroke();
      }
      x.restore();
    }

    // score, top-center
    text('SCORE', VIEW.width / 2, 20, { size: 12, color: COLORS.textDim, spacing: '6px' });
    text(formatScore(w.score), VIEW.width / 2, 47, { size: 34, color: '#ffffff', mono: false, spacing: '3px', glowColor: 'rgba(140,246,255,0.9)' });

    // multiplier chip
    if (w.mult > 1) {
      const label = `x${w.mult}`;
      x.font = `bold 20px ${FONT}`;
      const tw = x.measureText(label).width + 26;
      chip(VIEW.width / 2 + 92, 32, tw, 30, COLORS.gold);
      text(label, VIEW.width / 2 + 92 + tw / 2, 47, { size: 18, color: COLORS.gold, spacing: '1px', glowColor: COLORS.gold });
      // combo timer bar under the chip
      const frac = clamp(w.comboTimer / COMBO.window, 0, 1);
      x.fillStyle = 'rgba(255,209,102,0.9)';
      x.fillRect(VIEW.width / 2 + 92, 64, tw * frac, 3);
    }

    // wave badge, top-right
    const elite = w.wave % WAVES.eliteEvery === 0 && w.wave > 0;
    const waveLabel = w.wave > 0 ? `WAVE ${String(w.wave).padStart(2, '0')}` : 'WAVE —';
    x.font = `bold 19px ${FONT}`;
    const ww = x.measureText(waveLabel).width + 30;
    chip(VIEW.width - ww - 22, 18, ww, 32, elite ? COLORS.warden : COLORS.wall);
    text(waveLabel, VIEW.width - ww / 2 - 22, 35, { size: 18, color: elite ? COLORS.warden : COLORS.wallHot, spacing: '2px', glowColor: elite ? COLORS.warden : 'rgba(63,212,255,0.8)' });
    if (elite) text('ELITE', VIEW.width - ww / 2 - 22, 55, { size: 10, color: COLORS.warden, spacing: '4px' });

    // overdrive meter, bottom-center
    const mw = 340;
    const mx = VIEW.width / 2 - mw / 2;
    const my = VIEW.height - 34;
    chip(mx - 8, my - 10, mw + 16, 26, 'rgba(140,246,255,0.35)', 0.9);
    const ready = w.overdrive >= OVERDRIVE.max;
    const fill = clamp(w.overdrive / OVERDRIVE.max, 0, 1);
    if (fill > 0) {
      const grad = x.createLinearGradient(mx, 0, mx + mw, 0);
      grad.addColorStop(0, '#3fd4ff');
      grad.addColorStop(1, ready ? '#ffffff' : '#9ff3ff');
      x.fillStyle = grad;
      x.shadowColor = '#5df2ff'; x.shadowBlur = ready ? 16 : 8;
      x.fillRect(mx, my - 3, mw * fill, 12);
      x.shadowBlur = 0;
    }
    // segment ticks
    x.fillStyle = 'rgba(4,10,16,0.8)';
    for (let i = 1; i < 10; i += 1) x.fillRect(mx + (mw / 10) * i, my - 3, 2, 12);
    const odLabel = ready ? (Math.floor(w.t * 6) % 2 === 0 ? 'OVERDRIVE READY — PRESS E' : 'OVERDRIVE READY') : 'OVERDRIVE';
    text(odLabel, VIEW.width / 2, my - 20, { size: 12, color: ready ? '#ffffff' : COLORS.textDim, spacing: '4px', glowColor: ready ? '#5df2ff' : null });

    // power chips, bottom-left
    let py = VIEW.height - 40;
    for (const key of ['trinity', 'aegis', 'tempo']) {
      const t = key === 'aegis' ? (w.shield ? POWERS.aegis.time : 0) : w.powers[key];
      if (t <= 0) continue;
      const label = POWERS[key].label;
      x.font = `bold 11px ${FONT}`;
      const cw = x.measureText(label).width + 34;
      chip(20, py, cw, 22, COLORS.power, 0.95);
      text(label, 20 + 10, py + 11, { size: 11, color: COLORS.power, align: 'left', spacing: '1px' });
      const frac = clamp(t / POWERS[key].time, 0, 1);
      x.fillStyle = COLORS.power;
      x.fillRect(20 + cw - 18, py + 6, 10 * frac, 10);
      py -= 28;
    }

    // dash hint, bottom-left corner
    const dashReady = w.dashCd <= 0;
    text(dashReady ? 'DASH READY' : 'DASH', 20, VIEW.height - 12, { size: 10, color: dashReady ? COLORS.text : COLORS.textDim, align: 'left', spacing: '2px', alpha: dashReady ? 0.9 : 0.55 });
  }

  // --- screens -----------------------------------------------------------------

  function drawTitle(w, best) {
    x.fillStyle = 'rgba(4,8,16,0.42)';
    x.fillRect(0, 0, VIEW.width, VIEW.height);

    // emblem: a prism splitting a beam
    const cx = VIEW.width / 2;
    const cy = 258;
    x.save();
    x.globalCompositeOperation = 'lighter';
    drawGlow(x, COLORS.player, cx, cy, 110, 0.6);
    // incoming beam
    x.strokeStyle = 'rgba(255,255,255,0.9)';
    x.lineWidth = 3;
    x.beginPath(); x.moveTo(cx - 150, cy); x.lineTo(cx - 18, cy); x.stroke();
    // refracted spectrum, each ray fading as it leaves the prism
    const cols = ['#ff4d6d', '#ffd166', '#69ff9e', '#5df2ff', '#7c6bff'];
    for (let i = 0; i < cols.length; i += 1) {
      const a = (i - 2) * 0.16 + Math.sin(w.t * 1.4 + i) * 0.02;
      const ex2 = cx + 230; const ey2 = cy + Math.tan(a) * 220;
      const rg = x.createLinearGradient(cx + 10, cy, ex2, ey2);
      rg.addColorStop(0, cols[i]);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      x.strokeStyle = rg;
      x.globalAlpha = 0.95;
      x.lineWidth = 2.6;
      x.beginPath();
      x.moveTo(cx + 10, cy);
      x.lineTo(ex2, ey2);
      x.stroke();
    }
    x.restore();
    // the prism itself
    x.save();
    x.translate(cx, cy);
    x.beginPath();
    x.moveTo(22, 16); x.lineTo(-22, 16); x.lineTo(0, -22);
    x.closePath();
    const g = x.createLinearGradient(0, -22, 0, 16);
    g.addColorStop(0, '#eafeff');
    g.addColorStop(1, '#0e5d70');
    x.fillStyle = g;
    x.fill();
    x.strokeStyle = '#d9ffff';
    x.lineWidth = 2;
    x.stroke();
    x.restore();

    text('PRISM BREACH', VIEW.width / 2, 368, { size: 74, color: '#ffffff', spacing: '14px', glowColor: 'rgba(93,242,255,0.95)' });
    text('RICOCHET ARENA PROTOCOL', VIEW.width / 2, 416, { size: 15, color: COLORS.textDim, spacing: '9px' });

    // controls panel
    const rows = [
      ['WASD / ARROWS', 'MOVE'],
      ['MOUSE', 'AIM  ·  HOLD TO FIRE'],
      ['SPACE / SHIFT', 'DASH'],
      ['E', 'OVERDRIVE BEAM'],
      ['BANK SHOTS OFF WALLS', 'DOUBLE DAMAGE'],
    ];
    let py = 486;
    for (const [k, v] of rows) {
      text(k, cx - 30, py, { size: 13, color: COLORS.text, align: 'right', mono: true, spacing: '1px' });
      text(v, cx - 6, py, { size: 13, color: COLORS.textDim, align: 'left', spacing: '1px' });
      py += 26;
    }
    if (best > 0) text(`BEST ${formatScore(best)}`, VIEW.width / 2, py + 8, { size: 14, color: COLORS.gold, spacing: '3px', glowColor: 'rgba(255,209,102,0.6)' });

    const pulse = 0.55 + 0.45 * Math.sin(w.t * 3.2);
    text('PRESS ENTER TO LAUNCH', VIEW.width / 2, 700, { size: 21, color: '#ffffff', spacing: '6px', alpha: pulse, glowColor: '#5df2ff' });
    text('M SOUND · P PAUSE', VIEW.width / 2, 736, { size: 11, color: COLORS.textDim, spacing: '3px', alpha: 0.8 });
  }

  function drawPaused(w) {
    x.fillStyle = 'rgba(3,6,12,0.6)';
    x.fillRect(0, 0, VIEW.width, VIEW.height);
    text('PAUSED', VIEW.width / 2, VIEW.height / 2 - 20, { size: 46, color: '#ffffff', spacing: '10px', glowColor: '#5df2ff' });
    text('P — RESUME     M — SOUND', VIEW.width / 2, VIEW.height / 2 + 34, { size: 14, color: COLORS.textDim, spacing: '3px' });
  }

  function drawOver(w, best, isNewBest) {
    x.fillStyle = 'rgba(6,3,8,0.66)';
    x.fillRect(0, 0, VIEW.width, VIEW.height);
    const cx = VIEW.width / 2;
    chip(cx - 300, 172, 600, 400, 'rgba(255,77,109,0.5)', 1);

    text('SIGNAL LOST', cx, 216, { size: 40, color: COLORS.danger, spacing: '8px', glowColor: 'rgba(255,77,109,0.9)' });
    text('FINAL SCORE', cx, 262, { size: 13, color: COLORS.textDim, spacing: '6px' });
    text(formatScore(w.score), cx, 306, { size: 52, color: '#ffffff', spacing: '4px', glowColor: 'rgba(140,246,255,0.9)' });
    if (isNewBest) text('NEW BEST', cx, 344, { size: 15, color: COLORS.gold, spacing: '6px', glowColor: COLORS.gold });
    else if (best > 0) text(`BEST ${formatScore(best)}`, cx, 344, { size: 14, color: COLORS.textDim, spacing: '3px' });

    const s = w.stats;
    const cells = [
      ['WAVE', String(w.wave)],
      ['KILLS', String(s.kills)],
      ['MAX COMBO', `x${Math.min(1 + Math.floor(s.maxCombo / COMBO.killsPerStep), COMBO.maxMult)} (${s.maxCombo})`],
      ['BANK KILLS', String(s.banks)],
      ['GRAZES', String(s.grazes)],
    ];
    let px = cx - 264;
    for (const [label, val] of cells) {
      text(label, px + 52, 402, { size: 10, color: COLORS.textDim, spacing: '2px' });
      text(val, px + 52, 424, { size: 18, color: COLORS.text, spacing: '1px' });
      px += 108;
    }
    const pulse = 0.55 + 0.45 * Math.sin(w.t * 3.2);
    text('ENTER — REDEPLOY', cx, 500, { size: 20, color: '#ffffff', spacing: '5px', alpha: pulse, glowColor: '#5df2ff' });
    text('ESC — TITLE', cx, 534, { size: 12, color: COLORS.textDim, spacing: '3px' });
  }

  // --- frame --------------------------------------------------------------------

  let w_t = 0; // renderer's own clock for purely visual motion

  function drawBackground(w) {
    x.drawImage(bg, 0, 0);
    // nebula drift
    x.save();
    x.globalCompositeOperation = 'lighter';
    x.globalAlpha = 0.05 + 0.03 * Math.sin(w_t * 0.21);
    drawGlow(x, '#123a5e', 300 + Math.sin(w_t * 0.05) * 40, 190 + Math.cos(w_t * 0.04) * 30, 430);
    drawGlow(x, '#3a1152', 1050 + Math.cos(w_t * 0.045) * 40, 620 + Math.sin(w_t * 0.05) * 30, 460);
    x.restore();
    // stars
    for (const s of stars) {
      const tw = 0.6 + 0.4 * Math.sin(w_t * (s.deep ? 0.7 : 1.6) + s.ph);
      x.globalAlpha = s.a * tw;
      x.fillStyle = s.deep ? '#5f87b0' : '#cfeaff';
      x.fillRect(s.x, s.y, s.s, s.s);
    }
    x.globalAlpha = 1;
    // grid with a hot pulse travelling through it
    x.save();
    x.beginPath();
    x.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    x.clip();
    x.globalAlpha = 0.75 + 0.25 * Math.sin(w_t * 1.8);
    x.drawImage(grid, ARENA.x, ARENA.y);
    // light pool under the player
    if (w.state === 'play') {
      x.globalCompositeOperation = 'lighter';
      drawGlow(x, '#1a4a66', w.player.x, w.player.y, 240, 0.5);
    }
    x.restore();
  }

  function drawWalls(w) {
    x.save();
    // outer soft wall
    x.shadowColor = COLORS.wall;
    x.shadowBlur = 22;
    x.strokeStyle = 'rgba(63,212,255,0.5)';
    x.lineWidth = 2;
    x.strokeRect(ARENA.x - 1, ARENA.y - 1, ARENA.w + 2, ARENA.h + 2);
    x.shadowBlur = 0;
    // crisp inner line
    x.strokeStyle = 'rgba(159,243,255,0.85)';
    x.lineWidth = 1;
    x.strokeRect(ARENA.x + 2, ARENA.y + 2, ARENA.w - 4, ARENA.h - 4);
    // breach ticks: bright dashes cycling the perimeter
    x.strokeStyle = COLORS.wallHot;
    x.lineWidth = 3;
    const per = 2 * (ARENA.w + ARENA.h);
    const dash = 26; const gap = per / 9 - dash;
    x.lineDashOffset = -(w_t * 60) % (dash + gap);
    x.setLineDash([dash, gap]);
    x.strokeRect(ARENA.x - 1, ARENA.y - 1, ARENA.w + 2, ARENA.h + 2);
    x.setLineDash([]);
    // corner brackets
    const b = 16;
    x.strokeStyle = '#ffffff';
    x.lineWidth = 2.4;
    const cs = [
      [ARENA.x - 4, ARENA.y - 4, 1, 1], [ARENA.x + ARENA.w + 4, ARENA.y - 4, -1, 1],
      [ARENA.x - 4, ARENA.y + ARENA.h + 4, 1, -1], [ARENA.x + ARENA.w + 4, ARENA.y + ARENA.h + 4, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of cs) {
      x.beginPath();
      x.moveTo(cx + sx * b, cy); x.lineTo(cx, cy); x.lineTo(cx, cy + sy * b);
      x.stroke();
    }
    x.restore();
  }

  /** Paint one frame. `screen` is 'title' | 'play' | 'paused' | 'over'. */
  function draw(w, screen, best, isNewBest) {
    w_t += 1 / 60;
    x.clearRect(0, 0, VIEW.width, VIEW.height);
    x.save();
    // screen shake (gameplay only)
    if (screen === 'play' || screen === 'over') {
      const s = w.shake * w.shake * 14;
      if (s > 0.2) x.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    drawBackground(w);
    drawWalls(w);
    for (const tg of w.telegraphs) drawTelegraph(tg);
    for (const k of w.pickups) drawPickup(k);
    for (const e of w.enemies) drawEnemy(e, w);
    // orbs
    x.save();
    x.globalCompositeOperation = 'lighter';
    for (const o of w.orbs) {
      drawGlow(x, COLORS.orb, o.x, o.y, 20, 0.8);
      x.beginPath(); x.arc(o.x, o.y, o.r, 0, TAU);
      x.fillStyle = '#2a1245'; x.fill();
      x.strokeStyle = COLORS.orb; x.lineWidth = 2; x.stroke();
      x.beginPath(); x.arc(o.x, o.y, 2.2, 0, TAU);
      x.fillStyle = '#ffffff'; x.fill();
    }
    // bullets with trails
    for (const b of w.bullets) {
      const col = b.banked ? COLORS.banked : COLORS.bullet;
      drawGlow(x, col, b.x, b.y, 13, 0.9);
      x.strokeStyle = col;
      x.lineWidth = 3.4;
      x.lineCap = 'round';
      x.globalAlpha = 0.9;
      x.beginPath();
      x.moveTo(b.x - b.vx * 0.018, b.y - b.vy * 0.018);
      x.lineTo(b.x, b.y);
      x.stroke();
      x.globalAlpha = 1;
      if (b.banked) {
        x.save();
        x.translate(b.x, b.y);
        x.rotate(w_t * 9);
        x.fillStyle = '#ffffff';
        x.fillRect(-2.4, -2.4, 4.8, 4.8);
        x.restore();
      }
    }
    drawBeam(w);
    x.restore();
    if (w.state === 'play' || w.state === 'over') drawPlayer(w.player, w);
    // particles
    x.save();
    x.globalCompositeOperation = 'lighter';
    for (const q of w.particles) {
      const f = clamp(q.life / q.max, 0, 1);
      if (q.ring) {
        x.globalAlpha = f * 0.9;
        x.strokeStyle = q.color;
        x.lineWidth = 2.4 * f + 0.6;
        x.beginPath();
        x.arc(q.x, q.y, q.size + (1 - f) * q.grow, 0, TAU);
        x.stroke();
      } else {
        x.globalAlpha = f;
        x.fillStyle = q.color;
        const sz = q.size * (0.5 + f * 0.7);
        x.fillRect(q.x - sz / 2, q.y - sz / 2, sz, sz);
      }
    }
    x.restore();
    x.globalAlpha = 1;
    // floaters
    for (const f of w.floaters) {
      const a = clamp(f.life / f.max, 0, 1);
      text(f.text, f.x, f.y, { size: 14 * f.scale, color: f.color, spacing: '1px', alpha: a, glowColor: f.color });
    }
    x.restore(); // shake

    // damage flash + vignette
    if (w.flash > 0) {
      x.fillStyle = `rgba(255,40,70,${w.flash * 0.28})`;
      x.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    x.drawImage(vignette, 0, 0);

    if (screen === 'play' || screen === 'paused') drawHUD(w);
    if (screen === 'title') drawTitle(w, best);
    if (screen === 'paused') drawPaused(w);
    if (screen === 'over') { drawHUD(w); drawOver(w, best, isNewBest); }
  }

  return { draw };
}
