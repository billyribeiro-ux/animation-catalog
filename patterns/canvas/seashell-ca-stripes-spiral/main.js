/**
 * Seashell grown by a one-dimensional cellular automaton.
 *
 * The classic shell-growth model: the animal only ever adds pigment at its aperture. Here the
 * aperture is a ring of CELLS automaton cells; every ROW_MS one generation of an elementary
 * rule is computed and painted as a ring of sectors one radius step further out, rotated by
 * one WHORL-th of a turn. Rows are painted incrementally onto a persistent canvas (the shell
 * never repaints older whorls), the newest edge pulses on a small overlay, and when the cone
 * outgrows the frame the shell crossfades into a fresh one under the next rule in RULES.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RULES = [30, 86, 90, 105, 110, 122]; // one rule per shell
const CELLS = 64; // automaton cells around the aperture
const WHORL = 32; // generations per full turn
const ROW_MS = 18; // ms between generations
const GROWTH_PER_WHORL = 1.16; // radial growth per full turn (tight whorls)
const R0 = 14; // protoconch radius, px
const WARM_SHARE = 0.4; // share of the final radius already grown when the page opens
const FADE_MS = 1100; // crossfade when a shell completes
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvA = document.querySelector('[data-shell-a]');
const canvB = document.querySelector('[data-shell-b]');
const overlay = document.querySelector('[data-overlay]');
const ruleEl = document.querySelector('[data-rule]');
const genEl = document.querySelector('[data-gen]');
const whorlEl = document.querySelector('[data-whorl]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 987654321;
const rng = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

let W = 1;
let H = 1;
let centerX = 0;
let centerY = 0;
let rmax = 100;
const growth = Math.pow(GROWTH_PER_WHORL, 1 / WHORL);
const rowLn = Math.log(growth);
const MAX_ROWS = 900;
const SECTOR = (Math.PI * 2) / CELLS;
const WHORL_ANGLE = (Math.PI * 2) / WHORL;

let rule = RULES[0];
let ruleIdx = 0;
const cells = new Uint8Array(CELLS);
const history = new Uint8Array(MAX_ROWS * CELLS);
let tCount = 0;
let front = null; // active 2d context
let frontCanvas = canvA;
let backCanvas = canvB;
let switching = false;
let acc = 0;
let lastGen = -1;

// Pigment colours, cached: state × brightness bucket × growth-band flag.
const colorCache = {};
function pigment(state, bucket, band) {
  const key = state * 32 + bucket * 2 + band;
  if (colorCache[key]) return colorCache[key];
  const k = 0.9 + bucket * 0.025 - band * 0.12;
  const r = state
    ? Math.round(56 * k)
    : Math.round(239 * k);
  const g = state ? Math.round(40 * k) : Math.round(226 * k);
  const b = state ? Math.round(48 * k) : Math.round(200 * k);
  const out = `rgb(${r}, ${g}, ${b})`;
  colorCache[key] = out;
  return out;
}

function hashUnit(t, j) {
  let h = (t * 73856093) ^ (j * 19349663);
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  for (const c of [canvA, canvB, overlay]) {
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
  }
  centerX = W * 0.53;
  centerY = H * 0.55;
  rmax = Math.max(Math.min(W, H) * 0.47, R0 * 1.9);
  paintOverlayCtx();
  redrawShell();
}

let overlayCtx = null;
function paintOverlayCtx() {
  overlayCtx = overlay.getContext('2d');
  overlayCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function seedShell() {
  for (let j = 0; j < CELLS; j++) cells[j] = rng() < 0.5 ? 1 : 0;
  history.set(cells, 0);
  // Warm start: run the automaton forward so the shell opens already mostly grown.
  let warm = Math.floor(Math.log((rmax * WARM_SHARE) / R0) / rowLn);
  warm = Math.max(0, Math.min(warm, MAX_ROWS - 220));
  for (let t = 0; t < warm; t++) {
    const base = t * CELLS;
    for (let j = 0; j < CELLS; j++) {
      const l = history[base + ((j + CELLS - 1) % CELLS)];
      const c = history[base + j];
      const r = history[base + ((j + 1) % CELLS)];
      history[(t + 1) * CELLS + j] = (rule >> ((l << 2) | (c << 1) | r)) & 1;
    }
  }
  tCount = warm;
  acc = 0;
  lastGen = -1;
  ruleEl.textContent = String(rule);
  for (let t = 0; t <= warm; t++) drawRow(t);
}

function radiusAt(t) {
  return R0 * Math.pow(growth, t);
}

function drawRow(t) {
  if (t >= MAX_ROWS) return;
  const rIn = radiusAt(t);
  const rOut = radiusAt(t + 1);
  const aoff = t * WHORL_ANGLE - Math.PI / 2;
  const base = t * CELLS;
  for (let j = 0; j < CELLS; j++) {
    const a0 = aoff + j * SECTOR;
    const a1 = a0 + SECTOR;
    const state = history[base + j];
    const bucket = (hashUnit(t, j) * 5) | 0;
    const band = t % 31 < 2 ? 1 : 0;
    front.fillStyle = pigment(state, bucket, band);
    front.beginPath();
    front.moveTo(centerX + Math.cos(a0) * rIn, centerY + Math.sin(a0) * rIn);
    front.lineTo(centerX + Math.cos(a0) * rOut, centerY + Math.sin(a0) * rOut);
    front.lineTo(centerX + Math.cos(a1) * rOut, centerY + Math.sin(a1) * rOut);
    front.lineTo(centerX + Math.cos(a1) * rIn, centerY + Math.sin(a1) * rIn);
    front.closePath();
    front.fill();
  }
}

function advance() {
  if (tCount + 1 >= MAX_ROWS || radiusAt(tCount + 1) > rmax) {
    startNextShell();
    return;
  }
  const base = tCount * CELLS;
  const next = tCount + 1;
  for (let j = 0; j < CELLS; j++) {
    const l = history[base + ((j + CELLS - 1) % CELLS)];
    const c = history[base + j];
    const r = history[base + ((j + 1) % CELLS)];
    history[next * CELLS + j] = (rule >> ((l << 2) | (c << 1) | r)) & 1;
  }
  tCount = next;
  drawRow(tCount);
}

function startNextShell() {
  if (switching) return;
  switching = true;
  ruleIdx = (ruleIdx + 1) % RULES.length;
  rule = RULES[ruleIdx];
  // New shell grows on the hidden canvas; fade the finished one out.
  const oldFront = frontCanvas;
  frontCanvas = backCanvas;
  backCanvas = oldFront;
  front = frontCanvas.getContext('2d');
  front.setTransform(DPR, 0, 0, DPR, 0, 0);
  seedShell();
  frontCanvas.classList.remove('dim');
  backCanvas.classList.add('dim');
  setTimeout(() => {
    const b = oldFront.getContext('2d');
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.clearRect(0, 0, oldFront.width, oldFront.height);
    switching = false;
  }, FADE_MS + 60);
}

function redrawShell() {
  front = frontCanvas.getContext('2d');
  front.setTransform(DPR, 0, 0, DPR, 0, 0);
  front.clearRect(0, 0, W, H);
  for (let t = 0; t <= tCount; t++) drawRow(t);
}

let last = performance.now() / 1000;

function frame() {
  const now = performance.now() / 1000;
  let dt = now - last;
  last = now;
  if (dt > 0.15) dt = 0.15;
  acc += dt * 1000;
  let guard = 24;
  while (acc >= ROW_MS && guard-- > 0) {
    acc -= ROW_MS;
    advance();
  }

  // Aperture pulse on the overlay: a faint ring at the growth edge plus a sector tick.
  overlayCtx.clearRect(0, 0, W, H);
  const r = radiusAt(tCount);
  const pulse = 0.1 + 0.08 * Math.sin(now * 4);
  overlayCtx.strokeStyle = `rgba(240, 211, 162, ${pulse.toFixed(3)})`;
  overlayCtx.lineWidth = 2;
  overlayCtx.beginPath();
  overlayCtx.arc(centerX, centerY, r, 0, Math.PI * 2);
  overlayCtx.stroke();
  const a = tCount * WHORL_ANGLE - Math.PI / 2;
  overlayCtx.strokeStyle = 'rgba(240, 211, 162, 0.55)';
  overlayCtx.lineWidth = 3;
  overlayCtx.beginPath();
  overlayCtx.moveTo(centerX + Math.cos(a) * (r - 4), centerY + Math.sin(a) * (r - 4));
  overlayCtx.lineTo(centerX + Math.cos(a) * (r + 9), centerY + Math.sin(a) * (r + 9));
  overlayCtx.stroke();

  if (tCount !== lastGen) {
    lastGen = tCount;
    genEl.textContent = String(tCount).padStart(4, '0');
    whorlEl.textContent = (tCount / WHORL).toFixed(1);
  }

  requestAnimationFrame(frame);
}

layout();
seedShell();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
