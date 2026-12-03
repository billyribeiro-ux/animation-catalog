/**
 * Velocity skew. A scroll listener converts the window's instantaneous scroll velocity into a
 * clamped skewY on every chapter's content wrapper: the faster the page moves, the further the
 * chapters lean, and an eased tween returns them upright when the scrolling stops. No scrub,
 * no timeline — the tilt exists only while there is velocity to read.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SKEW = 7;       // degrees of lean at or above the reference velocity
const VELOCITY_DIV = 260; // px/s of scroll that maps to the full lean
const SETTLE = 1.5;       // seconds to settle upright after a burst
// ---------------------------------------------------------------------------------------------

const setter = gsap.quickSetter('[data-tilt]', 'skewY', 'deg');
const meter = document.querySelector('[data-meter]');
const clampSkew = gsap.utils.clamp(-MAX_SKEW, MAX_SKEW);
const proxy = { skew: 0 };

let lastY = window.scrollY;
let lastT = performance.now();

window.addEventListener(
  'scroll',
  () => {
    const now = performance.now();
    const velocity = ((window.scrollY - lastY) / Math.max(now - lastT, 1)) * 1000;
    lastY = window.scrollY;
    lastT = now;
    const skew = clampSkew(velocity / VELOCITY_DIV);
    if (Math.abs(skew) > Math.abs(proxy.skew)) {
      proxy.skew = skew;
      gsap.to(proxy, {
        skew: 0,
        duration: SETTLE,
        ease: 'power2.out',
        overwrite: true,
        onUpdate() {
          setter(proxy.skew);
          const lean = proxy.skew;
          meter.textContent = `LEAN ${lean >= 0 ? '+' : '-'}${Math.abs(lean).toFixed(1)}°`;
        },
      });
    }
  },
  { passive: true }
);
