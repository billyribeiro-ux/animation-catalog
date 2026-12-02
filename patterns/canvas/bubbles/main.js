/**
 * Bubbles. Each bubble belongs to a size class, rises at a speed that grows with its radius
 * and sways on its own sine. The height at which it will pop is chosen when it spawns, for
 * most of them just under the surface. A pop is a ring that opens and fades plus a ring of
 * droplets. Bubble bodies are pre-rendered per size class, so a frame is only sprite blits.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 170; // bubbles in the water
const RISE = [22, 3.6]; // px/s: base rise speed, plus this much per px of radius
const WOBBLE = [6, 0.5]; // px: sway amplitude, base plus this much per px of radius
const WOBBLE_RATE = [1.2, 2.6]; // rad/s: how fast a bubble sways
const TOP_POP = [0.03, 0.2]; // share of the height where most bubbles pop
const EARLY_POP = 0.3; // share of bubbles that pop somewhere lower down instead
const POP_LIFE = 0.3; // seconds a pop ring takes to open
const DROPLETS = 6; // droplets thrown by a pop
const SIZES = [3, 4, 5, 6, 7, 8, 10, 12, 14, 16, 19, 22, 26]; // bubble radii in px, one sprite each
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;
const TAU = Math.PI * 2;
const DROPLET_LIFE = 0.4;
const CLASSES = SIZES.length;
const PAD = 3; // px of transparent margin around a bubble sprite
const RIM = [8, 78, 78];
const between = (range) => range[0] + Math.random() * (range[1] - range[0]);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const x = new Float32Array(COUNT);
const y = new Float32Array(COUNT);
const popAt = new Float32Array(COUNT);
const phase = new Float32Array(COUNT);
const rate = new Float32Array(COUNT);
const kind = new Uint8Array(COUNT);

const MAX_POPS = 48;
const popX = new Float32Array(MAX_POPS);
const popY = new Float32Array(MAX_POPS);
const popR = new Float32Array(MAX_POPS);
const popAge = new Float32Array(MAX_POPS);
let pops = 0;

const MAX_DROPLETS = 360;
const dropX = new Float32Array(MAX_DROPLETS);
const dropY = new Float32Array(MAX_DROPLETS);
const dropVX = new Float32Array(MAX_DROPLETS);
const dropVY = new Float32Array(MAX_DROPLETS);
const dropAge = new Float32Array(MAX_DROPLETS);
let droplets = 0;

let width = 0;
let height = 0;
let dpr = 1;
let sheets = []; // per size class: the sprite, its size and its centre, in CSS px

// A glassy body: a faint fill, a dark rim, an inner light and two white reflections.
function makeBubble(radius) {
  const size = radius * 2 + PAD * 2;
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = Math.ceil(size * dpr);
  const g = sheet.getContext('2d');
  g.scale(dpr, dpr);
  g.translate(radius + PAD, radius + PAD);
  g.lineCap = 'round';

  g.fillStyle = 'rgba(255, 255, 255, 0.16)';
  g.beginPath();
  g.arc(0, 0, radius, 0, TAU);
  g.fill();

  g.strokeStyle = `rgba(${RIM[0]}, ${RIM[1]}, ${RIM[2]}, 0.52)`;
  g.lineWidth = Math.max(0.8, radius * 0.075);
  g.beginPath();
  g.arc(0, 0, radius - g.lineWidth / 2, 0, TAU);
  g.stroke();

  g.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  g.lineWidth = Math.max(0.8, radius * 0.08);
  g.beginPath();
  g.arc(0, 0, radius * 0.84, 0, TAU);
  g.stroke();

  g.strokeStyle = '#ffffff';
  g.lineWidth = Math.max(1, radius * 0.17);
  g.beginPath();
  g.arc(0, 0, radius * 0.64, Math.PI * 1.08, Math.PI * 1.6);
  g.stroke();

  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(-radius * 0.42, -radius * 0.46, Math.max(0.8, radius * 0.12), 0, TAU);
  g.fill();

  g.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  g.lineWidth = Math.max(0.7, radius * 0.1);
  g.beginPath();
  g.arc(0, 0, radius * 0.7, Math.PI * 0.1, Math.PI * 0.38);
  g.stroke();

  return { image: sheet, size, center: radius + PAD };
}

function spawn(index, initial) {
  const classIndex = Math.min(CLASSES - 1, (Math.random() ** 1.7 * CLASSES) | 0);
  kind[index] = classIndex;
  phase[index] = Math.random() * TAU;
  rate[index] = between(WOBBLE_RATE);
  popAt[index] = height * (Math.random() < EARLY_POP ? 0.22 + Math.random() * 0.48 : between(TOP_POP));
  x[index] = Math.random() * width;
  // On the first pass bubbles are spread between their pop height and the bottom, so the
  // water is already full when the page appears.
  y[index] = initial ? popAt[index] + Math.random() * (height - popAt[index]) : height + SIZES[classIndex] + Math.random() * 60;
}

function burst(bx, by, radius) {
  if (pops < MAX_POPS) {
    popX[pops] = bx;
    popY[pops] = by;
    popR[pops] = radius;
    popAge[pops] = 0;
    pops++;
  }
  for (let droplet = 0; droplet < DROPLETS && droplets < MAX_DROPLETS; droplet++) {
    const angle = (droplet / DROPLETS) * TAU + Math.random() * 0.6;
    const speed = 46 + Math.random() * 60;
    dropX[droplets] = bx;
    dropY[droplets] = by;
    dropVX[droplets] = Math.cos(angle) * speed;
    dropVY[droplets] = Math.sin(angle) * speed - 30;
    dropAge[droplets] = 0;
    droplets++;
  }
}

function build() {
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  width = hero.clientWidth;
  height = hero.clientHeight;
  if (!width || !height) return;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  sheets = SIZES.map((radius) => makeBubble(radius));
  pops = 0;
  droplets = 0;
  for (let index = 0; index < COUNT; index++) spawn(index, true);
}

function step(dt, time) {
  for (let index = 0; index < COUNT; index++) {
    const radius = SIZES[kind[index]];
    x[index] += Math.cos(time * rate[index] + phase[index]) * (WOBBLE[0] + WOBBLE[1] * radius) * rate[index] * dt;
    y[index] -= (RISE[0] + RISE[1] * radius) * dt;
    if (y[index] <= popAt[index]) {
      burst(x[index], y[index], radius);
      spawn(index, false);
    }
  }

  for (let index = 0; index < pops; index++) {
    popAge[index] += dt;
    if (popAge[index] >= POP_LIFE) {
      pops--;
      popX[index] = popX[pops];
      popY[index] = popY[pops];
      popR[index] = popR[pops];
      popAge[index] = popAge[pops];
      index--;
    }
  }

  for (let index = 0; index < droplets; index++) {
    dropVY[index] += 260 * dt;
    dropX[index] += dropVX[index] * dt;
    dropY[index] += dropVY[index] * dt;
    dropAge[index] += dt;
    if (dropAge[index] >= DROPLET_LIFE) {
      droplets--;
      dropX[index] = dropX[droplets];
      dropY[index] = dropY[droplets];
      dropVX[index] = dropVX[droplets];
      dropVY[index] = dropVY[droplets];
      dropAge[index] = dropAge[droplets];
      index--;
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  const lastClass = CLASSES - 1;

  for (let index = 0; index < COUNT; index++) {
    const classIndex = kind[index];
    const sheet = sheets[classIndex];
    ctx.globalAlpha = 0.55 + 0.45 * (classIndex / lastClass);
    ctx.drawImage(sheet.image, x[index] - sheet.center, y[index] - sheet.center, sheet.size, sheet.size);
  }

  ctx.strokeStyle = `rgb(${RIM[0]}, ${RIM[1]}, ${RIM[2]})`;
  for (let index = 0; index < pops; index++) {
    const t = popAge[index] / POP_LIFE;
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 1.3 * (1 - t) + 0.3;
    const radius = popR[index] * (1 + 0.65 * (1 - (1 - t) * (1 - t)));
    ctx.beginPath();
    ctx.arc(popX[index], popY[index], radius, 0, TAU);
    ctx.stroke();
  }

  ctx.fillStyle = `rgb(${RIM[0]}, ${RIM[1]}, ${RIM[2]})`;
  for (let index = 0; index < droplets; index++) {
    ctx.globalAlpha = (1 - dropAge[index] / DROPLET_LIFE) * 0.75;
    ctx.fillRect(dropX[index] - 0.9, dropY[index] - 0.9, 1.8, 1.8);
  }
  ctx.globalAlpha = 1;
}

let last = performance.now();
let elapsed = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05) * MOTION;
  last = now;
  elapsed += dt;
  step(dt, elapsed);
  draw();
  requestAnimationFrame(frame);
}

build();
requestAnimationFrame(frame);
window.addEventListener('resize', build);
