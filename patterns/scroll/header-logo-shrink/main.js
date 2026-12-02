/**
 * Header logo shrink. One fixed wordmark does double duty: it opens as a giant centred
 * masthead over the hero, then a scrubbed timeline walks it — position and scale measured
 * against the small bar slot — into the top-left logo slot while the bar itself fades from
 * transparent to solid paper. Everything is transform work, so the morph never relayouts
 * the page.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the morph lags behind the scroll
const MASTHEAD_VW = 0.46; // width of the big wordmark as a share of the viewport
const MASTHEAD_MAX = 660; // px cap for the big wordmark
const MASTHEAD_TOP = 0.14; // share of the viewport height where the masthead rests
const LOGO_LEFT = 30; // x of the bar slot the logo lands in
const LOGO_TOP = 16; // y of the bar slot the logo lands in
// ---------------------------------------------------------------------------------------------

const logo = document.querySelector('[data-logo]');
const bar = document.querySelector('[data-bar]');

const bigWidth = () => Math.min(window.innerWidth * MASTHEAD_VW, MASTHEAD_MAX);

gsap.set(logo, { transformOrigin: '0 0' });

document.fonts.ready.then(() => {
  const timeline = gsap.timeline({
    defaults: { ease: 'power1.inOut', duration: 1 },
    scrollTrigger: {
      trigger: '.hero',
      start: 'top top',
      end: 'bottom 30%',
      scrub: SCRUB,
      invalidateOnRefresh: true,
    },
  });
  timeline.fromTo(
    logo,
    {
      x: () => window.innerWidth / 2 - bigWidth() / 2 - LOGO_LEFT,
      y: () => window.innerHeight * MASTHEAD_TOP - LOGO_TOP,
      scale: () => bigWidth() / logo.offsetWidth,
    },
    { x: 0, y: 0, scale: 1 },
    0
  );
  timeline.fromTo(
    bar,
    { backgroundColor: 'rgba(246, 242, 233, 0)', borderBottomColor: 'rgba(32, 27, 18, 0)' },
    { backgroundColor: 'rgba(246, 242, 233, 0.95)', borderBottomColor: 'rgba(32, 27, 18, 0.16)' },
    0
  );
  ScrollTrigger.refresh();
});
