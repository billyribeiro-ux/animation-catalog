/**
 * Difference-blended gallery over a scroll-shifting colored background.
 * Animates the root background color through saturated hues while the gallery plates
 * remain in the root stacking context with mix-blend-mode: difference.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the background color lags behind the scroll
const PALETTE = ['#ff4a2b', '#1d4ed8', '#d4f238']; // ground colors across scroll
// ---------------------------------------------------------------------------------------------

const state = { progress: 0 };

function applyColor(progress) {
  const scaled = progress * (PALETTE.length - 1);
  const idx = Math.min(PALETTE.length - 2, Math.floor(scaled));
  const local = scaled - idx;
  const color = gsap.utils.interpolate(PALETTE[idx], PALETTE[idx + 1], local);
  document.documentElement.style.backgroundColor = color;
  document.body.style.backgroundColor = color;
}

applyColor(0);

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-page]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  progress: 1,
  onUpdate: () => applyColor(state.progress),
}, 0);
