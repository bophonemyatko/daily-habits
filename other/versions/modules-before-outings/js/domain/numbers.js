// @ts-check
/* Number formatting, units and small text helpers. */

export const formatNumber = value => Number.isInteger(value) ? value.toLocaleString() : String(Math.round(value * 10) / 10);
export const unitForCount = (unit, count) => (count === 1 && /[^s]s$/.test(unit || '')) ? unit.slice(0, -1) : (unit || '');
export const countBits = mask => {
  let count = 0;
  while (mask) {
    count += mask & 1;
    mask >>= 1;
  }
  return count;
};
export const parseNumberList = text => String(text || '').split(/[\s,]+/).map(Number).filter(num => num > 0).slice(0, 4);
export const normalizeKey = text => String(text || '').trim().toLowerCase();
