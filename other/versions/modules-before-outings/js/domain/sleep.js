// @ts-check
/* Sleep stretches and hours. */
import { dayData } from '../data/state.js';
/** @typedef {import('./types.js').Habit} Habit */

/** @param {Habit} habit @param {string} dateKey */
export const sleepStretches = (habit, dateKey) => {
  const stretches = dayData(dateKey).z[habit.id];
  return Array.isArray(stretches) ? stretches.filter(stretch => stretch && stretch.e > stretch.s).slice().sort((x, y) => x.s - y.s) : [];
};
/** @param {Habit} habit @param {string} dateKey */
export const sleepHours = (habit, dateKey) => sleepStretches(habit, dateKey).reduce((total, stretch) => total + (stretch.e - stretch.s), 0) / 60;
