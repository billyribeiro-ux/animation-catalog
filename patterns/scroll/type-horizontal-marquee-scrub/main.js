/**
 * Scroll-scrubbed opposing marquee bands.
 *
 * Two giant nowrap bands of repeated display type are translated purely by a scrubbed
 * ScrollTrigger timeline: the solid top band travels west while the outlined bottom band
 * travels east, at different rates, so the page itself is the motor. There is no timer and
 * no autonomous loop — stop scrolling and the bands stop.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const UNIT_TOP = 'Forward motion'; // repeated to fill the top band
const UNIT_BOTTOM = 'Backward glance'; // repeated to fill the bottom band
const REPEATS = 8; // copies of each unit, so no gap ever shows
const SEPARATOR = ' — ';
const START_TOP = -2; // xPercent of band A at scroll 0
const END_TOP = -46; // xPercent of band A at scroll end (travels west)
const START_BOTTOM = -36; // xPercent of band B at scroll 0
const END_BOTTOM = -6; // xPercent of band B at scroll end (travels east)
const SCRUB = 0.6; // seconds the bands lag behind the scroll
// ---------------------------------------------------------------------------------------------

const bandA = document.querySelector('[data-band-a]');
const bandB = document.querySelector('[data-band-b]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const line = (unit) => Array.from({ length: REPEATS }, () => `${unit}<span class="sep">${SEPARATOR}</span>`).join('');
bandA.innerHTML = line(UNIT_TOP);
bandB.innerHTML = line(UNIT_BOTTOM);

// Starting offsets are plain sets so the first frame is already composed.
gsap.set(bandA, { xPercent: START_TOP });
gsap.set(bandB, { xPercent: START_BOTTOM });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline.to(bandA, { xPercent: END_TOP, duration: 1 }, 0);
timeline.to(bandB, { xPercent: END_BOTTOM, duration: 1 }, 0);
