/**
 * Shrink to a card: a full-bleed image pinned with its title over it is scrubbed down into a
 * rounded card while the navigation, a product column and a spec row fade in around it.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the frame lags behind the scroll
const PIN_LENGTH = 200; // % of viewport height the section stays pinned
const CARD = { left: '6vw', top: '14vh', width: '54vw', height: '72vh' }; // where the frame lands
const RADIUS = 28; // px, corner radius of the card
const IMG_ZOOM = 1.1; // image scale at full bleed; eases to 1 as it shrinks
const HOLD = 0.1; // scroll fraction held on the full-bleed state
const SHRINK = 0.7; // scroll fraction the frame takes to become a card
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const frame = document.querySelector('[data-frame]');
const image = frame.querySelector('img');
const intro = document.querySelector('[data-intro]');
const nav = document.querySelector('[data-nav]');
const aside = document.querySelector('[data-aside]');
const specs = document.querySelector('[data-specs]');

gsap.set(frame, { left: 0, top: 0, width: '100vw', height: '100vh', borderRadius: 0 });
gsap.set(image, { scale: IMG_ZOOM });
gsap.set(aside, { x: 40 });
gsap.set(specs, { y: 16 });

// One timeline spans the whole pin, so scroll progress is the same moment for every tween.
const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: hero,
    start: 'top top',
    end: `+=${PIN_LENGTH}%`,
    pin: true,
    scrub: SCRUB,
    anticipatePin: 1,
    invalidateOnRefresh: true,
  },
});
timeline
  .to(frame, { ...CARD, borderRadius: RADIUS, duration: SHRINK }, HOLD)
  .to(image, { scale: 1, duration: SHRINK }, HOLD)
  .to(intro, { autoAlpha: 0, y: -30, duration: 0.22, ease: 'power1.in' }, HOLD)
  .to(nav, { autoAlpha: 1, duration: 0.16, ease: 'power1.out' }, 0.5)
  .to(aside, { autoAlpha: 1, x: 0, duration: 0.2, ease: 'power2.out' }, 0.58)
  .to(specs, { autoAlpha: 1, y: 0, duration: 0.16, ease: 'power1.out' }, 0.66)
  .set({}, {}, 1);
