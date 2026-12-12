/**
 * Soliton in a glass-side canal tank. A flume paddle releases one hump that runs the
 * channel at constant speed with a flat wake behind it; a twin enters from the far beach,
 * the two pass through each other head-on, and both emerge with shape and speed intact.
 * The whole scene is a pure function of one clock in seconds: the surface, the dye lines
 * and the paddles are all read off it, so the pass can be looped and seeked.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 17.8; // seconds: launch, run, head-on pass, intact exit, settle, restart
const SPEED = 75; // px/s before the pass
const POST_SPEED = 60; // px/s after the pass (the slight loss a real soliton pays)
const COLLIDE_AT = 8.83; // second the crests meet at mid-tank
const AMPLITUDE = 64; // crest height in px
const HUMP_WIDTH = 100; // half-width of the sech-shaped hump in px
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const VW = 1280;
const VH = 720;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TANK_L = 60;
const TANK_R = 1220;
const TANK_T = 252;
const TANK_B = 664;
const REST = 440; // still-water surface
const N = 145; // surface samples, 8 px apart

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clockEl = document.querySelector('[data-clock]');
const phaseEl = document.querySelector('[data-phase]');
const stepEls = [...document.querySelectorAll('[data-step]')];

const sstep = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const shape = (u) => 1 / (Math.cosh(1.15 * u) ** 2);

const DYES = [
  { depth: 46, color: 'rgba(198, 89, 131, 0.8)' },
  { depth: 92, color: 'rgba(46, 158, 107, 0.8)' },
  { depth: 148, color: 'rgba(74, 123, 166, 0.8)' },
];
const PHASES = [
  'launch — single hump',
  'mid-pass — head-on',
  'intact exit — unchanged',
  'at rest — flume recharging',
];

const SURF = new Float32Array(N + 1);

function humpA(t) {
  const a = AMPLITUDE * sstep(1.1, 1.9, t);
  const x = t < COLLIDE_AT ? 150 + SPEED * (t - 1.2) : 722 + POST_SPEED * (t - COLLIDE_AT);
  return { x, a: a * (1 - sstep(1150, 1205, x)) };
}
function humpB(t) {
  const a = AMPLITUDE * sstep(3.3, 4.1, t);
  const x = t < COLLIDE_AT ? 1130 - SPEED * (t - 3.4) : 722 - POST_SPEED * (t - COLLIDE_AT);
  return { x, a: a * sstep(210, 300, x) };
}
function dispAt(x, A, B) {
  return A.a * shape((x - A.x) / HUMP_WIDTH) + B.a * shape((x - B.x) / HUMP_WIDTH);
}

let scale = 1;
let offX = 0;
let offY = 0;
let waterGrad = null;

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  scale = Math.max(w / VW, h / VH);
  offX = (w - VW * scale) / 2;
  offY = (h - VH * scale) / 2;
  waterGrad = ctx.createLinearGradient(0, TANK_T, 0, TANK_B);
  waterGrad.addColorStop(0, '#8fc3c5');
  waterGrad.addColorStop(1, '#39707c');
}

function drawPaddle(t, left) {
  // The flume paddle: leaning into the channel when closed, raised flush when open.
  const open = left
    ? sstep(0.8, 1.5, t) * (1 - sstep(17.0, 17.7, t))
    : sstep(1.8, 2.4, t) * (1 - sstep(16.9, 17.6, t));
  const angle = left ? -0.5 + 0.55 * open : 0.5 - 0.55 * open;
  const px = left ? 74 : 1206;
  const py = 620;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.fillStyle = '#5a646d';
  ctx.fillRect(-6, -166, 12, 166);
  ctx.fillStyle = '#8b959d';
  ctx.fillRect(-6, -166, 4, 166);
  ctx.restore();
}

function drawAbsorber(left) {
  const x0 = left ? TANK_L : 1180;
  const x1 = left ? 100 : TANK_R;
  ctx.beginPath();
  ctx.moveTo(x0, TANK_B);
  ctx.lineTo(x1, TANK_B);
  ctx.lineTo(left ? TANK_L : TANK_R, 596);
  ctx.closePath();
  ctx.fillStyle = '#33413f';
  ctx.fill();
  ctx.strokeStyle = 'rgba(236, 232, 224, 0.25)';
  ctx.lineWidth = 1.5;
  for (let k = 1; k < 6; k++) {
    const u = k / 6;
    ctx.beginPath();
    ctx.moveTo(x0 + (x1 - x0) * u, TANK_B);
    ctx.lineTo((left ? TANK_L : TANK_R) + (x1 - x0) * u * 0.55, TANK_B - 68 * (1 - u) - 4);
    ctx.stroke();
  }
}

let t0 = -1;
let lastDom = -1;
let lastPhase = -2;

function render(nowMs) {
  if (t0 < 0) t0 = nowMs;
  const t = ((nowMs - t0) / 1000) % LOOP;
  const A = humpA(t);
  const B = humpB(t);

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#ece8e0';
  ctx.fillRect(0, 0, canvas.width / DPR, canvas.height / DPR);
  ctx.setTransform(DPR * scale, 0, 0, DPR * scale, DPR * offX, DPR * offY);

  // Tank shadow and the air inside the glass.
  ctx.fillStyle = 'rgba(28, 42, 44, 0.10)';
  ctx.fillRect(TANK_L + 8, TANK_T + 10, TANK_R - TANK_L, TANK_B - TANK_T);
  ctx.fillStyle = 'rgba(154, 178, 184, 0.10)';
  ctx.fillRect(TANK_L, TANK_T, TANK_R - TANK_L, TANK_B - TANK_T);

  // Water surface: the sum of the two sech humps, flat everywhere else.
  for (let k = 0; k <= N; k++) {
    const x = TANK_L + k * 8;
    SURF[k] = REST - dispAt(x, A, B);
  }
  ctx.beginPath();
  ctx.moveTo(TANK_L, SURF[0]);
  for (let k = 1; k <= N; k++) ctx.lineTo(TANK_L + k * 8, SURF[k]);
  ctx.lineTo(TANK_R, TANK_B);
  ctx.lineTo(TANK_L, TANK_B);
  ctx.closePath();
  ctx.fillStyle = waterGrad;
  ctx.fill();

  // Surface line.
  ctx.beginPath();
  ctx.moveTo(TANK_L, SURF[0]);
  for (let k = 1; k <= N; k++) ctx.lineTo(TANK_L + k * 8, SURF[k]);
  ctx.strokeStyle = 'rgba(20, 51, 58, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Dye streaks: flat and undisturbed away from the humps — the "no wake" proof.
  ctx.lineWidth = 2;
  for (const dye of DYES) {
    const lift = 1 - (dye.depth / 228) * 0.55;
    ctx.strokeStyle = dye.color;
    ctx.beginPath();
    for (let k = 0; k <= N; k += 2) {
      const x = TANK_L + k * 8;
      const y = REST + dye.depth - dispAt(x, A, B) * lift;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Crest glints.
  ctx.fillStyle = '#ffffff';
  for (const H of [A, B]) {
    if (H.a < 5) continue;
    for (let i = 0; i < 4; i++) {
      const gx = H.x + (i - 1.5) * 30;
      const gy = REST - H.a * shape((gx - H.x) / HUMP_WIDTH) - 4;
      ctx.globalAlpha = 0.5 * (0.4 + 0.6 * Math.abs(Math.sin(t * 2.6 + i)));
      ctx.fillRect(gx - 1, gy - 1, 2.4, 2.4);
    }
  }
  ctx.globalAlpha = 1;

  // Absorber beaches, paddles, ruler ticks on the glass.
  drawAbsorber(true);
  drawAbsorber(false);
  drawPaddle(t, true);
  drawPaddle(t, false);
  ctx.strokeStyle = 'rgba(20, 40, 44, 0.45)';
  ctx.lineWidth = 1.5;
  for (let x = 100; x <= 1180; x += 36) {
    const tall = ((x - 100) / 36) % 5 === 0;
    ctx.beginPath();
    ctx.moveTo(x, TANK_B - 14);
    ctx.lineTo(x, TANK_B - 14 - (tall ? 11 : 6));
    ctx.stroke();
  }

  // Glass frame and static reflections.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(TANK_L + 3, TANK_T + 3, TANK_R - TANK_L - 6, TANK_B - TANK_T - 6);
  ctx.strokeStyle = '#243033';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(TANK_L, TANK_T, TANK_R - TANK_L, TANK_B - TANK_T);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.moveTo(TANK_L + 140, TANK_T);
  ctx.lineTo(TANK_L + 260, TANK_T);
  ctx.lineTo(TANK_L + 60, TANK_B);
  ctx.lineTo(TANK_L - 60, TANK_B);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(TANK_L + 460, TANK_T);
  ctx.lineTo(TANK_L + 520, TANK_T);
  ctx.lineTo(TANK_L + 340, TANK_B);
  ctx.lineTo(TANK_L + 280, TANK_B);
  ctx.closePath();
  ctx.fill();

  // Phase chip and clock.
  if (nowMs - lastDom > 120) {
    lastDom = nowMs;
    const overlap = Math.abs(A.x - B.x) < 240 && A.a > 6 && B.a > 6;
    const idx = t >= 16.6 ? 3 : overlap ? 1 : t < 7.2 ? 0 : 2;
    if (idx !== lastPhase) {
      lastPhase = idx;
      phaseEl.textContent = PHASES[idx];
      stepEls.forEach((el, i) => el.classList.toggle('active', i === Math.min(idx, 2)));
    }
    clockEl.textContent = t.toFixed(1).padStart(4, '0') + ' s';
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
