/**
 * Horizontal chapter rail. Vertical wheel input is translated into horizontal travel through
 * four pinned chapter panels; each panel's artwork and ghost numeral parallax at their own
 * rate while a progress rail tracks the chapter, its ticks and a percentage readout.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520; // page height in viewport heights, which sets the scroll range
const GHOST_PARALLAX = 150; // px the ghost numeral drifts per unit of local travel
const ART_PARALLAX = 90; // px the chapter artwork drifts per unit of local travel
const CHAPTERS = ['Where the map runs out', 'A pass the sea keeps open', 'Four seconds on, two seconds dark', 'Night ferry, no wake'];
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const strip = document.querySelector('[data-strip]');
const panels = [...strip.querySelectorAll('.panel')];
const fill = document.querySelector('[data-fill]');
const chEl = document.querySelector('[data-ch]');
const titleEl = document.querySelector('[data-title]');
const pctEl = document.querySelector('[data-pct]');
const ticks = [...document.querySelectorAll('.tick')];
const hint = document.querySelector('[data-hint]');

let xMax = 0;
const setX = gsap.quickSetter(strip, 'x', 'px');
let current = -1;

const measure = () => {
  xMax = Math.max(0, strip.scrollWidth - window.innerWidth);
};
measure();
window.addEventListener('resize', () => {
  measure();
  ScrollTrigger.refresh();
});

ScrollTrigger.create({
  trigger: track,
  start: 'top top',
  end: 'bottom bottom',
  scrub: true,
  onUpdate(self) {
    const p = self.progress;
    setX(-p * xMax);
    gsap.set(fill, { scaleX: p });
    pctEl.textContent = Math.round(p * 100) + '%';

    panels.forEach((panel, i) => {
      const local = p * (panels.length - 1) - i; // -1 .. 1 around each panel's centred moment
      gsap.set(panel.querySelector('.ghost'), { x: local * GHOST_PARALLAX });
      gsap.set(panel.querySelector('.art'), { x: local * ART_PARALLAX });
    });

    const idx = gsap.utils.clamp(0, CHAPTERS.length - 1, Math.round(p * (CHAPTERS.length - 1)));
    if (idx !== current) {
      current = idx;
      chEl.textContent = String(idx + 1).padStart(2, '0');
      titleEl.textContent = CHAPTERS[idx];
      ticks.forEach((tick, i) => tick.classList.toggle('on', i === idx));
    }

    gsap.set(hint, { autoAlpha: p < 0.02 ? 1 : 0 });
  },
});
