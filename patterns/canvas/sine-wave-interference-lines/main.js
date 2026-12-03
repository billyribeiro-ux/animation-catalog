/**
 * Sine Wave Interference Lines.
 * Twenty stacked horizontal wave lines undulate with phase-shifted harmonics and
 * soft cyan-to-violet gradients, forming sweeping interference ribbons.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LINE_COUNT = 20; // stacked horizontal wave lines
const SAMPLES = 130; // horizontal vertices per wave line
const BASE_AMPLITUDE = 42; // peak vertical amplitude in CSS pixels
const WAVE_SPEED = 2.05; // phase velocity in radians per second
const PHASE_STEP = 0.24; // phase shift between successive stacked lines
const HARMONIC_MIX = 0.46; // weight of counter-propagating second harmonic
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let strokeGrad = null;
let glowGrad = null;
let bgGrad = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  bgGrad = ctx.createRadialGradient(width * 0.5, height * 0.52, 20, width * 0.5, height * 0.52, width * 0.72);
  bgGrad.addColorStop(0, '#10162c');
  bgGrad.addColorStop(0.58, '#080c18');
  bgGrad.addColorStop(1, '#060913');

  // Pre-built horizontal cyan-to-violet gradients reused across all 20 lines.
  strokeGrad = ctx.createLinearGradient(0, 0, width, 0);
  strokeGrad.addColorStop(0, '#2af0ff');
  strokeGrad.addColorStop(0.32, '#4cc4ff');
  strokeGrad.addColorStop(0.66, '#7c78ff');
  strokeGrad.addColorStop(1, '#c56bff');

  glowGrad = ctx.createLinearGradient(0, 0, width, 0);
  glowGrad.addColorStop(0, 'rgba(42, 240, 255, 0.28)');
  glowGrad.addColorStop(0.5, 'rgba(104, 148, 255, 0.26)');
  glowGrad.addColorStop(1, 'rgba(197, 107, 255, 0.28)');
}

function render(now) {
  const t = now + 1.2;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const topY = height * 0.25;
  const bottomY = height * 0.81;
  const bandH = bottomY - topY;
  const ampScale = Math.max(0.7, Math.min(1.25, height / 720));
  const amp = BASE_AMPLITUDE * ampScale;

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (let i = 0; i < LINE_COUNT; i++) {
    const frac = i / (LINE_COUNT - 1);
    const centerWeight = Math.sin(frac * Math.PI); // brightest & tallest near middle strata
    const baseY = topY + frac * bandH;
    const linePhase = i * PHASE_STEP;
    const lineAmp = amp * (0.48 + 0.68 * centerWeight);

    // Build path once and stroke both a soft wide aura and a crisp luminous filament.
    ctx.beginPath();
    for (let s = 0; s <= SAMPLES; s++) {
      const u = s / SAMPLES;
      const x = -12 + u * (width + 24);
      const env = 0.22 + 0.78 * Math.sin(u * Math.PI);

      const primary = Math.sin(u * Math.PI * 4.2 - t * WAVE_SPEED + linePhase);
      const secondary = Math.sin(u * Math.PI * 7.1 + t * WAVE_SPEED * 0.76 - linePhase * 1.35);
      const tertiary = Math.sin(u * Math.PI * 2.1 - t * WAVE_SPEED * 0.45 + frac * 4.2);

      const wave = primary * (1 - HARMONIC_MIX) + secondary * HARMONIC_MIX + tertiary * 0.28;
      const y = baseY + wave * lineAmp * env;

      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }

    // Soft additive bloom pass for central strata.
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = glowGrad;
    ctx.globalAlpha = 0.25 + centerWeight * 0.5;
    ctx.lineWidth = 4.5 + centerWeight * 5.5;
    ctx.stroke();

    // Crisp luminous cyan-to-violet wave filament.
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = strokeGrad;
    ctx.globalAlpha = 0.34 + centerWeight * 0.64;
    ctx.lineWidth = 1.15 + centerWeight * 1.25;
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
