/**
 * An egg candled across its incubation days.
 *
 * Scroll advances the calendar from day 7 to day 21. The candler's beam holds on the shell:
 * red vessels spider out over the amber glow, the embryo darkens and grows an eye, the air
 * sac swells at the blunt end, and on the last day the shell star-cracks and the chick pips
 * from inside, rocking with each peck. Candling date cards tick off the days on the right.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560; // scroll track height, in viewports
const DAY_START = 7; // incubation day at the top of the scroll
const DAY_END = 21; // incubation day at the end of the scroll
const PIP_DAY = 20.4; // day the shell starts to pip
const SAC_GROW = 0.26; // how much the air sac deepens from day 7 to day 21
const EGG_CX = 0.492; // egg centre, fraction of viewport width
const EGG_CY = 0.567; // egg centre, fraction of viewport height
const EGG_RX = 0.117; // egg half-width, fraction of viewport width
const EGG_RY = 0.267; // egg half-height, fraction of viewport height
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const dayOut = document.querySelector('[data-day]');
const phaseOut = document.querySelector('[data-phase]');
const barOut = document.querySelector('[data-bar]');
const cards = [...document.querySelectorAll('[data-card]')];
const stamp = document.querySelector('[data-stamp]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let rx = 0;
let ry = 0;

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W * EGG_CX;
  cy = H * EGG_CY;
  rx = Math.min(W * EGG_RX, H * 0.22);
  ry = Math.min(H * EGG_RY, rx * 1.4);
}
window.addEventListener('resize', resize);
resize();

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (day, a, b) => smoothNum(clamp01((day - a) / (b - a)));
const smoothNum = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Unit coords inside the egg (-1..1) mapped to pixels.
const U = (x, y) => [cx + x * rx, cy + y * ry];

// --- Vessel network, generated once -----------------------------------------------------------
const vessels = [];
{
  const rnd = mulberry32(11079);
  const root = { x: 0.05, y: 0.16 };
  for (let i = 0; i < 13; i++) {
    let a = (i / 13) * Math.PI * 2 + rnd() * 0.5;
    let px = root.x;
    let py = root.y;
    let born = 0;
    const segs = [];
    const n = 3 + Math.floor(rnd() * 2);
    for (let s = 0; s < n; s++) {
      a += (rnd() - 0.5) * 0.7;
      const len = 0.15 + rnd() * 0.12;
      const nx = px + Math.cos(a) * len;
      const ny = py + Math.sin(a) * len * 0.9;
      segs.push({ x1: px, y1: py, x2: nx, y2: ny, w: 2.6 - s * 0.5, b0: born, len });
      born += len;
      if (rnd() < 0.8) {
        const ta = a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5);
        const tl = 0.09 + rnd() * 0.08;
        segs.push({ x1: nx, y1: ny, x2: nx + Math.cos(ta) * tl, y2: ny + Math.sin(ta) * tl * 0.9, w: 1.1, b0: born, len: tl });
        born += tl;
      }
      px = nx;
      py = ny;
      if ((nx * nx) / 0.9 + (ny * ny) / 0.86 > 1 || ny < -0.52) break;
    }
    vessels.push(segs);
  }
}

// --- Scene ------------------------------------------------------------------------------------

function drawVessels(day) {
  const g = clamp01((day - 3.5) / 13.5);
  const front = g * 2.4;
  const fade = 1 - 0.8 * smooth(day, 16.5, 20);
  if (fade < 0.03) return;
  ctx.lineCap = 'round';
  for (const segs of vessels) {
    for (const s of segs) {
      const t = clamp01((front - s.b0) / s.len);
      if (t <= 0.02) continue;
      const [x1, y1] = U(s.x1, s.y1);
      const [x2, y2] = U(s.x2, s.y2);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(lerp(x1, x2, t), lerp(y1, y2, t));
      ctx.lineWidth = s.w;
      ctx.strokeStyle = `rgba(122, 30, 18, ${0.85 * fade})`;
      ctx.stroke();
    }
  }
}

function drawEmbryo(day) {
  if (day < 11.5) {
    const r = (0.045 + (day - DAY_START) * 0.012) * rx;
    const [ex, ey] = U(0.08, 0.16);
    ctx.beginPath();
    ctx.ellipse(ex, ey, r, r * 0.8, 0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(88, 23, 14, 0.85)';
    ctx.fill();
  } else {
    const mr = (0.1 + (day - 11.5) * 0.032) * rx;
    const [m1x, m1y] = U(0.04, 0.1);
    const [m2x, m2y] = U(0.13, 0.24);
    ctx.fillStyle = 'rgba(70, 20, 10, 0.85)';
    ctx.beginPath();
    ctx.ellipse(m1x, m1y, mr, mr * 0.82, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(m2x, m2y, mr * 0.72, mr * 0.6, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // the eye floats bright inside the mass
    if (mr > rx * 0.16) {
      const [ex, ey] = U(0.1, 0.02);
      ctx.beginPath();
      ctx.arc(ex, ey, rx * 0.03, 0, Math.PI * 2);
      ctx.fillStyle = '#ffce8d';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex, ey, rx * 0.014, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(40, 12, 4, 0.9)';
      ctx.fill();
    }
  }
  // the chick fills the shell as hatching nears
  const fill = smooth(day, 19, 21);
  if (fill > 0.02) {
    const [gx, gy] = U(0, 0.05);
    const grad = ctx.createRadialGradient(gx, gy, rx * 0.1, gx, gy, rx * 1.12);
    grad.addColorStop(0, `rgba(44, 16, 6, ${0.95 * fill})`);
    grad.addColorStop(0.6, `rgba(44, 16, 6, ${0.8 * fill})`);
    grad.addColorStop(1, 'rgba(44, 16, 6, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  }
}

function drawSac(day) {
  const sacF = 0.16 + SAC_GROW * ((day - DAY_START) / (DAY_END - DAY_START));
  const yB = -1 + 2 * sacF;
  ctx.beginPath();
  const [ax, ay] = U(-0.75, yB);
  const [bx2, by2] = U(0, yB - 0.14);
  const [cxx, cyy] = U(0.75, yB);
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(bx2, by2, cxx, cyy);
  const [t1x, t1y] = U(1.25, -1.3);
  const [t2x, t2y] = U(-1.25, -1.3);
  ctx.lineTo(t1x, t1y);
  ctx.lineTo(t2x, t2y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(96, 42, 10, 0.6)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(bx2, by2, cxx, cyy);
  ctx.strokeStyle = 'rgba(70, 28, 6, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  return yB;
}

function drawPip(yB, day, t) {
  const pipT = clamp01((day - PIP_DAY) / 0.6);
  if (pipT <= 0.02) return;
  const [px, py] = U(0.02, yB + 0.14);
  // bright bloodless glow leaking through the crack
  const grad = ctx.createRadialGradient(px, py, 2, px, py, rx * 0.5);
  grad.addColorStop(0, `rgba(255, 196, 100, ${0.5 * pipT})`);
  grad.addColorStop(1, 'rgba(255, 196, 100, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(px - rx * 0.5, py - rx * 0.5, rx, rx);
  // star crack
  const rnd = mulberry32(42);
  for (let i = 0; i < 6; i++) {
    const a = -0.5 + (i / 6) * Math.PI * 2 + rnd() * 0.4;
    let lx = px;
    let ly = py;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    const segs = 2 + (i % 2);
    for (let s = 0; s < segs; s++) {
      const segLen = (11 + rnd() * 12) * pipT;
      const a2 = a + (rnd() - 0.5) * 0.7;
      lx += Math.cos(a2) * segLen;
      ly += Math.sin(a2) * segLen;
      ctx.lineTo(lx, ly);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(255, 196, 100, ${0.45 * pipT})`;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = `rgba(45, 18, 4, ${0.95 * pipT})`;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 233, 184, ${0.9 * pipT})`;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  // the beak through the shell and a lifted chip
  const b = 14 * pipT;
  ctx.beginPath();
  ctx.moveTo(px + b * 0.2, py + b * 0.15);
  ctx.lineTo(px + b * 1.15, py - b * 0.55);
  ctx.lineTo(px + b * 0.45, py - b * 0.9);
  ctx.closePath();
  ctx.fillStyle = '#d8a458';
  ctx.fill();
  ctx.strokeStyle = '#5a3210';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.save();
  ctx.translate(px + b * 1.9, py - b * 0.5);
  ctx.rotate(0.5 + Math.sin(t * 2.6) * 0.06 * pipT);
  ctx.beginPath();
  ctx.moveTo(-b * 0.5, b * 0.25);
  ctx.lineTo(b * 0.6, b * 0.15);
  ctx.lineTo(b * 0.3, -b * 0.45);
  ctx.closePath();
  ctx.fillStyle = '#e2d2ac';
  ctx.fill();
  ctx.strokeStyle = '#6a4a22';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawTorchAndBeam(t) {
  const lensX = 162;
  const lensY = 572;
  // beam cone to the egg's left flank
  const [u1x, u1y] = U(-0.55, -0.55);
  const [l1x, l1y] = U(-0.78, 0.72);
  ctx.beginPath();
  ctx.moveTo(lensX, lensY);
  ctx.lineTo(u1x, u1y);
  ctx.lineTo(l1x, l1y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 185, 85, 0.13)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 205, 130, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // spill of light passing around the shell
  const [sx, sy] = U(0.95, -0.05);
  const spill = ctx.createRadialGradient(sx, sy, 4, sx, sy, rx * 0.8);
  spill.addColorStop(0, 'rgba(255, 170, 70, 0.1)');
  spill.addColorStop(1, 'rgba(255, 170, 70, 0)');
  ctx.fillStyle = spill;
  ctx.fillRect(sx - rx, sy - rx, rx * 2, rx * 2);
  // dust motes drifting in the beam
  const rnd = mulberry32(99);
  const ax = cx - lensX;
  const ay = cy - lensY;
  const n = Math.hypot(ax, ay) || 1;
  const dxu = ax / n;
  const dyu = ay / n;
  for (let i = 0; i < 12; i++) {
    const s = (rnd() + t * 0.1) % 1;
    const lane = rnd() * 2 - 1;
    const wHalf = 24 + s * 150;
    const px = lensX + ax * s + -dyu * lane * wHalf * 0.6;
    const py = lensY + ay * s + dxu * lane * wHalf * 0.6;
    ctx.beginPath();
    ctx.arc(px, py, 1.2 + s * 1.6, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 215, 150, ${Math.sin(Math.PI * s) * 0.45})`;
    ctx.fill();
  }
  // the candler
  ctx.save();
  ctx.translate(110, 600);
  ctx.rotate(-0.3);
  ctx.beginPath();
  ctx.roundRect(-64, -13, 96, 26, 12);
  ctx.fillStyle = '#2b1d12';
  ctx.fill();
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 2;
  ctx.stroke();
  line(-52, -13, -52, 13, 3, '#4a3220');
  line(-38, -13, -38, 13, 3, '#4a3220');
  const glow = ctx.createRadialGradient(40, 0, 2, 40, 0, 44);
  glow.addColorStop(0, 'rgba(255, 220, 150, 0.6)');
  glow.addColorStop(1, 'rgba(255, 220, 150, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-6, -44, 92, 88);
  ctx.beginPath();
  ctx.arc(36, 0, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe9b8';
  ctx.fill();
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function line(x1, y1, x2, y2, w, color) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = w;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function draw(day, t) {
  // the warm dark room
  const room = ctx.createLinearGradient(0, 0, 0, H);
  room.addColorStop(0, '#221510');
  room.addColorStop(1, '#150c06');
  ctx.fillStyle = room;
  ctx.fillRect(0, 0, W, H);
  const warm = ctx.createRadialGradient(480, 470, 40, 480, 470, 520);
  warm.addColorStop(0, 'rgba(255, 150, 50, 0.1)');
  warm.addColorStop(1, 'rgba(255, 150, 50, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, H);
  // table
  ctx.fillStyle = '#120a05';
  ctx.fillRect(0, 640, W, H - 640);
  line(0, 640, W, 640, 1.5, 'rgba(255, 170, 80, 0.1)');

  drawTorchAndBeam(t);

  // pedestal ring and the egg's shadow
  const pipT = clamp01((day - PIP_DAY) / 0.6);
  const rock = pipT * (Math.sin(t * 2.6) * 0.016 + Math.sin(t * 4.7) * 0.007);
  ctx.beginPath();
  ctx.ellipse(cx, 610, 120, 15, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(6, 2, 1, 0.55)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, 606, 64, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#1c1008';
  ctx.fill();
  ctx.strokeStyle = '#332012';
  ctx.lineWidth = 2;
  ctx.stroke();

  // the egg rocks about its base once it pips
  ctx.save();
  ctx.translate(cx, cy + ry);
  ctx.rotate(rock);
  ctx.translate(-cx, -(cy + ry));

  // shell glow from the beam side
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  const [gx, gy] = U(-0.38, 0.1);
  const glow = ctx.createRadialGradient(gx, gy, rx * 0.08, gx, gy, rx * 1.7);
  glow.addColorStop(0, '#ffcb80');
  glow.addColorStop(0.45, '#f2a24e');
  glow.addColorStop(0.8, '#b3641f');
  glow.addColorStop(1, '#6f3a0c');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);

  drawVessels(day);
  const yB = drawSac(day);
  drawEmbryo(day);
  drawPip(yB, day, t);
  ctx.restore();

  // shell rim: dark against the room, lit where the beam strikes
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(60, 26, 6, 0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - 1, ry - 1, 0, Math.PI * 0.62, Math.PI * 1.5);
  ctx.strokeStyle = 'rgba(255, 225, 170, 0.6)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.restore();
}

// --- Drive ------------------------------------------------------------------------------------

let lastP = -1;
function updateDom(p) {
  const day = DAY_START + (DAY_END - DAY_START) * p;
  cards.forEach((card) => {
    const at = parseFloat(card.dataset.card);
    const on = at === 21 ? day >= PIP_DAY + 0.05 : day >= at - 0.01;
    card.classList.toggle('on', on);
  });
  stamp.classList.toggle('on', day >= DAY_END - 0.1);
  if (Math.abs(p - lastP) < 0.0004) return;
  lastP = p;
  dayOut.textContent = `DAY ${String(Math.round(day)).padStart(2, '0')} / 21`;
  phaseOut.textContent = day < 13.9 ? '· Vessels show' : day < PIP_DAY + 0.05 ? '· Air sac wide' : '· The pip';
  barOut.style.transform = `scaleX(${p.toFixed(4)})`;
}

function progress() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return clamp01((window.scrollY || window.pageYOffset || 0) / max);
}

function frame(now) {
  const p = progress();
  const day = DAY_START + (DAY_END - DAY_START) * p;
  draw(day, now / 1000);
  updateDom(p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
