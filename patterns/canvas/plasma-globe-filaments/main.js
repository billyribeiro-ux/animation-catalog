/**
 * Plasma globe.
 *
 * A glass sphere sits on a pedestal around a glowing central electrode. One bright main
 * filament leaps from the electrode to the glass, its contact point easing after the pointer
 * ("fingertip") with an exponential follow that is still travelling shortly after the pointer
 * stops. Five or six thinner secondary streamers flicker to random points on the glass, a
 * share of them biased toward the fingertip's side. Filaments are midpoint-displaced
 * lightning polylines, regenerated on short timers and drawn in two passes: a wide additive
 * glow stroke and a thin bright core, reusing the same path.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GLOBE = 0.31;        // globe radius, fraction of min(w, h)
const MAIN_POINTS = 26;    // vertices in the main filament
const SEC_POINTS = 16;     // vertices in a secondary streamer
const MAIN_REGEN = 0.07;   // seconds between regenerations of the main filament
const MAIN_AMP = 0.1;      // midpoint jitter, fraction of filament length
const SEC_AMP = 0.16;      // midpoint jitter for secondaries
const FOLLOW = 7;          // how fast the contact point chases the pointer, 1/s
const SECONDARY = 6;       // live secondary streamers
const SEC_LIFE = [0.12, 0.3];
const SEC_BIAS = 0.45;     // share of secondaries spawning near the pointer's side
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const CORE_COLORS = ['#ffd9f2', '#d9e2ff', '#e6d9ff', '#cff3ff'];
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let u = 1;
let cx = 0;
let cy = 0;
let R = 1;
let bgGrad = null;
let glassGrad = null;

let px = 0;
let py = 0;
let started = false;

hero.addEventListener('pointermove', (e) => {
  px = e.clientX;
  py = e.clientY;
  if (!started) {
    px = e.clientX;
    py = e.clientY;
    started = true;
  }
});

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

const ELECTRODE_SPRITE = makeGlow(200, [
  [0, 'rgba(255, 250, 255, 0.95)'],
  [0.22, 'rgba(190, 150, 255, 0.45)'],
  [1, 'rgba(190, 150, 255, 0)'],
]);
const BLOOM_SPRITE = makeGlow(160, [
  [0, 'rgba(250, 244, 255, 0.95)'],
  [0.3, 'rgba(200, 165, 255, 0.4)'],
  [1, 'rgba(200, 165, 255, 0)'],
]);
const FINGERTIP_SPRITE = makeGlow(96, [
  [0, 'rgba(230, 220, 255, 0.8)'],
  [0.4, 'rgba(180, 150, 255, 0.25)'],
  [1, 'rgba(180, 150, 255, 0)'],
]);

const mainFil = new Float32Array(MAIN_POINTS * 2);
const secs = [];
for (let i = 0; i < SECONDARY; i++) {
  secs.push({
    pts: new Float32Array(SEC_POINTS * 2),
    life: 0,
    age: 0,
    seed: Math.random(),
    hue: CORE_COLORS[i % CORE_COLORS.length],
  });
}
let mainT = 1;
let endX = 0;
let endY = 0;

// Midpoint-displaced lightning between two points, written into a preallocated polyline.
function zap(pts, n, x0, y0, x1, y1, amp) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  pts[0] = x0;
  pts[1] = y0;
  for (let i = 1; i < n - 1; i++) {
    const f = i / (n - 1);
    const taper = f * (1 - f) * 4;
    const off = (Math.random() - 0.5) * 2 * amp * len * taper;
    pts[i * 2] = x0 + dx * f + nx * off;
    pts[i * 2 + 1] = y0 + dy * f + ny * off;
  }
  pts[(n - 1) * 2] = x1;
  pts[(n - 1) * 2 + 1] = y1;
}

function respawn(sec, mainAngle) {
  const a =
    Math.random() < SEC_BIAS
      ? mainAngle + (Math.random() - 0.5) * 1.7
      : Math.random() * TAU;
  const ex = cx + Math.cos(a) * R * 0.985;
  const ey = cy + Math.sin(a) * R * 0.985;
  zap(sec.pts, SEC_POINTS, cx, cy, ex, ey, SEC_AMP);
  sec.life = SEC_LIFE[0] + Math.random() * (SEC_LIFE[1] - SEC_LIFE[0]);
  sec.age = 0;
  sec.seed = Math.random();
  sec.hue = CORE_COLORS[(Math.random() * CORE_COLORS.length) | 0];
}

function strokeFilament(pts, n, glowColor, glowW, coreColor, coreW, alpha) {
  ctx.globalAlpha = alpha * 0.55;
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = glowW;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 1; i < n; i++) ctx.lineTo(pts[i * 2], pts[i * 2 + 1]);
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = coreW;
  ctx.stroke();
}

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.65, Math.min(1.3, Math.min(w / 1280, h / 720)));
  cx = w * 0.52;
  cy = h * 0.5;
  R = Math.min(w, h) * GLOBE;
  bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#06060c');
  bgGrad.addColorStop(1, '#0b0a16');
  glassGrad = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.1, cx, cy, R);
  glassGrad.addColorStop(0, '#1b1830');
  glassGrad.addColorStop(0.65, '#0d0c1a');
  glassGrad.addColorStop(1, '#231d40');
  if (!started) {
    px = cx;
    py = cy;
  }
  if (!endX) {
    endX = cx;
    endY = cy - R;
  }
}

function draw(t, dt) {
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Floor glow and pedestal.
  ctx.globalAlpha = 0.55;
  ctx.drawImage(
    BLOOM_SPRITE,
    cx - R * 1.2,
    cy + R * 0.7,
    R * 2.4,
    R * 0.9
  );
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#141019';
  ctx.beginPath();
  ctx.roundRect(cx - R * 0.42, cy + R * 0.92, R * 0.84, R * 0.36, 6 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 180, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - R * 0.38, cy + R * 0.92 + 1);
  ctx.lineTo(cx + R * 0.38, cy + R * 0.92 + 1);
  ctx.stroke();

  // Glass body.
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.fill();

  // Contact point chases the pointer; inside the glass it sits on the fingertip itself.
  const dxp = px - cx;
  const dyp = py - cy;
  const dp = Math.hypot(dxp, dyp) || 1;
  const reach = Math.min(dp, R * 0.985);
  const txp = cx + (dxp / dp) * reach;
  const typ = cy + (dyp / dp) * reach;
  const follow = 1 - Math.exp(-FOLLOW * dt);
  endX += (txp - endX) * follow;
  endY += (typ - endY) * follow;

  mainT += dt;
  if (mainT >= MAIN_REGEN) {
    mainT = 0;
    zap(mainFil, MAIN_POINTS, cx, cy, endX, endY, MAIN_AMP);
  }
  const mainAngle = Math.atan2(endY - cy, endX - cx);

  ctx.globalCompositeOperation = 'lighter';

  // Secondary streamers.
  for (let i = 0; i < SECONDARY; i++) {
    const sec = secs[i];
    sec.age += dt;
    if (sec.age >= sec.life) respawn(sec, mainAngle);
    const env = Math.max(0, Math.min(1, sec.age / 0.05, (sec.life - sec.age) / 0.06));
    const flick = 0.55 + 0.45 * Math.abs(Math.sin(t * 9 + sec.seed * 20));
    strokeFilament(
      sec.pts,
      SEC_POINTS,
      'rgba(160, 110, 255, 1)',
      7 * u,
      sec.hue,
      1.6 * u,
      0.8 * env * flick
    );
  }

  // The main filament, brighter and thicker.
  const mainFlick = 0.75 + 0.25 * Math.sin(t * 47);
  strokeFilament(
    mainFil,
    MAIN_POINTS,
    'rgba(190, 150, 255, 1)',
    10 * u,
    '#f6f2ff',
    2.2 * u,
    mainFlick
  );

  // Electrode and blooms.
  const es = (95 + Math.sin(t * 6) * 10) * u;
  ctx.globalAlpha = 0.9;
  ctx.drawImage(ELECTRODE_SPRITE, cx - es / 2, cy - es / 2, es, es);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 5 * u, 0, TAU);
  ctx.fill();

  const bs = (100 + mainFlick * 40) * u;
  ctx.globalAlpha = 0.85;
  ctx.drawImage(BLOOM_SPRITE, endX - bs / 2, endY - bs / 2, bs, bs);

  // Fingertip halo.
  const fs = 54 * u;
  ctx.globalAlpha = 0.6;
  ctx.drawImage(FINGERTIP_SPRITE, px - fs / 2, py - fs / 2, fs, fs);

  // Glass rim and speculars.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = 'rgba(190, 180, 255, 1)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 0.3;
  ctx.strokeStyle = 'rgba(255, 255, 255, 1)';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.985, -2.2, -1.6);
  ctx.stroke();
  ctx.globalAlpha = 0.12;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.985, 0.6, 1.0);
  ctx.stroke();

  ctx.globalAlpha = 1;
}

let last = 0;
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - last));
  last = t;
  draw(t, dt);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
