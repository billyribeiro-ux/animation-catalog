/**
 * Fold-out brochure panels driven by scroll.
 *
 * Left and right wing panels are double-sided 3D planes hinged to the vertical edges of the
 * center panel. Scrubbing scroll rotates the left cover outward first, then spreads both wings
 * open through a standing tri-fold angle into a flat three-column editorial spread while crease
 * shadows soften along the hinges.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the brochure hinges lag behind scroll
const LEFT_CLOSED = 166; // starting fold angle of the front cover panel (degrees)
const RIGHT_CLOSED = -179; // starting fold angle of the tucked inner flap (degrees)
const MID_ANGLE = 52; // standing tri-fold angle at mid-scroll (degrees)
const OPEN_ANGLE = 2; // slight residual paper bow when fully unfolded (degrees)
const BASE_TILT_X = 4; // subtle perspective pitch while folded
const BASE_TILT_Y = -16; // initial 3/4 turn so the folded stack shows depth
// ---------------------------------------------------------------------------------------------

const brochure = document.querySelector('[data-brochure]');
const leftPanel = document.querySelector('[data-panel="left"]');
const rightPanel = document.querySelector('[data-panel="right"]');
const leftShade = document.querySelector('[data-shade="left"]');
const rightShade = document.querySelector('[data-shade="right"]');
const centerShade = document.querySelector('[data-shade="center"]');
const shadow = document.querySelector('[data-shadow]');
const fill = document.querySelector('[data-fill]');
const angleOut = document.querySelector('[data-angle]');
const stateOut = document.querySelector('[data-state]');

// Set initial folded state outside the scrubbed timeline so scroll 0 renders cleanly.
gsap.set(brochure, { rotateX: BASE_TILT_X, rotateY: BASE_TILT_Y, scale: 0.94, z: -20 });
gsap.set(leftPanel, { rotateY: LEFT_CLOSED, z: 10 });
gsap.set(rightPanel, { rotateY: RIGHT_CLOSED, z: 1 });
gsap.set([leftShade, rightShade], { opacity: 0.85 });
gsap.set(centerShade, { opacity: 0.9 });
gsap.set(shadow, { scaleX: 0.36, opacity: 0.7 });

const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      gsap.set(fill, { scaleX: p });
      const currentDeg = Math.round(LEFT_CLOSED + (OPEN_ANGLE - LEFT_CLOSED) * p);
      angleOut.textContent = `${String(currentDeg).padStart(2, '0')}°`;
      stateOut.textContent = p < 0.25 ? 'Folded Cover' : p < 0.8 ? 'Tri-Fold Open' : 'Full Spread';
    },
  },
});

// Phase 1 (0 -> 0.5): Hinge both wings out to a dramatic standing 3D tri-fold.
tl.to(leftPanel, { rotateY: MID_ANGLE, z: 0, duration: 0.5, ease: 'power1.inOut' }, 0)
  .to(rightPanel, { rotateY: -MID_ANGLE, z: 0, duration: 0.5, ease: 'power1.inOut' }, 0.05)
  .to(brochure, { rotateX: 3, rotateY: -3, scale: 0.96, z: 0, duration: 0.5 }, 0)
  .to([leftShade, rightShade], { opacity: 0.62, duration: 0.5 }, 0)
  .to(centerShade, { opacity: 0.55, duration: 0.5 }, 0)
  .to(shadow, { scaleX: 0.82, opacity: 0.85, duration: 0.5 }, 0);

// Phase 2 (0.5 -> 1): Flatten into a panoramic 3-column spread and clear crease shadows.
tl.to(leftPanel, { rotateY: OPEN_ANGLE, duration: 0.5, ease: 'power1.out' }, 0.5)
  .to(rightPanel, { rotateY: -OPEN_ANGLE, duration: 0.5, ease: 'power1.out' }, 0.5)
  .to(brochure, { rotateX: 0, rotateY: 0, scale: 1, z: 16, duration: 0.5 }, 0.5)
  .to([leftShade, rightShade], { opacity: 0.14, duration: 0.5 }, 0.5)
  .to(centerShade, { opacity: 0.12, duration: 0.5 }, 0.5)
  .to(shadow, { scaleX: 1, opacity: 0.6, duration: 0.5 }, 0.5);
