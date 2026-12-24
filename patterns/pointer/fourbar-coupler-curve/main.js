/**
 * Four-Bar Coupler Curve.
 *
 * A Grashof crank-rocker linkage pinned over a cream drafting sheet. Dragging the coupler
 * handle to the right sweeps the crank through a full 360° revolution while deforming the
 * four-bar mechanism; a drafting pen mounted on the coupler point inks the closed coupler
 * curve stroke by stroke, then reinforces the closed loop and lifts clear of the paper.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_SPAN = 260; // horizontal drag pixels for a full 360-degree revolution
const LINK_GROUND = 290; // distance between fixed pivots O2 and O4 (at 1280x720)
const LINK_CRANK = 98; // shortest link (s), rotates continuously
const LINK_COUPLER = 274; // connecting bar between crank tip A and rocker tip B
const LINK_ROCKER = 242; // oscillating arm pivoted at O4
const COUPLER_ARM = 224; // distance from A to pen point P
const COUPLER_OFFSET_DEG = 41; // rigid triangle angle from AB up to AP
const START_ANGLE = -Math.PI * 0.78; // resting crank angle
const INK_COLOR = '#16428a';
const GUIDE_COLOR = 'rgba(22, 66, 138, 0.38)';
const CURVE_SAMPLES = 240; // resolution of the closed coupler curve
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const handle = document.querySelector('[data-handle]');
const angleEl = document.querySelector('[data-angle]');
const pctEl = document.querySelector('[data-pct]');
const stateEl = document.querySelector('[data-state]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const COUPLER_OFFSET = (COUPLER_OFFSET_DEG * Math.PI) / 180;

let width = window.innerWidth;
let height = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

let progress = 0; // 0 = rest (guide only), 0.5 = half inked, 1 = closed & pen lifted
let targetProgress = 0;
let isDragging = false;
let dragStartX = 0;
let dragStartProgress = 0;
let penLift = 0; // 0 = poised/down, 1 = lifted after closing

function getLayout() {
  const scale = Math.min(width / 1280, height / 720);
  const sheetX = Math.max(400 * scale, width * 0.315);
  const sheetY = 34 * scale;
  const sheetW = width - sheetX - 36 * scale;
  const sheetH = height - 68 * scale;
  const cx = sheetX + sheetW * 0.48;
  const cy = sheetY + sheetH * 0.69;

  const L1 = LINK_GROUND * scale;
  const L2 = LINK_CRANK * scale;
  const L3 = LINK_COUPLER * scale;
  const L4 = LINK_ROCKER * scale;
  const Lp = COUPLER_ARM * scale;

  const O2 = { x: cx - L1 * 0.5, y: cy };
  const O4 = { x: cx + L1 * 0.5, y: cy };
  return { scale, sheetX, sheetY, sheetW, sheetH, L1, L2, L3, L4, Lp, O2, O4 };
}

function solveLinkage(theta, layout) {
  const { L2, L3, L4, Lp, O2, O4 } = layout;
  const A = {
    x: O2.x + Math.cos(theta) * L2,
    y: O2.y + Math.sin(theta) * L2,
  };

  const dx = O4.x - A.x;
  const dy = O4.y - A.y;
  const d = Math.hypot(dx, dy);

  const cosAlpha = Math.max(-1, Math.min(1, (L3 * L3 + d * d - L4 * L4) / (2 * L3 * d)));
  const alpha = Math.acos(cosAlpha);
  const baseAngle = Math.atan2(dy, dx);
  // Screen y points down, so subtracting alpha places elbow B above the ground line.
  const angleAB = baseAngle - alpha;

  const B = {
    x: A.x + Math.cos(angleAB) * L3,
    y: A.y + Math.sin(angleAB) * L3,
  };

  const angleAP = angleAB - COUPLER_OFFSET;
  const P = {
    x: A.x + Math.cos(angleAP) * Lp,
    y: A.y + Math.sin(angleAP) * Lp,
  };

  return { O2, O4, A, B, P, angleAB, angleAP };
}

function sampleCurve(layout) {
  const pts = [];
  for (let i = 0; i <= CURVE_SAMPLES; i++) {
    const t = i / CURVE_SAMPLES;
    const theta = START_ANGLE + t * Math.PI * 2;
    pts.push(solveLinkage(theta, layout).P);
  }
  return pts;
}

function updateHandlePosition(layout) {
  // Keep the draggable handle centered on the resting coupler point when idle,
  // or tracking the live coupler point so interactive dragging feels anchored.
  const theta = START_ANGLE + progress * Math.PI * 2;
  const pose = solveLinkage(theta, layout);
  handle.style.left = `${pose.P.x}px`;
  handle.style.top = `${pose.P.y}px`;
  handle.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
}

function drawDraftingSheet(layout) {
  const { scale, sheetX, sheetY, sheetW, sheetH } = layout;

  // Sheet drop shadow
  ctx.save();
  ctx.fillStyle = 'rgba(20, 44, 86, 0.08)';
  ctx.fillRect(sheetX + 6 * scale, sheetY + 8 * scale, sheetW, sheetH);

  // Cream vellum sheet
  ctx.fillStyle = '#fbf8f0';
  ctx.fillRect(sheetX, sheetY, sheetW, sheetH);

  // Drafting grid clipped inside sheet
  ctx.save();
  ctx.beginPath();
  ctx.rect(sheetX, sheetY, sheetW, sheetH);
  ctx.clip();

  const minor = 24 * scale;
  const major = minor * 4;
  ctx.strokeStyle = 'rgba(22, 66, 138, 0.065)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = sheetX; x <= sheetX + sheetW; x += minor) {
    ctx.moveTo(x, sheetY);
    ctx.lineTo(x, sheetY + sheetH);
  }
  for (let y = sheetY; y <= sheetY + sheetH; y += minor) {
    ctx.moveTo(sheetX, y);
    ctx.lineTo(sheetX + sheetW, y);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(22, 66, 138, 0.13)';
  ctx.beginPath();
  for (let x = sheetX; x <= sheetX + sheetW; x += major) {
    ctx.moveTo(x, sheetY);
    ctx.lineTo(x, sheetY + sheetH);
  }
  for (let y = sheetY; y <= sheetY + sheetH; y += major) {
    ctx.moveTo(sheetX, y);
    ctx.lineTo(sheetX + sheetW, y);
  }
  ctx.stroke();
  ctx.restore();

  // Double drafting border
  ctx.strokeStyle = 'rgba(22, 66, 138, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(sheetX, sheetY, sheetW, sheetH);
  ctx.strokeStyle = 'rgba(22, 66, 138, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sheetX + 7 * scale, sheetY + 7 * scale, sheetW - 14 * scale, sheetH - 14 * scale);

  // Top-right sheet plate code
  ctx.fillStyle = 'rgba(22, 66, 138, 0.58)';
  ctx.font = `600 ${Math.round(11 * scale)}px "Inter Var", system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText('FIG. 4B — GRASHOF CRANK-ROCKER LOCUS', sheetX + sheetW - 22 * scale, sheetY + 28 * scale);

  // Subtle drag cue along top of sheet when at rest
  if (progress < 0.04) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(22, 66, 138, 0.55)';
    ctx.fillText('DRAG COUPLER PEN RIGHT  →', sheetX + 22 * scale, sheetY + 28 * scale);
  }
  ctx.restore();
}

function drawFixedPivot(pt, label, scale) {
  ctx.save();
  // Crosshairs
  ctx.strokeStyle = 'rgba(22, 66, 138, 0.35)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4 * scale, 4 * scale]);
  ctx.beginPath();
  ctx.moveTo(pt.x - 28 * scale, pt.y);
  ctx.lineTo(pt.x + 28 * scale, pt.y);
  ctx.moveTo(pt.x, pt.y - 28 * scale);
  ctx.lineTo(pt.x, pt.y + 28 * scale);
  ctx.stroke();
  ctx.setLineDash([]);

  // Ground triangle base
  ctx.fillStyle = '#e7dec9';
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(pt.x, pt.y);
  ctx.lineTo(pt.x - 16 * scale, pt.y + 24 * scale);
  ctx.lineTo(pt.x + 16 * scale, pt.y + 24 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hatching under ground base
  ctx.beginPath();
  ctx.moveTo(pt.x - 22 * scale, pt.y + 24 * scale);
  ctx.lineTo(pt.x + 22 * scale, pt.y + 24 * scale);
  for (let i = -18; i <= 18; i += 6) {
    ctx.moveTo(pt.x + i * scale, pt.y + 24 * scale);
    ctx.lineTo(pt.x + (i - 5) * scale, pt.y + 31 * scale);
  }
  ctx.stroke();

  // Label
  ctx.fillStyle = INK_COLOR;
  ctx.font = `600 ${Math.round(12 * scale)}px "Inter Var", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, pt.x, pt.y + 47 * scale);
  ctx.restore();
}

function drawBar(p1, p2, widthPx, fill, stroke, scale) {
  const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
  const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const r = widthPx * 0.5;

  ctx.save();
  ctx.translate(p1.x, p1.y);
  ctx.rotate(angle);

  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(len, 0, r, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.8 * scale;
  ctx.stroke();

  // Center drafting line
  ctx.strokeStyle = 'rgba(22, 66, 138, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(r * 1.1, 0);
  ctx.lineTo(len - r * 1.1, 0);
  ctx.stroke();

  ctx.restore();
}

function drawPin(pt, radius, isBrass, scale) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, radius * scale, 0, Math.PI * 2);
  ctx.fillStyle = isBrass ? '#c89b4b' : '#fbf8f0';
  ctx.fill();
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2 * scale;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(pt.x, pt.y, radius * 0.36 * scale, 0, Math.PI * 2);
  ctx.fillStyle = INK_COLOR;
  ctx.fill();
  ctx.restore();
}

function drawDraftingPen(pt, lift, isInking, scale) {
  ctx.save();
  // Cast shadow on paper when pen lifts
  const liftOffset = lift * 22 * scale;
  if (lift > 0.05) {
    ctx.fillStyle = `rgba(16, 45, 97, ${0.18 * lift})`;
    ctx.beginPath();
    ctx.ellipse(
      pt.x + liftOffset * 0.55,
      pt.y + liftOffset * 0.25,
      (9 + lift * 6) * scale,
      (5 + lift * 3) * scale,
      -0.25,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Active ink contact halo while drawing
  if (isInking) {
    ctx.strokeStyle = 'rgba(22, 66, 138, 0.28)';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 16 * scale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = INK_COLOR;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pen body (rises upward-right when lifted)
  const tipX = pt.x + liftOffset * 0.45;
  const tipY = pt.y - liftOffset * 1.05;
  const tilt = -0.68 - lift * 0.14;

  ctx.translate(tipX, tipY);
  ctx.rotate(tilt);

  // Technical nib cone
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-6 * scale, -18 * scale);
  ctx.lineTo(6 * scale, -18 * scale);
  ctx.closePath();
  ctx.fillStyle = '#d6d9e0';
  ctx.fill();
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 1.5 * scale;
  ctx.stroke();

  // Blue ink collar
  ctx.fillStyle = INK_COLOR;
  ctx.fillRect(-7 * scale, -27 * scale, 14 * scale, 9 * scale);

  // Pen barrel
  ctx.fillStyle = '#1b4999';
  ctx.strokeStyle = '#0e2959';
  ctx.lineWidth = 1.5 * scale;
  ctx.beginPath();
  ctx.roundRect(-8 * scale, -96 * scale, 16 * scale, 69 * scale, 4 * scale);
  ctx.fill();
  ctx.stroke();

  // Barrel highlight & brass clip band
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.fillRect(-4.5 * scale, -90 * scale, 3 * scale, 58 * scale);
  ctx.fillStyle = '#c89b4b';
  ctx.fillRect(-8 * scale, -84 * scale, 16 * scale, 5 * scale);

  ctx.restore();

  // Callout tag when pen is lifted
  if (lift > 0.5) {
    ctx.save();
    const tagX = tipX + 54 * scale;
    const tagY = tipY - 58 * scale;
    ctx.fillStyle = '#102d61';
    ctx.beginPath();
    ctx.roundRect(tagX, tagY, 122 * scale, 26 * scale, 4 * scale);
    ctx.fill();
    ctx.fillStyle = '#fbf8f0';
    ctx.font = `600 ${Math.round(10.5 * scale)}px "Inter Var", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('PEN LIFTED · CLOSED', tagX + 61 * scale, tagY + 16.5 * scale);
    ctx.restore();
  }
}

function render() {
  const layout = getLayout();
  const { scale, O2, O4, L2 } = layout;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  drawDraftingSheet(layout);

  // Ground reference axis
  ctx.save();
  ctx.strokeStyle = 'rgba(22, 66, 138, 0.28)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([8 * scale, 6 * scale]);
  ctx.beginPath();
  ctx.moveTo(O2.x - 40 * scale, O2.y);
  ctx.lineTo(O4.x + 40 * scale, O4.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Dotted crank guide circle (always visible; only guide at rest)
  ctx.save();
  ctx.strokeStyle = GUIDE_COLOR;
  ctx.lineWidth = 1.6 * scale;
  ctx.setLineDash([5 * scale, 6 * scale]);
  ctx.beginPath();
  ctx.arc(O2.x, O2.y, L2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Degree ticks around crank guide circle
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r0 = L2 - 4 * scale;
    const r1 = L2 + 4 * scale;
    ctx.beginPath();
    ctx.moveTo(O2.x + Math.cos(a) * r0, O2.y + Math.sin(a) * r0);
    ctx.lineTo(O2.x + Math.cos(a) * r1, O2.y + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();

  // Sample coupler curve
  const curvePts = sampleCurve(layout);
  const closed = progress >= 0.96;

  // Draw inked coupler curve up to current progress
  if (progress > 0.005) {
    const maxIdx = Math.min(CURVE_SAMPLES, Math.floor(progress * CURVE_SAMPLES));

    // When closed, give the interior of the loop a soft blueprint wash so the closed locus reads boldly
    if (closed) {
      ctx.save();
      ctx.beginPath();
      curvePts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = 'rgba(22, 66, 138, 0.075)';
      ctx.fill();
      ctx.restore();
    }

    // Inked stroke: medium while tracing, heavy drafting ink once closed
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= maxIdx; i++) {
      const p = curvePts[i];
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    if (closed) ctx.closePath();

    // Soft ink bleed halo when closed
    if (closed) {
      ctx.strokeStyle = 'rgba(22, 66, 138, 0.2)';
      ctx.lineWidth = 10 * scale;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    ctx.strokeStyle = closed ? '#0e3475' : '#1b50a8';
    ctx.lineWidth = (closed ? 5.2 : 3.2) * scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Station markers along traced ink
    ctx.fillStyle = '#fbf8f0';
    ctx.strokeStyle = '#0e3475';
    ctx.lineWidth = 1.4 * scale;
    const step = 30;
    for (let i = 0; i <= maxIdx; i += step) {
      const p = curvePts[i];
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Solve current linkage pose
  const theta = START_ANGLE + progress * Math.PI * 2;
  const pose = solveLinkage(theta, layout);

  // Swept crank arc indicator inside guide circle
  if (progress > 0.01) {
    ctx.save();
    ctx.strokeStyle = 'rgba(27, 80, 168, 0.5)';
    ctx.lineWidth = 2.4 * scale;
    ctx.beginPath();
    ctx.arc(O2.x, O2.y, L2 * 0.42, START_ANGLE, theta, false);
    ctx.stroke();
    ctx.restore();
  }

  // Fixed pivots
  drawFixedPivot(O2, 'O₂ CRANK', scale);
  drawFixedPivot(O4, 'O₄ ROCKER', scale);

  // Coupler triangle plate (A - B - P)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pose.A.x, pose.A.y);
  ctx.lineTo(pose.B.x, pose.B.y);
  ctx.lineTo(pose.P.x, pose.P.y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(22, 66, 138, 0.1)';
  ctx.fill();
  ctx.strokeStyle = INK_COLOR;
  ctx.lineWidth = 2.2 * scale;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Internal stiffening ribs on coupler plate
  const centroid = {
    x: (pose.A.x + pose.B.x + pose.P.x) / 3,
    y: (pose.A.y + pose.B.y + pose.P.y) / 3,
  };
  ctx.beginPath();
  ctx.arc(centroid.x, centroid.y, 16 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#fbf8f0';
  ctx.fill();
  ctx.strokeStyle = 'rgba(22, 66, 138, 0.45)';
  ctx.lineWidth = 1.4 * scale;
  ctx.stroke();
  ctx.restore();

  // Bars: crank, rocker, coupler spine
  drawBar(O2, pose.A, 16 * scale, '#e9e1cf', INK_COLOR, scale);
  drawBar(O4, pose.B, 16 * scale, '#e9e1cf', INK_COLOR, scale);
  drawBar(pose.A, pose.B, 14 * scale, '#f4efe3', INK_COLOR, scale);

  // Pins
  drawPin(O2, 8.5, true, scale);
  drawPin(O4, 8.5, true, scale);
  drawPin(pose.A, 7, false, scale);
  drawPin(pose.B, 7, false, scale);

  // Coupler pen collar at P
  drawPin(pose.P, 9, true, scale);

  // Drag handle ring cue around P when at rest
  if (progress < 0.04) {
    ctx.save();
    ctx.strokeStyle = 'rgba(22, 66, 138, 0.55)';
    ctx.lineWidth = 1.6 * scale;
    ctx.setLineDash([4 * scale, 4 * scale]);
    ctx.beginPath();
    ctx.arc(pose.P.x, pose.P.y, 24 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Drafting pen riding point P
  const isInking = progress > 0.01 && !closed;
  drawDraftingPen(pose.P, penLift, isInking, scale);

  ctx.restore();

  // Sync readouts
  const deg = Math.round(progress * 360);
  angleEl.textContent = `${String(deg).padStart(3, '0')}°`;
  pctEl.textContent = `${Math.round(progress * 100)}%`;
  if (progress < 0.02) {
    stateEl.textContent = 'Guide Only';
  } else if (closed) {
    stateEl.textContent = 'Closed · Lifted';
  } else {
    stateEl.textContent = 'Inking Locus';
  }
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  updateHandlePosition(getLayout());
  render();
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function onPointerDown(e) {
  isDragging = true;
  dragStartX = e.clientX;
  dragStartProgress = progress >= 0.98 ? 0 : progress;
  if (progress >= 0.98) {
    progress = 0;
    targetProgress = 0;
  }
  handle.setPointerCapture(e.pointerId);
}

function onPointerMove(e) {
  if (!isDragging) return;
  const dx = e.clientX - dragStartX;
  targetProgress = clamp01(dragStartProgress + dx / DRAG_SPAN);
  if (reduced) {
    progress = targetProgress;
    penLift = progress >= 0.96 ? 1 : 0;
    updateHandlePosition(getLayout());
    render();
  }
}

function onPointerUp(e) {
  if (!isDragging) return;
  isDragging = false;
  if (handle.hasPointerCapture(e.pointerId)) {
    handle.releasePointerCapture(e.pointerId);
  }
  if (targetProgress >= 0.96) {
    targetProgress = 1;
  }
}

handle.addEventListener('pointerdown', onPointerDown);
handle.addEventListener('pointermove', onPointerMove);
handle.addEventListener('pointerup', onPointerUp);
handle.addEventListener('pointercancel', onPointerUp);

// Keyboard accessibility
handle.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') targetProgress = clamp01(targetProgress + 0.1);
  if (e.key === 'ArrowLeft') targetProgress = clamp01(targetProgress - 0.1);
});

let lastTime = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  const smooth = reduced ? 1 : 1 - Math.exp(-16 * dt);
  const nextProgress = progress + (targetProgress - progress) * smooth;
  const desiredLift = nextProgress >= 0.96 ? 1 : 0;
  const nextLift = penLift + (desiredLift - penLift) * (reduced ? 1 : 1 - Math.exp(-14 * dt));

  if (Math.abs(nextProgress - progress) > 0.0002 || Math.abs(nextLift - penLift) > 0.001) {
    progress = nextProgress;
    penLift = nextLift;
    updateHandlePosition(getLayout());
    render();
  }

  requestAnimationFrame(tick);
}

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(tick);
