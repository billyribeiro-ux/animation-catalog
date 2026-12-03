/**
 * Folded paper crease word: two clipped halves of a bold display headline hinge in 3D along
 * their exact horizontal midline, unfolding smoothly with scroll from a shaded valley crease
 * until the print card lies completely flat toward the viewer.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the paper hinge trails behind the scroll position
const START_FOLD_DEG = 54; // per-half fold angle in degrees at scroll 0 (108° total crease)
const TOP_SHADE_MAX = 0.72; // upper facet crease shadow opacity when fully folded
const BOTTOM_SHADE_MAX = 0.95; // lower facet crease valley shadow opacity when fully folded
// ---------------------------------------------------------------------------------------------

const topHalf = document.querySelector('[data-top]');
const bottomHalf = document.querySelector('[data-bottom]');
const shadeTop = document.querySelector('[data-shade-top]');
const shadeBottom = document.querySelector('[data-shade-bottom]');
const creaseLine = document.querySelector('[data-crease]');
const groundShadow = document.querySelector('[data-shadow]');
const angleEl = document.querySelector('[data-angle]');
const progressEl = document.querySelector('[data-progress]');
const fillEl = document.querySelector('[data-fill]');

// Establish the initial folded valley crease explicitly before constructing the scrubbed timeline.
gsap.set(topHalf, { rotateX: -START_FOLD_DEG });
gsap.set(bottomHalf, { rotateX: START_FOLD_DEG });
gsap.set(shadeTop, { opacity: TOP_SHADE_MAX });
gsap.set(shadeBottom, { opacity: BOTTOM_SHADE_MAX });
gsap.set(creaseLine, { opacity: 1 });
gsap.set(groundShadow, { scaleY: 0.72, opacity: 0.9 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const totalAngle = Math.max(0, START_FOLD_DEG * 2 * (1 - p));
      angleEl.textContent =
        totalAngle < 0.8 ? 'CREASE ANGLE 00.0° · FLAT' : `CREASE ANGLE ${totalAngle.toFixed(1).padStart(5, '0')}°`;
      progressEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
      gsap.set(fillEl, { scaleX: p });
    },
  },
});

timeline
  .to(topHalf, { rotateX: 0 }, 0)
  .to(bottomHalf, { rotateX: 0 }, 0)
  .to(shadeTop, { opacity: 0 }, 0)
  .to(shadeBottom, { opacity: 0 }, 0)
  .to(creaseLine, { opacity: 0, duration: 0.35, ease: 'power1.out' }, 0.65)
  .to(groundShadow, { scaleY: 1, opacity: 0.55 }, 0);
