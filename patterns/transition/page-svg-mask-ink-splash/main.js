/**
 * Ink-splash clip reveal. The incoming page is clipped by an SVG clipPath holding one big
 * lobed ink blob plus a ring of droplets and teardrops. The blob blooms slowly from the
 * call-to-action and then accelerates until it swallows the viewport; each droplet pops
 * ahead of the wave on its own delay with a back-out overshoot, throwing spots of the new
 * page onto the old one mid-flight. The Close button runs the bloom backwards.
 */
import gsap from 'gsap';

// The gate samples wall-clock frames; big render gaps must fast-forward the tween,
// not be trimmed away by GSAP's lag smoothing.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.1; // seconds for the bloom to swallow the page
const POINTS = 14; // points in the main blob
const MAIN_LOBES = [1, 1.26, 1.05, 1.34, 1.02, 1.2, 1.38, 1.06, 1.28, 1.1, 1.22, 1.03, 1.3, 1.12];
const COVER_PAD = 1.08; // main blob's smallest reach as a multiple of the farthest-corner distance
const DROPLETS = 12; // droplets + teardrops thrown ahead of the wave
const POP_WINDOW = 0.16; // morph progress each droplet takes to pop in
const DELAY_SPREAD = 0.3; // latest droplet delay, in morph progress
const BLOOM_POWER = 1.2; // gentle exponent on the main blob; the tween ease front-loads it
const SWIRL = 24; // degrees the main blob turns while blooming
const SEED = 4;
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('.view-a');
const viewB = document.querySelector('.view-b');
const innerB = document.querySelector('.inner-b');
const scrim = document.querySelector('.scrim');
const mainPath = document.getElementById('splash-main');
const splashClip = document.getElementById('splash-clip');
const enter = document.getElementById('enter');

let cx = 0;
let cy = 0;
let drops = [];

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

// Closed Catmull-Rom through polar points, emitted as cubic segments.
function blobD(radii) {
  const pts = [];
  for (let i = 0; i < POINTS; i++) {
    const a = (i / POINTS) * Math.PI * 2;
    pts.push([Math.cos(a) * radii[i], Math.sin(a) * radii[i]]);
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

// A teardrop: pointed top, round bottom, drawn around its own origin.
function dropPath(r) {
  return `M 0 ${-r} C ${r * 0.9} ${-r * 0.3} ${r * 0.85} ${r * 0.5} 0 ${r} C ${-r * 0.85} ${r * 0.5} ${-r * 0.9} ${-r * 0.3} 0 ${-r} Z`;
}

function rebuild() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const box = enter.getBoundingClientRect();
  cx = box.left + box.width / 2;
  cy = box.top + box.height / 2;
  // The splash starts at the CTA, so it must reach the corner farthest from that point.
  const far = Math.max(
    Math.hypot(cx, cy),
    Math.hypot(w - cx, cy),
    Math.hypot(cx, h - cy),
    Math.hypot(w - cx, h - cy)
  );
  const rMin = far * COVER_PAD;
  mainPath.setAttribute('d', blobD(MAIN_LOBES.map((m) => m * rMin)));

  const rng = mulberry32(SEED);
  const NS = 'http://www.w3.org/2000/svg';
  // clipPath content must be shapes directly (a <g> inside clipPath is dropped by Chrome),
  // so droplets live as siblings of the main path and are removed individually on rebuild.
  drops.forEach((dr) => dr.el.remove());
  drops = [];
  const spread = Math.hypot(w, h) / 2;
  for (let i = 0; i < DROPLETS; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = spread * (0.3 + rng() * 0.62);
    const r = 22 + rng() * 58;
    const el = document.createElementNS(NS, i % 4 === 3 ? 'path' : 'circle');
    if (i % 4 === 3) el.setAttribute('d', dropPath(r * 1.3));
    else el.setAttribute('r', String(r));
    splashClip.appendChild(el);
    drops.push({
      el,
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      rot: Math.round((angle * 180) / Math.PI + 90 + (rng() - 0.5) * 60),
      delay: 0.05 + rng() * DELAY_SPREAD,
    });
  }
}

const state = { p: 0 };
function apply() {
  const p = state.p;
  const mS = Math.pow(p, BLOOM_POWER);
  mainPath.setAttribute(
    'transform',
    `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${(p * SWIRL).toFixed(2)}) scale(${mS.toFixed(4)})`
  );
  drops.forEach((dr) => {
    const u = Math.min(1, Math.max(0, (p - dr.delay) / POP_WINDOW));
    const s = u <= 0 ? 0 : 1 + 2.70158 * Math.pow(u - 1, 3) + 1.70158 * Math.pow(u - 1, 2);
    dr.el.setAttribute('transform', `translate(${dr.x.toFixed(1)} ${dr.y.toFixed(1)}) rotate(${dr.rot}) scale(${s.toFixed(4)})`);
  });
}

rebuild();
apply();

gsap.set(innerB, { scale: 1.08 });
gsap.set('.hero-b', { autoAlpha: 0, y: 30 });

const tl = gsap.timeline({ paused: true });
tl.eventCallback('onStart', () => gsap.set(viewB, { visibility: 'visible' }));
tl.eventCallback('onReverseComplete', () => gsap.set(viewB, { visibility: 'hidden' }));

tl.to(state, { p: 1, duration: DURATION, ease: 'power1.out', onUpdate: apply }, 0)
  .fromTo(innerB, { scale: 1.08 }, { scale: 1, duration: DURATION, ease: 'power2.out' }, 0)
  .to(viewA, { scale: 0.94, duration: DURATION, ease: 'power2.in' }, 0)
  .to(scrim, { opacity: 0.45, duration: DURATION, ease: 'power2.in' }, 0)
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
  rebuild();
  apply();
});
