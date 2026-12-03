/**
 * Orbiting Electron Shell: three tilted atomic orbital rings trail the pointer with
 * distinct spring lag constants while luminous electron nodes and fading arc trails
 * orbit continuously around a glowing nucleus.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SHELLS = [
  { rx: 146, ry: 50, tilt: -0.48, speed: 1.85, stiffness: 165, damping: 14, color: '#4be3ff', rgb: '75, 227, 255' },
  { rx: 158, ry: 54, tilt: 0.56, speed: -1.42, stiffness: 110, damping: 11.5, color: '#b18aff', rgb: '177, 138, 255' },
  { rx: 136, ry: 46, tilt: 1.54, speed: 2.25, stiffness: 76, damping: 9.8, color: '#78ffd6', rgb: '120, 255, 214' },
];
const NODES_PER_SHELL = 2; // glowing electrons orbiting each ring
const TRAIL_ARC = 0.72; // radians of glowing wake behind each electron
const NUCLEUS_RADIUS = 11; // px radius of the central glowing core
const REST_FRAC = { x: 0.71, y: 0.48 }; // resting core position before hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const coreEl = document.querySelector('[data-core]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

function makeGlowSprite(inner, mid, outer, size = 96) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.32, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const sprites = [
  makeGlowSprite('rgba(235, 253, 255, 1)', 'rgba(75, 227, 255, 0.55)', 'rgba(75, 227, 255, 0)'),
  makeGlowSprite('rgba(246, 238, 255, 1)', 'rgba(177, 138, 255, 0.55)', 'rgba(177, 138, 255, 0)'),
  makeGlowSprite('rgba(235, 255, 248, 1)', 'rgba(120, 255, 214, 0.55)', 'rgba(120, 255, 214, 0)'),
];
const coreSprite = makeGlowSprite('rgba(255, 255, 255, 1)', 'rgba(120, 205, 255, 0.45)', 'rgba(75, 140, 255, 0)', 160);

const target = { x: 0, y: 0 };
const nucleus = { x: 0, y: 0, vx: 0, vy: 0 };
const ringState = SHELLS.map((s, idx) => ({
  ...s,
  sprite: sprites[idx % sprites.length],
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  phase: idx * 2.1,
}));

let pointerActive = false;

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointerActive) {
    target.x = width * REST_FRAC.x;
    target.y = height * REST_FRAC.y;
    nucleus.x = target.x;
    nucleus.y = target.y;
    for (const ring of ringState) {
      ring.x = target.x;
      ring.y = target.y;
    }
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  target.x = event.clientX - rect.left;
  target.y = event.clientY - rect.top;
  pointerActive = true;
});

stage.addEventListener('pointerleave', () => {
  pointerActive = false;
  target.x = width * REST_FRAC.x;
  target.y = height * REST_FRAC.y;
});

const FIXED_DT = 1 / 120;
let accumulator = 0;

function stepPhysics(dt) {
  const nax = (target.x - nucleus.x) * 200 - nucleus.vx * 16;
  const nay = (target.y - nucleus.y) * 200 - nucleus.vy * 16;
  nucleus.vx += nax * dt;
  nucleus.vy += nay * dt;
  nucleus.x += nucleus.vx * dt;
  nucleus.y += nucleus.vy * dt;

  for (let i = 0; i < ringState.length; i++) {
    const ring = ringState[i];
    const ax = (target.x - ring.x) * ring.stiffness - ring.vx * ring.damping;
    const ay = (target.y - ring.y) * ring.stiffness - ring.vy * ring.damping;
    ring.vx += ax * dt;
    ring.vy += ay * dt;
    ring.x += ring.vx * dt;
    ring.y += ring.vy * dt;
    ring.phase += ring.speed * dt;
  }
}

function render(nowSec) {
  ctx.clearRect(0, 0, width, height);

  // Subtle concentric coordinate field rings centered on the nucleus.
  ctx.save();
  ctx.strokeStyle = 'rgba(130, 165, 235, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(nucleus.x, nucleus.y, 188, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([3, 7]);
  ctx.beginPath();
  ctx.arc(nucleus.x, nucleus.y, 232, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Draw the three tilted orbital rings and their fading electron wakes.
  for (let i = 0; i < ringState.length; i++) {
    const ring = ringState[i];
    const cosT = Math.cos(ring.tilt);
    const sinT = Math.sin(ring.tilt);

    ctx.save();
    ctx.translate(ring.x, ring.y);
    ctx.rotate(ring.tilt);

    // Base glowing orbital path.
    ctx.strokeStyle = `rgba(${ring.rgb}, 0.16)`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, ring.rx, ring.ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${ring.rgb}, 0.62)`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(0, 0, ring.rx, ring.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Orbiting electron nodes + trailing arc segments.
    const dir = ring.speed >= 0 ? 1 : -1;
    for (let n = 0; n < NODES_PER_SHELL; n++) {
      const angle = ring.phase + (n * Math.PI * 2) / NODES_PER_SHELL;
      const steps = 10;
      for (let s = 0; s < steps; s++) {
        const a0 = angle - dir * (s / steps) * TRAIL_ARC;
        const a1 = angle - dir * ((s + 1) / steps) * TRAIL_ARC;
        const x0 = ring.x + Math.cos(a0) * ring.rx * cosT - Math.sin(a0) * ring.ry * sinT;
        const y0 = ring.y + Math.cos(a0) * ring.rx * sinT + Math.sin(a0) * ring.ry * cosT;
        const x1 = ring.x + Math.cos(a1) * ring.rx * cosT - Math.sin(a1) * ring.ry * sinT;
        const y1 = ring.y + Math.cos(a1) * ring.rx * sinT + Math.sin(a1) * ring.ry * cosT;
        const fade = (1 - s / steps) * 0.85;
        ctx.strokeStyle = `rgba(${ring.rgb}, ${fade.toFixed(3)})`;
        ctx.lineWidth = 2.6 * (1 - s / steps) + 0.6;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }

      const ex = ring.x + Math.cos(angle) * ring.rx * cosT - Math.sin(angle) * ring.ry * sinT;
      const ey = ring.y + Math.cos(angle) * ring.rx * sinT + Math.sin(angle) * ring.ry * cosT;
      const depth = 0.75 + 0.25 * Math.sin(angle);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const halo = 46 * depth;
      ctx.drawImage(ring.sprite, ex - halo * 0.5, ey - halo * 0.5, halo, halo);
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, ey, 4.2 * depth, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Luminous nucleus at the lead spring position.
  const pulse = 1 + 0.08 * Math.sin(nowSec * 4.2);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const cSize = 116 * pulse;
  ctx.drawImage(coreSprite, nucleus.x - cSize * 0.5, nucleus.y - cSize * 0.5, cSize, cSize);
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(nucleus.x, nucleus.y, NUCLEUS_RADIUS * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 224, 255, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(nucleus.x, nucleus.y, NUCLEUS_RADIUS * 1.25, 0, Math.PI * 2);
  ctx.stroke();

  coreEl.textContent = `X ${String(Math.round(nucleus.x)).padStart(4, '0')} · Y ${String(Math.round(nucleus.y)).padStart(4, '0')}`;
}

new ResizeObserver(resize).observe(stage);
resize();
render(0);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.12, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  accumulator += dt;
  let steps = 0;
  while (accumulator >= FIXED_DT && steps < 14) {
    stepPhysics(FIXED_DT);
    accumulator -= FIXED_DT;
    steps++;
  }
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
