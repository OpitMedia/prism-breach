// Procedural audio: every sound is synthesised here with WebAudio, nothing is downloaded.
// The context starts on the first player gesture (browser policy); M toggles everything.
export function createAudio() {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = 0;
  let step = 0;
  let nextNoteAt = 0;
  const TEMPO = 132;          // bpm
  const STEP_SEC = 60 / TEMPO / 4; // sixteenth notes

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.55;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.32;
      musicGain.connect(master);
      return true;
    } catch {
      return false;
    }
  }

  function unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); }

  function env(node, at, attack, peak, decay) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    node.connect(g);
    return g;
  }

  function tone({ type = 'square', from = 440, to = null, dur = 0.12, vol = 0.2, delay = 0, slide = 'exp', dest = null }) {
    if (!ensure() || muted) return;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, from), at);
    if (to !== null) {
      if (slide === 'exp') osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + dur);
      else osc.frequency.linearRampToValueAtTime(Math.max(30, to), at + dur);
    }
    const g = env(osc, at, 0.004, vol, dur);
    g.connect(dest ?? master);
    osc.start(at); osc.stop(at + dur + 0.05);
  }

  function noise({ dur = 0.2, vol = 0.25, delay = 0, from = 3200, to = 220, q = 0.8, type = 'bandpass' }) {
    if (!ensure() || muted) return;
    const at = ctx.currentTime + delay;
    const n = Math.floor(ctx.sampleRate * dur) + 1;
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = type; filt.Q.value = q;
    filt.frequency.setValueAtTime(from, at);
    filt.frequency.exponentialRampToValueAtTime(Math.max(40, to), at + dur);
    const g = env(filt, at, 0.003, vol, dur);
    src.connect(filt);
    g.connect(master);
    src.start(at);
  }

  const sfx = {
    shoot() { tone({ type: 'square', from: 920, to: 240, dur: 0.07, vol: 0.05 }); },
    bank() { tone({ type: 'triangle', from: 1300, to: 1900, dur: 0.09, vol: 0.07 }); },
    refract() {
      // the prism shattering: a bright chord that falls away
      [1568, 1976, 2349].forEach((f, i) => tone({ type: 'triangle', from: f, to: f * 0.7, dur: 0.16, vol: 0.045, delay: i * 0.018 }));
    },
    charge() { tone({ type: 'sawtooth', from: 180, to: 900, dur: 0.5, vol: 0.08 }); },
    mortar() { tone({ type: 'square', from: 260, to: 90, dur: 0.16, vol: 0.08 }); noise({ dur: 0.14, vol: 0.09, from: 900, to: 200 }); },
    warden() { tone({ type: 'sawtooth', from: 140, to: 70, dur: 0.5, vol: 0.12 }); },
    sweep() { noise({ dur: 0.8, vol: 0.14, from: 400, to: 3200, type: 'highpass' }); tone({ type: 'sawtooth', from: 70, to: 260, dur: 0.9, vol: 0.13 }); },
    kill() { noise({ dur: 0.16, vol: 0.16, from: 2600, to: 300 }); tone({ type: 'sawtooth', from: 300, to: 60, dur: 0.16, vol: 0.10 }); },
    bigKill() {
      noise({ dur: 0.55, vol: 0.3, from: 1800, to: 60 });
      tone({ type: 'sawtooth', from: 190, to: 34, dur: 0.6, vol: 0.2 });
      tone({ type: 'square', from: 90, to: 40, dur: 0.5, vol: 0.14, delay: 0.05 });
    },
    hurt() { tone({ type: 'sawtooth', from: 160, to: 42, dur: 0.4, vol: 0.24 }); noise({ dur: 0.3, vol: 0.2, from: 900, to: 80 }); },
    dash() { noise({ dur: 0.18, vol: 0.12, from: 700, to: 3400, type: 'highpass' }); },
    graze() { tone({ type: 'sine', from: 2100, to: 2600, dur: 0.045, vol: 0.035 }); },
    power() { [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.11, vol: 0.08, delay: i * 0.055 })); },
    core() { [392, 523, 659, 880, 1174].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.13, vol: 0.09, delay: i * 0.06 })); },
    wave() { tone({ type: 'triangle', from: 220, to: 220, dur: 0.3, vol: 0.1 }); tone({ type: 'triangle', from: 330, dur: 0.3, vol: 0.08, delay: 0.09 }); },
    elite() { tone({ type: 'sawtooth', from: 110, to: 55, dur: 0.7, vol: 0.2 }); noise({ dur: 0.6, vol: 0.14, from: 400, to: 60 }); },
    beam() { tone({ type: 'sawtooth', from: 120, to: 980, dur: 0.5, vol: 0.16 }); noise({ dur: 0.9, vol: 0.16, from: 500, to: 5000, type: 'highpass' }); },
    over() { tone({ type: 'sawtooth', from: 320, to: 40, dur: 1.4, vol: 0.22 }); noise({ dur: 1.1, vol: 0.18, from: 1600, to: 50 }); },
    ui() { tone({ type: 'square', from: 660, dur: 0.06, vol: 0.06 }); },
  };

  // A lean four-on-the-floor pulse: kick, off-beat hat, two-bar bass line, airy pad chord.
  const BASS = [55, 55, 82.4, 55, 65.4, 55, 98, 82.4];
  function musicTick() {
    if (!ctx || muted || ctx.state !== 'running') return;
    const ahead = ctx.currentTime + 0.12;
    while (nextNoteAt < ahead) {
      const at = nextNoteAt;
      const bar = Math.floor(step / 16);
      if (step % 4 === 0) { // kick
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, at);
        osc.frequency.exponentialRampToValueAtTime(42, at + 0.12);
        const g = env(osc, at, 0.002, 0.5, 0.14);
        g.connect(musicGain);
        osc.start(at); osc.stop(at + 0.2);
      }
      if (step % 8 === 4) { // hat
        const n = Math.floor(ctx.sampleRate * 0.03) + 1;
        const buf = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < n; i += 1) d[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource(); src.buffer = buf;
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
        const g = env(f, at, 0.001, 0.12, 0.03);
        src.connect(f); g.connect(musicGain); src.start(at);
      }
      if (step % 2 === 0) { // bass
        const note = BASS[(step / 2) % BASS.length];
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = note;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass';
        f.frequency.setValueAtTime(900, at);
        f.frequency.exponentialRampToValueAtTime(220, at + 0.16);
        const g = env(osc, at, 0.004, 0.16, 0.17);
        osc.connect(f); f.connect(g); g.connect(musicGain);
        osc.start(at); osc.stop(at + 0.26);
      }
      if (step % 32 === 0) { // pad
        const chord = bar % 2 === 0 ? [220, 277.2, 329.6] : [196, 246.9, 293.7];
        chord.forEach((fq) => {
          const osc = ctx.createOscillator();
          osc.type = 'triangle'; osc.frequency.value = fq;
          const g = env(osc, at, 0.4, 0.05, 1.6);
          g.connect(musicGain);
          osc.start(at); osc.stop(at + 2.2);
        });
      }
      step += 1;
      nextNoteAt += STEP_SEC;
    }
  }

  return {
    unlock,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (ensure()) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    play(name) { if (sfx[name]) sfx[name](); },
    startMusic() { if (ensure() && nextNoteAt === 0) nextNoteAt = ctx.currentTime + 0.05; },
    update(dt) {
      if (!ctx || nextNoteAt === 0) return;
      musicTimer += dt;
      if (musicTimer >= 0.05) { musicTimer = 0; musicTick(); }
    },
  };
}
