/**
 * Pinned step timeline: a sticky stage holds a vertical rail. Scroll draws the rail and
 * lights each milestone in turn — dot, halo, connector stub and card brighten together —
 * while a readout counts the active step. The rail's fill is linear, so it reaches each
 * dot exactly when that milestone activates.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the rail lags behind the scroll
const ACTIVATE = 0.06; // share of the track each milestone takes to light up
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const steps = [...document.querySelectorAll('[data-step]')];
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');
const percent = document.querySelector('[data-percent]');

const dotStyle = { scale: 1, backgroundColor: '#6ea8ff', borderColor: 'rgba(110, 168, 255, 0.9)' };

steps.forEach((step) => {
  gsap.set(step.querySelector('[data-dot]'), { scale: 0.4 });
  gsap.set(step.querySelector('[data-stub]'), { scaleX: 0 });
  gsap.set(step.querySelector('.card'), { opacity: 0.22, y: 12 });
});
gsap.set(steps[0].querySelector('[data-dot]'), dotStyle);
gsap.set(steps[0].querySelector('[data-halo]'), { borderColor: 'rgba(110, 168, 255, 0.35)' });
gsap.set(steps[0].querySelector('[data-stub]'), { scaleX: 1 });
gsap.set(steps[0].querySelector('.card'), { opacity: 1, y: 0 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const active = Math.round(self.progress * (steps.length - 1));
      readout.textContent = `0${active + 1} / 0${steps.length}`;
      percent.textContent = `${Math.round(self.progress * 100)}% drawn`;
    },
  },
});

timeline.to(fill, { scaleY: 1, duration: 1 }, 0);

steps.forEach((step, index) => {
  if (index === 0) return;
  const at = index / (steps.length - 1);
  timeline.to(step.querySelector('[data-dot]'), { ...dotStyle, duration: ACTIVATE }, at - ACTIVATE);
  timeline.to(step.querySelector('[data-halo]'), { borderColor: 'rgba(110, 168, 255, 0.35)', duration: ACTIVATE }, at - ACTIVATE);
  timeline.to(step.querySelector('[data-stub]'), { scaleX: 1, duration: ACTIVATE }, at - ACTIVATE);
  timeline.to(step.querySelector('.card'), { opacity: 1, y: 0, duration: ACTIVATE, ease: 'power2.out' }, at - ACTIVATE);
});
