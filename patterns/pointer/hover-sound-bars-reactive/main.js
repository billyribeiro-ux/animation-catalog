/**
 * Reactive sound bars. Sixty-four waveform bars idle with a slow, low shimmer. When the
 * pointer crosses the player, a shared energy value ramps up: every bar dances faster
 * and taller, and a Gaussian bump centred on the cursor's bar adds height that ripples
 * outward to its neighbours with a travelling wave. The bump centre itself chases the
 * pointer, so moving across the player drags the swell with it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const N = 64; // bars in the waveform
const BUMP = 0.62; // extra height at the centre of the bump while hovered
const SIGMA = 5.5; // bars; width of the bump — neighbours share it, far bars don't
const SPEED_MULT = 1.7; // how much faster the bars dance while hovered
const AMP_MULT = 0.9; // how much taller the whole waveform stands while hovered
const ENERGY_EASE = 0.07; // 0-1 per frame ramp of the hover energy in and out
const RIPPLE_SPEED = 6.5; // rad/s of the travelling wave through the bump
// ---------------------------------------------------------------------------------------------

const player = document.querySelector('[data-player]');
const wave = document.querySelector('[data-wave]');
const played = document.querySelector('[data-played]');
const playhead = document.querySelector('[data-head]');
const peakEl = document.querySelector('[data-peak]');

const bars = [];
const phase = [];
const speed = [];
const height = [];
for (let i = 0; i < N; i++) {
  const bar = document.createElement('div');
  bar.className = 'bar';
  wave.appendChild(bar);
  bars.push(bar);
  phase.push(Math.random() * Math.PI * 2);
  speed.push(0.75 + Math.random() * 0.8);
  height.push(0.2);
}

let energy = 0;
let energyTarget = 0;
let bump = N / 2;
let bumpTarget = N / 2;
let waveRect = null;

function measure() {
  waveRect = wave.getBoundingClientRect();
}

player.addEventListener('pointerenter', (event) => {
  measure();
  energyTarget = 1;
  bumpTarget = indexAt(event.clientX);
});

player.addEventListener('pointermove', (event) => {
  if (!waveRect) measure();
  energyTarget = 1;
  bumpTarget = indexAt(event.clientX);
});

player.addEventListener('pointerleave', () => {
  energyTarget = 0;
});

function indexAt(clientX) {
  const x = clientX - waveRect.left;
  return Math.max(0, Math.min(N - 1, (x / Math.max(waveRect.width, 1)) * N));
}

const DURATION = 252; // seconds of track, for the ambient playhead drift
let last = performance.now();
let peakTick = 0;

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  energy += (energyTarget - energy) * ENERGY_EASE;
  bump += (bumpTarget - bump) * 0.16;

  const sMult = 1 + SPEED_MULT * energy;
  let peak = 0.12;
  for (let i = 0; i < N; i++) {
    const base =
      0.16 +
      0.15 * Math.sin(t * speed[i] * 2 * sMult + phase[i]) +
      0.07 * Math.sin(t * speed[i] * 3.9 * sMult + phase[i] * 2.3);
    const d = (i - bump) / SIGMA;
    const gaussian = Math.exp(-(d * d));
    const v =
      base * (1 + AMP_MULT * energy) +
      energy * (BUMP * gaussian * (0.72 + 0.28 * Math.sin(t * RIPPLE_SPEED - d * 1.4)) + 0.14 * energy);
    const clamped = Math.max(0.08, Math.min(1, v));
    height[i] += (clamped - height[i]) * 0.3;
    bars[i].style.transform = `scaleY(${height[i].toFixed(3)})`;
    if (height[i] > peak) peak = height[i];
  }

  // Ambient drift so the deck is alive even before the pointer arrives.
  const progress = ((t * 0.5) % DURATION) / DURATION;
  played.style.transform = `scaleX(${(0.26 + progress * 0.1).toFixed(4)})`;
  playhead.style.left = `${((0.26 + progress * 0.1) * 100).toFixed(2)}%`;

  // A cheap readout, refreshed every few frames rather than every frame.
  if (++peakTick % 8 === 0) {
    const db = -3 - (1 - peak) * 15;
    peakEl.textContent = `${db.toFixed(1)} dB`.replace('-', '−');
  }

  requestAnimationFrame(frame);
}

measure();
requestAnimationFrame(frame);

window.addEventListener('resize', measure);
