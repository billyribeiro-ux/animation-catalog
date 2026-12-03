/**
 * Camera aperture iris: six interlocking SVG blades retract radially and rotate around the optical
 * axis on scroll, opening from a tight central hexagon pinhole to reveal a full-bleed landscape.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BLADE_COUNT = 6;
const MIN_RADIUS = 62; // starting pinhole apothem in SVG units
const MAX_RADIUS = 790; // open apothem clearing the 1280x720 viewport corners
const IRIS_ROTATION = 42; // degrees the blades rotate while opening
const SCRUB = 0.85; // seconds the iris lags behind scroll
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const bladesGroup = document.querySelector('[data-blades]');
const seamsGroup = document.querySelector('[data-seams]');
const ring = document.querySelector('[data-ring]');
const photo = document.querySelector('[data-photo]');
const copy = document.querySelector('[data-copy]');
const hint = document.querySelector('[data-hint]');
const fstopEl = document.querySelector('[data-fstop]');
const diamEl = document.querySelector('[data-diam]');
const pctEl = document.querySelector('[data-pct]');

const TAN_HALF = Math.tan(Math.PI / BLADE_COUNT);
const STEP_DEG = 360 / BLADE_COUNT;
const blades = [];
const seams = [];

for (let i = 0; i < BLADE_COUNT; i++) {
  const poly = document.createElementNS(SVG_NS, 'polygon');
  poly.setAttribute('points', '0,0 0,1600 1600,1600 1600,0');
  poly.setAttribute('fill', 'url(#bladeMetal)');
  poly.setAttribute('stroke', 'rgba(243, 240, 232, 0.08)');
  poly.setAttribute('stroke-width', '1');
  bladesGroup.appendChild(poly);
  blades.push(poly);

  // Drawn on top so all six interlocking blade seams look symmetrically woven.
  const seam = document.createElementNS(SVG_NS, 'line');
  seam.setAttribute('x1', '0');
  seam.setAttribute('y1', '0');
  seam.setAttribute('x2', '0');
  seam.setAttribute('y2', '1600');
  seam.setAttribute('stroke', 'rgba(226, 164, 82, 0.34)');
  seam.setAttribute('stroke-width', '1.4');
  seamsGroup.appendChild(seam);
  seams.push(seam);
}

const state = { progress: 0 };

function updateIris(p) {
  // Ease radius slightly so the mid-scroll frame opens dramatically while staying clearly hexagonal.
  const eased = p * p * 0.35 + p * 0.65;
  const r = MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * eased;
  const yShift = -r * TAN_HALF;
  const rotOffset = IRIS_ROTATION * p;

  for (let i = 0; i < BLADE_COUNT; i++) {
    const deg = i * STEP_DEG + rotOffset;
    const xform = `rotate(${deg.toFixed(2)}) translate(${r.toFixed(2)} ${yShift.toFixed(2)})`;
    blades[i].setAttribute('transform', xform);
    seams[i].setAttribute('transform', xform);
  }

  const fstop = 22 * Math.pow(1.4 / 22, p);
  const diamMm = Math.round(4 + 46 * p);
  fstopEl.textContent = `f/${fstop.toFixed(1)}`;
  diamEl.textContent = `${String(diamMm).padStart(2, '0')} mm`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}% OPEN`;
  ring.setAttribute('opacity', String(Math.max(0, 1 - p * 1.45).toFixed(3)));
}

gsap.set(photo, { scale: 1.15 });
gsap.set(copy, { autoAlpha: 0, y: 26 });
gsap.set(hint, { autoAlpha: 1, y: 0 });
updateIris(0);

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(
  state,
  {
    progress: 1,
    onUpdate: () => updateIris(state.progress),
  },
  0
)
  .to(photo, { scale: 1 }, 0)
  .to(hint, { autoAlpha: 0, y: 14, duration: 0.22 }, 0.04)
  .to(copy, { autoAlpha: 1, y: 0, duration: 0.32, ease: 'power2.out' }, 0.58);
