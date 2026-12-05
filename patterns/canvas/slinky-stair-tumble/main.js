/**
 * Slinky walking down a staircase, forever.
 *
 * The walk alternates two half-cycles: the top of the spring hops ballistically onto the
 * next tread while the bottom stays planted (the coils stretch), then the bottom hops up to
 * join it (the coils bunch). The coils ride a sagging curve between the two ends, squash
 * for a beat on each landing, and the walk restarts from the top tread when the stairs run
 * out of viewport.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STEP_W = 0.115; // tread depth, share of width
const STEP_H = 0.105; // riser height, share of height
const PERIOD = 1.35; // seconds for one full step of the walk
const COILS = 13; // coils drawn in the spring
const COIL_R = 0.029; // coil radius, share of width
const HOP = 0.05; // hop height of the airborne end, share of height
const FIRST_STEP = 1; // the tread the walk starts on
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stepOut = document.querySelector('[data-step]');
const spanOut = document.querySelector('[data-span]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let W = 1, H = 1, u = 1, SW = 100, SH = 60, iMax = 6;
let walk = FIRST_STEP;

const stepX = (i) => i * SW - W * 0.06;
const stepY = (i) => H * 0.16 + i * SH;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
  SW = STEP_W * W;
  SH = STEP_H * H;
  iMax = 0;
  while (stepY(iMax) < H + SH && stepX(iMax) < W + SW) iMax++;
  if (iMax < 4) iMax = 4;
}

function drawSteps() {
  // wall
  ctx.fillStyle = '#ebe5d8';
  ctx.fillRect(0, 0, W, H);
  const wash = ctx.createLinearGradient(0, 0, W, H);
  wash.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
  wash.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  wash.addColorStop(1, 'rgba(120, 96, 60, 0.12)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);
  // framed picture on the wall, left of the copy block so it never covers the headline
  const fx = W * 0.56;
  const fy = H * 0.14;
  const fw = Math.min(W * 0.09, 96);
  ctx.fillStyle = '#b09a72';
  ctx.fillRect(fx - fw / 2 - 5, fy - 5, fw + 10, (fw * 0.68) + 10);
  ctx.fillStyle = '#f6f1e4';
  ctx.fillRect(fx - fw / 2, fy, fw, fw * 0.68);
  ctx.strokeStyle = '#b8451a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(fx - fw * 0.1, fy + fw * 0.42, fw * 0.22, Math.PI, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#241f16';
  ctx.beginPath();
  ctx.arc(fx + fw * 0.12, fy + fw * 0.42, fw * 0.22, Math.PI, TAU);
  ctx.stroke();

  for (let s = 0; s <= iMax; s++) {
    const x = stepX(s);
    const y = stepY(s);
    // riser
    ctx.fillStyle = '#a5764a';
    ctx.fillRect(x + SW - 7 * u, y, 7 * u, SH);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.fillRect(x + SW - 7 * u, y, 2 * u, SH);
    // tread top
    ctx.fillStyle = '#c59764';
    ctx.fillRect(x, y, SW - 7 * u, 8 * u);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(x, y, SW - 7 * u, 2 * u);
    // shadow under the nosing
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.fillRect(x, y + 8 * u, SW - 7 * u, 4 * u);
  }
}

function render(t) {
  drawSteps();

  const i = Math.floor(walk);
  const p = walk - i;
  const fx0 = stepX(i) + SW * 0.16;
  const fy0 = stepY(i);
  const fx1 = stepX(i + 1) + SW * 0.16;
  const fy1 = stepY(i + 1);
  const bx0 = stepX(i) + SW * 0.8;
  const by0 = stepY(i);
  const bx1 = stepX(i + 1) + SW * 0.8;
  const by1 = stepY(i + 1);

  let tx, ty, bxx, byy;
  if (p < 0.5) {
    const q = p / 0.5;
    tx = fx0 + (fx1 - fx0) * q;
    ty = fy0 + (fy1 - fy0) * q - HOP * H * Math.sin(Math.PI * q);
    bxx = bx0;
    byy = by0;
  } else {
    const q = (p - 0.5) / 0.5;
    tx = fx1;
    ty = fy1;
    bxx = bx0 + (bx1 - bx0) * q;
    byy = by0 + (by1 - by0) * q - HOP * H * Math.sin(Math.PI * q);
  }

  const span = Math.hypot(tx - bxx, ty - byy);
  const z1 = (p - 0.46) / 0.05;
  const z2 = (p - 0.96) / 0.05;
  const squash = Math.exp(-z1 * z1) + Math.exp(-z2 * z2);

  const sag = span > SW * 1.25 ? 12 * u : Math.max(6 * u, span * 0.42 - 4 * u);
  // when the spring is bunched up, fan the coils vertically so it reads as a standing
  // compressed spring instead of a flat pancake
  const bunch = Math.max(0, SW * 1.25 - span) / (SW * 1.25);
  const cx = (bxx + tx) / 2;
  const cy = (byy + ty) / 2 + sag;
  const qx = (q) => {
    const a = 1 - q;
    return a * a * bxx + 2 * a * q * cx + q * q * tx;
  };
  const qy = (q) => {
    const a = 1 - q;
    return a * a * byy + 2 * a * q * cy + q * q * ty;
  };

  // contact shadows
  ctx.fillStyle = 'rgba(40, 24, 12, 0.22)';
  if (p < 0.5) {
    const hgt = Math.min(1, (fy1 - ty) / (HOP * H));
    ctx.beginPath();
    ctx.ellipse(tx, fy1 + 3 * u, (20 + 14 * hgt) * u, 4 * u, 0, 0, TAU);
    ctx.fill();
  } else {
    const hgt = Math.min(1, (by1 - byy) / (HOP * H));
    ctx.beginPath();
    ctx.ellipse(bxx, by1 + 3 * u, (20 + 14 * hgt) * u, 4 * u, 0, 0, TAU);
    ctx.fill();
  }

  // coils
  const rx = COIL_R * W;
  const ryBase = rx * 0.36;
  const wobble = span > SW * 1.3 ? 2.2 * u : 0.6 * u;
  for (let k = 0; k < COILS; k++) {
    const q = (k + 0.5) / COILS;
    const x = qx(q) + Math.sin(k * 1.9 + walk * 8) * wobble;
    const y = qy(q) + q * (10 + 44 * bunch) * u;
    const ry = ryBase * (1 + 0.5 * bunch) * (1 - 0.45 * Math.min(1, squash));
    const hue = ((k * 300) / COILS + 8) % 360;
    ctx.lineWidth = 3 * u;
    ctx.strokeStyle = 'hsl(' + hue + ' 62% 40%)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, Math.PI, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'hsl(' + hue + ' 78% 60%)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI);
    ctx.stroke();
  }

  // contact pads on planted ends
  ctx.fillStyle = 'rgba(40, 24, 12, 0.5)';
  if (p < 0.5) {
    ctx.beginPath();
    ctx.ellipse(bxx, byy + 1.5 * u, 8 * u, 3 * u, 0, 0, TAU);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(tx, ty + 1.5 * u, 8 * u, 3 * u, 0, 0, TAU);
    ctx.fill();
  }

  if (stepOut) stepOut.textContent = String(i + 1).padStart(2, '0');
  if (spanOut) spanOut.textContent = String(Math.round(span)).padStart(3, '0') + 'px';
}

let last = -1;

function frame(nowMs) {
  const t = nowMs / 1000;
  if (last < 0) last = t;
  const dt = Math.min(0.05, Math.max(0.0005, t - last));
  last = t;
  walk += dt / PERIOD;
  if (Math.floor(walk) >= iMax) walk = FIRST_STEP;
  render(t);
  requestAnimationFrame(frame);
}

layout();
render(0.001);
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
