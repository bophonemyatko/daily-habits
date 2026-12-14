// @ts-check
/* Habit rules: goals, values, sets, gym days, progress and the progress line under each card. */
import { activeHabits, allDateKeys, dayData } from '../data/state.js';
import { formatHoursMinutes } from './dates.js';
import { countBits, formatNumber, unitForCount } from './numbers.js';
import { pageReachedOn, pagesReadOn } from './quran.js';
import { sleepHours } from './sleep.js';
/** @typedef {import('./types.js').Habit} Habit */
/** @typedef {import('./types.js').Exercise} Exercise */

/** @param {Habit} habit */
export const canSwapForGym = habit => habit.type === 'count' && !(habit.labels || []).length && (habit.gym ?? habit.id === 'pushups');
/** @param {Habit} habit @param {string} [dateKey] Leave out to ignore gym days. */
export const isGymDay = (habit, dateKey) => !!dateKey && canSwapForGym(habit) && !!+(dayData(dateKey).g[habit.id] || 0);
/** @param {Habit} habit @param {string} dateKey */
export const workoutFor = (habit, dateKey) => {
  const entries = dayData(dateKey).w[habit.id];
  return Array.isArray(entries) ? entries : [];
};
/** @param {Exercise[]} exercises */
export const countWorkoutSets = exercises => exercises.reduce((sum, exercise) => sum + (exercise.s || []).length, 0);
/** @param {Habit} habit */
export const gymGoalSets = habit => Math.max(1, +habit.gymGoal || 12);
/** @param {Habit} habit @param {string} [dateKey] Leave out to ignore gym days. */
export const goalFor = (habit, dateKey) => isGymDay(habit, dateKey) ? gymGoalSets(habit) : habit.type === 'check' ? 1 : Math.max(1, +habit.goal || 1);
/** @param {Habit} habit @param {string} [dateKey] Leave out to ignore gym days. */
export const habitUnit = (habit, dateKey) => isGymDay(habit, dateKey) ? 'sets' : habit.unit || '';
/** @param {Habit} habit @param {string} dateKey */
export const storedValue = (habit, dateKey) => +(dayData(dateKey).v[habit.id] || 0);
/** @param {Habit} habit */
export const logsInSets = habit => habit.type === 'count' && !(habit.labels || []).length && !isTapToCount(habit) && (habit.sets ?? habit.id === 'pushups');
/** @param {Habit} habit @param {string} dateKey */
export const loggedSets = (habit, dateKey) => {
  const sets = dayData(dateKey).s[habit.id];
  return Array.isArray(sets) ? sets.map(Number).filter(reps => reps > 0) : [];
};
/** @param {Habit} habit @param {string} dateKey */
export const lastSetSize = (habit, dateKey) => {
  const sets = loggedSets(habit, dateKey);
  if (sets.length) return sets[sets.length - 1];
  const dateKeys = allDateKeys();
  for (let i = dateKeys.length - 1; i >= 0; i--) {
    if (dateKeys[i] >= dateKey) continue;
    const earlierSets = loggedSets(habit, dateKeys[i]);
    if (earlierSets.length) return earlierSets[0];
  }
  return 0;
};
/** @param {Habit} habit @param {string} dateKey */
export const valueFor = (habit, dateKey) => habit.type === 'sleep' ? Math.round(sleepHours(habit, dateKey) * 100) / 100 : isGymDay(habit, dateKey) ? countWorkoutSets(workoutFor(habit, dateKey)) : habit.type === 'page' && pageReachedOn(habit, dateKey) ? pagesReadOn(habit, dateKey) : storedValue(habit, dateKey);
/** @param {Habit} habit @param {string} dateKey */
export const doneMask = (habit, dateKey) => +(dayData(dateKey).b[habit.id] || 0);
/** @param {Habit} habit @param {string} dateKey */
export const madeUpMask = (habit, dateKey) => +(dayData(dateKey).q[habit.id] || 0) & doneMask(habit, dateKey);
/** @param {Habit} habit */
export const allowsMakeUp = habit => (habit.labels || []).length > 0 && habit.makeup !== false;
/** @param {Habit} habit @param {string} dateKey */
export const progressFraction = (habit, dateKey) => Math.min(habit.type === 'sleep' ? 1 : 2, valueFor(habit, dateKey) / goalFor(habit, dateKey));
/** @param {Habit} habit @param {string} dateKey */
export const cappedFraction = (habit, dateKey) => Math.min(1, progressFraction(habit, dateKey));
/** @param {Habit} habit @param {string} dateKey */
export const isDone = (habit, dateKey) => valueFor(habit, dateKey) >= goalFor(habit, dateKey);
/** @param {Habit} habit @param {string} dateKey */
export const isTrackedOn = (habit, dateKey) => !habit.since || habit.since <= dateKey;
/** @param {string} dateKey */
export const dayProgress = dateKey => {
  const habits = activeHabits().filter(habit => isTrackedOn(habit, dateKey));
  if (!habits.length) return 0;
  const allDone = habits.every(habit => isDone(habit, dateKey));
  return habits.reduce((sum, habit) => sum + (allDone ? progressFraction(habit, dateKey) : cappedFraction(habit, dateKey)), 0) / habits.length;
};
/** @param {Habit} habit */
export const isTapToCount = habit => habit.type === 'count' && !(habit.labels || []).length && goalFor(habit) >= 2 && goalFor(habit) <= 12 && !(habit.quick || []).some(amount => +amount !== 1);
/** @param {Habit} habit @param {string} dateKey */
export function progressText(habit, dateKey) {
  const text = baseProgressText(habit, dateKey);
  const madeUp = allowsMakeUp(habit) ? countBits(madeUpMask(habit, dateKey)) : 0;
  return madeUp ? `${text} · ${madeUp} made up` : text;
}
function baseProgressText(habit, dateKey) {
  const value = valueFor(habit, dateKey);
  const goal = goalFor(habit, dateKey);
  const unit = habit.unit || '';
  if (habit.type === 'sleep') return value <= 0 ? 'Log when you slept and woke up' : value >= goal ? `${formatHoursMinutes(value)} · goal met` : `${formatHoursMinutes(goal - value)} under your ${formatNumber(goal)}h goal`;
  if (isGymDay(habit, dateKey)) return value > goal ? `${formatNumber(value)} sets · ${formatNumber(value - goal)} extra` : value >= goal ? `All ${formatNumber(goal)} sets · workout done` : value ? `${formatNumber(goal - value)} ${goal - value === 1 ? 'set' : 'sets'} to go` : 'Log your sets as you go';
  if (habit.type === 'page') return value >= goal ? `${formatNumber(value)} ${unitForCount(unit, value)} today · goal met` : value > 0 ? `${formatNumber(value)} ${unitForCount(unit, value)} today` : 'Log the page you reach';
  if (habit.type === 'check') return value >= 1 ? 'Done for the day' : 'Tap the circle when done';
  const setCount = logsInSets(habit) ? loggedSets(habit, dateKey).length : 0;
  const setsPrefix = setCount ? `${setCount} ${setCount === 1 ? 'set' : 'sets'} · ` : '';
  if (value > goal && goal > 1) return `${setsPrefix || 'Goal hit · '}${formatNumber(value - goal)} extra · ${Math.round(value / goal * 100)}%`;
  if (setCount && value < goal) return `${setsPrefix}${formatNumber(goal - value)} to go`;
  if (value >= goal) return goal > 1 ? `All ${formatNumber(goal)} ${unit}` : `${formatNumber(value)} ${unitForCount(unit, value)} · goal met`;
  if (isTapToCount(habit)) return `${formatNumber(goal - value)} ${unitForCount(unit, goal - value)} to go · tap to add`;
  return goal > 1 ? `${formatNumber(goal - value)} ${unitForCount(unit, goal - value)} to go` : `Goal ${formatNumber(goal)} ${unitForCount(unit, goal)}`;
}
