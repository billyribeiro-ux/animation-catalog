/**
 * Moiré interference reveal. Two line gratings are filled over the page as repeating stripe
 * patterns, each rotated against the other around a slowly leaning base angle. The relative
 * angle breathes, so the interference bands sweep across the hidden headline, opening
 * apertures wherever both gratings gap at once.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 10; // stripe period, px
const DUTY = 0.55; // share of the period that is ink
const BASE_ANGLE = -14; // degrees the whole field leans
const LEAN = 5; // degrees of slow whole-field sway
const REL_MIN = 2.2; // minimum relative angle between gratings, degrees
const REL_MAX = 4.6; // maximum relative angle, degrees
const BREATHE = 6.5; // seconds per breathe of the relative angle
const DRIFT = 16; // px/s one grating crawls along its lines
const INK = '#191510';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let patA = null;
let patB = null;

function buildPatterns() {
  const tile = document.createElement('canvas');
  tile.width = PERIOD * 4;
  tile.height = PERIOD;
  const tc = tile.getContext('2d');
  tc.fillStyle = INK;
  tc.fillRect(0, 0, PERIOD * DUTY, PERIOD);
  patA = ctx.createPattern(tile, 'repeat');
  patB = ctx.createPattern(tile, 'repeat');
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  const lean = BASE_ANGLE + LEAN * Math.sin(t * 0.13);
  const rel =
    (REL_MAX + REL_MIN) / 2 + ((REL_MAX - REL_MIN) / 2) * Math.sin((t * Math.PI * 2) / BREATHE);
  const half = rel / 2;
  const drift = (t * DRIFT) % PERIOD;
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = patA;
  patA.setTransform(new DOMMatrix().translate(drift, 0).rotate(lean + half));
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = patB;
  patB.setTransform(new DOMMatrix().translate(0, -drift * 0.6).rotate(lean - half));
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}

function frame(now) {
  draw(now / 1000);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
buildPatterns();
layout();
draw(0);
requestAnimationFrame(frame);
