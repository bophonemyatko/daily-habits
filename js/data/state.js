// @ts-check
/* App state and the day records (saved data merged with unsaved taps). */
import { todayKey } from '../domain/dates.js';

/* App state. Everything on screen is drawn from this; render() redraws the current tab.
   Keys set later while the app runs: detail (open habit or exercise in Trends), loadError, daysLoaded,
   olderDays, olderDaysLoaded, loadingOlder, outingsLoaded, outingsError, sparkPoints, setsChartMode,
   sleepRangeDays, exerciseChartMode, logHabitId (habit whose sheet is open), deleteArmed (second tap deletes),
   undoAction, backupStatus, backupBusy, backupError, lastBackupAt,
   backupDirDraft (text in the Change folder field while it is open), inClaude (running inside Claude),
   storageError (why this device couldn't save, outside Claude), importPreview (backup file waiting to be imported). */
export const state = {
  habits: {},
  days: {},
  pending: {},
  outings: {},
  outingView: 'days',
  outingYear: null,
  outingDay: null,
  outingMonth: null,
  outingSearchOpen: false,
  outingQuery: '',
  outingFriend: null,
  outingTag: null,
  outingForm: null,
  selectedDay: todayKey(),
  lastToday: todayKey(),
  tab: 'today',
  mode: 'loading',
  sheet: null,
  habitForm: null,
  poppedCard: null,
  slow: false,
  loadError: false
};
export const activeHabits = () => Object.values(state.habits).filter(habit => !habit.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
/* Each day is one database document at days/<YYYY-MM-DD>. Every field is a map of habitId -> value.
   The one-letter keys are what is saved in the database, so they stay until a data migration renames them.
     v  value: the day's total (count, pages read, hours slept...)
     b  done mask: bit i set = named item i done (e.g. prayer i)
     q  made-up mask: bit i set = named item i was made up late
     p  page reached that day (page habits)
     g  gym day: 1 = this habit was swapped for a gym workout
     w  workout: [{n: exercise name, s: [{r: reps, kg}]}]
     s  sets: reps of each set, in order
     z  sleep: [{s: start, e: end}] in minutes from midnight (negative = the evening before)
     k  finished: 1 = this entry finished the whole book and started again */
export const DAY_FIELDS = ['v', 'b', 'q', 'p', 'g', 'w', 's', 'z', 'k'];
const deepEqual = (a, b) => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keysA = Object.keys(a);
  return keysA.length === Object.keys(b).length && keysA.every(key => deepEqual(a[key], b[key]));
};
export const withPending = days => {
  const merged = { ...days };
  for (const dateKey in state.pending) {
    const stored = days[dateKey] || {};
    const pendingDay = state.pending[dateKey];
    const mergedDay = { d: dateKey };
    DAY_FIELDS.forEach(field => mergedDay[field] = { ...(stored[field] || {}), ...(pendingDay[field] || {}) });
    merged[dateKey] = mergedDay;
  }
  return merged;
};
export const sameDayData = (a, b) => {
  const dateKeys = Object.keys(a);
  return dateKeys.length === Object.keys(b).length && dateKeys.every(dateKey => b[dateKey] && DAY_FIELDS.every(field => deepEqual(a[dateKey][field] || {}, b[dateKey][field] || {})));
};
export const dayData = dateKey => {
  const stored = state.days[dateKey] || {};
  const pendingDay = state.pending[dateKey] || {};
  const merged = {};
  DAY_FIELDS.forEach(field => merged[field] = { ...(stored[field] || {}), ...(pendingDay[field] || {}) });
  return merged;
};
export const allDateKeys = () => [...new Set([...Object.keys(state.days), ...Object.keys(state.pending)])].sort();
