/**
 * Striped blind interleave.
 * Even and odd horizontal slices of one photograph enter from opposing lateral edges and
 * converge into seamless registration as the visitor scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STRIP_COUNT = 12; // number of horizontal image slices
const INITIAL_OFFSET = 44; // starting lateral xPercent offset (+/-) at scroll 0
const STAGGER_SPAN = 0.26; // timeline spread (0..1) across strips so center locks slightly ahead
const SCRUB = 0.65; // seconds the strip registration lags behind scroll
const IMAGE_SRC = '/assets/abstract-07.jpg';
// ---------------------------------------------------------------------------------------------

const stripsEl = document.querySelector('[data-strips]');
const offsetOut = document.querySelector('[data-offset]');
const stateOut = document.querySelector('[data-state]');

const strips = [];
for (let i = 0; i < STRIP_COUNT; i++) {
  const strip = document.createElement('div');
  strip.className = 'strip';

  const img = document.createElement('img');
  img.className = 'strip-img';
  img.src = IMAGE_SRC;
  img.alt = i === 0 ? 'Concentric geometric graphic study' : '';
  img.style.height = `${STRIP_COUNT * 100}%`;
  img.style.top = `${-i * 100}%`;

  strip.appendChild(img);
  stripsEl.appendChild(strip);
  strips.push(strip);
}

// Position initial split state before creating the ScrollTrigger timeline.
strips.forEach((strip, i) => {
  const dir = i % 2 === 0 ? -1 : 1;
  gsap.set(strip, { xPercent: dir * INITIAL_OFFSET, opacity: 0.86 });
});

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const remaining = Math.max(0, Math.round((1 - p) * INITIAL_OFFSET));
      offsetOut.textContent = remaining === 0 ? 'OFFSET 00%' : `OFFSET ±${String(remaining).padStart(2, '0')}%`;
      stateOut.textContent = p > 0.96 ? 'REGISTERED' : p < 0.05 ? 'SPLIT PHASE' : 'INTERLEAVING';
    },
  },
});

const center = (STRIP_COUNT - 1) / 2;
strips.forEach((strip, i) => {
  const distFromCenter = Math.abs(i - center) / Math.max(center, 1);
  const startAt = distFromCenter * STAGGER_SPAN;
  const dur = 1 - startAt;
  tl.to(strip, { xPercent: 0, opacity: 1, duration: dur, ease: 'power2.out' }, startAt);
});
