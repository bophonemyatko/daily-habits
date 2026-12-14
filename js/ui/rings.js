/* Progress rings drawn as SVG. */
import { progressFraction } from '../domain/habits.js';
import { PALETTE, hexToRgb, mixRgb, paletteColor } from './colors.js';
import { escapeHtml } from './dom.js';

export function renderRings(ringList, size, strokeWidth, gap, idPrefix, trackOpacity = .22) {
  const center = size / 2;
  const fixed2 = v => v.toFixed(2);
  let defs = '';
  let out = '';
  ringList.forEach((ring, i) => {
    const radius = center - strokeWidth / 2 - i * (strokeWidth + gap);
    if (radius < strokeWidth) return;
    const circumference = 2 * Math.PI * radius;
    const idBase = ('g' + idPrefix + ring.id).replace(/[^\w-]/g, '_');
    const pointAt = angle => [center + radius * Math.sin(angle), center - radius * Math.cos(angle)];
    const fill = Math.max(0, ring.f || 0);
    out += `<circle cx="${center}" cy="${center}" r="${radius}" fill="none" style="stroke:${ring.c};stroke-opacity:${trackOpacity}" stroke-width="${strokeWidth}"/>`;
    defs += `<mask id="${idBase}m" maskUnits="userSpaceOnUse" x="0" y="0" width="${size}" height="${size}"><circle class="arc" data-k="${escapeHtml(idPrefix + ring.id)}" data-f="${fill}" data-c="${circumference}" cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="#fff" style="${fill > 0 ? '' : 'opacity:0'}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="${circumference * (1 - Math.min(1, fill))}" transform="rotate(-90 ${center} ${center})"/></mask>`;
    if (fill <= 0) return;
    const baseRgb = hexToRgb(ring.x);
    const darkRgb = baseRgb && baseRgb.map(x => x * .82);
    const lightRgb = baseRgb && baseRgb.map(x => x + (255 - x) * .34);
    const startColor = baseRgb ? mixRgb(darkRgb, darkRgb, 0) : `color-mix(in srgb,${ring.c} 82%,#000)`;
    const endColor = baseRgb ? mixRgb(lightRgb, lightRgb, 0) : `color-mix(in srgb,${ring.c} 66%,#fff)`;
    const mixColor = amount => baseRgb ? mixRgb(darkRgb, lightRgb, amount) : `color-mix(in srgb,${endColor} ${Math.round(amount * 100)}%,${startColor})`;
    const endAngle = 2 * Math.PI * Math.min(fill, 2);
    const startAngle = fill >= 1 ? endAngle - 2 * Math.PI : 0;
    const span = endAngle - startAngle;
    const segmentCount = Math.max(4, Math.ceil(span / (2 * Math.PI) * (radius > 40 ? 48 : radius > 16 ? 24 : 12)));
    const segmentAngle = span / segmentCount;
    const overlap = Math.min(segmentAngle * .5, .02);
    let segments = '';
    for (let j = 0; j < segmentCount; j++) {
      const segStart = startAngle + j * segmentAngle;
      const segEnd = Math.min(endAngle, segStart + segmentAngle + overlap);
      const startXY = pointAt(segStart);
      const endXY = pointAt(segEnd);
      segments += `<path d="M${fixed2(startXY[0])} ${fixed2(startXY[1])}A${radius} ${radius} 0 0 1 ${fixed2(endXY[0])} ${fixed2(endXY[1])}" style="stroke:${mixColor((j + .5) / segmentCount)}"/>`;
    }
    const startPoint = pointAt(startAngle);
    const tipPoint = pointAt(endAngle);
    let tipShadow = '';
    if (fill >= 1 && strokeWidth >= 6) {
      const tipDegrees = (endAngle * 180 / Math.PI) % 360;
      const outerRadius = radius + strokeWidth / 2;
      const innerRadius = radius - strokeWidth / 2;
      defs += `<clipPath id="${idBase}r"><path clip-rule="evenodd" d="M${fixed2(center - outerRadius)} ${center}a${fixed2(outerRadius)} ${fixed2(outerRadius)} 0 1 0 ${fixed2(2 * outerRadius)} 0a${fixed2(outerRadius)} ${fixed2(outerRadius)} 0 1 0 ${fixed2(-2 * outerRadius)} 0ZM${fixed2(center - innerRadius)} ${center}a${fixed2(innerRadius)} ${fixed2(innerRadius)} 0 1 0 ${fixed2(2 * innerRadius)} 0a${fixed2(innerRadius)} ${fixed2(innerRadius)} 0 1 0 ${fixed2(-2 * innerRadius)} 0Z"/></clipPath><clipPath id="${idBase}h"><rect x="${center}" y="0" width="${center}" height="${center}" transform="rotate(${fixed2(tipDegrees)} ${center} ${center})"/></clipPath><radialGradient id="${idBase}f"><stop offset=".35" stop-opacity=".55"/><stop offset="1" stop-opacity="0"/></radialGradient>`;
      tipShadow = `<g clip-path="url(#${idBase}r)"><g clip-path="url(#${idBase}h)"><circle cx="${fixed2(tipPoint[0])}" cy="${fixed2(tipPoint[1])}" r="${fixed2(strokeWidth * .85)}" fill="url(#${idBase}f)"/></g></g>`;
    }
    out += `<g mask="url(#${idBase}m)"><g fill="none" stroke-width="${strokeWidth}">${segments}</g>${fill < 1 ? `<circle cx="${fixed2(startPoint[0])}" cy="${fixed2(startPoint[1])}" r="${fixed2(strokeWidth / 2)}" style="fill:${startColor}"/>` : ''}${tipShadow}<circle cx="${fixed2(tipPoint[0])}" cy="${fixed2(tipPoint[1])}" r="${fixed2(strokeWidth / 2)}" style="fill:${endColor}"/></g>`;
  });
  return `<svg class="rg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><defs>${defs}</defs>${out}</svg>`;
}
export const ringItems = (habits, dateKey) => habits.map(habit => ({
  f: progressFraction(habit, dateKey),
  c: paletteColor(habit.color),
  x: (PALETTE[habit.color] || PALETTE.blue)[1],
  id: habit.id
}));
export const miniRings = (habits, dateKey, size, idPrefix) => {
  const count = Math.max(1, Math.min(6, habits.length));
  const strokeWidth = Math.max(2, Math.min(5, Math.floor((size / 2 - 3) / count) - 1));
  return renderRings(ringItems(habits.slice(0, 6), dateKey), size, strokeWidth, 1, idPrefix);
};
