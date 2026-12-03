/**
 * Spring coil tether: a crisp zigzag coil stretches between a fixed center anchor inside
 * the drafting bay and a spring-damped shackle following the pointer coordinates.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COIL_TURNS = 14; // number of zigzag segments along the spring
const REST_LENGTH = 132; // relaxed length at rest in px
const BASE_WIDTH = 28; // half-amplitude of the coil when relaxed in px
const MIN_WIDTH = 10; // minimum half-amplitude when stretched tightly in px
const LEAD_SHANK = 24; // straight connector length at anchor and pointer ends in px
const STIFFNESS = 120; // spring stiffness pulling the free tip toward pointer
const DAMPING = 14; // viscous damping of the free tip oscillation
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const bay = document.querySelector('[data-bay]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lengthEl = document.querySelector('[data-length]');
const tensionEl = document.querySelector('[data-tension]');
const angleEl = document.querySelector('[data-angle]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const anchor = { x: 0, y: 0 };
const tip = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, active: false };

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const stageRect = stage.getBoundingClientRect();
  const bayRect = bay.getBoundingClientRect();
  anchor.x = bayRect.left - stageRect.left + bayRect.width * 0.5;
  anchor.y = bayRect.top - stageRect.top + bayRect.height * 0.5;

  if (!tip.active) {
    tip.x = tip.tx = anchor.x;
    tip.y = tip.ty = anchor.y + REST_LENGTH;
  }
}

new ResizeObserver(layout).observe(stage);
layout();

stage.addEventListener(
  'pointermove',
  (event) => {
    const rect = stage.getBoundingClientRect();
    tip.tx = event.clientX - rect.left;
    tip.ty = event.clientY - rect.top;
    tip.active = true;
  },
  { passive: true }
);

stage.addEventListener('pointerleave', () => {
  tip.active = false;
  tip.tx = anchor.x;
  tip.ty = anchor.y + REST_LENGTH;
});

function lerp(a, b, t) {
  return a + (b - a) * t;
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.2, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Integrate mass-spring-damper in fixed sub-steps for stability at any software framerate
  const steps = Math.max(1, Math.ceil(dt / 0.016));
  const sub = dt / steps;
  for (let s = 0; s < steps; s++) {
    const ax = (tip.tx - tip.x) * STIFFNESS - tip.vx * DAMPING;
    const ay = (tip.ty - tip.y) * STIFFNESS - tip.vy * DAMPING;
    tip.vx += ax * sub;
    tip.vy += ay * sub;
    tip.x += tip.vx * sub;
    tip.y += tip.vy * sub;
  }

  ctx.clearRect(0, 0, width, height);

  const dx = tip.x - anchor.x;
  const dy = tip.y - anchor.y;
  const dist = Math.max(24, Math.hypot(dx, dy));
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;

  // Tension strain narrows the zigzag width and warms the wire color from cobalt toward vermilion
  const strain = Math.max(0, Math.min(1, (dist - REST_LENGTH) / 360));
  const coilAmp = lerp(BASE_WIDTH, MIN_WIDTH, strain);
  const shank = Math.min(LEAD_SHANK, dist * 0.18);
  const bodyLen = Math.max(12, dist - shank * 2);

  // Subtle dashed reference axis and concentric anchor reticle
  ctx.save();
  ctx.strokeStyle = 'rgba(29, 78, 216, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.setLineDash([4, 5]);
  ctx.moveTo(anchor.x, anchor.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.strokeStyle = 'rgba(22, 24, 30, 0.16)';
  ctx.stroke();
  ctx.setLineDash([]);

  // Soft cast shadow under the zigzag coil
  const drawCoilPath = (ox, oy) => {
    ctx.beginPath();
    ctx.moveTo(anchor.x + ox, anchor.y + oy);
    const startX = anchor.x + ux * shank + ox;
    const startY = anchor.y + uy * shank + oy;
    ctx.lineTo(startX, startY);

    const verts = COIL_TURNS * 2;
    for (let i = 1; i < verts; i++) {
      const t = i / verts;
      const along = shank + t * bodyLen;
      const side = i % 2 === 1 ? 1 : -1;
      const envelope = Math.sin(t * Math.PI);
      const amp = coilAmp * (0.72 + 0.28 * envelope);
      const px = anchor.x + ux * along + nx * side * amp + ox;
      const py = anchor.y + uy * along + ny * side * amp + oy;
      ctx.lineTo(px, py);
    }

    const endX = anchor.x + ux * (dist - shank) + ox;
    const endY = anchor.y + uy * (dist - shank) + oy;
    ctx.lineTo(endX, endY);
    ctx.lineTo(tip.x + ox, tip.y + oy);
  };

  drawCoilPath(0, 9);
  ctx.strokeStyle = 'rgba(22, 24, 30, 0.08)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  // Main stylized zigzag spring wire
  const r = Math.round(lerp(29, 217, strain));
  const g = Math.round(lerp(78, 68, strain));
  const b = Math.round(lerp(216, 35, strain));
  drawCoilPath(0, 0);
  ctx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Fixed center anchor pin
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#f6f4ee';
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#16181e';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#d94423';
  ctx.fill();

  // Moving pointer shackle ring
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 3, 0, Math.PI * 2);
  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.fill();
  ctx.restore();

  const deg = (((Math.round((Math.atan2(dy, dx) * 180) / Math.PI) % 360) + 360) % 360);
  const newtons = Math.max(0, (dist - REST_LENGTH) * 0.042);
  lengthEl.textContent = `${Math.round(dist)} px`;
  tensionEl.textContent = `${newtons.toFixed(2)} N`;
  angleEl.textContent = `${String(deg).padStart(3, '0')}°`;

  requestAnimationFrame(frame);
}

frame(lastTime);
