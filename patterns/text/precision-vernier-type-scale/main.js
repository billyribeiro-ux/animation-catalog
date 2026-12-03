/**
 * Precision vernier type scale. Scrubs a centered headline's letter-spacing smoothly on scroll
 * in exact lockstep with a sliding millimeter vernier caliper carriage and crimson index needle
 * below a fixed 0-100 mm precision rule.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the vernier scale and tracking lag behind scroll
const MIN_TRACKING_EM = -0.04; // tight letter-spacing at scroll 0
const MAX_TRACKING_EM = 0.24; // wide letter-spacing at scroll 100%
const RULE_MM = 100; // total millimeters on the fixed main rule
const SLIDE_MAX_MM = 80; // travel range of the vernier carriage along the 100mm bar
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const mainTicks = document.querySelector('[data-main-ticks]');
const vernierGroup = document.querySelector('[data-vernier]');
const vernierTicks = document.querySelector('[data-vernier-ticks]');
const mmTopEl = document.querySelector('[data-mm-top]');
const mmEl = document.querySelector('[data-mm]');
const emEl = document.querySelector('[data-em]');
const pctEl = document.querySelector('[data-pct]');

const NS = 'http://www.w3.org/2000/svg';
const RULE_X = 40;
const RULE_W = 800; // 8px per mm across 100mm

// Populate fixed upper millimeter rule (0..100 mm).
for (let mm = 0; mm <= RULE_MM; mm++) {
  const x = RULE_X + (mm / RULE_MM) * RULE_W;
  const isTen = mm % 10 === 0;
  const isFive = mm % 5 === 0;
  const len = isTen ? 22 : isFive ? 15 : 9;

  const line = document.createElementNS(NS, 'line');
  line.setAttribute('x1', x.toFixed(1));
  line.setAttribute('y1', (58 - len).toFixed(1));
  line.setAttribute('x2', x.toFixed(1));
  line.setAttribute('y2', '58');
  line.setAttribute('stroke', isTen ? '#13161b' : 'rgba(19,22,27,0.52)');
  line.setAttribute('stroke-width', isTen ? '1.5' : '1');
  mainTicks.appendChild(line);

  if (isTen) {
    const label = document.createElementNS(NS, 'text');
    label.setAttribute('class', 'tick-num');
    label.setAttribute('x', x.toFixed(1));
    label.setAttribute('y', '28');
    label.setAttribute('text-anchor', 'middle');
    label.textContent = String(mm);
    mainTicks.appendChild(label);
  }
}

// Populate sliding 10-division vernier scale (occupies 19mm = 152px on the carriage).
for (let div = 0; div <= 10; div++) {
  const x = RULE_X + div * 15.2;
  const major = div % 5 === 0;
  const len = major ? 20 : 12;

  const line = document.createElementNS(NS, 'line');
  line.setAttribute('x1', x.toFixed(1));
  line.setAttribute('y1', '64');
  line.setAttribute('x2', x.toFixed(1));
  line.setAttribute('y2', (64 + len).toFixed(1));
  line.setAttribute('stroke', div === 0 ? '#d63322' : '#13161b');
  line.setAttribute('stroke-width', major ? '1.6' : '1');
  vernierTicks.appendChild(line);

  if (major) {
    const label = document.createElementNS(NS, 'text');
    label.setAttribute('class', 'vernier-num');
    label.setAttribute('x', x.toFixed(1));
    label.setAttribute('y', '100');
    label.setAttribute('text-anchor', 'middle');
    label.textContent = String(div);
    vernierTicks.appendChild(label);
  }
}

const state = { progress: 0 };

function applyScale(p) {
  const tracking = MIN_TRACKING_EM + (MAX_TRACKING_EM - MIN_TRACKING_EM) * p;
  const mm = p * SLIDE_MAX_MM;
  const slidePx = (mm / RULE_MM) * RULE_W;

  headline.style.letterSpacing = `${tracking.toFixed(4)}em`;
  headline.style.paddingLeft = `${Math.max(0, tracking).toFixed(4)}em`;
  vernierGroup.setAttribute('transform', `translate(${slidePx.toFixed(2)} 0)`);

  const mmText = `${mm.toFixed(1).padStart(4, '0')} MM`;
  mmTopEl.textContent = mmText;
  mmEl.textContent = mmText;
  emEl.textContent = `${tracking >= 0 ? '+' : ''}${tracking.toFixed(3)} EM`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

// Render exact scroll-0 frame synchronously before attaching ScrollTrigger.
applyScale(0);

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
  onUpdate: () => applyScale(state.progress),
});
