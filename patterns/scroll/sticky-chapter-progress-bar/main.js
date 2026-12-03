/**
 * Sticky Chapter Progress Bar.
 * A fixed top progress rail segmented into four chapter bars that fill sequentially
 * as each full-viewport chapter scrolls past.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.25; // seconds each segment bar lags behind scroll
// ---------------------------------------------------------------------------------------------

const segs = gsap.utils.toArray('[data-seg]');
const fills = gsap.utils.toArray('[data-fill]');
const pcts = gsap.utils.toArray('[data-pct]');

const state = { progress: 0 };

function render(total) {
  const count = segs.length;
  segs.forEach((seg, idx) => {
    const start = idx / count;
    const local = gsap.utils.clamp(0, 1, (total - start) * count);
    gsap.set(fills[idx], { scaleX: local });
    pcts[idx].textContent = `${Math.round(local * 100)}%`;
    seg.classList.toggle('is-done', local >= 1);
    seg.classList.toggle('is-active', local > 0 && local < 1);
  });
}

render(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: document.documentElement,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => render(state.progress),
});
