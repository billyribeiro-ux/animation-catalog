/**
 * Sticky footer reveal drawer.
 *
 * A fixed footer sits permanently anchored beneath the page while the opaque main sheet
 * scrolls upward across a matching bottom spacer. As the spacer enters the viewport, a
 * scrubbed timeline eases the footer's parallax lift, shadow veil and sheet corner radius.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the reveal depth trails the scroll
const PARALLAX_Y = 56; // px the footer content rises as the sheet uncovers it
const START_SCALE = 0.96; // subtle recessed scale of the footer before full reveal
const SHEET_RADIUS = 28; // bottom corner radius applied to the lifting main sheet
const VEIL_OPACITY = 0.62; // cast-shadow darkness while the footer is covered
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const spacer = document.querySelector('[data-spacer]');
const footerInner = document.querySelector('[data-footer-inner]');
const veil = document.querySelector('[data-veil]');

gsap.set(sheet, { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 });
gsap.set(footerInner, { y: PARALLAX_Y, scale: START_SCALE, opacity: 0.45 });
gsap.set(veil, { opacity: VEIL_OPACITY });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: spacer,
    start: 'top bottom',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .to(footerInner, { y: 0, scale: 1, opacity: 1 }, 0)
  .to(veil, { opacity: 0 }, 0)
  .to(sheet, { borderBottomLeftRadius: SHEET_RADIUS, borderBottomRightRadius: SHEET_RADIUS }, 0);
