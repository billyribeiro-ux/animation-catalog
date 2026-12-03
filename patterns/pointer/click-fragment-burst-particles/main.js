/**
 * Fragment burst. Each click explodes a fan of polygon shards from the pointer: triangles,
 * quads and paper ribbons that spin on their own angular velocity, fall under gravity, ride
 * a little air drag and flutter, fade out in the last third of their life, and are removed.
 * The frame loop runs only while shards are alive.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SHARD_COUNT = 140; // shards per click
const GRAVITY = 1500; // px/s^2
const DRAG = 1.05; // exponential air drag, per second
const SPEED_MIN = 260; // initial radial speed, px/s
const SPEED_MAX = 940;
const LIFT_MIN = 260; // upward bias, px/s
const LIFT_MAX = 640;
const SPIN_MAX = 9; // max angular velocity, rad/s
const LIFE_MIN = 1.5; // seconds
const LIFE_MAX = 2.5;
const FADE_SHARE = 0.35; // last share of life spent fading
const POP_DURATION = 0.38; // seconds for the pop ring at the click point
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-burst]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const PALETTE = ['#e4572e', '#f3a712', '#2e5eaa', '#17a398', '#c94f7c', '#26200f'];
const SHAPES = ['tri', 'quad', 'ribbon'];

let width = 1;
let height = 1;
let shards = [];
let pops = [];
let rafId = 0;
let last = 0;

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function burst(x, y) {
  for (let i = 0; i < SHARD_COUNT; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = SPEED_MIN + Math.random() * (SPEED_MAX - SPEED_MIN);
    const size = 5 + Math.random() * 11;
    shards.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed * 0.55 - (LIFT_MIN + Math.random() * (LIFT_MAX - LIFT_MIN)),
      size,
      shape: SHAPES[(Math.random() * SHAPES.length) | 0],
      color: PALETTE[(Math.random() * PALETTE.length) | 0],
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() * 2 - 1) * SPIN_MAX,
      flutter: Math.random() * Math.PI * 2,
      life: LIFE_MIN + Math.random() * (LIFE_MAX - LIFE_MIN),
      age: 0,
    });
  }
  if (shards.length > 700) shards.splice(0, shards.length - 700);
  pops.push({ x, y, age: 0 });
  wake();
}

function wake() {
  if (!rafId) {
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }
}

function drawShard(s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.rot);
  ctx.fillStyle = s.color;
  ctx.beginPath();
  const z = s.size;
  if (s.shape === 'tri') {
    ctx.moveTo(z, 0);
    ctx.lineTo(-z * 0.62, z * 0.55);
    ctx.lineTo(-z * 0.4, -z * 0.6);
  } else if (s.shape === 'quad') {
    ctx.rect(-z * 0.5, -z * 0.42, z, z * 0.84);
  } else {
    ctx.rect(-z * 1.3, -z * 0.26, z * 2.6, z * 0.52);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  let alive = false;

  ctx.clearRect(0, 0, width, height);

  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i];
    s.age += dt;
    if (s.age >= s.life) {
      shards.splice(i, 1);
      continue;
    }
    s.vy += GRAVITY * dt;
    const dragF = Math.exp(-DRAG * dt);
    s.vx *= dragF;
    s.vy *= dragF;
    s.x += s.vx * dt + Math.sin(s.age * 7 + s.flutter) * 22 * dt;
    s.y += s.vy * dt;
    s.rot += s.vr * dt;
    const fadeStart = s.life * (1 - FADE_SHARE);
    const alpha = s.age < fadeStart ? 1 : 1 - (s.age - fadeStart) / (s.life * FADE_SHARE);
    ctx.globalAlpha = alpha;
    drawShard(s);
    alive = true;
  }

  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i];
    p.age += dt;
    if (p.age >= POP_DURATION) {
      pops.splice(i, 1);
      continue;
    }
    const t = p.age / POP_DURATION;
    ctx.globalAlpha = 0.65 * (1 - t);
    ctx.strokeStyle = '#a8552e';
    ctx.lineWidth = 7 * (1 - t) + 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 18 + 150 * (1 - (1 - t) ** 2), 0, Math.PI * 2);
    ctx.stroke();
    alive = true;
  }

  ctx.globalAlpha = 1;

  if (alive) {
    rafId = requestAnimationFrame(frame);
  } else {
    rafId = 0;
    ctx.clearRect(0, 0, width, height);
  }
}

stage.addEventListener('pointerdown', (event) => {
  const box = stage.getBoundingClientRect();
  burst(event.clientX - box.left, event.clientY - box.top);
});

window.addEventListener('resize', resize);
resize();
