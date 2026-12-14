/* Trends tab: summary, year calendar, habit detail, sets, sleep, gym and exercise views. */
import { registerActions } from '../app/actions.js';
import { statusBanner } from '../app/banner.js';
import { render } from '../app/render.js';
import { activeHabits, allDateKeys, state } from '../data/state.js';
import { addDays, formatClockTime, formatDate, formatHoursMinutes, parseDateKey, todayKey } from '../domain/dates.js';
import { exerciseLog, exerciseNames, groupSets, summarizeSets } from '../domain/gym.js';
import { allowsMakeUp, canSwapForGym, cappedFraction, dayProgress, goalFor, habitUnit, isDone, isGymDay, isTrackedOn, loggedSets, logsInSets, progressFraction, storedValue, valueFor } from '../domain/habits.js';
import { formatNumber, unitForCount } from '../domain/numbers.js';
import { currentPage, finishDates, timesFinished, totalPages } from '../domain/quran.js';
import { sleepStretches } from '../domain/sleep.js';
import { habitStats } from '../domain/streaks.js';
import { fillClass, lineChart30Days, progressLineChart } from '../ui/charts.js';
import { paletteColor } from '../ui/colors.js';
import { escapeHtml } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { miniRings } from '../ui/rings.js';

export function viewTrends() {
  if (state.detail && state.detail.startsWith('x:')) return viewExercise(state.detail.slice(2));
  if (state.detail && state.habits[state.detail]) return viewHabitDetail(state.habits[state.detail]);
  const today = todayKey();
  const habits = activeHabits();
  const head = `<div class="top"><div><div class="date">Streaks and history</div><h1>Trends</h1></div></div>${statusBanner()}`;
  if (!habits.length) return head + '<div class="card empty"><h3 style="justify-content:center">Nothing to show yet</h3><p>Add a habit and log it for a few days.</p></div>';
  const week = [...Array(7)].map((_, i) => addDays(today, i - 6));
  const isPerfectDay = date => habits.some(habit => isTrackedOn(habit, date)) && habits.every(habit => !isTrackedOn(habit, date) || isDone(habit, date));
  const perfectDays = week.filter(isPerfectDay).length;
  let perfectStreak = 0;
  let dateKey = isPerfectDay(today) ? today : addDays(today, -1);
  while (isPerfectDay(dateKey) && perfectStreak < 800) {
    perfectStreak++;
    dateKey = addDays(dateKey, -1);
  }
  const last30 = [...Array(30)].map((_, i) => addDays(today, i - 29)).filter(date => habits.some(habit => isTrackedOn(habit, date)));
  state.sparkPoints = last30.map(date => ({ d: date, v: dayProgress(date) }));
  const average = last30.length ? Math.round(last30.reduce((sum, date) => sum + dayProgress(date), 0) / last30.length * 100) : 0;
  const finding = last30.length > 2 ? `You’re meeting <em>${average}%</em> of your daily goals over the last ${last30.length} days.` : `Your history starts ${last30.length > 1 ? 'this week' : 'today'}. Close your rings and this chart fills in.`;
  const summary = `<section class="card" style="--c:var(--gold)"><p class="find">${finding}</p><div class="spark" id="spark" role="img" aria-label="Daily completion over the last ${last30.length} days"></div>
<div class="wkr">${week.map(date => `<div>${miniRings(habits, date, 40, 't' + date)}<span style="${date === today ? 'color:var(--red)' : ''}">${escapeHtml(formatDate(date, { weekday: 'narrow' }))}</span></div>`).join('')}</div>
<div class="stats k3" style="--k:3;margin-bottom:0"><div class="stat"><b>${perfectDays}<small>/7</small></b><span>Perfect days</span></div><div class="stat"><b>${perfectStreak}</b><span>All-habit streak</span></div><div class="stat"><b>${average}<small>%</small></b><span>Average</span></div></div></section>`;
  const cards = habits.map(habit => `<a class="card tc" href="#trends/${encodeURIComponent(habit.id)}" style="--c:${paletteColor(habit.color)}" aria-label="${escapeHtml(habit.name)}: open full analytics">${trendHeader(habit, habitStats(habit), true)}${sixMonthHeatmap(habit, false)}</a>`).join('');
  return head + summary + yearCalendar(habits) + `<h2 class="sec">Habits</h2><p class="hint" style="margin:-6px 2px 10px">Tap a habit to see its full analytics.</p><div class="tcards">${cards}</div>`;
}
function yearCalendar(habits) {
  const today = todayKey();
  const weekday = (parseDateKey(today).getDay() + 6) % 7;
  const firstDay = addDays(today, -(7 * 52 + weekday));
  const legendSteps = [0, 25, 50, 75, 100];
  let perfectDays = 0;
  let daysWithAny = 0;
  let run = 0;
  let bestRun = 0;
  const months = [...Array(53)].map((_, week) => {
    const weekStart = addDays(firstDay, week * 7);
    const previousWeek = addDays(weekStart, -7);
    return `<span>${week === 0 || parseDateKey(weekStart).getMonth() !== parseDateKey(previousWeek).getMonth() ? escapeHtml(formatDate(weekStart, { month: 'short' })) : ''}</span>`;
  }).join('');
  const cells = [...Array(53 * 7)].map((_, i) => {
    const date = addDays(firstDay, i);
    if (date > today) return '<button class="fut" tabindex="-1" aria-hidden="true"></button>';
    const tracked = habits.filter(habit => isTrackedOn(habit, date));
    const doneCount = tracked.filter(habit => isDone(habit, date)).length;
    const allDone = tracked.length > 0 && doneCount === tracked.length;
    const fill = tracked.length ? tracked.reduce((sum, habit) => sum + cappedFraction(habit, date), 0) / tracked.length : 0;
    if (doneCount) daysWithAny++;
    if (allDone) {
      perfectDays++;
      run++;
      if (run > bestRun) bestRun = run;
    } else if (date !== today) run = 0;
    return `<button data-act="goto" data-k="${date}" class="${fillClass(fill, date === today)}" style="${fill > 0 ? `--f:${Math.round(fill * 100)}%` : ''}" title="${escapeHtml(formatDate(date, { weekday: 'short', month: 'short', day: 'numeric' }))}: ${tracked.length ? `${doneCount} of ${tracked.length} done` : 'not tracking yet'}" aria-label="${escapeHtml(formatDate(date, { month: 'long', day: 'numeric' }))}: ${doneCount} of ${tracked.length} habits done"></button>`;
  }).join('');
  return `<section class="card" style="--c:var(--gold);margin-top:14px"><div class="th"><div><h3>Past year</h3><p>All habits combined · each day fills like water · tap to edit</p></div></div>
<div class="yscroll"><div class="ymo">${months}</div><div class="ygrid">${cells}</div></div>
<div class="ylg">Less${legendSteps.map(x => `<i class="${fillClass(x / 100, false)}" style="--f:${x}%"></i>`).join('')}All done</div>
<div class="stats k3" style="--k:3;margin-bottom:0"><div class="stat"><b>${perfectDays}</b><span>Perfect days</span></div><div class="stat"><b>${daysWithAny}</b><span>Days with a habit</span></div><div class="stat"><b>${bestRun}<small> ${bestRun === 1 ? 'day' : 'days'}</small></b><span>Best all-done run</span></div></div></section>`;
}
function trendHeader(habit, stats, withChevron) {
  const goal = goalFor(habit);
  return `<div class="th"><span class="tile">${icon(habit.icon)}</span><div><h3>${escapeHtml(habit.name)}</h3><p>${habit.type === 'check' ? 'Daily check-off' : `${formatNumber(goal)} ${escapeHtml(unitForCount(habit.unit, goal))} a day`}</p></div><span class="streak" title="Current streak">${icon('flame')}${stats.cur}</span>${withChevron ? icon('right', 'chev') : ''}</div>`;
}
function sixMonthHeatmap(habit, interactive) {
  const today = todayKey();
  const goal = goalFor(habit);
  const weekday = (parseDateKey(today).getDay() + 6) % 7;
  const firstDay = addDays(today, -(7 * 25 + weekday));
  const months = [...Array(26)].map((_, week) => {
    const weekStart = addDays(firstDay, week * 7);
    const previousWeek = addDays(weekStart, -7);
    return `<span>${week === 0 || parseDateKey(weekStart).getMonth() !== parseDateKey(previousWeek).getMonth() ? escapeHtml(formatDate(weekStart, { month: 'short' })) : ''}</span>`;
  }).join('');
  const cells = [...Array(26 * 7)].map((_, i) => {
    const date = addDays(firstDay, i);
    if (date > today) return interactive ? '<button class="fut" tabindex="-1" aria-hidden="true"></button>' : '<i class="fut"></i>';
    const value = valueFor(habit, date);
    const fill = cappedFraction(habit, date);
    const gymDay = isGymDay(habit, date);
    const className = fillClass(fill, date === today) + (gymDay ? ' gd' : '');
    const fillStyle = value > 0 ? `--f:${Math.round(fill * 100)}%` : '';
    if (!interactive) return `<i class="${className}" style="${fillStyle}"></i>`;
    return `<button data-act="goto" data-k="${date}" class="${className}" style="${fillStyle}" title="${escapeHtml(formatDate(date, { weekday: 'short', month: 'short', day: 'numeric' }))}: ${habit.type === 'check' ? (value ? 'done' : 'not done') : escapeHtml(formatNumber(value) + ' ' + habitUnit(habit, date))}" aria-label="${escapeHtml(formatDate(date, { month: 'long', day: 'numeric' }))}"></button>`;
  }).join('');
  return `<p class="lbl">Last 6 months${interactive ? ' · tap a day to edit it' : ''}</p><div class="months">${months}</div><div class="heat"${interactive ? '' : ' aria-hidden="true"'}>${cells}</div>`;
}
function viewHabitDetail(habit) {
  const today = todayKey();
  const stats = habitStats(habit);
  const goal = goalFor(habit);
  const unit = habit.type === 'check' ? 'days' : (habit.unit || '');
  const showMadeUp = allowsMakeUp(habit);
  const isPages = habit.type === 'page';
  const last30 = [...Array(30)].map((_, i) => addDays(today, i - 29));
  const values = last30.map(date => isGymDay(habit, date) ? progressFraction(habit, date) * goal : valueFor(habit, date));
  const scaleMax = Math.max(goal, ...values) || 1;
  const chart = lineChart30Days(habit, last30, values, showMadeUp);
  const statTile = (value, label) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`;
  const statTiles = [
    statTile(`${stats.cur}<small> ${stats.cur === 1 ? 'day' : 'days'}</small>`, 'Current streak'),
    statTile(`${stats.best}<small> ${stats.best === 1 ? 'day' : 'days'}</small>`, 'Best streak'),
    statTile(stats.rate == null ? '–' : stats.rate + '<small>%</small>', 'Goal met, 30 days'),
    showMadeUp ? statTile(stats.otp == null ? '–' : stats.otp + '<small>%</small>', `On time, 30 days${stats.lt ? ` · ${stats.lt} made up` : ''}`) : statTile(formatNumber(stats.tot), 'Total ' + escapeHtml(unit))
  ];
  if (isPages) {
    const page = currentPage(habit, today);
    const total = totalPages(habit);
    const finishedCount = timesFinished(habit);
    statTiles.push(statTile(`${formatNumber(page)}<small>/${formatNumber(total)}</small>`, `Current page · ${Math.floor(page / total * 100)}%`), statTile(`${finishedCount}<small> ${finishedCount === 1 ? 'time' : 'times'}</small>`, 'Finished whole'));
  }
  return `<div class="narrow"><div class="top"><div><a class="back" href="#trends">${icon('left')}Trends</a><h1>${escapeHtml(habit.name)}</h1></div></div>${statusBanner()}
<section class="card" style="--c:${paletteColor(habit.color)}">${trendHeader(habit, stats, false)}<div class="stats ${statTiles.length > 4 ? 'k6' : ''}">${statTiles.join('')}</div>
<p class="lbl lbr"><span>${(days => days > 1 ? `Last ${days} days` : 'Today')(last30.filter(date => isTrackedOn(habit, date)).length)}${canSwapForGym(habit) ? ' · gym days count sets done' : ''}</span><span class="rd" aria-live="polite"></span></p>${chart}${isPages && finishDates(habit).length ? `<p class="lbl" style="margin-top:14px">Finished on ${finishDates(habit).map(date => escapeHtml(formatDate(date, { month: 'short', day: 'numeric', year: 'numeric' }))).join(' · ')}</p>` : ''}${sixMonthHeatmap(habit, true)}</section>${sleepSection(habit)}${setsProgressSection(habit)}${gymSection(habit)}</div>`;
}
function setsProgressSection(habit) {
  if (!logsInSets(habit)) return '';
  const today = todayKey();
  const days = allDateKeys().filter(date => date <= today && !isGymDay(habit, date) && isTrackedOn(habit, date)).map(date => {
    const sets = loggedSets(habit, date);
    return { d: date, s: sets, best: sets.length ? Math.max(...sets) : 0, total: storedValue(habit, date) };
  }).filter(entry => entry.total > 0);
  const bestDays = days.filter((entry, i, all) => entry.s.length && (entry.d !== today || isDone(habit, today) || entry.best >= Math.max(0, ...all.slice(0, i).filter(earlier => earlier.s.length).slice(-1).map(earlier => earlier.best))));
  if (!days.length) return `<h2 class="sec">Progress</h2><p class="hint">Log each set with Log set on the ${escapeHtml(habit.name)} card. Your best set and daily total show up here.</p>`;
  const mode = state.setsChartMode === 'total' || !bestDays.length ? 'total' : 'best';
  const series = (mode === 'best' ? bestDays : days).map(entry => ({ ...entry }));
  let runningMax = null;
  series.forEach(entry => {
    const value = entry[mode];
    entry.pr = runningMax != null && value > runningMax;
    if (runningMax == null || value > runningMax) runningMax = value;
  });
  const recent = series.slice(-30);
  const values = recent.map(entry => entry[mode]);
  const statTile = (value, label) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`;
  const stats = (bestDays.length ? statTile(`${Math.max(...bestDays.map(entry => entry.best))}<small> reps</small>`, 'Best set') : statTile('–', 'Best set')) + statTile(bestDays.length, bestDays.length === 1 ? 'Day with sets' : 'Days with sets') + statTile(bestDays.reduce((a, entry) => a + entry.s.length, 0), 'Total sets');
  const modeToggle = `<div class="seg" role="group" aria-label="Chart">${[['best', 'Best set'], ['total', 'Daily total']].map(([value, label]) => `<button data-act="pm" data-v="${value}" class="${mode === value ? 'on' : ''}" aria-pressed="${mode === value}">${label}</button>`).join('')}</div>`;
  const rows = bestDays.slice(-7).reverse().map(entry => `<div class="xrow"><div><b>${escapeHtml(formatDate(entry.d, { weekday: 'short', month: 'short', day: 'numeric' }))}${series.find(point => point.d === entry.d && point.pr) && mode === 'best' ? '<span class="pbt">New best</span>' : ''}</b><small>${entry.s.join(' · ')}</small></div><span>best ${entry.best} · ${formatNumber(entry.total)} total</span></div>`).join('');
  return `<h2 class="sec">Progress</h2><section class="card" style="--c:var(--gold)"><div class="stats k3" style="--k:3">${stats}</div><p class="lbl">${mode === 'best' ? 'Most reps in one set each day' : 'Total for the day'} · lighter dots are new bests${mode === 'best' && !bestDays.length ? ' · log sets to see this' : ''}</p>${progressLineChart(recent, values, '', mode === 'best' ? 'Best set' : 'Daily total', mode === 'total' ? goalFor(habit) : null)}${modeToggle}</section>${rows ? `<div class="card xlist" style="margin-top:12px">${rows}</div>` : ''}`;
}
function sleepSection(habit) {
  if (habit.type !== 'sleep') return '';
  const today = todayKey();
  const rangeDays = state.sleepRangeDays === 30 ? 30 : 14;
  const dates = [...Array(rangeDays)].map((_, i) => addDays(today, i - rangeDays + 1));
  const nights = dates.map(date => ({ d: date, z: sleepStretches(habit, date) }));
  const logged = nights.filter(night => night.z.length);
  const goal = goalFor(habit);
  if (!logged.length) return `<h2 class="sec">Sleep times</h2><p class="hint">Log your sleep on the Today page. Each night shows here as a bar from when you fell asleep to when you woke up.</p>`;
  let low = Math.min(...logged.flatMap(night => night.z.map(yAt => yAt.s)));
  let high = Math.max(...logged.flatMap(night => night.z.map(yAt => yAt.e)));
  low = Math.floor(low / 120) * 120;
  high = Math.ceil(high / 120) * 120;
  if (high - low < 600) {
    const middle = (high + low) / 2;
    low = Math.floor((middle - 300) / 120) * 120;
    high = low + 720;
  }
  const width = 320;
  const height = 250;
  const left = 40;
  const top = 22;
  const bottom = height - 18;
  const columnWidth = (width - left - 2) / rangeDays;
  const barWidth = Math.max(5, columnWidth * .56);
  const yAt = minutes => top + (minutes - low) / (high - low) * (bottom - top);
  const step = high - low > 900 ? 240 : 120;
  let out = '';
  for (let minutes = low; minutes <= high; minutes += step)out += `<line x1="${left}" x2="${width}" y1="${yAt(minutes).toFixed(1)}" y2="${yAt(minutes).toFixed(1)}" style="stroke:var(--sep)"/><text x="${left - 6}" y="${(yAt(minutes) + 4).toFixed(1)}" text-anchor="end">${escapeHtml(formatClockTime(minutes, { hour: 'numeric' }))}</text>`;
  nights.forEach((night, i) => {
    const centerX = left + columnWidth * i + columnWidth / 2;
    const hours = night.z.reduce((total, stretch) => total + stretch.e - stretch.s, 0) / 60;
    night.z.forEach(stretch => {
      out += `<rect x="${(centerX - barWidth / 2).toFixed(1)}" y="${yAt(stretch.s).toFixed(1)}" width="${barWidth.toFixed(1)}" height="${Math.max(2, yAt(stretch.e) - yAt(stretch.s)).toFixed(1)}" rx="${(barWidth / 2).toFixed(1)}" style="fill:var(--c)"><title>${escapeHtml(formatDate(night.d, { weekday: 'short', month: 'short', day: 'numeric' }))}: ${escapeHtml(formatClockTime(stretch.s))} – ${escapeHtml(formatClockTime(stretch.e))}</title></rect>`;
    });
    if (night.z.length && (rangeDays <= 14 || i % 2 === rangeDays % 2)) out += `<text class="${hours >= goal ? 'v' : ''}" x="${centerX.toFixed(1)}" y="12" text-anchor="middle">${formatNumber(Math.round(hours * 10) / 10)}</text>`;
    if (rangeDays <= 14 || i % 3 === 2) out += `<text x="${centerX.toFixed(1)}" y="${height - 3}" text-anchor="middle" style="${night.d === today ? 'fill:var(--red)' : ''}">${escapeHtml(rangeDays <= 14 ? formatDate(night.d, { weekday: 'narrow' }) : String(parseDateKey(night.d).getDate()))}</text>`;
  });
  const average = total => total.reduce((sum, hours) => sum + hours, 0) / total.length;
  const averageHours = average(logged.map(night => night.z.reduce((total, stretch) => total + stretch.e - stretch.s, 0) / 60));
  const averageBedtime = average(logged.map(night => night.z[0].s));
  const averageWake = average(logged.map(night => night.z[night.z.length - 1].e));
  const timeHtml = minutes => {
    const text = formatClockTime(minutes);
    const i = text.search(/\s?[AaPp]\.?[Mm]\.?$/);
    return i > 0 ? `${escapeHtml(text.slice(0, i))}<small>${escapeHtml(text.slice(i))}</small>` : escapeHtml(text);
  };
  const statTile = (value, label) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`;
  return `<h2 class="sec">Sleep times</h2><section class="card" style="--c:${paletteColor(habit.color)}"><div class="stats k3" style="--k:3">${statTile(escapeHtml(formatHoursMinutes(averageHours)), 'Average sleep') + statTile(timeHtml(averageBedtime), 'Average bedtime') + statTile(timeHtml(averageWake), 'Average wake-up')}</div>
<p class="lbl">Bars run from falling asleep (top) to waking up · numbers are hours slept${logged.some(night => night.z.length > 1) ? ' · split bars mean you woke up in the night' : ''}</p>
<svg class="xch zch" viewBox="0 0 ${width} ${height}" role="img" aria-label="Sleep over the last ${rangeDays} days, average ${escapeHtml(formatHoursMinutes(averageHours))}, bedtime about ${escapeHtml(formatClockTime(averageBedtime))}, wake-up about ${escapeHtml(formatClockTime(averageWake))}">${out}</svg>
<div class="seg" role="group" aria-label="Range">${[[14, '2 weeks'], [30, '30 days']].map(([days, label]) => `<button data-act="zn" data-v="${days}" class="${rangeDays === days ? 'on' : ''}" aria-pressed="${rangeDays === days}">${label}</button>`).join('')}</div></section>`;
}
function gymSection(habit) {
  if (!canSwapForGym(habit)) return '';
  const names = exerciseNames(false);
  return `<h2 class="sec">Gym</h2>${names.length ? `<div class="card xlist">${names.map(name => {
    const log = exerciseLog(name);
    const last = log[log.length - 1];
    return `<a class="xrow" href="#trends/${encodeURIComponent('x:' + name)}"><div><b>${escapeHtml(name)}</b><small>Last ${escapeHtml(formatDate(last.d, { month: 'short', day: 'numeric' }))} · ${escapeHtml(summarizeSets(last.s))}</small></div>${icon('right', 'chev')}</a>`;
  }).join('')}</div>` : `<p class="hint">Tap Gym on the ${escapeHtml(habit.name)} card to log a workout instead on any day. Exercises you log show up here.</p>`}`;
}
function viewExercise(name) {
  const log = exerciseLog(name);
  const gymHabit = activeHabits().find(canSwapForGym);
  const title = log.length ? log[log.length - 1].n : name;
  const back = gymHabit ? `<a class="back" href="#trends/${encodeURIComponent(gymHabit.id)}">${icon('left')}${escapeHtml(gymHabit.name)}</a>` : `<a class="back" href="#trends">${icon('left')}Trends</a>`;
  const top = `<div class="narrow"><div class="top"><div>${back}<h1>${escapeHtml(title)}</h1></div></div>${statusBanner()}`;
  if (!log.length) return top + '<div class="card empty"><p>No sets logged for this exercise yet.</p></div></div>';
  const weighted = log.some(session => session.s.some(set => +set.kg > 0));
  const modes = weighted ? [['kg', 'Top weight'], ['vol', 'Volume'], ['reps', 'Reps']] : [['best', 'Best set'], ['reps', 'Total reps']];
  const mode = modes.some(mode => mode[0] === state.exerciseChartMode) ? state.exerciseChartMode : modes[0][0];
  const sessions = log.map(session => ({
    d: session.d,
    s: session.s,
    kg: Math.max(...session.s.map(set => +set.kg || 0)),
    vol: session.s.reduce((sum, set) => sum + (+set.kg || 0) * set.r, 0),
    reps: session.s.reduce((sum, set) => sum + set.r, 0),
    best: Math.max(...session.s.map(set => set.r))
  }));
  let runningMax = null;
  sessions.forEach(session => {
    const value = weighted ? session.kg : session.best;
    session.pr = runningMax != null && value > runningMax;
    if (runningMax == null || value > runningMax) runningMax = value;
  });
  const statTile = (value, label) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`;
  const totalSets = sessions.reduce((sum, session) => sum + session.s.length, 0);
  const stats = (weighted ? statTile(`${formatNumber(Math.max(...sessions.map(session => session.kg)))}<small> kg</small>`, 'Heaviest set') : statTile(`${Math.max(...sessions.map(session => session.best))}<small> reps</small>`, 'Best set')) + statTile(sessions.length, sessions.length === 1 ? 'Session' : 'Sessions') + statTile(totalSets, 'Total sets');
  const recent = sessions.slice(-24);
  const values = recent.map(session => session[mode]);
  const unit = mode === 'kg' || mode === 'vol' ? ' kg' : '';
  const label = modes.find(entry => entry[0] === mode)[1];
  const chart = progressLineChart(recent, values, unit, label);
  const modeToggle = `<div class="seg" role="group" aria-label="Chart">${modes.map(([value, label]) => `<button data-act="xm" data-v="${value}" class="${mode === value ? 'on' : ''}" aria-pressed="${mode === value}">${label}</button>`).join('')}</div>`;
  const rows = sessions.slice(-15).reverse().map(session => `<div class="xrow"><div><b>${escapeHtml(formatDate(session.d, { weekday: 'short', month: 'short', day: 'numeric' }))}${session.pr ? '<span class="pbt">New best</span>' : ''}</b><small>${escapeHtml(groupSets(session.s))}</small></div><span>${session.s.length} ${session.s.length === 1 ? 'set' : 'sets'}${weighted ? ` · ${formatNumber(session.vol)} kg` : ` · ${session.reps} reps`}</span></div>`).join('');
  return top + `<section class="card" style="--c:var(--gold)"><div class="stats k3" style="--k:3">${stats}</div><p class="lbl">${escapeHtml(label)}${weighted && mode === 'vol' ? ' · weight × reps, all sets' : ''} · lighter dots are new bests</p>${chart}${modeToggle}</section><h2 class="sec">Sessions</h2><div class="card xlist">${rows}</div></div>`;
}

/* ---------- Tap actions on the Trends tab ---------- */

registerActions({
  // Chart switches: sets per day or total, sleep range, exercise weight or volume.
  pm({ button }) {
    state.setsChartMode = button.dataset.v;
    render();
  },
  zn({ button }) {
    state.sleepRangeDays = +button.dataset.v;
    render();
  },
  xm({ button }) {
    state.exerciseChartMode = button.dataset.v;
    render();
  },
  // A day in the year calendar: open it on the Today tab.
  goto({ button }) {
    state.selectedDay = button.dataset.k;
    location.hash = 'today';
    if (state.tab === 'today') render();
  },
});
