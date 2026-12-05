/**
 * Moiré interference reveal. Two line gratings fill the page; each keeps a thin ink line with
 * a paper gap, drawn at partial alpha so a single grating reads as a mid-tone mesh and the
 * overlap of both goes near-black. The relative angle breathes, and one grating drifts along
 * its own normal, so wide interference bands — where both gaps agree and the paper opens —
 * sweep across the page and over the giant headline sitting beneath them.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 12; // stripe period, px
const DUTY = 0.45; // share of the period that is ink
const GRAIN_ALPHA = 0.75; // ink alpha of one grating; the overlap of both goes near-black
const BASE_ANGLE = -14; // degrees the whole field leans
const LEAN = 6; // degrees of slow whole-field sway
const REL_MIN = 1.4; // minimum relative angle between gratings, degrees
const REL_MAX = 3.2; // maximum relative angle, degrees — lower means wider bands
const BREATHE = 5; // seconds per breathe of the relative angle
const DRIFT = 8; // px/s one grating crawls along its normal — the bands sweep fast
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
  const lean = BASE_ANGLE + LEAN * Math.sin(t * 0.3);
  const rel =
    (REL_MAX + REL_MIN) / 2 + ((REL_MAX - REL_MIN) / 2) * Math.sin((t * Math.PI * 2) / BREATHE);
  const drift = (t * DRIFT) % PERIOD;

  // Grating A holds its phase; the whole field leans slowly.
  ctx.globalAlpha = GRAIN_ALPHA;
  ctx.fillStyle = patA;
  patA.setTransform(new DOMMatrix().rotate(lean + rel / 2));
  ctx.fillRect(0, 0, W, H);

  // Grating B drifts along its own normal. The interference bands move with that translation
  // amplified by 1/(2·sin(rel/2)), so the paper apertures sweep fast across the page.
  const a = lean - rel / 2;
  ctx.fillStyle = patB;
  patB.setTransform(new DOMMatrix().translate(-Math.sin(a) * drift, Math.cos(a) * drift).rotate(a));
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
