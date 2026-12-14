// @ts-check
/* Habit colour palette and colour maths for the rings. */

export const PALETTE = {
  red: ['#b85c4f', '#b85c4f'],
  orange: ['#b96a4f', '#b96a4f'],
  yellow: ['#b8954a', '#b8954a'],
  green: ['#6f8d68', '#6f8d68'],
  mint: ['#5f9a88', '#5f9a88'],
  teal: ['#55878a', '#55878a'],
  cyan: ['#5f8ba0', '#5f8ba0'],
  blue: ['#53708a', '#53708a'],
  indigo: ['#6e6a9a', '#6e6a9a'],
  purple: ['#86698f', '#86698f'],
  pink: ['#a9616f', '#a9616f'],
  brown: ['#9a7a4e', '#9a7a4e']
};
export const paletteColor = colorName => {
  const pair = PALETTE[colorName] || PALETTE.blue;
  return `light-dark(${pair[0]},${pair[1]})`;
};
export const hexToRgb = hex => {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!match) return null;
  const value = parseInt(match[1], 16);
  return [value >> 16, value >> 8 & 255, value & 255];
};
export const mixRgb = (from, to, amount) => `rgb(${from.map((channel, i) => Math.round(channel + (to[i] - channel) * amount)).join(',')})`;
