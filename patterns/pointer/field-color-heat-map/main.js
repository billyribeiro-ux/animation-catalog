/**
 * Thermal trace: a grid of tiles, each holding a heat value. Heat pours in wherever the
 * pointer lingers and decays exponentially behind it, so the cursor paints a cooling
 * infrared trail. Tile colours are precomputed per heat level so the frame loop only
 * assigns cached strings.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILE = 46; // px per tile including its gap share
const RADIUS = 190; // px reach of the pointer's warmth
const HEAT_RATE = 2.4; // heat gained per second at the pointer's centre
const COOL = 0.5; // exponential cooling per second
const WANDER_AFTER = 1600; // ms of stillness before the ghost probe takes over
// ---------------------------------------------------------------------------------------------

const STOPS = [
  [0.0, 24, 29, 36],
  [0.18, 51, 27, 94],
  [0.4, 140, 34, 122],
  [0.62, 224, 70, 48],
  [0.82, 247, 156, 42],
  [1.0, 255, 233, 176],
];
const LEVELS = 60;
const COLORS = [];
for (let i = 0; i <= LEVELS; i++) {
  const heat = i / LEVELS;
  let s = 0;
  while (s < STOPS.length - 2 && heat > STOPS[s + 1][0]) s++;
  const [h0, r0, g0, b0] = STOPS[s];
  const [h1, r1, g1, b1] = STOPS[s + 1];
  const t = Math.min(1, Math.max(0, (heat - h0) / (h1 - h0)));
  COLORS.push(
    `rgb(${Math.round(r0 + (r1 - r0) * t)}, ${Math.round(g0 + (g1 - g0) * t)}, ${Math.round(
      b0 + (b1 - b0) * t,
    )})`,
  );
}

const heatField = document.querySelector('[data-heat]');
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let tiles = [];
let pointerX = window.innerWidth / 2;
let pointerY = window.innerHeight / 2;
let lastMove = -1e9;

function build() {
  heatField.innerHTML = '';
  tiles = [];
  const cols = Math.max(4, Math.floor(heatField.clientWidth / TILE));
  const rows = Math.max(3, Math.ceil(heatField.clientHeight / TILE));
  heatField.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < cols * rows; i++) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    frag.appendChild(tile);
  }
  heatField.appendChild(frag);
  const list = [];
  for (const el of heatField.children) {
    const box = el.getBoundingClientRect();
    list.push({ el, cx: box.left + box.width / 2, cy: box.top + box.height / 2, heat: 0, ci: 0 });
  }
  tiles = list;
}

window.addEventListener('pointermove', (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
  lastMove = performance.now();
});
window.addEventListener('resize', build);

let last = performance.now();
let lastText = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (now - lastMove > WANDER_AFTER) {
    pointerX = window.innerWidth * (0.5 + 0.34 * Math.sin(now * 0.00042));
    pointerY = window.innerHeight * (0.46 + 0.3 * Math.sin(now * 0.00061 + 1.4));
  }
  const decay = Math.exp(-COOL * dt);
  let peak = 0;
  for (const tile of tiles) {
    const d = Math.hypot(pointerX - tile.cx, pointerY - tile.cy);
    const boost = HEAT_RATE * Math.exp(-((d / RADIUS) ** 2));
    tile.heat = Math.min(1, tile.heat + boost * dt) * decay;
    if (tile.heat > peak) peak = tile.heat;
    const ci = Math.min(LEVELS, Math.round(tile.heat * LEVELS));
    if (ci !== tile.ci) {
      tile.el.style.background = COLORS[ci];
      tile.ci = ci;
    }
  }
  const text = `peak ${Math.round(21 + peak * 67)}°C`;
  if (text !== lastText) {
    readout.textContent = text;
    lastText = text;
  }
  requestAnimationFrame(frame);
}

build();
if (!reduced) requestAnimationFrame(frame);
