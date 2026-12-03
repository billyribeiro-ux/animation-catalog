/**
 * Magnetic focal scale row: an invisible focal point glides horizontally across a word (or
 * follows a hovering pointer) and magnifies nearby glyphs along a Gaussian falloff, coupling
 * scale, variable weight/width, vertical lift, and neighbor push so characters never collide.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_PERIOD = 4.4; // seconds for a full left-to-right-to-left focal glide
const INITIAL_PHASE = 0.08; // starts near the left edge so early captures show strong motion
const FALLOFF = 0.17; // normalized Gaussian radius of the magnification field
const MAX_SCALE = 1.72; // peak character scale at the focal center
const PUSH_PX = 24; // lateral spacing push away from the focal point
const MIN_WEIGHT = 300;
const MAX_WEIGHT = 860;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const wordEl = document.querySelector('[data-word]');
const marker = document.querySelector('[data-marker]');
const readout = document.querySelector('[data-readout]');
const modeLabel = document.querySelector('[data-mode]');

const text = wordEl.textContent.trim();
wordEl.textContent = '';
wordEl.setAttribute('aria-label', text);

const chars = [...text].map((char, index) => {
  const span = document.createElement('span');
  span.className = 'focal-char';
  span.setAttribute('aria-hidden', 'true');
  span.textContent = char;
  wordEl.appendChild(span);
  return { el: span, pos: index / (text.length - 1) };
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();
let pointerActive = false;
let pointerTarget = 0.5;
let focus = 0.15;

stage.addEventListener('pointermove', (event) => {
  const rect = wordEl.getBoundingClientRect();
  if (rect.width <= 0) return;
  pointerActive = true;
  pointerTarget = Math.max(-0.08, Math.min(1.08, (event.clientX - rect.left) / rect.width));
  modeLabel.textContent = 'POINTER LOCK';
});

stage.addEventListener('pointerleave', () => {
  pointerActive = false;
  modeLabel.textContent = 'AUTO SWEEP';
});

function render(now) {
  const elapsed = (now - startTime) / 1000;
  const angle = (INITIAL_PHASE + elapsed / SWEEP_PERIOD) * Math.PI * 2;
  const autoFocus = reduced ? 0.5 : 0.5 - 0.44 * Math.cos(angle);
  const target = pointerActive ? pointerTarget : autoFocus;

  focus = pointerActive ? focus + (target - focus) * 0.14 : target;

  const clamped = Math.max(0, Math.min(1, focus));
  marker.style.left = `${(clamped * 100).toFixed(2)}%`;
  readout.textContent = `X ${clamped.toFixed(2)} · PEAK ${MAX_SCALE.toFixed(2)}×`;

  for (let i = 0; i < chars.length; i++) {
    const item = chars[i];
    const delta = item.pos - focus;
    const influence = Math.exp(-((delta / FALLOFF) ** 2));
    const scale = 1 + (MAX_SCALE - 1) * influence;
    const push = Math.sign(delta) * Math.min(1, Math.abs(delta) / FALLOFF) * Math.exp(-((delta / (FALLOFF * 1.8)) ** 2)) * PUSH_PX;
    const lift = -influence * 10;
    const weight = Math.round(MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * influence);
    const width = Math.round(92 + 28 * influence);
    const opacity = 0.4 + 0.6 * influence;

    item.el.style.transform = `translate3d(${push.toFixed(2)}px, ${lift.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
    item.el.style.fontVariationSettings = `'wght' ${weight}, 'wdth' ${width}`;
    item.el.style.opacity = opacity.toFixed(3);
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

render(performance.now());
requestAnimationFrame(frame);
