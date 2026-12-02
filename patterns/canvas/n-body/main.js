/**
 * N-body. Every star pulls on every other one: each fixed step walks all pairs once, adds the
 * central mass and, while the pointer is over the hero, a gravity well at the pointer, then
 * integrates with a symplectic Euler step. Stars that fall into the middle or are flung out
 * are respawned on fresh orbits. Trails live on their own canvas, faded a little every frame,
 * so a star leaves a smooth line whatever its speed.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BODIES = 420; // stars besides the central one
const GRAVITY = 9000; // gravitational constant, in px³ per unit mass per second²
const CENTRE_MASS = 1000; // mass of the fixed star the others orbit
const MASS = [0.6, 2.4]; // mass range of a star; it also sets its colour and size
const SOFTENING = 7; // px; keeps close encounters finite
const STEP = 1 / 120; // seconds of simulation per solve
const WARMUP = 2; // seconds simulated before the first frame
const POINTER_MASS = 700; // mass of the gravity well carried by the pointer
const FADE = 0.08; // share of the trail canvas erased every frame
const ESCAPE = 1.25; // how far out, in central radii, a body counts as lost
const COLORS = ['#9fb8ff', '#f4f1ea', '#ffb057']; // light, medium and heavy stars
const PALETTE = { bg: '#050608', well: '#7aa7ff', core: '#fff8ea' };
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const SOFT2 = SOFTENING * SOFTENING;
const FADE_STYLE = `rgba(0, 0, 0, ${FADE})`;
const hero = document.querySelector('.hero');
const trailCanvas = document.querySelector('[data-trail]');
const headCanvas = document.querySelector('[data-heads]');
const ejectionsOut = document.querySelector('[data-ejections]');
const trail = trailCanvas.getContext('2d');
const heads = headCanvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 13;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Index 0 is the fixed centre; it takes part in every pair but is never moved.
const COUNT = BODIES + 1;
const px = new Float32Array(COUNT);
const py = new Float32Array(COUNT);
const vx = new Float32Array(COUNT);
const vy = new Float32Array(COUNT);
const ax = new Float32Array(COUNT);
const ay = new Float32Array(COUNT);
const lx = new Float32Array(COUNT); // where each star was when the trail was last drawn
const ly = new Float32Array(COUNT);
const mass = new Float32Array(COUNT);
const size = new Float32Array(COUNT);
const group = new Uint8Array(COUNT);
mass[0] = CENTRE_MASS;
group[0] = 1;

let width = 1;
let height = 1;
let unit = 1;
let centreX = 0;
let centreY = 0;
let radius = 1;
let far = 1;
let glow = null;

// A star on a near-circular orbit about the centre.
function spawn(index) {
  const reach = radius * (0.16 + random() * 0.74);
  const angle = random() * TAU;
  const speed = Math.sqrt((GRAVITY * CENTRE_MASS) / reach) * (0.92 + random() * 0.16);
  px[index] = centreX + Math.cos(angle) * reach;
  py[index] = centreY + Math.sin(angle) * reach;
  vx[index] = -Math.sin(angle) * speed;
  vy[index] = Math.cos(angle) * speed;
  mass[index] = MASS[0] + random() * (MASS[1] - MASS[0]);
  size[index] = (0.9 + ((mass[index] - MASS[0]) / (MASS[1] - MASS[0])) * 1.1) * unit;
  group[index] = mass[index] < 1.2 ? 0 : mass[index] < 1.9 ? 1 : 2;
  lx[index] = px[index];
  ly[index] = py[index];
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  for (const canvas of [trailCanvas, headCanvas]) {
    canvas.width = Math.round(width * DPR);
    canvas.height = Math.round(height * DPR);
  }
  trail.setTransform(DPR, 0, 0, DPR, 0, 0);
  heads.setTransform(DPR, 0, 0, DPR, 0, 0);
  trail.lineCap = 'round';
  unit = Math.max(0.6, Math.min(1.4, Math.min(width / 1280, height / 720)));
  const stacked = width < 900;
  const nextX = width * (stacked ? 0.5 : 0.66);
  const nextY = height * (stacked ? 0.64 : 0.5);
  const nextRadius = Math.min(height * (stacked ? 0.25 : 0.42), width * 0.25);
  if (radius !== 1) {
    const scale = nextRadius / radius;
    for (let index = 0; index < COUNT; index++) {
      px[index] = nextX + (px[index] - centreX) * scale;
      py[index] = nextY + (py[index] - centreY) * scale;
      lx[index] = px[index];
      ly[index] = py[index];
      vx[index] *= scale;
      vy[index] *= scale;
    }
  }
  centreX = nextX;
  centreY = nextY;
  radius = nextRadius;
  far = (radius * ESCAPE) ** 2;
  px[0] = centreX;
  py[0] = centreY;
  for (let index = 1; index < COUNT; index++) size[index] = (0.9 + ((mass[index] - MASS[0]) / (MASS[1] - MASS[0])) * 1.1) * unit;
  glow = heads.createRadialGradient(centreX, centreY, 0, centreX, centreY, 110 * unit);
  glow.addColorStop(0, 'rgba(255, 236, 200, 0.85)');
  glow.addColorStop(0.3, 'rgba(255, 190, 120, 0.28)');
  glow.addColorStop(1, 'rgba(255, 170, 90, 0)');
}

const pointer = { x: 0, y: 0, wellX: 0, wellY: 0, weight: 0, active: false };

hero.addEventListener('pointermove', (event) => {
  const rect = headCanvas.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  if (!pointer.active) {
    pointer.wellX = pointer.x;
    pointer.wellY = pointer.y;
  }
  pointer.active = true;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function solve() {
  ax.fill(0);
  ay.fill(0);
  for (let i = 0; i < COUNT; i++) {
    const xi = px[i];
    const yi = py[i];
    let pushX = 0;
    let pushY = 0;
    for (let j = i + 1; j < COUNT; j++) {
      const dx = px[j] - xi;
      const dy = py[j] - yi;
      const d2 = dx * dx + dy * dy + SOFT2;
      const pull = GRAVITY / (d2 * Math.sqrt(d2));
      const onI = pull * mass[j];
      const onJ = pull * mass[i];
      pushX += onI * dx;
      pushY += onI * dy;
      ax[j] -= onJ * dx;
      ay[j] -= onJ * dy;
    }
    ax[i] += pushX;
    ay[i] += pushY;
  }
  if (pointer.weight > 0.001) {
    const strength = GRAVITY * POINTER_MASS * pointer.weight;
    for (let i = 1; i < COUNT; i++) {
      const dx = pointer.wellX - px[i];
      const dy = pointer.wellY - py[i];
      const d2 = dx * dx + dy * dy + SOFT2;
      const pull = strength / (d2 * Math.sqrt(d2));
      ax[i] += pull * dx;
      ay[i] += pull * dy;
    }
  }
  for (let i = 1; i < COUNT; i++) {
    vx[i] += ax[i] * STEP;
    vy[i] += ay[i] * STEP;
    px[i] += vx[i] * STEP;
    py[i] += vy[i] * STEP;
    const dx = px[i] - centreX;
    const dy = py[i] - centreY;
    const d2 = dx * dx + dy * dy;
    if (d2 > far || d2 < 36) {
      ejections++;
      spawn(i);
    }
  }
}

let ejections = 0;
let shownEjections = -1;
let last = 0;
let carry = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const settle = 1 - Math.exp(-dt * 8);
  pointer.weight += ((pointer.active ? 1 : 0) - pointer.weight) * (1 - Math.exp(-dt * 6));
  pointer.wellX += (pointer.x - pointer.wellX) * settle;
  pointer.wellY += (pointer.y - pointer.wellY) * settle;
  carry += dt;
  let solves = 0;
  while (carry >= STEP && solves < 8) {
    solve();
    carry -= STEP;
    solves++;
  }
  if (solves === 8) carry = 0;

  // Trails: erase a little of the old ink, then add the segment each star just travelled.
  trail.globalCompositeOperation = 'destination-out';
  trail.fillStyle = FADE_STYLE;
  trail.fillRect(0, 0, width, height);
  trail.globalCompositeOperation = 'source-over';
  trail.globalAlpha = 0.8;
  trail.lineWidth = 1.2 * unit;
  for (let tone = 0; tone < 3; tone++) {
    trail.strokeStyle = COLORS[tone];
    trail.beginPath();
    for (let index = 1; index < COUNT; index++) {
      if (group[index] !== tone) continue;
      trail.moveTo(lx[index], ly[index]);
      trail.lineTo(px[index], py[index]);
      lx[index] = px[index];
      ly[index] = py[index];
    }
    trail.stroke();
  }
  trail.globalAlpha = 1;

  // Heads on a second canvas so they stay crisp above the trails.
  heads.clearRect(0, 0, width, height);
  heads.globalCompositeOperation = 'lighter';
  heads.fillStyle = glow;
  heads.fillRect(centreX - 110 * unit, centreY - 110 * unit, 220 * unit, 220 * unit);
  heads.globalCompositeOperation = 'source-over';
  for (let tone = 0; tone < 3; tone++) {
    heads.fillStyle = COLORS[tone];
    heads.beginPath();
    for (let index = 1; index < COUNT; index++) {
      if (group[index] !== tone) continue;
      heads.moveTo(px[index] + size[index], py[index]);
      heads.arc(px[index], py[index], size[index], 0, TAU);
    }
    heads.fill();
  }
  heads.fillStyle = PALETTE.core;
  heads.beginPath();
  heads.arc(centreX, centreY, 6 * unit, 0, TAU);
  heads.fill();

  // The pointer's gravity well.
  if (pointer.weight > 0.01) {
    heads.globalAlpha = 0.12 * pointer.weight;
    heads.fillStyle = PALETTE.well;
    heads.beginPath();
    heads.arc(pointer.wellX, pointer.wellY, 58 * unit, 0, TAU);
    heads.fill();
    heads.globalAlpha = 0.9 * pointer.weight;
    heads.lineWidth = 1.5 * unit;
    heads.strokeStyle = PALETTE.well;
    heads.beginPath();
    heads.arc(pointer.wellX, pointer.wellY, 46 * unit, 0, TAU);
    heads.stroke();
    heads.globalAlpha = 0.7 * pointer.weight;
    heads.beginPath();
    heads.arc(pointer.wellX, pointer.wellY, 64 * unit, 0, TAU);
    heads.stroke();
    heads.globalAlpha = 1;
  }

  if (ejections !== shownEjections) {
    shownEjections = ejections;
    ejectionsOut.textContent = String(Math.min(ejections, 9999)).padStart(4, '0');
  }
}

new ResizeObserver(layout).observe(hero);
layout();
for (let index = 1; index < COUNT; index++) spawn(index);
for (let time = 0; time < WARMUP; time += STEP) solve();
requestAnimationFrame(frame);
