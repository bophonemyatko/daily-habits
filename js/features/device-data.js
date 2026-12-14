/* Offline app only: the "This device" card in the Habits tab, with Export backup and Import backup.
   Import reads the habits-latest.json the Mac app writes, or an earlier export. */
import { registerActions } from '../app/actions.js';
import { render } from '../app/render.js';
import { backupData } from '../data/backup.js';
import { state } from '../data/state.js';
import { store } from '../data/store.js';
import { exportFileName, readBackup } from '../domain/backup-file.js';
import { relativeDay, toDateKey, todayKey } from '../domain/dates.js';
import { escapeHtml } from '../ui/dom.js';
import { toast } from '../ui/toast.js';

const LAST_EXPORT_SETTING = 'lastExport';

/* Called once the local store is open. */
export async function loadDeviceDataInfo() {
  const saved = await store.getSetting(LAST_EXPORT_SETTING).catch(() => null);
  state.lastExportAt = saved && saved.at || null;
}

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function deviceDataCard() {
  if (store?.kind !== 'local' || state.mode !== 'live') return '';
  const lastExport = state.lastExportAt ? `Last export ${relativeDay(toDateKey(new Date(state.lastExportAt)))}.` : 'No export yet.';
  let body = `<p class="bkt">Your habits and outings are saved in this browser on this device, and work without internet. Export a backup now and then and keep it somewhere safe, like iCloud Drive.<br>${lastExport}</p>`;
  let buttons = '<button class="btn primary inline" data-act="dexport">Export backup</button><button class="btn inline" data-act="dimport">Import backup</button>';
  const preview = state.importPreview;
  if (preview) {
    const when = preview.exportedAt ? ` from ${escapeHtml(new Date(preview.exportedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }))}` : '';
    body = `<p class="bkt"><b>Ready to import${when}:</b> ${plural(preview.habits.length, 'habit')}, ${plural(preview.days.length, 'day')} and ${plural(preview.outings.length, 'outing')}.<br>A habit, day or outing that is already here is replaced by the backup’s copy. Nothing else is deleted.</p>`;
    buttons = '<button class="btn primary inline" data-act="dimportok">Import</button><button class="btn inline" data-act="dimportcancel">Cancel</button>';
  }
  return `<h2 class="sec">This device</h2><div class="card">${body}<div class="bkb">${buttons}</div></div>`;
}

let fileInput = null;
function chooseFile() {
  if (!fileInput) {
    fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'application/json,.json';
    fileInput.hidden = true;
    document.body.append(fileInput);
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!file) return;
      if (file.size > 20 * 1024 * 1024) {
        toast('That file is too big to be a backup.');
        return;
      }
      const result = readBackup(await file.text());
      if (!result.ok) {
        toast(result.error);
        return;
      }
      state.importPreview = result.backup;
      render();
    });
  }
  fileInput.click();
}

async function exportBackup() {
  if (!state.daysLoaded || !state.outingsLoaded) {
    toast('Your data is still loading. Try again in a moment.');
    return;
  }
  const name = exportFileName(todayKey());
  const file = new File([JSON.stringify(backupData(), null, 1)], name, { type: 'application/json' });
  let shared = false;
  // On a phone, the share sheet is the way to save a file (Save to Files, AirDrop…).
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Daily Habits backup' });
      shared = true;
    } catch (error) {
      if (error && error.name === 'AbortError') return;
    }
  }
  if (!shared) {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  state.lastExportAt = Date.now();
  store.setSetting(LAST_EXPORT_SETTING, { at: state.lastExportAt }).catch(() => { });
  toast(shared ? 'Backup exported' : 'Backup saved as ' + name);
  render();
}

async function importBackup() {
  const backup = state.importPreview;
  if (!backup) return;
  state.importPreview = null;
  try {
    await store.putMany('habits', backup.habits);
    await store.putMany('days', backup.days);
    await store.putMany('outings', backup.outings);
    toast(`Imported ${plural(backup.habits.length, 'habit')}, ${plural(backup.days.length, 'day')} and ${plural(backup.outings.length, 'outing')}`);
  } catch (error) {
    console.error(error);
    toast('Couldn’t finish the import: ' + String(error && error.message || error).slice(0, 100));
  }
  render();
}

registerActions({
  dexport: exportBackup,
  dimport: chooseFile,
  dimportok: importBackup,
  dimportcancel() {
    state.importPreview = null;
    render();
  }
});
