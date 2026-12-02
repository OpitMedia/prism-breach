// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the wave pattern. ?shot=play|combat|boss|end|title (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { VIEW } from './config.js';
import { createAudio } from './audio.js';
import { mulberry32 } from './utils.js';
import { beginRun, createWorld, EV_OVER, step } from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'prism-breach-best';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const FIXED = 1 / 60;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam >>> 0 : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const audio = createAudio();
let world = createWorld(mulberry32(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function fit() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fit);
fit();

let best = readBest();
let screen = 'title';
let paused = false;
let overBestFlag = false;

function playSounds() {
  for (const s of world.sounds) audio.play(s);
  world.sounds = [];
}

function runShot(name) {
  const scene = stageShot(name, (s) => createWorld(mulberry32(s)));
  world = scene.world;
  screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world, screen, best, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, () => { audio.unlock(); });
  let last = performance.now();
  let acc = 0;

  function startRun() {
    audio.unlock();
    audio.startMusic();
    beginRun(world);
    screen = 'play';
    paused = false;
    overBestFlag = false;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    acc += elapsed;

    while (acc >= FIXED) {
      acc -= FIXED;
      const s = input.sample();
      if (s.edge.mute) audio.toggleMute();

      if (screen === 'title') {
        if (s.edge.confirm) startRun();
      } else if (screen === 'play') {
        if (s.edge.pause) paused = !paused;
        if (!paused) {
          const ev = step(world, FIXED, s);
          playSounds();
          if (ev & EV_OVER) {
            screen = 'over';
            if (world.score > best) { best = world.score; saveBest(best); overBestFlag = true; }
          }
        }
      } else if (screen === 'over') {
        if (s.edge.confirm) {
          // A fresh run draws a fresh pattern from a new seed.
          const fresh = createWorld(mulberry32((Math.random() * 4294967296) >>> 0));
          for (const k of Object.keys(fresh)) world[k] = fresh[k];
          startRun();
        } else if (s.edge.pause) {
          screen = 'title';
        }
      }
    }
    audio.update(elapsed);
    renderer.draw(world, paused && screen === 'play' ? 'paused' : screen, best, overBestFlag);
  }

  requestAnimationFrame(frame);
}

if (shotName) {
  runShot(shotName);
} else {
  runGame();
}
