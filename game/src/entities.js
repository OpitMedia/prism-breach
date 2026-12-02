// The cast. Every shape here is drawn as an angular crystal rather than a circle, so the field
// reads at a glance even when a dozen of them are on screen. The pilot and their bolts are cool;
// everything that can kill the pilot is warm.
import { BULLET, GRAZE, PAL, PLAYER, POWERS, REFRACT, SPECTRUM } from './config.js';
import { clamp, crystalPath, polygonPath, TAU } from './utils.js';
import { drawGlow, drawText } from './gfx.js';

const ENEMY_HUE = {
  shardling: PAL.amber,
  geode: PAL.coral,
  gyro: PAL.violet,
  splinter: PAL.gold,
  lance: PAL.bone,
  cinder: PAL.ember,
  warden: PAL.magenta,
};

const ENEMY_HOT = {
  shardling: '#ffd9a8',
  geode: '#ffc0cc',
  gyro: '#ded0ff',
  splinter: '#fff2cf',
  lance: '#ffffff',
  cinder: '#ffc09a',
  warden: '#f5b6ff',
};

/** The pilot: a swept prism dart with a turning crystal core and twin engine flares. */
export function drawPilot(x, world) {
  const p = world.player;
  const blink = world.invuln > 0 && Math.floor(world.t * 18) % 2 === 0;
  const R = PLAYER.radius;

  // motion streak
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > 70) {
    x.save();
    x.globalCompositeOperation = 'lighter';
    x.strokeStyle = PAL.cyan;
    x.globalAlpha = clamp(sp / 760, 0.08, 0.34);
    x.lineWidth = 8;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(p.x, p.y);
    x.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
    x.stroke();
    x.restore();
  }

  drawGlow(x, PAL.cyan, p.x, p.y, 46, blink ? 0.2 : 0.7);

  x.save();
  x.translate(p.x, p.y);
  x.rotate(p.angle);
  x.globalAlpha = blink ? 0.32 : 1;

  // swept wings, drawn behind the hull
  x.strokeStyle = 'rgba(126,249,255,0.75)';
  x.lineWidth = 2.2;
  x.beginPath();
  x.moveTo(R * 0.35, -R * 0.5); x.lineTo(-R * 0.95, -R * 1.5); x.lineTo(-R * 0.5, -R * 0.35);
  x.moveTo(R * 0.35, R * 0.5); x.lineTo(-R * 0.95, R * 1.5); x.lineTo(-R * 0.5, R * 0.35);
  x.stroke();

  // hull: a long faceted crystal with a notched tail
  x.beginPath();
  x.moveTo(R * 1.4, 0);
  x.lineTo(R * 0.2, -R * 0.92);
  x.lineTo(-R * 0.38, -R * 0.46);
  x.lineTo(-R * 0.98, -R * 0.52);
  x.lineTo(-R * 0.74, 0);
  x.lineTo(-R * 0.98, R * 0.52);
  x.lineTo(-R * 0.38, R * 0.46);
  x.lineTo(R * 0.2, R * 0.92);
  x.closePath();
  const hull = x.createLinearGradient(R * 1.4, 0, -R, 0);
  hull.addColorStop(0, PAL.cyanPale);
  hull.addColorStop(0.42, PAL.cyan);
  hull.addColorStop(1, '#0d5364');
  x.fillStyle = hull;
  x.fill();
  x.strokeStyle = PAL.cyanPale;
  x.lineWidth = 1.7;
  x.stroke();

  // facet split down the spine
  x.strokeStyle = 'rgba(8,30,40,0.55)';
  x.lineWidth = 1.2;
  x.beginPath();
  x.moveTo(R * 1.4, 0); x.lineTo(-R * 0.98, 0);
  x.stroke();

  // engine flare
  const flare = 0.55 + 0.45 * Math.sin(world.t * 22);
  const boost = world.dashT > 0 ? 2.1 : 1;
  x.save();
  x.globalCompositeOperation = 'lighter';
  const eg = x.createLinearGradient(-R * 0.7, 0, -R * (1.7 + boost), 0);
  eg.addColorStop(0, PAL.cyanPale);
  eg.addColorStop(1, 'rgba(126,249,255,0)');
  x.fillStyle = eg;
  x.beginPath();
  x.moveTo(-R * 0.62, -R * 0.36);
  x.lineTo(-R * (1.5 + boost * flare * 0.6), 0);
  x.lineTo(-R * 0.62, R * 0.36);
  x.closePath();
  x.fill();
  x.restore();

  // turning prism core
  x.save();
  x.rotate(world.t * 1.6);
  x.beginPath();
  x.moveTo(R * 0.36, 0); x.lineTo(-R * 0.18, R * 0.26); x.lineTo(-R * 0.18, -R * 0.26);
  x.closePath();
  x.fillStyle = '#ffffff';
  x.fill();
  x.strokeStyle = PAL.gold;
  x.lineWidth = 1.2;
  x.stroke();
  x.restore();

  x.restore();
  x.globalAlpha = 1;

  // shield bubble
  if (world.shield) {
    x.save();
    x.globalCompositeOperation = 'lighter';
    const r = 27 + Math.sin(world.t * 6) * 2;
    x.beginPath();
    polygonPath(x, 6, r, world.t * 0.6);
    x.strokeStyle = 'rgba(126,249,255,0.9)';
    x.lineWidth = 2.4;
    x.stroke();
    x.restore();
  }

  // dash readiness ring
  if (world.dashCd > 0) {
    const frac = 1 - world.dashCd / PLAYER.dashCooldown;
    x.save();
    x.translate(p.x, p.y);
    x.strokeStyle = 'rgba(126,249,255,0.45)';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(0, 0, 23, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
    x.stroke();
    x.restore();
  }
}

/** SHARDLING: a scuttling four-legged crystal crab. */
function drawShardling(x, e) {
  const r = e.r;
  const hot = e.flash > 0;
  x.save();
  x.translate(e.x, e.y);
  x.rotate(Math.atan2(e.vy, e.vx));

  // legs
  x.strokeStyle = hot ? ENEMY_HOT.shardling : '#c06a20';
  x.lineWidth = 2.6;
  x.lineCap = 'round';
  const scuttle = Math.sin(e.wobble * 1.7) * 0.32;
  for (let i = 0; i < 4; i += 1) {
    const side = i < 2 ? -1 : 1;
    const back = (i % 2 === 0 ? -0.55 : 0.35) + scuttle * side;
    const ax = Math.cos(back) * r * 0.55;
    const ay = side * r * 0.8;
    const bx = Math.cos(back - 0.5) * r * 1.25;
    const by = side * r * 1.45;
    x.beginPath();
    x.moveTo(ax, ay);
    x.lineTo(bx, by);
    x.stroke();
  }

  // mandibles
  x.strokeStyle = PAL.goldPale;
  x.lineWidth = 2.2;
  x.beginPath();
  x.moveTo(r * 0.7, -r * 0.32); x.lineTo(r * 1.42, -r * 0.1);
  x.moveTo(r * 0.7, r * 0.32); x.lineTo(r * 1.42, r * 0.1);
  x.stroke();

  // crystal carapace
  x.beginPath();
  x.moveTo(r * 1.05, 0);
  x.lineTo(r * 0.2, -r * 0.88);
  x.lineTo(-r * 0.8, -r * 0.62);
  x.lineTo(-r * 0.62, 0);
  x.lineTo(-r * 0.8, r * 0.62);
  x.lineTo(r * 0.2, r * 0.88);
  x.closePath();
  const body = x.createLinearGradient(r, 0, -r, 0);
  body.addColorStop(0, hot ? ENEMY_HOT.shardling : '#ffc078');
  body.addColorStop(0.5, hot ? ENEMY_HOT.shardling : PAL.amber);
  body.addColorStop(1, '#8a3f0c');
  x.fillStyle = body;
  x.fill();
  x.strokeStyle = hot ? '#fff' : '#ffce93';
  x.lineWidth = 1.5;
  x.stroke();

  // eye
  x.beginPath();
  x.arc(r * 0.42, 0, 2.6, 0, TAU);
  x.fillStyle = '#fff8e8';
  x.fill();
  x.restore();
}

/** GEODE: an armoured pod with the fragments it will break into already visible inside. */
function drawGeode(x, e) {
  const r = e.r;
  const hot = e.flash > 0;
  x.save();
  x.translate(e.x, e.y);
  x.rotate(e.spin * 0.5);
  crystalPath(x, 6, r, 0, e.spin);
  const body = x.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
  body.addColorStop(0, hot ? '#fff' : '#ffb0be');
  body.addColorStop(0.45, hot ? ENEMY_HOT.geode : PAL.coral);
  body.addColorStop(1, '#7a0f28');
  x.fillStyle = body;
  x.fill();
  x.strokeStyle = hot ? '#fff' : '#ff92a8';
  x.lineWidth = 1.8;
  x.stroke();
  // inner fragments
  x.rotate(-e.spin * 1.4);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU;
    x.beginPath();
    x.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
    x.lineTo(Math.cos(a + 0.5) * r * 0.2, Math.sin(a + 0.5) * r * 0.2);
    x.lineTo(Math.cos(a - 0.5) * r * 0.2, Math.sin(a - 0.5) * r * 0.2);
    x.closePath();
    x.fillStyle = PAL.gold;
    x.fill();
  }
  x.restore();
}

/** SPLINTER: a small four-point spike. */
function drawSplinter(x, e) {
  const r = e.r;
  x.save();
  x.translate(e.x, e.y);
  x.rotate(e.heading ?? e.spin);
  x.beginPath();
  x.moveTo(r * 1.7, 0);
  x.lineTo(0, r * 0.62);
  x.lineTo(-r * 0.9, 0);
  x.lineTo(0, -r * 0.62);
  x.closePath();
  x.fillStyle = e.flash > 0 ? '#fff' : PAL.gold;
  x.fill();
  x.strokeStyle = PAL.goldPale;
  x.lineWidth = 1.2;
  x.stroke();
  x.restore();
}

/** GYRO: a spinning ring with three blades and a hard hub. */
function drawGyro(x, e) {
  const r = e.r;
  const hot = e.flash > 0;
  const wind = e.windup > 0;
  x.save();
  x.translate(e.x, e.y);
  // the ring, seen at an angle
  const tilt = Math.abs(Math.cos(e.spin * 0.8));
  x.save();
  x.rotate(e.spin * 0.5);
  x.beginPath();
  x.ellipse(0, 0, r * 1.42, r * 1.42 * (0.24 + tilt * 0.34), 0, 0, TAU);
  x.strokeStyle = hot ? '#fff' : '#cbb4ff';
  x.lineWidth = 2.6;
  x.stroke();
  // blades on the ring
  for (let i = 0; i < 3; i += 1) {
    const a = e.spin * 1.9 + (i / 3) * TAU;
    const bx = Math.cos(a) * r * 1.42;
    const by = Math.sin(a) * r * 1.42 * (0.24 + tilt * 0.34);
    x.save();
    x.translate(bx, by);
    x.rotate(a);
    x.beginPath();
    x.moveTo(5, 0); x.lineTo(-4, -4.6); x.lineTo(-4, 4.6);
    x.closePath();
    x.fillStyle = hot ? '#fff' : PAL.violet;
    x.fill();
    x.restore();
  }
  x.restore();
  // hub
  x.beginPath();
  polygonPath(x, 6, r * 0.68, -e.spin);
  x.fillStyle = hot ? '#fff' : '#5b3f9e';
  x.fill();
  x.strokeStyle = hot ? '#fff' : '#cdb6ff';
  x.lineWidth = 1.6;
  x.stroke();
  x.beginPath();
  x.arc(0, 0, r * 0.24, 0, TAU);
  x.fillStyle = wind ? '#ffffff' : PAL.paper;
  x.fill();
  if (wind) {
    x.beginPath();
    x.arc(0, 0, r + 8, 0, TAU);
    x.strokeStyle = 'rgba(255,255,255,0.9)';
    x.lineWidth = 2;
    x.stroke();
  }
  x.restore();
}

/** LANCE: a long white-hot spear that charges in a straight line. */
function drawLance(x, e) {
  const r = e.r;
  const charging = e.mode === 'wind';
  x.save();
  x.translate(e.x, e.y);
  x.rotate(e.heading ?? 0);
  const L = r * 1.5;
  x.beginPath();
  x.moveTo(L * 1.7, 0);
  x.lineTo(L * 0.2, -r * 0.62);
  x.lineTo(-L * 1.1, -r * 0.2);
  x.lineTo(-L * 1.1, r * 0.2);
  x.lineTo(L * 0.2, r * 0.62);
  x.closePath();
  const body = x.createLinearGradient(L * 1.7, 0, -L * 1.1, 0);
  body.addColorStop(0, charging ? '#ff8ea3' : '#ffffff');
  body.addColorStop(0.35, charging ? PAL.coral : PAL.bone);
  body.addColorStop(1, '#6b2530');
  x.fillStyle = body;
  x.fill();
  x.strokeStyle = charging ? '#ffd0d8' : '#fff8e4';
  x.lineWidth = 1.6;
  x.stroke();
  // hot core line
  x.strokeStyle = charging ? '#ffffff' : '#ff9a6a';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(L * 1.4, 0); x.lineTo(-L * 0.9, 0);
  x.stroke();
  x.restore();
}

/** CINDER: a squat mortar with a glowing chamber. */
function drawCinder(x, e) {
  const r = e.r;
  const hot = e.flash > 0;
  x.save();
  x.translate(e.x, e.y);
  x.rotate(e.spin * 0.35);
  // wide base
  x.beginPath();
  x.moveTo(r * 1.05, r * 0.72);
  x.lineTo(-r * 1.05, r * 0.72);
  x.lineTo(-r * 0.6, -r * 0.62);
  x.lineTo(r * 0.6, -r * 0.62);
  x.closePath();
  x.fillStyle = hot ? '#fff' : '#c94a1c';
  x.fill();
  x.strokeStyle = hot ? '#fff' : '#ff9d6a';
  x.lineWidth = 1.7;
  x.stroke();
  // chimney
  x.fillStyle = '#70260e';
  x.fillRect(-r * 0.42, -r * 1.35, r * 0.84, r * 0.85);
  x.strokeStyle = hot ? '#fff' : '#ff8a55';
  x.lineWidth = 1.5;
  x.strokeRect(-r * 0.42, -r * 1.35, r * 0.84, r * 0.85);
  // chamber light
  const glowAmt = e.fireT < 0.5 ? 1 : 0.45;
  x.fillStyle = hot ? '#fff' : PAL.goldPale;
  x.fillRect(-r * 0.26, -r * 1.22, r * 0.52, r * 0.3 * glowAmt);
  x.restore();
}

/** Draw one hostile shape by its type. */
export function drawEnemy(x, e) {
  const hue = ENEMY_HUE[e.type] ?? PAL.amber;
  drawGlow(x, hue, e.x, e.y, e.r * 2.4, e.flash > 0 ? 0.55 : 0.4);
  if (e.type === 'shardling') drawShardling(x, e);
  else if (e.type === 'geode') drawGeode(x, e);
  else if (e.type === 'splinter') drawSplinter(x, e);
  else if (e.type === 'gyro') drawGyro(x, e);
  else if (e.type === 'lance') drawLance(x, e);
  else if (e.type === 'cinder') drawCinder(x, e);
}

/** EMBER: the enemy's shot — a hot dart, never a dot. */
export function drawEmber(x, o) {
  const a = Math.atan2(o.vy, o.vx);
  x.save();
  x.translate(o.x, o.y);
  x.rotate(a);
  x.beginPath();
  x.moveTo(o.r * 2.1, 0);
  x.lineTo(0, o.r * 0.8);
  x.lineTo(-o.r * 1.3, 0);
  x.lineTo(0, -o.r * 0.8);
  x.closePath();
  x.fillStyle = PAL.ember;
  x.fill();
  x.strokeStyle = PAL.goldPale;
  x.lineWidth = 1;
  x.stroke();
  x.beginPath();
  x.moveTo(o.r * 1.4, 0); x.lineTo(-o.r * 0.4, 0);
  x.strokeStyle = '#fff';
  x.lineWidth = 1.6;
  x.stroke();
  x.restore();
}

/** A pilot bolt: a cyan dart, gold once it has banked, a spectrum ray once it has refracted. */
export function drawBolt(x, b) {
  const a = Math.atan2(b.vy, b.vx);
  const isRay = b.kind === 'ray';
  const color = isRay ? (b.spectrum ?? SPECTRUM[0]) : b.banked ? PAL.gold : PAL.cyan;
  x.save();
  x.globalCompositeOperation = 'lighter';

  // trail
  x.strokeStyle = color;
  x.globalAlpha = isRay ? 0.5 : 0.85;
  x.lineWidth = isRay ? 2.4 : 3.6;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(b.x - b.vx * 0.024, b.y - b.vy * 0.024);
  x.lineTo(b.x, b.y);
  x.stroke();
  x.globalAlpha = 1;

  x.translate(b.x, b.y);
  x.rotate(a);
  if (isRay) {
    // a spectrum ray: a streak of light with a hot head, not a thrown shard
    const L = 30;
    const grad = x.createLinearGradient(-L * 1.6, 0, L, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.45, color);
    grad.addColorStop(1, '#ffffff');
    x.strokeStyle = grad;
    x.lineWidth = 5.5;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(-L * 1.6, 0);
    x.lineTo(L * 0.6, 0);
    x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.9)';
    x.lineWidth = 1.8;
    x.beginPath();
    x.moveTo(-L * 0.5, 0);
    x.lineTo(L * 0.65, 0);
    x.stroke();
    drawGlow(x, color, b.x, b.y, 18, 0.8);
    drawGlow(x, '#ffffff', b.x, b.y, 8, 0.9);
  } else {
    const L = b.banked ? 16 : 13;
    x.beginPath();
    x.moveTo(L, 0); x.lineTo(L - 5, -BULLET.radius); x.lineTo(-L * 0.7, 0);
    x.lineTo(L - 5, BULLET.radius);
    x.closePath();
    x.fillStyle = color;
    x.fill();
    x.strokeStyle = b.banked ? PAL.goldPale : PAL.cyanPale;
    x.lineWidth = 1;
    x.stroke();
    if (b.banked) {
      // a chevron marks a banked shot: it is worth double
      x.strokeStyle = '#ffffff';
      x.lineWidth = 1.8;
      x.beginPath();
      x.moveTo(-2, -5); x.lineTo(-7, 0); x.lineTo(-2, 5);
      x.stroke();
    }
  }
  x.restore();
}

/** A dropped power: a faceted gem with the mark of what it does. */
export function drawPickup(x, k) {
  const bob = Math.sin(k.t * 3.2) * 3;
  const col = k.kind === 'core' ? PAL.magenta : PAL.cyan;
  const mark = {
    core: '+', trinity: 'Y', aegis: 'A', tempo: 'S', power: '*',
  }[k.kind] ?? '*';
  x.save();
  x.globalCompositeOperation = 'lighter';
  drawGlow(x, col, k.x, k.y + bob, 26, 0.7);
  x.restore();
  x.save();
  x.translate(k.x, k.y + bob);
  x.rotate(Math.sin(k.t * 1.6) * 0.22);
  x.beginPath();
  polygonPath(x, 6, 12, Math.PI / 6);
  x.fillStyle = 'rgba(8,16,25,0.94)';
  x.fill();
  x.strokeStyle = col;
  x.lineWidth = 2;
  x.stroke();
  x.restore();
  drawText(x, mark, k.x, k.y + bob + 1, { size: 13, color: col, spacing: '0px', glowColor: col, glowBlur: 8 });
  if (k.life < 2.5) {
    x.save();
    x.globalAlpha = 0.35 + 0.35 * Math.sin(k.t * 14);
    x.strokeStyle = col;
    x.lineWidth = 1.6;
    x.beginPath(); x.arc(k.x, k.y + bob, 17, 0, TAU); x.stroke();
    x.restore();
  }
}

/** The spawn telegraph: a tightening diamond for a walker, a lane for a charging lance. */
export function drawTelegraph(x, tg) {
  if (tg.t < 0) return;
  const p = Math.min(1, tg.t / tg.total);
  const hot = tg.type === 'warden';
  const col = hot ? PAL.magenta : tg.type === 'lance' ? PAL.coral : PAL.amber;
  x.save();
  x.globalCompositeOperation = 'lighter';
  if (tg.type === 'lance' && tg.lane) {
    // the lane the lance will tear down
    const l = tg.lane;
    x.translate(tg.x, tg.y);
    x.rotate(l.angle);
    x.globalAlpha = 0.18 + 0.5 * p;
    const grad = x.createLinearGradient(0, -l.width / 2, 0, l.width / 2);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, col);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = grad;
    x.fillRect(0, -l.width / 2, l.length, l.width);
    x.globalAlpha = 0.5 + 0.5 * p;
    x.strokeStyle = col;
    x.lineWidth = 2;
    x.setLineDash([12, 10]);
    x.lineDashOffset = -p * 44;
    x.beginPath();
    x.moveTo(0, -l.width / 2); x.lineTo(l.length, -l.width / 2);
    x.moveTo(0, l.width / 2); x.lineTo(l.length, l.width / 2);
    x.stroke();
    x.setLineDash([]);
  } else {
    x.translate(tg.x, tg.y);
    x.globalAlpha = 0.3 + 0.6 * p;
    x.strokeStyle = col;
    x.lineWidth = 2;
    x.setLineDash([7, 7]);
    x.lineDashOffset = -p * 50;
    x.beginPath();
    polygonPath(x, 4, 12 + (1 - p) * 30, Math.PI / 4);
    x.stroke();
    x.setLineDash([]);
    x.globalAlpha = 0.5 + 0.5 * Math.sin(p * 22);
    x.beginPath();
    polygonPath(x, 4, 6 + p * 9, Math.PI / 4);
    x.fillStyle = col;
    x.fill();
  }
  x.restore();
  x.globalAlpha = 1;
}

/** The graze halo, drawn on the frame when a shot passes close by. */
export function drawGrazeRing(x, p, amount) {
  x.save();
  x.globalCompositeOperation = 'lighter';
  x.globalAlpha = amount;
  x.strokeStyle = PAL.cyan;
  x.lineWidth = 1.4;
  x.beginPath();
  x.arc(p.x, p.y, GRAZE.radius, 0, TAU);
  x.stroke();
  x.restore();
}
