/**
 * Factory Robot Arm Pick & Place.
 * A two-jointed industrial robot arm solved with exact 2-link analytical inverse kinematics
 * picks machined parts from an elevated infeed chute and stacks them smoothly onto a four-
 * slot shipping pallet, complete with self-leveling parallel gripper jaws and live joint arcs.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 2.6; // seconds per single pick-and-place transfer
const SLOTS = 4; // parts stacked onto the pallet (2 columns x 2 tiers) before index clear
const LINK_1 = 238; // upper boom length in px at 1280x720
const LINK_2 = 216; // forearm length in px at 1280x720
const PART_W = 54; // billet width in px at 1280x720
const PART_H = 34; // billet height in px at 1280x720
const WARMUP = 0.55; // seconds into the first transfer on load
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const j1El = document.querySelector('[data-j1]');
const j2El = document.querySelector('[data-j2]');
const gripEl = document.querySelector('[data-grip]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let unit = 1;
let cell = { baseX: 590, floorY: 590, shoulderY: 468, pickX: 730, pickY: 492, palletX: 930 };
let bgGlow = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));

  const side = width >= 900;
  cell.baseX = side ? Math.round(width * 0.47) : Math.round(width * 0.18);
  cell.floorY = Math.round(height * 0.82);
  cell.shoulderY = Math.round(cell.floorY - 122 * unit);
  cell.pickX = Math.round(cell.baseX + 135 * unit);
  cell.pickY = Math.round(cell.floorY - 102 * unit);
  cell.palletX = Math.round(cell.baseX + 335 * unit);

  bgGlow = ctx.createRadialGradient(cell.baseX + 180 * unit, cell.floorY - 220 * unit, 20, cell.baseX + 180 * unit, cell.floorY - 180 * unit, Math.max(width, height) * 0.52);
  bgGlow.addColorStop(0, 'rgba(242, 106, 33, 0.14)');
  bgGlow.addColorStop(0.55, 'rgba(94, 194, 198, 0.06)');
  bgGlow.addColorStop(1, 'rgba(16, 18, 22, 0)');
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function slotPosition(slotIdx) {
  const col = slotIdx % 2;
  const row = Math.floor(slotIdx / 2);
  const pw = PART_W * unit;
  const ph = PART_H * unit;
  return {
    x: cell.palletX + (col === 0 ? -pw * 0.62 : pw * 0.62),
    y: cell.floorY - 22 * unit - ph * 0.5 - row * (ph + 2 * unit),
  };
}

// Analytical elbow-up 2-link inverse kinematics from shoulder to wrist
function solveIK(sx, sy, tx, ty, l1, l2) {
  const dx = tx - sx;
  const dy = ty - sy;
  const minD = Math.abs(l1 - l2) + 8;
  const maxD = l1 + l2 - 4;
  const d = clamp(Math.hypot(dx, dy), minD, maxD);
  const phi = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const alpha = Math.acos(cosA);
  const theta1 = phi - alpha; // elbow-up for right-hand workcell
  const ex = sx + Math.cos(theta1) * l1;
  const ey = sy + Math.sin(theta1) * l1;
  const theta2 = Math.atan2(ty - ey, tx - ex) - theta1;
  return { ex, ey, wx: sx + (dx / (Math.hypot(dx, dy) || 1)) * d, wy: sy + (dy / (Math.hypot(dx, dy) || 1)) * d, theta1, theta2 };
}

function drawPart(x, y, accent) {
  const pw = PART_W * unit;
  const ph = PART_H * unit;
  ctx.save();
  ctx.translate(x, y);

  // Machined metallic billet block
  ctx.fillStyle = accent ? '#5ec2c6' : '#c9d3df';
  ctx.strokeStyle = '#101216';
  ctx.lineWidth = 1.6 * unit;
  ctx.beginPath();
  ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 4 * unit);
  ctx.fill();
  ctx.stroke();

  // Top specular bevel & center alignment slot
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.fillRect(-pw / 2 + 4 * unit, -ph / 2 + 3 * unit, pw - 8 * unit, 5 * unit);
  ctx.fillStyle = '#1b222c';
  ctx.fillRect(-10 * unit, -3 * unit, 20 * unit, 6 * unit);
  ctx.restore();
}

function drawLink(x1, y1, x2, y2, w1, w2, color) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);

  // Tapered cast industrial arm boom
  ctx.beginPath();
  ctx.moveTo(0, -w1 / 2);
  ctx.lineTo(len, -w2 / 2);
  ctx.arc(len, 0, w2 / 2, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(0, w1 / 2);
  ctx.arc(0, 0, w1 / 2, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.8 * unit;
  ctx.strokeStyle = '#1a1e26';
  ctx.stroke();

  // Recessed structural slot & dark cable trim
  ctx.fillStyle = 'rgba(16, 18, 22, 0.28)';
  ctx.beginPath();
  ctx.roundRect(w1 * 0.55, -w2 * 0.2, len - w1 * 0.55 - w2 * 0.55, w2 * 0.4, 4 * unit);
  ctx.fill();

  ctx.restore();
}

function render(now) {
  const t = now + WARMUP;
  const totalCycles = Math.floor(t / CYCLE);
  const slot = totalCycles % SLOTS;
  const u = (t % CYCLE) / CYCLE; // 0..1 within current transfer

  const pw = PART_W * unit;
  const ph = PART_H * unit;
  const gripOffset = ph * 0.5 + 22 * unit; // wrist height above part center
  const pickPos = { x: cell.pickX, y: cell.pickY - ph * 0.5 };
  const placePos = slotPosition(slot);

  const pickWrist = { x: pickPos.x, y: pickPos.y - gripOffset };
  const placeWrist = { x: placePos.x, y: placePos.y - gripOffset };
  const liftY = cell.shoulderY - 145 * unit;

  // Compute smooth end-effector trajectory & gripper state
  let wx = pickWrist.x;
  let wy = pickWrist.y;
  let gripClose = 0; // 0 open, 1 closed
  let holding = false;
  let placedNow = false;
  let gripLabel = 'OPEN';

  if (u < 0.14) {
    // Descend cleanly onto incoming part
    const p = smooth(u / 0.14);
    wx = pickWrist.x;
    wy = lerp(pickWrist.y - 54 * unit, pickWrist.y, p);
    gripClose = 0;
    gripLabel = 'APPROACH';
  } else if (u < 0.24) {
    // Clamp parallel jaws shut
    const p = smooth((u - 0.14) / 0.1);
    wx = pickWrist.x;
    wy = pickWrist.y;
    gripClose = p;
    holding = p > 0.5;
    gripLabel = 'CLAMP';
  } else if (u < 0.62) {
    // Lift & arc smoothly across workcell to target pallet slot
    const p = smooth((u - 0.24) / 0.38);
    wx = lerp(pickWrist.x, placeWrist.x, p);
    const arc = Math.sin(p * Math.PI) * 120 * unit;
    wy = lerp(pickWrist.y, placeWrist.y, p) - arc;
    gripClose = 1;
    holding = true;
    gripLabel = 'TRANSIT';
  } else if (u < 0.72) {
    // Open jaws to seat part onto pallet
    const p = smooth((u - 0.62) / 0.1);
    wx = placeWrist.x;
    wy = placeWrist.y;
    gripClose = 1 - p;
    holding = p < 0.45;
    placedNow = p >= 0.45;
    gripLabel = 'RELEASE';
  } else {
    // Retract and return over arc back above infeed pick point
    const p = smooth((u - 0.72) / 0.28);
    wx = lerp(placeWrist.x, pickWrist.x, p);
    const arc = Math.sin(p * Math.PI) * 95 * unit;
    wy = lerp(placeWrist.y, pickWrist.y - 54 * unit, p) - arc;
    gripClose = 0;
    placedNow = true;
    gripLabel = 'RETURN';
  }

  const l1 = LINK_1 * unit;
  const l2 = LINK_2 * unit;
  const ik = solveIK(cell.baseX, cell.shoulderY, wx, wy, l1, l2);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  // Subtle industrial workcell blueprint grid & safety floor stripe
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  const grid = 44 * unit;
  for (let gx = cell.baseX - grid * 2; gx < width; gx += grid) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, cell.floorY);
    ctx.stroke();
  }
  for (let gy = grid; gy < cell.floorY; gy += grid) {
    ctx.beginPath();
    ctx.moveTo(cell.baseX - grid * 2, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }
  // Floor deck line
  ctx.strokeStyle = 'rgba(240, 238, 233, 0.22)';
  ctx.lineWidth = 2 * unit;
  ctx.beginPath();
  ctx.moveTo(cell.baseX - 95 * unit, cell.floorY);
  ctx.lineTo(width - 36 * unit, cell.floorY);
  ctx.stroke();
  ctx.restore();

  // Faint dashed transit arc preview from pick to current target slot
  ctx.save();
  ctx.strokeStyle = 'rgba(94, 194, 198, 0.26)';
  ctx.lineWidth = 1.4 * unit;
  ctx.setLineDash([5 * unit, 6 * unit]);
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const p = i / 24;
    const ax = lerp(pickWrist.x, placeWrist.x, p);
    const ay = lerp(pickWrist.y, placeWrist.y, p) - Math.sin(p * Math.PI) * 120 * unit;
    if (i === 0) ctx.moveTo(ax, ay);
    else ctx.lineTo(ax, ay);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Left infeed station pedestal & roller top
  const feedW = 92 * unit;
  ctx.fillStyle = '#1b2029';
  ctx.strokeStyle = '#384150';
  ctx.lineWidth = 1.6 * unit;
  ctx.beginPath();
  ctx.roundRect(cell.pickX - feedW / 2, cell.pickY, feedW, cell.floorY - cell.pickY, 4 * unit);
  ctx.fill();
  ctx.stroke();
  ctx.font = `500 ${Math.round(10 * unit)}px ${MONO}`;
  ctx.fillStyle = '#7c8594';
  ctx.textAlign = 'center';
  ctx.fillText('INFEED', cell.pickX, cell.floorY + 20 * unit);

  // Right shipping pallet tray base
  const palW = pw * 2.55;
  ctx.fillStyle = '#252b36';
  ctx.strokeStyle = '#535e70';
  ctx.lineWidth = 1.6 * unit;
  ctx.beginPath();
  ctx.roundRect(cell.palletX - palW / 2, cell.floorY - 22 * unit, palW, 22 * unit, 3 * unit);
  ctx.fill();
  ctx.stroke();
  // Pallet forklift notches
  ctx.fillStyle = '#101216';
  ctx.fillRect(cell.palletX - palW * 0.34, cell.floorY - 12 * unit, palW * 0.22, 12 * unit);
  ctx.fillRect(cell.palletX + palW * 0.12, cell.floorY - 12 * unit, palW * 0.22, 12 * unit);
  ctx.fillStyle = '#7c8594';
  ctx.fillText(`PALLET · ${slot + (placedNow ? 1 : 0)}/${SLOTS}`, cell.palletX, cell.floorY + 20 * unit);

  // Parts already placed on pallet
  const placedCount = slot + (placedNow ? 1 : 0);
  for (let i = 0; i < placedCount; i++) {
    const sp = slotPosition(i);
    drawPart(sp.x, sp.y, i % 2 === 0);
  }

  // Waiting part on infeed table (reappears smoothly while arm returns)
  if (!holding && !placedNow) {
    drawPart(pickPos.x, pickPos.y, slot % 2 === 0);
  } else if (u > 0.78) {
    const slideIn = smooth((u - 0.78) / 0.22);
    drawPart(pickPos.x, lerp(pickPos.y + 18 * unit, pickPos.y, slideIn), (slot + 1) % 2 === 0);
  }

  // Robot bolted base & shoulder turret
  ctx.fillStyle = '#222833';
  ctx.strokeStyle = '#4c5566';
  ctx.lineWidth = 1.8 * unit;
  ctx.beginPath();
  ctx.moveTo(cell.baseX - 46 * unit, cell.floorY);
  ctx.lineTo(cell.baseX - 34 * unit, cell.shoulderY + 8 * unit);
  ctx.lineTo(cell.baseX + 34 * unit, cell.shoulderY + 8 * unit);
  ctx.lineTo(cell.baseX + 46 * unit, cell.floorY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Safety orange shoulder collar
  ctx.fillStyle = '#f26a21';
  ctx.fillRect(cell.baseX - 32 * unit, cell.floorY - 16 * unit, 64 * unit, 8 * unit);

  // Subtle angle-arc telemetry right at shoulder J1
  ctx.save();
  ctx.beginPath();
  ctx.arc(cell.baseX, cell.shoulderY, 46 * unit, Math.min(0, ik.theta1), Math.max(0, ik.theta1));
  ctx.strokeStyle = 'rgba(242, 106, 33, 0.45)';
  ctx.lineWidth = 2 * unit;
  ctx.stroke();
  ctx.restore();

  // Upper boom (J1 -> J2) and Forearm (J2 -> Wrist)
  drawLink(cell.baseX, cell.shoulderY, ik.ex, ik.ey, 34 * unit, 26 * unit, '#f26a21');
  drawLink(ik.ex, ik.ey, ik.wx, ik.wy, 24 * unit, 16 * unit, '#d8dee8');

  // Servo joint housings (Shoulder & Elbow)
  for (const [jx, jy, jr] of [
    [cell.baseX, cell.shoulderY, 22 * unit],
    [ik.ex, ik.ey, 17 * unit],
  ]) {
    ctx.beginPath();
    ctx.arc(jx, jy, jr, 0, Math.PI * 2);
    ctx.fillStyle = '#1d232d';
    ctx.fill();
    ctx.lineWidth = 2.4 * unit;
    ctx.strokeStyle = '#cfd5df';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(jx, jy, jr * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = '#f26a21';
    ctx.fill();
  }

  // Self-leveling pneumatic parallel gripper at wrist
  const jawGap = lerp(pw * 0.56 + 10 * unit, pw * 0.5 + 1 * unit, gripClose);
  ctx.save();
  ctx.translate(ik.wx, ik.wy);
  // Wrist hub & crossbar
  ctx.fillStyle = '#252c38';
  ctx.strokeStyle = '#cfd5df';
  ctx.lineWidth = 1.6 * unit;
  ctx.beginPath();
  ctx.arc(0, 0, 10 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#cfd5df';
  ctx.beginPath();
  ctx.roundRect(-jawGap - 6 * unit, 8 * unit, (jawGap + 6 * unit) * 2, 10 * unit, 3 * unit);
  ctx.fill();

  // Left & right gripping fingers
  ctx.fillStyle = '#f26a21';
  ctx.strokeStyle = '#101216';
  ctx.lineWidth = 1.4 * unit;
  ctx.beginPath();
  ctx.roundRect(-jawGap - 6 * unit, 16 * unit, 8 * unit, 28 * unit, 2 * unit);
  ctx.roundRect(jawGap - 2 * unit, 16 * unit, 8 * unit, 28 * unit, 2 * unit);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Held billet moving inside the gripper jaws
  if (holding) {
    drawPart(ik.wx, ik.wy + gripOffset, slot % 2 === 0);
  }

  // Update DOM telemetry
  const deg1 = ((-ik.theta1 * 180) / Math.PI).toFixed(1);
  const deg2 = ((ik.theta2 * 180) / Math.PI).toFixed(1);
  j1El.textContent = `${deg1}°`;
  j2El.textContent = `${deg2}°`;
  gripEl.textContent = gripLabel;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
