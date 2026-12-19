/**
 * Moss-creep timelapse letters. A carved stone lintel is colonised: moss seeds along the
 * incised strokes, a green front creeps through the word, then the growth plumps into a
 * velvet mat while lichen crusts bloom on the stone. Every frame is a pure function of the
 * clock latched at fonts-ready, so the gate's captures land on the planned stages.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'OAKENFOLD';
const CREEP_START = 1.7;  // s the lintel stays bare (first still)
const CREEP_DUR = 1.8;    // s the green front takes to travel the word (second still inside)
const VELVET_AT = 4.15;   // s growth is complete, word reads as velvet (third still)
const HOLD = 4.05;        // s the finished velvet holds before the loop resets
const FADE = 0.5;         // s the moss fades out at the loop's end
const CAP = 150;          // px cap height of the carved word at 720p
const CARVE = 0.093;      // carve stroke width as a share of cap height
const POINT_STEP = 5;     // px between moss seeds along the strokes
const BLOB_R = 9.5;       // px full radius of one moss tuft
const GROW_DUR = 0.6;     // s one tuft takes to reach full size
const PLUMP = 1.32;       // velvet-phase size gain for every tuft
const LICHEN_COUNT = 84;  // crusts that bloom on the stone face
const LICHEN_START = 3.55;
// ----------------------------------------------------------------------------------------------
const LOOP = VELVET_AT + HOLD + FADE;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2;
let H = 2;
let u = 1;
let ox = 0;
let oy = 0;
let stone = null;

let seedN = 11;
const rnd = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOut = (v) => 1 - (1 - v) ** 3;
const smooth = (v) => v * v * (3 - 2 * v);
const MOSS = ['#3d6427', '#4c7434', '#5d8a42'];

// Letter strokes in a 0..100 cap box, y down.
const arc = (cx, cy, rx, ry, a0, a1, n) => {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
};
const GLYPHS = {
  O: { w: 74, strokes: [arc(37, 50, 33, 46, -Math.PI / 2, Math.PI * 1.5, 44)] },
  A: { w: 72, strokes: [[[5, 100], [36, 4]], [[36, 4], [67, 100]], [[18, 68], [54, 68]]] },
  K: { w: 66, strokes: [[[5, 0], [5, 100]], [[7, 48], [61, 2]], [[7, 52], [63, 100]]] },
  E: { w: 56, strokes: [[[5, 0], [5, 100]], [[5, 3], [53, 3]], [[5, 50], [46, 50]], [[5, 97], [53, 97]]] },
  N: { w: 70, strokes: [[[5, 100], [5, 0], [63, 100], [63, 0]]] },
  F: { w: 56, strokes: [[[5, 0], [5, 100]], [[5, 3], [53, 3]], [[5, 48], [46, 48]]] },
  L: { w: 54, strokes: [[[5, 0], [5, 96], [52, 96]]] },
  D: { w: 72, strokes: [[[5, 0], [5, 100]], [[5, 3], [24, 2]].concat(arc(24, 50, 43, 48, -Math.PI / 2, Math.PI / 2, 22), [[5, 98]])] },
};

// Lay the word out in design pixels (a 1280x720 frame), then resample into seeds.
const GAPU = 16;
const SL = CAP / 100;
let accX = 0;
for (const ch of WORD) accX += (GLYPHS[ch].w + GAPU) * SL;
const wordW = accX - GAPU * SL;
const x0 = 640 - wordW / 2;
const y0 = 325 - 50 * SL;
const strokes = [];
{
  let lx = x0;
  for (const ch of WORD) {
    for (const st of GLYPHS[ch].strokes) {
      strokes.push(st.map(([px, py]) => [lx + px * SL, y0 + py * SL]));
    }
    lx += (GLYPHS[ch].w + GAPU) * SL;
  }
}
const strokeLen = (st) => {
  let L = 0;
  for (let i = 1; i < st.length; i++) L += Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1]);
  return L;
};
const pointAt = (st, dist) => {
  let left = Math.max(0, Math.min(dist, strokeLen(st)));
  for (let i = 1; i < st.length; i++) {
    const seg = Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1]);
    if (left <= seg || i === st.length - 1) {
      const f = seg > 0 ? left / seg : 0;
      return [st[i - 1][0] + (st[i][0] - st[i - 1][0]) * f, st[i - 1][1] + (st[i][1] - st[i - 1][1]) * f];
    }
    left -= seg;
  }
  return st[st.length - 1];
};

const seeds = [];
strokes.forEach((st) => {
  const L = strokeLen(st);
  const n = Math.max(2, Math.round(L / POINT_STEP));
  for (let i = 0; i <= n; i++) {
    const [px, py] = pointAt(st, (L * i) / n);
    seeds.push({ x: px, y: py, h: rnd(), g: rnd(), t: 0 });
  }
});
seeds.forEach((s, i) => {
  s.t = CREEP_START + (CREEP_DUR * i) / (seeds.length - 1) + (s.h - 0.5) * 0.44;
});

const lichen = [];
for (let i = 0; i < LICHEN_COUNT; i++) {
  lichen.push({ x: 80 + rnd() * 1120, y: 190 + rnd() * 270, r: 4 + rnd() * 9, t: LICHEN_START + rnd() * 0.5, h: rnd() });
}

function layout() {
  W = Math.max(2, canvas.clientWidth || window.innerWidth);
  H = Math.max(2, canvas.clientHeight || window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  u = Math.min(W / 1280, H / 720);
  ox = (W - 1280 * u) / 2;
  oy = (H - 720 * u) / 2;
  bake();
}

// The lintel never changes, so bake stone, weathering and the incised word once.
function bake() {
  stone = document.createElement('canvas');
  stone.width = canvas.width;
  stone.height = canvas.height;
  const c = stone.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = '#ede7d8';
  c.fillRect(0, 0, W, H);
  c.translate(ox, oy);
  c.scale(u, u);
  const bx = 60;
  const by = 170;
  const bw = 1160;
  const bh = 310;
  c.fillStyle = 'rgba(64,52,30,0.16)';
  c.fillRect(bx + 7, by + 9, bw, bh);
  c.fillStyle = '#a49b87';
  c.fillRect(bx, by, bw, bh);
  for (let i = 0; i < 18; i++) {
    const gx = bx + rnd() * bw;
    const gy = by + rnd() * bh;
    const gr = 60 + rnd() * 160;
    const g = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, rnd() > 0.5 ? 'rgba(90,80,62,0.10)' : 'rgba(214,206,188,0.10)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
  for (let i = 0; i < 800; i++) {
    c.fillStyle = rnd() > 0.4 ? 'rgba(62,54,40,0.12)' : 'rgba(226,219,200,0.14)';
    c.fillRect(bx + rnd() * bw, by + rnd() * bh, 1 + rnd() * 1.6, 1 + rnd() * 1.2);
  }
  c.fillStyle = 'rgba(58,52,38,0.34)';
  c.fillRect(bx, by, bw, 7);
  c.fillStyle = 'rgba(58,52,38,0.26)';
  c.fillRect(bx, by, 7, bh);
  c.fillRect(bx + bw - 7, by, 7, bh);
  c.fillStyle = 'rgba(58,52,38,0.3)';
  c.fillRect(bx, by + bh - 8, bw, 8);
  c.fillStyle = 'rgba(240,233,215,0.55)';
  c.fillRect(bx + 7, by + bh - 3, bw - 14, 3);
  // The V-cut: a dark top shadow, a lit lower lip, the cut itself and its deep centre.
  const cw = Math.max(6, CARVE * CAP);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const pass = (col, w, dy) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    for (const st of strokes) {
      c.beginPath();
      st.forEach(([px, py], i) => (i ? c.lineTo(px, py + dy) : c.moveTo(px, py + dy)));
      c.stroke();
    }
  };
  pass('rgba(43,38,26,0.42)', cw + 5, -1.6);
  pass('rgba(233,225,203,0.9)', cw + 4, 2.4);
  pass('#4e4637', cw, 0);
  pass('#3a3325', cw * 0.5, 0);
}

function blob(c, x, y, r, h) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.arc(x + (h - 0.5) * r * 0.7, y - (h - 0.5) * r * 0.6, r * 0.72, 0, Math.PI * 2);
  c.fill();
}

let t0 = -1;
function render(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.drawImage(stone, 0, 0, W, H);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(u, u);
  const fade = clamp01((LOOP - t) / FADE);
  for (const l of lichen) {
    const age = t - l.t;
    if (age <= 0) continue;
    const r = l.r * easeOut(clamp01(age / 0.5));
    ctx.globalAlpha = 0.92 * fade;
    ctx.fillStyle = l.h > 0.5 ? '#c3cf9e' : '#cdd6a8';
    blob(ctx, l.x, l.y, r, l.h);
    ctx.fillStyle = 'rgba(238,241,218,0.75)';
    ctx.beginPath();
    ctx.arc(l.x - r * 0.25, l.y - r * 0.3, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  const plump = 1 + (PLUMP - 1) * smooth(clamp01((t - (CREEP_START + CREEP_DUR)) / 0.65));
  let count = 0;
  for (const s of seeds) {
    const age = t - s.t;
    if (age <= 0) continue;
    count++;
    const r = BLOB_R * easeOut(clamp01(age / GROW_DUR)) * plump;
    ctx.globalAlpha = fade;
    ctx.fillStyle = MOSS[s.h < 0.34 ? 0 : s.h < 0.7 ? 1 : 2];
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.fill();
    if (s.g > 0.86) {
      ctx.fillStyle = '#7ca94f';
      ctx.beginPath();
      ctx.arc(s.x - r * 0.2, s.y - r * 0.25, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  const pct = Math.min(100, Math.round((100 * count) / Math.max(1, seeds.length)));
  const phase = t < CREEP_START - 0.05 ? 'BARE STONE' : t < VELVET_AT ? 'CREEPING' : 'FULL VELVET';
  phaseEl.textContent = phase + ' · ' + String(pct).padStart(3, '0') + '%';
}

function frame(now) {
  const t = t0 < 0 ? 0 : ((now - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

function start() {
  layout();
  render(0);
  t0 = performance.now();
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(canvas);
document.fonts.ready.then(start);
