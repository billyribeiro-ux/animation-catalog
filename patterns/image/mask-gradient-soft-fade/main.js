/**
 * Gradient-mask soft fade.
 *
 * The photograph is hidden by a `mask-size` of zero height and surfaces as a
 * scroll-scrubbed timeline grows a CSS variable that feeds the mask size, anchored to
 * the bottom edge. The mask's own gradient carries a feathered top edge, so the image
 * fades in softly instead of arriving along a hard line.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the fade lags behind the scroll
const FEATHER = 74; // percent of the mask height that stays solid; the rest is the soft edge
const REVEAL_OVERSHOOT = 150; // final mask height in percent, so the top of the image resolves solid
// ---------------------------------------------------------------------------------------------

const band = document.querySelector('[data-band]');
const photo = document.querySelector('[data-photo]');
const img = document.querySelector('[data-img]');
const plate = document.querySelector('[data-plate]');

// Set the mask once with the final feather; only its size animates.
photo.style.webkitMaskImage = `linear-gradient(to top, #000 0%, #000 ${FEATHER}%, transparent 100%)`;
photo.style.maskImage = `linear-gradient(to top, #000 0%, #000 ${FEATHER}%, transparent 100%)`;

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: band,
    start: 'top 95%',
    end: 'top 10%',
    scrub: SCRUB,
  },
  defaults: { duration: 1, ease: 'none' },
});

timeline
  .fromTo(
    photo,
    { '--reveal': '0%' },
    { '--reveal': `${REVEAL_OVERSHOOT}%`, duration: 0.82 },
    0
  )
  .fromTo(img, { yPercent: -10 }, { yPercent: 0, duration: 0.82 }, 0)
  .fromTo(
    plate,
    { autoAlpha: 0, y: 22 },
    { autoAlpha: 1, y: 0, duration: 0.16, ease: 'power2.out' },
    0.8
  );
