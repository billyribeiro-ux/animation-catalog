/**
 * Caps tracking. A scroll-scrubbed timeline expands the statement's letter-spacing from tight
 * sentence-case setting to a wide tracked lockup; at a set fraction of the scroll the text
 * switches to uppercase, and both the tracking and the case collapse back on the way up.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_MIN = -0.045; // em, the tight sentence-case setting at the top of the section
const TRACK_MAX = 0.32; // em, the wide caps lockup at the bottom
const CAPS_AT = 0.35; // fraction of the scroll at which the text switches to uppercase
// ---------------------------------------------------------------------------------------------

const stmt = document.querySelector('[data-stmt]');
const rule = document.querySelector('[data-rule]');
const readA = document.querySelector('[data-read-a]');
const readB = document.querySelector('[data-read-b]');

let caps = false;

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      const want = self.progress >= CAPS_AT;
      if (want !== caps) {
        caps = want;
        stmt.classList.toggle('is-caps', caps);
      }
      const tracking = TRACK_MIN + (TRACK_MAX - TRACK_MIN) * self.progress;
      readA.textContent = `track ${tracking >= 0 ? '+' : ''}${tracking.toFixed(2)}em`;
      readB.textContent = `case ${caps ? 'caps' : 'sentence'}`;
    },
  },
});
timeline
  .fromTo(stmt, { letterSpacing: `${TRACK_MIN}em` }, { letterSpacing: `${TRACK_MAX}em` }, 0)
  .fromTo(rule, { scaleX: 0 }, { scaleX: 1 }, 0);
