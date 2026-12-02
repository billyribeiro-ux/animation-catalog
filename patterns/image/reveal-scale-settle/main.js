/**
 * Reveal Scale Settle: photographs start strongly scaled up inside clipped apertures and
 * smoothly settle back to 1.0× magnification as scroll advances.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the scale settle lags behind scroll
const START_SCALES = [1.75, 1.95]; // starting magnification for primary and companion plates
const START_CLIP_TOP = [14, 24]; // starting top clip percentage of each aperture shell
const TRACK_VH = 320; // scroll runway height in viewport heights
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const shells = [...document.querySelectorAll('[data-shell]')];
const images = [...document.querySelectorAll('[data-scale-img]')];
const badges = [...document.querySelectorAll('[data-badge]')];
const topReadout = document.querySelector('[data-scale-readout]');
const primaryReadout = document.querySelector('[data-primary-scale]');
const detailReadout = document.querySelector('[data-detail-scale]');
const fill = document.querySelector('[data-fill]');

track.style.height = `${TRACK_VH}vh`;

const scaleState = { s0: START_SCALES[0], s1: START_SCALES[1], bar: 0 };

// Establish starting state outside the timeline so scroll 0 renders immediately settled.
shells.forEach((shell, index) => {
  gsap.set(shell, {
    clipPath: `inset(${START_CLIP_TOP[index]}% 0% 0% 0%)`,
  });
  gsap.set(images[index], {
    scale: START_SCALES[index],
    transformOrigin: '50% 50%',
  });
});

function syncReadouts() {
  const f0 = `${scaleState.s0.toFixed(2)}×`;
  const f1 = `${scaleState.s1.toFixed(2)}×`;
  topReadout.textContent = f0;
  primaryReadout.textContent = f0;
  detailReadout.textContent = f1;
  badges[0].textContent = f0;
  badges[1].textContent = f1;
  gsap.set(fill, { scaleX: scaleState.bar });
}
syncReadouts();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'power2.out' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: syncReadouts,
});

// Progress bar runs cleanly across the full 0 -> 1 timeline.
timeline.to(scaleState, { bar: 1, duration: 1, ease: 'none' }, 0);

// Primary plate settles across 0.00 -> 0.88.
timeline.to(shells[0], { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.62 }, 0);
timeline.to(images[0], { scale: 1, duration: 0.88 }, 0);
timeline.to(scaleState, { s0: 1, duration: 0.88 }, 0);

// Companion plate settles slightly staggered across 0.12 -> 1.00.
timeline.to(shells[1], { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.68 }, 0.12);
timeline.to(images[1], { scale: 1, duration: 0.88 }, 0.12);
timeline.to(scaleState, { s1: 1, duration: 0.88 }, 0.12);
