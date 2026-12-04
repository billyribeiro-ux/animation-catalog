/**
 * Calligraphic Ink Ribbon Trail.
 * Extrudes a variable-width polygon ribbon along a smoothed pointer trajectory using
 * perpendicular normals. Width narrows inversely with velocity, dry-brush bristle hairlines
 * appear on fast sweeps, and each vertex tapers out cleanly by wall-clock age.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_WIDTH = 24; // max half-width (px) during slow curves
const MIN_WIDTH = 9; // min half-width (px) during fast sweeps
const VELOCITY_SCALE = 2400; // speed (px/s) where width reaches MIN_WIDTH
const LIFETIME = 3.1; // seconds a ribbon point lives before dissolving
const SMOOTHING = 0.28; // pointer follow responsiveness (higher = tighter)
const STEP_PX = 7; // subdivision spacing along fast pointer jumps
const BRISTLE_STREAKS = 3; // dry-brush side hairlines on rapid strokes
const INK_COLOR = '22, 19, 16'; // deep sumi black RGB
const ACCENT_COLOR = '#9c381f'; // vermilion nib ring
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const widthReadout = document.querySelector('[data-width-readout]');
const speedReadout = document.querySelector('[data-speed-readout]');
const statusEl = document.querySelector('[data-status]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let viewW = 1;
let viewH = 1;

const points = [];
const pointer = {
  active: false,
  targetX: 0,
  targetY: 0,
  x: 0,
  y: 0,
  lastEventX: 0,
  lastEventY: 0,
  lastEventTime: 0,
  speed: 0,
  smoothSpeed: 0,
  lastWidth: MAX_WIDTH * 0.65,
};

function resize() {
  viewW = Math.max(1, stage.clientWidth);
  viewH = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(viewW * DPR);
  canvas.height = Math.round(viewH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function pushSample(x, y, speed, born) {
  const speedNorm = Math.min(1, speed / VELOCITY_SCALE);
  // Inverse velocity curve: slow strokes swell lushly, fast flicks taper crisp and thin.
  const targetWidth = MAX_WIDTH - (MAX_WIDTH - MIN_WIDTH) * Math.pow(speedNorm, 0.5);
  pointer.lastWidth += (targetWidth - pointer.lastWidth) * 0.32;
  points.push({
    x,
    y,
    w: pointer.lastWidth,
    speed: speedNorm,
    born,
  });
  if (points.length > 340) points.shift();
}

function onPointerMove(e) {
  const rect = stage.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const now = performance.now() / 1000;

  if (!pointer.active) {
    pointer.active = true;
    pointer.x = x;
    pointer.y = y;
    pointer.targetX = x;
    pointer.targetY = y;
    pointer.lastEventX = x;
    pointer.lastEventY = y;
    pointer.lastEventTime = now;
    pointer.lastWidth = MAX_WIDTH * 0.55;
    pushSample(x, y, 220, now);
    statusEl.textContent = 'Ink Flowing';
    return;
  }

  const dx = x - pointer.lastEventX;
  const dy = y - pointer.lastEventY;
  const dist = Math.hypot(dx, dy);
  const dt = Math.max(0.008, now - pointer.lastEventTime);
  const instSpeed = dist / dt;
  pointer.speed = instSpeed;
  pointer.smoothSpeed += (instSpeed - pointer.smoothSpeed) * 0.35;

  // Subdivide synthetic or rapid pointer jumps so the ink curve stays silky smooth.
  const steps = Math.max(1, Math.min(28, Math.ceil(dist / STEP_PX)));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sx = pointer.lastEventX + dx * t;
    const sy = pointer.lastEventY + dy * t;
    const sampleTime = pointer.lastEventTime + (now - pointer.lastEventTime) * t;
    pushSample(sx, sy, pointer.smoothSpeed, sampleTime);
  }

  pointer.targetX = x;
  pointer.targetY = y;
  pointer.lastEventX = x;
  pointer.lastEventY = y;
  pointer.lastEventTime = now;
}

window.addEventListener('pointermove', onPointerMove, { passive: true });
new ResizeObserver(resize).observe(stage);
resize();

let prevTime = performance.now() / 1000;

function drawRibbon(now) {
  // Prune expired vertices by wall-clock age.
  while (points.length && now - points[0].born > LIFETIME) {
    points.shift();
  }
  if (points.length < 2) return;

  const left = [];
  const right = [];
  const n = points.length;

  for (let i = 0; i < n; i++) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty;
    const ny = tx;

    const age = Math.min(1, (now - p.born) / LIFETIME);
    const lifeFade = Math.pow(1 - age, 1.35);
    // Taper both the trailing tail and the very tip of the brush nib.
    const headTaper = i > n - 6 ? 0.35 + 0.65 * ((n - 1 - i) / 5) : 1;
    const tailTaper = Math.min(1, i / 12);
    const halfW = p.w * lifeFade * tailTaper * headTaper;

    left.push({ x: p.x + nx * halfW, y: p.y + ny * halfW, alpha: lifeFade, speed: p.speed, nx, ny, halfW });
    right.push({ x: p.x - nx * halfW, y: p.y - ny * halfW });
  }

  // Draw overlapping ink segments so opacity degrades organically along the ribbon.
  const stride = 6;
  for (let start = 0; start < n - 1; start += stride) {
    const end = Math.min(n - 1, start + stride + 1);
    const mid = Math.floor((start + end) * 0.5);
    const segAlpha = Math.min(0.95, left[mid].alpha * 1.15);
    if (segAlpha <= 0.01) continue;

    ctx.beginPath();
    ctx.moveTo(left[start].x, left[start].y);
    for (let i = start + 1; i <= end; i++) {
      ctx.lineTo(left[i].x, left[i].y);
    }
    for (let i = end; i >= start; i--) {
      ctx.lineTo(right[i].x, right[i].y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(${INK_COLOR}, ${segAlpha.toFixed(3)})`;
    ctx.fill();
  }

  // Subtle wet-ink center highlight along the freshest part of the stroke.
  const freshStart = Math.max(0, n - 40);
  ctx.beginPath();
  for (let i = freshStart; i < n; i++) {
    const p = points[i];
    if (i === freshStart) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = 'rgba(255, 248, 236, 0.14)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Dry-brush bristle streaks on high-velocity segments.
  for (let b = 0; b < BRISTLE_STREAKS; b++) {
    const side = b % 2 === 0 ? 1 : -1;
    const offsetMul = 1.25 + b * 0.28;
    ctx.beginPath();
    let drawing = false;
    for (let i = 1; i < n; i++) {
      const l = left[i];
      if (l.speed > 0.35 && l.alpha > 0.12) {
        const bx = points[i].x + l.nx * (l.halfW * offsetMul + 2.5) * side;
        const by = points[i].y + l.ny * (l.halfW * offsetMul + 2.5) * side;
        if (!drawing) {
          ctx.moveTo(bx, by);
          drawing = true;
        } else {
          ctx.lineTo(bx, by);
        }
      } else {
        drawing = false;
      }
    }
    ctx.strokeStyle = `rgba(${INK_COLOR}, ${(0.22 - b * 0.05).toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function render(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, now - prevTime));
  prevTime = now;

  ctx.clearRect(0, 0, viewW, viewH);

  if (pointer.active) {
    const follow = 1 - Math.pow(1 - SMOOTHING, dt * 60);
    pointer.x += (pointer.targetX - pointer.x) * follow;
    pointer.y += (pointer.targetY - pointer.y) * follow;
    pointer.smoothSpeed *= Math.pow(0.12, dt);

    // Subtle ink pool breathing at the active brush tip.
    const restPulse = 1 + Math.sin(now * 3.4) * 0.08;
    const nibR = Math.max(3.5, pointer.lastWidth * 0.45 * restPulse);

    drawRibbon(now);

    // Wet sumi ink bead and vermilion brush ring at the active nib.
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, nibR, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${INK_COLOR}, 0.92)`;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, nibR + 5.5, 0, Math.PI * 2);
    ctx.strokeStyle = ACCENT_COLOR;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    widthReadout.textContent = `${(pointer.lastWidth * 2).toFixed(1).padStart(4, '0')} px`;
    speedReadout.textContent = `${String(Math.round(pointer.smoothSpeed)).padStart(4, '0')} px/s`;
  }

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
