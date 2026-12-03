/**
 * Context cursor. One pill follows the pointer with a soft lerp; whenever it enters an
 * element carrying data-cursor it morphs into that context's shape — a lime "View" coin
 * over the tile, an outlined "Drag" grip over the reel, small labels over the nav — and
 * collapses back to a bare dot everywhere else.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.18; // share of the remaining distance covered per frame
const DOT = 13; // px, resting dot size (mirrored in .cursor-pill)
// ---------------------------------------------------------------------------------------------

const cursor = document.querySelector('.cursor');
const pill = document.querySelector('[data-pill]');

let targetX = window.innerWidth / 2;
let targetY = window.innerHeight / 2;
let x = targetX;
let y = targetY;

function setMode(mode, label) {
  if (mode === 'dot') {
    pill.textContent = '';
    pill.classList.remove('is-label');
    delete pill.dataset.mode;
  } else {
    pill.textContent = label;
    pill.dataset.mode = mode;
    pill.classList.add('is-label');
  }
}

document.addEventListener('pointerover', (event) => {
  const zone = event.target.closest('[data-cursor]');
  if (zone) setMode(zone.dataset.cursor, zone.dataset.label || zone.dataset.cursor);
});

document.addEventListener('pointerout', (event) => {
  const zone = event.target.closest('[data-cursor]');
  if (zone && !zone.contains(event.relatedTarget)) setMode('dot', '');
});

window.addEventListener('pointermove', (event) => {
  targetX = event.clientX;
  targetY = event.clientY;
});

function frame() {
  x += (targetX - x) * FOLLOW;
  y += (targetY - y) * FOLLOW;
  cursor.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  requestAnimationFrame(frame);
}
frame();
