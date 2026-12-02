/**
 * Card scroll stack depth: cards rise from below into the foreground while earlier cards
 * recede along the Z axis with vertical offset, tilt and dimming to form a 3D depth stack.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the stack lags behind the scroll
const DEPTH_Z = 140; // px each stacked card recedes along the Z axis
const STACK_Y = 34; // px each stacked card rises above the front card
const SCALE_STEP = 0.065; // scale reduction per depth level
const TILT_X = -6; // degrees of backward tilt as a card recedes
// ---------------------------------------------------------------------------------------------

const cards = gsap.utils.toArray('[data-card]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');
const total = cards.length;

cards.forEach((card, index) => {
  gsap.set(card, {
    zIndex: index + 1,
    yPercent: index === 0 ? 0 : 120,
    z: 0,
    scale: 1,
    rotateX: 0,
    opacity: index === 0 ? 1 : 0,
    filter: 'brightness(1)',
  });
});

const timeline = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
      const active = Math.min(total, Math.floor(self.progress * (total - 1) + 0.5) + 1);
      readout.textContent = `${String(active).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    },
  },
});

const step = 1 / (total - 1);

for (let i = 1; i < total; i++) {
  const at = (i - 1) * step;

  timeline.to(
    cards[i],
    {
      yPercent: 0,
      opacity: 1,
      duration: step,
    },
    at
  );

  for (let prev = 0; prev < i; prev++) {
    const depth = i - prev;
    timeline.to(
      cards[prev],
      {
        y: -STACK_Y * depth,
        z: -DEPTH_Z * depth,
        scale: 1 - SCALE_STEP * depth,
        rotateX: TILT_X * Math.min(depth, 2),
        filter: `brightness(${Math.max(0.42, 1 - depth * 0.2)})`,
        duration: step,
      },
      at
    );
  }
}
