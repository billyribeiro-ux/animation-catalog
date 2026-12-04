/**
 * Footprint trail. Alternating left and right prints press into the sand along the pointer's
 * route — each lands with a squash and a puff of dust, holds, then fades back into the grain.
 * The print itself is a pre-rendered sprite (soft blobs + tread bars), so the frame loop only
 * blits and fades.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRIDE = 38;        // px of pointer travel between prints
const FOOT_OFFSET = 9;    // px each foot lands off the centre line
const PRESS_TIME = 0.24;  // seconds the press-in squash takes
const LIFE = 6.5;         // seconds a print stays in the sand
const FADE_FROM = 0.42;   // fraction of LIFE after which the fade begins
const SCALE = 0.52;       // sprite scale on screen
const PUFFS = 6;          // dust grains kicked up per step
const MAX_PRINTS = 90;    // oldest prints are recycled past this count
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stepsEl = document.querySelector('[data-steps]');
const paceEl = document.querySelector('[data-pace]');
const footEl = document.querySelector('[data-foot]');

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

// --- Print sprites ----------------------------------------------------------------------------
function buildFoot(side) {
  const c = document.createElement('canvas');
  c.width = 80;
  c.height = 140;
  const g = c.getContext('2d');
  g.translate(40, 70);
  g.scale(side, 1);
  const ink = (a) => `rgba(74, 52, 30, ${a})`;
  const blob = (x, y, rx, ry, rot, a) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(rx, ry);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, ink(a));
    grad.addColorStop(0.6, ink(a * 0.78));
    grad.addColorStop(1, ink(0));
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, 1, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  // Sole: toe pad, ball, arch, heel.
  blob(2, -44, 17, 13, 0.12, 0.52);
  blob(-9, -30, 12, 10, -0.2, 0.46);
  blob(9, -26, 11, 9, 0.25, 0.44);
  blob(0, -8, 9, 12, 0, 0.4);
  blob(0, 26, 11, 15, 0, 0.5);
  blob(0, 48, 9, 10, 0, 0.4);
  // Tread bars.
  g.strokeStyle = ink(0.32);
  g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    g.lineWidth = 5 - i * 0.6;
    g.beginPath();
    g.moveTo(-13 + i, -38 + i * 9);
    g.quadraticCurveTo(0, -34 + i * 9, 13 - i, -38 + i * 9);
    g.stroke();
  }
  for (let i = 0; i < 2; i++) {
    g.lineWidth = 4.4;
    g.beginPath();
    g.moveTo(-9 + i * 2, 22 + i * 12);
    g.quadraticCurveTo(0, 25 + i * 12, 9 - i * 2, 22 + i * 12);
    g.stroke();
  }
  return c;
}
const footL = buildFoot(-1);
const footR = buildFoot(1);

// --- State ------------------------------------------------------------------------------------
const prints = [];
const dust = [];
const pressTimes = [];
let parity = 1;
let steps = 0;

// --- Pointer ----------------------------------------------------------------------------------
let px = -1;
let py = -1;
let anchorX = 0;
let anchorY = 0;

function press(x, y, ang, now) {
  const perpX = -Math.sin(ang);
  const perpY = Math.cos(ang);
  const off = FOOT_OFFSET * parity;
  const p = {
    x: x + perpX * off,
    y: y + perpY * off,
    ang: ang + (Math.random() - 0.5) * 0.12 + parity * 0.05,
    img: parity > 0 ? footR : footL,
    t0: now,
  };
  prints.push(p);
  if (prints.length > MAX_PRINTS) prints.shift();
  parity = -parity;
  steps++;
  pressTimes.push(now);
  if (pressTimes.length > 10) pressTimes.shift();
  for (let i = 0; i < PUFFS; i++) {
    const a = Math.random() * Math.PI * 2;
    dust.push({
      x: p.x + (Math.random() - 0.5) * 16,
      y: p.y + (Math.random() - 0.5) * 10,
      vx: Math.cos(a) * 26 * Math.random(),
      vy: -14 - Math.random() * 30,
      r: 1.4 + Math.random() * 2.2,
      t0: now,
      life: 0.7 + Math.random() * 0.5,
    });
  }
  if (dust.length > 90) dust.splice(0, dust.length - 90);
}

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
  const dx = x - px;
  const dy = y - py;
  const dist = Math.hypot(dx, dy);
  if (dist > 240) {
    px = x;
    py = y;
    anchorX = x;
    anchorY = y;
    return;
  }
  if (dist > 0.001) {
    const ang = Math.atan2(dy, dx);
    const now = performance.now() / 1000;
    while (Math.hypot(x - anchorX, y - anchorY) >= STRIDE) {
      const seg = Math.hypot(x - anchorX, y - anchorY);
      const sx = anchorX + ((x - anchorX) / seg) * STRIDE;
      const sy = anchorY + ((y - anchorY) / seg) * STRIDE;
      press(sx, sy, ang, now);
      anchorX = sx;
      anchorY = sy;
    }
  }
  px = x;
  py = y;
});

// --- Render -----------------------------------------------------------------------------------
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const pad3 = (n) => String(Math.max(0, n)).padStart(3, '0');
let shownSteps = -1;
let shownPace = '';
let shownFoot = '';
let lastFoot = 0;

function render(now, dt) {
  ctx.clearRect(0, 0, W, H);

  // Prints, oldest first.
  while (prints.length && now - prints[0].t0 > LIFE) prints.shift();
  const fadeStart = LIFE * FADE_FROM;
  for (const p of prints) {
    const age = now - p.t0;
    const pressT = easeOutCubic(Math.min(1, age / PRESS_TIME));
    const fade = age < fadeStart ? 1 : Math.max(0, 1 - (age - fadeStart) / (LIFE - fadeStart));
    const alpha = 0.95 * pressT * fade;
    if (alpha <= 0.01) continue;
    const scale = SCALE * (1.16 - 0.16 * pressT);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.ang + Math.PI / 2);
    ctx.globalAlpha = alpha;
    ctx.drawImage(p.img, -40 * scale, -70 * scale, 80 * scale, 140 * scale);
    ctx.restore();
  }

  // Dust kicked up by the latest steps.
  ctx.fillStyle = 'rgba(146, 116, 74, 1)';
  for (let i = dust.length - 1; i >= 0; i--) {
    const d = dust[i];
    const age = now - d.t0;
    if (age > d.life) {
      dust.splice(i, 1);
      continue;
    }
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy -= 12 * dt;
    const t = age / d.life;
    ctx.globalAlpha = (1 - t) * 0.32;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r + t * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Readout.
  if (steps !== shownSteps) {
    stepsEl.textContent = pad3(steps);
    shownSteps = steps;
  }
  let pace = '—';
  if (pressTimes.length >= 3) {
    const span = pressTimes[pressTimes.length - 1] - pressTimes[0];
    if (span > 0.4) pace = String(Math.min(240, Math.round(((pressTimes.length - 1) / span) * 60)));
  }
  if (pace !== shownPace) {
    paceEl.textContent = pace;
    shownPace = pace;
  }
  if (parity !== lastFoot) {
    footEl.textContent = parity > 0 ? 'right' : 'left';
    lastFoot = parity;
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
