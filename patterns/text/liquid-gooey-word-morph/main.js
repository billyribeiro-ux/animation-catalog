/**
 * Liquid gooey word morph: alternates two overlapping bold display words while modulating an
 * SVG feGaussianBlur filter fed into a steep feColorMatrix alpha threshold, producing organic
 * molten ink bridges between letterforms.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['FLUID', 'SOLID'];
const CYCLE = 2.8; // seconds for a complete A -> B -> A loop
const MAX_BLUR = 11.5; // peak SVG feGaussianBlur stdDeviation at midpoint of merge
const MIN_BLUR = 0.25; // crisp resting stdDeviation
const WARMUP = 0.0; // initial offset into the cycle in seconds
// ---------------------------------------------------------------------------------------------

const wordEls = [...document.querySelectorAll('[data-word]')];
const blurNode = document.querySelector('[data-blur]');
const readoutEl = document.querySelector('[data-blur-readout]');
const fillEl = document.querySelector('[data-fill]');

wordEls[0].textContent = WORDS[0];
wordEls[1].textContent = WORDS[1];

const origin = performance.now();

function render(nowMs) {
  const elapsed = (nowMs - origin) / 1000 + WARMUP;
  const phase = (elapsed % CYCLE) / CYCLE; // 0..1

  // Continuous cosine wave guarantees word A, molten merge and word B are evenly spaced in time.
  const mix = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);

  // Merge bell peaks sharply at mix = 0.5 when both words overlap in the gooey threshold.
  const bell = Math.sin(mix * Math.PI);
  const blur = MIN_BLUR + (bell ** 1.35) * MAX_BLUR;

  // Keep combined alpha strong during overlap so feColorMatrix forms continuous liquid bridges.
  const alphaA = Math.pow(1 - mix, 0.65);
  const alphaB = Math.pow(mix, 0.65);
  const stretch = 1 + bell * 0.045;

  blurNode.setAttribute('stdDeviation', `${blur.toFixed(2)} ${(blur * 0.78).toFixed(2)}`);

  wordEls[0].style.opacity = alphaA.toFixed(3);
  wordEls[0].style.transform = `scale(${(1 + mix * 0.03).toFixed(3)}, ${stretch.toFixed(3)})`;

  wordEls[1].style.opacity = alphaB.toFixed(3);
  wordEls[1].style.transform = `scale(${(1 + (1 - mix) * 0.03).toFixed(3)}, ${stretch.toFixed(3)})`;

  readoutEl.textContent = `σ ${blur.toFixed(1).padStart(4, ' ')}`;
  fillEl.style.transform = `scaleX(${Math.min(1, blur / MAX_BLUR).toFixed(3)})`;

  requestAnimationFrame(render);
}

render(origin);
requestAnimationFrame(render);
