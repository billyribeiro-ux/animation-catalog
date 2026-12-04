/**
 * Instant-film develop fade. The photograph starts in a dark cyan shadow state and is brought
 * up in two stages — shadows lift first, then saturation and warmth settle in — while a cyan
 * cast overlay drains away and the handwritten caption is "written" in last.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DEVELOP_LIFT = 3.0; // seconds to lift out of the dark cyan shadow
const DEVELOP_WARM = 2.6; // seconds to settle into full warm colour
const TINT_DRAIN = 4.3; // seconds for the cyan cast overlay to drain away
const CAPTION_AT = 5.2; // seconds in when the handwritten caption appears
// ---------------------------------------------------------------------------------------------

const img = document.querySelector('.hero-print .photo img');
const tint = document.querySelector('.hero-print .tint');
const caption = document.querySelector('.hero-print figcaption');

const timeline = gsap.timeline({ delay: 0.2 });
timeline
  .to(img, {
    filter: 'brightness(0.68) contrast(1.2) saturate(0.62) sepia(0.42) hue-rotate(118deg)',
    duration: DEVELOP_LIFT,
    ease: 'power2.in',
  }, 0)
  .to(img, {
    filter: 'brightness(1.06) contrast(1.02) saturate(1.16) sepia(0.08) hue-rotate(2deg)',
    duration: DEVELOP_WARM,
    ease: 'power1.inOut',
  }, DEVELOP_LIFT)
  .to(tint, { opacity: 0, duration: TINT_DRAIN, ease: 'power1.inOut' }, 0.1)
  .to(caption, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' }, CAPTION_AT);
