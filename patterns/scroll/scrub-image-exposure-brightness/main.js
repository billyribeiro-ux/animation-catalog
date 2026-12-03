/**
 * Exposure brightness. A pinned photograph starts two and a half stops under — a
 * dark, crushed grade behind a heavy vignette — and a scrubbed ScrollTrigger brings
 * the CSS filter up to a correct exposure while the vignette lifts. An EV readout,
 * a development meter and three darkroom captions follow the same progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const EV_START = -2.6; // stops under at the top of the chapter
const EV_END = 0; // stops under at the end; 0 is a correct exposure
const GRADE_SPAN = 0.85; // share of the scroll the grade takes; the rest is dwell
const SCRUB = 0.9; // seconds the grade lags behind the scroll
const DIM = 'brightness(0.2) contrast(1.25) saturate(0.55)';
const LIT = 'brightness(1) contrast(1) saturate(1)';
// ---------------------------------------------------------------------------------------------

const img = document.querySelector('[data-img]');
const vignette = document.querySelector('[data-vignette]');
const captions = [
  document.querySelector('[data-c1]'),
  document.querySelector('[data-c2]'),
  document.querySelector('[data-c3]'),
];
const ev = document.querySelector('[data-ev]');
const fill = document.querySelector('[data-fill]');

// Starting states live outside the scrubbed timeline so scroll 0 always shows them.
gsap.set(img, { filter: DIM });
gsap.set(vignette, { opacity: 0.85 });

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const grade = Math.min(1, self.progress / GRADE_SPAN);
      const stops = EV_START + (EV_END - EV_START) * grade;
      ev.textContent = `${stops > 0 ? '+' : ''}${stops.toFixed(1)} EV`;
    },
  },
});

timeline
  .to(img, { filter: LIT, duration: GRADE_SPAN }, 0)
  .to(vignette, { opacity: 0.25, duration: GRADE_SPAN }, 0)
  .to(fill, { scaleX: 1, duration: 1 }, 0)
  .to(captions[0], { autoAlpha: 0, y: -12, duration: 0.1, ease: 'power2.in' }, 0.3)
  .to(captions[1], { autoAlpha: 1, y: 0, duration: 0.12, ease: 'power2.out' }, 0.4)
  .to(captions[1], { autoAlpha: 0, y: -12, duration: 0.1, ease: 'power2.in' }, 0.58)
  .to(captions[2], { autoAlpha: 1, y: 0, duration: 0.12, ease: 'power2.out' }, 0.68);
