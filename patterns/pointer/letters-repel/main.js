/**
 * Letters repel: every letter inside a radius of the pointer is shoved directly away from it,
 * harder the closer it is, and a soft spring pulls it home when the pointer moves on.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 200; // px around the pointer inside which letters give way
const PUSH = 100; // px a letter is shoved when the pointer is right on it
const FALLOFF = 1.4; // how quickly the shove drops off toward the edge of the radius
const TURN = 0.12; // degrees a letter turns per px of its horizontal shove
const STIFFNESS = 130; // pull of the spring that brings each letter home
const DAMPING = 4.4; // friction on that spring; low values let letters wobble back
// ---------------------------------------------------------------------------------------------

const letters = [...document.querySelectorAll('.c')].map((element) => ({
  element,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  cx: 0,
  cy: 0,
}));
const pointer = { x: -9999, y: -9999 };

// Resting centres: the layout box minus however far the letter currently sits from home.
const measure = () => {
  letters.forEach((letter) => {
    const box = letter.element.getBoundingClientRect();
    letter.cx = box.left + box.width / 2 - letter.x;
    letter.cy = box.top + box.height / 2 - letter.y;
  });
};
measure();
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (finePointer && !reduced) {
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    },
    { passive: true },
  );
  // Leaving the window sends no further move; let go of every letter then too.
  window.addEventListener('pointerout', (event) => {
    if (!event.relatedTarget) pointer.x = pointer.y = -9999;
  });

  gsap.ticker.add((time, deltaMS) => {
    const dt = Math.min(deltaMS / 1000, 1 / 30);
    for (const letter of letters) {
      const dx = letter.cx - pointer.x;
      const dy = letter.cy - pointer.y;
      const distance = Math.hypot(dx, dy);
      let tx = 0;
      let ty = 0;
      if (distance < RADIUS) {
        const reach = (1 - distance / RADIUS) ** FALLOFF * PUSH;
        tx = (distance > 0.001 ? dx / distance : 0) * reach;
        ty = (distance > 0.001 ? dy / distance : -1) * reach;
      }
      letter.vx += ((tx - letter.x) * STIFFNESS - letter.vx * DAMPING) * dt;
      letter.vy += ((ty - letter.y) * STIFFNESS - letter.vy * DAMPING) * dt;
      letter.x += letter.vx * dt;
      letter.y += letter.vy * dt;
      gsap.set(letter.element, { x: letter.x, y: letter.y, rotation: letter.x * TURN });
    }
  });
}
