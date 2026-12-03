/**
 * Full-viewport 3D perspective card flip. The active viewport shrinks into a rounded
 * framed card in 3D space, executes a 180-degree Y-axis rotation with a gentle pitch tilt,
 * and expands back to full-bleed on the reverse face.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CARD_SCALE = 0.78; // scale factor while framed in 3D space
const CARD_RADIUS = 24; // px corner radius when pulled back as a card
const DEPTH_Z = -180; // px Z retreat during the flip
const TILT_X = 6; // degrees of pitch lift at the midpoint of the flip
const SHRINK_DURATION = 0.45; // seconds to pull back from full-bleed into a framed card
const FLIP_DURATION = 1.3; // seconds for the 180° 3D rotation
const EXPAND_DURATION = 0.48; // seconds to return to full-bleed
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const faces = [...document.querySelectorAll('[data-face]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

let flipped = false;
let busy = false;

function flipCard() {
  if (busy) return;
  busy = true;

  const targetY = flipped ? 360 : 180;
  const nextLabel = flipped ? 'Flip to Side B' : 'Flip to Side A';
  const flipStart = SHRINK_DURATION * 0.78;
  const expandStart = flipStart + FLIP_DURATION * 0.85;

  const tl = gsap.timeline({
    onComplete() {
      flipped = !flipped;
      if (!flipped) gsap.set(card, { rotateY: 0 });
      label.textContent = nextLabel;
      busy = false;
    },
  });

  tl.to(card, { scale: CARD_SCALE, z: DEPTH_Z, duration: SHRINK_DURATION, ease: 'power2.out' }, 0);
  tl.to(faces, { borderRadius: CARD_RADIUS, duration: SHRINK_DURATION, ease: 'power2.out' }, 0);

  tl.to(card, { rotateY: targetY, duration: FLIP_DURATION, ease: 'power1.inOut' }, flipStart);
  tl.to(card, { rotateX: TILT_X, duration: FLIP_DURATION * 0.5, ease: 'sine.out' }, flipStart);
  tl.to(card, { rotateX: 0, duration: FLIP_DURATION * 0.5, ease: 'sine.in' }, flipStart + FLIP_DURATION * 0.5);

  tl.to(card, { scale: 1, z: 0, duration: EXPAND_DURATION, ease: 'power2.inOut' }, expandStart);
  tl.to(faces, { borderRadius: 0, duration: EXPAND_DURATION, ease: 'power2.inOut' }, expandStart);
}

trigger.addEventListener('click', flipCard);
