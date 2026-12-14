/* Draws the current tab. */
import { state } from '../data/state.js';
import { clearPageLogCache } from '../domain/quran.js';
import { viewHabits } from '../features/habits.js';
import { viewOutings } from '../features/outings.js';
import { viewToday } from '../features/today.js';
import { viewTrends } from '../features/trends.js';
import { drawSparkline, sparkResizeObserver } from '../ui/charts.js';
import { $, patch } from '../ui/dom.js';
import { animateFills } from '../ui/motion.js';

export function render() {
  clearPageLogCache();
  patch($('#view'), state.tab === 'trends' ? viewTrends() : state.tab === 'habits' ? viewHabits() : state.tab === 'outings' ? viewOutings() : viewToday());
  document.querySelectorAll('.tabs a').forEach(link => {
    const isOn = link.dataset.t === state.tab;
    link.classList.toggle('on', isOn);
    isOn ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current');
  });
  const yearScroll = $('.yscroll');
  if (yearScroll) yearScroll.scrollLeft = yearScroll.scrollWidth;
  sparkResizeObserver.disconnect();
  const spark = $('#spark');
  if (spark) {
    sparkResizeObserver.observe(spark);
    drawSparkline();
  }
  animateFills();
}
