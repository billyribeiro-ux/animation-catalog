/**
 * Torn-paper sweep. The incoming page hangs from above the viewport like a torn sheet:
 * its leading edge is a torn line — small roughness with the occasional deep rip — and the
 * sheet translates down until the edge passes the bottom, revealing the new page from the
 * top. An overlay carries a pale paper lip and a soft shadow that ride the same torn edge,
 * and the old page drifts up a little as the sheet passes over it. Close runs the sweep
 * backwards.
 */
import gsap from 'gsap';

// The gate samples wall-clock frames; big render gaps must fast-forward the tween,
// not be trimmed away by GSAP's lag smoothing.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.2; // seconds for the torn edge to sweep the full page
const EASE = 'power1.inOut';
const STEP = 16; // px between torn-edge samples
const BASE_ROUGH = 9; // px of small roughness on the tear
const TEAR_CHANCE = 0.16; // chance a sample starts a deeper rip
const TEAR_DEPTH = 44; // px a deeper rip can reach
const LIP = 8; // px of pale paper backing shown at the torn edge
const SHADOW = 26; // px of shadow cast onto the old page above the edge
const DRIFT = -8; // yPercent the old page drifts while covered
const SEED = 5;
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('.view-a');
const viewB = document.querySelector('.view-b');
const innerB = document.querySelector('.inner-b');
const bgB = document.querySelector('.bg-b');
const scrim = document.querySelector('.scrim');
const tearFill = document.getElementById('tear-fill');
const tearTopG = document.getElementById('tear-top-g');
const tearShadow = document.getElementById('tear-shadow');
const tearLip = document.getElementById('tear-lip');
const enter = document.getElementById('enter');

let startTy = 0;
let endTy = 0;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function edgePath(points) {
  let d = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 1; i < points.length; i++) d += ` L ${points[i][0].toFixed(1)} ${points[i][1].toFixed(1)}`;
  return d;
}

function rebuild() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const rng = mulberry32(SEED);
  const points = [];
  for (let x = 0; x <= W + STEP; x += STEP) {
    let y = (rng() - 0.5) * 2 * BASE_ROUGH;
    if (rng() < TEAR_CHANCE) y += (rng() - 0.5) * 2 * TEAR_DEPTH;
    points.push([Math.min(x, W), y]);
  }
  const ys = points.map((p) => p[1]);
  const yMin = Math.min(...ys);
  const yMax = Math.max(...ys);
  const body = H + (yMax - yMin) + 80; // how far above the edge the sheet reaches

  const edge = edgePath(points);
  // The sheet's body extends upward from its torn leading edge.
  tearFill.setAttribute('d', `${edge} L ${W} ${-body} L 0 ${-body} Z`);

  // Shadow falls on the old page just below the edge; the pale lip rides on the sheet above it.
  const shadowPts = points.map((p) => [p[0], p[1] + SHADOW]).reverse();
  const lipPts = points.map((p) => [p[0], p[1] - LIP]).reverse();
  tearShadow.setAttribute('d', `${edge} L ${shadowPts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ')} Z`);
  tearLip.setAttribute('d', `${edge} L ${lipPts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ')} Z`);

  startTy = -(yMax + SHADOW + 4); // sheet and its shadow sit fully above the viewport
  endTy = H - yMin + 6; // the shallowest point of the tear is below the fold
}

const state = { p: 0 };
function apply() {
  const ty = startTy + (endTy - startTy) * state.p;
  const t = `translate(0 ${ty.toFixed(1)})`;
  tearFill.setAttribute('transform', t);
  tearTopG.setAttribute('transform', t);
}

rebuild();
apply();

gsap.set(innerB, { scale: 1.04 });
gsap.set(bgB, { yPercent: -5 });
gsap.set('.hero-b', { autoAlpha: 0, y: 34 });

const tl = gsap.timeline({ paused: true });
tl.eventCallback('onStart', () => gsap.set(viewB, { visibility: 'visible' }));
tl.eventCallback('onReverseComplete', () => gsap.set(viewB, { visibility: 'hidden' }));

tl.to(state, { p: 1, duration: DURATION, ease: EASE, onUpdate: apply }, 0)
  .to(bgB, { yPercent: 0, duration: DURATION + 0.2, ease: 'power1.out' }, 0)
  .to(viewA, { yPercent: DRIFT, duration: DURATION, ease: EASE }, 0)
  .to(scrim, { opacity: 0.25, duration: DURATION, ease: 'power1.inOut' }, 0)
  .fromTo('.hero-b', { autoAlpha: 0, y: 34 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power3.out' }, DURATION - 0.9);

enter.addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.play(0);
});
document.getElementById('back').addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.reverse();
});
window.addEventListener('resize', () => {
  rebuild();
  apply();
});
