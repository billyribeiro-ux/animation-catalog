/**
 * Chromatic RGB ghost cursors. Three ring-and-dot ghosts chase the pointer through springs of
 * three different stiffnesses, so they separate into red, green and blue while it travels and
 * fuse into white where it rests. Each ghost is stamped additively onto a canvas that fades
 * toward the page colour, which leaves a comet trail behind every ghost and does the colour
 * mixing: overlap turns red + green + blue into white. The native cursor stays visible.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GHOSTS = [
  { color: [255, 68, 68], stiffness: 420, damping: 26 }, // tight follower, almost no lag
  { color: [61, 223, 100], stiffness: 120, damping: 13.5 }, // mid ghost, a touch of overshoot
  { color: [77, 107, 255], stiffness: 18, damping: 7 }, // lazy ghost, long visible tail
];
const RING_R = 22; // ghost ring radius, px
const DOT_R = 7; // ghost core radius, px
const FADE = 0.17; // share of the previous frame kept off each step; lower = longer trails
const IDLE_DELAY = 1.4; // seconds of pointer rest before the slow orbit resumes
const ORBIT_X = 0.2; // idle orbit width as a share of the viewport
const ORBIT_Y = 0.15; // idle orbit height as a share of the viewport
const MAX_DT = 1 / 30; // longest physics step, seconds
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const ctx = stage.getContext('2d');
const hud = document.querySelector('[data-hud]');
const ghosts = GHOSTS.map(({ color, stiffness, damping }) => ({
  color,
  k: stiffness,
  c: damping,
  x: window.innerWidth * 0.5,
  y: window.innerHeight * 0.42,
  vx: 0,
  vy: 0,
}));

// Spread the ghosts in the first paint so the page opens on three colours, not a white dot.
ghosts[0].x -= 120;
ghosts[1].y += 90;
ghosts[2].x += 150;

let width = 0;
let height = 0;
let px = window.innerWidth * 0.5;
let py = window.innerHeight * 0.42;
let lastMove = -10;
let hudTick = 0;

function layout() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  stage.width = width;
  stage.height = height;
}

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
  lastMove = performance.now() / 1000;
});

function integrate(ghost, tx, ty, h) {
  ghost.vx += ((tx - ghost.x) * ghost.k - ghost.vx * ghost.c) * h;
  ghost.vy += ((ty - ghost.y) * ghost.k - ghost.vy * ghost.c) * h;
  ghost.x += ghost.vx * h;
  ghost.y += ghost.vy * h;
}

function stamp(ghost) {
  const [r, g, b] = ghost.color;
  ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.85)`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ghost.x, ghost.y, RING_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.95)`;
  ctx.beginPath();
  ctx.arc(ghost.x, ghost.y, DOT_R, 0, Math.PI * 2);
  ctx.fill();
}

let previous = performance.now();
function frame(now) {
  const t = now / 1000;
  const dt = Math.min((now - previous) / 1000, MAX_DT);
  previous = now;

  // The attractor is the pointer, or a slow Lissajous orbit once the pointer has been resting,
  // so the ghosts keep breathing even on a still page.
  let tx = px;
  let ty = py;
  if (t - lastMove > IDLE_DELAY) {
    tx = width * (0.5 + Math.cos(t * 0.31) * ORBIT_X);
    ty = height * (0.42 + Math.sin(t * 0.43) * ORBIT_Y);
  }

  // Sub-stepped springs, then one additive stamp per ghost per frame.
  const steps = Math.max(1, Math.min(6, Math.ceil(dt / (1 / 90))));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < ghosts.length; i++) integrate(ghosts[i], tx, ty, h);
  }

  // Fade the previous frame toward the page colour, then add this frame's ghosts on top:
  // the residue is the comet trail and the additive blend fuses the colours.
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(7, 8, 12, ${FADE})`;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < ghosts.length; i++) stamp(ghosts[i]);
  ctx.globalCompositeOperation = 'source-over';

  if (++hudTick % 8 === 0) {
    const lag = (ghost) => String(Math.min(999, Math.round(Math.hypot(ghost.x - tx, ghost.y - ty)))).padStart(3, '0');
    hud.innerHTML = `<b>R</b> ${lag(ghosts[0])} · <b>G</b> ${lag(ghosts[1])} · <b>B</b> ${lag(ghosts[2])}`;
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
