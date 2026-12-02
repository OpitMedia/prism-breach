// The foundry: the room PRISM BREACH is played in. A pre-rendered plate floor with a reactor
// seal at its centre, conduit rails, corner grates and a riveted bulkhead frame, plus the
// machinery in the margins outside the playfield. The architecture never blocks a shot — it is
// scenery, but it is what makes the arena read as a place instead of a rectangle of grid.
import { ARENA, PAL, VIEW } from './config.js';
import { TAU } from './utils.js';

const CX = ARENA.x + ARENA.w / 2;
const CY = ARENA.y + ARENA.h / 2;

function offscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/** A diagonal hazard stripe patch, used at the bulkhead corners and on the margin placards. */
function hazardPatch(g, px, py, size, phase = 0) {
  g.save();
  g.beginPath();
  g.rect(px, py, size, size);
  g.clip();
  g.fillStyle = PAL.bulkheadDark;
  g.fillRect(px, py, size, size);
  g.strokeStyle = PAL.hazard;
  g.lineWidth = 9;
  g.beginPath();
  for (let i = -size; i < size * 2; i += 20) {
    g.moveTo(px + i + phase, py + size);
    g.lineTo(px + i + size + phase, py);
  }
  g.stroke();
  g.strokeStyle = 'rgba(243,189,82,0.35)';
  g.lineWidth = 2;
  g.stroke();
  g.restore();
}

/** The floor plate: diamond tread, the reactor seal, recessed rails and corner grates. */
function buildFloor() {
  const floor = offscreen(ARENA.w, ARENA.h);
  const g = floor.getContext('2d');

  g.fillStyle = PAL.floor;
  g.fillRect(0, 0, ARENA.w, ARENA.h);

  // diamond tread across the whole plate
  g.lineWidth = 1.4;
  for (let gy = 0; gy < ARENA.h; gy += 52) {
    for (let gx = 0; gx < ARENA.w; gx += 52) {
      const ox = (Math.floor(gy / 52) % 2) * 26;
      const px = gx + ox; const py = gy;
      g.strokeStyle = PAL.floorSeam;
      g.beginPath();
      g.moveTo(px + 17, py + 17); g.lineTo(px + 26, py + 26);
      g.lineTo(px + 35, py + 17); g.lineTo(px + 26, py + 8);
      g.closePath();
      g.stroke();
      if ((gx + gy) % 208 === 0) {
        g.strokeStyle = PAL.floorSeamHot;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(px + 17, py + 17); g.lineTo(px + 26, py + 26);
        g.lineTo(px + 35, py + 17); g.lineTo(px + 26, py + 8);
        g.closePath();
        g.stroke();
        g.lineWidth = 1.4;
      }
    }
  }

  // spokes radiating from the reactor, giving the plate a centre
  g.strokeStyle = 'rgba(30,52,78,0.55)';
  g.lineWidth = 2;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    g.beginPath();
    g.moveTo(CX - ARENA.x + Math.cos(a) * 156, CY - ARENA.y + Math.sin(a) * 156);
    g.lineTo(CX - ARENA.x + Math.cos(a) * 900, CY - ARENA.y + Math.sin(a) * 900);
    g.stroke();
  }

  // two recessed conduit rails running the width of the plate
  for (const fy of [0.255, 0.745]) {
    const ry = Math.round(ARENA.h * fy);
    g.fillStyle = PAL.bulkheadDark;
    g.fillRect(0, ry - 9, ARENA.w, 18);
    g.fillStyle = '#101c2a';
    g.fillRect(0, ry - 5, ARENA.w, 10);
    g.strokeStyle = PAL.floorSeamHot;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, ry - 9); g.lineTo(ARENA.w, ry - 9);
    g.moveTo(0, ry + 9); g.lineTo(ARENA.w, ry + 9);
    g.stroke();
    for (let i = 0; i < ARENA.w; i += 96) {
      g.fillStyle = PAL.bulkheadLit;
      g.fillRect(i, ry - 11, 8, 22);
    }
  }

  // corner grates
  for (const [gx, gy] of [[0, 0], [ARENA.w - 84, 0], [0, ARENA.h - 84], [ARENA.w - 84, ARENA.h - 84]]) {
    g.fillStyle = '#0b131d';
    g.fillRect(gx, gy, 84, 84);
    g.strokeStyle = '#1e2d3d';
    g.lineWidth = 2;
    for (let i = -84; i < 84; i += 12) {
      g.beginPath(); g.moveTo(gx + i, gy); g.lineTo(gx + i + 84, gy + 84); g.stroke();
    }
    g.strokeStyle = PAL.bulkhead;
    g.lineWidth = 2;
    g.strokeRect(gx + 0.5, gy + 0.5, 83, 83);
    g.fillStyle = PAL.hazard;
    g.fillRect(gx + 6, gy + 6, 16, 3);
    g.fillRect(gx + 6, gy + 12, 10, 3);
  }

  // painted hazard chevrons in the corners: flat paint on the plate, not an obstacle
  g.save();
  g.globalAlpha = 0.18;
  for (const [cx0, cy0, rot] of [[96, 96, 0], [ARENA.w - 96, 96, Math.PI / 2], [96, ARENA.h - 96, -Math.PI / 2], [ARENA.w - 96, ARENA.h - 96, Math.PI]]) {
    g.save();
    g.translate(cx0, cy0);
    g.rotate(rot);
    g.strokeStyle = PAL.hazardLit;
    g.lineWidth = 7;
    for (let i = 0; i < 4; i += 1) {
      const o = i * 16;
      g.beginPath();
      g.moveTo(o, 0); g.lineTo(o + 22, 34); g.lineTo(o + 44, 0);
      g.stroke();
    }
    g.restore();
  }
  g.restore();

  // the reactor seal: a flat hexagonal decal around a lit core
  const seal = offscreen(360, 360);
  const s = seal.getContext('2d');
  s.translate(180, 180);
  const hex = (r, rot) => {
    s.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = rot + (i / 6) * TAU;
      const px = Math.cos(a) * r; const py = Math.sin(a) * r;
      if (i === 0) s.moveTo(px, py); else s.lineTo(px, py);
    }
    s.closePath();
  };
  s.fillStyle = 'rgba(6,11,18,0.62)';
  hex(150, Math.PI / 6); s.fill();
  s.strokeStyle = '#2a4763'; s.lineWidth = 3; hex(150, Math.PI / 6); s.stroke();
  s.strokeStyle = '#1e3349'; s.lineWidth = 2; hex(126, Math.PI / 6); s.stroke();
  s.strokeStyle = '#18283c'; s.lineWidth = 1.5; hex(92, Math.PI / 6); s.stroke();
  // perimeter ticks
  s.strokeStyle = '#2d4d6d'; s.lineWidth = 3;
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * TAU;
    const r0 = i % 3 === 0 ? 132 : 139;
    s.beginPath();
    s.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    s.lineTo(Math.cos(a) * 147, Math.sin(a) * 147);
    s.stroke();
  }
  // anchor bolts
  for (let i = 0; i < 6; i += 1) {
    const a = Math.PI / 6 + (i / 6) * TAU;
    s.save();
    s.translate(Math.cos(a) * 150, Math.sin(a) * 150);
    s.rotate(a);
    s.fillStyle = '#25384d';
    s.fillRect(-8, -8, 16, 16);
    s.fillStyle = '#0c141f';
    s.fillRect(-4, -4, 8, 8);
    s.restore();
  }
  // the lit core of the reactor
  const core = s.createRadialGradient(0, 0, 2, 0, 0, 62);
  core.addColorStop(0, 'rgba(126,249,255,0.30)');
  core.addColorStop(0.45, 'rgba(43,130,153,0.16)');
  core.addColorStop(1, 'rgba(0,0,0,0)');
  s.fillStyle = core;
  s.beginPath(); s.arc(0, 0, 62, 0, TAU); s.fill();
  s.strokeStyle = '#315b7d'; s.lineWidth = 2.5;
  for (const r of [34, 46, 58]) { s.beginPath(); s.arc(0, 0, r, 0, TAU); s.stroke(); }
  s.fillStyle = 'rgba(214,253,255,0.42)';
  s.beginPath(); s.arc(0, 0, 15, 0, TAU); s.fill();

  g.drawImage(seal, CX - ARENA.x - 180, CY - ARENA.y - 180);

  // stencil markings on the plate
  g.font = 'bold 26px "DejaVu Sans", sans-serif';
  g.fillStyle = 'rgba(52,86,122,0.75)';
  g.textAlign = 'left';
  g.fillText('SECTOR 07', 26, ARENA.h - 26);
  g.textAlign = 'right';
  g.fillText('PRISM FOUNDRY', ARENA.w - 26, ARENA.h - 26);
  g.textAlign = 'left';
  g.fillText('NO STEP', 26, 40);
  g.font = 'bold 16px "DejaVu Sans", sans-serif';
  g.fillStyle = 'rgba(52,86,122,0.55)';
  g.textAlign = 'center';
  g.fillText('BAY A', ARENA.w * 0.25, 34);
  g.fillText('BAY B', ARENA.w * 0.75, 34);
  g.textAlign = 'left';

  return floor;
}

/** The machinery in the margins: pipe runs, placards and service lamps outside the playfield. */
function buildMachinery() {
  const m = offscreen(VIEW.width, VIEW.height);
  const g = m.getContext('2d');

  // side pipe bundles
  for (const side of [0, 1]) {
    const bx = side === 0 ? 8 : VIEW.width - 44;
    for (let i = 0; i < 3; i += 1) {
      const px = bx + i * 13;
      g.fillStyle = i === 1 ? '#16222f' : '#101a25';
      g.fillRect(px, 0, 11, VIEW.height);
      g.fillStyle = 'rgba(126,249,255,0.06)';
      g.fillRect(px + 1, 0, 2, VIEW.height);
      for (let y = 40; y < VIEW.height; y += 128) {
        g.fillStyle = '#1d2b3a';
        g.fillRect(px - 2, y, 15, 13);
        g.fillStyle = '#2a3d51';
        g.fillRect(px - 2, y, 15, 3);
      }
    }
  }

  // bottom service rail
  g.fillStyle = '#0b121b';
  g.fillRect(0, VIEW.height - 44, VIEW.width, 44);
  g.fillStyle = '#16222f';
  g.fillRect(0, VIEW.height - 44, VIEW.width, 3);
  for (let i = 0; i < VIEW.width; i += 64) {
    g.fillStyle = '#101b26';
    g.fillRect(i, VIEW.height - 40, 3, 36);
  }
  g.fillStyle = '#0e1721';
  g.fillRect(0, VIEW.height - 22, VIEW.width, 14);

  // warning placards in the side margins
  hazardPatch(g, 20, 300, 28, 0);
  hazardPatch(g, VIEW.width - 48, 470, 28, 10);
  g.fillStyle = 'rgba(201,121,29,0.75)';
  g.font = 'bold 10px "DejaVu Sans", sans-serif';
  g.textAlign = 'center';
  g.fillText('HOT', 34, 342);
  g.fillText('CELL', VIEW.width - 34, 512);
  g.textAlign = 'left';

  return m;
}

export function createArenaPainter(x) {
  const floor = buildFloor();
  const machinery = buildMachinery();

  // drifting dust motes, seeded so the room looks the same every session
  const motes = [];
  let seed = 20261202;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 46; i += 1) {
    motes.push({
      x: rnd() * ARENA.w, y: rnd() * ARENA.h,
      vx: 5 + rnd() * 12, vy: -3 + rnd() * 6,
      s: 0.8 + rnd() * 1.5, a: 0.06 + rnd() * 0.16,
    });
  }

  /** The void behind the plate and the soft pool of light the pilot carries. */
  function drawVoid(world, clock) {
    const grad = x.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, PAL.voidTop);
    grad.addColorStop(1, PAL.voidBottom);
    x.fillStyle = grad;
    x.fillRect(0, 0, VIEW.width, VIEW.height);
    x.save();
    x.globalCompositeOperation = 'lighter';
    const halo = x.createRadialGradient(CX, CY, 40, CX, CY, 620);
    halo.addColorStop(0, 'rgba(24,52,80,0.42)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = halo;
    x.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    if (world && world.state === 'play') {
      const p = world.player;
      const l = x.createRadialGradient(p.x, p.y, 8, p.x, p.y, 250);
      l.addColorStop(0, 'rgba(70,180,220,0.20)');
      l.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = l;
      x.fillRect(p.x - 250, p.y - 250, 500, 500);
    }
    x.restore();
  }

  /** The plate itself, its reactor seal and the conduit flow. */
  function drawFloor(world, clock) {
    x.save();
    x.beginPath();
    x.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    x.clip();
    x.drawImage(floor, ARENA.x, ARENA.y);

    // dust drifting over the plate
    for (const m of motes) {
      m.x += m.vx * 0.016; m.y += m.vy * 0.016;
      if (m.x > ARENA.w + 4) m.x = -4;
      if (m.y < -4) m.y = ARENA.h + 4;
      if (m.y > ARENA.h + 4) m.y = -4;
      x.globalAlpha = m.a;
      x.fillStyle = PAL.cyanPale;
      x.fillRect(ARENA.x + m.x, ARENA.y + m.y, m.s, m.s);
    }
    x.globalAlpha = 1;

    // warm light spilling from the corner service lamps, so the plate is not one cold colour
    x.save();
    x.globalCompositeOperation = 'lighter';
    for (const [lx, ly] of [
      [ARENA.x, ARENA.y], [ARENA.x + ARENA.w, ARENA.y],
      [ARENA.x, ARENA.y + ARENA.h], [ARENA.x + ARENA.w, ARENA.y + ARENA.h],
    ]) {
      const pool = x.createRadialGradient(lx, ly, 10, lx, ly, 380);
      pool.addColorStop(0, 'rgba(201,121,29,0.30)');
      pool.addColorStop(0.42, 'rgba(170,92,40,0.11)');
      pool.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = pool;
      x.fillRect(lx - 330, ly - 330, 660, 660);
    }
    x.restore();

    // conduit rails: amber flow dashes running through the recesses
    x.save();
    x.globalCompositeOperation = 'lighter';
    for (const fy of [0.255, 0.745]) {
      const ry = ARENA.y + ARENA.h * fy;
      x.strokeStyle = 'rgba(201,121,29,0.55)';
      x.lineWidth = 3;
      x.setLineDash([26, 46]);
      x.lineDashOffset = -(clock * 46) % 72;
      x.beginPath(); x.moveTo(ARENA.x, ry); x.lineTo(ARENA.x + ARENA.w, ry); x.stroke();
    }
    x.setLineDash([]);
    x.restore();

    // reactor seal: brightens as the overdrive meter fills, and flares when it is ready
    const charge = world ? Math.max(0, Math.min(1, world.overdrive)) : 0;
    const ready = charge >= 1;
    const pulse = 0.5 + 0.5 * Math.sin(clock * (ready ? 6 : 2.2));
    x.save();
    x.globalCompositeOperation = 'lighter';
    x.translate(CX, CY);
    x.strokeStyle = ready ? `rgba(255,200,87,${0.45 + pulse * 0.45})` : `rgba(126,249,255,${0.10 + charge * 0.35})`;
    x.lineWidth = ready ? 4 : 2;
    x.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = Math.PI / 6 + (i / 6) * TAU;
      const px = Math.cos(a) * 190; const py = Math.sin(a) * 190;
      if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.closePath();
    x.stroke();
    if (ready) {
      const g = x.createRadialGradient(0, 0, 10, 0, 0, 210);
      g.addColorStop(0, `rgba(255,200,87,${0.18 + pulse * 0.16})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(0, 0, 210, 0, TAU); x.fill();
    }
    x.restore();
    x.restore();
  }

  /** The riveted bulkhead the bolts reflect off, with hazard corners and a travelling breach. */
  function drawBulkhead(world, clock) {
    const T = 14;
    x.save();
    // frame body
    x.fillStyle = PAL.bulkhead;
    x.fillRect(ARENA.x - T, ARENA.y - T, ARENA.w + T * 2, T);
    x.fillRect(ARENA.x - T, ARENA.y + ARENA.h, ARENA.w + T * 2, T);
    x.fillRect(ARENA.x - T, ARENA.y, T, ARENA.h);
    x.fillRect(ARENA.x + ARENA.w, ARENA.y, T, ARENA.h);
    // bevel
    x.fillStyle = PAL.bulkheadLit;
    x.fillRect(ARENA.x - T, ARENA.y - T, ARENA.w + T * 2, 3);
    x.fillRect(ARENA.x - T, ARENA.y - T, 3, ARENA.h + T * 2);
    x.fillStyle = PAL.bulkheadDark;
    x.fillRect(ARENA.x - T, ARENA.y + ARENA.h + T - 3, ARENA.w + T * 2, 3);
    x.fillRect(ARENA.x + ARENA.w + T - 3, ARENA.y, 3, ARENA.h + T * 2);
    // rivets
    x.fillStyle = '#3d5872';
    for (let i = ARENA.x + 20; i < ARENA.x + ARENA.w; i += 46) {
      x.beginPath(); x.arc(i, ARENA.y - 7, 2.4, 0, TAU); x.fill();
      x.beginPath(); x.arc(i, ARENA.y + ARENA.h + 7, 2.4, 0, TAU); x.fill();
    }
    for (let i = ARENA.y + 20; i < ARENA.y + ARENA.h; i += 46) {
      x.beginPath(); x.arc(ARENA.x - 7, i, 2.4, 0, TAU); x.fill();
      x.beginPath(); x.arc(ARENA.x + ARENA.w + 7, i, 2.4, 0, TAU); x.fill();
    }
    // inner lip
    x.strokeStyle = 'rgba(126,249,255,0.55)';
    x.lineWidth = 2;
    x.strokeRect(ARENA.x - 1, ARENA.y - 1, ARENA.w + 2, ARENA.h + 2);
    // travelling breach markers on the inner lip
    x.save();
    x.globalCompositeOperation = 'lighter';
    x.strokeStyle = PAL.cyan;
    x.lineWidth = 3;
    x.setLineDash([18, 54]);
    x.lineDashOffset = -(clock * 52) % 72;
    x.strokeRect(ARENA.x + 1, ARENA.y + 1, ARENA.w - 2, ARENA.h - 2);
    x.setLineDash([]);
    x.restore();
    // hazard corners
    hazardPatch(x, ARENA.x - T, ARENA.y - T, 46, 0);
    hazardPatch(x, ARENA.x + ARENA.w - 32, ARENA.y - T, 46, 10);
    hazardPatch(x, ARENA.x - T, ARENA.y + ARENA.h - 32, 46, 10);
    hazardPatch(x, ARENA.x + ARENA.w - 32, ARENA.y + ARENA.h - 32, 46, 0);
    // service lamps in the frame corners, brightening with the overdrive charge
    const charge = world ? Math.max(0, Math.min(1, world.overdrive)) : 0;
    for (const [lx, ly] of [
      [ARENA.x - 7, ARENA.y - 7], [ARENA.x + ARENA.w + 7, ARENA.y - 7],
      [ARENA.x - 7, ARENA.y + ARENA.h + 7], [ARENA.x + ARENA.w + 7, ARENA.y + ARENA.h + 7],
    ]) {
      const col = charge >= 1 ? PAL.gold : PAL.cyan;
      x.save();
      x.globalCompositeOperation = 'lighter';
      const g = x.createRadialGradient(lx, ly, 0, lx, ly, 18);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.globalAlpha = 0.45 + charge * 0.5;
      x.fillStyle = g;
      x.beginPath(); x.arc(lx, ly, 18, 0, TAU); x.fill();
      x.restore();
    }
    x.restore();
  }

  /** Machinery outside the playfield, drawn under the HUD rail. */
  function drawMachinery() {
    x.drawImage(machinery, 0, 0);
  }

  return { drawVoid, drawFloor, drawBulkhead, drawMachinery };
}
