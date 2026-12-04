/**
 * Vertical blinds reveal. The photograph is sliced into nine vertical slats, each a window
 * holding its own correctly offset copy of the image. Every slat widens from a zero-width
 * slit at its centre to its full width via an inset() clip, with the slats opening from the
 * middle of the plate outward so the picture assembles in a visible ripple. A hairline seam
 * grid stays over the photo so it keeps reading as blinds even when fully open.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the blinds lag behind the scroll
const SLAT_DURATION = 0.38; // share of the timeline one slat takes to widen
const FIRST_AT = 0.06; // where the centre slat starts on the timeline
const SLAT_BEAT = 0.065; // gap between slats moving outward
const SETTLE_SCALE = 1.05; // photo scale while the slats are still widening
// ---------------------------------------------------------------------------------------------

const bands = [...document.querySelectorAll('.band')];
const images = [...document.querySelectorAll('.band img')];
const readout = document.querySelector('[data-readout]');

const CLOSED = 'inset(0% 50% 0% 50%)';
const OPEN = 'inset(0% 0% 0% 0%)';

// Starting states live outside the scrubbed timeline so the first frame never flashes them.
gsap.set(bands, { clipPath: CLOSED });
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

// Centre-outward order: middle slat first, then its neighbours alternating to the edges.
const order = [4, 3, 5, 2, 6, 1, 7, 0, 8];
order.forEach((slat, step) => {
  timeline.fromTo(bands[slat], { clipPath: CLOSED }, { clipPath: OPEN, duration: SLAT_DURATION, ease: 'power2.inOut' }, FIRST_AT + step * SLAT_BEAT);
});

timeline.to(images, { scale: 1, duration: 0.85, ease: 'power2.out' }, FIRST_AT);
