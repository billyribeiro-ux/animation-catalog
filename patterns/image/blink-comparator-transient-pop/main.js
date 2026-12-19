/**
 * Blink comparator. Two glass plates of the same star field sit in a walnut holder; the
 * clock flicks the view between them at a rate set by scroll progress, so every star holds
 * still while the one mover pops between its two positions. Late in the scroll the displaced
 * image is marked with ghost dots, a displacement arrow and a ring that rides with the
 * moving plate. Every frame is drawn from (progress, clock), so the page settles wherever
 * the current rate allows it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PLATE = { x0: 0.445, y0: 0.075, x1: 0.965, y1: 0.8 }; // holder window, viewport fraction
const POS_A = { x: 0.42, y: 0.46 }; // mover on plate I, fraction of the plate
const SHIFT = { x: 0.085, y: -0.05 }; // mover displacement between plates, fraction of plate
const MOUNT = [0.16, 0.44]; // progress span over which plate II slides into the holder
const MARK = 0.72; // progress from which the mover is marked
const RATE_LOW = 0.4; // hertz just after the hold
const RATE_FAST = 2.2; // hertz at mid scroll
const RATE_HOLD = 1.15; // hertz held at the end; each state lasts over a third of a second
const PLATE_MM = 203; // an 8x10 plate is 203 mm wide; scales the displacement label
const STAR_COUNT = 340;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const rateEl = document.querySelector('[data-rate]');
const plateEl = document.querySelector('[data-plate]');
const cycleEl = document.querySelector('[data-cycle]');
const chip = document.querySelector('[data-mover]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;
let plate = { x: 0, y: 0, w: 100, h: 100 };
let base = null; // holder, night field and stars, pre-rendered
let glass = null; // the plate II sheet
let cycles = 0;
let lastMs = performance.now();

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
const rect = (c, x, y, w, h, r) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
};

function progress() {
  const doc = document.documentElement;
  return clamp(window.scrollY / Math.max(1, doc.scrollHeight - window.innerHeight));
}

function rateAt(p) {
  if (p <= 0.05) return 0;
  if (p <= 0.5) return lerp(RATE_LOW, RATE_FAST, smooth((p - 0.05) / 0.45));
  if (p <= 0.85) return lerp(RATE_FAST, RATE_HOLD, smooth((p - 0.5) / 0.35));
  return RATE_HOLD;
}

function buildBase() {
  base = document.createElement('canvas');
  base.width = Math.round(W * DPR);
  base.height = Math.round(H * DPR);
  const c = base.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  let s = 20260113;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const { x, y, w, h } = plate;
  const frame = 18;
  const bottom = 46;

  c.fillStyle = '#f2ecdb';
  c.fillRect(0, 0, W, H);

  // walnut holder
  rect(c, x - frame, y - frame, w + frame * 2, h + frame + bottom, 10);
  c.fillStyle = '#2c2217';
  c.fill();
  c.strokeStyle = 'rgba(255, 214, 150, 0.22)';
  c.lineWidth = 1.5;
  c.stroke();

  // brass corner plates with screws
  c.fillStyle = '#8f7a4e';
  [
    [x - frame + 6, y - frame + 6],
    [x + w + frame - 18, y - frame + 6],
    [x - frame + 6, y + h + bottom - 18],
    [x + w + frame - 18, y + h + bottom - 18],
  ].forEach(([cx, cy]) => {
    rect(c, cx, cy, 12, 12, 2);
    c.fill();
    c.fillStyle = '#63522f';
    c.beginPath();
    c.arc(cx + 6, cy + 6, 1.6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#8f7a4e';
  });

  // the plate window
  c.save();
  rect(c, x, y, w, h, 6);
  c.clip();
  const sky = c.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#111a2a');
  sky.addColorStop(1, '#1d2946');
  c.fillStyle = sky;
  c.fillRect(x, y, w, h);
  const sheen = c.createRadialGradient(x + w * 0.16, y, 10, x + w * 0.16, y, h * 1.2);
  sheen.addColorStop(0, 'rgba(150, 180, 230, 0.17)');
  sheen.addColorStop(1, 'rgba(150, 180, 230, 0)');
  c.fillStyle = sheen;
  c.fillRect(x, y, w, h);

  // a faint milky band
  c.save();
  c.translate(x + w * 0.62, y + h * 0.5);
  c.rotate(-0.5);
  const band = c.createLinearGradient(0, -h * 0.28, 0, h * 0.28);
  band.addColorStop(0, 'rgba(210, 220, 240, 0)');
  band.addColorStop(0.5, 'rgba(210, 220, 240, 0.08)');
  band.addColorStop(1, 'rgba(210, 220, 240, 0)');
  c.fillStyle = band;
  c.fillRect(-w, -h * 0.28, w * 2, h * 0.56);
  c.restore();

  // the star field
  for (let i = 0; i < STAR_COUNT; i++) {
    const sx = x + 6 + rnd() * (w - 12);
    const sy = y + 6 + rnd() * (h - 12);
    c.globalAlpha = 0.35 + rnd() * 0.6;
    c.fillStyle = '#dbe6ff';
    c.beginPath();
    c.arc(sx, sy, 0.5 + rnd() * 1.3, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 14; i++) {
    const sx = x + 12 + rnd() * (w - 24);
    const sy = y + 12 + rnd() * (h - 24);
    c.strokeStyle = 'rgba(225, 235, 255, 0.8)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(sx - 5, sy);
    c.lineTo(sx + 5, sy);
    c.moveTo(sx, sy - 5);
    c.lineTo(sx, sy + 5);
    c.stroke();
    c.fillStyle = '#f2f6ff';
    c.beginPath();
    c.arc(sx, sy, 1.7, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();

  // engraved brass label on the bottom bar
  rect(c, x + w * 0.5 - 190, y + h + 11, 380, 24, 3);
  c.fillStyle = '#8f7a4e';
  c.fill();
  c.fillStyle = '#2c2217';
  c.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('PLATE I · 13 JAN 1930 — PLATE II · 21 JAN 1930', x + w * 0.5, y + h + 23);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
}

function buildGlass() {
  glass = document.createElement('canvas');
  glass.width = Math.max(2, Math.round(plate.w * DPR));
  glass.height = Math.max(2, Math.round(plate.h * DPR));
  const c = glass.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const w = plate.w;
  const h = plate.h;
  rect(c, 0, 0, w, h, 6);
  c.fillStyle = 'rgba(160, 195, 245, 0.05)';
  c.fill();
  rect(c, 1, 1, w - 2, h - 2, 6);
  c.strokeStyle = 'rgba(200, 225, 255, 0.6)';
  c.lineWidth = 1.5;
  c.stroke();
  c.fillStyle = 'rgba(215, 235, 255, 0.55)';
  [
    [3, 3],
    [w - 3, 3],
    [3, h - 3],
    [w - 3, h - 3],
  ].forEach(([cx, cy]) => {
    c.beginPath();
    c.arc(cx, cy, 4.5, 0, Math.PI * 2);
    c.fill();
  });
  c.save();
  rect(c, 0, 0, w, h, 6);
  c.clip();
  c.translate(w * 0.68, h * 0.4);
  c.rotate(0.62);
  const st = c.createLinearGradient(-70, 0, 70, 0);
  st.addColorStop(0, 'rgba(255, 255, 255, 0)');
  st.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
  st.addColorStop(1, 'rgba(255, 255, 255, 0)');
  c.fillStyle = st;
  c.fillRect(-70, -h, 140, h * 2);
  c.restore();
}

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  plate = {
    x: PLATE.x0 * W,
    y: PLATE.y0 * H,
    w: (PLATE.x1 - PLATE.x0) * W,
    h: (PLATE.y1 - PLATE.y0) * H,
  };
  buildBase();
  buildGlass();

  readout.style.left = `${Math.round(plate.x)}px`;
  readout.style.top = `${Math.round(plate.y + plate.h + 62)}px`;

  const ax = plate.x + POS_A.x * plate.w;
  const ay = plate.y + POS_A.y * plate.h;
  const mx = ax + SHIFT.x * plate.w;
  const my = ay + SHIFT.y * plate.h;
  chip.style.left = `${Math.round(mx + 30)}px`;
  chip.style.top = `${Math.round(my - 13)}px`;
  chip.textContent = `THE MOVER — ${(SHIFT.x * PLATE_MM).toFixed(1)} MM`;
}

function render(nowMs) {
  const dt = clamp((nowMs - lastMs) / 1000, 0, 0.1);
  lastMs = nowMs;
  const t = nowMs / 1000;
  const p = progress();
  cycles += rateAt(p) * dt;
  const { x, y, w, h } = plate;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(base, 0, 0, W, H);

  // plate II slides into the holder over plate I
  const mounted = smooth((p - MOUNT[0]) / (MOUNT[1] - MOUNT[0]));
  if (mounted > 0) {
    const ox = lerp(w * 0.1, w * 0.022, mounted);
    const oy = lerp(-h * 0.05, h * 0.016, mounted);
    ctx.globalAlpha = Math.min(1, mounted * 1.8);
    ctx.drawImage(glass, x + ox, y + oy, w, h);
    ctx.globalAlpha = 1;
  }

  const onTwo = mounted > 0.55 && cycles % 1 >= 0.5;
  const ax = x + POS_A.x * w;
  const ay = y + POS_A.y * h;
  const bx = ax + SHIFT.x * w;
  const by = ay + SHIFT.y * h;
  const px = onTwo ? bx : ax;
  const py = onTwo ? by : ay;

  // the mover: a warm dot no star can be mistaken for
  const glow = ctx.createRadialGradient(px, py, 0, px, py, 14);
  glow.addColorStop(0, 'rgba(255, 190, 110, 0.9)');
  glow.addColorStop(0.4, 'rgba(255, 160, 70, 0.35)');
  glow.addColorStop(1, 'rgba(255, 160, 70, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, py, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe0ae';
  ctx.beginPath();
  ctx.arc(px, py, 3.4, 0, Math.PI * 2);
  ctx.fill();

  // marking, once the eye has had its chance
  const ann = clamp((p - MARK) / 0.09);
  if (ann > 0) {
    ctx.globalAlpha = ann;
    ctx.strokeStyle = '#ffc98a';
    ctx.fillStyle = '#ffc98a';
    ctx.lineWidth = 1.4;
    [ax, bx].forEach((gx, i) => {
      const gy = i === 0 ? ay : by;
      ctx.beginPath();
      ctx.arc(gx, gy, 6, 0, Math.PI * 2);
      ctx.stroke();
    });
    const ang = Math.atan2(by - ay, bx - ax);
    ctx.beginPath();
    ctx.moveTo(ax + 9, ay - 5);
    ctx.lineTo(bx - 9, by + 5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + 5);
    ctx.lineTo(bx - 9 - 8 * Math.cos(ang - 0.42), by + 5 - 8 * Math.sin(ang - 0.42));
    ctx.lineTo(bx - 9 - 8 * Math.cos(ang + 0.42), by + 5 - 8 * Math.sin(ang + 0.42));
    ctx.closePath();
    ctx.fill();
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -t * 22;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(px, py, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    ctx.globalAlpha = 1;
  }
  chip.style.opacity = ann;
  chip.style.visibility = ann > 0.02 ? 'visible' : 'hidden';

  rateEl.textContent = `${rateAt(p).toFixed(1)} HZ`;
  plateEl.textContent = onTwo ? 'II' : 'I';
  cycleEl.textContent = String(Math.floor(cycles) % 1000).padStart(3, '0');
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

layout();
render(performance.now());
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
