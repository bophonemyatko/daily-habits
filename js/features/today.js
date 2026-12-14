/* Today tab: week strip, rings card and habit cards. */
import { registerActions } from '../app/actions.js';
import { statusBanner } from '../app/banner.js';
import { render } from '../app/render.js';
import { celebrateIfFinished, setPage, setValue } from '../data/save.js';
import { activeHabits, state } from '../data/state.js';
import { addDays, formatClockTime, formatDate, greeting, parseDateKey, todayKey } from '../domain/dates.js';
import { allowsMakeUp, canSwapForGym, dayProgress, doneMask, goalFor, habitUnit, isDone, isGymDay, isTapToCount, lastSetSize, loggedSets, logsInSets, madeUpMask, progressText, storedValue, valueFor, workoutFor } from '../domain/habits.js';
import { countBits, formatNumber, unitForCount } from '../domain/numbers.js';
import { currentPage, pageBefore, pageReachedOn, pagesReadBetween, pagesReadOn, timesFinished, totalPages } from '../domain/quran.js';
import { sleepStretches } from '../domain/sleep.js';
import { paletteColor } from '../ui/colors.js';
import { escapeHtml } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { miniRings, renderRings, ringItems } from '../ui/rings.js';
import { renderSheet } from './sheets.js';

function habitCard(habit, dateKey) {
  const value = valueFor(habit, dateKey);
  const goal = goalFor(habit, dateKey);
  const done = value >= goal;
  const safeId = escapeHtml(habit.id);
  const gymDay = isGymDay(habit, dateKey);
  const title = gymDay ? 'Gym' : escapeHtml(habit.name);
  let control = '';
  let extra = '';
  let tapToCount = false;
  const numberHtml = `<div class="num">${formatNumber(value)}<small>/${formatNumber(goal)}</small></div>`;
  const gymSwitch = canSwapForGym(habit) ? `<button class="gymsw ${gymDay ? '' : 'ic'}" data-act="gym" title="${gymDay ? 'Back to ' + escapeHtml(habit.name) : 'Gym day'}" data-h="${safeId}" aria-label="${gymDay ? `Switch back to ${escapeHtml(habit.name)} for this day` : 'Switch to a gym workout for this day'}">${gymDay ? escapeHtml(habit.name) : icon('dumbbell')}</button>` : '';
  if (habit.type === 'sleep') {
    const stretches = sleepStretches(habit, dateKey);
    const minutes = Math.round(value * 60);
    control = `<div class="num">${Math.floor(minutes / 60)}<small>h</small>${minutes % 60 ? ` ${minutes % 60}<small>m</small>` : ''}<small style="margin-left:3px">/${formatNumber(goal)}h</small></div>`;
    extra = `<div class="meter"><i style="width:${Math.min(100, value / goal * 100)}%"></i></div><div class="quick">${stretches.map(stretch => `<button class="pset zs" data-act="zlog" data-h="${safeId}">${escapeHtml(formatClockTime(stretch.s))} – ${escapeHtml(formatClockTime(stretch.e))}</button>`).join('')}<button class="qb ghost" data-act="zlog" data-h="${safeId}">${stretches.length ? 'Add more' : 'Log sleep'}</button></div>`;
  } else if (gymDay) {
    const exercises = workoutFor(habit, dateKey);
    control = numberHtml;
    extra = `<div class="meter"><i style="width:${Math.min(100, value / goal * 100)}%"></i></div>${exercises.length ? `<p class="wsum">${exercises.map(exercise => `${escapeHtml(exercise.n)} <b>${(exercise.s || []).length}</b>`).join(' · ')}</p>` : ''}<div class="quick"><button class="qb" data-act="gymlog" data-h="${safeId}">${exercises.length ? 'Log sets' : 'Start workout'}</button>${gymSwitch}</div>`;
  } else if (habit.type === 'check') control = `<button class="chk" data-act="toggle" data-h="${safeId}" aria-pressed="${done}" aria-label="${title} done">${icon('check')}</button>`;
  else if (habit.type === 'page') {
    const page = currentPage(habit, dateKey);
    const total = totalPages(habit);
    const quickAdds = (habit.quick || []).length ? habit.quick : [1];
    control = pageReachedOn(habit, dateKey) ? `<div class="ctr"><button class="pm minus" data-act="pgminus" data-h="${safeId}" aria-label="Go back one page">&minus;</button>${numberHtml}</div>` : numberHtml;
    extra = `<div class="meter"><i style="width:${Math.min(100, page / total * 100)}%"></i></div><div class="mcap"><span>${page ? `<b class="pgn">${formatNumber(page)}<small>/${formatNumber(total)}</small></b>` : 'Starting from page 1'}</span><span>${timesFinished(habit) ? `Finished ${timesFinished(habit)}× · ` : ''}${Math.floor(page / total * 100)}% · ${formatNumber(total - page)} to go</span></div><div class="quick">${quickAdds.map(amount => `<button class="qb" data-act="pg" data-h="${safeId}" data-n="${+amount}" aria-label="Forward ${formatNumber(+amount)} ${unitForCount('pages', +amount)}">+${formatNumber(+amount)}</button>`).join('')}<button class="qb ghost" data-act="log" data-h="${safeId}">Set page</button></div>`;
  } else if ((habit.labels || []).length) {
    const mask = doneMask(habit, dateKey);
    const madeUp = madeUpMask(habit, dateKey);
    const makeUp = allowsMakeUp(habit);
    control = numberHtml;
    extra = `<div class="chips${habit.labels.length <= 6 ? ' row1' : ''}" style="--n:${habit.labels.length}">${habit.labels.map((label, i) => {
      const isOn = mask >> i & 1;
      const isLate = makeUp && (madeUp >> i & 1);
      return `<button class="chip ${isOn ? 'on' : ''} ${isLate ? 'late' : ''}" data-act="chip" data-h="${safeId}" data-i="${i}" aria-pressed="${!!isOn}" aria-label="${escapeHtml(label)}${isOn ? (isLate ? ', made up' : (makeUp ? ', on time' : ', done')) : ''}">${escapeHtml(label)}</button>`;
    }).join('')}</div>${makeUp ? '<div class="chipkey"><span><i></i>Tap once: on time</span><span><i class="o"></i>Twice: made up</span></div>' : ''}`;
  } else if (isTapToCount(habit)) {
    tapToCount = true;
    control = `<div class="ctr">${value > 0 ? `<button class="pm minus" data-act="add" data-h="${safeId}" data-n="-1" aria-label="Remove one ${escapeHtml(unitForCount(habit.unit, 1))}">&minus;</button>` : ''}${numberHtml}</div>`;
    extra = `<div class="pills" style="--n:${Math.max(goal, value)}" aria-hidden="true">${Array.from({ length: Math.max(goal, value) }, (_, i) => `<span class="pill ${i < value ? 'on' : ''}">${icon(habit.icon)}</span>`).join('')}</div>`;
  } else if (logsInSets(habit)) {
    const sets = loggedSets(habit, dateKey);
    const lastSet = lastSetSize(habit, dateKey);
    const loggedWithoutSets = value - sets.reduce((x, y) => x + y, 0);
    control = value > 0 ? `<div class="ctr"><button class="pm minus" data-act="psundo" data-h="${safeId}" aria-label="${sets.length ? `Remove the last set of ${sets[sets.length - 1]}` : 'Clear this day'}">&minus;</button>${numberHtml}</div>` : numberHtml;
    extra = `<div class="meter"><i style="width:${Math.min(100, value / goal * 100)}%"></i></div><div class="quick">${loggedWithoutSets > 0 ? `<span class="pset old" title="Logged without sets">${formatNumber(loggedWithoutSets)}</span>` : ''}${sets.map((reps, j) => `<button class="pset" data-act="psdel" data-h="${safeId}" data-j="${j}" aria-label="Set ${j + 1}: ${reps} ${escapeHtml(unitForCount(habit.unit, reps))}. Tap to remove">${reps}</button>`).join('')}${lastSet ? `<button class="pset again" data-act="psagain" data-h="${safeId}" data-n="${lastSet}" aria-label="Log ${sets.length ? 'another' : 'a'} set of ${lastSet}">${icon('plus')}${lastSet}</button>` : ''}<button class="qb ghost" data-act="log" data-h="${safeId}">Log set</button>${gymSwitch}</div>`;
  } else {
    const quickAdds = (habit.quick || []).length ? habit.quick : [1];
    control = numberHtml;
    extra = `<div class="meter"><i style="width:${Math.min(100, value / goal * 100)}%"></i></div><div class="quick">${quickAdds.map(amount => `<button class="qb" data-act="add" data-h="${safeId}" data-n="${+amount}">+${formatNumber(+amount)}</button>`).join('')}<button class="qb ghost" data-act="log" data-h="${safeId}">Custom</button>${value > 0 ? `<button class="qb ghost" data-act="add" data-h="${safeId}" data-n="${-quickAdds[0]}" aria-label="Remove ${formatNumber(+quickAdds[0])}">&minus;${formatNumber(+quickAdds[0])}</button>` : ''}${gymSwitch}</div>`;
  }
  const overPercent = 0;
  return `<article class="hb ${done ? 'done' : ''} ${tapToCount ? 'tap' : ''} ${overPercent ? 'over' : ''} ${gymDay ? 'gymd' : ''} ${state.poppedCard === habit.id + dateKey ? 'pop' : ''}" data-id="${safeId}" ${tapToCount ? `data-act="add" data-h="${safeId}" data-n="1" role="button" tabindex="0" aria-label="${title}: ${formatNumber(value)} of ${formatNumber(goal)}. Tap to add one ${escapeHtml(unitForCount(habit.unit, 1))}"` : ''} style="--c:${paletteColor(habit.color)};--f:${Math.round(Math.min(1, value / goal) * 100)}%;--fs:${Math.round(Math.min(1, value / goal) * 1000) / 1000};--o:${overPercent}%"><div class="hb-top"><a class="tile" href="#trends/${encodeURIComponent(habit.id)}" data-act="htr" aria-label="${title} trends">${icon(gymDay ? 'dumbbell' : habit.icon)}</a><div class="hb-t"><h3><a class="hn" href="#trends/${encodeURIComponent(habit.id)}" data-act="htr" tabindex="-1"><span style="overflow:hidden;text-overflow:ellipsis">${title}</span>${icon('right')}</a>${done ? icon('seal') : ''}</h3><p>${escapeHtml(progressText(habit, dateKey))}</p></div>${control}</div>${extra}</article>`;
}
export function viewToday() {
  const today = todayKey();
  const dateKey = state.selectedDay;
  const habits = activeHabits();
  const title = dateKey === today ? 'Today' : dateKey === addDays(today, -1) ? 'Yesterday' : formatDate(dateKey, { weekday: 'long' });
  const subtitle = dateKey === today ? `${greeting()} · ${formatDate(dateKey, { weekday: 'long', month: 'long', day: 'numeric' })}` : formatDate(dateKey, { month: 'long', day: 'numeric', year: dateKey.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' });
  const weekEnd = dateKey >= addDays(today, -6) ? today : (addDays(dateKey, 3) > today ? today : addDays(dateKey, 3));
  const weekDays = [-6, -5, -4, -3, -2, -1, 0].map(i => addDays(weekEnd, i));
  const doneCount = habits.filter(habit => isDone(habit, dateKey)).length;
  const percent = Math.round(dayProgress(dateKey) * 100);
  const head = `<div class="top"><div><div class="date">${escapeHtml(subtitle)}</div><h1>${escapeHtml(title)}</h1></div><button class="glassbtn" data-act="new" aria-label="New habit">${icon('plus')}</button></div>`;
  const week = `<div class="week">${weekDays.map(date => `<button class="wd ${date === dateKey ? 'sel' : ''} ${date === today ? 'now' : ''}" data-act="day" data-k="${date}" aria-label="${escapeHtml(formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' }))}" aria-pressed="${date === dateKey}"><small>${escapeHtml(formatDate(date, { weekday: 'narrow' }))}</small>${miniRings(habits, date, 34, 'w' + date)}<b>${parseDateKey(date).getDate()}</b></button>`).join('')}</div>`;
  if (state.mode === 'loading') return head + '<p class="note">Loading your habits…</p>';
  if (!habits.length) return head + `<div class="card empty"><div class="pv">${renderRings([{ f: 0, c: 'var(--blue)', id: 'e' }], 120, 16, 0, 'e')}</div><h3 style="justify-content:center">No habits yet</h3><p>Add something you want to do every day.</p><button class="btn primary inline" data-act="new">New habit</button></div>`;
  const ringCount = Math.min(habits.length, 6);
  const size = 220;
  const strokeWidth = Math.min(26, Math.floor((size / 2 - 14) / ringCount) - 3);
  const hero = `<section class="hero" aria-label="Progress rings"><div class="hero-h"><span>${dateKey === today ? 'Today’s rings' : 'Rings'}</span><b>${percent}<small>%</small></b></div><div class="hero-b">${renderRings(ringItems(habits.slice(0, 6), dateKey), size, strokeWidth, 3, 'h' + dateKey, .2)}<ul class="legend">${habits.map(habit => `<li style="--c:${paletteColor(habit.color)}"><span class="ln">${isGymDay(habit, dateKey) ? 'Gym' : escapeHtml(habit.name)}</span><span class="lv">${habit.type === 'check' ? (isDone(habit, dateKey) ? 'Done' : 'Not yet') : (goalFor(habit, dateKey) > 1 ? `${formatNumber(valueFor(habit, dateKey))}<small>/${formatNumber(goalFor(habit, dateKey))} ${escapeHtml(habitUnit(habit, dateKey))}</small>` : `${formatNumber(valueFor(habit, dateKey))}<small> ${escapeHtml(unitForCount(habitUnit(habit, dateKey), valueFor(habit, dateKey)))}</small>`)}</span></li>`).join('')}</ul></div><div class="hero-f"><span><b>${doneCount} of ${habits.length}</b> ${doneCount === habits.length ? 'done · every ring closed' : 'habits done'}</span>${dateKey !== today ? '<button class="link" data-act="today">Back to today</button>' : ''}</div></section>`;
  return `<div class="tgrid"><div class="side">${head}${statusBanner()}${week}${hero}</div><div><h2 class="sec">Habits</h2><div class="list">${habits.map(habit => habitCard(habit, dateKey)).join('')}</div></div></div>`;
}

/* ---------- Tap actions on the Today tab ---------- */

/** Add one set of `reps` to a habit logged in sets, like push-ups. */
export function logSet(habit, dateKey, reps) {
  const sets = loggedSets(habit, dateKey).concat([reps]);
  setValue(habit, dateKey, storedValue(habit, dateKey) + reps, `Set ${sets.length}: ${reps} ${unitForCount(habit.unit, reps)}`, { s: sets });
}

/** Open a bottom sheet for one habit. */
function openSheet(kind, habit) {
  state.sheet = kind;
  state.logHabitId = habit.id;
  renderSheet();
}

registerActions({
  toggle({ habit, dateKey }) {
    if (habit) setValue(habit, dateKey, isDone(habit, dateKey) ? 0 : 1);
  },
  add({ button, habit, dateKey }) {
    if (!habit) return;
    const amount = +button.dataset.n;
    setValue(habit, dateKey, valueFor(habit, dateKey) + amount, Math.abs(amount) > 1 ? `${amount > 0 ? 'Added' : 'Removed'} ${formatNumber(Math.abs(amount))} ${unitForCount(habit.unit, Math.abs(amount))}` : null);
  },
  pill({ button, habit, dateKey }) {
    if (!habit) return;
    const index = +button.dataset.i;
    const current = valueFor(habit, dateKey);
    setValue(habit, dateKey, index + 1 === current ? index : index + 1);
  },
  // Named prayers: tap once for on time, again for made up (if allowed), again to clear.
  chip({ button, habit, dateKey }) {
    if (!habit) return;
    const bit = 1 << +button.dataset.i;
    let mask = doneMask(habit, dateKey);
    let madeUp = madeUpMask(habit, dateKey);
    if (!(mask & bit)) mask |= bit;
    else if (allowsMakeUp(habit) && !(madeUp & bit)) madeUp |= bit;
    else {
      mask &= ~bit;
      madeUp &= ~bit;
    }
    setValue(habit, dateKey, countBits(mask), null, { b: mask, q: madeUp });
  },
  log({ habit }) {
    if (habit) openSheet('log', habit);
  },
  gym({ habit, dateKey }) {
    if (!habit) return;
    const gymOn = !isGymDay(habit, dateKey);
    setValue(habit, dateKey, null, gymOn ? 'Switched to gym for this day' : `Back to ${habit.name} for this day`, { g: gymOn ? 1 : 0 });
    if (gymOn && !workoutFor(habit, dateKey).length) openSheet('gym', habit);
  },
  gymlog({ habit }) {
    if (habit) openSheet('gym', habit);
  },
  zlog({ habit }) {
    if (habit) openSheet('sleep', habit);
  },
  psagain({ button, habit, dateKey }) {
    if (!habit) return;
    const reps = +button.dataset.n;
    if (!(reps >= 1 && reps <= 10000)) return;
    logSet(habit, dateKey, reps);
  },
  psundo({ habit, dateKey }) {
    if (!habit) return;
    const sets = loggedSets(habit, dateKey);
    if (sets.length) {
      const reps = sets.pop();
      setValue(habit, dateKey, Math.max(0, storedValue(habit, dateKey) - reps), `Removed a set of ${reps}`, { s: sets });
    } else if (storedValue(habit, dateKey) > 0) setValue(habit, dateKey, 0, `Cleared ${formatNumber(storedValue(habit, dateKey))} ${unitForCount(habit.unit, storedValue(habit, dateKey))}`);
  },
  psdel({ button, habit, dateKey }) {
    if (!habit) return;
    const sets = loggedSets(habit, dateKey);
    const setIndex = +button.dataset.j;
    const reps = sets[setIndex];
    if (!reps) return;
    sets.splice(setIndex, 1);
    setValue(habit, dateKey, storedValue(habit, dateKey) - reps, `Removed a set of ${reps}`, { s: sets });
  },
  // Page habits: move forward, wrapping to page 1 after the last page.
  pg({ button, habit, dateKey }) {
    if (!habit) return;
    const finishedBefore = timesFinished(habit);
    const total = totalPages(habit);
    let page = currentPage(habit, dateKey) + +button.dataset.n;
    if (page > total) page -= total;
    const previous = pageBefore(habit, dateKey);
    setPage(habit, dateKey, page, page < previous ? `Finished! Started again at page ${page}` : `Now on page ${page} · ${formatNumber(pagesReadBetween(habit, previous, page))} read`);
    celebrateIfFinished(habit, finishedBefore);
  },
  pgminus({ habit, dateKey }) {
    if (!habit) return;
    const page = pageReachedOn(habit, dateKey);
    if (!page) return;
    if (pagesReadOn(habit, dateKey) <= 1) setPage(habit, dateKey, 0, 'Removed that page');
    else {
      let newPage = page - 1;
      if (newPage < 1) newPage = totalPages(habit);
      setPage(habit, dateKey, newPage, `Back to page ${newPage}`);
    }
  },
  day({ button }) {
    state.selectedDay = button.dataset.k;
    render();
  },
  today() {
    state.selectedDay = todayKey();
    render();
  },
});
