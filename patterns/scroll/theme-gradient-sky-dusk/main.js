/**
 * Theme gradient sky dusk. A fixed, full-viewport gradient is keyframed through four
 * skies — dawn, noon, dusk, midnight — as their chapters scroll past. The three gradient
 * stops live in CSS custom properties rewritten from scroll progress; the sun travels an
 * arc and fades, the moon and a seeded star field fade in for the night chapter, and a
 * corner clock names the current sky. Scroll drives everything.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SKIES = [
  { name: 'Dawn', time: '05:12', a: '#33204a', b: '#b0606a', c: '#eba570', sun: [22, 76, 0.9] },
  { name: 'Noon', time: '13:04', a: '#1d55a8', b: '#3f86cd', c: '#8fc3e8', sun: [50, 14, 1] },
  { name: 'Dusk', time: '19:47', a: '#251a44', b: '#83365c', c: '#e0714e', sun: [80, 72, 0.85] },
  { name: 'Midnight', time: '01:30', a: '#04050e', b: '#0a1024', c: '#141d3a', sun: [80, 72, 0] },
];
const MOON_POS = [64, 22]; // percent of the viewport
const MOON_WINDOW = [0.72, 0.92]; // scroll progress over which the moon rises
const STAR_WINDOW = [0.78, 0.96];
const STAR_COUNT = 120;
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const sunEl = document.querySelector('[data-sun]');
const moonEl = document.querySelector('[data-moon]');
const starsEl = document.querySelector('[data-stars]');
const phaseEl = document.querySelector('[data-phase]');
const phaseTimeEl = document.querySelector('[data-phase-time]');

const channels = ['a', 'b', 'c'];
const hexToRgb = (hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const rgb = SKIES.map((sky) => {
  const out = {};
  for (const ch of channels) out[ch] = hexToRgb(sky[ch]);
  return out;
});

const ramp = (t, w) => Math.min(1, Math.max(0, (t - w[0]) / (w[1] - w[0])));

// A seeded star field written once as a box-shadow list.
let seed = 9;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
function buildStars() {
  seed = 9;
  const drops = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    const x = (random() * 100).toFixed(1);
    const y = (random() * 100).toFixed(1);
    const size = random() < 0.16 ? 1.6 : 1;
    const alpha = (0.3 + random() * 0.5).toFixed(2);
    drops.push(`${x}vw ${y}vh 0 ${size}px rgba(255, 255, 255, ${alpha})`);
  }
  starsEl.style.boxShadow = drops.join(', ');
}

let lastT = -1;
let lastKey = -1;

function apply(t) {
  const scaled = Math.min(SKIES.length - 1, Math.max(0, t * (SKIES.length - 1)));
  const i = Math.min(SKIES.length - 2, Math.floor(scaled));
  const local = scaled - i;
  const A = SKIES[i];
  const B = SKIES[i + 1];

  for (const ch of channels) {
    const a = rgb[i][ch];
    const b = rgb[i + 1][ch];
    const r = Math.round(a[0] + (b[0] - a[0]) * local);
    const g = Math.round(a[1] + (b[1] - a[1]) * local);
    const bl = Math.round(a[2] + (b[2] - a[2]) * local);
    root.style.setProperty(`--sky-${ch}`, `rgb(${r}, ${g}, ${bl})`);
  }

  sunEl.style.left = `${(A.sun[0] + (B.sun[0] - A.sun[0]) * local).toFixed(2)}%`;
  sunEl.style.top = `${(A.sun[1] + (B.sun[1] - A.sun[1]) * local).toFixed(2)}%`;
  sunEl.style.opacity = (A.sun[2] + (B.sun[2] - A.sun[2]) * local).toFixed(3);

  moonEl.style.opacity = (ramp(t, MOON_WINDOW) * 0.92).toFixed(3);
  starsEl.style.opacity = (ramp(t, STAR_WINDOW) * 0.9).toFixed(3);

  const key = Math.round(scaled);
  if (key !== lastKey) {
    lastKey = key;
    phaseEl.textContent = SKIES[key].name;
    phaseTimeEl.textContent = SKIES[key].time;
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

window.addEventListener('resize', buildStars);
buildStars();
requestAnimationFrame(frame);
