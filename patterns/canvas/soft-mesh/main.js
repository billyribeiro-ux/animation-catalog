/**
 * Soft elastic mesh deforming under the pointer.
 *
 * A 2D lattice of mass points linked by structural horizontal/vertical springs and home-anchor
 * restoring springs deforms organically under pointer shear and radial pressure. While hovered,
 * a slow breathing pulse keeps elastic tension waves propagating smoothly across the fabric.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 23; // columns in the elastic lattice
const ROWS = 17; // rows in the elastic lattice
const STIFFNESS = 155; // structural spring constant between neighbors
const ANCHOR_PULL = 48; // restoring spring pulling each node back to rest
const DAMPING = 0.91; // per-frame velocity decay (scaled for 60Hz substeps)
const POINTER_RADIUS = 230; // influence radius around the pointer in px
const POINTER_FORCE = 4200; // radial push / shear impulse under the pointer
const SUBSTEP = 1 / 60; // fixed wall-clock integration step
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const strainEl = document.querySelector('[data-strain]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let spacingX = 40;
let spacingY = 40;

const count = COLS * ROWS;
const restX = new Float32Array(count);
const restY = new Float32Array(count);
const posX = new Float32Array(count);
const posY = new Float32Array(count);
const velX = new Float32Array(count);
const velY = new Float32Array(count);
const forceX = new Float32Array(count);
const forceY = new Float32Array(count);
const disp = new Float32Array(count);

const pointer = {
  x: 0,
  y: 0,
  px: 0,
  py: 0,
  vx: 0,
  vy: 0,
  active: false,
  hoverTime: 0,
};

let simTime = 0;
let accumulator = 0;
let lastFrameMs = 0;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const meshW = width * 0.88;
  const meshH = height * 0.78;
  const ox = (width - meshW) * 0.5;
  const oy = (height - meshH) * 0.5 + height * 0.02;
  spacingX = meshW / (COLS - 1);
  spacingY = meshH / (ROWS - 1);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const rx = ox + c * spacingX;
      const ry = oy + r * spacingY;
      restX[i] = rx;
      restY[i] = ry;
      posX[i] = rx;
      posY[i] = ry;
      velX[i] = 0;
      velY[i] = 0;
    }
  }
}

function applySpring(i, j, restLen) {
  const dx = posX[j] - posX[i];
  const dy = posY[j] - posY[i];
  const dist = Math.hypot(dx, dy) || 0.001;
  const f = (dist - restLen) * STIFFNESS;
  const fx = (dx / dist) * f;
  const fy = (dy / dist) * f;
  forceX[i] += fx;
  forceY[i] += fy;
  forceX[j] -= fx;
  forceY[j] -= fy;
}

function stepPhysics(dt) {
  simTime += dt;
  forceX.fill(0);
  forceY.fill(0);

  // Structural horizontal and vertical springs.
  for (let r = 0; r < ROWS; r++) {
    const rowOff = r * COLS;
    for (let c = 0; c < COLS; c++) {
      const i = rowOff + c;
      if (c + 1 < COLS) applySpring(i, i + 1, spacingX);
      if (r + 1 < ROWS) applySpring(i, i + COLS, spacingY);
    }
  }

  // Hover pressure point gently orbits and breathes while resting so tension waves stay alive.
  let focusX = pointer.x;
  let focusY = pointer.y;
  let pressure = 0;
  if (pointer.active) {
    pointer.hoverTime += dt;
    const orbit = Math.min(1, pointer.hoverTime * 1.4) * 58;
    focusX = pointer.x + Math.cos(pointer.hoverTime * 3.1) * orbit;
    focusY = pointer.y + Math.sin(pointer.hoverTime * 2.4) * orbit * 0.72;
    pressure = POINTER_FORCE * (0.85 + 0.55 * Math.sin(pointer.hoverTime * 4.4));
  }

  const damp = Math.pow(DAMPING, dt * 60);
  for (let r = 0; r < ROWS; r++) {
    const borderRow = r === 0 || r === ROWS - 1;
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const border = borderRow || c === 0 || c === COLS - 1;

      // Anchor restoring spring (borders anchored much stiffer to frame the membrane).
      const kAnchor = border ? ANCHOR_PULL * 6 : ANCHOR_PULL;
      forceX[i] += (restX[i] - posX[i]) * kAnchor;
      forceY[i] += (restY[i] - posY[i]) * kAnchor;

      // Subtle resting breath across the surface.
      if (!border) {
        forceY[i] += Math.sin(simTime * 1.6 + c * 0.35 + r * 0.25) * 42;
      }

      if (pointer.active && !border) {
        const dx = posX[i] - focusX;
        const dy = posY[i] - focusY;
        const dist = Math.hypot(dx, dy);
        if (dist < POINTER_RADIUS && dist > 1) {
          const w = 1 - dist / POINTER_RADIUS;
          const falloff = w * w * (3 - 2 * w);
          // Outward radial indentation + drag shear from pointer velocity.
          forceX[i] += (dx / dist) * pressure * falloff + pointer.vx * 18 * falloff;
          forceY[i] += (dy / dist) * pressure * falloff + pointer.vy * 18 * falloff;
        }
      }

      velX[i] = (velX[i] + forceX[i] * dt) * damp;
      velY[i] = (velY[i] + forceY[i] * dt) * damp;
      posX[i] += velX[i] * dt;
      posY[i] += velY[i] * dt;
      disp[i] = Math.hypot(posX[i] - restX[i], posY[i] - restY[i]);
    }
  }

  pointer.vx *= 0.82;
  pointer.vy *= 0.82;
}

function render() {
  ctx.clearRect(0, 0, width, height);

  // Shaded quads illuminated by local displacement magnitude.
  let peak = 0;
  for (let i = 0; i < count; i++) {
    if (disp[i] > peak) peak = disp[i];
  }

  for (let r = 0; r < ROWS - 1; r++) {
    const rowOff = r * COLS;
    for (let c = 0; c < COLS - 1; c++) {
      const a = rowOff + c;
      const b = a + 1;
      const d = a + COLS;
      const e = d + 1;
      const avg = (disp[a] + disp[b] + disp[d] + disp[e]) * 0.25;
      const t = Math.min(1, avg / 52);
      if (t < 0.03) continue;

      const red = Math.round(76 + 179 * t);
      const green = Math.round(138 - 30 * t);
      const blue = Math.round(255 - 183 * t);
      ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${(0.06 + t * 0.44).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(posX[a], posY[a]);
      ctx.lineTo(posX[b], posY[b]);
      ctx.lineTo(posX[e], posY[e]);
      ctx.lineTo(posX[d], posY[d]);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Horizontal & vertical mesh wires colored by local stretch.
  ctx.lineWidth = 1.15;
  for (let r = 0; r < ROWS; r++) {
    const rowOff = r * COLS;
    for (let c = 0; c < COLS - 1; c++) {
      const i = rowOff + c;
      const j = i + 1;
      const stretch = Math.min(1, Math.max(disp[i], disp[j]) / 46);
      ctx.strokeStyle =
        stretch > 0.12
          ? `rgba(${Math.round(92 + 163 * stretch)}, ${Math.round(145 - 35 * stretch)}, ${Math.round(255 - 180 * stretch)}, ${(0.28 + stretch * 0.7).toFixed(2)})`
          : 'rgba(130, 152, 198, 0.22)';
      ctx.beginPath();
      ctx.moveTo(posX[i], posY[i]);
      ctx.lineTo(posX[j], posY[j]);
      ctx.stroke();
    }
  }

  for (let r = 0; r < ROWS - 1; r++) {
    const rowOff = r * COLS;
    for (let c = 0; c < COLS; c++) {
      const i = rowOff + c;
      const j = i + COLS;
      const stretch = Math.min(1, Math.max(disp[i], disp[j]) / 46);
      ctx.strokeStyle =
        stretch > 0.12
          ? `rgba(${Math.round(92 + 163 * stretch)}, ${Math.round(145 - 35 * stretch)}, ${Math.round(255 - 180 * stretch)}, ${(0.28 + stretch * 0.7).toFixed(2)})`
          : 'rgba(130, 152, 198, 0.22)';
      ctx.beginPath();
      ctx.moveTo(posX[i], posY[i]);
      ctx.lineTo(posX[j], posY[j]);
      ctx.stroke();
    }
  }

  // Crisp lattice intersection dots.
  for (let i = 0; i < count; i++) {
    const t = Math.min(1, disp[i] / 46);
    const rad = 1.6 + t * 2.2;
    ctx.fillStyle = t > 0.2 ? '#ff8b66' : 'rgba(196, 212, 245, 0.55)';
    ctx.beginPath();
    ctx.arc(posX[i], posY[i], rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle force field ring around pointer while hovered.
  if (pointer.active) {
    const pulse = 0.85 + 0.15 * Math.sin(pointer.hoverTime * 4.4);
    ctx.strokeStyle = 'rgba(255, 110, 72, 0.5)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 26 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(107, 140, 255, 0.24)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, POINTER_RADIUS * 0.55 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  strainEl.textContent = (peak / 40).toFixed(2);
}

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const nx = e.clientX - rect.left;
  const ny = e.clientY - rect.top;
  if (!pointer.active) {
    pointer.px = nx;
    pointer.py = ny;
    pointer.hoverTime = 0;
  }
  pointer.vx = Math.max(-90, Math.min(90, nx - pointer.px));
  pointer.vy = Math.max(-90, Math.min(90, ny - pointer.py));
  pointer.px = nx;
  pointer.py = ny;
  pointer.x = nx;
  pointer.y = ny;
  pointer.active = true;
});

canvas.addEventListener('pointerleave', () => {
  pointer.active = false;
  pointer.hoverTime = 0;
});

new ResizeObserver(layout).observe(hero);
layout();
render();

function frame(nowMs) {
  if (!lastFrameMs) lastFrameMs = nowMs;
  const dt = Math.min(0.3, Math.max(0, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;

  accumulator += dt;
  let steps = 0;
  while (accumulator >= SUBSTEP && steps < 20) {
    stepPhysics(SUBSTEP);
    accumulator -= SUBSTEP;
    steps++;
  }
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
