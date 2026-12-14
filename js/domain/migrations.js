// @ts-check
/* Data versions. When the shape of saved data changes, add one step to MIGRATIONS and raise
   SCHEMA_VERSION by one. Each step upgrades every record from version i to i + 1 and runs once,
   in order, on the device's saved data (local store) and on any backup file being imported.

   Version 1 is the shape described in domain/types.js as of December 2026. Readers still accept
   every older outing shape (single `place`, single `type`), so no step is needed for those yet. */

export const SCHEMA_VERSION = 1;

/** @typedef {{ habits: Record<string, any>, days: Record<string, any>, outings: Record<string, any> }} AllData */

/** MIGRATIONS[i] upgrades data from version i to version i + 1. Index 0: unversioned data, already in the version 1 shape.
 *  @type {Array<(data: AllData) => AllData>} */
export const MIGRATIONS = [
  data => data
];

/**
 * Brings data saved at `fromVersion` up to SCHEMA_VERSION.
 * @param {AllData} data
 * @param {number} fromVersion
 * @returns {AllData}
 */
export function migrate(data, fromVersion) {
  if (!Number.isInteger(fromVersion) || fromVersion < 0) throw new Error('Unknown data version: ' + fromVersion);
  if (fromVersion > SCHEMA_VERSION) throw new Error(`This data was saved by a newer version of the app (version ${fromVersion}). Update the app first.`);
  let upgraded = data;
  for (let version = fromVersion; version < SCHEMA_VERSION; version++) upgraded = MIGRATIONS[version](upgraded);
  return upgraded;
}
