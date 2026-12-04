/**
 * Blueprint x-ray lens. The scene sits on the page as a photograph; inside the lens circle
 * the same scene is redrawn as a blueprint: a Sobel edge pass over a cached copy of the
 * photo supplies the white ridge lines, a navy grid backs them, and survey chrome —
 * dimension lines with live values, a scanning band, an elevation callout — measures it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EDGE_W = 400;      // offscreen width the edge pass runs at
const LENS_SCALE = 0.19; // lens radius as a share of min(viewport) side
const GRID = 26;         // minor grid spacing, css px
const FOLLOW = 11.0;     // exponential rate the lens chases the pointer (1/s)
const SCAN_SPEED = 0.32; // sweep passes per second inside the lens
const EDGE_GAIN = 3.2;   // sobel response multiplier
const EDGE_FLOOR = 42;   // 0-255 threshold under which edges are dropped
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const photo = document.querySelector('[data-photo]');
const overlay = document.querySelector('[data-overlay]');
const ctx = overlay.getContext('2d');
const scene = document.createElement('canvas');
const sctx = scene.getContext('2d', { willReadFrequently: true });
const edge = document.createElement('canvas');
const ectx = edge.getContext('2d');

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
let W = 1;
let H = 1;
let DPR = 1;
let R = 120;
let S = 1; // edge-canvas pixel per css px
let lum = null;
let photoReady = false;

function drawCover(c2d, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  c2d.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function buildEdge() {
  const ew = EDGE_W;
  const eh = Math.max(2, Math.round(EDGE_W * (H / W)));
  scene.width = ew;
  scene.height = eh;
  edge.width = ew;
  edge.height = eh;
  drawCover(sctx, photo, ew, eh);
  const data = sctx.getImageData(0, 0, ew, eh).data;
  lum = new Float32Array(ew * eh);
  for (let i = 0; i < ew * eh; i++) {
    lum[i] = (data[i * 4] * 0.2126 + data[i * 4 + 1] * 0.7152 + data[i * 4 + 2] * 0.0722) / 255;
  }
  const out = ectx.createImageData(ew, eh);
  for (let i = 0; i < ew * eh; i++) {
    out.data[i * 4] = 165;
    out.data[i * 4 + 1] = 225;
    out.data[i * 4 + 2] = 255;
  }
  for (let y = 1; y < eh - 1; y++) {
    for (let x = 1; x < ew - 1; x++) {
      const i = y * ew + x;
      const gx = (lum[i - ew + 1] + 2 * lum[i + 1] + lum[i + ew + 1])
        - (lum[i - ew - 1] + 2 * lum[i - 1] + lum[i + ew - 1]);
      const gy = (lum[i + ew - 1] + 2 * lum[i + ew] + lum[i + ew + 1])
        - (lum[i - ew - 1] + 2 * lum[i - ew] + lum[i - ew + 1]);
      const a = Math.sqrt(gx * gx + gy * gy) * EDGE_GAIN * 255 - EDGE_FLOOR;
      out.data[i * 4 + 3] = Math.max(0, Math.min(255, a));
    }
  }
  ectx.putImageData(out, 0, 0);
  S = ew / W;
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  overlay.width = Math.round(W * DPR);
  overlay.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  R = Math.max(80, Math.min(W, H) * LENS_SCALE);
  if (photoReady) buildEdge();
}

const lens = { x: 0.5, y: 0.45, ready: false };
const target = { x: 0, y: 0 };
window.addEventListener('pointermove', (e) => {
  target.x = e.clientX;
  target.y = e.clientY;
  if (!lens.ready) {
    lens.x = target.x;
    lens.y = target.y;
    lens.ready = true;
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  if (!lens.ready) {
    lens.x = W * 0.5;
    lens.y = H * 0.45;
    target.x = lens.x;
    target.y = lens.y;
    lens.ready = true;
  }
  const f = 1 - Math.exp(-FOLLOW * dt);
  lens.x += (target.x - lens.x) * f;
  lens.y += (target.y - lens.y) * f;

  ctx.clearRect(0, 0, W, H);
  if (lum) {
    const bx = lens.x - R;
    const by = lens.y - R;
    ctx.save();
    ctx.beginPath();
    ctx.arc(lens.x, lens.y, R, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(6, 17, 31, 0.95)';
    ctx.fillRect(bx, by, R * 2, R * 2);
    // survey grid: minor lines, a major line every fourth
    ctx.lineWidth = 1;
    for (let x = Math.floor(bx / GRID) * GRID; x <= lens.x + R; x += GRID) {
      const major = Math.round(x / GRID) % 4 === 0;
      ctx.strokeStyle = major ? 'rgba(120, 190, 255, 0.20)' : 'rgba(120, 190, 255, 0.09)';
      ctx.beginPath();
      ctx.moveTo(x + 0.5, by);
      ctx.lineTo(x + 0.5, lens.y + R);
      ctx.stroke();
    }
    for (let y = Math.floor(by / GRID) * GRID; y <= lens.y + R; y += GRID) {
      const major = Math.round(y / GRID) % 4 === 0;
      ctx.strokeStyle = major ? 'rgba(120, 190, 255, 0.20)' : 'rgba(120, 190, 255, 0.09)';
      ctx.beginPath();
      ctx.moveTo(bx, y + 0.5);
      ctx.lineTo(lens.x + R, y + 0.5);
      ctx.stroke();
    }
    // the wireframe scene itself, sampled from the edge pass
    ctx.drawImage(
      edge,
      bx * S, by * S, R * 2 * S, R * 2 * S,
      bx, by, R * 2, R * 2,
    );
    // scanning band sweeping the aperture
    const sy = by + ((time * SCAN_SPEED) % 1) * R * 2;
    ctx.fillStyle = 'rgba(90, 200, 255, 0.10)';
    ctx.fillRect(bx, sy, R * 2, 24);
    // dimension lines through the lens centre
    const span = R * 0.8;
    ctx.strokeStyle = 'rgba(150, 215, 255, 0.75)';
    ctx.beginPath();
    ctx.moveTo(lens.x - span, lens.y + 0.5);
    ctx.lineTo(lens.x + span, lens.y + 0.5);
    ctx.moveTo(lens.x + 0.5, lens.y - span);
    ctx.lineTo(lens.x + 0.5, lens.y + span);
    ctx.stroke();
    ctx.fillStyle = 'rgba(150, 215, 255, 0.85)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(lens.x + s * span, lens.y);
      ctx.lineTo(lens.x + s * span + s * 7, lens.y - 3.5);
      ctx.lineTo(lens.x + s * span + s * 7, lens.y + 3.5);
      ctx.moveTo(lens.x, lens.y + s * span);
      ctx.lineTo(lens.x - 3.5, lens.y + s * span - s * 7);
      ctx.lineTo(lens.x + 3.5, lens.y + s * span - s * 7);
      ctx.fill();
    }
    // crosshair
    ctx.strokeStyle = 'rgba(200, 235, 255, 0.7)';
    ctx.beginPath();
    ctx.moveTo(lens.x - 12, lens.y);
    ctx.lineTo(lens.x + 12, lens.y);
    ctx.moveTo(lens.x, lens.y - 12);
    ctx.lineTo(lens.x, lens.y + 12);
    ctx.stroke();
    ctx.restore();
    // ring, ticks and the outer halo
    ctx.strokeStyle = 'rgba(150, 215, 255, 0.85)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(lens.x, lens.y, R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150, 215, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(lens.x, lens.y, R + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150, 215, 255, 0.5)';
    ctx.beginPath();
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      ctx.moveTo(lens.x + Math.cos(a) * (R - 6), lens.y + Math.sin(a) * (R - 6));
      ctx.lineTo(lens.x + Math.cos(a) * (R + 2), lens.y + Math.sin(a) * (R + 2));
    }
    ctx.stroke();
    // live measurement labels
    const eh = edge.height;
    const sxp = Math.max(0, Math.min(edge.width - 1, Math.round(lens.x * S)));
    const syp = Math.max(0, Math.min(eh - 1, Math.round(lens.y * S)));
    const elev = Math.round(140 + lum[syp * edge.width + sxp] * 420);
    const col = String.fromCharCode(65 + Math.max(0, Math.min(11, Math.floor((lens.x / W) * 12))));
    const row = 1 + Math.max(0, Math.min(7, Math.floor((lens.y / H) * 8)));
    ctx.font = `500 10px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const east = `${((lens.x / W) * 1240).toFixed(1)} m`;
    const wE = ctx.measureText(east).width;
    ctx.fillStyle = 'rgba(4, 12, 22, 0.75)';
    ctx.fillRect(lens.x - wE / 2 - 5, lens.y - 22, wE + 10, 14);
    ctx.fillStyle = '#9fd8ff';
    ctx.fillText(east, lens.x, lens.y - 15);
    // elevation callout on a short leader line
    const ax = lens.x + (R + 8) * 0.7071;
    const ay = lens.y + (R + 8) * 0.7071;
    const cw = 132;
    const ch = 36;
    const cx = Math.min(ax + 14, W - cw - 12);
    const cy = Math.min(ay + 14, H - ch - 12);
    ctx.strokeStyle = 'rgba(120, 190, 255, 0.45)';
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.fillStyle = 'rgba(4, 12, 22, 0.88)';
    ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fd8ff';
    ctx.fillText(`ELEV ${elev} m`, cx + 10, cy + 12);
    ctx.fillStyle = 'rgba(160, 200, 230, 0.75)';
    ctx.fillText(`GRID ${col}${row} · N ${((lens.y / H) * 860).toFixed(1)}`, cx + 10, cy + 25);
  }
  requestAnimationFrame(frame);
}

photo.addEventListener('load', () => {
  photoReady = true;
  buildEdge();
});
if (photo.complete && photo.naturalWidth) {
  photoReady = true;
  buildEdge();
}
layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
