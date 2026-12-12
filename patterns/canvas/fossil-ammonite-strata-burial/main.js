/**
 * Fossil ammonite in strata. Scroll drives three acts: silt settles over the shell grain
 * by grain, calcite mineralises the chamber septa one by one, then erosion strips the
 * overburden and reveals the saw-cut, chambered cross-section. Every frame is a pure
 * function of scroll progress; spiral, ribs, septa and strata geometry are prerendered
 * once per layout, so the frame loop only blits sprites and strokes a few lines.
 */

// --- Tunables ---------------------------------------------------------------------------------
const P_SILT = 0.34;       // scroll progress where the settling-silt act ends
const P_MINERAL = 0.68;    // progress where the mineralisation act ends (the cut runs to 1)
const WHORLS = 5.4;        // whorls in the ammonite spiral
const TUBE = 0.5;          // shell tube width as a share of the coil radius
const SEAM_DEG = 12;       // degrees between two chamber septa
const GRAINS = 340;        // falling silt grains during the first act
const START_TOP = 0.62;    // sediment surface when the page opens, share of viewport height
const BURIAL_TOP = 0.44;   // sediment surface at full burial
const ERODE_TOP = 0.5;     // sediment surface once erosion has stripped the overburden
const SHELL_R = 0.26;      // coil radius as a share of the viewport height
// ---------------------------------------------------------------------------------------------

const PAL = {
  sky: '#efe9da',
  sea0: '#cfd9cf',
  sea1: '#e2ddc9',
  bands: ['#e7dcbb', '#ddcfa7', '#d0bf90', '#c3ae7d', '#b49b6b', '#a4885a', '#93754c', '#82623f', '#6f5234'],
  pearl: '#ece4d2',
  rib: 'rgba(120,102,74,0.5)',
  groove: 'rgba(90,74,52,0.28)',
  rim: 'rgba(96,78,54,0.5)',
  stoneTint: 'rgba(146,116,80,0.9)',
  seam: '#cf9b3f',
  cellA: '#f3ead2',
  cellB: '#e4d6b3',
  wall: '#77624a',
  slab: 'rgba(243,237,222,0.92)',
  silt: ['#a89a78', '#8f8262', '#c2b494'],
};
const STAGES = ['I · settling silt', 'II · mineralisation', 'III · erosion'];

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth01 = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const labelEl = document.querySelector('[data-stage-label]');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');

let W = 1;
let H = 1;
let DPR = 1;
let cx = 0;
let cy = 0;
let Rext = 0;
let shellBase = null;
let shellWork = null;
let cellsSprite = null;
let spSize = 0;
let spOx = 0;
let spOy = 0;
let seamPts = [];
let grainX = null;
let grainY0 = null;
let grainTf = null;
let grainSp = null;
let grainSz = null;
let grainTone = null;
let bands = [];
let talus = [];
let slabX0 = 0;
let slabX1 = 0;
let seaGrad = null;
let progress = 0;
let dirty = true;
let lastLabel = '';

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildScene();
  dirty = true;
}

function buildScene() {
  let seed = 1101;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };

  cx = W * 0.635;
  cy = H * 0.52;
  Rext = H * SHELL_R * 1.25;

  const TH_MAX = WHORLS * Math.PI * 2;
  const R_MIN = 0.1;
  const kk = Math.log(1 / R_MIN) / TH_MAX;
  const GROWTH = Math.exp(2 * Math.PI * kk);
  const rAt = (th) => Rext * R_MIN * Math.exp(kk * th);
  const outerAt = (r) => r * (1 + TUBE / 2);
  const innerAt = (r) => Math.max(r * (1 - TUBE / 2), ((r / GROWTH) * (1 + TUBE / 2)) - 2);
  const STEPS = 780;

  spSize = Math.ceil(outerAt(Rext) * 2 + 12);
  spOx = Math.round(cx - spSize / 2);
  spOy = Math.round(cy - spSize / 2);
  const half = spSize / 2;

  // Exterior shell sprite: one filled band along the spiral, a groove on the whorl
  // contacts, a rim line and ribs every eight degrees.
  shellBase = document.createElement('canvas');
  shellBase.width = spSize;
  shellBase.height = spSize;
  const s = shellBase.getContext('2d');
  const band = new Path2D();
  for (let i = 0; i <= STEPS; i++) {
    const th = (i / STEPS) * TH_MAX;
    const r = outerAt(rAt(th));
    const x = half + Math.cos(th) * r;
    const y = half + Math.sin(th) * r;
    if (i === 0) band.moveTo(x, y);
    else band.lineTo(x, y);
  }
  for (let i = STEPS; i >= 0; i--) {
    const th = (i / STEPS) * TH_MAX;
    const r = innerAt(rAt(th));
    band.lineTo(half + Math.cos(th) * r, half + Math.sin(th) * r);
  }
  band.closePath();
  s.fillStyle = PAL.pearl;
  s.fill(band);
  s.beginPath();
  for (let i = 0; i <= STEPS; i++) {
    const th = (i / STEPS) * TH_MAX;
    const r = innerAt(rAt(th));
    const x = half + Math.cos(th) * r;
    const y = half + Math.sin(th) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.strokeStyle = PAL.groove;
  s.lineWidth = 1.6;
  s.stroke();
  s.beginPath();
  for (let i = 0; i <= STEPS; i++) {
    const th = (i / STEPS) * TH_MAX;
    const r = outerAt(rAt(th));
    const x = half + Math.cos(th) * r;
    const y = half + Math.sin(th) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.strokeStyle = PAL.rim;
  s.lineWidth = 2;
  s.stroke();
  s.beginPath();
  const ribStep = (8 * Math.PI) / 180;
  for (let th = ribStep; th < TH_MAX; th += ribStep) {
    const r = rAt(th);
    const c = Math.cos(th);
    const sn = Math.sin(th);
    s.moveTo(half + c * (innerAt(r) + 1.5), half + sn * (innerAt(r) + 1.5));
    s.lineTo(half + c * (outerAt(r) - 1.5), half + sn * (outerAt(r) - 1.5));
  }
  s.strokeStyle = PAL.rib;
  s.lineWidth = 1.5;
  s.stroke();

  shellWork = document.createElement('canvas');
  shellWork.width = spSize;
  shellWork.height = spSize;

  // Chamber cells sprite (the saw-cut cross-section) and the septum list used by the
  // mineral sweep. Cells are painted centre-out so outer whorls occlude inner ones.
  cellsSprite = document.createElement('canvas');
  cellsSprite.width = spSize;
  cellsSprite.height = spSize;
  const c2 = cellsSprite.getContext('2d');
  seamPts = [];
  const seamRad = (SEAM_DEG * Math.PI) / 180;
  const cellPts = 6;
  let j = 0;
  for (let th = seamRad * 1.5; th + seamRad <= TH_MAX - 0.02; th += seamRad, j++) {
    const cell = new Path2D();
    for (let q = 0; q <= cellPts; q++) {
      const t2 = th + (q / cellPts) * seamRad;
      const r = outerAt(rAt(t2));
      const x = half + Math.cos(t2) * r;
      const y = half + Math.sin(t2) * r;
      if (q === 0) cell.moveTo(x, y);
      else cell.lineTo(x, y);
    }
    for (let q = cellPts; q >= 0; q--) {
      const t2 = th + (q / cellPts) * seamRad;
      const r = innerAt(rAt(t2));
      cell.lineTo(half + Math.cos(t2) * r, half + Math.sin(t2) * r);
    }
    cell.closePath();
    c2.fillStyle = j % 2 ? PAL.cellA : PAL.cellB;
    c2.fill(cell);
    c2.strokeStyle = 'rgba(90,72,50,0.55)';
    c2.lineWidth = 1.2;
    c2.stroke(cell);
    const rMid = rAt(th);
    seamPts.push({
      x1: cx + Math.cos(th) * (innerAt(rMid) + 1),
      y1: cy + Math.sin(th) * (innerAt(rMid) + 1),
      x2: cx + Math.cos(th) * (outerAt(rMid) - 1),
      y2: cy + Math.sin(th) * (outerAt(rMid) - 1),
      my: cy + Math.sin(th) * rMid,
    });
  }
  const wallPath = new Path2D();
  for (let i = 0; i <= STEPS; i++) {
    const th = (i / STEPS) * TH_MAX;
    const r = outerAt(rAt(th));
    const x = half + Math.cos(th) * r;
    const y = half + Math.sin(th) * r;
    if (i === 0) wallPath.moveTo(x, y);
    else wallPath.lineTo(x, y);
  }
  c2.strokeStyle = PAL.wall;
  c2.lineWidth = 2.4;
  c2.stroke(wallPath);

  // Falling silt grains for act one.
  grainX = new Float32Array(GRAINS);
  grainY0 = new Float32Array(GRAINS);
  grainTf = new Float32Array(GRAINS);
  grainSp = new Float32Array(GRAINS);
  grainSz = new Float32Array(GRAINS);
  grainTone = new Uint8Array(GRAINS);
  for (let i = 0; i < GRAINS; i++) {
    grainX[i] = rnd();
    grainY0[i] = 0.1 + rnd() * 0.32;
    grainTf[i] = rnd();
    grainSp[i] = 0.22 + rnd() * 0.3;
    grainSz[i] = 0.8 + rnd() * 1.9;
    grainTone[i] = Math.floor(rnd() * 3);
  }

  // Strata bands with wavy tops and a ragged erosion allowance.
  bands = [];
  const NB = PAL.bands.length;
  const top0 = BURIAL_TOP * H;
  const span = H * 1.05 - top0;
  for (let i = 0; i < NB; i++) {
    const top = top0 + (i * span) / NB;
    const bottom = top0 + ((i + 1) * span) / NB;
    const wave = new Float32Array(25);
    for (let q = 0; q < wave.length; q++) wave[q] = (rnd() - 0.5) * H * 0.016;
    bands.push({
      top,
      bottom,
      color: PAL.bands[i],
      rag: (i < 2 ? 0.02 : 0.012) * H * (0.4 + rnd()),
      wave,
    });
  }

  // Saw-cut slab extent and talus chunks at its base.
  slabX0 = cx - Rext * 1.5;
  slabX1 = cx + Rext * 1.5;
  talus = [];
  for (let i = 0; i < 7; i++) {
    const bx = (i % 2 === 0 ? slabX0 - 10 : slabX1 + 10) + (rnd() - 0.5) * 60;
    const by = H * (0.8 + rnd() * 0.14);
    const w0 = 12 + rnd() * 26;
    const h0 = 8 + rnd() * 16;
    const p = new Path2D();
    p.moveTo(bx, by);
    p.lineTo(bx + w0 * (0.4 + rnd() * 0.6), by - h0 * rnd());
    p.lineTo(bx + w0, by);
    p.closePath();
    talus.push(p);
  }

  seaGrad = ctx.createLinearGradient(0, H * 0.1, 0, H * 0.72);
  seaGrad.addColorStop(0, PAL.sea0);
  seaGrad.addColorStop(1, PAL.sea1);
}

function draw(p) {
  const siltP = clamp01(p / P_SILT);
  const minP = clamp01((p - P_SILT) / (P_MINERAL - P_SILT));
  const cutP = clamp01((p - P_MINERAL) / (1 - P_MINERAL));
  const sy =
    p < P_MINERAL
      ? lerp(H * START_TOP, H * BURIAL_TOP, p < P_SILT ? smooth01(siltP) : 1)
      : lerp(H * BURIAL_TOP, H * ERODE_TOP, smooth01(cutP));
  const erodeT = smooth01((cutP - 0.04) / 0.6);
  const cutA = smooth01((cutP - 0.16) / 0.42);
  const slabA = smooth01((cutP - 0.26) / 0.4);
  const seaA = 1 - smooth01((cutP - 0.05) / 0.5) * 0.94;
  const minMix = smooth01(minP / 0.8);
  const seamsShown = Math.floor(clamp01(minP / 0.86) * seamPts.length);

  // Sky, then the sea column above the sediment surface.
  ctx.globalAlpha = 1;
  ctx.fillStyle = PAL.sky;
  ctx.fillRect(0, 0, W, H);
  if (seaA > 0.01 && sy > 2) {
    ctx.globalAlpha = seaA;
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 0, W, sy);
    ctx.globalAlpha = 1;
  }

  // Exterior shell, tinted toward stone by mineralisation; once erosion cuts the face,
  // only the part below the ground line survives.
  const sw = shellWork.getContext('2d');
  sw.globalCompositeOperation = 'source-over';
  sw.globalAlpha = 1;
  sw.clearRect(0, 0, spSize, spSize);
  sw.drawImage(shellBase, 0, 0);
  if (minMix > 0.01) {
    sw.globalAlpha = minMix;
    sw.globalCompositeOperation = 'source-atop';
    sw.fillStyle = PAL.stoneTint;
    sw.fillRect(0, 0, spSize, spSize);
    sw.globalCompositeOperation = 'source-over';
    sw.globalAlpha = 1;
  }
  if (cutA > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, sy - 1, W, H - sy + 2);
    ctx.clip();
    ctx.drawImage(shellWork, spOx, spOy);
    ctx.restore();
  } else {
    ctx.drawImage(shellWork, spOx, spOy);
  }

  // Strata bands, their tops clipped to the moving sediment surface (ragged once erosion
  // has been at work).
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i];
    const yTop = Math.max(b.top, sy + b.rag * erodeT);
    if (b.bottom <= yTop + 1) continue;
    const n = b.wave.length;
    ctx.beginPath();
    for (let q = 0; q < n; q++) {
      const x = (q / (n - 1)) * W;
      const y = yTop + b.wave[q];
      if (q === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H + 4);
    ctx.lineTo(0, H + 4);
    ctx.closePath();
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,56,38,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let q = 0; q < n; q++) {
      const x = (q / (n - 1)) * W;
      const y = yTop + b.wave[q];
      if (q === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Calcite seams sweep outward over the exposed crown during mineralisation; they fade
  // away as the erosion cut removes the crown they belong to.
  const seamA = 0.95 * (1 - smooth01((cutP - 0.08) / 0.22));
  if (seamsShown > 0 && seamA > 0.01) {
    ctx.strokeStyle = PAL.seam;
    ctx.lineWidth = 2;
    ctx.globalAlpha = seamA;
    ctx.beginPath();
    let open = false;
    for (let i = 0; i < seamsShown; i++) {
      const sm = seamPts[i];
      if (sm.my < sy - 2) {
        ctx.moveTo(sm.x1, sm.y1);
        ctx.lineTo(sm.x2, sm.y2);
        open = true;
      }
    }
    if (open) ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Saw-cut slab face with chisel hairlines.
  if (slabA > 0.01) {
    ctx.globalAlpha = slabA;
    ctx.fillStyle = PAL.slab;
    ctx.fillRect(slabX0, sy + 3, slabX1 - slabX0, H - sy - 3);
    ctx.strokeStyle = 'rgba(96,78,52,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(slabX0, sy + 4);
    ctx.lineTo(slabX0, H);
    ctx.moveTo(slabX1, sy + 4);
    ctx.lineTo(slabX1, H);
    ctx.moveTo(slabX0, sy + 4);
    ctx.lineTo(slabX1, sy + 4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(96,78,52,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i <= 5; i++) {
      const x = slabX0 + ((slabX1 - slabX0) * i) / 6;
      ctx.moveTo(x, sy + 8);
      ctx.lineTo(x, H);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (cutA > 0.01) {
    // Erosion talus at the slab base.
    ctx.globalAlpha = cutA;
    ctx.fillStyle = '#8f7a52';
    for (let i = 0; i < talus.length; i++) ctx.fill(talus[i]);
    ctx.globalAlpha = 1;
    // Chambered cross-section, revealed inside the slab face only.
    ctx.save();
    ctx.globalAlpha = cutA;
    ctx.beginPath();
    ctx.rect(slabX0, sy + 3, slabX1 - slabX0, H - sy - 3);
    ctx.clip();
    ctx.drawImage(cellsSprite, spOx, spOy);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // Falling silt through act one; each grain is a pure function of progress.
  if (siltP < 0.999) {
    const drive = siltP * 1.3 + 0.12;
    for (let i = 0; i < GRAINS; i++) {
      const tau = (drive - grainTf[i]) / grainSp[i];
      if (tau <= 0 || tau >= 1) continue;
      const y = Math.min(sy - 1.5, lerp(grainY0[i] * H, sy, tau * tau));
      const x = grainX[i] * W + Math.sin(tau * 9 + grainTf[i] * 31) * 4;
      ctx.globalAlpha = 0.85 * (1 - smooth01((tau - 0.82) / 0.18));
      ctx.fillStyle = PAL.silt[grainTone[i]];
      ctx.fillRect(x, y, grainSz[i], grainSz[i]);
    }
    ctx.globalAlpha = 1;
  }
}

function updateRail() {
  const idx = progress < P_SILT ? 0 : progress < P_MINERAL ? 1 : 2;
  const label = 'Stratum ' + STAGES[idx];
  if (label !== lastLabel) {
    labelEl.textContent = label;
    lastLabel = label;
  }
  readoutEl.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  fillEl.style.transform = 'scaleX(' + progress.toFixed(4) + ')';
}

function onScroll() {
  const doc = document.documentElement;
  const max = Math.max(1, doc.scrollHeight - window.innerHeight);
  const p = clamp01((window.scrollY || window.pageYOffset || 0) / max);
  if (p !== progress) {
    progress = p;
    dirty = true;
    updateRail();
  }
}

function frame() {
  if (dirty) {
    draw(progress);
    dirty = false;
  }
  requestAnimationFrame(frame);
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', layout);
layout();
updateRail();
draw(progress);
requestAnimationFrame(frame);
