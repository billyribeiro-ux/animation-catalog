/**
 * Diagonal stairs stagger: one bold word lands nine times, each copy stepping down and
 * to the right. Scroll staggers the landings word by word while alternating the contrast
 * between solid, outline and accent, and pans the whole staircase slightly so the diagonal
 * reads as one descending gesture.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'TEMPO';
const STEPS = 9;
const STEP_X = 9; // vw between successive steps
const STEP_Y = 10.5; // vh between successive steps
const ORIGIN_X = -18; // vw where the first step starts
const ORIGIN_Y = -12; // vh where the first step starts
const STYLES = ['fill', 'line', 'fill', 'line', 'accent', 'fill', 'line', 'fill', 'line'];
const SCRUB = 0.9; // seconds the stagger lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stairs = document.querySelector('[data-stairs]');
const countEl = document.querySelector('[data-count]');

const steps = [];
for (let i = 0; i < STEPS; i++) {
  const el = document.createElement('div');
  el.className = 'step ' + STYLES[i % STYLES.length];
  el.textContent = WORD;
  el.style.left = i * STEP_X + ORIGIN_X + 'vw';
  el.style.top = i * STEP_Y + ORIGIN_Y + 'vh';
  stairs.appendChild(el);
  steps.push(el);
}

// The first two steps are already on screen at scroll 0; the rest cascade in as you scroll.
gsap.set([steps[0], steps[1]], { autoAlpha: 1 });

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const shown = Math.min(STEPS, 1 + Math.round(self.progress * (STEPS - 1)));
      countEl.textContent = String(shown).padStart(2, '0');
    },
  },
});

// A slow diagonal pan across the whole scroll range keeps the staircase travelling.
tl.fromTo(stairs, { x: '4vw', y: '5vh' }, { x: '-6vw', y: '-7vh', duration: 1, ease: 'none' }, 0);

for (let i = 2; i < STEPS; i++) {
  tl.fromTo(
    steps[i],
    { autoAlpha: 0, yPercent: -130 },
    { autoAlpha: 1, yPercent: 0, duration: 0.15, ease: 'power3.out' },
    0.05 + (i - 2) * 0.105
  );
}

tl.fromTo(
  '[data-caption]',
  { autoAlpha: 0, y: 18 },
  { autoAlpha: 1, y: 0, duration: 0.1, ease: 'power2.out' },
  0.88
);
