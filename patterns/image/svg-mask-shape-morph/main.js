/**
 * SVG Mask Shape Morph.
 * A single scrubbed ScrollTrigger timeline morphs both an SVG <mask> path and its matching
 * accent wireframe through three distinct sculptural apertures using GSAP MorphSVGPlugin.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(ScrollTrigger, MorphSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the morph lags behind the scroll
const SHAPE_STAR =
  'M 360 36 L 414 166 L 558 104 L 496 232 L 664 280 L 496 328 L 558 456 L 414 394 L 360 524 L 306 394 L 162 456 L 224 328 L 56 280 L 224 232 L 162 104 L 306 166 Z';
const SHAPE_ARCH =
  'M 122 106 C 218 32 496 42 606 122 C 676 174 676 332 602 426 C 524 524 268 518 144 452 C 56 404 38 172 122 106 Z';
const IMAGE_ZOOM = 1.12; // subtle internal scale drift while the mask morphs
// ---------------------------------------------------------------------------------------------

const maskShape = document.querySelector('#mask-shape');
const maskOutline = document.querySelector('#mask-outline');
const photo = document.querySelector('#masked-photo');
const notes = [...document.querySelectorAll('[data-note]')];
const pills = [...document.querySelectorAll('[data-pill]')];

// Set initial states outside the scrubbed timeline so scroll 0 renders immediately visible.
gsap.set(notes, { autoAlpha: 0, y: 14 });
gsap.set(notes[0], { autoAlpha: 1, y: 0 });
gsap.set(photo, { transformOrigin: '50% 50%', scale: 1 });

function setActivePill(progress) {
  const idx = progress < 0.32 ? 0 : progress < 0.72 ? 1 : 2;
  pills.forEach((pill, i) => pill.classList.toggle('is-active', i === idx));
}

const timeline = gsap.timeline({
  defaults: { ease: 'power1.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      setActivePill(self.progress);
    },
  },
});

// First half (0 -> 0.5): Bloom -> Eight-point Starburst
timeline
  .to([maskShape, maskOutline], { morphSVG: { shape: SHAPE_STAR, shapeIndex: 'auto' }, duration: 0.5 }, 0)
  .to(photo, { scale: IMAGE_ZOOM, duration: 0.5, ease: 'none' }, 0)
  .to(notes[0], { autoAlpha: 0, y: -12, duration: 0.14 }, 0.22)
  .fromTo(notes[1], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.14, immediateRender: false }, 0.34);

// Second half (0.5 -> 1.0): Starburst -> Sweeping Arch
timeline
  .to([maskShape, maskOutline], { morphSVG: { shape: SHAPE_ARCH, shapeIndex: 'auto' }, duration: 0.5 }, 0.5)
  .to(photo, { scale: 1.03, duration: 0.5, ease: 'none' }, 0.5)
  .to(notes[1], { autoAlpha: 0, y: -12, duration: 0.14 }, 0.68)
  .fromTo(notes[2], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.14, immediateRender: false }, 0.8);
