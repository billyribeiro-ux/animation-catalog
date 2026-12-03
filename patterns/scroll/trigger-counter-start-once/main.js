/**
 * Trigger counter start once: numeric readouts count up from zero to their target value on
 * first scroll entry and stay locked at their final figure.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.4; // seconds for the count-up
const STAGGER = 0.14; // seconds between counters in the same band
const EASE = 'power2.out'; // deceleration curve as numbers settle
const START = 'top 84%'; // ScrollTrigger start position
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const format = (val, decimals, suffix) => {
  const num = decimals > 0 ? val.toFixed(decimals) : Math.round(val).toLocaleString('en-US');
  return `${num}${suffix}`;
};

document.querySelectorAll('[data-counter-band]').forEach((band) => {
  const nodes = [...band.querySelectorAll('[data-count]')];

  if (reduced) {
    nodes.forEach((el) => {
      el.textContent = format(Number(el.dataset.count), Number(el.dataset.decimals || 0), el.dataset.suffix || '');
    });
    return;
  }

  ScrollTrigger.create({
    trigger: band,
    start: START,
    once: true,
    onEnter() {
      nodes.forEach((el, index) => {
        const target = Number(el.dataset.count);
        const decimals = Number(el.dataset.decimals || 0);
        const suffix = el.dataset.suffix || '';
        const counter = { value: 0 };
        gsap.to(counter, {
          value: target,
          duration: DURATION,
          delay: index * STAGGER,
          ease: EASE,
          onUpdate() {
            el.textContent = format(counter.value, decimals, suffix);
          },
        });
      });
    },
  });
});
