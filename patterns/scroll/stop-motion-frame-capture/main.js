/**
 * Stop-motion frame capture.
 *
 * Scroll advances a shoot on a miniature set. The clay-and-wire puppet holds a pose
 * while the flash fires, then steps to its next pose between exposures, leaving an
 * onion-skin ghost of the pose behind it. The frame counter runs 001 to 096 and a
 * processed film strip of the three poses slides in at the wrap. The whole scene is a
 * pure function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_COUNT = 96; // frames in the shot; the counter runs 001 to this
const POSE_AT = [0.18, 0.62]; // progress where the puppet steps to its next pose
const FLASH_AT = [0.0, 0.21, 0.65]; // progress where each exposure begins
const FLASH_LEN = 0.08; // exposure length as a fraction of the scroll
const STRIP_AT = 0.72; // progress where the processed strip slides in
const PUPPET_H = 0.35; // puppet height, fraction of viewport height
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const frameEl = document.querySelector('[data-frame]');
const expEl = document.querySelector('[data-exp]');

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const rad = (d) => (d * Math.PI) / 180;
const dir = (deg) => [Math.sin(rad(deg)), Math.cos(rad(deg))]; // 0 = down, 90 = forward

const POSES = [
  { lean: 4, head: 0, armF: [15, 12], armB: [-14, -8], legF: 7, legB: -7, crouch: 0.015 },
  { lean: 14, head: 12, armF: [138, 34], armB: [-28, -12], legF: 26, legB: -15, crouch: 0.04 },
  { lean: -2, head: 9, armF: [166, 14], armB: [152, -12], legF: 4, legB: -4, crouch: 0 },
];

const flashOn = (p) => FLASH_AT.some((a) => p >= a && p < a + FLASH_LEN);
const exposures = (p) => FLASH_AT.filter((a) => p >= a).length;
const frameNo = (p) => 1 + Math.floor(p * (FRAME_COUNT - 1));
const poseIndex = (p) => (p < POSE_AT[0] ? 0 : p < POSE_AT[1] ? 1 : 2);

let W = 2;
let H = 2;
function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function line(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawPuppet(cx, footY, hgt, pose, ghost) {
  const P = POSES[pose];
  const pelvis = [cx, footY - hgt * (0.44 + P.crouch)];
  const tDir = dir(180 - P.lean);
  const chest = [pelvis[0] + tDir[0] * hgt * 0.3, pelvis[1] + tDir[1] * hgt * 0.3];
  const hDir = dir(180 - P.lean - P.head);
  const headC = [chest[0] + hDir[0] * hgt * 0.155, chest[1] + hDir[1] * hgt * 0.155];
  const headR = hgt * 0.095;
  const wire = ghost ? 'rgba(148, 224, 240, 0.4)' : '#33291f';
  const clay = ghost ? null : '#b06a48';

  ctx.lineCap = 'round';
  if (ghost) {
    ctx.strokeStyle = 'rgba(148, 224, 240, 0.08)';
    ctx.lineWidth = hgt * 0.12;
    line(pelvis[0], pelvis[1], chest[0], chest[1]);
    ctx.strokeStyle = wire;
    ctx.lineWidth = 2.5;
  } else {
    ctx.strokeStyle = clay;
    ctx.lineWidth = hgt * 0.12;
    line(pelvis[0], pelvis[1], chest[0], chest[1]);
    ctx.fillStyle = clay;
    ctx.beginPath();
    ctx.arc(pelvis[0], pelvis[1], hgt * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wire limbs with clay hands and feet.
  ctx.strokeStyle = wire;
  ctx.lineWidth = Math.max(1.5, hgt * 0.028);
  const limbs = [
    { from: chest, a: P.armF[0], b: P.armF[1], len: 0.15 },
    { from: chest, a: P.armB[0], b: P.armB[1], len: 0.14 },
  ];
  for (const arm of limbs) {
    const d1 = dir(arm.a);
    const elbow = [arm.from[0] + d1[0] * hgt * arm.len, arm.from[1] + d1[1] * hgt * arm.len];
    const d2 = dir(arm.a + arm.b);
    const hand = [elbow[0] + d2[0] * hgt * 0.13, elbow[1] + d2[1] * hgt * 0.13];
    line(arm.from[0], arm.from[1], elbow[0], elbow[1]);
    line(elbow[0], elbow[1], hand[0], hand[1]);
    if (ghost) {
      ctx.beginPath();
      ctx.arc(hand[0], hand[1], hgt * 0.03, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#b5704e';
      ctx.beginPath();
      ctx.arc(hand[0], hand[1], hgt * 0.03, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const [side, ang] of [[-1, P.legB], [1, P.legF]]) {
    const hip = [pelvis[0] + side * hgt * 0.045, pelvis[1]];
    const foot = [hip[0] + Math.sin(rad(ang)) * hgt * 0.42, footY];
    line(hip[0], hip[1], foot[0], foot[1]);
    if (ghost) {
      ctx.beginPath();
      ctx.ellipse(foot[0], foot[1] - hgt * 0.015, hgt * 0.045, hgt * 0.02, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#a5643f';
      ctx.beginPath();
      ctx.ellipse(foot[0], foot[1] - hgt * 0.015, hgt * 0.045, hgt * 0.02, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Head with eyes; a felt scarf on the solid puppet.
  if (ghost) {
    ctx.strokeStyle = wire;
    ctx.lineWidth = 2.5;
    ctx.fillStyle = 'rgba(148, 224, 240, 0.06)';
    ctx.beginPath();
    ctx.arc(headC[0], headC[1], headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#b5704e';
    ctx.beginPath();
    ctx.arc(headC[0], headC[1], headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1c12';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(headC[0] + side * headR * 0.34 + headR * 0.18, headC[1] - headR * 0.05, Math.max(1.5, headR * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6f9c62';
    ctx.lineWidth = hgt * 0.055;
    line(chest[0], chest[1], chest[0] + tDir[0] * hgt * 0.045, chest[1] + tDir[1] * hgt * 0.045);
    ctx.fillStyle = '#6f9c62';
    ctx.beginPath();
    ctx.moveTo(chest[0] - hgt * 0.05, chest[1] + hgt * 0.02);
    ctx.lineTo(chest[0] - hgt * 0.11, chest[1] + hgt * 0.1);
    ctx.lineTo(chest[0] - hgt * 0.03, chest[1] + hgt * 0.08);
    ctx.closePath();
    ctx.fill();
  }
}

function draw() {
  const p = progress();
  const pose = poseIndex(p);
  const flash = flashOn(p);
  const puppetX = 0.4 * W;
  const footY = 0.682 * H;
  const hgt = PUPPET_H * H;

  // The dark studio around the set.
  const room = ctx.createRadialGradient(0.5 * W, 0.45 * H, 0.2 * H, 0.5 * W, 0.5 * H, 1.1 * W);
  room.addColorStop(0, '#241d17');
  room.addColorStop(1, '#120e0b');
  ctx.fillStyle = room;
  ctx.fillRect(0, 0, W, H);

  // The set: painted backdrop, wooden floor, front board.
  const bx0 = 0.125 * W;
  const bx1 = 0.795 * W;
  const bg = ctx.createLinearGradient(0, 0.2 * H, 0, 0.585 * H);
  bg.addColorStop(0, '#4d6a84');
  bg.addColorStop(1, '#6e8798');
  ctx.fillStyle = bg;
  ctx.fillRect(bx0, 0.2 * H, bx1 - bx0, 0.385 * H);
  ctx.fillStyle = '#42596e';
  ctx.beginPath();
  ctx.moveTo(bx0, 0.5 * H);
  ctx.quadraticCurveTo(0.3 * W, 0.42 * H, 0.48 * W, 0.5 * H);
  ctx.quadraticCurveTo(0.66 * W, 0.44 * H, bx1, 0.51 * H);
  ctx.lineTo(bx1, 0.585 * H);
  ctx.lineTo(bx0, 0.585 * H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e9e2c8';
  ctx.beginPath();
  ctx.arc(0.68 * W, 0.28 * H, 0.028 * W, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e4656';
  for (const [tx, th] of [[0.2, 0.13], [0.24, 0.09], [0.28, 0.11]]) {
    ctx.beginPath();
    ctx.moveTo(tx * W, 0.585 * H - th * H);
    ctx.lineTo(tx * W - 0.018 * W, 0.585 * H);
    ctx.lineTo(tx * W + 0.018 * W, 0.585 * H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#8a7458';
  ctx.fillRect(bx0, 0.585 * H, bx1 - bx0, 0.1 * H);
  ctx.strokeStyle = 'rgba(60, 45, 30, 0.4)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) line(bx0 + (i * (bx1 - bx0)) / 5, 0.585 * H, bx0 + (i * (bx1 - bx0)) / 5, 0.685 * H);
  ctx.fillStyle = '#241b14';
  ctx.fillRect(0.1 * W, 0.685 * H, 0.8 * W, 0.07 * H);
  ctx.fillStyle = 'rgba(240, 220, 190, 0.18)';
  ctx.fillRect(0.1 * W, 0.685 * H, 0.8 * W, 4);

  // Clay rocks on the set floor.
  ctx.fillStyle = '#6e5647';
  for (const [rx, ry, rw, rh] of [[0.6, 0.66, 0.035, 0.02], [0.645, 0.665, 0.02, 0.013], [0.565, 0.668, 0.018, 0.012]]) {
    ctx.beginPath();
    ctx.ellipse(rx * W, ry * H, rw * W, rh * H, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hot lights: warm cone from the key, cool edge from the back light.
  const keyHead = [0.078 * W, 0.4 * H];
  ctx.fillStyle = 'rgba(255, 186, 105, 0.13)';
  ctx.beginPath();
  ctx.moveTo(keyHead[0], keyHead[1]);
  ctx.lineTo(0.3 * W, 0.7 * H);
  ctx.lineTo(0.56 * W, 0.68 * H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 200, 130, 0.1)';
  ctx.beginPath();
  ctx.moveTo(keyHead[0], keyHead[1]);
  ctx.lineTo(0.34 * W, 0.62 * H);
  ctx.lineTo(0.5 * W, 0.6 * H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3a322a';
  ctx.lineWidth = 6;
  line(0.058 * W, 0.965 * H, keyHead[0], keyHead[1]);
  ctx.fillStyle = '#23201c';
  ctx.fillRect(keyHead[0] - 0.024 * W, keyHead[1] - 0.022 * H, 0.048 * W, 0.044 * H);
  ctx.fillStyle = '#ffd9a0';
  ctx.fillRect(keyHead[0] + 0.018 * W, keyHead[1] - 0.018 * H, 0.008 * W, 0.036 * H);
  const lampGlow = ctx.createRadialGradient(keyHead[0] + 0.024 * W, keyHead[1], 2, keyHead[0] + 0.024 * W, keyHead[1], 0.05 * W);
  lampGlow.addColorStop(0, 'rgba(255, 214, 150, 0.55)');
  lampGlow.addColorStop(1, 'rgba(255, 214, 150, 0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(keyHead[0] - 0.03 * W, keyHead[1] - 0.05 * H, 0.11 * W, 0.1 * H);
  // pool of warm light on the set floor
  ctx.fillStyle = 'rgba(255, 200, 130, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0.42 * W, 0.672 * H, 0.17 * W, 0.018 * H, 0, 0, Math.PI * 2);
  ctx.fill();
  // back light
  ctx.strokeStyle = '#3a322a';
  ctx.lineWidth = 5;
  line(0.962 * W, 0.965 * H, 0.945 * W, 0.38 * H);
  ctx.fillStyle = '#23201c';
  ctx.fillRect(0.915 * W, 0.362 * H, 0.038 * W, 0.036 * H);
  ctx.fillStyle = 'rgba(214, 232, 255, 0.1)';
  ctx.beginPath();
  ctx.moveTo(0.915 * W, 0.38 * H);
  ctx.lineTo(0.56 * W, 0.62 * H);
  ctx.lineTo(0.6 * W, 0.7 * H);
  ctx.closePath();
  ctx.fill();

  // Onion-skin ghosts, then the puppet itself.
  for (let g = 0; g < pose; g++) {
    drawPuppet(puppetX - (pose - g) * 0.03 * W - 0.012 * W, footY, hgt, g, true);
  }
  drawPuppet(puppetX, footY, hgt, pose, false);

  // The capture camera with its tally light.
  ctx.strokeStyle = '#35291c';
  ctx.lineWidth = 6;
  line(0.865 * W, 0.6 * H, 0.83 * W, 0.97 * H);
  line(0.865 * W, 0.6 * H, 0.9 * W, 0.97 * H);
  line(0.865 * W, 0.6 * H, 0.865 * W, 0.975 * H);
  ctx.fillStyle = '#2c2622';
  ctx.fillRect(0.828 * W, 0.53 * H, 0.075 * W, 0.07 * H);
  ctx.fillStyle = '#191411';
  ctx.fillRect(0.782 * W, 0.552 * H, 0.05 * W, 0.032 * H);
  ctx.fillStyle = '#3d3630';
  ctx.fillRect(0.776 * W, 0.546 * H, 0.009 * W, 0.044 * H);
  if (flash) {
    ctx.fillStyle = '#ff4433';
    ctx.beginPath();
    ctx.arc(0.895 * W, 0.522 * H, 6, 0, Math.PI * 2);
    ctx.fill();
    const tally = ctx.createRadialGradient(0.895 * W, 0.522 * H, 2, 0.895 * W, 0.522 * H, 0.02 * W);
    tally.addColorStop(0, 'rgba(255, 70, 50, 0.7)');
    tally.addColorStop(1, 'rgba(255, 70, 50, 0)');
    ctx.fillStyle = tally;
    ctx.fillRect(0.875 * W, 0.5 * H, 0.04 * W, 0.05 * H);
  } else {
    ctx.fillStyle = '#4a2620';
    ctx.beginPath();
    ctx.arc(0.895 * W, 0.522 * H, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // The flash: starburst at the lens and a wash over the set.
  if (flash) {
    const lensX = 0.776 * W;
    const lensY = 0.568 * H;
    const burst = ctx.createRadialGradient(lensX, lensY, 2, lensX, lensY, 0.09 * W);
    burst.addColorStop(0, 'rgba(255, 250, 240, 0.9)');
    burst.addColorStop(1, 'rgba(255, 250, 240, 0)');
    ctx.fillStyle = burst;
    ctx.fillRect(lensX - 0.1 * W, lensY - 0.1 * W, 0.2 * W, 0.2 * W);
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.85)';
    ctx.lineWidth = 3;
    for (let r = 0; r < 8; r++) {
      const a = (r * Math.PI) / 4;
      line(lensX + Math.cos(a) * 12, lensY + Math.sin(a) * 12, lensX + Math.cos(a) * 46, lensY + Math.sin(a) * 46);
    }
    ctx.fillStyle = 'rgba(255, 248, 234, 0.3)';
    ctx.fillRect(0, 0, W, H);
  }

  // The processed strip of the three poses slides in at the wrap.
  const t = clamp01((p - STRIP_AT) / 0.2);
  if (t > 0) {
    const sh = 0.135 * H;
    const y0 = H - sh * t;
    const sx0 = 0.355 * W;
    const sx1 = 0.985 * W;
    ctx.fillStyle = '#181310';
    ctx.fillRect(sx0, y0, sx1 - sx0, sh);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx0 + 0.5, y0 + 0.5, sx1 - sx0 - 1, sh - 1);
    ctx.fillStyle = 'rgba(240, 236, 226, 0.85)';
    for (let k = 0; k < 6; k++) {
      ctx.fillRect(0.366 * W, y0 + 8 + (k * (sh - 16)) / 6, 11, 6);
      ctx.fillRect(sx1 - 0.022 * W, y0 + 8 + (k * (sh - 16)) / 6, 11, 6);
    }
    const fw = 0.165 * W;
    const fh = 0.095 * H;
    const fy = y0 + (sh - fh) / 2;
    for (let i = 0; i < 3; i++) {
      const fx = (0.395 + i * 0.185) * W;
      ctx.fillStyle = '#0d0b09';
      ctx.fillRect(fx, fy, fw, fh);
      ctx.fillStyle = '#4d6a84';
      ctx.fillRect(fx + 2, fy + 2, fw - 4, (fh - 4) * 0.62);
      ctx.fillStyle = '#8a7458';
      ctx.fillRect(fx + 2, fy + 2 + (fh - 4) * 0.62, fw - 4, (fh - 4) * 0.38);
      drawPuppet(fx + fw * 0.45, fy + fh - 5, fh * 0.7, i, false);
    }
  }
}

function updateDOM(p) {
  frameEl.textContent = `FRAME ${String(frameNo(p)).padStart(3, '0')} / ${FRAME_COUNT}`;
  const state = flashOn(p) ? 'EXPOSING' : poseIndex(p) === 2 ? 'SCENE WRAP' : 'HOLDING';
  expEl.textContent = `EXPOSURE ${exposures(p)} OF ${FLASH_AT.length} · ${state}`;
}

function progress() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return clamp01((window.scrollY || document.documentElement.scrollTop || 0) / max);
}

let lastP = -1;
function frame() {
  const p = progress();
  if (p !== lastP) {
    lastP = p;
    draw();
    updateDOM(p);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  layout();
  lastP = -1;
});
layout();
requestAnimationFrame(frame);
