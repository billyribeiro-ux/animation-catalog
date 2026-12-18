/**
 * Teacup ring stain layers.
 *
 * The scroll lays down cup rings of tannin on a cream sheet: a coarse pass of broad rings
 * first, then a fine pass whose density, size and darkness are quantised into the four
 * tone bands of the photograph, each ring a band of amber with a feathered bleed and a
 * dark rim. Overpasses build up (multiply blend) until the ringed field resolves into the
 * sepia photograph — the pale sky left nearly unstained, salmon, rust and dark hills each
 * stepping darker with their own ring texture, the wavy ridge lines reading as the
 * boundaries between bands. The fine pass lays palest band first, top to bottom, so the
 * mid-build sheet already foreshadows the picture. Rings only accumulate, so the sheet is
 * drawn incrementally — new rings are painted onto a persistent canvas.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PHOTO = '/assets/abstract-05.jpg';
const SEED = 7; // ring jitter and shuffle seed
const GRID_W = 36; // sampling grid across the sheet
const GRID_H = 26;
const COARSE_STEP = 4; // cells between coarse ring centres
const COARSE_END = 0.42; // scroll progress when the coarse pass is fully down
const FINE_START = 0.3; // scroll progress when the fine pass begins
const FINE_END = 0.96; // scroll progress when the fine pass completes
const TONE_STEPS = 4; // tone map quantised into this many bands (the photograph's four tones)
const FINE_BANDS = [ // per band, palest first: [share of cells kept, radius in cells, ink]
  [0.34, 0.6, 0.05], // pale sky — sparse faint rings, the sheet left bare
  [0.58, 0.82, 0.11], // salmon — more, broader rings
  [0.72, 0.68, 0.24], // rust — denser but smaller and darker
  [0.98, 0.6, 0.38], // dark hills — fewest overlaps: small dark rings, dark rims
];
const COARSE_BANDS = [ // per band, palest first: [radius in cells, ink]
  [1.6, 0.05],
  [2.0, 0.1],
  [1.7, 0.18],
  [1.5, 0.32],
];
const TONE_GAMMA = 0.7; // contrast curve on the sampled tone map (<1 darkens the mids)
const ANALYSIS_W = 480; // px width of the photograph scan
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const ringNum = document.querySelector('[data-ring-num]');
const ringBar = document.querySelector('[data-ring-bar]');
const tanninNum = document.querySelector('[data-tannin-num]');
const tanninBar = document.querySelector('[data-tannin-bar]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
// The tone map quantised into TONE_STEPS bands: every cell in a band shares the same ring
// size, count and ink, so the photograph's wavy ridge lines read as the band boundaries.
const bandOf = (t) => Math.min(TONE_STEPS - 1, Math.round(t * (TONE_STEPS - 1)));

let W = 1;
let H = 1;
let rings = [];
let coarseCount = 0;
let built = false;
let drawn = 0;
let progress = 0;

function layout() {
  const box = sheet.getBoundingClientRect();
  W = Math.max(2, box.width);
  H = Math.max(2, box.height);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// Per-cell tone of the photograph (0 = palest, 1 = deepest), cover-fitted to the sheet.
function sampleField(img) {
  const ah = Math.max(2, Math.round(ANALYSIS_W * (GRID_H / GRID_W)));
  const off = document.createElement('canvas');
  off.width = ANALYSIS_W;
  off.height = ah;
  const o = off.getContext('2d', { willReadFrequently: true });
  const s = Math.max(ANALYSIS_W / img.width, ah / img.height);
  o.drawImage(img, (ANALYSIS_W - img.width * s) / 2, (ah - img.height * s) / 2, img.width * s, img.height * s);
  const data = o.getImageData(0, 0, ANALYSIS_W, ah).data;
  const field = new Float32Array(GRID_W * GRID_H);
  const cw = ANALYSIS_W / GRID_W;
  const ch = ah / GRID_H;
  for (let cy = 0; cy < GRID_H; cy++) {
    for (let cx = 0; cx < GRID_W; cx++) {
      let sum = 0;
      let n = 0;
      for (let sy = 0.25; sy < 1; sy += 0.5) {
        for (let sx = 0.25; sx < 1; sx += 0.5) {
          const px = Math.min(ANALYSIS_W - 1, Math.round((cx + sx) * cw));
          const py = Math.min(ah - 1, Math.round((cy + sy) * ch));
          const i = (py * ANALYSIS_W + px) * 4;
          sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          n++;
        }
      }
      field[cy * GRID_W + cx] = sum / n / 255;
    }
  }
  // Normalise against the photo's own range so its palest cell maps to 0 and its darkest
  // to 1, then curve the mids down — the tone map must span the full ink range.
  let lo = 1;
  let hi = 0;
  for (let i = 0; i < field.length; i++) {
    if (field[i] < lo) lo = field[i];
    if (field[i] > hi) hi = field[i];
  }
  const span = Math.max(0.06, hi - lo);
  for (let i = 0; i < field.length; i++) {
    field[i] = Math.pow(clamp01((hi - field[i]) / span), TONE_GAMMA);
  }
  return field;
}

function buildRings(img) {
  const field = sampleField(img);
  const lum = (cx, cy) => field[cy * GRID_W + cx];
  const coarse = [];
  for (let cy = 0; cy < GRID_H; cy += COARSE_STEP) {
    for (let cx = 0; cx < GRID_W; cx += COARSE_STEP) {
      const px = Math.min(GRID_W - 1, Math.max(1, cx + COARSE_STEP / 2 + (rnd() - 0.5) * 2.6));
      const py = Math.min(GRID_H - 1, Math.max(1, cy + COARSE_STEP / 2 + (rnd() - 0.5) * 2.6));
      const [cr, ca] = COARSE_BANDS[bandOf(lum(Math.round(px), Math.round(py)))];
      coarse.push({
        x: px / GRID_W,
        y: py / GRID_H,
        r: (cr + (rnd() - 0.5) * 0.8) / GRID_W,
        a: ca,
      });
    }
  }
  const fine = [];
  for (let cy = 0; cy < GRID_H; cy++) {
    for (let cx = 0; cx < GRID_W; cx++) {
      const px = Math.min(GRID_W - 0.5, Math.max(0.5, cx + 0.5 + (rnd() - 0.5) * 1.2));
      const py = Math.min(GRID_H - 0.5, Math.max(0.5, cy + 0.5 + (rnd() - 0.5) * 1.2));
      // Each band keeps its own share of cells, ring size and ink, so the tone steps read
      // band by band; darker bands drop their radius to keep single rims legible.
      const b = bandOf(lum(cx, cy));
      const [keep, fr, fa] = FINE_BANDS[b];
      if (rnd() < keep) {
        fine.push({
          x: px / GRID_W,
          y: py / GRID_H,
          r: (fr + (rnd() - 0.5) * 0.45) / GRID_W,
          a: fa,
          band: b,
        });
      }
    }
  }
  // The first pour: the coarse ring nearest the sheet centre leads the pile.
  let pour = 0;
  let best = Infinity;
  coarse.forEach((r, i) => {
    const d = (r.x - 0.5) ** 2 + (r.y - 0.48) ** 2;
    if (d < best) {
      best = d;
      pour = i;
    }
  });
  const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  };
  const rest = coarse.slice();
  rest.splice(rest.indexOf(coarse[pour]), 1);
  shuffle(rest);
  // The fine pass builds tone with position: palest band first, each band top to bottom,
  // so the mid-build sheet already foreshadows the picture — light top, dark bottom rising.
  fine.sort((a, b) => a.band - b.band || a.y - b.y || a.x - b.x);
  return { rings: [coarse[pour], ...rest, ...fine], coarseCount: coarse.length, fineCount: fine.length };
}

function paintPaper() {
  ctx.clearRect(0, 0, W, H);
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = `rgba(122, 92, 44, ${(0.04 + rnd() * 0.05).toFixed(3)})`;
    ctx.fillRect(rnd() * W, rnd() * H, 1.4, 1.4);
  }
}

// One ring: a feathered bleed, a tannin body band and a dark rim, multiplied onto the sheet.
function paintRing(r) {
  const X = r.x * W;
  const Y = r.y * H;
  const R = r.r * W;
  ctx.globalCompositeOperation = 'multiply';
  ctx.strokeStyle = `rgba(192, 144, 85, ${(r.a * 0.28).toFixed(3)})`;
  ctx.lineWidth = R * 0.85;
  ctx.beginPath();
  ctx.arc(X, Y, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(143, 92, 38, ${r.a.toFixed(3)})`;
  ctx.lineWidth = Math.max(1.1, R * 0.42);
  ctx.beginPath();
  ctx.arc(X, Y, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(74, 43, 14, ${Math.min(0.7, r.a * 1.4).toFixed(3)})`;
  ctx.lineWidth = Math.max(1, W * 0.0024);
  ctx.beginPath();
  ctx.arc(X, Y, R + ctx.lineWidth * 0.9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
}

function countAt(p) {
  if (!built) return 0;
  const coarse = 1 + Math.round((coarseCount - 1) * clamp01(p / COARSE_END));
  const fine = Math.round((rings.length - coarseCount) * clamp01((p - FINE_START) / (FINE_END - FINE_START)));
  return Math.min(rings.length, coarse + fine);
}

function draw() {
  const p = clamp01(progress);
  const target = countAt(p);
  if (target < drawn) {
    paintPaper();
    drawn = 0;
  }
  for (let i = drawn; i < target; i++) paintRing(rings[i]);
  drawn = target;
  if (built) {
    const share = rings.length ? target / rings.length : 0;
    ringNum.textContent = `${String(target).padStart(4, '0')} / ${rings.length}`;
    ringBar.style.transform = `scaleX(${share.toFixed(3)})`;
    tanninNum.textContent = `${String(Math.round(share * 100)).padStart(3, '0')}%`;
    tanninBar.style.transform = `scaleX(${share.toFixed(3)})`;
  }
}

layout();
paintPaper();
draw();

const img = new Image();
img.onload = () => {
  const builtRings = buildRings(img);
  rings = builtRings.rings;
  coarseCount = builtRings.coarseCount;
  built = true;
  paintPaper();
  drawn = 0;
  draw();
};
img.src = PHOTO;

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
    draw();
  },
});

window.addEventListener('resize', () => {
  layout();
  paintPaper();
  drawn = 0;
  draw();
});
