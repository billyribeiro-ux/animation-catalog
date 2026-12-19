/**
 * Hero's aeolipile, drawn on one wall-clock loop. The brazier climbs, the bronze sphere vents
 * three tangential steam jets and whirls up to a streaked blur, then the fire ebbs and the
 * axle coasts down. Every readout chip is computed from the same state that is drawn, so the
 * numbers and the picture can never disagree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.4;        // seconds for the whole fire, whirl and coast cycle
const FIRE_RISE = 0.9;   // seconds when the brazier starts to climb
const FIRE_FULL = 2.1;   // seconds when the fire reaches full strength
const STEAM_CUT = 3.2;   // seconds when the fire begins to ebb
const FIRE_LOW = 4.1;    // seconds when only embers are left
const OMEGA_MAX = 3.6;   // revolutions per second at full steam
const SPIN_LAG = 0.4;    // seconds to reach speed once the jets blow
const COAST_LAG = 1.15;  // decay constant of the coast after the jets cut
const STEAM_MIN = 0.45;  // fire strength at which the nozzles start to vent
const NOZZLES = 3;       // bent nozzles on the sphere
const FADE_AT = 8.55;    // seconds when the scene fades out for the restart
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, t) => a + (b - a) * t;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const heatChip = document.querySelector('[data-heat]');
const rpmChip = document.querySelector('[data-rpm]');
const stateChip = document.querySelector('[data-state]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;

function makeGlow(size, r, g, b) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = off.getContext('2d');
  const grad = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.85)`);
  grad.addColorStop(0.4, `rgba(${r}, ${g}, ${b}, 0.3)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  c.fillStyle = grad;
  c.fillRect(0, 0, size, size);
  return off;
}

const glowWarm = makeGlow(256, 255, 140, 52);
const glowDeep = makeGlow(256, 216, 62, 18);

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
layout();
window.addEventListener('resize', layout);

function blit(sprite, x, y, w, h, alpha) {
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(sprite, x - w / 2, y - h / 2, w, h);
  ctx.globalAlpha = 1;
}

function fireAt(t) {
  const rise = smooth((t - FIRE_RISE) / (FIRE_FULL - FIRE_RISE));
  const ebb = 1 - smooth((t - STEAM_CUT) / (FIRE_LOW - STEAM_CUT));
  const ember = 0.07 + 0.02 * Math.sin(t * 3.1);
  return Math.max(ember, rise * (ember + (1 - ember) * ebb));
}
const flicker = (t) => 1 + 0.07 * Math.sin(t * 9.3) + 0.04 * Math.sin(t * 21.7);
const drive = (fire) => smooth((fire - STEAM_MIN) / 0.28);

let omega = 0;
let angle = 0;
let lastLocal = -1;

function stepPhysics(t, dt) {
  const target = OMEGA_MAX * drive(fireAt(t));
  const lag = target > omega ? SPIN_LAG : COAST_LAG;
  omega += (target - omega) * Math.min(1, dt / lag);
  angle -= omega * dt * Math.PI * 2; // jets push one way, the sphere turns against them
}

function drawFlame(x, baseY, height, width, sway) {
  if (height < 5) return;
  const tip = x + sway;
  ctx.beginPath();
  ctx.moveTo(x - width, baseY);
  ctx.quadraticCurveTo(x - width * 0.4, baseY - height * 0.55, tip, baseY - height);
  ctx.quadraticCurveTo(x + width * 0.4, baseY - height * 0.55, x + width, baseY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(198, 66, 12, 0.78)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - width * 0.45, baseY);
  ctx.quadraticCurveTo(x - width * 0.18, baseY - height * 0.34, tip, baseY - height * 0.6);
  ctx.quadraticCurveTo(x + width * 0.18, baseY - height * 0.34, x + width * 0.45, baseY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 178, 64, 0.92)';
  ctx.fill();
}

function render(t) {
  const fireRaw = fireAt(t);
  const fire = fireRaw * flicker(t);
  const steam = drive(fireRaw);
  const s = Math.max(0.55, H / 720);
  const cx = W * 0.65;
  const cy = H * 0.4;
  const R = Math.max(56, Math.min(H * 0.285, W * 0.2));
  const floorY = H * 0.875;
  const postX = R + 66 * s;

  // Foundry wall and floor.
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#191410');
  wall.addColorStop(0.7, '#0e0b09');
  wall.addColorStop(1, '#0b0908');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  blit(glowWarm, cx, cy + R * 0.35, R * 7.4, R * 5.6, 0.08 + fireRaw * 0.3);
  ctx.fillStyle = '#0a0807';
  ctx.fillRect(0, floorY, W, H - floorY);
  blit(glowWarm, cx, floorY + 6 * s, R * 5.4, R * 1.9, 0.06 + fireRaw * 0.42);

  // Sphere shadow on the floor.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, floorY + 4 * s, R * 0.85, R * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Uprights and axle.
  for (const side of [-1, 1]) {
    const px = cx + side * postX;
    const post = ctx.createLinearGradient(px - 7 * s, 0, px + 7 * s, 0);
    post.addColorStop(0, '#735c3c');
    post.addColorStop(0.5, '#4e3d27');
    post.addColorStop(1, '#33271a');
    ctx.fillStyle = post;
    ctx.fillRect(px - 7 * s, cy - 16 * s, 14 * s, floorY - cy + 16 * s);
    ctx.fillStyle = '#2c2115';
    ctx.beginPath();
    ctx.ellipse(px, floorY, 26 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#caa26a';
    ctx.beginPath();
    ctx.arc(px, cy, 11 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a3826';
    ctx.lineWidth = 2.5 * s;
    ctx.stroke();
    ctx.fillStyle = '#5e4830';
    ctx.beginPath();
    ctx.arc(px, cy, 3.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  const axleGrad = ctx.createLinearGradient(cx - postX, 0, cx + postX, 0);
  axleGrad.addColorStop(0, '#d9b072');
  axleGrad.addColorStop(0.5, '#8a6234');
  axleGrad.addColorStop(1, '#d9b072');
  ctx.fillStyle = axleGrad;
  ctx.beginPath();
  ctx.roundRect(cx - postX - 26 * s, cy - 5.5 * s, (postX + 26 * s) * 2, 11 * s, 5 * s);
  ctx.fill();

  // Brazier bowl on legs, coals and embers.
  const bowlTop = cy + R + 64 * s;
  const bowlBottom = bowlTop + 44 * s;
  ctx.fillStyle = '#33251a';
  for (const lx of [cx - 70 * s, cx, cx + 70 * s]) {
    ctx.fillRect(lx - 5 * s, bowlBottom, 10 * s, floorY - bowlBottom);
  }
  const bowl = ctx.createLinearGradient(0, bowlTop, 0, bowlBottom);
  bowl.addColorStop(0, '#63452a');
  bowl.addColorStop(1, '#3a2718');
  ctx.fillStyle = bowl;
  ctx.beginPath();
  ctx.moveTo(cx - 108 * s, bowlTop);
  ctx.quadraticCurveTo(cx - 88 * s, bowlTop + 40 * s, cx - 44 * s, bowlTop + 44 * s);
  ctx.lineTo(cx + 44 * s, bowlTop + 44 * s);
  ctx.quadraticCurveTo(cx + 88 * s, bowlTop + 40 * s, cx + 108 * s, bowlTop);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1c1108';
  ctx.beginPath();
  ctx.ellipse(cx, bowlTop, 106 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(185, 138, 82, 0.8)';
  ctx.lineWidth = 3 * s;
  ctx.stroke();
  blit(glowDeep, cx, bowlTop + 4 * s, 270 * s, 130 * s, 0.25 + fireRaw * 0.5);
  for (let i = 0; i < 8; i++) {
    const lx = cx + (i - 3.5) * 26 * s;
    ctx.fillStyle = '#22130a';
    ctx.beginPath();
    ctx.ellipse(lx, bowlTop + 5 * s + (i % 2) * 4 * s, 17 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    if (i % 2 === 0) {
      ctx.fillStyle = `rgba(255, 106, 38, ${0.25 + fireRaw * 0.55})`;
      ctx.beginPath();
      ctx.arc(lx + 5 * s, bowlTop + 3 * s, 2.6 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rear flames licking up toward the sphere.
  for (let i = 0; i < 5; i++) {
    const fx = cx + (i - 2) * 34 * s + Math.sin(t * 4.3 + i * 1.7) * 6 * s;
    const fh = (12 + fire * 92 * s) * (0.55 + 0.45 * Math.sin(t * 6.1 + i * 2.3));
    drawFlame(fx, bowlTop + 2 * s, fh, 15 * s, Math.sin(t * 5 + i) * 7 * s);
  }

  // The bronze sphere with brazed seams and a rivet that ride the rotation.
  const ball = ctx.createRadialGradient(cx - R * 0.32, cy + R * 0.42, R * 0.1, cx, cy, R);
  ball.addColorStop(0, '#f0b472');
  ball.addColorStop(0.32, '#c17c40');
  ball.addColorStop(0.68, '#7c4b24');
  ball.addColorStop(1, '#452a12');
  ctx.fillStyle = ball;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 148, 64, ${fireRaw * 0.2})`;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();
  const rot = ((angle % Math.PI) + Math.PI) % Math.PI;
  ctx.strokeStyle = 'rgba(62, 34, 12, 0.55)';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.ellipse(cx, cy, R, R * 0.34, rot, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 205, 150, 0.15)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, R * 0.34, R, (angle * 0.7) % Math.PI, 0, Math.PI * 2);
  ctx.stroke();
  const rx = cx + Math.cos(angle) * R * 0.86;
  const ry = cy + Math.sin(angle) * R * 0.86;
  ctx.fillStyle = '#ffd9a2';
  ctx.beginPath();
  ctx.arc(rx, ry, 5.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#40260f';
  ctx.lineWidth = 2 * s;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 238, 214, 0.5)';
  ctx.beginPath();
  ctx.ellipse(cx - R * 0.38, cy - R * 0.42, R * 0.2, R * 0.12, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 16, 6, 0.7)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 150, 60, ${0.15 + fireRaw * 0.5})`;
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.97, Math.PI * 0.3, Math.PI * 0.7);
  ctx.stroke();

  // Bent nozzles and their tangential steam jets.
  ctx.lineCap = 'round';
  for (let k = 0; k < NOZZLES; k++) {
    const a = angle + (k * Math.PI * 2) / NOZZLES;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const vx = -uy;
    const vy = ux;
    const bx = cx + ux * R * 0.96;
    const by = cy + uy * R * 0.96;
    const mx = bx + ux * 15 * s;
    const my = by + uy * 15 * s;
    const tx = mx + vx * 30 * s;
    const ty = my + vy * 30 * s;
    ctx.strokeStyle = '#33200e';
    ctx.lineWidth = 12 * s;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(mx, my);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.strokeStyle = '#b0793f';
    ctx.lineWidth = 8 * s;
    ctx.stroke();
    ctx.fillStyle = '#e8c391';
    ctx.beginPath();
    ctx.arc(tx, ty, 3.5 * s, 0, Math.PI * 2);
    ctx.fill();
    if (steam > 0.02) {
      const j = (22 + steam * 105 * s) * (0.85 + 0.15 * Math.sin(t * 11 + k * 2.1));
      const ex = tx + vx * j;
      const ey = ty + vy * j;
      ctx.strokeStyle = 'rgba(232, 240, 246, 0.2)';
      ctx.lineWidth = 14 * s;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 4.5 * s;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + vx * j * 0.8, ty + vy * j * 0.8);
      ctx.stroke();
      ctx.fillStyle = 'rgba(240, 246, 250, 0.35)';
      ctx.beginPath();
      ctx.arc(tx + vx * (j + 9 * s), ty + vy * (j + 9 * s), 5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(240, 246, 250, 0.16)';
      ctx.beginPath();
      ctx.arc(tx + vx * (j + 20 * s), ty + vy * (j + 20 * s), 7 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Speed streaks around the sphere: length and brightness follow the axle speed.
  const wn = clamp01(omega / OMEGA_MAX);
  if (omega > 0.04) {
    const nDash = 6 + Math.round(wn * 7);
    ctx.strokeStyle = `rgba(255, 214, 168, ${0.12 + wn * 0.34})`;
    ctx.lineWidth = 2.5 * s;
    for (let i = 0; i < nDash; i++) {
      const a0 = angle * 1.9 + (i * Math.PI * 2) / nDash;
      ctx.beginPath();
      ctx.arc(cx, cy, R + 16 * s, a0, a0 + 0.14 + wn * 0.34);
      ctx.stroke();
    }
    for (const ring of [[R + 40 * s, 0.2], [R + 64 * s, 0.12]]) {
      ctx.strokeStyle = `rgba(255, 226, 190, ${ring[1] * wn})`;
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.arc(cx, cy, ring[0], angle * 1.3, angle * 1.3 + 0.4 + wn * 0.5);
      ctx.stroke();
    }
    if (wn > 0.5) {
      ctx.strokeStyle = `rgba(255, 220, 180, ${(wn - 0.5) * 0.5})`;
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      ctx.arc(cx, cy, R + 16 * s, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Two flame licks in front of the sphere for depth.
  if (fire > 0.15) {
    for (const side of [-1, 1]) {
      const fx = cx + side * 26 * s + Math.sin(t * 5.2 + side) * 5 * s;
      drawFlame(fx, bowlTop - fire * 30 * s, fire * 60 * s, 11 * s, Math.sin(t * 6 + side * 2) * 5 * s);
    }
  }

  // Loop fade.
  let cover = 0;
  if (t > FADE_AT) cover = smooth((t - FADE_AT) / 0.55);
  if (t < 0.3) cover = Math.max(cover, 1 - smooth(t / 0.3));
  if (cover > 0) {
    ctx.fillStyle = `rgba(11, 9, 8, ${cover})`;
    ctx.fillRect(0, 0, W, H);
  }

  // Readouts from the same state the drawing used.
  heatChip.textContent = `${Math.round(fireRaw * 100)}%`;
  rpmChip.textContent = String(Math.round(omega * 60));
  stateChip.textContent = steam > 0.35 ? 'Full whirl' : omega > 0.15 * OMEGA_MAX ? 'Coasting' : fireRaw > 0.12 ? 'Heating' : 'Cold';
}

let tLatch = null;
let lastNow = null;

function frame(nowMs) {
  if (tLatch === null) tLatch = nowMs;
  if (lastNow === null) lastNow = nowMs;
  const dt = Math.min(0.12, Math.max(0, (nowMs - lastNow) / 1000));
  lastNow = nowMs;
  const t = ((nowMs - tLatch) / 1000) % LOOP;
  if (t < lastLocal - 1.5) {
    omega = 0;
    angle = angle - Math.floor(angle / (Math.PI * 2)) * Math.PI * 2;
  }
  const steps = Math.max(1, Math.ceil(dt / 0.033));
  for (let i = 0; i < steps; i++) stepPhysics(t, dt / steps);
  lastLocal = t;
  render(t);
  requestAnimationFrame(frame);
}

// The loop's time zero latches with the fonts, so the gate's captures land on the stages.
document.fonts.ready.then(() => {
  tLatch = null;
  lastNow = null;
  requestAnimationFrame(frame);
});
