/**
 * Book page turn: a double-sided diptych leaf hinged at the center spine turns 180 degrees
 * in 3D space as you scroll, with dynamic grazing shade on the turning leaf and a sweeping
 * cast shadow clearing off the newly revealed right plate underneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the page turn lags behind scroll
const TURN_EASE = 'power1.inOut'; // smooth acceleration over the spine
const MAX_LEAF_SHADE = 0.55; // peak directional darkening near 90 degrees
// ---------------------------------------------------------------------------------------------

const leaf = document.querySelector('[data-leaf]');
const frontShade = document.querySelector('[data-front-shade]');
const backShade = document.querySelector('[data-back-shade]');
const castShadow = document.querySelector('[data-cast-shadow]');
const angleEl = document.querySelector('[data-angle]');
const spreadEl = document.querySelector('[data-spread]');

gsap.set(leaf, { rotationY: 0 });
gsap.set(frontShade, { opacity: 0 });
gsap.set(backShade, { opacity: MAX_LEAF_SHADE });
gsap.set(castShadow, { opacity: 0.78 });

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const deg = Math.round(self.progress * 180);
      angleEl.textContent = `${String(deg).padStart(3, '0')}°`;
      spreadEl.textContent = self.progress < 0.5 ? '04 — 05' : '06 — 07';
    },
  },
});

timeline
  .to(leaf, { rotationY: -180, ease: TURN_EASE, duration: 1 }, 0)
  .to(frontShade, { opacity: MAX_LEAF_SHADE, ease: 'power1.in', duration: 0.5 }, 0)
  .to(backShade, { opacity: 0, ease: 'power1.out', duration: 0.5 }, 0.5)
  .to(castShadow, { opacity: 0, ease: 'power2.out', duration: 0.72 }, 0.18);
