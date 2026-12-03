/**
 * Scale and tracking zoom. The pinned headline scrubs from tight and small to large and
 * wide-tracked while the backdrop counter-zooms, so the word feels pushed toward the reader.
 * The support copy leaves early and a closing line arrives as the zoom settles.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM_TO = 2.15; // final scale of the headline
const TRACK_TO = '0.3em'; // final letter-spacing
const STRETCH_TO = '122%'; // final Mona Sans width axis
const PIN_END = '+=220%'; // length of the pinned scroll range
const SCRUB = 0.9; // seconds the zoom lags behind the scroll
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const value = document.querySelector('[data-value]');
const kinetic = document.querySelector('[data-kinetic]');
const backdrop = document.querySelector('[data-backdrop]');

if (reduced) {
  gsap.set(kinetic, { scale: ZOOM_TO, letterSpacing: TRACK_TO, fontStretch: STRETCH_TO });
  gsap.set('.kicker, .tag', { opacity: 0 });
  gsap.set('[data-end]', { opacity: 1, y: 0 });
  value.textContent = '100';
} else {
  gsap.set('[data-end]', { opacity: 0, y: 14 });

  const tl = gsap.timeline({
    defaults: { ease: 'none', duration: 1 },
    scrollTrigger: {
      trigger: '[data-hero]',
      start: 'top top',
      end: PIN_END,
      scrub: SCRUB,
      pin: true,
      anticipatePin: 1,
      onUpdate(self) {
        value.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      },
    },
  });

  tl.fromTo(
    kinetic,
    { scale: 1, letterSpacing: '-0.03em', fontStretch: '105%' },
    { scale: ZOOM_TO, letterSpacing: TRACK_TO, fontStretch: STRETCH_TO },
    0
  )
    .fromTo(backdrop, { scale: 1.12, opacity: 0.4 }, { scale: 0.98, opacity: 0.22 }, 0)
    .to('.kicker, .tag', { opacity: 0, duration: 0.22 }, 0.08)
    .to('[data-end]', { opacity: 1, y: 0, duration: 0.25 }, 0.72);
}
