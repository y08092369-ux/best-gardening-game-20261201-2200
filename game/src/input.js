// Keyboard and pointer input. One-shot presses (start, pause, mute, tool
// picks) are queued and taken once by the loop, so a press between two frames
// is never lost and never counted twice. Pointer clicks are queued with their
// position in the game's logical 1280x720 coordinates.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const SEED_KEYS = new Map([
  ['Digit1', 'seed0'], ['Digit2', 'seed1'], ['Digit3', 'seed2'], ['Digit4', 'seed3'], ['Digit5', 'seed4'],
]);
const TOOL_KEYS = new Map([
  ['KeyW', 'water'], ['KeyH', 'hand'], ['KeyX', 'shovel'],
]);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);

export function createInput(target) {
  let actions = 0;
  // One ordered queue for tool picks and pointer clicks: a key pressed just
  // before a click must take effect for that click, and a packet clicked just
  // before a plot must take effect for that plot, even when both land in the
  // same frame. Two separate queues would lose that order.
  let events = [];
  const mouse = { x: FIELD.width / 2, y: FIELD.height / 2, inside: false };

  function toLogical(clientX, clientY) {
    const ratio = window.devicePixelRatio || 1;
    const width = window.innerWidth * ratio;
    const height = window.innerHeight * ratio;
    const scale = Math.min(width / FIELD.width, height / FIELD.height);
    const ox = (width - FIELD.width * scale) / 2;
    const oy = (height - FIELD.height * scale) / 2;
    // clientX/Y are CSS pixels; the canvas is full-window, so scale by ratio.
    return {
      x: (clientX * ratio - ox) / scale,
      y: (clientY * ratio - oy) / scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (MUTE.has(event.code)) actions |= ACTION_MUTE;
    else if (RESTART.has(event.code)) actions |= ACTION_RESTART;
    else if (SEED_KEYS.has(event.code)) events.push({ kind: 'tool', tool: SEED_KEYS.get(event.code) });
    else if (TOOL_KEYS.has(event.code)) events.push({ kind: 'tool', tool: TOOL_KEYS.get(event.code) });
    else return;
    event.preventDefault();
  });
  target.addEventListener('pointermove', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = p.x >= 0 && p.x < FIELD.width && p.y >= 0 && p.y < FIELD.height;
  });
  target.addEventListener('pointerdown', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
    events.push({ kind: 'click', x: p.x, y: p.y });
  });
  window.addEventListener('blur', () => { mouse.inside = false; });

  return {
    mouse,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Tool picks and pointer clicks since the last call, in the order they happened. */
    takeEvents() {
      const taken = events;
      events = [];
      return taken;
    },
  };
}
