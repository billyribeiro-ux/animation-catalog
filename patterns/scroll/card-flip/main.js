/**
 * Card flip. Each card is a 3D hinge with two faces: a patterned back and the print on the
 * front, pre-rotated by 180° so it is hidden until the card turns. A scrubbed timeline rotates
 * the card through the 180° while its centre travels from the bottom of the viewport to just
 * above the middle, lifting in Z at the halfway point so it clears its neighbours. The grid's
 * perspective origin follows the centre of the viewport, so the vanishing point never drifts.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the flip lags behind the scroll
const START = 'center bottom'; // card centre here: face down
const END = 'center 30%'; // card centre here: face up
const FLIP_EASE = 'power1.inOut';
const LIFT = 110; // px the card rises toward the viewer at the halfway point of the flip
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const cards = [...document.querySelectorAll('[data-card]')];

cards.forEach((card) => {
  gsap
    .timeline({
      scrollTrigger: { trigger: card, start: START, end: END, scrub: SCRUB },
    })
    .fromTo(card, { rotationX: -180 }, { rotationX: 0, duration: 1, ease: FLIP_EASE }, 0)
    .fromTo(card, { z: 0 }, { z: LIFT, duration: 0.5, ease: 'sine.out' }, 0)
    .to(card, { z: 0, duration: 0.5, ease: 'sine.in' }, 0.5);
});

// Keep the vanishing point in the middle of the viewport rather than the middle of the grid.
const place = () => {
  grid.style.perspectiveOrigin = `50% ${window.innerHeight / 2 - grid.getBoundingClientRect().top}px`;
};
ScrollTrigger.create({ start: 0, end: 'max', onUpdate: place, onRefresh: place });
place();
