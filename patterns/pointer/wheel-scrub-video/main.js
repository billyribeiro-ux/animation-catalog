/**
 * Wheel-scrubbed video reel. GSAP Observer captures wheel deltas over the stage and smoothly
 * damps a target progress value that seeks the preloaded video back and forth frame by frame.
 * Hovering without wheel input plays a smooth forward-and-reverse scrub preview across the reel.
 */
import gsap from 'gsap';
import { Observer } from 'gsap/Observer';

gsap.registerPlugin(Observer);

// --- Tunables ---------------------------------------------------------------------------------
const WHEEL_SENSITIVITY = 0.00085; // timeline progress delta per wheel pixel
const DAMPING = 0.14; // interpolation factor toward target scrub position
const TOTAL_FRAMES = 48; // frame count in the turning chrome sequence
const START_PROGRESS = 0.02; // initial frame position before interaction
const AMBIENT_PASS_S = 2.8; // seconds for one forward or reverse hover scrub pass
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const video = document.querySelector('[data-video]');
const ruler = document.querySelector('[data-ruler]');
const ticksEl = document.querySelector('[data-ticks]');
const fillEl = document.querySelector('[data-fill]');
const playheadEl = document.querySelector('[data-playhead]');
const frameEl = document.querySelector('[data-frame]');
const timecodeEl = document.querySelector('[data-timecode]');
const dirEl = document.querySelector('[data-dir]');
const modeEl = document.querySelector('[data-mode]');
const pctEl = document.querySelector('[data-pct]');

for (let i = 0; i <= 48; i++) {
  const tick = document.createElement('span');
  if (i % 6 === 0) tick.className = 'major';
  ticksEl.appendChild(tick);
}

const state = {
  ready: false,
  duration: 1.6,
  progress: START_PROGRESS,
  target: START_PROGRESS,
  lastProgress: START_PROGRESS,
  hovering: false,
  manual: false,
  hoverStart: 0,
  scrubbingRuler: false,
};

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function syncHUD(progress, delta) {
  const frame = Math.min(TOTAL_FRAMES, Math.max(1, Math.round(progress * (TOTAL_FRAMES - 1)) + 1));
  const seconds = progress * state.duration;
  const secs = Math.floor(seconds);
  const hundredths = Math.floor((seconds - secs) * 100);

  frameEl.textContent = String(frame).padStart(2, '0');
  timecodeEl.textContent = `00:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
  fillEl.style.transform = `scaleX(${progress.toFixed(4)})`;
  playheadEl.style.left = `${(progress * 100).toFixed(2)}%`;
  pctEl.textContent = `${String(Math.round(progress * 100)).padStart(3, '0')}%`;

  if (Math.abs(delta) > 0.0005) {
    dirEl.textContent = delta > 0 ? 'SCRUB FWD >>' : '<< SCRUB REV';
  } else {
    dirEl.textContent = state.manual ? 'HOLD FRAME' : 'STAND BY';
  }
}

function seekVideo(progress) {
  if (!state.ready || !Number.isFinite(state.duration) || state.duration <= 0) return;
  const targetTime = clamp01(progress) * Math.max(0.01, state.duration - 0.03);
  if (!video.seeking && Math.abs(video.currentTime - targetTime) > 0.012) {
    video.currentTime = targetTime;
  }
}

function onVideoReady() {
  if (Number.isFinite(video.duration) && video.duration > 0) {
    state.duration = video.duration;
  }
  state.ready = true;
  video.pause();
  seekVideo(state.progress);
  syncHUD(state.progress, 0);
}

video.addEventListener('loadeddata', onVideoReady);

// Fetch into an in-memory Blob URL so frame-accurate currentTime seeking works even on
// static servers that do not advertise HTTP byte-range responses.
async function loadVideoBlob() {
  const candidates = video.canPlayType('video/mp4')
    ? ['/assets/sequence.mp4', '/assets/sequence.webm']
    : ['/assets/sequence.webm', '/assets/sequence.mp4'];
  for (const url of candidates) {
    try {
      const response = await fetch(url);
      if (!response.ok) continue;
      const blob = await response.blob();
      video.src = URL.createObjectURL(blob);
      video.load();
      return;
    } catch {
      // try next format
    }
  }
}
loadVideoBlob();

Observer.create({
  target: stage,
  type: 'wheel,touch',
  preventDefault: true,
  onWheel(self) {
    state.manual = true;
    modeEl.textContent = 'Wheel Scrubbing';
    state.target = clamp01(state.target + self.deltaY * WHEEL_SENSITIVITY);
  },
  onDrag(self) {
    state.manual = true;
    modeEl.textContent = 'Drag Scrubbing';
    state.target = clamp01(state.target - self.deltaX * 0.0022);
  },
});

function setFromRuler(clientX) {
  const rect = ruler.getBoundingClientRect();
  state.manual = true;
  modeEl.textContent = 'Timeline Scrub';
  state.target = clamp01((clientX - rect.left) / Math.max(1, rect.width));
}

ruler.addEventListener('pointerdown', (event) => {
  state.scrubbingRuler = true;
  ruler.setPointerCapture(event.pointerId);
  setFromRuler(event.clientX);
});
ruler.addEventListener('pointermove', (event) => {
  if (state.scrubbingRuler) setFromRuler(event.clientX);
});
ruler.addEventListener('pointerup', (event) => {
  state.scrubbingRuler = false;
  if (ruler.hasPointerCapture(event.pointerId)) ruler.releasePointerCapture(event.pointerId);
});

stage.addEventListener('pointerenter', () => {
  state.hovering = true;
  state.manual = false;
  state.hoverStart = performance.now();
  modeEl.textContent = 'Wheel Scrub Active';
});

stage.addEventListener('pointerleave', () => {
  state.hovering = false;
  if (!state.manual) {
    modeEl.textContent = 'Wheel Scrub Ready';
  }
});

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

syncHUD(state.progress, 0);

function tick(now) {
  if (state.hovering && !state.manual && !state.scrubbingRuler) {
    const elapsed = Math.max(0, (now - state.hoverStart) / 1000);
    const cycle = AMBIENT_PASS_S * 2;
    const t = elapsed % cycle;
    const raw = t < AMBIENT_PASS_S ? t / AMBIENT_PASS_S : 1 - (t - AMBIENT_PASS_S) / AMBIENT_PASS_S;
    const u = raw * 0.65 + easeInOut(raw) * 0.35;
    state.target = START_PROGRESS + (0.94 - START_PROGRESS) * u;
    state.progress = state.target;
  } else {
    state.progress += (state.target - state.progress) * DAMPING;
  }

  const delta = state.progress - state.lastProgress;
  state.lastProgress = state.progress;

  seekVideo(state.progress);
  syncHUD(state.progress, delta);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
