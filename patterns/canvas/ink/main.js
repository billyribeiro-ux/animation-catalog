/**
 * Ink in water on a 2D canvas. Grains of ink are carried by a curl-noise current, which has no
 * divergence, so they swirl without piling up; they are billowed outward from the drop while
 * young and pulled down by their own weight. Every grain stains a half-resolution sheet along
 * the line it just travelled, and a slow four-way blur lets each stain keep spreading long
 * after its grains have settled.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAINS = 2800; // size of the pool; settled grains are reused by the next drop
const PER_DROP = 900; // grains released by one drop
const POUR = 0.45; // seconds a drop takes to release its grains
const LIFE = [2.4, 4.2]; // seconds the lightest and the heaviest grain stay in suspension
const FLOW = 90; // px/s strength of the curl-noise current
const PUSH = 120; // px/s outward billow of a grain the instant it is released
const FINGERS = 0.9; // how much the billow varies from place to place; this makes the tendrils
const SINK = 9; // px/s at which the lightest grain settles
const FOLLOW = 2.6; // per second: how quickly a grain takes the speed of the water around it
const JITTER = 90; // px/s² of Brownian kick
const STAIN = 0.075; // alpha of one grain's mark on the sheet
const BLEED = 0.05; // share of every stain handed to its neighbours, sixty times a second
const SCALE = 0.5; // sheet resolution relative to the tank
const STEP = 1 / 60; // seconds of suspension per simulation step
const INKS = ['#1f3a8f', '#c9341d', '#16141a']; // indigo, vermilion, sumi: cycled by successive drops
const NAMES = ['Indigo', 'Vermilion', 'Sumi'];
const TEMPER = [
  // per ink: how freely it spreads and how fast it sinks
  [1, 1],
  [1.25, 0.55],
  [0.8, 1.6],
];
const PAPER = '#f8f4ec';
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const water = document.querySelector('[data-water]');
const canvas = document.querySelector('[data-sheet]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-drop]');
const TAU = Math.PI * 2;

// Grains: one typed array per property, so the loop allocates nothing.
const gx = new Float32Array(GRAINS);
const gy = new Float32Array(GRAINS);
const wasX = new Float32Array(GRAINS);
const wasY = new Float32Array(GRAINS);
const vx = new Float32Array(GRAINS);
const vy = new Float32Array(GRAINS);
const age = new Float32Array(GRAINS);
const span = new Float32Array(GRAINS);
const fromX = new Float32Array(GRAINS); // centre of the drop a grain came from
const fromY = new Float32Array(GRAINS);
const ink = new Uint8Array(GRAINS);
const group = new Uint8Array(GRAINS); // stain path a grain belongs to this frame
let cursor = 0;
let waiting = 0; // grains still to be released by the drop in progress
let originX = 0;
let originY = 0;
let originInk = 0;
let drops = 0;

// The sheet is double-buffered so the blur can read one canvas and write the other.
const sheetA = document.createElement('canvas');
const sheetB = document.createElement('canvas');
const inkA = sheetA.getContext('2d');
const inkB = sheetB.getContext('2d');
let front = sheetA;
let back = sheetB;
let pen = inkA; // context of the sheet currently shown

let W = 0;
let H = 0;
let unit = 1;
let dpr = 1;
let clock = 0;

// Smooth value noise and its curl: the current is the gradient of the noise turned a quarter,
// which is what makes it free of divergence.
const hash = (x, y) => {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
function noise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
let flowX = 0;
let flowY = 0;
function curl(x, y, time) {
  // Two octaves that drift apart in time, so the current keeps changing shape.
  const ax = x * 0.0085 + time * 0.11;
  const ay = y * 0.0085 - time * 0.07;
  const bx = x * 0.027 - time * 0.16;
  const by = y * 0.027 + time * 0.12;
  flowX = (noise(ax, ay + 1) + 0.45 * noise(bx, by + 1) - noise(ax, ay - 1) - 0.45 * noise(bx, by - 1)) * 1.5;
  flowY = -(noise(ax + 1, ay) + 0.45 * noise(bx + 1, by) - noise(ax - 1, ay) - 0.45 * noise(bx - 1, by)) * 1.5;
}

function layout() {
  const w = Math.max(1, water.clientWidth);
  const h = Math.max(1, water.clientHeight);
  const sw = Math.max(2, Math.round(w * SCALE));
  const sh = Math.max(2, Math.round(h * SCALE));
  if (w === W && h === H && sheetA.width === sw) return;
  W = w;
  H = h;
  unit = Math.max(0.5, Math.min(H / 720, W / 717));
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  // Keep what is already in the tank across a resize.
  const keep = document.createElement('canvas');
  keep.width = front.width;
  keep.height = front.height;
  keep.getContext('2d').drawImage(front, 0, 0);
  for (const [sheet, g] of [
    [sheetA, inkA],
    [sheetB, inkB],
  ]) {
    sheet.width = sw;
    sheet.height = sh;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.lineCap = 'round';
    g.lineWidth = 1.5;
    g.fillStyle = PAPER;
    g.fillRect(0, 0, sw, sh);
    g.drawImage(keep, 0, 0, sw, sh);
  }
}

function pour(x, y) {
  originX = x;
  originY = y;
  originInk = drops % INKS.length;
  waiting = PER_DROP;
  drops++;
  readout.textContent = `Drop ${String(drops).padStart(2, '0')} · ${NAMES[originInk]}`;
}

function release(count) {
  for (let n = 0; n < count; n++) {
    const i = cursor;
    cursor = (cursor + 1) % GRAINS;
    const angle = Math.random() * TAU;
    const speed = (15 + Math.random() * 55) * unit;
    gx[i] = wasX[i] = fromX[i] = originX + (Math.random() - 0.5) * 4 * unit;
    gy[i] = wasY[i] = fromY[i] = originY + (Math.random() - 0.5) * 4 * unit;
    vx[i] = Math.cos(angle) * speed;
    vy[i] = Math.sin(angle) * speed + 22 * unit;
    age[i] = 0;
    span[i] = LIFE[0] + (LIFE[1] - LIFE[0]) * Math.random();
    ink[i] = originInk;
  }
}

function advance(dt, time) {
  if (waiting > 0) {
    const due = Math.min(waiting, Math.ceil((PER_DROP * dt) / POUR));
    release(due);
    waiting -= due;
  }
  const follow = Math.min(1, FOLLOW * dt);
  const kick = JITTER * unit * dt;
  const flow = FLOW * unit;
  const push = PUSH * unit;
  const sink = SINK * unit;
  for (let i = 0; i < GRAINS; i++) {
    if (age[i] >= span[i]) {
      group[i] = 12; // settled: nothing left to stain
      continue;
    }
    age[i] += dt;
    const x = gx[i];
    const y = gy[i];
    const left = 1 - age[i] / span[i]; // share of its life the grain has left
    const temper = TEMPER[ink[i]];
    curl(x, y, time);
    let dx = x - fromX[i];
    let dy = y - fromY[i];
    const d = Math.sqrt(dx * dx + dy * dy) + 0.01;
    // The billow is strong while the grain is young and uneven from place to place: the unevenness
    // is what grows tendrils instead of a clean ring.
    const billow = push * left * left * (1 - FINGERS * 0.5 + FINGERS * noise(x * 0.012, y * 0.012));
    const driftX = flowX * flow * temper[0] + (dx / d) * billow;
    const driftY = flowY * flow * temper[0] + (dy / d) * billow + sink * temper[1];
    wasX[i] = x;
    wasY[i] = y;
    vx[i] += (driftX - vx[i]) * follow + (Math.random() - 0.5) * kick;
    vy[i] += (driftY - vy[i]) * follow + (Math.random() - 0.5) * kick;
    gx[i] = x + vx[i] * dt;
    gy[i] = y + vy[i] * dt;
    const density = Math.min(1, age[i] / 0.12) * left * left;
    group[i] = ink[i] * 4 + Math.min(3, (density * 3.999) | 0);
  }
  // Twelve stain paths: three inks by four densities.
  for (let path = 0; path < 12; path++) {
    pen.globalAlpha = (STAIN * ((path & 3) + 1)) / 4;
    pen.strokeStyle = INKS[path >> 2];
    pen.beginPath();
    let drawn = false;
    for (let i = 0; i < GRAINS; i++) {
      if (group[i] !== path) continue;
      pen.moveTo(wasX[i] * SCALE, wasY[i] * SCALE);
      pen.lineTo(gx[i] * SCALE, gy[i] * SCALE);
      drawn = true;
    }
    if (drawn) pen.stroke();
  }
}

function bleed() {
  const g = back === sheetA ? inkA : inkB;
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.drawImage(front, 0, 0);
  g.globalAlpha = BLEED / 4;
  g.drawImage(front, 1, 0);
  g.drawImage(front, -1, 0);
  g.drawImage(front, 0, 1);
  g.drawImage(front, 0, -1);
  g.globalAlpha = 1;
  back = front;
  front = front === sheetA ? sheetB : sheetA;
  pen = g;
}

function present() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(front, 0, 0, W, H);
}

water.addEventListener('click', (event) => {
  const box = water.getBoundingClientRect();
  pour(event.clientX - box.left, event.clientY - box.top);
});
document.querySelector('[data-pour]').addEventListener('click', () => {
  pour(W * (0.3 + Math.random() * 0.4), H * (0.25 + Math.random() * 0.5));
});

layout();
new ResizeObserver(layout).observe(water);

// Two drops are already blooming when the page opens.
pour(W * 0.36, H * 0.4);
for (let i = 0; i < 90; i++) {
  advance(STEP, clock);
  bleed();
  clock += STEP;
}
pour(W * 0.6, H * 0.58);
for (let i = 0; i < 96; i++) {
  advance(STEP, clock);
  bleed();
  clock += STEP;
}

let last = performance.now();
let owed = 0; // seconds of suspension still to run, so slow frames slow nothing down
requestAnimationFrame(function frame(now) {
  const started = performance.now();
  owed = Math.min(0.5, owed + (now - last) / 1000);
  last = now;
  while (owed >= STEP && performance.now() - started < 40) {
    advance(STEP, clock);
    bleed();
    clock += STEP;
    owed -= STEP;
  }
  present();
  requestAnimationFrame(frame);
});
