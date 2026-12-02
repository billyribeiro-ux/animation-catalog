/**
 * Horizontal parallax strip. The hero pins while a band of prints pans across it from right
 * to left, driven by scroll. Each picture drifts a little slower than its own frame, so the
 * strip reads as depth rather than a slideshow.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PIN = 2.6; // viewports of scroll the band pans across while the hero stays pinned
const SCRUB = 1; // seconds the band lags behind the scroll
const LEAD = 13; // percent of its own width each picture drifts inside its frame, first to last
const TITLES = ['Dune line', 'Meridian', 'Orbits', 'Signal field', 'Bias', 'Mosaic', 'Low tide'];
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const shots = gsap.utils.toArray('.shot');
const pictures = shots.map((shot) => shot.firstElementChild);
const index = document.querySelector('[data-index]');
const title = document.querySelector('[data-title]');
const bar = document.querySelector('[data-bar]');

const setReadout = (progress) => {
  const at = Math.min(shots.length - 1, Math.round(progress * (shots.length - 1)));
  index.textContent = String(at + 1).padStart(2, '0');
  title.textContent = TITLES[at];
  bar.style.transform = `scaleX(${progress})`;
};

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const pan = gsap.timeline({
    defaults: { ease: 'none', duration: 1 },
    scrollTrigger: {
      trigger: '[data-hero]',
      start: 'top top',
      end: () => `+=${window.innerHeight * PIN}`,
      pin: true,
      scrub: SCRUB,
      invalidateOnRefresh: true,
      onUpdate: (self) => setReadout(self.progress),
    },
  });
  // The band travels its full overflow; the pictures inside only drift a fraction of that.
  pan
    .fromTo(strip, { x: 0 }, { x: () => -(strip.getBoundingClientRect().width - document.documentElement.clientWidth) }, 0)
    .fromTo(pictures, { xPercent: -LEAD / 2 }, { xPercent: LEAD / 2 }, 0);
  setReadout(0);
}
