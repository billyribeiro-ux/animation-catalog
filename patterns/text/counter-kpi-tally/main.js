/**
 * KPI counter tally: numeric metrics scrub from zero to formatted totals with thousands commas,
 * fixed decimals, currency prefixes and unit suffixes while synchronized progress meters fill.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.45; // seconds the tally lags behind scroll
const STAGGER_OFFSET = 0.08; // scroll-fraction delay between successive KPI cards
const EASE_POWER = 2.2; // out-curve exponent so numbers rush early and settle crisply
const METRICS = [
  { target: 1482900, prefix: '', suffix: '', decimals: 0, commas: true, delta: 34.2, deltaDec: 1 },
  { target: 48.6, prefix: '$', suffix: 'M', decimals: 1, commas: false, delta: 21.8, deltaDec: 1 },
  { target: 99.98, prefix: '', suffix: '%', decimals: 2, commas: false, delta: 0.42, deltaDec: 2 },
  { target: 312400, prefix: '', suffix: '+', decimals: 0, commas: true, delta: 18.5, deltaDec: 1 },
];
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-kpi]')].map((el, index) => ({
  spec: METRICS[index],
  num: el.querySelector('[data-num]'),
  bar: el.querySelector('[data-bar]'),
  delta: el.querySelector('[data-delta]'),
  pct: el.querySelector('[data-pct]'),
}));
const rail = document.querySelector('[data-rail]');
const readout = document.querySelector('[data-readout]');

function formatNumber(value, spec) {
  const text = spec.commas
    ? value.toLocaleString('en-US', {
        minimumFractionDigits: spec.decimals,
        maximumFractionDigits: spec.decimals,
      })
    : value.toFixed(spec.decimals);
  return `${spec.prefix}${text}${spec.suffix}`;
}

function easeOut(t) {
  return 1 - Math.pow(1 - t, EASE_POWER);
}

function render(progress) {
  const maxStart = STAGGER_OFFSET * (cards.length - 1);
  const span = 1 - maxStart;

  cards.forEach((card, index) => {
    const start = index * STAGGER_OFFSET;
    const local = gsap.utils.clamp(0, 1, (progress - start) / span);
    const eased = easeOut(local);
    const current = card.spec.target * eased;
    const currentDelta = card.spec.delta * eased;

    card.num.textContent = formatNumber(current, card.spec);
    card.delta.textContent = `+${currentDelta.toFixed(card.spec.deltaDec)}% YoY`;
    card.pct.textContent = `${Math.round(eased * 100)}%`;
    gsap.set(card.bar, { scaleX: eased });
  });

  gsap.set(rail, { scaleX: progress });
  readout.textContent = `${String(Math.round(progress * 100)).padStart(3, '0')}%`;
}

// Render initial scroll-0 state synchronously before attaching the scrubbed timeline.
render(0);

const driver = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(driver, {
  progress: 1,
  onUpdate: () => render(driver.progress),
});
