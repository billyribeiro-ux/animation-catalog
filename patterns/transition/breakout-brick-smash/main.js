/**
 * Breakout transition. A ball smashes through the brick wall covering the page: bricks near
 * the impact explode outward at once, and a collapse wave takes the rest, so the whole wall
 * tumbles off-screen and uncovers the next view behind it. Rebuilding the wall replays it.
 */

import gsap from 'gsap';
import { Physics2DPlugin } from 'gsap/Physics2DPlugin';

gsap.registerPlugin(Physics2DPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const BRICK_CELL = [104, 56]; // target cell size, px — cells tile the viewport exactly
const BALL_RISE = 0.52; // seconds for the ball to cross the viewport
const BALL_SPEED_X = 110; // px/s of sideways drift
const WAVE_SPEED = 1350; // px/s the collapse wave travels from the exit hole
const GRAVITY = 1150; // brick gravity, px/s^2
const REBUILD_STAGGER = 0.32; // seconds for the rebuild wave down the rows
// ---------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-wall]');
const field = document.querySelector('[data-field]');
const hud = document.querySelector('[data-hud]');
const launch = document.querySelector('[data-launch]');
const rebuild = document.querySelector('[data-rebuild]');
const scoreEl = document.querySelector('[data-score]');
const ballEl = document.querySelector('[data-ball]');

const ROW_COLORS = [
  '#ff3d5a', '#ff7a3d', '#ffb43d', '#ffe23d', '#7aea5a', '#3dc8ff',
  '#5a8cff', '#8a5aff', '#c43dff', '#ff3dc8', '#ff5a8a', '#3dffc8', '#aaff3d',
];
let bricks = [];
let busy = false;
let score = 0;
const rand = (a, b) => a + Math.random() * (b - a);

function updateScore() {
  scoreEl.textContent = String(score).padStart(4, '0');
}

function buildWall() {
  field.innerHTML = '';
  bricks = [];
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cols = Math.max(10, Math.round(w / BRICK_CELL[0]));
  const rows = Math.max(9, Math.round(h / BRICK_CELL[1]));
  const bw = w / cols;
  const bh = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const el = document.createElement('div');
      el.className = 'brick';
      el.style.left = `${c * bw}px`;
      el.style.top = `${r * bh}px`;
      el.style.width = `${bw + 1}px`;
      el.style.height = `${bh + 1}px`;
      el.style.background = ROW_COLORS[r % ROW_COLORS.length];
      field.appendChild(el);
      bricks.push({ el, x: c * bw + bw / 2, y: r * bh + bh / 2, w: bw, h: bh, row: r, rows, alive: true });
    }
  }
  score = 0;
  updateScore();
}

function smash(b, angleDeg, power, delay = 0) {
  b.alive = false;
  score++;
  updateScore();
  gsap.to(b.el, {
    delay,
    duration: 2.6,
    ease: 'none',
    physics2D: { velocity: power, angle: angleDeg, gravity: GRAVITY, angularVelocity: rand(-420, 420) },
  });
  gsap.to(b.el, { delay: 1.55 + delay, duration: 0.4, autoAlpha: 0 });
}

function collapse(exitX) {
  const rest = bricks.filter((b) => b.alive);
  for (const b of rest) {
    const d = Math.hypot(b.x - exitX, b.y);
    const delay = d / WAVE_SPEED;
    const ang = Math.atan2(b.y, b.x - exitX) * (180 / Math.PI);
    smash(b, ang, rand(260, 560), delay);
  }
}

function launchBall() {
  if (busy) return;
  busy = true;
  wall.style.pointerEvents = 'none';
  gsap.to(hud, { autoAlpha: 0, duration: 0.35, delay: 0.45 });
  const w = window.innerWidth;
  const h = window.innerHeight;
  let x = w / 2;
  let y = h + 24;
  let vx = Math.random() > 0.5 ? BALL_SPEED_X : -BALL_SPEED_X;
  const vy = -(h + 140) / BALL_RISE;
  gsap.set(ballEl, { x, y, autoAlpha: 1, display: 'block' });
  let last = 0;
  let started = false;
  const tick = (time) => {
    if (!started) {
      last = time;
      started = true;
      return;
    }
    const dt = Math.min(0.05, time - last);
    last = time;
    x += vx * dt;
    y += vy * dt;
    if (x < 10) {
      x = 10;
      vx = Math.abs(vx);
    }
    if (x > w - 10) {
      x = w - 10;
      vx = -Math.abs(vx);
    }
    gsap.set(ballEl, { x, y });
    for (const b of bricks) {
      if (!b.alive) continue;
      if (Math.abs(b.x - x) < b.w / 2 + 10 && Math.abs(b.y - y) < b.h / 2 + 10) {
        const ang = Math.atan2(b.y - y, b.x - x) * (180 / Math.PI);
        smash(b, ang, rand(320, 620));
      }
    }
    if (y < -40) {
      gsap.ticker.remove(tick);
      collapse(x);
      gsap.delayedCall(2.8, () => {
        busy = false;
      });
    }
  };
  gsap.ticker.add(tick);
}

function rebuildWall() {
  if (busy) return;
  busy = true;
  wall.style.pointerEvents = 'auto';
  gsap.to(hud, { autoAlpha: 1, duration: 0.35 });
  gsap.set(ballEl, { autoAlpha: 0, display: 'none' });
  const h = window.innerHeight;
  for (const b of bricks) {
    gsap.killTweensOf(b.el);
    gsap.fromTo(
      b.el,
      {
        x: rand(-420, 420),
        y: rand(h * 0.6, h * 1.6),
        rotation: rand(-160, 160),
        autoAlpha: 0,
      },
      {
        x: 0,
        y: 0,
        rotation: 0,
        autoAlpha: 1,
        duration: 0.85,
        ease: 'power3.out',
        delay: (b.row / b.rows) * REBUILD_STAGGER + rand(0, 0.12),
      }
    );
    b.alive = true;
  }
  score = 0;
  updateScore();
  gsap.delayedCall(1.6, () => {
    busy = false;
  });
}

launch.addEventListener('click', launchBall);
rebuild.addEventListener('click', rebuildWall);

buildWall();
window.addEventListener('resize', () => {
  if (!busy) buildWall();
});
