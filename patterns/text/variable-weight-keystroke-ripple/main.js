/**
 * Keystroke weight ripple. The preview line is rebuilt from the field's value on every input
 * event; each character slot keeps an energy value seeded from its distance to the caret and
 * decays it exponentially every frame, so the swell relaxes outward from where the typing is.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SIGMA = 1.8; // ripple spread, in characters
const TAU = 0.5; // seconds for the swell to decay to 1/e
const W_BASE = 230; // resting weight of the line
const W_PEAK = 900; // weight right at the caret
const IDLE_WORD = 'AFTERGLOW'; // ghost word shown while the field is empty
const MAX_CHARS = 14; // matches the input's maxlength
// ---------------------------------------------------------------------------------------------

const input = document.querySelector('.title-input');
const preview = document.querySelector('[data-preview]');
const peakRead = document.querySelector('[data-peak]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const caret = document.createElement('span');
caret.className = 'caret';
const slots = [];
let prev = 0;

function layout(text) {
  preview.textContent = '';
  slots.length = 0;
  const idle = text.length === 0;
  const shown = idle ? IDLE_WORD : text.toUpperCase();
  for (const ch of shown) {
    const span = document.createElement('span');
    span.textContent = ch;
    if (idle) span.classList.add('idle');
    preview.appendChild(span);
    slots.push({ el: span, e: 0, w: W_BASE });
  }
  preview.appendChild(caret);
  const end = slots.length - 1;
  for (let i = 0; i < slots.length; i++) {
    const d = end - i;
    slots[i].e = Math.exp(-(d * d) / (2 * SIGMA * SIGMA));
  }
}

input.addEventListener('input', () => {
  layout(input.value.slice(0, MAX_CHARS));
});

function frame(now) {
  const dt = Math.min(0.06, (now - prev) / 1000);
  prev = now;
  let peak = W_BASE;
  for (const slot of slots) {
    if (slot.e > 0.004) slot.e *= Math.exp(-dt / TAU);
    else slot.e = 0;
    const w = Math.round(W_BASE + (W_PEAK - W_BASE) * slot.e);
    if (w !== slot.w) {
      slot.w = w;
      slot.el.style.fontVariationSettings = `'wght' ${w}`;
    }
    if (w > peak) peak = w;
  }
  peakRead.textContent = String(peak);
  const blink = (now / 1000) % 1.1 < 0.62;
  caret.style.opacity = blink ? '1' : '0.25';
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  layout('');
  if (reduced) return; // idle ghost stays static; typing still works without the pulse
  requestAnimationFrame(frame);
});
