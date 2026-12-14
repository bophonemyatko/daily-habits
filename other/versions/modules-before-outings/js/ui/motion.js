/* Card fill animation and the confetti burst. */
import { state } from '../data/state.js';

const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)').matches;
const previousFill = {};
export function animateFills() {
  document.querySelectorAll('.hb[data-id]').forEach(card => {
    const fillKey = 'b' + state.selectedDay + card.dataset.id;
    const fill = card.style.getPropertyValue('--fs');
    const from = previousFill[fillKey];
    previousFill[fillKey] = fill;
    if (REDUCED_MOTION || from == null || from === fill) return;
    card.style.setProperty('--fs', from);
    card.getBoundingClientRect();
    requestAnimationFrame(() => card.style.setProperty('--fs', fill));
  });
  document.querySelectorAll('.arc').forEach(arc => {
    const fillKey = arc.dataset.k;
    const fill = Math.min(1, +arc.dataset.f);
    const circumference = +arc.dataset.c;
    const from = Math.min(1, previousFill[fillKey] ?? 0);
    previousFill[fillKey] = fill;
    if (REDUCED_MOTION || from === fill) return;
    arc.style.transition = 'none';
    arc.style.strokeDashoffset = circumference * (1 - from);
    if (fill > 0) arc.style.opacity = 1;
    arc.getBoundingClientRect();
    arc.style.transition = '';
    arc.style.strokeDashoffset = circumference * (1 - fill);
  });
}
export function confettiBurst(el, count = 16) {
  if (REDUCED_MOTION || !el) return;
  const rect = el.getBoundingClientRect();
  const color = getComputedStyle(el).getPropertyValue('--c').trim() || '#0a84ff';
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('i');
    const angle = Math.random() * Math.PI * 2;
    const distance = 50 + Math.random() * 90;
    piece.className = 'cf';
    piece.style.cssText = `left:${rect.left + rect.width / 2 - 4}px;top:${rect.top + rect.height / 2 - 4}px;--x:${Math.cos(angle) * distance}px;--y:${Math.sin(angle) * distance - 30}px;--r:${Math.round(Math.random() * 540 - 270)}deg;background:color-mix(in srgb,${color} ${Math.round(50 + Math.random() * 50)}%,#fff);${i % 3 ? '' : 'border-radius:50%;'}`;
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 1000);
  }
}
