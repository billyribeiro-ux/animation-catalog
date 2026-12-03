/**
 * Odometer percentage gauge: three vertically clipped tabular digit drums roll smoothly from
 * 000% to 100% with mechanical carry between places, synchronized to a hairline progress bar.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the gauge lags behind native scroll
const CARRY_WINDOW = 0.85; // fractional range before ten where the next drum begins its carry
const MAX_VALUE = 100; // upper percentage target
// ---------------------------------------------------------------------------------------------

const hundredsEl = document.querySelector('[data-reel="hundreds"]');
const tensEl = document.querySelector('[data-reel="tens"]');
const onesEl = document.querySelector('[data-reel="ones"]');
const barFill = document.querySelector('[data-bar-fill]');
const barHead = document.querySelector('[data-bar-head]');
const stateEl = document.querySelector('[data-state]');
const phaseEl = document.querySelector('[data-phase]');

const populate = (el, digits) => {
  digits.forEach((digit) => {
    const span = document.createElement('span');
    span.textContent = String(digit);
    el.appendChild(span);
  });
};

const HUNDREDS_DIGITS = [0, 1];
const LOOP_DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

populate(hundredsEl, HUNDREDS_DIGITS);
populate(tensEl, LOOP_DIGITS);
populate(onesEl, LOOP_DIGITS);

const smoothstep = (edge0, edge1, x) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

function renderGauge(value) {
  const clamped = Math.max(0, Math.min(MAX_VALUE, value));
  const fraction = clamped / MAX_VALUE;

  const onesPos = clamped >= 100 ? 10 : clamped % 10;
  const tensWhole = Math.min(9, Math.floor(clamped / 10));
  const tensCarry = smoothstep(10 - CARRY_WINDOW, 10, clamped - tensWhole * 10);
  const tensPos = clamped >= 100 ? 10 : tensWhole + tensCarry;
  const hundredsPos = smoothstep(100 - CARRY_WINDOW, 100, clamped);

  gsap.set(onesEl, { yPercent: -(onesPos / LOOP_DIGITS.length) * 100 });
  gsap.set(tensEl, { yPercent: -(tensPos / LOOP_DIGITS.length) * 100 });
  gsap.set(hundredsEl, { yPercent: -(hundredsPos / HUNDREDS_DIGITS.length) * 100 });
  gsap.set(barFill, { scaleX: fraction });
  barHead.style.left = `${(fraction * 100).toFixed(2)}%`;

  const rounded = Math.round(clamped);
  const label = String(rounded).padStart(3, '0');
  if (rounded === 0) {
    stateEl.textContent = 'Standby · 000%';
    phaseEl.textContent = 'Phase 01 — Zero Datum';
  } else if (rounded >= 100) {
    stateEl.textContent = 'Locked · 100%';
    phaseEl.textContent = 'Phase 03 — Full Scale';
  } else {
    stateEl.textContent = `Tracking · ${label}%`;
    phaseEl.textContent = 'Phase 02 — Drum Roll';
  }
}

const gauge = { value: 0 };
renderGauge(0);

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  gauge,
  {
    value: MAX_VALUE,
    duration: 1,
    ease: 'none',
    onUpdate: () => renderGauge(gauge.value),
  },
  0,
);
