/**
 * Letter drift. The headline is wrapped in per-letter spans and a scroll-scrubbed timeline
 * slides each letter horizontally with a speed that grows with its distance from the centre
 * of the line, signed outward. The line stretches apart as the page scrolls down and closes
 * again on the way up, while the layout width never changes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DRIFT = 26; // px the outermost letter travels at full scroll, per step from the centre
// ---------------------------------------------------------------------------------------------

const stmt = document.querySelector('[data-stmt]');
const read = document.querySelector('[data-read]');

// Wrap every letter in its own span. No measuring is involved, so this does not need to wait
// for the fonts; a swap only changes widths, never the letter count.
const chars = [];
stmt.querySelectorAll('[data-word]').forEach((word) => {
  const text = word.textContent;
  word.textContent = '';
  for (const ch of text) {
    const span = document.createElement('span');
    span.className = 'ch';
    span.textContent = ch;
    word.appendChild(span);
    chars.push(span);
  }
});

const center = (chars.length - 1) / 2;
const spread = Math.max(center, 1);
// Speed profile: the centre letter barely moves, the outermost travels the full DRIFT.
const driftFor = (index) =>
  (index - center) * DRIFT * (0.45 + (0.55 * Math.abs(index - center)) / spread);

const maxDrift = Math.round(Math.abs(driftFor(chars.length - 1)));

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      const px = Math.round(maxDrift * self.progress);
      read.textContent = `drift ${String(px).padStart(3, '0')} px`;
    },
  },
});
timeline.to(chars, { x: (index) => driftFor(index) }, 0);
