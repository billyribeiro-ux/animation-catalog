/**
 * Percentage dial. The 270-degree gauge arc is an SVG circle with pathLength=100, so the
 * sweep is just its dash array scrubbed by scroll. Sixty rim ticks switch on as the arc
 * passes them and a tabular readout counts 000-100 in the hub, with three secondary
 * telemetry counters riding the same progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 420; // height of the scroll track (mirrored on .track in the CSS)
const TICKS = 60; // ticks across the 270-degree sweep
const MAX_OUTPUT = 6.4; // MW at 100%
const CELLS = 1152; // cells online at 100%
const EFF_LOW = 88; // round-trip efficiency at 0%
const EFF_HIGH = 94; // round-trip efficiency at 100%
const GAUGE_START = 135; // degrees; the gap sits at the bottom
const GAUGE_SWEEP = 270; // degrees of arc
const CX = 220;
const CY = 220;
const R_OUT = 189; // outer radius of the rim ticks
// ---------------------------------------------------------------------------------------------

const fill = document.querySelector('[data-fill]');
const pct = document.querySelector('[data-pct]');
const out = document.querySelector('[data-out]');
const cells = document.querySelector('[data-cells]');
const eff = document.querySelector('[data-eff]');
const tickGroup = document.querySelector('[data-ticks]');
const end0 = document.querySelector('[data-end0]');
const end1 = document.querySelector('[data-end1]');

const NS = 'http://www.w3.org/2000/svg';
const ARC_UNITS = GAUGE_SWEEP / 3.6; // pathLength is 100 for the full circle
const tickEls = [];

for (let i = 0; i <= TICKS; i++) {
  const angle = ((GAUGE_START + (GAUGE_SWEEP * i) / TICKS) * Math.PI) / 180;
  const major = i % 5 === 0;
  const inner = major ? 173 : 181;
  const line = document.createElementNS(NS, 'line');
  line.setAttribute('x1', (CX + Math.cos(angle) * R_OUT).toFixed(2));
  line.setAttribute('y1', (CY + Math.sin(angle) * R_OUT).toFixed(2));
  line.setAttribute('x2', (CX + Math.cos(angle) * inner).toFixed(2));
  line.setAttribute('y2', (CY + Math.sin(angle) * inner).toFixed(2));
  line.setAttribute('class', major ? 'tick major' : 'tick');
  tickGroup.appendChild(line);
  tickEls.push(line);
}

const placeLabel = (el, degrees) => {
  const a = (degrees * Math.PI) / 180;
  el.setAttribute('x', (CX + Math.cos(a) * 207).toFixed(1));
  el.setAttribute('y', (CY + Math.sin(a) * 207).toFixed(1));
};
placeLabel(end0, GAUGE_START);
placeLabel(end1, GAUGE_START + GAUGE_SWEEP);

const update = (p) => {
  fill.setAttribute('stroke-dasharray', `${(p * ARC_UNITS).toFixed(2)} 100`);
  pct.textContent = String(Math.round(p * 100)).padStart(3, '0');
  out.textContent = (p * MAX_OUTPUT).toFixed(1);
  cells.textContent = Math.round(p * CELLS).toLocaleString('en-US');
  eff.textContent = (EFF_LOW + (EFF_HIGH - EFF_LOW) * p).toFixed(1);
  for (let i = 0; i <= TICKS; i++) tickEls[i].classList.toggle('on', p >= i / TICKS);
};

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  scrub: true,
  onUpdate(self) {
    update(self.progress);
  },
});
update(0);
