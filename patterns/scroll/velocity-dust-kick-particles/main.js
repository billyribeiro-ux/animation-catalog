/**
 * Dust kick. A fixed canvas watches the scroll velocity: the faster the page travels,
 * the harder dust is kicked up from the bottom edge of the viewport. Grains rise, tumble
 * sideways and fade out; single sharp jumps (a flick, or a programmatic snap) raise one
 * burst, and continuous scrolling keeps a steady haze alive.
 */

// --- Tunables ---------------------------------------------------------------------------------
const VREF = 2800; // px/s of scroll speed that counts as a full gust
const RATE = 240; // grains raised per second at a full gust
const TAU = 0.75; // seconds the gust speed takes to decay after the scroll stops
const ATTACK = 0.9; // 0–1, how fast the gust speed jumps onto a fresh spike
const BURST = 0.028; // grains raised per px of a single jump of the page
const BURST_MAX = 55; // cap on grains one single jump may raise
const LIFT = [90, 430]; // px/s rise-speed range at a full gust
const GRAVITY = 55; // px/s² pulling grains back down
const MAX_GRAINS = 520; // pool ceiling
const HAZE = 0.2; // strength of the dust haze that rides just above the sill
const GRAIN_COLORS = ['#6d5335', '#7d5f3c', '#8a6a44', '#5c4630'];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-dust]');
const ctx = canvas.getContext('2d');
const bar = document.querySelector('[data-bar]');
const kickOut = document.querySelector('[data-kick]');

let width = 1;
let height = 1;
let haze = null;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Built once per resize: the warm cloud the grains ride on, hugging the sill.
  haze = ctx.createLinearGradient(0, height * 0.72, 0, height);
  haze.addColorStop(0, 'rgba(139, 106, 68, 0)');
  haze.addColorStop(1, 'rgba(139, 106, 68, 0.5)');
}
resize();
window.addEventListener('resize', resize);

const grains = [];
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function spawn(count, kick) {
  for (let i = 0; i < count; i++) {
    if (grains.length >= MAX_GRAINS) return;
    grains.push({
      x: random() * width,
      y: height + random() * 10,
      vx: (random() - 0.5) * 110,
      vy: -(LIFT[0] + random() * (LIFT[1] - LIFT[0])) * (0.45 + 0.55 * kick),
      r: 1.1 + random() * random() * 4.2,
      life: 1.3 + random() * 1.5,
      age: 0,
      color: GRAIN_COLORS[(random() * GRAIN_COLORS.length) | 0],
    });
  }
}

let lastY = window.scrollY;
let lastT = performance.now();
let gust = 0; // smoothed gust speed in px/s
let emitAcc = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
  const jump = window.scrollY - lastY;
  lastY = window.scrollY;
  lastT = now;
  const spike = Math.min(VREF, Math.abs(jump) / dt);
  gust = spike > gust ? gust + (spike - gust) * ATTACK : gust * Math.exp(-dt / TAU);
  const kick = gust / VREF;

  if (Math.abs(jump) > 1.5) {
    spawn(Math.min(BURST_MAX, Math.ceil(Math.abs(jump) * BURST)), kick);
  }
  emitAcc += kick * RATE * dt;
  while (emitAcc >= 1) {
    spawn(1, kick);
    emitAcc -= 1;
  }

  ctx.clearRect(0, 0, width, height);
  if (kick > 0.03 && haze) {
    ctx.globalAlpha = Math.min(1, kick * 1.6) * HAZE;
    ctx.fillStyle = haze;
    ctx.fillRect(0, height * 0.72, width, height * 0.28);
  }
  for (let i = grains.length - 1; i >= 0; i--) {
    const g = grains[i];
    g.age += dt;
    if (g.age >= g.life || g.x < -40 || g.x > width + 40) {
      grains[i] = grains[grains.length - 1];
      grains.pop();
      continue;
    }
    g.vy += GRAVITY * dt;
    g.vx += (random() - 0.5) * 70 * dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    const k = g.age / g.life;
    ctx.globalAlpha = Math.sin(Math.min(1, k) * Math.PI) * 0.66;
    ctx.fillStyle = g.color;
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.r * (1 - 0.3 * k), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  bar.style.transform = `scaleX(${kick.toFixed(3)})`;
  kickOut.textContent = String(Math.round(gust));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
