/**
 * Gradient metal shimmer.
 *
 * Layers a crisp diagonal specular highlight over an anisotropic metallic chrome gradient
 * clipped to bold display letterforms, sweeping the light band smoothly from left to right
 * in sync with a hairline reflection bar.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_SEC = 2.8; // seconds for the specular highlight to sweep across the text
const SHEEN_ANGLE = 114; // angle of the diagonal reflection band in degrees
const POS_START = 84; // background-position % when the highlight enters on the left
const POS_END = 16; // background-position % when the highlight exits on the right
// ---------------------------------------------------------------------------------------------

const chrome = document.querySelector('[data-chrome]');
const glint = document.querySelector('[data-glint]');
const sweepOut = document.querySelector('[data-sweep]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

chrome.style.setProperty('--sheen-angle', `${SHEEN_ANGLE}deg`);

const startMs = performance.now();

function update(elapsedSec) {
  // Steady linear sweep across the brushed chrome wordmark so every phase reads distinctly.
  const progress = (elapsedSec / SWEEP_SEC) % 1;
  const pos = POS_START + (POS_END - POS_START) * progress;

  chrome.style.setProperty('--sheen-pos', `${pos.toFixed(2)}%`);
  glint.style.transform = `translateX(${(-100 + progress * 457).toFixed(1)}%)`;
  sweepOut.textContent = `Specular ${String(Math.round(progress * 100)).padStart(2, '0')}%`;
}

update(0.1);

if (!reduced) {
  gsap.ticker.add(() => {
    update((performance.now() - startMs) / 1000 + 0.1);
  });
}
