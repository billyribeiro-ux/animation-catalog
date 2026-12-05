/**
 * Penrose rhombs by inflation.
 *
 * Tiles are the two golden triangles (Robinson halves): RED, the 36-72-72 half of a thin
 * rhomb, and BLUE, the 108-36-36 half of a thick rhomb. Substitution (the standard golden
 * ratio dissection, verified on lengths):
 *   RED(A;B,C):    P = A+(B-A)/φ            -> BLUE(P,C,A), RED(C,P,B)
 *   BLUE(A;B,C):   Q = B+(A-B)/φ, R = B+(C-B)/φ -> BLUE(Q,R,B), RED(R,Q,A), BLUE(R,C,A)
 * The start is a wheel of five thick rhombs (ten blue halves) around the origin, a legal
 * Penrose vertex. Each level subdivides in place; the level is rendered to an offscreen
 * canvas once, and the visible frame just blits it under slow rotation, crossfading to the
 * refined level every LEVEL_T seconds. RED halves render amber (thin rhombs read as
 * ribbons), BLUE halves render bone.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_LEVEL = 6; // substitution steps before the wheel restarts
const LEVEL_T = 2.2; // seconds each level holds
const FADE = 0.7; // seconds of crossfade between levels
const RESTART_FADE = 1.15; // seconds of crossfade back to the seed wheel
const FIRST_FADE_AT = 0.7; // seconds until the first subdivision starts
const SPIN = 0.05; // rotation speed, rad/s
const FIT = 0.42; // share of min(viewport) the wheel radius spans
const CENTER_X = 0.6; // wheel centre, share of width - kept up-right of the copy block so the
const CENTER_Y = 0.44; // rotating tips never sweep across the headline
// ---------------------------------------------------------------------------------------------

const PHI = 1.6180339887498949;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.25);

const levelEl = document.querySelector('[data-level]');
const tilesEl = document.querySelector('[data-tiles]');
const powEl = document.querySelector('[data-pow]');

let W = 1;
let H = 1;
let fitScale = 1;

// Substitution. Triangles are flat 7-tuples: [color, x0,y0, x1,y1, x2,y2], vertex 0 is the apex.
function substitute(src) {
  let b = 0;
  let r = 0;
  for (let i = 0; i < src.length; i += 7) {
    if (src[i]) b++;
    else r++;
  }
  // Blues yield 2 blues + 1 red; reds yield 1 blue + 1 red.
  const out = new Float32Array((3 * b + 2 * r) * 7);
  let o = 0;
  for (let i = 0; i < src.length; i += 7) {
    const c = src[i];
    const x0 = src[i + 1];
    const y0 = src[i + 2];
    const x1 = src[i + 3];
    const y1 = src[i + 4];
    const x2 = src[i + 5];
    const y2 = src[i + 6];
    if (c === 0) {
      const px = x0 + (x1 - x0) / PHI;
      const py = y0 + (y1 - y0) / PHI;
      out[o++] = 1;
      out[o++] = px; out[o++] = py; out[o++] = x2; out[o++] = y2; out[o++] = x0; out[o++] = y0;
      out[o++] = 0;
      out[o++] = x2; out[o++] = y2; out[o++] = px; out[o++] = py; out[o++] = x1; out[o++] = y1;
    } else {
      const qx = x1 + (x0 - x1) / PHI;
      const qy = y1 + (y0 - y1) / PHI;
      const rx = x1 + (x2 - x1) / PHI;
      const ry = y1 + (y2 - y1) / PHI;
      out[o++] = 1;
      out[o++] = qx; out[o++] = qy; out[o++] = rx; out[o++] = ry; out[o++] = x1; out[o++] = y1;
      out[o++] = 0;
      out[o++] = rx; out[o++] = ry; out[o++] = qx; out[o++] = qy; out[o++] = x0; out[o++] = y0;
      out[o++] = 1;
      out[o++] = rx; out[o++] = ry; out[o++] = x2; out[o++] = y2; out[o++] = x0; out[o++] = y0;
    }
  }
  return out;
}

function seedWheel() {
  const tris = new Float32Array(10 * 7);
  let o = 0;
  for (let k = 0; k < 5; k++) {
    const aBase = (k * Math.PI * 2) / 5;
    const aDiag = aBase + Math.PI / 5;
    const bcos = Math.cos(aBase);
    const bsin = Math.sin(aBase);
    const dcx = Math.cos(aDiag) * PHI;
    const dcy = Math.sin(aDiag) * PHI;
    // Two blue halves of one thick rhomb: apexes on the unit circle, far corner at φ.
    tris[o++] = 1;
    tris[o++] = Math.cos(aBase + Math.PI * 0.4); tris[o++] = Math.sin(aBase + Math.PI * 0.4);
    tris[o++] = 0; tris[o++] = 0;
    tris[o++] = dcx; tris[o++] = dcy;
    tris[o++] = 1;
    tris[o++] = bcos; tris[o++] = bsin;
    tris[o++] = dcx; tris[o++] = dcy;
    tris[o++] = 0; tris[o++] = 0;
  }
  return tris;
}

const REDS = ['#cf8a3e', '#c57f36', '#d9984b'];
const BLUES = ['#eae4d2', '#e0dac6', '#f0ebdc'];
const BG = '#12151b';

function drawTris(c2d, tris) {
  c2d.setTransform(1, 0, 0, 1, 0, 0);
  c2d.clearRect(0, 0, c2d.canvas.width, c2d.canvas.height);
  const s = fitScale * DPR;
  c2d.setTransform(s, 0, 0, s, (W * DPR) / 2, (H * DPR) / 2);
  c2d.lineWidth = 1.4 / s;
  c2d.lineJoin = 'round';
  c2d.strokeStyle = 'rgba(18, 21, 27, 0.3)';
  for (let i = 0; i < tris.length; i += 7) {
    const pal = tris[i] ? BLUES : REDS;
    c2d.fillStyle = pal[(i / 7) % pal.length];
    c2d.beginPath();
    c2d.moveTo(tris[i + 1], tris[i + 2]);
    c2d.lineTo(tris[i + 3], tris[i + 4]);
    c2d.lineTo(tris[i + 5], tris[i + 6]);
    c2d.closePath();
    c2d.fill();
    c2d.stroke();
  }
}

// Level state. The page opens mid-sequence at START_LEVEL so the ribbons are already
// showing; the sequence still climbs to the finest level, restarts from the seed wheel,
// and climbs again.
const START_LEVEL = 3;
let level = START_LEVEL;
let curTris = (() => {
  let t = seedWheel();
  for (let l = 0; l < START_LEVEL; l++) t = substitute(t);
  return t;
})();
let nextTris = null;
let frontCv = document.createElement('canvas');
let backCv = document.createElement('canvas');
let fading = false;
let fadeStart = 0;
let fadeDur = FADE;
let nextEvent = 0;
let shownLevel = -1;

function buildBack(nextLevel) {
  let tris = curTris;
  for (let l = level; l < nextLevel; l++) tris = substitute(tris);
  if (nextLevel === 0) tris = seedWheel();
  nextTris = tris;
  drawTris(backCv.getContext('2d'), tris);
  fading = true;
  fadeStart = performance.now() / 1000;
  fadeDur = nextLevel === 0 ? RESTART_FADE : FADE;
}

function promote() {
  const tmp = frontCv;
  frontCv = backCv;
  backCv = tmp;
  curTris = nextTris;
  level = (level + 1) % (MAX_LEVEL + 1);
  fading = false;
}

function updateReadout() {
  if (shownLevel === level) return;
  shownLevel = level;
  let count = 0;
  for (let i = 0; i < curTris.length; i += 7) count++;
  levelEl.textContent = String(level);
  tilesEl.textContent = String(count);
  powEl.textContent = String(level);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  for (const cv of [canvas, frontCv, backCv]) {
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
  }
  fitScale = (Math.min(W, H) * FIT) / PHI;
  drawTris(frontCv.getContext('2d'), curTris);
  if (fading && nextTris) drawTris(backCv.getContext('2d'), nextTris);
}

function frame() {
  const now = performance.now() / 1000;
  if (!fading && now >= nextEvent) {
    buildBack(level === MAX_LEVEL ? 0 : level + 1);
  }
  if (fading && now >= fadeStart + fadeDur) {
    promote();
    nextEvent = now + LEVEL_T - FADE;
    updateReadout();
  }
  const rot = now * SPIN;
  const fadeK = fading ? Math.min(1, (now - fadeStart) / fadeDur) : 0;

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W * CENTER_X, H * CENTER_Y);
  ctx.rotate(rot);
  ctx.drawImage(frontCv, -W / 2, -H / 2, W, H);
  if (fading) {
    ctx.globalAlpha = fadeK * fadeK * (3 - 2 * fadeK);
    ctx.drawImage(backCv, -W / 2, -H / 2, W, H);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  requestAnimationFrame(frame);
}

layout();
updateReadout();
nextEvent = performance.now() / 1000 + FIRST_FADE_AT;
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
