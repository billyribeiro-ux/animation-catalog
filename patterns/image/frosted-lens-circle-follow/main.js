/**
 * Frosted lens circle follow.
 *
 * A sharp photograph sits underneath; a blurred copy covers it everywhere except a circular
 * hole cut with a mask, so the clear circle always shows the crisp plate. The lens trails the
 * pointer with a soft lag.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_SOFT = 0.5; // seconds the lens lags behind the pointer
const LENS_RADIUS = 132; // px, radius of the clear circle
const BLUR = 14; // px of blur on the frosted copy
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const frost = document.querySelector('[data-frost]');
const ring = document.querySelector('[data-ring]');
const xOut = document.querySelector('[data-x]');
const yOut = document.querySelector('[data-y]');

frost.querySelector('.frost').style.filter = `blur(${BLUR}px) saturate(1.05) brightness(1.04)`;

const lens = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
const pointer = { x: lens.x, y: lens.y };

function paint() {
  const edge = LENS_RADIUS + 26;
  const hole = `radial-gradient(circle at ${lens.x.toFixed(1)}px ${lens.y.toFixed(1)}px, transparent 0 ${LENS_RADIUS}px, rgba(0, 0, 0, 0.55) ${LENS_RADIUS + 12}px, rgba(0, 0, 0, 0.9) ${edge}px)`;
  frost.style.maskImage = hole;
  frost.style.webkitMaskImage = hole;
  ring.style.transform = `translate(${lens.x.toFixed(1)}px, ${lens.y.toFixed(1)}px)`;
  xOut.textContent = String(Math.round(lens.x));
  yOut.textContent = String(Math.round(lens.y));
}

window.addEventListener('pointermove', (event) => {
  const box = stage.getBoundingClientRect();
  pointer.x = event.clientX - box.left;
  pointer.y = event.clientY - box.top;
});

gsap.ticker.add(() => {
  lens.x += (pointer.x - lens.x) * Math.min(1, FOLLOW_SOFT * 3);
  lens.y += (pointer.y - lens.y) * Math.min(1, FOLLOW_SOFT * 3);
  paint();
});

paint();
