/**
 * Curtain split: the pinned title lives on two half-screen curtains that carry one
 * continuous headline across their seam — each half clips its own half of the glyphs.
 * Scroll slides the halves apart vertically to unveil the full scene behind, whose copy
 * settles in as the seam clears the frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the curtains lag behind the scroll
const SPLIT = 0.62; // share of the track the curtains take to clear the viewport
const SETTLE_ZOOM = 1.14; // scale the scene relaxes from while it is unveiled
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const top = document.querySelector('[data-curtain-top]');
const bottom = document.querySelector('[data-curtain-bottom]');
const sceneImg = document.querySelector('.scene img');
const copy = document.querySelector('[data-copy]');

gsap.set(copy, { autoAlpha: 0, y: 34 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .to(top, { yPercent: -100, duration: SPLIT, ease: 'power2.inOut' }, 0)
  .to(bottom, { yPercent: 100, duration: SPLIT, ease: 'power2.inOut' }, 0)
  .fromTo(sceneImg, { scale: SETTLE_ZOOM }, { scale: 1, duration: 1 }, 0)
  .to(copy, { autoAlpha: 1, y: 0, duration: 0.22, ease: 'power2.out' }, 0.4);
