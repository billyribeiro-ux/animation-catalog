/**
 * Image sequence scrubbed by scroll.
 *
 * Forty-eight frames of a chrome form turning are preloaded, and scroll position is mapped
 * onto a frame index the way a playhead maps onto video: one fixed canvas draws the current
 * frame, a rail tracks progress, and captions swap at each third of the range. The scrub
 * smoothing makes the sequence glide even under fast wheel flicks.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_COUNT = 48; // frames in /assets/sequence
const SCRUB = 0.8; // seconds the playhead lags behind the scroll
const RANGE_VH = 520; // height of the scroll track in vh
// -----------------------------------------------------------------------------------------------

document.querySelector('[data-range]').style.height = `${RANGE_VH}vh`;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const caps = [...document.querySelectorAll('[data-cap]')];
const pad = (n) => String(n).padStart(3, '0');

const frames = [];
for (let i = 0; i < FRAME_COUNT; i++) {
  const image = new Image();
  image.src = `/assets/sequence/frame-${pad(i)}.jpg`;
  frames.push(image);
}

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let vw = 1;
let vh = 1;
let current = -1;

function draw(index) {
  current = index;
  const image = frames[index];
  if (!image || !image.complete || !image.naturalWidth) return;
  const scale = Math.max(vw / image.naturalWidth, vh / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, (vw - w) / 2, (vh - h) / 2, w, h);
}

function size() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  canvas.width = Math.round(vw * DPR);
  canvas.height = Math.round(vh * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(Math.max(0, current));
}

const state = { p: 0 };

function render() {
  const index = Math.round(gsap.utils.clamp(0, 1, state.p) * (FRAME_COUNT - 1));
  if (index !== current) {
    draw(index);
    readout.textContent = `${pad(index)} / ${pad(FRAME_COUNT - 1)}`;
  }
  gsap.set(fill, { scaleX: state.p });
}

gsap.set(caps, { autoAlpha: 0, y: 34 });
gsap.set(caps[0], { autoAlpha: 1, y: 0 });

const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: { trigger: '[data-range]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
tl.to(state, { p: 1, duration: 1, onUpdate: render }, 0)
  .to(caps[0], { autoAlpha: 0, y: -26, duration: 0.07, ease: 'power2.in' }, 0.3)
  .fromTo(caps[1], { autoAlpha: 0, y: 34 }, { autoAlpha: 1, y: 0, duration: 0.07, ease: 'power2.out', immediateRender: false }, 0.37)
  .to(caps[1], { autoAlpha: 0, y: -26, duration: 0.07, ease: 'power2.in' }, 0.63)
  .fromTo(caps[2], { autoAlpha: 0, y: 34 }, { autoAlpha: 1, y: 0, duration: 0.07, ease: 'power2.out', immediateRender: false }, 0.7);

size();
frames[0].addEventListener('load', () => draw(Math.max(0, current)));
window.addEventListener('load', () => draw(Math.max(0, current)));
window.addEventListener('resize', size);
