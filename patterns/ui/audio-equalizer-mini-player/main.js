/**
 * Audio Equalizer Mini Player.
 * Drives 12 harmonic equalizer bars with decaying peak caps, a continuously spinning vinyl
 * platter, and an advancing scrub rail from a single wall-clock loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BAND_COUNT = 12; // number of equalizer frequency columns
const VINYL_DEG_PER_SEC = 58; // platter rotation speed in degrees per second
const TRACK_DURATION_SEC = 228; // displayed track length (03:48)
const SCRUB_RATE = 0.085; // rail progress gained per second for live preview
const PEAK_DECAY = 0.55; // peak-hold fall speed in normalized units per second
// ---------------------------------------------------------------------------------------------

const eqRoot = document.querySelector('[data-eq]');
const vinyl = document.querySelector('[data-vinyl]');
const rail = document.querySelector('[data-rail]');
const railFill = document.querySelector('[data-rail-fill]');
const railThumb = document.querySelector('[data-rail-thumb]');
const elapsedEl = document.querySelector('[data-elapsed]');
const toggleBtn = document.querySelector('[data-toggle]');
const playIcon = document.querySelector('[data-play-icon]');

const bands = Array.from({ length: BAND_COUNT }, (_, idx) => {
  const col = document.createElement('div');
  col.className = 'eq-col';
  const bar = document.createElement('div');
  bar.className = 'eq-bar';
  const peak = document.createElement('div');
  peak.className = 'eq-peak';
  col.append(bar, peak);
  eqRoot.appendChild(col);
  return {
    bar,
    peak,
    peakVal: 0.35,
    freqA: 2.6 + idx * 0.52,
    freqB: 4.3 + ((idx * 7) % 11) * 0.38,
    phase: idx * 0.72,
    weight: 0.75 + 0.25 * Math.sin((idx / (BAND_COUNT - 1)) * Math.PI),
  };
});

let playing = true;
let progress = 0.22;
let vinylAngle = 14;
let lastTime = performance.now();

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(s / 60)).padStart(2, '0');
  const secs = String(s % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function updateRail(value) {
  const clamped = Math.max(0, Math.min(1, value));
  railFill.style.transform = `scaleX(${clamped.toFixed(4)})`;
  railThumb.style.left = `${(clamped * 100).toFixed(2)}%`;
  elapsedEl.textContent = formatTime(clamped * TRACK_DURATION_SEC);
}

rail.addEventListener('pointerdown', (event) => {
  const rect = rail.getBoundingClientRect();
  progress = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  updateRail(progress);
});

toggleBtn.addEventListener('click', () => {
  playing = !playing;
  toggleBtn.setAttribute('aria-label', playing ? 'Pause playback' : 'Resume playback');
  playIcon.innerHTML = playing
    ? '<rect x="3" y="2.5" width="3.5" height="11" rx="1" /><rect x="9.5" y="2.5" width="3.5" height="11" rx="1" />'
    : '<polygon points="4,2 14,8 4,14" />';
});

function tick(nowMs) {
  const dt = Math.min(0.25, Math.max(0.001, (nowMs - lastTime) / 1000));
  lastTime = nowMs;
  const t = nowMs / 1000;

  if (playing) {
    vinylAngle = (vinylAngle + VINYL_DEG_PER_SEC * dt) % 360;
    progress = (progress + SCRUB_RATE * dt) % 1;
  }

  vinyl.style.transform = `rotate(${vinylAngle.toFixed(2)}deg)`;
  updateRail(progress);

  bands.forEach((band) => {
    const energy = playing
      ? (0.48 +
          0.3 * Math.sin(t * band.freqA + band.phase) +
          0.22 * Math.cos(t * band.freqB - band.phase * 1.4)) *
        band.weight
      : 0.1;
    const level = Math.max(0.1, Math.min(0.98, energy));
    band.peakVal = Math.max(level, band.peakVal - PEAK_DECAY * dt);
    band.bar.style.transform = `scaleY(${level.toFixed(3)})`;
    band.peak.style.transform = `translateY(${(-band.peakVal * 60).toFixed(1)}px)`;
  });

  requestAnimationFrame(tick);
}

updateRail(progress);
requestAnimationFrame(tick);
