/* Mac app: backups to the Habit Track folder, install prompt and dock icon. */
import { render } from '../app/render.js';
import { subscribeOutings } from './load.js';
import { DAY_FIELDS, allDateKeys, dayData, state } from './state.js';
import { addDays, formatClockTime, parseDateKey, timeAgo, todayKey } from '../domain/dates.js';
import { setLabel } from '../domain/gym.js';
import { doneMask, goalFor, habitUnit, isDone, isGymDay, loggedSets, madeUpMask, valueFor, workoutFor } from '../domain/habits.js';
import { outingsCsv } from '../domain/outings.js';
import { clearPageLogCache, pageReachedOn } from '../domain/quran.js';
import { sleepStretches } from '../domain/sleep.js';
import { escapeHtml } from '../ui/dom.js';
import { toast } from '../ui/toast.js';

export let desktop = null;
let backupTimer = null;
export const BACKUP_DIR = '~/Documents/Claude/Habit Track/backups';
function backupData() {
  const days = {};
  allDateKeys().forEach(dateKey => {
    const day = dayData(dateKey);
    const fields = {};
    DAY_FIELDS.forEach(field => {
      if (Object.keys(day[field]).length) fields[field] = day[field];
    });
    if (Object.keys(fields).length) days[dateKey] = fields;
  });
  return {
    app: 'Daily Habits',
    format: 1,
    exportedAt: new Date().toISOString(),
    habits: Object.values(state.habits).map(habit => ({ ...habit })),
    days,
    outings: Object.values(state.outings).map(outing => ({ ...outing }))
  };
}
function habitsCsv() {
  const quote = value => {
    value = String(value ?? '');
    return /[",\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value;
  };
  const rows = [['date', 'habit', 'amount', 'unit', 'goal', 'goal met', 'details']];
  const habits = Object.values(state.habits).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  allDateKeys().forEach(dateKey => habits.forEach(habit => {
    const amount = valueFor(habit, dateKey);
    let details = '';
    if (isGymDay(habit, dateKey)) details = 'gym: ' + workoutFor(habit, dateKey).map(exercise => `${exercise.n} ${(exercise.s || []).map(setLabel).join(' / ')}`).join('; ');
    else if ((habit.labels || []).length) {
      const mask = doneMask(habit, dateKey);
      const madeUp = madeUpMask(habit, dateKey);
      details = habit.labels.map((label, i) => mask >> i & 1 ? label + (madeUp >> i & 1 ? ' (made up)' : '') : null).filter(Boolean).join('; ');
    } else if (habit.type === 'page' && pageReachedOn(habit, dateKey)) details = 'page ' + pageReachedOn(habit, dateKey);
    else if (loggedSets(habit, dateKey).length) details = 'sets ' + loggedSets(habit, dateKey).join(' / ');
    else if (habit.type === 'sleep' && sleepStretches(habit, dateKey).length) details = sleepStretches(habit, dateKey).map(stretch => `${formatClockTime(stretch.s)} to ${formatClockTime(stretch.e)}`).join('; ');
    if (amount > 0 || details) rows.push([
      dateKey,
      habit.name,
      amount,
      habit.type === 'check' ? '' : habitUnit(habit, dateKey),
      goalFor(habit, dateKey),
      isDone(habit, dateKey) ? 'yes' : 'no',
      details
    ]);
  }));
  return rows.map(row => row.map(quote).join(',')).join('\n') + '\n';
}
export async function backup(manual) {
  if (!desktop?.fs) return;
  if (state.mode !== 'live' || state.loadError || !state.daysLoaded || !Object.keys(state.habits).length) {
    if (manual) toast(state.mode === 'demo' ? 'This window isn’t signed in to Claude, so there’s nothing to back up.' : state.loadError ? 'Couldn’t load your saved data. Reopen the app and try again.' : 'Your data is still loading. Try again in a moment.');
    return;
  }
  const previousStatus = state.backupStatus;
  try {
    state.backupStatus = await desktop.permissions.state('full-access');
    if (state.backupStatus !== 'granted') {
      if (!manual) {
        if (previousStatus !== state.backupStatus) render();
        return;
      }
      state.backupBusy = true;
      state.backupError = null;
      render();
      const result = await Promise.race([desktop.permissions.request(['full-access']).then(answers => answers['full-access']), new Promise(resolve => setTimeout(() => resolve('timeout'), 20000))]).finally(() => {
        state.backupBusy = false;
      });
      state.backupStatus = result === 'timeout' ? await desktop.permissions.state('full-access').catch(() => 'prompt') : result;
      if (state.backupStatus !== 'granted') {
        state.backupError = result === 'timeout' ? 'No answer from the permission dialog.' : state.backupStatus === 'prompt' ? 'The permission dialog didn’t open.' : state.backupStatus === 'denied' ? 'File access was turned down.' : 'This app isn’t allowed file access right now.';
        toast(state.backupError + ' Try Open permissions.');
        render();
        return;
      }
    }
    clearPageLogCache();
    const data = backupData();
    const today = todayKey();
    const weekStart = addDays(today, -((parseDateKey(today).getDay() + 6) % 7));
    const dayCount = Object.keys(data.days).length;
    await desktop.fs.mkdir(BACKUP_DIR + '/weekly', { recursive: true });
    const previousBackup = await desktop.fs.readFile(BACKUP_DIR + '/habits-latest.json', 'utf8').then(text => JSON.parse(text)).catch(() => null);
    const previousDayCount = previousBackup ? Object.keys(previousBackup.days || {}).length : 0;
    if (!state.outingsLoaded) {
      data.outings = Array.isArray(previousBackup?.outings) ? previousBackup.outings : [];
    }
    const json = JSON.stringify(data, null, 1);
    if (previousDayCount > dayCount) {
      state.backupError = `skipped, only ${dayCount} of the ${previousDayCount} saved days had loaded. Reopen the app to try again.`;
      if (manual) toast('Backup skipped: not all your days have loaded yet');
      if (manual || state.tab === 'habits') render();
      return;
    }
    const writeAtomic = async (file, contents) => {
      await desktop.fs.writeFile(file + '.tmp', contents, 'utf8');
      await desktop.fs.rename(file + '.tmp', file);
    };
    await writeAtomic(BACKUP_DIR + '/habits-latest.json', json);
    await writeAtomic(BACKUP_DIR + '/habits-latest.csv', habitsCsv());
    await writeAtomic(BACKUP_DIR + '/outings-latest.csv', outingsCsv(data.outings || []));
    await writeAtomic(BACKUP_DIR + `/weekly/habits-week-of-${weekStart}.json`, json);
    state.lastBackupAt = Date.now();
    state.backupError = null;
    if (manual) toast('Backed up to your Habit Track folder');
  }
  catch (error) {
    console.error(error);
    state.backupBusy = false;
    state.backupError = String(error && error.message || error).slice(0, 140);
    if (manual) toast('Couldn’t save the backup: ' + state.backupError);
  }
  if (manual || state.tab === 'habits' || previousStatus !== state.backupStatus) render();
}
export const scheduleBackup = () => {
  if (!desktop?.fs) return;
  clearTimeout(backupTimer);
  backupTimer = setTimeout(() => backup(false), 3000);
};
export function backupCard() {
  if (!state.backupStatus) return '';
  let body = '';
  let buttons = '';
  const permissionButton = '<button class="btn inline" data-act="bkperm">Open permissions</button>';
  if (state.backupBusy) {
    body = 'Waiting for you to allow file access. Look for a dialog from Claude.';
    buttons = permissionButton;
  } else if (state.backupStatus === 'install') {
    body = 'Install this tracker as a Mac app and it saves a backup into your Habit Track folder every time you log, plus one copy per week.';
    buttons = '<button class="btn primary inline" data-act="install">Install as Mac app</button>';
  } else if (state.backupStatus === 'installed') {
    body = 'The Mac app is installed on this computer. It backs up into your Habit Track folder whenever it’s open.';
    buttons = desktop?.install?.open ? '<button class="btn inline" data-act="openapp">Open the app</button>' : '';
  } else if (state.backupStatus === 'elsewhere') body = 'Backups are saved by the Mac app on your computer. Everything you log here is included.';
  else if (state.backupStatus === 'granted') {
    body = `Saved to Documents › Claude › Habit Track › backups after every log, with one copy kept per week.<br>${state.backupError ? '' : state.lastBackupAt ? 'Last backup ' + timeAgo(state.lastBackupAt) + '.' : 'Backing up shortly…'}`;
    buttons = '<button class="btn primary inline" data-act="bk">Back up now</button><button class="btn inline" data-act="bkshow">Show in Finder</button>';
  } else if (state.backupStatus === 'prompt') {
    body = 'Allow file access so the app can save backups into your Habit Track folder. It asks again after each update to the app.';
    buttons = '<button class="btn primary inline" data-act="bk">Allow and back up</button>' + permissionButton;
  } else if (state.backupStatus === 'denied') {
    body = 'File access is turned off, so backups can’t be saved. Turn on full access in permissions.';
    buttons = permissionButton;
  } else {
    body = 'File access isn’t available for this app right now. Try Open permissions, or quit the app and open it again.';
    buttons = permissionButton;
  }
  const errorLine = state.backupError && !state.backupBusy ? `<p class="bkt" style="color:var(--red)">${escapeHtml(state.backupError)}</p>` : '';
  return `<h2 class="sec">Backups</h2><div class="card"><p class="bkt">${body}</p>${errorLine}${buttons ? `<div class="bkb">${buttons}</div>` : ''}</div>`;
}
function drawDockIcon() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.beginPath();
  ctx.roundRect(20, 20, 216, 216, 50);
  const gradient = ctx.createLinearGradient(0, 20, 0, 236);
  gradient.addColorStop(0, '#2a2a30');
  gradient.addColorStop(1, '#000');
  ctx.fillStyle = gradient;
  ctx.fill();
  [
    ['#5e5ce6', .82],
    ['#30d158', .68],
    ['#0a84ff', .9],
    ['#ff9f0a', .55]
  ].forEach(([color, fraction], i) => {
    const radius = 82 - i * 19;
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.strokeStyle = color + '40';
    ctx.beginPath();
    ctx.arc(128, 128, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(128, 128, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fraction);
    ctx.stroke();
  });
  return canvas.toDataURL('image/png');
}
export async function initDesktop() {
  try {
    desktop = window.claude && window.claude.use ? await window.claude.use('desktop') : null;
  } catch (error) {
    desktop = null;
  }
  if (desktop?.fs) {
    subscribeOutings();
    desktop.app.dock.setIcon(drawDockIcon()).catch(() => { });
    state.backupStatus = await desktop.permissions.state('full-access').catch(() => 'unavailable');
    render();
    scheduleBackup();
  } else if (desktop?.install && state.mode !== 'demo') {
    const installState = await desktop.install.state().catch(() => 'unavailable');
    state.backupStatus = installState === 'available' ? 'install' : installState === 'installed' ? 'installed' : 'elsewhere';
    render();
  }
}
