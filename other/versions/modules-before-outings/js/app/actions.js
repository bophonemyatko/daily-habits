// @ts-check
/* Tap actions. Every button carries data-act="name"; each feature registers the handlers for its own names. */

/**
 * @typedef {object} ActionContext
 * @property {HTMLElement} button  The element with the data-act attribute that was tapped.
 * @property {any} habit           The habit named by the button's data-h, if any.
 * @property {string} dateKey      The day being viewed (YYYY-MM-DD).
 */

/** @type {Record<string, (context: ActionContext) => void>} */
const handlers = {};

/** @param {Record<string, (context: ActionContext) => void>} map */
export function registerActions(map) {
  for (const name in map) {
    if (handlers[name]) throw new Error(`Action "${name}" is registered twice`);
    handlers[name] = map[name];
  }
}

/** @param {string} name @param {ActionContext} context */
export function runAction(name, context) {
  handlers[name]?.(context);
}
