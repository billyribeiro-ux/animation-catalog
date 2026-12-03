/**
 * Cube carousel. A four-faced cube sits tilted on a 3D stage; next and prev rotate it one
 * quarter turn around its vertical axis, swinging the arriving face in from a side while the
 * departing face folds away. The rotation accumulates, so the cube always spins in the
 * direction of travel instead of winding back three faces.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TURN = 2.1; // seconds for a quarter turn
const EASE = 'power2.inOut';
const QUARTER = 90; // degrees between faces
const FACES = 4;
// ---------------------------------------------------------------------------------------------

const cube = document.querySelector('[data-cube]');
const faces = [...document.querySelectorAll('.face')];
const caption = document.querySelector('[data-caption]');
const counter = document.querySelector('[data-counter]');
let rotation = 0;
let step = 0;

const go = (dir) => {
  rotation -= QUARTER * dir;
  step = ((step + dir) % FACES + FACES) % FACES;
  gsap.to(cube, { rotationY: rotation, duration: TURN, ease: EASE, overwrite: 'auto' });
  caption.textContent = faces[step].dataset.name;
  counter.textContent = `${String(step + 1).padStart(2, '0')} / ${String(FACES).padStart(2, '0')}`;
  gsap.fromTo(caption.parentElement, { autoAlpha: 0.4 }, { autoAlpha: 1, duration: 0.6, ease: 'power2.out', overwrite: 'auto' });
};

document.querySelector('[data-next]').addEventListener('click', () => go(1));
document.querySelector('[data-prev]').addEventListener('click', () => go(-1));

gsap.set(cube, { rotationY: 0 });
