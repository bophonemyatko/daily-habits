// @ts-check
/* Gym workouts: set labels, exercise history and personal bests. */
import { allDateKeys, state } from '../data/state.js';
import { canSwapForGym, workoutFor } from './habits.js';
import { formatNumber, normalizeKey } from './numbers.js';
/** @typedef {import('./types.js').Habit} Habit */

/** @param {{ r: number, kg?: number }} set */
export const setLabel = set => set.kg > 0 ? `${formatNumber(+set.kg)} kg × ${set.r}` : `${set.r} reps`;
/** @param {{ r: number, kg?: number }[]} sets */
export const summarizeSets = sets => {
  if (!sets.length) return '';
  const first = sets[0];
  const allSame = sets.every(set => set.r === first.r && (+set.kg || 0) === (+first.kg || 0));
  if (allSame) return `${sets.length} × ${first.r}${first.kg > 0 ? ` @ ${formatNumber(+first.kg)} kg` : ''}`;
  const top = sets.reduce((best, set) => (+set.kg || 0) > (+best.kg || 0) || ((+set.kg || 0) === (+best.kg || 0) && set.r > best.r) ? set : best);
  return `${sets.length} sets · top ${setLabel(top)}`;
};
/** @param {{ r: number, kg?: number }[]} sets */
export const groupSets = sets => {
  const groups = [];
  sets.forEach(set => {
    const last = groups[groups.length - 1];
    if (last && last.r === set.r && (+last.kg || 0) === (+set.kg || 0)) last.n++; else groups.push({ r: set.r, kg: +set.kg || 0, n: 1 });
  });
  return groups.map(group => `${group.n} × ${group.r}${group.kg > 0 ? ` @ ${formatNumber(group.kg)} kg` : ''}`).join(', ');
};
const DEFAULT_EXERCISES = ['Pull-up', 'Bench press', 'Squat', 'Deadlift', 'Overhead press', 'Barbell row', 'Lat pulldown', 'Dip', 'Bicep curl', 'Leg press'];
/** @param {string} name */
export function exerciseLog(name) {
  const nameKey = normalizeKey(name);
  const habits = Object.values(state.habits).filter(canSwapForGym);
  const entries = [];
  allDateKeys().forEach(date => habits.forEach(habit => workoutFor(habit, date).forEach(exercise => {
    if (normalizeKey(exercise.n) === nameKey && (exercise.s || []).length) entries.push({ d: date, n: exercise.n, s: exercise.s });
  })));
  return entries;
}
export function exerciseNames(includeDefaults) {
  const names = new Map();
  const habits = Object.values(state.habits).filter(canSwapForGym);
  allDateKeys().reverse().forEach(date => habits.forEach(habit => workoutFor(habit, date).forEach(exercise => {
    const nameKey = normalizeKey(exercise.n);
    if (nameKey && (exercise.s || []).length && !names.has(nameKey)) names.set(nameKey, exercise.n);
  })));
  if (includeDefaults) DEFAULT_EXERCISES.forEach(name => {
    if (!names.has(normalizeKey(name))) names.set(normalizeKey(name), name);
  });
  return [...names.values()];
}
export function newBestText(history, sets) {
  if (!history.length || !sets.length) return '';
  const previousKg = Math.max(...history.flatMap(session => session.s.map(set => +set.kg || 0)));
  const currentKg = Math.max(...sets.map(set => +set.kg || 0));
  if (currentKg > 0 && currentKg > previousKg) return `New best: ${formatNumber(currentKg)} kg`;
  if (!currentKg && !previousKg) {
    const previousReps = Math.max(...history.flatMap(session => session.s.map(set => set.r)));
    const currentReps = Math.max(...sets.map(set => set.r));
    if (currentReps > previousReps) return `New best: ${currentReps} reps in one set`;
  }
  return '';
}
