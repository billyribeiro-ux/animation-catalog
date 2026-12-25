import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const MAX_DPR = 1.5;

const MIN_FOCAL = 24;
const MAX_FOCAL = 400;
const SENSOR_WIDTH = 36; // 35mm full frame horizontal mm

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const diagCanvas = document.getElementById('diagram');
const dctx = diagCanvas.getContext('2d');

const lensClassEl = document.getElementById('lens-class');
const focalReadoutEl = document.getElementById('focal-readout');
const fovReadoutEl = document.getElementById('fov-readout');
const distReadoutEl = document.getElementById('dist-readout');
const compReadoutEl = document.getElementById('comp-readout');

const proxy = { p: 0 };
let viewW = 1280;
let viewH = 720;
let dpr = 1;

function clamp(v, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// 6 distinct geological mountain ridge planes from FAR (index 0) to NEAR (index 5)
// Distance `d` is meters behind the foreground subject plane (z = 0).
// True dolly-zoom projection factor = camD / (camD + d)
const LAYERS = [
  {
    name: 'High Sierra Crest',
    d: 580,
    baseHeight: 0.44, // visual unit height above horizon at telephoto infinity
    colorTop: '#e7ad77',
    colorBot: '#ca7f54',
    hazeColor: 'rgba(255, 224, 176, 0.42)',
    rimColor: 'rgba(255, 240, 208, 0.72)',
    peaks: [
      [-0.75, 0.56], [-0.58, 0.86], [-0.42, 0.68], [-0.24, 1.04], [-0.08, 0.82],
      [0.08, 0.94], [0.22, 0.72], [0.38, 1.12], [0.54, 0.78], [0.72, 0.90], [0.92, 0.62],
    ],
  },
  {
    name: 'Cathedral Range',
    d: 310,
    baseHeight: 0.37,
    colorTop: '#cd7852',
    colorBot: '#a75640',
    hazeColor: 'rgba(246, 192, 134, 0.38)',
    rimColor: 'rgba(255, 224, 176, 0.62)',
    peaks: [
      [-0.82, 0.48], [-0.62, 0.78], [-0.46, 0.98], [-0.28, 0.64], [-0.12, 0.88],
      [0.06, 0.74], [0.24, 1.06], [0.42, 0.70], [0.60, 0.92], [0.78, 0.62], [0.96, 0.76],
    ],
  },
  {
    name: 'Redwood Divide',
    d: 170,
    baseHeight: 0.30,
    colorTop: '#a45242',
    colorBot: '#7c3634',
    hazeColor: 'rgba(232, 154, 108, 0.34)',
    rimColor: 'rgba(248, 194, 140, 0.52)',
    peaks: [
      [-0.86, 0.62], [-0.66, 0.92], [-0.44, 0.58], [-0.24, 0.78], [-0.04, 0.98],
      [0.14, 0.66], [0.32, 0.82], [0.50, 0.62], [0.68, 1.02], [0.88, 0.72],
    ],
  },
  {
    name: 'Copper Canyon Rim',
    d: 92,
    baseHeight: 0.23,
    colorTop: '#763638',
    colorBot: '#53222b',
    hazeColor: 'rgba(212, 126, 94, 0.28)',
    rimColor: 'rgba(232, 158, 114, 0.42)',
    peaks: [
      [-0.90, 0.84], [-0.68, 0.62], [-0.48, 0.88], [-0.28, 0.56], [-0.08, 0.68],
      [0.12, 0.86], [0.32, 0.54], [0.52, 0.78], [0.74, 0.64], [0.94, 0.88],
    ],
  },
  {
    name: 'Plum Foothills',
    d: 44,
    baseHeight: 0.16,
    colorTop: '#4c242e',
    colorBot: '#311722',
    hazeColor: 'rgba(176, 98, 82, 0.22)',
    rimColor: 'rgba(208, 126, 96, 0.34)',
    peaks: [
      [-0.95, 0.78], [-0.72, 0.94], [-0.48, 0.58], [-0.26, 0.44], [-0.04, 0.56],
      [0.18, 0.42], [0.40, 0.62], [0.64, 0.88], [0.88, 0.72],
    ],
  },
  {
    name: 'Valley Shadow Shelf',
    d: 18,
    baseHeight: 0.10,
    colorTop: '#2a1620',
    colorBot: '#180e16',
    hazeColor: 'rgba(130, 68, 66, 0.14)',
    rimColor: 'rgba(182, 102, 82, 0.28)',
    peaks: [
      [-1.0, 0.86], [-0.68, 0.64], [-0.36, 0.46], [-0.08, 0.36], [0.18, 0.42],
      [0.46, 0.56], [0.74, 0.78], [1.0, 0.92],
    ],
  },
];

// Logarithmic focal rack feels silky & optically uniform (24 -> 85 -> 400 mm)
function focalAt(p) {
  return MIN_FOCAL * Math.pow(MAX_FOCAL / MIN_FOCAL, p);
}

// Camera distance keeping foreground subject constant size on screen:
// at 24mm -> 14m, at 85mm -> 50m, at 400mm -> 233m
function camDistAt(focal) {
  return focal * (14 / 24);
}

function drawMountainPlane(c, w, h, horizonY, layer, projScale, horizZoom, p) {
  // projScale = normalized vertical projection factor relative to telephoto limit
  // Cap peak ceiling cleanly so the giant golden sun crowns the stacked peaks at 400mm!
  const heightPx = layer.baseHeight * h * 0.96 * (0.18 + projScale * 1.14);
  const baseDrop = horizonY + lerp(28, 12, p);

  // Subtle horizontal width stretch: wide lens shows many peaks across the valley;
  // telephoto zooms in tightly on the central monumental crests!
  const spread = lerp(0.56, 1.38, Math.pow(horizZoom, 0.82));

  const pts = layer.peaks.map(([nx, ny]) => ({
    x: w * 0.5 + nx * w * spread,
    y: horizonY - ny * heightPx + layer.d * 0.015 * (1 - p),
  }));

  c.save();
  // Crisp faceted alpine mountain ridge contour (authentic Sierra peaks, not dunes!)
  c.beginPath();
  c.moveTo(-80, h + 40);
  c.lineTo(-80, pts[0].y + 26);
  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    if (i > 0) {
      const prev = pts[i - 1];
      // Add subtle geological crag shoulder between major peaks
      const mx = lerp(prev.x, pt.x, 0.52);
      const my = lerp(prev.y, pt.y, 0.48) + ((i % 2 === 0 ? 1 : -1) * 8 * (0.35 + 0.65 * projScale));
      c.lineTo(mx, my);
    }
    c.lineTo(pt.x, pt.y);
  }
  const last = pts[pts.length - 1];
  c.lineTo(w + 80, last.y + 18);
  c.lineTo(w + 80, h + 40);
  c.closePath();

  const g = c.createLinearGradient(0, horizonY - heightPx * 1.15, 0, baseDrop + h * 0.25);
  g.addColorStop(0, layer.colorTop);
  g.addColorStop(1, layer.colorBot);
  c.fillStyle = g;
  c.fill();

  // Warm sunlit golden rim highlight catching the sharp crest facing the sun
  c.strokeStyle = layer.rimColor;
  c.lineWidth = lerp(1.0, 1.8, projScale);
  c.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    if (i === 0) c.moveTo(pt.x, pt.y);
    else {
      const prev = pts[i - 1];
      const mx = lerp(prev.x, pt.x, 0.52);
      const my = lerp(prev.y, pt.y, 0.48) + ((i % 2 === 0 ? 1 : -1) * 8 * (0.35 + 0.65 * projScale));
      c.lineTo(mx, my);
      c.lineTo(pt.x, pt.y);
    }
  }
  c.stroke();

  // Atmospheric warm haze veil layered IN FRONT of this ridge to separate the next closer plane
  const hazeAlphaBoost = lerp(0.55, 1.0, p);
  const hazeTop = horizonY - heightPx * 0.85;
  const hazeGrad = c.createLinearGradient(0, hazeTop, 0, baseDrop + 60);
  hazeGrad.addColorStop(0, 'rgba(255, 224, 178, 0)');
  hazeGrad.addColorStop(0.7, layer.hazeColor);
  hazeGrad.addColorStop(1, 'rgba(255, 214, 162, 0)');
  c.globalAlpha = hazeAlphaBoost;
  c.fillStyle = hazeGrad;
  c.fillRect(0, hazeTop, w, baseDrop + 60 - hazeTop);
  c.restore();
}

// Draw converging valley floor perspective lines that flatten horizontally as telephoto kicks in
function drawPerspectiveGrid(c, w, h, horizonY, p) {
  const alpha = (1 - Math.pow(p, 0.72)) * 0.22;
  if (alpha <= 0.01) return;
  c.save();
  c.strokeStyle = `rgba(255, 214, 164, ${alpha})`;
  c.lineWidth = 1;
  const vpX = w * 0.5;
  const vpY = horizonY + 14;
  for (let i = -5; i <= 5; i++) {
    const bx = vpX + i * w * 0.24;
    c.beginPath();
    c.moveTo(vpX, vpY);
    c.lineTo(bx, h + 10);
    c.stroke();
  }
  c.restore();
}

// Draw foreground mesa subject anchored at CONSTANT pixel size across all focal lengths!
function drawForegroundSubject(c, w, h) {
  const mesaY = h * 0.77;
  const s = Math.min(w / 1280, h / 720);

  c.save();
  // Foreground dark espresso rock ridge spanning full width
  c.beginPath();
  c.moveTo(-20, h + 20);
  c.lineTo(-20, mesaY + 26 * s);
  c.quadraticCurveTo(w * 0.18, mesaY - 4 * s, w * 0.34, mesaY + 8 * s);
  c.quadraticCurveTo(w * 0.44, mesaY - 12 * s, w * 0.50, mesaY - 10 * s);
  c.quadraticCurveTo(w * 0.58, mesaY - 10 * s, w * 0.68, mesaY + 12 * s);
  c.quadraticCurveTo(w * 0.85, mesaY - 2 * s, w + 20, mesaY + 24 * s);
  c.lineTo(w + 20, h + 20);
  c.closePath();
  const fgGrad = c.createLinearGradient(0, mesaY - 16 * s, 0, h);
  fgGrad.addColorStop(0, '#1e1218');
  fgGrad.addColorStop(0.55, '#140c11');
  fgGrad.addColorStop(1, '#0d080c');
  c.fillStyle = fgGrad;
  c.fill();

  // Warm rim highlight along the foreground ridge crest
  c.strokeStyle = 'rgba(244, 178, 114, 0.38)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-10, mesaY + 26 * s);
  c.quadraticCurveTo(w * 0.18, mesaY - 4 * s, w * 0.34, mesaY + 8 * s);
  c.quadraticCurveTo(w * 0.44, mesaY - 12 * s, w * 0.50, mesaY - 10 * s);
  c.quadraticCurveTo(w * 0.58, mesaY - 10 * s, w * 0.68, mesaY + 12 * s);
  c.quadraticCurveTo(w * 0.85, mesaY - 2 * s, w + 10, mesaY + 24 * s);
  c.stroke();

  // Iconic constant-scale hiker silhouette standing on center ridge
  const hx = w * 0.495;
  const hy = mesaY - 9 * s;
  c.save();
  c.translate(hx, hy);
  c.scale(s, s);
  c.fillStyle = '#120a0e';
  // Legs
  c.beginPath();
  c.moveTo(-5, 0); c.lineTo(-2, -26); c.lineTo(4, -26); c.lineTo(8, 0);
  c.lineTo(3, 0); c.lineTo(1, -18); c.lineTo(-1, 0);
  c.closePath();
  c.fill();
  // Torso + pack
  c.beginPath();
  c.roundRect(-8, -50, 14, 26, 3);
  c.fill();
  c.beginPath();
  c.roundRect(-14, -48, 8, 19, 2.5);
  c.fill();
  // Head + brimmed field hat
  c.beginPath();
  c.arc(-1, -57, 6.2, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(-1, -61, 10.5, 2.2, -0.05, 0, Math.PI * 2);
  c.fill();
  // Trekking pole touching rock crest
  c.strokeStyle = '#120a0e';
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(9, -36);
  c.lineTo(15, 0);
  c.stroke();
  c.restore();

  // Wind-sculpted lone juniper/pine anchoring left of center (constant scale proof!)
  const tx = w * 0.435;
  const ty = mesaY - 5 * s;
  c.save();
  c.translate(tx, ty);
  c.scale(s, s);
  c.fillStyle = '#140b10';
  c.beginPath();
  c.moveTo(-4, 4);
  c.quadraticCurveTo(-5, -32, 6, -68);
  c.lineTo(12, -66);
  c.quadraticCurveTo(3, -32, 5, 4);
  c.closePath();
  c.fill();
  // Layered sculpted pine canopy pads
  const pads = [
    { x: -16, y: -42, rx: 18, ry: 8 },
    { x: 18, y: -48, rx: 20, ry: 9 },
    { x: -4, y: -62, rx: 22, ry: 9 },
    { x: 22, y: -66, rx: 16, ry: 7 },
    { x: 8, y: -76, rx: 15, ry: 7 },
  ];
  for (const pad of pads) {
    c.beginPath();
    c.ellipse(pad.x, pad.y, pad.rx, pad.ry, -0.08, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();

  c.restore();
}

function renderDiagram(p, focal, camD) {
  const w = 240;
  const h = 46;
  dctx.save();
  dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  dctx.clearRect(0, 0, w, h);

  // Horizontal optical axis
  const axisY = h * 0.56;
  dctx.strokeStyle = 'rgba(251,242,228,0.16)';
  dctx.lineWidth = 1;
  dctx.beginPath();
  dctx.moveTo(8, axisY);
  dctx.lineTo(w - 8, axisY);
  dctx.stroke();

  // Draw the 6 distant ridge plane bars spaced on the right side
  const planeStart = 128;
  const planeEnd = 224;
  for (let i = 0; i < LAYERS.length; i++) {
    const t = i / (LAYERS.length - 1);
    // Physically right side shows actual world position subtly compressing visually into perceived stack
    const px = lerp(planeEnd, planeStart, t);
    const barH = lerp(26, 12, t);
    dctx.strokeStyle = LAYERS[i].colorTop;
    dctx.lineWidth = 2.4;
    dctx.beginPath();
    dctx.moveTo(px, axisY - barH * 0.5);
    dctx.lineTo(px, axisY + barH * 0.5);
    dctx.stroke();
  }

  // Constant subject marker pin
  const subjX = 112;
  dctx.strokeStyle = '#fbf2e4';
  dctx.lineWidth = 2;
  dctx.beginPath();
  dctx.moveTo(subjX, axisY - 8);
  dctx.lineTo(subjX, axisY + 8);
  dctx.stroke();

  // Camera slides BACK (from right near subject -> far left) as focal length increases!
  const camX = lerp(94, 16, p);
  // FOV cone rays through subject frame
  const spreadEnd = lerp(38, 9, p);
  dctx.fillStyle = 'rgba(243, 181, 106, 0.14)';
  dctx.beginPath();
  dctx.moveTo(camX, axisY);
  dctx.lineTo(planeEnd + 8, axisY - spreadEnd);
  dctx.lineTo(planeEnd + 8, axisY + spreadEnd);
  dctx.closePath();
  dctx.fill();

  dctx.strokeStyle = 'rgba(243, 181, 106, 0.72)';
  dctx.lineWidth = 1;
  dctx.beginPath();
  dctx.moveTo(camX, axisY);
  dctx.lineTo(planeEnd + 8, axisY - spreadEnd);
  dctx.moveTo(camX, axisY);
  dctx.lineTo(planeEnd + 8, axisY + spreadEnd);
  dctx.stroke();

  // Camera body dot
  dctx.fillStyle = '#f3b56a';
  dctx.fillRect(camX - 4, axisY - 4, 8, 8);

  dctx.restore();
}

function updateHUD(p, focal, camD) {
  const fov = (2 * Math.atan(SENSOR_WIDTH / (2 * focal)) * 180) / Math.PI;
  const comp = (camD / (camD + 230)) / (14 / (14 + 230));

  focalReadoutEl.textContent = `${Math.round(focal)} mm`;
  fovReadoutEl.textContent = `${fov.toFixed(1)}°`;
  distReadoutEl.textContent = `${Math.round(camD)} m`;
  compReadoutEl.textContent = `${comp.toFixed(1)}× Depth`;

  if (p < 0.28) {
    lensClassEl.textContent = 'Wide Field';
  } else if (p < 0.74) {
    lensClassEl.textContent = 'Mid Compression';
  } else {
    lensClassEl.textContent = 'Telephoto Stack';
  }
}

function render() {
  const p = clamp(proxy.p);
  const focal = focalAt(p);
  const camD = camDistAt(focal);
  const w = viewW;
  const h = viewH;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Horizon stays gently anchored at lower-mid frame so towering peaks erupt upward cleanly
  const horizonY = h * lerp(0.67, 0.73, p);

  // Warm golden-hour atmospheric sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 80);
  skyGrad.addColorStop(0, '#5a3b4c');
  skyGrad.addColorStop(0.28, '#9f5d52');
  skyGrad.addColorStop(0.62, '#dc945d');
  skyGrad.addColorStop(0.92, '#f8ce92');
  skyGrad.addColorStop(1, '#ffefd0');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Optical golden sun scales massively behind the stacked crests as focal length racks!
  const sunX = w * 0.51;
  const sunY = lerp(h * 0.25, h * 0.27, p);
  const sunR = lerp(18, 152, Math.pow(p, 1.25)) * Math.min(w / 1280, 1.1);

  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 3.1);
  halo.addColorStop(0, 'rgba(255, 246, 222, 0.85)');
  halo.addColorStop(0.32, 'rgba(255, 212, 148, 0.42)');
  halo.addColorStop(0.68, 'rgba(244, 154, 92, 0.14)');
  halo.addColorStop(1, 'rgba(244, 154, 92, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 3.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff5df';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle horizontal golden cloud wisps high in the wide sky
  ctx.save();
  ctx.globalAlpha = lerp(0.34, 0.12, p);
  ctx.fillStyle = '#f8d2a2';
  ctx.beginPath();
  ctx.ellipse(w * 0.24, h * 0.22, w * 0.16, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.78, h * 0.19, w * 0.18, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Draw receding wide-angle perspective valley lines beneath distant peaks
  drawPerspectiveGrid(ctx, w, h, horizonY, p);

  // Draw all 6 mountain planes FAR -> NEAR using true dolly-zoom perspective math!
  for (let i = 0; i < LAYERS.length; i++) {
    const layer = LAYERS[i];
    // Real perspective ratio relative to camera-to-subject distance (keeps subject fixed!)
    const projRaw = camD / (camD + layer.d);
    const minRatio = 14 / (14 + layer.d);
    const maxRatio = 233.33 / (233.33 + layer.d);
    // Normalized 0..1 compression boost for clear crisp composition across the whole range
    const projScale = clamp((projRaw - minRatio) / Math.max(0.01, maxRatio - minRatio));
    drawMountainPlane(ctx, w, h, horizonY, layer, projScale, p, p);
  }

  // Constant-scale foreground ridge + lone hiker + wind-sculpted pine
  drawForegroundSubject(ctx, w, h);

  // Subtle optical vignette
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.28, w * 0.5, h * 0.5, w * 0.78);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(18, 10, 14, 0.44)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  ctx.restore();

  renderDiagram(p, focal, camD);
  updateHUD(p, focal, camD);
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);

  diagCanvas.width = Math.round(240 * dpr);
  diagCanvas.height = Math.round(46 * dpr);

  render();
}

window.addEventListener('resize', resize);
resize();

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  proxy.p = 1;
  render();
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: render,
  });
}
