/**
 * Sparkler script. In near dark, a sparkler traces the word "love" in one continuous
 * gesture along a hand-authored cursive spline, scattering embers as the wand travels; the
 * finished script holds like a long exposure, then decays stroke by stroke as the trail
 * fades into drifting warmth. Every frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 3.5;
const HOLD_END = 1.1;       // the finished script holds bright
const DECAY = [1.1, 2.3];   // the trail decays stroke by stroke, down to a visible ghost
const REDRAW = [2.3, 3.5];  // a fresh pass draws back over the ghost of the last one
const SPARK_EVERY = 0.013;  // seconds between spark births
const SPARK_LIFE = 0.85;    // longest a spark lives
const LAYERS = [
  { w: 26, c: 'rgba(255,116,32,0.6)', a: 0.13, res: 0.4 },
  { w: 10, c: 'rgba(255,176,64,0.8)', a: 0.34, res: 0.35 },
  { w: 3.4, c: 'rgba(255,240,204,1)', a: 0.98, res: 0.22 },
];
// ---------------------------------------------------------------------------------------------

// Hand-authored cursive skeleton for "love" on a 1000x420 design grid, baseline at 300.
const SKELETON = [
  // l — tall loop
  [64, 302], [74, 246], [88, 168], [102, 100], [114, 58], [126, 44], [138, 46], [146, 60], [146, 80],
  [140, 110], [128, 158], [116, 212], [106, 262], [102, 290], [104, 306], [114, 312], [128, 304],
  [142, 282], [156, 246], [168, 206],
  // o — closed oval, the exit crosses back over the bowl
  [178, 196], [196, 178], [222, 172], [252, 184], [270, 214], [272, 246], [258, 282], [232, 302],
  [204, 300], [184, 278], [174, 248], [178, 220], [190, 200], [214, 186], [240, 192], [262, 204],
  // v — one sharp V at the baseline
  [300, 262], [328, 300], [334, 306], [342, 298],
  // e — small loop with a tail along the baseline
  [380, 236], [410, 196], [428, 178], [448, 172],
  [446, 198], [428, 226], [408, 246],
  [440, 282], [478, 300], [516, 290],
  [546, 262], [560, 236],
];

const stage = document.querySelector('[data-scene]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const frac = (t, a, b) => clamp01((t - a) / (b - a));
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

let W = 2, H = 2, pts = [], N = 2, halo = null, haze = null;
let lastLabel = '';

const makeLayer = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};

function catmull(points, per) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(n - 1, i + 2)];
    for (let j = 0; j < per; j++) {
      const s = j / per, s2 = s * s, s3 = s2 * s;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * s + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * s2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * s3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * s + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * s2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * s3),
      ]);
    }
  }
  out.push([points[n - 1][0], points[n - 1][1]]);
  return out;
}

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const scale = (W * 0.46) / 496;
  const ox = W * 0.35;
  const oy = H * 0.5 - 134 * scale;
  pts = catmull(SKELETON, 8).map(([x, y]) => [ox + (x - 64) * scale, oy + (y - 44) * scale]);
  N = pts.length;
  buildHalo(); buildHaze();
}

function buildHalo() {
  halo = makeLayer(256, 256);
  const c = halo.getContext('2d');
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,244,214,0.95)');
  g.addColorStop(0.35, 'rgba(255,190,110,0.4)');
  g.addColorStop(1, 'rgba(255,160,60,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
}

function buildHaze() {
  haze = makeLayer(W * DPR, H * DPR);
  const c = haze.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = '#060505';
  c.fillRect(0, 0, W, H);
  const cx = W * 0.553, cy = H * 0.5;
  let g = c.createRadialGradient(cx, cy, 0, cx, cy, W * 0.55);
  g.addColorStop(0, 'rgba(255,140,52,0.13)');
  g.addColorStop(1, 'rgba(255,140,52,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  g = c.createRadialGradient(cx, cy, 0, cx, cy, W * 0.26);
  g.addColorStop(0, 'rgba(255,190,100,0.08)');
  g.addColorStop(1, 'rgba(255,190,100,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.38, W / 2, H / 2, Math.max(W, H) * 0.8);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.6)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
}

function drawPass(upto, d) {
  upto = Math.min(Math.max(2, upto), N - 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  for (const L of LAYERS) {
    let i = 1;
    while (i < upto) {
      const a = segAlpha(i, d, L.a, L.res);
      let j = i + 1;
      while (j < upto && segAlpha(j, d, L.a, L.res) === a) j++;
      if (a > 0.02) {
        ctx.globalAlpha = a;
        ctx.strokeStyle = L.c;
        ctx.lineWidth = L.w;
        ctx.beginPath();
        ctx.moveTo(pts[i][0], pts[i][1]);
        for (let k = i + 1; k <= j; k++) ctx.lineTo(pts[k][0], pts[k][1]);
        ctx.stroke();
      }
      i = j;
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function drawTrail(t) {
  const ph = t % LOOP;
  if (ph < HOLD_END) {
    drawPass(N, 0); // the finished script holds bright
  } else if (ph < DECAY[1]) {
    drawPass(N, frac(ph, DECAY[0], DECAY[1])); // stroke-by-stroke decay to the ghost
  } else {
    drawPass(N, 1); // the ghost of the last pass stays on the film
    const p = frac(ph, REDRAW[0], REDRAW[1]);
    drawPass(Math.max(2, Math.floor(p * (N - 1))), 0); // a fresh pass burns over it
  }
}

function segAlpha(i, d, base, res) {
  if (d <= 0) return Math.round(base * 14) / 14;
  const x = i / N;
  const k = clamp01((d - x) / 0.055);
  return Math.round((base * (1 - k) + base * res * k) * 14) / 14;
}

function drawWand(t) {
  const ph = t % LOOP;
  if (ph < REDRAW[0]) return;
  const p = frac(ph, REDRAW[0], REDRAW[1]);
  const pi = Math.min(N - 1, Math.floor(p * (N - 1)));
  const px = pts[pi][0], py = pts[pi][1];
  const ang = -0.74 + Math.sin(t * 21) * 0.03;
  const len = Math.min(W, H) * 0.16;
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#2b241d';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(4, W * 0.005);
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(214,186,140,0.35)';
  ctx.lineWidth = Math.max(1, W * 0.0015);
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.95;
  ctx.drawImage(halo, px - 40, py - 40, 80, 80);
  ctx.globalAlpha = 0.3;
  ctx.drawImage(halo, px - 110, py - 110, 220, 220);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function drawSparks(t) {
  const gEnd = Math.floor(t / SPARK_EVERY);
  const gStart = Math.max(1, Math.ceil((t - SPARK_LIFE) / SPARK_EVERY));
  ctx.globalCompositeOperation = 'lighter';
  for (let g = gStart; g <= gEnd; g++) {
    const bt = g * SPARK_EVERY;
    const age = t - bt;
    if (age <= 0) continue;
    const h1 = hash(g * 1.31), h2 = hash(g * 2.17), h3 = hash(g * 3.77), h4 = hash(g * 4.91);
    const bph = bt % LOOP;
    let bx = 0, by = 0, emit = false;
    if (bph >= REDRAW[0]) {
      // sparks burst at the fresh tip while the new pass burns in
      const pi = Math.min(N - 1, Math.floor(frac(bph, REDRAW[0], REDRAW[1]) * (N - 1)));
      bx = pts[pi][0]; by = pts[pi][1];
      emit = true;
    } else if (bph < 0.6) {
      // residual crackle along the finished line
      const pi = Math.floor(h4 * (N - 1));
      bx = pts[pi][0]; by = pts[pi][1];
      emit = true;
    }
    if (!emit) continue;
    const life = 0.35 + h3 * 0.5;
    if (age >= life) continue;
    const spd = 40 + h1 * 230;
    const ang = (h2 - 0.5) * TAU;
    const x = bx + Math.cos(ang) * spd * age;
    const y = by + Math.sin(ang) * spd * age * 0.8 + 300 * age * age;
    const k = age / life;
    const a = (1 - k) * (0.5 + 0.5 * Math.sin(age * 60 + g));
    if (a <= 0.02) continue;
    ctx.globalAlpha = Math.min(1, a * 1.4);
    ctx.fillStyle = k < 0.3 ? '#fff6df' : k < 0.65 ? '#ffcf8b' : '#ff8f4d';
    const s = 1.6 + h4 * 1.8;
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function drawEmbers(t) {
  const gEnd = Math.floor(t / 0.06);
  const gStart = Math.max(0, Math.ceil((t - 1.4) / 0.06));
  ctx.globalCompositeOperation = 'lighter';
  for (let g = gStart; g <= gEnd; g++) {
    const age = t - g * 0.06;
    const h1 = hash(g * 7.13), h2 = hash(g * 3.41);
    const life = 1.1 + h2 * 0.6;
    if (age < 0 || age > life) continue;
    const pi = Math.floor(h1 * (N - 1));
    const x = pts[pi][0] + (h2 - 0.5) * 40 + Math.sin(age * 2 + g) * 12;
    const y = pts[pi][1] - age * (26 + h1 * 60);
    ctx.globalAlpha = (1 - age / life) * 0.4;
    ctx.fillStyle = '#ffb35e';
    ctx.fillRect(x, y, 1.7, 1.7);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(haze, 0, 0, W, H);
  drawTrail(t);
  drawEmbers(t);
  drawSparks(t);
  drawWand(t);

  const ph = t % LOOP;
  let label;
  if (ph < HOLD_END) label = 'HELD BRIGHT';
  else if (ph < DECAY[1]) label = 'FADING';
  else label = `EXPOSURE ${(frac(ph, REDRAW[0], REDRAW[1]) * (REDRAW[1] - REDRAW[0])).toFixed(2)} s`;
  if (label !== lastLabel) { lastLabel = label; readout.textContent = label; }
}

async function boot() {
  try {
    await Promise.all([document.fonts.ready]);
  } catch (e) { /* nothing depends on webfonts here */ }
  layout();
  render(0);
  requestAnimationFrame(frame);
}

let t0 = 0;
function frame(now) {
  if (!t0) t0 = now;
  render(now - t0);
  requestAnimationFrame(frame);
}
boot();

let resizeRaf = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(layout);
});
