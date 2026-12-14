/* The notice at the top of each tab (demo, loading problems, backups paused). */
import { desktop } from '../data/backup.js';
import { state } from '../data/state.js';
import { escapeHtml } from '../ui/dom.js';

export function statusBanner() {
  if (state.mode === 'demo') {
    if (state.storageError) return `<p class="note">This browser won’t let the app save data here (${escapeHtml(state.storageError)}), so you’re seeing sample data. Private browsing can cause this.</p>`;
    return state.inClaude
      ? '<p class="note">Preview with sample data. Nothing here is saved. Open the published page while signed in to Claude to track for real.</p>'
      : '<p class="note">Preview with sample data. Nothing here is saved. Remove ?demo from the address to use your own data.</p>';
  }
  if (state.loadError) return `<p class="note">Couldn’t load your saved habits${state.loadError === true ? '' : ` (${escapeHtml(state.loadError)})`}. Reload the page to try again.</p>`;
  if (state.slow) return '<p class="note">Can’t reach your saved data yet. What you log will save once the connection is back.</p>';
  if (desktop?.fs && state.backupStatus === 'prompt') return '<p class="note">Backups are paused until you allow file access again. <button class="link" data-act="bk">Allow backups</button></p>';
  return '';
}
