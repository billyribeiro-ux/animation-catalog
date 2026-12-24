/**
 * Halftone dot retarget swap. One fixed halftone screen serves two front-page portraits:
 * every dot stores a radius sampled from edition A and from edition B at its grid slot.
 * Scroll drives the swap, so the mid stop shows the field mid-flight - dots streaking
 * along their own flight vectors, radii reaching toward the union of both portraits, ink
 * blending from normal black to press red - before edition B resolves.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 9; // px between dot centres on the screen
const SCREEN_ANGLE = 18; // degrees of the halftone screen
const R_MAX_FACTOR = 0.62; // largest dot radius as a share of CELL
const GAMMA = 0.9; // tone curve: higher = heavier midtones
const SWAP_START = 0.1; // scroll progress where the swap begins
const SWAP_END = 0.9; // scroll progress where edition B is resolved
const TRAVEL = 34; // px a full-contrast dot may stray mid-flight
const UNION_BOOST = 0.85; // how far mid-flight radii reach toward both ghosts
const STRETCH = 2.4; // mid-flight streak elongation
const INK = [26, 22, 18];
const RED = [201, 39, 30];
const PAPER = '#faf6e9';
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const view = document.querySelector('[data-plate-view]');
const canvas = document.querySelector('[data-plate]');
const ctx = canvas.getContext('2d');
const headstack = document.querySelector('[data-headstack]');
const edchip = document.querySelector('[data-edchip]');
const stamp = document.querySelector('[data-stamp]');
const swapOut = document.querySelector('[data-swap]');
const fill = document.querySelector('[data-fill]');

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// --- The two front-page portraits, painted once and sampled by tone ---------------------------
const PW = 720;
const PH = 420;

function paintA() {
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const g = c.getContext('2d');
  g.fillStyle = '#e8e2d2';
  g.fillRect(0, 0, PW, PH);
  g.fillStyle = '#c5bca7';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(320, 0);
  g.lineTo(90, PH);
  g.lineTo(0, PH);
  g.closePath();
  g.fill();
  // shoulders and jacket
  g.fillStyle = '#292420';
  g.beginPath();
  g.moveTo(112, PH);
  g.bezierCurveTo(146, 336, 196, 304, 240, 296);
  g.lineTo(336, 296);
  g.bezierCurveTo(382, 304, 428, 340, 458, PH);
  g.closePath();
  g.fill();
  // neck
  g.fillStyle = '#d8c09e';
  g.fillRect(252, 250, 76, 52);
  g.fillStyle = '#b79671';
  g.fillRect(304, 250, 24, 52);
  // head
  const skin = g.createRadialGradient(266, 160, 20, 292, 196, 96);
  skin.addColorStop(0, '#f2e0c1');
  skin.addColorStop(1, '#d2b28a');
  g.fillStyle = skin;
  g.beginPath();
  g.ellipse(288, 190, 64, 86, 0, 0, TAU);
  g.fill();
  // bob: dome, straight fringe and side curtains in one dark mass
  g.fillStyle = '#1d1813';
  g.beginPath();
  g.moveTo(214, 268);
  g.bezierCurveTo(202, 148, 234, 90, 288, 88);
  g.bezierCurveTo(342, 90, 374, 148, 362, 268);
  g.lineTo(338, 268);
  g.bezierCurveTo(346, 222, 344, 180, 334, 158);
  g.lineTo(242, 158);
  g.bezierCurveTo(232, 180, 230, 222, 238, 268);
  g.closePath();
  g.fill();
  // face marks
  g.fillStyle = '#17110c';
  g.beginPath();
  g.ellipse(264, 188, 5.5, 4, 0, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(314, 188, 5.5, 4, 0, 0, TAU);
  g.fill();
  g.strokeStyle = '#241c14';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(252, 174);
  g.quadraticCurveTo(263, 168, 274, 173);
  g.stroke();
  g.beginPath();
  g.moveTo(303, 173);
  g.quadraticCurveTo(314, 168, 325, 174);
  g.stroke();
  g.strokeStyle = '#b1936c';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(289, 194);
  g.quadraticCurveTo(285, 210, 291, 216);
  g.stroke();
  g.strokeStyle = '#7c4a37';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(271, 238);
  g.quadraticCurveTo(289, 244, 307, 238);
  g.stroke();
  return c;
}

function paintB() {
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const g = c.getContext('2d');
  g.fillStyle = '#eae4d4';
  g.fillRect(0, 0, PW, PH);
  g.fillStyle = '#c8bfa9';
  g.beginPath();
  g.moveTo(PW, 120);
  g.lineTo(PW, PH);
  g.lineTo(430, PH);
  g.closePath();
  g.fill();
  // suit with shirt and tie
  g.fillStyle = '#1f1b18';
  g.beginPath();
  g.moveTo(312, PH);
  g.bezierCurveTo(346, 336, 400, 304, 446, 294);
  g.lineTo(470, 254);
  g.lineTo(494, 294);
  g.bezierCurveTo(540, 304, 592, 338, 626, PH);
  g.closePath();
  g.fill();
  g.fillStyle = '#efe8d5';
  g.beginPath();
  g.moveTo(446, 294);
  g.lineTo(470, 254);
  g.lineTo(494, 294);
  g.lineTo(483, 360);
  g.lineTo(470, 372);
  g.lineTo(457, 360);
  g.closePath();
  g.fill();
  g.fillStyle = '#39291b';
  g.beginPath();
  g.moveTo(470, 262);
  g.lineTo(481, 292);
  g.lineTo(470, 356);
  g.lineTo(459, 292);
  g.closePath();
  g.fill();
  // neck and head
  g.fillStyle = '#d3b995';
  g.fillRect(442, 236, 56, 60);
  const skin = g.createRadialGradient(446, 128, 18, 474, 180, 104);
  skin.addColorStop(0, '#f4e3c3');
  skin.addColorStop(1, '#cfaf86');
  g.fillStyle = skin;
  g.beginPath();
  g.ellipse(470, 176, 70, 90, 0, 0, TAU);
  g.fill();
  // beard mass over jaw and chin
  g.fillStyle = '#221a12';
  g.beginPath();
  g.ellipse(470, 242, 58, 48, 0, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(414, 196, 16, 34, 0.25, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(526, 196, 16, 34, -0.25, 0, TAU);
  g.fill();
  g.fillStyle = '#b08a5f';
  g.beginPath();
  g.ellipse(470, 246, 17, 6, 0, 0, TAU);
  g.fill();
  // glasses
  g.strokeStyle = '#17110c';
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.beginPath();
  if (g.roundRect) g.roundRect(418, 154, 46, 36, 10);
  else g.rect(418, 154, 46, 36);
  g.stroke();
  g.beginPath();
  if (g.roundRect) g.roundRect(476, 154, 46, 36, 10);
  else g.rect(476, 154, 46, 36);
  g.stroke();
  g.beginPath();
  g.moveTo(464, 170);
  g.lineTo(476, 170);
  g.stroke();
  g.beginPath();
  g.moveTo(418, 168);
  g.lineTo(402, 162);
  g.stroke();
  g.beginPath();
  g.moveTo(522, 168);
  g.lineTo(538, 162);
  g.stroke();
  // eyes and brows
  g.fillStyle = '#17110c';
  g.beginPath();
  g.ellipse(441, 172, 5, 3.6, 0, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(499, 172, 5, 3.6, 0, 0, TAU);
  g.fill();
  g.strokeStyle = '#241c14';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(420, 144);
  g.quadraticCurveTo(440, 138, 460, 143);
  g.stroke();
  g.beginPath();
  g.moveTo(480, 143);
  g.quadraticCurveTo(500, 138, 520, 144);
  g.stroke();
  return c;
}

const imgA = paintA().getContext('2d').getImageData(0, 0, PW, PH).data;
const imgB = paintB().getContext('2d').getImageData(0, 0, PW, PH).data;
const tone = (img, i) => (0.2126 * img[i] + 0.7152 * img[i + 1] + 0.0722 * img[i + 2]) / 255;

// --- The fixed halftone screen ----------------------------------------------------------------
let W = 1;
let H = 1;
let dots = [];

function build() {
  W = Math.max(1, view.clientWidth);
  H = Math.max(1, view.clientHeight);
  canvas.width = W;
  canvas.height = H;
  const ang = (SCREEN_ANGLE * Math.PI) / 180;
  const cosA = Math.cos(ang);
  const sinA = Math.sin(ang);
  const scale = Math.max(W / PW, H / PH);
  const ox = (W - PW * scale) / 2;
  const oy = (H - PH * scale) / 2;
  const rMax = CELL * R_MAX_FACTOR;
  const half = Math.ceil(Math.hypot(W, H) / 2 / CELL) + 2;
  dots = [];
  let seed = 1;
  for (let gy = -half; gy <= half; gy++) {
    for (let gx = -half; gx <= half; gx++) {
      const ux = gx * CELL;
      const uy = gy * CELL;
      const x = W / 2 + ux * cosA - uy * sinA;
      const y = H / 2 + ux * sinA + uy * cosA;
      if (x < -4 || y < -4 || x > W + 4 || y > H + 4) continue;
      const px = Math.min(PW - 1, Math.max(0, Math.round((x - ox) / scale)));
      const py = Math.min(PH - 1, Math.max(0, Math.round((y - oy) / scale)));
      const i = (py * PW + px) * 4;
      const rA = rMax * Math.pow(1 - tone(imgA, i), GAMMA);
      const rB = rMax * Math.pow(1 - tone(imgB, i), GAMMA);
      if (Math.max(rA, rB) < 0.45) continue;
      seed += 1;
      const dir = hash(seed * 12.9898) * TAU;
      const far = Math.pow(Math.abs(rB - rA) / rMax, 0.6);
      const mag = (0.3 + 0.7 * far) * (0.65 + 0.7 * hash(seed * 7.13)) * TRAVEL;
      dots.push({ x, y, rA, rB, dx: Math.cos(dir) * mag, dy: Math.sin(dir) * mag, ang: dir, mag });
    }
  }
}

// --- One frame of the plate, a pure function of swap progress ---------------------------------
function draw(e) {
  e = clamp01(e);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  const s = Math.sin(Math.PI * e);
  const cr = Math.round(INK[0] + (RED[0] - INK[0]) * e);
  const cg = Math.round(INK[1] + (RED[1] - INK[1]) * e);
  const cb = Math.round(INK[2] + (RED[2] - INK[2]) * e);
  ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
  const path = new Path2D();
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    const lerp = d.rA + (d.rB - d.rA) * e;
    const uni = d.rA > d.rB ? d.rA : d.rB;
    const r = lerp + (uni - lerp) * UNION_BOOST * s;
    if (r < 0.5) continue;
    const x = d.x + d.dx * s;
    const y = d.y + d.dy * s;
    if (s > 0.1 && r > 1.4) {
      const rx = r * (1 + STRETCH * s);
      const ry = Math.max(0.7, r * (1 - 0.35 * s));
      path.moveTo(x + Math.cos(d.ang) * rx, y + Math.sin(d.ang) * rx);
      path.ellipse(x, y, rx, ry, d.ang, 0, TAU);
    } else {
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, TAU);
    }
  }
  ctx.fill(path);
}

// --- Chrome around the plate: headline roll, chip, stamp, rail --------------------------------
function dress(e) {
  const er = smooth(0.16, 0.84, e);
  headstack.style.transform = `translateY(${(-er * 50).toFixed(3)}%)`;
  if (e < 0.35) {
    edchip.textContent = 'Final edition';
    edchip.classList.remove('red');
  } else if (e > 0.65) {
    edchip.textContent = 'Late extra';
    edchip.classList.add('red');
  } else {
    edchip.textContent = 'Plates swapping';
    edchip.classList.add('red');
  }
  stamp.style.opacity = smooth(0.86, 0.97, e).toFixed(3);
  swapOut.textContent = `SWAP ${String(Math.round(e * 100)).padStart(3, '0')}%`;
  fill.style.transform = `scaleX(${e.toFixed(4)})`;
}

function update() {
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const p = max > 0 ? clamp01((window.scrollY || 0) / max) : 0;
  const e = smooth(SWAP_START, SWAP_END, p);
  draw(e);
  dress(e);
}

window.addEventListener('scroll', update, { passive: true });
window.addEventListener('resize', () => {
  build();
  update();
});
build();
update();
