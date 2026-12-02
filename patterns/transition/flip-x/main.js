/**
 * X-axis 3D flip transition between two full-viewport faces.
 *
 * The card recedes in Z and slightly rounds its outer corners mid-turn so the viewer reads
 * the physical thickness and pitch of the plane against the dark stage, while a shading scrim
 * dims the receding face and clears on the arriving face.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.35; // total seconds for the 180-degree X-axis flip
const PULL_Z = -300; // pixels the card pulls back at the midpoint
const PULL_SCALE = 0.85; // minimum scale at the midpoint
const SHADE_OPACITY = 0.52; // peak shadow overlay on the face turning away
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const faceA = document.querySelector('[data-face="a"]');
const faceB = document.querySelector('[data-face="b"]');
const triggers = [...document.querySelectorAll('[data-trigger]')];

let flipped = false;
let activeTimeline = null;

function syncPointerEvents() {
  faceA.style.pointerEvents = flipped ? 'none' : 'auto';
  faceB.style.pointerEvents = flipped ? 'auto' : 'none';
}

gsap.set(card, { rotateX: 0, z: 0, scale: 1 });
gsap.set(faceA, { '--shade': 0 });
gsap.set(faceB, { '--shade': SHADE_OPACITY });
syncPointerEvents();

function flip() {
  if (activeTimeline && activeTimeline.isActive()) return;

  flipped = !flipped;
  const targetAngle = flipped ? 180 : 0;
  const leaving = flipped ? faceA : faceB;
  const arriving = flipped ? faceB : faceA;

  const tl = gsap.timeline({
    onComplete() {
      syncPointerEvents();
      activeTimeline = null;
    },
  });

  // Main X-axis rotation across the full duration.
  tl.to(card, { rotateX: targetAngle, duration: DURATION, ease: EASE }, 0);

  // Pull back in Z and scale down toward the midpoint, then settle flush to the viewport.
  tl.to(card, { z: PULL_Z, scale: PULL_SCALE, duration: DURATION * 0.5, ease: 'power2.out' }, 0);
  tl.to(card, { z: 0, scale: 1, duration: DURATION * 0.5, ease: 'power2.inOut' }, DURATION * 0.5);

  // Subtle corner radius while detached from the viewport edge.
  tl.to([faceA, faceB], { borderRadius: 18, duration: DURATION * 0.35, ease: 'power2.out' }, 0);
  tl.to([faceA, faceB], { borderRadius: 0, duration: DURATION * 0.35, ease: 'power2.in' }, DURATION * 0.65);

  // Directional shading: outgoing face darkens as it tilts away; incoming clears as it meets the camera.
  tl.to(leaving, { '--shade': SHADE_OPACITY, duration: DURATION * 0.5, ease: 'power2.in' }, 0);
  tl.fromTo(
    arriving,
    { '--shade': SHADE_OPACITY },
    { '--shade': 0, duration: DURATION * 0.5, ease: 'power2.out' },
    DURATION * 0.5,
  );

  activeTimeline = tl;
}

triggers.forEach((button) => button.addEventListener('click', flip));
