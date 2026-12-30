// Shared by build_world.mjs and build_manang.mjs: height pictures, smoothing and even spacing of lines.
import fs from 'fs';
import zlib from 'zlib';

const read = f => fs.readFileSync(new URL('./raw/' + f, import.meta.url));
function png(buf) { // 8-bit RGB, not interlaced
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20), parts = [];
  for (let p = 8; p < buf.length;) {
    const n = buf.readUInt32BE(p);
    if (buf.toString('latin1', p + 4, p + 8) === 'IDAT') parts.push(buf.subarray(p + 8, p + 8 + n));
    p += n + 12;
  }
  const d = zlib.inflateSync(Buffer.concat(parts)), s = w * 3, o = Buffer.alloc(s * h);
  for (let y = 0; y < h; y++) {
    const f = d[y * (s + 1)];
    for (let i = 0; i < s; i++) {
      const a = i >= 3 ? o[y * s + i - 3] : 0, b = y ? o[(y - 1) * s + i] : 0, c = y && i >= 3 ? o[(y - 1) * s + i - 3] : 0;
      let q = 0;
      if (f === 1) q = a; else if (f === 2) q = b; else if (f === 3) q = (a + b) >> 1;
      else if (f === 4) { const t = a + b - c, A = Math.abs(t - a), B = Math.abs(t - b), C = Math.abs(t - c); q = A <= B && A <= C ? a : B <= C ? b : c; }
      o[y * s + i] = d[y * (s + 1) + 1 + i] + q;
    }
  }
  const e = new Float32Array(w * h);
  for (let i = 0; i < e.length; i++) e[i] = o[i * 3] * 256 + o[i * 3 + 1] + o[i * 3 + 2] / 256 - 32768;
  return e;
}
export function mosaic(prefix, z, x0, x1, y0, y1) {
  const W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256, g = new Float32Array(W * H);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const e = png(read(`${prefix}_${z}_${x}_${y}.png`));
    for (let r = 0; r < 256; r++) g.set(e.subarray(r * 256, r * 256 + 256), ((y - y0) * 256 + r) * W + (x - x0) * 256);
  }
  const n = 2 ** z * 256;
  return (lon, lat) => {
    const px = (lon + 180) / 360 * n - x0 * 256 - .5;
    const py = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n - y0 * 256 - .5;
    const i = Math.max(0, Math.min(W - 2, Math.floor(px))), j = Math.max(0, Math.min(H - 2, Math.floor(py)));
    const u = px - i, v = py - j, k = j * W + i;
    return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + W] * (1 - u) + g[k + W + 1] * u) * v;
  };
}

export function blur(g, w, h, s) {
  const r = Math.ceil(s * 2.5), k = [];
  for (let i = -r; i <= r; i++) k.push(Math.exp(-i * i / 2 / s / s));
  const pass = (src, dx) => {
    const o = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let a = 0, b = 0;
      for (let i = -r; i <= r; i++) {
        const xx = dx ? x + i : x, yy = dx ? y : y + i;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        a += src[yy * w + xx] * k[i + r]; b += k[i + r];
      }
      o[y * w + x] = a / b;
    }
    return o;
  };
  return pass(pass(g, true), false);
}

export function resample(p, step) {
  const o = [p[0].slice()]; let need = step;
  for (let i = 1; i < p.length; i++) {
    let [ax, az] = p[i - 1]; const [bx, bz] = p[i]; let d = Math.hypot(bx - ax, bz - az);
    while (d >= need) { const t = need / d; ax += (bx - ax) * t; az += (bz - az) * t; o.push([ax, az]); d -= need; need = step; }
    need -= d;
  }
  return o;
}
export const smooth = (a, s) => {
  const r = Math.ceil(s * 2.5);
  return a.map((_, i) => { let t = 0, w = 0; for (let k = -r; k <= r; k++) { const q = a[Math.max(0, Math.min(a.length - 1, i + k))], g = Math.exp(-k * k / 2 / s / s); t += q * g; w += g; } return t / w; });
};
