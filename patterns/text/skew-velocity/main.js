/**
 * Skew with scroll velocity. ScrollTrigger reports the window's scroll velocity; the display
 * lines lean on the skewY axis in proportion to that speed, clamped to a maximum angle, and
 * the lean decays back to rest on a soft power curve so the type settles like an object with
 * mass instead of snapping home.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SKEW = 13; // degrees of lean at full speed
const SENSITIVITY = 280; // px/s of scroll speed per degree of lean
const DECAY = 1.6; // seconds for the lean to fall back to rest
// ---------------------------------------------------------------------------------------------

const lines = gsap.utils.toArray('[data-skew]');
const meterValue = document.querySelector('[data-meter-value]');
const clampSkew = gsap.utils.clamp(-MAX_SKEW, MAX_SKEW);
const setSkew = gsap.quickSetter(lines, 'skewY', 'deg');
const proxy = { skew: 0 };

ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate(self) {
    const velocity = self.getVelocity();
    if (meterValue) meterValue.textContent = String(Math.min(9999, Math.abs(Math.round(velocity))));
    const skew = clampSkew(velocity / -SENSITIVITY);
    // Only take a stronger lean than the one already decaying, so repeated spikes stack
    // instead of fighting each other.
    if (Math.abs(skew) > Math.abs(proxy.skew)) {
      proxy.skew = skew;
      gsap.to(proxy, {
        skew: 0,
        duration: DECAY,
        ease: 'power3.out',
        overwrite: true,
        onUpdate: () => setSkew(proxy.skew),
      });
    }
  },
});
