/**
 * Image trail. Pointer travel is accumulated; every SPAWN_DIST pixels the next frame of
 * a 48-frame turntable sequence is dropped at the pointer, pops in, holds, and fades
 * where it landed (it never follows). Frames are preloaded so the trail never waits, and
 * the oldest image is dropped once the cap is hit.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_DIST = 96; // px of travel between frames
const LIFE = 1650; // ms an image stays on screen
const WIDTH = 168; // px
const HEIGHT = 112; // px
const TRAIL_MAX = 9; // images alive at once
const DOT_FOLLOW = 0.2; // share of the remaining distance the dot covers per frame
// ---------------------------------------------------------------------------------------------

const trail = document.querySelector('.trail');
const dot = document.querySelector('.dot');

const FRAMES = 48;
const cache = [];
for (let i = 0; i < FRAMES; i++) {
  const image = new Image();
  image.src = `/assets/sequence/frame-${String(i).padStart(3, '0')}.jpg`;
  cache.push(image);
}

let frameIndex = 0;

function spawn(x, y) {
  const img = document.createElement('img');
  img.src = cache[frameIndex].src;
  img.alt = '';
  frameIndex = (frameIndex + 1) % FRAMES;
  const rot = (Math.random() - 0.5) * 14;
  img.style.left = `${x + (Math.random() - 0.5) * 24 - WIDTH / 2}px`;
  img.style.top = `${y + (Math.random() - 0.5) * 20 - HEIGHT / 2}px`;
  trail.appendChild(img);
  while (trail.children.length > TRAIL_MAX) trail.firstElementChild.remove();
  img
    .animate(
      [
        { opacity: 0, transform: `rotate(${rot}deg) scale(0.55)` },
        { opacity: 1, transform: `rotate(${rot}deg) scale(1)`, offset: 0.18 },
        { opacity: 1, transform: `rotate(${rot}deg) scale(1)`, offset: 0.42 },
        { opacity: 0, transform: `rotate(${rot}deg) scale(0.94)` },
      ],
      { duration: LIFE, easing: 'linear' },
    )
    .addEventListener('finish', () => img.remove());
}

let lastX = null;
let lastY = null;
let travelled = 0;
let dotX = window.innerWidth / 2;
let dotY = window.innerHeight / 2;
let dotTx = dotX;
let dotTy = dotY;

window.addEventListener('pointermove', (event) => {
  const x = event.clientX;
  const y = event.clientY;
  if (lastX !== null) {
    travelled += Math.hypot(x - lastX, y - lastY);
    if (travelled >= SPAWN_DIST) {
      travelled = 0;
      spawn(x, y);
    }
  }
  lastX = x;
  lastY = y;
  dotTx = x;
  dotTy = y;
});

function frame() {
  dotX += (dotTx - dotX) * DOT_FOLLOW;
  dotY += (dotTy - dotY) * DOT_FOLLOW;
  dot.style.transform = `translate3d(${(dotX - 6).toFixed(1)}px, ${(dotY - 6).toFixed(1)}px, 0)`;
  requestAnimationFrame(frame);
}
frame();
