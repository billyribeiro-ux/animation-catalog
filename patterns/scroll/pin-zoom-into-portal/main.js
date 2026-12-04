/**
 * Portal zoom: the pinned hero frame holds still while a circular cutout at its centre
 * grows with scroll until the scene behind fills the viewport. The cutout is a clip-path
 * circle on the scene layer (which sits on top of the hero); a ring traces its edge and
 * dissolves as it swallows the frame. The scene image relaxes from a slight zoom so the
 * expansion reads as travel, not as a mask trick.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the portal lags behind the scroll
const START_RADIUS = 84; // px radius of the cutout before any scrolling
const RING_FADE = 0.72; // progress where the ring starts to dissolve
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const scene = document.querySelector('[data-scene]');
const sceneImg = document.querySelector('[data-scene-img]');
const ring = document.querySelector('[data-ring]');
const caption = document.querySelector('[data-caption]');
const hint = document.querySelector('[data-hint]');

let maxRadius = START_RADIUS;

const measure = () => {
  // Half the viewport diagonal: the smallest circle centred on screen that covers it all.
  maxRadius = Math.hypot(window.innerWidth / 2, window.innerHeight / 2) + 40;
};
const applyPortal = (radius) => {
  scene.style.clipPath = `circle(${radius}px at 50% 50%)`;
  ring.style.width = `${radius * 2}px`;
  ring.style.height = `${radius * 2}px`;
  ring.style.margin = `${-radius}px 0 0 ${-radius}px`;
};

measure();
applyPortal(START_RADIUS);
gsap.set(caption, { autoAlpha: 0, y: 26 });

const portal = { r: START_RADIUS };
const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
  },
});

timeline.to(portal, { r: () => maxRadius, duration: 1, onUpdate: () => applyPortal(portal.r) }, 0);
timeline.fromTo(sceneImg, { scale: 1.22 }, { scale: 1, duration: 1 }, 0);
timeline.to(hint, { autoAlpha: 0, duration: 0.08 }, 0.04);
timeline.to(ring, { opacity: 0, duration: 0.14 }, RING_FADE);
timeline.to(caption, { autoAlpha: 1, y: 0, duration: 0.16, ease: 'power2.out' }, 0.82);

window.addEventListener('resize', () => {
  measure();
  applyPortal(portal.r);
});
