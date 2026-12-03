/**
 * Frame-sequence scrub: 48 rendered frames of a turning chrome form are preloaded and drawn
 * to a fixed, full-viewport canvas. Scroll progress picks the frame — round(progress ×
 * last index) — so the scrollbar becomes a video playhead and the page never plays by
 * itself: it only ever shows the frame the scroll asks for.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_COUNT = 48; // frames in /assets/sequence (frame-000 … frame-047)
const FADE_OUT = 0.14; // share of the runway over which the headline exits
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const head = document.querySelector('[data-head]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

function size() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw();
}

// Preload the whole sequence; each finished load re-runs draw() so the first ready frame
// appears immediately and later loads only matter once progress reaches them.
const frames = [];
let loaded = 0;
for (let index = 0; index < FRAME_COUNT; index++) {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    loaded++;
    draw();
  };
  img.src = `/assets/sequence/frame-${String(index).padStart(3, '0')}.jpg`;
  frames.push(img);
}

let progress = 0;
let drawn = -1;

function draw() {
  if (loaded === 0) return;
  const index = Math.min(FRAME_COUNT - 1, Math.round(progress * (FRAME_COUNT - 1)));
  if (index === drawn) return;
  const img = frames[index];
  if (!img.complete || !img.naturalWidth) {
    img.addEventListener('load', draw, { once: true });
    return;
  }
  drawn = index;
  const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
  readout.textContent = String(index).padStart(3, '0');
  gsap.set(fill, { scaleX: progress });
}

ScrollTrigger.create({
  trigger: '[data-run]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
    draw();
  },
});

gsap.to(head, {
  autoAlpha: 0,
  yPercent: -20,
  ease: 'none',
  scrollTrigger: { trigger: '[data-run]', start: 'top top', end: `${FADE_OUT * 100}% top`, scrub: true },
});

size();
window.addEventListener('resize', size);
