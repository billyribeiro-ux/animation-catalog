/**
 * Click burst: particles fly out from the point of contact on every click, pulled back down
 * by gravity, while the button answers with a squash and a label change. Physics2DPlugin
 * drives each particle's flight; bursts repeat from a resting pointer while hovered.
 */
import gsap from 'gsap';
import { Physics2DPlugin } from 'gsap/Physics2DPlugin';

gsap.registerPlugin(Physics2DPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 72; // particles per burst
const SPEED = [160, 520]; // px/s, initial speed range
const GRAVITY = 900; // px/s² pulling the particles back down
const LIFE = [1.1, 1.7]; // seconds before a particle pops away
const PULSE = 0.9; // seconds between bursts from a resting pointer
const PALETTE = ['#d9482b', '#f0b429', '#2e7d5f', '#fff6e6', '#201a16'];
// ---------------------------------------------------------------------------------------------

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const layer = document.querySelector('[data-confetti]');
const button = document.querySelector('[data-join]');
const count = document.querySelector('[data-count]');
const left = document.querySelector('[data-left]');
const random = gsap.utils.random;

const burst = (x, y) => {
  if (reducedMotion) return;
  for (let index = 0; index < COUNT; index++) {
    const bit = document.createElement('i');
    const shape = index % 3; // 0 dot, 1 square, 2 sliver
    const size = random(8, 13);
    bit.style.cssText = [
      `left:${x}px`,
      `top:${y}px`,
      `width:${shape === 2 ? random(5, 7) : size}px`,
      `height:${shape === 2 ? random(16, 22) : size}px`,
      `background:${PALETTE[index % PALETTE.length]}`,
      `border-radius:${shape === 0 ? '50%' : shape === 2 ? '2px' : '1px'}`,
    ].join(';');
    layer.append(bit);

    const life = random(LIFE[0], LIFE[1]);
    gsap.fromTo(
      bit,
      { x: -size / 2, y: -size / 2, rotation: random(0, 360) },
      {
        physics2D: { velocity: random(SPEED[0], SPEED[1]), angle: random(-180, 180), gravity: GRAVITY },
        rotation: random(-720, 720),
        duration: life,
        ease: 'none',
        onComplete: () => bit.remove(),
      },
    );
    // Each particle pops away at the end of its own life rather than fading together.
    gsap.to(bit, { scale: 0, duration: 0.25, delay: life - 0.25, ease: 'power2.in' });
  }
};

button.addEventListener('click', (event) => {
  // A keyboard "click" carries no coordinates, so it bursts from the middle of the button.
  const box = button.getBoundingClientRect();
  burst(event.detail ? event.clientX : box.left + box.width / 2, event.detail ? event.clientY : box.top + box.height / 2);
  gsap.timeline().to(button, { scale: 0.94, duration: 0.12, ease: 'power2.in' }).to(button, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.5)' });
  if (button.dataset.joined) return;
  button.dataset.joined = 'true';
  count.textContent = Number(count.textContent) + 1;
  left.textContent = Number(left.textContent) - 1;
  // Only the numbers pop here: the label slides in on its own CSS transition.
  gsap.from([count, left], { scale: 1.3, duration: 0.5, ease: 'back.out(3)' });
});

// Resting pointer: keep the celebration going with a burst from wherever it sits.
let resting = null;
let pulse = null;
const tick = () => {
  if (resting) burst(resting.x, resting.y);
  pulse = gsap.delayedCall(PULSE, tick);
};
button.addEventListener('pointerenter', (event) => {
  if (event.pointerType !== 'mouse') return;
  resting = { x: event.clientX, y: event.clientY };
  pulse = gsap.delayedCall(PULSE, tick);
});
button.addEventListener('pointermove', (event) => {
  resting = { x: event.clientX, y: event.clientY };
});
button.addEventListener('pointerleave', () => {
  pulse?.kill();
  pulse = null;
  resting = null;
});
