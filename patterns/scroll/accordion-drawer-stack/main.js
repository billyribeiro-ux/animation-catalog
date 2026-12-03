/**
 * Accordion drawer stack. Four full-width dark specification drawers sit stacked inside a
 * pinned frame. Drawer 01 begins open at scroll 0, and one scrubbed timeline sequentially
 * slides open drawers 02, 03 and 04 in distinct scroll bands while revealing each drawer's
 * technical telemetry and illuminating its status indicator.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the drawer motion lags behind the scroll
const OPEN_HEIGHT = 82; // expanded pixel height of each drawer body
const STEP_DURATION = 0.28; // timeline duration for one drawer to slide open
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const drawers = [...document.querySelectorAll('[data-drawer]')];
const bodies = drawers.map((d) => d.querySelector('[data-body]'));
const inners = drawers.map((d) => d.querySelector('[data-inner]'));
const countEl = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');

// First drawer starts open so scroll 0 already shows rich technical specifications.
gsap.set(bodies[0], { height: OPEN_HEIGHT });
gsap.set(inners[0], { autoAlpha: 1, y: 0 });
bodies.slice(1).forEach((body, i) => {
  gsap.set(body, { height: 0 });
  gsap.set(inners[i + 1], { autoAlpha: 0, y: 12 });
});

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const openCount = 1 + Math.min(3, Math.floor(self.progress * 3.45));
      countEl.textContent = `${openCount} / ${drawers.length}`;
      gsap.set(fill, { scaleX: self.progress });
      drawers.forEach((drawer, i) => {
        const threshold = i === 0 ? -1 : (i - 1) / 3 + 0.08;
        drawer.classList.toggle('is-open', self.progress >= threshold);
      });
    },
  },
});

// Drawers 02, 03 and 04 slide open one after another across [0, 1].
for (let i = 1; i < drawers.length; i++) {
  const start = ((i - 1) / (drawers.length - 1)) * (1 - STEP_DURATION);
  timeline
    .to(bodies[i], { height: OPEN_HEIGHT, duration: STEP_DURATION, ease: 'power2.out' }, start)
    .to(inners[i], { autoAlpha: 1, y: 0, duration: STEP_DURATION * 0.85, ease: 'power2.out' }, start + STEP_DURATION * 0.15);
}
