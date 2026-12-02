/**
 * Glass blur navigation: one value from 0 (clear) to 1 (frosted) drives every glass property
 * through calc() in the CSS: blur radius, tint, hairline, inner highlight, shadow and padding.
 *
 * ScrollTrigger scrubs that value over the first stretch of scroll, so the bar turns to frosted
 * glass exactly as the page starts moving beneath it, and clears again at the very top.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LEAD = 150; // pixels of scroll over which the bar turns to glass
const SCRUB = 0.4; // seconds the glass lags behind the scroll
// ---------------------------------------------------------------------------------------------

const nav = document.querySelector('[data-nav]');
const glass = { value: 0 };

gsap.to(glass, {
  value: 1,
  ease: 'none',
  scrollTrigger: { trigger: document.body, start: 'top top', end: `+=${LEAD}`, scrub: SCRUB },
  onUpdate: () => nav.style.setProperty('--glass', glass.value.toFixed(3)),
});
