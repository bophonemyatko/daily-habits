// @ts-check
/* Page habits (Quran): pages read, wrap-around to page 1 and times finished. */
import { dayData, state } from '../data/state.js';
/** @typedef {import('./types.js').Habit} Habit */

let pageLogCache = null;
/* Page history is cached per render; anything that changes pages clears it. */
export function clearPageLogCache() {
  pageLogCache = null;
}
/** @param {Habit} habit */
export const totalPages = habit => Math.max(1, +habit.total || 611);
/** @param {Habit} habit @param {string} dateKey */
export const pageReachedOn = (habit, dateKey) => +(dayData(dateKey).p[habit.id] || 0);
const pageLog = habit => {
  pageLogCache = pageLogCache || {};
  if (pageLogCache[habit.id]) return pageLogCache[habit.id];
  const entries = [];
  [...new Set([...Object.keys(state.days), ...Object.keys(state.pending)])].sort().forEach(dateKey => {
    const page = pageReachedOn(habit, dateKey);
    if (page > 0) entries.push([dateKey, page]);
  });
  return pageLogCache[habit.id] = entries;
};
/** @param {Habit} habit @param {string} dateKey */
export const pageBefore = (habit, dateKey) => {
  let page = +habit.startPage || 0;
  for (const [date, pageReached] of pageLog(habit)) {
    if (date >= dateKey) break;
    page = pageReached;
  }
  return page;
};
/** @param {Habit} habit @param {string} dateKey */
export const currentPage = (habit, dateKey) => pageReachedOn(habit, dateKey) || pageBefore(habit, dateKey);
/** @param {Habit} habit @param {number} page */
export const isNearEnd = (habit, page) => page >= totalPages(habit) - 40;
/** @param {Habit} habit @param {number} from @param {number} to */
export const isWrapAround = (habit, from, to) => to < from && isNearEnd(habit, from) && to < from - totalPages(habit) / 2;
/** @param {Habit} habit @param {number} fromPage @param {number} toPage */
export const pagesReadBetween = (habit, fromPage, toPage) => toPage >= fromPage ? toPage - fromPage : isWrapAround(habit, fromPage, toPage) ? totalPages(habit) - fromPage + toPage : 0;
/** @param {Habit} habit @param {string} dateKey */
export const markedFinished = (habit, dateKey) => !!+(dayData(dateKey).k[habit.id] || 0);
/** @param {Habit} habit @param {number} fromPage @param {number} toPage @param {boolean} wrapped */
export const pagesRead = (habit, fromPage, toPage, wrapped) => toPage >= fromPage ? toPage - fromPage : (wrapped || isWrapAround(habit, fromPage, toPage)) ? totalPages(habit) - fromPage + toPage : 0;
/** @param {Habit} habit @param {string} dateKey */
export const pagesReadOn = (habit, dateKey) => pagesRead(habit, pageBefore(habit, dateKey), pageReachedOn(habit, dateKey), markedFinished(habit, dateKey));
/** @param {Habit} habit */
export const finishDates = habit => {
  let page = +habit.startPage || 0;
  let lastDate = null;
  const dates = [];
  for (const [date, pageReached] of pageLog(habit)) {
    if (markedFinished(habit, date)) dates.push(date); else if (isWrapAround(habit, page, pageReached)) dates.push(lastDate || date);
    page = pageReached;
    lastDate = date;
  }
  if (page >= totalPages(habit)) dates.push(lastDate);
  return dates;
};
/** @param {Habit} habit */
export const timesFinished = habit => Math.max(0, Math.round(+habit.khatmBase || 0)) + finishDates(habit).length;
