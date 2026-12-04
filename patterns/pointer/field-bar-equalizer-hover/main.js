/**
 * Equalizer field: a harp of vertical bars. Each bar's height follows a Gaussian centred
 * on the pointer's x, eased per bar so the swell rises and falls smoothly, with a warm
 * light column gliding along underneath it. A gentle standing wave keeps the strings
 * breathing when the cursor is still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STEP = 15; // px between string centres
const BAR_SHARE = 0.52; // string width as a share of the step
const GAUSS = 200; // px spread of the swell under the pointer
const TALL = 0.66; // tallest string as a share of the field height
const REST = 0.09; // resting height share
const SWAY = 0.045; // idle standing-wave amplitude, share of height
const FOLLOW = 7; // how fast strings chase their target height
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const glow = document.querySelector('[data-glow]');
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let bars = [];
let count = 0;
let pointerX = window.innerWidth / 2;
let glowX = pointerX;
const GLOW_W = 620;

function build() {
  field.innerHTML = '';
  bars = [];
  count = Math.max(24, Math.floor(field.clientWidth / STEP));
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const bar = document.createElement('div');
    bar.className = 'bar';
    bar.style.left = `${i * STEP}px`;
    bar.style.width = `${(STEP * BAR_SHARE).toFixed(1)}px`;
    frag.appendChild(bar);
    bars.push({ el: bar, h: REST });
  }
  field.appendChild(frag);
}

window.addEventListener('pointermove', (event) => {
  pointerX = event.clientX;
});
window.addEventListener('resize', build);

let last = performance.now();
let lastText = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  const k = 1 - Math.exp(-FOLLOW * dt);
  let maxH = 0;
  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    const x = (i + 0.5) * STEP;
    const g = Math.exp(-(((x - pointerX) / GAUSS) ** 2));
    const idle =
      (Math.sin(i * 0.31 + time * 1.15) + Math.sin(i * 0.117 - time * 0.7)) * SWAY * 0.5;
    const target = Math.min(0.98, Math.max(0.02, REST + (TALL - REST) * g + idle));
    bar.h += (target - bar.h) * k;
    if (bar.h > maxH) maxH = bar.h;
    bar.el.style.transform = `scaleY(${bar.h.toFixed(4)})`;
  }
  glowX += (pointerX - glowX) * (1 - Math.exp(-FOLLOW * 0.8 * dt));
  glow.style.transform = `translate3d(${(glowX - GLOW_W / 2).toFixed(1)}px, 0, 0)`;
  const string = Math.min(count, Math.max(1, Math.round(pointerX / STEP)));
  const text = `string ${String(string).padStart(3, '0')} · swell ${String(
    Math.round(maxH * 100),
  ).padStart(2, '0')}%`;
  if (text !== lastText) {
    readout.textContent = text;
    lastText = text;
  }
  requestAnimationFrame(frame);
}

build();
if (!reduced) requestAnimationFrame(frame);
