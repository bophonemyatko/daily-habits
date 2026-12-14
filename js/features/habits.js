/* Habits tab and the habit editor. */
import { registerActions } from '../app/actions.js';
import { statusBanner } from '../app/banner.js';
import { render } from '../app/render.js';
import { backup, backupCard, backupDir, changeBackupDir, DEFAULT_BACKUP_DIR, desktop } from '../data/backup.js';
import { deleteHabit, moveHabit, putHabit } from '../data/save.js';
import { store } from '../data/store.js';
import { activeHabits, state } from '../data/state.js';
import { todayKey } from '../domain/dates.js';
import { canSwapForGym, goalFor } from '../domain/habits.js';
import { formatNumber, parseNumberList, unitForCount } from '../domain/numbers.js';
import { PALETTE, paletteColor } from '../ui/colors.js';
import { $, escapeHtml } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { deviceDataCard } from './device-data.js';
import { closeSheet, renderSheet } from './sheets.js';

export function viewHabits() {
  const habits = activeHabits();
  const archived = Object.values(state.habits).filter(habit => habit.archived);
  const subtitle = habit => habit.type === 'sleep' ? `${formatNumber(goalFor(habit))} hours a night · bedtime and wake-up` : habit.type === 'check' ? 'Check off daily' : habit.type === 'page' ? `${formatNumber(goalFor(habit))} ${unitForCount('pages', goalFor(habit))} a day · by page number` : `${formatNumber(goalFor(habit))} ${escapeHtml(unitForCount(habit.unit, goalFor(habit)))} a day` + ((habit.labels || []).length ? ' · each one named' : '');
  const row = (habit, i, count) => `<div class="row" style="--c:${paletteColor(habit.color)}"><span class="tile sm">${icon(habit.icon)}</span><button class="rt" data-act="edit" data-h="${escapeHtml(habit.id)}"><span>${escapeHtml(habit.name)}</span><small>${subtitle(habit)}</small></button>${count ? `<button class="mv" data-act="up" data-h="${escapeHtml(habit.id)}" ${i ? '' : 'disabled'} aria-label="Move ${escapeHtml(habit.name)} up">${icon('up')}</button><button class="mv" data-act="down" data-h="${escapeHtml(habit.id)}" ${i < count - 1 ? '' : 'disabled'} aria-label="Move ${escapeHtml(habit.name)} down">${icon('down')}</button>` : ''}</div>`;
  return `<div class="narrow"><div class="top"><div><div class="date">${habits.length} active</div><h1>Habits</h1></div><button class="glassbtn" data-act="new" aria-label="New habit">${icon('plus')}</button></div>${statusBanner()}
${habits.length ? `<div class="group">${habits.map((habit, i) => row(habit, i, habits.length)).join('')}</div>` : '<div class="card empty"><p>No habits yet.</p><button class="btn primary inline" data-act="new">New habit</button></div>'}
${archived.length ? `<p class="ghead">Archived</p><div class="group">${archived.map(habit => row(habit, 0, 0)).join('')}</div>` : ''}
${backupCard()}${deviceDataCard()}<p class="foot">Tap a habit to edit it. ${store?.kind === 'local' ? 'Everything is saved on this device and works offline.' : 'Your log syncs to every device where you open this page.'}</p></div>`;
}
export function openHabitEditor(habit) {
  const usedColors = activeHabits().map(item => item.color);
  const freeColor = Object.keys(PALETTE).find(color => !usedColors.includes(color)) || 'blue';
  state.habitForm = habit ? {
    ...habit,
    goal: goalFor(habit),
    unit: habit.unit || '',
    quickTxt: (habit.quick || []).join(', '),
    labelsTxt: (habit.labels || []).join(', '),
    makeup: habit.makeup !== false,
    total: habit.total || 611,
    startPage: habit.startPage || 0
  } : {
    id: null,
    name: '',
    icon: 'star',
    color: freeColor,
    type: 'check',
    goal: 5,
    unit: '',
    quickTxt: '',
    labelsTxt: '',
    makeup: true,
    total: 611,
    startPage: 0
  };
  state.habitForm.gym = habit ? canSwapForGym({ ...habit, type: 'count', labels: [] }) : false;
  state.habitForm.gymGoal = habit?.gymGoal || 12;
  state.habitForm.sets = habit ? (habit.sets ?? habit.id === 'pushups') : false;
  state.sheet = 'edit';
  state.deleteArmed = false;
  renderSheet();
  setTimeout(() => {
    if (!habit) $('#f-name')?.focus();
  }, 350);
}
export function saveHabitForm() {
  const form = state.habitForm;
  const name = form.name.trim();
  if (!name) return;
  const base = form.id ? state.habits[form.id] || {} : {};
  const habit = {
    ...base,
    id: form.id || ('h' + Date.now().toString(36)),
    name,
    icon: form.icon,
    color: form.color,
    type: form.type,
    order: form.id ? base.order ?? 0 : activeHabits().reduce((maxOrder, item) => Math.max(maxOrder, (item.order ?? 0) + 1), 0),
    since: base.since || todayKey(),
    archived: !!base.archived
  };
  delete habit.goal;
  delete habit.unit;
  delete habit.quick;
  delete habit.labels;
  delete habit.makeup;
  delete habit.total;
  delete habit.startPage;
  delete habit.gym;
  delete habit.gymGoal;
  delete habit.sets;
  delete habit.khatmBase;
  if (form.type === 'page') {
    habit.goal = Math.max(1, +form.goal || 1);
    habit.unit = 'pages';
    habit.total = Math.max(1, Math.round(+form.total || 611));
    habit.startPage = Math.max(0, Math.min(habit.total, Math.round(+form.startPage || 0)));
    const finishedBefore = Math.max(0, Math.round(+form.khatmBase || 0));
    if (finishedBefore) habit.khatmBase = finishedBefore;
    const quick = parseNumberList(form.quickTxt);
    if (quick.length) habit.quick = quick;
  }
  if (form.type === 'sleep') {
    habit.goal = Math.max(1, Math.min(16, +form.goal || 8));
    habit.unit = 'hours';
  }
  if (form.type === 'count') {
    habit.goal = Math.max(1, +form.goal || 1);
    habit.unit = String(form.unit || '').trim();
    const quick = parseNumberList(form.quickTxt);
    if (quick.length) habit.quick = quick;
    const labels = String(form.labelsTxt || '').split(',').map(label => label.trim()).filter(Boolean).slice(0, 12);
    if (labels.length) {
      habit.labels = labels;
      habit.goal = labels.length;
      habit.makeup = !!form.makeup;
    }
  }
  if (form.type === 'count' && !habit.labels) {
    habit.sets = !!form.sets;
    habit.gym = !!form.gym;
    if (habit.gym) habit.gymGoal = Math.max(1, Math.round(+form.gymGoal || 12));
  }
  closeSheet();
  putHabit(habit);
}

/* ---------- Tap actions on the Habits tab and in the habit editor ---------- */

registerActions({
  new() {
    openHabitEditor();
  },
  edit({ habit }) {
    if (habit) openHabitEditor(habit);
  },
  up({ button }) {
    moveHabit(button.dataset.h, -1);
  },
  down({ button }) {
    moveHabit(button.dataset.h, 1);
  },
  save() {
    saveHabitForm();
  },
  type({ button }) {
    state.habitForm.type = button.dataset.v;
    if (button.dataset.v === 'sleep' && !(+state.habitForm.goal >= 3 && +state.habitForm.goal <= 14)) state.habitForm.goal = 8;
    renderSheet();
  },
  color({ button }) {
    state.habitForm.color = button.dataset.v;
    renderSheet();
  },
  icon({ button }) {
    state.habitForm.icon = button.dataset.v;
    renderSheet();
  },
  // Switches: allow making up prayers, log in sets, allow swapping for gym.
  mk({ button }) {
    state.habitForm.makeup = !state.habitForm.makeup;
    button.setAttribute('aria-checked', state.habitForm.makeup);
  },
  setst({ button }) {
    state.habitForm.sets = !state.habitForm.sets;
    button.setAttribute('aria-checked', state.habitForm.sets);
  },
  gymt() {
    state.habitForm.gym = !state.habitForm.gym;
    renderSheet();
  },
  archive() {
    const habit = state.habits[state.habitForm.id];
    closeSheet();
    if (habit) {
      putHabit({ ...habit, archived: !habit.archived });
      toast(habit.archived ? `${habit.name} restored` : `${habit.name} archived`);
    }
  },
  // Delete needs two taps.
  del() {
    if (!state.deleteArmed) {
      state.deleteArmed = true;
      renderSheet();
      return;
    }
    const id = state.habitForm.id;
    const name = state.habitForm.name;
    closeSheet();
    deleteHabit(id);
    toast(`Deleted ${name}`);
  },

  // Backup card (Mac app).
  bk() {
    backup(true);
  },
  bkshow() {
    desktop?.shell?.showItemInFolder(backupDir + '/habits-latest.json').catch(() => toast('Couldn’t open Finder. Back up once first.'));
  },
  bkdir() {
    state.backupDirDraft = backupDir;
    render();
    $('#bk-dir')?.focus();
  },
  bkdirdefault() {
    state.backupDirDraft = DEFAULT_BACKUP_DIR;
    render();
  },
  bkdircancel() {
    state.backupDirDraft = null;
    render();
  },
  async bkdirsave() {
    const draft = $('#bk-dir')?.value ?? state.backupDirDraft;
    if (await changeBackupDir(draft)) {
      state.backupDirDraft = null;
      render();
    }
  },
  bkperm() {
    desktop?.permissions?.manage().then(async () => {
      state.backupStatus = await desktop.permissions.state('full-access').catch(() => state.backupStatus);
      state.backupError = null;
      render();
      if (state.backupStatus === 'granted') backup(true);
    }).catch(error => toast('Couldn’t open permissions: ' + String(error && error.message || error).slice(0, 80)));
  },
  install() {
    desktop?.install?.request().then(installState => {
      if (installState === 'installed') {
        state.backupStatus = 'installed';
        render();
      } else if (installState === 'failed') toast('Couldn’t install the app.');
    }).catch(() => toast('Couldn’t install the app.'));
  },
  openapp() {
    desktop?.install?.open?.().catch(() => { });
  },
});

// Typing in the habit editor keeps the form state current.
const FORM_FIELDS = {
  'f-name': 'name',
  'f-goal': 'goal',
  'f-unit': 'unit',
  'f-quick': 'quickTxt',
  'f-labels': 'labelsTxt',
  'f-total': 'total',
  'f-start': 'startPage',
  'f-gg': 'gymGoal',
  'f-kb': 'khatmBase'
};
document.addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.id === 'bk-dir') {
    event.preventDefault();
    $('[data-act=bkdirsave]')?.click();
  } else if (event.key === 'Escape' && event.target.id === 'bk-dir') {
    $('[data-act=bkdircancel]')?.click();
  }
});
document.addEventListener('input', event => {
  const target = event.target;
  if (target.id === 'bk-dir') {
    state.backupDirDraft = target.value;
    return;
  }
  if (!state.habitForm || !target.id.startsWith('f-')) return;
  const field = FORM_FIELDS[target.id];
  if (field) state.habitForm[field] = target.value;
  const saveButton = $('#f-save');
  if (saveButton) saveButton.disabled = !state.habitForm.name.trim();
});
