// @ts-check
/* Streaks and 30-day stats for one habit. */
import { state } from '../data/state.js';
import { addDays, todayKey } from './dates.js';
import { allowsMakeUp, doneMask, isDone, isGymDay, isTrackedOn, madeUpMask, valueFor } from './habits.js';
import { countBits } from './numbers.js';

export function habitStats(habit) {
  const today = todayKey();
  let dateKey = isDone(habit, today) ? today : addDays(today, -1);
  let currentStreak = 0;
  while (isTrackedOn(habit, dateKey) && isDone(habit, dateKey) && currentStreak < 2000) {
    currentStreak++;
    dateKey = addDays(dateKey, -1);
  }
  const dateKeys = Object.keys(state.days).concat(Object.keys(state.pending)).sort();
  let startKey = dateKeys[0] || today;
  if (habit.since && habit.since > startKey) startKey = habit.since;
  let bestStreak = 0;
  let run = 0;
  let total = 0;
  let daysMet = 0;
  let daysCounted = 0;
  for (let date = startKey, i = 0; date <= today && i < 800; date = addDays(date, 1), i++) {
    const done = isDone(habit, date);
    run = done ? run + 1 : 0;
    if (run > bestStreak) bestStreak = run;
    if (!isGymDay(habit, date)) total += valueFor(habit, date);
  }
  for (let i = 0; i < 30; i++) {
    const date = addDays(today, -i);
    if (!isTrackedOn(habit, date)) break;
    if (date === today && !isDone(habit, date)) continue;
    daysCounted++;
    if (isDone(habit, date)) daysMet++;
  }
  let onTime = 0;
  let madeUp = 0;
  if (allowsMakeUp(habit)) for (let i = 0; i < 30; i++) {
    const date = addDays(today, -i);
    if (!isTrackedOn(habit, date)) break;
    const doneCount = countBits(doneMask(habit, date));
    const madeUpCount = countBits(madeUpMask(habit, date));
    onTime += doneCount - madeUpCount;
    madeUp += madeUpCount;
  }
  return {
    cur: currentStreak,
    best: bestStreak,
    tot: total,
    rate: daysCounted ? Math.round(daysMet / daysCounted * 100) : null,
    on: onTime,
    lt: madeUp,
    otp: onTime + madeUp ? Math.round(onTime / (onTime + madeUp) * 100) : null
  };
}
