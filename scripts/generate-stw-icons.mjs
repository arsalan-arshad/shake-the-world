#!/usr/bin/env node
/**
 * Generate STW brand favicon + PWA icons (no sharp).
 * Planet + seismic slash on deep void — matches GDD palette.
 */
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const VOID = [4, 5, 13];
const OCEAN = [10, 42, 74];
const LAND = [26, 74, 58];
const ICE = [200, 220, 240];
const ATMO = [70, 160, 255];
const CITY = [255, 200, 90];
const QUAKE = [255, 110, 60];
const CORE = [255, 255, 255];

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  const crc = crc32(Buffer.concat([typeBuf, data]));
  crcBuf.writeUInt32BE(crc, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function encodeIco(images) {
  // images: [{ size, png }]
  const count = images.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);
  const entries = [];
  let offset = 6 + count * 16;
  const bodies = [];
  for (const img of images) {
    const entry = Buffer.alloc(16);
    entry[0] = img.size >= 256 ? 0 : img.size;
    entry[1] = img.size >= 256 ? 0 : img.size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(img.png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    bodies.push(img.png);
    offset += img.png.length;
  }
  return Buffer.concat([header, ...entries, ...bodies]);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mix(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function drawIcon(size, { maskable = false } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const pad = maskable ? size * 0.12 : size * 0.06;
  const R = size / 2 - pad;
  const atmoR = R * 1.14;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.sqrt(dx * dx + dy * dy);
      let r = VOID[0],
        g = VOID[1],
        b = VOID[2],
        a = 255;

      if (!maskable && d > atmoR + 1) {
        // transparent outside for "any" icons / favicon
        a = 0;
        rgba[i] = 0;
        rgba[i + 1] = 0;
        rgba[i + 2] = 0;
        rgba[i + 3] = 0;
        continue;
      }

      // soft atmosphere halo
      if (d > R && d < atmoR) {
        const t = 1 - (d - R) / (atmoR - R);
        const glow = mix(VOID, ATMO, t * t * 0.85);
        const alpha = maskable ? 255 : Math.round(t * t * 220);
        rgba[i] = glow[0];
        rgba[i + 1] = glow[1];
        rgba[i + 2] = glow[2];
        rgba[i + 3] = alpha;
        continue;
      }

      if (d <= R) {
        const nx = dx / R;
        const ny = dy / R;
        // fake sphere normal lighting
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const ndl = Math.max(0, nx * 0.45 + ny * -0.25 + nz * 0.85);
        const lon = Math.atan2(nx, nz);
        const lat = Math.asin(Math.max(-1, Math.min(1, -ny)));
        const n = hash2(lon * 3.2 + 1.1, lat * 4.1);
        const n2 = hash2(lon * 7.1, lat * 6.3);
        const landMask = n > 0.48 ? 1 : 0;
        const ice = Math.abs(lat) > 0.72 ? 1 : 0;
        let col = landMask ? LAND : OCEAN;
        if (ice) col = mix(col, ICE, 0.7);
        // city flecks on night side
        const night = 1 - Math.min(1, ndl / 0.35);
        if (landMask && night > 0.4 && n2 > 0.82) {
          col = mix(col, CITY, night * 0.9);
        }
        col = [
          Math.round(col[0] * (0.18 + 0.82 * ndl)),
          Math.round(col[1] * (0.18 + 0.82 * ndl)),
          Math.round(col[2] * (0.18 + 0.82 * ndl)),
        ];
        // terminator warmth
        const term = Math.exp(-Math.pow((ndl - 0.15) * 8, 2));
        col = mix(col, [255, 140, 80], term * 0.25);

        // seismic slash through planet
        const slash = Math.abs(dx * 0.72 + dy * 0.72) / R;
        if (slash < 0.18 && Math.abs(dx * -0.72 + dy * 0.72) / R < 0.92) {
          const edge = 1 - slash / 0.18;
          const core = edge > 0.55 ? mix(QUAKE, CORE, (edge - 0.55) / 0.45) : QUAKE;
          col = mix(col, core, Math.min(1, edge * 1.35));
        }

        // rim cyan
        const rim = Math.pow(1 - nz, 2.2);
        col = mix(col, ATMO, rim * 0.35);

        r = col[0];
        g = col[1];
        b = col[2];
        a = 255;
      } else if (maskable) {
        r = VOID[0];
        g = VOID[1];
        b = VOID[2];
        a = 255;
      }

      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = a;
    }
  }
  return rgba;
}

function writePng(path, size, opts) {
  const png = encodePng(size, size, drawIcon(size, opts));
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, png);
  return png;
}

const iconsDir = join(root, "apps/web/public/icons");
const appDir = join(root, "apps/web/src/app");

writePng(join(iconsDir, "icon-192.png"), 192);
writePng(join(iconsDir, "icon-512.png"), 512);
writePng(join(iconsDir, "icon-192-maskable.png"), 192, { maskable: true });
writePng(join(iconsDir, "icon-512-maskable.png"), 512, { maskable: true });
writePng(join(appDir, "icon.png"), 32);
/* Apple touch icons prefer opaque backgrounds. */
writePng(join(appDir, "apple-icon.png"), 180, { maskable: true });

const ico = encodeIco([
  { size: 16, png: encodePng(16, 16, drawIcon(16)) },
  { size: 32, png: encodePng(32, 32, drawIcon(32)) },
  { size: 48, png: encodePng(48, 48, drawIcon(48)) },
]);
writeFileSync(join(appDir, "favicon.ico"), ico);

console.log("Generated STW icons + favicon.ico");
