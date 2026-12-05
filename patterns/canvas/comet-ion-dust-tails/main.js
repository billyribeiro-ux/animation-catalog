/**
 * Comet flyby with two physically different tails.
 *
 * The nucleus rides a parabolic orbit swept with Barker's equation, so it visibly
 * accelerates through perihelion. Ion particles are re-accelerated along the anti-sunward
 * vector every frame, which keeps their tail straight and always pointing away from the
 * sun. Dust grains get only a fraction of that push plus a little drag, so they keep the
 * orbital velocity they were born with and fall behind into a curved, lagging fan.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.5;            // seconds for one perihelion pass
const WARMUP = 3.4;          // seconds of the pass already flown when the page opens
const M_SPAN = 4.2;          // Barker mean anomaly at both ends of the pass
const PERI_Q = 96;           // perihelion distance, px at 720p scale
const PERI_DIR = 2.9;        // radians: direction of perihelion measured from the sun
const SUN = [0.76, 0.3];     // sun position as a fraction of the frame
const ION_RATE = 620;        // ion particles spawned per second
const ION_LIFE = 1.5;        // seconds an ion lives
const ION_SPEED = [40, 150]; // initial anti-sunward speed range, px/s
const ION_ACCEL = 260;       // anti-sunward acceleration on ions, px/s^2
const DUST_RATE = 360;       // dust grains spawned per second
const DUST_LIFE = 3.4;       // seconds a dust grain lives
const DUST_CARRY = 0.45;     // fraction of the comet's velocity a dust grain keeps
const DUST_ACCEL = 70;       // weak anti-sunward push on dust, px/s^2
const STAR_COUNT = 150;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let u = 1;
let sunX = 0;
let sunY = 0;
let bgGrad = null;

function makeGlow(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const SUN_SPRITE = makeGlow(320, [
  [0, 'rgba(255, 244, 220, 0.95)'],
  [0.16, 'rgba(255, 205, 130, 0.55)'],
  [0.45, 'rgba(255, 150, 70, 0.16)'],
  [1, 'rgba(255, 150, 70, 0)'],
]);
const COMA_SPRITE = makeGlow(160, [
  [0, 'rgba(235, 250, 255, 0.9)'],
  [0.25, 'rgba(150, 220, 255, 0.32)'],
  [1, 'rgba(150, 220, 255, 0)'],
]);
const DUST_SPRITE = makeGlow(48, [
  [0, 'rgba(255, 228, 190, 0.85)'],
  [0.4, 'rgba(255, 196, 140, 0.28)'],
  [1, 'rgba(255, 196, 140, 0)'],
]);

const stars = new Float32Array(STAR_COUNT * 4);
for (let i = 0; i < STAR_COUNT; i++) {
  stars[i * 4] = Math.random();
  stars[i * 4 + 1] = Math.random();
  stars[i * 4 + 2] = Math.random() * TAU;
  stars[i * 4 + 3] = 0.4 + Math.random() * 1.6;
}

const ION_MAX = 1200;
const DUST_MAX = 1400;
const ION_COLORS = ['#c8ecff', '#8ed1f7', '#5f9fd0'];
const ION_WIDTHS = [1.9, 1.4, 1.0];
const ION_BAND_ALPHA = [0.85, 0.5, 0.26];
const ion = new Float32Array(ION_MAX * 5); // x, y, vx, vy, age
const dust = new Float32Array(DUST_MAX * 5);
let ionCur = 0;
let dustCur = 0;
let ionDebt = 0;
let dustDebt = 0;

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.65, Math.min(1.3, Math.min(w / 1280, h / 720)));
  sunX = SUN[0] * w;
  sunY = SUN[1] * h;
  bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#030509');
  bgGrad.addColorStop(0.55, '#060d1c');
  bgGrad.addColorStop(1, '#0a1428');
}

// Barker's equation for a parabolic orbit: m = d + d^3/3, solved with Newton steps, so the
// comet dwells far away and whips through perihelion.
function cometPos(time) {
  const phase = ((time % LOOP) + LOOP) % LOOP;
  const m = -M_SPAN + (phase / LOOP) * M_SPAN * 2;
  let d = Math.cbrt(Math.abs(m) * 1.5) * (m < 0 ? -1 : 1);
  for (let i = 0; i < 4; i++) d -= (d + (d ** 3) / 3 - m) / (1 + d * d);
  const a = PERI_DIR + 2 * Math.atan(d);
  const r = PERI_Q * u * (1 + d * d);
  return [sunX + Math.cos(a) * r, sunY + Math.sin(a) * r, phase];
}

function edgeFade(phase) {
  const e = LOOP * 0.07;
  return Math.max(0, Math.min(1, phase / e, (LOOP - phase) / e));
}

function spawn(dt, cx, cy, cvx, cvy, vis) {
  ionDebt += ION_RATE * dt * vis;
  dustDebt += DUST_RATE * dt * vis;
  const asx = cx - sunX;
  const asy = cy - sunY;
  const ad = Math.hypot(asx, asy) || 1;
  const ax = asx / ad;
  const ay = asy / ad;
  while (ionDebt >= 1) {
    ionDebt -= 1;
    const s = ION_SPEED[0] + Math.random() * (ION_SPEED[1] - ION_SPEED[0]);
    const j = (Math.random() - 0.5) * 30;
    const k = ionCur * 5;
    ion[k] = cx;
    ion[k + 1] = cy;
    ion[k + 2] = ax * s - ay * j;
    ion[k + 3] = ay * s + ax * j;
    ion[k + 4] = 0.0001;
    ionCur = (ionCur + 1) % ION_MAX;
  }
  while (dustDebt >= 1) {
    dustDebt -= 1;
    const k = dustCur * 5;
    dust[k] = cx;
    dust[k + 1] = cy;
    dust[k + 2] = cvx * DUST_CARRY + (Math.random() - 0.5) * 34;
    dust[k + 3] = cvy * DUST_CARRY + (Math.random() - 0.5) * 34;
    dust[k + 4] = 0.0001;
    dustCur = (dustCur + 1) % DUST_MAX;
  }
}

function integrate(dt) {
  for (let i = 0; i < ION_MAX; i++) {
    const k = i * 5;
    let age = ion[k + 4];
    if (age <= 0 || age >= ION_LIFE) continue;
    age += dt;
    ion[k + 4] = age >= ION_LIFE ? 0 : age;
    const x = ion[k];
    const y = ion[k + 1];
    const dx = x - sunX;
    const dy = y - sunY;
    const dd = Math.hypot(dx, dy) || 1;
    const acc = (ION_ACCEL * dt) / dd;
    ion[k + 2] += dx * acc;
    ion[k + 3] += dy * acc;
    ion[k] = x + ion[k + 2] * dt;
    ion[k + 1] = y + ion[k + 3] * dt;
  }
  const drag = 1 - 0.16 * dt;
  for (let i = 0; i < DUST_MAX; i++) {
    const k = i * 5;
    let age = dust[k + 4];
    if (age <= 0 || age >= DUST_LIFE) continue;
    age += dt;
    dust[k + 4] = age >= DUST_LIFE ? 0 : age;
    const x = dust[k];
    const y = dust[k + 1];
    const dx = x - sunX;
    const dy = y - sunY;
    const dd = Math.hypot(dx, dy) || 1;
    const acc = (DUST_ACCEL * dt) / dd;
    dust[k + 2] = (dust[k + 2] + dx * acc) * drag;
    dust[k + 3] = (dust[k + 3] + dy * acc) * drag;
    dust[k] = x + dust[k + 2] * dt;
    dust[k + 1] = y + dust[k + 3] * dt;
  }
}

function draw(t, cx, cy, vis) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#cfe0f4';
  for (let i = 0; i < STAR_COUNT; i++) {
    const k = i * 4;
    const tw = 0.5 + 0.5 * Math.sin(t * stars[k + 3] + stars[k + 2]);
    ctx.globalAlpha = 0.14 + 0.34 * tw;
    const s = stars[k + 3] > 1.4 ? 2 : 1;
    ctx.fillRect(stars[k] * w, stars[k + 1] * h, s, s);
  }

  // The anti-solar axis the ion tail must follow.
  const dx = cx - sunX;
  const dy = cy - sunY;
  const dl = Math.hypot(dx, dy) || 1;
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(150, 195, 245, 0.13)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 9]);
  ctx.beginPath();
  ctx.moveTo(sunX, sunY);
  ctx.lineTo(sunX + (dx / dl) * Math.max(w, h), sunY + (dy / dl) * Math.max(w, h));
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.globalCompositeOperation = 'lighter';
  const ss = (330 + Math.sin(t * 1.7) * 12) * u;
  ctx.globalAlpha = 1;
  ctx.drawImage(SUN_SPRITE, sunX - ss / 2, sunY - ss / 2, ss, ss);
  ctx.fillStyle = '#fff6de';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 23 * u, 0, TAU);
  ctx.fill();

  // Curved dust tail.
  for (let i = 0; i < DUST_MAX; i++) {
    const k = i * 5;
    const age = dust[k + 4];
    if (age <= 0) continue;
    const life = 1 - age / DUST_LIFE;
    const sz = (3.5 + age * 4.5) * u;
    ctx.globalAlpha = life * 0.42 * vis;
    ctx.drawImage(DUST_SPRITE, dust[k] - sz / 2, dust[k + 1] - sz / 2, sz, sz);
  }

  // Straight ion tail, three brightness bands so each particle strokes once.
  ctx.lineCap = 'round';
  for (let band = 0; band < 3; band++) {
    ctx.strokeStyle = ION_COLORS[band];
    ctx.lineWidth = ION_WIDTHS[band] * u;
    ctx.globalAlpha = ION_BAND_ALPHA[band] * vis;
    ctx.beginPath();
    for (let i = 0; i < ION_MAX; i++) {
      const k = i * 5;
      const age = ion[k + 4];
      if (age <= 0) continue;
      const life = 1 - age / ION_LIFE;
      const b = life > 0.66 ? 0 : life > 0.33 ? 1 : 2;
      if (b !== band) continue;
      ctx.moveTo(ion[k], ion[k + 1]);
      ctx.lineTo(ion[k] - ion[k + 2] * 0.03, ion[k + 1] - ion[k + 3] * 0.03);
    }
    ctx.stroke();
  }

  const coma = (95 + Math.sin(t * 4.4) * 7) * u;
  ctx.globalAlpha = 0.8 * vis;
  ctx.drawImage(COMA_SPRITE, cx - coma / 2, cy - coma / 2, coma, coma);
  ctx.globalAlpha = vis;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 2.5 * u, 0, TAU);
  ctx.fill();

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

let last = 0;
let prevX = 0;
let prevY = 0;

function frame(now) {
  const t = now / 1000 + WARMUP;
  const dt = Math.min(0.05, Math.max(0.001, t - last));
  last = t;
  const [cx, cy, phase] = cometPos(t);
  const vis = edgeFade(phase);
  let cvx = 0;
  let cvy = 0;
  if (prevX !== 0) {
    cvx = (cx - prevX) / dt;
    cvy = (cy - prevY) / dt;
    if (Math.abs(cvx) > 4000 || Math.abs(cvy) > 4000) {
      cvx = 0;
      cvy = 0;
    }
  }
  prevX = cx;
  prevY = cy;
  spawn(dt, cx, cy, cvx, cvy, vis);
  integrate(dt);
  draw(t, cx, cy, vis);
  requestAnimationFrame(frame);
}

layout();
// Prewarm two seconds of emission so both tails are alive in the very first frame.
for (let i = 0; i < 64; i++) {
  const ts = WARMUP - 2.1 + i * (1 / 30);
  const [px, py] = cometPos(ts);
  const [qx, qy] = cometPos(ts + 0.05);
  spawn(1 / 30, px, py, (qx - px) * 30, (qy - py) * 30, 1);
  integrate(1 / 30);
}
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
