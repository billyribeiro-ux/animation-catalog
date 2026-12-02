/**
 * Zoom through. The hero is pinned while its picture scales toward a focal point, defocuses
 * and fades, so the camera appears to push straight through it into the section waiting behind.
 * The headline sits in front of the picture: it scales further and leaves first.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the zoom lags behind the scroll
const PIN_LENGTH = 2.2; // viewports of scroll the hero stays pinned
const ZOOM = 6; // how far the picture scales before it is gone
const TITLE_ZOOM = 7; // the headline is nearer the camera, so it scales further
const FOCUS = '60% 58%'; // the point in the picture the camera pushes toward
const FADE_FROM = 0.3; // share of the pin where the hero starts to fade
const FADE_TO = 0.72; // ... and where it has fully gone
const BLUR = 12; // px of defocus on the hero when it disappears
const ARRIVE_FROM = 0.88; // scale the next section grows in from
const CONTENT_AT = 0.46; // where the next section's content starts to develop on the paper
const CONTENT_FADE = 0.34; // how long that takes
// ---------------------------------------------------------------------------------------------

gsap.set('[data-picture]', { transformOrigin: FOCUS });
gsap.set('[data-title]', { transformOrigin: '40% 90%' });

// One timeline spans the pin, so scroll progress and zoom progress are the same number.
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-scene]',
    start: 'top top',
    end: () => `+=${window.innerHeight * PIN_LENGTH}`,
    pin: true,
    scrub: SCRUB,
    anticipatePin: 1,
    invalidateOnRefresh: true,
  },
});
timeline
  .to('[data-picture]', { scale: ZOOM, ease: 'power2.in', duration: FADE_TO }, 0)
  .to('[data-title]', { scale: TITLE_ZOOM, ease: 'power2.in', duration: 0.5 }, 0)
  .to('[data-title]', { autoAlpha: 0, ease: 'power1.in', duration: 0.24 }, 0.08)
  .to('[data-cue]', { autoAlpha: 0, y: -28, ease: 'power1.in', duration: 0.14 }, 0)
  .to('[data-hero]', { autoAlpha: 0, filter: `blur(${BLUR}px)`, duration: FADE_TO - FADE_FROM }, FADE_FROM)
  // The hero dissolves into the paper first; only then does the next section develop on it, so
  // the two never sit on top of each other as a double exposure.
  .fromTo('[data-arrival]', { scale: ARRIVE_FROM }, { scale: 1, ease: 'power2.out', duration: 0.6 }, FADE_FROM)
  .fromTo('[data-arrival]', { autoAlpha: 0 }, { autoAlpha: 1, ease: 'power1.inOut', duration: CONTENT_FADE }, CONTENT_AT)
  .set({}, {}, 1); // hold the arrived section for the last beat of the pin
