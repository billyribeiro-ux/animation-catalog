/**
 * Topographic contour fill. A value-noise elevation field (with a little domain warp so
 * the lines wobble like a real map) is contoured with marching squares into iso-lines.
 * The lines render faintly across the whole page and dense, colour-ramped and clipped to
 * the letterforms on top of that. Scrolling drifts the field upward, so the contour
 * levels slide through the type like an elevation map being raised.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'TERRAIN';
const SCRUB = 1.1; // seconds the contours lag behind the scroll
const DRIFT = 0.85; // fraction of the stage height the field slides by 100% scroll
const CELL = 9; // marching-squares cell size, px
const LEVELS = 15; // number of contour levels between the elevation bounds
const INDEX_EVERY = 4; // every Nth level is drawn as a heavier index contour
const FEATURE = 240; // px per unit of base noise; larger means broader hills
const WARP = 64; // px of domain warp, gives the lines their organic wobble
const ELEV_MIN = 204; // metres at the lowest contour
const ELEV_MAX = 1108; // metres at the highest contour
const PAPER = '#ece5d4';
const TINT = '#d8caa8'; // the slightly darker paper inside the letterforms
const FAINT = 'rgba(122, 108, 84, 0.18)';
const EDGE = 'rgba(87, 80, 63, 0.45)';
const RAMP = ['#8d7d60', '#96794f', '#a37a41', '#ad7836', '#b57a2e', '#bb7c28', '#c07f24', '#c48422', '#c78923', '#ca8f27', '#cc962e', '#ce9e38', '#d0a644', '#d2ad52', '#d4b462'];
// ---------------------------------------------------------------------------------------------

// Marching squares: which edge pairs to draw for each 4-bit inside/outside case.
// Corners a=TL(1) b=TR(2) c=BR(4) d=BL(8); edges 0=top 1=right 2=bottom 3=left.
const SEGMENTS = [
  [], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 0], [1, 2]], [[0, 2]], [[3, 2]],
  [[3, 2]], [[0, 2]], [[0, 1], [2, 3]], [[1, 2]], [[3, 1]], [[0, 1]], [[3, 0]], [],
];

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const strong = document.createElement('canvas');
const strongCtx = strong.getContext('2d');
const letters = document.createElement('canvas');
const lettersCtx = letters.getContext('2d');
const elevEl = document.querySelector('[data-elev]');
const fillEl = document.querySelector('[data-fill]');
const legendEl = document.querySelector('[data-legend]');
const state = { progress: 0 };
let dirty = true;
let width = 1;
let height = 1;
let dpr = 1;
let cols = 0;
let rows = 0;
let field = null;
let wordSize = 100;
const wordX = () => width / 2;
const wordY = () => height * 0.485 + wordSize * 0.355;

const fontAt = (size) => `900 ${size}px "Mona Sans Var", "Inter Var", sans-serif`;

function hash2(ix, iy) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}

function valueNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y) {
  return (
    valueNoise(x, y) * 0.58 +
    valueNoise(x * 2.03 + 11.7, y * 2.03 + 5.3) * 0.28 +
    valueNoise(x * 4.1 + 23.4, y * 4.1 + 17.9) * 0.14
  );
}

// Elevation in [-1, 1] at a page pixel, with the drift pushing the field upward.
function elevAt(px, py, drift) {
  const warpX = (fbm(px / (FEATURE * 1.7) + 31.7, py / (FEATURE * 1.7)) - 0.5) * WARP;
  const warpY = (fbm(px / (FEATURE * 1.7) + 3.1, py / (FEATURE * 1.7) + 8.8) - 0.5) * WARP;
  const sx = px + warpX;
  const sy = py + warpY + drift;
  return fbm(sx / FEATURE, sy / FEATURE) * 2 - 1;
}

let fieldMin = -1;
let fieldMax = 1;

function buildField(drift) {
  fieldMin = Infinity;
  fieldMax = -Infinity;
  for (let r = 0; r < rows; r++) {
    const base = r * cols;
    for (let c = 0; c < cols; c++) {
      const v = elevAt(c * CELL, r * CELL, drift);
      field[base + c] = v;
      if (v < fieldMin) fieldMin = v;
      if (v > fieldMax) fieldMax = v;
    }
  }
}

function edgePoint(edge, va, vb, vc, vd, x0, x1, y0, y1, level) {
  let t;
  if (edge === 0) {
    const d = vb - va;
    t = d ? Math.min(1, Math.max(0, (level - va) / d)) : 0.5;
    return [x0 + t * CELL, y0];
  }
  if (edge === 1) {
    const d = vc - vb;
    t = d ? Math.min(1, Math.max(0, (level - vb) / d)) : 0.5;
    return [x1, y0 + t * CELL];
  }
  if (edge === 2) {
    const d = vc - vd;
    t = d ? Math.min(1, Math.max(0, (level - vd) / d)) : 0.5;
    return [x0 + t * CELL, y1];
  }
  const d = vd - va;
  t = d ? Math.min(1, Math.max(0, (level - va) / d)) : 0.5;
  return [x0, y0 + t * CELL];
}

function contourPaths() {
  // Spread the levels across the field's actual range so every level is crossed and the
  // contour set stays dense wherever the noise happens to sit.
  const lo = fieldMin + (fieldMax - fieldMin) * 0.05;
  const hi = fieldMax - (fieldMax - fieldMin) * 0.05;
  const out = [];
  for (let li = 0; li < LEVELS; li++) {
    const level = lo + (hi - lo) * (li / (LEVELS - 1));
    const path = new Path2D();
    for (let r = 0; r < rows - 1; r++) {
      const base = r * cols;
      const y0 = r * CELL;
      const y1 = (r + 1) * CELL;
      for (let c = 0; c < cols - 1; c++) {
        const va = field[base + c];
        const vb = field[base + c + 1];
        const vc = field[base + cols + c + 1];
        const vd = field[base + cols + c];
        let id = 0;
        if (va > level) id |= 1;
        if (vb > level) id |= 2;
        if (vc > level) id |= 4;
        if (vd > level) id |= 8;
        if (id === 0 || id === 15) continue;
        const x0 = c * CELL;
        const x1 = (c + 1) * CELL;
        const segs = SEGMENTS[id];
        for (let si = 0; si < segs.length; si++) {
          const pa = edgePoint(segs[si][0], va, vb, vc, vd, x0, x1, y0, y1, level);
          const pb = edgePoint(segs[si][1], va, vb, vc, vd, x0, x1, y0, y1, level);
          path.moveTo(pa[0], pa[1]);
          path.lineTo(pb[0], pb[1]);
        }
      }
    }
    out.push(path);
  }
  return out;
}

function fitWord() {
  lettersCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  lettersCtx.clearRect(0, 0, width, height);
  const probe = 100;
  lettersCtx.font = fontAt(probe);
  const w = lettersCtx.measureText(WORD).width || 1;
  wordSize = Math.min((probe * (width * 0.86)) / w, height * 0.34);
  lettersCtx.font = fontAt(wordSize);
  lettersCtx.textAlign = 'center';
  lettersCtx.textBaseline = 'alphabetic';
  lettersCtx.fillStyle = '#ffffff';
  lettersCtx.fillText(WORD, wordX(), wordY());
  dirty = true;
}

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  strong.width = canvas.width;
  strong.height = canvas.height;
  strongCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  letters.width = canvas.width;
  letters.height = canvas.height;
  cols = Math.ceil(width / CELL) + 1;
  rows = Math.ceil(height / CELL) + 1;
  field = new Float32Array(cols * rows);
  fitWord();
}

function draw() {
  dirty = false;
  const drift = state.progress * height * DRIFT;
  buildField(drift);
  const paths = contourPaths();

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  // Faint contours across the whole sheet.
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = FAINT;
  for (let li = 0; li < LEVELS; li++) ctx.stroke(paths[li]);

  // Letterform paper, then the strong ramped contours clipped to the type.
  ctx.fillStyle = TINT;
  ctx.font = fontAt(wordSize);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(WORD, wordX(), wordY());

  strongCtx.clearRect(0, 0, width, height);
  for (let li = 0; li < LEVELS; li++) {
    strongCtx.lineWidth = li % INDEX_EVERY === 2 ? 3.2 : 1.7;
    strongCtx.strokeStyle = RAMP[li];
    strongCtx.stroke(paths[li]);
  }
  strongCtx.globalCompositeOperation = 'destination-in';
  strongCtx.drawImage(letters, 0, 0, width, height);
  strongCtx.globalCompositeOperation = 'source-over';
  ctx.drawImage(strong, 0, 0, width, height);

  // A hairline parcel boundary around each letter.
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = EDGE;
  ctx.strokeText(WORD, wordX(), wordY());
}

function frame() {
  if (dirty) draw();
  requestAnimationFrame(frame);
}

// Legend: four sample levels with their mapped elevations.
[1, 5, 9, 13].forEach((li) => {
  const metres = Math.round(ELEV_MIN + ((li + 1) / LEVELS) * (ELEV_MAX - ELEV_MIN));
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = `<i style="border-color:${RAMP[li]}"></i><span>${metres} m</span>`;
  legendEl.appendChild(row);
});

gsap.to(state, {
  progress: 1,
  ease: 'none',
  // The scrubbed value keeps easing for SCRUB seconds after the scroll event, so the
  // redraw flag must be raised from the tween itself on every tick the value moves.
  onUpdate() {
    dirty = true;
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      elevEl.textContent = String(Math.round(ELEV_MIN + self.progress * (ELEV_MAX - ELEV_MIN))).padStart(4, '0');
      gsap.set(fillEl, { scaleX: self.progress });
    },
  },
});

layout();
document.fonts.ready.then(fitWord);
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
