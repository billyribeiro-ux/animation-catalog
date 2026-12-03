/**
 * Stroked fill wave sweep: each display letter pairs a hollow outlined glyph with an aligned
 * solid-filled twin clipped by a dynamic wavy polygon. A Gaussian vertical-fill wave glides
 * smoothly left-to-right across the entire word, lifting solid ink into each letter and draining
 * it back to outline as the crest passes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 3.8; // seconds for one full left-to-right wave traversal
const START_PHASE = 0.24; // initial cycle fraction so the wave is mid-word on load
const WAVE_SPREAD = 0.24; // width of the solid-fill bell curve across the word (0–1)
const MENISCUS_TILT = 11; // percentage height skew across each glyph's crest
const SAMPLES = 6; // polygon sample segments along each letter's wave edge
// ---------------------------------------------------------------------------------------------

const wordEl = document.querySelector('[data-word]');
const readout = document.querySelector('[data-readout]');
const pulse = document.querySelector('[data-pulse]');

const text = wordEl.textContent.trim();
wordEl.textContent = '';
wordEl.setAttribute('aria-label', text);

const glyphs = [...text].map((char, index) => {
  const wrap = document.createElement('span');
  wrap.className = 'glyph';
  wrap.setAttribute('aria-hidden', 'true');

  const stroke = document.createElement('span');
  stroke.className = 'glyph-stroke';
  stroke.textContent = char;

  const fill = document.createElement('span');
  fill.className = 'glyph-fill';
  fill.textContent = char;

  wrap.append(stroke, fill);
  wordEl.appendChild(wrap);
  return { fill, index };
});

const count = glyphs.length;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

function waveFillAt(u, center) {
  // Smooth Gaussian crest traveling across [-0.25 .. 1.25] so letters cleanly empty and refill.
  const dist = (u - center) / WAVE_SPREAD;
  return Math.exp(-(dist ** 2));
}

function render(now) {
  const elapsed = (now - startTime) / 1000;
  const phase = reduced ? START_PHASE : (START_PHASE + elapsed / CYCLE_SECONDS) % 1;
  const center = -0.22 + phase * 1.44;

  readout.textContent = `${String(Math.round(phase * 100)).padStart(2, '0')}%`;
  pulse.style.transform = `translate3d(${(phase * 294 - 100).toFixed(1)}%, 0, 0)`;

  for (let i = 0; i < count; i++) {
    const u0 = i / count;
    const u1 = (i + 1) / count;
    const points = [];

    for (let s = 0; s <= SAMPLES; s++) {
      const t = s / SAMPLES;
      const u = u0 + (u1 - u0) * t;
      const level = waveFillAt(u, center);
      // Add a gentle crest ripple along the top meniscus so the fill feels liquid.
      const ripple = Math.sin((u * 9 - phase * Math.PI * 4)) * 3.5 * level * (1 - level);
      const slope = ((u - center) / WAVE_SPREAD) * MENISCUS_TILT * level * 0.25;
      const topY = Math.max(-4, Math.min(104, (1 - level) * 102 + ripple + slope));
      points.push(`${(t * 100).toFixed(1)}% ${topY.toFixed(1)}%`);
    }

    points.push('100% 104%', '0% 104%');
    glyphs[i].fill.style.clipPath = `polygon(${points.join(', ')})`;
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

render(performance.now());
requestAnimationFrame(frame);
