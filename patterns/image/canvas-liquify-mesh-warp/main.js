/**
 * Mesh liquify. The image is drawn through a grid of cells; vertices near the pointer are
 * pushed radially outward with a smooth falloff plus a tangential swirl, and every displaced
 * cell is re-drawn as an affine-transformed patch of the photograph. The pointer position is
 * spring-smoothed and the push breathes, so the surface keeps living after the pointer stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 180; // px around the pointer that feels the push
const PUSH = 30; // px a vertex moves at the pointer's centre
const SWIRL = 0.6; // share of the push that turns tangential
const CELL = 30; // px mesh cell
const BREATH = 0.18; // idle pulse of the push amount
const FOLLOW = 0.14; // spring toward the pointer per frame
const IMAGE_URL = '/assets/abstract-03.jpg';
// ---------------------------------------------------------------------------------------------

const panel = document.querySelector('.panel');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const img = new Image();
img.src = IMAGE_URL;

let W = 1;
let H = 1;
let cols = 1;
let rows = 1;
let restX = null;
let restY = null;
let curX = null;
let curY = null;
let moved = null;
let crop = { sx: 0, sy: 0, cw: 1, ch: 1 };
const pointer = { tx: 0, ty: 0, x: 0, y: 0, inside: false };

function resize() {
  W = Math.max(2, canvas.clientWidth);
  H = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.ceil(W / CELL);
  rows = Math.ceil(H / CELL);
  const n = (cols + 1) * (rows + 1);
  restX = new Float32Array(n);
  restY = new Float32Array(n);
  curX = new Float32Array(n);
  curY = new Float32Array(n);
  moved = new Uint8Array(n);
  let i = 0;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++, i++) {
      restX[i] = Math.min(c * CELL, W);
      restY[i] = Math.min(r * CELL, H);
    }
  }
  const s = Math.max(W / img.width, H / img.height);
  crop.cw = W / s;
  crop.ch = H / s;
  crop.sx = (img.width - crop.cw) / 2;
  crop.sy = (img.height - crop.ch) / 2;
  pointer.tx = W / 2;
  pointer.ty = H / 2;
  pointer.x = W / 2;
  pointer.y = H / 2;
}

window.addEventListener('pointermove', (e) => {
  const box = panel.getBoundingClientRect();
  const x = e.clientX - box.left;
  const y = e.clientY - box.top;
  pointer.inside = x > -60 && y > -60 && x < box.width + 60 && y < box.height + 60;
  pointer.tx = Math.max(-80, Math.min(box.width + 80, x));
  pointer.ty = Math.max(-80, Math.min(box.height + 80, y));
});

function render(t) {
  pointer.x += (pointer.tx - pointer.x) * FOLLOW;
  pointer.y += (pointer.ty - pointer.y) * FOLLOW;
  const push = PUSH * (1 + BREATH * Math.sin(t * 1.5));

  const vertsX = cols + 1;
  for (let i = 0; i < restX.length; i++) {
    const dx = restX[i] - pointer.x;
    const dy = restY[i] - pointer.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < RADIUS && d > 0.001) {
      let f = 1 - d / RADIUS;
      f = f * f * (3 - 2 * f);
      const amt = push * f;
      const ang = Math.atan2(dy, dx);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      curX[i] = restX[i] + (cos - sin * SWIRL * f) * amt;
      curY[i] = restY[i] + (sin + cos * SWIRL * f) * amt;
      moved[i] = amt > 0.25 ? 1 : 0;
    } else {
      curX[i] = restX[i];
      curY[i] = restY[i];
      moved[i] = 0;
    }
  }

  ctx.drawImage(img, crop.sx, crop.sy, crop.cw, crop.ch, 0, 0, W, H);

  const fx = crop.cw / W;
  const fy = crop.ch / H;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i00 = r * vertsX + c;
      if (!(moved[i00] | moved[i00 + 1] | moved[i00 + vertsX] | moved[i00 + vertsX + 1])) continue;
      const x00 = curX[i00];
      const y00 = curY[i00];
      ctx.setTransform(
        ((curX[i00 + 1] - x00) / CELL) * DPR,
        ((curY[i00 + 1] - y00) / CELL) * DPR,
        ((curX[i00 + vertsX] - x00) / CELL) * DPR,
        ((curY[i00 + vertsX] - y00) / CELL) * DPR,
        x00 * DPR,
        y00 * DPR
      );
      ctx.drawImage(
        img,
        crop.sx + c * CELL * fx - 0.7,
        crop.sy + r * CELL * fy - 0.7,
        CELL * fx + 1.4,
        CELL * fy + 1.4,
        -0.6,
        -0.6,
        CELL + 1.2,
        CELL + 1.2
      );
    }
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  if (pointer.inside) {
    ctx.strokeStyle = 'rgba(28, 24, 18, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#b8451a';
    ctx.fillRect(pointer.x - 1.5, pointer.y - 1.5, 3, 3);
  }
}

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}

img.decode().then(() => {
  resize();
  new ResizeObserver(resize).observe(canvas);
  requestAnimationFrame(frame);
});
