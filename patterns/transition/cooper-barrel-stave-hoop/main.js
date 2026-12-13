/**
 * The cooper's transition. The sprung staves already stand in their ring on the chalk guide
 * at rest; one wall clock runs the pass from the click: three iron hoops drive down and seat
 * as concentric bands with a dust puff per mallet tap, the ring flips to a side-view barrel
 * that rolls off across the shop floor, and a circular wipe following the barrel unveils the
 * finished-cask view.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAVES = 16; // staves in the ring
const RING_POS = { x: 0.68, y: 0.42, r: 0.3 }; // ring centre and radius, viewport fractions
const HOOP_TAPS = 3; // iron hoops driven down
const HOOP_AT = 0.8; // seconds after the click when the first hoop drops
const HOOP_GAP = 0.22; // seconds between hoops
const HOOP_FALL = 0.18; // seconds a hoop takes to seat
const FLIP_AT = 1.48; // seconds when the ring turns onto its side
const ROLL_AT = 1.62; // seconds when the barrel rolls off
const ROLL_TIME = 0.24; // seconds the roll takes
const FLOOR_Y = 0.76; // shop floor line, fraction of viewport height
const WOODS = ['#a9743f', '#96622f', '#b27e46', '#8d5c2b'];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-pass]');
const ctx = canvas.getContext('2d');
const viewB = document.querySelector('[data-view-b]');
const buildBtn = document.querySelector('.build-btn');
const backBtn = document.querySelector('.roll-back-btn');

let W = 1;
let H = 1;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
function size() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
size();
window.addEventListener('resize', size);

const clock = { start: -1 };
let wipeDone = false;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, u) => a + (b - a) * u;
const outCubic = (u) => 1 - (1 - u) ** 3;
const inOut = (u) => (u < 0.5 ? 2 * u * u : 1 - (2 * (1 - u)) ** 2 / 2);

function geom() {
  return {
    cx: RING_POS.x * W,
    cy: RING_POS.y * H,
    R: RING_POS.r * H,
    floorY: FLOOR_Y * H,
  };
}

function drawChalk(t) {
  const { cx, cy, R } = geom();
  const a = t < 0 ? 1 : Math.max(0, 1 - clamp01((t - 0.55) / 0.35));
  if (a <= 0) return;
  ctx.globalAlpha = a;
  ctx.strokeStyle = 'rgba(88, 70, 44, 0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([11, 9]);
  ctx.beginPath();
  ctx.arc(cx, cy, R + 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(cx - R - 30, cy);
  ctx.lineTo(cx - R + 2, cy);
  ctx.moveTo(cx + R - 2, cy);
  ctx.lineTo(cx + R + 30, cy);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawTrestle(t) {
  const { cx, cy, R, floorY } = geom();
  const a = 1 - clamp01((t - FLIP_AT - 0.04) / 0.1);
  if (a <= 0) return;
  ctx.globalAlpha = a * 0.9;
  ctx.fillStyle = '#54422a';
  ctx.fillRect(cx - R * 0.55, cy + R * 0.15, 12, floorY - (cy + R * 0.15));
  ctx.fillRect(cx + R * 0.55 - 12, cy + R * 0.15, 12, floorY - (cy + R * 0.15));
  ctx.fillRect(cx - R * 0.75, floorY - 8, R * 1.5, 8);
  ctx.globalAlpha = 1;
}

function drawEndView(t) {
  const { cx, cy, R } = geom();
  drawTrestle(t);
  const flip = clamp01((t - FLIP_AT) / 0.14);
  if (flip >= 1) return;
  const ringA = 1 - clamp01((t - FLIP_AT - 0.04) / 0.1);
  if (ringA <= 0) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(lerp(1, 0.32, inOut(flip)), 1);
  ctx.translate(-cx, -cy);
  // sprung staves, standing in their ring from rest
  for (let i = 0; i < STAVES; i++) {
    ctx.globalAlpha = ringA;
    const a0 = -Math.PI / 2 + (i / STAVES) * Math.PI * 2 + 0.025;
    const a1 = -Math.PI / 2 + ((i + 1) / STAVES) * Math.PI * 2 - 0.025;
    const r0 = R * 0.34;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0);
    ctx.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R);
    ctx.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R);
    ctx.lineTo(cx + Math.cos(a1) * r0, cy + Math.sin(a1) * r0);
    ctx.closePath();
    ctx.fillStyle = WOODS[i % 4];
    ctx.fill();
    ctx.strokeStyle = 'rgba(50, 32, 12, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  // seated iron hoops
  for (let h = 0; h < HOOP_TAPS; h++) {
    const seat = clamp01((t - (HOOP_AT + h * HOOP_GAP + HOOP_FALL)) / 0.2);
    if (seat <= 0) continue;
    const rr = R * (0.86 - h * 0.14);
    ctx.globalAlpha = ringA * seat;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.strokeStyle = '#38322a';
    ctx.lineWidth = Math.max(7, H * 0.012);
    ctx.stroke();
    ctx.fillStyle = '#d8c8a2';
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + 0.35;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // hub, shading, bung
  ctx.globalAlpha = ringA;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = '#7d5228';
  ctx.fill();
  ctx.strokeStyle = 'rgba(50, 32, 12, 0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const shade = ctx.createRadialGradient(cx, cy, R * 0.32, cx, cy, R);
  shade.addColorStop(0, 'rgba(40, 24, 6, 0)');
  shade.addColorStop(1, 'rgba(40, 24, 6, 0.42)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.07, 0, Math.PI * 2);
  ctx.fillStyle = '#46300f';
  ctx.fill();
  ctx.restore();
  // falling hoop bars, drawn over the ring face
  for (let h = 0; h < HOOP_TAPS; h++) {
    const s = HOOP_AT + h * HOOP_GAP;
    const u = clamp01((t - s) / HOOP_FALL);
    if (u <= 0) continue;
    const barA = 1 - clamp01((t - (s + HOOP_FALL + 0.04)) / 0.16);
    if (barA <= 0) continue;
    const targetY = cy + (h - 1) * R * 0.52;
    const y = lerp(cy - R - H * 0.22, targetY, outCubic(u));
    const bw = R * 2 + 64;
    const bh = Math.max(15, H * 0.03);
    ctx.globalAlpha = ringA * barA;
    ctx.beginPath();
    ctx.roundRect(cx - bw / 2, y - bh / 2, bw, bh, bh / 2);
    ctx.fillStyle = '#332c25';
    ctx.fill();
    ctx.strokeStyle = 'rgba(236, 224, 198, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - bw / 2 + 10, y - bh / 2 + 4.5);
    ctx.lineTo(cx + bw / 2 - 10, y - bh / 2 + 4.5);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawDust(t) {
  if (t < 0) return;
  const { cx, cy, R } = geom();
  for (let h = 0; h < HOOP_TAPS; h++) {
    const landed = HOOP_AT + h * HOOP_GAP + HOOP_FALL;
    const dt = t - landed;
    if (dt <= 0 || dt >= 0.5) continue;
    const y = cy + (h - 1) * R * 0.52;
    for (let j = 0; j < 12; j++) {
      const side = j % 2 === 0 ? -1 : 1;
      const q = ((j * 37) % 17) / 17;
      const x = cx + side * (R * 0.94 + 6 + q * 28) + side * dt * (46 + q * 90);
      const yy = y - dt * (60 + q * 130) + 520 * dt * dt;
      ctx.globalAlpha = (1 - dt / 0.5) * 0.75;
      ctx.beginPath();
      ctx.arc(x, yy, 3 + q * 4 + dt * 8, 0, Math.PI * 2);
      ctx.fillStyle = '#b98d54';
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawBarrel(t) {
  const ap = clamp01((t - (FLIP_AT + 0.06)) / 0.14);
  if (ap <= 0) return;
  const { cx, cy, floorY } = geom();
  const p = clamp01((t - ROLL_AT) / ROLL_TIME);
  const L = 0.42 * W;
  const Hh = 0.3 * H;
  const bx = p <= 0 ? cx : lerp(cx, W + L * 0.8, p);
  const by = floorY - Hh * 0.47;
  const rolling = p > 0 && p < 1;
  const wob = rolling ? Math.sin((t - ROLL_AT) * 26) * 0.04 : 0;
  ctx.globalAlpha = ap;
  ctx.beginPath();
  ctx.ellipse(bx, floorY + 5, L * 0.42, Hh * 0.1, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(28, 17, 5, 0.38)';
  ctx.fill();
  const half = (u) => (Hh / 2) * (0.7 + 0.3 * Math.sin(Math.PI * u));
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(wob);
  ctx.scale(lerp(0.32, 1, outCubic(ap)), 1);
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const x = -L / 2 + u * L;
    if (i === 0) ctx.moveTo(x, -half(u));
    else ctx.lineTo(x, -half(u));
  }
  for (let i = 24; i >= 0; i--) {
    const u = i / 24;
    ctx.lineTo(-L / 2 + u * L, half(u));
  }
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, -Hh / 2, 0, Hh / 2);
  grad.addColorStop(0, '#c08c4e');
  grad.addColorStop(0.5, '#a06f38');
  grad.addColorStop(1, '#6b4720');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255, 235, 200, 0.1)' : 'rgba(46, 28, 8, 0.15)';
    ctx.fillRect(-L / 2 + (i * L) / 22, -Hh / 2, L / 22, Hh);
  }
  [0.16, 0.5, 0.84].forEach((u) => {
    ctx.fillStyle = '#332c25';
    ctx.fillRect(-L / 2 + u * L - 8, -Hh / 2, 16, Hh);
    ctx.fillStyle = 'rgba(236, 224, 198, 0.5)';
    ctx.fillRect(-L / 2 + u * L - 8, -Hh / 2 + 2, 16, 3);
  });
  ctx.fillStyle = 'rgba(38, 22, 6, 0.5)';
  ctx.fillRect(-L / 2, -Hh / 2, 12, Hh);
  ctx.fillRect(L / 2 - 12, -Hh / 2, 12, Hh);
  ctx.beginPath();
  ctx.arc(0, -Hh * 0.05, Hh * 0.05, 0, Math.PI * 2);
  ctx.fillStyle = '#46300f';
  ctx.fill();
  ctx.restore();
  ctx.restore();
  if (rolling) {
    for (let j = 0; j < 8; j++) {
      const q = ((j * 31) % 13) / 13;
      const dt = (t - ROLL_AT) * (0.7 + q * 0.5);
      const x = bx - L * (0.28 + q * 0.28) - dt * 90;
      const y = floorY + 2 - dt * (26 + q * 60);
      ctx.globalAlpha = Math.max(0, 0.55 - dt * 0.85);
      ctx.beginPath();
      ctx.arc(x, y, 3 + q * 5 + dt * 10, 0, Math.PI * 2);
      ctx.fillStyle = '#c9b489';
      ctx.fill();
    }
  }
  if (p > 0 && !wipeDone) {
    // the settled reveal must reach every corner: radius from the rolling centre out to the
    // farthest corner of the window, plus a margin, not a fixed guess
    const far = Math.max(
      Math.hypot(bx, by),
      Math.hypot(W - bx, by),
      Math.hypot(bx, H - by),
      Math.hypot(W - bx, H - by),
    );
    const r = lerp(60, far + 80, inOut(p));
    viewB.style.clipPath = `circle(${Math.round(r)}px at ${Math.round(bx)}px ${Math.round(by)}px)`;
  }
  ctx.globalAlpha = 1;
}

function frame(now) {
  const t = clock.start < 0 ? -1 : (now - clock.start) / 1000;
  ctx.clearRect(0, 0, W, H);
  drawChalk(t);
  drawEndView(t);
  drawDust(t);
  drawBarrel(t);
  if (!wipeDone && t > ROLL_AT + ROLL_TIME + 0.05) {
    viewB.style.clipPath = 'none';
    wipeDone = true;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

buildBtn.addEventListener('click', () => {
  if (clock.start >= 0) return;
  clock.start = performance.now();
  wipeDone = false;
  viewB.style.visibility = 'visible';
  viewB.style.clipPath = `circle(0px at ${Math.round(RING_POS.x * W)}px ${Math.round(FLOOR_Y * H - 60)}px)`;
});
backBtn.addEventListener('click', () => {
  clock.start = -1;
  wipeDone = false;
  viewB.style.visibility = 'hidden';
  viewB.style.clipPath = 'circle(0px at 68% 60%)';
});
