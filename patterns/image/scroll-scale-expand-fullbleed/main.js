/**
 * Scale expand to full bleed: a centred, matted photograph expands smoothly to a
 * full-viewport bleed while the page scrolls through a pinned stage; its plate furniture
 * (masthead, caption) hands over to an overlay title as the bleed completes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND_END = 0.55; // timeline position where the bleed is fully open
const TITLE_AT = 0.62; // timeline position where the overlay title begins arriving
const IMAGE_ZOOM = 1.1; // final scale of the photograph inside the bleed
const SCRUB = 0.8; // seconds the expansion lags behind the scroll
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const frame = document.querySelector('[data-frame]');
const img = frame.querySelector('img');
const mats = document.querySelectorAll('[data-mat]');
const overlayBits = document.querySelectorAll('[data-overlay] .no, [data-overlay] h2, [data-overlay] p');

// The overlay title only exists at the end of the move.
gsap.set(overlayBits, { autoAlpha: 0, y: 26 });

const timeline = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .to(frame, { clipPath: 'inset(0% 0% round 0px)', duration: EXPAND_END }, 0)
  .to(img, { scale: IMAGE_ZOOM, duration: 1, ease: 'none' }, 0)
  .to(mats, { autoAlpha: 0, y: -14, duration: 0.18, stagger: 0.04 }, 0)
  .to(overlayBits, { autoAlpha: 1, y: 0, duration: 0.26, stagger: 0.05, ease: 'power2.out' }, TITLE_AT);
