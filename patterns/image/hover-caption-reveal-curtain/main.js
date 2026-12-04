/**
 * Caption curtain: on hover the plate's metadata curtain slides up from the bottom edge
 * while the photograph scales gently behind it, so index, title, medium and edition arrive
 * as one composed record. Leaving the plate runs the move in reverse, faster.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CURTAIN_IN = 1.9; // seconds for the curtain to finish travelling
const CURTAIN_EASE = 'power2.inOut'; // travelling curve of the curtain
const IMAGE_IN = 2.6; // seconds the image scale keeps drifting after the hover starts
const IMAGE_SCALE = 1.08; // how far the photograph scales behind the curtain
const LINES_STAGGER = 0.09; // seconds between the curtain's text lines arriving
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const image = plate.querySelector('img');
const curtain = plate.querySelector('.curtain');
const lines = plate.querySelectorAll('[data-line]');

// The resting state is set before any interaction, never inside a timeline.
gsap.set(curtain, { yPercent: 103 });
gsap.set(lines, { yPercent: 46, autoAlpha: 0 });

const open = () => {
  gsap.to(curtain, { yPercent: 0, duration: CURTAIN_IN, ease: CURTAIN_EASE, overwrite: true });
  gsap.to(image, { scale: IMAGE_SCALE, duration: IMAGE_IN, ease: 'power2.out', overwrite: true });
  gsap.to(lines, {
    yPercent: 0,
    autoAlpha: 1,
    duration: 1.3,
    ease: 'power3.out',
    stagger: LINES_STAGGER,
    delay: 0.3,
    overwrite: true,
  });
};

const close = () => {
  gsap.to(curtain, { yPercent: 103, duration: 0.75, ease: 'power2.in', overwrite: true });
  gsap.to(image, { scale: 1, duration: 1, ease: 'power2.out', overwrite: true });
  gsap.to(lines, { autoAlpha: 0, duration: 0.25, overwrite: true });
};

plate.addEventListener('pointerenter', open);
plate.addEventListener('pointerleave', close);
