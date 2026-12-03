/**
 * 3D cube downward roll transition.
 *
 * Positions the outgoing view on the front face of a viewport-sized 3D cube and the incoming
 * view on its top face (rotateX(90deg)), then rolls the cube -90 degrees around the X axis
 * while pulling it slightly back in Z so the bevel edge stays framed cleanly in perspective.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds for the 90-degree downward cube roll
const PULL_BACK = 0.48; // mid-roll Z pullback as a multiple of half viewport height
const SHADE_PEAK = 0.56; // peak shadow opacity on the angled receding/incoming faces
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const cube = document.querySelector('[data-cube]');
const faces = [...document.querySelectorAll('[data-face]')];
const trigger = document.querySelector('[data-transition-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');
const faceLabel = document.querySelector('[data-face-label]');

const FACE_TITLES = ['Face 01 — Kinetic Hall', 'Face 02 — Acoustic Terrace'];
const roll = { progress: 0 };
let activeIndex = 0;
let animating = false;

function halfHeight() {
  return window.innerHeight / 2;
}

function layoutFaces() {
  const r = halfHeight();
  const front = faces[activeIndex];
  const top = faces[(activeIndex + 1) % faces.length];
  front.style.transform = `rotateX(0deg) translateZ(${r}px)`;
  top.style.transform = `rotateX(90deg) translateZ(${r}px)`;
  renderCube();
}

function renderCube() {
  const r = halfHeight();
  const p = roll.progress;
  const angle = -90 * p;
  const pull = Math.sin(p * Math.PI) * r * PULL_BACK;
  cube.style.transform = `translateZ(${-(r + pull)}px) rotateX(${angle}deg)`;

  const frontShade = faces[activeIndex].querySelector('[data-shade]');
  const topShade = faces[(activeIndex + 1) % faces.length].querySelector('[data-shade]');
  frontShade.style.opacity = String(p * SHADE_PEAK);
  topShade.style.opacity = String((1 - p) * SHADE_PEAK);
}

function rollDown() {
  if (animating) return;
  animating = true;
  const nextIndex = (activeIndex + 1) % faces.length;

  faceLabel.textContent = FACE_TITLES[nextIndex];
  btnLabel.textContent = nextIndex === 0 ? 'Roll Top Face Down ↓' : 'Roll Face 01 Down ↓';
  trigger.classList.toggle('is-alabaster', nextIndex === 1);

  gsap.to(roll, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate: renderCube,
    onComplete() {
      activeIndex = nextIndex;
      roll.progress = 0;
      layoutFaces();
      animating = false;
    },
  });
}

trigger.addEventListener('click', rollDown);
window.addEventListener('resize', layoutFaces);
layoutFaces();
