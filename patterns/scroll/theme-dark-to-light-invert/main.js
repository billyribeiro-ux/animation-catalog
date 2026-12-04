/**
 * Theme dark-to-light invert. A pinned obsidian hero hands off to a warm paper editorial.
 * Both palettes live in CSS custom properties, and each channel interpolates over its own
 * window of the document's scroll progress: the background stretches across a long blend,
 * the ink flips quickly through the middle of it, and the accent trails just behind, so
 * the page inverts seamlessly mid-read and the type never loses its footing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DARK = { bg: '#0b0a09', ink: '#f2ede4', muted: '#9a938a', accent: '#ff6b3d', soft: '#171512' };
const LIGHT = { bg: '#f3ede1', ink: '#191611', muted: '#6e675c', accent: '#a03d1c', soft: '#e9e1d2' };
const BG_WINDOW = [0.36, 0.7]; // scroll progress over which the ground blends
const INK_WINDOW = [0.5, 0.6]; // the quick flip of the type inside it
const ACCENT_WINDOW = [0.38, 0.68];
const MODE_SWITCH = 0.47; // where the corner label changes its name
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const fillEl = document.querySelector('[data-fill]');
const modeEl = document.querySelector('[data-mode]');

const hexToRgb = (hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const DARK_RGB = {
  bg: hexToRgb(DARK.bg),
  ink: hexToRgb(DARK.ink),
  muted: hexToRgb(DARK.muted),
  accent: hexToRgb(DARK.accent),
  soft: hexToRgb(DARK.soft),
};
const LIGHT_RGB = {
  bg: hexToRgb(LIGHT.bg),
  ink: hexToRgb(LIGHT.ink),
  muted: hexToRgb(LIGHT.muted),
  accent: hexToRgb(LIGHT.accent),
  soft: hexToRgb(LIGHT.soft),
};

const ramp = (t, w) => Math.min(1, Math.max(0, (t - w[0]) / (w[1] - w[0])));
const mix = (a, b, k) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)}, ${Math.round(a[1] + (b[1] - a[1]) * k)}, ${Math.round(
    a[2] + (b[2] - a[2]) * k
  )})`;

let lastT = -1;
let lastMode = '';

function apply(t) {
  const bgT = ramp(t, BG_WINDOW);
  const inkT = ramp(t, INK_WINDOW);
  const accentT = ramp(t, ACCENT_WINDOW);

  const bg = mix(DARK_RGB.bg, LIGHT_RGB.bg, bgT);
  root.style.setProperty('--bg', bg);
  root.style.setProperty('--soft', mix(DARK_RGB.soft, LIGHT_RGB.soft, bgT));
  const ink = mix(DARK_RGB.ink, LIGHT_RGB.ink, inkT);
  root.style.setProperty('--ink', ink);
  root.style.setProperty('--muted', mix(DARK_RGB.muted, LIGHT_RGB.muted, inkT));
  root.style.setProperty('--accent', mix(DARK_RGB.accent, LIGHT_RGB.accent, accentT));
  root.style.setProperty(
    '--line',
    mix(DARK_RGB.ink, LIGHT_RGB.ink, inkT).replace('rgb(', 'rgba(').replace(')', ', 0.15)')
  );

  const mode = t < MODE_SWITCH ? 'Nocturne' : 'Daybook';
  if (mode !== lastMode) {
    lastMode = mode;
    modeEl.textContent = mode;
  }
}

function frame() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const t = Math.min(1, Math.max(0, window.scrollY / max));
  if (Math.abs(t - lastT) > 0.0002) {
    lastT = t;
    apply(t);
  }
  fillEl.style.transform = `scaleX(${t.toFixed(4)})`;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
