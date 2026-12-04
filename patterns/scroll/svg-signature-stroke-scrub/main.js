/**
 * Signature stroke scrub. A calligraphic SVG signature inscribes itself across a pinned hero
 * as you scroll: DrawSVG sweeps each stroke from 0% to 100% in writing order — capital,
 * letters, the i's dot, then the underline swash — while a scrubbed ScrollTrigger maps the
 * pinned scroll distance onto the drawing, so the pen follows the reader's thumb.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7;   // seconds the pen lags behind the scroll
const PIN_VH = 1.7;  // pinned scroll distance, in viewport heights
// -----------------------------------------------------------------------------------------------

const readout = document.querySelector('[data-readout]');
const letters = [...document.querySelectorAll('.sig .s:not(.flourish)')];
const flourish = document.querySelector('.sig .flourish');

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-hero]',
    start: 'top top',
    end: `+=${Math.round(PIN_VH * 100)}%`,
    pin: true,
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
    },
  },
});

// The letters land in writing order with a small overlap; the swash waits for a beat.
timeline.fromTo(letters, { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.62, stagger: 0.06, ease: 'power1.inOut' }, 0);
timeline.fromTo(flourish, { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.3, ease: 'power1.out' }, 0.64);
