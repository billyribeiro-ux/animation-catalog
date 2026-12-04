/**
 * Overhead projector. The photograph sits on a transparency stage with a keystone
 * (perspective rotateX/rotateY), a warm lamp halo and a focus that breathes between
 * sharp and soft; a lamp flicker layer in screen mode stutters the brightness, and
 * the lens glows below. All loops are slow sine cycles so the projection never
 * settles — it runs forever, like a machine left on.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const KEYSTONE = { rotateX: 5.2, rotateY: -1.6 }; // resting keystone of the projected plate
const SWAY = { rotateX: 1.3, rotateY: 1.1 }; // how far the keystone wanders either way
const SWAY_SECONDS = 4.6; // seconds for one keystone wander
const BREATH_SECONDS = 3.4; // half of the sharp/soft focus cycle
const BLUR_RANGE = [0.4, 2.2]; // px of blur at sharpest and softest
const FLICKER_GAP = 2.3; // seconds between lamp stutters
// ---------------------------------------------------------------------------------------------

const screen = document.querySelector('[data-screen]');
const photo = document.querySelector('[data-photo]');
const halo = document.querySelector('[data-halo]');
const flicker = document.querySelector('[data-flicker]');
const lens = document.querySelector('[data-lens]');

// Resting keystone first, then let the loops wander around it.
gsap.set(screen, { transformPerspective: 1200, transformOrigin: '50% 40%', ...KEYSTONE });

gsap.to(screen, {
  rotateX: KEYSTONE.rotateX + SWAY.rotateX,
  rotateY: KEYSTONE.rotateY + SWAY.rotateY,
  duration: SWAY_SECONDS,
  ease: 'sine.inOut',
  yoyo: true,
  repeat: -1,
});

gsap.fromTo(
  photo,
  { filter: `blur(${BLUR_RANGE[1]}px) brightness(0.97)` },
  {
    filter: `blur(${BLUR_RANGE[0]}px) brightness(1.05)`,
    duration: BREATH_SECONDS,
    ease: 'sine.inOut',
    yoyo: true,
    repeat: -1,
  },
);

gsap.fromTo(
  halo,
  { opacity: 0.72 },
  { opacity: 1, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1 },
);

gsap.fromTo(
  lens,
  { filter: 'brightness(0.85)' },
  { filter: 'brightness(1.25)', duration: 1.4, ease: 'sine.inOut', yoyo: true, repeat: -1 },
);

// Lamp stutter: two quick bright stabs, then a pause, forever.
const flickerLoop = gsap.timeline({ repeat: -1, repeatDelay: FLICKER_GAP });
flickerLoop
  .to(flicker, { opacity: 0.13, duration: 0.05, ease: 'none' })
  .to(flicker, { opacity: 0, duration: 0.08, ease: 'none' })
  .to(flicker, { opacity: 0.09, duration: 0.05, ease: 'none' }, '+=0.13')
  .to(flicker, { opacity: 0, duration: 0.1, ease: 'none' });
