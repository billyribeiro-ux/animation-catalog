/**
 * Seven staggered horizontal clip bars sweep left-to-right like a staircase
 * to unveil a full-bleed photograph as the visitor scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BAR_COUNT = 7; // number of horizontal clip bands
const BAR_DURATION = 0.52; // share of timeline each bar takes to sweep across
const SCRUB = 0.8; // seconds the wipe lags behind scroll
// ---------------------------------------------------------------------------------------------

const container = document.querySelector('[data-bars]');
const caption = document.querySelector('[data-caption]');
const meter = document.querySelector('[data-meter]');

const bars = Array.from({ length: BAR_COUNT }, (_, index) => {
  const bar = document.createElement('div');
  bar.className = 'bar';
  bar.style.backgroundPosition = `0 ${-(index / BAR_COUNT) * 100}vh`;
  container.appendChild(bar);
  return bar;
});

gsap.set(bars, { clipPath: 'inset(0% 100% 0% 0%)' });
gsap.set(caption, { autoAlpha: 0, y: 18 });

const step = (1 - BAR_DURATION) / Math.max(1, BAR_COUNT - 1);

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      meter.textContent = `${String(Math.round(self.progress * 100)).padStart(2, '0')}%`;
    },
  },
});

bars.forEach((bar, index) => {
  timeline.to(
    bar,
    {
      clipPath: 'inset(0% 0% 0% 0%)',
      duration: BAR_DURATION,
      ease: 'power2.inOut',
    },
    index * step
  );
});

timeline.to(caption, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power2.out' }, 0.72);
