/**
 * Cube rotate right spin transition.
 * Two full-viewport faces sit on adjacent sides of a CSS 3D cube whose depth equals half
 * the viewport width; clicking rotates the cube +90deg rightward in perspective with a subtle
 * camera pullback and face lighting shift.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PERSPECTIVE = 1400; // px CSS perspective depth on the stage
const DURATION = 2.05; // seconds for the 90-degree rightward spin
const PULLBACK = 220; // px extra depth pull at the midpoint of the turn
const MAX_SHADE = 0.58; // peak darkness on a face turned perpendicular to the lens
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const cube = document.querySelector('[data-cube]');
const faces = [...document.querySelectorAll('[data-face]')];
const shades = faces.map((face) => face.querySelector('[data-shade]'));
const triggers = [...document.querySelectorAll('[data-trigger]')];

stage.style.perspective = `${PERSPECTIVE}px`;

let activeIndex = 0;
let busy = false;
const state = { angle: 0, pull: 0 };

function halfWidth() {
  return stage.clientWidth / 2;
}

function positionFaces(current, incoming) {
  const depth = halfWidth();
  faces.forEach((face, idx) => {
    const isCurrent = idx === current;
    const isIncoming = idx === incoming;
    face.style.visibility = isCurrent || isIncoming ? 'visible' : 'hidden';
    face.style.pointerEvents = isCurrent && !busy ? 'auto' : 'none';
    if (isCurrent) {
      face.style.transform = `rotateY(0deg) translateZ(${depth}px)`;
    } else if (isIncoming) {
      face.style.transform = `rotateY(-90deg) translateZ(${depth}px)`;
    }
  });
}

function applyCubeTransform() {
  const depth = halfWidth();
  cube.style.transform = `translateZ(${-(depth + state.pull)}px) rotateY(${state.angle}deg)`;
}

function layout() {
  const nextIndex = (activeIndex + 1) % faces.length;
  positionFaces(activeIndex, nextIndex);
  applyCubeTransform();
}

layout();
window.addEventListener('resize', layout);

function runTransition() {
  if (busy) return;
  busy = true;
  const fromIndex = activeIndex;
  const toIndex = (activeIndex + 1) % faces.length;

  state.angle = 0;
  state.pull = 0;
  positionFaces(fromIndex, toIndex);
  shades[fromIndex].style.opacity = '0';
  shades[toIndex].style.opacity = String(MAX_SHADE);

  const tl = gsap.timeline({
    onUpdate() {
      const progress = state.angle / 90;
      state.pull = Math.sin(progress * Math.PI) * PULLBACK;
      shades[fromIndex].style.opacity = String((progress * MAX_SHADE).toFixed(3));
      shades[toIndex].style.opacity = String(((1 - progress) * MAX_SHADE).toFixed(3));
      applyCubeTransform();
    },
    onComplete() {
      activeIndex = toIndex;
      state.angle = 0;
      state.pull = 0;
      busy = false;
      shades[activeIndex].style.opacity = '0';
      layout();
    },
  });

  tl.to(state, { angle: 90, duration: DURATION, ease: EASE }, 0);
}

triggers.forEach((button) => {
  button.addEventListener('click', runTransition);
});
