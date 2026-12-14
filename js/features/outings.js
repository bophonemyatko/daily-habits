/* Outings tab: calendar, day cards, search, friend summary and the outing editor. */
import { statusBanner } from '../app/banner.js';
import { render } from '../app/render.js';
import { deleteOuting, putOuting } from '../data/save.js';
import { state } from '../data/state.js';
import { addDays, formatClockTime, formatDate, pad2, parseDateKey, parseTimeToMinutes, relativeDay, toDateKey, todayKey } from '../domain/dates.js';
import { normalizeKey } from '../domain/numbers.js';
import { allTags, friendSummaries, isValidTag, onThisDay, OUTING_TAGS, outingBadges, outingHistory, outingPlaces, outingStops, outingsWord, outingTagLabel, outingTags, placeSummaries, snippetAround, sortedOutings, tagInfo, weekStreaks, yearRecap } from '../domain/outings.js';
import { PALETTE, paletteColor } from '../ui/colors.js';
import { $, escapeHtml, patch } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { closeSheet, renderSheet } from './sheets.js';

const tagStripeStyle = outing => {
  const colors = outingTags(outing).map(tag => paletteColor(tagInfo(tag)[2]));
  return colors.length < 2 ? '' : `;--stripe:linear-gradient(${colors.map((color, i) => `${color} ${Math.round(i / colors.length * 100)}% ${Math.round((i + 1) / colors.length * 100)}%`).join(',')})`;
};
const AVATAR_COLORS = ['purple', 'green', 'orange', 'cyan', 'pink', 'yellow', 'teal', 'indigo', 'red', 'mint'];
const avatarColor = name => {
  let hash = 0;
  for (const char of normalizeKey(name)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PALETTE[AVATAR_COLORS[hash % AVATAR_COLORS.length]][0];
};
const avatar = (name, extraClass = '') => `<span class="av ${extraClass}" style="--a:color-mix(in srgb,${avatarColor(name)} 55%,#efe7da)" aria-hidden="true">${escapeHtml(([...String(name || '').trim()][0] || '?').toUpperCase())}</span>`;
const outingTime = outing => outing.t ? formatClockTime(parseTimeToMinutes(outing.t)) : '';
const highlightMatch = (text, query) => {
  text = String(text || '');
  if (!query) return escapeHtml(text);
  const lower = text.toLowerCase();
  let out = '';
  let i = 0;
  let j;
  while ((j = lower.indexOf(query, i)) >= 0) {
    out += escapeHtml(text.slice(i, j)) + '<mark>' + escapeHtml(text.slice(j, j + query.length)) + '</mark>';
    i = j + query.length;
  }
  return out + escapeHtml(text.slice(i));
};
const starRating = count => count ? `<span class="stars" aria-label="${count} of 5 stars">${'★'.repeat(count)}<span>${'★'.repeat(5 - count)}</span></span>` : '';
const placeTagChips = tags => tags.length ? `<div class="ptags">${tags.map(tag => `<span class="ptag" style="--c:${paletteColor(tagInfo(tag)[2])}">${escapeHtml(tagInfo(tag)[1])}</span>`).join('')}</div>` : '';
function outingCard(outing, history) {
  const badges = history ? outingBadges(outing, history).slice(0, 2) : [];
  const [, , color] = tagInfo(outingTags(outing)[0]);
  const people = outing.who || [];
  const stops = outingStops(outing);
  const single = stops.length === 1;
  const ariaLabel = stops.map(stop => stop.n + (stop.t.length ? ' (' + stop.t.map(tag => tagInfo(tag)[1]).join(', ') + ')' : '')).join(', then ');
  const stopItems = stops.map(stop => {
    const firstTag = stop.t.length ? tagInfo(stop.t[0]) : null;
    return `<li class="stop"><span class="tile sm${firstTag ? '' : ' none'}"${firstTag ? ` style="--c:${paletteColor(firstTag[2])}"` : ''}>${icon(firstTag ? firstTag[3] : 'pin')}</span><div><div class="opl">${escapeHtml(stop.n)}</div>${single ? `<div class="osub">${stop.t.map(tag => escapeHtml(tagInfo(tag)[1])).join(' · ')}${stop.t.length && outing.t ? ' · ' : ''}${outing.t ? escapeHtml(outingTime(outing)) : ''}</div>` : placeTagChips(stop.t)}</div></li>`;
  }).join('');
  return `<button class="oc" style="--c:${paletteColor(color)}${tagStripeStyle(outing)}" data-act="oedit" data-o="${escapeHtml(outing.id)}" aria-label="${escapeHtml(ariaLabel)}${outing.t ? ', ' + escapeHtml(outingTime(outing)) : ''}. Edit">${single ? '' : `<div class="ohd">${stops.length} places${outing.t ? ' · ' + escapeHtml(outingTime(outing)) : ''}</div>`}<ul class="stops">${stopItems}</ul>${people.length ? `<div class="ppl">${people.map(name => `<span class="pp">${avatar(name)}${escapeHtml(name)}</span>`).join('')}</div>` : ''}${outing.note ? `<div class="onote">${escapeHtml(outing.note)}</div>` : ''}${outing.rate || outing.again ? `<div class="ometa">${starRating(outing.rate)}${outing.again ? `<span class="tagg">${icon('again')}Go again</span>` : ''}</div>` : ''}${badges.length ? `<div class="obadges">${badges.map(badge => `<span class="obadge">${icon(badge.icon)}${escapeHtml(badge.text)}</span>`).join('')}</div>` : ''}</button>`;
}
export function viewOutings() {
  if (state.outingSearchOpen) return viewOutingSearch();
  if (state.outingView === 'places') return viewOutingPlaces();
  if (state.outingView === 'year') return viewOutingYear();
  const today = todayKey();
  const selectedKey = state.outingDay || today;
  const monthKey = state.outingMonth || selectedKey.slice(0, 7);
  const [year, month] = monthKey.split('-').map(Number);
  const firstOfMonth = new Date(year, month - 1, 1);
  const leadingBlanks = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const head = outingsHeader();
  if (outingsLoading()) return head + '<p class="note">Loading your outings…</p>';
  const all = sortedOutings();
  const history = outingHistory(all, today);
  const streak = weekStreaks(all, today);
  const byDate = {};
  all.forEach(outing => (byDate[outing.d] = byDate[outing.d] || []).push(outing));
  let cells = '';
  for (let i = 0; i < leadingBlanks; i++)cells += '<span></span>';
  for (let dayNumber = 1; dayNumber <= daysInMonth; dayNumber++) {
    const dateKey = `${monthKey}-${pad2(dayNumber)}`;
    const dayOutings = byDate[dateKey] || [];
    cells += `<button class="cd${dateKey === selectedKey ? ' sel' : ''}${dateKey === today ? ' now' : ''}${dateKey > today ? ' fut' : ''}" data-act="oday" data-k="${dateKey}" aria-pressed="${dateKey === selectedKey}" aria-label="${escapeHtml(formatDate(dateKey, { weekday: 'long', month: 'long', day: 'numeric' }))}: ${dayOutings.length ? dayOutings.length + ' ' + outingsWord(dayOutings.length) : 'no outings'}"><b>${dayNumber}</b><span class="dots">${dayOutings.slice(0, 3).map(outing => `<i style="--c:${paletteColor(tagInfo(outingTags(outing)[0])[2])}"></i>`).join('')}${dayOutings.length > 3 ? '<em>+</em>' : ''}</span></button>`;
  }
  const inMonth = all.filter(outing => outing.d.startsWith(monthKey));
  const friendsSeen = new Set(inMonth.flatMap(outing => (outing.who || []).map(normalizeKey).filter(Boolean)));
  const firstVisit = new Map();
  all.forEach(outing => outingPlaces(outing).forEach(place => {
    const placeKey = normalizeKey(place);
    if (placeKey && !firstVisit.has(placeKey)) firstVisit.set(placeKey, outing.d);
  }));
  const newPlaces = [...firstVisit.values()].filter(date => date.startsWith(monthKey)).length;
  const isThisMonth = monthKey === today.slice(0, 7);
  const weekdayLabels = [0, 1, 2, 3, 4, 5, 6].map(i => `<small aria-hidden="true">${escapeHtml(formatDate(addDays('2024-01-01', i), { weekday: 'narrow' }))}</small>`).join('');
  const calendar = `<section class="card ocal" aria-label="Calendar"><div class="mh"><h3>${escapeHtml(firstOfMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</h3><div class="mnav">${isThisMonth ? '' : '<button class="link" data-act="otoday">Today</button>'}<button data-act="omon" data-n="-1" aria-label="Previous month">${icon('left')}</button><button data-act="omon" data-n="1" aria-label="Next month">${icon('right')}</button></div></div><div class="cal">${weekdayLabels}${cells}</div><div class="stats k3"><div class="stat"><b>${inMonth.length}</b><span>Outings</span></div><div class="stat"><b>${friendsSeen.size}</b><span>Friends</span></div><div class="stat"><b>${newPlaces}</b><span>New places</span></div></div>${streakLine(streak)}</section>`;
  const selectedOutings = byDate[selectedKey] || [];
  const title = selectedKey === today ? 'Today' : selectedKey === addDays(today, -1) ? 'Yesterday' : selectedKey === addDays(today, 1) ? 'Tomorrow' : formatDate(selectedKey, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: selectedKey.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric'
  });
  const errorNote = state.outingsError ? '<p class="note">Couldn’t load your outings. Reload the page to try again.</p>' : '';
  const outingList = selectedOutings.length ? selectedOutings.map(outing => outingCard(outing, history)).join('') : `<div class="card empty"><p>${selectedKey > today ? 'Nothing planned for this day.' : !all.length ? 'Log the places you go and who you went with, then look back or search them later.' : 'Nothing logged on this day.'}</p><button class="btn primary inline" data-act="onew">Add an outing</button></div>`;
  return `<div class="tgrid"><div class="side">${head}${viewSwitch()}${statusBanner()}${errorNote}${calendar}</div><div><div class="sech"><h2 class="sec">${escapeHtml(title)}</h2>${selectedOutings.length ? `<span>${selectedOutings.length} ${outingsWord(selectedOutings.length)}</span>` : ''}</div>${outingList}${memories(all, selectedKey <= today ? selectedKey : today)}</div></div>`;
}
/* ---------- Header and the Days / Places / Year switch ---------- */

const outingsHeader = () => `<div class="top"><div><div class="date">${escapeHtml(formatDate(todayKey(), { weekday: 'long', month: 'long', day: 'numeric' }))}</div><h1>Outings</h1></div><div class="tbtns"><button class="glassbtn" data-act="osearch" aria-label="Search outings">${icon('search')}</button><button class="glassbtn" data-act="onew" aria-label="New outing">${icon('plus')}</button></div></div>`;
const outingsLoading = () => state.mode === 'loading' || (state.mode === 'live' && !state.outingsLoaded && !state.outingsError && !sortedOutings().length);
const OUTING_VIEWS = [['days', 'Days'], ['places', 'Places'], ['year', 'Year']];
function viewSwitch() {
  const current = state.outingView || 'days';
  return `<div class="seg oseg" role="group" aria-label="Show">${OUTING_VIEWS.map(([value, label]) => `<button class="${value === current ? 'on' : ''}" data-act="oview" data-v="${value}" aria-pressed="${value === current}">${label}</button>`).join('')}</div>`;
}
const emptyCard = text => `<div class="card empty"><p>${text}</p><button class="btn primary inline" data-act="onew">Add an outing</button></div>`;
const peopleChips = names => names.length ? `<span class="ppl">${names.slice(0, 6).map(name => `<span class="pp">${avatar(name)}${escapeHtml(name)}</span>`).join('')}${names.length > 6 ? `<span class="pp">+${names.length - 6}</span>` : ''}</span>` : '';

/* ---------- Days view extras: weekly streak and "On this day" ---------- */

function streakLine({ current, longest }) {
  if (current >= 1) return `<p class="ostreak">${icon('flame')}<span><b>${current}-week streak</b> · out at least once every week${longest > current ? ` · best ${longest}` : ''}</span></p>`;
  if (longest > 1) return `<p class="ostreak off">${icon('flame')}<span>Best streak: <b>${longest} weeks</b> in a row. Head out this week to start a new one.</span></p>`;
  return '';
}
function memories(all, dateKey) {
  const groups = onThisDay(all, dateKey);
  if (!groups.length) return '';
  return `<h2 class="sec">On this day</h2>${groups.slice(0, 4).map(group => {
    const people = [...new Set(group.outings.flatMap(outing => outing.who || []))];
    const note = group.outings.map(outing => outing.note).find(Boolean);
    const color = paletteColor(tagInfo(outingTags(group.outings[0])[0])[2]);
    const places = group.outings.map(outing => outingPlaces(outing).join(' → ')).join(' · ');
    return `<button class="memo" style="--c:${color}" data-act="ogo" data-k="${group.d}" aria-label="${escapeHtml(group.label)}: ${escapeHtml(places)}"><span class="memo-when">${escapeHtml(group.label)}</span><span class="memo-date">${escapeHtml(formatDate(group.d, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))}</span><span class="memo-places">${escapeHtml(places)}</span>${peopleChips(people)}${note ? `<span class="onote">“${escapeHtml(note.length > 160 ? note.slice(0, 160).trim() + '…' : note)}”</span>` : ''}</button>`;
  }).join('')}`;
}

/* ---------- Places view: go-again wishlist and every place you have been ---------- */

function placeRow(place, wishlist) {
  const [, , color, iconName] = tagInfo(place.tag);
  const when = !place.visits ? `Planned ${relativeDay(place.next)}` : wishlist ? `Went ${relativeDay(place.goAgainSince)}` : place.visits > 1 ? `Last ${relativeDay(place.last)}` : relativeDay(place.last);
  const who = place.who.length ? 'with ' + place.who.slice(0, 2).join(', ') + (place.who.length > 2 ? ` +${place.who.length - 2}` : '') : '';
  const detail = [place.visits > 1 ? `${place.visits} visits` : '', when, who].filter(Boolean).join(' · ');
  const sentence = detail.charAt(0).toUpperCase() + detail.slice(1);
  return `<button class="oli" style="--c:${paletteColor(color)}" data-act="oplace" data-v="${escapeHtml(place.n)}"><span class="tile sm">${icon(iconName)}</span><div><div class="opl">${escapeHtml(place.n)}</div><div class="osub">${escapeHtml(sentence)}</div></div>${place.rating ? `<span class="orate" aria-label="Rated ${place.rating} of 5">${icon('star')}${place.rating}</span>` : ''}</button>`;
}
function viewOutingPlaces() {
  const head = outingsHeader() + viewSwitch() + statusBanner();
  if (outingsLoading()) return `<div class="narrow">${head}<p class="note">Loading your outings…</p></div>`;
  const today = todayKey();
  const places = placeSummaries(sortedOutings(), today);
  const visited = places.filter(place => place.visits);
  const goAgain = visited.filter(place => place.goAgain);
  const planned = places.filter(place => !place.visits && place.next).sort((a, b) => (a.next < b.next ? -1 : 1));
  if (!places.length) return `<div class="narrow">${head}${emptyCard('Every place you log shows up here, with how often you go, who with and how you rated it.')}</div>`;
  const regulars = visited.filter(place => place.visits > 1).length;
  const stats = `<div class="stats k3"><div class="stat"><b>${visited.length}</b><span>Places</span></div><div class="stat"><b>${regulars}</b><span>Been back</span></div><div class="stat"><b>${goAgain.length}</b><span>To go again</span></div></div>`;
  const wishlist = goAgain.length ? `<div class="sech"><h2 class="sec">Go again</h2><span>${goAgain.length}</span></div><p class="osh">Places you marked “Go again” and haven’t been back to yet.</p><div class="olist">${goAgain.map(place => placeRow(place, true)).join('')}</div>` :`<p class="osh">Tip: switch on “Go again” when you log an outing, and the place waits here until you go back.</p>`;
  const upcoming = planned.length ? `<div class="sech"><h2 class="sec">Coming up</h2><span>${planned.length}</span></div><div class="olist">${planned.map(place => placeRow(place, false)).join('')}</div>` : '';
  const list = visited.length ? `<div class="sech"><h2 class="sec">Your places</h2><span>${visited.length}</span></div><div class="olist">${visited.map(place => placeRow(place, false)).join('')}</div>` : '';
  return `<div class="narrow">${head}${stats}${wishlist}${upcoming}${list}</div>`;
}

/* ---------- Year view: your year in outings ---------- */

const MONTH_INITIALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => new Date(2024, i, 1).toLocaleDateString(undefined, { month: 'narrow' }));
function rankRows(entries, rowStart) {
  const max = Math.max(1, ...entries.map(entry => entry.c));
  return entries.map(entry => `<div class="orank">${rowStart(entry)}<span class="orank-n">${escapeHtml(entry.n)}</span><span class="orank-bar"><i style="width:${Math.max(6, Math.round(entry.c / max * 100))}%"></i></span><b>${entry.c}</b></div>`).join('');
}
function viewOutingYear() {
  const head = outingsHeader() + viewSwitch() + statusBanner();
  if (outingsLoading()) return `<div class="narrow">${head}<p class="note">Loading your outings…</p></div>`;
  const today = todayKey();
  const all = sortedOutings();
  const thisYear = +today.slice(0, 4);
  const firstYear = all.length ? Math.min(thisYear, +all[0].d.slice(0, 4)) : thisYear;
  const year = Math.min(thisYear, Math.max(firstYear, state.outingYear || thisYear));
  const recap = yearRecap(all, year, today);
  const nav = `<div class="oyhead"><button class="glassbtn" data-act="oyear" data-n="-1" ${year <= firstYear ? 'disabled' : ''} aria-label="Previous year">${icon('left')}</button><div><h2>${year} in outings</h2><span>${year === thisYear ? 'So far this year' : 'The whole year'}</span></div><button class="glassbtn" data-act="oyear" data-n="1" ${year >= thisYear ? 'disabled' : ''} aria-label="Next year">${icon('right')}</button></div>`;
  if (!recap.outings) return `<div class="narrow">${head}${nav}${emptyCard(`No outings logged in ${year} yet. Your year in outings fills in as you add them.`)}</div>`;
  const stats = `<section class="card oyear"><div class="oybig"><b>${recap.outings}</b><span>${outingsWord(recap.outings)} on ${recap.days} ${recap.days === 1 ? 'day' : 'days'}</span></div><div class="stats k3"><div class="stat"><b>${recap.places}</b><span>Places</span></div><div class="stat"><b>${recap.newPlaces}</b><span>New places</span></div><div class="stat"><b>${recap.friends.length}</b><span>Friends</span></div></div>`
    + `<div class="obars" role="img" aria-label="Outings each month: ${recap.months.join(', ')}">${recap.months.map((count, i) => `<i class="${count ? '' : 'z'}" style="height:${count ? Math.max(12, Math.round(count / Math.max(...recap.months) * 100)) : 5}%" title="${escapeHtml(new Date(year, i, 1).toLocaleDateString(undefined, { month: 'long' }))}: ${count}"></i>`).join('')}</div><div class="obx oymonths">${MONTH_INITIALS.map(letter => `<span>${escapeHtml(letter)}</span>`).join('')}</div></section>`;
  const tagTotal = recap.tags.reduce((sum, entry) => sum + entry.c, 0);
  const tagBar = `<section class="card"><p class="lbl" style="margin-top:0">What you did</p><div class="otagbar">${recap.tags.map(entry => `<i style="flex:${entry.c};--c:${paletteColor(tagInfo(entry.tag)[2])}" title="${escapeHtml(tagInfo(entry.tag)[1])}: ${entry.c}"></i>`).join('')}</div><div class="otaglegend">${recap.tags.slice(0, 8).map(entry => `<span style="--c:${paletteColor(tagInfo(entry.tag)[2])}"><i></i>${escapeHtml(tagInfo(entry.tag)[1])} <small>${Math.round(entry.c / tagTotal * 100)}%</small></span>`).join('')}</div></section>`;
  const people = recap.friends.length ? `<h2 class="sec">Your people</h2><section class="card">${rankRows(recap.friends.slice(0, 5), entry => avatar(entry.n))}</section>` : '';
  const placesCard = `<h2 class="sec">Top places</h2><section class="card">${rankRows(recap.topPlaces.slice(0, 5), entry => {
    const place = all.find(outing => outingPlaces(outing).some(name => normalizeKey(name) === normalizeKey(entry.n)));
    const stop = place && outingStops(place).find(item => normalizeKey(item.n) === normalizeKey(entry.n));
    const [, , color, iconName] = tagInfo(stop && stop.t[0] || 'other');
    return `<span class="tile sm" style="--c:${paletteColor(color)}">${icon(iconName)}</span>`;
  })}</section>`;
  const highlights = [
    recap.busiestWeekday ? [icon('sun'), 'Favourite day', escapeHtml(formatDate(recap.busiestWeekday, { weekday: 'long' }) + 's')] : null,
    recap.longestWeekStreak > 1 ? [icon('flame'), 'Longest streak', `${recap.longestWeekStreak} weeks in a row`] : null,
    recap.first ? [icon('seal'), 'First outing', `${escapeHtml(formatDate(recap.first.d, { month: 'short', day: 'numeric' }))} · ${escapeHtml(outingPlaces(recap.first)[0])}`] : null,
  ].filter(Boolean);
  const highlightCard = highlights.length ? `<h2 class="sec">Highlights</h2><section class="card ohl">${highlights.map(([iconHtml, label, value]) => `<div class="ohl-row">${iconHtml}<span>${label}</span><b>${value}</b></div>`).join('')}</section>` : '';
  const favourites = recap.favourites.length ? `<h2 class="sec">Five stars</h2><div class="olist">${recap.favourites.map(outing => outingRow(outing, '')).join('')}</div>` : '';
  return `<div class="narrow">${head}${nav}${stats}${tagBar}${people}${placesCard}${highlightCard}${favourites}</div>`;
}
function viewOutingSearch() {
  return `<div class="narrow"><div class="srch"><label class="field">${icon('search')}<input id="o-q" type="search" enterkeyhint="search" placeholder="Friend, place or note" value="${escapeHtml(state.outingQuery || '')}" autocomplete="off" aria-label="Search outings"></label><button class="link" data-act="osclose">Cancel</button></div><div id="ores">${outingSearchResults()}</div></div>`;
}
function outingRow(outing, query) {
  const [, , color, iconName] = tagInfo(outingTags(outing)[0]);
  const tagLabel = outingTagLabel(outing);
  const people = outing.who || [];
  const today = todayKey();
  const places = outingPlaces(outing);
  const noteHit = query && !places.some(place => normalizeKey(place).includes(query)) && !people.some(name => normalizeKey(name).includes(query)) && normalizeKey(outing.note).includes(query);
  return `<button class="oli" style="--c:${paletteColor(color)}" data-act="ogo" data-k="${escapeHtml(outing.d)}"><span class="tile sm">${icon(iconName)}</span><div><div class="opl">${outingStops(outing).map(place => state.outingTag && place.t.includes(state.outingTag) && !query ? `<mark>${escapeHtml(place.n)}</mark>` : highlightMatch(place.n, query)).join(' → ')}</div><div class="osub">${noteHit ? '“' + highlightMatch(snippetAround(outing.note, query), query) + '”' : people.length ? 'with ' + people.map(name => highlightMatch(name, query)).join(', ') : escapeHtml(tagLabel)}</div></div><span class="dt">${escapeHtml(formatDate(outing.d, { month: 'short', day: 'numeric', year: outing.d.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' }))}</span></button>`;
}
export function outingSearchResults() {
  const query = normalizeKey(state.outingQuery);
  const friends = friendSummaries();
  const selectedFriend = state.outingFriend ? friends.find(friend => normalizeKey(friend.n) === state.outingFriend) : null;
  const all = sortedOutings();
  let results = all.slice().reverse();
  if (selectedFriend) results = results.filter(outing => (outing.who || []).some(name => normalizeKey(name) === state.outingFriend));
  if (state.outingTag) results = results.filter(outing => outingTags(outing).includes(state.outingTag));
  if (query) results = results.filter(outing => [...outingPlaces(outing), outing.note, ...(outing.who || [])].some(text => normalizeKey(text).includes(query)));
  const matchingFriends = query && !selectedFriend ? friends.filter(friend => normalizeKey(friend.n).includes(query)) : friends;
  const chips = selectedFriend ? `<div class="fl" role="group" aria-label="Friend"><button class="fc act" data-act="ofr" data-v="" aria-label="Stop filtering by ${escapeHtml(selectedFriend.n)}">${avatar(selectedFriend.n)}${escapeHtml(selectedFriend.n)}${icon('x')}</button></div>` : matchingFriends.length ? `<div class="fl" role="group" aria-label="Friends">${matchingFriends.slice(0, 20).map(friend => `<button class="fc" data-act="ofr" data-v="${escapeHtml(normalizeKey(friend.n))}">${avatar(friend.n)}${escapeHtml(friend.n)}<b>${friend.c}</b></button>`).join('')}</div>` : '';
  const tagChips = all.length ? `<div class="fl" role="group" aria-label="Type"><button class="fc${state.outingTag ? '' : ' act'}" data-act="oty" data-v="" aria-pressed="${!state.outingTag}">Any tag</button>${allTags().map(([value, label, color]) => `<button class="fc${state.outingTag === value ? ' act' : ''}" data-act="oty" data-v="${escapeHtml(value)}" aria-pressed="${state.outingTag === value}" style="--c:${paletteColor(color)}"><i class="sw2"></i>${escapeHtml(label)}</button>`).join('')}</div>` : '';
  let summary = '';
  if (selectedFriend) {
    const together = all.filter(outing => (outing.who || []).some(name => normalizeKey(name) === state.outingFriend));
    const placeCount = new Set(together.flatMap(outing => outingPlaces(outing).map(normalizeKey))).size;
    const tagCounts = {};
    together.forEach(outing => outingTags(outing).forEach(text => {
      tagCounts[text] = (tagCounts[text] || 0) + 1;
    }));
    const topTag = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])[0];
    const today = todayKey();
    const months = [...Array(12)].map((_, i) => {
      const monthStart = parseDateKey(today.slice(0, 7) + '-01');
      monthStart.setMonth(monthStart.getMonth() - 11 + i);
      return toDateKey(monthStart).slice(0, 7);
    });
    const counts = months.map(month => together.filter(outing => outing.d.startsWith(month)).length);
    const maxCount = Math.max(1, ...counts);
    summary = `<section class="card whoc"><div class="who">${avatar(selectedFriend.n, 'xl')}<div><h3>${escapeHtml(selectedFriend.n)}</h3><span>${together.length} ${outingsWord(together.length)} together · last seen ${escapeHtml(relativeDay(selectedFriend.last))}</span></div></div><div class="stats k3"><div class="stat"><b>${together.length}</b><span>Outings</span></div><div class="stat"><b>${placeCount}</b><span>Places</span></div><div class="stat"><b class="sm">${topTag ? escapeHtml(tagInfo(topTag[0])[1]) : '–'}</b><span>Usually</span></div></div><div class="obars" role="img" aria-label="Outings together each month for the last 12 months: ${counts.join(', ')}">${counts.map((count, i) => `<i class="${count ? '' : 'z'}" style="height:${count ? Math.max(12, Math.round(count / maxCount * 100)) : 5}%" title="${escapeHtml(parseDateKey(months[i] + '-01').toLocaleDateString(undefined, { month: 'short', year: 'numeric' }))}: ${count}"></i>`).join('')}</div><div class="obx"><span>${escapeHtml(parseDateKey(months[0] + '-01').toLocaleDateString(undefined, { month: 'short', year: 'numeric' }))}</span><span>This month</span></div></section>`;
  }
  let listHtml = '';
  let currentMonth = '';
  results.slice(0, 300).forEach(outing => {
    const month = outing.d.slice(0, 7);
    if (month !== currentMonth) {
      if (currentMonth) listHtml += '</div>';
      currentMonth = month;
      listHtml += `<p class="ghead">${escapeHtml(parseDateKey(month + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</p><div class="olist">`;
    }
    listHtml += outingRow(outing, query);
  });
  if (currentMonth) listHtml += '</div>';
  const none = results.length ? '' : `<div class="card empty" style="margin-top:14px"><p>${all.length ? 'No outings match that.' : 'Outings you add show up here.'}</p></div>`;
  return chips + tagChips + summary + listHtml + none;
}
export const outingPlacesForm = () => {
  const tags = allTags();
  return state.outingForm.stops.map((stop, index) => {
    const firstTag = stop.t.length ? tagInfo(stop.t[0]) : null;
    return `<div class="pl"><div class="plh"><span class="pnum${firstTag ? '' : ' e'}"${firstTag ? ` style="--c:${paletteColor(firstTag[2])}"` : ''} aria-hidden="true">${index + 1}</span><input id="${index ? 'o-pl-' + index : 'o-place'}" placeholder="${index ? 'Next place' : 'Where did you go?'}" value="${escapeHtml(stop.n)}" maxlength="60" autocomplete="off" aria-label="Place ${index + 1}">${index ? `<button class="rmx" data-act="oplrm" data-i="${index}" aria-label="Remove place ${index + 1}">${icon('x')}</button>` : ''}</div><div class="tg" role="group" aria-label="Tags for place ${index + 1}">${tags.map(([value, label, color]) => {
      const isOn = stop.t.includes(value);
      return `<button class="tch${isOn ? ' act' : ''}" style="--c:${paletteColor(color)}" data-act="optag" data-i="${index}" data-v="${escapeHtml(value)}" aria-pressed="${isOn}"><i></i>${escapeHtml(label)}</button>`;
    }).join('')}${state.outingForm.nt === index ? `<span class="ntw"><input id="o-nt-${index}" maxlength="24" placeholder="New tag" autocomplete="off" enterkeyhint="done" aria-label="New tag name for place ${index + 1}"><button data-act="ontadd" data-i="${index}">Add</button></span>` : `<button class="tch add" data-act="ontopen" data-i="${index}">${icon('plus')}New tag</button>`}</div></div>`;
  }).join('') + (state.outingForm.stops.length < 10 ? `<button class="addpl" data-act="opladd">${icon('plus')}Add another place</button>` : '');
};
export function addCustomTag(index) {
  const stop = state.outingForm && state.outingForm.stops[index];
  const input = $('#o-nt-' + index);
  if (!stop) return;
  const name = String(input?.value || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  state.outingForm.nt = null;
  if (name) {
    const builtIn = OUTING_TAGS.find(tag => normalizeKey(tag[0]) === normalizeKey(name) || normalizeKey(tag[1]) === normalizeKey(name));
    const existing = builtIn ? null : allTags().find(tag => normalizeKey(tag[0]) === normalizeKey(name));
    const value = builtIn ? builtIn[0] : existing ? existing[0] : name;
    if (!stop.t.includes(value)) stop.t.push(value);
  }
  patch($('#o-places'), outingPlacesForm());
  $(`[data-act=ontopen][data-i="${index}"]`)?.focus();
}
function friendPicker() {
  const form = state.outingForm;
  const selected = new Set(form.who.map(normalizeKey));
  const names = friendSummaries().map(friend => friend.n);
  const seen = new Set(names.map(normalizeKey));
  form.who.forEach(name => {
    if (!seen.has(normalizeKey(name))) {
      names.push(name);
      seen.add(normalizeKey(name));
    }
  });
  return names.map(name => {
    const isOn = selected.has(normalizeKey(name));
    return `<button class="pp${isOn ? ' act' : ''}" data-act="owho" data-v="${escapeHtml(name)}" aria-pressed="${isOn}">${avatar(name)}${escapeHtml(name)}</button>`;
  }).join('') || '<span class="pickh">Add the people you went with below.</span>';
}
const ratingButtons = () => [1, 2, 3, 4, 5].map(i => `<button class="${i <= state.outingForm.rate ? 'act' : ''}" data-act="orate" data-n="${i}" aria-label="${i} ${i > 1 ? 'stars' : 'star'}" aria-pressed="${i === state.outingForm.rate}">${icon('star')}</button>`).join('');
function openOutingEditor(outing) {
  state.outingForm = outing ? {
    ...outing,
    nt: null,
    stops: outingStops(outing).length ? outingStops(outing) : [{ n: '', t: [] }],
    who: [...(outing.who || [])],
    t: outing.t || '',
    note: outing.note || '',
    rate: +outing.rate || 0
  } : {
    id: null,
    nt: null,
    d: state.outingDay || todayKey(),
    t: '',
    stops: [{ n: '', t: [] }],
    who: [],
    note: '',
    rate: 0,
    again: false
  };
  state.sheet = 'out';
  state.deleteArmed = false;
  renderSheet();
  setTimeout(() => {
    if (!outing) $('#o-place')?.focus();
  }, 350);
}
export function outingSheet(el) {
  const form = state.outingForm;
  if (!form) {
    state.sheet = null;
    patch(el, '');
    return;
  }
  patch(el, `<div class="scrim" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t"><div class="grab"></div>
<div class="sh-head"><button class="link" data-act="close">Cancel</button><h2 id="sh-t">${form.id ? 'Edit outing' : 'New outing'}</h2><button class="link" id="o-save" data-act="osave" ${form.stops[0].n.trim() ? '' : 'disabled'}>${form.id ? 'Done' : 'Add'}</button></div>
<p class="ghead" style="margin-top:8px">Where did you go? Tag each place</p><div class="group oplaces" id="o-places">${outingPlacesForm()}</div>
<div class="group form" style="margin-top:12px"><div class="row"><label for="o-d">Date</label><input id="o-d" type="date" value="${escapeHtml(form.d)}"></div><div class="row"><label for="o-t">Time</label><input id="o-t" type="time" value="${escapeHtml(form.t)}"></div></div>
<p class="ghead">With</p><div class="group"><div class="pick" id="o-who">${friendPicker()}</div><div class="addf"><input id="o-new" placeholder="Add a friend" maxlength="30" autocomplete="off" enterkeyhint="done" aria-label="Friend’s name"><button data-act="oaddf">Add</button></div></div>
<div class="group form" style="margin-top:14px"><div class="row"><textarea id="o-note" rows="3" maxlength="500" placeholder="Note: what happened, what to order next time" aria-label="Note">${escapeHtml(form.note)}</textarea></div><div class="row"><label id="o-rt-l">Rating</label><div class="rate" id="o-rate" role="group" aria-labelledby="o-rt-l">${ratingButtons()}</div></div><div class="row"><label id="o-ag-l">Go again</label><button class="tgl" role="switch" aria-labelledby="o-ag-l" aria-checked="${!!form.again}" data-act="oagain"></button></div></div>
${form.id ? `<div class="acts"><button class="btn danger" data-act="odel">${state.deleteArmed ? 'Tap again to delete this outing' : 'Delete outing'}</button></div>` : ''}</div>`);
}
export function addFriendFromInput() {
  const input = $('#o-new');
  if (!input || !state.outingForm) return;
  const name = input.value.trim().replace(/\s+/g, ' ').slice(0, 30);
  if (!name) {
    input.focus();
    return;
  }
  const existing = friendSummaries().find(friend => normalizeKey(friend.n) === normalizeKey(name));
  const finalName = existing ? existing.n : name;
  if (!state.outingForm.who.some(friend => normalizeKey(friend) === normalizeKey(finalName))) state.outingForm.who.push(finalName);
  input.value = '';
  patch($('#o-who'), friendPicker());
  input.focus();
}
export function saveOuting() {
  const form = state.outingForm;
  if (!form) return;
  if ($('#o-new')?.value.trim()) addFriendFromInput();
  if (form.nt != null) addCustomTag(form.nt);
  const stops = form.stops.map(stop => ({ n: String(stop.n || '').trim().replace(/\s+/g, ' ').slice(0, 60), t: [...new Set(stop.t)].filter(isValidTag) })).filter(stop => stop.n).slice(0, 10);
  if (!stops.length || !form.stops[0].n.trim()) {
    $('#o-place')?.focus();
    return;
  }
  const places = stops.map(stop => stop.n);
  const tags = [...new Set(stops.flatMap(stop => stop.t))];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.d || '')) {
    $('#o-d')?.focus();
    toast('Pick a date');
    return;
  }
  const outing = {
    id: form.id || ('o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
    d: form.d,
    t: /^\d{2}:\d{2}$/.test(form.t || '') ? form.t : '',
    stops: stops,
    places: places,
    place: places[0],
    types: tags,
    type: tags[0] || 'other',
    who: form.who.map(name => String(name).trim()).filter(Boolean).slice(0, 20),
    note: String(form.note || '').trim().slice(0, 500),
    rate: Math.max(0, Math.min(5, Math.round(+form.rate || 0))),
    again: !!form.again,
    at: form.at || Date.now()
  };
  delete outing.nt;
  const isNew = !form.id;
  closeSheet();
  state.outingDay = outing.d;
  state.outingMonth = outing.d.slice(0, 7);
  state.outingSearchOpen = false;
  putOuting(outing);
  toast(isNew ? `Added ${outing.place}` : 'Outing saved');
}
export function handleOutingAction(action, button) {
  if (action === 'onew') openOutingEditor();
  else if (action === 'oedit') {
    const outing = state.outings[button.dataset.o];
    if (outing) openOutingEditor(outing);
  } else if (action === 'oday') {
    state.outingDay = button.dataset.k;
    render();
  } else if (action === 'omon') {
    const [year, month] = (state.outingMonth || (state.outingDay || todayKey()).slice(0, 7)).split('-').map(Number);
    state.outingMonth = toDateKey(new Date(year, month - 1 + (+button.dataset.n), 1)).slice(0, 7);
    render();
  } else if (action === 'otoday') {
    state.outingDay = todayKey();
    state.outingMonth = null;
    render();
  } else if (action === 'osearch') {
    state.outingSearchOpen = true;
    render();
    scrollTo(0, 0);
    setTimeout(() => $('#o-q')?.focus(), 50);
  } else if (action === 'osclose') {
    state.outingSearchOpen = false;
    render();
    scrollTo(0, 0);
  } else if (action === 'ofr' || action === 'oty') {
    if (action === 'ofr') {
      state.outingFriend = button.dataset.v || null;
      if (state.outingFriend) {
        state.outingQuery = '';
        const input = $('#o-q');
        if (input) input.value = '';
      }
    } else state.outingTag = button.dataset.v || null;
    const results = $('#ores');
    if (results) patch(results, outingSearchResults());
  } else if (action === 'ogo') {
    const dateKey = button.dataset.k;
    state.outingDay = dateKey;
    state.outingMonth = dateKey.slice(0, 7);
    state.outingSearchOpen = false;
    render();
    scrollTo(0, 0);
  } else if (action === 'oview') {
    state.outingView = button.dataset.v;
    render();
    scrollTo(0, 0);
  } else if (action === 'oyear') {
    state.outingYear = (state.outingYear || +todayKey().slice(0, 4)) + +button.dataset.n;
    render();
  } else if (action === 'oplace') {
    state.outingSearchOpen = true;
    state.outingQuery = button.dataset.v;
    state.outingFriend = null;
    state.outingTag = null;
    render();
    scrollTo(0, 0);
  } else if (!state.outingForm) return;
  else if (action === 'optag') {
    const stop = state.outingForm.stops[+button.dataset.i];
    const value = button.dataset.v;
    if (!stop) return;
    stop.t.includes(value) ? stop.t.splice(stop.t.indexOf(value), 1) : stop.t.push(value);
    patch($('#o-places'), outingPlacesForm());
    $(`[data-act=optag][data-i="${button.dataset.i}"][data-v="${CSS.escape(value)}"]`)?.focus();
  } else if (action === 'ontopen') {
    state.outingForm.nt = +button.dataset.i;
    patch($('#o-places'), outingPlacesForm());
    $('#o-nt-' + button.dataset.i)?.focus();
  } else if (action === 'ontadd') addCustomTag(+button.dataset.i);
  else if (action === 'opladd') {
    state.outingForm.nt = null;
    state.outingForm.stops.push({ n: '', t: [] });
    patch($('#o-places'), outingPlacesForm());
    $('#o-pl-' + (state.outingForm.stops.length - 1))?.focus();
  } else if (action === 'oplrm') {
    state.outingForm.nt = null;
    state.outingForm.stops.splice(+button.dataset.i, 1);
    patch($('#o-places'), outingPlacesForm());
    $('[data-act=opladd]')?.focus();
  } else if (action === 'owho') {
    const value = button.dataset.v;
    const index = state.outingForm.who.findIndex(name => normalizeKey(name) === normalizeKey(value));
    if (index >= 0) state.outingForm.who.splice(index, 1); else state.outingForm.who.push(value);
    patch($('#o-who'), friendPicker());
  } else if (action === 'oaddf') addFriendFromInput();
  else if (action === 'orate') {
    const stars = +button.dataset.n;
    state.outingForm.rate = state.outingForm.rate === stars ? 0 : stars;
    patch($('#o-rate'), ratingButtons());
  } else if (action === 'oagain') {
    state.outingForm.again = !state.outingForm.again;
    button.setAttribute('aria-checked', state.outingForm.again);
  } else if (action === 'osave') saveOuting();
  else if (action === 'odel') {
    if (!state.deleteArmed) {
      state.deleteArmed = true;
      button.textContent = 'Tap again to delete this outing';
      return;
    }
    const id = state.outingForm.id;
    closeSheet();
    deleteOuting(id);
  }
}
document.addEventListener('input', event => {
  const target = event.target;
  if (target.id === 'o-q') {
    state.outingQuery = target.value;
    const results = $('#ores');
    if (results) patch(results, outingSearchResults());
    return;
  }
  if (!state.outingForm || !target.id || !target.id.startsWith('o-')) return;
  const field = { 'o-d': 'd', 'o-t': 't', 'o-note': 'note' }[target.id];
  if (field) state.outingForm[field] = target.value;
  if (target.id === 'o-place') state.outingForm.stops[0].n = target.value; else {
    const match = /^o-pl-(\d+)$/.exec(target.id);
    if (match && state.outingForm.stops[+match[1]]) state.outingForm.stops[+match[1]].n = target.value;
  }
  const saveButton = $('#o-save');
  if (saveButton) saveButton.disabled = !state.outingForm.stops[0].n.trim();
});
