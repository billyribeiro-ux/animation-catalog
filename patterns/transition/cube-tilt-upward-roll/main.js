/**
 * Cube tilt upward roll: two full-viewport faces are mounted at 90 degrees on a 3D cube
 * whose radius equals half the viewport height. On click, the cube pulls slightly back in
 * perspective, rolls 90 degrees upward with directional face shading, and lands flush on
 * the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.15; // seconds for the 90-degree cube roll
const EASE = 'power2.inOut'; // roll curve; symmetric eases show both faces cleanly at mid-flight
const DEPTH_PULL = 260; // px the cube recedes along Z at the midpoint of the roll
const MAX_SHADE = 0.52; // darkness overlay applied to the angled face as it turns away
const PERSPECTIVE = 1500; // px CSS perspective depth on the viewport container
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('.viewport');
const cube = document.querySelector('[data-cube]');
const faceA = document.querySelector('[data-face="a"]');
const faceB = document.querySelector('[data-face="b"]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const counter = document.querySelector('[data-counter]');

viewport.style.perspective = `${PERSPECTIVE}px`;

const state = { progress: 0 }; // 0 = face A, 1 = face B
let target = 0;
let activeTween = null;
let halfH = window.innerHeight / 2;

function applyCube() {
  const p = state.progress;
  const angle = p * 90;
  const pull = Math.sin(p * Math.PI) * DEPTH_PULL;

  faceA.style.transform = `rotateX(0deg) translateZ(${halfH}px)`;
  faceB.style.transform = `rotateX(-90deg) translateZ(${halfH}px)`;
  cube.style.transform = `translateZ(${-(halfH + pull)}px) rotateX(${angle}deg)`;

  faceA.style.setProperty('--shade', (p * MAX_SHADE).toFixed(3));
  faceB.style.setProperty('--shade', ((1 - p) * MAX_SHADE).toFixed(3));
}

function layout() {
  halfH = window.innerHeight / 2;
  applyCube();
}

function toggleView() {
  target = target === 0 ? 1 : 0;
  if (activeTween) activeTween.kill();

  trigger.dataset.state = target === 1 ? 'b' : 'a';
  label.textContent = target === 1 ? 'Roll to Volume 01' : 'Roll to Volume 02';
  counter.textContent = target === 1 ? 'FACE 02 / 02' : 'FACE 01 / 02';

  activeTween = gsap.to(state, {
    progress: target,
    duration: DURATION,
    ease: EASE,
    onUpdate: applyCube,
  });
}

trigger.addEventListener('click', toggleView);
window.addEventListener('resize', layout);
layout();
