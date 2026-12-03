/**
 * Quarter-turn image rotation. A landscape plate starts rotated a full quarter turn, so it
 * presents as a standing portrait pillar; a scrubbed ScrollTrigger timeline eases it back to
 * zero degrees while a slight overscale relaxes, landing as a full landscape frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the turn lags behind the scroll
const ROTATE_FROM = -90; // starting rotation in degrees: the portrait presentation
const ROTATE_TO = 0; // ending rotation: the landscape presentation
const SCALE_FROM = 1.05; // slight overscale so corners breathe during the turn
const SCALE_TO = 1;
// ---------------------------------------------------------------------------------------------

const figure = document.querySelector('[data-figure]');
const readout = document.querySelector('[data-readout]');

gsap.set(figure, { rotation: ROTATE_FROM, scale: SCALE_FROM });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const deg = Math.round(ROTATE_FROM + (ROTATE_TO - ROTATE_FROM) * self.progress);
      readout.textContent = `${deg < 0 ? '\u2212' : '+'}${String(Math.abs(deg)).padStart(3, '0')}\u00b0`;
    },
  },
});

timeline.to(figure, { rotation: ROTATE_TO, scale: SCALE_TO, ease: 'power1.inOut' }, 0);
