// @ts-check
/* Reading a backup file (habits-latest.json from the Mac app, or an export from the offline app)
   before importing it. Nothing here saves anything. */
import { SCHEMA_VERSION, migrate } from './migrations.js';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_FIELDS = ['v', 'b', 'q', 'p', 'g', 'w', 's', 'z', 'k'];
const isRecord = (/** @type {unknown} */ value) => !!value && typeof value === 'object' && !Array.isArray(value);
const isId = (/** @type {unknown} */ value) => typeof value === 'string' && value.length > 0 && value.length <= 200;

/**
 * @typedef {object} BackupContents
 * @property {Array<{ id: string, data: any }>} habits
 * @property {Array<{ id: string, data: any }>} days      id is the date, YYYY-MM-DD
 * @property {Array<{ id: string, data: any }>} outings
 * @property {string | null} exportedAt
 */

/**
 * Checks a backup file's text and turns it into records ready to save.
 * @param {string} text
 * @returns {{ ok: true, backup: BackupContents } | { ok: false, error: string }}
 */
export function readBackup(text) {
  /** @type {any} */
  let file;
  try {
    file = JSON.parse(text);
  } catch (error) {
    return { ok: false, error: 'That file isn’t a backup (it isn’t JSON).' };
  }
  if (!isRecord(file) || file.app !== 'Daily Habits') return { ok: false, error: 'That file isn’t a Daily Habits backup.' };
  if (file.format !== 1) return { ok: false, error: `That backup uses a format this app doesn’t know (${String(file.format)}).` };
  if (!Array.isArray(file.habits) || !isRecord(file.days)) return { ok: false, error: 'That backup is missing its habits or days.' };
  if (file.outings !== undefined && !Array.isArray(file.outings)) return { ok: false, error: 'That backup’s outings are damaged.' };
  // Files from before data versions existed are in the version 1 shape.
  const version = file.schemaVersion === undefined ? 1 : file.schemaVersion;
  if (typeof version !== 'number' || version > SCHEMA_VERSION) return { ok: false, error: 'That backup was made by a newer version of the app. Update the app first.' };

  const habits = {};
  for (const habit of file.habits) {
    if (!isRecord(habit) || !isId(habit.id) || typeof habit.name !== 'string') return { ok: false, error: 'A habit in that backup is damaged.' };
    const { id, ...data } = habit;
    habits[id] = data;
  }
  const days = {};
  for (const [dateKey, fields] of Object.entries(file.days)) {
    if (!DATE_KEY.test(dateKey) || !isRecord(fields)) return { ok: false, error: `The day ${dateKey.slice(0, 20)} in that backup is damaged.` };
    const day = { d: dateKey };
    for (const field of DAY_FIELDS) if (isRecord(fields[field])) day[field] = fields[field];
    days[dateKey] = day;
  }
  const outings = {};
  for (const outing of file.outings || []) {
    if (!isRecord(outing) || !isId(outing.id)) return { ok: false, error: 'An outing in that backup is damaged.' };
    const { id, ...data } = outing;
    outings[id] = data;
  }
  let upgraded;
  try {
    upgraded = migrate({ habits, days, outings }, version);
  } catch (error) {
    return { ok: false, error: String(error && error.message || error) };
  }
  const list = (/** @type {Record<string, any>} */ records) => Object.entries(records).map(([id, data]) => ({ id, data }));
  return {
    ok: true,
    backup: {
      habits: list(upgraded.habits),
      days: list(upgraded.days),
      outings: list(upgraded.outings),
      exportedAt: typeof file.exportedAt === 'string' ? file.exportedAt : null
    }
  };
}

/** File name for an export made on `dateKey`. @param {string} dateKey */
export const exportFileName = dateKey => `daily-habits-${dateKey}.json`;
