/**
 * Add-to-cart flight. Clicking an Add button launches a small dot that arcs from the button
 * to the cart icon along a quadratic bezier; on arrival the badge pops with a back-out, the
 * cart shakes once, a ring ripples outward, the count ticks up and the button confirms.
 * Every Add button on the page flies to the same cart, so the demo replays on any click.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHT = 1.05; // seconds the dot spends in the air
const ARC = 130; // px the bezier control point sits above the straight midpoint
const POP = 0.62; // seconds of the badge pop
const SHAKE = 9; // degrees of the cart wiggle on arrival
const CONFIRM = 2.2; // seconds before the button label resets
// ---------------------------------------------------------------------------------------------

const cartBtn = document.querySelector('[data-cart]');
const cartIcon = cartBtn.querySelector('svg');
const badge = document.querySelector('[data-badge]');
const ring = cartBtn.querySelector('[data-ring]');
const addButtons = gsap.utils.toArray('[data-add]');
let count = 2;

function arrive() {
  count += 1;
  badge.textContent = count;
  gsap.fromTo(badge, { scale: 0.3 }, { scale: 1, duration: POP, ease: 'back.out(3.2)' });
  gsap
    .timeline()
    .set(cartIcon, { rotation: -SHAKE })
    .to(cartIcon, { keyframes: { rotation: [SHAKE, -3, 0] }, duration: 0.55, ease: 'power1.out' });
  gsap.fromTo(ring, { scale: 0.55, autoAlpha: 0.9 }, { scale: 1.55, autoAlpha: 0, duration: 0.7, ease: 'power2.out' });
}

function fly(button) {
  const from = button.getBoundingClientRect();
  const to = cartBtn.getBoundingClientRect();
  const sx = from.left + from.width / 2;
  const sy = from.top + from.height / 2;
  const ex = to.left + to.width / 2;
  const ey = to.top + to.height / 2;
  const cx = (sx + ex) / 2;
  const cy = Math.min(sy, ey) - ARC;
  const dot = document.createElement('div');
  dot.className = 'fly-dot';
  document.body.appendChild(dot);
  const p = { t: 0 };
  gsap.to(p, {
    t: 1,
    duration: FLIGHT,
    ease: 'power1.in',
    onUpdate() {
      const t = p.t;
      const mt = 1 - t;
      const x = mt * mt * sx + 2 * mt * t * cx + t * t * ex;
      const y = mt * mt * sy + 2 * mt * t * cy + t * t * ey;
      dot.style.transform = `translate3d(${x - 6}px, ${y - 6}px, 0) scale(${1 - 0.3 * t})`;
    },
    onComplete() {
      dot.remove();
      arrive();
    },
  });
}

addButtons.forEach((button) => {
  const label = button.querySelector('span');
  const resting = label.textContent;
  let confirmCall = null;
  button.addEventListener('click', () => {
    if (confirmCall) confirmCall.kill();
    fly(button);
    label.textContent = 'Added ✓';
    button.classList.add('done');
    gsap.fromTo(button, { scale: 0.96 }, { scale: 1, duration: 0.35, ease: 'power2.out' });
    confirmCall = gsap.delayedCall(CONFIRM, () => {
      label.textContent = resting;
      button.classList.remove('done');
    });
  });
});
