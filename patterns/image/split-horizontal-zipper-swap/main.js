/**
 * Split Horizontal Zipper Swap.
 *
 * Slices the incoming photograph into horizontal strips that start off opposite edges
 * (even strips left, odd strips right) and glide inward in a staggered weave to assemble
 * seamlessly over the outgoing plate as you scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STRIP_COUNT = 12; // number of alternating horizontal zipper bands
const INCOMING_SRC = '/assets/abstract-07.jpg'; // plate assembled by the strips
const STAGGER_SPREAD = 0.28; // share of scroll timeline spread across strip start times
const SCRUB = 0.5; // seconds the strip assembly lags behind scroll
// ---------------------------------------------------------------------------------------------

const zipper = document.querySelector('[data-zipper]');
const baseImg = document.querySelector('[data-base]');
const statusEl = document.querySelector('[data-status]');
const numEl = document.querySelector('[data-num]');
const titleEl = document.querySelector('[data-title]');
const pctEl = document.querySelector('[data-pct]');

const strips = [];
const frag = document.createDocumentFragment();

for (let i = 0; i < STRIP_COUNT; i++) {
  const strip = document.createElement('div');
  strip.className = 'strip';
  const topPct = (i / STRIP_COUNT) * 100;
  // Add a tiny overlap to prevent fractional subpixel hairline gaps when closed
  const heightPct = (1 / STRIP_COUNT) * 100 + (i < STRIP_COUNT - 1 ? 0.15 : 0);
  strip.style.top = `${topPct}%`;
  strip.style.height = `${heightPct}%`;

  const img = document.createElement('img');
  img.src = INCOMING_SRC;
  img.alt = '';
  img.style.height = `${STRIP_COUNT * 100}%`;
  img.style.top = `${-i * 100}%`;

  strip.appendChild(img);
  frag.appendChild(strip);
  strips.push(strip);
}
zipper.appendChild(frag);

// Explicit starting states before timeline creation
strips.forEach((strip, i) => {
  const dir = i % 2 === 0 ? -1 : 1;
  gsap.set(strip, { xPercent: dir * 102 });
});
gsap.set(baseImg, { scale: 1, filter: 'brightness(1)' });

const timeline = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}% Locked`;
      if (p < 0.2) {
        statusEl.textContent = 'Plate A';
        numEl.textContent = '01';
        titleEl.textContent = 'Linear Stripes';
      } else if (p < 0.82) {
        statusEl.textContent = 'Interlocking';
        numEl.textContent = '01→02';
        titleEl.textContent = 'Zipper Assembly';
      } else {
        statusEl.textContent = 'Plate B';
        numEl.textContent = '02';
        titleEl.textContent = 'Concentric Rings';
      }
    },
  },
});

const stripDuration = 1 - STAGGER_SPREAD;
strips.forEach((strip, i) => {
  const offset = (i / Math.max(1, STRIP_COUNT - 1)) * STAGGER_SPREAD;
  timeline.to(strip, { xPercent: 0, duration: stripDuration }, offset);
});

timeline.to(baseImg, { scale: 1.05, filter: 'brightness(0.75)', duration: 1, ease: 'none' }, 0);
