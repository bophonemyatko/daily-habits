/* Draws the app icon (the same four rings as the Mac dock icon in js/data/backup.js) as PNG files in icons/.
   Pure Node, nothing to install. Run: node tools/make-icons.js */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RINGS = [['#5e5ce6', 0.82], ['#30d158', 0.68], ['#0a84ff', 0.9], ['#ff9f0a', 0.55]];
const hex = color => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
const mix = (under, over, alpha) => under.map((value, i) => value + (over[i] - value) * alpha);

/* Colour at a point of the 256 x 256 design (full-bleed square: the phone rounds the corners). */
function colourAt(x, y) {
  let colour = mix(hex('#2a2a30'), [0, 0, 0], Math.min(1, Math.max(0, y / 256)));
  const dx = x - 128, dy = y - 128;
  const distance = Math.hypot(dx, dy);
  const turn = ((Math.atan2(dy, dx) + Math.PI / 2) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  RINGS.forEach(([ringColour, fraction], i) => {
    const radius = 82 - i * 19, half = 7.5;
    if (Math.abs(distance - radius) > half + 1) return;
    const rgb = hex(ringColour);
    if (Math.abs(distance - radius) <= half) colour = mix(colour, rgb, 0.25);
    const end = -Math.PI / 2 + 2 * Math.PI * fraction;
    const nearCap = [-Math.PI / 2, end].some(angle => Math.hypot(x - (128 + radius * Math.cos(angle)), y - (128 + radius * Math.sin(angle))) <= half);
    if ((Math.abs(distance - radius) <= half && turn <= 2 * Math.PI * fraction) || nearCap) colour = rgb;
  });
  return colour;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = bytes => {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/* One PNG, size x size, with 4 x 4 samples per pixel for smooth edges. */
export function iconPng(size) {
  const scale = 256 / size, samples = 4;
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let py = 0; py < size; py++) {
    raw[py * (size * 3 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < samples; sy++) for (let sx = 0; sx < samples; sx++) {
        const colour = colourAt((px + (sx + 0.5) / samples) * scale, (py + (sy + 0.5) / samples) * scale);
        colour.forEach((value, i) => sum[i] += value);
      }
      const at = py * (size * 3 + 1) + 1 + px * 3;
      sum.forEach((value, i) => raw[at + i] = Math.round(value / samples / samples));
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const dir = fileURLToPath(new URL('../icons/', import.meta.url));
mkdirSync(dir, { recursive: true });
// The rings stay inside the middle 80%, so one image also works as Android's "maskable" icon.
for (const [name, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512]]) {
  writeFileSync(dir + name, iconPng(size));
  console.log('icons/' + name);
}
