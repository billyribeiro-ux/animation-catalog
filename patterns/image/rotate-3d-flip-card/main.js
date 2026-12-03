/**
 * 3D flip card: clicking turns a double-sided exhibition card around its Y axis between
 * the photographic front and the typographic caption back, with a subtle pitch lift and
 * ground shadow response so the card feels weighted in space.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 1.7; // seconds for the full 180-degree 3D turn
const FLIP_EASE = 'power2.inOut'; // smooth acceleration and deceleration around the turn
const MID_TILT_X = 7; // subtle pitch tilt at the midpoint of the flip (deg)
const MID_SCALE = 0.94; // slight pullback in depth at the midpoint
// ---------------------------------------------------------------------------------------------

const trigger = document.querySelector('[data-flip-card]');
const body = document.querySelector('[data-card-body]');
const shadow = document.querySelector('[data-shadow]');
const stateLabel = document.querySelector('[data-state]');

let flipped = false;
let activeTimeline = null;

function flipCard() {
  flipped = !flipped;
  trigger.setAttribute('aria-pressed', String(flipped));
  stateLabel.textContent = flipped ? 'Reverse · Archival Caption' : 'Front · Photographic Plate';

  if (activeTimeline) activeTimeline.kill();
  const targetY = flipped ? 180 : 0;

  activeTimeline = gsap.timeline();
  activeTimeline
    .to(
      body,
      {
        rotationY: targetY,
        duration: FLIP_DURATION,
        ease: FLIP_EASE,
      },
      0,
    )
    .to(
      body,
      {
        rotationX: MID_TILT_X,
        scale: MID_SCALE,
        duration: FLIP_DURATION * 0.5,
        ease: 'sine.out',
      },
      0,
    )
    .to(
      body,
      {
        rotationX: 0,
        scale: 1,
        duration: FLIP_DURATION * 0.5,
        ease: 'sine.in',
      },
      FLIP_DURATION * 0.5,
    )
    .to(
      shadow,
      {
        scaleX: 0.48,
        opacity: 0.45,
        duration: FLIP_DURATION * 0.5,
        ease: 'sine.out',
      },
      0,
    )
    .to(
      shadow,
      {
        scaleX: 1,
        opacity: 1,
        duration: FLIP_DURATION * 0.5,
        ease: 'sine.in',
      },
      FLIP_DURATION * 0.5,
    );
}

trigger.addEventListener('click', flipCard);
