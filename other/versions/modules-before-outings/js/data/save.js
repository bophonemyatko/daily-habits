/* Saving: queued day updates, habits and outings, with undo. */
import { render } from '../app/render.js';
import { db } from './db.js';
import { DAY_FIELDS, activeHabits, dayData, state } from './state.js';
import { isDone, storedValue, valueFor } from '../domain/habits.js';
import { outingPlaces } from '../domain/outings.js';
import { clearPageLogCache, currentPage, isWrapAround, markedFinished, pageBefore, pagesRead, timesFinished, totalPages } from '../domain/quran.js';
import { renderSheet } from '../features/sheets.js';
import { $ } from '../ui/dom.js';
import { confettiBurst } from '../ui/motion.js';
import { toast } from '../ui/toast.js';

const saveChains = {};
const saveTimers = {};
export function putOuting(outing) {
  state.outings = { ...state.outings, [outing.id]: outing };
  render();
  if (state.mode !== 'live') return;
  const { id, ...data } = outing;
  runInOrder('outings/' + id, () => db.doc('outings/' + id).set(JSON.parse(JSON.stringify(data)))).catch(() => toast('Couldn’t save that outing. Check your connection.'));
}
export function deleteOuting(id) {
  const outing = state.outings[id];
  if (!outing) return;
  const remaining = { ...state.outings };
  delete remaining[id];
  state.outings = remaining;
  render();
  if (state.mode === 'live') runInOrder('outings/' + id, () => db.doc('outings/' + id).delete()).catch(() => toast('Couldn’t delete that outing.'));
  toast(`Deleted ${outingPlaces(outing)[0] || 'outing'}`, () => putOuting(outing));
}
function runInOrder(path, task) {
  return saveChains[path] = (saveChains[path] || Promise.resolve()).catch(() => { }).then(task);
}
function flushDay(dateKey) {
  runInOrder('days/' + dateKey, async () => {
    const pendingDay = state.pending[dateKey];
    if (!pendingDay) return;
    const snapshot = {};
    DAY_FIELDS.forEach(field => snapshot[field] = { ...(pendingDay[field] || {}) });
    const ref = db.doc('days/' + dateKey);
    try {
      await ref.update(snapshot);
    }
    catch (error) {
      if (error && error.code === 'invalid_argument') {
        const base = state.days[dateKey] || {};
        const full = { d: dateKey };
        DAY_FIELDS.forEach(field => full[field] = { ...(base[field] || {}), ...snapshot[field] });
        await ref.set(full);
      } else throw error;
    }
    const base = state.days[dateKey] || {};
    const merged = { ...base, d: dateKey };
    DAY_FIELDS.forEach(field => merged[field] = { ...(base[field] || {}), ...snapshot[field] });
    state.days[dateKey] = merged;
    DAY_FIELDS.forEach(field => {
      const pendingField = pendingDay[field] || {};
      for (const habitId in snapshot[field]) if (pendingField[habitId] === snapshot[field][habitId]) delete pendingField[habitId];
    });
    if (DAY_FIELDS.every(field => !Object.keys(pendingDay[field] || {}).length) && state.pending[dateKey] === pendingDay) delete state.pending[dateKey];
  }).catch(() => toast('Couldn’t save that. Check your connection.'));
}
export function setValue(habit, dateKey, value, note, extra) {
  clearPageLogCache();
  extra = extra || {};
  const previousValue = value == null ? null : habit.type === 'page' ? valueFor(habit, dateKey) : storedValue(habit, dateKey);
  const wasDone = isDone(habit, dateKey);
  const previousExtra = {};
  for (const field in extra) {
    const current = dayData(dateKey)[field][habit.id];
    previousExtra[field] = current === undefined ? 0 : current;
  }
  if (value != null) value = Math.max(0, Math.round(value * 100) / 100);
  if (state.mode === 'demo') {
    const stored = state.days[dateKey] || {};
    const dayDoc = { d: dateKey };
    DAY_FIELDS.forEach(field => dayDoc[field] = { ...(stored[field] || {}) });
    state.days[dateKey] = dayDoc;
    if (value != null) dayDoc.v[habit.id] = value;
    for (const field in extra) dayDoc[field][habit.id] = extra[field];
  } else if (state.mode === 'live') {
    const pendingDay = state.pending[dateKey] || (state.pending[dateKey] = {});
    DAY_FIELDS.forEach(field => pendingDay[field] = pendingDay[field] || {});
    if (value != null) pendingDay.v[habit.id] = value;
    for (const field in extra) pendingDay[field][habit.id] = extra[field];
    clearTimeout(saveTimers[dateKey]);
    saveTimers[dateKey] = setTimeout(() => flushDay(dateKey), 400);
  } else return;
  clearPageLogCache();
  if (state.sheet === 'gym' || state.sheet === 'sleep') renderSheet();
  const nowDone = isDone(habit, dateKey);
  state.poppedCard = !wasDone && nowDone ? habit.id + dateKey : null;
  render();
  state.poppedCard = null;
  if (!wasDone && nowDone) {
    confettiBurst(document.querySelector(`.hb[data-id="${CSS.escape(habit.id)}"] .tile`));
    try {
      navigator.vibrate && navigator.vibrate(12);
    } catch (error) { }
  }
  const habits = activeHabits();
  if (!wasDone && nowDone && habits.length > 1 && habits.every(other => isDone(other, dateKey))) {
    const heroRings = $('.hero .rg');
    setTimeout(() => confettiBurst(heroRings, 36), 250);
    toast('Every habit done. All rings closed!');
  } else if (note) toast(note, () => setValue(habit, dateKey, previousValue, null, previousExtra));
}
export function celebrateIfFinished(habit, finishedBefore) {
  clearPageLogCache();
  const finishedNow = timesFinished(habit);
  if (finishedNow > finishedBefore) {
    toast(`You finished the whole ${habit.name.replace(/^read\s+/i, '')}! That’s ${finishedNow}× in total.`);
    setTimeout(() => confettiBurst(document.querySelector(`.hb[data-id="${CSS.escape(habit.id)}"] .tile`), 36), 100);
  }
}
export function setPage(habit, dateKey, page, note) {
  page = Math.max(0, Math.min(totalPages(habit), Math.round(page)));
  const previous = pageBefore(habit, dateKey);
  const current = currentPage(habit, dateKey);
  const wrapped = page > 0 && (isWrapAround(habit, current, page) || (markedFinished(habit, dateKey) && page < previous));
  setValue(habit, dateKey, page > 0 ? pagesRead(habit, previous, page, wrapped) : 0, note, { p: page, k: wrapped ? 1 : 0 });
}
export function putHabit(habit) {
  state.habits[habit.id] = habit;
  render();
  if (state.mode !== 'live') return;
  const { id, ...data } = habit;
  runInOrder('habits/' + id, () => db.doc('habits/' + id).set(JSON.parse(JSON.stringify(data)))).catch(() => toast('Couldn’t save that change.'));
}
export function deleteHabit(id) {
  delete state.habits[id];
  render();
  if (state.mode !== 'live') return;
  runInOrder('habits/' + id, () => db.doc('habits/' + id).delete()).catch(() => toast('Couldn’t delete that habit.'));
}
export function moveHabit(id, direction) {
  const habits = activeHabits();
  const from = habits.findIndex(item => item.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= habits.length) return;
  [habits[from], habits[to]] = [habits[to], habits[from]];
  habits.forEach((item, index) => {
    if (item.order !== index) putHabit({ ...item, order: index });
  });
}
