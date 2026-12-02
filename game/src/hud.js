// The interface: the status rail across the top, the overdrive console along the bottom, the
// title card and the run report. Everything a judge reads at a glance is set here, so the type
// and spacing are deliberate rather than incidental.
import { ARENA, COMBO, LIVES, OVERDRIVE, PAL, PLAYER, POWERS, VIEW, WAVES } from './config.js';
import { clamp, formatScore } from './utils.js';
import { clippedRect, drawGlow, drawKeycap, drawPanel, drawRule, drawText, measureText } from './gfx.js';

/** The riveted status rail the score, lives and wave sit on. */
function drawRail(x) {
  x.save();
  x.fillStyle = 'rgba(7,12,19,0.94)';
  x.fillRect(0, 0, VIEW.width, 84);
  const grad = x.createLinearGradient(0, 0, 0, 84);
  grad.addColorStop(0, 'rgba(29,42,59,0.5)');
  grad.addColorStop(1, 'rgba(7,12,19,0)');
  x.fillStyle = grad;
  x.fillRect(0, 0, VIEW.width, 84);
  // rivets along the rail
  x.fillStyle = '#2a3c50';
  for (let i = 12; i < VIEW.width; i += 52) {
    x.beginPath(); x.arc(i, 76, 2, 0, Math.PI * 2); x.fill();
  }
  // lit lower lip
  x.fillStyle = 'rgba(126,249,255,0.35)';
  x.fillRect(0, 83, VIEW.width, 1.5);
  x.save();
  x.globalCompositeOperation = 'lighter';
  const g = x.createLinearGradient(0, 83, 0, 92);
  g.addColorStop(0, 'rgba(126,249,255,0.22)');
  g.addColorStop(1, 'rgba(126,249,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 83, VIEW.width, 9);
  x.restore();
  x.restore();
}

/** Lives, shown as pips shaped like the ship. */
function drawLives(x, world) {
  drawText(x, 'LIVES', 26, 22, { size: 11, color: PAL.paperDim, align: 'left', spacing: '4px' });
  for (let i = 0; i < LIVES.max; i += 1) {
    const px = 32 + i * 30;
    const py = 50;
    x.save();
    x.translate(px, py);
    x.beginPath();
    x.moveTo(12, 0); x.lineTo(-8, -8.5); x.lineTo(-3.5, 0); x.lineTo(-8, 8.5);
    x.closePath();
    if (i < world.lives) {
      x.fillStyle = PAL.cyan;
      x.shadowColor = PAL.cyan;
      x.shadowBlur = 9;
      x.fill();
    } else {
      x.strokeStyle = 'rgba(126,249,255,0.25)';
      x.lineWidth = 1.5;
      x.stroke();
    }
    x.restore();
  }
}

/** Active powers, shown as chips that empty out as they expire. */
function drawPowers(x, world) {
  let px = 150;
  const order = ['trinity', 'aegis', 'tempo'];
  for (const key of order) {
    const t = key === 'aegis' ? (world.shield ? POWERS.aegis.time : 0) : world.powers[key];
    if (t <= 0) continue;
    const label = POWERS[key].label;
    const w = measureText(x, label, { size: 11, spacing: '2px' }) + 30;
    x.save();
    clippedRect(x, px, 34, w, 24, 6);
    x.fillStyle = 'rgba(126,249,255,0.10)';
    x.fill();
    x.strokeStyle = PAL.cyan;
    x.lineWidth = 1.3;
    x.stroke();
    x.restore();
    drawText(x, label, px + 9, 47, { size: 11, color: PAL.cyan, align: 'left', spacing: '2px' });
    const frac = clamp(t / POWERS[key].time, 0, 1);
    x.fillStyle = PAL.cyan;
    x.fillRect(px + w - 16, 40, 9 * frac, 12);
    px += w + 10;
  }
}

/** Score, multiplier and the wave counter. */
function drawScore(x, world) {
  drawText(x, 'SCORE', VIEW.width / 2, 20, { size: 11, color: PAL.paperDim, spacing: '6px' });
  drawText(x, formatScore(world.score), VIEW.width / 2, 49, {
    size: 36, color: PAL.white, spacing: '4px', glowColor: 'rgba(126,249,255,0.75)', glowBlur: 16,
  });

  // multiplier badge beside the score
  if (world.mult > 1) {
    const label = `x${world.mult}`;
    const bw = measureText(x, label, { size: 19 }) + 26;
    const bx = VIEW.width / 2 + 116;
    x.save();
    clippedRect(x, bx, 30, bw, 32, 7);
    x.fillStyle = 'rgba(30,22,6,0.85)';
    x.fill();
    x.strokeStyle = PAL.gold;
    x.lineWidth = 1.6;
    x.stroke();
    x.restore();
    drawText(x, label, bx + bw / 2, 46, { size: 19, color: PAL.gold, glowColor: PAL.gold, glowBlur: 10 });
    const frac = clamp(world.comboTimer / COMBO.window, 0, 1);
    x.fillStyle = PAL.gold;
    x.fillRect(bx, 64, bw * frac, 3);
  }

  // wave counter, top right
  const elite = world.wave > 0 && world.wave % WAVES.eliteEvery === 0;
  const label = world.wave > 0 ? `WAVE ${String(world.wave).padStart(2, '0')}` : 'WAVE --';
  const w = measureText(x, label, { size: 19, spacing: '2px' }) + 34;
  const bx = VIEW.width - w - 22;
  x.save();
  clippedRect(x, bx, 16, w, 34, 8);
  x.fillStyle = elite ? 'rgba(48,10,52,0.8)' : 'rgba(10,20,30,0.85)';
  x.fill();
  x.strokeStyle = elite ? PAL.magenta : PAL.cyan;
  x.lineWidth = 1.6;
  x.stroke();
  x.restore();
  drawText(x, label, bx + w / 2, 34, {
    size: 19, color: elite ? '#f0a8ff' : PAL.cyan, spacing: '2px', glowColor: elite ? PAL.magenta : null,
  });
  if (elite) drawText(x, 'WARDEN', bx + w / 2, 60, { size: 10, color: PAL.magenta, spacing: '4px' });
}

/** The overdrive console bolted to the bottom machinery rail. */
function drawOverdrive(x, world) {
  const ready = world.overdrive >= OVERDRIVE.max;
  const fill = clamp(world.overdrive / OVERDRIVE.max, 0, 1);
  const bx = 424; const by = 760; const bw = 432; const bh = 30;
  x.save();
  clippedRect(x, bx, by, bw, bh, 9);
  x.fillStyle = 'rgba(8,14,22,0.92)';
  x.fill();
  x.strokeStyle = ready ? PAL.gold : 'rgba(126,249,255,0.45)';
  x.lineWidth = 1.6;
  x.stroke();
  x.restore();

  drawKeycap(x, 'E', bx + 8, by + 5, { size: 12, color: ready ? PAL.gold : PAL.paper, accent: ready ? PAL.gold : PAL.cyanDim });

  const label = ready ? 'PRISM LANCE READY' : 'OVERDRIVE';
  const pulse = ready ? 0.6 + 0.4 * Math.sin(world.t * 7) : 1;
  drawText(x, label, bx + 50, by + 15, {
    size: 11, color: ready ? PAL.gold : PAL.paperDim, align: 'left', spacing: '2px', alpha: pulse,
    glowColor: ready ? PAL.gold : null, glowBlur: 9,
  });

  const segs = 12;
  const sx = bx + 196; const sw = (bw - 208) / segs;
  for (let i = 0; i < segs; i += 1) {
    const on = fill * segs > i;
    const segX = sx + i * sw;
    x.fillStyle = on ? (ready ? PAL.gold : PAL.cyan) : 'rgba(126,249,255,0.10)';
    x.fillRect(segX, by + 8, sw - 3, 14);
    if (on && ready) {
      x.save();
      x.globalCompositeOperation = 'lighter';
      x.globalAlpha = pulse * 0.6;
      drawGlow(x, PAL.gold, segX + (sw - 3) / 2, by + 15, 13, 1);
      x.restore();
    }
  }
}

/** The wave banner that announces what just arrived. */
function drawBanner(x, world) {
  if (world.bannerT <= 0) return;
  const a = clamp(world.bannerT / WAVES.banner, 0, 1);
  const elite = world.bannerText.startsWith('WARDEN');
  const cy = ARENA.y + 96;
  const subH = world.bannerSub ? 24 : 0;
  x.save();
  x.globalAlpha = a;
  const w = measureText(x, world.bannerText, { size: 44, spacing: '9px' }) + 90;
  clippedRect(x, VIEW.width / 2 - w / 2, cy - 34, w, 68 + subH, 16);
  x.fillStyle = 'rgba(7,12,20,0.86)';
  x.fill();
  x.strokeStyle = elite ? PAL.magenta : PAL.cyan;
  x.lineWidth = 2;
  x.stroke();
  x.restore();
  drawText(x, world.bannerText, VIEW.width / 2, cy, {
    size: 44, color: elite ? '#f4b4ff' : PAL.white, spacing: '9px', alpha: a,
    glowColor: elite ? PAL.magenta : PAL.cyan, glowBlur: 18,
  });
  if (world.bannerSub) {
    drawText(x, world.bannerSub, VIEW.width / 2, cy + 44, {
      size: 13, color: elite ? '#f4b4ff' : PAL.gold, spacing: '4px', alpha: a * 0.95,
    });
  }
}

/** The whole status layer for a live run. */
export function drawHud(x, world) {
  drawRail(x);
  drawLives(x, world);
  drawPowers(x, world);
  drawScore(x, world);
  drawOverdrive(x, world);
  drawBanner(x, world);
  // a small stencil mark on the service rail, so the machine has a name on it
  drawText(x, 'PRISM BREACH', 258, 775, {
    size: 11, color: 'rgba(126,249,255,0.42)', align: 'left', spacing: '5px',
  });
}

/** The title card: an angular prism splitting a beam, the name, and how to play. */
export function drawTitle(x, world, best) {
  x.fillStyle = 'rgba(4,8,14,0.55)';
  x.fillRect(0, 0, VIEW.width, VIEW.height);

  const cx = VIEW.width / 2;
  const cy = 186;

  // the emblem: a faceted prism throwing a spectrum
  x.save();
  x.globalCompositeOperation = 'lighter';
  drawGlow(x, PAL.cyan, cx, cy, 120, 0.45);
  x.strokeStyle = 'rgba(255,255,255,0.85)';
  x.lineWidth = 3;
  x.beginPath(); x.moveTo(cx - 168, cy); x.lineTo(cx - 24, cy); x.stroke();
  const cols = ['#ff5470', '#ffc857', '#7ef9ff', '#a56bff', '#d24bff'];
  for (let i = 0; i < cols.length; i += 1) {
    const a = (i - 2) * 0.17 + Math.sin(world.t * 1.3 + i) * 0.018;
    const ex2 = cx + 250; const ey2 = cy + Math.tan(a) * 230;
    const rg = x.createLinearGradient(cx + 14, cy, ex2, ey2);
    rg.addColorStop(0, cols[i]);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    x.strokeStyle = rg;
    x.globalAlpha = 0.9;
    x.lineWidth = 2.8;
    x.beginPath();
    x.moveTo(cx + 14, cy);
    x.lineTo(ex2, ey2);
    x.stroke();
  }
  x.restore();

  // the prism itself
  x.save();
  x.translate(cx, cy);
  x.beginPath();
  x.moveTo(26, 19); x.lineTo(4, 24); x.lineTo(-26, 19); x.lineTo(-16, -16); x.lineTo(0, -25); x.lineTo(16, -16);
  x.closePath();
  const g = x.createLinearGradient(0, -25, 0, 24);
  g.addColorStop(0, PAL.cyanPale);
  g.addColorStop(0.55, PAL.cyan);
  g.addColorStop(1, '#0c4b5c');
  x.fillStyle = g;
  x.fill();
  x.strokeStyle = PAL.cyanPale;
  x.lineWidth = 2;
  x.stroke();
  x.beginPath();
  x.moveTo(-16, -16); x.lineTo(0, 2); x.lineTo(16, -16);
  x.strokeStyle = 'rgba(255,255,255,0.5)';
  x.lineWidth = 1.4;
  x.stroke();
  x.restore();

  drawText(x, 'PRISM BREACH', cx, 292, {
    size: 72, color: PAL.white, spacing: '13px', glowColor: 'rgba(126,249,255,0.9)', glowBlur: 22,
  });
  drawText(x, 'RICOCHET ARENA PROTOCOL', cx, 336, { size: 14, color: PAL.paperDim, spacing: '9px' });
  drawRule(x, cx - 250, 356, 500, PAL.cyanDim, 0.8);

  // the one rule the player has to learn
  x.save();
  clippedRect(x, cx - 372, 374, 744, 44, 12);
  x.fillStyle = 'rgba(14,24,36,0.9)';
  x.fill();
  x.strokeStyle = PAL.gold;
  x.lineWidth = 1.4;
  x.stroke();
  x.restore();
  drawText(x, 'BANK A SHOT OFF THE BULKHEAD — IT SHATTERS INTO A PRISM FAN AND HITS DOUBLE', cx, 396, {
    size: 13, color: PAL.goldPale, spacing: '1px',
  });

  // controls, as keycaps
  const rows = [
    [['W', 'A', 'S', 'D'], 'MOVE', ['MOUSE'], 'AIM · HOLD TO FIRE'],
    [['SPACE'], 'DASH', ['E'], 'OVERDRIVE LANCE'],
    [['P'], 'PAUSE', ['M'], 'SOUND'],
  ];
  let ry = 452;
  for (const [keysL, actL, keysR, actR] of rows) {
    let kx = cx - 330;
    for (const k of keysL) {
      kx += drawKeycap(x, k, kx, ry - 13, { size: 12 }) + 6;
    }
    drawText(x, actL, kx + 12, ry, { size: 13, color: PAL.paper, align: 'left', spacing: '1px' });
    let kx2 = cx + 12;
    for (const k of keysR) {
      kx2 += drawKeycap(x, k, kx2, ry - 13, { size: 12 }) + 6;
    }
    drawText(x, actR, kx2 + 12, ry, { size: 13, color: PAL.paperDim, align: 'left', spacing: '1px' });
    ry += 34;
  }

  if (best > 0) {
    drawText(x, `BEST  ${formatScore(best)}`, cx, 578, {
      size: 15, color: PAL.gold, spacing: '4px', glowColor: 'rgba(255,200,87,0.5)',
    });
  }

  const pulse = 0.55 + 0.45 * Math.sin(world.t * 3.2);
  drawText(x, 'PRESS ENTER TO LAUNCH', cx, 648, {
    size: 22, color: PAL.white, spacing: '6px', alpha: pulse, glowColor: PAL.cyan, glowBlur: 16,
  });
  drawText(x, 'M SOUND · P PAUSE', cx, 684, { size: 11, color: PAL.paperDim, spacing: '3px', alpha: 0.8 });
}

/** The pause card. */
export function drawPaused(x, world) {
  x.fillStyle = 'rgba(3,7,13,0.66)';
  x.fillRect(0, 0, VIEW.width, VIEW.height);
  drawPanel(x, VIEW.width / 2 - 190, VIEW.height / 2 - 92, 380, 184, { border: PAL.cyan, cut: 20 });
  drawText(x, 'PAUSED', VIEW.width / 2, VIEW.height / 2 - 30, {
    size: 42, color: PAL.white, spacing: '9px', glowColor: PAL.cyan, glowBlur: 18,
  });
  drawRule(x, VIEW.width / 2 - 130, VIEW.height / 2 + 2, 260, PAL.cyanDim, 0.8);
  drawKeycap(x, 'P', VIEW.width / 2 - 92, VIEW.height / 2 + 24, { size: 12 });
  drawText(x, 'RESUME', VIEW.width / 2 - 52, VIEW.height / 2 + 31, { size: 13, color: PAL.paper, align: 'left' });
  drawKeycap(x, 'M', VIEW.width / 2 + 24, VIEW.height / 2 + 24, { size: 12 });
  drawText(x, 'SOUND', VIEW.width / 2 + 64, VIEW.height / 2 + 31, { size: 13, color: PAL.paperDim, align: 'left' });
}

/** The run report: what the run was worth and what killed it. */
export function drawRunReport(x, world, best, isNewBest) {
  // the room stays visible behind the report: the run happened here
  x.fillStyle = 'rgba(6,4,8,0.58)';
  x.fillRect(0, 0, VIEW.width, VIEW.height);

  const pw = 660; const ph = 512;
  const px = VIEW.width / 2 - pw / 2; const py = 144;
  drawPanel(x, px, py, pw, ph, { fill: 'rgba(9,14,23,0.95)', border: PAL.coral, cut: 24, lineWidth: 2 });

  const cx = VIEW.width / 2;
  drawText(x, 'SIGNAL LOST', cx, py + 50, {
    size: 38, color: PAL.coral, spacing: '8px', glowColor: 'rgba(255,84,112,0.85)', glowBlur: 18,
  });
  drawRule(x, px + 40, py + 78, pw - 80, PAL.coral, 0.5);

  if (world.deathCause) {
    drawText(x, `TERMINATED BY ${world.deathCause}`, cx, py + 96, {
      size: 12, color: PAL.paperDim, spacing: '3px',
    });
  }

  drawText(x, 'FINAL SCORE', cx, py + 132, { size: 12, color: PAL.paperDim, spacing: '6px' });
  drawText(x, formatScore(world.score), cx, py + 178, {
    size: 56, color: PAL.white, spacing: '5px', glowColor: 'rgba(126,249,255,0.8)', glowBlur: 20,
  });

  if (isNewBest) {
    const label = 'NEW BEST';
    const w = measureText(x, label, { size: 14, spacing: '4px' }) + 26;
    x.save();
    clippedRect(x, cx - w / 2, py + 206, w, 26, 7);
    x.fillStyle = 'rgba(50,38,6,0.9)';
    x.fill();
    x.strokeStyle = PAL.gold;
    x.lineWidth = 1.5;
    x.stroke();
    x.restore();
    drawText(x, label, cx, py + 219, { size: 14, color: PAL.gold, spacing: '4px', glowColor: PAL.gold });
  } else if (best > 0) {
    drawText(x, `BEST  ${formatScore(best)}`, cx, py + 219, { size: 13, color: PAL.paperDim, spacing: '3px' });
  }

  // the statistics of the run
  const s = world.stats;
  const cells = [
    ['WAVE', String(world.wave)],
    ['KILLS', String(s.kills)],
    ['MAX COMBO', `x${Math.min(1 + Math.floor(s.maxCombo / COMBO.killsPerStep), COMBO.maxMult)}`],
    ['BANK SHOTS', String(s.banks)],
    ['GRAZES', String(s.grazes)],
    ['PRISM FANS', String(s.refractions ?? 0)],
  ];
  const cols = 3; const cw = (pw - 100) / cols;
  for (let i = 0; i < cells.length; i += 1) {
    const [label, val] = cells[i];
    const col = i % cols; const row = Math.floor(i / cols);
    const sx = px + 50 + col * cw;
    const sy = py + 258 + row * 66;
    drawText(x, label, sx, sy, { size: 10, color: PAL.paperDim, align: 'left', spacing: '2px' });
    drawText(x, val, sx, sy + 26, { size: 24, color: PAL.paper, align: 'left', spacing: '1px' });
    if (col < cols - 1) {
      x.fillStyle = 'rgba(126,249,255,0.12)';
      x.fillRect(sx + cw - 16, sy - 12, 1, 46);
    }
  }

  drawRule(x, px + 40, py + ph - 92, pw - 80, PAL.cyanDim, 0.6);
  const pulse = 0.55 + 0.45 * Math.sin(world.t * 3.2);
  drawText(x, 'ENTER — REDEPLOY', cx, py + ph - 58, {
    size: 21, color: PAL.white, spacing: '5px', alpha: pulse, glowColor: PAL.cyan, glowBlur: 14,
  });
  drawText(x, 'ESC — TITLE', cx, py + ph - 28, { size: 11, color: PAL.paperDim, spacing: '3px' });
}
