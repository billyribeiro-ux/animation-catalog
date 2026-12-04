/**
 * Turnstile line pivot. Each headline line is a blade hinged on its own central vertical
 * axis: it starts edge-on (rotateY ±86°) and swings to readable as the reader scrolls, the
 * blades alternating sides and arriving in stagger like a bank of turnstiles releasing.
 * A stroked ghost of each line stays flat behind the blade so the edge-on state still reads
 * as type, and fades away as the live line lands.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the blades lag behind the scroll
const SWING = 86; // degrees the blade starts from edge-on
const SPAN = 0.22; // stagger between blades, on a 0..1 timeline
const BLADE = 0.3; // duration of one blade's swing, on the same scale
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const blades = gsap.utils.toArray('[data-blade]');
const byline = document.querySelector('[data-byline]');
const cue = document.querySelector('[data-cue]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'power3.out' },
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

blades.forEach((blade, index) => {
  const live = blade.querySelector('.live');
  const ghost = blade.querySelector('.ghost');
  const dir = index % 2 ? -1 : 1; // blades alternate which way they swing in
  const at = 0.05 + index * SPAN;
  timeline.fromTo(live, { rotateY: dir * SWING }, { rotateY: 0, duration: BLADE }, at);
  timeline.fromTo(ghost, { opacity: 0.45 }, { opacity: 0, duration: BLADE * 0.7, ease: 'power1.in' }, at + 0.05);
});

timeline.to(cue, { autoAlpha: 0, duration: 0.05, ease: 'none' }, 0.02);
timeline.fromTo(
  byline,
  { autoAlpha: 0, yPercent: 30 },
  { autoAlpha: 1, yPercent: 0, duration: 0.1, ease: 'power2.out' },
  0.82
);
