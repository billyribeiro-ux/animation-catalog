/**
 * View camera bellows tilt. Scroll tilts the front standard of a 4x5 monorail: the focal
 * plane (the Scheimpflug plane) swings through a row of still-life subjects, dragging the
 * band of sharp focus from the nearest bottle across the table until the whole row sits on
 * the glass, while the bellows squeeze. Each subject is pre-blurred at several levels and the
 * right level per frame is chosen from its depth error against the sweeping plane.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT_DEG = 30; // front-standard tilt shown at full scroll
const TAN_END = 0.514; // focal-plane slope at full tilt, in scene depth units
const A_NEAR = 0.32; // plane offset at zero tilt: the bottle's depth
const A_FAR = 0.526; // plane offset at full tilt
const ERR_RANGE = 0.22; // depth error that maps to the blurriest level
const LEVELS = [0, 2.2, 4.5, 8, 13, 20]; // px of blur, sharp to blurred
const BG_DEPTH = 0.8; // depth of the backdrop
const GLASS_W = 760;
const GLASS_H = 608;
const SUBJECTS = [
  { name: 'bottle', x: 0.1, d: 0.32, w: 0.115, h: 0.36 },
  { name: 'pear', x: 0.275, d: 0.408, w: 0.105, h: 0.24 },
  { name: 'cup', x: 0.45, d: 0.496, w: 0.095, h: 0.16 },
  { name: 'clock', x: 0.625, d: 0.584, w: 0.095, h: 0.175 },
  { name: 'pitcher', x: 0.8, d: 0.672, w: 0.115, h: 0.27 },
];
// -----------------------------------------------------------------------------------------------

const glass = document.querySelector('[data-glass]');
const gctx = glass.getContext('2d');
const track = document.querySelector('[data-track]');
const front = document.querySelector('[data-front]');
const bellows = document.querySelector('[data-bellows]');
const planeEl = document.querySelector('[data-plane]');
const map = document.querySelector('[data-map]');
const readout = document.querySelector('[data-readout]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const baseY = (x) => GLASS_H * (0.855 - (x - 0.1) * 0.115);
const planeAt = (p, xn) => A_NEAR + (A_FAR - A_NEAR) * p + TAN_END * p * p * (xn - 0.5);
const levelFor = (err) =>
  Math.max(0, Math.min(LEVELS.length - 1, Math.round((err / ERR_RANGE) * (LEVELS.length - 1))));

// -- Painters -----------------------------------------------------------------------------------
function shadowBase(cx, w, h) {
  cx.fillStyle = 'rgba(50, 38, 20, 0.28)';
  cx.beginPath();
  cx.ellipse(w * 0.58, h * 0.96, w * 0.55, h * 0.05, 0, 0, Math.PI * 2);
  cx.fill();
}

const PAINTERS = {
  bottle(cx, w, h) {
    shadowBase(cx, w, h);
    cx.fillStyle = '#45522f';
    cx.beginPath();
    cx.moveTo(w * 0.2, h);
    cx.lineTo(w * 0.2, h * 0.3);
    cx.quadraticCurveTo(w * 0.2, h * 0.2, w * 0.36, h * 0.17);
    cx.lineTo(w * 0.36, h * 0.07);
    cx.lineTo(w * 0.64, h * 0.07);
    cx.lineTo(w * 0.64, h * 0.17);
    cx.quadraticCurveTo(w * 0.8, h * 0.2, w * 0.8, h * 0.3);
    cx.lineTo(w * 0.8, h);
    cx.closePath();
    cx.fill();
    cx.fillStyle = '#c9a24d';
    cx.fillRect(w * 0.38, 0, w * 0.24, h * 0.09);
    cx.fillStyle = 'rgba(240, 233, 210, 0.92)';
    cx.fillRect(w * 0.3, h * 0.46, w * 0.4, h * 0.26);
    cx.fillStyle = 'rgba(90, 66, 30, 0.8)';
    cx.fillRect(w * 0.33, h * 0.53, w * 0.34, 3);
    cx.fillRect(w * 0.33, h * 0.6, w * 0.34, 3);
    cx.fillStyle = 'rgba(255, 250, 228, 0.3)';
    cx.fillRect(w * 0.24, h * 0.26, w * 0.07, h * 0.72);
  },
  pear(cx, w, h) {
    shadowBase(cx, w, h);
    cx.fillStyle = '#c69a3e';
    cx.beginPath();
    cx.ellipse(w * 0.5, h * 0.7, w * 0.36, h * 0.26, 0, 0, Math.PI * 2);
    cx.fill();
    cx.beginPath();
    cx.ellipse(w * 0.5, h * 0.42, w * 0.26, h * 0.22, 0, 0, Math.PI * 2);
    cx.fill();
    cx.fillStyle = 'rgba(176, 74, 32, 0.5)';
    cx.beginPath();
    cx.ellipse(w * 0.58, h * 0.62, w * 0.18, h * 0.16, 0.5, 0, Math.PI * 2);
    cx.fill();
    cx.strokeStyle = '#5a4322';
    cx.lineWidth = Math.max(2, w * 0.05);
    cx.lineCap = 'round';
    cx.beginPath();
    cx.moveTo(w * 0.5, h * 0.22);
    cx.quadraticCurveTo(w * 0.56, h * 0.1, w * 0.66, h * 0.08);
    cx.stroke();
    cx.fillStyle = 'rgba(255, 250, 228, 0.25)';
    cx.beginPath();
    cx.ellipse(w * 0.38, h * 0.38, w * 0.08, h * 0.12, -0.4, 0, Math.PI * 2);
    cx.fill();
  },
  cup(cx, w, h) {
    shadowBase(cx, w, h);
    cx.fillStyle = '#ece7db';
    cx.beginPath();
    cx.ellipse(w * 0.5, h * 0.9, w * 0.44, h * 0.1, 0, 0, Math.PI * 2);
    cx.fill();
    cx.beginPath();
    cx.moveTo(w * 0.24, h * 0.3);
    cx.lineTo(w * 0.3, h * 0.82);
    cx.quadraticCurveTo(w * 0.5, h * 0.9, w * 0.7, h * 0.82);
    cx.lineTo(w * 0.76, h * 0.3);
    cx.closePath();
    cx.fill();
    cx.beginPath();
    cx.ellipse(w * 0.5, h * 0.3, w * 0.26, h * 0.08, 0, 0, Math.PI * 2);
    cx.fill();
    cx.strokeStyle = '#3f6f8e';
    cx.lineWidth = Math.max(2, w * 0.05);
    cx.beginPath();
    cx.moveTo(w * 0.25, h * 0.46);
    cx.quadraticCurveTo(w * 0.5, h * 0.54, w * 0.75, h * 0.46);
    cx.stroke();
    cx.strokeStyle = '#ece7db';
    cx.lineWidth = Math.max(3, w * 0.09);
    cx.beginPath();
    cx.arc(w * 0.82, h * 0.52, w * 0.13, -1.2, 1.2);
    cx.stroke();
    cx.fillStyle = 'rgba(90, 70, 40, 0.35)';
    cx.beginPath();
    cx.ellipse(w * 0.5, h * 0.3, w * 0.18, h * 0.05, 0, 0, Math.PI * 2);
    cx.fill();
  },
  clock(cx, w, h) {
    shadowBase(cx, w, h);
    cx.fillStyle = '#8a6a38';
    cx.beginPath();
    cx.arc(w * 0.5, h * 0.52, w * 0.44, 0, Math.PI * 2);
    cx.fill();
    cx.fillStyle = '#f2ead6';
    cx.beginPath();
    cx.arc(w * 0.5, h * 0.52, w * 0.34, 0, Math.PI * 2);
    cx.fill();
    cx.strokeStyle = '#2c2822';
    cx.lineWidth = Math.max(2, w * 0.05);
    cx.lineCap = 'round';
    cx.beginPath();
    cx.moveTo(w * 0.5, h * 0.52);
    cx.lineTo(w * 0.5 + Math.cos(-2.1) * w * 0.22, h * 0.52 + Math.sin(-2.1) * w * 0.22);
    cx.moveTo(w * 0.5, h * 0.52);
    cx.lineTo(w * 0.5 + Math.cos(0.6) * w * 0.3, h * 0.52 + Math.sin(0.6) * w * 0.3);
    cx.stroke();
    cx.fillStyle = '#6b5327';
    cx.beginPath();
    cx.ellipse(w * 0.5, h * 0.97, w * 0.2, h * 0.04, 0, 0, Math.PI * 2);
    cx.fill();
  },
  pitcher(cx, w, h) {
    shadowBase(cx, w, h);
    cx.fillStyle = '#e3dbc8';
    cx.beginPath();
    cx.moveTo(w * 0.18, h * 0.16);
    cx.quadraticCurveTo(w * 0.06, h * 0.1, w * 0.1, h * 0.24);
    cx.quadraticCurveTo(w * 0.16, h * 0.55, w * 0.22, h * 0.86);
    cx.quadraticCurveTo(w * 0.5, h * 0.97, w * 0.78, h * 0.86);
    cx.quadraticCurveTo(w * 0.86, h * 0.45, w * 0.8, h * 0.16);
    cx.closePath();
    cx.fill();
    cx.strokeStyle = '#e3dbc8';
    cx.lineWidth = Math.max(4, w * 0.1);
    cx.lineCap = 'round';
    cx.beginPath();
    cx.arc(w * 0.86, h * 0.42, w * 0.16, -1.5, 1.1);
    cx.stroke();
    cx.fillStyle = 'rgba(110, 130, 150, 0.45)';
    cx.fillRect(w * 0.18, h * 0.52, w * 0.62, h * 0.07);
    cx.fillStyle = 'rgba(255, 250, 232, 0.4)';
    cx.beginPath();
    cx.ellipse(w * 0.34, h * 0.35, w * 0.1, h * 0.16, -0.25, 0, Math.PI * 2);
    cx.fill();
  },
};

function makeSprite(wPx, hPx, paint) {
  const pad = LEVELS[LEVELS.length - 1] + 14;
  const c = document.createElement('canvas');
  c.width = Math.ceil(wPx) + pad * 2;
  c.height = Math.ceil(hPx) + pad * 2;
  const cx = c.getContext('2d');
  cx.translate(pad, pad);
  paint(cx, wPx, hPx);
  return { base: c, pad };
}

function blurSet(spr) {
  return LEVELS.map((px) => {
    const c = document.createElement('canvas');
    c.width = spr.base.width;
    c.height = spr.base.height;
    const cx = c.getContext('2d');
    if (px > 0) cx.filter = 'blur(' + px + 'px)';
    cx.drawImage(spr.base, 0, 0);
    return c;
  });
}

// -- Build the scene ----------------------------------------------------------------------------
const placed = SUBJECTS.map((s) => {
  const wPx = s.w * GLASS_W;
  const hPx = s.h * GLASS_H;
  const spr = makeSprite(wPx, hPx, PAINTERS[s.name]);
  const bx = s.x * GLASS_W;
  const by = baseY(s.x);
  return {
    ...s,
    set: blurSet(spr),
    dx: bx - wPx / 2 - spr.pad,
    dy: by - hPx - spr.pad,
    dw: spr.base.width,
    dh: spr.base.height,
  };
});

const bgBase = document.createElement('canvas');
bgBase.width = GLASS_W;
bgBase.height = GLASS_H;
paintBackdrop(bgBase.getContext('2d'), GLASS_W, GLASS_H);
const bgSets = blurSet({ base: bgBase, pad: 0 });

function paintBackdrop(cx, w, h) {
  let g = cx.createLinearGradient(0, 0, w * 0.4, h);
  g.addColorStop(0, '#dfdbd0');
  g.addColorStop(1, '#c6c1b1');
  cx.fillStyle = g;
  cx.fillRect(0, 0, w, h);
  g = cx.createRadialGradient(w * 0.18, h * 0.22, 8, w * 0.18, h * 0.22, w * 0.45);
  g.addColorStop(0, 'rgba(255, 252, 240, 0.75)');
  g.addColorStop(1, 'rgba(255, 252, 240, 0)');
  cx.fillStyle = g;
  cx.fillRect(0, 0, w, h);
  // framed picture on the wall
  cx.fillStyle = '#544a3a';
  cx.fillRect(w * 0.74, h * 0.16, w * 0.12, h * 0.17);
  cx.fillStyle = '#a79c86';
  cx.fillRect(w * 0.748, h * 0.178, w * 0.104, h * 0.134);
  cx.fillStyle = 'rgba(84, 74, 58, 0.5)';
  cx.beginPath();
  cx.ellipse(w * 0.8, h * 0.26, w * 0.03, h * 0.05, 0, 0, Math.PI * 2);
  cx.fill();
  // table
  const ty = h * 0.68;
  g = cx.createLinearGradient(0, ty, 0, h);
  g.addColorStop(0, '#a5825a');
  g.addColorStop(1, '#7a5d3d');
  cx.fillStyle = g;
  cx.fillRect(0, ty, w, h - ty);
  cx.fillStyle = 'rgba(46, 32, 16, 0.5)';
  cx.fillRect(0, ty, w, 3);
  cx.fillStyle = 'rgba(255, 240, 214, 0.12)';
  cx.fillRect(0, ty + (h - ty) * 0.5, w, 5);
}

// Tape corners, crosshair and edge falloff, drawn over the image every frame.
const overlay = document.createElement('canvas');
overlay.width = GLASS_W;
overlay.height = GLASS_H;
{
  const cx = overlay.getContext('2d');
  cx.strokeStyle = 'rgba(20, 18, 14, 0.16)';
  cx.lineWidth = 2;
  cx.beginPath();
  cx.moveTo(GLASS_W / 2 - 26, GLASS_H / 2);
  cx.lineTo(GLASS_W / 2 + 26, GLASS_H / 2);
  cx.moveTo(GLASS_W / 2, GLASS_H / 2 - 26);
  cx.lineTo(GLASS_W / 2, GLASS_H / 2 + 26);
  cx.stroke();
  cx.fillStyle = 'rgba(238, 231, 209, 0.85)';
  const t = 54;
  const corner = (x, y, rot) => {
    cx.save();
    cx.translate(x, y);
    cx.rotate(rot);
    cx.fillRect(-t / 2, -t / 2, t, t);
    cx.restore();
  };
  corner(30, 30, -0.5);
  corner(GLASS_W - 30, 30, 0.6);
  corner(30, GLASS_H - 30, 0.5);
  corner(GLASS_W - 30, GLASS_H - 30, -0.6);
  const g = cx.createRadialGradient(GLASS_W / 2, GLASS_H / 2, GLASS_H * 0.45, GLASS_W / 2, GLASS_H / 2, GLASS_H * 0.85);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, 'rgba(10, 12, 10, 0.3)');
  cx.fillStyle = g;
  cx.fillRect(0, 0, GLASS_W, GLASS_H);
}

// -- Diagram ------------------------------------------------------------------------------------
const DIAG_SLOPE = 0.52; // diagram rise per run, matching the scene plane at full tilt
const dots = SUBJECTS.map((s) => {
  const dot = document.createElement('i');
  dot.className = 'dot';
  map.appendChild(dot);
  return dot;
});
let diagramPts = [];

function layoutDiagram() {
  const mw = map.clientWidth;
  diagramPts = SUBJECTS.map((s) => ({
    x: s.x * mw,
    y: 16 + DIAG_SLOPE * (s.x - SUBJECTS[0].x) * mw,
  }));
  dots.forEach((dot, i) => {
    dot.style.left = diagramPts[i].x + 'px';
    dot.style.bottom = diagramPts[i].y + 'px';
  });
  planeEl.style.left = diagramPts[0].x + 'px';
  planeEl.style.bottom = diagramPts[0].y + 4 + 'px';
  planeEl.style.width = (diagramPts[4].x - diagramPts[0].x) * 1.14 + 'px';
}
window.addEventListener('resize', layoutDiagram);
layoutDiagram();

function updateDiagram(p) {
  const ang = Math.atan(DIAG_SLOPE * p * p) * (180 / Math.PI);
  planeEl.style.transform = 'rotate(' + (-ang).toFixed(2) + 'deg)';
  front.style.transform = 'rotate(' + (MAX_TILT_DEG * 1.2 * p).toFixed(2) + 'deg)';
  bellows.style.transform = 'skewY(' + (p * 5).toFixed(2) + 'deg) scaleX(' + (1 - 0.05 * p).toFixed(3) + ')';
}

let lastLabel = '';
function updateReadout(p) {
  const tilt = Math.round(MAX_TILT_DEG * p);
  const tiltText = tilt > 0 ? '-' + tilt + '°' : '0°';
  const ang = Math.round(Math.atan(TAN_END * p * p) * (180 / Math.PI));
  const sharp = SUBJECTS.filter((s) => Math.abs(s.d - planeAt(p, s.x)) < ERR_RANGE * 0.45).map((s) => s.name);
  const label =
    sharp.length === SUBJECTS.length
      ? 'all five'
      : sharp.length > 1
        ? sharp[0] + ' → ' + sharp[sharp.length - 1]
        : sharp.length
          ? sharp[0]
          : 'none yet';
  if (label === lastLabel && readout.dataset.p === String(tilt)) return;
  lastLabel = label;
  readout.dataset.p = String(tilt);
  readout.innerHTML = 'Tilt <b>' + tiltText + '</b> · plane <b>' + ang + '°</b> · sharp: <b>' + label + '</b>';
}

// -- Render and scroll loop ---------------------------------------------------------------------
function render(p) {
  gctx.clearRect(0, 0, GLASS_W, GLASS_H);
  gctx.drawImage(bgSets[levelFor(Math.abs(BG_DEPTH - planeAt(p, 0.92)))], 0, 0);
  for (const s of placed) {
    gctx.drawImage(s.set[levelFor(Math.abs(s.d - planeAt(p, s.x)))], s.dx, s.dy, s.dw, s.dh);
  }
  gctx.drawImage(overlay, 0, 0);
}

function progress() {
  const max = track.offsetHeight - window.innerHeight;
  return max > 0 ? clamp01(window.scrollY / max) : 1;
}

function frame() {
  const p = progress();
  render(p);
  updateDiagram(p);
  updateReadout(p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
