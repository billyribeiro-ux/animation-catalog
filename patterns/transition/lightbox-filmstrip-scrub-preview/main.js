/**
 * Lightbox filmstrip scrub. Dragging the strip moves a lerp-following thumb track; the main
 * viewer chases the active frame with its own slower lag, so neighbour frames smear through
 * blur while the strip travels and snap sharp when it settles.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const THUMB_W = 64; // px width of one filmstrip thumb
const GAP = 8; // px between thumbs
const STEP = THUMB_W + GAP; // stride of one frame on the strip
const STRIP_LERP = 0.14; // strip chase per frame
const VIEW_LERP = 0.07; // viewer index chase per frame (slower = longer smear)
const BLUR_GAIN = 5.5; // px of blur per frame of travel
const BLUR_MAX = 10;
const START_FRAME = 24;
const FRAME_COUNT = 48;
// ---------------------------------------------------------------------------------------------

const pad3 = (n) => String(n).padStart(3, '0');
const frames = Array.from({ length: FRAME_COUNT }, (_, i) => {
  const img = new Image();
  img.src = `/assets/sequence/frame-${pad3(i)}.jpg`;
  return img;
});

const stripView = document.querySelector('[data-strip]');
const track = document.querySelector('[data-track]');
const cursor = document.querySelector('[data-cursor]');
const canvas = document.querySelector('[data-canvas]');
const indexEl = document.querySelector('[data-index]');
const degEl = document.querySelector('[data-deg]');
const ctx = canvas.getContext('2d');
const cw = canvas.width;
const ch = canvas.height;

frames.forEach((img, i) => {
  const thumb = document.createElement('div');
  thumb.className = 'thumb';
  img.alt = '';
  img.draggable = false;
  thumb.appendChild(img);
  thumb.addEventListener('click', () => {
    target = centerFor(i);
  });
  track.appendChild(thumb);
});
const thumbs = [...track.children];

let viewW = stripView.clientWidth;
const centerFor = (i) => viewW / 2 - THUMB_W / 2 - i * STEP;
const minX = () => centerFor(FRAME_COUNT - 1);
let target = centerFor(START_FRAME);
let stripX = target;
let shown = START_FRAME; // frame index the viewer is drawing
let drawn = -1;
let active = START_FRAME;
let blurStyle = '';

function drawCover(img) {
  const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
  const w = img.naturalWidth * s;
  const h = img.naturalHeight * s;
  ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
}

let dragging = false;
let lastX = 0;
stripView.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX;
  stripView.setPointerCapture(e.pointerId);
  stripView.classList.add('is-grabbing');
});
stripView.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  target = gsap.utils.clamp(minX(), 0, target + (e.clientX - lastX));
  lastX = e.clientX;
});
const stop = () => {
  dragging = false;
  stripView.classList.remove('is-grabbing');
};
stripView.addEventListener('pointerup', stop);
stripView.addEventListener('pointercancel', stop);

window.addEventListener('resize', () => {
  viewW = stripView.clientWidth;
  target = gsap.utils.clamp(minX(), 0, target);
});

function frame() {
  stripX += (target - stripX) * STRIP_LERP;
  track.style.transform = `translate3d(${stripX.toFixed(2)}px, 0, 0)`;

  active = Math.round(gsap.utils.clamp(0, FRAME_COUNT - 1, (viewW / 2 - stripX - THUMB_W / 2) / STEP));
  shown += (active - shown) * VIEW_LERP;
  const blur = Math.min(BLUR_MAX, Math.abs(active - shown) * BLUR_GAIN);
  const next = blur > 0.4 ? `blur(${blur.toFixed(1)}px)` : '';
  if (next !== blurStyle) {
    canvas.style.filter = next;
    blurStyle = next;
  }

  const near = Math.round(shown);
  if (near !== drawn && frames[near].complete && frames[near].naturalWidth) {
    drawn = near;
    ctx.fillStyle = '#101114';
    ctx.fillRect(0, 0, cw, ch);
    drawCover(frames[near]);
    indexEl.textContent = String(near + 1).padStart(2, '0');
    degEl.textContent = `${Math.round((near / (FRAME_COUNT - 1)) * 360)}\u00B0`;
    thumbs.forEach((t, i) => t.classList.toggle('is-near', Math.abs(i - active) <= 1));
  }

  cursor.style.transform = `translate3d(${(stripX + active * STEP).toFixed(2)}px, 0, 0)`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
