/**
 * Origami diamond unfold plate.
 *
 * Four triangular flaps meet at the center of a square print mount. Scroll scrubs a single
 * 0-1 timeline that hinges each flap outward around its outer edge in 3D perspective,
 * revealing dark inner linings and the crisp photograph nested beneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the 3D fold lags behind scroll
const START_ANGLE = 18; // degrees slightly ajar at scroll 0 so the fold geometry reads immediately
const OPEN_ANGLE = 172; // degrees when fully unfolded outward
const FLAP_STAGGER = 0.055; // normalized timeline offset between successive flaps
const PHOTO_SCALE_FROM = 1.12; // subtle zoom settle on the uncovered print
// ---------------------------------------------------------------------------------------------

const topFlap = document.querySelector('[data-flap="top"]');
const rightFlap = document.querySelector('[data-flap="right"]');
const bottomFlap = document.querySelector('[data-flap="bottom"]');
const leftFlap = document.querySelector('[data-flap="left"]');
const photo = document.querySelector('[data-photo]');
const angleEl = document.querySelector('[data-angle]');

gsap.set(topFlap, { rotateX: START_ANGLE });
gsap.set(rightFlap, { rotateY: START_ANGLE });
gsap.set(bottomFlap, { rotateX: -START_ANGLE });
gsap.set(leftFlap, { rotateY: -START_ANGLE });
gsap.set(photo, { scale: PHOTO_SCALE_FROM });

const flapDuration = 1 - FLAP_STAGGER * 3;

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const deg = Math.round(START_ANGLE + (OPEN_ANGLE - START_ANGLE) * p);
      const state = p < 0.15 ? 'SEALED' : p > 0.88 ? 'UNFOLDED' : 'OPENING';
      angleEl.textContent = `${deg}° · ${state}`;
    },
  },
});

timeline
  .to(topFlap, { rotateX: OPEN_ANGLE, duration: flapDuration }, 0)
  .to(rightFlap, { rotateY: OPEN_ANGLE, duration: flapDuration }, FLAP_STAGGER)
  .to(bottomFlap, { rotateX: -OPEN_ANGLE, duration: flapDuration }, FLAP_STAGGER * 2)
  .to(leftFlap, { rotateY: -OPEN_ANGLE, duration: flapDuration }, FLAP_STAGGER * 3)
  .to(photo, { scale: 1, duration: 1, ease: 'power2.out' }, 0);
