/**
 * Geometric eye: scroll first squashes the whole eye group flat, then lifts it open while the
 * iris grows inside its clip, the spokes turn and the pupil dilates. Everything radial around
 * the eye is generated here so the geometry stays exact.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the eye lags behind the scroll
const PUPIL_FROM = 30; // pupil radius while closed
const PUPIL_TO = 64; // pupil radius fully dilated
const CX = 450; // eye centre, matches the viewBox
const CY = 340;
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const make = (name, attrs, parent) => {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  parent.appendChild(node);
  return node;
};

// Spokes inside the iris ring
const spokes = document.querySelector('[data-spokes]');
for (let i = 0; i < 14; i++) {
  const a = (i / 14) * Math.PI * 2;
  make(
    'line',
    {
      x1: CX + Math.cos(a) * 62,
      y1: CY + Math.sin(a) * 62,
      x2: CX + Math.cos(a) * 112,
      y2: CY + Math.sin(a) * 112,
    },
    spokes
  );
}

// Lashes fanning off the upper lid: points along the quad curve, pushed along its normal
const lashes = document.querySelector('[data-lashes]');
for (let i = 0; i < 9; i++) {
  const t = 0.1 + (i / 8) * 0.8;
  const x = 170 + 560 * t;
  const y = CY - 440 * t * (1 - t);
  const nx = -440 * (1 - 2 * t);
  const ny = -560;
  const len = Math.hypot(nx, ny);
  const ux = nx / len;
  const uy = ny / len;
  const size = 30 - Math.abs(0.5 - t) * 26; // longest over the centre of the lid
  make(
    'line',
    { x1: x + ux * 10, y1: y + uy * 10, x2: x + ux * (10 + size), y2: y + uy * (10 + size) },
    lashes
  );
}

// Rays ringing the whole eye
const rays = document.querySelector('[data-rays]');
const RAY_IN = 302;
const RAY_OUT = 334;
for (let i = 0; i < 24; i++) {
  const a = (i / 24) * Math.PI * 2;
  make(
    'line',
    {
      x1: CX + Math.cos(a) * RAY_IN,
      y1: CY + Math.sin(a) * RAY_IN,
      x2: CX + Math.cos(a) * RAY_OUT,
      y2: CY + Math.sin(a) * RAY_OUT,
    },
    rays
  );
}

const eye = document.querySelector('[data-eye]');
const inner = document.querySelector('[data-inner]');
const pupil = document.querySelector('[data-pupil]');
const readout = document.querySelector('[data-readout]');
const origin = CX + ' ' + CY;

gsap.set(eye, { scaleY: 0.05, svgOrigin: origin });
gsap.set(rays, { scale: 0.55, opacity: 0, svgOrigin: origin });
gsap.set(inner, { scale: 0.55, svgOrigin: origin });
gsap.set(pupil, { attr: { r: PUPIL_FROM } });

const timeline = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0') + '%';
    },
  },
});

timeline.to(eye, { scaleY: 1, duration: 0.38 }, 0.02);
timeline.to(rays, { scale: 1, opacity: 0.85, duration: 0.3 }, 0.16);
timeline.to(inner, { scale: 1, duration: 0.3 }, 0.22);
timeline.to(spokes, { rotation: 14, svgOrigin: origin, duration: 0.65, ease: 'none' }, 0.3);
timeline.to(pupil, { attr: { r: PUPIL_TO }, duration: 0.48, ease: 'power1.inOut' }, 0.34);
timeline.to('[data-rings]', { rotation: -10, svgOrigin: origin, duration: 1, ease: 'none' }, 0);
