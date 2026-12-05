/**
 * Seashell grown by a one-dimensional cellular automaton, drawn as the classic unrolled cone.
 *
 * The animal only ever adds pigment at its aperture. Here the aperture is a ring of CELLS
 * automaton cells; every ROW_MS the ring runs one generation of an elementary rule and paints
 * one band of the cone, time running from the coiled spire on the left to the glowing mouth
 * on the right — the logarithmic spiral unrolled. Filling rules lay bold wedges, rule 30 its
 * chaotic band, and the mantle keeps injecting fresh pigment cells so the automaton never
 * dies into a uniform stripe; each band also takes the next tone cycling cream, tan and sand,
 * with the automaton deciding which sectors take the dark espresso pigment. When the cone
 * reaches the lip it crossfades into a fresh one under the next rule in RULES.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RULES = [30, 60, 90, 3, 1, 126]; // one rule per shell
const CELLS = 26; // automaton cells (pigment sectors) around the aperture
const SHELL_GENS = 84; // generations (bands) from spire to lip
const ROW_MS = 50; // ms between generations
const FLARE = 1.6; // cone profile flare: higher means the horn opens later and faster
const R0 = 18; // protoconch radius at the spire, px
const WARM_GENS = 30; // generations already painted when the page opens
const SEED_DENSITY = 0.05; // share of live cells in each shell's starting ring
const SEED_EVERY = 10; // generations between fresh pigment injections at the aperture
const RESET_EVERY = 32; // generations per pigment chapter: the ring re-seeds sparse and the band tone flips
const RESET_DENSITY = 0.16; // share of live cells when a chapter re-seeds the ring
const FADE_MS = 1100; // crossfade when a shell completes
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvA = document.querySelector('[data-shell-a]');
const canvB = document.querySelector('[data-shell-b]');
const overlay = document.querySelector('[data-overlay]');
const ruleEl = document.querySelector('[data-rule]');
const genEl = document.querySelector('[data-gen]');
const bandEl = document.querySelector('[data-band]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 987654321;
const rng = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

let W = 1;
let H = 1;
let spireX = 0; // centre of the coiled spire
let centerY = 0; // cone centreline
let coneLen = 1; // spire to lip
let coneHalf = 1; // half-height at the lip
let stripW = 1; // px per generation
const MAX_GEN = 160;

let rule = RULES[0];
let ruleIdx = 0;
const cells = new Uint8Array(CELLS);
const history = new Uint8Array(MAX_GEN * CELLS);
let genCount = 0;
let front = null; // active 2d context
let frontCanvas = canvA;
let backCanvas = canvB;
let switching = false;
let acc = 0;
let lastPainted = -1;

// Pigment colours, cached: state × band tone × age bucket. Each band takes the next tone
// cycling cream, tan, sand; the automaton decides which sectors take the dark espresso
// pigment. Older bands darken toward the spire.
const DARK = [46, 32, 24];
const BAND_LIGHTS = [
  [240, 228, 201],
  [210, 180, 140],
];
const colorCache = {};
function pigment(state, band, ageBucket) {
  const key = state * 18 + band * 6 + ageBucket;
  let out = colorCache[key];
  if (out) return out;
  const age = ageBucket / 5; // 0 at the spire, 1 at the lip
  const k = 0.66 + 0.34 * age;
  const tone = state ? DARK : BAND_LIGHTS[band];
  out = `rgb(${Math.round(tone[0] * k)}, ${Math.round(tone[1] * k)}, ${Math.round(tone[2] * k)})`;
  colorCache[key] = out;
  return out;
}

// Cone half-height at distance x from the spire: slow start, accelerating flare — a shell horn.
function hAt(x) {
  const u = Math.max(0, Math.min(1, x / coneLen));
  return R0 + (coneHalf - R0) * ((Math.exp(FLARE * u) - 1) / (Math.exp(FLARE) - 1));
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  for (const c of [canvA, canvB, overlay]) {
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
  }
  spireX = W * 0.36;
  centerY = H * 0.56;
  coneLen = W * 0.5;
  coneHalf = H * 0.46;
  stripW = coneLen / SHELL_GENS;
  paintOverlayCtx();
  redrawShell();
}

let overlayCtx = null;
function paintOverlayCtx() {
  overlayCtx = overlay.getContext('2d');
  overlayCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// One automaton generation: three neighbours in, one pigment cell out. The mantle keeps
// injecting fresh pigment cells, so the rule never settles into a dead uniform stripe; every
// injection fans into a new wedge along the cone. Each chapter ends with a fresh sparse seed
// and a new band tone, so the cone never shows more than one ring-wrap of evolution.
function stepGen(g) {
  const base = (g - 1) * CELLS;
  for (let j = 0; j < CELLS; j++) {
    const l = history[base + ((j + CELLS - 1) % CELLS)];
    const c = history[base + j];
    const r = history[base + ((j + 1) % CELLS)];
    history[g * CELLS + j] = (rule >> ((l << 2) | (c << 1) | r)) & 1;
  }
  if (g % RESET_EVERY === 0) {
    for (let j = 0; j < CELLS; j++) history[g * CELLS + j] = rng() < RESET_DENSITY ? 1 : 0;
  } else if (g % SEED_EVERY === 0) {
    const p = Math.floor(rng() * CELLS);
    history[g * CELLS + (p % CELLS)] = 1;
    history[g * CELLS + ((p + 1) % CELLS)] = 1;
  }
}

function seedShell() {
  // Sparse seed ring: low density keeps the rule's signature structure legible instead of
  // dissolving into noise.
  for (let j = 0; j < CELLS; j++) cells[j] = rng() < SEED_DENSITY ? 1 : 0;
  history.set(cells, 0);
  genCount = Math.min(WARM_GENS, MAX_GEN - 4);
  for (let g = 1; g <= genCount; g++) stepGen(g);
  front = frontCanvas.getContext('2d');
  front.setTransform(DPR, 0, 0, DPR, 0, 0);
  front.clearRect(0, 0, W, H);
  drawSpire();
  for (let g = 0; g <= genCount; g++) drawGen(g);
  acc = 0;
  lastPainted = -1;
  ruleEl.textContent = String(rule);
}

// The coiled spire: a logarithmic spiral curling from the cone's start radius into its apex.
function drawSpire() {
  front.strokeStyle = 'rgba(238, 224, 196, 0.55)';
  front.lineWidth = 1.6;
  front.beginPath();
  const turns = 2.6;
  const shrink = 0.26;
  for (let i = 0; i <= 90; i++) {
    const th = (i / 90) * turns * Math.PI * 2;
    const r = R0 * 1.1 * Math.exp(-shrink * th);
    const x = spireX - Math.cos(th) * r;
    const y = centerY - Math.sin(th) * r;
    if (i === 0) front.moveTo(x, y);
    else front.lineTo(x, y);
  }
  front.stroke();
  front.fillStyle = 'rgb(46, 32, 24)';
  front.beginPath();
  front.arc(spireX, centerY, R0 * 1.1 * Math.exp(-shrink * turns * Math.PI * 2) + 1.5, 0, Math.PI * 2);
  front.fill();
}

function drawGen(g) {
  if (g >= MAX_GEN) return;
  const x0 = spireX + g * stripW - 0.5;
  const x1 = spireX + (g + 1) * stripW + 0.5;
  const hIn = hAt(g * stripW);
  const hOut = hAt((g + 1) * stripW);
  const base = g * CELLS;
  const band = Math.floor(g / RESET_EVERY) % 2;
  const ageBucket = Math.min(5, Math.floor((g / SHELL_GENS) * 6));
  for (let j = 0; j < CELLS; j++) {
    const y0a = centerY + (-0.5 + j / CELLS) * 2 * hIn;
    const y1a = centerY + (-0.5 + (j + 1) / CELLS) * 2 * hIn;
    const y0b = centerY + (-0.5 + j / CELLS) * 2 * hOut;
    const y1b = centerY + (-0.5 + (j + 1) / CELLS) * 2 * hOut;
    front.fillStyle = pigment(history[base + j], band, ageBucket);
    front.beginPath();
    front.moveTo(x0, y0a);
    front.lineTo(x1, y0a);
    front.lineTo(x1, y0b);
    front.lineTo(x1, y1b);
    front.lineTo(x0, y1b);
    front.lineTo(x0, y0a);
    front.closePath();
    front.fill();
  }
}

function advance() {
  if (genCount + 1 >= MAX_GEN || genCount + 1 > SHELL_GENS) {
    startNextShell();
    return;
  }
  genCount += 1;
  stepGen(genCount);
  drawGen(genCount);
}

function startNextShell() {
  if (switching) return;
  switching = true;
  ruleIdx = (ruleIdx + 1) % RULES.length;
  rule = RULES[ruleIdx];
  // New shell grows on the hidden canvas; fade the finished one out.
  const oldFront = frontCanvas;
  frontCanvas = backCanvas;
  backCanvas = oldFront;
  seedShell();
  frontCanvas.classList.remove('dim');
  backCanvas.classList.add('dim');
  setTimeout(() => {
    const b = oldFront.getContext('2d');
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.clearRect(0, 0, oldFront.width, oldFront.height);
    switching = false;
  }, FADE_MS + 60);
}

function redrawShell() {
  front = frontCanvas.getContext('2d');
  front.setTransform(DPR, 0, 0, DPR, 0, 0);
  front.clearRect(0, 0, W, H);
  drawSpire();
  for (let g = 0; g <= genCount; g++) drawGen(g);
}

let last = performance.now() / 1000;

function frame() {
  const now = performance.now() / 1000;
  let dt = now - last;
  last = now;
  if (dt > 0.15) dt = 0.15;
  acc += dt * 1000;
  let guard = 4;
  while (acc >= ROW_MS && guard-- > 0) {
    acc -= ROW_MS;
    advance();
  }

  overlayCtx.clearRect(0, 0, W, H);
  const edgeX = spireX + genCount * stripW;
  const hEdge = hAt(genCount * stripW);

  // Cone profile: outline curves above and below the painted bands.
  overlayCtx.strokeStyle = 'rgba(16, 11, 8, 0.9)';
  overlayCtx.lineWidth = 2;
  for (let sign = -1; sign <= 1; sign += 2) {
    overlayCtx.beginPath();
    for (let x = 0; x <= genCount * stripW; x += 10) {
      const px = spireX + x;
      const py = centerY + sign * hAt(x);
      if (x === 0) overlayCtx.moveTo(px, py);
      else overlayCtx.lineTo(px, py);
    }
    overlayCtx.lineTo(edgeX, centerY + sign * hEdge);
    overlayCtx.stroke();
  }
  // Rim light along the upper profile.
  overlayCtx.strokeStyle = 'rgba(240, 211, 162, 0.28)';
  overlayCtx.lineWidth = 1.2;
  overlayCtx.beginPath();
  for (let x = 0; x <= genCount * stripW; x += 10) {
    const px = spireX + x;
    const py = centerY - hAt(x);
    if (x === 0) overlayCtx.moveTo(px, py);
    else overlayCtx.lineTo(px, py);
  }
  overlayCtx.stroke();

  // Glowing aperture lip: a wide soft band behind a bright core line, pulsing gently.
  const pulse = 0.45 + 0.2 * Math.sin(now * 3.4);
  overlayCtx.strokeStyle = `rgba(242, 208, 152, ${(pulse * 0.35).toFixed(3)})`;
  overlayCtx.lineWidth = 9;
  overlayCtx.beginPath();
  overlayCtx.moveTo(edgeX, centerY - hEdge);
  overlayCtx.lineTo(edgeX, centerY + hEdge);
  overlayCtx.stroke();
  overlayCtx.strokeStyle = `rgba(245, 214, 158, ${pulse.toFixed(3)})`;
  overlayCtx.lineWidth = 2.5;
  overlayCtx.beginPath();
  overlayCtx.moveTo(edgeX, centerY - hEdge);
  overlayCtx.lineTo(edgeX, centerY + hEdge);
  overlayCtx.stroke();

  if (genCount !== lastPainted) {
    lastPainted = genCount;
    genEl.textContent = String(genCount).padStart(4, '0');
    bandEl.textContent = `${genCount}/${SHELL_GENS}`;
  }

  requestAnimationFrame(frame);
}

layout();
seedShell();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
