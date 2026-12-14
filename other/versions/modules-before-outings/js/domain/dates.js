// @ts-check
/* Dates as YYYY-MM-DD keys, clock times and friendly date text. */

export const pad2 = number => String(number).padStart(2, '0');
export const toDateKey = date => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
export const parseDateKey = dateKey => {
  const [year, month, dayOfMonth] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, dayOfMonth);
};
export const addDays = (dateKey, days) => {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
};
export const todayKey = () => toDateKey(new Date());
export const formatDate = (dateKey, options) => parseDateKey(dateKey).toLocaleDateString(undefined, options);
export const greeting = () => {
  const hour = new Date().getHours();
  return hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
};
export const formatHoursMinutes = hours => {
  const minutes = Math.round(hours * 60);
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ''}`;
};
export const formatClockTime = (minutes, options) => {
  const minuteOfDay = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return new Date(2000, 0, 1, Math.floor(minuteOfDay / 60), minuteOfDay % 60).toLocaleTimeString(undefined, options || { hour: 'numeric', minute: '2-digit' });
};
export const parseTimeToMinutes = text => {
  const match = /^(\d{1,2}):(\d{2})/.exec(text || '');
  return match ? (+match[1]) * 60 + (+match[2]) : null;
};
export const minutesToHHMM = minutes => {
  const minuteOfDay = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return pad2(Math.floor(minuteOfDay / 60)) + ':' + pad2(minuteOfDay % 60);
};
export const relativeDay = dateKey => {
  const today = todayKey();
  if (dateKey === today) return 'today';
  if (dateKey === addDays(today, -1)) return 'yesterday';
  const daysAgo = Math.round((parseDateKey(today).getTime() - parseDateKey(dateKey).getTime()) / 864e5);
  if (daysAgo > 0 && daysAgo < 7) return `${daysAgo} days ago`;
  return formatDate(dateKey, { month: 'short', day: 'numeric', year: dateKey.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' });
};
export const timeAgo = timestamp => {
  const minutes = Math.round((Date.now() - timestamp) / 60000);
  return minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min ago` : new Date(timestamp).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
};
