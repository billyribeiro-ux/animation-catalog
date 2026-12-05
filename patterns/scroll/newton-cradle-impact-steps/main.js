/**
 * Newton's cradle. A scrubbed timeline spans the whole facts column; every fifth of it
 * is one collision: an end sphere lifts, snaps into the row at impact, and the far end
 * sphere swings out with the momentum while a red ripple passes through the still
 * middle balls. Each collision hands the highlight to the next chapter fact.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHASES = 5; // collisions, one per chapter
const LIFT = 42; // degrees the driving sphere lifts
const OUT = 44; // degrees the struck sphere swings out
const RIPPLE_DELAY = 0.009; // seconds between ripple rings on the middle balls
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const arms = [...document.querySelectorAll('[data-arm]')];
const rings = [...document.querySelectorAll('[data-ring]')];
const cards = [...document.querySelectorAll('[data-card]')];
const collOut = document.querySelector('[data-collisions]');

const LEFT = 0;
const RIGHT = arms.length - 1;
const dirOf = (i) => (i === LEFT ? -1 : 1);

gsap.set(arms, { rotation: 0 });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-facts]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.5,
    onUpdate(self) {
      const p = self.progress;
      const idx = Math.min(PHASES - 1, Math.max(0, Math.floor(p * PHASES)));
      cards.forEach((card, i) => card.classList.toggle('is-active', i === idx));
      const hits = [];
      for (let k = 0; k < PHASES; k++) if (p >= k * 0.2 + 0.07) hits.push(k);
      collOut.textContent = `COLLISIONS ${String(hits.length).padStart(2, '0')} / 0${PHASES}`;
    },
  },
});

for (let k = 0; k < PHASES; k++) {
  const t = k / PHASES;
  const driver = k % 2 === 0 ? LEFT : RIGHT;
  const responder = k % 2 === 0 ? RIGHT : LEFT;
  timeline
    .to(arms[driver], { rotation: LIFT * dirOf(driver), duration: 0.06, ease: 'power2.in' }, t)
    .to(arms[driver], { rotation: 0, duration: 0.012, ease: 'power1.in' }, t + 0.06)
    .to(arms[responder], { rotation: OUT * dirOf(responder), duration: 0.04, ease: 'power2.out' }, t + 0.07)
    .to(arms[responder], { rotation: 0, duration: 0.012, ease: 'power1.in' }, t + 0.15);
  // the impulse wave flickers through the still middle spheres
  rings.forEach((ring, m) => {
    timeline.fromTo(
      ring,
      { opacity: 0.85, scale: 0.4 },
      { opacity: 0, scale: 1.7, duration: 0.045, ease: 'power1.out', immediateRender: false },
      t + 0.062 + m * RIPPLE_DELAY
    );
  });
}
