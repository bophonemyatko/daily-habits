/* The toast message at the bottom, with optional Undo. */
import { registerActions } from '../app/actions.js';
import { state } from '../data/state.js';
import { $, escapeHtml } from './dom.js';

let toastTimer;
export function toast(message, onUndo) {
  const el = $('#toast');
  el.innerHTML = `<span>${escapeHtml(message)}</span>${onUndo ? '<button data-act="undo">Undo</button>' : ''}`;
  state.undoAction = onUndo || null;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4000);
}

registerActions({
  undo() {
    if (!state.undoAction) return;
    const undo = state.undoAction;
    state.undoAction = null;
    $('#toast').classList.remove('show');
    undo();
  },
});
