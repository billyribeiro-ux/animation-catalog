/**
 * Venetian blind reveal: 12 vertical double-sided slats rotate open in staggered sequence
 * from left to right as the page scrolls, unveiling a full-bleed photograph with zero seam drift.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_COUNT = 12; // number of vertical louvers across the viewport
const IMAGE_SRC = '/assets/abstract-05.jpg'; // full-bleed photograph revealed on the back face
const START_ANGLE = 14; // slight initial tilt in degrees so thin slivers of light hint at depth
const END_ANGLE = 180; // fully open flat angle showing the crisp back photograph
const SLAT_SPAN = 0.42; // fraction of the 0–1 scroll timeline each slat takes to rotate open
const SCRUB = 0.7; // seconds the rotation lags behind scroll
// ---------------------------------------------------------------------------------------------

const container = document.querySelector('[data-blinds]');
const copy = document.querySelector('[data-copy]');
const fill = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');
const angleEl = document.querySelector('[data-angle]');

const slats = [];
const shades = [];

for (let i = 0; i < SLAT_COUNT; i++) {
  const slat = document.createElement('div');
  slat.className = 'slat';
  slat.style.setProperty('--i', String(i));
  slat.style.setProperty('--count', String(SLAT_COUNT));

  const front = document.createElement('div');
  front.className = 'slat-face slat-front';
  const num = document.createElement('span');
  num.textContent = String(i + 1).padStart(2, '0');
  front.appendChild(num);

  const back = document.createElement('div');
  back.className = 'slat-face slat-back';
  const img = document.createElement('img');
  img.src = IMAGE_SRC;
  img.alt = '';
  const shade = document.createElement('div');
  shade.className = 'slat-shade';
  back.appendChild(img);
  back.appendChild(shade);

  slat.appendChild(front);
  slat.appendChild(back);
  container.appendChild(slat);
  slats.push(slat);
  shades.push(shade);
}

// Explicit initial state before building the scrubbed timeline.
gsap.set(slats, { rotateY: START_ANGLE, transformOrigin: '50% 50%' });
gsap.set(shades, { opacity: 0.55 });
gsap.set(copy, { autoAlpha: 1, y: 0 });

const tl = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      gsap.set(fill, { scaleX: p });
      pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
      const deg = Math.round(START_ANGLE + (END_ANGLE - START_ANGLE) * p);
      angleEl.textContent = `LOUVER ${String(deg).padStart(3, '0')}°`;
    },
  },
});

const staggerWindow = 1 - SLAT_SPAN;
slats.forEach((slat, i) => {
  const start = SLAT_COUNT > 1 ? (i / (SLAT_COUNT - 1)) * staggerWindow : 0;
  tl.to(slat, { rotateY: END_ANGLE, duration: SLAT_SPAN }, start);
  tl.to(shades[i], { opacity: 0, duration: SLAT_SPAN * 0.65, ease: 'power1.out' }, start + SLAT_SPAN * 0.35);
});

// Keep headline legible at start, tuck gently down-left once most louvers open.
tl.to(copy, { y: -24, autoAlpha: 0.16, duration: 0.32, ease: 'power2.out' }, 0.68);
