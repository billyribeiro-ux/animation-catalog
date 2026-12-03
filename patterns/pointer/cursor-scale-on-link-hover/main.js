/**
 * Growing ring cursor. A thin ring trails the pointer; its diameter is eased in script so
 * the ring swells from 34px to 96px whenever the pointer is over any link, gaining a faint
 * blue fill and a blue stroke, and relaxes when it leaves. The real cursor stays visible.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.2; // share of the remaining distance covered per frame
const RING = 34; // resting ring diameter in px
const RING_GROW = 96; // ring diameter over a link
const GROW_RATE = 0.16; // share of the size change covered per frame
// ---------------------------------------------------------------------------------------------

const ring = document.querySelector('.ring');

let targetX = window.innerWidth / 2;
let targetY = window.innerHeight / 2;
let x = targetX;
let y = targetY;
let size = RING;
let sizeTarget = RING;

document.addEventListener('pointerover', (event) => {
  if (event.target.closest('a')) {
    sizeTarget = RING_GROW;
    ring.classList.add('grown');
  }
});

document.addEventListener('pointerout', (event) => {
  const fromLink = event.target.closest('a');
  const toLink = event.relatedTarget && event.relatedTarget.closest('a');
  if (fromLink && !toLink) {
    sizeTarget = RING;
    ring.classList.remove('grown');
  }
});

window.addEventListener('pointermove', (event) => {
  targetX = event.clientX;
  targetY = event.clientY;
});

function frame() {
  x += (targetX - x) * FOLLOW;
  y += (targetY - y) * FOLLOW;
  size += (sizeTarget - size) * GROW_RATE;
  ring.style.width = `${size.toFixed(1)}px`;
  ring.style.height = `${size.toFixed(1)}px`;
  ring.style.transform = `translate3d(${(x - size / 2).toFixed(1)}px, ${(y - size / 2).toFixed(1)}px, 0)`;
  requestAnimationFrame(frame);
}
frame();
