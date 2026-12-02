/**
 * Verlet ragdoll settling across stepped studio plinths.
 *
 * A 12-joint articulated mannequin is simulated using Verlet integration, hard bone distance
 * links, soft anatomical posture braces, and AABB plinth collision with surface friction.
 * After tumbling and settling, the figure automatically drops again on a slow studio cycle,
 * and visitors can drag any joint interactively.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 1040; // downward acceleration in px/s^2
const AIR_DAMPING = 0.996; // velocity retention in mid-air
const FRICTION = 0.78; // horizontal sliding friction on plinths and floor
const BOUNCE = 0.26; // vertical restitution on impact
const CONSTRAINT_ITERS = 12; // relaxation passes per physics step
const CYCLE_SECONDS = 4.6; // seconds before auto-dropping the figure again
const SUBSTEP = 1 / 120; // fixed integration timestep in seconds
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const speedEl = document.querySelector('[data-speed]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let scale = 1;
let floorY = 600;
let plinths = [];

// Joint indices:
// 0: head, 1: neck, 2: chest, 3: pelvis,
// 4: lElbow, 5: lHand, 6: rElbow, 7: rHand,
// 8: lKnee, 9: lFoot, 10: rKnee, 11: rFoot
const joints = [];
const bones = [];
const braces = [];

// Visual capsule limb definitions [a, b, thickness, shade].
const LIMBS = [
  [1, 4, 11, '#b68658'],
  [4, 5, 9, '#c6986a'],
  [3, 8, 15, '#ae7d50'],
  [8, 9, 12, '#be8e5f'],
  [3, 2, 23, '#c89b6e'],
  [2, 1, 18, '#d4a97d'],
  [3, 10, 15, '#c49566'],
  [10, 11, 12, '#d5ab7f'],
  [1, 6, 11, '#cb9e70'],
  [6, 7, 9, '#dab389'],
];

const TRAIL_LEN = 16;
const trailX = new Float32Array(TRAIL_LEN);
const trailY = new Float32Array(TRAIL_LEN);
let trailHead = 0;
let trailCount = 0;

let cycleClock = 0;
let accumulator = 0;
let lastFrameMs = 0;
let draggedJoint = -1;
let pointerX = 0;
let pointerY = 0;

function addJoint(x, y, r, mass = 1) {
  const idx = joints.length;
  joints.push({ x, y, px: x, py: y, r, mass });
  return idx;
}

function addBone(a, b, stiffness = 1) {
  const dx = joints[b].x - joints[a].x;
  const dy = joints[b].y - joints[a].y;
  bones.push({ a, b, rest: Math.hypot(dx, dy), stiffness });
}

function addBrace(a, b, minRatio, maxRatio, stiffness = 0.25) {
  const dx = joints[b].x - joints[a].x;
  const dy = joints[b].y - joints[a].y;
  const d = Math.hypot(dx, dy);
  braces.push({ a, b, min: d * minRatio, max: d * maxRatio, stiffness });
}

function spawnRagdoll() {
  joints.length = 0;
  bones.length = 0;
  braces.length = 0;
  trailCount = 0;
  trailHead = 0;
  cycleClock = 0;

  const s = scale;
  const cx = width >= 860 ? width * 0.56 : width * 0.48;
  const topY = height * 0.13;

  // Build upright articulated mannequin template.
  addJoint(cx, topY, 17 * s, 1.2); // 0 head
  addJoint(cx, topY + 26 * s, 8 * s, 1.0); // 1 neck
  addJoint(cx, topY + 54 * s, 14 * s, 1.6); // 2 chest
  addJoint(cx, topY + 92 * s, 14 * s, 1.7); // 3 pelvis

  addJoint(cx - 34 * s, topY + 46 * s, 7 * s, 0.75); // 4 lElbow
  addJoint(cx - 64 * s, topY + 34 * s, 7 * s, 0.6); // 5 lHand
  addJoint(cx + 36 * s, topY + 42 * s, 7 * s, 0.75); // 6 rElbow
  addJoint(cx + 68 * s, topY + 26 * s, 7 * s, 0.6); // 7 rHand

  addJoint(cx - 22 * s, topY + 138 * s, 8 * s, 0.9); // 8 lKnee
  addJoint(cx - 32 * s, topY + 184 * s, 8 * s, 0.75); // 9 lFoot
  addJoint(cx + 24 * s, topY + 136 * s, 8 * s, 0.9); // 10 rKnee
  addJoint(cx + 38 * s, topY + 182 * s, 8 * s, 0.75); // 11 rFoot

  // Structural skeleton links.
  addBone(0, 1, 1);
  addBone(1, 2, 1);
  addBone(2, 3, 1);
  addBone(1, 4, 1);
  addBone(4, 5, 1);
  addBone(1, 6, 1);
  addBone(6, 7, 1);
  addBone(3, 8, 1);
  addBone(8, 9, 1);
  addBone(3, 10, 1);
  addBone(10, 11, 1);

  // Soft anatomical posture braces so torso/neck stay cohesive while limbs flex naturally.
  addBrace(0, 2, 0.82, 1.08, 0.5);
  addBrace(1, 3, 0.88, 1.05, 0.65);
  addBrace(0, 3, 0.76, 1.06, 0.35);
  addBrace(4, 6, 0.45, 1.35, 0.14);
  addBrace(8, 10, 0.38, 1.55, 0.12);
  addBrace(1, 5, 0.35, 1.02, 0.12);
  addBrace(1, 7, 0.35, 1.02, 0.12);
  addBrace(3, 9, 0.42, 1.02, 0.14);
  addBrace(3, 11, 0.42, 1.02, 0.14);

  // Tilt slightly and impart an initial forward tumble toward the stepped plinths.
  const tilt = -0.34;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const pivotX = joints[2].x;
  const pivotY = joints[2].y;

  for (let i = 0; i < joints.length; i++) {
    const j = joints[i];
    const rx = j.x - pivotX;
    const ry = j.y - pivotY;
    j.x = pivotX + rx * cos - ry * sin;
    j.y = pivotY + rx * sin + ry * cos;

    // Initial forward velocity + gentle spin so it arcs cleanly onto the first plinth edge.
    const vx = (155 * s + -ry * 1.45) * SUBSTEP;
    const vy = (20 * s + rx * 1.45) * SUBSTEP;
    j.px = j.x - vx;
    j.py = j.y - vy;
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  scale = Math.max(0.76, Math.min(1.18, Math.min(width / 1280, height / 720)));
  floorY = Math.round(height * 0.87);

  const stageLeft = width >= 860 ? width * 0.41 : width * 0.16;
  plinths = [
    // Upper studio step where the ragdoll strikes and tumbles over the right edge.
    {
      x: Math.round(stageLeft),
      y: Math.round(height * 0.54),
      w: Math.round(width * 0.2),
      h: Math.round(floorY - height * 0.54),
      shade: '#ded6c7',
      top: '#f4efe6',
    },
    // Mid studio plinth where the torso drapes and settles.
    {
      x: Math.round(stageLeft + width * 0.2),
      y: Math.round(height * 0.7),
      w: Math.round(width * 0.19),
      h: Math.round(floorY - height * 0.7),
      shade: '#d4cab9',
      top: '#efe9dd',
    },
  ];

  spawnRagdoll();
}

function resolveBox(j, bx, by, bw, bh) {
  const closestX = Math.max(bx, Math.min(j.x, bx + bw));
  const closestY = Math.max(by, Math.min(j.y, by + bh));
  const dx = j.x - closestX;
  const dy = j.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq < j.r * j.r) {
    const vx = j.x - j.px;
    const vy = j.y - j.py;

    if (distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;
      const pen = j.r - dist;
      j.x += nx * pen;
      j.y += ny * pen;

      const vn = vx * nx + vy * ny;
      if (vn < 0) {
        const tx = -ny;
        const ty = nx;
        const vt = (vx * tx + vy * ty) * FRICTION;
        const vnNew = -vn * BOUNCE;
        j.px = j.x - (tx * vt + nx * vnNew);
        j.py = j.y - (ty * vt + ny * vnNew);
      }
    } else {
      // Deep inside box fallback: push to top face.
      j.y = by - j.r;
      j.px = j.x - vx * FRICTION;
      j.py = j.y + Math.abs(vy) * BOUNCE;
    }
  }
}

function stepPhysics(dt) {
  cycleClock += dt;
  if (draggedJoint === -1 && cycleClock >= CYCLE_SECONDS) {
    spawnRagdoll();
    return;
  }

  const dt2 = dt * dt;
  for (let i = 0; i < joints.length; i++) {
    const j = joints[i];
    if (i === draggedJoint) {
      j.px = j.x;
      j.py = j.y;
      j.x += (pointerX - j.x) * 0.45;
      j.y += (pointerY - j.y) * 0.45;
      continue;
    }
    const vx = (j.x - j.px) * AIR_DAMPING;
    const vy = (j.y - j.py) * AIR_DAMPING;
    j.px = j.x;
    j.py = j.y;
    j.x += vx;
    j.y += vy + GRAVITY * dt2;
  }

  for (let iter = 0; iter < CONSTRAINT_ITERS; iter++) {
    for (let i = 0; i < bones.length; i++) {
      const l = bones[i];
      const a = joints[l.a];
      const b = joints[l.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = ((dist - l.rest) / dist) * l.stiffness;
      const sum = a.mass + b.mass;
      const wa = l.a === draggedJoint ? 0 : b.mass / sum;
      const wb = l.b === draggedJoint ? 0 : a.mass / sum;
      a.x += dx * diff * wa;
      a.y += dy * diff * wa;
      b.x -= dx * diff * wb;
      b.y -= dy * diff * wb;
    }

    for (let i = 0; i < braces.length; i++) {
      const br = braces[i];
      const a = joints[br.a];
      const b = joints[br.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      let target = dist;
      if (dist < br.min) target = br.min;
      else if (dist > br.max) target = br.max;
      else continue;
      const diff = ((dist - target) / dist) * br.stiffness;
      a.x += dx * diff * 0.5;
      a.y += dy * diff * 0.5;
      b.x -= dx * diff * 0.5;
      b.y -= dy * diff * 0.5;
    }

    const leftWall = width >= 860 ? width * 0.34 : 24;
    const rightWall = width - 24;
    for (let i = 0; i < joints.length; i++) {
      const j = joints[i];
      for (let p = 0; p < plinths.length; p++) {
        const pl = plinths[p];
        resolveBox(j, pl.x, pl.y, pl.w, pl.h);
      }

      if (j.y + j.r > floorY) {
        const vx = j.x - j.px;
        const vy = j.y - j.py;
        j.y = floorY - j.r;
        j.px = j.x - vx * FRICTION;
        j.py = j.y + Math.abs(vy) * BOUNCE;
      }
      if (j.x - j.r < leftWall) {
        j.x = leftWall + j.r;
      } else if (j.x + j.r > rightWall) {
        j.x = rightWall - j.r;
      }
      if (j.y - j.r < 12) {
        j.y = 12 + j.r;
      }
    }
  }
}

function recordTrail() {
  const chest = joints[2];
  trailX[trailHead] = chest.x;
  trailY[trailHead] = chest.y;
  trailHead = (trailHead + 1) % TRAIL_LEN;
  if (trailCount < TRAIL_LEN) trailCount++;
}

function drawCapsule(ax, ay, bx, by, thickness, fill) {
  const angle = Math.atan2(by - ay, bx - ax);
  const len = Math.hypot(bx - ax, by - ay);
  const r = thickness * 0.5 * scale;

  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.roundRect(-r * 0.35, -r, len + r * 0.7, r * 2, r);
  ctx.fillStyle = fill;
  ctx.fill();

  // Warm studio top highlight along limb edge.
  ctx.strokeStyle = 'rgba(255, 248, 236, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(r * 0.4, -r * 0.55);
  ctx.lineTo(Math.max(r * 0.4, len - r * 0.4), -r * 0.55);
  ctx.stroke();

  // Crisp drafting ink outline.
  ctx.strokeStyle = 'rgba(25, 24, 21, 0.52)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-r * 0.35, -r, len + r * 0.7, r * 2, r);
  ctx.stroke();
  ctx.restore();
}

function surfaceBeneath(x, y) {
  let surfaceY = floorY;
  for (let p = 0; p < plinths.length; p++) {
    const pl = plinths[p];
    if (x >= pl.x && x <= pl.x + pl.w && y <= pl.y + 8) {
      surfaceY = Math.min(surfaceY, pl.y);
    }
  }
  return surfaceY;
}

function render() {
  ctx.clearRect(0, 0, width, height);

  // Subtle architectural elevation grid behind the plinth stage.
  const gridLeft = width >= 860 ? Math.round(width * 0.35) : 32;
  ctx.strokeStyle = 'rgba(25, 24, 21, 0.055)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = gridLeft; x < width - 24; x += 64) {
    ctx.moveTo(x + 0.5, 48);
    ctx.lineTo(x + 0.5, floorY);
  }
  for (let y = floorY - 64; y > 48; y -= 64) {
    ctx.moveTo(gridLeft, y + 0.5);
    ctx.lineTo(width - 24, y + 0.5);
  }
  ctx.stroke();

  // Stepped studio plinths.
  for (let i = 0; i < plinths.length; i++) {
    const pl = plinths[i];
    ctx.fillStyle = pl.shade;
    ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
    ctx.fillStyle = pl.top;
    ctx.fillRect(pl.x, pl.y, pl.w, 10);
    ctx.strokeStyle = 'rgba(25, 24, 21, 0.24)';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(pl.x + 0.5, pl.y + 0.5, pl.w - 1, pl.h - 1);
  }

  // Studio floor datum line.
  ctx.fillStyle = '#d9d0c0';
  ctx.fillRect(0, floorY, width, height - floorY);
  ctx.strokeStyle = 'rgba(25, 24, 21, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, floorY + 0.5);
  ctx.lineTo(width, floorY + 0.5);
  ctx.stroke();

  // Soft cast shadows beneath chest, pelvis, head and feet.
  const shadowJoints = [0, 2, 3, 9, 11];
  for (let i = 0; i < shadowJoints.length; i++) {
    const j = joints[shadowJoints[i]];
    const sy = surfaceBeneath(j.x, j.y);
    const dist = Math.max(0, sy - (j.y + j.r));
    const factor = Math.max(0.22, 1 - dist / 280);
    ctx.fillStyle = `rgba(25, 24, 21, ${(0.22 * factor).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(j.x, sy - 1.5, j.r * 1.45 * factor, 4.2 * factor, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dashed trajectory ribbon behind torso.
  if (trailCount > 2) {
    ctx.save();
    ctx.strokeStyle = 'rgba(189, 70, 39, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    for (let s = 0; s < trailCount; s++) {
      const idx = (trailHead - 1 - s + TRAIL_LEN) % TRAIL_LEN;
      if (s === 0) ctx.moveTo(trailX[idx], trailY[idx]);
      else ctx.lineTo(trailX[idx], trailY[idx]);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Articulated wooden capsule limbs.
  for (let i = 0; i < LIMBS.length; i++) {
    const [aIdx, bIdx, thick, color] = LIMBS[i];
    const a = joints[aIdx];
    const b = joints[bIdx];
    drawCapsule(a.x, a.y, b.x, b.y, thick, color);
  }

  // Turned wooden head sphere with subtle charcoal collar accent.
  const head = joints[0];
  const neck = joints[1];
  const headAngle = Math.atan2(head.y - neck.y, head.x - neck.x);
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(headAngle);
  ctx.fillStyle = '#dcb58c';
  ctx.beginPath();
  ctx.ellipse(0, 0, head.r * 1.06, head.r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(25, 24, 21, 0.56)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Subtle geometric face meridian line.
  ctx.strokeStyle = 'rgba(25, 24, 21, 0.25)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -head.r * 0.85);
  ctx.lineTo(0, head.r * 0.85);
  ctx.stroke();
  ctx.restore();

  // Terracotta brass articulation pin caps at every joint.
  for (let i = 1; i < joints.length; i++) {
    const j = joints[i];
    const pinR = (i === 2 || i === 3 ? 4.5 : 3.4) * scale;
    ctx.fillStyle = '#bd4627';
    ctx.beginPath();
    ctx.arc(j.x, j.y, pinR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#191815';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Telemetry readout.
  let avgSpeed = 0;
  for (let i = 0; i < joints.length; i++) {
    avgSpeed += Math.hypot(joints[i].x - joints[i].px, joints[i].y - joints[i].py) / SUBSTEP;
  }
  avgSpeed /= joints.length;
  const metersPerSec = avgSpeed / 120;
  speedEl.textContent = `${metersPerSec.toFixed(1)} m/s`;
  phaseEl.textContent =
    draggedJoint >= 0
      ? 'Dragging'
      : metersPerSec > 1.8
        ? 'Tumbling'
        : metersPerSec > 0.25
          ? 'Settling'
          : 'At Rest';
}

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  pointerX = e.clientX - rect.left;
  pointerY = e.clientY - rect.top;
  let best = -1;
  let bestD = 54;
  for (let i = 0; i < joints.length; i++) {
    const d = Math.hypot(pointerX - joints[i].x, pointerY - joints[i].y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (best >= 0) {
    draggedJoint = best;
    canvas.setPointerCapture(e.pointerId);
  } else {
    spawnRagdoll();
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (draggedJoint < 0) return;
  const rect = canvas.getBoundingClientRect();
  pointerX = e.clientX - rect.left;
  pointerY = e.clientY - rect.top;
});

canvas.addEventListener('pointerup', () => {
  draggedJoint = -1;
});

new ResizeObserver(layout).observe(hero);
layout();
recordTrail();
render();

function frame(nowMs) {
  if (!lastFrameMs) lastFrameMs = nowMs;
  const dt = Math.min(0.35, Math.max(0, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;

  accumulator += dt;
  let steps = 0;
  while (accumulator >= SUBSTEP && steps < 48) {
    stepPhysics(SUBSTEP);
    accumulator -= SUBSTEP;
    steps++;
  }
  if (steps > 0) recordTrail();
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
