/**
 * Cube slideshow: four photographs sit on the faces of a CSS 3D cube. Clicking the cube (or
 * the control) turns it a clean quarter turn to the next plate; the rotation accumulates so
 * any run of clicks stays exact. An idle sway keeps the cube alive between turns.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN = 2.0; // seconds for one quarter turn
const SWAY = 4; // degrees of idle sway either way on X
const PLATES = ['Mesh study', 'Stripe pass', 'Glitch field', 'Mosaic field'];
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const cube = document.querySelector('[data-cube]');
const num = document.querySelector('[data-num]');
const plateName = document.querySelector('[data-plate]');
const ticks = [...document.querySelectorAll('[data-tick]')];

let index = 0;

const setFace = () => {
  num.textContent = String(index + 1).padStart(2, '0');
  plateName.textContent = PLATES[index];
  ticks.forEach((tick, tickIndex) => tick.classList.toggle('active', tickIndex === index));
  gsap.fromTo(
    [num, plateName],
    { autoAlpha: 0, y: 12 },
    { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power2.out', stagger: 0.06, overwrite: true }
  );
};

const next = () => {
  index = (index + 1) % PLATES.length;
  gsap.killTweensOf(cube);
  gsap.to(cube, { rotationY: '-=90', duration: SPIN, ease: 'power2.inOut' });
  setFace();
};

scene.addEventListener('click', next);
document.querySelector('[data-next]').addEventListener('click', next);

gsap.set('[data-bob]', { rotationX: -SWAY });
gsap.to('[data-bob]', { rotationX: SWAY, duration: 2.8, yoyo: true, repeat: -1, ease: 'sine.inOut' });

gsap.from(['.masthead', '.controls'], {
  autoAlpha: 0,
  y: 14,
  duration: 0.9,
  stagger: 0.1,
  ease: 'power2.out',
  delay: 0.2,
});

setFace();
