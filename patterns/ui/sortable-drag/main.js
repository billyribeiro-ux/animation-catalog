/**
 * Sortable list. Any row can be dragged with GSAP Draggable; the rows it passes slide to their
 * new slots while it moves, and it settles into place on release. Because a still cannot show
 * a drag, the list drifts while it is hovered: a slow wave travels down the rows, the grips
 * light up and the board lifts. Everything goes still the moment a row is picked up.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';

gsap.registerPlugin(Draggable);

// --- Tunables ---------------------------------------------------------------------------------
const DRIFT = 7; // px each row rises above its slot at the top of its float
const DRIFT_PERIOD = 1.8; // seconds for one full rise and fall
const DRIFT_PHASE = 0.22; // seconds of lag between neighbouring rows; this makes the wave
const SHIFT = 0.32; // seconds for a passed row to slide into its new slot
const SHIFT_EASE = 'power3.out'; // curve of that slide
const PICK_SCALE = 1.02; // scale of the row in hand
const SETTLE = 0.4; // seconds for the released row to drop into its slot
const SETTLE_EASE = 'power3.out'; // curve of that settle
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const list = document.querySelector('[data-list]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let rows = gsap.utils.toArray('.row'); // document order; re-read after every drop
let order = rows.slice(); // current logical order
let step = 0; // px between two slots
let held = null; // row in hand
let slot = 0; // slot the held row is over
let drift = [];

const measure = () => {
  if (rows.length > 1) step = rows[1].offsetTop - rows[0].offsetTop;
};
// Transform that puts a resting row in its logical slot.
const slotY = (row) => (order.indexOf(row) - rows.indexOf(row)) * step;

function startDrift() {
  if (reduced || held) return;
  drift = rows.map((row, index) =>
    gsap.fromTo(
      row,
      { y: 0 },
      { y: DRIFT, duration: DRIFT_PERIOD / 2, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: -index * DRIFT_PHASE },
    ),
  );
}
function stopDrift() {
  drift.forEach((tween) => tween.kill());
  drift = [];
}

function setLive(live) {
  board.classList.toggle('is-live', live);
  if (live) {
    startDrift();
    swap.play();
  } else {
    stopDrift();
    swap.reverse();
    gsap.to(rows, { y: 0, duration: 0.7, ease: 'power3.out' });
  }
}

// Header status rolls from "Saved just now" to "Drag to reorder".
const swap = gsap
  .timeline({ paused: true })
  .to('.state span:first-child', { yPercent: -100, duration: 0.3, ease: 'power2.inOut' }, 0)
  .fromTo('.state span:last-child', { yPercent: 100 }, { yPercent: 0, duration: 0.3, ease: 'power2.inOut' }, 0);

function pick(row) {
  held = row;
  slot = order.indexOf(row);
  stopDrift();
  gsap.killTweensOf(rows);
  rows.forEach((item) => {
    if (item !== row) gsap.to(item, { y: slotY(item), duration: 0.25, ease: 'power2.out' });
  });
  row.classList.add('is-drag');
  gsap.set(row, { zIndex: 5 });
  gsap.to(row, { scale: PICK_SCALE, duration: 0.2, ease: 'power2.out' });
}

// While dragging: when the row's centre crosses into another slot, move it in the order and
// slide every row it passed. The DOM does not change until release.
function track(row) {
  const centre = rows.indexOf(row) + gsap.getProperty(row, 'y') / step + 0.5;
  const next = Math.max(0, Math.min(order.length - 1, Math.floor(centre)));
  if (next === slot) return;
  order.splice(slot, 1);
  order.splice(next, 0, row);
  slot = next;
  rows.forEach((item) => {
    if (item !== row) gsap.to(item, { y: slotY(item), duration: SHIFT, ease: SHIFT_EASE, overwrite: true });
  });
}

// On release the DOM catches up with the order; transforms are rebased so nothing jumps.
function drop(row) {
  const y = gsap.getProperty(row, 'y');
  const from = rows.indexOf(row);
  order.forEach((item) => list.appendChild(item));
  rows = order.slice();
  rows.forEach((item, index) => {
    if (item !== row) gsap.set(item, { y: 0 });
    item.querySelector('.row__rank').textContent = String(index + 1).padStart(2, '0');
  });
  gsap.set(row, { y: y - (rows.indexOf(row) - from) * step });
  held = null;
  gsap.to(row, {
    y: 0,
    scale: 1,
    duration: SETTLE,
    ease: SETTLE_EASE,
    onComplete: () => {
      row.classList.remove('is-drag');
      gsap.set(row, { zIndex: 1 });
      if (list.matches(':hover')) startDrift();
      else if (board.classList.contains('is-live')) setLive(false);
    },
  });
}

Draggable.create(rows, {
  type: 'y',
  onPress() {
    pick(this.target);
  },
  onDrag() {
    track(this.target);
  },
  onRelease() {
    drop(this.target);
  },
});

list.addEventListener('pointerenter', () => {
  if (!held) setLive(true);
});
list.addEventListener('pointerleave', () => {
  if (!held) setLive(false);
});
window.addEventListener('resize', measure);
measure();
