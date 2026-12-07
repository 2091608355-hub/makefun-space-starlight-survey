// Starlight Survey — keyboard and mouse state, kept apart from the game
// logic so the loop only ever reads a plain object.

/** The keys the game listens to, by code. */
const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'scan',
  KeyP: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
  Enter: 'confirm',
};

/** Fresh input state. `held` stays true while a key is down; `pressed`
 *  fires once per key-down and is cleared by the loop each frame. */
export function createInput() {
  return {
    held: { up: false, down: false, left: false, right: false, scan: false },
    pressed: { pause: false, mute: false, restart: false, confirm: false, scan: false },
    mouse: { x: 0, y: 0, clicked: false, worldX: 0, worldY: 0 },
    waypoint: null, // {x, y} in world units, or null
  };
}

/** Wire the listeners onto the canvas and the window. Returns a cleanup. */
export function bindInput(input, canvas) {
  const onKeyDown = (event) => {
    const name = KEYMAP[event.code];
    if (name === undefined) return;
    if (['up', 'down', 'left', 'right', 'scan'].includes(name)) {
      input.held[name] = true;
      if (name === 'scan') input.pressed.scan = true;
    } else {
      if (!event.repeat) input.pressed[name] = true;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  };
  const onKeyUp = (event) => {
    const name = KEYMAP[event.code];
    if (name !== undefined && name in input.held) input.held[name] = false;
  };
  const onMouseMove = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  };
  const onMouseDown = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.mouse.clicked = true;
  };
  const onBlur = () => {
    for (const key of Object.keys(input.held)) input.held[key] = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
  };
}

/** Clear the once-per-press flags after the loop has read them. */
export function clearPressed(input) {
  for (const key of Object.keys(input.pressed)) input.pressed[key] = false;
  input.mouse.clicked = false;
}

/** A thrust direction from the held keys, normalised, or null when none. */
export function thrustDirection(input) {
  let x = 0;
  let y = 0;
  if (input.held.left) x -= 1;
  if (input.held.right) x += 1;
  if (input.held.up) y -= 1;
  if (input.held.down) y += 1;
  if (x === 0 && y === 0) return null;
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}
