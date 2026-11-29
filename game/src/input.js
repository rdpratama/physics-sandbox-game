// Tumble Yard — input. One job: mouse and keyboard handling, translating page
// coordinates to canvas coordinates, and handing events to the game.

import { TOOLS } from './config.js';

/** Canvas position of a pointer event, in game coordinates. */
export function eventPos(canvas, ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * canvas.width,
    y: ((ev.clientY - rect.top) / rect.height) * canvas.height,
  };
}

export function toolForKey(key) {
  const lower = key.toLowerCase();
  for (const t of TOOLS) {
    if (t.key.toLowerCase() === lower) return t.id;
  }
  return null;
}

/**
 * Wire mouse + keyboard to the game callbacks:
 *  onDown(pos, button), onMove(pos), onUp(pos), onTool(id), onPause(), onKey(key).
 */
export function bindInput(canvas, handlers) {
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
  canvas.addEventListener('pointerdown', (ev) => {
    canvas.setPointerCapture(ev.pointerId);
    handlers.onDown(eventPos(canvas, ev), ev.button);
  });
  canvas.addEventListener('pointermove', (ev) => {
    handlers.onMove(eventPos(canvas, ev));
  });
  canvas.addEventListener('pointerup', (ev) => {
    handlers.onUp(eventPos(canvas, ev), ev.button);
  });
  canvas.addEventListener('pointerleave', () => {
    handlers.onUp(null, 0);
  });
  window.addEventListener('keydown', (ev) => {
    if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT')) return;
    const tool = toolForKey(ev.key);
    if (tool !== null) {
      handlers.onTool(tool);
      return;
    }
    if (ev.key === ' ' || ev.key.toLowerCase() === 'p') {
      ev.preventDefault();
      handlers.onPause();
    }
    if (ev.key.toLowerCase() === 'r') handlers.onReset();
    if (ev.key.toLowerCase() === 'c') handlers.onClear();
    if (ev.key.toLowerCase() === 'm') handlers.onMute();
  });
}
