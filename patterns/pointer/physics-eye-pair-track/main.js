/**
 * Eye pair tracking.
 *
 * Each pupil is an under-damped spring chasing a clamped target inside its sclera, so the
 * gaze arrives with a lively overshoot. Distance to the pointer drives pupil dilation and a
 * slight squint; pointer speed raises the brows. Blinks run on a random scheduler with the
 * occasional double blink. Micro-saccades keep the eyes alive when nothing moves.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GAZE_STIFF = 110; // pupil spring stiffness
const GAZE_DAMP = 11; // pupil spring damping
const MAX_GAZE = 0.28; // furthest the pupil travels, as a share of eye width
const DILATE_NEAR = 0.3; // extra pupil size when the pointer is close
const BLINK_MIN_GAP = 2.0; // shortest rest between blinks, seconds
const BLINK_MAX_GAP = 5.2; // longest rest between blinks, seconds
const BLINK_TIME = 0.28; // seconds for one blink
const SQUINT_SPEED = 1800; // pointer speed that reads as full squint, px/s
// ----------------------------------------------------------------------------------------------

const BG = '#f3c73f';
const INK = '#241f15';
const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const gazeOut = document.querySelector('[data-gaze]');
const blinksOut = document.querySelector('[data-blinks]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let eyeW = 300;
let eyeH = 220;
let eyeY = 0;
let centers = [[0, 0], [0, 0]];

const eyes = [
  { gx: 0, gy: 0, vx: 0, vy: 0 },
  { gx: 0, gy: 0, vx: 0, vy: 0 },
];
const pointer = { x: -9999, y: -9999, lastT: 0, speed: 0 };
let dilate = 1;
let blinkAt = 1.6;
let blinkT = -1;
let blinkCount = 0;
let browRaise = 0;
let nextSaccade = 2;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  eyeW = Math.min(W * 0.25, 330);
  eyeH = eyeW * 0.74;
  eyeY = H * 0.6;
  const gap = eyeW * 0.24;
  centers = [
    [W / 2 - gap / 2 - eyeW / 2, eyeY],
    [W / 2 + gap / 2 + eyeW / 2, eyeY],
  ];
}

function clampToCircle(x, y, r) {
  const d = Math.hypot(x, y);
  if (d > r) return [(x / d) * r, (y / d) * r];
  return [x, y];
}

function step(dt, t) {
  if (blinkT >= 0) {
    blinkT += dt;
    if (blinkT >= BLINK_TIME) {
      blinkT = -1;
      blinkCount++;
      const gap = BLINK_MIN_GAP + Math.random() * (BLINK_MAX_GAP - BLINK_MIN_GAP);
      blinkAt = Math.random() < 0.15 ? t + 0.34 : t + gap;
    }
  } else if (t >= blinkAt) {
    blinkT = 0;
  }

  if (t > nextSaccade) {
    for (const eye of eyes) {
      eye.vx += (Math.random() - 0.5) * 220;
      eye.vy += (Math.random() - 0.5) * 160;
    }
    nextSaccade = t + 1 + Math.random() * 2.4;
  }

  const far = pointer.x < -9000;
  const squint = far ? 0 : Math.min(1, pointer.speed / SQUINT_SPEED);
  const lidBase = squint * 0.1;
  let anyBlink = blinkT >= 0 ? Math.sin((Math.PI * blinkT) / BLINK_TIME) : 0;
  const lid = Math.min(1, lidBase + anyBlink);
  const browTarget = squint * 14 + anyBlink * 6;
  browRaise += (browTarget - browRaise) * Math.min(1, dt * 7);

  let near = 0;
  if (!far) {
    for (const [cx, cy] of centers) {
      near = Math.max(near, 1 - Math.min(1, Math.hypot(pointer.x - cx, pointer.y - cy) / 620));
    }
  }
  dilate += (1 + near * DILATE_NEAR - dilate) * Math.min(1, dt * 5);

  const maxOff = eyeW * MAX_GAZE;
  centers.forEach(([cx, cy], i) => {
    const eye = eyes[i];
    let tx = 0;
    let ty = 0;
    if (!far) [tx, ty] = clampToCircle(pointer.x - cx, pointer.y - cy, maxOff);
    eye.vx += ((tx - eye.gx) * GAZE_STIFF - eye.vx * GAZE_DAMP) * dt;
    eye.vy += ((ty - eye.gy) * GAZE_STIFF - eye.vy * GAZE_DAMP) * dt;
    eye.gx += eye.vx * dt;
    eye.gy += eye.vy * dt;
  });
  pointer.speed *= Math.exp(-4 * dt);
  return lid;
}

function drawEye([cx, cy], eye, lid) {
  const rx = eyeW / 2;
  const ry = eyeH / 2;
  const outline = Math.max(5, eyeW * 0.035);

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  // Sclera with a soft top shade.
  ctx.fillStyle = '#fbfaf4';
  ctx.fillRect(cx - rx, cy - ry, eyeW, eyeH);
  const shade = ctx.createLinearGradient(0, cy - ry, 0, cy);
  shade.addColorStop(0, 'rgba(36, 31, 21, 0.12)');
  shade.addColorStop(1, 'rgba(36, 31, 21, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(cx - rx, cy - ry, eyeW, ry);

  // Iris, pupil, highlights.
  const ix = cx + eye.gx;
  const iy = cy + eye.gy;
  const irisR = eyeH * 0.42;
  const iris = ctx.createRadialGradient(ix - irisR * 0.3, iy - irisR * 0.35, irisR * 0.15, ix, iy, irisR);
  iris.addColorStop(0, '#9a6626');
  iris.addColorStop(0.65, '#6e4214');
  iris.addColorStop(1, '#3a2409');
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
  ctx.fill();
  const pupilR = irisR * 0.46 * dilate;
  ctx.fillStyle = '#16120c';
  ctx.beginPath();
  ctx.arc(ix, iy, pupilR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(ix - irisR * 0.34, iy - irisR * 0.38, irisR * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.beginPath();
  ctx.arc(ix + irisR * 0.28, iy + irisR * 0.3, irisR * 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Lids close over the eye while blinking or squinting.
  if (lid > 0.012) {
    ctx.fillStyle = BG;
    ctx.fillRect(cx - rx, cy - ry, eyeW, lid * 0.56 * eyeH);
    ctx.fillRect(cx - rx, cy + ry - lid * 0.42 * eyeH, eyeW, lid * 0.42 * eyeH);
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(4, eyeW * 0.03);
    const uy = cy - ry + lid * 0.56 * eyeH;
    ctx.beginPath();
    ctx.moveTo(cx - rx, uy);
    ctx.quadraticCurveTo(cx, uy + eyeH * 0.07, cx + rx, uy);
    ctx.stroke();
  }
  ctx.restore();

  // Outline and brow.
  ctx.strokeStyle = INK;
  ctx.lineWidth = outline;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  const by = cy - ry - eyeW * 0.16 - browRaise;
  ctx.lineWidth = Math.max(9, eyeW * 0.075);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - eyeW * 0.3, by + eyeW * 0.02);
  ctx.quadraticCurveTo(cx, by - eyeW * 0.06, cx + eyeW * 0.3, by + eyeW * 0.02);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function draw(lid) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  drawEye(centers[0], eyes[0], lid);
  drawEye(centers[1], eyes[1], lid);
}

let last = performance.now();
let tick = 0;

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const lid = step(dt, t);
  draw(lid);
  tick++;
  if (tick % 12 === 0) {
    const { gx, gy } = eyes[1];
    const deg = Math.round(Math.atan2(gy, Math.abs(gx) + Math.abs(gy) < 1e-3 ? 1 : gx) * (180 / Math.PI));
    gazeOut.textContent = `${deg >= 0 ? '+' : '−'}${String(Math.abs(deg)).padStart(2, '0')}°`;
    blinksOut.textContent = String(blinkCount);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', (event) => {
  const dt = Math.min(0.05, Math.max(0.008, (event.timeStamp - pointer.lastT) / 1000));
  if (pointer.x > -9000) {
    const inst = Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) / dt;
    pointer.speed = Math.min(3000, pointer.speed * 0.5 + inst * 0.5);
  }
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.lastT = event.timeStamp;
});

window.addEventListener('resize', layout);

layout();
requestAnimationFrame(frame);
