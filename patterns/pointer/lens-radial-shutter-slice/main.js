/**
 * Radial shutter slice lens.
 *
 * A monochrome architectural contact-sheet layer covers the viewport while a hidden, vibrant
 * chromatic plate sits directly underneath. A circular optical lens follows the pointer and
 * clips the hidden layer through rotating radial pie-slice apertures separated by dark
 * mechanical shutter blades, framed by a graduated aperture bezel.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LENS_RADIUS = 195; // outer radius of the shutter lens in px
const SLICE_COUNT = 8; // number of radial shutter apertures around the dial
const OPEN_RATIO = 0.56; // fraction of each sector that is open to the hidden layer
const ROTATION_SPEED = 0.42; // radians per second of continuous shutter rotation
const VELOCITY_SPIN = 0.004; // extra rotational kick added by pointer velocity
const FOLLOW_RATE = 12; // exponential smoothing rate for lens position (1/s)
const REST_ANCHOR = [0.73, 0.38]; // normalized resting position before hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const degOut = document.querySelector('[data-deg]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Offscreen buffers for the monochrome outer plate and the vibrant hidden plate
const baseBuf = document.createElement('canvas');
const baseCtx = baseBuf.getContext('2d');
const revealBuf = document.createElement('canvas');
const revealCtx = revealBuf.getContext('2d');

const artImage = new Image();
artImage.src = '/assets/abstract-07.jpg';

let width = 1280;
let height = 720;
let rotorAngle = 0.35;

const pointer = {
  tx: 0,
  ty: 0,
  x: 0,
  y: 0,
  active: false,
};

function drawCover(targetCtx, img, w, h) {
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const viewAspect = w / h;
  let dw = w;
  let dh = h;
  let dx = 0;
  let dy = 0;
  if (viewAspect > imgAspect) {
    dh = w / imgAspect;
    dy = (h - dh) * 0.5;
  } else {
    dw = h * imgAspect;
    dx = (w - dw) * 0.5;
  }
  targetCtx.drawImage(img, dx, dy, dw, dh);
}

function rebuildPlates() {
  const bw = Math.round(width * DPR);
  const bh = Math.round(height * DPR);
  baseBuf.width = bw;
  baseBuf.height = bh;
  revealBuf.width = bw;
  revealBuf.height = bh;

  // --- Base visible plate: quiet warm archival paper with stark editorial typography & wireframe
  baseCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  baseCtx.fillStyle = '#f2eee6';
  baseCtx.fillRect(0, 0, width, height);

  if (artImage.complete && artImage.naturalWidth > 0) {
    baseCtx.save();
    baseCtx.filter = 'grayscale(1) contrast(1.15) brightness(1.12)';
    baseCtx.globalAlpha = 0.16;
    drawCover(baseCtx, artImage, width, height);
    baseCtx.restore();
  }

  // Swiss architectural drafting grid
  baseCtx.strokeStyle = 'rgba(22, 21, 19, 0.09)';
  baseCtx.lineWidth = 1;
  const step = Math.round(Math.min(width, height) / 9);
  baseCtx.beginPath();
  for (let gx = step; gx < width; gx += step) {
    baseCtx.moveTo(gx, 0);
    baseCtx.lineTo(gx, height);
  }
  for (let gy = step; gy < height; gy += step) {
    baseCtx.moveTo(0, gy);
    baseCtx.lineTo(width, gy);
  }
  baseCtx.stroke();

  // Editorial wireframe headline on the base layer
  baseCtx.textAlign = 'center';
  baseCtx.textBaseline = 'middle';
  baseCtx.font = `300 ${Math.round(Math.min(width * 0.105, 138))}px "Mona Sans Var", system-ui, sans-serif`;
  baseCtx.fillStyle = '#161513';
  baseCtx.fillText('APERTURE', width * 0.5, height * 0.44);
  baseCtx.strokeStyle = 'rgba(22, 21, 19, 0.35)';
  baseCtx.lineWidth = 1.5;
  baseCtx.strokeText('EXPOSURE 07', width * 0.5, height * 0.6);

  // Subtle registration marks across corners and centers
  const marks = [
    [0.28, 0.68, 'SEC. 03'],
    [0.5, 0.5, 'AXIS 00'],
    [0.73, 0.38, 'SEC. 01'],
  ];
  baseCtx.font = `500 11px ui-monospace, SFMono-Regular, Menlo, monospace`;
  baseCtx.fillStyle = 'rgba(22, 21, 19, 0.45)';
  for (const [mx, my, label] of marks) {
    const px = width * mx;
    const py = height * my;
    baseCtx.beginPath();
    baseCtx.moveTo(px - 16, py);
    baseCtx.lineTo(px + 16, py);
    baseCtx.moveTo(px, py - 16);
    baseCtx.lineTo(px, py + 16);
    baseCtx.stroke();
    baseCtx.fillText(label, px, py + 28);
  }

  // --- Hidden chromatic plate revealed through the rotating shutter slices
  revealCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  revealCtx.fillStyle = '#110d17';
  revealCtx.fillRect(0, 0, width, height);

  if (artImage.complete && artImage.naturalWidth > 0) {
    revealCtx.save();
    revealCtx.filter = 'saturate(1.45) contrast(1.12)';
    drawCover(revealCtx, artImage, width, height);
    revealCtx.restore();
  }

  // Rich luminous color overlay so the hidden layer pops unmistakably against the pale base
  const tint = revealCtx.createLinearGradient(0, 0, width, height);
  tint.addColorStop(0, 'rgba(228, 72, 38, 0.28)');
  tint.addColorStop(0.5, 'rgba(30, 18, 66, 0.25)');
  tint.addColorStop(1, 'rgba(255, 188, 58, 0.32)');
  revealCtx.fillStyle = tint;
  revealCtx.fillRect(0, 0, width, height);

  // Inverted luminous typography inside the hidden plate (exact same registration!)
  revealCtx.textAlign = 'center';
  revealCtx.textBaseline = 'middle';
  revealCtx.font = `700 ${Math.round(Math.min(width * 0.105, 138))}px "Mona Sans Var", system-ui, sans-serif`;
  revealCtx.fillStyle = '#fff5e4';
  revealCtx.fillText('APERTURE', width * 0.5, height * 0.44);
  revealCtx.fillStyle = '#ffb84d';
  revealCtx.fillText('EXPOSURE 07', width * 0.5, height * 0.6);

  // Bright orbital rings in the hidden layer
  revealCtx.strokeStyle = 'rgba(255, 245, 228, 0.38)';
  revealCtx.lineWidth = 1.5;
  for (const [mx, my] of marks) {
    revealCtx.beginPath();
    revealCtx.arc(width * mx, height * my, 76, 0, Math.PI * 2);
    revealCtx.stroke();
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointer.active) {
    pointer.tx = width * REST_ANCHOR[0];
    pointer.ty = height * REST_ANCHOR[1];
    pointer.x = pointer.tx;
    pointer.y = pointer.ty;
  }
  rebuildPlates();
  render(0);
}

function render(dt) {
  const prevX = pointer.x;
  const prevY = pointer.y;
  const alpha = dt > 0 ? 1 - Math.exp(-FOLLOW_RATE * dt) : 1;
  pointer.x += (pointer.tx - pointer.x) * alpha;
  pointer.y += (pointer.ty - pointer.y) * alpha;

  const speed = Math.hypot(pointer.x - prevX, pointer.y - prevY);
  rotorAngle = (rotorAngle + dt * ROTATION_SPEED + speed * VELOCITY_SPIN) % (Math.PI * 2);

  // 1. Paint base monochrome blueprint plate
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(baseBuf, 0, 0, width, height);

  const cx = pointer.x;
  const cy = pointer.y;
  const outerR = Math.min(LENS_RADIUS, Math.min(width, height) * 0.32);
  const innerHubR = outerR * 0.14;
  const sector = (Math.PI * 2) / SLICE_COUNT;
  const openArc = sector * OPEN_RATIO;

  // 2. Soft drop shadow beneath the mechanical lens bezel
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy + 8, outerR + 10, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(22, 21, 19, 0.14)';
  ctx.fill();
  ctx.restore();

  // 3. Dark mechanical shutter housing circle (closed blades sit behind the open wedges)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fillStyle = '#18171c';
  ctx.fill();

  // Metallic radial sheen on closed shutter leaves
  for (let i = 0; i < SLICE_COUNT; i++) {
    const start = rotorAngle + i * sector + openArc;
    const end = rotorAngle + (i + 1) * sector;
    const mid = (start + end) * 0.5;
    const bladeGrad = ctx.createLinearGradient(
      cx + Math.cos(start) * outerR,
      cy + Math.sin(start) * outerR,
      cx + Math.cos(end) * outerR,
      cy + Math.sin(end) * outerR,
    );
    bladeGrad.addColorStop(0, '#2a2830');
    bladeGrad.addColorStop(0.5, '#19181d');
    bladeGrad.addColorStop(1, '#111014');

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, outerR, start, end);
    ctx.closePath();
    ctx.fillStyle = bladeGrad;
    ctx.fill();

    // Fine brushed groove along each shutter blade
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(mid) * innerHubR, cy + Math.sin(mid) * innerHubR);
    ctx.lineTo(cx + Math.cos(mid) * outerR, cy + Math.sin(mid) * outerR);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();

  // 4. Clip to the rotating radial open slices and draw the hidden chromatic plate
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < SLICE_COUNT; i++) {
    const start = rotorAngle + i * sector;
    const end = start + openArc;
    ctx.moveTo(cx + Math.cos(start) * innerHubR, cy + Math.sin(start) * innerHubR);
    ctx.arc(cx, cy, outerR - 3, start, end);
    ctx.arc(cx, cy, innerHubR, end, start, true);
    ctx.closePath();
  }
  ctx.clip();
  ctx.drawImage(revealBuf, 0, 0, width, height);
  ctx.restore();

  // 5. Crisp metallic blade edges along every slice cut
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 232, 198, 0.45)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < SLICE_COUNT; i++) {
    const start = rotorAngle + i * sector;
    const end = start + openArc;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(start) * innerHubR, cy + Math.sin(start) * innerHubR);
    ctx.lineTo(cx + Math.cos(start) * outerR, cy + Math.sin(start) * outerR);
    ctx.moveTo(cx + Math.cos(end) * innerHubR, cy + Math.sin(end) * innerHubR);
    ctx.lineTo(cx + Math.cos(end) * outerR, cy + Math.sin(end) * outerR);
    ctx.stroke();
  }

  // 6. Outer graduated aperture bezel ring
  ctx.beginPath();
  ctx.arc(cx, cy, outerR + 5, 0, Math.PI * 2);
  ctx.strokeStyle = '#181714';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, outerR + 10, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(217, 70, 38, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Bezel tick marks rotating subtly with the shutter
  const ticks = 36;
  for (let t = 0; t < ticks; t++) {
    const a = rotorAngle * 0.5 + (t / ticks) * Math.PI * 2;
    const major = t % 3 === 0;
    const r0 = outerR + (major ? 1 : 3);
    const r1 = outerR + 9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.strokeStyle = major ? '#f2eee6' : 'rgba(242, 238, 230, 0.42)';
    ctx.lineWidth = major ? 1.4 : 0.8;
    ctx.stroke();
  }

  // Center mechanical spindle hub
  ctx.beginPath();
  ctx.arc(cx, cy, innerHubR, 0, Math.PI * 2);
  ctx.fillStyle = '#161518';
  ctx.fill();
  ctx.strokeStyle = '#d94626';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#f2eee6';
  ctx.fill();
  ctx.restore();

  const deg = Math.round(((rotorAngle * 180) / Math.PI) % 360);
  degOut.textContent = `${String(deg).padStart(3, '0')}°`;
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.tx = event.clientX - rect.left;
  pointer.ty = event.clientY - rect.top;
});

stage.addEventListener('pointerenter', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.tx = event.clientX - rect.left;
  pointer.ty = event.clientY - rect.top;
});

window.addEventListener('resize', resize);
artImage.addEventListener('load', () => {
  rebuildPlates();
  render(0);
});
document.fonts.ready.then(() => {
  rebuildPlates();
  render(0);
});

resize();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
