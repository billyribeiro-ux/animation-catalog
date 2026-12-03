/**
 * 3D cube viewport rotation: two full-bleed pages sit on adjacent perpendicular faces of a
 * cube whose half-width matches half the viewport. During the 90-degree turn, the cube pulls
 * back in Z so the shared vertical corner stays framed in perspective with directional shading.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.4; // seconds for the full 90-degree cube rotation
const PULLBACK_PX = 430; // px extra depth pullback at the 45-degree apex
const TILT_X = 3.5; // degrees of subtle X-axis pitch at the apex
const MAX_SHADE = 0.85; // peak directional shadow opacity on the angled face
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const cube = document.querySelector('[data-cube]');
const frontFace = document.querySelector('[data-face="0"]');
const rightFace = document.querySelector('[data-face="1"]');
const frontShade = document.querySelector('[data-shade="0"]');
const rightShade = document.querySelector('[data-shade="1"]');
const triggerBtn = document.querySelector('[data-trigger]');
const backBtn = document.querySelector('[data-back]');

const state = { progress: 0 };
let radius = window.innerWidth / 2;
let activeFace = 0;
let isAnimating = false;

function layoutFaces() {
  radius = window.innerWidth / 2;
  frontFace.style.transform = `rotateY(0deg) translateZ(${radius}px)`;
  rightFace.style.transform = `rotateY(90deg) translateZ(${radius}px)`;
  render();
}

function render() {
  const p = state.progress;
  const angle = -90 * p;
  const apex = Math.sin(p * Math.PI);
  const z = -(radius + PULLBACK_PX * apex);
  const tilt = TILT_X * apex;

  cube.style.transform = `translateZ(${z.toFixed(1)}px) rotateX(${tilt.toFixed(2)}deg) rotateY(${angle.toFixed(2)}deg)`;
  frontShade.style.opacity = (p * MAX_SHADE).toFixed(3);
  rightShade.style.opacity = ((1 - p) * MAX_SHADE).toFixed(3);
}

function setInteractiveFace(index) {
  frontFace.style.pointerEvents = index === 0 ? 'auto' : 'none';
  rightFace.style.pointerEvents = index === 1 ? 'auto' : 'none';
}

function rotateTo(targetFace) {
  if (isAnimating || targetFace === activeFace) return;
  isAnimating = true;

  gsap.to(state, {
    progress: targetFace,
    duration: DURATION,
    ease: EASE,
    onUpdate: render,
    onComplete() {
      activeFace = targetFace;
      isAnimating = false;
      setInteractiveFace(activeFace);
    },
  });
}

layoutFaces();
setInteractiveFace(0);

window.addEventListener('resize', layoutFaces);
triggerBtn.addEventListener('click', () => rotateTo(1));
backBtn.addEventListener('click', () => rotateTo(0));
