/**
 * Floating action dial. The corner FAB rotates its plus 45 degrees into a close mark while a
 * dim scrim settles in and three labeled quick actions fan out along an arc above it, each
 * arriving on a staggered spring. Tapping the scrim, the FAB again or Escape fans them back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 118; // px of the arc the actions fan out along
const ANGLES = [90, 135, 180]; // degrees on that arc, measured from horizontal
const TRAVEL = 0.7; // seconds for one action to fly to its place
const STAGGER = 0.38; // seconds between actions leaving the FAB
// ---------------------------------------------------------------------------------------------

const fab = document.querySelector('[data-fab]');
const scrim = document.querySelector('[data-scrim]');
const actions = [...document.querySelectorAll('[data-action]')];

let openState = false;
let anim = null;

const targets = actions.map((action, index) => {
  const rad = (ANGLES[index] * Math.PI) / 180;
  return { x: Math.cos(rad) * RADIUS, y: -Math.sin(rad) * RADIUS };
});

function open() {
  openState = true;
  if (anim) anim.kill();
  anim = gsap
    .timeline()
    .to(scrim, { autoAlpha: 1, duration: 0.45 }, 0)
    .to(fab, { rotation: 45, duration: 0.55, ease: 'back.out(1.7)' }, 0)
    .fromTo(
      actions,
      { x: 0, y: 0, scale: 0.3, autoAlpha: 0 },
      {
        x: (i) => targets[i].x,
        y: (i) => targets[i].y,
        scale: 1,
        autoAlpha: 1,
        duration: TRAVEL,
        ease: 'back.out(1.5)',
        stagger: STAGGER,
      },
      0.22
    );
}

function close() {
  openState = false;
  if (anim) anim.kill();
  anim = gsap
    .timeline()
    .to(scrim, { autoAlpha: 0, duration: 0.35 }, 0)
    .to(fab, { rotation: 0, duration: 0.45, ease: 'power3.inOut' }, 0)
    .to(actions, { x: 0, y: 0, scale: 0.3, autoAlpha: 0, duration: 0.38, ease: 'power2.in', stagger: 0.05 }, 0);
}

fab.addEventListener('click', () => {
  if (openState) close();
  else open();
});

scrim.addEventListener('click', close);

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && openState) close();
});
