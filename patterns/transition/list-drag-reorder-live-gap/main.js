/**
 * Live-gap list reorder. Every row owns a slot; the dragged row follows the pointer while the
 * slot it is about to land in opens a live gap — the siblings tween around it as the pointer
 * travels, the numbering follows the visual order, and release seats the row into its slot.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROW_H = 78; // pixel height of one queue row
const LIFT_SCALE = 1.03; // scale of the row while it is lifted out of the queue
const SIBLING_TIME = 0.34; // seconds siblings take to glide around the gap
const SETTLE_TIME = 0.42; // seconds the released row takes to seat in its slot
const EASE = 'power2.out';
// ---------------------------------------------------------------------------------------------

const queue = document.querySelector('[data-queue]');
const rows = [...queue.querySelectorAll('.row')];
let order = [...rows];

queue.style.height = rows.length * ROW_H + 'px';
const pad = (index) => String(index + 1).padStart(2, '0');
const seat = (row, index) => gsap.set(row, { y: index * ROW_H });
order.forEach(seat);

const renumber = () => order.forEach((row, index) => {
  row.querySelector('.num').textContent = pad(index);
});

let drag = null;

rows.forEach((row) => {
  row.addEventListener('pointerdown', (event) => {
    if (drag) return;
    event.preventDefault();
    drag = { row, from: order.indexOf(row), slot: order.indexOf(row), startY: event.clientY, moved: false };
    row.setPointerCapture(event.pointerId);
    row.classList.add('lifted');
    gsap.to(row, { scale: LIFT_SCALE, duration: 0.22, ease: 'power2.out', overwrite: 'auto' });
  });
});

window.addEventListener('pointermove', (event) => {
  if (!drag) return;
  const dy = event.clientY - drag.startY;
  if (Math.abs(dy) > 3) drag.moved = true;
  gsap.set(drag.row, { y: drag.from * ROW_H + dy });
  const slot = gsap.utils.clamp(0, rows.length - 1, Math.round((drag.from * ROW_H + dy) / ROW_H));
  if (slot !== drag.slot) {
    order.splice(drag.slot, 1);
    order.splice(slot, 0, drag.row);
    drag.slot = slot;
    renumber();
    // The gap opens live: every sibling glides to its shifted slot while the row travels.
    order.forEach((other, index) => {
      if (other !== drag.row) gsap.to(other, { y: index * ROW_H, duration: SIBLING_TIME, ease: EASE, overwrite: 'auto' });
    });
  }
});

const release = () => {
  if (!drag) return;
  const { row } = drag;
  row.classList.remove('lifted');
  gsap.to(row, { y: order.indexOf(row) * ROW_H, scale: 1, duration: SETTLE_TIME, ease: 'power3.out', overwrite: 'auto' });
  drag = null;
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
queue.addEventListener('dragstart', (event) => event.preventDefault());
