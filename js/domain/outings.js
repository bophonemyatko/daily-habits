// @ts-check
/* Outings data: tags, places, friends and CSV export. Reads every older outing shape. */
import { state } from '../data/state.js';
import { todayKey } from './dates.js';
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
