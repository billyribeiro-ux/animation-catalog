/**
 * Diamond bloom. The photograph is clipped by a four-point polygon that starts collapsed to
 * the centre of the plate and opens into the inscribed diamond, overshooting each edge by a
 * whisker so the points never show a hairline gap. A lime square rotated 45 degrees leads
 * the bloom by a few beats and reads as a rim around the growing diamond, and four
 * registration ticks pop in at the diamond's points as the bloom passes its halfway mark.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the bloom lags behind the scroll
const OVERSHOOT = 3; // percent the diamond overshoots each edge so its points never gap
const BLOOM_START = 0.06; // where the rim starts opening on the timeline
const BLOOM_DURATION = 0.5; // share of the timeline the rim takes
const RIM_LEAD = 0.045; // how far the photo's diamond trails the rim
const TICK_START = 0.4; // where the registration ticks pop in
// ---------------------------------------------------------------------------------------------

const clipEl = document.querySelector('[data-clip]');
const photo = document.querySelector('[data-photo]');
const rim = document.querySelector('[data-rim]');
const ticks = [...document.querySelectorAll('[data-tick]')];
const readout = document.querySelector('[data-readout]');

const CLOSED = 'polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%)';
const OPEN = `polygon(50% ${-OVERSHOOT}%, ${100 + OVERSHOOT}% 50%, 50% ${100 + OVERSHOOT}%, ${-OVERSHOOT}% 50%)`;

// Starting states live outside the scrubbed timeline so the first frame never flashes them.
gsap.set(clipEl, { clipPath: CLOSED });
gsap.set(rim, { scale: 0, transformOrigin: '50% 50%' });
gsap.set(photo, { scale: 1.12, transformOrigin: '50% 50%' });
gsap.set(ticks, { scale: 0, autoAlpha: 0 });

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

timeline
  .to(rim, { scale: 1, duration: BLOOM_DURATION, ease: 'power3.inOut' }, BLOOM_START)
  .fromTo(clipEl, { clipPath: CLOSED }, { clipPath: OPEN, duration: BLOOM_DURATION, ease: 'power3.inOut' }, BLOOM_START + RIM_LEAD)
  .to(photo, { scale: 1, duration: 0.8, ease: 'power2.out' }, BLOOM_START)
  .to(ticks, { scale: 1, autoAlpha: 1, duration: 0.15, ease: 'back.out(2.4)', stagger: 0.045 }, TICK_START);
