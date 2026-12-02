/**
 * Liquid fill. Scroll drives one scrubbed timeline whose progress raises the liquid level
 * inside a gauged vessel; the surface is a wave path recomputed every frame from two summed
 * sines, with extra slosh while the scroll moves and a slow settle when it stops.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the liquid lags behind the scroll
const CAPACITY = 0.94; // fill level of the gauge reached at 100% scroll
const EMPTY = 0.06; // fill level the page opens with
const TRAVEL = 330; // px the surface climbs between empty and capacity
const BOTTOM_INNER = 486; // the liquid's floor, in the SVG's coordinates
const FREQ1 = 2.1; // cycles of the slow swell across the vessel
const FREQ2 = 3.6; // cycles of the fast ripple across the vessel
const BASE_AMPLITUDE = 5.5; // px of ambient swell
const RIPPLE_AMPLITUDE = 2.4; // px of ambient ripple
const SLOSH_BOOST = 13; // extra px of swell at full scroll speed
const SLOSH_MAX_SPEED = 2200; // px/s of scroll that counts as full slosh
// ---------------------------------------------------------------------------------------------

const INNER_X0 = 126;
const INNER_X1 = 334;
const SAMPLES = 40;

const front = document.querySelector('[data-front]');
const back = document.querySelector('[data-back]');
const surfaceLine = document.querySelector('[data-surface]');
const bubbleGroup = document.querySelector('[data-bubbles]');
const percentEl = document.querySelector('[data-percent]');
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');

const svgNS = 'http://www.w3.org/2000/svg';
const bubbles = [];
for (let i = 0; i < 9; i++) {
  const el = document.createElementNS(svgNS, 'circle');
  el.setAttribute('cx', (142 + Math.random() * 176).toFixed(1));
  el.setAttribute('r', (2.5 + Math.random() * 4).toFixed(1));
  bubbleGroup.appendChild(el);
  bubbles.push({ el, speed: 0.09 + Math.random() * 0.15, phase: Math.random() });
}

const state = { p: 0 };
const captions = [...document.querySelectorAll('[data-caption]')];
const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

const stops = [0, 0.5, 1];
captions.forEach((caption, index) => {
  const first = index === 0;
  const last = index === captions.length - 1;
  if (!first) timeline.fromTo(caption, { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, stops[index] - 0.14);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -8, duration: 0.06, ease: 'power2.in' }, stops[index] + 0.14);
});

const waveY = (x, surface, phase1, phase2, amp1, amp2) =>
  surface +
  Math.sin(((x - INNER_X0) / (INNER_X1 - INNER_X0)) * Math.PI * 2 * FREQ1 + phase1) * amp1 +
  Math.sin(((x - INNER_X0) / (INNER_X1 - INNER_X0)) * Math.PI * 2 * FREQ2 - phase2) * amp2;

let phase1 = 0;
let phase2 = 0;
let lastT = 0;
let lastY = window.scrollY;
let slosh = 0;
let lastPct = -1;

const frame = (nowMs) => {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, lastT ? Math.max(0.001, now - lastT) : 0.016);
  lastT = now;
  phase1 += dt * 1.35;
  phase2 += dt * 2.2;

  const y = window.scrollY;
  const speed = Math.abs(y - lastY) / dt;
  lastY = y;
  const boost = Math.min(1, speed / SLOSH_MAX_SPEED);
  slosh = boost > slosh
    ? slosh + (boost - slosh) * (1 - Math.exp(-dt / 0.08))
    : slosh * Math.exp(-dt / 0.9);

  const level = EMPTY + state.p * (CAPACITY - EMPTY);
  const surface = BOTTOM_INNER - level * TRAVEL;
  const amp1 = BASE_AMPLITUDE + slosh * SLOSH_BOOST;
  const amp2 = RIPPLE_AMPLITUDE + slosh * 5;

  const build = (surf, ph1, a1, a2) => {
    const points = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const x = INNER_X0 + ((INNER_X1 - INNER_X0) * i) / SAMPLES;
      points.push(`${x.toFixed(1)} ${waveY(x, surf, ph1, phase2, a1, a2).toFixed(1)}`);
    }
    return points;
  };
  const main = build(surface, phase1, amp1, amp2);
  const under = build(surface + 7, phase1 + 2.1, amp1 * 0.75, amp2 * 0.6);
  front.setAttribute('d', `M${INNER_X0} ${BOTTOM_INNER} L${main.join(' L')} L${INNER_X1} ${BOTTOM_INNER} Z`);
  back.setAttribute('d', `M${INNER_X0} ${BOTTOM_INNER} L${under.join(' L')} L${INNER_X1} ${BOTTOM_INNER} Z`);
  surfaceLine.setAttribute('d', `M${main.join(' L')}`);

  const showBubbles = level > 0.22;
  bubbleGroup.setAttribute('opacity', showBubbles ? '1' : '0');
  if (showBubbles) {
    bubbles.forEach((b) => {
      const q = (now * b.speed + b.phase) % 1;
      const from = BOTTOM_INNER - 8;
      const to = surface + 12;
      b.el.setAttribute('cy', (from + (to - from) * q).toFixed(1));
      b.el.setAttribute('opacity', (q < 0.8 ? 0.5 : (0.5 * (1 - q)) / 0.2).toFixed(2));
    });
  }

  const pct = Math.round((level / CAPACITY) * 100);
  if (pct !== lastPct) {
    lastPct = pct;
    percentEl.textContent = String(pct).padStart(2, '0');
    readout.textContent = String(Math.round(state.p * 100)).padStart(3, '0');
    gsap.set(fillBar, { scaleX: state.p });
  }
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
