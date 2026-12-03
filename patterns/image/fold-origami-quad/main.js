/**
 * Origami quad unfold: four triangular flaps hinged to the top, right, bottom and left
 * edges of an image frame fold outward in 3D space with a slight stagger, revealing their
 * contrasting vermilion undersides and the photograph nested inside.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the fold lags behind scroll
const MAX_FOLD_DEG = 166; // outward opening angle of each triangular flap
const PAIR_STAGGER = 0.24; // normalized delay of horizontal flaps after vertical flaps
const INITIAL_ART_SCALE = 1.09; // subtle zoom on the hidden plate as the flaps open
// ---------------------------------------------------------------------------------------------

const topFlap = document.querySelector('[data-flap="top"]');
const rightFlap = document.querySelector('[data-flap="right"]');
const bottomFlap = document.querySelector('[data-flap="bottom"]');
const leftFlap = document.querySelector('[data-flap="left"]');
const seal = document.querySelector('[data-seal]');
const crease = document.querySelector('[data-crease]');
const shade = document.querySelector('[data-shade]');
const art = document.querySelector('[data-art]');
const angleEl = document.querySelector('[data-angle]');
const phaseEl = document.querySelector('[data-phase]');

gsap.set([topFlap, bottomFlap], { rotationX: 0, opacity: 1 });
gsap.set([leftFlap, rightFlap], { rotationY: 0, opacity: 1 });
gsap.set(seal, { scale: 1, opacity: 1 });
gsap.set(crease, { opacity: 1 });
gsap.set(shade, { opacity: 1 });
gsap.set(art, { scale: INITIAL_ART_SCALE });

const timeline = gsap.timeline({
  defaults: { ease: 'power1.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const deg = Math.round(self.progress * MAX_FOLD_DEG);
      angleEl.textContent = `${String(deg).padStart(3, '0')}°`;
      if (self.progress < 0.14) phaseEl.textContent = 'Sealed Folio';
      else if (self.progress < 0.84) phaseEl.textContent = 'Unfolding Facets';
      else phaseEl.textContent = 'Plate Revealed';
    },
  },
});

const foldSpan = 0.64;

timeline
  .to(seal, { scale: 0.4, opacity: 0, duration: 0.12, ease: 'power2.in' }, 0)
  .to(crease, { opacity: 0, duration: 0.06 }, 0)
  .to(topFlap, { rotationX: MAX_FOLD_DEG, duration: foldSpan, ease: 'none' }, 0.02)
  .to(bottomFlap, { rotationX: -MAX_FOLD_DEG, duration: foldSpan, ease: 'none' }, 0.02)
  .to(leftFlap, { rotationY: -MAX_FOLD_DEG, duration: foldSpan, ease: 'none' }, 0.02 + PAIR_STAGGER)
  .to(rightFlap, { rotationY: MAX_FOLD_DEG, duration: foldSpan, ease: 'none' }, 0.02 + PAIR_STAGGER)
  .to([topFlap, bottomFlap], { opacity: 0, duration: 0.14, ease: 'power1.out' }, 0.78)
  .to([leftFlap, rightFlap], { opacity: 0, duration: 0.14, ease: 'power1.out' }, 0.86)
  .to(shade, { opacity: 0, duration: 0.72, ease: 'power2.out' }, 0.12)
  .to(art, { scale: 1, duration: 0.9, ease: 'power2.out' }, 0.08);
