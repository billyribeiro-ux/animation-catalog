/**
 * Compare wipe divider.
 *
 * Two treatments of one photograph are stacked on a canvas: the original colour proof on the
 * left of the divider and a duotone poster plate on the right. Pressing anywhere moves the
 * divider to the pointer and dragging wipes between the two with a hard, precise edge. The
 * duotone plate is computed once from the photo at a small working size and upscaled, so the
 * per-frame cost is three drawImage calls and the divider line.
 */

// --- Tunables ---------------------------------------------------------------------------------
const START = 0.52; // divider position on load
const MIN = 0.06; // divider clamp, fraction of width
const MAX = 0.94;
const FOLLOW = 16; // per-second stiffness while the pointer is down
const DUO_INK = [26, 20, 48]; // deep navy of the duotone plate
const DUO_PAPER = [242, 234, 217]; // warm paper of the duotone plate
const PROC_W = 460; // working size of the duotone pass
const PROC_H = 288;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const wipeLabel = document.querySelector('[data-wipe]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const photo = new Image();
photo.src = '/assets/abstract-02.jpg';

// The duotone plate: luminance is posterised into three steps between ink and paper.
const plate = document.createElement('canvas');
plate.width = PROC_W;
plate.height = PROC_H;
let plateReady = false;
photo.onload = () => {
  try {
    const g = plate.getContext('2d');
    const ia = photo.naturalWidth / photo.naturalHeight;
    const pa = PROC_W / PROC_H;
    let dw;
    let dh;
    if (ia > pa) {
      dh = PROC_H;
      dw = PROC_H * ia;
    } else {
      dw = PROC_W;
      dh = PROC_W / ia;
    }
    g.drawImage(photo, (PROC_W - dw) / 2, (PROC_H - dh) / 2, dw, dh);
    const data = g.getImageData(0, 0, PROC_W, PROC_H);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const lum = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
      const t = lum > 0.64 ? 1 : lum > 0.38 ? 0.56 : 0.06;
      px[i] = DUO_INK[0] + (DUO_PAPER[0] - DUO_INK[0]) * t;
      px[i + 1] = DUO_INK[1] + (DUO_PAPER[1] - DUO_INK[1]) * t;
      px[i + 2] = DUO_INK[2] + (DUO_PAPER[2] - DUO_INK[2]) * t;
    }
    g.putImageData(data, 0, 0);
    plateReady = true;
  } catch (error) {
    plateReady = false;
  }
};

let width = 1;
let height = 1;
function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
}
layout();

// Wipe state: the divider eases toward the pressed pointer, then tracks it exactly.
let dividerX = START;
let targetX = START;
let dragging = false;
const toFraction = (clientX) => {
  const rect = stage.getBoundingClientRect();
  return Math.min(MAX, Math.max(MIN, (clientX - rect.left) / rect.width));
};
stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  targetX = toFraction(event.clientX);
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove', (event) => {
  if (dragging) targetX = toFraction(event.clientX);
});
const release = () => {
  dragging = false;
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

function drawCover(image, dx, dy, dw, dh) {
  const ia = image.width / image.height;
  const da = dw / dh;
  let sw;
  let sh;
  let sx;
  let sy;
  if (ia > da) {
    sh = image.height;
    sw = sh * da;
    sx = (image.width - sw) / 2;
    sy = 0;
  } else {
    sw = image.width;
    sh = sw / da;
    sx = 0;
    sy = (image.height - sh) / 2;
  }
  ctx.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
}

function render(dt) {
  const w = canvas.width;
  const h = canvas.height;
  dividerX += (targetX - dividerX) * (1 - Math.exp(-dt * FOLLOW));
  const x = dividerX * w;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#101216';
  ctx.fillRect(0, 0, w, h);

  // left: the colour proof
  if (photo.complete && photo.naturalWidth) {
    drawCover(photo, 0, 0, Math.round(x) + 1, h);
  }
  // right: the duotone plate
  const right = Math.round(w - x) + 1;
  if (plateReady) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, 0, w - x, h);
    ctx.clip();
    drawCover(plate, x, 0, right, h);
    ctx.restore();
  }

  // the divider: precise 2px edge, end caps and a grab handle
  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(x - DPR, 0, 2 * DPR, h);
  const capH = 26 * DPR;
  ctx.fillRect(x - 6 * DPR, 0, 12 * DPR, capH);
  ctx.fillRect(x - 6 * DPR, h - capH, 12 * DPR, capH);
  const hy = h / 2;
  const hr = 21 * DPR;
  ctx.beginPath();
  ctx.arc(x, hy, hr, 0, Math.PI * 2);
  ctx.fillStyle = '#f4f1ea';
  ctx.fill();
  ctx.lineWidth = 2 * DPR;
  ctx.strokeStyle = 'rgba(16, 18, 22, 0.7)';
  ctx.stroke();
  ctx.strokeStyle = '#101216';
  ctx.lineWidth = 2.4 * DPR;
  const gap = 5.5 * DPR;
  const head = 7 * DPR;
  ctx.beginPath();
  ctx.moveTo(x - gap, hy - head);
  ctx.lineTo(x - gap - head, hy);
  ctx.lineTo(x - gap, hy + head);
  ctx.moveTo(x + gap, hy - head);
  ctx.lineTo(x + gap + head, hy);
  ctx.lineTo(x + gap, hy + head);
  ctx.stroke();

  if (wipeLabel) wipeLabel.textContent = `${(dividerX * 100).toFixed(1)}%`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(stage);
