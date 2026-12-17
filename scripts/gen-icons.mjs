import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "src-tauri", "icons");
mkdirSync(OUT, { recursive: true });

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function inRoundedRect(px, py, x0, y0, x1, y1, r) {
  if (px < x0 || px > x1 || py < y0 || py > y1) return false;
  const cx = Math.min(Math.max(px, x0 + r), x1 - r);
  const cy = Math.min(Math.max(py, y0 + r), y1 - r);
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r + 1e-12;
}

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function sample(nx, ny) {
  // nx, ny in [0,1] — coordinates inside the 48x48 design grid scaled to [0,1]
  if (!inRoundedRect(nx, ny, 0, 0, 1, 1, 11 / 48)) return null;

  const bgTop = [29, 36, 46];
  const bgBottom = [12, 15, 19];
  let color = mix(bgTop, bgBottom, clamp01(ny));

  const x = nx * 48;
  const y = ny * 48;
  const cx = 24;
  const cy = 24;

  // Crosshair arc ("C" ring)
  const dx = x - cx;
  const dy = y - cy;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const ringR = 12.5;
  const halfT = 4.2 / 2;
  if (Math.abs(dist - ringR) <= halfT) {
    let angle = Math.atan2(dy, dx);
    if (angle < 0) angle += Math.PI * 2;
    const start = (-52 * Math.PI) / 180;
    const startNorm = start < 0 ? start + Math.PI * 2 : start;
    const sweep = (59 / (2 * Math.PI * 12.5)) * Math.PI * 2;
    let rel = angle - startNorm;
    if (rel < 0) rel += Math.PI * 2;
    if (rel <= sweep) {
      const t = clamp01((nx * 0.6 + ny * 0.4) * 1.05 - 0.02);
      color = mix([89, 194, 255], [42, 102, 255], t);
    }
  }

  // Center dot
  if (dist <= 3.1) color = [233, 243, 255];

  // Ticks
  if (inRoundedRect(x, y, 22.6, 5.5, 25.4, 10.9, 1.2)) color = [89, 194, 255];
  if (inRoundedRect(x, y, 22.6, 37.1, 25.4, 42.5, 1.2)) color = [42, 102, 255];
  if (inRoundedRect(x, y, 5.5, 22.6, 10.9, 25.4, 1.2)) color = [89, 194, 255];

  // Subtle inner highlight on the top edge
  if (ny < 0.02) {
    const a = 1 - ny / 0.02;
    color = mix(color, [255, 255, 255], 0.1 * a);
  }
  return color;
}

function render(size, ss = 3) {
  const buf = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const nx = (px + (sx + 0.5) / ss) / size;
          const ny = (py + (sy + 0.5) / ss) / size;
          const c = sample(nx, ny);
          if (c) {
            r += c[0];
            g += c[1];
            b += c[2];
            a += 1;
          }
        }
      }
      const total = ss * ss;
      const i = (py * size + px) * 4;
      if (a > 0) {
        buf[i] = Math.round(r / a);
        buf[i + 1] = Math.round(g / a);
        buf[i + 2] = Math.round(b / a);
        buf[i + 3] = Math.round((a / total) * 255);
      }
    }
  }
  return buf;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(size, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * size * 4, (y + 1) * size * 4);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", idat), pngChunk("IEND", Buffer.alloc(0))]);
}

function encodeIcoEntry(size, rgba) {
  if (size >= 256) {
    return { width: 0, height: 0, data: encodePng(size, rgba) };
  }
  const maskRow = Math.ceil(size / 32) * 4;
  const xor = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    const srcRow = size - 1 - y;
    for (let x = 0; x < size; x++) {
      const si = (srcRow * size + x) * 4;
      const di = (y * size + x) * 4;
      xor[di] = rgba[si + 2];
      xor[di + 1] = rgba[si + 1];
      xor[di + 2] = rgba[si];
      xor[di + 3] = rgba[si + 3];
    }
  }
  const andMask = Buffer.alloc(maskRow * size);
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8);
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(0, 16);
  header.writeUInt32LE(xor.length + andMask.length, 20);
  return { width: size, height: size, data: Buffer.concat([header, xor, andMask]) };
}

function encodeIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  const dir = Buffer.alloc(16 * entries.length);
  let offset = 6 + dir.length;
  entries.forEach((entry, i) => {
    const base = i * 16;
    dir[base] = entry.width >= 256 ? 0 : entry.width;
    dir[base + 1] = entry.height >= 256 ? 0 : entry.height;
    dir[base + 2] = 0;
    dir[base + 3] = 0;
    dir.writeUInt16LE(1, base + 4);
    dir.writeUInt16LE(32, base + 6);
    dir.writeUInt32LE(entry.data.length, base + 8);
    dir.writeUInt32LE(offset, base + 12);
    offset += entry.data.length;
  });
  return Buffer.concat([header, dir, ...entries.map((e) => e.data)]);
}

const cache = new Map();
function pixels(size) {
  if (!cache.has(size)) cache.set(size, render(size));
  return cache.get(size);
}

const pngSizes = [
  ["32x32.png", 32],
  ["128x128.png", 128],
  ["128x128@2x.png", 256],
  ["icon.png", 512],
];

for (const [name, size] of pngSizes) {
  writeFileSync(join(OUT, name), encodePng(size, pixels(size)));
  console.log("wrote", name, size + "x" + size);
}

const ico = encodeIco([16, 32, 48, 256].map((size) => encodeIcoEntry(size, pixels(size))));
writeFileSync(join(OUT, "icon.ico"), ico);
console.log("wrote icon.ico", ico.length, "bytes");
