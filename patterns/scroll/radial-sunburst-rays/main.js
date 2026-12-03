/**
 * Radial sunburst rays: 24 SVG wedges fan out from a tight solstice arc to a full 360-degree
 * corona while elongating and rotating around a fixed central badge in sync with scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RAY_COUNT = 24;
const SCRUB = 0.9; // seconds the sunburst lags behind scroll
const START_SPAN_DEG = 72; // angular arc of the folded cluster at scroll 0
const ROTATION_DEG = 90; // total clockwise rotation across the scroll range
const MIN_RAY_SCALE = 0.42; // starting radial length factor at scroll 0
const PALETTE = ['#d44d1a', '#e89c31', '#1f1b18', '#c6682c'];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const wheel = document.querySelector('[data-wheel]');
const angleLabel = document.querySelector('[data-angle]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const rays = [];
for (let i = 0; i < RAY_COUNT; i++) {
  const g = document.createElementNS(SVG_NS, 'g');
  const major = i % 2 === 0;
  const innerR = 138;
  const outerR = major ? 590 : 480;
  const halfBase = major ? 12 : 7;
  const halfTip = major ? 34 : 18;

  const poly = document.createElementNS(SVG_NS, 'polygon');
  poly.setAttribute(
    'points',
    `${-halfBase},${-innerR} ${halfBase},${-innerR} ${halfTip},${-outerR} ${-halfTip},${-outerR}`
  );
  poly.setAttribute('fill', PALETTE[i % PALETTE.length]);
  poly.setAttribute('fill-opacity', major ? '0.92' : '0.68');

  const spine = document.createElementNS(SVG_NS, 'line');
  spine.setAttribute('x1', '0');
  spine.setAttribute('y1', String(-innerR));
  spine.setAttribute('x2', '0');
  spine.setAttribute('y2', String(-outerR - 24));
  spine.setAttribute('stroke', 'rgba(25, 21, 18, 0.24)');
  spine.setAttribute('stroke-width', '1');

  g.append(poly, spine);
  wheel.appendChild(g);
  rays.push({ el: g, index: i, major });
}

const state = { progress: 0 };

function applyProgress(p) {
  const span = START_SPAN_DEG + (360 - START_SPAN_DEG) * p;
  const wheelRot = ROTATION_DEG * p;
  wheel.setAttribute('transform', `rotate(${wheelRot.toFixed(2)})`);

  for (let i = 0; i < rays.length; i++) {
    const { el, major } = rays[i];
    const t = i / RAY_COUNT;
    const angle = -span * 0.5 + span * t;
    const wave = Math.sin((t * 4 + p * 2) * Math.PI) * 0.05 * (1 - p);
    const scaleY = MIN_RAY_SCALE + (1 - MIN_RAY_SCALE) * p + (major ? 0.04 : 0) + wave;
    const scaleX = 0.62 + 0.38 * p;
    el.setAttribute(
      'transform',
      `rotate(${angle.toFixed(2)}) scale(${scaleX.toFixed(3)} ${scaleY.toFixed(3)})`
    );
  }

  const arcText = String(Math.round(span)).padStart(3, '0');
  const rotText = String(Math.round(wheelRot)).padStart(3, '0');
  angleLabel.textContent = `ARC ${arcText}° · ${rotText}°`;
  readout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  gsap.set(fill, { scaleX: p });
}

applyProgress(0);

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  progress: 1,
  onUpdate: () => applyProgress(state.progress),
});
