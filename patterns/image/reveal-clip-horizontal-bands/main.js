/**
 * Horizontal bands reveal. The photograph is sliced into five horizontal bands, each one a
 * window holding its own correctly offset copy of the image and covered by an opaque panel.
 * Scroll scrubs one timeline that slides the covers out to the right, top band first and
 * each following band a beat later, so the picture sweeps open left to right in a visible
 * staircase. The cover's left edge carries the reveal line as it travels.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the sweep lags behind the scroll
const SWEEP_DURATION = 0.42; // share of the timeline one band takes to open
const FIRST_BAND_AT = 0.04; // where the top band starts on the timeline
const BAND_BEAT = 0.09; // gap between successive bands
const SETTLE_SCALE = 1.06; // photo scale while the bands are still opening
// ---------------------------------------------------------------------------------------------

const covers = [...document.querySelectorAll('[data-cover]')];
const images = [...document.querySelectorAll('.band img')];
const readout = document.querySelector('[data-readout]');

// Starting states live outside the scrubbed timeline so the first frame never flashes them.
gsap.set(images, { scale: SETTLE_SCALE, transformOrigin: '50% 50%' });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '.hero',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
    },
  },
});

covers.forEach((cover, index) => {
  timeline.to(cover, { xPercent: 102, duration: SWEEP_DURATION, ease: 'power3.inOut' }, FIRST_BAND_AT + index * BAND_BEAT);
});

timeline.to(images, { scale: 1, duration: 0.8, ease: 'power2.out' }, FIRST_BAND_AT);
