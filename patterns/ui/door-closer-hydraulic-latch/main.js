/**
 * ui.door-closer-hydraulic-latch.
 *
 * A click on RELEASE lets a hydraulic overhead closer take a flung-wide door home. The
 * leaf, the closer body and the folding arm are drawn from one small perspective model, so
 * the mechanism reads true at every angle: the sweep cushions to a hold, the cylinder's
 * piston retracts through the latching take, the strike takes the latch with a snap, and
 * the scene settles. Every frame is a pure function of the time since the release.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CAM = { x: 0.78, y: 0.72, z: -1.62, f: 1.05 }; // pinhole camera, world units
const VIEW = { fit: 0.87 }; // screen scale: share of viewport height at s = 1
const DOOR = { yTop: 0.1, yBot: 1.55, headBand: 0.34 }; // leaf span and header depth
const ANGLES = { held: 96, hold: 50 }; // degrees: released and cushioned hold
const TIMING = { release: 0.15, sweepEnd: 0.62, holdEnd: 1.05, shut: 1.26, settled: 1.36 };
const ARM = { a1: 0.55, a2: 0.48, bodyL0: 0.52, bodyL1: 0.88, bodyY: 0.16, bodyOff: 0.07 };
const FRAME_PT = { x: 0.3, y: 0.02, z: -0.03 }; // bracket on the header face, where the arm ends
const CHIP = { mmMin: 12, mmMax: 80 }; // piston travel readout
const CORRIDOR = { z: 3 };
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const btn = document.querySelector('.release-btn');
const leafEl = document.querySelector('[data-leaf]');
const pistonEl = document.querySelector('[data-piston]');
const stageEl = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 2;
let height = 2;
let S = 1;
let clickAt = null;
let cache = { leaf: '', piston: '', stage: '' };
let lastTheta = ANGLES.held;
let lastOmega = 0;

function layout() {
  width = Math.max(2, stage.clientWidth);
  height = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = VIEW.fit * height;
}

// --- tiny 3d ----------------------------------------------------------------------------------
function project(x, y, z) {
  const s = CAM.f / (z - CAM.z);
  return [width / 2 + (x - CAM.x) * s * S, height / 2 + (y - CAM.y) * s * S, s];
}
// a point on the leaf: lx along the leaf from the hinge, ly down, n off the face toward the viewer side
function leafPt(lx, ly, th, n) {
  const c = Math.cos(th);
  const s = Math.sin(th);
  return [lx * c + n * s, ly, lx * s - n * c];
}
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (u) => {
  const v = clamp(u, 0, 1);
  return v * v * (3 - 2 * v);
};
const easeOutCubic = (u) => 1 - (1 - clamp(u, 0, 1)) ** 3;
const pad3 = (v) => String(Math.round(v)).padStart(3, '0');

// Leaf angle in degrees, a pure function of the time since the release.
function leafAngle(dt) {
  if (dt == null || dt < TIMING.release) return ANGLES.held;
  if (dt < TIMING.sweepEnd) return lerp(ANGLES.held, ANGLES.hold, easeOutCubic((dt - TIMING.release) / (TIMING.sweepEnd - TIMING.release)));
  if (dt < TIMING.holdEnd) return ANGLES.hold;
  if (dt < TIMING.shut) {
    const u = (dt - TIMING.holdEnd) / (TIMING.shut - TIMING.holdEnd);
    return ANGLES.hold * (1 - u) ** 1.8;
  }
  const b = dt - TIMING.shut;
  return 2.4 * Math.exp(-11 * b) * Math.abs(Math.sin(30 * b));
}

function stageWord(dt) {
  if (dt == null || dt < TIMING.release) return 'HELD';
  if (dt < TIMING.holdEnd) return 'SWEEP';
  if (dt < TIMING.settled) return 'LATCH';
  return 'LATCHED';
}

// --- scene pieces -----------------------------------------------------------------------------
function poly(pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function drawRoom() {
  ctx.fillStyle = '#262c30';
  ctx.fillRect(0, 0, width, height);
  // skirting and floor in front of the doorway
  ctx.fillStyle = '#1b2024';
  ctx.fillRect(0, project(0, DOOR.yBot - 0.06, 0)[1], width, 4);
  const sillY = project(0, DOOR.yBot, 0)[1];
  ctx.fillStyle = '#14171a';
  ctx.fillRect(0, sillY, width, height - sillY);
}

function drawCorridor(th) {
  const j = project(0, DOOR.yTop, 0);
  const k = project(1, DOOR.yBot, 0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(j[0], j[1], k[0] - j[0], k[1] - j[1]);
  ctx.clip();

  const z = CORRIDOR.z;
  const sFar = CAM.f / (z - CAM.z);
  const fw = {
    x0: width / 2 + (-0.6 - CAM.x) * sFar * S,
    x1: width / 2 + (1.6 - CAM.x) * sFar * S,
    yT: height / 2 + (-0.12 - CAM.y) * sFar * S,
    yB: height / 2 + (DOOR.yBot - CAM.y) * sFar * S,
  };
  // far wall, side walls, ceiling, floor
  poly([[j[0], j[1]], [k[0], j[1]], [fw.x1, fw.yT], [fw.x0, fw.yT]], '#171b1f');
  poly([[j[0], j[1]], [fw.x0, fw.yT], [fw.x0, fw.yB], [j[0], k[1]]], '#20262a');
  poly([[k[0], j[1]], [fw.x1, fw.yT], [fw.x1, fw.yB], [k[0], k[1]]], '#1e2429');
  poly([[j[0], j[1]], [k[0], j[1]], [fw.x1, fw.yT], [fw.x0, fw.yT]], '#14181c');
  poly([[j[0], k[1]], [k[0], k[1]], [fw.x1, fw.yB], [fw.x0, fw.yB]], '#191e21');

  // far door down the corridor
  const fd0 = project(0.2, 0.1, z);
  const fd1 = project(0.8, DOOR.yBot, z);
  ctx.fillStyle = '#101418';
  ctx.fillRect(fd0[0], fd0[1], fd1[0] - fd0[0], fd1[1] - fd0[1]);
  ctx.strokeStyle = '#232a2f';
  ctx.lineWidth = 2;
  ctx.strokeRect(fd0[0], fd0[1], fd1[0] - fd0[0], fd1[1] - fd0[1]);
  ctx.fillStyle = '#c9a86a';
  ctx.fillRect(fd1[0] - 10, (fd0[1] + fd1[1]) / 2, 4, 10);

  // two warm downlights with floor pools
  for (const [zL, r] of [[1.0, 62], [1.9, 42]]) {
    const fix = project(0.5, -0.12, zL);
    const pool = project(0.5, DOOR.yBot, zL);
    ctx.fillStyle = '#ffe9c4';
    ctx.fillRect(fix[0] - 12, fix[1] - 3, 24, 5);
    ctx.fillStyle = 'rgba(255, 217, 160, 0.05)';
    poly([[fix[0] - 12, fix[1] + 2], [fix[0] + 12, fix[1] + 2], [pool[0] + r, pool[1]], [pool[0] - r, pool[1]]], 'rgba(255, 217, 160, 0.05)');
    const glow = ctx.createRadialGradient(pool[0], pool[1], 0, pool[0], pool[1], r);
    glow.addColorStop(0, 'rgba(255, 205, 140, 0.5)');
    glow.addColorStop(1, 'rgba(255, 205, 140, 0)');
    ctx.save();
    ctx.translate(pool[0], pool[1]);
    ctx.scale(1, 0.24);
    ctx.fillStyle = glow;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
  // floorboards converging
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 5; i++) {
    const a = project(i / 5, DOOR.yBot, 0);
    const b = project(lerp(-0.6, 1.6, i / 5), DOOR.yBot, CORRIDOR.z);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCasing() {
  const l0 = project(-0.2, DOOR.yTop - DOOR.headBand, 0);
  const l1 = project(0, DOOR.yBot, 0);
  const r0 = project(1, DOOR.yTop - DOOR.headBand, 0);
  const r1 = project(1.24, DOOR.yBot, 0);
  ctx.fillStyle = '#d5cfc0';
  ctx.fillRect(l0[0], l0[1], l1[0] - l0[0], l1[1] - l0[1] + 6);
  ctx.fillRect(r0[0], r0[1], r1[0] - r0[0], r1[1] - r0[1] + 6);
  ctx.fillRect(l0[0], l0[1], r1[0] - l0[0], project(0, DOOR.yTop, 0)[1] - l0[1]);
  ctx.strokeStyle = '#a89f8d';
  ctx.lineWidth = 2;
  ctx.strokeRect(l0[0] + 1, l0[1] + 1, r1[0] - l0[0] - 2, project(0, DOOR.yBot, 0)[1] - l0[1] - 1);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(project(0, DOOR.yTop, 0)[0] - 3, project(0, DOOR.yTop, 0)[1], 3, project(0, DOOR.yBot, 0)[1] - project(0, DOOR.yTop, 0)[1]);
  ctx.fillRect(project(1, DOOR.yTop, 0)[0], project(1, DOOR.yTop, 0)[1], 3, project(1, DOOR.yBot, 0)[1] - project(1, DOOR.yTop, 0)[1]);
}

function drawLeaf(th) {
  const hT = project(0, DOOR.yTop, 0);
  const hB = project(0, DOOR.yBot, 0);
  const lT = project(...leafPt(1, DOOR.yTop, th, 0));
  const lB = project(...leafPt(1, DOOR.yBot, th, 0));

  // shadow cast toward the viewer by the corridor light
  const s0 = project(0, DOOR.yBot, 0);
  const s1 = project(Math.cos(th), DOOR.yBot, Math.sin(th));
  const s2 = project(Math.cos(th), DOOR.yBot, Math.sin(th) - 0.5);
  const s3 = project(0, DOOR.yBot, -0.5);
  poly([s0, s1, s2, s3], 'rgba(4, 7, 9, 0.28)');

  const grad = ctx.createLinearGradient(hT[0], 0, lT[0], 0);
  grad.addColorStop(0, '#3c544d');
  grad.addColorStop(1, '#2c423c');
  poly([hT, lT, lB, hB], grad);
  // two inset panels
  const at = (u, v) => [
    lerp(lerp(hT[0], lT[0], u), lerp(hB[0], lB[0], u), v),
    lerp(lerp(hT[1], lT[1], u), lerp(hB[1], lB[1], u), v),
  ];
  for (const [v0, v1] of [[0.16, 0.42], [0.5, 0.78]]) {
    poly([at(0.16, v0), at(0.84, v0), at(0.84, v1), at(0.16, v1)], 'rgba(12, 20, 18, 0.35)');
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // light on the latch edge
  ctx.strokeStyle = 'rgba(214, 230, 235, 0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lT[0], lT[1]);
  ctx.lineTo(lB[0], lB[1]);
  ctx.stroke();
  // hinge barrels
  ctx.fillStyle = '#3a4046';
  for (const hy of [0.3, 0.85, 1.35]) {
    const p = project(0.01, hy, 0);
    ctx.fillRect(p[0] - 4, p[1] - 9, 9, 18);
  }
  // lever handle
  const hp = project(...leafPt(0.93, 0.8, th, 0.035));
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.arc(hp[0], hp[1], Math.max(3, 0.016 * S * hp[2]), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b28d4e';
  ctx.lineWidth = Math.max(2.5, 0.012 * S * hp[2]);
  ctx.beginPath();
  ctx.moveTo(hp[0], hp[1]);
  ctx.lineTo(hp[0] - 0.05 * S * hp[2], hp[1] + 0.01 * S * hp[2]);
  ctx.stroke();
}

function drawStrike() {
  const a = project(1.005, 0.94, 0.001);
  const b = project(1.05, 1.1, 0.001);
  ctx.fillStyle = '#c9a86a';
  ctx.fillRect(a[0], a[1], Math.max(6, b[0] - a[0]), Math.max(14, b[1] - a[1]));
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(a[0], a[1], Math.max(6, b[0] - a[0]), 3);
}

function chromeCapsule(p0, p1, r, caps) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const mx = (p0[0] + p1[0]) / 2;
  const my = (p0[1] + p1[1]) / 2;
  const grad = ctx.createLinearGradient(mx + px * r, my + py * r, mx - px * r, my - py * r);
  grad.addColorStop(0, '#565d66');
  grad.addColorStop(0.28, '#dfe4e9');
  grad.addColorStop(0.45, '#f4f7f9');
  grad.addColorStop(0.72, '#8a929b');
  grad.addColorStop(1, '#4b525a');
  ctx.strokeStyle = grad;
  ctx.lineWidth = r * 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p0[0], p0[1]);
  ctx.lineTo(p1[0], p1[1]);
  ctx.stroke();
  if (caps) {
    ctx.fillStyle = '#3d434b';
    ctx.beginPath();
    ctx.arc(p0[0], p0[1], r * 0.86, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBodyAndArm(th, ext) {
  // fixed bracket on the header face
  const fp = project(FRAME_PT.x, FRAME_PT.y, FRAME_PT.z);
  ctx.fillStyle = '#4a525b';
  ctx.fillRect(fp[0] - 11, fp[1] - 14, 22, 28);
  ctx.strokeStyle = '#2e343b';
  ctx.lineWidth = 2;
  ctx.strokeRect(fp[0] - 11, fp[1] - 14, 22, 28);

  // hydraulic body riding the leaf face near its head
  const b0w = leafPt(ARM.bodyL0, ARM.bodyY, th, ARM.bodyOff);
  const b1w = leafPt(ARM.bodyL1, ARM.bodyY, th, ARM.bodyOff);
  const b0 = project(...b0w);
  const b1 = project(...b1w);
  const r = 0.055 * ((b0[2] + b1[2]) / 2) * S;
  chromeCapsule(b0, b1, r, true);
  // mounting feet
  ctx.fillStyle = '#394047';
  ctx.fillRect(b0[0] - r * 0.5, b0[1] - r * 1.4, r, r * 0.6);
  ctx.fillRect(b1[0] - r * 0.5, b1[1] - r * 1.4, r, r * 0.6);
  // sight slot: bright rod through amber oil, retracting as the leaf closes
  const s0 = [lerp(b0[0], b1[0], 0.24), lerp(b0[1], b1[1], 0.24)];
  const s1 = [lerp(b0[0], b1[0], 0.72), lerp(b0[1], b1[1], 0.72)];
  ctx.strokeStyle = '#22262c';
  ctx.lineWidth = r * 0.52;
  ctx.beginPath();
  ctx.moveTo(s0[0], s0[1]);
  ctx.lineTo(s1[0], s1[1]);
  ctx.stroke();
  const rodEnd = [lerp(s0[0], s1[0], ext), lerp(s0[1], s1[1], ext)];
  ctx.strokeStyle = 'rgba(232, 150, 60, 0.9)';
  ctx.lineWidth = r * 0.3;
  ctx.beginPath();
  ctx.moveTo(rodEnd[0], rodEnd[1]);
  ctx.lineTo(s1[0], s1[1]);
  ctx.stroke();
  ctx.strokeStyle = '#dfe6ea';
  ctx.lineWidth = r * 0.3;
  ctx.beginPath();
  ctx.moveTo(s0[0], s0[1]);
  ctx.lineTo(rodEnd[0], rodEnd[1]);
  ctx.stroke();
  // valve screws
  ctx.fillStyle = '#2c3238';
  for (const u of [0.1, 0.88]) {
    ctx.beginPath();
    ctx.arc(lerp(b0[0], b1[0], u), lerp(b0[1], b1[1], u) + r * 0.55, Math.max(2, r * 0.14), 0, Math.PI * 2);
    ctx.fill();
  }

  // two-piece arm: body end, folding elbow, frame bracket — solved on screen so it always attaches
  const lp = project(FRAME_PT.x, FRAME_PT.y, FRAME_PT.z);
  const worldD = Math.hypot(b1w[0] - FRAME_PT.x, b1w[1] - FRAME_PT.y, b1w[2] - FRAME_PT.z);
  const a2eff = clamp(worldD - ARM.a1 * 0.92, 0.12, ARM.a2);
  const a1px = ARM.a1 * b1[2] * S;
  const a2px = a2eff * lp[2] * S;
  const bdx = lp[0] - b1[0];
  const bdy = lp[1] - b1[1];
  const base = Math.hypot(bdx, bdy) || 1;
  const a = (a1px * a1px - a2px * a2px + base * base) / (2 * base);
  const h = Math.sqrt(Math.max(0, a1px * a1px - a * a));
  const mx = b1[0] + (a * bdx) / base;
  const my = b1[1] + (a * bdy) / base;
  const nx = -bdy / base;
  const ny = bdx / base;
  const e1 = [mx + nx * h, my + ny * h];
  const e2 = [mx - nx * h, my - ny * h];
  const elbow = e1[1] < e2[1] ? e1 : e2; // fold upward

  chromeCapsule(b1, elbow, Math.max(4, 0.024 * b1[2] * S), false);
  chromeCapsule(elbow, lp, Math.max(3.5, 0.02 * lp[2] * S), false);
  ctx.fillStyle = '#c9a86a';
  for (const j of [b1, elbow, lp]) {
    ctx.beginPath();
    ctx.arc(j[0], j[1], Math.max(3.5, 0.018 * j[2] * S), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  return { b1, lp };
}

function drawMotion(omega, th) {
  // speed streaks along the latch edge while the sweep is fast
  const alpha = clamp((omega - 40) / 380, 0, 0.24);
  if (alpha > 0.01) {
    ctx.strokeStyle = `rgba(216, 230, 235, ${alpha})`;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let k = 1; k <= 3; ctx.lineWidth -= 1, k++) {
      const thk = ((th + k * 9) * Math.PI) / 180;
      const p0 = project(...leafPt(0.9, 0.72, Math.min(thk, ANGLES.held * Math.PI / 180), 0));
      const p1 = project(...leafPt(0.9, 0.72, th * Math.PI / 180, 0));
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.stroke();
    }
  }
  // latch flash right at the snap
  if (flashT > 0 && flashT < 0.22) {
    const u = flashT / 0.22;
    const sp = project(1.03, 1.02, 0.01);
    ctx.strokeStyle = `rgba(255, 214, 150, ${0.55 * (1 - u)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sp[0], sp[1], 8 + 46 * u, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// --- frame ------------------------------------------------------------------------------------
let flashT = -1;

function render(nowMs) {
  const t = nowMs / 1000;
  const dt = clickAt == null ? null : (nowMs - clickAt) / 1000;
  const thDeg = leafAngle(dt);
  const th = (thDeg * Math.PI) / 180;
  const ext = clamp(thDeg / ANGLES.held, 0, 1);

  const leafTxt = `${pad3(thDeg)}°`;
  const pistonTxt = `${pad3(lerp(CHIP.mmMin, CHIP.mmMax, ext))} MM`;
  const stageTxt = stageWord(dt);
  if (leafTxt !== cache.leaf) {
    leafEl.textContent = leafTxt;
    cache.leaf = leafTxt;
  }
  if (pistonTxt !== cache.piston) {
    pistonEl.textContent = pistonTxt;
    cache.piston = pistonTxt;
  }
  if (stageTxt !== cache.stage) {
    stageEl.textContent = stageTxt;
    cache.stage = stageTxt;
  }

  flashT = dt != null && dt >= TIMING.shut ? dt - TIMING.shut : -1;

  drawRoom();
  drawCorridor(th);
  drawCasing();
  drawLeaf(th);
  drawStrike();
  drawBodyAndArm(th, ext);
  drawMotion(lastOmega, thDeg);
  lastOmega = dt == null ? 0 : Math.abs(thDeg - lastTheta) * 60;
  lastTheta = thDeg;
}

btn.addEventListener('click', () => {
  if (clickAt == null) {
    clickAt = performance.now();
    btn.textContent = 'Released';
    btn.classList.add('done');
  }
});

window.addEventListener('resize', layout);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
