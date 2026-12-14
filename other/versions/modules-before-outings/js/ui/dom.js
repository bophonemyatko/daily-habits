// @ts-check
/* DOM shortcuts, HTML escaping and patch(), which updates the screen in place. */

export const $ = s => document.querySelector(s);
export const escapeHtml = text => String(text ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

/**
 * Make the children of `el` match `html`, changing only what is different.
 *
 * The views still build their HTML as strings, but instead of throwing the old
 * elements away on every tap (innerHTML), patch() keeps every element that is
 * still there. That keeps focus, scroll positions and CSS transitions, and the
 * browser only repaints what changed. Elements with an `id` or `data-key` are
 * matched by that key even if they moved; everything else is matched by
 * position and tag name.
 *
 * @param {Element} el
 * @param {string} html
 */
export function patch(el, html) {
  const template = document.createElement('template');
  template.innerHTML = html;
  patchChildren(el, template.content);
}

/** @param {Node} node */
const keyOf = node => node.nodeType === 1 ? (/** @type {Element} */ (node).id || /** @type {Element} */ (node).getAttribute('data-key') || null) : null;

/** @param {Node} a @param {Node} b */
const sameKind = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName;

/** @param {Node} from @param {Node} to */
function patchChildren(from, to) {
  /** @type {Map<string, Node>} */
  const keyed = new Map();
  from.childNodes.forEach(node => {
    const key = keyOf(node);
    if (key) keyed.set(key, node);
  });
  let cursor = from.firstChild;
  for (const next of [...to.childNodes]) {
    const key = keyOf(next);
    let match = null;
    if (key) {
      const candidate = keyed.get(key);
      if (candidate && sameKind(candidate, next)) {
        match = candidate;
        keyed.delete(key);
      }
    } else if (cursor && !keyOf(cursor) && sameKind(cursor, next)) match = cursor;
    if (!match) {
      from.insertBefore(next, cursor);
      continue;
    }
    if (match === cursor) cursor = cursor.nextSibling;
    else from.insertBefore(match, cursor);
    patchNode(match, next);
  }
  while (cursor) {
    const after = cursor.nextSibling;
    from.removeChild(cursor);
    cursor = after;
  }
}

/** @param {Node} current @param {Node} next */
function patchNode(current, next) {
  if (current.nodeType !== 1) {
    if (current.nodeValue !== next.nodeValue) current.nodeValue = next.nodeValue;
    return;
  }
  const el = /** @type {HTMLElement} */ (current);
  const target = /** @type {HTMLElement} */ (next);
  syncAttributes(el, target);
  patchChildren(el, target);
  // Form fields: show the value from the new HTML, unless the person is typing in it.
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el !== document.activeElement) {
    const field = /** @type {HTMLInputElement} */ (el);
    const fresh = /** @type {HTMLInputElement} */ (target);
    if (field.value !== fresh.value) field.value = fresh.value;
    if (field.checked !== fresh.checked) field.checked = fresh.checked;
  }
}

/** Copy attributes across, keeping their order so the page's HTML reads the same as a fresh draw. @param {Element} el @param {Element} target */
function syncAttributes(el, target) {
  const names = el.getAttributeNames();
  const wanted = target.getAttributeNames();
  if (names.length === wanted.length && names.every((name, i) => name === wanted[i])) {
    wanted.forEach(name => {
      const value = target.getAttribute(name);
      if (el.getAttribute(name) !== value) el.setAttribute(name, value);
    });
    return;
  }
  names.forEach(name => el.removeAttribute(name));
  wanted.forEach(name => el.setAttribute(name, target.getAttribute(name)));
}
