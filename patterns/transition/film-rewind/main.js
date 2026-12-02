/**
 * Film rewind transition: clamps perforated 35mm sprocket rails around the viewport and
 * whips a multi-frame filmstrip backward through the projector gate while counting down a
 * live SMPTE timecode and drawing vertical projector scratches and motion streaks on canvas.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.95; // total seconds for the full film rewind cut
const GATE_JITTER = 7; // horizontal/vertical gate-weave pixels during peak rewind speed
const SCRATCH_COUNT = 14; // vertical projector scratches and motion lines drawn per frame
const SPROCKET_SPEED = 2400; // pixels the sprocket perforations race through during the run
const TIMECODE_START_SEC = 258.9; // starting timecode in seconds (00:04:18:22)
const TIMECODE_END_SEC = 60.0; // ending timecode in seconds (00:01:00:00)
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const overlay = document.querySelector('[data-overlay]');
const strip = document.querySelector('[data-strip]');
const leftRail = document.querySelector('.sprocket-rail--left');
const rightRail = document.querySelector('.sprocket-rail--right');
const sprockets = [...document.querySelectorAll('[data-sprocket]')];
const timecodeEl = document.querySelector('[data-timecode]');
const hudLabel = document.querySelector('[data-hud-label]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let activeIndex = 0;
let busy = false;

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

resize();
window.addEventListener('resize', resize);

function formatTimecode(totalSeconds) {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const frames = Math.floor((clamped % 1) * 24);
  const pad = (v) => String(v).padStart(2, '0');
  return `00:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

function swapView(nextIndex) {
  views.forEach((view, index) => {
    const active = index === nextIndex;
    view.classList.toggle('is-active', active);
    view.setAttribute('aria-hidden', String(!active));
  });
  activeIndex = nextIndex;
}

function drawScratches(progress, speed) {
  ctx.clearRect(0, 0, width, height);
  if (speed <= 0.02) return;

  const tick = Math.floor(progress * DURATION * 24);

  // Subtle warm projector flicker band inside the gate.
  ctx.fillStyle = `rgba(255, 224, 158, ${0.06 * speed * (0.6 + 0.4 * Math.sin(tick * 3.1))})`;
  ctx.fillRect(76, 0, width - 152, height);

  // Vertical motion blur streaks & emulsion scratches inside the film gate.
  for (let i = 0; i < SCRATCH_COUNT; i++) {
    const hash = Math.sin(tick * 19.31 + i * 91.7) * 43758.5453;
    const u = hash - Math.floor(hash);
    const x = 86 + u * (width - 172);
    const isBright = i % 3 === 0;
    const alpha = (isBright ? 0.36 : 0.22) * speed;
    ctx.strokeStyle = isBright
      ? `rgba(248, 236, 206, ${alpha})`
      : `rgba(12, 10, 8, ${alpha * 1.4})`;
    ctx.lineWidth = isBright ? 1.2 : 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (u - 0.5) * 6, height);
    ctx.stroke();
  }

  // Horizontal high-speed ghosting scanlines across the moving frame.
  ctx.fillStyle = `rgba(255, 248, 232, ${0.08 * speed})`;
  for (let s = 0; s < 5; s++) {
    const y = (((tick * 73 + s * 149) % 100) / 100) * height;
    ctx.fillRect(76, y, width - 152, 2);
  }
}

function transitionTo(nextIndex) {
  if (busy || nextIndex === activeIndex) return;
  busy = true;

  const toOpening = nextIndex === 1;
  const maxTravel = Math.max(1, strip.scrollHeight - height);
  const startY = toOpening ? -maxTravel : 0;
  const endY = toOpening ? 0 : -maxTravel;
  const startTc = toOpening ? TIMECODE_START_SEC : TIMECODE_END_SEC;
  const endTc = toOpening ? TIMECODE_END_SEC : TIMECODE_START_SEC;

  hudLabel.textContent = '◀◀ REW 16×';
  timecodeEl.textContent = formatTimecode(startTc);
  gsap.set(strip, { y: startY });
  gsap.set(overlay, { opacity: 0 });
  gsap.set(leftRail, { xPercent: -100 });
  gsap.set(rightRail, { xPercent: 100 });

  const state = { progress: 0 };
  let swapped = false;

  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      const p = state.progress;

      // Overlay clamps in (0..0.14), runs full rewind (0.14..0.72), releases onto new view (0.72..1).
      let overlayAlpha = 1;
      let railPull = 0;
      if (p < 0.14) {
        const t = p / 0.14;
        overlayAlpha = t;
        railPull = (1 - t) * 100;
      } else if (p > 0.72) {
        const t = (p - 0.72) / 0.28;
        overlayAlpha = Math.max(0, 1 - t * 1.15);
        railPull = t * 100;
      }
      gsap.set(overlay, { opacity: overlayAlpha });
      gsap.set(leftRail, { xPercent: -railPull });
      gsap.set(rightRail, { xPercent: railPull });

      // Smooth cubic S-curve for strip travel across the rewind window.
      const stripP = Math.min(1, p / 0.85);
      const eased = stripP < 0.5 ? 4 * stripP * stripP * stripP : 1 - Math.pow(-2 * stripP + 2, 3) / 2;
      const velocity = Math.sin(stripP * Math.PI);
      const jitterX = Math.sin(p * 110) * GATE_JITTER * velocity;
      const jitterY = Math.cos(p * 94) * GATE_JITTER * 0.6 * velocity;

      gsap.set(strip, {
        y: startY + (endY - startY) * eased + jitterY,
        x: jitterX,
      });

      const sprocketOffset = ((eased * SPROCKET_SPEED) % 84) * (toOpening ? 1 : -1);
      sprockets.forEach((rail) => {
        gsap.set(rail, { y: sprocketOffset });
      });

      timecodeEl.textContent = formatTimecode(startTc + (endTc - startTc) * eased);
      drawScratches(p, velocity * overlayAlpha);

      if (!swapped && p >= 0.48) {
        swapped = true;
        swapView(nextIndex);
      }
    },
    onComplete() {
      ctx.clearRect(0, 0, width, height);
      gsap.set(overlay, { opacity: 0 });
      gsap.set(leftRail, { xPercent: -100 });
      gsap.set(rightRail, { xPercent: 100 });
      gsap.set(strip, { x: 0, y: endY });
      busy = false;
    },
  });
}

triggers.forEach((button) => {
  button.addEventListener('click', () => {
    transitionTo((activeIndex + 1) % views.length);
  });
});
