/**
 * Velocity skew. ScrollTrigger reports the scroll velocity on every update; the row leans in
 * proportion to it (skewY) and stretches slightly along its height. A tween always pulls the
 * lean back to zero, and each new, faster sample re-peaks it, so the row holds its lean while the
 * scroll is fast and springs upright as soon as it slows or stops.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SKEW = 10; // degrees of lean at full scroll velocity
const SKEW_PER = 300; // scroll velocity in px/s that produces one degree of lean
const STRETCH = 0.1; // share of its height the row gains at full lean
const SETTLE = 1.8; // seconds the row takes to spring back upright once scrolling stops
// ---------------------------------------------------------------------------------------------

const row = document.querySelector('[data-row]');
const leanReadout = document.querySelector('[data-lean]');
const gauge = document.querySelector('[data-gauge]');
const clamp = gsap.utils.clamp(-MAX_SKEW, MAX_SKEW);
const setSkew = gsap.quickSetter(row, 'skewY', 'deg');
const setStretch = gsap.quickSetter(row, 'scaleY');
const setGauge = gsap.quickSetter(gauge, 'scaleX');

const lean = { skew: 0 };
const apply = () => {
  setSkew(lean.skew);
  setStretch(1 + (Math.abs(lean.skew) / MAX_SKEW) * STRETCH);
  setGauge(Math.abs(lean.skew) / MAX_SKEW);
  leanReadout.textContent = `${Math.abs(lean.skew).toFixed(1)}°`;
};

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  let settle = null;
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate(self) {
      const skew = clamp(self.getVelocity() / -SKEW_PER);
      // Lean further, or flip side, only when the scroll asks for it; a slower sample lets the
      // current lean keep relaxing so the row eases upright instead of snapping.
      if (Math.abs(skew) < Math.abs(lean.skew) && Math.sign(skew) === Math.sign(lean.skew)) return;
      lean.skew = skew;
      settle?.kill();
      settle = gsap.to(lean, { skew: 0, duration: SETTLE, ease: 'power2.out', onUpdate: apply });
      apply();
    },
  });
}
