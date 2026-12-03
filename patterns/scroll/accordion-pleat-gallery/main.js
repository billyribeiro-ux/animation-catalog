/**
 * Accordion Pleat Gallery.
 * Four tall gallery plates hinge in alternating directions like an accordion pleat,
 * unfolding smoothly to a flat exhibition wall as vertical scroll advances.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_ANGLE = 56; // starting fold angle in degrees
const SCRUB = 0.75; // seconds the fold lags behind scroll
const SHADE_MAX = 0.42; // shadow opacity on inward-facing pleats
// ---------------------------------------------------------------------------------------------

const plates = gsap.utils.toArray('[data-plate]');
const shades = gsap.utils.toArray('[data-shade]');
const angleEl = document.querySelector('[data-angle]');

const state = { progress: 0 };

function render(p) {
  const angle = MAX_ANGLE * (1 - p);
  const rad = (angle * Math.PI) / 180;
  const scaleX = Math.cos(rad);
  const shadeOpacity = (1 - p) * SHADE_MAX;

  plates.forEach((plate, idx) => {
    const dir = idx % 2 === 0 ? 1 : -1;
    const origin = idx % 2 === 0 ? '100% 50%' : '0% 50%';
    gsap.set(plate, {
      transformOrigin: origin,
      rotateY: dir * angle,
      scaleX: 0.88 + 0.12 * scaleX,
    });
    gsap.set(shades[idx], { opacity: idx % 2 === 1 ? shadeOpacity : shadeOpacity * 0.35 });
  });

  angleEl.textContent = `HINGE ${Math.round(angle)}°`;
}

render(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => render(state.progress),
});
