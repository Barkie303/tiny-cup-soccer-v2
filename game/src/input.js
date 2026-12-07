// Keyboard and mouse input. Held keys give a steering vector and the
// sprint/charge states; one-shot presses (pass, through pass, switch,
// pause, confirm) are queued as flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. The
// mouse aims passes and shots: a click passes toward the clicked point.
// In the shootout, left/right steers the aim bar and X takes the kick.

export const ACTION_PASS = 1;
export const ACTION_SWITCH = 2;
export const ACTION_PAUSE = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_CLICK_PASS = 16;
export const ACTION_THROUGH = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const PASS = new Set(['Space']);
const THROUGH = new Set(['KeyE', 'KeyL']);
const SHOOT = new Set(['KeyX', 'KeyK']);
const SWITCH = new Set(['Tab', 'KeyQ']);
const PAUSE = new Set(['KeyP', 'Escape']);
const CONFIRM = new Set(['Enter']);

export function createInput(canvas, toLogical) {
  const held = { up: false, down: false, left: false, right: false, sprint: false, shoot: false };
  let actions = 0;
  let shootReleased = false;
  const mouse = { x: 0, y: 0, active: false };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.sprint = true;
    else if (SHOOT.has(event.code)) held.shoot = true;
    else if (PASS.has(event.code)) { if (!event.repeat) actions |= ACTION_PASS; }
    else if (THROUGH.has(event.code)) { if (!event.repeat) actions |= ACTION_THROUGH; }
    else if (SWITCH.has(event.code)) { if (!event.repeat) actions |= ACTION_SWITCH; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.sprint = false;
    else if (SHOOT.has(event.code)) { held.shoot = false; shootReleased = true; }
  });
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = held.sprint = held.shoot = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x; mouse.y = p.y; mouse.active = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x; mouse.y = p.y; mouse.active = true;
    actions |= ACTION_CLICK_PASS | ACTION_CONFIRM;
  });

  return {
    mouse,
    vector() {
      let dx = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      let dy = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      return { dx, dy };
    },
    sprinting() { return held.sprint; },
    shootHeld() { return held.shoot; },
    takeShootRelease() {
      const taken = shootReleased;
      shootReleased = false;
      return taken;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
