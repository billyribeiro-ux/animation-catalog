/**
 * Percentage counter with a bar fill. Each figure counts up from zero while the bar beneath
 * it fills by the same progress — one tween drives both through onUpdate, so the number and
 * the bar can never drift apart. The three rows run in sequence and the sequence loops so a
 * reader who arrives late still catches the fill.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.3; // seconds for one figure to count and its bar to fill
const EASE = 'power2.inOut';
const STAGGER = 1.15; // seconds between row starts
const HOLD = 2.4; // seconds the completed board holds before the loop restarts
const DECIMALS = 1; // digits shown after the decimal point
// -----------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-stat]')];

const timeline = gsap.timeline({ repeat: -1, repeatDelay: HOLD });

rows.forEach((row, index) => {
  const target = parseFloat(row.dataset.value);
  const num = row.querySelector('[data-num]');
  const fill = row.querySelector('[data-fill]');
  const counter = { v: 0 };
  const at = index * STAGGER;

  timeline.to(
    counter,
    {
      v: target,
      duration: DURATION,
      ease: EASE,
      onStart: () => {
        counter.v = 0;
        num.textContent = (0).toFixed(DECIMALS);
      },
      onUpdate: () => {
        num.textContent = counter.v.toFixed(DECIMALS);
      },
    },
    at
  );

  timeline.fromTo(
    fill,
    { scaleX: 0 },
    { scaleX: target / 100, duration: DURATION, ease: EASE },
    at
  );
});
