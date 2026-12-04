/**
 * Typography wrapped around a 90-degree architectural corner. Two wings share one fold
 * edge: the street face sits flat, the return face swings back on rotateY(90deg) around its
 * left edge. Scroll scrubs the yaw of the whole slab, so the reader travels from the street
 * face, around the corner, to the return face while the type stays attached to the fold.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_ANGLE = 16; // degrees of yaw at scroll 0 (street face nearly flat)
const END_ANGLE = -64; // degrees of yaw at scroll 100 (return face nearly flat)
const SCRUB = 1.1; // seconds the fold lags behind the scroll
// ---------------------------------------------------------------------------------------------

const slab = document.querySelector('[data-slab]');
const angleReadout = document.querySelector('[data-angle]');
const fill = document.querySelector('[data-fill]');
const captions = {
  a: document.querySelector('[data-caption="a"]'),
  b: document.querySelector('[data-caption="b"]'),
  c: document.querySelector('[data-caption="c"]'),
};

// Starting states live outside the scrubbed timeline so scroll 0 always shows them.
gsap.set(slab, { rotationY: START_ANGLE });
gsap.set(captions.a, { autoAlpha: 1, yPercent: 0 });
gsap.set([captions.b, captions.c], { autoAlpha: 0, yPercent: 14 });

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const angle = START_ANGLE + (END_ANGLE - START_ANGLE) * self.progress;
      angleReadout.textContent = `${angle >= 0 ? '+' : ''}${angle.toFixed(1)}°`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

// The fold itself: one un-eased yaw across the whole scroll range.
timeline.to(slab, { rotationY: END_ANGLE, ease: 'none', duration: 1 }, 0);

// Captions hand over as the corner passes: street face, the bend, the return face.
timeline.to(captions.a, { autoAlpha: 0, yPercent: -14, duration: 0.1, ease: 'power2.in' }, 0.22);
timeline.fromTo(
  captions.b,
  { autoAlpha: 0, yPercent: 14 },
  { autoAlpha: 1, yPercent: 0, duration: 0.1, ease: 'power2.out', immediateRender: false },
  0.34
);
timeline.to(captions.b, { autoAlpha: 0, yPercent: -14, duration: 0.1, ease: 'power2.in' }, 0.56);
timeline.fromTo(
  captions.c,
  { autoAlpha: 0, yPercent: 14 },
  { autoAlpha: 1, yPercent: 0, duration: 0.1, ease: 'power2.out', immediateRender: false },
  0.68
);
