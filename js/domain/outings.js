// @ts-check
/* Outings data: tags, places, friends and CSV export. Reads every older outing shape. */
import { state } from '../data/state.js';
import { addDays, parseDateKey, todayKey } from './dates.js';
import { normalizeKey } from './numbers.js';
/** @typedef {import('./types.js').Outing} Outing */

/* OUTINGS: places you went and who with. One db document per outing at outings/<id>:
   {d:'YYYY-MM-DD', t:'HH:MM'|'', stops:[{n:place, t:[tags]}], who:[names], note, rate:0-5, again:bool, at:created ms}
   plus places, place, types and type, kept as plain copies (all place names, the first, every tag, the first tag).
   Older outings have no stops, only place/type or places/types: stp() reads every shape and gives their tags to the first place. */
export const OUTING_TAGS = [
  ['cafe', 'Café', 'yellow', 'cup'],
  ['food', 'Food', 'red', 'fork'],
  ['outdoors', 'Outdoors', 'green', 'tree'],
  ['hangout', 'Hangout', 'indigo', 'sofa'],
  ['event', 'Event', 'pink', 'ticket'],
  ['trip', 'Trip', 'cyan', 'plane'],
  ['other', 'Other', 'brown', 'pin']
];
/* Custom tags are stored as their own name (any tag that isn't a built-in key). Their colour comes from the name. */
const CUSTOM_TAG_COLORS = ['orange', 'mint', 'teal', 'blue', 'purple'];
export const tagInfo = tag => {
  const builtIn = OUTING_TAGS.find(entry => entry[0] === tag);
  if (builtIn) return builtIn;
  if (typeof tag === 'string' && tag.trim()) {
    let hash = 0;
    for (const char of normalizeKey(tag)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    return [tag, tag, CUSTOM_TAG_COLORS[hash % CUSTOM_TAG_COLORS.length], 'tag'];
  }
  return OUTING_TAGS[OUTING_TAGS.length - 1];
};
export const isValidTag = tag => typeof tag === 'string' && tag.trim().length > 0 && tag.length <= 24;
export function allTags() {
  const counts = new Map();
  const countTag = tag => {
    if (OUTING_TAGS.some(builtIn => builtIn[0] === tag)) return;
    const tagKey = normalizeKey(tag);
    const entry = counts.get(tagKey) || { t: tag, c: 0 };
    entry.c++;
    counts.set(tagKey, entry);
  };
  sortedOutings().forEach(outing => outingStops(outing).forEach(stop => stop.t.forEach(countTag)));
  if (state.outingForm) state.outingForm.stops.forEach(stop => stop.t.forEach(tag => {
    if (!counts.has(normalizeKey(tag))) countTag(tag);
  }));
  const custom = [...counts.values()].sort((a, b) => b.c - a.c || a.t.localeCompare(b.t)).map(entry => tagInfo(entry.t));
  return OUTING_TAGS.slice(0, -1).concat(custom, [OUTING_TAGS[OUTING_TAGS.length - 1]]);
}
/** @param {Outing} outing */
export const outingStops = outing => {
  if (Array.isArray(outing.stops)) {
    const stops = outing.stops.map(stop => ({ n: String(stop && stop.n || '').trim(), t: [...new Set(stop && Array.isArray(stop.t) ? stop.t.filter(isValidTag) : [])] })).filter(stop => stop.n);
    if (stops.length) return stops;
  }
  const places = (Array.isArray(outing.places) ? outing.places : []).map(stop => String(stop || '').trim()).filter(Boolean);
  const names = places.length ? places : outing.place ? [String(outing.place).trim()] : [];
  const tags = [...new Set((Array.isArray(outing.types) ? outing.types : outing.type ? [outing.type] : []).filter(isValidTag))];
  return names.map((name, i) => ({ n: name, t: i ? [] : tags }));
};
/** @param {Outing} outing */
export const outingPlaces = outing => outingStops(outing).map(stop => stop.n);
/** @param {Outing} outing */
export const outingTags = outing => {
  const tags = [...new Set(outingStops(outing).flatMap(stop => stop.t))];
  return tags.length ? tags : ['other'];
};
/** @param {Outing} outing */
export const outingTagLabel = outing => outingTags(outing).map(tag => tagInfo(tag)[1]).join(' · ');
export const sortedOutings = () => Object.values(state.outings).filter(outing => outing && typeof outing.d === 'string' && outingPlaces(outing).length).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : (a.t || '99') < (b.t || '99') ? -1 : (a.t || '99') > (b.t || '99') ? 1 : (a.at || 0) - (b.at || 0));
export const outingsWord = count => count === 1 ? 'outing' : 'outings';
export const snippetAround = (text, query) => {
  text = String(text || '');
  const hit = text.toLowerCase().indexOf(query);
  const start = Math.max(0, hit - 24);
  return (start ? '…' : '') + text.slice(start, start + 70) + (start + 70 < text.length ? '…' : '');
};
export function friendSummaries() {
  const byKey = new Map();
  const today = todayKey();
  sortedOutings().forEach(outing => (outing.who || []).forEach(name => {
    const friendKey = normalizeKey(name);
    if (!friendKey) return;
    const friend = byKey.get(friendKey) || { n: name, c: 0, last: '', any: '' };
    friend.c++;
    friend.n = name;
    if (outing.d <= today && outing.d > friend.last) friend.last = outing.d;
    if (outing.d > friend.any) friend.any = outing.d;
    byKey.set(friendKey, friend);
  }));
  return [...byKey.values()].map(friend => ({ ...friend, last: friend.last || friend.any })).sort((a, b) => b.c - a.c || a.n.localeCompare(b.n));
}
export function outingsCsv(outings) {
  const quote = value => {
    value = String(value ?? '');
    return /[",\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value;
  };
  return [['date', 'time', 'places', 'tags', 'with', 'rating', 'go again', 'note']].concat(outings.slice().sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0).map(outing => [
    outing.d,
    outing.t || '',
    outingStops(outing).map(stop => stop.n + (stop.t.length ? ' (' + stop.t.map(tag => tagInfo(tag)[1]).join(', ') + ')' : '')).join(' → '),
    outingTags(outing).map(stop => tagInfo(stop)[1]).join('; '),
    (outing.who || []).join('; '),
    outing.rate || '',
    outing.again ? 'yes' : '',
    outing.note || ''
  ])).map(stop => stop.map(quote).join(',')).join('\n') + '\n';
}

/* ---------- Looking back: visit counts, milestones, memories and the year recap ---------- */

const MONDAY = '2024-01-01';
/** Monday of the week that `dateKey` falls in. @param {string} dateKey */
export const weekStart = dateKey => addDays(dateKey, -((parseDateKey(dateKey).getDay() + 6) % 7));

/** English ordinal: 1st, 2nd, 3rd, 11th, 22nd. @param {number} n */
export const ordinal = n => {
  const lastTwo = n % 100;
  const suffix = lastTwo >= 11 && lastTwo <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
  return n + suffix;
};

/**
 * Walk every outing in date order and number things: the nth outing overall, the nth visit
 * to each place and the nth outing with each friend. Only outings up to today count.
 * @param {Outing[]} outings  As sortedOutings() gives them (oldest first).
 * @param {string} today
 */
export function outingHistory(outings, today) {
  /** @type {Map<Outing, number>} */
  const overall = new Map();
  /** @type {Map<Outing, Map<string, number>>} */
  const visits = new Map();
  /** @type {Map<Outing, Map<string, number>>} */
  const withFriend = new Map();
  const placeCounts = new Map();
  const friendCounts = new Map();
  let count = 0;
  for (const outing of outings) {
    if (outing.d > today) continue;
    overall.set(outing, ++count);
    const placeNumbers = new Map();
    for (const name of outingPlaces(outing)) {
      const key = normalizeKey(name);
      if (placeNumbers.has(key)) continue;
      placeCounts.set(key, (placeCounts.get(key) || 0) + 1);
      placeNumbers.set(key, placeCounts.get(key));
    }
    visits.set(outing, placeNumbers);
    const friendNumbers = new Map();
    for (const name of outing.who || []) {
      const key = normalizeKey(name);
      if (!key || friendNumbers.has(key)) continue;
      friendCounts.set(key, (friendCounts.get(key) || 0) + 1);
      friendNumbers.set(key, friendCounts.get(key));
    }
    withFriend.set(outing, friendNumbers);
  }
  return { overall, visits, withFriend };
}

const MILESTONES = [5, 10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 750, 1000];

/**
 * Small badges worth celebrating on an outing card, most special first.
 * @param {Outing} outing
 * @param {ReturnType<typeof outingHistory>} history
 * @returns {{ icon: string, text: string }[]}
 */
export function outingBadges(outing, history) {
  const badges = [];
  const number = history.overall.get(outing);
  if (!number) return badges;
  if (number === 1) badges.push({ icon: 'seal', text: 'Your first outing' });
  else if (MILESTONES.includes(number)) badges.push({ icon: 'seal', text: `Your ${ordinal(number)} outing` });
  for (const name of outing.who || []) {
    const n = history.withFriend.get(outing)?.get(normalizeKey(name));
    if (n === 1 && number > 1) badges.push({ icon: 'heart', text: `First outing with ${name}` });
    else if (n && MILESTONES.includes(n)) badges.push({ icon: 'heart', text: `${ordinal(n)} outing with ${name}` });
  }
  for (const name of outingPlaces(outing)) {
    const n = history.visits.get(outing)?.get(normalizeKey(name));
    if (n === 1 && number > 1) badges.push({ icon: 'pin', text: `New place: ${name}` });
    else if (n && n > 1) badges.push({ icon: 'again', text: `${ordinal(n)} visit to ${name}` });
  }
  return badges;
}

/**
 * Every place you have been, with how often, when, who with and how you rated it.
 * @param {Outing[]} outings
 * @param {string} today
 */
export function placeSummaries(outings, today) {
  /** @type {Map<string, { n: string, key: string, visits: number, first: string, last: string, next: string, tags: Map<string, number>, who: Map<string, { n: string, c: number }>, rates: number[], again: boolean, againDate: string }>} */
  const byKey = new Map();
  for (const outing of outings) {
    const past = outing.d <= today;
    const seen = new Set();
    for (const stop of outingStops(outing)) {
      const key = normalizeKey(stop.n);
      if (seen.has(key)) continue;
      seen.add(key);
      const place = byKey.get(key) || { n: stop.n, key, visits: 0, first: '', last: '', next: '', tags: new Map(), who: new Map(), rates: [], again: false, againDate: '' };
      byKey.set(key, place);
      stop.t.forEach(tag => place.tags.set(tag, (place.tags.get(tag) || 0) + 1));
      if (!past) {
        if (!place.next || outing.d < place.next) place.next = outing.d;
        continue;
      }
      place.n = stop.n;
      place.visits++;
      if (!place.first) place.first = outing.d;
      place.last = outing.d;
      if (+outing.rate) place.rates.push(+outing.rate);
      (outing.who || []).forEach(name => {
        const friendKey = normalizeKey(name);
        if (!friendKey) return;
        const friend = place.who.get(friendKey) || { n: name, c: 0 };
        friend.c++;
        place.who.set(friendKey, friend);
      });
      // "Go again" stays on until you go back.
      if (outing.again) {
        place.again = true;
        place.againDate = outing.d;
      } else if (place.again && outing.d > place.againDate) place.again = false;
    }
  }
  return [...byKey.values()].map(place => ({
    n: place.n,
    key: place.key,
    visits: place.visits,
    first: place.first,
    last: place.last,
    next: place.next,
    tag: [...place.tags.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'other',
    who: [...place.who.values()].sort((a, b) => b.c - a.c || a.n.localeCompare(b.n)).map(friend => friend.n),
    rating: place.rates.length ? Math.round(place.rates.reduce((sum, rate) => sum + rate, 0) / place.rates.length * 10) / 10 : 0,
    goAgain: place.again,
    goAgainSince: place.againDate,
  })).sort((a, b) => b.visits - a.visits || (a.last < b.last ? 1 : a.last > b.last ? -1 : 0) || a.n.localeCompare(b.n));
}

/**
 * Outings on this date in earlier months and years ("1 month ago", "1 year ago"), newest first.
 * @param {Outing[]} outings
 * @param {string} today
 * @returns {{ label: string, d: string, outings: Outing[] }[]}
 */
export function onThisDay(outings, today) {
  const [year, month, dayOfMonth] = today.split('-').map(Number);
  const groups = new Map();
  for (const outing of outings) {
    if (outing.d >= today) continue;
    const [y, m, d] = outing.d.split('-').map(Number);
    if (d !== dayOfMonth) continue;
    const monthsAgo = (year - y) * 12 + (month - m);
    if (monthsAgo < 1) continue;
    const label = monthsAgo % 12 === 0 ? `${monthsAgo / 12} year${monthsAgo === 12 ? '' : 's'} ago` : monthsAgo < 12 ? `${monthsAgo} month${monthsAgo === 1 ? '' : 's'} ago` : null;
    if (!label) continue;
    if (!groups.has(outing.d)) groups.set(outing.d, { label, d: outing.d, outings: [] });
    groups.get(outing.d).outings.push(outing);
  }
  return [...groups.values()].sort((a, b) => (a.d < b.d ? 1 : -1));
}

/**
 * Weeks in a row (Monday to Sunday) with at least one outing. The current week counts once it has one.
 * @param {Outing[]} outings
 * @param {string} today
 */
export function weekStreaks(outings, today) {
  const weeks = new Set(outings.filter(outing => outing.d <= today).map(outing => weekStart(outing.d)));
  const thisWeek = weekStart(today);
  let week = weeks.has(thisWeek) ? thisWeek : addDays(thisWeek, -7);
  let current = 0;
  while (weeks.has(week)) {
    current++;
    week = addDays(week, -7);
  }
  let longest = 0;
  for (const start of weeks) {
    if (weeks.has(addDays(start, -7))) continue;
    let run = 0;
    for (let w = start; weeks.has(w); w = addDays(w, 7)) run++;
    longest = Math.max(longest, run);
  }
  return { current, longest };
}

/**
 * Everything for the "year in outings" recap.
 * @param {Outing[]} outings  All outings, oldest first.
 * @param {number} year
 * @param {string} today
 */
export function yearRecap(outings, year, today) {
  const prefix = String(year);
  const inYear = outings.filter(outing => outing.d.startsWith(prefix) && outing.d <= today);
  const firstSeen = new Map();
  outings.forEach(outing => outingPlaces(outing).forEach(name => {
    const key = normalizeKey(name);
    if (!firstSeen.has(key) && outing.d <= today) firstSeen.set(key, outing.d);
  }));
  const count = (/** @type {Map<string, {n: string, c: number}>} */ map, name) => {
    const key = normalizeKey(name);
    if (!key) return;
    const entry = map.get(key) || { n: name, c: 0 };
    entry.c++;
    entry.n = name;
    map.set(key, entry);
  };
  const friends = new Map();
  const places = new Map();
  const tags = new Map();
  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  const months = Array(12).fill(0);
  inYear.forEach(outing => {
    (outing.who || []).forEach(name => count(friends, name));
    new Set(outingPlaces(outing).map(normalizeKey)).forEach(key => count(places, outingPlaces(outing).find(name => normalizeKey(name) === key)));
    outingTags(outing).forEach(tag => tags.set(tag, (tags.get(tag) || 0) + 1));
    weekdays[(parseDateKey(outing.d).getDay() + 6) % 7]++;
    months[+outing.d.slice(5, 7) - 1]++;
  });
  const rank = map => [...map.values()].sort((a, b) => b.c - a.c || a.n.localeCompare(b.n));
  const busiestWeekday = weekdays.some(Boolean) ? weekdays.indexOf(Math.max(...weekdays)) : -1;
  const yearEnd = `${prefix}-12-31` < today ? `${prefix}-12-31` : today;
  return {
    year,
    outings: inYear.length,
    days: new Set(inYear.map(outing => outing.d)).size,
    places: places.size,
    newPlaces: [...firstSeen.values()].filter(date => date.startsWith(prefix)).length,
    friends: rank(friends),
    topPlaces: rank(places),
    tags: [...tags.entries()].sort((a, b) => b[1] - a[1]).map(([tag, c]) => ({ tag, c })),
    months,
    busiestWeekday: busiestWeekday < 0 ? null : addDays(MONDAY, busiestWeekday),
    longestWeekStreak: weekStreaks(inYear, yearEnd).longest,
    first: inYear[0] || null,
    favourites: inYear.filter(outing => +outing.rate === 5).slice(-5).reverse(),
  };
}
