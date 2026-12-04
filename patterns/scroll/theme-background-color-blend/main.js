/**
 * Theme background-color blend. The page palette — background, ink, muted text, accent
 * and hairlines — lives in CSS custom properties that are rewritten every frame from a
 * single scroll progress. Four themed rooms define stops at equal intervals of the
 * scroll range, and each channel crossfades over the stretch between its neighbours, so
 * the whole page climate changes as a section arrives.
 */

// --- Tunables ---------------------------------------------------------------------------------
const THEMES = [
  { name: 'Oat', bg: '#f4efe4', ink: '#1e1b14', muted: '#716b5d', accent: '#b8451a', soft: '#eae3d2' },
  { name: 'Sage', bg: '#dce4d4', ink: '#1c241b', muted: '#5b675a', accent: '#2e6b46', soft: '#ccd9c2' },
  { name: 'Iris', bg: '#e2ddf3', ink: '#221e33', muted: '#645e80', accent: '#5645c4', soft: '#d3ccec' },
  { name: 'Night', bg: '#131217', ink: '#efe9dd', muted: '#99938a', accent: '#dfa457', soft: '#1e1c24' },
];
const SOFTEN = true; // smoothstep each crossfade instead of a linear ramp
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const modeEl = document.querySelector('[data-mode]');
const dots = [...document.querySelectorAll('[data-dot]')];
const channels = ['bg', 'ink', 'muted', 'accent', 'soft'];

const hexToRgb = (hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const rgb = THEMES.map((theme) => {
  const out = {};
  for (const ch of channels) out[ch] = hexToRgb(theme[ch]);
  return out;
});

let lastT = -1;
let lastKey = -1;

function apply(t) {
  const scaled = Math.min(THEMES.length - 1, Math.max(0, t * (THEMES.length - 1)));
  const i = Math.min(THEMES.length - 2, Math.floor(scaled));
  let local = scaled - i;
  if (SOFTEN) local = local * local * (3 - 2 * local);

  for (const ch of channels) {
    const a = rgb[i][ch];
    const b = rgb[i + 1][ch];
    const r = Math.round(a[0] + (b[0] - a[0]) * local);
    const g = Math.round(a[1] + (b[1] - a[1]) * local);
    const bl = Math.round(a[2] + (b[2] - a[2]) * local);
    root.style.setProperty(`--${ch}`, `rgb(${r}, ${g}, ${bl})`);
    if (ch === 'ink') root.style.setProperty('--line', `rgba(${r}, ${g}, ${bl}, 0.16)`);
  }

  const key = Math.round(scaled);
  if (key !== lastKey) {
    lastKey = key;
    modeEl.textContent = `${THEMES[key].name} — ${String(key + 1).padStart(2, '0')}/04`;
    dots.forEach((dot, k) => dot.classList.toggle('on', k === key));
  }
}

function frame() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const t = Math.min(1, Math.max(0, window.scrollY / max));
  if (Math.abs(t - lastT) > 0.0002) {
    lastT = t;
    apply(t);
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
