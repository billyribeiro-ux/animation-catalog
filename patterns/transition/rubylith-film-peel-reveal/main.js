/**
 * Rubylith film peel transition.
 *
 * The plate on the light table sits under a canvas-drawn sheet of ruby masking film, drawn
 * as a half-plane along the plate diagonal so one straight lifting edge sweeps the plate.
 * A glossy curl tube rides that edge and casts a soft shadow on the artwork it exposes;
 * the film is translucent, so the covered plate ghosts through in ruby while the exposed
 * side reads in full colour. One click runs the whole pass: peel, amber safe-light yielding
 * to daylight, outgoing copy out before incoming copy arrives. A second control lays the
 * mask back down so the pass can be replayed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_START = 0.45; // seconds after the click when the strip begins to travel
const SWEEP_SECONDS = 1.25; // seconds the peel takes to cross the plate
const FILM_ALPHA = 0.84; // ruby density of the film over the plate
const TUBE_WIDTH = 30; // px width of the curled film edge
const SHADOW_WIDTH = 64; // px reach of the shadow the curl casts
const COPY_OUT_AT = 0.14; // seconds when the outgoing copy leaves
const COPY_IN_AT = 1.42; // seconds when the incoming copy arrives
const DAYLIGHT_AT = 1.3; // seconds when the amber light yields to daylight
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('.plate');
const film = document.querySelector('[data-film]');
const ctx = film.getContext('2d');
const warm = document.querySelector('[data-warm]');
const veil = document.querySelector('[data-veil]');
const copyA = document.querySelector('[data-copy-a]');
const copyB = document.querySelector('[data-copy-b]');
const peelBtn = document.querySelector('.peel-btn');
const backBtn = document.querySelector('.back-btn');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const peel = { p: 0 };
const filmAlpha = { v: 1 };
let state = 'a';

function sizeFilm() {
  const box = plate.getBoundingClientRect();
  film.width = Math.max(2, Math.round(box.width * DPR));
  film.height = Math.max(2, Math.round(box.height * DPR));
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(peel.p);
}

function draw(p) {
  const w = film.width / DPR;
  const h = film.height / DPR;
  ctx.clearRect(0, 0, w, h);
  if (p >= 0.995 || filmAlpha.v <= 0.001) return;

  // Along the rotated diagonal the film is the half-plane below edge e on the b axis.
  const span = (w + h) / (2 * Math.SQRT2);
  const edgeStart = span + TUBE_WIDTH / 2 + 8;
  const e = edgeStart - 2 * edgeStart * p;
  const D = Math.hypot(w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 4);

  // Shadow the curl casts onto the freshly exposed artwork.
  const shadow = ctx.createLinearGradient(0, e, 0, e + SHADOW_WIDTH);
  shadow.addColorStop(0, 'rgba(28, 10, 5, 0.35)');
  shadow.addColorStop(1, 'rgba(28, 10, 5, 0)');
  ctx.fillStyle = shadow;
  ctx.fillRect(-D, e, D * 2, SHADOW_WIDTH);

  // The translucent ruby sheet, sheen bands running along the peel direction.
  ctx.globalAlpha = FILM_ALPHA * filmAlpha.v;
  const body = ctx.createLinearGradient(-D, -D, D, D);
  body.addColorStop(0, '#7c1424');
  body.addColorStop(0.5, '#a01f31');
  body.addColorStop(1, '#660f1e');
  ctx.fillStyle = body;
  ctx.fillRect(-D, -D, D * 2, e + D);
  ctx.fillStyle = 'rgba(255, 205, 185, 0.08)';
  ctx.fillRect(-w / 2.6, -D, 64, e + D);
  ctx.fillRect(w / 3.4, -D, 110, e + D);
  ctx.globalAlpha = 1;

  // The curl: a glossy rolled tube riding the lifting edge.
  const tube = ctx.createLinearGradient(0, e - TUBE_WIDTH / 2, 0, e + TUBE_WIDTH / 2);
  tube.addColorStop(0, 'rgba(130, 22, 38, 0)');
  tube.addColorStop(0.34, '#a61f31');
  tube.addColorStop(0.55, '#ffc6b2');
  tube.addColorStop(0.78, '#8c1a2b');
  tube.addColorStop(1, '#3f0a13');
  ctx.strokeStyle = tube;
  ctx.lineWidth = TUBE_WIDTH;
  ctx.beginPath();
  ctx.moveTo(-D, e);
  ctx.lineTo(D, e);
  ctx.stroke();

  // Fold seam where the curl meets the flat film.
  ctx.strokeStyle = 'rgba(46, 7, 12, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-D, e - TUBE_WIDTH / 2 + 1.5);
  ctx.lineTo(D, e - TUBE_WIDTH / 2 + 1.5);
  ctx.stroke();

  ctx.restore();
}

function runPass() {
  const tl = gsap.timeline({ onComplete: () => { state = 'b'; } });
  tl.to(
    peel,
    {
      p: 1,
      duration: SWEEP_SECONDS,
      ease: 'power1.inOut',
      onUpdate: () => draw(peel.p),
    },
    SWEEP_START
  );
  tl.to(copyA, { autoAlpha: 0, y: -16, duration: 0.28, ease: 'power1.in' }, COPY_OUT_AT);
  tl.fromTo(
    copyB,
    { autoAlpha: 0, y: 22 },
    { autoAlpha: 1, y: 0, duration: 0.38, ease: 'power2.out', immediateRender: false },
    COPY_IN_AT
  );
  tl.to(warm, { opacity: 0, duration: 0.6, ease: 'power1.inOut' }, SWEEP_START + 0.1);
  tl.to(veil, { opacity: 1, duration: 0.48, ease: 'power1.inOut' }, DAYLIGHT_AT);
}

function runRestore() {
  const tl = gsap.timeline({ onComplete: () => { state = 'a'; } });
  gsap.set(peel, { p: 0 });
  tl.set(filmAlpha, { v: 0 }, 0);
  tl.call(() => draw(0), null, 0.01);
  tl.to(
    filmAlpha,
    { v: 1, duration: 0.55, ease: 'power1.inOut', onUpdate: () => draw(0) },
    0.08
  );
  tl.to(veil, { opacity: 0, duration: 0.4, ease: 'power1.inOut' }, 0);
  tl.to(warm, { opacity: 1, duration: 0.4, ease: 'power1.inOut' }, 0);
  tl.to(copyB, { autoAlpha: 0, y: 14, duration: 0.24, ease: 'power1.in' }, 0);
  tl.fromTo(
    copyA,
    { autoAlpha: 0, y: -14 },
    { autoAlpha: 1, y: 0, duration: 0.34, ease: 'power2.out', immediateRender: false },
    0.2
  );
}

peelBtn.addEventListener('click', () => {
  if (state === 'a') {
    state = 'peel';
    runPass();
  }
});
backBtn.addEventListener('click', () => {
  if (state === 'b') {
    state = 'restore';
    runRestore();
  }
});

window.addEventListener('resize', sizeFilm);
sizeFilm();
