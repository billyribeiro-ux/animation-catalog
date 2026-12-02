/**
 * Rotate Y flip: pulls a full-viewport 3D stage back along Z and revolves it 180 degrees
 * around the Y axis with dynamic perspective shading to flip cleanly between two views.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.5; // seconds for the full 180-degree Y-axis flip
const PULL_Z = -380; // pixels the stage recedes along Z at the midpoint for perspective depth
const SHEEN_MAX = 0.85; // peak directional light-and-shadow overlay opacity during the turn
const EASE = 'sine.inOut'; // rotation curve around the vertical axis
// ---------------------------------------------------------------------------------------------

const card3d = document.querySelector('[data-card3d]');
const sheens = [...document.querySelectorAll('[data-sheen]')];

let flipped = false;
let busy = false;

gsap.set(card3d, { rotationY: 0, z: 0 });

function flip() {
  if (busy) return;
  busy = true;

  const targetFlipped = !flipped;
  const startAngle = flipped ? 180 : 0;
  const endAngle = targetFlipped ? 180 : 0;
  const proxy = { p: 0 };

  card3d.classList.add('is-turning');

  gsap.to(proxy, {
    p: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      const p = proxy.p;
      const bell = Math.sin(p * Math.PI);
      const angle = startAngle + (endAngle - startAngle) * p;
      const z = PULL_Z * bell;
      const shade = Math.abs(Math.sin((angle * Math.PI) / 180)) * SHEEN_MAX;

      gsap.set(card3d, { rotationY: angle, z });
      sheens.forEach((sheen) => {
        sheen.style.opacity = shade.toFixed(3);
      });
    },
    onComplete() {
      flipped = targetFlipped;
      card3d.classList.remove('is-turning');
      card3d.classList.toggle('is-flipped', flipped);
      gsap.set(card3d, { rotationY: endAngle, z: 0 });
      sheens.forEach((sheen) => {
        sheen.style.opacity = '0';
      });
      busy = false;
    },
  });
}

document.querySelectorAll('[data-trigger]').forEach((button) => {
  button.addEventListener('click', flip);
});
