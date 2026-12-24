import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunable constants
const TAX_RATE = 0.28;
const SAVE_RATE = 0.24;
const SCRUB = 0.6;
const FLOW_SURGE = 1.0;

// Smooth physical trajectory curves for the 5 transparent tanks across scroll t in [0, 1]
// Models initial surge into Y (t=0), dynamic overshoot & crossing flows (t=0.5), and calm equilibrium (t=1.0)
function getLevels(t) {
  const easeOut = 1 - Math.pow(1 - t, 2.2);
  const wave = Math.sin(t * Math.PI); // peaks at 0.5
  const settle = Math.pow(t, 1.4);

  // Tank fill fractions in [0..1]
  const y = 0.90 - 0.28 * easeOut - 0.14 * wave + 0.04 * settle; // 0.90 -> 0.52 -> 0.64
  const s = 0.12 + 0.36 * easeOut + 0.34 * wave; // 0.12 -> 0.72 -> 0.48
  const tx = 0.14 + 0.34 * easeOut + 0.30 * wave; // 0.14 -> 0.68 -> 0.48
  const c = 0.20 + 0.42 * easeOut + 0.12 * wave; // 0.20 -> 0.60 -> 0.62
  const ad = 0.16 + 0.40 * easeOut - 0.04 * wave; // 0.16 -> 0.40 -> 0.56

  // Flow intensity in crossing streams peaks strongly around mid-scroll
  const crossingFlow = 0.22 + 0.78 * Math.pow(wave, 1.1) * FLOW_SURGE;
  const fillSurge = 0.25 + 0.75 * (1 - Math.abs(t - 0.28) * 1.35);
  const eqDelta = Math.abs(y - 0.64) + Math.abs(s - 0.48) + Math.abs(tx - 0.48) + Math.abs(c - 0.62);

  return {
    y: Math.max(0.08, Math.min(0.95, y)),
    s: Math.max(0.08, Math.min(0.92, s)),
    t: Math.max(0.08, Math.min(0.92, tx)),
    c: Math.max(0.08, Math.min(0.92, c)),
    ad: Math.max(0.08, Math.min(0.90, ad)),
    crossingFlow: Math.max(0.18, Math.min(1.0, crossingFlow)),
    fillSurge: Math.max(0.22, Math.min(1.0, fillSurge)),
    eqDelta,
    wave,
    settle: Math.max(0, (t - 0.68) / 0.32),
  };
}

// Target equilibrium tick fractions for brass datum gauges
const EQ_LEVELS = { y: 0.64, s: 0.48, t: 0.48, c: 0.62, ad: 0.56 };

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stageLabel = document.getElementById('stageLabel');
const deltaReadout = document.getElementById('deltaReadout');
const valYEl = document.getElementById('valY');
const valSEl = document.getElementById('valS');
const valTEl = document.getElementById('valT');
const valCEl = document.getElementById('valC');
const progressFill = document.getElementById('progressFill');
const scrollCue = document.getElementById('scrollCue');

// Pre-bake subtle warm wood-grain & gallery wall paper noise once
const woodTile = document.createElement('canvas');
woodTile.width = 160;
woodTile.height = 160;
{
  const wctx = woodTile.getContext('2d');
  wctx.fillStyle = '#382a20';
  wctx.fillRect(0, 0, 160, 160);
  for (let y = 0; y < 160; y += 2) {
    const lum = Math.sin(y * 0.22) * 8 + (Math.random() - 0.5) * 10;
    wctx.strokeStyle = lum > 0 ? `rgba(110, 82, 56, 0.22)` : `rgba(22, 14, 9, 0.25)`;
    wctx.lineWidth = 1.4;
    wctx.beginPath();
    wctx.moveTo(0, y);
    wctx.bezierCurveTo(50, y + (Math.random() - 0.5) * 3, 110, y + (Math.random() - 0.5) * 3, 160, y);
    wctx.stroke();
  }
}

const wallNoise = document.createElement('canvas');
wallNoise.width = 256;
wallNoise.height = 256;
{
  const nctx = wallNoise.getContext('2d');
  nctx.fillStyle = '#f1eadd';
  nctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    nctx.fillStyle = Math.random() > 0.5 ? 'rgba(130, 108, 82, 0.032)' : 'rgba(255, 253, 248, 0.09)';
    nctx.fillRect(x, y, 2, 1);
  }
}

// Precomputed rising micro-bubbles inside tanks (zero allocation during render)
const BUBBLES = [];
for (let i = 0; i < 65; i++) {
  BUBBLES.push({
    tank: i % 5,
    rx: 0.1 + Math.random() * 0.8,
    ry: Math.random(),
    r: 1.4 + Math.random() * 2.5,
    speed: 0.5 + Math.random() * 1.1,
  });
}

// World coordinates (1280 x 720)
const WORLD_W = 1280;
const WORLD_H = 720;

const CABINET = { x: 364, y: 44, w: 856, h: 632 };

// Tank geometry — cleanly spaced with side margins for labels & crossing pipes
const TANKS = {
  y: { x: 656, y: 84, w: 230, h: 132, color: '#0c7bb8', deep: '#074e78', light: '#4db8eb', label: 'TOTAL INCOME (Y)', eq: EQ_LEVELS.y },
  s: { x: 418, y: 274, w: 184, h: 146, color: '#108969', deep: '#08523f', light: '#4ed4ad', label: 'SAVINGS (S)', eq: EQ_LEVELS.s },
  t: { x: 940, y: 274, w: 184, h: 146, color: '#d4740c', deep: '#8a4604', light: '#f7b259', label: 'TAXES (T)', eq: EQ_LEVELS.t },
  c: { x: 678, y: 316, w: 186, h: 132, color: '#166094', deep: '#0c3959', light: '#57a8e0', label: 'CONSUMPTION (C)', eq: EQ_LEVELS.c },
  ad: { x: 454, y: 516, w: 634, h: 112, color: '#0d606f', deep: '#073a44', light: '#49a8b8', label: 'AGGREGATE DEMAND SUMP (C + I + G)', eq: EQ_LEVELS.ad },
};

let vw = 1280;
let vh = 720;
let dpr = 1;
let woodPattern = null;
let wallPattern = null;

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  woodPattern = ctx.createPattern(woodTile, 'repeat');
  wallPattern = ctx.createPattern(wallNoise, 'repeat');
}

function drawCabinet() {
  const { x, y, w, h } = CABINET;

  // Soft studio wall shadow beneath cabinet
  ctx.fillStyle = 'rgba(42, 30, 18, 0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 14, y + 18, w, h, 14);
  ctx.fill();

  // Warm backlit Perspex museum vitrine interior
  const backG = ctx.createRadialGradient(x + w * 0.5, y + h * 0.45, 40, x + w * 0.5, y + h * 0.48, 520);
  backG.addColorStop(0, '#fffdf9');
  backG.addColorStop(0.58, '#f6efe2');
  backG.addColorStop(1, '#dfd2be');
  ctx.fillStyle = backG;
  ctx.beginPath();
  ctx.roundRect(x + 16, y + 16, w - 32, h - 32, 6);
  ctx.fill();

  // Subtle architectural back-grid behind the acrylic tanks
  ctx.strokeStyle = 'rgba(65, 52, 38, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = x + 48; gx < x + w - 24; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, y + 20);
    ctx.lineTo(gx, y + h - 20);
    ctx.stroke();
  }
  for (let gy = y + 48; gy < y + h - 24; gy += 48) {
    ctx.beginPath();
    ctx.moveTo(x + 20, gy);
    ctx.lineTo(x + w - 20, gy);
    ctx.stroke();
  }

  // Horizontal aluminum mounting crossbars placed clear of tank titles
  for (const ry of [228, 476]) {
    const barG = ctx.createLinearGradient(0, ry - 4, 0, ry + 5);
    barG.addColorStop(0, '#dcd7ce');
    barG.addColorStop(0.5, '#9d9589');
    barG.addColorStop(1, '#5e564c');
    ctx.fillStyle = barG;
    ctx.fillRect(x + 18, ry - 4, w - 36, 9);
  }

  // Outer mid-century walnut cabinet frame rails
  ctx.strokeStyle = woodPattern || '#382a20';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 8, w - 16, h - 16, 10);
  ctx.stroke();

  // Crisp inner brass trim line
  ctx.strokeStyle = 'rgba(202, 156, 74, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x + 19, y + 19, w - 38, h - 38, 6);
  ctx.stroke();

  // Corner brass plates with rivets
  const corners = [
    [x + 10, y + 10],
    [x + w - 10, y + 10],
    [x + 10, y + h - 10],
    [x + w - 10, y + h - 10],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#d4a650';
    ctx.fill();
    ctx.strokeStyle = '#3b2b14';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawStreamTube(points, color, lightColor, width, flowStrength, phase, labelInfo = null) {
  ctx.save();

  // Outer transparent Perspex tube wall
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.strokeStyle = 'rgba(72, 62, 50, 0.16)';
  ctx.lineWidth = width + 7;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = width + 3.5;
  ctx.stroke();

  // Rich saturated fluid stream inside tube
  const streamW = Math.max(3, width * (0.48 + 0.56 * flowStrength));
  ctx.strokeStyle = color;
  ctx.lineWidth = streamW;
  ctx.stroke();

  // Animated bright liquid pulse dashes showing direction of flow
  ctx.save();
  ctx.setLineDash([12, 16]);
  ctx.lineDashOffset = -phase * 92;
  ctx.strokeStyle = lightColor;
  ctx.globalAlpha = 0.48 + 0.52 * flowStrength;
  ctx.lineWidth = Math.max(1.8, streamW * 0.44);
  ctx.stroke();
  ctx.restore();

  // Subtle top specular highlight along glass tube
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Optional crisp pipe tag chip
  if (labelInfo) {
    const [lx, ly, txt] = labelInfo;
    ctx.font = '700 9px "Inter Var", sans-serif';
    const tw = ctx.measureText(txt).width + 10;
    ctx.fillStyle = 'rgba(34, 28, 23, 0.88)';
    ctx.beginPath();
    ctx.roundRect(lx - tw * 0.5, ly - 8, tw, 16, 4);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8f2e6';
    ctx.fillText(txt, lx, ly + 0.5);
  }

  ctx.restore();
}

function drawValve(cx, cy, openness, accentColor) {
  ctx.save();
  ctx.translate(cx, cy);

  // Brass valve body housing
  ctx.fillStyle = '#b9893d';
  ctx.strokeStyle = '#3d2c12';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pivoting red sluice gate arm linked to float height
  const angle = -0.85 + openness * 1.45;
  ctx.rotate(angle);
  ctx.strokeStyle = '#b83b34';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(13, 0);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = accentColor;
  ctx.fill();

  ctx.restore();
}

function drawTank(tk, fill, t, tankIdx, showEqLine, labelPos = 'above', eqSide = 'right') {
  const { x, y, w, h, color, deep, light, label, eq } = tk;
  const pad = 3;
  const innerH = h - pad * 2;
  const fillH = Math.max(8, innerH * fill);
  const surfY = y + h - pad - fillH;
  const eqY = y + h - pad - innerH * eq;

  ctx.save();

  // Cast soft shadow onto backlit cabinet board
  ctx.fillStyle = 'rgba(42, 30, 18, 0.14)';
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 8, w, h, 7);
  ctx.fill();

  // Rear transparent Perspex wall
  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();

  // Clipped liquid interior
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, w - 4, h - 4, 5);
  ctx.clip();

  // Saturated fluid body gradient
  const wg = ctx.createLinearGradient(0, surfY, 0, y + h);
  wg.addColorStop(0, light);
  wg.addColorStop(0.18, color);
  wg.addColorStop(1, deep);
  ctx.fillStyle = wg;

  // Gently rippling meniscus top wave (flatter and calmer as t -> 1 equilibrium)
  const waveAmp = 3.2 * (1 - showEqLine * 0.85) + 0.35;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, surfY);
  const segs = 18;
  for (let i = 0; i <= segs; i++) {
    const px = x + (i / segs) * w;
    const py = surfY + Math.sin(i * 0.72 + t * 14 + tankIdx * 1.9) * waveAmp;
    ctx.lineTo(px, py);
  }
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();

  // Bright meniscus highlight rim along water surface
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const px = x + (i / segs) * w;
    const py = surfY + Math.sin(i * 0.72 + t * 14 + tankIdx * 1.9) * waveAmp;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Rising micro-bubbles inside fluid column
  for (let i = 0; i < BUBBLES.length; i++) {
    const b = BUBBLES[i];
    if (b.tank !== tankIdx) continue;
    const byNorm = ((b.ry - t * b.speed * 1.6) % 1 + 1) % 1;
    const bx = x + 10 + b.rx * (w - 20);
    const by = surfY + 8 + byNorm * Math.max(0, fillH - 12);
    if (by > surfY + 5 && by < y + h - 5) {
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.fill();
    }
  }

  // Diagonal acrylic glass sheen stripes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(x + 18, y);
  ctx.lineTo(x + 42, y);
  ctx.lineTo(x + 14, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.restore(); // end tank clip

  // Calibrated side tick scale engraved onto Perspex face
  ctx.strokeStyle = 'rgba(29, 25, 21, 0.42)';
  ctx.lineWidth = 1;
  for (let k = 1; k < 5; k++) {
    const gy = y + h - (k / 5) * h;
    ctx.beginPath();
    ctx.moveTo(x + 5, gy);
    ctx.lineTo(x + (k % 2 === 0 ? 14 : 10), gy);
    ctx.stroke();
  }

  // Engraved brass EQ datum marker on both walls of the tank
  ctx.strokeStyle = showEqLine > 0.25 ? '#b83b34' : 'rgba(184, 59, 52, 0.45)';
  ctx.lineWidth = showEqLine > 0.25 ? 2.1 : 1.3;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(x - 6, eqY);
  ctx.lineTo(x + w + 6, eqY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Small brass EQ tag cleanly beside chosen wall
  ctx.font = '700 8px "Inter Var", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9c2d27';
  if (eqSide === 'left') {
    ctx.textAlign = 'right';
    ctx.fillText('EQ', x - 9, eqY);
  } else {
    ctx.textAlign = 'left';
    ctx.fillText('EQ', x + w + 9, eqY);
  }

  // Buoyant red-and-brass level float bobbing on the meniscus
  const floatX = x + w * 0.72;
  ctx.fillStyle = '#b83b34';
  ctx.strokeStyle = '#fff5e6';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(floatX - 11, surfY - 5, 22, 10, 4);
  ctx.fill();
  ctx.stroke();

  // Float vertical stem rising slightly toward top rim
  ctx.strokeStyle = 'rgba(62, 46, 24, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(floatX, surfY - 5);
  ctx.lineTo(floatX, y - 6);
  ctx.stroke();

  // Crisp tank acrylic border frame
  ctx.strokeStyle = '#2d2620';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.stroke();

  // Percentage readout inside upper-left corner of glass (on subtle cream pill for crisp readability)
  const pctText = `${Math.round(fill * 100)}%`;
  ctx.font = '700 10.5px "Mona Sans Var", sans-serif';
  ctx.fillStyle = 'rgba(255, 252, 245, 0.88)';
  ctx.beginPath();
  ctx.roundRect(x + 9, y + 8, 38, 18, 4);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = deep;
  ctx.fillText(pctText, x + 28, y + 17.5);

  // Tank title cleanly placed outside tank box
  ctx.font = '700 9.5px "Inter Var", sans-serif';
  ctx.fillStyle = '#2a221c';
  if (labelPos === 'below') {
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h + 15);
  } else {
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w * 0.5, y - 11);
  }

  ctx.restore();
}

function drawPump(cx, cy, angle) {
  ctx.save();
  ctx.translate(cx, cy);

  // Brass housing casing
  ctx.fillStyle = '#b9893d';
  ctx.strokeStyle = '#2f2110';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Transparent glass inspection chamber
  ctx.fillStyle = '#0c5c75';
  ctx.beginPath();
  ctx.arc(0, 0, 17.5, 0, Math.PI * 2);
  ctx.fill();

  // Rotating brass impeller blades
  ctx.rotate(angle);
  ctx.strokeStyle = '#f7e1a8';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 14.5, Math.sin(a) * 14.5);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#2a1d0d';
  ctx.fill();

  ctx.restore();

  ctx.font = '700 8.5px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2b221b';
  ctx.fillText('PUMP', cx, cy + 35);
}

function render(t) {
  const clamped = Math.max(0, Math.min(1, t));
  const L = getLevels(clamped);

  // Warm parchment studio wall background
  ctx.fillStyle = '#f1eadd';
  ctx.fillRect(0, 0, vw, vh);
  if (wallPattern) {
    ctx.fillStyle = wallPattern;
    ctx.fillRect(0, 0, vw, vh);
  }

  // Responsive world-to-viewport transform keeping cabinet clear of scroll cue & HUD at all stops
  const baseScale = Math.min(vw / WORLD_W, vh / WORLD_H);
  const camZoom = 0.94 + 0.02 * Math.sin(clamped * Math.PI);
  const scale = baseScale * camZoom;
  const tx = (vw - WORLD_W * scale) * 0.5 + gsap.utils.interpolate(12, -4, clamped) * baseScale;
  const ty = (vh - WORLD_H * scale) * 0.5 - 6 * baseScale;

  ctx.save();
  ctx.translate(tx, ty);
  ctx.scale(scale, scale);

  drawCabinet();

  // Back riser return loop: AD sump → centrifugal pump → back up right side into Total Income Y
  drawStreamTube(
    [
      [1088, 578],
      [1168, 578],
      [1168, 126],
      [886, 126],
    ],
    '#0c7bb8',
    '#67cdf7',
    12,
    L.fillSurge,
    clamped * 3.8,
    [1168, 224, 'RETURN']
  );

  // Income split streams pouring from Y down into S, C, and T
  drawStreamTube(
    [
      [678, 216],
      [678, 238],
      [510, 238],
      [510, 274],
    ],
    '#108969',
    '#63e6c0',
    10,
    L.fillSurge * (0.6 + SAVE_RATE),
    clamped * 3.2,
    [574, 238, 'S']
  );

  drawStreamTube(
    [
      [771, 216],
      [771, 316],
    ],
    '#166094',
    '#74bef2',
    14,
    L.fillSurge,
    clamped * 3.5,
    [771, 248, 'C']
  );

  drawStreamTube(
    [
      [864, 216],
      [864, 238],
      [1032, 238],
      [1032, 274],
    ],
    '#d4740c',
    '#ffcb78',
    10,
    L.fillSurge * (0.6 + TAX_RATE),
    clamped * 3.2,
    [966, 238, 'T']
  );

  // Crossing diagonal streams (Investment I and Government Spending G) — dramatic star of Stop 1!
  // Investment I: Savings (left) crosses rightward behind/under C into right half of Demand Sump
  drawStreamTube(
    [
      [510, 420],
      [510, 464],
      [826, 464],
      [826, 516],
    ],
    '#0e8a69',
    '#6cf2ce',
    11,
    L.crossingFlow,
    clamped * 4.4,
    [608, 464, 'I · INVEST']
  );

  // Government Spending G: Taxes (right) crosses leftward into left half of Demand Sump
  drawStreamTube(
    [
      [1032, 420],
      [1032, 490],
      [698, 490],
      [698, 516],
    ],
    '#d97706',
    '#ffd180',
    11,
    L.crossingFlow,
    clamped * 4.1,
    [938, 490, 'G · SPEND']
  );

  // Subtle crimson interest/bond cross-coupling connecting Savings ↔ Treasury (clear of CONSUMPTION title)
  drawStreamTube(
    [
      [602, 352],
      [634, 352],
      [634, 272],
      [908, 272],
      [908, 352],
      [940, 352],
    ],
    '#c2413b',
    '#ff9994',
    6.5,
    L.crossingFlow * 0.85,
    clamped * 4.8,
    [704, 272, 'BONDS']
  );

  // Main Consumption outflow C → AD sump
  drawStreamTube(
    [
      [771, 448],
      [771, 516],
    ],
    '#166094',
    '#74bef2',
    13,
    0.45 + 0.55 * L.c,
    clamped * 3.6
  );

  // Draw all 5 transparent Perspex tanks with saturated fluid, meniscus, bubbles, floats & EQ datum ticks
  drawTank(TANKS.y, L.y, clamped, 0, L.settle, 'above', 'left');
  drawTank(TANKS.s, L.s, clamped, 1, L.settle, 'above', 'left');
  drawTank(TANKS.t, L.t, clamped, 2, L.settle, 'above', 'right');
  drawTank(TANKS.c, L.c, clamped, 3, L.settle, 'above', 'right');
  drawTank(TANKS.ad, L.ad, clamped, 4, L.settle, 'below', 'right');

  // Brass float-linked sluice valves positioned cleanly on active feed tubes
  drawValve(510, 238, L.s, '#4ed4ad');
  drawValve(1032, 238, L.t, '#f7b259');
  drawValve(510, 464, L.crossingFlow, '#4ed4ad');
  drawValve(1032, 490, L.crossingFlow, '#f7b259');

  // Spinning brass centrifugal pump wheel in lower right return line
  drawPump(1168, 578, clamped * Math.PI * 10);

  // Equilibrium horizontal alignment banner placed cleanly on open bottom-right side (never crossing sump label)
  if (L.settle > 0.15) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, L.settle * 1.25);
    const pillX = 1044;
    const pillY = 642;
    ctx.fillStyle = '#241d17';
    ctx.beginPath();
    ctx.roundRect(pillX - 96, pillY - 10, 192, 20, 10);
    ctx.fill();
    ctx.font = '700 8.5px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f2d08c';
    ctx.fillText('EQUILIBRIUM · Δ 0.0%', pillX, pillY + 0.5);
    ctx.restore();
  }

  ctx.restore();

  // HUD readouts
  const stageName = clamped < 0.34 ? '01 / Tanks Filling' : clamped < 0.72 ? '02 / Flows Crossing' : '03 / Settled Levels';
  stageLabel.textContent = stageName;
  const deltaPct = (L.eqDelta * 50 * (1 - L.settle)).toFixed(1);
  deltaReadout.textContent = clamped > 0.9 ? 'Δ 0.0% EQ' : `Δ +${deltaPct}%`;
  valYEl.textContent = `${Math.round(L.y * 100)}%`;
  valSEl.textContent = `${Math.round(L.s * 100)}%`;
  valTEl.textContent = `${Math.round(L.t * 100)}%`;
  valCEl.textContent = `${Math.round(L.c * 100)}%`;
  progressFill.style.width = `${(clamped * 100).toFixed(1)}%`;
  scrollCue.style.opacity = clamped > 0.85 ? '0' : '1';
}

async function init() {
  await Promise.all([
    document.fonts.load('700 44px "Mona Sans Var"'),
    document.fonts.load('700 11px "Inter Var"'),
  ]);
  resize();

  const proxy = { t: 0 };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: reduced ? true : SCRUB,
    },
    onUpdate: () => render(proxy.t),
  });

  render(0);
  window.addEventListener('resize', () => {
    resize();
    render(proxy.t);
  });
}

init();
