/**
 * Wipe diagonal mask: a pinned section is unclipped along a slanted front that sweeps
 * across as the reader scrolls, with an acid colour band riding just behind the edge. The
 * page turns from a dark outline title into a cream editorial spread without any layout
 * change — two clip-path polygons move through identical geometry.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the wipe lags behind the scroll
const SLANT = 42; // % of stage width the front edge drops from top to bottom
const BAND = 12; // % of stage width taken by the acid seam that rides the edge
const FROM = -(SLANT + 12); // front position when it is fully off the left edge
const TO = 130 + SLANT; // front position when it is fully past the right edge
// ---------------------------------------------------------------------------------------------

const reveal = document.querySelector('[data-reveal]');
const band = document.querySelector('[data-band]');

// Region left of a line through (a, 0) and (a - SLANT, 100) of the stage.
const poly = (a) => `polygon(0% 0%, ${a}% 0%, ${a - SLANT}% 100%, 0% 100%)`;
// The strip between that line and the same line BAND percent further left.
const seam = (a) => `polygon(${a - BAND}% 0%, ${a}% 0%, ${a - SLANT}% 100%, ${a - BAND - SLANT}% 100%)`;

gsap.set(reveal, { clipPath: poly(FROM) });
gsap.set(band, { clipPath: seam(FROM) });

gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-stage]',
    start: 'top top',
    end: '+=300%',
    pin: true,
    scrub: SCRUB,
    anticipatePin: 1,
  },
})
  .fromTo(reveal, { clipPath: poly(FROM) }, { clipPath: poly(TO) }, 0)
  .fromTo(band, { clipPath: seam(FROM) }, { clipPath: seam(TO) }, 0);
