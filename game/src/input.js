// Keyboard and pointer input. One-shot presses (confirm, pause, end day, sell, shop,
// tool and seed keys) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. Pointer clicks arrive with
// their logical playfield coordinates, so the game can hit-test beds, shop rows and
// the End Day button.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_SELL = 8;
export const ACTION_SHOP = 16;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const END_DAY = new Set(['KeyE']);
const SELL = new Set(['KeyS']);
const SHOP = new Set(['KeyB']);

// Digit keys pick a seed (1-6) or a tool (7 can, 8 ladybugs, 9 compost, 0 hand).
const SEED_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'];
const TOOL_KEYS = { Digit7: 'can', Digit8: 'ladybug', Digit9: 'compost', Digit0: 'hand' };

export function createInput(target, toLogical) {
  let actions = 0;
  let seedKey = -1;
  let toolKey = null;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (END_DAY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else if (SELL.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SELL;
    } else if (SHOP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SHOP;
    } else if (SEED_KEYS.includes(event.code)) {
      seedKey = SEED_KEYS.indexOf(event.code);
    } else if (TOOL_KEYS[event.code]) {
      toolKey = TOOL_KEYS[event.code];
    } else {
      return;
    }
    event.preventDefault();
  });

  target.addEventListener('pointerdown', (event) => {
    const logical = toLogical(event.clientX, event.clientY);
    click = { x: logical.x, y: logical.y };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Index (0-5) of a seed key pressed since the last call, or -1. */
    takeSeedKey() {
      const taken = seedKey;
      seedKey = -1;
      return taken;
    },
    /** A tool id picked with a digit key since the last call, or null. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = null;
      return taken;
    },
    /** The last pointer click's logical coordinates, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
