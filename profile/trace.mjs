import sharp from 'sharp';

function march(f, w, h, t) {
  const segs = new Map(), pts = new Map();
  const edge = (x1, y1, x2, y2) => {
    const k = `${x1},${y1},${x2},${y2}`;
    if (!pts.has(k)) { const a = f[y1 * w + x1], b = f[y2 * w + x2], u = (t - a) / (b - a);
      pts.set(k, [x1 + (x2 - x1) * u, y1 + (y2 - y1) * u]); }
    return k;
  };
  const link = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) (segs.get(p) ?? segs.set(p, []).get(p)).push(q); };
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const v = [f[y*w+x], f[y*w+x+1], f[(y+1)*w+x+1], f[(y+1)*w+x]].map(n => n > t);
    const e = [() => edge(x,y,x+1,y), () => edge(x+1,y,x+1,y+1), () => edge(x,y+1,x+1,y+1), () => edge(x,y,x,y+1)];
    const cut = [0,1,2,3].filter(i => v[i] !== v[(i+1)%4]);
    if (cut.length === 2) link(e[cut[0]](), e[cut[1]]());
    if (cut.length === 4) { link(e[0](), e[v[0] ? 1 : 3]()); link(e[2](), e[v[0] ? 3 : 1]()); }
  }
  const lines = [], seen = new Set();
  const walk = start => {
    const line = [start]; seen.add(start); let cur = start, next;
    while ((next = segs.get(cur).find(n => !seen.has(n)))) { seen.add(next); line.push(next); cur = next; }
    if (line.length > 2 && segs.get(cur).includes(start)) line.push(start);
    lines.push(line.map(k => pts.get(k)));
  };
  for (const [k, n] of segs) if (n.length === 1 && !seen.has(k)) walk(k);
  for (const k of segs.keys()) if (!seen.has(k)) walk(k);
  return lines;
}

function rdp(p, eps) {
  if (p.length < 3) return p;
  const [ax, ay] = p[0], [bx, by] = p.at(-1), len = Math.hypot(bx - ax, by - ay);
  let max = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const [x, y] = p[i];
    const d = len ? Math.abs((bx-ax)*(ay-y) - (ax-x)*(by-ay)) / len : Math.hypot(x-ax, y-ay);
    if (d > max) { max = d; at = i; }
  }
  return max > eps ? [...rdp(p.slice(0, at+1), eps).slice(0, -1), ...rdp(p.slice(at), eps)] : [p[0], p.at(-1)];
}

const smooth = p => {
  const n = v => v.toFixed(1);
  let d = `M${n(p[0][0])} ${n(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++)
    d += `Q${n(p[i][0])} ${n(p[i][1])} ${n((p[i][0]+p[i+1][0])/2)} ${n((p[i][1]+p[i+1][1])/2)}`;
  return d + `L${n(p.at(-1)[0])} ${n(p.at(-1)[1])}`;
};

export async function trace(file) {
  const { data, info } = await sharp(file).rotate().resize({ width: 360 }).toColourspace('srgb').ensureAlpha()
    .raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info, N = w * h;
  const lum = new Float32Array(N), lips = new Float32Array(N), mask = new Float32Array(N).fill(1);
  let transparent = false;
  for (let i = 0; i < N; i++) if (data[i*4+3] < 128) { transparent = true; mask[i] = 0; }
  if (!transparent) {
    const pale = i => { const c = [data[i*4], data[i*4+1], data[i*4+2]];
      return Math.max(...c) > 190 && Math.max(...c) - Math.min(...c) < 45; };
    const stack = [];
    const push = i => { if (mask[i] && pale(i)) { mask[i] = 0; stack.push(i); } };
    for (let x = 0; x < w; x++) push(x);
    for (let y = 0; y < h; y++) { push(y*w); push(y*w+w-1); }
    while (stack.length) { const i = stack.pop(), x = i % w;
      if (x) push(i-1); if (x < w-1) push(i+1); if (i >= w) push(i-w); if (i < N-w) push(i+w); }
  }
  for (let i = 0; i < N; i++) {
    lum[i] = mask[i] ? (.299*data[i*4] + .587*data[i*4+1] + .114*data[i*4+2]) / 255 : 1;
    lips[i] = mask[i] ? (data[i*4] - data[i*4+1]) / 255 : 0;
  }
  const blur = f => f.map((_, i) => { let s = 0, c = 0; const x = i % w, y = (i / w) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x+dx, Y = y+dy; if (X >= 0 && X < w && Y >= 0 && Y < h) { s += f[Y*w+X]; c++; } }
    return s / c; });
  const length = p => p.reduce((a, q, i) => i ? a + Math.hypot(q[0]-p[i-1][0], q[1]-p[i-1][1]) : 0, 0);
  const lines = [[blur(mask), .5, 60], [blur(lum), .36, 30], [blur(lips), .30, 20]]
    .flatMap(([f, t, min]) => march(f, w, h, t).filter(l => length(l) > min))
    .sort((a, b) => Math.min(...a.map(p => p[1])) - Math.min(...b.map(p => p[1])));
  return { w, h, paths: lines.map(l => smooth(rdp(l, 1.2))) };
}
