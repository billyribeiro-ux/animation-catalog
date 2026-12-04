/**
 * Metaball goo scrubbed by scroll.
 *
 * Twelve metaballs carry an implicit scalar field; each scroll progress gives the balls a
 * chapter layout — scattered cells, a merged ring with a hole in the middle, a standing
 * figure — and their positions ease toward it. Marching squares contours the field at two
 * levels every update, so the outline is a true iso-surface: balls merge, split and stretch
 * organically exactly as the scroll decides. The page is a pure function of progress and
 * redraws only when progress or size changes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 12; // sampling grid cell in px
const LEVEL = 0.5; // contour level of the goo body
const LEVEL_IN = 0.82; // inner contour level (a lighter core tone)
const WOBBLE = 0.01; // deterministic wobble amplitude, in S units
const RING_COUNT = 12; // balls on the chapter-two ring
const RING_RADIUS = 0.3; // ring radius, in S units
const RING_BALL = 0.075; // ring ball radius, in S units
const WINDOWS = [[-0.06, 0.3], [0.36, 0.62], [0.7, 1.06]]; // caption visibility windows
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const captions = [...document.querySelectorAll('[data-caption]')];
const ghost = document.querySelector('[data-ghost]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 2;
let height = 2;
let centreX = 0;
let centreY = 0;
let scaleS = 1;

const clamp01 = (t) => Math.max(0, Math.min(1, t));
const smooth01 = (t) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
const smoothStep = (t) => {
  const c = clamp01(t);
  return c * c * c * (c * (c * 6 - 15) + 10);
};

// Ball layouts per chapter: [x, y, radius] in S units relative to the frame centre.
const CELLS = [
  [-0.3, -0.12, 0.068], [0.02, -0.26, 0.056], [0.3, -0.04, 0.076],
  [-0.06, 0.16, 0.06], [0.22, 0.22, 0.052], [0.44, -0.24, 0.046],
  [-0.4, -0.3, 0.048], [-0.18, 0.3, 0.042], [0.12, 0.36, 0.04],
  [0.38, 0.14, 0.044], [-0.34, 0.08, 0.04], [0.05, -0.02, 0.036],
];
const RING = Array.from({ length: RING_COUNT }, (_, i) => {
  const a = (i / RING_COUNT) * Math.PI * 2 - Math.PI / 2;
  return [Math.cos(a) * RING_RADIUS, Math.sin(a) * RING_RADIUS * 0.92, RING_BALL];
});
const FIGURE = [
  [0, -0.36, 0.095], [0, -0.22, 0.068],
  [-0.1, -0.12, 0.07], [0.1, -0.12, 0.07],
  [0, -0.04, 0.08], [0, 0.08, 0.065],
  [-0.09, 0.18, 0.07], [0.09, 0.18, 0.07], [0, 0.2, 0.06],
  [-0.05, 0.32, 0.06], [0.05, 0.32, 0.06], [0, 0.4, 0.05],
];
const CHAPTERS = [CELLS, RING, FIGURE];

// Ball positions for a given progress: eased between chapter layouts with a small wobble.
function ballsAt(p) {
  const c = p * 2;
  const seg = Math.min(1, Math.max(0, c));
  const local = smoothStep(c - seg);
  const from = CHAPTERS[Math.min(1, Math.floor(c))];
  const to = CHAPTERS[Math.min(2, Math.floor(c) + 1)];
  const out = [];
  for (let i = 0; i < 12; i++) {
    const wobX = Math.sin(p * 24 + i * 2.399) * WOBBLE;
    const wobY = Math.cos(p * 21 + i * 1.713) * WOBBLE * 0.8;
    const a = from[i];
    const b = to[i];
    out.push([
      centreX + (a[0] + (b[0] - a[0]) * local + wobX) * scaleS,
      centreY + (a[1] + (b[1] - a[1]) * local + wobY) * scaleS,
      (a[2] + (b[2] - a[2]) * local) * scaleS,
    ]);
  }
  return out;
}

function computeField(balls, gw, gh) {
  const field = new Float32Array(gw * gh);
  const inv = balls.map((b) => 1 / (b[2] * b[2]));
  for (let j = 0; j < gh; j++) {
    const sy = j * CELL;
    for (let i = 0; i < gw; i++) {
      const sx = i * CELL;
      let v = 0;
      for (let b = 0; b < balls.length; b++) {
        const dx = sx - balls[b][0];
        const dy = sy - balls[b][1];
        v += Math.exp(-(dx * dx + dy * dy) * inv[b]);
      }
      field[j * gw + i] = v;
    }
  }
  return field;
}

// Marching squares: chain iso-line segments into closed Path2D loops.
// Grid indices are scaled by `cellPx` so the contour lands in pixel space.
function contour(field, gw, gh, level, cellPx) {
  const segs = [];
  const iso = (a, b) => (level - a) / (b - a);
  for (let y = 0; y < gh - 1; y++) {
    for (let x = 0; x < gw - 1; x++) {
      const v0 = field[y * gw + x];
      const v1 = field[y * gw + x + 1];
      const v2 = field[(y + 1) * gw + x + 1];
      const v3 = field[(y + 1) * gw + x];
      let c = 0;
      if (v0 > level) c |= 1;
      if (v1 > level) c |= 2;
      if (v2 > level) c |= 4;
      if (v3 > level) c |= 8;
      if (c === 0 || c === 15) continue;
      const T = [(x + iso(v0, v1)) * cellPx, y * cellPx];
      const R = [(x + 1) * cellPx, (y + iso(v1, v2)) * cellPx];
      const B = [(x + iso(v3, v2)) * cellPx, (y + 1) * cellPx];
      const L = [x * cellPx, (y + iso(v0, v3)) * cellPx];
      const add = (p, q) => segs.push([p[0], p[1], q[0], q[1]]);
      switch (c) {
        case 1: add(L, T); break;
        case 2: add(T, R); break;
        case 3: add(L, R); break;
        case 4: add(R, B); break;
        case 5: {
          if ((v0 + v1 + v2 + v3) / 4 > level) { add(L, T); add(R, B); }
          else { add(L, B); add(T, R); }
          break;
        }
        case 6: add(T, B); break;
        case 7: add(L, B); break;
        case 8: add(B, L); break;
        case 9: add(B, T); break;
        case 10: {
          if ((v0 + v1 + v2 + v3) / 4 > level) { add(B, R); add(T, L); }
          else { add(B, L); add(T, R); }
          break;
        }
        case 11: add(B, R); break;
        case 12: add(R, L); break;
        case 13: add(T, R); break;
        case 14: add(T, L); break;
      }
    }
  }
  const key = (x, y) => `${Math.round(x * 4)},${Math.round(y * 4)}`;
  const map = new Map();
  segs.forEach((s, i) => {
    const kA = key(s[0], s[1]);
    const kB = key(s[2], s[3]);
    if (!map.has(kA)) map.set(kA, []);
    if (!map.has(kB)) map.set(kB, []);
    map.get(kA).push(i);
    map.get(kB).push(i);
  });
  const used = new Uint8Array(segs.length);
  const paths = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const pts = [segs[i][0], segs[i][1], segs[i][2], segs[i][3]];
    let guard = 0;
    while (guard++ < 6000) {
      const tailK = key(pts[pts.length - 2], pts[pts.length - 1]);
      const cand = map.get(tailK);
      let found = -1;
      if (cand) for (const j of cand) if (!used[j]) { found = j; break; }
      if (found < 0) break;
      used[found] = 1;
      const s = segs[found];
      if (key(s[0], s[1]) === tailK) pts.push(s[2], s[3]);
      else pts.push(s[0], s[1]);
    }
    const path = new Path2D();
    path.moveTo(pts[0], pts[1]);
    for (let p = 2; p < pts.length; p += 2) path.lineTo(pts[p], pts[p + 1]);
    path.closePath();
    paths.push(path);
  }
  return paths;
}

function updateCaptions(p) {
  for (let i = 0; i < captions.length; i++) {
    const a = WINDOWS[i][0];
    const b = WINDOWS[i][1];
    const fin = smooth01((p - a) / 0.06);
    const fout = 1 - smooth01((p - b) / 0.08);
    const alpha = Math.min(fin, fout);
    const el = captions[i];
    el.style.opacity = alpha.toFixed(3);
    el.style.visibility = alpha > 0.001 ? 'visible' : 'hidden';
    el.style.transform = `translate3d(0, ${((1 - fin) * 12).toFixed(1)}px, 0)`;
  }
  const act = Math.min(2, Math.round(p * 2));
  ghost.textContent = `0${act + 1}`;
  readout.textContent = `0${act + 1} / 03`;
}

function draw(p) {
  const balls = ballsAt(p);
  const gw = Math.ceil(width / CELL) + 1;
  const gh = Math.ceil(height / CELL) + 1;
  const field = computeField(balls, gw, gh);
  const body = contour(field, gw, gh, LEVEL, CELL);
  const inner = contour(field, gw, gh, LEVEL_IN, CELL);

  ctx.clearRect(0, 0, width, height);

  // Ball centre marks: a technical trace of what the surface is made of.
  ctx.strokeStyle = 'rgba(29, 24, 16, 0.3)';
  ctx.lineWidth = 1;
  for (const b of balls) {
    ctx.beginPath();
    ctx.moveTo(b[0] - 4, b[1]);
    ctx.lineTo(b[0] + 4, b[1]);
    ctx.moveTo(b[0], b[1] - 4);
    ctx.lineTo(b[0], b[1] + 4);
    ctx.stroke();
  }

  // Drop shadow, then the ink body, its lighter core, and a coral outline.
  // Even-odd fill so the ring chapter keeps its hole: the hole contour is a separate loop.
  ctx.save();
  ctx.translate(0, 7);
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = '#1d1810';
  for (const path of body) ctx.fill(path, 'evenodd');
  ctx.restore();

  ctx.fillStyle = '#221b10';
  for (const path of body) ctx.fill(path, 'evenodd');
  ctx.fillStyle = '#453a26';
  ctx.globalAlpha = 0.9;
  for (const path of inner) ctx.fill(path, 'evenodd');
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(228, 87, 46, 0.85)';
  ctx.lineWidth = 1.5;
  for (const path of body) ctx.stroke(path);
}

function layout() {
  width = Math.max(2, window.innerWidth);
  height = Math.max(2, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  centreX = width * 0.54;
  centreY = height * 0.48;
  scaleS = Math.min(width * 0.62, height * 0.86);
}

let progress = -1;
let currentProgress = 0;
function render(p) {
  if (Math.abs(p - progress) < 0.0004) return;
  progress = p;
  draw(p);
  updateCaptions(p);
  fill.style.transform = `scaleX(${p.toFixed(4)})`;
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    currentProgress = self.progress;
    render(currentProgress);
  },
});

window.addEventListener('resize', () => {
  layout();
  progress = -1;
  render(currentProgress);
});

layout();
render(0);
