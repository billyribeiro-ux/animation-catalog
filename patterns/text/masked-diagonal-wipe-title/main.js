/**
 * Masked diagonal wipe title. Drives a mathematically exact 45-degree CSS polygon clip-path
 * across a dark exhibition poster on scroll, paired with an aligned SVG razor edge line so
 * the headline transitions cleanly from hollow ghost outline to bold solid white fill.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the diagonal wipe lags behind scroll
const START_FRACTION = 0.14; // initial diagonal sweep fraction visible at scroll 0
const END_FRACTION = 1.02; // final diagonal sweep fraction at full scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const over = document.querySelector('[data-over]');
const edgeSvg = document.querySelector('[data-edge-svg]');
const edgeLine = document.querySelector('[data-edge-line]');
const pctEl = document.querySelector('[data-pct]');
const statusEl = document.querySelector('[data-status]');

const state = { progress: 0 };

function applyWipe(p) {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  edgeSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);

  // A true 45-degree cut satisfies x + y = d as d sweeps across [0, w + h].
  const frac = START_FRACTION + (END_FRACTION - START_FRACTION) * p;
  const d = frac * (w + h);

  const pts = [[0, 0]];
  if (d <= w) {
    pts.push([d, 0]);
  } else {
    pts.push([w, 0]);
    pts.push([w, Math.min(h, d - w)]);
  }
  if (d > h) {
    pts.push([Math.min(w, d - h), h]);
  }
  pts.push([0, Math.min(h, d)]);

  const poly = pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ');
  over.style.clipPath = `polygon(${poly})`;

  // Align the crimson razor accent line along the exact diagonal boundary.
  const ax = d <= w ? d : w;
  const ay = d <= w ? 0 : Math.min(h, d - w);
  const bx = d <= h ? 0 : Math.min(w, d - h);
  const by = d <= h ? d : h;
  edgeLine.setAttribute('x1', ax.toFixed(1));
  edgeLine.setAttribute('y1', ay.toFixed(1));
  edgeLine.setAttribute('x2', bx.toFixed(1));
  edgeLine.setAttribute('y2', by.toFixed(1));
  edgeLine.setAttribute('opacity', d < w + h - 4 ? '1' : '0');

  const pct = Math.min(100, Math.round(p * 100));
  pctEl.textContent = `${String(pct).padStart(3, '0')}%`;
  statusEl.textContent = pct >= 98 ? 'UNVEILED' : 'UNVEILING';
}

// Render exact scroll-0 frame synchronously before creating ScrollTrigger.
applyWipe(0);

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
  onUpdate: () => applyWipe(state.progress),
});

window.addEventListener('resize', () => applyWipe(state.progress));
