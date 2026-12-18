/**
 * Seam carving, with the plumbing exposed.
 *
 * The photograph lives at working resolution. At load a dynamic program repeatedly finds the
 * lowest-energy vertical seam and records the removal order; dragging the width handle replays
 * that order live — the next seam lights up red across the plate and dissolves, one column at a
 * time, so the picture narrows without a single stretched pixel. A guarded band keeps the
 * subject off-limits, and an instrument panel shows the energy map the seams are chosen from.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORK_W = 560; // working resolution of the plate, px
const WORK_H = 352;
const MAX_SEAMS = 150; // removal order precomputed at load; each seam is one column
const PX_PER_SEAM = 2; // handle pixels dragged per seam removed
const PRECOMPUTE_BATCH = 8; // seams computed per frame while the page warms up
const GHOSTS = 26; // dissolved seams still drawn as fading red trails
const GUARD = { x0: 0.08, x1: 0.92, y0: 0.4, y1: 0.94 }; // band the seams must not cross
const GUARD_BOOST = 180; // extra energy inside the guarded band
// ---------------------------------------------------------------------------------------------

const W0 = WORK_W;
const H0 = WORK_H;

const stage = document.querySelector('.stage');
const plateArea = document.querySelector('.plate-area');
const plateWrap = document.querySelector('.plate');
const plateCanvas = document.querySelector('[data-plate]');
const energyCanvas = document.querySelector('[data-energy]');
const stripEl = document.querySelector('.strip');
const stripLabel = document.querySelector('[data-strip]');
const track = document.querySelector('[data-track]');
const thumb = document.querySelector('[data-thumb]');
const widthOut = document.querySelector('[data-width]');
const seamsOut = document.querySelector('[data-seams]');
const costOut = document.querySelector('[data-cost]');

const plateCtx = plateCanvas.getContext('2d');
const energyCtx = energyCanvas.getContext('2d');

let DPR = 1;
let plateH = 400;
let panelW = 1;
let panelH = 1;

// --- image state ------------------------------------------------------------------------------
const origData = new Uint8ClampedArray(W0 * H0 * 4);
const origLum = new Float32Array(W0 * H0);
const dispImage = new ImageData(new Uint8ClampedArray(W0 * H0 * 4), W0, H0); // shown plate
const DISP = dispImage.data;
const dispLum = new Float32Array(W0 * H0);
const preImage = new ImageData(new Uint8ClampedArray(W0 * H0 * 4), W0, H0); // precompute copy
const PRE = preImage.data;
const preLum = new Float32Array(W0 * H0);
const eBuf = new Float32Array(W0 * H0); // energy for the seam search
const eView = new Float32Array(W0 * H0); // energy for the instrument panel
const costBuf = new Float32Array(W0 * H0);
const parentBuf = new Int32Array(W0 * H0);
const energyImage = new ImageData(new Uint8ClampedArray(W0 * H0 * 4), W0, H0);

const dispOff = document.createElement('canvas');
dispOff.width = W0;
dispOff.height = H0;
const dispOffCtx = dispOff.getContext('2d');
const energyOff = document.createElement('canvas');
energyOff.width = W0;
energyOff.height = H0;
const energyOffCtx = energyOff.getContext('2d');

const seams = []; // { path, cost } — path recorded on the image with seams[0..i-1] already gone
const ghosts = []; // same paths tracked forward into the current image
const costOf = [];
let computedSeams = 0;
let appliedN = 0;
let dispW = W0;
let preW = W0;
let ready = false;
let pendingN = 0;
let plateDirty = true;
let energyDirty = true;
let eMax = 1;

function luminance(data, out, w) {
  for (let y = 0; y < H0; y++) {
    const base = y * W0;
    for (let x = 0; x < w; x++) {
      const p = (base + x) * 4;
      out[base + x] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    }
  }
}

function computeEnergy(lum, w, out, guard) {
  const gx0 = GUARD.x0 * w;
  const gx1 = GUARD.x1 * w;
  const gy0 = GUARD.y0 * H0;
  const gy1 = GUARD.y1 * H0;
  let max = 0;
  for (let y = 0; y < H0; y++) {
    const row = y * W0;
    const up = row - W0;
    const dn = row + W0;
    const inBandY = guard && y >= gy0 && y <= gy1;
    for (let x = 0; x < w; x++) {
      const l = x > 0 ? lum[row + x - 1] : lum[row + x];
      const r = x < w - 1 ? lum[row + x + 1] : lum[row + x];
      const u = y > 0 ? lum[up + x] : lum[row + x];
      const d = y < H0 - 1 ? lum[dn + x] : lum[row + x];
      let e = Math.abs(r - l) + Math.abs(d - u);
      if (inBandY && x >= gx0 && x <= gx1) e += GUARD_BOOST;
      out[row + x] = e;
      if (e > max) max = e;
    }
  }
  return max;
}

function findSeam(w) {
  costBuf.set(eBuf.subarray(0, w));
  for (let y = 1; y < H0; y++) {
    const row = y * W0;
    const up = row - W0;
    for (let x = 0; x < w; x++) {
      let bx = x;
      let bc = costBuf[up + x];
      if (x > 0 && costBuf[up + x - 1] < bc) {
        bc = costBuf[up + x - 1];
        bx = x - 1;
      }
      if (x < w - 1 && costBuf[up + x + 1] < bc) {
        bc = costBuf[up + x + 1];
        bx = x + 1;
      }
      costBuf[row + x] = eBuf[row + x] + bc;
      parentBuf[row + x] = bx;
    }
  }
  const last = (H0 - 1) * W0;
  let x = 0;
  for (let i = 1; i < w; i++) if (costBuf[last + i] < costBuf[last + x]) x = i;
  const path = new Int16Array(H0);
  let total = 0;
  for (let y = H0 - 1; y >= 0; y--) {
    path[y] = x;
    total += eBuf[y * W0 + x];
    x = parentBuf[y * W0 + x];
  }
  return { path, cost: total };
}

function removeSeamFrom(data, lum, w, path) {
  for (let y = 0; y < H0; y++) {
    const base = y * W0;
    const sx = path[y];
    data.copyWithin((base + sx) * 4, (base + sx + 1) * 4, (base + w) * 4);
    lum.copyWithin(base + sx, base + sx + 1, base + w);
  }
}

function precomputeOne() {
  if (computedSeams >= MAX_SEAMS || preW <= W0 - MAX_SEAMS) return false;
  computeEnergy(preLum, preW, eBuf, true);
  const found = findSeam(preW);
  seams.push(found);
  ghosts.push(Int16Array.from(found.path));
  costOf.push(found.cost);
  removeSeamFrom(PRE, preLum, preW, found.path);
  preW--;
  computedSeams++;
  return true;
}

function applyDisplaySeam(j) {
  removeSeamFrom(DISP, dispLum, dispW, seams[j].path);
  dispW--;
  for (let i = j + 1; i < computedSeams; i++) {
    const g = ghosts[i];
    const s = seams[j].path;
    for (let y = 0; y < H0; y++) if (g[y] > s[y]) g[y]--;
  }
  appliedN++;
}

function setApplied(n) {
  n = Math.max(0, Math.min(n, computedSeams));
  if (n === appliedN) return;
  if (n < appliedN) {
    DISP.set(origData);
    dispLum.set(origLum);
    dispW = W0;
    appliedN = 0;
    for (let i = 0; i < computedSeams; i++) ghosts[i].set(seams[i].path);
  }
  while (appliedN < n) applyDisplaySeam(appliedN);
  refresh();
}

// --- energy panel colormap --------------------------------------------------------------------
const LUT = (() => {
  const stops = [
    [10, 7, 22],
    [44, 17, 86],
    [124, 30, 96],
    [206, 63, 58],
    [246, 154, 49],
    [252, 225, 142],
  ];
  const lut = new Uint8Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = (i / 255) * (stops.length - 1);
    const k = Math.min(stops.length - 2, Math.floor(t));
    const f = t - k;
    for (let c = 0; c < 3; c++) lut[i * 3 + c] = Math.round(stops[k][c] + (stops[k + 1][c] - stops[k][c]) * f);
  }
  return lut;
})();

function buildEnergyImage(w) {
  const d = energyImage.data;
  const inv = 1 / (eMax || 1);
  for (let i = 0; i < W0 * H0; i++) {
    let v = eView[i] * inv;
    if (v > 1) v = 1;
    const q = ((Math.sqrt(v) * 255) | 0) * 3;
    const p = i * 4;
    d[p] = LUT[q];
    d[p + 1] = LUT[q + 1];
    d[p + 2] = LUT[q + 2];
    d[p + 3] = 255;
  }
  energyOffCtx.putImageData(energyImage, 0, 0, 0, 0, w, H0);
}

// --- layout and drawing -----------------------------------------------------------------------
function layout() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  const avail = Math.max(320, stage.clientWidth);
  plateH = Math.min(window.innerHeight * 0.56, 460);
  const fullW = plateH * (W0 / H0);
  if (fullW > avail) plateH = avail * (H0 / W0);
  plateArea.style.height = Math.round(plateH) + 'px';
  plateCanvas.width = Math.round(plateH * (W0 / H0) * DPR);
  plateCanvas.height = Math.round(plateH * DPR);
  panelW = Math.max(1, energyCanvas.clientWidth);
  panelH = Math.max(1, energyCanvas.clientHeight);
  energyCanvas.width = Math.round(panelW * DPR);
  energyCanvas.height = Math.round(panelH * DPR);
  positionPlate();
}

function positionPlate() {
  const plateCssW = plateH * (dispW / H0);
  plateWrap.style.width = plateCssW + 'px';
  stripEl.style.left = plateCssW + 12 + 'px';
  const trackW = track.clientWidth;
  const thumbW = thumb.offsetWidth || 56;
  const frac = dispW / W0;
  thumb.style.left = Math.round(10 + (1 - frac) * (trackW - 20 - thumbW)) + 'px';
}

function refresh() {
  eMax = computeEnergy(dispLum, dispW, eView, false);
  buildEnergyImage(dispW);
  const frac = dispW / W0;
  widthOut.textContent = Math.round(frac * 100) + '%';
  seamsOut.textContent = String(appliedN).padStart(3, '0');
  costOut.textContent = appliedN < computedSeams ? String(Math.round(costOf[appliedN])) : '—';
  stripLabel.hidden = appliedN === 0;
  stripLabel.textContent = `${appliedN} seam${appliedN === 1 ? '' : 's'} dissolved`;
  thumb.setAttribute('aria-valuenow', String(Math.round(frac * 100)));
  positionPlate();
  plateDirty = true;
  energyDirty = true;
}

function strokePath(ctx, path, sx, sy, width, alpha) {
  ctx.beginPath();
  ctx.strokeStyle = `rgba(224, 44, 24, ${alpha})`;
  ctx.lineWidth = width;
  for (let y = 0; y < H0; y += 2) {
    const px = (path[y] + 0.5) * sx;
    const py = (y + 0.5) * sy;
    if (y === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function drawPlate() {
  const cw = plateCanvas.width / DPR;
  const ch = plateCanvas.height / DPR;
  plateCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  plateCtx.clearRect(0, 0, cw, ch);
  dispOffCtx.putImageData(dispImage, 0, 0, 0, 0, dispW, H0);
  plateCtx.imageSmoothingEnabled = true;
  plateCtx.imageSmoothingQuality = 'high';
  plateCtx.drawImage(dispOff, 0, 0, dispW, H0, 0, 0, cw, ch);
  const sx = cw / dispW;
  // guarded band
  plateCtx.setLineDash([6, 5]);
  plateCtx.lineWidth = 1.2;
  plateCtx.strokeStyle = 'rgba(200, 140, 44, 0.85)';
  plateCtx.strokeRect(
    GUARD.x0 * dispW * sx,
    GUARD.y0 * ch,
    (GUARD.x1 - GUARD.x0) * dispW * sx,
    (GUARD.y1 - GUARD.y0) * ch
  );
  plateCtx.setLineDash([]);
  // dissolved seams, fading with age
  plateCtx.lineJoin = 'round';
  const first = Math.max(0, appliedN - GHOSTS);
  for (let i = first; i < appliedN; i++) {
    const a = 0.5 * (1 - (appliedN - 1 - i) / GHOSTS);
    strokePath(plateCtx, ghosts[i], sx, ch / H0, 1.5, a);
  }
  // the next seam, bright
  if (appliedN < computedSeams) {
    const p = seams[appliedN].path;
    strokePath(plateCtx, p, sx, ch / H0, 4.5, 0.2);
    strokePath(plateCtx, p, sx, ch / H0, 1.8, 0.95);
  }
}

function drawEnergyPanel() {
  energyCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  energyCtx.imageSmoothingEnabled = true;
  energyCtx.clearRect(0, 0, panelW, panelH);
  energyCtx.drawImage(energyOff, 0, 0, dispW, H0, 0, 0, panelW, panelH);
  energyCtx.setLineDash([5, 4]);
  energyCtx.lineWidth = 1;
  energyCtx.strokeStyle = 'rgba(232, 178, 74, 0.9)';
  energyCtx.strokeRect(
    GUARD.x0 * panelW,
    GUARD.y0 * panelH,
    (GUARD.x1 - GUARD.x0) * panelW,
    (GUARD.y1 - GUARD.y0) * panelH
  );
  energyCtx.setLineDash([]);
  if (appliedN < computedSeams) {
    const p = seams[appliedN].path;
    energyCtx.beginPath();
    energyCtx.strokeStyle = 'rgba(255, 70, 46, 0.95)';
    energyCtx.lineWidth = 1.6;
    for (let y = 0; y < H0; y += 2) {
      const px = ((p[y] + 0.5) / dispW) * panelW;
      const py = ((y + 0.5) / H0) * panelH;
      if (y === 0) energyCtx.moveTo(px, py);
      else energyCtx.lineTo(px, py);
    }
    energyCtx.stroke();
  }
}

// --- interaction ------------------------------------------------------------------------------
let dragging = false;
let dragStartX = 0;
let dragStartN = 0;

track.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  dragging = true;
  dragStartX = e.clientX;
  dragStartN = appliedN;
  try {
    track.setPointerCapture(e.pointerId);
  } catch {}
});
track.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const delta = dragStartX - e.clientX;
  pendingN = Math.max(0, Math.min(Math.round(dragStartN + delta / PX_PER_SEAM), MAX_SEAMS));
});
const endDrag = () => {
  dragging = false;
  pendingN = appliedN;
};
track.addEventListener('pointerup', endDrag);
track.addEventListener('pointercancel', endDrag);
track.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') {
    pendingN = Math.min(MAX_SEAMS, appliedN + 6);
    e.preventDefault();
  }
  if (e.key === 'ArrowRight') {
    pendingN = Math.max(0, appliedN - 6);
    e.preventDefault();
  }
});

// --- frame loop -------------------------------------------------------------------------------
function frame() {
  if (ready && pendingN !== appliedN) {
    let target = Math.min(pendingN, computedSeams);
    if (target > appliedN + 6) target = appliedN + 6;
    setApplied(target);
  }
  if (plateDirty) {
    drawPlate();
    plateDirty = false;
  }
  if (energyDirty) {
    drawEnergyPanel();
    energyDirty = false;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function precomputeTick() {
  if (!ready) {
    requestAnimationFrame(precomputeTick);
    return;
  }
  for (let i = 0; i < PRECOMPUTE_BATCH && computedSeams < MAX_SEAMS; i++) precomputeOne();
  // While the page is at rest, show the plumbing as soon as the first seams exist: the next
  // seam lights up on the plate and the cost chip fills in, instead of waiting for a drag.
  if (pendingN === appliedN && appliedN < computedSeams) refresh();
  if (computedSeams < MAX_SEAMS) requestAnimationFrame(precomputeTick);
}
requestAnimationFrame(precomputeTick);

layout();
window.addEventListener('resize', () => {
  layout();
  if (ready) refresh();
});

const img = new Image();
img.decoding = 'async';
img.onload = () => {
  const scratch = document.createElement('canvas');
  scratch.width = W0;
  scratch.height = H0;
  const sctx = scratch.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(img, 0, 0, W0, H0);
  const src = sctx.getImageData(0, 0, W0, H0).data;
  origData.set(src);
  PRE.set(src);
  DISP.set(src);
  luminance(origData, origLum, W0);
  luminance(PRE, preLum, W0);
  luminance(DISP, dispLum, W0);
  ready = true;
  layout();
  refresh();
};
img.src = '/assets/depth-color.jpg';
