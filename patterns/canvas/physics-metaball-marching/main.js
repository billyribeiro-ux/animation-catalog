/**
 * 2D metaballs with a marching-squares contour. Seven sources wander on smooth
 * deterministic paths around a shared centre whose "breath" periodically gathers them
 * into one pool and lets them drift apart. The field is sampled on an 8px grid,
 * marching squares extracts line segments per cell (with the saddle ambiguity resolved
 * by the cell-centre value), the segments are chained into closed loops, and the loops
 * are filled, given an inner topographic contour at a second iso level, and stroked.
 * The field fades to zero near the canvas edges so every loop closes inside the frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 8;           // CSS px per field cell
const ISO = 1;            // outer contour level
const ISO_INNER = 1.55;   // inner topographic contour level
const EDGE_PAD = 110;     // px over which the field fades to zero at the canvas edge
const BREATH = 0.3;       // rad/s of the gather-scatter breath
const SPEEDS = [0.31, 0.24, 0.27, 0.21, 0.35, 0.26, 0.29]; // wander angular speed per ball
const RADII = [46, 34, 52, 30, 40, 36, 44];   // field radii at unit scale, px
const ORBITS = [150, 210, 90, 250, 180, 230, 120]; // wander orbit radii at unit scale, px
const FILL = '#1a1e26';
const CONTOUR = '#ff5a1f';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const loopsEl = document.querySelector('[data-loops]');
const cellsEl = document.querySelector('[data-cells]');
const gatherEl = document.querySelector('[data-gather]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Corner bits: 1 = TL, 2 = TR, 4 = BR, 8 = BL. Edges: 0 top, 1 right, 2 bottom, 3 left.
const CASE_TABLE = [
  [],
  [3, 0],
  [0, 1],
  [3, 1],
  [1, 2],
  [3, 0, 1, 2], // saddle: resolved by the centre value
  [0, 2],
  [3, 2],
  [2, 3],
  [0, 2],
  [0, 1, 2, 3], // saddle: resolved by the centre value
  [1, 2],
  [1, 3],
  [0, 1],
  [3, 0],
  [],
];

function makeGlow(diameter, stops) {
  const c = document.createElement('canvas');
  c.width = diameter;
  c.height = diameter;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(diameter / 2, diameter / 2, 0, diameter / 2, diameter / 2, diameter / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, diameter, diameter);
  return c;
}

const coreSprite = makeGlow(160, [
  [0, 'rgba(255, 190, 150, 0.95)'],
  [0.45, 'rgba(255, 150, 100, 0.4)'],
  [1, 'rgba(255, 120, 70, 0)'],
]);

let w = 1;
let h = 1;
let unit = 1;
let cols = 2;
let rows = 2;
let hCount = 0;
let field = new Float32Array(9);
let segE1 = new Int32Array(4);
let segE2 = new Int32Array(4);
let segPX = new Float32Array(8);
let segPY = new Float32Array(8);
let segCount = 0;
let maxSegs = 0;
let visited = new Uint8Array(4);
let bucketHead = new Int32Array(4);
let bucketNext = new Int32Array(4);
let totalEdges = 0;
let builtKey = '';

const BALLS = RADII.length;
const bx = new Float64Array(BALLS);
const by = new Float64Array(BALLS);
const br2 = new Float64Array(BALLS);
let gather = 0.5;
let simT = 0;

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.2, Math.min(w / 1280, h / 720)));
  cols = Math.max(2, Math.ceil(w / CELL));
  rows = Math.max(2, Math.ceil(h / CELL));
  const key = `${cols}x${rows}`;
  if (key !== builtKey) {
    builtKey = key;
    field = new Float32Array((cols + 1) * (rows + 1));
    hCount = cols * (rows + 1);
    totalEdges = hCount + (cols + 1) * rows;
    maxSegs = cols * rows * 2 + 16;
    segE1 = new Int32Array(maxSegs);
    segE2 = new Int32Array(maxSegs);
    segPX = new Float32Array(maxSegs * 2);
    segPY = new Float32Array(maxSegs * 2);
    visited = new Uint8Array(maxSegs);
    bucketHead = new Int32Array(totalEdges);
    bucketNext = new Int32Array(maxSegs * 2);
    cellsEl.textContent = ((cols + 1) * (rows + 1)).toLocaleString('en-US');
  }
}

function computeField() {
  gather = 0.5 + 0.5 * Math.sin(simT * BREATH);
  const cx = w * 0.58;
  const cy = h * 0.56;
  for (let b = 0; b < BALLS; b++) {
    const rad = ORBITS[b] * unit * (1.15 - 0.75 * gather);
    bx[b] = cx + Math.cos(simT * SPEEDS[b] + b * 2.1) * rad;
    by[b] = cy + Math.sin(simT * SPEEDS[b] * 1.18 + b * 1.3) * rad * 0.62;
    br2[b] = (RADII[b] * unit) * (RADII[b] * unit);
  }
  let fi = 0;
  for (let iy = 0; iy <= rows; iy++) {
    const y = iy * CELL;
    const ey = Math.min(y, h - y) / EDGE_PAD;
    for (let ix = 0; ix <= cols; ix++, fi++) {
      const x = ix * CELL;
      const ex = Math.min(x, w - x) / EDGE_PAD;
      let k = Math.min(1, ex, ey);
      k = k * k * (3 - 2 * k);
      let f = 0;
      for (let b = 0; b < BALLS; b++) {
        const dx = x - bx[b];
        const dy = y - by[b];
        f += br2[b] / (dx * dx + dy * dy + 40);
      }
      field[fi] = f * k;
    }
  }
}

function safeT(num, den) {
  if (den > -1e-9 && den < 1e-9) return 0.5;
  const t = num / den;
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

function march(iso) {
  segCount = 0;
  for (let iy = 0; iy < rows; iy++) {
    const base = iy * (cols + 1);
    for (let ix = 0; ix < cols; ix++) {
      const i00 = base + ix;
      const v00 = field[i00];
      const v10 = field[i00 + 1];
      const v01 = field[i00 + cols + 1];
      const v11 = field[i00 + cols + 2];
      let code = 0;
      if (v00 > iso) code |= 1;
      if (v10 > iso) code |= 2;
      if (v11 > iso) code |= 4;
      if (v01 > iso) code |= 8;
      if (code === 0 || code === 15) continue;
      let pairs;
      if (code === 5) {
        pairs = (v00 + v10 + v01 + v11) * 0.25 > iso ? CASE_TABLE[10] : CASE_TABLE[5];
      } else if (code === 10) {
        pairs = (v00 + v10 + v01 + v11) * 0.25 > iso ? CASE_TABLE[5] : CASE_TABLE[10];
      } else {
        pairs = CASE_TABLE[code];
      }
      const x = ix * CELL;
      const y = iy * CELL;
      for (let p = 0; p < pairs.length; p += 2) {
        if (segCount >= maxSegs) break;
        const s = segCount++;
        const e1 = pairs[p];
        const e2 = pairs[p + 1];
        // Grid-edge ids, shared between neighbouring cells so segments can be chained.
        segE1[s] = e1 === 0 ? iy * cols + ix : e1 === 2 ? (iy + 1) * cols + ix : e1 === 3 ? hCount + iy * (cols + 1) + ix : hCount + iy * (cols + 1) + ix + 1;
        segE2[s] = e2 === 0 ? iy * cols + ix : e2 === 2 ? (iy + 1) * cols + ix : e2 === 3 ? hCount + iy * (cols + 1) + ix : hCount + iy * (cols + 1) + ix + 1;
        let t;
        if (e1 === 0) {
          t = safeT(iso - v00, v10 - v00);
          segPX[s * 2] = x + t * CELL;
          segPY[s * 2] = y;
        } else if (e1 === 1) {
          t = safeT(iso - v10, v11 - v10);
          segPX[s * 2] = x + CELL;
          segPY[s * 2] = y + t * CELL;
        } else if (e1 === 2) {
          t = safeT(iso - v01, v11 - v01);
          segPX[s * 2] = x + t * CELL;
          segPY[s * 2] = y + CELL;
        } else {
          t = safeT(iso - v00, v01 - v00);
          segPX[s * 2] = x;
          segPY[s * 2] = y + t * CELL;
        }
        if (e2 === 0) {
          t = safeT(iso - v00, v10 - v00);
          segPX[s * 2 + 1] = x + t * CELL;
          segPY[s * 2 + 1] = y;
        } else if (e2 === 1) {
          t = safeT(iso - v10, v11 - v10);
          segPX[s * 2 + 1] = x + CELL;
          segPY[s * 2 + 1] = y + t * CELL;
        } else if (e2 === 2) {
          t = safeT(iso - v01, v11 - v01);
          segPX[s * 2 + 1] = x + t * CELL;
          segPY[s * 2 + 1] = y + CELL;
        } else {
          t = safeT(iso - v00, v01 - v00);
          segPX[s * 2 + 1] = x;
          segPY[s * 2 + 1] = y + t * CELL;
        }
      }
    }
  }
}

// Chain segments sharing grid edges into closed loops; returns a Path2D and loop count.
// Both endpoints of every segment are indexed, since either side may be the one shared
// with the continuation segment.
function chain() {
  bucketHead.fill(-1);
  let slot = 0;
  for (let s = 0; s < segCount; s++) {
    bucketNext[slot] = bucketHead[segE1[s]];
    bucketHead[segE1[s]] = slot;
    slot++;
    bucketNext[slot] = bucketHead[segE2[s]];
    bucketHead[segE2[s]] = slot;
    slot++;
  }
  visited.fill(0, 0, segCount);
  const path = new Path2D();
  let loops = 0;
  for (let s0 = 0; s0 < segCount; s0++) {
    if (visited[s0]) continue;
    visited[s0] = 1;
    loops++;
    const startEdge = segE1[s0];
    let curEdge = segE2[s0];
    path.moveTo(segPX[s0 * 2], segPY[s0 * 2]);
    path.lineTo(segPX[s0 * 2 + 1], segPY[s0 * 2 + 1]);
    let guard = maxSegs + 2;
    while (curEdge !== startEdge && guard-- > 0) {
      let next = -1;
      let t = bucketHead[curEdge];
      while (t !== -1) {
        const seg = t >> 1;
        if (!visited[seg]) {
          next = seg;
          break;
        }
        t = bucketNext[t];
      }
      if (next === -1) break;
      visited[next] = 1;
      if (segE1[next] === curEdge) {
        path.lineTo(segPX[next * 2 + 1], segPY[next * 2 + 1]);
        curEdge = segE2[next];
      } else {
        path.lineTo(segPX[next * 2], segPY[next * 2]);
        curEdge = segE1[next];
      }
    }
    path.closePath();
  }
  return { path, loops };
}

function render() {
  computeField();
  march(ISO);
  const outer = chain();
  march(ISO_INNER);
  const inner = chain();

  ctx.fillStyle = '#f2ecdf';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = FILL;
  ctx.fill(outer.path, 'evenodd');

  ctx.save();
  ctx.clip(outer.path, 'evenodd');
  ctx.globalCompositeOperation = 'lighter';
  for (let b = 0; b < BALLS; b++) {
    const size = RADII[b] * unit * 1.5;
    ctx.drawImage(coreSprite, bx[b] - size / 2, by[b] - size / 2, size, size);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(242, 236, 223, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke(inner.path);
  ctx.restore();

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = CONTOUR;
  ctx.lineWidth = 2;
  ctx.stroke(outer.path);

  ctx.fillStyle = 'rgba(255, 138, 84, 0.95)';
  for (let b = 0; b < BALLS; b++) {
    ctx.beginPath();
    ctx.arc(bx[b], by[b], 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  loopsEl.textContent = String(outer.loops);
  gatherEl.textContent = `${Math.round(gather * 100)}%`;
}

layout();
render();

let last = performance.now();
function frame(now) {
  const dtWall = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  simT += dtWall;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
