/**
 * Orbit on scroll: satellites ride three elliptical orbits around a studio mark. Scroll
 * advances their common angle; depth along each ellipse drives scale, opacity and stacking
 * order, so the flat rings read as tilted 3D orbits.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 300;    // degrees the constellation turns across the full scroll
const RINGS = [       // per ring: [x, y] radii as fractions of half the small viewport side
  [0.88, 0.38],
  [0.66, 0.27],
  [0.44, 0.17],
];
const START = [8, 188, 68, 248, 128, 308]; // start angle of each satellite, degrees
const RING_OF = [0, 0, 1, 1, 2, 2];        // which ring each satellite rides
const SCALE_NEAR = 1.12; // scale at the front of an orbit
const SCALE_FAR = 0.72;  // scale at the back of an orbit
const SCRUB = 1;         // seconds the motion lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const rings = [...document.querySelectorAll('[data-ring]')];
const sats = [...document.querySelectorAll('[data-sat]')];
const rev = document.querySelector('[data-rev]');
const size = sats.map((el) => ({ w: el.offsetWidth, h: el.offsetHeight }));
let cx = 0;
let cy = 0;
let base = 0;
let current = 0;

function layout() {
  cx = stage.clientWidth / 2;
  cy = stage.clientHeight / 2;
  base = Math.min(cx, cy);
  RINGS.forEach(([rx, ry], i) => {
    rings[i].style.width = `${rx * 2 * base}px`;
    rings[i].style.height = `${ry * 2 * base}px`;
  });
}

function render(p) {
  current = p;
  rev.textContent = `${String(Math.round(p * SWEEP)).padStart(3, '0')}°`;
  sats.forEach((el, i) => {
    const [fx, fy] = RINGS[RING_OF[i]];
    const angle = (START[i] + p * SWEEP) * (Math.PI / 180);
    const x = cx + Math.cos(angle) * fx * base;
    const y = cy + Math.sin(angle) * fy * base;
    const depth = (Math.sin(angle) + 1) / 2; // 1 = front of the ellipse
    const scale = SCALE_FAR + (SCALE_NEAR - SCALE_FAR) * depth;
    el.style.transform = `translate3d(${(x - size[i].w / 2).toFixed(1)}px, ${(y - size[i].h / 2).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    el.style.opacity = (0.38 + 0.62 * depth).toFixed(3);
    el.style.zIndex = 2 + Math.round(depth * 8);
  });
}

const state = { p: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(state, { p: 1, ease: 'none', duration: 1, onUpdate: () => render(state.p) }, 0);

layout();
render(0);

document.fonts.ready.then(() => {
  sats.forEach((el, i) => {
    size[i] = { w: el.offsetWidth, h: el.offsetHeight };
  });
  render(current);
});

window.addEventListener('resize', () => {
  layout();
  render(current);
});
