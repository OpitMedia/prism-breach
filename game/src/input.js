// Keyboard and mouse: WASD or arrows to move, mouse to aim, hold to fire,
// Space/Shift to dash, E or right button for the overdrive beam, P pauses, M mutes.
export const ACTIONS = { fire: 1, dash: 2, beam: 4 };

export function createInput(canvas, onGesture) {
  const keys = new Set();
  const state = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, actions: 0, pressed: new Set() };

  function syncMove() {
    let x = 0; let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    const l = Math.hypot(x, y) || 1;
    state.moveX = x / l; state.moveY = y / l;
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) {
      if (e.code === 'Space') e.preventDefault();
      return;
    }
    keys.add(e.code);
    state.pressed.add(e.code);
    if (e.code === 'Space') e.preventDefault();
    if (onGesture) onGesture();
    syncMove();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); syncMove(); });
  window.addEventListener('blur', () => { keys.clear(); state.actions = 0; syncMove(); });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    state.aimX = (e.clientX - r.left) * (canvas.width / r.width);
    state.aimY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (onGesture) onGesture();
    if (e.button === 0) state.actions |= ACTIONS.fire;
    if (e.button === 2) state.actions |= ACTIONS.beam;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) state.actions &= ~ACTIONS.fire;
    if (e.button === 2) state.actions &= ~ACTIONS.beam;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  /** Read the frame's action bits; `held` keys count, `pressed` edge triggers do not repeat. */
  function sample() {
    let actions = state.actions;
    if (keys.has('Space') || keys.has('ShiftLeft') || keys.has('ShiftRight')) actions |= ACTIONS.dash;
    if (keys.has('KeyE')) actions |= ACTIONS.beam;
    const edge = { fire: false, dash: false, beam: false, pause: false, mute: false, confirm: false };
    for (const code of state.pressed) {
      if (code === 'Space') edge.dash = true;
      if (code === 'KeyE') edge.beam = true;
      if (code === 'KeyP' || code === 'Escape') edge.pause = true;
      if (code === 'KeyM') edge.mute = true;
      if (code === 'Enter') edge.confirm = true;
    }
    state.pressed.clear();
    return { actions, edge, moveX: state.moveX, moveY: state.moveY, aimX: state.aimX, aimY: state.aimY };
  }

  return { sample, state };
}
