/**
 * Phosphor CRT scan title.
 * A retro-futurist terminal headline pulses in emerald P31 phosphor glow as a continuous
 * raster scan beam sweeps vertically across each line, exciting text-shadow bloom and
 * synchronized telemetry bars.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SCAN_PERIOD = 3.2; // seconds for the phosphor scan beam to cross the viewport
const PULSE_PERIOD = 2.6; // seconds for the global phosphor glow breathing cycle
const BEAM_BOOST = 0.45; // extra brightness added when the scan beam passes over a row
const JITTER_AMP = 1.4; // subtle horizontal raster micro-shift in px on active scan pass
const FLUX_BARS = 8; // number of phosphor telemetry bars in the bottom HUD
// ---------------------------------------------------------------------------------------------

const beam = document.querySelector('[data-beam]');
const rows = [...document.querySelectorAll('[data-row]')];
const dot = document.querySelector('[data-dot]');
const scanReadout = document.querySelector('[data-scanpos]');
const fluxReadout = document.querySelector('[data-flux]');
const bars = [...document.querySelectorAll('.meter-bar')].slice(0, FLUX_BARS);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TWO_PI = Math.PI * 2;

let vh = window.innerHeight || 720;
let rowCenters = [];

function measure() {
  vh = window.innerHeight || 720;
  rowCenters = rows.map((row) => {
    const rect = row.getBoundingClientRect();
    return rect.top + rect.height * 0.5;
  });
}

function render(seconds) {
  const scanFrac = (seconds % SCAN_PERIOD) / SCAN_PERIOD;
  const beamY = -140 + scanFrac * (vh + 280);
  const beamCenter = beamY + 70;
  const breath = 0.5 + 0.5 * Math.sin((seconds / PULSE_PERIOD) * TWO_PI);

  gsap.set(beam, { y: beamY });

  const lineNum = Math.max(0, Math.min(Math.round(vh), Math.round(beamCenter)));
  scanReadout.textContent = `SCANLINE ${String(lineNum).padStart(3, '0')} / ${Math.round(vh)}`;
  fluxReadout.textContent = `${String(Math.round(78 + breath * 22)).padStart(3, '0')}%`;
  dot.style.opacity = String(0.55 + 0.45 * breath);

  rows.forEach((row, index) => {
    const dist = Math.abs(beamCenter - (rowCenters[index] || vh * 0.5));
    const hit = Math.exp(-((dist / 135) ** 2));
    const glow = 0.72 + breath * 0.28 + hit * BEAM_BOOST;
    const inner = Math.round(10 + glow * 10);
    const outer = Math.round(28 + glow * 34);
    const shiftX = hit * Math.sin(seconds * 28 + index * 2.1) * JITTER_AMP;

    row.style.opacity = String(Math.min(1, 0.76 + breath * 0.14 + hit * 0.24));
    row.style.textShadow =
      `0 0 ${inner}px rgba(114, 247, 180, ${(0.55 + hit * 0.42).toFixed(2)}), ` +
      `0 0 ${outer}px rgba(16, 185, 129, ${(0.32 + hit * 0.48).toFixed(2)}), ` +
      `0 0 ${outer * 2}px rgba(16, 185, 129, ${(0.14 + breath * 0.18).toFixed(2)})`;
    gsap.set(row, { x: shiftX });
  });

  bars.forEach((bar, index) => {
    const level = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(seconds * 3.4 + index * 0.72));
    gsap.set(bar, { scaleY: level });
  });
}

measure();
render(0.4);

window.addEventListener('resize', () => {
  measure();
  if (reduced) render(0.9);
});

if (!reduced) {
  const start = performance.now();
  gsap.ticker.add(() => {
    const elapsed = (performance.now() - start) / 1000;
    render(elapsed + 0.4);
  });
}
