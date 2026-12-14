/* Taps, typing and keys for the whole app. Each tap is routed to the action its feature registered. */
import { runAction } from './actions.js';
import { state } from '../data/state.js';
import { saveHabitForm } from '../features/habits.js';
import { addCustomTag, addFriendFromInput, handleOutingAction, outingPlacesForm, saveOuting } from '../features/outings.js';
import { closeSheet } from '../features/sheets.js';
import { $, patch } from '../ui/dom.js';
// These modules register their tap actions when loaded.
import '../features/today.js';
import '../features/trends.js';
import '../ui/toast.js';

document.addEventListener('keydown', event => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches?.('.hb.tap')) {
    event.preventDefault();
    event.target.click();
  }
});
document.addEventListener('click', event => {
  const button = event.target.closest('[data-act]');
  if (!button) return;
  const action = button.dataset.act;
  if (action === 'htr') return;
  // Outing actions all start with "o" and have their own handler.
  if (action[0] === 'o' && action !== 'openapp') {
    handleOutingAction(action, button);
    return;
  }
  runAction(action, { button, habit: state.habits[button.dataset.h], dateKey: state.selectedDay });
});
document.addEventListener('keydown', event => {
  if (!state.sheet) return;
  if (event.key === 'Escape') {
    if (state.sheet === 'out' && state.outingForm && state.outingForm.nt != null) {
      const tagIndex = state.outingForm.nt;
      state.outingForm.nt = null;
      patch($('#o-places'), outingPlacesForm());
      $(`[data-act=ontopen][data-i="${tagIndex}"]`)?.focus();
      return;
    }
    closeSheet();
  } else if (event.key === 'Enter' && event.target.tagName === 'INPUT') {
    event.preventDefault();
    if (state.sheet === 'gym') {
      const fieldId = event.target.id;
      if (fieldId === 'x-new') $('[data-act=exadd]:not([data-x])')?.click(); else $(`[data-act=setadd][data-i="${fieldId.split('-').pop()}"]`)?.click();
    } else if (state.sheet === 'log') ($('[data-act=logadd]') || $('[data-act=pgset]') || $('[data-act=pslog]')).click(); else if (state.sheet === 'out') {
      const fieldId = event.target.id;
      if (fieldId === 'o-new') addFriendFromInput(); else if (fieldId.startsWith('o-nt-')) addCustomTag(+fieldId.slice(5)); else saveOuting();
    } else saveHabitForm();
  }
});
