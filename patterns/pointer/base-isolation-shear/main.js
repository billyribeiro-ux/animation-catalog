/**
 * Base isolation shear rig.
 *
 * Hovering the shake-table stage drives lateral ground displacement beneath two laminated
 * safety-orange elastomeric bearings. The bearings shear visibly into parallelograms while
 * decoupling the concrete model tower above so its roof drift stays near zero. A fast pointer
 * jump raises the seismic magnitude and pushes shear further while the drift dial ticks to 2 mm.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SHEAR_MM = 58; // moderate plate shear amplitude in mm on hover
const HIGH_SHEAR_MM = 108; // high-magnitude plate shear amplitude in mm after fast jump
const OSCILLATION_HZ = 0.36; // seismic table cycle frequency (Hz)
const ISOLATION_RATIO = 0.0189; // fraction of ground shear that reaches the roof as drift
const JUMP_SPEED_PX = 380; // pointer speed (px/s) that triggers high-magnitude surge
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const accelEl = document.querySelector('[data-accel]');
const shearEl = document.querySelector('[data-shear]');
const driftEl = document.querySelector('[data-drift]');
const stateEl = document.querySelector('[data-state]');
const badgeEl = document.querySelector('[data-badge]');
const angleEl = document.querySelector('[data-bearing-angle]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 860;
let height = 720;
let dpr = 1;

// Simulation state (all clocks in seconds)
let hovered = false;
let hoverStartSec = 0;
let lastPointerX = null;
let lastPointerY = null;
let lastPointerSec = 0;
let highBoost = 0; // 0 = moderate hover, 1 = high magnitude after fast jump
let surgeStartSec = -10;
let currentShearMm = 0;
let currentDriftMm = 0;
let currentAccelG = 0;
let phase = 0;
let lastFrameSec = performance.now() / 1000;

function resize() {
  const rect = stage.getBoundingClientRect();
  width = Math.max(320, Math.round(rect.width));
  height = Math.max(240, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function handleEnter(e) {
  const nowSec = performance.now() / 1000;
  if (!hovered) {
    hovered = true;
    hoverStartSec = nowSec;
    phase = 0;
  }
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  lastPointerSec = nowSec;
}

function handleMove(e) {
  const nowSec = performance.now() / 1000;
  if (!hovered) {
    handleEnter(e);
    return;
  }
  if (lastPointerX !== null) {
    const dt = Math.max(0.008, nowSec - lastPointerSec);
    const dist = Math.hypot(e.clientX - lastPointerX, e.clientY - lastPointerY);
    const speed = dist / dt;
    // A fast jump after the initial hover settles raises the seismic magnitude.
    if (nowSec - hoverStartSec > 0.28 && (speed > JUMP_SPEED_PX || dist > 55)) {
      highBoost = 1;
      surgeStartSec = nowSec;
    }
  }
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  lastPointerSec = nowSec;
}

function handleLeave() {
  hovered = false;
  highBoost = 0;
  lastPointerX = null;
  lastPointerY = null;
}

stage.addEventListener('pointerenter', handleEnter);
stage.addEventListener('pointermove', handleMove);
stage.addEventListener('pointerleave', handleLeave);

function stepPhysics(nowSec) {
  const dt = Math.min(0.05, Math.max(0.001, nowSec - lastFrameSec));
  lastFrameSec = nowSec;

  if (!hovered) {
    const decay = 1 - Math.exp(-dt * 6);
    currentShearMm += (0 - currentShearMm) * decay;
    currentDriftMm += (0 - currentDriftMm) * decay;
    currentAccelG += (0 - currentAccelG) * decay;
    if (Math.abs(currentShearMm) < 0.05) currentShearMm = 0;
    if (Math.abs(currentDriftMm) < 0.01) currentDriftMm = 0;
    if (Math.abs(currentAccelG) < 0.005) currentAccelG = 0;
    return;
  }

  if (reduced) {
    const targetMm = highBoost > 0.5 ? HIGH_SHEAR_MM : BASE_SHEAR_MM;
    currentShearMm = targetMm;
    currentDriftMm = targetMm * ISOLATION_RATIO;
    currentAccelG = highBoost > 0.5 ? 0.84 : 0.38;
    return;
  }

  const surgeElapsed = nowSec - surgeStartSec;
  if (highBoost > 0 && surgeElapsed > 1.8) {
    highBoost = Math.max(0, highBoost - dt * 0.25);
  }

  const hoverElapsed = nowSec - hoverStartSec;
  let targetShearMm;

  if (highBoost > 0.5 && surgeElapsed < 1.35) {
    // Sustained high-magnitude rightward excursion so the peak shear and 2 mm drift read clearly.
    const ramp = Math.min(1, surgeElapsed / 0.26);
    const eased = 1 - Math.pow(1 - ramp, 3);
    const microQuiver = Math.sin(nowSec * 22) * 1.4;
    targetShearMm = BASE_SHEAR_MM + (HIGH_SHEAR_MM - BASE_SHEAR_MM) * eased + microQuiver;
    phase = Math.PI * 0.5;
  } else {
    phase += dt * Math.PI * 2 * OSCILLATION_HZ;
    const amp = BASE_SHEAR_MM + (HIGH_SHEAR_MM - BASE_SHEAR_MM) * highBoost;
    // Smooth onset over first 0.2s, hitting rightward peak around 0.65-0.75s
    const onset = Math.min(1, hoverElapsed / 0.2);
    targetShearMm = Math.sin(phase) * amp * onset;
  }

  const follow = 1 - Math.exp(-dt * 11);
  currentShearMm += (targetShearMm - currentShearMm) * follow;

  const targetDrift = currentShearMm * ISOLATION_RATIO;
  currentDriftMm += (targetDrift - currentDriftMm) * (1 - Math.exp(-dt * 13));

  const targetAccel = (Math.abs(currentShearMm) / HIGH_SHEAR_MM) * 0.84;
  currentAccelG += (targetAccel - currentAccelG) * (1 - Math.exp(-dt * 8));
}

function drawConcreteTower(cx, baseY, towerW, towerH, driftPx) {
  const topY = baseY - towerH;
  const stories = 5;
  const storyH = towerH / stories;
  const x0 = cx - towerW / 2 + driftPx;

  // Plumb centerline reference behind tower
  ctx.save();
  ctx.strokeStyle = 'rgba(31, 34, 38, 0.22)';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(cx, topY - 46);
  ctx.lineTo(cx, baseY + 135);
  ctx.stroke();
  ctx.setLineDash([]);

  // Plumb tag at top
  ctx.fillStyle = '#575c63';
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PLUMB AXIS 0.0°', cx, topY - 54);

  // Roof accelerometer mast
  const mastX = cx + driftPx;
  ctx.strokeStyle = '#2d3138';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mastX, topY);
  ctx.lineTo(mastX, topY - 26);
  ctx.stroke();
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.arc(mastX, topY - 28, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Subtle drop shadow of tower onto upper transfer beam
  ctx.fillStyle = 'rgba(20, 22, 26, 0.09)';
  ctx.fillRect(x0 + 6, topY + 6, towerW, towerH);

  // Main precast concrete facade
  const grad = ctx.createLinearGradient(x0, topY, x0 + towerW, topY);
  grad.addColorStop(0, '#c8c6be');
  grad.addColorStop(0.55, '#d5d3cb');
  grad.addColorStop(1, '#b8b6ae');
  ctx.fillStyle = grad;
  ctx.fillRect(x0, topY, towerW, towerH);

  ctx.strokeStyle = '#363a40';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x0, topY, towerW, towerH);

  // 5 architectural concrete bays & recessed shadow windows
  const padX = 16;
  const cols = 4;
  const gap = 10;
  const bayW = (towerW - padX * 2 - gap * (cols - 1)) / cols;

  for (let s = 0; s < stories; s++) {
    const sy = topY + s * storyH;
    // Floor slab ledge
    ctx.fillStyle = '#a8a69e';
    ctx.fillRect(x0 - 3, sy, towerW + 6, 8);
    ctx.strokeStyle = '#474c54';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 - 3, sy, towerW + 6, 8);

    // Recessed glazing bays
    for (let c = 0; c < cols; c++) {
      const bx = x0 + padX + c * (bayW + gap);
      const by = sy + 16;
      const bh = storyH - 24;
      ctx.fillStyle = '#333840';
      ctx.fillRect(bx, by, bayW, bh);
      // Interior mullion highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(bx + 2, by + 2, bayW * 0.35, bh - 4);
    }

    // Subtle floor index
    ctx.fillStyle = '#5e636a';
    ctx.font = '600 9px "Inter Var", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`L${stories - s}`, x0 + towerW + 10, sy + storyH * 0.56);
  }

  // Heavy transfer slab directly above isolation bearings
  const slabH = 18;
  ctx.fillStyle = '#8f918d';
  ctx.fillRect(x0 - 14, baseY - slabH, towerW + 28, slabH);
  ctx.strokeStyle = '#2a2d33';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x0 - 14, baseY - slabH, towerW + 28, slabH);

  // Anchor bolts on transfer slab
  ctx.fillStyle = '#2a2d33';
  for (const offset of [-0.34, -0.22, 0.22, 0.34]) {
    ctx.beginPath();
    ctx.arc(cx + driftPx + towerW * offset, baseY - slabH / 2, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawIsolationBearing(topCx, topY, bottomCx, bottomY, bearingW) {
  const h = bottomY - topY;
  const halfW = bearingW / 2;
  const flangeH = 10;
  const coreTopY = topY + flangeH;
  const coreBotY = bottomY - flangeH;
  const coreH = coreBotY - coreTopY;

  ctx.save();

  // Safety-orange elastomer block sheared into a parallelogram
  ctx.beginPath();
  ctx.moveTo(topCx - halfW, coreTopY);
  ctx.lineTo(topCx + halfW, coreTopY);
  ctx.lineTo(bottomCx + halfW, coreBotY);
  ctx.lineTo(bottomCx - halfW, coreBotY);
  ctx.closePath();

  const rubberGrad = ctx.createLinearGradient(topCx - halfW, coreTopY, bottomCx + halfW, coreBotY);
  rubberGrad.addColorStop(0, '#ff6d33');
  rubberGrad.addColorStop(0.5, '#ff5214');
  rubberGrad.addColorStop(1, '#dc3c06');
  ctx.fillStyle = rubberGrad;
  ctx.fill();

  ctx.strokeStyle = '#26292e';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 5 internal horizontal steel reinforcing shims inside the sheared elastomer
  const shims = 5;
  ctx.strokeStyle = 'rgba(26, 29, 33, 0.65)';
  ctx.lineWidth = 2.4;
  for (let i = 1; i <= shims; i++) {
    const t = i / (shims + 1);
    const y = coreTopY + coreH * t;
    const cx = topCx + (bottomCx - topCx) * t;
    ctx.beginPath();
    ctx.moveTo(cx - halfW + 2, y);
    ctx.lineTo(cx + halfW - 2, y);
    ctx.stroke();
  }

  // Subtle side shear bulge highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(topCx - halfW + 4, coreTopY + 3);
  ctx.lineTo(bottomCx - halfW + 4, coreBotY - 3);
  ctx.stroke();

  // Top steel mounting flange (moves with tower)
  ctx.fillStyle = '#383d45';
  ctx.fillRect(topCx - halfW - 9, topY, bearingW + 18, flangeH);
  ctx.strokeStyle = '#1d2024';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(topCx - halfW - 9, topY, bearingW + 18, flangeH);

  // Bottom steel mounting flange (moves with shake plate)
  ctx.fillStyle = '#383d45';
  ctx.fillRect(bottomCx - halfW - 9, coreBotY, bearingW + 18, flangeH);
  ctx.strokeRect(bottomCx - halfW - 9, coreBotY, bearingW + 18, flangeH);

  // Flange bolts
  ctx.fillStyle = '#cfd2d6';
  for (const s of [-1, 1]) {
    ctx.fillRect(topCx + s * (halfW + 4) - 2, topY + 2, 4, 5);
    ctx.fillRect(bottomCx + s * (halfW + 4) - 2, coreBotY + 3, 4, 5);
  }

  ctx.restore();
}

function drawShakeTable(cx, plateY, plateW, plateH, shearPx, shearMm) {
  const px = cx + shearPx;

  ctx.save();

  // Fixed foundation bed & linear rail track
  const bedY = plateY + plateH + 10;
  const bedW = plateW + 220;
  ctx.fillStyle = '#bdbbb3';
  ctx.fillRect(cx - bedW / 2, bedY, bedW, 38);
  ctx.strokeStyle = '#3c4047';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - bedW / 2, bedY, bedW, 38);

  // Linear guide rail
  ctx.fillStyle = '#5c6169';
  ctx.fillRect(cx - bedW / 2 + 24, plateY + plateH + 2, bedW - 48, 8);

  // Hydraulic actuator on the left pushing the shake plate
  const cylX = cx - bedW / 2 + 12;
  const cylY = plateY + 6;
  const cylW = 74;
  const cylH = plateH - 12;

  // Chrome piston rod connecting cylinder to shake plate left edge
  const plateLeft = px - plateW / 2;
  ctx.fillStyle = '#cfd3d8';
  ctx.fillRect(cylX + cylW - 4, plateY + plateH / 2 - 5, Math.max(12, plateLeft - (cylX + cylW - 4)), 10);
  ctx.strokeStyle = '#3c4047';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(cylX + cylW - 4, plateY + plateH / 2 - 5, Math.max(12, plateLeft - (cylX + cylW - 4)), 10);

  // Actuator cylinder body
  ctx.fillStyle = '#2d3138';
  ctx.fillRect(cylX, cylY, cylW, cylH);
  ctx.strokeStyle = '#17191d';
  ctx.strokeRect(cylX, cylY, cylW, cylH);
  // Active load indicator strip on actuator
  ctx.fillStyle = Math.abs(shearMm) > 75 ? '#ff5a1f' : Math.abs(shearMm) > 8 ? '#f2a154' : '#5e646c';
  ctx.fillRect(cylX + 10, cylY + 7, 16, cylH - 14);

  // Moving machined steel shake plate
  const plateGrad = ctx.createLinearGradient(0, plateY, 0, plateY + plateH);
  plateGrad.addColorStop(0, '#5a6068');
  plateGrad.addColorStop(0.5, '#434850');
  plateGrad.addColorStop(1, '#31353b');
  ctx.fillStyle = plateGrad;
  ctx.fillRect(plateLeft, plateY, plateW, plateH);
  ctx.strokeStyle = '#1b1e22';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(plateLeft, plateY, plateW, plateH);

  // Label stamped on shake plate
  ctx.fillStyle = 'rgba(236, 234, 228, 0.8)';
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHAKE TABLE · LATERAL ACTUATOR', px, plateY + plateH / 2 + 3.5);

  // Graduated displacement ruler along the foundation bed
  const rulerY = bedY + 14;
  const pxPerMm = 0.85;
  ctx.strokeStyle = '#2c3036';
  ctx.fillStyle = '#2c3036';
  ctx.lineWidth = 1;
  ctx.font = '500 10px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  for (let mm = -120; mm <= 120; mm += 20) {
    const tx = cx + mm * pxPerMm;
    const major = mm % 60 === 0;
    ctx.beginPath();
    ctx.moveTo(tx, bedY);
    ctx.lineTo(tx, bedY + (major ? 12 : 7));
    ctx.stroke();
    if (major) {
      ctx.fillText(mm === 0 ? '0' : `${mm > 0 ? '+' : ''}${mm}`, tx, rulerY + 14);
    }
  }

  // Safety-orange displacement pointer attached to moving plate
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.moveTo(px, bedY - 1);
  ctx.lineTo(px - 7, bedY - 11);
  ctx.lineTo(px + 7, bedY - 11);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawDriftDial(dialX, dialY, radius, driftMm, roofX, roofY) {
  ctx.save();

  // Hairline leader from tower roof sensor to drift dial
  ctx.strokeStyle = 'rgba(31, 34, 38, 0.25)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(roofX + 8, roofY);
  ctx.lineTo(dialX - radius - 14, roofY);
  ctx.lineTo(dialX - radius - 4, dialY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Outer machined bezel
  ctx.beginPath();
  ctx.arc(dialX, dialY, radius + 7, 0, Math.PI * 2);
  ctx.fillStyle = '#33373e';
  ctx.fill();

  // Ivory-concrete dial face
  ctx.beginPath();
  ctx.arc(dialX, dialY, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#f2f0ea';
  ctx.fill();
  ctx.strokeStyle = '#1f2226';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Scale arc: 0 mm to 4 mm across 240 degrees (-210° to +30°)
  const startAng = (-210 * Math.PI) / 180;
  const endAng = (30 * Math.PI) / 180;
  const maxMm = 4;

  // Highlight band above 2 mm
  ctx.beginPath();
  ctx.arc(dialX, dialY, radius - 9, startAng + (endAng - startAng) * 0.5, endAng);
  ctx.strokeStyle = 'rgba(255, 90, 31, 0.24)';
  ctx.lineWidth = 7;
  ctx.stroke();

  // Tick marks & numbers
  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i <= 20; i++) {
    const frac = i / 20;
    const ang = startAng + frac * (endAng - startAng);
    const major = i % 5 === 0;
    const rOut = radius - 5;
    const rIn = major ? radius - 16 : radius - 11;
    ctx.strokeStyle = major ? '#1f2226' : '#747980';
    ctx.lineWidth = major ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(dialX + Math.cos(ang) * rIn, dialY + Math.sin(ang) * rIn);
    ctx.lineTo(dialX + Math.cos(ang) * rOut, dialY + Math.sin(ang) * rOut);
    ctx.stroke();

    if (major) {
      const val = (i / 5).toFixed(0);
      const rTxt = radius - 26;
      ctx.fillStyle = '#25292e';
      ctx.fillText(val, dialX + Math.cos(ang) * rTxt, dialY + Math.sin(ang) * rTxt);
    }
  }

  // Dial title
  ctx.fillStyle = '#62676f';
  ctx.font = '600 9px "Inter Var", sans-serif';
  ctx.fillText('ROOF DRIFT', dialX, dialY - 14);

  // Needle
  const clampedMm = Math.min(maxMm, Math.abs(driftMm));
  const needleAng = startAng + (clampedMm / maxMm) * (endAng - startAng);
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(dialX - Math.cos(needleAng) * 12, dialY - Math.sin(needleAng) * 12);
  ctx.lineTo(dialX + Math.cos(needleAng) * (radius - 13), dialY + Math.sin(needleAng) * (radius - 13));
  ctx.stroke();

  // Center hub
  ctx.beginPath();
  ctx.arc(dialX, dialY, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#1f2226';
  ctx.fill();

  // Digital readout inside lower dial
  ctx.fillStyle = '#1a1d21';
  ctx.font = '700 15px "Inter Var", sans-serif';
  ctx.fillText(`${clampedMm.toFixed(1)} mm`, dialX, dialY + 28);

  ctx.restore();
}

function updateDom() {
  const absDrift = Math.abs(currentDriftMm);
  accelEl.textContent = `${currentAccelG.toFixed(2)} g`;
  const sign = currentShearMm > 0.5 ? '+' : currentShearMm < -0.5 ? '−' : '';
  shearEl.textContent = `${sign}${Math.round(Math.abs(currentShearMm))} mm`;
  driftEl.textContent = `${absDrift.toFixed(1)} mm`;

  const isHigh = highBoost > 0.5 && hovered;
  accelEl.classList.toggle('hot', isHigh);
  shearEl.classList.toggle('hot', isHigh);
  badgeEl.classList.toggle('live', hovered);
  stateEl.textContent = !hovered ? 'Standby' : isHigh ? 'High Magnitude' : 'Shake Active';

  const bearingH = 68;
  const shearPx = currentShearMm * 0.85;
  const angleDeg = (Math.atan2(Math.abs(shearPx), bearingH) * 180) / Math.PI;
  angleEl.textContent = `Bearing Shear ${angleDeg.toFixed(1)}°`;
}

function render(nowMs) {
  const nowSec = nowMs / 1000;
  stepPhysics(nowSec);

  ctx.clearRect(0, 0, width, height);

  // Proportional rig layout keeping full clearance from edges at 1280x720
  const cx = Math.round(width * 0.43);
  const towerW = Math.min(252, Math.round(width * 0.31));
  const towerH = Math.min(342, Math.round(height * 0.5));
  const bearingH = 72;
  const plateH = 34;

  const baseY = Math.round(height * 0.67);
  const plateY = baseY + bearingH;
  const pxPerMm = 0.85;
  const shearPx = currentShearMm * pxPerMm;
  const driftPx = currentDriftMm * 0.9; // visually plumb (<= ~2px)

  // Draw shake table & foundation
  drawShakeTable(cx, plateY, towerW + 84, plateH, shearPx, currentShearMm);

  // Draw two fat safety-orange rubber isolation bearings
  const bearingOffset = towerW * 0.31;
  const bearingW = 74;
  drawIsolationBearing(cx + driftPx - bearingOffset, baseY, cx + shearPx - bearingOffset, plateY, bearingW);
  drawIsolationBearing(cx + driftPx + bearingOffset, baseY, cx + shearPx + bearingOffset, plateY, bearingW);

  // Draw concrete model tower above bearings
  drawConcreteTower(cx, baseY, towerW, towerH, driftPx);

  // Draw analog roof drift dial in upper-right clear zone
  const dialR = Math.min(72, Math.round(width * 0.088));
  const dialX = Math.min(width - dialR - 28, Math.round(width * 0.84));
  const dialY = Math.round(height * 0.25);
  drawDriftDial(dialX, dialY, dialR, currentDriftMm, cx + driftPx, baseY - towerH - 28);

  updateDom();
  requestAnimationFrame(render);
}

resize();
window.addEventListener('resize', resize);
document.fonts.ready.then(() => {
  requestAnimationFrame(render);
});
