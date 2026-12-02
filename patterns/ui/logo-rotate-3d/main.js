/**
 * Logo rotating in 3D. A coin-style badge is built from two backface-hidden faces and a
 * stack of dark slabs that read as its rim. Nested wrappers keep the motions independent:
 * one spins the badge around Y forever, one wobbles the tilt, one bobs it in space, and a
 * floor shadow scales against the bob.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_SECONDS = 4.8; // seconds for one full revolution
const TILT = 12; // base tilt away from the viewer, degrees
const TILT_WOBBLE = 8; // degrees the tilt swings either side
const WOBBLE_SECONDS = 3.4; // seconds for one tilt swing
const BOB = 14; // px the badge floats up and down
const BOB_SECONDS = 2.6; // seconds for one bob
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  gsap.set('.tilt', { rotationX: TILT });
} else {
  gsap.set('.tilt', { rotationX: TILT });

  gsap.to('.badge', { rotationY: 360, duration: SPIN_SECONDS, ease: 'none', repeat: -1 });
  gsap.to('.tilt', { rotationX: TILT + TILT_WOBBLE, duration: WOBBLE_SECONDS, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  gsap.to('.bob', { y: -BOB, duration: BOB_SECONDS, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  gsap.to('.shadow', { scale: 0.82, opacity: 0.55, duration: BOB_SECONDS, yoyo: true, repeat: -1, ease: 'sine.inOut' });
}
