/**
 * View coin. A two-faced disc follows the pointer; the front is a quiet dark "+" and the
 * back is a warm "View" label. Entering any project card flips the coin 180 degrees on
 * its Y axis with a springy ease, so the label arrives as a physical turn rather than a
 * swap. GSAP owns the flip on the inner wrapper; the outer wrapper is positioned per
 * frame by the lerp, so the two never fight.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.22; // share of the remaining distance covered per frame
const FLIP_DURATION = 0.9; // seconds for the 180° turn
const FLIP_EASE = 'back.out(1.5)'; // springy arrival on the label face
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const coin = document.querySelector('.coin');
const inner = coin.querySelector('.coin-inner');

let targetX = window.innerWidth / 2;
let targetY = window.innerHeight / 2;
let x = targetX;
let y = targetY;
let flipped = false;

function setFlip(on) {
  if (on === flipped) return;
  flipped = on;
  gsap.to(inner, {
    rotationY: on ? 180 : 0,
    duration: FLIP_DURATION,
    ease: on ? FLIP_EASE : 'power3.inOut',
  });
}

document.querySelectorAll('.card').forEach((card) => {
  card.addEventListener('pointerenter', () => setFlip(true));
  card.addEventListener('pointerleave', () => setFlip(false));
});

window.addEventListener('pointermove', (event) => {
  targetX = event.clientX;
  targetY = event.clientY;
});

function frame() {
  x += (targetX - x) * FOLLOW;
  y += (targetY - y) * FOLLOW;
  coin.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  requestAnimationFrame(frame);
}
frame();
