/**
 * Count-up numbers. Each figure tweens a plain value object from zero to its target with a
 * strong ease-out when the block scrolls into the viewport, writing formatted text on every
 * update; thousands separators, decimals and a thin progress rule are driven by the same
 * tween. Triggers are once-only, so a figure counts once and stays counted.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 4.2; // seconds one figure takes to arrive
const EASE = 'power2.out'; // fast start, long settle — the ease-out of the technique
const START = 'top 82%'; // viewport line that starts a figure counting
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-count]').forEach((el) => {
  const target = parseFloat(el.dataset.count);
  const decimals = parseInt(el.dataset.decimals || '0', 10);
  const format = (v) =>
    v.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  el.textContent = format(0);

  const state = { v: 0 };
  gsap.to(state, {
    v: target,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      el.textContent = format(state.v);
    },
    scrollTrigger: { trigger: el, start: START, once: true },
  });

  const bar = el.closest('.stat')?.querySelector('[data-bar]');
  if (bar) {
    gsap.fromTo(
      bar,
      { scaleX: 0 },
      { scaleX: 1, duration: DURATION, ease: EASE, scrollTrigger: { trigger: el, start: START, once: true } }
    );
  }
});
