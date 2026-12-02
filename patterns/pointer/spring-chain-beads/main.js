/**
 * Spring Chain Beads.
 *
 * Twelve glowing beads couple together via damped spring links with graduated rest lengths
 * and trailing size taper. Sub-stepped integration keeps the chain smooth and stable across
 * any frame rate while preserving the graceful swept curve of the pointer's trail.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BEAD_COUNT = 12; // number of luminous beads in the chain
const HEAD_RADIUS = 20; // radius of the leading bead in px
const TAIL_RADIUS = 5; // radius of the trailing tip bead in px
const LINK_SPACING = 24; // rest spacing between leading beads (tapers gently along tail)
const SPRING_STIFFNESS = 200; // spring stiffness constant
const DAMPING = 29; // near-critical velocity damping for cohesive trail follow
const MAX_STRETCH = 1.65; // soft maximum link stretch ratio preventing wild whip
const SUB_DT = 1 / 120; // fixed physics substep in seconds
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const headEl = document.querySelector('[data-head]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Pre-render 12 graduated glow sprites (cyan-white head -> indigo -> rose-violet tail)
const SPRITE_SIZE = 96;
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function beadColor(t) {
  // 0.0: ice cyan (126, 232, 255) -> 0.55: periwinkle (129, 140, 248) -> 1.0: rose (244, 114, 182)
  if (t < 0.55) {
    const u = t / 0.55;
    return [Math.round(lerp(126, 129, u)), Math.round(lerp(232, 140, u)), Math.round(lerp(255, 248, u))];
  }
  const u = (t - 0.55) / 0.45;
  return [Math.round(lerp(129, 244, u)), Math.round(lerp(140, 114, u)), Math.round(lerp(248, 182, u))];
}

const sprites = Array.from({ length: BEAD_COUNT }, (_, i) => {
  const t = i / (BEAD_COUNT - 1);
  const [r, g, b] = beadColor(t);
  const off = document.createElement('canvas');
  off.width = SPRITE_SIZE;
  off.height = SPRITE_SIZE;
  const octx = off.getContext('2d');
  const half = SPRITE_SIZE / 2;
  const grad = octx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.22, `rgba(${r}, ${g}, ${b}, 0.92)`);
  grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.32)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  octx.fillStyle = grad;
  octx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return off;
});

const beads = Array.from({ length: BEAD_COUNT }, (_, i) => {
  const t = i / (BEAD_COUNT - 1);
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: lerp(HEAD_RADIUS, TAIL_RADIUS, Math.pow(t, 0.85)),
    spacing: lerp(LINK_SPACING, LINK_SPACING * 0.5, t),
    sprite: sprites[i],
    color: beadColor(t),
  };
});

const pointer = { x: 0, y: 0, active: false };
let initialized = false;

function placeRestCurve() {
  const startX = width * 0.72;
  const startY = height * 0.34;
  pointer.x = startX;
  pointer.y = startY;
  let cx = startX;
  let cy = startY;
  for (let i = 0; i < BEAD_COUNT; i++) {
    const angle = 0.55 + Math.sin(i * 0.42) * 0.42;
    if (i > 0) {
      cx += Math.cos(angle) * beads[i].spacing * 1.15;
      cy += Math.sin(angle) * beads[i].spacing * 1.15;
    }
    beads[i].x = cx;
    beads[i].y = cy;
    beads[i].vx = 0;
    beads[i].vy = 0;
  }
  initialized = true;
}

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!initialized) placeRestCurve();
}

function updatePointer(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  pointer.x = clientX - rect.left;
  pointer.y = clientY - rect.top;
  pointer.active = true;
}

stage.addEventListener('pointermove', (e) => updatePointer(e.clientX, e.clientY));
stage.addEventListener('pointerenter', (e) => updatePointer(e.clientX, e.clientY));

function stepPhysics(dt) {
  const steps = Math.min(12, Math.max(1, Math.ceil(dt / SUB_DT)));
  const h = dt / steps;

  for (let s = 0; s < steps; s++) {
    // Head bead tracks pointer with damped spring
    const head = beads[0];
    const ax0 = (pointer.x - head.x) * (SPRING_STIFFNESS * 1.35) - head.vx * DAMPING;
    const ay0 = (pointer.y - head.y) * (SPRING_STIFFNESS * 1.35) - head.vy * DAMPING;
    head.vx += ax0 * h;
    head.vy += ay0 * h;
    head.x += head.vx * h;
    head.y += head.vy * h;

    // Each trailing bead connects to its predecessor at a soft rest spacing
    for (let i = 1; i < BEAD_COUNT; i++) {
      const prev = beads[i - 1];
      const curr = beads[i];
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const ux = dx / dist;
      const uy = dy / dist;
      const goalX = prev.x + ux * curr.spacing;
      const goalY = prev.y + uy * curr.spacing;

      const k = SPRING_STIFFNESS * (1.1 - i * 0.025);
      const ax = (goalX - curr.x) * k - curr.vx * DAMPING;
      const ay = (goalY - curr.y) * k - curr.vy * DAMPING;
      curr.vx += ax * h;
      curr.vy += ay * h;
      curr.x += curr.vx * h;
      curr.y += curr.vy * h;

      // Soft tether clamp keeps all 12 beads in a cohesive sweeping spine
      const ndx = curr.x - prev.x;
      const ndy = curr.y - prev.y;
      const ndist = Math.hypot(ndx, ndy);
      const maxLen = curr.spacing * MAX_STRETCH;
      if (ndist > maxLen) {
        const pull = (ndist - maxLen) / ndist;
        curr.x -= ndx * pull;
        curr.y -= ndy * pull;
        curr.vx *= 0.88;
        curr.vy *= 0.88;
      }
    }
  }
}

function render(dt) {
  stepPhysics(dt);

  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, width, height);

  // Luminous connecting filament along chain spine
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(beads[0].x, beads[0].y);
  for (let i = 1; i < BEAD_COUNT - 1; i++) {
    const mx = (beads[i].x + beads[i + 1].x) * 0.5;
    const my = (beads[i].y + beads[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(beads[i].x, beads[i].y, mx, my);
  }
  ctx.lineTo(beads[BEAD_COUNT - 1].x, beads[BEAD_COUNT - 1].y);
  ctx.strokeStyle = 'rgba(138, 200, 255, 0.34)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Draw glowing halos tail-to-head
  ctx.globalCompositeOperation = 'lighter';
  for (let i = BEAD_COUNT - 1; i >= 0; i--) {
    const b = beads[i];
    const glowR = b.radius * 2.55;
    ctx.globalAlpha = 0.92;
    ctx.drawImage(b.sprite, b.x - glowR, b.y - glowR, glowR * 2, glowR * 2);
  }

  // Crisp luminous cores + ring on head bead
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  for (let i = BEAD_COUNT - 1; i >= 0; i--) {
    const b = beads[i];
    const [r, g, bl] = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? '#ffffff' : `rgba(${r}, ${g}, ${bl}, 0.96)`;
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(beads[0].x, beads[0].y, beads[0].radius * 1.18, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(126, 232, 255, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  headEl.textContent = `${String(Math.round(beads[0].x)).padStart(4, '0')} · ${String(Math.round(beads[0].y)).padStart(3, '0')}`;
}

new ResizeObserver(() => {
  layout();
  render(0.016);
}).observe(stage);

layout();
render(0.016);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
