/**
 * Sliding Shutter Grid.
 *
 * A 3x2 gallery of framed artwork plates starts behind dark mechanical shutters.
 * One scrubbed timeline slides each shutter upward in diagonal sequence (row + col)
 * while gently settling the underlying plate scale.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the shutters lag behind scroll
const DIAGONAL_STEP = 0.16; // timeline offset per diagonal band (0..3)
const SHUTTER_SPAN = 0.44; // normalized duration for each shutter lift
const IMAGE_ZOOM = 1.14; // starting scale on each plate image before settling to 1
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const plates = [...document.querySelectorAll('[data-plate]')];
const fill = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');
const countEl = document.querySelector('[data-count]');

// Set initial states outside the scrubbed timeline so scroll 0 renders cleanly.
plates.forEach((plate) => {
  const shutter = plate.querySelector('[data-shutter]');
  const img = plate.querySelector('img');
  gsap.set(shutter, { yPercent: 0 });
  gsap.set(img, { scale: IMAGE_ZOOM });
});

const timeline = gsap.timeline({
  defaults: { ease: EASE },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      gsap.set(fill, { scaleX: p });
      pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
      let openCount = 0;
      for (const plate of plates) {
        const diag = Number(plate.dataset.diag);
        const mid = diag * DIAGONAL_STEP + SHUTTER_SPAN * 0.65;
        if (p >= mid) openCount++;
      }
      countEl.textContent = `${openCount} / ${plates.length}`;
    },
  },
});

// Span the full 0..1 timeline so ScrollTrigger maps progress uniformly.
timeline.to({}, { duration: 1 }, 0);

plates.forEach((plate) => {
  const diag = Number(plate.dataset.diag);
  const start = diag * DIAGONAL_STEP;
  const shutter = plate.querySelector('[data-shutter]');
  const img = plate.querySelector('img');

  timeline.to(shutter, { yPercent: -102, duration: SHUTTER_SPAN }, start);
  timeline.to(img, { scale: 1, duration: SHUTTER_SPAN + 0.08 }, start);
});
