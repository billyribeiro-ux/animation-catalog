/**
 * Sticky text over moving art. A tall section pins a full-viewport stage; three
 * collage columns of framed plates stream upward inside it at different speeds,
 * while a large serif headline drifts only a few viewport notches — the speed
 * contrast is the effect. The scrub triggers on the untransformed section.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the stage lags behind the scroll
const STREAMS = [200, 220, 185]; // upward travel per collage column, in viewport heights
const TITLE_DROP_VH = 16; // how far the headline starts below centre
const TITLE_RISE_VH = 14; // how far it ends above centre
// ---------------------------------------------------------------------------------------------

const U = () => window.innerHeight / 100;
const cols = gsap.utils.toArray('.cstream');

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '.run',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
  },
});

cols.forEach((col, i) => {
  tl.fromTo(col, { y: 0 }, { y: () => -STREAMS[i] * U(), ease: 'none', duration: 1 }, 0);
});
tl.fromTo(
  '.t-wrap',
  { y: () => TITLE_DROP_VH * U(), scale: 1.06 },
  { y: () => -TITLE_RISE_VH * U(), scale: 1, ease: 'none', duration: 1 },
  0
);
