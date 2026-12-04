/**
 * Split halves part: a poster is cut into top and bottom sheets that hold one continuous
 * image. On hover the sheets part a few percent in opposite directions, opening a headline
 * strip between them, while each sheet's own crop zooms gently outward.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PART = 15; // percent of the poster the two halves part by
const PART_IN = 1.7; // seconds the parting takes
const PART_EASE = 'power2.inOut'; // curve of the parting move
const SCALE_OUT = 1.06; // how far each half's own image zooms while parting
const STRIP_DELAY = 0.18; // seconds before the strip's text rises in
// ---------------------------------------------------------------------------------------------

const poster = document.querySelector('[data-poster]');
const halves = poster.querySelectorAll('.half');
const images = poster.querySelectorAll('.half img');
const tints = poster.querySelectorAll('.tint');
const stripBits = poster.querySelectorAll('.strip .name, .strip .tag');

// The strip sits behind the sheets and is only exposed by the parting.
gsap.set(stripBits, { yPercent: 30, autoAlpha: 0 });

const open = () => {
  gsap.to(halves[0], { yPercent: -PART, duration: PART_IN, ease: PART_EASE, overwrite: true });
  gsap.to(halves[1], { yPercent: PART, duration: PART_IN, ease: PART_EASE, overwrite: true });
  gsap.to(images[0], { scale: SCALE_OUT, transformOrigin: '50% 0%', duration: PART_IN + 0.4, ease: 'power2.out', overwrite: true });
  gsap.to(images[1], { scale: SCALE_OUT, transformOrigin: '50% 100%', duration: PART_IN + 0.4, ease: 'power2.out', overwrite: true });
  gsap.to(tints, { opacity: 1, duration: 1.2, ease: 'power2.out', overwrite: true });
  gsap.to(stripBits, { yPercent: 0, autoAlpha: 1, duration: 1.1, ease: 'power3.out', stagger: 0.08, delay: STRIP_DELAY, overwrite: true });
};

const close = () => {
  gsap.to(halves, { yPercent: 0, duration: 0.85, ease: 'power3.inOut', overwrite: true });
  gsap.to(images, { scale: 1, duration: 0.9, ease: 'power2.out', overwrite: true });
  gsap.to(tints, { opacity: 0, duration: 0.6, overwrite: true });
  gsap.to(stripBits, { autoAlpha: 0, duration: 0.3, overwrite: true });
};

poster.addEventListener('pointerenter', open);
poster.addEventListener('pointerleave', close);
