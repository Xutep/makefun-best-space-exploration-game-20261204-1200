// input.js — keyboard and mouse input for Ember Reach.
// WASD / arrows thrust, Shift boosts, E scans, F refuels at the station,
// C sells survey data, P pauses, M mutes, R restarts. Click sets a waypoint.

export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    boost: false,
    scanHeld: false,
    clicked: null,
    pressed: new Set(),
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'boost', ShiftRight: 'boost',
  KeyE: 'scanHeld',
};

export function bindInput(input, canvas, onCanvasClick) {
  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (action) {
      input[action] = true;
      event.preventDefault();
    }
    if (event.code === 'KeyE') input.scanHeld = true;
    if (!event.repeat) input.pressed.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) input[action] = false;
    if (event.code === 'KeyE') input.scanHeld = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.clicked = {
      screenX: (event.clientX - rect.left) * scaleX,
      screenY: (event.clientY - rect.top) * scaleY,
    };
    if (onCanvasClick) onCanvasClick(input.clicked);
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.boost = false;
    input.scanHeld = false;
  });
}

export function consumePress(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}
