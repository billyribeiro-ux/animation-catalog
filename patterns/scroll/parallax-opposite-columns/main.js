/**
 * Opposite columns. A sticky stage holds two tall gallery columns; one scrubbed
 * timeline slides the left column down while the right column slides up, so the
 * walls pass each other as the section scrolls through its range.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the columns lag behind the scroll
const TRAVEL_VH = 55; // how far each column slides, in viewport heights
const COLUMN_VH = 210; // column height incl. headroom; must match the CSS
// ---------------------------------------------------------------------------------------------

const PCT = (TRAVEL_VH / COLUMN_VH) * 100;
const left = document.querySelector('.col.left');
const right = document.querySelector('.col.right');

gsap.timeline({
  scrollTrigger: {
    trigger: '.run',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
})
  .fromTo(left, { yPercent: -PCT }, { yPercent: PCT, ease: 'none', duration: 1 }, 0)
  .fromTo(right, { yPercent: PCT }, { yPercent: -PCT, ease: 'none', duration: 1 }, 0);
