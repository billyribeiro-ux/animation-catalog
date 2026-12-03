/**
 * Framed editorial plate flips 180 degrees in 3D perspective on scroll
 * to alternate between two contrasting compositions.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the 3D flip lags behind scroll
const LIFT_SCALE = 0.94; // subtle scale dip mid-flip for spatial weight
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const sideEl = document.querySelector('[data-side]');

gsap.set(card, { rotateY: 0, scale: 1 });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const deg = Math.round(self.progress * 180);
      sideEl.textContent = `${deg < 90 ? 'RECTO' : 'VERSO'} · ${String(deg).padStart(3, '0')}°`;
    },
  },
});

timeline
  .to(card, { rotateY: 180, duration: 1, ease: 'power1.inOut' }, 0)
  .to(card, { scale: LIFT_SCALE, duration: 0.5, ease: 'sine.inOut' }, 0)
  .to(card, { scale: 1, duration: 0.5, ease: 'sine.inOut' }, 0.5);
