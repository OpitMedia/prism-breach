// The frame. Layers are painted back to front: the room, then what is in it, then the light it
// throws, then the interface on top.
import { ARENA, PAL, VIEW } from './config.js';
import { createArenaPainter } from './arena.js';
import { drawBolt, drawEmber, drawEnemy, drawPilot, drawPickup, drawTelegraph } from './entities.js';
import { drawBeam, drawEffects, drawFloaters } from './effects.js';
import { drawWarden, drawWardenSweep } from './warden.js';
import { drawHud, drawPaused, drawRunReport, drawTitle } from './hud.js';

export function createRenderer(canvas) {
  const x = canvas.getContext('2d');
  const arena = createArenaPainter(x);

  // a soft vignette, built once
  const vignette = document.createElement('canvas');
  vignette.width = VIEW.width; vignette.height = VIEW.height;
  {
    const v = vignette.getContext('2d');
    const g = v.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.92);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.58)');
    v.fillStyle = g;
    v.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  let clock = 0;

  /** Paint one frame. `screen` is 'title' | 'play' | 'paused' | 'over'. */
  function draw(world, screen, best, isNewBest) {
    clock += 1 / 60;
    x.clearRect(0, 0, VIEW.width, VIEW.height);

    x.save();
    // screen shake, so an impact is felt in the frame
    if (screen === 'play' || screen === 'over') {
      const s = world.shake * world.shake * 15;
      if (s > 0.2) x.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }

    arena.drawVoid(world, clock);
    arena.drawMachinery();
    arena.drawFloor(world, clock);
    arena.drawBulkhead(world, clock);

    for (const tg of world.telegraphs) drawTelegraph(x, tg);
    for (const k of world.pickups) drawPickup(x, k);
    for (const e of world.enemies) {
      if (e.type === 'warden') drawWarden(x, e);
      else drawEnemy(x, e);
    }
    for (const e of world.enemies) {
      if (e.type === 'warden') drawWardenSweep(x, e);
    }

    for (const o of world.orbs) drawEmber(x, o);
    for (const b of world.bullets) drawBolt(x, b);
    drawBeam(x, world);

    if (world.state === 'play' || world.state === 'over') drawPilot(x, world);

    drawEffects(x, world);
    drawFloaters(x, world);
    x.restore();

    // damage flash
    if (world.flash > 0) {
      x.fillStyle = `rgba(255,50,80,${world.flash * 0.26})`;
      x.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    x.drawImage(vignette, 0, 0);

    if (screen === 'play' || screen === 'paused') drawHud(x, world);
    if (screen === 'title') drawTitle(x, world, best);
    if (screen === 'paused') drawPaused(x, world);
    if (screen === 'over') { drawHud(x, world); drawRunReport(x, world, best, isNewBest); }
  }

  return { draw };
}
