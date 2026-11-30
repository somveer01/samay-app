// Draws the Samay app icon (yellow tile, ink stopwatch) as PNGs with no native deps.
// Run: node web/scripts/make-icons.mjs   →  web/public/icon-*.png
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const YELLOW = [0xff, 0xd5, 0x4a];
const INK = [0x1b, 0x1a, 0x17];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x, y);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const distSeg = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

/** Coverage of the ink shape at a point in unit space (0..1), centered stopwatch. */
function inkAt(u, v, scale) {
  // scale < 1 shrinks the glyph so it fits the maskable safe zone.
  const x = 0.5 + (u - 0.5) / scale, y = 0.5 + (v - 0.5) / scale;
  const cx = 0.5, cy = 0.54, r = 0.27, w = 0.045;
  const d = Math.hypot(x - cx, y - cy);
  if (Math.abs(d - r) < w) return true; // ring
  if (distSeg(x, y, cx, cy, cx, cy - 0.15) < w * 0.8) return true; // minute hand
  if (distSeg(x, y, cx, cy, cx + 0.1, cy + 0.07) < w * 0.8) return true; // hour hand
  if (distSeg(x, y, cx - 0.07, 0.17, cx + 0.07, 0.17) < w * 0.8) return true; // top button
  if (distSeg(x, y, cx, 0.17, cx, cy - r) < w * 0.7) return true; // stem
  return false;
}

function icon(size, { rounded, scale }) {
  const SS = 4;
  const radius = rounded ? 0.22 : 0;
  return png(size, (px, py) => {
    let ink = 0, inside = 0;
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const u = (px + (sx + 0.5) / SS) / size, v = (py + (sy + 0.5) / SS) / size;
      // Rounded-square tile mask.
      const qx = Math.max(Math.abs(u - 0.5) - (0.5 - radius), 0), qy = Math.max(Math.abs(v - 0.5) - (0.5 - radius), 0);
      if (radius && Math.hypot(qx, qy) > radius) continue;
      inside++;
      if (inkAt(u, v, scale)) ink++;
    }
    const n = SS * SS;
    if (!inside) return [0, 0, 0, 0];
    const t = inside ? ink / inside : 0;
    const mix = (i) => Math.round(YELLOW[i] * (1 - t) + INK[i] * t);
    return [mix(0), mix(1), mix(2), Math.round((inside / n) * 255)];
  });
}

const out = new URL('../public/', import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL('icon-192.png', out), icon(192, { rounded: true, scale: 1 }));
writeFileSync(new URL('icon-512.png', out), icon(512, { rounded: true, scale: 1 }));
writeFileSync(new URL('icon-maskable-512.png', out), icon(512, { rounded: false, scale: 0.72 }));
writeFileSync(new URL('apple-touch-icon.png', out), icon(180, { rounded: false, scale: 0.85 }));
console.log('icons written to', out.pathname);
