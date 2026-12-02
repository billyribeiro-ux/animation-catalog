/**
 * Expand to full bleed: a contained, rounded image is pinned and scrubbed to the full viewport
 * while the copy above it leaves and a caption arrives over the full-bleed frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the frame lags behind the scroll
const PIN_LENGTH = 200; // % of viewport height the section stays pinned
const FRAME_WIDTH = '54vw'; // contained width of the image
const FRAME_HEIGHT = '56vh'; // contained height of the image
const RADIUS = 20; // px, contained corner radius; eases to 0 at full bleed
const LIFT = '6vh'; // the contained frame sits this far below centre, under the copy
const IMG_ZOOM = 1.18; // image scale while contained; eases to 1 as the frame grows
const HOLD = 0.1; // scroll fraction held on the contained state
const GROW = 0.7; // scroll fraction the frame takes to reach full bleed
// ---------------------------------------------------------------------------------------------

const reveal = document.querySelector('[data-reveal]');
const frame = document.querySelector('[data-frame]');
const image = frame.querySelector('img');
const copy = document.querySelector('[data-copy]');
const caption = document.querySelector('[data-caption]');

gsap.set(frame, { width: FRAME_WIDTH, height: FRAME_HEIGHT, borderRadius: RADIUS, y: LIFT });
gsap.set(image, { scale: IMG_ZOOM });
gsap.set(caption, { autoAlpha: 0, y: 24 });

// One timeline spans the whole pin, so scroll progress is the same moment for every tween.
const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: reveal,
    start: 'top top',
    end: `+=${PIN_LENGTH}%`,
    pin: true,
    scrub: SCRUB,
    anticipatePin: 1,
    invalidateOnRefresh: true,
  },
});
timeline
  .to(frame, { width: '100vw', height: '100vh', borderRadius: 0, y: 0, duration: GROW }, HOLD)
  .to(image, { scale: 1, duration: GROW }, HOLD)
  .to(copy, { autoAlpha: 0, y: -30, duration: 0.25, ease: 'power1.in' }, HOLD)
  .to(
    caption,
    { autoAlpha: 1, y: 0, duration: 1 - HOLD - GROW - 0.02, ease: 'power1.out' },
    HOLD + GROW + 0.02,
  );
