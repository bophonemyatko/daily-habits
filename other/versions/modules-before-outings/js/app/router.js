/* Tabs from the URL hash, and the day changing at midnight. */
import { render } from './render.js';
import { subscribeOutings } from '../data/load.js';
import { state } from '../data/state.js';
import { todayKey } from '../domain/dates.js';

export function route() {
  const [tab, detail] = location.hash.slice(1).split('/');
  state.tab = ['today', 'trends', 'outings', 'habits'].includes(tab) ? tab : 'today';
  if (state.tab === 'outings') subscribeOutings();
  state.detail = state.tab === 'trends' && detail ? decodeURIComponent(detail) : null;
  render();
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
/* The day changes at midnight. Instead of checking every minute, check when the
   page comes back into view and set one timer for just after the next midnight. */
function checkNewDay() {
  const today = todayKey();
  if (today !== state.lastToday) {
    if (state.selectedDay === state.lastToday) state.selectedDay = today;
    state.lastToday = today;
    render();
  }
}
let midnightTimer;
function scheduleMidnightCheck() {
  clearTimeout(midnightTimer);
  const now = new Date();
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
  midnightTimer = setTimeout(() => {
    checkNewDay();
    scheduleMidnightCheck();
  }, nextMidnight - now);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  checkNewDay();
  scheduleMidnightCheck();
});
addEventListener('pageshow', checkNewDay);
scheduleMidnightCheck();
