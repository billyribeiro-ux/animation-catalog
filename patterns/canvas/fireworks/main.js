/**
 * Fireworks. Shells rise from behind the skyline, slowing under gravity, and burst near the
 * top of their arc into a shell of sparks. A spark is drawn as a streak back along its own
 * velocity, so the burst looks like comet tails however fast the page is running. Spark
 * velocity decays with drag while a gentle gravity pulls, so a burst opens fast, hangs, then
 * settles; each spark flickers in the last part of its life.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LAUNCH_EVERY = [0.4, 0.9]; // seconds between shells
const SHELL_SPEED = [0.8, 0.97]; // launch speed, as a share of the viewport height per second
const SHELL_CUT = [-70, 10]; // px/s upward speed at which a shell bursts; negative is just before the top
const BURST_SPEED = [280, 400]; // px/s of the fastest sparks at the burst
const PARTICLES = [90, 150]; // sparks per shell
const GRAVITY = 420; // px/s² on the shells, scaled with the viewport height
const SPARK_GRAVITY = 190; // px/s² on the sparks, which are light and settle slowly
const DRAG = 1.9; // per second: how quickly a spark loses speed
const LIFE = [1.2, 1.8]; // seconds a spark lives
const TRAIL_TIME = 0.085; // seconds of travel that each streak covers
const FLICKER = 0.3; // share of life spent flickering before a spark dies
const FLASH_LIFE = 0.32; // seconds the glow at the heart of a burst lasts
const PALETTE = ['#ffd27a', '#ff6f91', '#74e4ff', '#c48bff', '#d4ff8a', '#fff6e0'];
const MAX_SPARKS = 2600;
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;
const TAU = Math.PI * 2;
const GOLD = 0; // index of the launch trail colour in PALETTE
const TRAIL = 0; // spark kinds: the short-lived sparks a shell drops while it climbs
const SPARK = 1; // and the sparks of a burst

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const backdrop = document.querySelector('[data-backdrop]');
const paint = backdrop.getContext('2d');

const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const rgba = (hex, alpha) => {
  const value = parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
};

// A soft glow per palette colour for the flash at the heart of each burst.
const glows = PALETTE.map((color) => {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 128;
  const g = sheet.getContext('2d');
  const gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, rgba(color, 0.95));
  gradient.addColorStop(0.22, rgba(color, 0.42));
  gradient.addColorStop(1, rgba(color, 0));
  g.fillStyle = gradient;
  g.fillRect(0, 0, 128, 128);
  return sheet;
});

// Sparks live in flat arrays and are removed by swapping in the last one.
const px = new Float32Array(MAX_SPARKS);
const py = new Float32Array(MAX_SPARKS);
const x = new Float32Array(MAX_SPARKS);
const y = new Float32Array(MAX_SPARKS);
const vx = new Float32Array(MAX_SPARKS);
const vy = new Float32Array(MAX_SPARKS);
const life = new Float32Array(MAX_SPARKS);
const maxLife = new Float32Array(MAX_SPARKS);
const color = new Uint8Array(MAX_SPARKS);
const kind = new Uint8Array(MAX_SPARKS);
const shade = new Uint8Array(MAX_SPARKS); // 0 dim, 1 bright: lets sparks batch into few strokes
let sparks = 0;

const MAX_SHELLS = 6;
const shellX = new Float32Array(MAX_SHELLS);
const shellY = new Float32Array(MAX_SHELLS);
const shellPX = new Float32Array(MAX_SHELLS);
const shellPY = new Float32Array(MAX_SHELLS);
const shellVX = new Float32Array(MAX_SHELLS);
const shellVY = new Float32Array(MAX_SHELLS);
const shellCut = new Float32Array(MAX_SHELLS);
const shellColor = new Uint8Array(MAX_SHELLS);
let shells = 0;

const MAX_FLASHES = 6;
const flashX = new Float32Array(MAX_FLASHES);
const flashY = new Float32Array(MAX_FLASHES);
const flashAge = new Float32Array(MAX_FLASHES);
const flashColor = new Uint8Array(MAX_FLASHES);
let flashes = 0;

let width = 0;
let height = 0;
let dpr = 1;
let unit = 1; // height / 720, so speeds keep their proportions on any viewport
let clock = 0; // seconds until the next launch
const between = (range) => range[0] + Math.random() * (range[1] - range[0]);

function addSpark(sx, sy, svx, svy, span, tint, sort) {
  if (sparks >= MAX_SPARKS) return;
  px[sparks] = sx;
  py[sparks] = sy;
  x[sparks] = sx;
  y[sparks] = sy;
  vx[sparks] = svx;
  vy[sparks] = svy;
  life[sparks] = span;
  maxLife[sparks] = span;
  color[sparks] = tint;
  kind[sparks] = sort;
  sparks++;
}

function launch() {
  if (shells >= MAX_SHELLS) return;
  shellX[shells] = width * (0.1 + Math.random() * 0.8);
  shellY[shells] = height - 30;
  shellPX[shells] = shellX[shells];
  shellPY[shells] = shellY[shells];
  shellVX[shells] = (Math.random() - 0.5) * 46;
  shellVY[shells] = -between(SHELL_SPEED) * height;
  shellCut[shells] = between(SHELL_CUT);
  shellColor[shells] = (Math.random() * PALETTE.length) | 0;
  shells++;
}

function burst(index) {
  const tint = shellColor[index];
  const count = Math.round(between(PARTICLES));
  const base = between(BURST_SPEED) * unit;
  for (let spark = 0; spark < count; spark++) {
    const angle = Math.random() * TAU;
    const speed = base * (0.8 + 0.2 * Math.random());
    addSpark(shellX[index], shellY[index], Math.cos(angle) * speed, Math.sin(angle) * speed, between(LIFE), tint, SPARK);
  }
  if (flashes < MAX_FLASHES) {
    flashX[flashes] = shellX[index];
    flashY[flashes] = shellY[index];
    flashAge[flashes] = 0;
    flashColor[flashes] = tint;
    flashes++;
  }
}

function step(dt) {
  const drag = Math.exp(-DRAG * dt);

  clock -= dt;
  if (clock <= 0) {
    launch();
    clock = between(LAUNCH_EVERY);
  }

  for (let index = 0; index < shells; index++) {
    shellPX[index] = shellX[index];
    shellPY[index] = shellY[index];
    shellVY[index] += GRAVITY * unit * dt;
    shellX[index] += shellVX[index] * dt;
    shellY[index] += shellVY[index] * dt;
    addSpark(
      shellX[index],
      shellY[index],
      (Math.random() - 0.5) * 30,
      Math.random() * 36,
      0.22 + Math.random() * 0.2,
      GOLD,
      TRAIL,
    );
    if (shellVY[index] > shellCut[index]) {
      burst(index);
      shells--;
      shellX[index] = shellX[shells];
      shellY[index] = shellY[shells];
      shellPX[index] = shellPX[shells];
      shellPY[index] = shellPY[shells];
      shellVX[index] = shellVX[shells];
      shellVY[index] = shellVY[shells];
      shellCut[index] = shellCut[shells];
      shellColor[index] = shellColor[shells];
      index--;
    }
  }

  for (let index = 0; index < sparks; index++) {
    vx[index] *= drag;
    vy[index] = (vy[index] + SPARK_GRAVITY * unit * dt) * drag;
    x[index] += vx[index] * dt;
    y[index] += vy[index] * dt;
    const remaining = (life[index] -= dt);
    if (remaining <= 0) {
      sparks--;
      px[index] = px[sparks];
      py[index] = py[sparks];
      x[index] = x[sparks];
      y[index] = y[sparks];
      vx[index] = vx[sparks];
      vy[index] = vy[sparks];
      life[index] = life[sparks];
      maxLife[index] = maxLife[sparks];
      color[index] = color[sparks];
      kind[index] = kind[sparks];
      index--;
      continue;
    }
    const fraction = remaining / maxLife[index];
    let alpha = fraction < FLICKER ? fraction / FLICKER : 1;
    if (fraction < FLICKER && Math.random() < 0.35) alpha *= 0.35;
    shade[index] = alpha > 0.55 ? 1 : 0;
  }

  for (let index = 0; index < flashes; index++) {
    flashAge[index] += dt;
    if (flashAge[index] >= FLASH_LIFE) {
      flashes--;
      flashX[index] = flashX[flashes];
      flashY[index] = flashY[flashes];
      flashAge[index] = flashAge[flashes];
      flashColor[index] = flashColor[flashes];
      index--;
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  // Two passes over the sparks: a wide faint stroke for glow, a narrow one for the core.
  // Sparks are grouped by colour, kind and brightness so each group is a single stroke.
  for (let pass = 0; pass < 2; pass++) {
    ctx.lineWidth = pass ? 1.9 * Math.max(1, unit) : 6.5 * Math.max(1, unit);
    for (let sort = 0; sort < 2; sort++) {
      const trailTime = sort === SPARK ? TRAIL_TIME : TRAIL_TIME * 0.6;
      for (let tint = 0; tint < PALETTE.length; tint++) {
        ctx.strokeStyle = PALETTE[tint];
        for (let brightness = 0; brightness < 2; brightness++) {
          ctx.globalAlpha = (pass ? 0.95 : 0.13) * (brightness ? 1 : 0.42);
          ctx.beginPath();
          let any = false;
          for (let index = 0; index < sparks; index++) {
            if (kind[index] !== sort || color[index] !== tint || shade[index] !== brightness) continue;
            ctx.moveTo(x[index] - vx[index] * trailTime, y[index] - vy[index] * trailTime);
            ctx.lineTo(x[index], y[index]);
            any = true;
          }
          if (any) ctx.stroke();
        }
      }
    }
  }

  ctx.globalAlpha = 1;
  ctx.lineWidth = 2 * Math.max(1, unit);
  ctx.strokeStyle = '#ffe9b0';
  for (let index = 0; index < shells; index++) {
    ctx.beginPath();
    ctx.moveTo(shellPX[index], shellPY[index]);
    ctx.lineTo(shellX[index], shellY[index]);
    ctx.stroke();
  }

  for (let index = 0; index < flashes; index++) {
    const t = flashAge[index] / FLASH_LIFE;
    const size = (240 + t * 150) * unit;
    ctx.globalAlpha = (1 - t) * (1 - t) * 0.6;
    ctx.drawImage(glows[flashColor[index]], flashX[index] - size * 0.5, flashY[index] - size * 0.5, size, size);
  }
  ctx.globalAlpha = 1;
}

function paintBackdrop() {
  const rand = seeded(23);
  const sky = paint.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#07050d');
  sky.addColorStop(0.72, '#120c20');
  sky.addColorStop(1, '#1d1330');
  paint.fillStyle = sky;
  paint.fillRect(0, 0, width, height);

  paint.fillStyle = '#fff4e4';
  for (let star = 0; star < 150; star++) {
    const size = rand() < 0.86 ? 1 : 1.6;
    paint.globalAlpha = 0.12 + rand() * 0.5;
    paint.fillRect(rand() * width, rand() * height * 0.62, size, size);
  }
  paint.globalAlpha = 1;

  // Skyline: low blocks of varying height, the odd antenna, a sparse grid of lit windows.
  const base = height - 4;
  let edge = -20;
  while (edge < width + 20) {
    const blockWidth = 26 + rand() * 74;
    const blockHeight = 16 + rand() * 46;
    paint.fillStyle = '#0b0812';
    paint.fillRect(edge, base - blockHeight, blockWidth, blockHeight + 4);
    if (rand() < 0.24) paint.fillRect(edge + blockWidth / 2 - 1, base - blockHeight - 12 - rand() * 14, 2, 28);
    for (let wy = base - blockHeight + 7; wy < base - 6; wy += 9) {
      for (let wx = edge + 5; wx < edge + blockWidth - 5; wx += 8) {
        if (rand() < 0.24) {
          paint.fillStyle = rand() < 0.75 ? 'rgba(255, 205, 125, 0.72)' : 'rgba(190, 225, 255, 0.55)';
          paint.fillRect(wx, wy, 3, 4);
        }
      }
    }
    edge += blockWidth + 3 + rand() * 6;
  }
}

function build() {
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  width = hero.clientWidth;
  height = hero.clientHeight;
  if (!width || !height) return;
  for (const layer of [canvas, backdrop]) {
    layer.width = Math.round(width * dpr);
    layer.height = Math.round(height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  paint.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = height / 720;
  sparks = 0;
  shells = 0;
  flashes = 0;
  clock = 0;
  paintBackdrop();
  for (let tick = 0; tick < 150; tick++) step(1 / 60); // warm up so the sky is already blooming
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05) * MOTION;
  last = now;
  step(dt);
  draw();
  requestAnimationFrame(frame);
}

build();
requestAnimationFrame(frame);
window.addEventListener('resize', build);
