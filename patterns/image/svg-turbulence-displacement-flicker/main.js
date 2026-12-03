/**
 * SVG Turbulence Displacement Flicker.
 * Drives an SVG <feTurbulence> + <feDisplacementMap> filter on a wall-clock cycle with
 * distinct shimmer, horizontal scanline tear, and coarse noise burst phases so the flicker
 * stays rhythmic and unmistakable across frames. Clicking the monitor injects an extra surge.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SEC = 2.7; // full flicker cycle duration in seconds
const SEED_FPS = 14; // noise seed steps per second during bursts
const BASE_SCALE = 12; // subtle idle static displacement (px)
const PEAK_SCALE = 86; // peak tear displacement during signal surge (px)
const BASE_FREQ_X = 0.008; // low X frequency creates wide horizontal scanline slices
const BASE_FREQ_Y = 0.13; // higher Y frequency stacks tight scanline bands
// ---------------------------------------------------------------------------------------------

const turb = document.querySelector('#turb');
const disp = document.querySelector('#disp');
const scaleOut = document.querySelector('[data-scale]');
const freqOut = document.querySelector('[data-freq]');
const seedOut = document.querySelector('[data-seed]');
const statusOut = document.querySelector('[data-status]');
const dot = document.querySelector('[data-dot]');
const screen = document.querySelector('[data-screen]');

let manualSurge = 0;
let lastFrame = performance.now();

screen.addEventListener('pointerdown', () => {
  manualSurge = 1;
});

function sampleSignal(elapsedSec) {
  const phase = (elapsedSec % CYCLE_SEC) / CYCLE_SEC;
  const seed = (Math.floor(elapsedSec * SEED_FPS) % 48) + 1;

  // Three distinct envelopes across the 2.7s cycle so 0.7s-spaced frames always show clear contrast:
  // 0.00-0.32: tight low-amplitude shimmer
  // 0.32-0.66: sharp horizontal scanline tear surge
  // 0.66-1.00: medium coarse blocky interference recovery
  let scale;
  let fx;
  let fy;
  let label;

  if (phase < 0.32) {
    const k = phase / 0.32;
    scale = BASE_SCALE + Math.sin(k * Math.PI * 3) * 5;
    fx = BASE_FREQ_X;
    fy = BASE_FREQ_Y * (0.7 + 0.3 * k);
    label = 'SYNC DRIFT';
  } else if (phase < 0.66) {
    const k = (phase - 0.32) / 0.34;
    const burst = Math.sin(k * Math.PI);
    scale = 34 + burst * (PEAK_SCALE - 34);
    fx = 0.012 + burst * 0.014;
    fy = 0.22 + burst * 0.14;
    label = 'SIGNAL TEAR';
  } else {
    const k = (phase - 0.66) / 0.34;
    const wave = 0.5 + 0.5 * Math.cos(k * Math.PI * 2);
    scale = 28 + wave * 24;
    fx = 0.036 + wave * 0.022;
    fy = 0.048 + wave * 0.035;
    label = 'NOISE RECOVERY';
  }

  if (manualSurge > 0.02) {
    scale += manualSurge * 45;
    fy += manualSurge * 0.16;
    label = 'MANUAL SURGE';
  }

  return { scale, fx, fy, seed, label };
}

function update(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  manualSurge *= Math.exp(-3.2 * dt);

  const elapsed = now / 1000;
  const { scale, fx, fy, seed, label } = sampleSignal(elapsed);

  turb.setAttribute('baseFrequency', `${fx.toFixed(4)} ${fy.toFixed(4)}`);
  turb.setAttribute('seed', String(seed));
  disp.setAttribute('scale', scale.toFixed(1));

  scaleOut.textContent = `${Math.round(scale)}px`;
  freqOut.textContent = fy.toFixed(3);
  seedOut.textContent = String(seed).padStart(2, '0');
  statusOut.textContent = label;
  dot.style.opacity = scale > 40 ? '1' : '0.45';

  requestAnimationFrame(update);
}

requestAnimationFrame(update);
