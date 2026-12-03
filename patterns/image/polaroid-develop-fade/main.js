/**
 * Polaroid develop fade: a framed instant print emerges from a milky cyan low-contrast
 * emulsion wash into crisp rich tones on scroll while gently settling its tilt.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_TILT = -6.2; // initial card tilt in degrees
const END_TILT = 1.4; // resting card tilt in degrees once developed
const DEVELOP_SECONDS = 180; // simulated full chemical development span (3:00)
const SCRUB = 0.85; // seconds the development lags behind scroll
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const printImg = document.querySelector('[data-print]');
const wash = document.querySelector('[data-wash]');
const timerEl = document.querySelector('[data-timer]');
const phaseEl = document.querySelector('[data-phase]');

const chem = { p: 0 };

function applyDevelop(p) {
  const ease = p * p * (3 - 2 * p);
  const washAlpha = (1 - ease) ** 1.35 * 0.84;
  const bright = 1.62 + (1.0 - 1.62) * ease;
  const contrast = 0.34 + (1.14 - 0.34) * ease;
  const sat = 0.14 + (1.22 - 0.14) * ease;
  const sepia = 0.28 * (1 - ease);
  const blur = 3.6 * ((1 - ease) ** 1.6);

  wash.style.opacity = washAlpha.toFixed(3);
  printImg.style.filter = `brightness(${bright.toFixed(2)}) contrast(${contrast.toFixed(2)}) saturate(${sat.toFixed(2)}) sepia(${sepia.toFixed(2)}) blur(${blur.toFixed(2)}px)`;

  const secs = Math.round(8 + p * (DEVELOP_SECONDS - 8));
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  timerEl.textContent = `${mm}:${ss}`;
  phaseEl.textContent = p < 0.25 ? 'EMULSION WASH' : p < 0.78 ? 'TONES EMERGING' : 'DEVELOPED PRINT';
}

gsap.set(card, { rotation: START_TILT, y: 18, scale: 0.97 });
applyDevelop(0);

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(card, { rotation: END_TILT, y: 0, scale: 1, duration: 1, ease: 'power2.out' }, 0);
timeline.to(chem, {
  p: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => applyDevelop(chem.p),
}, 0);
