/**
 * Audio player progress line with a draggable playhead, synchronized waveform bars,
 * elapsed/remaining time readouts, and chapter markers.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION_SEC = 264; // total track length in seconds (4:24)
const INITIAL_PROGRESS = 0.2; // starting playhead position (0..1)
const BAR_COUNT = 48; // number of waveform bars above the progress line
const SEEK_DURATION = 0.35; // seconds for click-to-seek easing
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const fill = document.querySelector('[data-fill]');
const playhead = document.querySelector('[data-playhead]');
const tooltip = document.querySelector('[data-tooltip]');
const elapsedEl = document.querySelector('[data-elapsed]');
const remainingEl = document.querySelector('[data-remaining]');
const chapterLabel = document.querySelector('[data-chapter-label]');
const barsWrap = document.querySelector('[data-bars]');
const playBtn = document.querySelector('[data-play]');
const chapters = [...document.querySelectorAll('[data-chapter]')];

const CHAPTER_STOPS = [
  { start: 0, label: '01 · Tape Intro' },
  { start: 0.34, label: '02 · Glass Harmonics' },
  { start: 0.68, label: '03 · Coda & Decay' },
];

// Deterministic waveform heights so the player looks real and stays consistent.
const bars = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const t = i / (BAR_COUNT - 1);
  const wave =
    0.35 +
    0.35 * Math.sin(t * Math.PI * 5.2) * Math.sin(t * Math.PI * 5.2) +
    0.25 * Math.cos(t * Math.PI * 13 + 0.7) * Math.cos(t * Math.PI * 13 + 0.7);
  const height = Math.max(18, Math.min(100, Math.round(wave * 100)));
  const el = document.createElement('div');
  el.className = 'bar';
  el.style.height = `${height}%`;
  barsWrap.appendChild(el);
  bars.push(el);
}

const state = { progress: INITIAL_PROGRESS, playing: false };
let dragging = false;
let dragStartX = 0;
let dragStartProgress = 0;

function formatTime(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = String(s % 60).padStart(2, '0');
  return `${m}:${rem}`;
}

function render(p) {
  const clamped = Math.max(0, Math.min(1, p));
  const trackWidth = track.clientWidth || 1;
  const x = clamped * trackWidth;

  gsap.set(fill, { scaleX: clamped });
  gsap.set(playhead, { x });

  const currentSec = clamped * DURATION_SEC;
  const timeText = formatTime(currentSec);
  elapsedEl.textContent = timeText;
  tooltip.textContent = timeText;
  remainingEl.textContent = `-${formatTime(DURATION_SEC - currentSec)}`;
  playhead.setAttribute('aria-valuenow', String(Math.round(currentSec)));

  const litCount = Math.round(clamped * BAR_COUNT);
  bars.forEach((bar, idx) => bar.classList.toggle('played', idx < litCount));

  let activeIdx = 0;
  for (let i = 0; i < CHAPTER_STOPS.length; i++) {
    if (clamped >= CHAPTER_STOPS[i].start) activeIdx = i;
  }
  chapterLabel.textContent = CHAPTER_STOPS[activeIdx].label;
  chapters.forEach((btn, idx) => btn.classList.toggle('active', idx === activeIdx));
}

function seekTo(targetProgress, animate = true) {
  const clamped = Math.max(0, Math.min(1, targetProgress));
  gsap.killTweensOf(state);
  if (!animate) {
    state.progress = clamped;
    render(state.progress);
    return;
  }
  gsap.to(state, {
    progress: clamped,
    duration: SEEK_DURATION,
    ease: 'power3.out',
    onUpdate: () => render(state.progress),
  });
}

playhead.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  dragging = true;
  dragStartX = e.clientX;
  dragStartProgress = state.progress;
  playhead.classList.add('dragging');
  gsap.killTweensOf(state);
  gsap.to(playhead, { scale: 1.18, duration: 0.18, ease: 'power2.out' });
  playhead.setPointerCapture?.(e.pointerId);
});

window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const width = track.clientWidth || 1;
  const delta = (e.clientX - dragStartX) / width;
  state.progress = Math.max(0, Math.min(1, dragStartProgress + delta));
  render(state.progress);
});

window.addEventListener('pointerup', () => {
  if (!dragging) return;
  dragging = false;
  playhead.classList.remove('dragging');
  gsap.to(playhead, { scale: 1, duration: 0.22, ease: 'power2.out' });
});

track.addEventListener('pointerdown', (e) => {
  if (e.target === playhead || playhead.contains(e.target)) return;
  const rect = track.getBoundingClientRect();
  seekTo((e.clientX - rect.left) / rect.width, true);
});

chapters.forEach((btn) => {
  btn.addEventListener('click', () => {
    seekTo(Number(btn.dataset.start), true);
  });
});

playBtn.addEventListener('click', () => {
  state.playing = !state.playing;
  playBtn.innerHTML = state.playing
    ? '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
});

let lastTick = performance.now();
function tick(now) {
  const dt = (now - lastTick) / 1000;
  lastTick = now;
  if (state.playing && !dragging) {
    state.progress = (state.progress + dt / DURATION_SEC) % 1;
    render(state.progress);
  }
  requestAnimationFrame(tick);
}

window.addEventListener('resize', () => render(state.progress));
render(state.progress);
requestAnimationFrame(tick);
