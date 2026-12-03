/**
 * Glowing elastic Bezier filament web.
 *
 * Eight perimeter anchor points cast luminous quadratic Bezier filaments that meet at
 * a spring-damped focal node tracking the pointer, with secondary control points that
 * lag elastically for organic curvature.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ANCHOR_COUNT = 8; // perimeter anchor nodes
const PULL_STRENGTH = 0.56; // how strongly control points curve toward the pointer
const SPRING_K = 0.12; // spring stiffness of the elastic focal & control points
const DAMPING = 0.78; // velocity damping per frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tensionEl = document.querySelector('[data-tension]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let anchors = [];

const focus = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, ready: false };

function buildAnchors() {
  const padX = 54;
  const padY = 48;
  const pts = [
    [padX, padY],
    [width * 0.5, padY],
    [width - padX, padY],
    [width - padX, height * 0.5],
    [width - padX, height - padY],
    [width * 0.5, height - padY],
    [padX, height - padY],
    [padX, height * 0.5],
  ];
  anchors = pts.slice(0, ANCHOR_COUNT).map(([x, y], i) => ({
    x,
    y,
    cx: width * 0.5,
    cy: height * 0.5,
    vx: 0,
    vy: 0,
    hue: i % 2 === 0 ? '#38f2ff' : '#9b7bff',
    phase: i * 0.85,
  }));
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!focus.ready) {
    focus.x = focus.tx = width * 0.66;
    focus.y = focus.ty = height * 0.46;
    focus.ready = true;
  }
  buildAnchors();
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  focus.tx = event.clientX - rect.left;
  focus.ty = event.clientY - rect.top;
});

resize();
new ResizeObserver(resize).observe(stage);

function frame(now) {
  const t = now / 1000;
  focus.vx = (focus.vx + (focus.tx - focus.x) * SPRING_K) * DAMPING;
  focus.vy = (focus.vy + (focus.ty - focus.y) * SPRING_K) * DAMPING;
  focus.x += focus.vx;
  focus.y += focus.vy;

  ctx.clearRect(0, 0, width, height);

  let totalDist = 0;

  for (const a of anchors) {
    const midX = a.x + (focus.x - a.x) * PULL_STRENGTH + Math.sin(t * 1.8 + a.phase) * 26;
    const midY = a.y + (focus.y - a.y) * PULL_STRENGTH + Math.cos(t * 1.5 + a.phase) * 26;

    a.vx = (a.vx + (midX - a.cx) * (SPRING_K * 0.7)) * DAMPING;
    a.vy = (a.vy + (midY - a.cy) * (SPRING_K * 0.7)) * DAMPING;
    a.cx += a.vx;
    a.cy += a.vy;

    totalDist += Math.hypot(focus.x - a.x, focus.y - a.y);

    // Outer glow stroke
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(a.cx, a.cy, focus.x, focus.y);
    ctx.strokeStyle = a.hue;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 7;
    ctx.stroke();

    // Crisp luminous core
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Anchor node
    ctx.globalAlpha = 1;
    ctx.fillStyle = a.hue;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Focal nexus glow
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#38f2ff';
  ctx.beginPath();
  ctx.arc(focus.x, focus.y, 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(focus.x, focus.y, 5, 0, Math.PI * 2);
  ctx.fill();

  const avgTension = (totalDist / (anchors.length * Math.hypot(width, height))).toFixed(2);
  tensionEl.textContent = avgTension;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
