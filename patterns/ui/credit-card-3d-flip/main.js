/**
 * Dark brushed-metallic payment card that flips 180 degrees in 3D perspective with a
 * subtle pitch arc, lifted shadow, and specular sheen sweep to reveal the CVV strip.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 1.5; // seconds for the full 180-degree 3D rotation
const FLIP_EASE = 'power2.inOut'; // smooth acceleration through the 90-degree apex
const LIFT_Z = 56; // px the card lifts toward the viewer at mid-flip
const PITCH_TILT = 11; // degrees of rotateX pitch at mid-flip to show perspective depth
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const shadow = document.querySelector('[data-shadow]');
const sheenFront = document.querySelector('[data-sheen-front]');
const sheenBack = document.querySelector('[data-sheen-back]');
const cvvBox = document.querySelector('[data-cvv-box]');
const flipBtn = document.querySelector('[data-card-flip]');
const btnLabel = document.querySelector('[data-btn-label]');
const faceState = document.querySelector('[data-face-state]');
const cvvStatus = document.querySelector('[data-cvv-status]');

let showingBack = false;
let flipTl = null;

function toggleFlip() {
  showingBack = !showingBack;
  if (flipTl) flipTl.kill();

  const targetY = showingBack ? 180 : 0;
  const half = FLIP_DURATION * 0.5;

  flipTl = gsap.timeline();

  flipTl
    .to(
      card,
      { rotateY: targetY, duration: FLIP_DURATION, ease: FLIP_EASE },
      0
    )
    .to(
      card,
      { z: LIFT_Z, rotateX: PITCH_TILT, scale: 1.03, duration: half, ease: 'power2.out' },
      0
    )
    .to(
      card,
      { z: 0, rotateX: 0, scale: 1, duration: half, ease: 'power2.inOut' },
      half
    )
    .to(
      shadow,
      { scaleX: 0.72, scaleY: 0.85, opacity: 0.5, duration: half, ease: 'power2.out' },
      0
    )
    .to(
      shadow,
      { scaleX: 1, scaleY: 1, opacity: 1, duration: half, ease: 'power2.inOut' },
      half
    )
    .fromTo(
      showingBack ? sheenFront : sheenBack,
      { xPercent: -35 },
      { xPercent: 55, duration: half, ease: 'power1.in' },
      0
    )
    .fromTo(
      showingBack ? sheenBack : sheenFront,
      { xPercent: -50 },
      { xPercent: 40, duration: half, ease: 'power2.out' },
      half
    )
    .call(() => {
      btnLabel.textContent = showingBack ? 'Flip to Front' : 'Reveal CVV Strip';
      faceState.textContent = showingBack ? 'Back · CVV Visible' : 'Front · Active';
      cvvStatus.textContent = showingBack ? '842 · Revealed' : 'Hidden';
    }, null, half * 0.95);

  if (showingBack) {
    flipTl.fromTo(
      cvvBox,
      { scale: 0.92 },
      { scale: 1, duration: 0.4, ease: 'back.out(2.2)' },
      half + 0.15
    );
  }
}

flipBtn.addEventListener('click', toggleFlip);
card.addEventListener('click', toggleFlip);
card.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    toggleFlip();
  }
});
