/**
 * Depth crossfade stack. Three framed photographs share one loose stack; the scroll scrubs a
 * single timeline in which each plate fades up from beneath the one before it and settles
 * crisp while its neighbour recedes. A layer readout and progress ticks key off the same
 * scrub, so the depth always reads at a glance.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the crossfade lags behind the scroll
const RECEDE_SCALE = 0.965; // scale a plate settles at as it recedes
const ENTER_OFFSET = 26; // pixels an incoming plate rises from beneath the previous one
const ROTATIONS = [-2.4, 1.6, -1.4]; // degrees; one per plate, the loose-stack tilt
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const plates = [...document.querySelectorAll('[data-plate]')];
const readout = document.querySelector('[data-readout]');
const dots = [...document.querySelectorAll('[data-dot]')];

plates.forEach((plate, index) => gsap.set(plate, { rotation: ROTATIONS[index] }));
gsap.set(plates.slice(1), { autoAlpha: 0, y: ENTER_OFFSET, scale: 0.94 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const layer = 1 + Math.round(self.progress * 2);
      readout.textContent = `layer ${String(layer).padStart(2, '0')} / 03`;
      dots.forEach((dot, index) => dot.classList.toggle('on', index === layer - 1));
    },
  },
});

const [a, b, c] = plates;
timeline
  .to(a, { autoAlpha: 0, scale: RECEDE_SCALE, y: -16, duration: 0.3 }, 0.12)
  .fromTo(
    b,
    { autoAlpha: 0, y: ENTER_OFFSET, scale: 0.94 },
    { autoAlpha: 1, y: 0, scale: 1, duration: 0.3 },
    0.09
  )
  .to(b, { autoAlpha: 0, scale: RECEDE_SCALE, y: -16, duration: 0.3 }, 0.56)
  .fromTo(
    c,
    { autoAlpha: 0, y: ENTER_OFFSET, scale: 0.94 },
    { autoAlpha: 1, y: 0, scale: 1, duration: 0.3 },
    0.53
  );
