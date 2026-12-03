/**
 * Pinned ghost chapter number.
 *
 * A single scrubbed ScrollTrigger drives a monumental stack of background ghost numerals
 * through vertical and subtle lateral motion as chapters scroll past, smoothly sliding out
 * the departing numeral while gliding the incoming numeral into center stage.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the ghost numeral stack lags behind scroll
const SLIDE_Y = 82; // vertical percent offset per chapter interval
const DRIFT_X = 12; // subtle lateral percent drift as numerals pass
// ---------------------------------------------------------------------------------------------

const numerals = [...document.querySelectorAll('[data-ghost]')];
const readout = document.querySelector('[data-chapter-readout]');
const fill = document.querySelector('[data-fill]');

const state = { progress: 0 };

function renderGhost() {
  const count = numerals.length;
  const scaled = state.progress * (count - 1);
  const current = gsap.utils.clamp(1, count, Math.round(scaled) + 1);

  readout.textContent = `CHAPTER ${String(current).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
  gsap.set(fill, { scaleY: state.progress });

  numerals.forEach((el, index) => {
    const rel = index - scaled;
    const absRel = Math.abs(rel);
    const vis = Math.max(0, 1 - absRel * 0.86);
    const opacity = vis * vis * (3 - 2 * vis);

    gsap.set(el, {
      yPercent: -50 + rel * SLIDE_Y,
      xPercent: rel * DRIFT_X,
      scale: 1 - Math.min(1, absRel) * 0.14,
      opacity,
    });
  });
}

// Render scroll-0 state synchronously before building the scrubbed timeline.
renderGhost();

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: renderGhost,
  scrollTrigger: {
    trigger: '[data-chapters]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

window.addEventListener('resize', () => {
  ScrollTrigger.refresh();
  renderGhost();
});
