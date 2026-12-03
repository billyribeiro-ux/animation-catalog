/**
 * Prism beam flashlight: a soft triangular light cone with subtle chromatic dispersion
 * emanates from the pointer, illuminating pre-rendered geometric contours on a dark surface.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CONE_LENGTH = 560; // reach of the triangular light beam in pixels
const CONE_HALF_ANGLE = 0.4; // half-spread of the prism cone in radians (~23 deg each side)
const DISPERSION = 0.055; // angular chromatic split for amber and cyan prism edges
const AIM_SMOOTH = 6.5; // smoothing speed for cone aim direction
const BASE_CONTOUR_ALPHA = 0.13; // ambient visibility of geometric contours outside the beam
const SWAY_AMPLITUDE = 0.045; // subtle breathing sweep when the pointer pauses
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const angleEl = document.querySelector('[data-angle]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const contourCanvas = document.createElement('canvas');
const contourCtx = contourCanvas.getContext('2d');
const litCanvas = document.createElement('canvas');
const litCtx = litCanvas.getContext('2d');

let width = 1;
let height = 1;

const pointer = {
  x: 0,
  y: 0,
  lastX: 0,
  lastY: 0,
  active: false,
  energy: 0,
  angle: 0.45,
  targetAngle: 0.45,
};

function drawContours(targetCtx, strokePrimary, strokeSecondary, dotFill) {
  targetCtx.clearRect(0, 0, width, height);
  targetCtx.save();

  // Isometric diamond lattice
  const step = 76;
  targetCtx.strokeStyle = strokeSecondary;
  targetCtx.lineWidth = 1;
  targetCtx.beginPath();
  for (let x = -height; x < width + height; x += step) {
    targetCtx.moveTo(x, 0);
    targetCtx.lineTo(x + height * 0.72, height);
    targetCtx.moveTo(x + height * 0.72, 0);
    targetCtx.lineTo(x, height);
  }
  targetCtx.stroke();

  // Concentric architectural survey rings at three focal centers
  const centers = [
    [width * 0.52, height * 0.48, 7, 54],
    [width * 0.24, height * 0.66, 5, 44],
    [width * 0.78, height * 0.3, 4, 46],
  ];
  targetCtx.strokeStyle = strokePrimary;
  targetCtx.lineWidth = 1.15;
  for (const [cx, cy, rings, gap] of centers) {
    for (let i = 1; i <= rings; i++) {
      const r = i * gap;
      targetCtx.beginPath();
      targetCtx.arc(cx, cy, r, 0, Math.PI * 2);
      targetCtx.stroke();
    }
    // Crosshair ticks at each survey center
    targetCtx.beginPath();
    targetCtx.moveTo(cx - 18, cy);
    targetCtx.lineTo(cx + 18, cy);
    targetCtx.moveTo(cx, cy - 18);
    targetCtx.lineTo(cx, cy + 18);
    targetCtx.stroke();
  }

  // Geometric prism polygons and faceted chords
  const polyCenters = [
    [width * 0.38, height * 0.36, 92, 6, 0.2],
    [width * 0.65, height * 0.6, 118, 8, 0.4],
    [width * 0.22, height * 0.28, 68, 3, -0.35],
    [width * 0.82, height * 0.74, 82, 5, 0.15],
  ];
  targetCtx.strokeStyle = strokePrimary;
  targetCtx.lineWidth = 1.25;
  for (const [px, py, rad, sides, rot] of polyCenters) {
    targetCtx.beginPath();
    for (let s = 0; s <= sides; s++) {
      const a = rot + (s / sides) * Math.PI * 2;
      const vx = px + Math.cos(a) * rad;
      const vy = py + Math.sin(a) * rad;
      if (s === 0) targetCtx.moveTo(vx, vy);
      else targetCtx.lineTo(vx, vy);
    }
    targetCtx.stroke();
    for (let s = 0; s < sides; s++) {
      const a = rot + (s / sides) * Math.PI * 2;
      targetCtx.beginPath();
      targetCtx.moveTo(px, py);
      targetCtx.lineTo(px + Math.cos(a) * rad, py + Math.sin(a) * rad);
      targetCtx.strokeStyle = strokeSecondary;
      targetCtx.stroke();
    }
    targetCtx.strokeStyle = strokePrimary;
  }

  // Precision vertex markers
  targetCtx.fillStyle = dotFill;
  for (let gx = step; gx < width; gx += step * 2) {
    for (let gy = step; gy < height; gy += step * 2) {
      targetCtx.beginPath();
      targetCtx.arc(gx, gy, 2.2, 0, Math.PI * 2);
      targetCtx.fill();
    }
  }
  targetCtx.restore();
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  for (const c of [canvas, contourCanvas, litCanvas]) {
    c.width = Math.round(width * DPR);
    c.height = Math.round(height * DPR);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  contourCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  litCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

  drawContours(
    contourCtx,
    'rgba(140, 165, 205, 0.85)',
    'rgba(105, 128, 165, 0.45)',
    'rgba(165, 190, 230, 0.8)'
  );
  drawContours(
    litCtx,
    'rgba(195, 240, 255, 0.95)',
    'rgba(135, 195, 255, 0.55)',
    'rgba(255, 224, 178, 0.95)'
  );
}

function conePath(targetCtx, ox, oy, angle, halfSpread, length) {
  const a1 = angle - halfSpread;
  const a2 = angle + halfSpread;
  targetCtx.beginPath();
  targetCtx.moveTo(ox, oy);
  targetCtx.lineTo(ox + Math.cos(a1) * length, oy + Math.sin(a1) * length);
  targetCtx.arc(ox, oy, length, a1, a2);
  targetCtx.closePath();
}

function drawBeamCone(ox, oy, angle, halfSpread, length, innerColor, midColor) {
  const grad = ctx.createRadialGradient(ox, oy, 2, ox, oy, length);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.38, midColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  conePath(ctx, ox, oy, angle, halfSpread, length);
  ctx.fillStyle = grad;
  ctx.fill();
}

function render(nowSec) {
  ctx.clearRect(0, 0, width, height);

  // Matte obsidian backdrop with subtle ambient center falloff
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.5, 40, width * 0.5, height * 0.5, Math.max(width, height) * 0.72);
  bg.addColorStop(0, '#0d111a');
  bg.addColorStop(1, '#07080d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Resting faint contours across entire dark surface
  ctx.save();
  ctx.globalAlpha = BASE_CONTOUR_ALPHA;
  ctx.drawImage(contourCanvas, 0, 0, width, height);
  ctx.restore();

  if (pointer.energy > 0.005) {
    const ox = pointer.x;
    const oy = pointer.y;
    const sway = Math.sin(nowSec * 1.4) * SWAY_AMPLITUDE;
    const angle = pointer.angle + sway;
    const e = pointer.energy;

    // Soft layered prismatic cone glow (screen compositing)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    // Outer soft halo cone
    drawBeamCone(
      ox,
      oy,
      angle,
      CONE_HALF_ANGLE * 1.25,
      CONE_LENGTH * 1.08,
      `rgba(140, 210, 255, ${0.14 * e})`,
      `rgba(85, 145, 225, ${0.06 * e})`
    );
    // Warm amber dispersed edge
    drawBeamCone(
      ox,
      oy,
      angle - DISPERSION,
      CONE_HALF_ANGLE * 0.92,
      CONE_LENGTH * 0.98,
      `rgba(255, 188, 122, ${0.22 * e})`,
      `rgba(255, 138, 86, ${0.07 * e})`
    );
    // Cool cyan/violet dispersed opposite edge
    drawBeamCone(
      ox,
      oy,
      angle + DISPERSION,
      CONE_HALF_ANGLE * 0.92,
      CONE_LENGTH * 0.98,
      `rgba(105, 232, 255, ${0.24 * e})`,
      `rgba(122, 132, 255, ${0.08 * e})`
    );
    // Bright neutral prism core
    drawBeamCone(
      ox,
      oy,
      angle,
      CONE_HALF_ANGLE * 0.68,
      CONE_LENGTH * 0.92,
      `rgba(235, 246, 255, ${0.32 * e})`,
      `rgba(170, 215, 255, ${0.1 * e})`
    );
    ctx.restore();

    // Illuminated geometric contours revealed cleanly inside the soft cone
    const layers = [
      { spread: CONE_HALF_ANGLE * 1.08, len: CONE_LENGTH, alpha: 0.34 * e },
      { spread: CONE_HALF_ANGLE * 0.78, len: CONE_LENGTH * 0.88, alpha: 0.62 * e },
      { spread: CONE_HALF_ANGLE * 0.45, len: CONE_LENGTH * 0.72, alpha: 0.5 * e },
    ];
    for (const layer of layers) {
      ctx.save();
      conePath(ctx, ox, oy, angle, layer.spread, layer.len);
      ctx.clip();
      ctx.globalAlpha = layer.alpha;
      ctx.drawImage(litCanvas, 0, 0, width, height);
      ctx.restore();
    }

    // Crisp luminous prism source node at the pointer apex
    ctx.save();
    ctx.globalAlpha = e;
    const apex = ctx.createRadialGradient(ox, oy, 1, ox, oy, 26);
    apex.addColorStop(0, 'rgba(255, 252, 245, 0.95)');
    apex.addColorStop(0.35, 'rgba(155, 230, 255, 0.45)');
    apex.addColorStop(1, 'rgba(155, 230, 255, 0)');
    ctx.fillStyle = apex;
    ctx.beginPath();
    ctx.arc(ox, oy, 26, 0, Math.PI * 2);
    ctx.fill();

    // Subtle prism emitter triangle at cursor tip
    ctx.translate(ox, oy);
    ctx.rotate(angle);
    ctx.strokeStyle = 'rgba(220, 244, 255, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

function shortestAngleDiff(from, to) {
  let diff = (to - from + Math.PI) % (Math.PI * 2) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  if (!pointer.active) {
    pointer.lastX = x;
    pointer.lastY = y;
    pointer.active = true;
    // Aim into the open interior of the canvas on initial entry.
    const toCenter = Math.atan2(height * 0.48 - y, width * 0.56 - x);
    pointer.angle = toCenter;
    pointer.targetAngle = toCenter;
  } else {
    const dx = x - pointer.lastX;
    const dy = y - pointer.lastY;
    const dist = Math.hypot(dx, dy);
    if (dist > 3) {
      // Blend motion direction with gentle inward bias so the cone stays generously framed.
      const moveAngle = Math.atan2(dy, dx);
      const inwardAngle = Math.atan2(height * 0.46 - y, width * 0.52 - x);
      const edgeBias = Math.min(0.45, Math.hypot((x / width - 0.5) * 2, (y / height - 0.5) * 2) * 0.4);
      pointer.targetAngle = moveAngle + shortestAngleDiff(moveAngle, inwardAngle) * edgeBias;
      pointer.lastX = x;
      pointer.lastY = y;
    }
  }

  pointer.x = x;
  pointer.y = y;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  angleEl.textContent = '---°';
});

new ResizeObserver(resize).observe(stage);
resize();
render(0);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
  last = now;

  const targetEnergy = pointer.active ? 1 : 0;
  pointer.energy += (targetEnergy - pointer.energy) * (1 - Math.exp(-8 * dt));
  pointer.angle += shortestAngleDiff(pointer.angle, pointer.targetAngle) * (1 - Math.exp(-AIM_SMOOTH * dt));

  if (pointer.active) {
    const deg = ((Math.round((pointer.angle * 180) / Math.PI) % 360) + 360) % 360;
    angleEl.textContent = `${String(deg).padStart(3, '0')}°`;
  }

  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
