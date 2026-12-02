/**
 * Corner radius animates with scroll: a full-bleed photograph pulls inward from the edges of
 * the viewport while its border-radius expands smoothly from sharp 0px corners through a soft
 * editorial card into a sculpted pill aperture.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the radius transform lags behind scroll
const MAX_RADIUS = 260; // corner radius in pixels at 100% scroll
const END_INSET_X = 24; // horizontal inset in vw at 100% scroll
const END_INSET_Y = 18; // vertical inset in vh at 100% scroll
const IMAGE_ZOOM = 1.14; // counter-scale on the inner image as the frame tightens
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const img = document.querySelector('[data-img]');
const scrim = document.querySelector('[data-scrim]');
const hero = document.querySelector('[data-hero]');
const sides = document.querySelector('[data-sides]');
const radiusOut = document.querySelector('[data-radius]');
const shapeOut = document.querySelector('[data-shape]');

const state = { radius: 0 };

// Explicit initial values before constructing the scrubbed timeline.
gsap.set(frame, { top: '0vh', bottom: '0vh', left: '0vw', right: '0vw', borderRadius: '0px' });
gsap.set(img, { scale: 1 });
gsap.set(scrim, { opacity: 1 });
gsap.set(hero, { autoAlpha: 1, y: 0 });
gsap.set(sides, { opacity: 0, y: 16 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const r = Math.round(state.radius);
      const pct = Math.round(self.progress * 100);
      radiusOut.textContent = `RADIUS · ${String(r).padStart(3, '0')} PX`;
      const label = pct < 20 ? 'RECTANGLE' : pct < 75 ? 'ROUNDED CARD' : 'PILL APERTURE';
      shapeOut.textContent = `${label} · ${String(pct).padStart(3, '0')}%`;
    },
  },
});

timeline
  .to(
    frame,
    {
      top: `${END_INSET_Y}vh`,
      bottom: `${END_INSET_Y}vh`,
      left: `${END_INSET_X}vw`,
      right: `${END_INSET_X}vw`,
      ease: 'power2.out',
    },
    0,
  )
  .to(frame, { borderRadius: `${MAX_RADIUS}px`, ease: 'power1.inOut' }, 0)
  .to(state, { radius: MAX_RADIUS, ease: 'power1.inOut' }, 0)
  .to(img, { scale: IMAGE_ZOOM, ease: 'none' }, 0)
  .to(hero, { autoAlpha: 0, y: -26, duration: 0.32, ease: 'power2.in' }, 0.04)
  .to(scrim, { opacity: 0.12, duration: 0.5 }, 0.08)
  .to(sides, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 0.55);
