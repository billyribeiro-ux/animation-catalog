/**
 * Starburst iris. The photograph and a red blade layer behind it are clipped by a
 * twelve-point star polygon that is recomputed from a single progress value every tick: the
 * outer radius grows from a pinprick to past the frame corners, the inner radius opens with
 * it, and the whole star rotates through a fixed twist so the blades visibly turn while the
 * aperture dilates. The blade layer runs one step ahead, and a thin lens ring draws itself
 * around the iris as it opens.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the iris lags behind the scroll
const SPIKES = 12; // points of the star
const INNER_RATIO = 0.72; // inner radius as a share of the outer radius
const TWIST = 70; // degrees the star turns across the full bloom
const START_RADIUS = 0.05; // outer radius at rest, as a share of the half diagonal
const END_RADIUS = 1.6; // outer radius fully open; its valleys must clear the frame corners
const BLADE_LEAD = 0.05; // how far the red blade layer leads the photograph
const OPEN_START = 0.08; // where the iris starts opening on the timeline
const OPEN_DURATION = 0.82; // share of the timeline the dilation takes
const FSTOPS = ['f/16', 'f/11', 'f/8', 'f/5.6', 'f/4', 'f/2.8', 'f/2', 'f/1.4'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const clipEl = document.querySelector('[data-clip]');
const blade = document.querySelector('[data-blade]');
const photo = document.querySelector('[data-photo]');
const ring = document.querySelector('[data-ring]');
const ringCircle = document.querySelector('[data-ring-circle]');
const readout = document.querySelector('[data-readout]');

let W = 1;
let H = 1;
let CX = 0.5;
let CY = 0.5;
let HALF_DIAG = 1;

const measure = () => {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  CX = W / 2;
  CY = H / 2;
  HALF_DIAG = Math.hypot(W, H) / 2;
};

const starClip = (p) => {
  const outer = HALF_DIAG * (START_RADIUS + (END_RADIUS - START_RADIUS) * p);
  const inner = outer * INNER_RATIO * (0.45 + 0.55 * p);
  const rot = ((TWIST * p) * Math.PI) / 180;
  const pts = [];
  for (let i = 0; i < SPIKES * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (i * Math.PI) / SPIKES;
    pts.push(`${(CX + Math.cos(a) * r).toFixed(1)}px ${(CY + Math.sin(a) * r).toFixed(1)}px`);
  }
  return `polygon(${pts.join(', ')})`;
};

const iris = { p: 0 };
const apply = () => {
  const p = iris.p;
  clipEl.style.clipPath = starClip(p);
  blade.style.clipPath = starClip(Math.min(1, p + BLADE_LEAD));
  const stop = Math.min(FSTOPS.length - 1, Math.floor(p * FSTOPS.length));
  readout.textContent = FSTOPS[stop];
};

measure();
apply();
gsap.set(ring, { scale: 0.12, transformOrigin: '50% 50%' });
gsap.set(photo, { scale: 1.08, transformOrigin: '50% 50%' });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '.hero',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .fromTo(iris, { p: 0 }, { p: 1, duration: OPEN_DURATION, ease: 'power2.inOut', onUpdate: apply }, OPEN_START)
  .to(ring, { scale: 1, duration: OPEN_DURATION, ease: 'power2.inOut' }, OPEN_START)
  .fromTo(ringCircle, { attr: { 'stroke-dasharray': '0 100' } }, { attr: { 'stroke-dasharray': '100 100' }, duration: OPEN_DURATION, ease: 'power2.inOut' }, OPEN_START)
  .to(photo, { scale: 1, duration: 0.9, ease: 'power2.out' }, OPEN_START);

window.addEventListener('resize', () => {
  measure();
  apply();
});
