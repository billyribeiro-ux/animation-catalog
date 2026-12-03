/**
 * Hue rotate across a long scroll. A pinned vivid illustration carries a CSS filter
 * whose hue-rotate a scrubbed ScrollTrigger sweeps through a full 360-degree turn,
 * so the artwork visits every family of the spectrum and arrives back where it
 * started. A large mono readout counts the degrees, a marker travels along a
 * spectrum strip, and three section captions swap at the quarter turns.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const END_HUE = 360; // degrees the wheel turns across the whole scroll
const SAT = 1.15; // saturation held constant so the colours stay vivid
const DRIFT_SCALE = 1.08; // slow push-in so the final frame never exactly mirrors the first
const SCRUB = 0.9; // seconds the wheel lags behind the scroll
// ---------------------------------------------------------------------------------------------

const img = document.querySelector('[data-img]');
const readout = document.querySelector('[data-readout]');
const marker = document.querySelector('[data-marker]');
const spectrum = document.querySelector('.spectrum');
const captions = [
  document.querySelector('[data-c1]'),
  document.querySelector('[data-c2]'),
  document.querySelector('[data-c3]'),
];

const setMarkerX = gsap.quickSetter(marker, 'x', 'px');

// Starting state lives outside the scrubbed timeline so scroll 0 always shows it.
gsap.set(img, { filter: `hue-rotate(0deg) saturate(${SAT})`, scale: 1.02 });

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const deg = Math.round(self.progress * END_HUE);
      readout.textContent = `${String(deg).padStart(3, '0')}°`;
      setMarkerX(self.progress * spectrum.clientWidth);
    },
  },
});

timeline
  .to(img, { filter: `hue-rotate(${END_HUE}deg) saturate(${SAT})`, duration: 1 }, 0)
  .to(img, { scale: DRIFT_SCALE, duration: 1 }, 0)
  .to(captions[0], { autoAlpha: 0, y: -12, duration: 0.1, ease: 'power2.in' }, 0.28)
  .to(captions[1], { autoAlpha: 1, y: 0, duration: 0.12, ease: 'power2.out' }, 0.38)
  .to(captions[1], { autoAlpha: 0, y: -12, duration: 0.1, ease: 'power2.in' }, 0.6)
  .to(captions[2], { autoAlpha: 1, y: 0, duration: 0.12, ease: 'power2.out' }, 0.7);

window.addEventListener('resize', () => {
  ScrollTrigger.refresh();
});
