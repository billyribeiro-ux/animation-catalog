/**
 * 3D flip-card modal dialog.
 *
 * A two-sided card rotates through perspective space on open: Phase 1 swiftly swings the dark
 * foil seal back face past 90 degrees so the mid-flight window showcases the luminous front
 * dialog face turning smoothly in steep 3D foreshortening with a sweeping specular highlight.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 2.3; // total seconds for the 3D flip-in entrance
const PERSPECTIVE = 1400; // px perspective depth on the modal stage
const START_ROTATE_Y = -175; // starting Y angle in degrees (back face visible)
const TILT_X = 12; // subtle X-axis pitch during the turn
const CLOSE_DURATION = 0.95; // seconds to flip back out on close
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-flip-stage]');
const backdrop = document.querySelector('[data-flip-backdrop]');
const card = document.querySelector('[data-flip-card]');
const sheen = document.querySelector('[data-card-sheen]');
const openBtn = document.querySelector('[data-flip-open]');
const closeBtn = document.querySelector('[data-flip-close]');

let isOpen = false;
let activeTl = null;

stage.style.perspective = `${PERSPECTIVE}px`;

gsap.set(card, {
  rotateY: START_ROTATE_Y,
  rotateX: TILT_X,
  scale: 0.74,
  y: 44,
  opacity: 0,
});
gsap.set(sheen, { xPercent: -120, opacity: 0 });

function openDialog() {
  if (isOpen) return;
  isOpen = true;
  if (activeTl) activeTl.kill();

  stage.classList.add('is-open');
  gsap.set(stage, { visibility: 'visible' });

  const phase1 = FLIP_DURATION * 0.22;
  const phase2 = FLIP_DURATION * 0.78;

  const tl = gsap.timeline();
  tl.to(
    backdrop,
    {
      opacity: 1,
      duration: FLIP_DURATION * 0.65,
      ease: 'power2.out',
    },
    0
  )
    .to(
      card,
      {
        opacity: 1,
        rotateY: -90,
        rotateX: TILT_X * 0.7,
        scale: 0.9,
        y: 18,
        duration: phase1,
        ease: 'power1.in',
      },
      0
    )
    .to(
      card,
      {
        rotateY: 0,
        rotateX: 0,
        scale: 1,
        y: 0,
        duration: phase2,
        ease: 'sine.out',
      },
      phase1
    )
    .fromTo(
      sheen,
      { xPercent: -120, opacity: 0.85 },
      {
        xPercent: 145,
        opacity: 0,
        duration: phase2 * 0.92,
        ease: 'sine.out',
      },
      phase1
    );

  activeTl = tl;
}

function closeDialog() {
  if (!isOpen) return;
  isOpen = false;
  if (activeTl) activeTl.kill();

  const tl = gsap.timeline({
    onComplete() {
      stage.classList.remove('is-open');
      gsap.set(stage, { visibility: 'hidden' });
    },
  });

  tl.to(
    card,
    {
      rotateY: START_ROTATE_Y,
      rotateX: TILT_X,
      scale: 0.74,
      y: 44,
      opacity: 0,
      duration: CLOSE_DURATION,
      ease: 'power2.inOut',
    },
    0
  ).to(
    backdrop,
    {
      opacity: 0,
      duration: CLOSE_DURATION * 0.85,
      ease: 'power2.in',
    },
    0.08
  );

  activeTl = tl;
}

openBtn.addEventListener('click', openDialog);
closeBtn.addEventListener('click', closeDialog);
backdrop.addEventListener('click', closeDialog);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isOpen) closeDialog();
});
