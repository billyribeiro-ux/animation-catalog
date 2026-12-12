/**
 * Trapdoor transition. The hatch flips open on a sprung rotateX about its top hinge, the
 * whole page shrinks and falls into the pit, and the trap slams shut with a bounce on the
 * re-lit boards of the next scene, whose page rises out of the dark as it lands.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP = 106; // degrees the hatch swings open on its top hinge
const DROP = 0.16; // fraction of the viewport height the outgoing page falls
const PIT = { x: 54, y: 62 }; // trap centre, as a percentage of the viewport
// ---------------------------------------------------------------------------------------------

const hatch = document.querySelector('[data-hatch]');
const tint = document.querySelector('[data-tint]');
const viewA = document.querySelector('[data-a]');
const viewB = document.querySelector('[data-b]');

function stage() {
  gsap.set(hatch, { rotationX: 0 });
  gsap.set(tint, { opacity: 0 });
  gsap.set(viewA, {
    autoAlpha: 1,
    y: 0,
    scale: 1,
    rotation: 0,
    transformOrigin: `${PIT.x}% ${PIT.y}%`,
  });
  gsap.set(viewB, { autoAlpha: 0, y: window.innerHeight * 0.14, scale: 0.74 });
}
stage();

const tl = gsap.timeline({ paused: true });
tl.to(hatch, { rotationX: FLIP, duration: 0.36, ease: 'power3.in' }, 0.05);
tl.to(
  viewA,
  { y: window.innerHeight * DROP, scale: 0.15, rotation: 8, autoAlpha: 0, duration: 0.5, ease: 'power3.in' },
  0.32
);
tl.fromTo(
  viewB,
  { autoAlpha: 0, y: window.innerHeight * 0.14, scale: 0.74 },
  { autoAlpha: 1, y: 0, scale: 1, duration: 0.4, ease: 'power3.out' },
  0.76
);
tl.to(tint, { opacity: 1, duration: 0.5, ease: 'power1.inOut' }, 0.6);
tl.to(hatch, { rotationX: 0, duration: 0.26, ease: 'power4.in' }, 0.78);
tl.to(hatch, { rotationX: -4, duration: 0.09, ease: 'power1.out' }, 1.04);
tl.to(hatch, { rotationX: 0, duration: 0.12, ease: 'power1.inOut' }, 1.13);

document.querySelector('[data-go]').addEventListener('click', () => {
  if (!tl.isActive()) tl.play(0);
});
document.querySelector('[data-back]').addEventListener('click', () => {
  tl.pause(0);
  stage();
});
