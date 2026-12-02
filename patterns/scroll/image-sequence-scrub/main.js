/**
 * Image sequence scrub. Forty-eight stills are painted to a canvas; a ScrollTrigger pins the scene
 * and scrubs a playhead from the first frame to the last, so scroll position is frame number.
 * Frames load a spread-out few at a time, so any scroll position can show the nearest frame that
 * has already arrived long before the whole sequence is in memory.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_COUNT = 48;
const SCRUB = 0.6; // seconds the playhead lags behind the scroll
const PIN_LENGTH = 3; // viewports of scroll the scene stays pinned
const CONCURRENCY = 6; // frames loading at once
const MAX_DPR = 1.5;
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const canvas = document.querySelector('[data-canvas]');
const context = canvas.getContext('2d');
const frameReadout = document.querySelector('[data-frame]');
const fill = document.querySelector('[data-fill]');
const phases = [...document.querySelectorAll('.phases li')];
const frameSrc = (index) => `/assets/sequence/frame-${String(index).padStart(3, '0')}.jpg`;

const frames = new Array(FRAME_COUNT);
let wanted = 0;
let drawn = -1;

const nearest = (index) => {
  for (let step = 0; step < FRAME_COUNT; step += 1) {
    if (frames[index - step]) return index - step;
    if (frames[index + step]) return index + step;
  }
  return -1;
};

const paint = () => {
  const index = nearest(wanted);
  const image = frames[index];
  if (!image || index === drawn) return;
  drawn = index;
  const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight); // cover
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
};

const resize = () => {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.max(1, Math.round(rect.width * ratio));
  canvas.height = Math.max(1, Math.round(rect.height * ratio));
  drawn = -1;
  paint();
};
new ResizeObserver(resize).observe(canvas);

// Ends first, then halves, quarters and so on: a partly loaded sequence already scrubs smoothly.
const order = [0, FRAME_COUNT - 1];
for (let stride = FRAME_COUNT / 2; stride >= 1; stride = Math.floor(stride / 2)) {
  for (let index = stride; index < FRAME_COUNT - 1; index += stride) {
    if (!order.includes(index)) order.push(index);
  }
}
let next = 0;
let loading = 0;
const load = () => {
  while (next < order.length && loading < CONCURRENCY) {
    const index = order[next];
    next += 1;
    loading += 1;
    const image = new Image();
    image.decoding = 'async';
    const settle = () => {
      loading -= 1;
      if (image.naturalWidth) {
        frames[index] = image;
        paint();
      }
      load();
    };
    image.onload = image.onerror = settle;
    image.src = frameSrc(index);
  }
};
load();

const pad = (value) => String(value).padStart(3, '0');
const playhead = { frame: 0 };
gsap.to(playhead, {
  frame: FRAME_COUNT - 1,
  ease: 'none',
  onUpdate() {
    wanted = Math.round(playhead.frame);
    paint();
    frameReadout.textContent = pad(wanted + 1);
    gsap.set(fill, { scaleX: playhead.frame / (FRAME_COUNT - 1) });
    const phase = Math.min(phases.length - 1, Math.floor((playhead.frame / (FRAME_COUNT - 1)) * phases.length));
    phases.forEach((item, index) => item.classList.toggle('is-on', index === phase));
  },
  scrollTrigger: {
    trigger: scene,
    start: 'top top',
    end: () => `+=${window.innerHeight * PIN_LENGTH}`,
    pin: true,
    scrub: SCRUB,
    anticipatePin: 1,
    invalidateOnRefresh: true,
  },
});
