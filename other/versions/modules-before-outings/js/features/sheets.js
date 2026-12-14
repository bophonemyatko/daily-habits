/* Bottom sheets: log amount, set page, sleep, workout and the habit editor form. */
import { registerActions } from '../app/actions.js';
import { celebrateIfFinished, setPage, setValue } from '../data/save.js';
import { state } from '../data/state.js';
import { addDays, formatClockTime, formatDate, formatHoursMinutes, minutesToHHMM, parseTimeToMinutes, todayKey } from '../domain/dates.js';
import { exerciseLog, exerciseNames, newBestText, setLabel, summarizeSets } from '../domain/gym.js';
import { countWorkoutSets, goalFor, gymGoalSets, isGymDay, lastSetSize, loggedSets, logsInSets, valueFor, workoutFor } from '../domain/habits.js';
import { formatNumber, normalizeKey, unitForCount } from '../domain/numbers.js';
import { isNearEnd, pageBefore, pageReachedOn, pagesReadBetween, timesFinished, totalPages } from '../domain/quran.js';
import { sleepStretches } from '../domain/sleep.js';
import { PALETTE, paletteColor } from '../ui/colors.js';
import { $, escapeHtml, patch } from '../ui/dom.js';
import { icon, PICKABLE_ICONS } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { outingSheet } from './outings.js';
import { logSet } from './today.js';

function exerciseBlock(exercise, index, dateKey) {
  const sets = exercise.s || [];
  const history = exerciseLog(exercise.n).filter(entry => entry.d < dateKey);
  const last = history[history.length - 1];
  const prefill = sets[sets.length - 1] || (last && last.s[0]) || null;
  const bestText = newBestText(history, sets);
  const safeName = escapeHtml(exercise.n);
  return `<section class="ex"><div class="exh"><a class="exn" href="#trends/${encodeURIComponent('x:' + exercise.n)}" data-act="exopen">${safeName}${icon('right', 'chev')}</a><button class="exx" data-act="exdel" data-i="${index}" aria-label="Remove ${safeName}">&times;</button></div>
<p class="exl">${last ? `Last time, ${escapeHtml(formatDate(last.d, { month: 'short', day: 'numeric' }))}: ${escapeHtml(summarizeSets(last.s))}` : 'First time logging this'}</p>
${sets.length ? `<div class="sets">${sets.map((set, j) => `<button class="set" data-act="setdel" data-i="${index}" data-j="${j}" aria-label="Set ${j + 1}, ${escapeHtml(setLabel(set))}. Tap to remove">${escapeHtml(setLabel(set))}</button>`).join('')}<button class="set again" data-act="setagain" data-i="${index}" aria-label="Same again: add another ${escapeHtml(setLabel(sets[sets.length - 1]))}">${icon('plus')}Same again</button></div>` : ''}
${bestText ? `<p class="pb">${icon('star')}${escapeHtml(bestText)}</p>` : ''}
<div class="setin"><label><input id="r-${index}" type="number" inputmode="numeric" min="1" step="1" value="${prefill ? prefill.r : ''}" placeholder="10" aria-label="Reps for ${safeName}"><span>reps</span></label><label><input id="kg-${index}" type="number" inputmode="decimal" min="0" step="any" value="${prefill && prefill.kg > 0 ? prefill.kg : ''}" placeholder="0" aria-label="Weight in kg for ${safeName}"><span>kg</span></label><button class="qb gd" data-act="setadd" data-i="${index}">Add set</button></div></section>`;
}
function sleepSheet(el) {
  const habit = state.habits[state.logHabitId];
  if (!habit) {
    state.sheet = null;
    patch(el, '');
    return;
  }
  const dateKey = state.selectedDay;
  const today = todayKey();
  const stretches = sleepStretches(habit, dateKey);
  const hours = valueFor(habit, dateKey);
  const previousStretches = sleepStretches(habit, addDays(dateKey, -1));
  const defaultStart = stretches.length ? stretches[stretches.length - 1].e + 120 : previousStretches.length ? previousStretches[0].s : -60;
  const defaultEnd = stretches.length ? Math.min(stretches[stretches.length - 1].e + 480, 1380) : previousStretches.length ? previousStretches[previousStretches.length - 1].e : 420;
  const inner = `<div class="grab"></div><div class="sh-head"><span></span><h2 id="sh-t">${escapeHtml(habit.name)}</h2><button class="link" data-act="close">Done</button></div>
<div class="wtop"><b>${formatHoursMinutes(hours)}<small> / ${formatNumber(goalFor(habit))}h</small></b><span>${dateKey === today ? 'Last night' : 'Night before ' + escapeHtml(formatDate(dateKey, { weekday: 'short', month: 'short', day: 'numeric' }))}</span></div><div class="meter"><i style="width:${Math.min(100, hours / goalFor(habit) * 100)}%"></i></div>
${stretches.length ? `<div class="group" style="margin-top:14px">${stretches.map((stretch, i) => `<div class="row"><span class="zr"><b>${escapeHtml(formatClockTime(stretch.s))} → ${escapeHtml(formatClockTime(stretch.e))}</b><small>${formatHoursMinutes((stretch.e - stretch.s) / 60)}</small></span><button class="exx" data-act="zdel" data-i="${i}" aria-label="Remove ${escapeHtml(formatClockTime(stretch.s))} to ${escapeHtml(formatClockTime(stretch.e))}">&times;</button></div>`).join('')}</div>` : ''}
<p class="ghead">${stretches.length ? 'Add another stretch' : 'Add your sleep'}</p>
<div class="group"><div class="row"><label for="z-s">Fell asleep</label><input id="z-s" type="time" value="${minutesToHHMM(defaultStart)}"></div><div class="row"><label for="z-e">Woke up</label><input id="z-e" type="time" value="${minutesToHHMM(defaultEnd)}"></div></div>
<div class="acts"><button class="btn primary" data-act="zadd">Add sleep</button></div>
<p class="hint">Woke up in the night? Add each stretch on its own, like 9:00 PM to 2:00 AM, then 5:00 AM to 10:00 AM. A bedtime later than the wake-up time counts as the evening before. Sleep belongs to the day you wake up.</p>`;
  const box = el.querySelector('.sheet.slp');
  if (box) {
    patch(box, inner);
    return;
  }
  patch(el, `<div class="scrim" data-act="close"></div><div class="sheet slp" role="dialog" aria-modal="true" aria-labelledby="sh-t" style="--c:${paletteColor(habit.color)}">${inner}</div>`);
}
function gymSheet(el) {
  const habit = state.habits[state.logHabitId];
  if (!habit) {
    state.sheet = null;
    patch(el, '');
    return;
  }
  const dateKey = state.selectedDay;
  const exercises = workoutFor(habit, dateKey);
  const setCount = countWorkoutSets(exercises);
  const goal = gymGoalSets(habit);
  const have = new Set(exercises.map(exercise => normalizeKey(exercise.n)));
  const allNames = exerciseNames(true);
  const suggestions = allNames.filter(name => !have.has(normalizeKey(name))).slice(0, 8);
  const inner = `<div class="grab"></div><div class="sh-head"><span></span><h2 id="sh-t">Workout</h2><button class="link" data-act="close">Done</button></div>
<div class="wtop"><b>${formatNumber(setCount)}<small>/${formatNumber(goal)} sets</small></b><span>${dateKey === todayKey() ? 'Today' : escapeHtml(formatDate(dateKey, { weekday: 'short', month: 'short', day: 'numeric' }))}${setCount > goal ? ` · ${formatNumber(setCount - goal)} extra` : ''}</span></div><div class="meter"><i style="width:${Math.min(100, setCount / goal * 100)}%"></i></div>
${exercises.map((exercise, i) => exerciseBlock(exercise, i, dateKey)).join('')}
<p class="ghead">Add exercise</p><div class="group"><div class="row"><input id="x-new" class="full" list="x-names" placeholder="Bench press" maxlength="40" autocomplete="off" aria-label="Exercise name"><button class="qb" data-act="exadd">Add</button></div></div>
<datalist id="x-names">${allNames.map(name => `<option value="${escapeHtml(name)}"></option>`).join('')}</datalist>
${suggestions.length ? `<div class="xq">${suggestions.map(name => `<button class="qb ghost" data-act="exadd" data-x="${escapeHtml(name)}">${escapeHtml(name)}</button>`).join('')}</div>` : ''}
<p class="hint">Tap a set to remove it. Tap an exercise name to see its history.</p>`;
  const box = el.querySelector('.sheet.gym');
  if (box) {
    patch(box, inner);
    return;
  }
  patch(el, `<div class="scrim" data-act="close"></div><div class="sheet gym" role="dialog" aria-modal="true" aria-labelledby="sh-t" style="--c:${paletteColor(habit.color)}">${inner}</div>`);
}
export function renderSheet() {
  const el = $('#sheet');
  if (!state.sheet) {
    patch(el, '');
    return;
  }
  if (state.sheet === 'out') return outingSheet(el);
  if (state.sheet === 'gym') return gymSheet(el);
  if (state.sheet === 'sleep') return sleepSheet(el);
  if (state.sheet === 'log') {
    const habit = state.habits[state.logHabitId];
    if (!habit) {
      state.sheet = null;
      return renderSheet();
    }
    const dateKey = state.selectedDay;
    const today = todayKey();
    if (logsInSets(habit) && !isGymDay(habit, dateKey)) {
      const sets = loggedSets(habit, dateKey);
      const lastSet = lastSetSize(habit, dateKey);
      const value = valueFor(habit, dateKey);
      const unit = habit.unit || '';
      patch(el, `<div class="scrim" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" style="--c:${paletteColor(habit.color)}"><div class="grab"></div><div class="sh-head"><button class="link" data-act="close">Cancel</button><h2 id="sh-t">${escapeHtml(habit.name)}</h2><span></span></div>
<div class="pv"><span class="tile lg">${icon(habit.icon)}</span></div>
<p class="now">${sets.length ? `${dateKey === today ? 'Today' : 'That day'}: ${sets.join(' · ')} = <b>${formatNumber(value)}</b> of ${formatNumber(goalFor(habit, dateKey))}` : lastSet ? `Your last first set was <b>${lastSet}</b>` : `Log each set as you finish it`}</p>
<div class="group"><div class="row"><label for="l-n">Set ${sets.length + 1}</label><input id="l-n" class="big" type="number" inputmode="numeric" min="1" step="1" value="${lastSet || ''}" placeholder="20"><span style="color:var(--ink2)">${escapeHtml(unit)}</span></div></div>
<div class="acts"><button class="btn primary" data-act="pslog">Log set</button></div></div>`);
      setTimeout(() => {
        const input = $('#l-n');
        if (input) {
          input.focus();
          input.select();
        }
      }, 350);
      return;
    }
    if (habit.type === 'page') {
      const previous = pageBefore(habit, dateKey);
      const page = pageReachedOn(habit, dateKey);
      const total = totalPages(habit);
      patch(el, `<div class="scrim" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" style="--c:${paletteColor(habit.color)}"><div class="grab"></div><div class="sh-head"><button class="link" data-act="close">Cancel</button><h2 id="sh-t">${escapeHtml(habit.name)}</h2><span></span></div>
<div class="pv"><span class="tile lg">${icon(habit.icon)}</span></div>
<p class="now">${page ? `${dateKey === today ? 'Today' : 'That day'}: page <b>${formatNumber(page)}</b> · ${formatNumber(pagesReadBetween(habit, previous, page))} ${unitForCount('pages', pagesReadBetween(habit, previous, page))} read` : previous ? `Last time you reached page <b>${formatNumber(previous)}</b>` : 'Starting from the beginning'}</p>
<div class="group"><div class="row"><label for="l-n">Page you’re on</label><input id="l-n" class="big" type="number" inputmode="numeric" min="1" max="${total}" step="1" placeholder="${formatNumber(Math.min(total, previous + 1))}" value="${page || ''}"><span style="color:var(--ink2)">of ${formatNumber(total)}</span></div></div>
<div class="acts"><button class="btn primary" data-act="pgset">Save page</button>${page ? `<button class="btn" data-act="pgclear">Clear ${dateKey === today ? 'today' : 'that day'}</button>` : ''}</div></div>`);
      setTimeout(() => $('#l-n')?.focus(), 350);
      return;
    }
    patch(el, `<div class="scrim" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" style="--c:${paletteColor(habit.color)}"><div class="grab"></div><div class="sh-head"><button class="link" data-act="close">Cancel</button><h2 id="sh-t">${escapeHtml(habit.name)}</h2><span></span></div>
<div class="pv"><span class="tile lg">${icon(habit.icon)}</span></div>
<p class="now">${dateKey === today ? 'Today so far' : escapeHtml(formatDate(dateKey, { weekday: 'short', month: 'short', day: 'numeric' })) + ' so far'}: <b>${formatNumber(valueFor(habit, dateKey))} ${escapeHtml(unitForCount(habit.unit, valueFor(habit, dateKey)))}</b> of ${formatNumber(goalFor(habit))}</p>
<div class="group"><div class="row"><input id="l-n" class="big" type="number" inputmode="decimal" min="0" step="any" placeholder="0" aria-label="Amount"><span style="color:var(--ink2)">${escapeHtml(habit.unit || '')}</span></div></div>
<div class="acts"><button class="btn primary" data-act="logadd">Add to ${dateKey === today ? 'today' : 'that day'}</button><button class="btn" data-act="logset">Set as the total</button></div></div>`);
    setTimeout(() => $('#l-n')?.focus(), 350);
    return;
  }
  const form = state.habitForm;
  const isCount = form.type === 'count';
  patch(el, `<div class="scrim" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" style="--c:${paletteColor(form.color)}"><div class="grab"></div>
<div class="sh-head"><button class="link" data-act="close">Cancel</button><h2 id="sh-t">${form.id ? 'Edit Habit' : 'New Habit'}</h2><button class="link" id="f-save" data-act="save" ${form.name.trim() ? '' : 'disabled'}>${form.id ? 'Done' : 'Add'}</button></div>
<div class="pv"><span class="tile lg">${icon(form.icon)}</span></div>
<div class="group form"><div class="row"><input id="f-name" class="full" placeholder="Habit name" value="${escapeHtml(form.name)}" maxlength="40" autocomplete="off" aria-label="Habit name"></div></div>
<p class="ghead">Track it by</p>
<div class="seg" role="group" aria-label="Track it by">${[['check', 'Check off'], ['count', 'Count'], ['page', 'Pages'], ['sleep', 'Sleep']].map(([value, label]) => `<button data-act="type" data-v="${value}" class="${form.type === value ? 'on' : ''}" aria-pressed="${form.type === value}">${label}</button>`).join('')}</div>
${form.type === 'page' ? `<div class="group form" style="margin-top:12px"><div class="row"><label for="f-goal">Daily goal (pages)</label><input id="f-goal" type="number" inputmode="decimal" min="1" step="any" value="${escapeHtml(form.goal)}"></div><div class="row"><label for="f-total">Last page</label><input id="f-total" type="number" inputmode="numeric" min="1" step="1" value="${escapeHtml(form.total)}"></div><div class="row"><label for="f-start">Starting page</label><input id="f-start" type="number" inputmode="numeric" min="0" step="1" value="${escapeHtml(form.startPage)}"></div><div class="row"><label for="f-quick">Quick add</label><input id="f-quick" placeholder="e.g. 1, 5" value="${escapeHtml(form.quickTxt)}" autocomplete="off"></div></div>
<div class="group form" style="margin-top:12px"><div class="row"><label for="f-kb">Finished before tracking</label><input id="f-kb" type="number" inputmode="numeric" min="0" step="1" value="${escapeHtml(form.khatmBase || 0)}"></div></div>
<p class="hint">Log the page number you’ve reached instead of a count. Pages read is how far you moved since your last entry. Starting page is where you were before you began tracking: leave it at 0 to start from the beginning. Going past the last page starts a new reading from page 1 and adds one to the times you’ve finished. Finished before tracking adds earlier completions to that count.</p>`: ''}
${form.type === 'sleep' ? `<div class="group form" style="margin-top:12px"><div class="row"><label for="f-goal">Hours a night</label><input id="f-goal" type="number" inputmode="decimal" min="1" max="16" step="any" value="${escapeHtml(form.goal)}"></div></div><p class="hint">Log when you fell asleep and woke up. Add more than one stretch if you woke up in the night.</p>` : ''}
${isCount ? `<div class="group form" style="margin-top:12px"><div class="row"><label for="f-goal">Daily goal</label><input id="f-goal" type="number" inputmode="decimal" min="1" step="any" value="${escapeHtml(form.goal)}"></div><div class="row"><label for="f-unit">Unit</label><input id="f-unit" placeholder="cups, pages" value="${escapeHtml(form.unit)}" maxlength="20" autocomplete="off"></div><div class="row"><label for="f-quick">Quick add</label><input id="f-quick" placeholder="e.g. 1, 5" value="${escapeHtml(form.quickTxt)}" autocomplete="off"></div><div class="row"><label for="f-labels">Names</label><input id="f-labels" placeholder="Optional" value="${escapeHtml(form.labelsTxt)}" autocomplete="off"></div><div class="row"><label id="f-mk-l">On time or made up</label><button class="tgl" role="switch" aria-labelledby="f-mk-l" aria-checked="${!!form.makeup}" data-act="mk"></button></div><div class="row"><label id="f-sets-l">Log in sets</label><button class="tgl" role="switch" aria-labelledby="f-sets-l" aria-checked="${!!form.sets}" data-act="setst"></button></div><div class="row"><label id="f-gym-l">Swap for gym</label><button class="tgl" role="switch" aria-labelledby="f-gym-l" aria-checked="${!!form.gym}" data-act="gymt"></button></div>${form.gym ? `<div class="row"><label for="f-gg">Gym goal (sets)</label><input id="f-gg" type="number" inputmode="numeric" min="1" step="1" value="${escapeHtml(form.gymGoal)}"></div>` : ''}</div>
<p class="hint">Goals of 2 to 12 with no quick add show one tap per unit, like cups. Quick add gives buttons such as +10 for bigger numbers. Names (comma separated, like Fajr, Dhuhr) turn each one into its own chip and set the goal to how many names there are. With On time or made up switched on, tapping a named chip a second time marks it as made up. Log in sets records each set on its own, so Trends can chart your best set. Swap for gym puts a small Gym button on the card, so on any day you can log a workout instead. It doesn’t work with names.</p>`: ''}
<p class="ghead">Color</p><div class="group swatches">${Object.keys(PALETTE).map(color => `<button class="sw ${color === form.color ? 'on' : ''}" style="--c:${paletteColor(color)}" data-act="color" data-v="${color}" aria-label="${color}" aria-pressed="${color === form.color}"></button>`).join('')}</div>
<p class="ghead">Icon</p><div class="group icons">${PICKABLE_ICONS.map(iconName => `<button class="${iconName === form.icon ? 'on' : ''}" data-act="icon" data-v="${iconName}" aria-label="${iconName}" aria-pressed="${iconName === form.icon}">${icon(iconName)}</button>`).join('')}</div>
${form.id ? `<div class="acts"><button class="btn" data-act="archive">${form.archived ? 'Restore habit' : 'Archive habit'}</button><button class="btn danger" data-act="del">${state.deleteArmed ? 'Tap again to delete it and its history' : 'Delete habit'}</button></div>` : ''}</div>`);
}
export function closeSheet() {
  state.sheet = null;
  state.habitForm = null;
  state.outingForm = null;
  renderSheet();
}

/* ---------- Tap actions inside the log, page, sleep and workout sheets ---------- */

/** The habit the open sheet is about. */
const sheetHabit = () => state.habits[state.logHabitId];

const totalHours = stretches => stretches.reduce((total, y) => total + (y.e - y.s), 0) / 60;

/** Copy the day's workout, let `change` edit it, and save it if `change` returns a note (or true). */
function editWorkout(button, dateKey, change) {
  const habit = sheetHabit();
  if (!habit) return;
  const workout = JSON.parse(JSON.stringify(workoutFor(habit, dateKey)));
  const result = change(workout, +button.dataset.i);
  if (result) setValue(habit, dateKey, null, result === true ? undefined : result, { w: workout });
}

registerActions({
  close() {
    closeSheet();
  },
  // Sleep: add a stretch from the two time fields, or remove one.
  zadd({ dateKey }) {
    const habit = sheetHabit();
    if (!habit) return;
    const stretches = sleepStretches(habit, dateKey).map(stretch => ({ s: stretch.s, e: stretch.e }));
    let start = parseTimeToMinutes($('#z-s')?.value);
    const end = parseTimeToMinutes($('#z-e')?.value);
    if (start == null || end == null) {
      toast('Enter both times');
      return;
    }
    if (start >= end) start -= 1440;
    if (end - start > 1200) {
      toast('That’s over 20 hours. Check the times.');
      return;
    }
    if (stretches.some(y => start < y.e && end > y.s)) {
      toast('That overlaps a stretch you already added');
      return;
    }
    stretches.push({ s: start, e: end });
    stretches.sort((x, y) => x.s - y.s);
    setValue(habit, dateKey, totalHours(stretches), null, { z: stretches });
  },
  zdel({ button, dateKey }) {
    const habit = sheetHabit();
    if (!habit) return;
    const stretches = sleepStretches(habit, dateKey).map(stretch => ({ s: stretch.s, e: stretch.e }));
    const removed = stretches.splice(+button.dataset.i, 1)[0];
    if (!removed) return;
    setValue(habit, dateKey, totalHours(stretches), `Removed ${formatClockTime(removed.s)} – ${formatClockTime(removed.e)}`, { z: stretches });
  },
  // Sets: log the number typed in the sheet.
  pslog({ dateKey }) {
    const habit = sheetHabit();
    if (!habit) return;
    const reps = Math.round(parseFloat($('#l-n')?.value));
    if (!(reps >= 1 && reps <= 10000)) {
      $('#l-n')?.focus();
      return;
    }
    closeSheet();
    logSet(habit, dateKey, reps);
  },
  // Gym workout sheet.
  exadd({ button, dateKey }) {
    editWorkout(button, dateKey, workout => {
      const name = String(button.dataset.x || $('#x-new')?.value || '').trim().slice(0, 40);
      if (!name) {
        $('#x-new')?.focus();
        return;
      }
      if (workout.some(exercise => normalizeKey(exercise.n) === normalizeKey(name))) {
        toast(`${name} is already on the list`);
        return;
      }
      const history = exerciseLog(name);
      workout.push({ n: history.length ? history[history.length - 1].n : name, s: [] });
      return true;
    });
  },
  exdel({ button, dateKey }) {
    editWorkout(button, dateKey, (workout, index) => {
      const exercise = workout[index];
      if (!exercise) return;
      workout.splice(index, 1);
      return `Removed ${exercise.n}`;
    });
  },
  setadd({ button, dateKey }) {
    editWorkout(button, dateKey, (workout, index) => {
      if (!workout[index]) return;
      const reps = Math.round(parseFloat($('#r-' + index)?.value));
      const kg = Math.max(0, Math.round((parseFloat($('#kg-' + index)?.value) || 0) * 100) / 100);
      if (!(reps >= 1 && reps <= 1000)) {
        $('#r-' + index)?.focus();
        toast('Enter how many reps');
        return;
      }
      workout[index].s = (workout[index].s || []).concat([{ r: reps, kg }]);
      return true;
    });
  },
  setagain({ button, dateKey }) {
    editWorkout(button, dateKey, (workout, index) => {
      if (!workout[index]) return;
      const sets = workout[index].s || [];
      if (!sets.length) return;
      workout[index].s = sets.concat([{ ...sets[sets.length - 1] }]);
      return true;
    });
  },
  setdel({ button, dateKey }) {
    editWorkout(button, dateKey, (workout, index) => {
      if (!workout[index]) return;
      const sets = workout[index].s || [];
      const setIndex = +button.dataset.j;
      if (!sets[setIndex]) return;
      sets.splice(setIndex, 1);
      return 'Removed a set';
    });
  },
  exopen() {
    state.sheet = null;
    renderSheet();
  },
  // Page sheet.
  pgset({ dateKey }) {
    const habit = sheetHabit();
    const pageInput = Math.round(parseFloat($('#l-n').value));
    if (!habit || !(pageInput >= 1)) {
      $('#l-n').focus();
      return;
    }
    const finishedBefore = timesFinished(habit);
    const page = Math.min(pageInput, totalPages(habit));
    const previous = pageBefore(habit, dateKey);
    closeSheet();
    setPage(habit, dateKey, page, page < previous ? (isNearEnd(habit, previous) ? `Started again from page ${page}` : `Moved back to page ${page}`) : `Now on page ${page} · ${formatNumber(pagesReadBetween(habit, previous, page))} read`);
    celebrateIfFinished(habit, finishedBefore);
  },
  pgclear({ dateKey }) {
    const habit = sheetHabit();
    closeSheet();
    if (habit) setPage(habit, dateKey, 0, 'Cleared that day’s page');
  },
  // Amount sheet: add to the day, or set the day's total.
  logadd({ dateKey }) {
    logAmount(dateKey, true);
  },
  logset({ dateKey }) {
    logAmount(dateKey, false);
  },
});

function logAmount(dateKey, adding) {
  const habit = sheetHabit();
  const amount = parseFloat($('#l-n').value);
  if (!habit || !(amount >= 0)) {
    $('#l-n').focus();
    return;
  }
  closeSheet();
  setValue(habit, dateKey, adding ? valueFor(habit, dateKey) + amount : amount, adding ? `Added ${formatNumber(amount)} ${unitForCount(habit.unit, amount)}` : `Set to ${formatNumber(amount)} ${unitForCount(habit.unit, amount)}`);
}
