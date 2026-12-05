/**
 * Cutout shape hard cuts. Jagged paper cutouts slam across the frame on click in hard
 * rotated cuts — no easing, each snapping in with a frame shake, Matisse-black with one
 * vermilion, one ochre and one bone — until coverage, then they shear away one by one onto
 * the next view. Title-sequence violence; the second click cuts back the other way.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLAM_BASE = 0.03;   // seconds, the first cutout lands
const SLAM_STEP = 0.048;  // seconds between slam-ins
const BASE_AT = 0.34;     // seconds, the black backing sheet lands for full coverage
const SWAP_AT = 0.45;     // seconds, the view swap behind the cutouts
const EXIT_BASE = 0.56;   // seconds, the backing sheet cuts out
const EXIT_STEP = 0.065;  // seconds between cut-outs
const EXIT_HOLD = 0.05;   // seconds a sheared cutout holds before vanishing
const SHAKE = 11;         // max frame shake in px
// ---------------------------------------------------------------------------------------------

const frameEl = document.querySelector('[data-frame]');
const base = document.querySelector('[data-base]');
const cuts = [...document.querySelectorAll('[data-cut]')];
const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const button = document.querySelector('[data-action]');

gsap.set(cuts, { rotation: (i, el) => parseFloat(el.dataset.rot || '0') });

const shakes = cuts.map((el, i) => ({
  dx: ((i * 73) % (SHAKE * 2)) - SHAKE,
  dy: ((i * 41) % (SHAKE * 2)) - SHAKE,
}));

function slamIn(tl, order) {
  order.forEach((idx, k) => {
    const t = SLAM_BASE + k * SLAM_STEP;
    tl.set(cuts[idx], { autoAlpha: 1, x: 0 }, t);
    tl.set(frameEl, { x: shakes[idx].dx, y: shakes[idx].dy }, t);
    tl.set(frameEl, { x: 0, y: 0 }, t + 0.045);
  });
  tl.fromTo(base, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06, ease: 'none' }, BASE_AT);
}

function cutOut(tl, order) {
  tl.set(base, { autoAlpha: 0 }, EXIT_BASE);
  order.forEach((idx, k) => {
    const t = EXIT_BASE + 0.01 + k * EXIT_STEP;
    tl.set(cuts[idx], { x: 90 }, t);
    tl.set(cuts[idx], { autoAlpha: 0 }, t + EXIT_HOLD);
    tl.set(frameEl, { x: shakes[idx].dx * 0.6, y: shakes[idx].dy * 0.6 }, t);
    tl.set(frameEl, { x: 0, y: 0 }, t + 0.05);
  });
  tl.set(frameEl, { x: 0, y: 0 }, EXIT_BASE + 0.02 + order.length * EXIT_STEP + 0.2);
}

let busy = false;
let forward = true;

function pass() {
  const showEl = forward ? viewB : viewA;
  const hideEl = forward ? viewA : viewB;
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
      forward = !forward;
      button.textContent = forward ? 'Cut to the vernissage' : 'Back to the wall';
      gsap.set(cuts, { clearProps: 'x' });
    },
  });
  slamIn(tl, [0, 1, 2, 3, 4, 5, 6, 7]);
  tl.set(showEl, { autoAlpha: 1 }, SWAP_AT);
  tl.set(hideEl, { autoAlpha: 0 }, SWAP_AT);
  cutOut(tl, [7, 5, 3, 1, 6, 4, 2, 0]);
}

button.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  gsap.set(frameEl, { x: 0, y: 0 });
  pass();
});
