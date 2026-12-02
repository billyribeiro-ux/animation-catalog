/**
 * Striped linear progress bar.
 *
 * Diagonal 45-degree stripes translate continuously by one exact 40px tile width inside
 * each clipped progress fill while a looping GSAP timeline advances the master bar and
 * three phased pipeline stages from initial warm state through completion.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRIPE_PERIOD = 40; // px horizontal repeat period matching background-size: 40px 40px
const STRIPE_DURATION = 0.85; // seconds for the diagonal stripes to shift one full period
const CYCLE_DURATION = 4.2; // seconds to progress from INITIAL_PCT to 100%
const REPEAT_DELAY = 3.2; // seconds to hold the completed 100% state before restarting
const INITIAL_PCT = 14; // starting fill percentage so stripes are clearly visible on frame 0
const TOTAL_MB = 840;
// ---------------------------------------------------------------------------------------------

const mainFill = document.querySelector('[data-main-fill]');
const mainBar = document.querySelector('[data-main-bar]');
const mainPctEl = document.querySelector('[data-main-pct]');
const statusEl = document.querySelector('[data-status]');
const bytesEl = document.querySelector('[data-bytes]');
const rateEl = document.querySelector('[data-rate]');
const etaEl = document.querySelector('[data-eta]');
const pauseBtn = document.querySelector('[data-pause]');
const restartBtn = document.querySelector('[data-restart]');

const stageFills = [0, 1, 2].map((i) => document.querySelector(`[data-stage-fill="${i}"]`));
const stagePcts = [0, 1, 2].map((i) => document.querySelector(`[data-stage-pct="${i}"]`));
const stripeLayers = [...document.querySelectorAll('[data-stripes]')];

// Continuous seamless barber-pole stripe motion on every bar.
const stripeTween = gsap.to(stripeLayers, {
  x: STRIPE_PERIOD,
  duration: STRIPE_DURATION,
  ease: 'none',
  repeat: -1,
});

// Phased stage progress curves derived from master progress (0..100).
const STAGE_WINDOWS = [
  [0, 46],
  [26, 78],
  [56, 100],
];

const state = { pct: INITIAL_PCT };

function renderProgress() {
  const p = state.pct;
  const rounded = Math.round(p);
  mainFill.style.width = `${p.toFixed(2)}%`;
  mainBar.setAttribute('aria-valuenow', String(rounded));
  mainPctEl.textContent = `${rounded}%`;

  const done = rounded >= 100;
  statusEl.textContent = done ? 'Verified' : p > 68 ? 'Propagating' : p > 36 ? 'Compressing' : 'Transcoding';
  statusEl.classList.toggle('is-done', done);

  const mb = Math.round((p / 100) * TOTAL_MB);
  const rate = done ? 0 : 48.5 + Math.sin(p * 0.19) * 8.4;
  const rem = done ? 0 : ((100 - p) / 100) * 14.5;
  bytesEl.textContent = `${mb} / ${TOTAL_MB} MB`;
  rateEl.textContent = done ? 'Complete' : `${rate.toFixed(1)} MB/s`;
  etaEl.textContent = done ? '0.0s' : `${rem.toFixed(1)}s`;

  STAGE_WINDOWS.forEach(([start, end], i) => {
    const local = gsap.utils.clamp(0, 100, ((p - start) / (end - start)) * 100);
    stageFills[i].style.width = `${local.toFixed(1)}%`;
    stagePcts[i].textContent = local >= 100 ? 'Done' : `${Math.round(local)}%`;
  });
}

const progressTl = gsap.timeline({
  repeat: -1,
  repeatDelay: REPEAT_DELAY,
  onUpdate: renderProgress,
});

progressTl.fromTo(
  state,
  { pct: INITIAL_PCT },
  { pct: 100, duration: CYCLE_DURATION, ease: 'power1.inOut' },
  0
);

// Render initial frame synchronously before first paint.
renderProgress();

let paused = false;
pauseBtn.addEventListener('click', () => {
  paused = !paused;
  progressTl.paused(paused);
  stripeTween.paused(paused);
  pauseBtn.textContent = paused ? 'Resume' : 'Pause';
});

restartBtn.addEventListener('click', () => {
  paused = false;
  pauseBtn.textContent = 'Pause';
  stripeTween.paused(false);
  progressTl.paused(false);
  progressTl.restart();
});
