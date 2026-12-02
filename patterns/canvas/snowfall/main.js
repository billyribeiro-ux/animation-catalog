/**
 * Snowfall with wind. Flakes sit on a depth axis: the near ones are larger, fall faster and
 * catch more wind. A gust that swells and dies on a slow cycle pushes every flake sideways,
 * and each flake adds its own sway, plus a slow spin for the large dendrites.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 640; // flakes in the air
const WIND = 26; // px/s steady sideways drift
const GUST = 84; // px/s added at the height of a gust, for the nearest flakes
const GUST_PERIOD = 6.5; // seconds from one gust to the next
const SWAY = 11; // px: half-width of a flake's own sway, for the nearest flakes
const FALL = [22, 118]; // px/s, farthest flake to nearest flake
const RADIUS = [1, 5.4]; // px, farthest flake to nearest flake
const DENDRITE = 2.5; // px: flakes larger than this are drawn as six-armed crystals
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;
const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

// A static row of firs on the far ridge: three stacked triangles per tree.
const firs = document.querySelector('[data-firs]');
[[40, 78, 22], [96, 104, 28], [152, 70, 20], [208, 92, 25], [264, 62, 18], [318, 100, 27], [374, 76, 21], [428, 88, 24], [484, 66, 19], [538, 96, 26]].forEach(([x, h, w]) => {
  const tree = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const y = 110;
  tree.setAttribute(
    'd',
    `M${x - w} ${y}L${x} ${y - h * 0.55}L${x + w} ${y}Z` +
      `M${x - w * 0.75} ${y - h * 0.3}L${x} ${y - h * 0.8}L${x + w * 0.75} ${y - h * 0.3}Z` +
      `M${x - w * 0.5} ${y - h * 0.55}L${x} ${y - h}L${x + w * 0.5} ${y - h * 0.55}Z`,
  );
  firs.appendChild(tree);
});

// Small flakes: a white core with a cool halo so they still read on the pale sky.
const dot = (() => {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 32;
  const g = sheet.getContext('2d');
  const gradient = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.42, 'rgba(255, 255, 255, 0.96)');
  gradient.addColorStop(0.62, 'rgba(238, 242, 250, 0.55)');
  gradient.addColorStop(1, 'rgba(206, 216, 238, 0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 32, 32);
  return sheet;
})();

// Large flakes: a six-armed crystal with three pairs of side branches per arm. Arms reach 40px.
const crystal = (() => {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 96;
  const g = sheet.getContext('2d');
  g.translate(48, 48);
  g.strokeStyle = '#ffffff';
  g.lineCap = 'round';
  g.shadowColor = 'rgba(178, 192, 224, 0.9)';
  g.shadowBlur = 2.5;
  for (let arm = 0; arm < 6; arm++) {
    g.save();
    g.rotate((arm / 6) * TAU);
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -40);
    g.stroke();
    g.lineWidth = 2;
    for (const [along, reach] of [[14, 10], [24, 8], [33, 5.5]]) {
      g.beginPath();
      g.moveTo(0, -along);
      g.lineTo(reach, -along - reach * 1.35);
      g.moveTo(0, -along);
      g.lineTo(-reach, -along - reach * 1.35);
      g.stroke();
    }
    g.restore();
  }
  g.beginPath();
  g.arc(0, 0, 3.4, 0, TAU);
  g.fillStyle = '#ffffff';
  g.fill();
  return sheet;
})();

const x = new Float32Array(COUNT);
const y = new Float32Array(COUNT);
const radius = new Float32Array(COUNT);
const fall = new Float32Array(COUNT);
const depth = new Float32Array(COUNT);
const phase = new Float32Array(COUNT);
const swayRate = new Float32Array(COUNT);
const angle = new Float32Array(COUNT);
const spin = new Float32Array(COUNT);
const crystalFlag = new Uint8Array(COUNT);

let width = 0;
let height = 0;
let dpr = 1;

function place(index, initial) {
  depth[index] = Math.random() ** 1.8;
  radius[index] = RADIUS[0] + (RADIUS[1] - RADIUS[0]) * depth[index];
  fall[index] = (FALL[0] + (FALL[1] - FALL[0]) * depth[index]) * (0.8 + Math.random() * 0.4);
  phase[index] = Math.random() * TAU;
  swayRate[index] = 0.6 + Math.random() * 1.4;
  angle[index] = Math.random() * TAU;
  spin[index] = (Math.random() - 0.5) * 1.6;
  crystalFlag[index] = radius[index] > DENDRITE ? 1 : 0;
  x[index] = Math.random() * (width + 80) - 40;
  y[index] = initial ? Math.random() * height : -20 - Math.random() * 40;
}

function build() {
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  width = hero.clientWidth;
  height = hero.clientHeight;
  if (!width || !height) return;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (let index = 0; index < COUNT; index++) place(index, true);
}

function step(dt, time) {
  const cycle = (time / GUST_PERIOD) % 1;
  const gust = (0.5 - 0.5 * Math.cos(cycle * TAU)) ** 2;
  const wind = WIND + GUST * gust;
  for (let index = 0; index < COUNT; index++) {
    const near = depth[index];
    x[index] += (wind * (0.3 + 0.7 * near) + Math.cos(time * swayRate[index] + phase[index]) * SWAY * swayRate[index] * (0.3 + near)) * dt;
    y[index] += fall[index] * dt;
    angle[index] += spin[index] * dt;
    if (y[index] > height + 20 || x[index] > width + 60) place(index, false);
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  for (let index = 0; index < COUNT; index++) {
    if (crystalFlag[index]) continue;
    const r = radius[index];
    ctx.globalAlpha = 0.5 + 0.5 * depth[index];
    const span = r * 6;
    ctx.drawImage(dot, x[index] - span * 0.5, y[index] - span * 0.5, span, span);
  }

  for (let index = 0; index < COUNT; index++) {
    if (!crystalFlag[index]) continue;
    const k = (radius[index] / 40) * dpr;
    const c = Math.cos(angle[index]) * k;
    const s = Math.sin(angle[index]) * k;
    ctx.globalAlpha = 0.72 + 0.28 * depth[index];
    ctx.setTransform(c, s, -s, c, x[index] * dpr, y[index] * dpr);
    ctx.drawImage(crystal, -48, -48);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
