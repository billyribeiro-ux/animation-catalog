/**
 * Curtain comparison. A pinned frame holds the same photograph twice: a flat scan below the
 * line, a graded print above it. The scroll scrubs the divider downward, so the grade wipes
 * over the scan like a curtain while a chip riding the line reports the comparison
 * percentage. The region labels hand over as their regions appear.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the divider lags behind the scroll
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const before = document.querySelector('[data-before]');
const line = document.querySelector('[data-line]');
const chip = document.querySelector('[data-chip]');
const labelAfter = document.querySelector('[data-label-after]');
const labelBefore = document.querySelector('[data-label-before]');
const pct = document.querySelector('[data-pct]');
const fill = document.querySelector('[data-fill]');

const apply = (p) => {
  const percent = Math.round(p * 100);
  before.style.clipPath = `inset(${(p * 100).toFixed(2)}% 0% 0% 0%)`;
  line.style.top = `${(p * 100).toFixed(2)}%`;
  chip.textContent = `grade ${String(percent).padStart(3, '0')}%`;
  pct.textContent = String(percent).padStart(3, '0');
  gsap.set(labelAfter, { autoAlpha: p < 0.04 ? 0 : 1 });
  gsap.set(labelBefore, { autoAlpha: p > 0.96 ? 0 : 1 });
};

const grade = { p: 0 };
apply(0);

gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
}).to(grade, { p: 1, ease: 'power1.inOut', onUpdate: () => apply(grade.p) }, 0);
