/**
 * Magnetic pendulum. A damped rod pendulum hangs from a pivot; three coloured magnets and
 * the pointer each pull on the bob with a strength that fades over distance. Only the
 * tangential component of each pull turns the bob, so competing attractors swing it back
 * and forth instead of flinging it off the rod.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAGNETS = [
  { x: 0.22, y: 0.6, strength: 1.0, color: '#ff6a5e' },
  { x: 0.58, y: 0.44, strength: 1.15, color: '#4cc9f0' },
  { x: 0.78, y: 0.74, strength: 0.9, color: '#ffb347' },
]; // positions as fractions of the stage, strength in relative pull
const POINTER_PULL = 1.7; // strength of the pointer as a fourth magnet
const PULL_RANGE = 0.5; // share of the stage diagonal over which a pull fades to zero
const GRAVITY = 0.6; // restoring pull toward straight down
const DAMPING = 0.85; // share of angular velocity lost per second
const BOB_RADIUS = 12; // px radius of the bob
const TRAIL_LEN = 80; // points kept in the bob's fading trail
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let diag = 1;
const pivot = { x: 0, y: 0 };
let rod = 100;
let theta = 0.55; // radians from straight down
let omega = 0; // radians per second
const pointer = { x: 0, y: 0, on: false };
const trail = [];

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  diag = Math.hypot(w, h);
  pivot.x = w / 2;
  pivot.y = Math.round(h * 0.13);
  rod = Math.min(h * 0.5, diag * 0.4);
  trail.length = 0;
}
new ResizeObserver(layout).observe(hero);
layout();

window.addEventListener('pointermove', (event) => {
  const r = hero.getBoundingClientRect();
  pointer.x = event.clientX - r.left;
  pointer.y = event.clientY - r.top;
  pointer.on = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= r.width && pointer.y <= r.height;
});
hero.addEventListener('pointerleave', () => {
  pointer.on = false;
});

function step(dt) {
  const bobX = pivot.x + Math.sin(theta) * rod;
  const bobY = pivot.y + Math.cos(theta) * rod;
  const tanX = Math.cos(theta); // tangent, in the direction of increasing theta
  const tanY = -Math.sin(theta);
  let torque = -GRAVITY * Math.sin(theta);
  let best = 0;
  let bestColor = '#8f96a3';
  const pulls = MAGNETS.map((m) => ({ x: m.x * w, y: m.y * h, s: m.strength, color: m.color }));
  if (pointer.on) pulls.push({ x: pointer.x, y: pointer.y, s: POINTER_PULL, color: null });
  for (const p of pulls) {
    const dx = p.x - bobX;
    const dy = p.y - bobY;
    const d = Math.hypot(dx, dy) || 0.001;
    const fall = Math.max(0, 1 - d / (PULL_RANGE * diag));
    if (fall <= 0) continue;
    const force = p.s * fall;
    torque += ((dx / d) * tanX + (dy / d) * tanY) * force;
    if (p.color && force > best) {
      best = force;
      bestColor = p.color;
    }
  }
  omega += (torque - DAMPING * omega) * dt;
  omega = Math.max(-6, Math.min(6, omega));
  theta += omega * dt;
  trail.push({ x: bobX, y: bobY, c: bestColor });
  if (trail.length > TRAIL_LEN) trail.shift();
  return { bobX, bobY, bestColor };
}

function render(state, now) {
  ctx.clearRect(0, 0, w, h);
  ctx.lineWidth = 1.5;
  for (let i = 1; i < trail.length; i++) {
    ctx.globalAlpha = (i / trail.length) * 0.26;
    ctx.strokeStyle = trail[i].c;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  MAGNETS.forEach((m, i) => {
    const x = m.x * w;
    const y = m.y * h;
    const r = 9 * (1 + 0.14 * Math.sin(now * 2 + i * 2.1));
    ctx.globalAlpha = 0.15;
    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.arc(x, y, r * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = m.color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  if (pointer.on) {
    ctx.setLineDash([4, 7]);
    ctx.strokeStyle = 'rgba(242, 243, 245, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(242, 243, 245, 0.9)';
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(242, 243, 245, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pivot.x, pivot.y);
  ctx.lineTo(state.bobX, state.bobY);
  ctx.stroke();
  ctx.fillStyle = 'rgba(242, 243, 245, 0.5)';
  ctx.beginPath();
  ctx.arc(pivot.x, pivot.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = state.bestColor;
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  ctx.arc(state.bobX, state.bobY, BOB_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f2f3f5';
  ctx.beginPath();
  ctx.arc(state.bobX, state.bobY, BOB_RADIUS * 0.62, 0, Math.PI * 2);
  ctx.fill();
  const deg = ((theta * 180) / Math.PI) % 360;
  const norm = ((deg + 540) % 360) - 180;
  readout.textContent = `θ ${norm >= 0 ? '+' : '-'}${Math.abs(norm).toFixed(1)}° · ω ${omega >= 0 ? '+' : '-'}${Math.abs(omega).toFixed(2)}`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const state = step(dt);
  render(state, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
