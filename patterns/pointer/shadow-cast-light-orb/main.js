/**
 * Shadow cast light orb.
 *
 * The pointer acts as a warm overhead point light. Each geometric block's silhouette relative
 * to the light is projected outward to form layered long directional umbra and penumbra shadows,
 * while top faces and edges shade dynamically toward the luminous orb.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_SPEED = 11; // exponential smoothing rate for the light orb position
const SHADOW_LENGTH = 520; // base length of cast directional shadows in px
const PENUMBRA_SPREAD = 0.06; // angular softness of the outer penumbra in radians
const ORB_RADIUS = 13; // glowing incandescent orb core radius in px
const REST_LIGHT = [0.8, 0.22]; // poised starting light position before hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const posEl = document.querySelector('[data-pos]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-bake warm radial light bloom sprite once outside the frame loop.
const LIGHT_SPRITE = (() => {
  const size = 512;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const h = size / 2;
  const grad = g.createRadialGradient(h, h, 4, h, h, h);
  grad.addColorStop(0, 'rgba(255, 240, 198, 0.85)');
  grad.addColorStop(0.14, 'rgba(255, 206, 122, 0.42)');
  grad.addColorStop(0.45, 'rgba(255, 184, 96, 0.14)');
  grad.addColorStop(1, 'rgba(255, 184, 96, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return off;
})();

// Architectural volumes arranged across the courtyard, leaving center and lower-left open.
const LAYOUT = [
  { kind: 'rect', nx: 0.24, ny: 0.28, w: 92, h: 120, rot: 0.06, color: '#c46a47', top: '#d67e5b' },
  { kind: 'rect', nx: 0.46, ny: 0.21, w: 138, h: 64, rot: -0.05, color: '#d7cfc1', top: '#eae3d6' },
  { kind: 'rect', nx: 0.67, ny: 0.30, w: 78, h: 78, rot: 0.42, color: '#39464d', top: '#4c5b63' },
  { kind: 'circle', nx: 0.78, ny: 0.57, r: 44, color: '#c9a66b', top: '#debe85' },
  { kind: 'rect', nx: 0.64, ny: 0.75, w: 148, h: 54, rot: -0.1, color: '#d7cfc1', top: '#ece6da' },
  { kind: 'rect', nx: 0.45, ny: 0.80, w: 66, h: 66, rot: 0.25, color: '#b95d3d', top: '#cf7150' },
  { kind: 'rect', nx: 0.15, ny: 0.52, w: 58, h: 118, rot: -0.04, color: '#465258', top: '#5a6870' },
  { kind: 'circle', nx: 0.36, ny: 0.47, r: 28, color: '#d2c9b9', top: '#ebe4d8' },
];

let width = 1280;
let height = 720;
let blocks = [];

const light = { x: 1024, y: 158, tx: 1024, ty: 158 };

function buildBlocks() {
  const s = Math.min(width / 1280, height / 720);
  blocks = LAYOUT.map((item) => {
    const cx = item.nx * width;
    const cy = item.ny * height;
    if (item.kind === 'circle') {
      const r = item.r * s;
      return { ...item, cx, cy, r };
    }
    const hw = (item.w * s) / 2;
    const hh = (item.h * s) / 2;
    const c = Math.cos(item.rot);
    const sn = Math.sin(item.rot);
    const corners = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ].map(([x, y]) => ({ x: cx + x * c - y * sn, y: cy + x * sn + y * c }));
    return { ...item, cx, cy, corners };
  });
}

function wrapPi(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function drawPolygonShadow(block, lx, ly, spread, alpha) {
  const pts = block.corners;
  const baseAngle = Math.atan2(block.cy - ly, block.cx - lx);
  const distCenter = Math.max(40, Math.hypot(block.cx - lx, block.cy - ly));
  const len = SHADOW_LENGTH * Math.min(1.55, 290 / distCenter + 0.55);

  let minDelta = Infinity;
  let maxDelta = -Infinity;
  let minIdx = 0;
  let maxIdx = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = wrapPi(Math.atan2(pts[i].y - ly, pts[i].x - lx) - baseAngle);
    if (a < minDelta) {
      minDelta = a;
      minIdx = i;
    }
    if (a > maxDelta) {
      maxDelta = a;
      maxIdx = i;
    }
  }

  const extrude = (pt, angOffset) => {
    const a = Math.atan2(pt.y - ly, pt.x - lx) + angOffset;
    return { x: pt.x + Math.cos(a) * len, y: pt.y + Math.sin(a) * len };
  };

  const pMin = pts[minIdx];
  const pMax = pts[maxIdx];
  const eMin = extrude(pMin, -spread);
  const eMax = extrude(pMax, spread);
  const midDir = {
    x: block.cx + Math.cos(baseAngle) * (len * 1.06),
    y: block.cy + Math.sin(baseAngle) * (len * 1.06),
  };

  const grad = ctx.createLinearGradient(block.cx, block.cy, midDir.x, midDir.y);
  grad.addColorStop(0, `rgba(26, 20, 14, ${alpha})`);
  grad.addColorStop(0.55, `rgba(26, 20, 14, ${(alpha * 0.45).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(26, 20, 14, 0)');

  ctx.beginPath();
  ctx.moveTo(pMin.x, pMin.y);
  ctx.lineTo(eMin.x, eMin.y);
  ctx.lineTo(midDir.x, midDir.y);
  ctx.lineTo(eMax.x, eMax.y);
  ctx.lineTo(pMax.x, pMax.y);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
}

function drawCircleShadow(block, lx, ly, spread, alpha) {
  const dx = block.cx - lx;
  const dy = block.cy - ly;
  const d = Math.hypot(dx, dy);
  if (d <= block.r + 2) return;
  const base = Math.atan2(dy, dx);
  const half = Math.asin(Math.min(0.98, block.r / d));
  const len = SHADOW_LENGTH * Math.min(1.55, 290 / d + 0.55);

  const t1 = base - half;
  const t2 = base + half;
  const p1 = { x: block.cx + Math.cos(t1 - Math.PI / 2) * block.r, y: block.cy + Math.sin(t1 - Math.PI / 2) * block.r };
  const p2 = { x: block.cx + Math.cos(t2 + Math.PI / 2) * block.r, y: block.cy + Math.sin(t2 + Math.PI / 2) * block.r };
  const e1 = { x: p1.x + Math.cos(t1 - spread) * len, y: p1.y + Math.sin(t1 - spread) * len };
  const e2 = { x: p2.x + Math.cos(t2 + spread) * len, y: p2.y + Math.sin(t2 + spread) * len };
  const mid = { x: block.cx + Math.cos(base) * (len * 1.05), y: block.cy + Math.sin(base) * (len * 1.05) };

  const grad = ctx.createLinearGradient(block.cx, block.cy, mid.x, mid.y);
  grad.addColorStop(0, `rgba(26, 20, 14, ${alpha})`);
  grad.addColorStop(0.55, `rgba(26, 20, 14, ${(alpha * 0.45).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(26, 20, 14, 0)');

  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(e1.x, e1.y);
  ctx.lineTo(mid.x, mid.y);
  ctx.lineTo(e2.x, e2.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  // Subtle architectural stone floor grid
  ctx.fillStyle = '#e5ddd0';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(72, 60, 46, 0.065)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < width; x += 64) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 0; y < height; y += 64) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Warm ambient light pool across the limestone courtyard floor
  const poolR = Math.max(width, height) * 0.56;
  ctx.drawImage(LIGHT_SPRITE, light.x - poolR, light.y - poolR, poolR * 2, poolR * 2);

  // Pass 1: Soft outer penumbra + crisp inner umbra cast away from the point light
  for (const b of blocks) {
    if (b.kind === 'circle') {
      drawCircleShadow(b, light.x, light.y, PENUMBRA_SPREAD, 0.13);
      drawCircleShadow(b, light.x, light.y, 0.008, 0.3);
    } else {
      drawPolygonShadow(b, light.x, light.y, PENUMBRA_SPREAD, 0.13);
      drawPolygonShadow(b, light.x, light.y, 0.008, 0.3);
    }
  }

  // Pass 2: Sculpted architectural volumes with directional lit edges facing the orb
  for (const b of blocks) {
    const dir = Math.atan2(light.y - b.cy, light.x - b.cx);
    const lx = Math.cos(dir);
    const ly = Math.sin(dir);

    if (b.kind === 'circle') {
      const grad = ctx.createRadialGradient(
        b.cx + lx * b.r * 0.45,
        b.cy + ly * b.r * 0.45,
        b.r * 0.1,
        b.cx,
        b.cy,
        b.r * 1.1
      );
      grad.addColorStop(0, b.top);
      grad.addColorStop(1, b.color);
      ctx.beginPath();
      ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 246, 224, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      const grad = ctx.createLinearGradient(
        b.cx + lx * 55,
        b.cy + ly * 55,
        b.cx - lx * 55,
        b.cy - ly * 55
      );
      grad.addColorStop(0, b.top);
      grad.addColorStop(1, b.color);
      ctx.beginPath();
      ctx.moveTo(b.corners[0].x, b.corners[0].y);
      for (let i = 1; i < b.corners.length; i++) ctx.lineTo(b.corners[i].x, b.corners[i].y);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Highlight edges facing the light orb
      for (let i = 0; i < b.corners.length; i++) {
        const a = b.corners[i];
        const c = b.corners[(i + 1) % b.corners.length];
        const mx = (a.x + c.x) * 0.5 - b.cx;
        const my = (a.y + c.y) * 0.5 - b.cy;
        const facing = mx * lx + my * ly > 0;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(c.x, c.y);
        ctx.strokeStyle = facing ? 'rgba(255, 244, 212, 0.72)' : 'rgba(26, 20, 14, 0.22)';
        ctx.lineWidth = facing ? 1.8 : 1;
        ctx.stroke();
      }
    }
  }

  // Pass 3: Warm glowing overhead point-light orb at the pointer
  ctx.drawImage(LIGHT_SPRITE, light.x - 90, light.y - 90, 180, 180);
  ctx.beginPath();
  ctx.arc(light.x, light.y, ORB_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = '#fff9e8';
  ctx.fill();
  ctx.strokeStyle = '#ffbc5e';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildBlocks();
  if (!hasMoved) {
    light.x = light.tx = width * REST_LIGHT[0];
    light.y = light.ty = height * REST_LIGHT[1];
  }
  draw();
}

let hasMoved = false;
stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  light.tx = e.clientX - rect.left;
  light.ty = e.clientY - rect.top;
  hasMoved = true;
});

stage.addEventListener('pointerleave', () => {
  hasMoved = false;
  light.tx = width * REST_LIGHT[0];
  light.ty = height * REST_LIGHT[1];
});

new ResizeObserver(resize).observe(stage);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.2, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-FOLLOW_SPEED * dt);
  light.x += (light.tx - light.x) * k;
  light.y += (light.ty - light.y) * k;
  posEl.textContent = `${Math.round((light.x / width) * 100)}% , ${Math.round((light.y / height) * 100)}%`;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
