/* Charts: line charts with drag-to-read, sparkline and heatmap fill classes. */
import { state } from '../data/state.js';
import { formatDate, todayKey } from '../domain/dates.js';
import { goalFor, habitUnit, isTrackedOn, madeUpMask } from '../domain/habits.js';
import { countBits, formatNumber } from '../domain/numbers.js';
import { paletteColor } from './colors.js';
import { $, escapeHtml } from './dom.js';

export const fillClass = (fill, isToday) => (fill > 0 && fill < 1 ? 'p ' : fill >= 1 ? 'full ' : '') + (isToday ? 'today' : '');
/* Smooth line that never overshoots the real values (monotone cubic). */
function monotoneSegments(points) {
  const count = points.length;
  const dx = [];
  const slopes = [];
  const tangents = [];
  for (let i = 0; i < count - 1; i++) {
    dx[i] = points[i + 1][0] - points[i][0];
    slopes[i] = (points[i + 1][1] - points[i][1]) / dx[i];
  }
  tangents[0] = slopes[0];
  tangents[count - 1] = slopes[count - 2];
  for (let i = 1; i < count - 1; i++)tangents[i] = slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2;
  for (let i = 0; i < count - 1; i++) {
    if (slopes[i] === 0) {
      tangents[i] = tangents[i + 1] = 0;
      continue;
    }
    const alpha = tangents[i] / slopes[i];
    const beta = tangents[i + 1] / slopes[i];
    const sumSquares = alpha * alpha + beta * beta;
    if (sumSquares > 9) {
      const scale = 3 / Math.sqrt(sumSquares);
      tangents[i] = scale * alpha * slopes[i];
      tangents[i + 1] = scale * beta * slopes[i];
    }
  }
  return points.slice(0, -1).map((point, i) => {
    const next = points[i + 1];
    const handle = dx[i] / 3;
    return [
      point,
      [point[0] + handle, point[1] + tangents[i] * handle],
      [next[0] - handle, next[1] - tangents[i + 1] * handle],
      next
    ];
  });
}
const monotonePath = points => {
  const formatPoint = point => point[0].toFixed(1) + ',' + point[1].toFixed(1);
  return points.length < 2 ? '' : 'M' + formatPoint(points[0]) + monotoneSegments(points).map(segment => 'C' + formatPoint(segment[1]) + ' ' + formatPoint(segment[2]) + ' ' + formatPoint(segment[3])).join('');
};
/* Last 30 days as a line. Starts on the day the habit began, so days before tracking don't read as misses. */
export function lineChart30Days(habit, dates, values, showMadeUp) {
  let startIndex = dates.findIndex(date => isTrackedOn(habit, date));
  if (startIndex < 0) startIndex = dates.length - 1;
  const days = dates.slice(startIndex);
  const shownValues = values.slice(startIndex);
  const goal = goalFor(habit);
  const isCheck = habit.type === 'check';
  const color = paletteColor(habit.color);
  const count = days.length;
  const madeUp = showMadeUp ? days.map((date, i) => shownValues[i] > 0 ? Math.min(shownValues[i], countBits(madeUpMask(habit, date))) : 0) : days.map(() => 0);
  const width = 320;
  const height = 150;
  const top = 18;
  const bottom = height - 22;
  const left = 8;
  const right = width - 8;
  const maxY = Math.max(goal, ...shownValues) * 1.12 || 1;
  const xAt = i => count > 1 ? left + i * (right - left) / (count - 1) : (left + right) / 2;
  const yAt = v => bottom - (Math.max(0, v) / maxY) * (bottom - top);
  const points = shownValues.map((v, i) => [xAt(i), yAt(v)]);
  const onTimePoints = shownValues.map((v, i) => [xAt(i), yAt(v - madeUp[i])]);
  const hasMadeUp = madeUp.some(Boolean);
  const describe = (date, v) => isCheck ? (v ? 'done' : 'not done') : `${formatNumber(v)} ${escapeHtml(habitUnit(habit, date))}`;
  const goalY = yAt(goal).toFixed(1);
  const lastPoint = points[count - 1];
  const dots = points.map((point, i) => {
    const metGoal = shownValues[i] >= goal;
    const isLast = i === count - 1;
    const tip = `<b>${i === count - 1 && days[i] === todayKey() ? 'Today' : escapeHtml(formatDate(days[i], { month: 'short', day: 'numeric' }))}</b> · ${shownValues[i] > 0 ? describe(days[i], shownValues[i]) : 'nothing logged'}${madeUp[i] ? ` <span>· ${madeUp[i]} made up</span>` : ''}`;
    return `<circle class="pt" cx="${point[0].toFixed(1)}" cy="${point[1].toFixed(1)}" r="${isLast ? 5 : count > 20 ? 2.8 : 3.4}" data-t="${escapeHtml(tip)}" style="fill:${metGoal ? color : 'var(--card)'};stroke:${color}" stroke-width="${metGoal ? 0 : 1.6}"/>`;
  }).join('');
  const midLabel = count >= 10 ? `<span>${escapeHtml(formatDate(days[Math.floor((count - 1) / 2)], { month: 'short', day: 'numeric' }))}</span>` : '';
  return `<div class="lc"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Last ${count} ${count === 1 ? 'day' : 'days'}: latest ${describe(days[count - 1], shownValues[count - 1])}, goal ${formatNumber(goal)}">
<line x1="${left}" x2="${right}" y1="${bottom}" y2="${bottom}" style="stroke:var(--sep)"/>${isCheck ? '' : `<line x1="${left}" x2="${right}" y1="${goalY}" y2="${goalY}" style="stroke:var(--ink2)" stroke-opacity=".5" stroke-dasharray="3 4"/><text x="${left}" y="${(goalY - 5).toFixed(1)}">Goal ${formatNumber(goal)}</text>`}
${hasMadeUp && count > 1 ? `<path d="${monotonePath(onTimePoints)}" fill="none" style="stroke:${color}" stroke-opacity=".6" stroke-width="1.6" stroke-dasharray="1 4.5" stroke-linecap="round"/>` : ''}
${count > 1 ? `<path d="${monotonePath(points)}" fill="none" style="stroke:${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}${dots}
<text class="v" x="${(lastPoint[0] - 6).toFixed(1)}" y="${(lastPoint[1] - 10).toFixed(1)}" text-anchor="end">${isCheck ? '' : formatNumber(shownValues[count - 1])}</text>
<line class="cur" x1="0" x2="0" y1="${top - 6}" y2="${bottom}" style="stroke:var(--ink)" stroke-opacity="0"/><circle class="cdot" r="6.5" fill="none" style="stroke:var(--ink)" stroke-width="2" stroke-opacity="0"/></svg></div>
<div class="bx"><span>${count === 1 ? 'Today' : escapeHtml(formatDate(days[0], { month: 'short', day: 'numeric' }))}</span>${midLabel}${count > 1 ? '<span>Today</span>' : ''}</div>
<div class="key" style="--c:${color}">${showMadeUp ? '<span><i class="ln"></i>All prayers</span><span><i class="dl"></i>On time</span>' : ''}${isCheck ? '' : '<span><i class="dot"></i>Goal met</span><span><i class="ring"></i>Under goal</span>'}</div>`;
}
/* Drag or tap across the line to read any day. */
function showLineChartPoint(event) {
  const chart = event.target.closest?.('.lc');
  if (!chart) return;
  const svg = chart.querySelector('svg');
  const rect = svg.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * 320;
  let nearest = null;
  let nearestDistance = 1e9;
  chart.querySelectorAll('.pt').forEach(dot => {
    const distance = Math.abs(+dot.getAttribute('cx') - x);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = dot;
    }
  });
  if (!nearest) return;
  const cx = nearest.getAttribute('cx');
  const cy = nearest.getAttribute('cy');
  const cursorLine = chart.querySelector('.cur');
  const cursorDot = chart.querySelector('.cdot');
  const readout = chart.closest('section')?.querySelector('.rd');
  cursorLine.setAttribute('x1', cx);
  cursorLine.setAttribute('x2', cx);
  cursorLine.setAttribute('stroke-opacity', .35);
  cursorDot.setAttribute('cx', cx);
  cursorDot.setAttribute('cy', cy);
  cursorDot.setAttribute('stroke-opacity', 1);
  if (readout) readout.innerHTML = nearest.dataset.t;
  clearTimeout(lineChartHideTimer);
}
let lineChartHideTimer;
function hideLineChartPoint(chart) {
  if (!chart) return;
  chart.querySelector('.cur')?.setAttribute('stroke-opacity', 0);
  chart.querySelector('.cdot')?.setAttribute('stroke-opacity', 0);
  const readout = chart.closest('section')?.querySelector('.rd');
  if (readout) readout.innerHTML = '';
}
document.addEventListener('pointerdown', showLineChartPoint);
document.addEventListener('pointermove', event => {
  if (event.pointerType === 'mouse' || event.buttons) showLineChartPoint(event);
});
document.addEventListener('pointerout', event => {
  const chart = event.target.closest?.('.lc');
  if (chart && !chart.contains(event.relatedTarget) && event.pointerType === 'mouse') hideLineChartPoint(chart);
});
document.addEventListener('pointerup', event => {
  const chart = event.target.closest?.('.lc');
  if (chart && event.pointerType !== 'mouse') {
    clearTimeout(lineChartHideTimer);
    lineChartHideTimer = setTimeout(() => hideLineChartPoint(chart), 1600);
  }
});
export function progressLineChart(points, values, unit, label, goal) {
  const hasGoal = goal != null;
  const low = Math.min(...values, hasGoal ? goal : Infinity);
  const high = Math.max(...values, hasGoal ? goal : -Infinity);
  const padding = (high - low) * .15 || Math.max(1, high * .1);
  const yMin = Math.max(0, low - padding);
  const yMax = high + padding;
  const width = 320;
  const height = 150;
  const xAt = i => points.length > 1 ? 16 + i * (width - 32) / (points.length - 1) : width / 2;
  const yAt = v => height - 22 - (v - yMin) / (yMax - yMin) * (height - 50);
  const coords = points.map((p, i) => [xAt(i), yAt(values[i])]);
  const lastCoord = coords[coords.length - 1];
  const goalY = hasGoal ? yAt(goal).toFixed(1) : 0;
  return `<svg class="xch" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(label)}: ${points.length} ${points.length === 1 ? 'entry' : 'entries'}, latest ${formatNumber(values[values.length - 1])}${unit}"><line x1="0" x2="${width}" y1="${height - 22}" y2="${height - 22}" style="stroke:var(--sep)"/>${hasGoal ? `<line x1="0" x2="${width}" y1="${goalY}" y2="${goalY}" style="stroke:var(--ink2)" stroke-opacity=".5" stroke-dasharray="3 4"/><text x="0" y="${(goalY - 5).toFixed(1)}">Goal ${formatNumber(goal)}</text>` : ''}${points.length > 1 ? `<polyline fill="none" style="stroke:var(--gold)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${coords.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}"/>` : ''}${coords.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === coords.length - 1 ? 5 : points[i].pr ? 4 : 3}" style="fill:${points[i].pr ? 'var(--ink)' : 'var(--gold)'}"/>`).join('')}<text class="v" x="${Math.min(width - 4, lastCoord[0] + 4).toFixed(1)}" y="${(lastCoord[1] - 11).toFixed(1)}" text-anchor="end">${formatNumber(values[values.length - 1])}${unit}</text><text x="16" y="${height - 5}">${escapeHtml(formatDate(points[0].d, { month: 'short', day: 'numeric' }))}</text><text x="${width - 16}" y="${height - 5}" text-anchor="end">${escapeHtml(formatDate(points[points.length - 1].d, { month: 'short', day: 'numeric' }))}</text></svg>`;
}
export function drawSparkline() {
  const el = $('#spark');
  if (!el || !state.sparkPoints) return;
  const width = el.clientWidth;
  const height = el.clientHeight;
  const points = state.sparkPoints;
  if (!width) return;
  if (points.length < 2) {
    el.innerHTML = '';
    return;
  }
  const maxY = Math.max(1, ...points.map(p => p.v));
  const left = 4;
  const right = width - 4;
  const top = 22;
  const bottom = height - 6;
  const xAt = i => left + i * (right - left) / (points.length - 1);
  const yAt = v => bottom - v / maxY * (bottom - top);
  const fullY = yAt(1);
  const coords = points.map((p, i) => [xAt(i), yAt(p.v)]);
  const last = coords[coords.length - 1];
  const coordAt = i => coords[Math.max(0, Math.min(coords.length - 1, i))];
  const clampY = v => Math.max(top, Math.min(bottom, v)).toFixed(1);
  let path = `M${coords[0][0].toFixed(1)} ${coords[0][1].toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const a = coordAt(i - 1);
    const b = coordAt(i);
    const c = coordAt(i + 1);
    const d = coordAt(i + 2);
    path += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${clampY(b[1] + (c[1] - a[1]) / 6)} ${(c[0] - (d[0] - b[0]) / 6).toFixed(1)} ${clampY(c[1] - (d[1] - b[1]) / 6)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`;
  }
  el.innerHTML = `<svg aria-hidden="true"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--blue);stop-opacity:.35"/><stop offset="1" style="stop-color:var(--blue);stop-opacity:0"/></linearGradient></defs>
<line x1="${left}" x2="${right}" y1="${fullY}" y2="${fullY}" style="stroke:var(--ink2)" stroke-opacity=".55" stroke-dasharray="3 4"/><line x1="${left}" x2="${right}" y1="${bottom}" y2="${bottom}" style="stroke:var(--sep)"/>
<text x="${left}" y="${fullY - 7}">100%</text>${maxY > 1 ? `<text x="${right}" y="${top - 7}" text-anchor="end">${Math.round(maxY * 100)}%</text>` : ''}<path d="${path}L${right} ${bottom}L${left} ${bottom}Z" fill="url(#sg)"/><path d="${path}" fill="none" style="stroke:var(--blue)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
<circle cx="${last[0]}" cy="${last[1]}" r="6" style="fill:var(--blue);stroke:var(--card)" stroke-width="3"/></svg>`;
}
export const sparkResizeObserver = new ResizeObserver(() => drawSparkline());
