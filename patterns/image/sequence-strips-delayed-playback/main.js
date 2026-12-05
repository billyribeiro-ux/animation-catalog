/**
 * Time slices. Five vertical strips show the same 48-frame turn of a chrome form, but each
 * strip plays a few frames behind its neighbour, so a single gesture in the footage happens
 * at five different moments across the width of the screen — the classic slit-scan warp.
 * Every strip keeps its own frame counter ticking under the screen.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRIPS = 5; // vertical canvas strips
const STRIDE = 3.5; // frames of delay between neighbouring strips
const PLAY_FPS = 14; // playback rate of the sequence
const GAP = 4; // width of the dark gap between strips, CSS px
const COUNT = 48; // frames in the sequence
const SOURCE_W = 1200; // frame width in the source images
const SOURCE_H = 750; // frame height in the source images
// -----------------------------------------------------------------------------------------------

const screenEl = document.querySelector('.screen');
const canvas = document.querySelector('[data-screen]');
const cells = [...document.querySelectorAll('[data-strips] span b')];
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio, 1.5);

let width = 1;
let height = 1;

function layout() {
  width = Math.max(1, screenEl.clientWidth);
  height = Math.max(1, screenEl.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = true;
}
new ResizeObserver(layout).observe(screenEl);
layout();

const frames = [];
const loads = Array.from({ length: COUNT }, (_, index) => {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = `/assets/sequence/frame-${String(index).padStart(3, '0')}.jpg`;
    frames[index] = image;
  });
});

const shown = new Array(STRIPS).fill(-1);

function draw(seconds) {
  const base = seconds * PLAY_FPS;
  const bandW = SOURCE_W / STRIPS;

  ctx.fillStyle = '#0b0c10';
  ctx.fillRect(0, 0, width, height);

  for (let k = 0; k < STRIPS; k++) {
    const index = ((Math.floor(base - k * STRIDE) % COUNT) + COUNT) % COUNT;
    const sourceX = k * bandW;
    const dx = (k * width) / STRIPS;
    const dw = width / STRIPS;
    ctx.drawImage(frames[index], sourceX, 0, bandW, SOURCE_H, dx, 0, dw, height);
    if (k > 0) {
      ctx.fillStyle = '#0b0c10';
      ctx.fillRect(dx - GAP / 2, 0, GAP, height);
    }
    if (cells[k] && shown[k] !== index) {
      shown[k] = index;
      cells[k].textContent = `f${String(index).padStart(3, '0')}`;
    }
  }
}

let previous = performance.now();

function frame(now) {
  const dt = (now - previous) / 1000;
  previous = now;
  draw(previous / 1000);
  requestAnimationFrame(frame);
}

Promise.all(loads).then(() => {
  previous = performance.now();
  draw(0);
  requestAnimationFrame(frame);
});
