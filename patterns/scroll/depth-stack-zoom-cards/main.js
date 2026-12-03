/**
 * Four overlapping depth-stack cards receding in scale and opacity as each next card rises.
 *
 * Scroll progress maps continuously across the four card indices (0..3). Cards ahead of the active
 * index rise smoothly from below into the foreground, while cards behind step upward into a
 * visible receding depth cascade with progressively reduced scale and opacity.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the card stack lags behind scroll
const RECEDE_STEP_Y = 34; // upward step in px per level behind the active card
const RECEDE_SCALE_STEP = 0.085; // scale reduction per depth level behind the active card
const RECEDE_OPACITY_STEP = 0.26; // opacity drop per depth level behind the active card
const RISE_TRAVEL = 112; // vertical distance in percent from which incoming cards enter
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const veils = cards.map((card) => card.querySelector('[data-veil]'));
const dots = [...document.querySelectorAll('[data-dot]')];
const counterEl = document.querySelector('[data-counter]');

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  const v = p * (cards.length - 1);

  cards.forEach((card, index) => {
    const d = v - index;
    if (d < -1) {
      gsap.set(card, { yPercent: RISE_TRAVEL, y: 0, scale: 1.04, opacity: 0 });
      gsap.set(veils[index], { opacity: 0 });
    } else if (d < 0) {
      // Incoming card rising smoothly into the foreground.
      const enter = 1 + d; // 0 -> 1
      const smooth = enter * enter * (3 - 2 * enter);
      gsap.set(card, {
        yPercent: RISE_TRAVEL * (1 - smooth),
        y: 0,
        scale: 1 + 0.03 * (1 - smooth),
        opacity: Math.min(1, enter * 2.2),
      });
      gsap.set(veils[index], { opacity: 0 });
    } else {
      // Active or receding card stepping backward into the depth cascade.
      const scale = Math.max(0.72, 1 - d * RECEDE_SCALE_STEP);
      const veilOpacity = Math.min(0.68, d * RECEDE_OPACITY_STEP);
      const cardOpacity = Math.max(0.74, 1 - d * 0.08);
      gsap.set(card, {
        yPercent: 0,
        y: -d * RECEDE_STEP_Y,
        scale,
        opacity: cardOpacity,
      });
      gsap.set(veils[index], { opacity: veilOpacity });
    }
  });

  const active = Math.min(cards.length - 1, Math.round(v));
  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === active));
  counterEl.textContent = `VOL 0${active + 1} / 0${cards.length}`;
}

// Render initial scroll 0 state synchronously before registering ScrollTrigger.
render(0);

const state = { progress: 0 };
gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    render(state.progress);
  },
});
