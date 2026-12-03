/**
 * Mirror seam unfold: a single wide photograph is split along its vertical center seam into
 * two mirrored 3D halves. Starting folded symmetrically toward the viewer, both panels hinge
 * outward in unison until the seam shading vanishes and the full landscape sits completely flat.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the unfold lags behind scroll
const FOLD_ANGLE = 76; // initial mirrored dihedral fold angle in degrees (+/-)
const UNFOLD_EASE = 'none'; // linear dihedral progression across scroll
// ---------------------------------------------------------------------------------------------

const leftHalf = document.querySelector('[data-left]');
const rightHalf = document.querySelector('[data-right]');
const shades = [...document.querySelectorAll('[data-shade]')];
const seam = document.querySelector('[data-seam]');
const floor = document.querySelector('[data-floor]');
const angleEl = document.querySelector('[data-angle]');
const phaseEl = document.querySelector('[data-phase]');

// Set the folded starting state before building the scrubbed timeline.
gsap.set(leftHalf, { rotationY: FOLD_ANGLE });
gsap.set(rightHalf, { rotationY: -FOLD_ANGLE });
gsap.set(shades, { opacity: 1 });
gsap.set(seam, { opacity: 0.9 });
gsap.set(floor, { scaleX: 0.36, opacity: 0.6 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: UNFOLD_EASE },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const current = Math.round(FOLD_ANGLE * (1 - self.progress));
      angleEl.textContent = current === 0 ? '00°' : `±${String(current).padStart(2, '0')}°`;
      if (self.progress < 0.15) phaseEl.textContent = 'Folded Prism';
      else if (self.progress < 0.88) phaseEl.textContent = 'Unfolding Seam';
      else phaseEl.textContent = 'Flat Panorama';
    },
  },
});

timeline
  .to(leftHalf, { rotationY: 0 }, 0)
  .to(rightHalf, { rotationY: 0 }, 0)
  .to(shades, { opacity: 0 }, 0)
  .to(seam, { opacity: 0, duration: 0.35, ease: 'power1.out' }, 0.65)
  .to(floor, { scaleX: 1, opacity: 1 }, 0);
