/**
 * Audio Reactive Bars.
 *
 * A 48-band spectrum analyzer driven by a deterministic multi-band synthetic audio signal:
 * sub-bass kick impulses, drifting melodic formant swells and crisp high-frequency shimmer.
 * Evaluating both bar energy and windowed peak-hold caps directly from wall-clock time keeps
 * the animation vivid and consistent across frame rates.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BAR_COUNT = 48; // number of frequency bands across the console
const BPM = 122; // synthetic beat tempo
const GAP_RATIO = 0.24; // horizontal gap fraction between adjacent bars
const SEGMENT_HEIGHT = 8; // vertical height of each LED cell in pixels
const SEGMENT_GAP = 3; // vertical spacing between LED cells in pixels
const PEAK_WINDOW = 0.55; // seconds the peak-hold marker remembers recent maxima
const REFLECTION_ALPHA = 0.22; // opacity of the mirrored console reflection
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lufsReadout = document.querySelector('[data-lufs]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

// Precompute band colors across warm coral -> amber gold -> luminous teal.
const bandColors = new Array(BAR_COUNT);
for (let i = 0; i < BAR_COUNT; i++) {
  const t = i / (BAR_COUNT - 1);
  let r;
  let g;
  let b;
  if (t < 0.5) {
    const u = t * 2;
    r = Math.round(255 + (255 - 255) * u);
    g = Math.round(98 + (209 - 98) * u);
    b = Math.round(62 + (102 - 62) * u);
  } else {
    const u = (t - 0.5) * 2;
    r = Math.round(255 + (61 - 255) * u);
    g = Math.round(209 + (232 - 209) * u);
    b = Math.round(102 + (196 - 102) * u);
  }
  bandColors[i] = `rgb(${r}, ${g}, ${b})`;
}

// Evaluate synthetic audio energy [0..1] for band index at time t (seconds).
function sampleBand(bandIndex, t) {
  const f = bandIndex / (BAR_COUNT - 1);
  const beatDur = 60 / BPM;
  const beatNum = Math.floor(t / beatDur);
  const beatPhase = (t % beatDur) / beatDur;

  // Sub-bass kick drum on every beat
  const kickEnv = Math.exp(-beatPhase * 5.8);
  const subBell = Math.exp(-(((f - 0.1) / 0.13) ** 2));
  const kick = kickEnv * subBell * 0.85;

  // Snare / mid punch on alternate beats
  const snarePhase = ((t + beatDur * 0.5) % (beatDur * 2)) / (beatDur * 2);
  const snareEnv = Math.exp(-snarePhase * 9.5);
  const snareBell = Math.exp(-(((f - 0.48) / 0.22) ** 2));
  const snare = snareEnv * snareBell * 0.58;

  // Sweeping synth formant peaks travelling across the spectrum
  const formantA = 0.28 + 0.36 * (0.5 + 0.5 * Math.sin(t * 1.15));
  const formantB = 0.72 + 0.18 * Math.cos(t * 1.7 + 1.2);
  const synthA = Math.exp(-(((f - formantA) / 0.11) ** 2)) * (0.52 + 0.28 * Math.sin(t * 3.4));
  const synthB = Math.exp(-(((f - formantB) / 0.12) ** 2)) * (0.4 + 0.32 * Math.cos(t * 2.6 + beatNum));

  // Crisp hi-hat shimmer in upper bands
  const hatPhase = (t % (beatDur * 0.25)) / (beatDur * 0.25);
  const hatEnv = Math.exp(-hatPhase * 7.5);
  const hatMask = Math.max(0, (f - 0.62) / 0.38);
  const shimmer = hatEnv * hatMask * (0.38 + 0.24 * Math.sin(bandIndex * 1.9 + t * 11));

  // Subtle harmonic ripple across neighboring bands
  const ripple = 0.1 + 0.09 * Math.sin(bandIndex * 0.55 - t * 4.8) * Math.cos(bandIndex * 0.23 + t * 2.1);

  return Math.max(0.05, Math.min(1, kick + snare + synthA + synthB + shimmer + ripple));
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  // Offset start so frame 0 lands right on an energetic musical phrase.
  const t = now + 0.62;

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0b0d13';
  ctx.fillRect(0, 0, width, height);

  const padX = width * 0.06;
  const chartW = width - padX * 2;
  const topY = height * 0.33;
  const baseY = height * 0.78;
  const maxBarH = baseY - topY;
  const reflH = height * 0.11;

  // Calibrated dB reference grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(155, 165, 184, 0.42)';
  ctx.textAlign = 'right';
  const dbMarks = ['0 dB', '−6', '−12', '−24', '−48'];
  for (let i = 0; i < dbMarks.length; i++) {
    const y = topY + (i / (dbMarks.length - 1)) * maxBarH;
    ctx.beginPath();
    ctx.moveTo(padX, Math.round(y) + 0.5);
    ctx.lineTo(padX + chartW, Math.round(y) + 0.5);
    ctx.stroke();
    ctx.fillText(dbMarks[i], padX - 10, y + 3);
  }

  const slotW = chartW / BAR_COUNT;
  const barW = Math.max(4, slotW * (1 - GAP_RATIO));
  const cellStep = SEGMENT_HEIGHT + SEGMENT_GAP;
  const maxCells = Math.max(6, Math.floor(maxBarH / cellStep));

  let energySum = 0;

  for (let i = 0; i < BAR_COUNT; i++) {
    const level = sampleBand(i, t);
    energySum += level;

    // Peak-hold computed over a short trailing window so caps hang and drift down cleanly.
    let peak = level;
    for (let s = 1; s <= 5; s++) {
      const dt = (s / 5) * PEAK_WINDOW;
      const past = sampleBand(i, t - dt) - dt * 0.24;
      if (past > peak) peak = past;
    }

    const x = padX + i * slotW + (slotW - barW) * 0.5;
    const activeCells = Math.max(1, Math.round(level * maxCells));
    const color = bandColors[i];

    // Dim unlit LED track for studio hardware realism
    ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
    for (let c = activeCells; c < maxCells; c++) {
      const cy = baseY - (c + 1) * cellStep + SEGMENT_GAP;
      ctx.fillRect(x, cy, barW, SEGMENT_HEIGHT);
    }

    // Lit segmented cells
    ctx.fillStyle = color;
    for (let c = 0; c < activeCells; c++) {
      const cy = baseY - (c + 1) * cellStep + SEGMENT_GAP;
      const ratio = c / maxCells;
      ctx.globalAlpha = 0.52 + ratio * 0.48;
      ctx.fillRect(x, cy, barW, SEGMENT_HEIGHT);
    }

    // Crisp white-hot peak-hold cap
    const peakCell = Math.min(maxCells - 1, Math.max(activeCells, Math.round(peak * maxCells)));
    const peakY = baseY - (peakCell + 1) * cellStep + SEGMENT_GAP;
    ctx.globalAlpha = 0.96;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, peakY, barW, Math.max(3, SEGMENT_HEIGHT * 0.45));

    // Soft mirrored reflection below the console baseline
    const reflBarH = level * reflH;
    ctx.globalAlpha = REFLECTION_ALPHA;
    ctx.fillStyle = color;
    ctx.fillRect(x, baseY + 6, barW, reflBarH);
  }

  // Console horizon rule
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(padX, baseY + 2, chartW, 1);

  const avg = energySum / BAR_COUNT;
  const lufs = -14 + avg * 11.2;
  lufsReadout.textContent = `${lufs.toFixed(1)} LUFS`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
