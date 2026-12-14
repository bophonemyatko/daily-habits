// @ts-check
/* Rules for the backup folder path the user can type in the Backups card. */

/* A folder path the user typed, tidied, or null if it isn't one we accept:
   it must start with ~/ or /, and may not contain . or .. parts. */
/** @param {unknown} text @returns {string | null} */
export function cleanBackupDir(text) {
  let dir = String(text || '').trim().replace(/\/+/g, '/');
  if (dir === '~') return null;
  if (dir.length > 1) dir = dir.replace(/\/$/, '');
  if (!(dir.startsWith('~/') || dir.startsWith('/')) || dir === '/') return null;
  if (dir.split('/').some(part => part === '.' || part === '..')) return null;
  return dir;
}
/* "~/Documents/Claude/Habit Track/backups" -> "Documents › Claude › Habit Track › backups". */
/** @param {string} dir */
export function prettyBackupDir(dir) {
  const parts = (dir.startsWith('~/') ? dir.slice(2) : dir).split('/').filter(Boolean);
  return (dir.startsWith('/') ? '/' : '') + parts.join(' › ');
}
