/**
 * Music note trail. Notes lift off the pointer's path, sway upward with a slow rotation and
 * dissolve before the next bar. The glyphs (quarters, eighths, beamed pairs, sixteenths) are
 * drawn procedurally each frame; a pulsing equalizer strip along the bottom keeps the page
 * playing even while the pointer rests.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_DIST = 30;     // px of pointer travel between notes
const LIFE_MIN = 2.1;      // shortest note lifetime, seconds
const LIFE_RANGE = 0.9;    // extra lifetime spread
const RISE_MIN = 52;       // slowest upward drift, px/s
const RISE_RANGE = 46;     // drift spread
const SWAY_AMP = 17;       // horizontal sway amplitude, px
const ROT_AMP = 0.42;      // rotation swing, radians
const POP_TIME = 0.22;     // seconds of pop-in scale
const FADE_TAIL = 0.7;     // seconds of fade-out at the end of a life
const AMBIENT_EVERY = 1.8; // seconds between idle notes rising off the equalizer
const MAX_NOTES = 70;
const BARS = 26;           // equalizer bars
const BAR_MAX = 92;        // tallest bar, px
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const notesEl = document.querySelector('[data-notes]');
const keyEl = document.querySelector('[data-key]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;

function resize() {
  W = stage.clientWidth || 2;
  H = stage.clientHeight || 2;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(stage);
resize();

const COLORS = ['#f0b64c', '#efe6d2', '#e8684a'];
const KEYS = ['A minor', 'C major', 'E minor', 'G major', 'D minor'];
keyEl.textContent = KEYS[Math.floor(Math.random() * KEYS.length)];

// --- Glyph drawing ----------------------------------------------------------------------------
function drawGlyph(type) {
  const head = (x, y) => {
    ctx.beginPath();
    ctx.ellipse(x, y, 7, 5.2, -0.38, 0, Math.PI * 2);
    ctx.fill();
  };
  const stem = (x, top, bottom) => {
    ctx.fillRect(x, top, 2.4, bottom - top);
  };
  const flag = (x, y) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 12, y + 4, x + 14, y + 14, x + 7, y + 24);
    ctx.bezierCurveTo(x + 11, y + 14, x + 8, y + 7, x, y + 8);
    ctx.closePath();
    ctx.fill();
  };
  if (type === 0) {
    // Quarter
    head(0, 0);
    stem(5.8, -34, 2);
  } else if (type === 1) {
    // Eighth
    head(0, 0);
    stem(5.8, -34, 2);
    flag(8.2, -34);
  } else if (type === 2) {
    // Beamed pair
    head(0, 0);
    head(26, -6);
    stem(5.8, -34, 2);
    stem(31.8, -40, -4);
    ctx.beginPath();
    ctx.moveTo(5.8, -34);
    ctx.lineTo(31.8, -40);
    ctx.lineTo(31.8, -33.5);
    ctx.lineTo(5.8, -27.5);
    ctx.closePath();
    ctx.fill();
  } else {
    // Sixteenth
    head(0, 0);
    stem(5.8, -34, 2);
    flag(8.2, -34);
    flag(8.2, -25);
  }
}

// --- State ------------------------------------------------------------------------------------
const notes = [];
const energy = new Float32Array(BARS);
let spawned = 0;
let lastAmbient = 0;
let lastBar = -1;

function spawn(x, y, now, dim) {
  const roll = Math.random();
  const type = roll < 0.3 ? 0 : roll < 0.62 ? 1 : roll < 0.85 ? 2 : 3;
  const color = COLORS[Math.random() < 0.5 ? 0 : Math.random() < 0.6 ? 1 : 2];
  notes.push({
    x0: x + (Math.random() - 0.5) * 18,
    y0: y + (Math.random() - 0.5) * 12,
    t0: now,
    life: LIFE_MIN + Math.random() * LIFE_RANGE,
    type,
    color,
    scale: (0.85 + Math.random() * 0.5) * (dim ? 0.9 : 1),
    vx: (Math.random() - 0.5) * 26,
    rise: RISE_MIN + Math.random() * RISE_RANGE,
    swA: SWAY_AMP * (0.6 + Math.random() * 0.8),
    swF: 0.8 + Math.random() * 1.1,
    ph: Math.random() * Math.PI * 2,
    r0: (Math.random() - 0.5) * 0.5,
    rA: ROT_AMP * (0.5 + Math.random() * 0.9),
    alphaMax: dim ? 0.45 : 0.95,
  });
  spawned++;
  if (notes.length > MAX_NOTES) notes.shift();
  const bar = Math.floor(Math.random() * BARS);
  energy[bar] = Math.min(1, energy[bar] + 0.85);
  if (bar > 0) energy[bar - 1] = Math.min(1, energy[bar - 1] + 0.35);
  if (bar < BARS - 1) energy[bar + 1] = Math.min(1, energy[bar + 1] + 0.35);
  lastBar = bar;
}

// --- Pointer ----------------------------------------------------------------------------------
let px = -1;
let py = -1;
let anchorX = 0;
let anchorY = 0;

window.addEventListener('pointermove', (event) => {
  const x = event.clientX;
  const y = event.clientY;
  if (px < 0) {
    px = x;
    py = y;
    anchorX = x;
    anchorY = y;
    return;
  }
  const dist = Math.hypot(x - px, y - py);
  if (dist > 240) {
    px = x;
    py = y;
    anchorX = x;
    anchorY = y;
    return;
  }
  const now = performance.now() / 1000;
  while (Math.hypot(x - anchorX, y - anchorY) >= SPAWN_DIST) {
    const seg = Math.hypot(x - anchorX, y - anchorY);
    const sx = anchorX + ((x - anchorX) / seg) * SPAWN_DIST;
    const sy = anchorY + ((y - anchorY) / seg) * SPAWN_DIST;
    spawn(sx, sy, now, false);
    anchorX = sx;
    anchorY = sy;
  }
  px = x;
  py = y;
});

// --- Render -----------------------------------------------------------------------------------
const pad3 = (n) => String(Math.max(0, n)).padStart(3, '0');
let shownNotes = -1;
let stripY = 0;
let stripW = 0;

function render(now, dt) {
  ctx.clearRect(0, 0, W, H);

  // Equalizer strip along the bottom.
  stripW = Math.min(W * 0.62, 860);
  stripY = H - 74;
  const bw = stripW / BARS;
  for (let i = 0; i < BARS; i++) {
    energy[i] = Math.max(0, energy[i] - dt * 1.7);
    const idle = 0.07 + 0.05 * Math.sin(now * 2 + i * 0.42);
    const e = Math.max(energy[i], idle);
    const bh = 5 + e * BAR_MAX;
    ctx.globalAlpha = 0.28 + e * 0.5;
    ctx.fillStyle = i === lastBar && energy[i] > 0.4 ? '#e8684a' : '#f0b64c';
    ctx.beginPath();
    ctx.roundRect((W - stripW) / 2 + i * bw + bw * 0.18, stripY - bh, bw * 0.64, bh, 3);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Idle notes keep the session playing while the pointer rests.
  if (now - lastAmbient > AMBIENT_EVERY) {
    lastAmbient = now;
    spawn((W - stripW) / 2 + Math.random() * stripW, stripY - 8, now, true);
  }

  // Floating notes.
  while (notes.length && now - notes[0].t0 > notes[0].life) notes.shift();
  let live = 0;
  for (const n of notes) {
    const age = now - n.t0;
    if (age < n.life) live++;
    const pop = 1 + Math.sin(Math.min(1, age / POP_TIME) * Math.PI) * 0.18;
    const scale = n.scale * Math.min(1, age / POP_TIME) * pop;
    const x = n.x0 + n.vx * age + Math.sin(age * n.swF * Math.PI + n.ph) * n.swA;
    const y = n.y0 - n.rise * age;
    const rot = n.r0 + Math.sin(age * n.swF * 0.7 * Math.PI + n.ph) * n.rA;
    const fadeTail = Math.min(1, Math.max(0, (n.life - age) / FADE_TAIL));
    const alpha = n.alphaMax * Math.min(1, age / (POP_TIME * 0.8)) * fadeTail;
    if (alpha <= 0.01) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = n.color;
    drawGlyph(n.type);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  if (live !== shownNotes) {
    notesEl.textContent = pad3(live);
    shownNotes = live;
  }
}

let lastFrame = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - lastFrame) / 1000);
  lastFrame = nowMs;
  render(now, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
