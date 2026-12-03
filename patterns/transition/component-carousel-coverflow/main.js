/**
 * Coverflow carousel. Five cards sit on a 3D stage: the featured card faces the viewer while
 * its neighbours lean away on rotatedY poses, receding in depth and dimming with distance.
 * Next and prev move the whole arrangement one slot around, and every card glides, rotates
 * and rescales to its new pose in a single eased move.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MOVE = 2.2; // seconds the arrangement takes to shift one slot
const EASE = 'power2.inOut';
// One pose per circular offset: centre, near-left, far-left, far-right, near-right.
const POSES = [
  { x: 0, z: 120, ry: 0, scale: 1, alpha: 1 },
  { x: -270, z: -30, ry: 42, scale: 0.84, alpha: 0.85 },
  { x: -465, z: -170, ry: 36, scale: 0.7, alpha: 0.5 },
  { x: 465, z: -170, ry: -36, scale: 0.7, alpha: 0.5 },
  { x: 270, z: -30, ry: -42, scale: 0.84, alpha: 0.85 },
];
const DEPTH = [0, 1, 2, 2, 1]; // stacking depth per offset; centre paints on top
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('.cov-card')];
const caption = document.querySelector('[data-caption]');
const counter = document.querySelector('[data-counter]');
let current = 2; // start with the third card featured

const applyPoses = (animate) => {
  cards.forEach((card, i) => {
    const offset = (((i - current) % cards.length) + cards.length) % cards.length;
    const pose = POSES[offset];
    const vars = { x: pose.x, z: pose.z, rotationY: pose.ry, scale: pose.scale, autoAlpha: pose.alpha, overwrite: 'auto' };
    if (animate) gsap.to(card, { ...vars, duration: MOVE, ease: EASE });
    else gsap.set(card, vars);
    card.style.zIndex = String(10 - DEPTH[offset] * 4);
  });
};

const readCaption = () => {
  const card = cards[current];
  caption.textContent = card.dataset.name;
  counter.textContent = `${String(current + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
  gsap.fromTo(caption.parentElement, { autoAlpha: 0.4 }, { autoAlpha: 1, duration: 0.6, ease: 'power2.out', overwrite: 'auto' });
};

document.querySelector('[data-next]').addEventListener('click', () => {
  current = (current + 1) % cards.length;
  applyPoses(true);
  readCaption();
});
document.querySelector('[data-prev]').addEventListener('click', () => {
  current = (current - 1 + cards.length) % cards.length;
  applyPoses(true);
  readCaption();
});

applyPoses(false);
readCaption();
