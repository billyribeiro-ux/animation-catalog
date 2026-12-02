/**
 * Hover icon rotate: hovering a module card spins its directional SVG emblem smoothly using
 * wall-clock elapsed time while its calibrated outer ring counter-rotates and the live degree
 * readout tracks the heading. Leaving the card settles the emblem cleanly back to upright.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_SPEED = 145; // degrees per second while hovered
const LAUNCH_BOOST = 70; // extra degrees of initial rotational kick over the first 0.45s
const RING_RATIO = 0.45; // counter-rotation ratio of the outer degree bezel
const POINTER_INFLUENCE = 38; // extra degrees steered by horizontal pointer travel across the card
const RETURN_DURATION = 0.7; // seconds to settle back to upright on pointer leave
const PIVOT = 72; // SVG center coordinate in the 144x144 viewBox
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const cards = [...document.querySelectorAll('[data-rotary]')];

const state = cards.map((card) => ({
  card,
  rotor: card.querySelector('[data-rotor]'),
  ring: card.querySelector('[data-ring]'),
  readout: card.querySelector('[data-readout]'),
  hovered: false,
  enterTime: 0,
  baseAngle: 0,
  angle: 0,
  pointerOffset: 0,
  targetOffset: 0,
  returnTween: null,
}));

function paint(item) {
  const deg = item.angle;
  item.rotor.setAttribute('transform', `rotate(${deg.toFixed(2)} ${PIVOT} ${PIVOT})`);
  item.ring.setAttribute('transform', `rotate(${(-deg * RING_RATIO).toFixed(2)} ${PIVOT} ${PIVOT})`);
  const norm = ((Math.round(deg) % 360) + 360) % 360;
  item.readout.textContent = `${String(norm).padStart(3, '0')}°`;
}

state.forEach((item) => {
  paint(item);

  item.card.addEventListener('pointerenter', (event) => {
    if (item.returnTween) item.returnTween.kill();
    item.hovered = true;
    item.enterTime = performance.now() / 1000;
    item.baseAngle = item.angle;
    item.card.classList.add('is-hot');
    updatePointer(item, event);
  });

  item.card.addEventListener('pointermove', (event) => {
    if (!item.hovered) return;
    updatePointer(item, event);
  });

  item.card.addEventListener('pointerleave', () => {
    item.hovered = false;
    item.card.classList.remove('is-hot');
    const target = Math.round(item.angle / 360) * 360;
    item.returnTween = gsap.to(item, {
      angle: target,
      duration: reduced ? 0.15 : RETURN_DURATION,
      ease: 'power3.out',
      onUpdate: () => paint(item),
    });
  });
});

function updatePointer(item, event) {
  const rect = item.card.getBoundingClientRect();
  const nx = gsap.utils.clamp(0, 1, (event.clientX - rect.left) / Math.max(1, rect.width));
  item.targetOffset = (nx - 0.5) * POINTER_INFLUENCE * 2;
}

function tick(nowMs) {
  const now = nowMs / 1000;
  state.forEach((item) => {
    if (!item.hovered) return;
    const elapsed = Math.max(0, now - item.enterTime);
    const speedScale = reduced ? 0.2 : 1;
    const kick = LAUNCH_BOOST * (1 - Math.exp(-elapsed * 4.5));
    item.pointerOffset += (item.targetOffset - item.pointerOffset) * 0.14;
    item.angle = item.baseAngle + (elapsed * SPIN_SPEED + kick + item.pointerOffset) * speedScale;
    paint(item);
  });
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
