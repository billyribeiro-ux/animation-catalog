/**
 * Confetti cannon blast fall. Two cannons at the bottom corners blast confetti that rises,
 * spreads and blankets the whole viewport; the views swap under the blanket; then every
 * piece flutters down off-screen to reveal the next view. Physics integrates in wall-clock
 * sub-steps so the burst reads the same even when the software renderer drops frames.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PIECES_PER_CANNON = 235; // pieces each cannon fires
const CEIL_COUNT = 110; // pieces rained from the ceiling to fill the corners
const SPEED_MIN = 720; // px/s at the cannon mouth
const SPEED_MAX = 1500;
const SPREAD = 0.42; // radians of aim wobble around each cannon's firing line
const CEIL_AT = 0.95; // timeline second the ceiling rain starts
const SWAP_AT = 1.15; // timeline second the views swap under the blanket
const GRAVITY_RISE = 1500; // px/s^2 while pieces climb
const DRAG = 1.35; // exponential drag per second
const GRAVITY_FALL = 520; // px/s^2 while pieces flutter down
const MAX_FALL = 580; // terminal fall speed
const COLORS = ['#d94f35', '#20655c', '#cf9c3a', '#2b3a68', '#7b4a8f'];
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view="a"]');
const viewB = document.querySelector('[data-view="b"]');
const celebrateBtn = document.querySelector('[data-celebrate]');
const replayBtn = document.querySelector('[data-replay]');
const coneL = document.querySelector('[data-cone-l]');
const coneR = document.querySelector('[data-cone-r]');
const canvas = document.querySelector('[data-fx]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
let W = 1;
let H = 1;
let scale = 1;
const pieces = [];
let clock = 0;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = gsap.utils.clamp(0.75, 1.3, Math.min(W, H) / 720);
}

function spawnPiece(x, y, aim, speed) {
  const roll = Math.random();
  pieces.push({
    x,
    y,
    vx: Math.cos(aim) * speed,
    vy: Math.sin(aim) * speed,
    rot: Math.random() * TAU,
    vr: (Math.random() * 10 - 5) * (roll < 0.15 ? 2.4 : 1),
    w: 5 + Math.random() * 9,
    h: 9 + Math.random() * 11,
    shape: roll < 0.6 ? 0 : roll < 0.85 ? 1 : 2,
    color: COLORS[(Math.random() * COLORS.length) | 0],
    phase: Math.random() * TAU,
    mode: 'rise',
  });
}

function burst(originX, originY, aimCenter) {
  for (let i = 0; i < PIECES_PER_CANNON; i++) {
    const aim = aimCenter + (Math.random() - 0.5) * SPREAD * 2;
    const speed = (SPEED_MIN + Math.random() * (SPEED_MAX - SPEED_MIN)) * scale;
    spawnPiece(originX, originY, aim, speed);
  }
}

function ceilingRain() {
  for (let i = 0; i < CEIL_COUNT; i++) {
    spawnPiece(
      Math.random() * W,
      -20 - Math.random() * 120,
      Math.PI / 2 + (Math.random() - 0.5) * 0.5,
      90 + Math.random() * 240
    );
    const p = pieces[pieces.length - 1];
    p.mode = 'fall';
  }
}

function step(dt) {
  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    if (p.mode === 'rise' && p.vy > -140 * scale) p.mode = 'fall';
    const g = p.mode === 'rise' ? GRAVITY_RISE : GRAVITY_FALL;
    const drag = Math.exp(-DRAG * dt * (p.shape === 2 ? 1.6 : 1));
    p.vy += g * dt;
    p.vx *= drag;
    p.vy *= drag;
    if (p.mode === 'fall') {
      p.vy = Math.min(p.vy, MAX_FALL * scale);
      p.x += Math.sin(clock * 2.2 + p.phase) * 46 * dt;
      p.rot += p.vr * dt;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y > H + 90 || p.x < -140 || p.x > W + 140) pieces.splice(i, 1);
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  for (const p of pieces) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.shape === 0) ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    else if (p.shape === 1) {
      ctx.beginPath();
      ctx.arc(0, 0, p.w * 0.45, 0, TAU);
      ctx.fill();
    } else ctx.fillRect(-1.6, -p.h * 0.9, 3.2, p.h * 1.8);
    ctx.restore();
  }
}

function frame(ms) {
  const dt = Math.min(0.4, (ms - (frame.last || ms)) / 1000);
  frame.last = ms;
  clock += dt;
  const steps = Math.min(30, Math.max(1, Math.ceil(dt / 0.02)));
  for (let i = 0; i < steps; i++) step(dt / steps);
  draw();
  requestAnimationFrame(frame);
}

function swapViews() {
  viewA.hidden = true;
  viewB.hidden = false;
  gsap.fromTo(
    viewB,
    { opacity: 0, y: 18 },
    { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out', clearProps: 'opacity,transform' }
  );
}

function recoil(cone, rest, kick) {
  gsap.fromTo(
    cone,
    { rotation: rest },
    { rotation: kick, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1, transformOrigin: '50% 100%' }
  );
}

const tl = gsap.timeline({ paused: true });
tl.call(() => burst(W * 0.075, H - 60, -1.12), null, 0)
  .call(() => burst(W * 0.925, H - 60, -2.02), null, 0.12)
  .call(ceilingRain, null, CEIL_AT)
  .call(swapViews, null, SWAP_AT);

celebrateBtn.addEventListener('click', () => {
  pieces.length = 0;
  tl.restart();
  recoil(coneL, 26, 8);
  recoil(coneR, -26, -8);
});
replayBtn.addEventListener('click', () => {
  pieces.length = 0;
  tl.pause(0);
  viewB.hidden = true;
  viewA.hidden = false;
});

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
