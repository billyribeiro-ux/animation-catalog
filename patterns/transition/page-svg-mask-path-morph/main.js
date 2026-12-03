/**
 * SVG clip-path morph. The incoming page is clipped by a <clipPath> whose single path is
 * rebuilt every frame: a closed Catmull-Rom curve through twelve points whose radii are
 * keyed from a small circle at the call-to-action, through a lobed splash, out to a shape
 * that swallows the viewport. The d attribute morphs continuously between the shapes, so
 * the reveal edge stays organic the whole way. The Close button runs the morph backwards.
 */
import gsap from 'gsap';

// The gate samples wall-clock frames; big render gaps must fast-forward the tween,
// not be trimmed away by GSAP's lag smoothing.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.2; // seconds for the morph to swallow the page
const EASE = 'power2.out'; // front-loaded, so the blob is unmistakably mid-flight early
const POINTS = 12; // points in the blob; every shape key uses the same count
const START_RADIUS = 100; // px radius of the circle the morph starts from, at the CTA centre
const MID_RADIUS = 180; // px radius of the lobed mid shape
const MID_LOBES = [1, 1.9, 1.25, 2.3, 1.1, 1.75, 2.45, 1.2, 1.65, 2.15, 1.0, 1.5];
const MID_AT = 0.42; // morph progress where the mid shape peaks
const COVER_PAD = 1.08; // final radii as a multiple of the distance to the farthest corner
const COVER_LOBES = [1.1, 1.05, 1.13, 1.06, 1.1, 1.05, 1.14, 1.06, 1.11, 1.05, 1.13, 1.06];
const SWIRL = 0.8; // radians the blob turns while it morphs
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('.view-a');
const viewB = document.querySelector('.view-b');
const innerB = document.querySelector('.inner-b');
const scrim = document.querySelector('.scrim');
const morphPath = document.getElementById('morph-path');
const enter = document.getElementById('enter');

const ONES = new Array(POINTS).fill(1);
let cx = 0;
let cy = 0;
let radiiStart = [];
let radiiMid = [];
let radiiCover = [];

function measure() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const box = enter.getBoundingClientRect();
  cx = box.left + box.width / 2;
  cy = box.top + box.height / 2;
  // The blob starts at the CTA, so it must reach the corner farthest from that point.
  const far = Math.max(
    Math.hypot(cx, cy),
    Math.hypot(w - cx, cy),
    Math.hypot(cx, h - cy),
    Math.hypot(w - cx, h - cy)
  );
  radiiStart = ONES.map(() => START_RADIUS);
  radiiMid = MID_LOBES.map((m) => m * MID_RADIUS);
  radiiCover = COVER_LOBES.map((m) => m * far * COVER_PAD);
}

// Closed Catmull-Rom through the points, emitted as cubic segments for the d attribute.
function blobD(radii, rot) {
  const pts = [];
  for (let i = 0; i < POINTS; i++) {
    const a = (i / POINTS) * Math.PI * 2 + rot;
    pts.push([cx + Math.cos(a) * radii[i], cy + Math.sin(a) * radii[i]]);
  }
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < POINTS; i++) {
    const p0 = pts[(i + POINTS - 1) % POINTS];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % POINTS];
    const p3 = pts[(i + 2) % POINTS];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return `${d} Z`;
}

const smooth = (x, a, b) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const mixR = (from, to, t) => from.map((v, i) => v + (to[i] - v) * t);

const state = { p: 0 };
function apply() {
  let radii = mixR(radiiStart, radiiMid, smooth(state.p, 0, MID_AT));
  radii = mixR(radii, radiiCover, smooth(state.p, MID_AT, 1));
  morphPath.setAttribute('d', blobD(radii, state.p * SWIRL));
}

measure();
apply();

gsap.set(innerB, { scale: 1.12 });
gsap.set('.hero-b', { autoAlpha: 0, y: 30 });

const tl = gsap.timeline({ paused: true });
tl.eventCallback('onStart', () => gsap.set(viewB, { visibility: 'visible' }));
tl.eventCallback('onReverseComplete', () => gsap.set(viewB, { visibility: 'hidden' }));

tl.to(state, { p: 1, duration: DURATION, ease: EASE, onUpdate: apply }, 0)
  .fromTo(innerB, { scale: 1.12 }, { scale: 1, duration: DURATION, ease: 'power2.out' }, 0)
  .to(viewA, { scale: 0.93, duration: DURATION, ease: EASE }, 0)
  .to(scrim, { opacity: 0.45, duration: DURATION, ease: 'power2.inOut' }, 0)
  .fromTo('.hero-b', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power3.out' }, DURATION - 0.85);

enter.addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.play(0);
});
document.getElementById('back').addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.reverse();
});
window.addEventListener('resize', () => {
  measure();
  apply();
});
