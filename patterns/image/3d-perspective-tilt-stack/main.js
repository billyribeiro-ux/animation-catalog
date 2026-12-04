/**
 * Perspective tilt stack.
 *
 * Three framed photographs rest as a messy pile. While the pointer is over the zone the
 * frames separate along the Z-axis and the whole stack tilts in perspective to follow the
 * cursor; each depth level also drifts at its own rate for parallax. Every value is
 * lerped in a ticker so the stack is always travelling smoothly toward the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TILT = 22; // degrees of rotateY at the edge of the zone
const TILT_X = 16; // degrees of rotateX
const SPREAD = 130; // px of Z separation between neighbouring frames when hovered
const DRIFT = 16; // px of pointer parallax per depth level
const EASE = 0.085; // lerp factor per tick; smaller is lazier
// ---------------------------------------------------------------------------------------------

const zone = document.querySelector('[data-stack]');
const inner = document.querySelector('[data-inner]');
const frames = [...document.querySelectorAll('[data-frame]')];

// Resting pose of the pile, bottom frame first: a slight scatter of turns and offsets.
const REST = [
  { r: -5, x: -14, y: 10 },
  { r: 3, x: 12, y: -8 },
  { r: -1.5, x: -2, y: 4 },
];

const target = { x: 0, y: 0, h: 0 };
const cur = { x: 0, y: 0, h: 0 };

const apply = () => {
  inner.style.transform =
    `rotateY(${(cur.x * TILT).toFixed(3)}deg) rotateX(${(-cur.y * TILT_X).toFixed(3)}deg)`;
  frames.forEach((frame, i) => {
    const level = i - (frames.length - 1) / 2; // -1 back, 0 middle, +1 front
    const rest = REST[i];
    const z = cur.h * level * SPREAD;
    const px = cur.x * level * -DRIFT;
    const py = cur.y * level * -DRIFT;
    frame.style.transform =
      `translate3d(${(rest.x + px).toFixed(2)}px, ${(rest.y + py).toFixed(2)}px, ${z.toFixed(2)}px) rotate(${rest.r}deg)`;
  });
};

const clamp = gsap.utils.clamp(-0.65, 0.65);
window.addEventListener('pointermove', (event) => {
  const rect = zone.getBoundingClientRect();
  target.x = clamp((event.clientX - (rect.left + rect.width / 2)) / rect.width);
  target.y = clamp((event.clientY - (rect.top + rect.height / 2)) / rect.height);
});
zone.addEventListener('pointerenter', () => {
  target.h = 1;
});
zone.addEventListener('pointerleave', () => {
  target.h = 0;
});

// A gsap.ticker callback receives seconds; the lerp factor is per tick.
gsap.ticker.add(() => {
  cur.x += (target.x - cur.x) * EASE;
  cur.y += (target.y - cur.y) * EASE;
  cur.h += (target.h - cur.h) * EASE;
  apply();
});
apply();
