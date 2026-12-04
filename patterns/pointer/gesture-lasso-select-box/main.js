/**
 * Rubber-band lasso on a contact sheet. Dragging draws a marquee from the press point;
 * every card the marquee touches lights up live and the counter chip tracks the count,
 * with the marquee's pixel size labelled at its corner. Releasing keeps the selection;
 * starting a new lasso clears the old one first; a plain click toggles the card under the
 * pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CLICK_SLOP = 4; // px of movement before a press counts as a lasso
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const cells = [...document.querySelectorAll('.cell')];
const marquee = document.querySelector('[data-marquee]');
const dim = document.querySelector('[data-dim]');
const count = document.querySelector('[data-count]');

let rects = [];
let press = null; // { x, y, moved }

const measure = () => {
  rects = cells.map((c) => c.getBoundingClientRect());
};
window.addEventListener('load', measure);
window.addEventListener('resize', measure);
measure();

function setCount(n) {
  count.textContent = `${n} selected`;
  count.classList.toggle('on', n > 0);
}

function draw(cx, cy) {
  const x0 = Math.min(press.x, cx);
  const y0 = Math.min(press.y, cy);
  const w = Math.abs(cx - press.x);
  const h = Math.abs(cy - press.y);
  marquee.style.left = `${x0}px`;
  marquee.style.top = `${y0}px`;
  marquee.style.width = `${w}px`;
  marquee.style.height = `${h}px`;
  dim.textContent = `${Math.round(w)} × ${Math.round(h)}`;
  let n = 0;
  cells.forEach((cell, i) => {
    const r = rects[i];
    const hit = r.left < x0 + w && r.right > x0 && r.top < y0 + h && r.bottom > y0;
    cell.classList.toggle('sel', hit);
    if (hit) n += 1;
  });
  setCount(n);
}

board.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  board.setPointerCapture(event.pointerId);
  press = { x: event.clientX, y: event.clientY, moved: false };
});

board.addEventListener('pointermove', (event) => {
  if (!press) return;
  if (!press.moved && Math.hypot(event.clientX - press.x, event.clientY - press.y) > CLICK_SLOP) {
    press.moved = true;
    cells.forEach((c) => c.classList.remove('sel'));
    marquee.style.display = 'block';
  }
  if (press.moved) draw(event.clientX, event.clientY);
});

board.addEventListener('pointerup', (event) => {
  if (!press) return;
  if (press.moved) {
    marquee.style.display = 'none';
  } else {
    const r = board.getBoundingClientRect();
    if (event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom) {
      const cell = cells.find((c) => {
        const b = c.getBoundingClientRect();
        return event.clientX >= b.left && event.clientX <= b.right && event.clientY >= b.top && event.clientY <= b.bottom;
      });
      if (cell) {
        cell.classList.toggle('sel');
        setCount(cells.filter((c) => c.classList.contains('sel')).length);
      }
    }
  }
  press = null;
});

board.addEventListener('pointercancel', () => {
  press = null;
  marquee.style.display = 'none';
});
