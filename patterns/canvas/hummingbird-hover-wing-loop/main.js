/**
 * Hummingbird hover loop. The bird holds station at a fuchsia, its wingtips tracing a
 * figure-eight that the page draws as blur arcs (and a faint dotted guide) behind the
 * wings; to leave, it pitches nose-up, backs off, and darts along an arc to the next
 * bloom, turning over the top of its own stroke. Positions are a pure function of the
 * loop clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 10.0;
const FLICK_A = 2.6;      // loop time when backing off bloom 1 begins
const FLICK_Z = 4.0;
const DART_Z = 4.75;      // loop time when the bird arrives at bloom 2
const FLICK2_A = 7.5;
const FLICK2_Z = 8.4;
const DART2_Z = 9.2;      // loop time when it arrives back at bloom 1
const WING_HZ = 9;        // wing cycles per second, slowed from ~50 so the eye can follow
const PITCH = 0.62;       // radians the body pitches nose-up while backing off
const BACK = 0.075;       // share of the stage width the backing-off covers
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const chip = document.querySelector('[data-chip]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const PI = Math.PI;
const WING_FILLS = ['rgba(15, 88, 70, 0.5)', 'rgba(15, 88, 70, 0.2)', 'rgba(15, 88, 70, 0.09)'];

let W = 1, H = 1, U = 1, bodyR = 60, beakLen = 100;
const bloomA = { x: 0, y: 0, s: 1, dir: 1 };
const bloomB = { x: 0, y: 0, s: 1, dir: -1 };
let hAx = 0, hAy = 0, hBx = 0, hBy = 0;
let bAx = 0, bAy = 0, bBx = 0, bBy = 0;
let c1x = 0, c1y = 0, c2x = 0, c2y = 0;
let bodyGrad, headGrad, gorgetGrad, tubeGradA, tubeGradB, guidePath;
let bg = null, bokeh = [];
const bp = { x: 0, y: 0, phi: 0, amp: 1, sweep: 0, tail: 0, tongue: 0, streak: 0 };
let prevX = 0, prevY = 0;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.6, Math.min(1.2, Math.min(W / 1280, H / 720)));
  bodyR = Math.max(20, H * 0.088);
  beakLen = bodyR * 1.7;

  bloomA.x = W * 0.42;
  bloomA.y = H * 0.4;
  bloomA.s = U * 1.12;
  bloomA.dir = 1;
  bloomB.x = W * 0.78;
  bloomB.y = H * 0.66;
  bloomB.s = U * 0.95;
  bloomB.dir = -1;

  const phiA = PI - 0.1;
  const phiB = -0.1;
  const vbx = bodyR * 1.32 + beakLen;
  const vby = -bodyR * 0.42 + beakLen * 0.14;
  const tA = bloomTip(bloomA);
  const tB = bloomTip(bloomB);
  hAx = tA.x - (vbx * Math.cos(phiA) - vby * Math.sin(phiA));
  hAy = tA.y - (vbx * Math.sin(phiA) + vby * Math.cos(phiA));
  hBx = tB.x - (vbx * Math.cos(phiB) - vby * Math.sin(phiB));
  hBy = tB.y - (vbx * Math.sin(phiB) + vby * Math.cos(phiB));
  bAx = hAx + W * BACK;
  bAy = hAy - H * 0.05;
  bBx = hBx - W * 0.045;
  bBy = hBy - H * 0.05;
  c1x = (bAx + hBx) / 2;
  c1y = (bAy + hBy) / 2 - H * 0.14;
  c2x = (bBx + hAx) / 2;
  c2y = (bBy + hAy) / 2 - H * 0.1;
  prevX = hAx;
  prevY = hAy;

  bodyGrad = ctx.createLinearGradient(-bodyR * 1.2, -bodyR * 0.7, bodyR * 1.2, bodyR * 0.7);
  bodyGrad.addColorStop(0, '#3cb88c');
  bodyGrad.addColorStop(1, '#0b5140');
  headGrad = ctx.createRadialGradient(bodyR * 0.8, -bodyR * 0.6, 0, bodyR * 0.8, -bodyR * 0.5, bodyR * 0.85);
  headGrad.addColorStop(0, '#2fae82');
  headGrad.addColorStop(1, '#0d5140');
  gorgetGrad = ctx.createLinearGradient(bodyR * 0.6, -bodyR * 0.6, bodyR * 1.2, bodyR * 0.4);
  gorgetGrad.addColorStop(0, '#f04e94');
  gorgetGrad.addColorStop(1, '#8f0f4e');
  tubeGradA = ctx.createLinearGradient(0, 0, H * 0.13 * bloomA.s * 1.1, 0);
  tubeGradA.addColorStop(0, '#e06aae');
  tubeGradA.addColorStop(1, '#a12a6e');
  tubeGradB = ctx.createLinearGradient(0, 0, H * 0.13 * bloomB.s * 1.1, 0);
  tubeGradB.addColorStop(0, '#e06aae');
  tubeGradB.addColorStop(1, '#a12a6e');

  guidePath = new Path2D();
  const sx = bodyR * 0.35;
  const sy = -bodyR * 0.5;
  const lw = bodyR * 3.3;
  for (let i = 0; i <= 44; i++) {
    const sA = (i / 44) * TAU;
    const gx = sx + Math.cos(sA) * lw * 0.72;
    const gy = sy + Math.sin(2 * sA) * lw * 0.3;
    if (i === 0) guidePath.moveTo(gx, gy);
    else guidePath.lineTo(gx, gy);
  }

  buildBg();
  bokeh = [];
  for (let i = 0; i < 4; i++) {
    bokeh.push({ x: W * (0.12 + i * 0.23), y: H * (0.2 + ((i * 17) % 6) * 0.1), r: (14 + (i * 9) % 20) * U, p: i * 1.9 });
  }
}

function bloomTip(b) {
  const cr = H * 0.052 * b.s;
  const tl = H * 0.13 * b.s;
  const reach = tl + cr;
  return { x: b.x + b.dir * Math.cos(0.62) * reach, y: b.y + Math.sin(0.62) * reach };
}

function buildBg() {
  bg = document.createElement('canvas');
  bg.width = Math.max(2, Math.round(W / 2));
  bg.height = Math.max(2, Math.round(H / 2));
  const g = bg.getContext('2d');
  g.fillStyle = '#f6f1e2';
  g.fillRect(0, 0, bg.width, bg.height);
  const blob = (x, y, r, col) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(246, 241, 226, 0)');
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  blob(bg.width * 0.12, bg.height * 0.78, bg.width * 0.3, 'rgba(186, 202, 160, 0.55)');
  blob(bg.width * 0.88, bg.height * 0.22, bg.width * 0.26, 'rgba(255, 232, 180, 0.6)');
  blob(bg.width * 0.55, bg.height * 0.92, bg.width * 0.3, 'rgba(178, 196, 150, 0.45)');
  blob(bg.width * 0.35, bg.height * 0.1, bg.width * 0.22, 'rgba(210, 220, 185, 0.5)');
  g.fillStyle = 'rgba(255, 255, 255, 0.3)';
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.arc((i * 173) % bg.width, (i * 239) % bg.height, 4 + ((i * 7) % 16), 0, TAU);
    g.fill();
  }
}

function petal(len, wid, col) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 20, 80, 0.35)';
  ctx.lineWidth = 1.5 * U;
  ctx.stroke();
}

function drawBloom(b, t, tubeGrad) {
  const s = b.s;
  const cr = H * 0.052 * s;
  const tl = H * 0.13 * s;
  const sway = Math.sin(t * 0.9 + (b.dir > 0 ? 0 : 1.7)) * 0.03;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(sway);
  const base = b.dir > 0 ? PI * 0.72 : PI * 0.28;
  for (let k = -1; k <= 1; k++) {
    ctx.save();
    ctx.rotate(base + k * 0.42);
    petal(cr * 1.75, cr * 0.72, '#b8357e');
    ctx.restore();
  }
  ctx.save();
  ctx.rotate(b.dir > 0 ? 0.62 : PI - 0.62);
  ctx.fillStyle = tubeGrad;
  ctx.beginPath();
  ctx.arc(tl * 0.3, 0, cr * 0.62, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(tl * 0.62, cr * 0.06, cr * 0.52, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(tl * 0.9, cr * 0.14, cr * 0.4, 0, TAU);
  ctx.fill();
  for (let k = -1; k <= 1; k += 2) {
    ctx.save();
    ctx.translate(tl * 0.95, cr * 0.14);
    ctx.rotate(k * 0.75);
    petal(cr * 0.95, cr * 0.45, '#e887bd');
    ctx.restore();
  }
  ctx.strokeStyle = '#f2d16b';
  ctx.lineWidth = Math.max(1.6, 2.2 * U);
  ctx.lineCap = 'round';
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath();
    ctx.moveTo(tl * 0.88, cr * 0.14);
    ctx.quadraticCurveTo(tl * 1.15, cr * (0.1 + k * 0.12), tl + cr * 0.95, cr * (0.2 + k * 0.22));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(tl + cr * 0.95, cr * (0.2 + k * 0.22), 2.8 * U, 0, TAU);
    ctx.fillStyle = '#caa02c';
    ctx.fill();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, cr * 0.5, 0, TAU);
  ctx.fillStyle = '#9c2b6d';
  ctx.fill();
  ctx.restore();
}

function drawStems() {
  ctx.strokeStyle = '#5f7a44';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5 * U;
  ctx.beginPath();
  ctx.moveTo(W * 0.5, -12);
  ctx.quadraticCurveTo(W * 0.47, H * 0.28, bloomA.x, bloomA.y - 8 * U);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W + 12, H * 0.5);
  ctx.quadraticCurveTo(W * 0.82, H * 0.5, bloomB.x, bloomB.y - 8 * U);
  ctx.stroke();
  drawLeaf(W * 0.485, H * 0.16, W * 0.415, H * 0.22, 16 * U, '#7fa05e');
  drawLeaf(W * 0.84, H * 0.47, W * 0.895, H * 0.41, 14 * U, '#7fa05e');
}

function drawLeaf(x0, y0, x1, y1, wd, col) {
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx + nx * wd, my + ny * wd, x1, y1);
  ctx.quadraticCurveTo(mx - nx * wd * 0.7, my - ny * wd * 0.7, x0, y0);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 84, 40, 0.4)';
  ctx.lineWidth = 1.3 * U;
  ctx.stroke();
}

function wingTrio(t, amp) {
  const R = bodyR;
  const sx = R * 0.35;
  const sy = -R * 0.5;
  const lw = R * 3.3;
  const phi = t * WING_HZ * TAU;
  for (let g = 2; g >= 0; g--) {
    const psi = -0.55 + Math.sin(phi - g * 0.8) * 1.15 * amp + bp.sweep;
    const dx = Math.cos(psi);
    const dy = Math.sin(psi);
    const px = -dy;
    const py = dx;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + dx * lw * 0.45 + px * lw * 0.2, sy + dy * lw * 0.45 + py * lw * 0.2, sx + dx * lw, sy + dy * lw);
    ctx.quadraticCurveTo(sx + dx * lw * 0.4 - px * lw * 0.26, sy + dy * lw * 0.4 - py * lw * 0.26, sx + dx * lw * 0.08, sy + dy * lw * 0.08);
    ctx.closePath();
    ctx.fillStyle = WING_FILLS[g];
    ctx.fill();
  }
}

function drawBird(t) {
  const R = bodyR;
  ctx.save();
  ctx.translate(bp.x, bp.y);
  ctx.rotate(bp.phi);
  // far wing, behind the body
  ctx.save();
  ctx.globalAlpha = 0.5;
  const savedSweep = bp.sweep;
  bp.sweep = savedSweep + 0.35;
  wingTrio(t, bp.amp);
  bp.sweep = savedSweep;
  ctx.restore();
  // the loop the wingtips trace
  ctx.strokeStyle = 'rgba(23, 74, 58, 0.3)';
  ctx.lineWidth = 2 * U;
  ctx.setLineDash([3 * U, 8 * U]);
  ctx.stroke(guidePath);
  ctx.setLineDash([]);
  // tail
  ctx.strokeStyle = '#4a4430';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, R * 0.16);
  for (let k = -1; k <= 1; k++) {
    const ta = 0.55 + k * 0.22 + bp.tail * 0.5;
    ctx.beginPath();
    ctx.moveTo(-R * 1.05, R * 0.15);
    ctx.quadraticCurveTo(-R * 1.6, R * 0.15 + Math.sin(ta) * R * 0.6, -R * 1.05 - Math.cos(ta) * R * 1.5, R * 0.15 + Math.sin(ta) * R * 1.2);
    ctx.stroke();
  }
  // body
  ctx.beginPath();
  ctx.ellipse(0, 0, R * 1.25, R * 0.72, 0, 0, TAU);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(6, 60, 48, 0.55)';
  ctx.lineWidth = 2 * U;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(R * 0.18, R * 0.26, R * 0.66, R * 0.3, 0.1, 0, TAU);
  ctx.fillStyle = 'rgba(220, 236, 208, 0.55)';
  ctx.fill();
  // head
  ctx.beginPath();
  ctx.arc(R * 0.95, -R * 0.48, R * 0.58, 0, TAU);
  ctx.fillStyle = headGrad;
  ctx.fill();
  // gorget
  ctx.beginPath();
  ctx.ellipse(R * 1.0, -R * 0.06, R * 0.44, R * 0.5, 0.35, 0, TAU);
  ctx.fillStyle = gorgetGrad;
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 220, 240, 0.9)';
  for (let k = 0; k < 2; k++) {
    ctx.globalAlpha = 0.3 + 0.4 * (0.5 + 0.5 * Math.sin(t * 6 + k * 2.2));
    ctx.beginPath();
    ctx.arc(R * (0.86 + k * 0.22), -R * (0.18 + k * 0.14), R * 0.05, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // beak
  ctx.strokeStyle = '#23303a';
  ctx.lineWidth = Math.max(2, R * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(R * 1.32, -R * 0.44);
  ctx.quadraticCurveTo(R * 1.32 + beakLen * 0.6, -R * 0.46 + beakLen * 0.06, R * 1.32 + beakLen, -R * 0.42 + beakLen * 0.14);
  ctx.stroke();
  if (bp.tongue > 0) {
    ctx.strokeStyle = '#d4568e';
    ctx.lineWidth = Math.max(1.5, R * 0.06);
    ctx.globalAlpha = bp.tongue;
    ctx.beginPath();
    ctx.moveTo(R * 1.32 + beakLen, -R * 0.42 + beakLen * 0.14);
    ctx.lineTo(R * 1.32 + beakLen + 16 * U, -R * 0.38 + beakLen * 0.16);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // eye
  ctx.beginPath();
  ctx.arc(R * 1.1, -R * 0.62, R * 0.12, 0, TAU);
  ctx.fillStyle = '#0e1a16';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(R * 1.14, -R * 0.66, R * 0.04, 0, TAU);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  // near wing
  wingTrio(t, bp.amp);
  ctx.restore();
}

function pulse(k) {
  if (k < 0.3) return k / 0.3;
  if (k < 0.75) return 1;
  return Math.max(0, (1 - k) / 0.25);
}

function qbx(a, c, b, k) {
  const ik = 1 - k;
  return ik * ik * a + 2 * ik * k * c + k * k * b;
}

function tongueAmt(t) {
  const m = t % 1.1;
  return m > 0.7 && m < 0.88 ? 1 : 0;
}

function birdPose(t) {
  const bobY = Math.sin(t * TAU * 1.5) * 4 * U;
  const bobX = Math.cos(t * TAU * 1.1) * 3 * U;
  const sway = Math.sin(t * 1.7) * 0.02;
  bp.sweep = 0;
  bp.tongue = 0;
  bp.streak = 0;
  bp.tail = 0;
  if (t < FLICK_A) {
    bp.x = hAx + bobX;
    bp.y = hAy + bobY;
    bp.phi = PI - 0.1 + sway;
    bp.amp = 1;
    bp.tongue = tongueAmt(t);
  } else if (t < FLICK_Z) {
    const k = (t - FLICK_A) / (FLICK_Z - FLICK_A);
    const e = k * k * (3 - 2 * k);
    const pu = pulse(k);
    bp.x = hAx + (bAx - hAx) * e + bobX * 0.4;
    bp.y = hAy + (bAy - hAy) * e + bobY * 0.4;
    bp.phi = PI - 0.1 + (PITCH + 0.1) * pu;
    bp.amp = 1 + 0.4 * pu;
    bp.tail = 0.6 * pu;
  } else if (t < DART_Z) {
    const k = (t - FLICK_Z) / (DART_Z - FLICK_Z);
    const e = 1 - (1 - k) * (1 - k) * (1 - k);
    bp.x = qbx(bAx, c1x, hBx, e) + bobX * 0.2;
    bp.y = qby(bAy, c1y, hBy, e);
    bp.phi = 3.76 + (6.18 - 3.76) * (k * k * (3 - 2 * k));
    bp.amp = 0.8;
    bp.sweep = 0.5;
    bp.streak = 1;
  } else if (t < FLICK2_A) {
    bp.x = hBx + bobX;
    bp.y = hBy + bobY;
    bp.phi = -0.1 + sway;
    bp.amp = 1;
    bp.tongue = tongueAmt(t);
  } else if (t < FLICK2_Z) {
    const k = (t - FLICK2_A) / (FLICK2_Z - FLICK2_A);
    const e = k * k * (3 - 2 * k);
    const pu = pulse(k);
    bp.x = hBx + (bBx - hBx) * e + bobX * 0.4;
    bp.y = hBy + (bBy - hBy) * e + bobY * 0.4;
    bp.phi = -0.1 - PITCH * pu;
    bp.amp = 1 + 0.4 * pu;
    bp.tail = 0.6 * pu;
  } else if (t < DART2_Z) {
    const k = (t - FLICK2_Z) / (DART2_Z - FLICK2_Z);
    const e = 1 - (1 - k) * (1 - k) * (1 - k);
    bp.x = qbx(bBx, c2x, hAx, e);
    bp.y = qby(bBy, c2y, hAy, e);
    bp.phi = -0.72 - 2.52 * (k * k * (3 - 2 * k));
    bp.amp = 0.8;
    bp.sweep = 0.5;
    bp.streak = 1;
  } else {
    bp.x = hAx + bobX;
    bp.y = hAy + bobY;
    bp.phi = PI - 0.1 + sway;
    bp.amp = 1;
    bp.tongue = tongueAmt(t);
  }
}

function qby(a, c, b, k) {
  const ik = 1 - k;
  return ik * ik * a + 2 * ik * k * c + k * k * b;
}

function drawStreaks() {
  if (!bp.streak) return;
  const dx = bp.x - prevX;
  const dy = bp.y - prevY;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const ux = dx / len;
  const uy = dy / len;
  ctx.strokeStyle = 'rgba(96, 118, 84, 0.4)';
  ctx.lineWidth = 3 * U;
  ctx.lineCap = 'round';
  for (let k = -1; k <= 1; k++) {
    const ox = -uy * k * 22 * U;
    const oy = ux * k * 22 * U;
    ctx.beginPath();
    ctx.moveTo(bp.x + ox - ux * 30 * U, bp.y + oy - uy * 30 * U);
    ctx.lineTo(bp.x + ox - ux * (100 + (k + 1) * 25) * U, bp.y + oy - uy * (100 + (k + 1) * 25) * U);
    ctx.stroke();
  }
}

function drawPetals(t) {
  for (let k = 0; k < 3; k++) {
    const cyc = (t * 0.2 + k * 0.41) % 1;
    const px = bloomB.x - 20 * U + Math.sin(cyc * 6.3 + k * 2) * 26 * U;
    const py = bloomB.y + cyc * 210 * U;
    ctx.globalAlpha = Math.sin(cyc * PI) * 0.6;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(cyc * 7 + k);
    ctx.beginPath();
    ctx.ellipse(0, 0, 6 * U, 3.6 * U, 0, 0, TAU);
    ctx.fillStyle = '#d05a9c';
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawPollen(t) {
  ctx.fillStyle = '#d9a13c';
  for (let k = 0; k < 8; k++) {
    const src = k % 2 === 0 ? bloomA : bloomB;
    const px = src.x + Math.sin(t * 0.7 + k * 2.3) * 38 * U;
    const py = src.y + Math.cos(t * 0.53 + k * 1.7) * 30 * U - 10 * U;
    ctx.globalAlpha = 0.28 + 0.18 * Math.sin(t * 2 + k);
    ctx.beginPath();
    ctx.arc(px, py, 2.4 * U, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

let chipCache = '';
function updateChip(t) {
  const deg = Math.round((PITCH * 180) / PI);
  let s;
  if (t < FLICK_A) s = 'TRACE EIGHT · HOLDING AT BLOOM 1';
  else if (t < FLICK_Z) s = 'BACKING OFF · PITCH ' + deg + '°';
  else if (t < DART_Z) s = 'DARTING TO BLOOM 2';
  else if (t < FLICK2_A) s = 'FEEDING · BLOOM 2 OF 2';
  else if (t < FLICK2_Z) s = 'BACKING OFF · PITCH ' + deg + '°';
  else if (t < DART2_Z) s = 'DARTING TO BLOOM 1';
  else s = 'TRACE EIGHT · HOLDING AT BLOOM 1';
  if (s !== chipCache) {
    chip.textContent = s;
    chipCache = s;
  }
}

function render(now) {
  const t = now % LOOP;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  for (let i = 0; i < bokeh.length; i++) {
    const b = bokeh[i];
    ctx.globalAlpha = 0.15 + 0.2 * (0.5 + 0.5 * Math.sin(t * 0.9 + b.p));
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawStems();
  drawBloom(bloomB, t, tubeGradB);
  drawBloom(bloomA, t, tubeGradA);
  drawPetals(t);
  drawPollen(t);
  birdPose(t);
  drawStreaks();
  drawBird(t);
  prevX = bp.x;
  prevY = bp.y;
  updateChip(t);
}

layout();
new ResizeObserver(layout).observe(hero);

let t0 = -1;
function frame(now) {
  if (t0 < 0) t0 = now;
  render((now - t0) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
