/**
 * Multi-stage fireworks. Shells launch from the shore on a timer, coast upward under light
 * gravity and drag, and break near apex into a peony, a ring or a willow. Late in a spark's
 * life it starts to crackle, shedding twinkling golden glitter that falls out of the sky.
 * All particles live in preallocated typed-array pools and the sim runs in fixed wall-clock
 * sub-steps, so a slow renderer cannot stretch the choreography.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LAUNCH_EVERY = [0.62, 1.05]; // seconds between shell launches
const APEX = [0.14, 0.36]; // fraction of the stage height where shells break
const SPARKS = 110; // burst sparks per shell
const GRAVITY = 68; // px/s^2 falling
const DRAG = 1.35; // per-second velocity damping
const CRACKLE_FROM = 0.5; // fraction of a spark's life when crackle begins
const CRACKLE_RATE = 9; // glitter motes a crackling spark sheds per second
const MAX_PARTICLES = 1600; // hard cap across sparks, glitter, trails and rockets
const FADE_RATE = 4.5; // trail persistence; higher = shorter trails
const STEP = 1 / 60; // fixed simulation sub-step
const MAX_STEPS = 6; // sub-steps per rendered frame at most
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

const ROCKET = 0;
const SPARK = 1;
const GLITTER = 2;
const TRAIL = 3;
const TYPES = ['peony', 'rose', 'ring', 'willow'];

const PALETTES = [
  ['#fff8dc', '#ffe9a3', '#ffc24e', '#ff8f1f', '#66320e'], // gold
  ['#fff1f4', '#ffc4d2', '#ff87a3', '#ef4f78', '#5e1e38'], // rose
  ['#ffffff', '#e2ecff', '#a8c2ff', '#5f83e8', '#22315e'], // ice
];
const GLITTER_COL = ['#fff4cf', '#ffd98e', '#ffb35e'];

const kind = new Uint8Array(MAX_PARTICLES);
const pal = new Uint8Array(MAX_PARTICLES);
const px = new Float32Array(MAX_PARTICLES);
const py = new Float32Array(MAX_PARTICLES);
const pvx = new Float32Array(MAX_PARTICLES);
const pvy = new Float32Array(MAX_PARTICLES);
const age = new Float32Array(MAX_PARTICLES);
const life = new Float32Array(MAX_PARTICLES);
const gm = new Float32Array(MAX_PARTICLES); // per-particle gravity multiplier
const seed = new Float32Array(MAX_PARTICLES);
let count = 0;

function spawn(k, x0, y0, vx0, vy0, lifeSec, gravMul, palette) {
  if (count >= MAX_PARTICLES) return -1;
  const i = count++;
  kind[i] = k;
  pal[i] = palette;
  px[i] = x0;
  py[i] = y0;
  pvx[i] = vx0;
  pvy[i] = vy0;
  age[i] = 0;
  life[i] = lifeSec;
  gm[i] = gravMul;
  seed[i] = Math.random() * 1000;
  return i;
}

function kill(i) {
  const last = --count;
  kind[i] = kind[last];
  pal[i] = pal[last];
  px[i] = px[last];
  py[i] = py[last];
  pvx[i] = pvx[last];
  pvy[i] = pvy[last];
  age[i] = age[last];
  life[i] = life[last];
  gm[i] = gm[last];
  seed[i] = seed[last];
}

let width = 1;
let height = 1;
let skyline = null;
let flash = null;
let launchTimer = 0.15;
let shells = 0;
let lastType = 0;
let flight = 0;

// Burst-flash sprite: one bright warm radial puff, blitted whenever a shell breaks.
function makeGlow(size, inner, mid) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const flashes = [];
for (let i = 0; i < 6; i++) flashes.push({ x: 0, y: 0, t: 9 });

function launch() {
  const x0 = width * (0.2 + Math.random() * 0.6);
  const yTop = height * (APEX[0] + Math.random() * (APEX[1] - APEX[0]));
  const vy0 = -Math.sqrt(2 * GRAVITY * 1.9 * (height + 8 - yTop));
  const i = spawn(ROCKET, x0, height + 8, (Math.random() - 0.5) * 26, vy0, 9, 1.9, shells % 4);
  if (i >= 0) {
    shells++;
    lastType = shells % 4;
  }
}

function explode(i) {
  const type = pal[i];
  const x0 = px[i];
  const y0 = py[i];
  const inheritVX = pvx[i] * 0.3;
  const base = height * (type === 3 ? 0.24 : 0.3);
  for (let j = 0; j < SPARKS; j++) {
    let ang, speed, lifeSec, grav;
    if (type === 2) {
      // ring: one clean circle
      ang = (j / SPARKS) * TAU + (Math.random() - 0.5) * 0.07;
      speed = base * 1.15 * (0.94 + Math.random() * 0.12);
      lifeSec = 1.35 + Math.random() * 0.35;
      grav = 0.72;
    } else if (type === 3) {
      // willow: slow drooping gold
      ang = Math.random() * TAU;
      speed = base * (0.35 + 0.65 * Math.sqrt(Math.random()));
      lifeSec = 2.3 + Math.random() * 0.7;
      grav = 1.45;
    } else {
      // peony / rose: filled sphere
      ang = Math.random() * TAU;
      speed = base * (0.3 + 0.7 * Math.sqrt(Math.random()));
      lifeSec = 1.5 + Math.random() * 0.5;
      grav = 1;
    }
    if (spawn(SPARK, x0, y0, Math.cos(ang) * speed + inheritVX, Math.sin(ang) * speed * 0.96, lifeSec, grav, type === 1 ? 1 : type === 2 ? 2 : 0) < 0) break;
  }
  const slot = flashes.reduce((oldest, f, idx) => (f.t > flashes[oldest].t ? idx : oldest), 0);
  flashes[slot].x = x0;
  flashes[slot].y = y0;
  flashes[slot].t = 0;
}

function update(dt) {
  launchTimer -= dt;
  if (launchTimer <= 0) {
    launch();
    launchTimer = LAUNCH_EVERY[0] + Math.random() * (LAUNCH_EVERY[1] - LAUNCH_EVERY[0]);
  }
  const dragF = Math.exp(-DRAG * dt);
  let i = 0;
  while (i < count) {
    age[i] += dt;
    px[i] += pvx[i] * dt;
    py[i] += pvy[i] * dt;
    const frac = age[i] / life[i];
    if (kind[i] === ROCKET) {
      pvy[i] += GRAVITY * gm[i] * dt;
      pvx[i] *= dragF;
      if (Math.random() < 0.85) {
        spawn(TRAIL, px[i] + (Math.random() - 0.5) * 3, py[i] + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 14, pvy[i] * 0.12 + 8, 0.25 + Math.random() * 0.35, 0.3, 0);
      }
      if (pvy[i] > -40) {
        explode(i);
        kill(i);
        continue;
      }
    } else if (kind[i] === SPARK) {
      pvx[i] *= dragF;
      pvy[i] = pvy[i] * dragF + GRAVITY * gm[i] * dt;
      if (frac > CRACKLE_FROM && Math.random() < CRACKLE_RATE * dt) {
        spawn(GLITTER, px[i], py[i], pvx[i] * 0.22 + (Math.random() - 0.5) * 26, pvy[i] * 0.22 + (Math.random() - 0.5) * 22, 0.32 + Math.random() * 0.5, 0.45, pal[i]);
      }
    } else if (kind[i] === GLITTER) {
      pvx[i] *= Math.exp(-2.4 * dt);
      pvy[i] = pvy[i] * 0.985 + GRAVITY * gm[i] * dt;
    } else {
      pvy[i] += GRAVITY * 0.3 * dt;
      pvx[i] *= dragF;
    }
    if (age[i] >= life[i]) {
      kill(i);
      continue;
    }
    i++;
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#050712';
  ctx.fillRect(0, 0, width, height);

  // Shoreline: two dark ridges with a scatter of warm lantern light.
  skyline = document.createElement('canvas');
  skyline.width = canvas.width;
  skyline.height = canvas.height;
  const g = skyline.getContext('2d');
  g.scale(DPR, DPR);
  let h1 = height * 0.9;
  g.fillStyle = '#0a0e22';
  g.beginPath();
  g.moveTo(0, height);
  g.lineTo(0, h1);
  for (let x = 0; x <= width; x += width / 8) {
    g.quadraticCurveTo(x + width / 16, h1 - (hash(x) * 46 + 18), x + width / 8, h1);
  }
  g.lineTo(width, height);
  g.closePath();
  g.fill();
  h1 = height * 0.955;
  g.fillStyle = '#070a18';
  g.beginPath();
  g.moveTo(0, height);
  g.lineTo(0, h1 - 8);
  for (let x = 0; x <= width; x += width / 6) {
    g.quadraticCurveTo(x + width / 12, h1 - (hash(x * 3 + 1) * 26 + 6), x + width / 6, h1 - 8);
  }
  g.lineTo(width, height);
  g.closePath();
  g.fill();
  for (let i = 0; i < 42; i++) {
    const lx = hash(i * 13 + 2) * width;
    const ly = height * (0.9 + hash(i * 17 + 5) * 0.07);
    g.fillStyle = i % 3 ? 'rgba(255, 196, 120, 0.5)' : 'rgba(255, 236, 190, 0.72)';
    g.fillRect(lx, ly, 2, 2);
  }
  flash = makeGlow(160, 'rgba(255, 244, 214, 0.95)', 'rgba(255, 178, 92, 0.5)');
}

function hash(n) {
  let x = Math.imul(n ^ 0x9e3779b9, 374761393);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function draw(now, dtFrame) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(5, 8, 20, ${(1 - Math.exp(-dtFrame * FADE_RATE)).toFixed(3)})`;
  ctx.fillRect(0, 0, width, height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(skyline, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalCompositeOperation = 'lighter';

  // Burst flashes: a quick warm bloom that dies in about a quarter second.
  for (const f of flashes) {
    if (f.t > 0.5) continue;
    f.t += dtFrame;
    const a = Math.exp(-f.t * 6);
    const size = 90 + f.t * 340;
    ctx.globalAlpha = a;
    ctx.drawImage(flash, f.x - size / 2, f.y - size / 2, size, size);
  }

  for (let i = 0; i < count; i++) {
    const frac = age[i] / life[i];
    if (kind[i] === ROCKET) {
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#ffe6b0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px[i] - pvx[i] * 0.07, py[i] - pvy[i] * 0.07);
      ctx.lineTo(px[i], py[i]);
      ctx.stroke();
    } else if (kind[i] === SPARK) {
      const bucket = Math.min(4, (frac * 5) | 0);
      ctx.globalAlpha = Math.max(0, 1 - frac) * (0.55 + 0.45 * Math.sin(now * 24 + seed[i]));
      ctx.strokeStyle = PALETTES[pal[i]][bucket];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px[i] - pvx[i] * 0.05, py[i] - pvy[i] * 0.05);
      ctx.lineTo(px[i], py[i]);
      ctx.stroke();
    } else if (kind[i] === GLITTER) {
      // crackle: motes flash on and off as they fall
      const on = Math.sin(now * (18 + seed[i] * 2) + seed[i] * 40) > 0;
      ctx.globalAlpha = on ? Math.max(0, 1 - frac) * 0.95 : 0.12;
      ctx.fillStyle = GLITTER_COL[pal[i] % 3];
      ctx.fillRect(px[i] - 0.8, py[i] - 0.8, 1.7, 1.7);
    } else {
      ctx.globalAlpha = Math.max(0, 1 - frac) * 0.5;
      ctx.fillStyle = '#ffc98a';
      ctx.fillRect(px[i] - 0.7, py[i] - 0.7, 1.4, 1.4);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

let last = performance.now();
let acc = 0;
let readoutAt = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < MAX_STEPS) {
    update(STEP);
    acc -= STEP;
    steps++;
  }
  if (steps === MAX_STEPS) acc = 0;
  flight = 0;
  for (let i = 0; i < count; i++) if (kind[i] === ROCKET) flight++;
  draw(now / 1000, dt);
  if (now / 1000 - readoutAt > 0.3) {
    readoutAt = now / 1000;
    shellEl.textContent = String(shells).padStart(2, '0');
    typeEl.textContent = TYPES[lastType];
    flightEl.textContent = String(flight);
  }
  requestAnimationFrame(frame);
}

const shellEl = document.querySelector('[data-shell]');
const typeEl = document.querySelector('[data-type]');
const flightEl = document.querySelector('[data-flight]');

new ResizeObserver(layout).observe(hero);
layout();
// Warm the show past the first shell's burst so the very first captured frame is already
// mid-display: launch at 0.15s plus a ~2.6s coast means ~3.3s of sim before frame one.
for (let i = 0; i < 200; i++) update(STEP);
requestAnimationFrame(frame);
