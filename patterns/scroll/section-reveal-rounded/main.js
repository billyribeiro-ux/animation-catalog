/**
 * Rounded section reveal: full-height panels stacked as position: sticky layers, so the next
 * one in flow slides over the last. One scrubbed timeline per hand-off rounds the arriving
 * panel's top corners while it slides, flattens them as it reaches the top, and recedes the
 * panel it covers by scaling it down under a darkening veil.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds each reveal lags behind the scroll
const RADIUS = 44; // px, top corner radius of an arriving panel
const FLATTEN = 'power3.in'; // corners stay round while sliding and flatten near the top
const SCALE = 0.9; // scale the covered panel recedes to
const SHADE = 0.5; // opacity of the darkening veil on the covered panel
const RECEDE_FROM = 0.15; // the covered panel only recedes once this much of the next one is in view
// ---------------------------------------------------------------------------------------------

const panels = [...document.querySelectorAll('.panel')];

// The first panel is already at the top. Every later one is driven from the moment its top
// enters the viewport bottom until it reaches the top, which is exactly the slide-over.
panels.forEach((panel, index) => {
  if (!index) return;
  const covered = panels[index - 1];
  const veil = covered.querySelector('.panel__shade');
  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: panel,
      start: 'top bottom',
      end: 'top top',
      scrub: SCRUB,
      invalidateOnRefresh: true,
    },
  });
  timeline
    .fromTo(
      panel,
      { borderTopLeftRadius: RADIUS, borderTopRightRadius: RADIUS },
      { borderTopLeftRadius: 0, borderTopRightRadius: 0, duration: 1, ease: FLATTEN },
      0,
    )
    .to(covered, { scale: SCALE, duration: 1 - RECEDE_FROM }, RECEDE_FROM)
    .to(veil, { opacity: SHADE, duration: 1 - RECEDE_FROM }, RECEDE_FROM);
});
