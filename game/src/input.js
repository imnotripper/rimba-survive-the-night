// Keyboard and pointer input for RIMBA. Held keys steer; one-shot presses
// (swing, eat, craft, pause, sleep) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost or counted twice.
// The mouse aims the axe and clicks the hotbar; the camera transform turns a
// screen pixel into a world position.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SWING = 4;
export const ACTION_EAT_BERRY = 8;
export const ACTION_EAT_MEAT = 16;
export const ACTION_CRAFT_FIRE = 32;
export const ACTION_CRAFT_SHELTER = 64;
export const ACTION_SLEEP = 128;
export const ACTION_MUTE = 256;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const INTERACT = new Set(['KeyE']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, toWorld) {
  const held = { up: false, down: false, left: false, right: false, sprint: false, interact: false };
  let actions = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseIn = false;

  function onKeyDown(event) {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (SPRINT.has(event.code)) held.sprint = true;
    else if (INTERACT.has(event.code)) held.interact = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_SWING;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyF') {
      if (!event.repeat) actions |= ACTION_SLEEP;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) actions |= ACTION_CRAFT_FIRE;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) actions |= ACTION_CRAFT_SHELTER;
    } else if (event.code === 'Digit3') {
      if (!event.repeat) actions |= ACTION_EAT_BERRY;
    } else if (event.code === 'Digit4') {
      if (!event.repeat) actions |= ACTION_EAT_MEAT;
    } else return;
    event.preventDefault();
  }

  function onKeyUp(event) {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (SPRINT.has(event.code)) held.sprint = false;
    else if (INTERACT.has(event.code)) held.interact = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = held.sprint = held.interact = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseIn = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseIn = true;
    actions |= ACTION_SWING;
  });
  canvas.addEventListener('pointerleave', () => { mouseIn = false; });
  // No context menu over the game: right-click is just another swing.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** The frame's steering: -1..1 on each axis, plus held buttons. */
    read() {
      const mx = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const my = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      let aim;
      if (mouseIn && toWorld) aim = toWorld(mouseX, mouseY);
      return {
        mx, my,
        sprint: held.sprint,
        interact: held.interact,
        aimX: aim ? aim.x : undefined,
        aimY: aim ? aim.y : undefined,
        mouseX, mouseY, mouseIn,
      };
    },
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
