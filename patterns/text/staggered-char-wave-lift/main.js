/**
 * Staggered char wave lift: splits a display headline into characters once after fonts load
 * and sweeps a continuous Gaussian bell curve across them, lifting, brightening, and shifting
 * variable font weight in sequence.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_SEC = 2.75; // seconds for the Gaussian peak to travel across the full title
const WAVE_SIGMA = 2.4; // Gaussian standard deviation in character units
const LIFT_PX = 42; // maximum upward displacement at the wave peak
const SCALE_BOOST = 0.11; // subtle character scale lift at the peak
const REST_RGB = [82, 93, 120]; // resting muted slate color
const PEAK_RGB = [255, 255, 255]; // luminous peak character color
const MARGIN_CHARS = 3.2; // off-end margin so the wave enters and exits smoothly
const WARMUP_SEC = 0.35; // initial sweep offset so frame 0 opens with the wave on the title
// ---------------------------------------------------------------------------------------------

const titleEl = document.querySelector('[data-wave]');
const curveEl = document.querySelector('[data-curve]');
const areaEl = document.querySelector('[data-area]');
const cursorEl = document.querySelector('[data-cursor]');
const peakEl = document.querySelector('[data-peak]');
const readoutEl = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const startAt = performance.now();

function lerp(a, b, t) {
  return a + (b - a) * t;
}

document.fonts.ready.then(() => {
  const split = SplitText.create(titleEl, {
    type: 'words,chars',
    charsClass: 'char',
  });
  const chars = split.chars;
  const count = chars.length;
  const span = count - 1 + MARGIN_CHARS * 2;

  function render(nowSec) {
    const phase = ((nowSec + WARMUP_SEC) % SWEEP_SEC) / SWEEP_SEC;
    const center = -MARGIN_CHARS + phase * span;

    for (let i = 0; i < count; i++) {
      const dist = i - center;
      const g = Math.exp(-((dist / WAVE_SIGMA) ** 2));
      const y = -LIFT_PX * g;
      const scale = 1 + SCALE_BOOST * g;
      const r = Math.round(lerp(REST_RGB[0], PEAK_RGB[0], g));
      const gr = Math.round(lerp(REST_RGB[1], PEAK_RGB[1], g));
      const b = Math.round(lerp(REST_RGB[2], PEAK_RGB[2], g));
      const weight = Math.round(lerp(360, 820, g));
      const widthAxis = Math.round(lerp(100, 114, g));

      const ch = chars[i];
      ch.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      ch.style.color = `rgb(${r}, ${gr}, ${b})`;
      ch.style.fontVariationSettings = `"wght" ${weight}, "wdth" ${widthAxis}`;
      ch.style.textShadow = g > 0.14 ? `0 0 ${(26 * g).toFixed(1)}px rgba(125, 211, 252, ${(0.72 * g).toFixed(2)})` : 'none';
    }

    // Update the companion Gaussian oscilloscope below the headline.
    const samples = 80;
    let d = '';
    for (let s = 0; s <= samples; s++) {
      const norm = s / samples;
      const x = norm * 800;
      const charPos = norm * (count - 1);
      const g = Math.exp(-(((charPos - center) / WAVE_SIGMA) ** 2));
      const y = 60 - g * 48;
      d += s === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    curveEl.setAttribute('d', d);
    areaEl.setAttribute('d', `${d} L 800 60 L 0 60 Z`);

    const clampedNorm = Math.max(0, Math.min(1, center / Math.max(1, count - 1)));
    const peakX = clampedNorm * 800;
    const peakG = Math.exp(-(((clampedNorm * (count - 1) - center) / WAVE_SIGMA) ** 2));
    const peakY = 60 - peakG * 48;
    cursorEl.setAttribute('x1', peakX.toFixed(1));
    cursorEl.setAttribute('x2', peakX.toFixed(1));
    peakEl.setAttribute('cx', peakX.toFixed(1));
    peakEl.setAttribute('cy', peakY.toFixed(1));
    readoutEl.innerHTML = `PEAK μ = <b>${Math.max(0, center).toFixed(1).padStart(4, '0')}</b> · σ = <b>${WAVE_SIGMA.toFixed(2)}</b>`;
  }

  if (reduced) {
    render(SWEEP_SEC * 0.42);
  } else {
    render(0);
    gsap.ticker.add(() => {
      render((performance.now() - startAt) / 1000);
    });
  }
});
