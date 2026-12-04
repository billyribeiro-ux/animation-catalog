/**
 * Drag-trace checkbox toggling.
 *
 * Pressing anywhere on the list starts a trace: as the pointer moves, every row it passes
 * over flips its checkbox once per stroke — box fills, the checkmark draws itself and the row
 * flashes a vermilion tint — while the confirmed counter in the footer bumps. A row the
 * pointer revisits in the same stroke is left alone.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POP = 0.32; // seconds for a box pop when a row toggles
const DRAW = 0.3; // seconds for the check to draw
const FLASH = 0.55; // seconds the row tint takes to fade
const BOX_ON = '#191510';
const BORDER_ON = '#191510';
const BORDER_OFF = 'rgba(25, 21, 16, 0.25)';
const NAME_OFF = '#4a453c';
const NAME_ON = '#191510';
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const rows = [...list.querySelectorAll('.row')];
const boxes = rows.map((row) => row.querySelector('.box'));
const paths = rows.map((row) => row.querySelector('path'));
const names = rows.map((row) => row.querySelector('.name'));
const countEl = document.querySelector('[data-count]');
const checked = rows.map(() => false);

const lens = paths.map((p) => {
  const len = p.getTotalLength();
  p.style.strokeDasharray = String(len);
  p.style.strokeDashoffset = String(len);
  return len;
});

const bumpCount = () => {
  const n = checked.filter(Boolean).length;
  countEl.textContent = String(n);
  gsap.fromTo(countEl, { scale: 1.3 }, { scale: 1, duration: 0.32, ease: 'back.out(3)' });
  gsap.to(countEl, { color: n > 0 ? '#d6491e' : '#5d5546', duration: 0.3 });
};

const setRow = (index, on) => {
  if (checked[index] === on) return;
  checked[index] = on;
  const box = boxes[index];
  const path = paths[index];
  const row = rows[index];
  if (on) {
    gsap.to(box, { backgroundColor: BOX_ON, borderColor: BORDER_ON, duration: 0.18, ease: 'power2.out' });
    gsap.to(path, { strokeDashoffset: 0, duration: DRAW, ease: 'power2.out' });
    gsap.fromTo(box, { scale: 0.82 }, { scale: 1, duration: POP, ease: 'back.out(2.6)' });
    gsap.fromTo(row, { backgroundColor: 'rgba(214, 73, 30, 0.1)' }, { backgroundColor: 'rgba(214, 73, 30, 0)', duration: FLASH, ease: 'power1.out' });
    gsap.to(names[index], { color: NAME_ON, duration: 0.25 });
  } else {
    gsap.to(box, { backgroundColor: 'rgba(25, 21, 16, 0)', borderColor: BORDER_OFF, duration: 0.18, ease: 'power2.out' });
    gsap.to(path, { strokeDashoffset: lens[index], duration: 0.26, ease: 'power2.in' });
    gsap.fromTo(box, { scale: 0.9 }, { scale: 1, duration: POP, ease: 'back.out(2.2)' });
    gsap.fromTo(row, { backgroundColor: 'rgba(25, 21, 16, 0.05)' }, { backgroundColor: 'rgba(25, 21, 16, 0)', duration: FLASH, ease: 'power1.out' });
    gsap.to(names[index], { color: NAME_OFF, duration: 0.25 });
  }
  bumpCount();
};

const seat = (index) => {
  checked[index] = true;
  gsap.set(boxes[index], { backgroundColor: BOX_ON, borderColor: BORDER_ON });
  gsap.set(paths[index], { strokeDashoffset: 0 });
  gsap.set(names[index], { color: NAME_ON });
};

let dragging = false;
let visited = new Set();
let rects = [];

const measure = () => {
  rects = rows.map((row) => {
    const b = row.getBoundingClientRect();
    return { top: b.top, bottom: b.bottom };
  });
};

const rowAt = (y) => {
  for (let i = 0; i < rects.length; i++) {
    if (y >= rects[i].top && y < rects[i].bottom) return i;
  }
  return -1;
};

const toggleAt = (y, force = false) => {
  const i = rowAt(y);
  if (i < 0) return;
  if (!force && visited.has(i)) return;
  visited.add(i);
  setRow(i, !checked[i]);
};

list.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  try {
    list.setPointerCapture(event.pointerId);
  } catch {}
  measure();
  dragging = true;
  visited = new Set();
  toggleAt(event.clientY, true);
});

list.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  toggleAt(event.clientY);
});

const endTrace = () => {
  if (!dragging) return;
  dragging = false;
  visited = new Set();
};
list.addEventListener('pointerup', endTrace);
list.addEventListener('pointercancel', endTrace);
window.addEventListener('resize', measure);

seat(0);
seat(4);
bumpCount();
