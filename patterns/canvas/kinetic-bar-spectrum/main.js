/**
 * Kinetic bar spectrum. Thirty-two mirrored frequency bands driven by a pure-function layered
 * procedural synth (sub-bass pulse, traveling mid formant filter, and high harmonic shimmer)
 * with trailing peak-hold indicators and warm analog studio metering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BAND_COUNT = 32; // total bars across the symmetric spectrum (16 mirrored pairs)
const BPM = 118; // rhythmic pulse tempo driving bass and arpeggio envelopes
const PEAK_WINDOW = 0.55; // seconds scanned backward to compute each bar's peak-hold cap
const BAR_GAP_RATIO = 0.24; // gap between adjacent bars as a share of slot pitch
const WARMUP = 0.35; // initial clock offset in seconds
const AXIS_Y = 0.62; // baseline height (fraction of viewport height)
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const peakEl = document.querySelector('[data-peak]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let barGradUp = null;
let barGradDown = null;
let bgGlow = null;

// Pure procedural synth spectrum level in [0..1] for symmetric bin index k in [0..HALF-1].
const HALF = BAND_COUNT / 2;
const BEAT_SEC = 60 / BPM;

function sampleBand(k, t) {
  const u = k / (HALF - 1); // 0 = center bass, 1 = outer treble
  const beat = t / BEAT_SEC;
  const beatFrac = beat - Math.floor(beat);

  // 1. Sub-bass kick punch concentrated near center bands.
  const kickEnv = Math.exp(-beatFrac * 5.2);
  const bass = kickEnv * Math.exp(-((u / 0.34) ** 2)) * 0.92;

  // 2. Sweeping resonant mid-formant chord moving back and forth across the spectrum.
  const formantCenter = 0.44 + 0.32 * Math.sin(t * 1.45);
  const formant2 = 0.62 + 0.24 * Math.cos(t * 2.1 + 0.8);
  const swell = 0.62 + 0.38 * Math.sin(t * 1.9 + u * 3.2);
  const mid1 = Math.exp(-(((u - formantCenter) / 0.19) ** 2)) * 0.78 * swell;
  const mid2 = Math.exp(-(((u - formant2) / 0.14) ** 2)) * 0.52 * (0.55 + 0.45 * Math.cos(t * 2.8));

  // 3. Crisp upper-register synth arpeggio ripples.
  const arpPos = ((beat * 2) % 1) * 0.85 + 0.12;
  const arp = Math.exp(-(((u - arpPos) / 0.1) ** 2)) * 0.58 * (0.4 + 0.6 * u);

  // 4. Fine harmonic shimmer so adjacent bars stay distinct and lively.
  const shimmer =
    (0.5 + 0.5 * Math.sin(t * 6.4 + k * 0.95)) * 0.16 +
    (0.5 + 0.5 * Math.cos(t * 4.1 - k * 1.4)) * 0.1;

  return Math.max(0.06, Math.min(1, bass + mid1 + mid2 + arp + shimmer));
}

function samplePeak(k, t) {
  let maxVal = 0;
  for (let s = 0; s <= 6; s++) {
    const dt = (s / 6) * PEAK_WINDOW;
    const val = sampleBand(k, Math.max(0, t - dt)) - dt * 0.34;
    if (val > maxVal) maxVal = val;
  }
  return Math.max(0.08, Math.min(1, maxVal));
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const axis = height * AXIS_Y;
  const maxUp = height * 0.36;
  const maxDown = height * 0.18;

  barGradUp = ctx.createLinearGradient(0, axis, 0, axis - maxUp);
  barGradUp.addColorStop(0, '#c7361d');
  barGradUp.addColorStop(0.48, '#ff7326');
  barGradUp.addColorStop(0.84, '#ffc05c');
  barGradUp.addColorStop(1, '#fff1cf');

  barGradDown = ctx.createLinearGradient(0, axis, 0, axis + maxDown);
  barGradDown.addColorStop(0, 'rgba(255, 115, 38, 0.36)');
  barGradDown.addColorStop(1, 'rgba(199, 54, 29, 0.02)');

  bgGlow = ctx.createRadialGradient(width * 0.5, axis, 10, width * 0.5, axis, width * 0.55);
  bgGlow.addColorStop(0, 'rgba(255, 108, 36, 0.14)');
  bgGlow.addColorStop(0.55, 'rgba(140, 44, 18, 0.05)');
  bgGlow.addColorStop(1, 'rgba(11, 10, 13, 0)');
}

function render(elapsed) {
  const t = elapsed + WARMUP;
  const axis = height * AXIS_Y;
  const maxUp = height * 0.36;
  const maxDown = height * 0.18;

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0b0a0d';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  const marginX = width * 0.06;
  const usableW = width - marginX * 2;
  const slotW = usableW / BAND_COUNT;
  const barW = Math.max(4, slotW * (1 - BAR_GAP_RATIO));
  const gap = (slotW - barW) * 0.5;
  const radius = Math.min(4, barW * 0.35);

  // Subtle horizontal dB calibration grid behind the spectrum.
  ctx.strokeStyle = 'rgba(255, 226, 186, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i <= 4; i++) {
    const gy = Math.round(axis - (maxUp * i) / 4) + 0.5;
    ctx.moveTo(marginX, gy);
    ctx.lineTo(width - marginX, gy);
  }
  ctx.stroke();

  // Center baseline horizon.
  ctx.strokeStyle = 'rgba(255, 200, 130, 0.24)';
  ctx.beginPath();
  ctx.moveTo(marginX, axis + 0.5);
  ctx.lineTo(width - marginX, axis + 0.5);
  ctx.stroke();

  let highest = 0;
  for (let i = 0; i < BAND_COUNT; i++) {
    // Mirror band index so bass sits at center and treble fans symmetrically outward.
    const distFromCenter = i < HALF ? HALF - 1 - i : i - HALF;
    const amp = sampleBand(distFromCenter, t);
    const peak = Math.max(amp, samplePeak(distFromCenter, t));
    if (amp > highest) highest = amp;

    const x = marginX + i * slotW + gap;
    const hUp = amp * maxUp;
    const hDown = amp * maxDown;

    // Upper main harmonic bar with crisp segmented LED grooves.
    ctx.fillStyle = barGradUp;
    ctx.beginPath();
    ctx.roundRect(x, axis - hUp, barW, hUp, [radius, radius, 0, 0]);
    ctx.fill();

    // Lower mirrored reflection bar.
    ctx.fillStyle = barGradDown;
    ctx.beginPath();
    ctx.roundRect(x, axis + 2, barW, hDown, [0, 0, radius, radius]);
    ctx.fill();

    // Floating peak-hold cap.
    const peakY = axis - peak * maxUp - 5;
    ctx.fillStyle = '#fff0cc';
    ctx.globalAlpha = 0.92;
    ctx.fillRect(x, peakY, barW, 2.5);
    ctx.globalAlpha = 1;
  }

  // Fine dark horizontal scan grooves across bars for tactile hardware analyzer detail.
  ctx.fillStyle = 'rgba(11, 10, 13, 0.42)';
  for (let y = axis - 8; y > axis - maxUp - 4; y -= 8) {
    ctx.fillRect(marginX, y, usableW, 1.5);
  }

  const db = (-24 + highest * 23.4).toFixed(1);
  peakEl.textContent = `${Number(db) >= 0 ? '+' : ''}${db} dB`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
