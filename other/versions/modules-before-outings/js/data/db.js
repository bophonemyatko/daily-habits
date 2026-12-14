/* The Claude database handle, set once at boot. */

export let db = null;
export function setDb(value) {
  db = value;
}
