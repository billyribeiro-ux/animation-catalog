/**
 * 3D cube rotate-left transition.
 *
 * Places the outgoing and incoming full-viewport views on adjacent faces of a 3D CSS cube
 * with radius equal to half the viewport width, pulls slightly back in Z during the turn,
 * and rotates -90 degrees around the Y axis with dynamic face shading.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.1; // seconds for the 90-degree cube rotation
const EASE = 'power2.inOut'; // rotation curve
const PULLBACK_PX = 210; // extra Z pullback at mid-turn to accentuate 3D cube depth
const MAX_SHADE = 0.52; // peak shadow opacity on a receding/approaching face
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const cube = document.querySelector('[data-cube]');
const faces = [...document.querySelectorAll('[data-face]')];
const button = document.querySelector('[data-transition-btn]');
const angleEl = document.querySelector('[data-angle]');

let activeIndex = 0;
let busy = false;
let halfW = viewport.clientWidth / 2;

function layoutFaces() {
  halfW = Math.max(1, viewport.clientWidth / 2);
  const current = faces[activeIndex];
  const next = faces[(activeIndex + 1) % faces.length];
  // Explicit transform order: translateZ moves the cube center back, then rotateY pivots around it;
  // on each face, rotateY orients the face normal first, then translateZ pushes it to the cube surface.
  cube.style.transform = `translateZ(${-halfW}px) rotateY(0deg)`;
  current.style.transform = `rotateY(0deg) translateZ(${halfW}px)`;
  next.style.transform = `rotateY(90deg) translateZ(${halfW}px)`;
  gsap.set(current.querySelector('[data-shade]'), { opacity: 0 });
  gsap.set(next.querySelector('[data-shade]'), { opacity: MAX_SHADE });
}

function runTransition() {
  if (busy) return;
  busy = true;

  const outgoing = faces[activeIndex];
  const nextIndex = (activeIndex + 1) % faces.length;
  const incoming = faces[nextIndex];
  const outShade = outgoing.querySelector('[data-shade]');
  const inShade = incoming.querySelector('[data-shade]');

  layoutFaces();
  const state = { t: 0 };

  gsap.to(state, {
    t: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      const deg = -90 * state.t;
      const pull = Math.sin(state.t * Math.PI) * PULLBACK_PX;
      cube.style.transform = `translateZ(${(-halfW - pull).toFixed(2)}px) rotateY(${deg.toFixed(2)}deg)`;
      gsap.set(outShade, { opacity: state.t * MAX_SHADE });
      gsap.set(inShade, { opacity: (1 - state.t) * MAX_SHADE });
      angleEl.textContent = `YAW ${String(Math.round(Math.abs(deg))).padStart(2, '0')}°`;
    },
    onComplete() {
      activeIndex = nextIndex;
      layoutFaces();
      angleEl.textContent = 'YAW 00°';
      button.textContent =
        activeIndex === 0 ? 'Rotate Cube 90° · East' : 'Rotate Cube 90° · North';
      busy = false;
    },
  });
}

layoutFaces();
window.addEventListener('resize', () => {
  if (!busy) layoutFaces();
});
button.addEventListener('click', runTransition);
