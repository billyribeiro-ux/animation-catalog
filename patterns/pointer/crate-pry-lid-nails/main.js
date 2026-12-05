/**
 * Crate pry, seen as a diorama: the camera looks down into the box. Dragging pries the lid —
 * which is the crate's top face, hinged along its back-top edge — against real resistance.
 * Each nail lets go at its own threshold and pings onto the floor with a shudder, the lid
 * stands up and back, the frame looks into the crate, the straw parts and a lit chronometer
 * surfaces in the cavity. The reveal stays open after release.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PRY_RANGE = 260;   // px of drag for a full pry (the gate drags 260px left)
const LID_MAX = 118;     // degrees the lid swings back at full pry
const BITE = 0.06;       // progress the moment the pry bar wedges under the lid
const NAIL_AT = [0.02, 0.3, 0.55]; // pry progress where each nail lets go
const STRAW_AT = 0.22;   // pry progress where the straw starts to part
const PRIZE_AT = 0.3;    // pry progress where the prize surfaces
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const wrap = document.querySelector('[data-crate]');
const shift = document.querySelector('[data-shift]');
const hinge = document.querySelector('[data-hinge]');
const hint = document.querySelector('[data-hint]');
const spill = document.querySelector('[data-spill]');
const prize = document.querySelector('[data-prize]');
const shade = document.querySelector('[data-shade]');
const clumpL = document.querySelector('[data-clump-l]');
const clumpR = document.querySelector('[data-clump-r]');
const status = document.querySelector('[data-status]');
const nails = [...document.querySelectorAll('[data-nail]')];
const loose = [...document.querySelectorAll('[data-loose]')];

const state = { progress: 0, dragging: false, startX: 0 };
const popped = [false, false, false];

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function popNail(index) {
  popped[index] = true;
  nails[index].style.opacity = '0';
  const el = loose[index];
  gsap.set(el, { opacity: 1, y: -170, rotation: 40 + index * 20 });
  gsap.to(el, {
    y: 0,
    rotation: 84 + index * 8,
    x: (index - 1) * 16,
    duration: 0.85,
    ease: 'bounce.out',
  });
  gsap.fromTo(shift, { x: 0 }, { x: -6, duration: 0.05, yoyo: true, repeat: 3, clearProps: 'x' });
  const left = popped.filter(Boolean).length;
  status.textContent = left === 3 ? 'OPEN · MANIFEST: ONE CHRONOMETER' : `PRYING · NAIL ${left} OF 3 GONE`;
}

let renderQueued = false;
function render(now) {
  renderQueued = false;
  const p = state.progress;
  hinge.style.transform = `translate(-50%, -50%) translateY(-150px) translateZ(-190px) rotateX(${(easeOutCubic(p) * LID_MAX).toFixed(2)}deg)`;
  hint.style.opacity = p > 0.04 ? '0' : '1';
  // the cavity sits dark while the lid is sealed and lights as it opens
  shade.style.opacity = (1 - clamp01(p / 0.35)).toFixed(2);
  const straw = clamp01((p - STRAW_AT) / 0.25);
  clumpL.style.transform = `translateX(${(-86 * straw).toFixed(1)}px) rotate(${(-12 * straw).toFixed(1)}deg)`;
  clumpR.style.transform = `translateX(${(86 * straw).toFixed(1)}px) rotate(${(12 * straw).toFixed(1)}deg)`;
  const reveal = clamp01((p - PRIZE_AT) / 0.25);
  prize.style.opacity = reveal.toFixed(2);
  prize.style.transform = `scale(${(0.4 + 0.6 * reveal).toFixed(2)})`;
  const breathe = reveal > 0 ? 0.1 * Math.sin(now * 0.0022) : 0;
  spill.style.opacity = (reveal * (0.85 + breathe)).toFixed(2);
}

function scheduleRender(now) {
  if (!renderQueued) {
    renderQueued = true;
    requestAnimationFrame(render);
  }
}

wrap.addEventListener('pointerdown', (event) => {
  state.dragging = true;
  state.startX = event.clientX;
  wrap.setPointerCapture(event.pointerId);
  // the pry bar wedges under the lid the moment the drag begins: nail one lets go at once
  state.progress = Math.max(state.progress, BITE);
  NAIL_AT.forEach((threshold, index) => {
    if (!popped[index] && state.progress >= threshold) popNail(index);
  });
  event.preventDefault();
});
wrap.addEventListener('pointermove', (event) => {
  if (!state.dragging) return;
  const next = clamp01(Math.max(Math.abs(event.clientX - state.startX) / PRY_RANGE, BITE));
  state.progress = next;
  NAIL_AT.forEach((threshold, index) => {
    if (!popped[index] && next >= threshold) popNail(index);
  });
});
const release = () => {
  state.dragging = false;
};
wrap.addEventListener('pointerup', release);
wrap.addEventListener('pointercancel', release);

// the crate renders every frame: early-drag motion must paint, and the lit cavity breathes
function tick(now) {
  render(now);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
render(performance.now());
