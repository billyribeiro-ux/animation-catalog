/**
 * Perforated postage stamp. Four radial-gradient mask strips punch the classic toothy
 * edge into the paper, so the silhouette — and the drop shadow drawn from it — is
 * genuinely perforated. Hovering lifts the stamp off the envelope: it rises, then drifts
 * on a slow bob while tilting toward the pointer, and the crisp shadow deepens.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT = -16; // px the stamp rises on hover
const BOB = 4; // px of the slow hover bob around the lifted height
const BANK = -2.4; // resting bank angle while hovered, degrees
const TILT_MAX = 10; // degrees of pointer tilt at the stamp's edges
const TILT_EASE = 0.7; // seconds the tilt takes to catch up
const HOVER_DURATION = 1.4; // seconds for the lift itself
const SHADOW_REST = 'drop-shadow(0 1px 2px rgba(46, 32, 12, 0.3)) drop-shadow(0 10px 18px rgba(46, 32, 12, 0.26))';
const SHADOW_HOVER = 'drop-shadow(0 2px 3px rgba(46, 32, 12, 0.3)) drop-shadow(0 26px 36px rgba(46, 32, 12, 0.32))';
// ---------------------------------------------------------------------------------------------

const stamp = document.querySelector('[data-stamp]');

const tiltX = gsap.quickTo(stamp, 'rotationX', { duration: TILT_EASE, ease: 'power2.out', transformPerspective: 900 });
const tiltY = gsap.quickTo(stamp, 'rotationY', { duration: TILT_EASE, ease: 'power2.out', transformPerspective: 900 });
const bank = gsap.quickTo(stamp, 'rotation', { duration: TILT_EASE, ease: 'power2.out' });

function aim(event) {
  const rect = stamp.getBoundingClientRect();
  const nx = (event.clientX - rect.left) / rect.width - 0.5;
  const ny = (event.clientY - rect.top) / rect.height - 0.5;
  tiltY(nx * TILT_MAX * 2);
  tiltX(-ny * TILT_MAX * 2);
  bank(BANK + nx * -2.2);
}

let hoverTl = null;

stamp.addEventListener('pointerenter', (event) => {
  hoverTl = gsap
    .timeline()
    .to(stamp, { y: LIFT, scale: 1.05, filter: SHADOW_HOVER, duration: HOVER_DURATION, ease: 'power3.out' })
    .to(stamp, { y: LIFT + BOB, duration: 1.15, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  aim(event);
});

stamp.addEventListener('pointermove', aim);

stamp.addEventListener('pointerleave', () => {
  if (hoverTl) hoverTl.kill();
  gsap.to(stamp, {
    y: 0,
    scale: 1,
    rotation: 0,
    rotationX: 0,
    rotationY: 0,
    filter: SHADOW_REST,
    duration: 0.9,
    ease: 'power2.inOut',
    overwrite: 'auto',
  });
});
