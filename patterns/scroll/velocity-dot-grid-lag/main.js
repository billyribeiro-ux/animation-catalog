/**
 * Velocity dot-grid lag. A dot matrix is the page's background layer; its target offset
 * follows the scroll through a reducer (a fraction of scrollY), and every dot chases that
 * target with its own spring. Stiffness rises from the bottom rows to the top (and
 * slightly left to right), so the matrix trails the scroll as a travelling wave,
 * overshoots and recovers elastically once the page settles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 30; // px between dot centres
const FOLLOW = 0.35; // the layer's target offset as a fraction of scrollY
const K_MIN = 34; // stiffness of the loosest (bottom-right) dots, 1/s^2
const K_MAX = 170; // stiffness of the tightest (top-left) dots
const DAMP_RATIO = 0.34; // damping ratio below 1, so recovery overshoots
const DOT_R = 2.3; // resting dot radius in px
const V_MAX = 3200; // px/s of scroll speed that reads as full energy
const ATTACK = 0.05; // seconds to pick up a scroll burst
const RELEASE = 0.9; // seconds for the burst reading to decay
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const valueEl = document.querySelector('[data-value]');
const stateEl = document.querySelector('[data-state]');

// One soft sprite blitted per dot is far cheaper for a software rasteriser than arcs.
const SPRITE = 32;
const sprite = document.createElement('canvas');
sprite.width = SPRITE;
sprite.height = SPRITE;
const spriteCtx = sprite.getContext('2d');
const glow = spriteCtx.createRadialGradient(SPRITE / 2, SPRITE / 2, 0, SPRITE / 2, SPRITE / 2, SPRITE / 2);
glow.addColorStop(0, 'rgba(28, 24, 18, 1)');
glow.addColorStop(0.5, 'rgba(28, 24, 18, 0.8)');
glow.addColorStop(1, 'rgba(28, 24, 18, 0)');
spriteCtx.fillStyle = glow;
spriteCtx.fillRect(0, 0, SPRITE, SPRITE);

let width = 1;
let height = 1;
let dots = [];

function build() {
  dots = [];
  const cols = Math.ceil(width / SPACING) + 2;
  const rows = Math.ceil(height / SPACING) + 2;
  const offX = (width - (cols - 1) * SPACING) / 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const mix = (r / (rows - 1)) * 0.65 + (c / (cols - 1)) * 0.35;
      const k = K_MIN + (K_MAX - K_MIN) * mix;
      dots.push({
        x: offX + c * SPACING,
        y0: r * SPACING - SPACING,
        y: 0,
        v: 0,
        k,
        d: 2 * DAMP_RATIO * Math.sqrt(k),
      });
    }
  }
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  build();
  draw();
}

const wrap = (value, period) => ((value % period) + period) % period;

let velocity = 0;
let lastY = window.scrollY;
let lastNow = performance.now();
let lastEnergy = 0;
let lastTarget = 0;
let shownValue = null;
let shownState = '';

function draw() {
  const period = height + SPACING * 2;
  ctx.clearRect(0, 0, width, height);
  let energy = 0;
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    const speed = Math.abs(dot.v);
    if (speed > energy) energy = speed;
    const y = wrap(dot.y0 + dot.y, period) - SPACING;
    const r = DOT_R * (0.85 + Math.min(1.8, speed / 800));
    ctx.globalAlpha = 0.35 + Math.min(0.5, speed / 1200);
    ctx.drawImage(sprite, dot.x - r, y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
  lastEnergy = energy;
}

function frame(now) {
  const dt = Math.min(0.12, Math.max(0.002, (now - lastNow) / 1000));
  lastNow = now;
  const y = window.scrollY;
  const inst = (y - lastY) / dt;
  lastY = y;
  const tau = Math.abs(inst) > Math.abs(velocity) ? ATTACK : RELEASE;
  velocity += (inst - velocity) * (1 - Math.exp(-dt / tau));

  const target = -y * FOLLOW;
  const steps = Math.max(1, Math.min(14, Math.ceil(dt / 0.024)));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < dots.length; i++) {
      const dot = dots[i];
      const a = (target - dot.y) * dot.k - dot.v * dot.d;
      dot.v += a * h;
      dot.y += dot.v * h;
    }
  }
  if (lastEnergy > 3 || Math.abs(target - lastTarget) > 0.4 || Math.abs(velocity) > 5) draw();
  lastTarget = target;

  const rounded = Math.round(target);
  if (rounded !== shownValue) {
    valueEl.textContent = `${rounded >= 0 ? '+' : '-'}${String(Math.abs(rounded)).padStart(4, '0')}`;
    shownValue = rounded;
  }
  const state = lastEnergy > 60 ? 'recovering' : Math.abs(velocity) > 40 ? 'trailing' : 'settled';
  if (state !== shownState) {
    stateEl.textContent = state;
    shownState = state;
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
