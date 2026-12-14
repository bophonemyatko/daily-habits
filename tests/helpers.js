/* Shared setup for the rule tests: put habits and days into the app state. */
import { state } from '../js/data/state.js';
import { addDays, todayKey } from '../js/domain/dates.js';
import { clearPageLogCache } from '../js/domain/quran.js';

/**
 * Replace the app state with these habits, saved days and unsaved taps.
 * @param {{ habits?: object[], days?: Record<string, object>, pending?: Record<string, object>, outings?: object[] }} data
 */
export function setUp({ habits = [], days = {}, pending = {}, outings = [] } = {}) {
  state.habits = Object.fromEntries(habits.map(habit => [habit.id, habit]));
  state.days = days;
  state.pending = pending;
  state.outings = Object.fromEntries(outings.map((outing, i) => [outing.id || 'o' + i, outing]));
  state.outingForm = null;
  clearPageLogCache();
}

/** Date key `n` days from today (negative = in the past). */
export const daysFromToday = n => addDays(todayKey(), n);
