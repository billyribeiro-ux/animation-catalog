/**
 * Card depth: the card turns toward the pointer while its print, plate, seal and tag sit at
 * different heights, so each one slides by its own amount and rises on enter.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TILT = 15; // degrees the card turns at full pointer offset
const FOLLOW = 0.8; // seconds the pose takes to catch up with the pointer
const LIFT = 1; // seconds the layers take to rise on enter and sink on leave
const REST = { x: -0.8, y: -0.5 }; // pointer offset the card assumes while not hovered
const RISE = 0.2; // share of each layer's height it keeps at rest
const SWAY = { x: 0.18, y: 0.1, speed: 1.7 }; // ambient float while hovered, in offset units
const SHEEN = 0.55; // opacity of the gloss at full lift
// ---------------------------------------------------------------------------------------------

const slot = document.querySelector('[data-slot]');
const card = document.querySelector('[data-card]');
const shadow = document.querySelector('[data-shadow]');
const sheen = document.querySelector('[data-sheen]');
const layers = [...document.querySelectorAll('[data-layer]')].map((element) => ({
  element,
  z: Number(element.dataset.z),
  depth: Number(element.dataset.depth),
}));

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = gsap.utils.clamp(-1, 1);

// x and y are the pointer's offset from the centre (-1 to 1); h is how far the layers have risen.
const pose = { x: REST.x, y: REST.y, h: 0 };
const follow = {
  x: gsap.quickTo(pose, 'x', { duration: FOLLOW, ease: 'power3.out' }),
  y: gsap.quickTo(pose, 'y', { duration: FOLLOW, ease: 'power3.out' }),
  h: gsap.quickTo(pose, 'h', { duration: LIFT, ease: 'power2.out' }),
};

gsap.ticker.add((time) => {
  // While hovered the card keeps floating a little, so it never freezes flat-on.
  const float = reduced ? 0 : pose.h;
  const px = pose.x + float * SWAY.x * Math.sin(time * SWAY.speed);
  const py = pose.y + float * SWAY.y * Math.sin(time * SWAY.speed * 0.73 + 1.2);
  const lift = RISE + (1 - RISE) * pose.h;

  gsap.set(card, { rotateX: -py * TILT, rotateY: px * TILT });
  gsap.set(shadow, {
    x: -px * 30,
    y: 30 + py * 16 + pose.h * 16,
    scale: 0.92 + pose.h * 0.12,
    opacity: 0.5 + pose.h * 0.3,
  });
  gsap.set(sheen, {
    opacity: SHEEN * pose.h,
    backgroundPosition: `${50 - px * 70}% ${50 - py * 50}%`,
  });
  layers.forEach(({ element, z, depth }) => {
    gsap.set(element, { z: z * lift, x: px * depth * lift, y: py * depth * lift });
  });
});

if (finePointer) {
  card.addEventListener('pointerenter', () => follow.h(1));
  card.addEventListener('pointermove', (event) => {
    const box = slot.getBoundingClientRect();
    follow.x(clamp(((event.clientX - box.left) / box.width) * 2 - 1));
    follow.y(clamp(((event.clientY - box.top) / box.height) * 2 - 1));
  });
  card.addEventListener('pointerleave', () => {
    follow.x(REST.x);
    follow.y(REST.y);
    follow.h(0);
  });
}
