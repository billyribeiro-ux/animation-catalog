/**
 * Color picker. Dragging inside the saturation/brightness field moves the ring and recomputes
 * the colour from the field position; dragging along the hue strip spins the hue. The preview
 * swatch, hex and HSB readouts, and every tinted control update live from one render pass.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HUE0 = 210;
const SAT0 = 0.62;
const VAL0 = 0.85;
// ---------------------------------------------------------------------------------------------

const svEl = document.querySelector('[data-sv]');
const ring = document.querySelector('[data-ring]');
const hueEl = document.querySelector('[data-hue]');
const knob = document.querySelector('[data-knob]');
const swatch = document.querySelector('[data-swatch]');
const hexEl = document.querySelector('[data-hex]');
const spec = document.querySelector('.spec');
const hsbEl = document.querySelector('[data-hsb]');
const primary = document.querySelector('[data-primary]');
const tag = document.querySelector('[data-tag]');
const tagOutline = document.querySelector('[data-tag-outline]');
const mark = document.querySelector('[data-mark]');

const state = { h: HUE0, s: SAT0, v: VAL0 };

function hsvRgb(h, s, v) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return [f(5), f(3), f(1)].map((x) => Math.round(x * 255));
}

function render() {
  const { h, s, v } = state;
  const rgb = hsvRgb(h, s, v);
  const color = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
  const hex = `#${rgb.map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  const luma = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  const ink = luma > 0.56 ? 'rgba(12, 14, 18, 0.92)' : 'rgba(255, 255, 255, 0.95)';

  svEl.style.background =
    'linear-gradient(to top, #000, rgba(0, 0, 0, 0)), linear-gradient(to right, #fff, rgba(255, 255, 255, 0)), ' +
    `hsl(${h} 100% 50%)`;
  ring.style.left = `${(s * 100).toFixed(2)}%`;
  ring.style.top = `${((1 - v) * 100).toFixed(2)}%`;
  knob.style.left = `${((h / 360) * 100).toFixed(2)}%`;
  knob.style.background = `hsl(${h} 100% 50%)`;

  swatch.style.background = color;
  hexEl.textContent = hex;
  hexEl.style.color = ink;
  spec.style.color = ink;
  hsbEl.textContent = `H ${Math.round(h)} · S ${Math.round(s * 100)} · B ${Math.round(v * 100)}`;

  primary.style.background = color;
  primary.style.color = ink;
  tag.style.background = color;
  tag.style.color = ink;
  tagOutline.style.borderColor = color;
  tagOutline.style.color = color;
  mark.style.color = color;
}

function bindDrag(el, onMove) {
  el.addEventListener('pointerdown', (event) => {
    el.setPointerCapture(event.pointerId);
    onMove(event);
    const move = (ev) => onMove(ev);
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    event.preventDefault();
  });
}

bindDrag(svEl, (event) => {
  const r = svEl.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return;
  state.s = Math.max(0, Math.min(1, (event.clientX - r.left) / r.width));
  state.v = Math.max(0, Math.min(1, 1 - (event.clientY - r.top) / r.height));
  render();
});

bindDrag(hueEl, (event) => {
  const r = hueEl.getBoundingClientRect();
  if (r.width < 2) return;
  state.h = Math.max(0, Math.min(1, (event.clientX - r.left) / r.width)) * 360;
  render();
});

render();
