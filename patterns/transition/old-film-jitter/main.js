/**
 * Old film jitter and weave transition.
 *
 * Combines 24fps-stepped gate weave (x, y and rotation micro-jitter), a rolling dark frame-line
 * splice bar and a 2D canvas overlay of vertical film scratches, dust specks and projector lamp
 * flicker while swapping between two archival cinema views.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.2; // seconds for the full film-splice transition
const WEAVE_X = 14; // peak horizontal gate weave in px
const WEAVE_Y = 22; // peak vertical frame jitter in px
const WEAVE_ROT = 1.1; // peak gate rotation weave in degrees
const SCRATCH_COUNT = 9; // vertical film scratches drawn at peak
const DUST_COUNT = 28; // dust specks per stepped frame
const FPS = 24; // film cadence for stepped jitter
// ---------------------------------------------------------------------------------------------

const projector = document.querySelector('.projector');
const gate = document.querySelector('[data-gate]');
const reels = [...document.querySelectorAll('[data-reel]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const spliceBar = document.querySelector('[data-splice]');
const counterEl = document.querySelector('[data-counter]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let activeIndex = 0;
let busy = false;
let width = 1;
let height = 1;

function resize() {
  width = Math.max(1, projector.clientWidth);
  height = Math.max(1, projector.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

new ResizeObserver(resize).observe(projector);
resize();

function hash(n) {
  const x = Math.sin(n * 91.3 + 217.9) * 43758.5453;
  return x - Math.floor(x);
}

function renderFilmArtifacts(progress, frameStep) {
  ctx.clearRect(0, 0, width, height);
  if (progress <= 0 || progress >= 1) return;

  const intensity = Math.pow(Math.sin(progress * Math.PI), 0.7);

  // Warm projector lamp flicker & vignette.
  const flicker = (hash(frameStep * 13.7) - 0.5) * 0.24 * intensity;
  const vignette = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.25,
    width * 0.5,
    height * 0.5,
    Math.hypot(width * 0.5, height * 0.5),
  );
  vignette.addColorStop(0, `rgba(255, 224, 170, ${Math.max(0, flicker)})`);
  vignette.addColorStop(1, `rgba(8, 6, 4, ${0.58 * intensity})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  // Vertical emulsion scratches.
  for (let i = 0; i < SCRATCH_COUNT; i++) {
    const x = hash(frameStep * 5.1 + i * 17.3) * width;
    const alpha = (0.18 + hash(frameStep * 9.3 + i * 3.1) * 0.35) * intensity;
    ctx.strokeStyle = i % 2 === 0
      ? `rgba(255, 244, 220, ${alpha})`
      : `rgba(20, 14, 10, ${alpha * 1.1})`;
    ctx.lineWidth = 0.8 + hash(i * 11.7) * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (hash(frameStep + i) - 0.5) * 5, height);
    ctx.stroke();
  }

  // Dust specks & hair marks.
  for (let i = 0; i < DUST_COUNT; i++) {
    const x = hash(frameStep * 29.1 + i * 7.9) * width;
    const y = hash(frameStep * 17.7 + i * 11.3) * height;
    const r = 0.8 + hash(frameStep * 3.7 + i * 5.3) * 2.4;
    ctx.fillStyle = i % 3 === 0
      ? `rgba(255, 245, 226, ${0.42 * intensity})`
      : `rgba(18, 14, 10, ${0.45 * intensity})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function transitionTo(nextIndex) {
  if (busy || nextIndex === activeIndex) return;
  busy = true;

  const fromReel = reels[activeIndex];
  const toReel = reels[nextIndex];
  const state = { p: 0 };
  let swapped = false;

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      const p = state.p;
      const frameStep = Math.floor(p * DURATION * FPS);
      const intensity = Math.pow(Math.sin(p * Math.PI), 0.75);

      if (!swapped && p >= 0.5) {
        swapped = true;
        fromReel.classList.remove('is-active');
        toReel.classList.add('is-active');
      }

      // Stepped 24fps gate weave and vertical jump.
      const wx = (hash(frameStep * 11.1) - 0.5) * 2 * WEAVE_X * intensity;
      const wy = (hash(frameStep * 23.3) - 0.5) * 2 * WEAVE_Y * intensity;
      const wrot = (hash(frameStep * 37.7) - 0.5) * 2 * WEAVE_ROT * intensity;
      const brightness = 1 + (hash(frameStep * 7.9) - 0.5) * 0.32 * intensity;

      gsap.set(gate, {
        x: wx,
        y: wy,
        rotation: wrot,
        scale: 1 + 0.03 * intensity,
        filter: `sepia(${(0.35 * intensity).toFixed(2)}) brightness(${brightness.toFixed(2)})`,
      });

      // Dark horizontal frame-line splice bar rolling across the viewport.
      const barTop = -12 + p * 124;
      gsap.set(spliceBar, { y: `${barTop}vh` });

      counterEl.textContent = `24 FPS · FRAME ${String(frameStep + 1).padStart(3, '0')}`;
      renderFilmArtifacts(p, frameStep);
    },
    onComplete() {
      gsap.set(gate, { x: 0, y: 0, rotation: 0, scale: 1, filter: 'none' });
      gsap.set(spliceBar, { y: '-12vh' });
      ctx.clearRect(0, 0, width, height);
      activeIndex = nextIndex;
      counterEl.textContent = activeIndex === 0 ? '24 FPS · PLATE I' : '24 FPS · PLATE II';
      busy = false;
    },
  });
}

triggers.forEach((button) => {
  button.addEventListener('click', () => {
    transitionTo(activeIndex === 0 ? 1 : 0);
  });
});
