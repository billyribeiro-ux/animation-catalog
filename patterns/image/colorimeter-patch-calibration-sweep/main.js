import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const TARGET_KELVIN = 6504;
const PATCH_COUNT = 24;
const scrub = 0.65;

const canvas = document.getElementById('cal-canvas');
const ctx = canvas.getContext('2d');
const cieCanvas = document.getElementById('cie-canvas');
const cieCtx = cieCanvas.getContext('2d');

const statusText = document.getElementById('status-text');
const statusDot = document.getElementById('status-dot');
const statusBadge = document.getElementById('status-badge');
const patchReadout = document.getElementById('patch-readout');
const xyReadout = document.getElementById('xy-readout');
const deVal = document.getElementById('de-val');
const kVal = document.getElementById('k-val');
const gVal = document.getElementById('g-val');
const barR = document.getElementById('bar-r');
const barG = document.getElementById('bar-g');
const barB = document.getElementById('bar-b');
const valR = document.getElementById('val-r');
const valG = document.getElementById('val-g');
const valB = document.getElementById('val-b');
const lutFill = document.getElementById('lut-fill');
const lutLabel = document.getElementById('lut-label');
const lutPct = document.getElementById('lut-pct');
const stepEls = Array.from(document.querySelectorAll('.step'));

let W = 0;
let H = 0;
let dpr = 1;
let plateImg = null;
let driftedPlate = null;
let truePlate = null;

// Calibration patch march sequence (Macbeth / primary swatches)
const PATCHES = [
  { name: 'RED 255', hex: '#e8293b', rgb: [232, 41, 59], xy: [0.64, 0.33] },
  { name: 'GRN 255', hex: '#1fd65f', rgb: [31, 214, 95], xy: [0.3, 0.6] },
  { name: 'BLU 255', hex: '#2864f5', rgb: [40, 100, 245], xy: [0.15, 0.06] },
  { name: 'CYN 255', hex: '#00cfe8', rgb: [0, 207, 232], xy: [0.22, 0.33] },
  { name: 'MAG 255', hex: '#f02aa8', rgb: [240, 42, 168], xy: [0.34, 0.16] },
  { name: 'YLW 255', hex: '#f5d018', rgb: [245, 208, 24], xy: [0.42, 0.5] },
  { name: 'ORG 220', hex: '#f27829', rgb: [242, 120, 41], xy: [0.55, 0.41] },
  { name: 'SKN LIT', hex: '#e5b293', rgb: [229, 178, 147], xy: [0.39, 0.35] },
  { name: 'VIO 180', hex: '#7f44eb', rgb: [127, 68, 235], xy: [0.21, 0.12] },
  { name: 'NEU 50', hex: '#7f8389', rgb: [127, 131, 137], xy: [0.3127, 0.329] },
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Precompute drifted and true graded versions of /assets/depth-color.jpg on offscreen canvases
// so rendering is instant and pixel-accurate with zero per-frame pixel loops
function buildGradedPlates(img) {
  const pw = 640;
  const ph = 400;

  const tCanvas = document.createElement('canvas');
  tCanvas.width = pw;
  tCanvas.height = ph;
  const tc = tCanvas.getContext('2d');
  tc.drawImage(img, 0, 0, pw, ph);
  // Subtle rich D65 reference enhancement (deepen shadows, crisp warm sunlit vibrancy)
  const td = tc.getImageData(0, 0, pw, ph);
  const tp = td.data;
  for (let i = 0; i < tp.length; i += 4) {
    let r = tp[i] / 255;
    let g = tp[i + 1] / 255;
    let b = tp[i + 2] / 255;
    // Slight S-curve contrast and gentle warmth
    r = clamp(Math.pow(r, 1.05) * 1.08 + 0.015, 0, 1);
    g = clamp(Math.pow(g, 1.1) * 1.01, 0, 1);
    b = clamp(Math.pow(b, 1.14) * 1.03, 0, 1);
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    r = clamp(l + (r - l) * 1.24, 0, 1);
    g = clamp(l + (g - l) * 1.18, 0, 1);
    b = clamp(l + (b - l) * 1.22, 0, 1);
    tp[i] = r * 255;
    tp[i + 1] = g * 255;
    tp[i + 2] = b * 255;
  }
  tc.putImageData(td, 0, 0);

  // Drifted uncalibrated version: sickly green-cyan cast, lifted milky blacks, low saturation
  const dCanvas = document.createElement('canvas');
  dCanvas.width = pw;
  dCanvas.height = ph;
  const dc = dCanvas.getContext('2d');
  dc.drawImage(img, 0, 0, pw, ph);
  const dd = dc.getImageData(0, 0, pw, ph);
  const dp = dd.data;
  for (let i = 0; i < dp.length; i += 4) {
    let r = dp[i] / 255;
    let g = dp[i + 1] / 255;
    let b = dp[i + 2] / 255;
    // Flatten gamma toward 1.78 (milky shadows) & desaturate
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    r = lerp(l, r, 0.52);
    g = lerp(l, g, 0.52);
    b = lerp(l, b, 0.52);
    r = clamp(0.11 + Math.pow(r, 0.82) * 0.66, 0, 1);
    g = clamp(0.16 + Math.pow(g, 0.78) * 0.82, 0, 1);
    b = clamp(0.15 + Math.pow(b, 0.8) * 0.78, 0, 1);
    dp[i] = r * 255;
    dp[i + 1] = g * 255;
    dp[i + 2] = b * 255;
  }
  dc.putImageData(dd, 0, 0);

  truePlate = tCanvas;
  driftedPlate = dCanvas;
}

function drawCieDiagram(p, activePatch) {
  const cw = cieCanvas.clientWidth || 274;
  const ch = cieCanvas.clientHeight || 142;
  const cdpr = Math.min(window.devicePixelRatio || 1, 1.5);
  if (cieCanvas.width !== Math.round(cw * cdpr) || cieCanvas.height !== Math.round(ch * cdpr)) {
    cieCanvas.width = Math.round(cw * cdpr);
    cieCanvas.height = Math.round(ch * cdpr);
  }
  cieCtx.setTransform(cdpr, 0, 0, cdpr, 0, 0);
  cieCtx.clearRect(0, 0, cw, ch);

  const padL = 22;
  const padB = 16;
  const padT = 8;
  const padR = 12;
  const mapX = (x) => padL + (x / 0.8) * (cw - padL - padR);
  const mapY = (y) => ch - padB - (y / 0.9) * (ch - padT - padB);

  // Subtle grid
  cieCtx.strokeStyle = 'rgba(255,255,255,0.08)';
  cieCtx.lineWidth = 1;
  for (let gx = 0; gx <= 0.8; gx += 0.2) {
    cieCtx.beginPath();
    cieCtx.moveTo(mapX(gx), padT);
    cieCtx.lineTo(mapX(gx), ch - padB);
    cieCtx.stroke();
  }
  for (let gy = 0; gy <= 0.8; gy += 0.2) {
    cieCtx.beginPath();
    cieCtx.moveTo(padL, mapY(gy));
    cieCtx.lineTo(cw - padR, mapY(gy));
    cieCtx.stroke();
  }

  // Approximate CIE horseshoe locus
  const horseshoe = [
    [0.17, 0.01], [0.12, 0.09], [0.06, 0.27], [0.01, 0.54], [0.03, 0.72],
    [0.12, 0.82], [0.28, 0.71], [0.46, 0.53], [0.62, 0.37], [0.73, 0.26],
  ];
  cieCtx.beginPath();
  horseshoe.forEach(([x, y], i) => {
    if (i === 0) cieCtx.moveTo(mapX(x), mapY(y));
    else cieCtx.lineTo(mapX(x), mapY(y));
  });
  cieCtx.closePath();
  const hGrad = cieCtx.createLinearGradient(padL, ch - padB, cw - padR, padT);
  hGrad.addColorStop(0, 'rgba(55, 85, 255, 0.22)');
  hGrad.addColorStop(0.45, 'rgba(40, 210, 125, 0.22)');
  hGrad.addColorStop(1, 'rgba(255, 72, 60, 0.24)');
  cieCtx.fillStyle = hGrad;
  cieCtx.fill();
  cieCtx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  cieCtx.lineWidth = 1.1;
  cieCtx.stroke();

  // Target Rec.709 / D65 gamut triangle (solid white-green)
  const targetTri = [[0.64, 0.33], [0.3, 0.6], [0.15, 0.06]];
  cieCtx.beginPath();
  targetTri.forEach(([x, y], i) => {
    if (i === 0) cieCtx.moveTo(mapX(x), mapY(y));
    else cieCtx.lineTo(mapX(x), mapY(y));
  });
  cieCtx.closePath();
  cieCtx.strokeStyle = p > 0.78 ? '#3cd07d' : 'rgba(235, 240, 250, 0.75)';
  cieCtx.lineWidth = 1.3;
  cieCtx.stroke();

  // Measured gamut triangle morphs from drifted toward target as profile converges
  const calT = smoothstep(0.18, 0.92, p);
  const driftTri = [[0.51, 0.36], [0.27, 0.51], [0.21, 0.17]];
  cieCtx.beginPath();
  driftTri.forEach(([dx, dy], i) => {
    const [tx, ty] = targetTri[i];
    const x = lerp(dx, tx, calT);
    const y = lerp(dy, ty, calT);
    if (i === 0) cieCtx.moveTo(mapX(x), mapY(y));
    else cieCtx.lineTo(mapX(x), mapY(y));
  });
  cieCtx.closePath();
  cieCtx.setLineDash([3, 3]);
  cieCtx.strokeStyle = calT > 0.85 ? 'rgba(60, 208, 125, 0.95)' : 'rgba(240, 168, 70, 0.88)';
  cieCtx.lineWidth = 1.25;
  cieCtx.stroke();
  cieCtx.setLineDash([]);

  // D65 target crosshair
  const d65x = mapX(0.3127);
  const d65y = mapY(0.329);
  cieCtx.strokeStyle = 'rgba(255,255,255,0.65)';
  cieCtx.lineWidth = 1;
  cieCtx.beginPath();
  cieCtx.moveTo(d65x - 5, d65y);
  cieCtx.lineTo(d65x + 5, d65y);
  cieCtx.moveTo(d65x, d65y - 5);
  cieCtx.lineTo(d65x, d65y + 5);
  cieCtx.stroke();

  // Active reading dot (drifted white point at 0, primary patch at 0.5, locked D65 at 1)
  const patchPhase = Math.sin(clamp((p - 0.16) / 0.66, 0, 1) * Math.PI);
  let mx = lerp(0.276, 0.3127, calT);
  let my = lerp(0.368, 0.329, calT);
  let dotCol = calT > 0.82 ? '#3cd07d' : '#f0a846';
  if (patchPhase > 0.25 && activePatch) {
    mx = activePatch.xy[0];
    my = activePatch.xy[1];
    dotCol = activePatch.hex;
  }
  const px = mapX(mx);
  const py = mapY(my);
  cieCtx.beginPath();
  cieCtx.arc(px, py, 6.5, 0, Math.PI * 2);
  cieCtx.fillStyle = dotCol + '44';
  cieCtx.fill();
  cieCtx.beginPath();
  cieCtx.arc(px, py, 3.2, 0, Math.PI * 2);
  cieCtx.fillStyle = dotCol;
  cieCtx.fill();
  cieCtx.strokeStyle = '#fff';
  cieCtx.lineWidth = 1;
  cieCtx.stroke();

  // Axis ticks
  cieCtx.fillStyle = 'rgba(139,147,164,0.75)';
  cieCtx.font = '500 8.5px "Inter Var", sans-serif';
  cieCtx.fillText('0.0', 2, ch - padB + 3);
  cieCtx.fillText('0.8', cw - 20, ch - 3);
  cieCtx.fillText('y', 5, padT + 7);

  xyReadout.textContent = `x ${mx.toFixed(3)} · y ${my.toFixed(3)}`;
}

function drawColorimeter(cx, cy, scale, ledColor, glowRgb, pressedAmt) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Braided USB cable curving upward off top edge of monitor
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, -68);
  ctx.bezierCurveTo(6, -150, -34, -220, -14, -460);
  ctx.strokeStyle = '#090a0d';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = '#2d323d';
  ctx.lineWidth = 5;
  ctx.setLineDash([5, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Colored screen bounce light halo around suction cup when measuring
  if (pressedAmt > 0.1) {
    const rad = ctx.createRadialGradient(0, 0, 28, 0, 0, 128);
    rad.addColorStop(0, `rgba(${glowRgb[0]}, ${glowRgb[1]}, ${glowRgb[2]}, ${0.58 * pressedAmt})`);
    rad.addColorStop(0.55, `rgba(${glowRgb[0]}, ${glowRgb[1]}, ${glowRgb[2]}, ${0.18 * pressedAmt})`);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(0, 0, 128, 0, Math.PI * 2);
    ctx.fill();
  }

  // Contact shadow on glass (tight when sucked to glass, wider & offset when lifted)
  ctx.save();
  const shOff = (1 - pressedAmt) * 26;
  ctx.fillStyle = `rgba(0, 0, 0, ${0.42 + pressedAmt * 0.22})`;
  ctx.beginPath();
  ctx.ellipse(8 + shOff * 0.6, 12 + shOff, 58 + shOff * 0.3, 66 + shOff * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rubber suction collar ring pressing onto glass
  ctx.fillStyle = '#181a1f';
  ctx.beginPath();
  ctx.ellipse(0, 0, 62, 68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = pressedAmt > 0.5 ? `rgba(${glowRgb[0]}, ${glowRgb[1]}, ${glowRgb[2]}, 0.55)` : 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Knurled inner flange
  ctx.fillStyle = '#24272f';
  ctx.beginPath();
  ctx.ellipse(0, 0, 50, 56, 0, 0, Math.PI * 2);
  ctx.fill();

  // Strain-relief boot at top
  ctx.fillStyle = '#1e2128';
  ctx.fillRect(-10, -82, 20, 26);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-10, -82, 20, 26);

  // Faceted industrial graphite body
  const bodyPath = new Path2D();
  bodyPath.moveTo(0, -56);
  bodyPath.bezierCurveTo(38, -56, 46, -24, 44, 18);
  bodyPath.bezierCurveTo(42, 48, 22, 60, 0, 60);
  bodyPath.bezierCurveTo(-22, 60, -42, 48, -44, 18);
  bodyPath.bezierCurveTo(-46, -24, -38, -56, 0, -56);

  const bGrad = ctx.createLinearGradient(-44, -54, 44, 58);
  bGrad.addColorStop(0, '#494f5e');
  bGrad.addColorStop(0.28, '#2b2f38');
  bGrad.addColorStop(0.75, '#191b22');
  bGrad.addColorStop(1, '#363b47');
  ctx.fillStyle = bGrad;
  ctx.fill(bodyPath);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.2;
  ctx.stroke(bodyPath);

  // Center brushed aluminum optical ridge
  const ridge = ctx.createLinearGradient(-16, -42, 16, 44);
  ridge.addColorStop(0, '#5a6070');
  ridge.addColorStop(0.5, '#313641');
  ridge.addColorStop(1, '#20232b');
  ctx.fillStyle = ridge;
  ctx.beginPath();
  ctx.roundRect(-22, -36, 44, 72, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Status LED window
  const ledY = 12;
  const ledGlow = ctx.createRadialGradient(0, ledY, 1, 0, ledY, 18);
  ledGlow.addColorStop(0, ledColor);
  ledGlow.addColorStop(0.4, ledColor + '88');
  ledGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = ledGlow;
  ctx.beginPath();
  ctx.arc(0, ledY, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = ledColor;
  ctx.beginPath();
  ctx.roundRect(-8, ledY - 2.5, 16, 5, 2.5);
  ctx.fill();

  // Minimal sensor crosshair etch mark
  ctx.fillStyle = 'rgba(235, 240, 250, 0.45)';
  ctx.font = '600 8px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('i1 · PRO', 0, -14);

  ctx.restore();
}

function drawRoundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(proxy.p);
}

function render(p) {
  p = clamp(p, 0, 1);

  // State curves:
  // 0.0 -> drifted plate, colorimeter parked top-left/top-right
  // 0.5 -> patch march active, colorimeter sucked dead-center onto bright magenta patch
  // 1.0 -> profile locked, true rich D65 plate, colorimeter parked with green LED
  const marchAmt = Math.pow(clamp(1 - Math.abs(p - 0.5) / 0.34, 0, 1), 1.3);
  const patchOverlayAlpha = smoothstep(0.16, 0.32, p) * (1 - smoothstep(0.7, 0.85, p));
  const calSnap = smoothstep(0.72, 0.9, p);
  const activeStep = p < 0.25 ? 0 : p < 0.78 ? 1 : 2;

  // Pick active patch index during calibration sweep
  const sweepProg = clamp((p - 0.16) / 0.66, 0, 0.999);
  const patchNum = activeStep === 0 ? 0 : activeStep === 2 ? PATCH_COUNT : Math.max(1, Math.round(sweepProg * PATCH_COUNT));
  // Lock index 4 (vivid Magenta #f02aa8) cleanly around p=0.5 so mid preview pops!
  const patchIdx = Math.abs(p - 0.5) < 0.12 ? 4 : Math.floor(sweepProg * PATCHES.length);
  const activePatch = PATCHES[clamp(patchIdx, 0, PATCHES.length - 1)];

  // Telemetry readouts
  const de = lerp(11.4, 0.36, smoothstep(0.15, 0.94, p));
  const kelvin = Math.round(lerp(5140, TARGET_KELVIN, smoothstep(0.18, 0.94, p)));
  const gamma = lerp(1.78, 2.2, smoothstep(0.18, 0.94, p));
  const lut = Math.round(smoothstep(0.12, 0.92, p) * 100);

  let rGain = lerp(78, 100, calSnap);
  let gGain = lerp(114, 100, calSnap);
  let bGain = lerp(109, 100, calSnap);
  if (patchOverlayAlpha > 0.3) {
    rGain = Math.round((activePatch.rgb[0] / 255) * 105 + 10);
    gGain = Math.round((activePatch.rgb[1] / 255) * 105 + 10);
    bGain = Math.round((activePatch.rgb[2] / 255) * 105 + 10);
  }

  deVal.textContent = de.toFixed(de < 1 ? 2 : 1);
  kVal.textContent = `${kelvin}K`;
  gVal.textContent = gamma.toFixed(2);
  patchReadout.textContent = `${String(patchNum).padStart(2, '0')} / ${PATCH_COUNT}`;

  barR.style.width = `${clamp(rGain, 8, 120) / 1.2}%`;
  barG.style.width = `${clamp(gGain, 8, 120) / 1.2}%`;
  barB.style.width = `${clamp(bGain, 8, 120) / 1.2}%`;
  valR.textContent = `${Math.round(rGain)}%`;
  valG.textContent = `${Math.round(gGain)}%`;
  valB.textContent = `${Math.round(bGain)}%`;

  lutFill.style.width = `${lut}%`;
  lutPct.textContent = `${lut}%`;

  stepEls.forEach((el, i) => el.classList.toggle('active', i === activeStep));
  if (activeStep === 0) {
    statusText.textContent = 'Drifted Output';
    statusDot.style.background = '#f0a846';
    statusBadge.style.color = '#f0a846';
    lutLabel.textContent = '3D LUT Idle';
  } else if (activeStep === 1) {
    statusText.textContent = `Sampling ${activePatch.name}`;
    statusDot.style.background = activePatch.hex;
    statusBadge.style.color = '#eef1f6';
    lutLabel.textContent = 'Computing ICC Profile';
  } else {
    statusText.textContent = 'D65 Locked';
    statusDot.style.background = '#3cd07d';
    statusBadge.style.color = '#3cd07d';
    lutLabel.textContent = 'Rec.709 · Profile Active';
  }

  drawCieDiagram(p, activePatch);

  // Clear stage background
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0f1115';
  ctx.fillRect(0, 0, W, H);

  // Compute monitor rectangle (left-center, clear of right rail)
  const rightSafe = W > 860 ? 390 : 28;
  const availW = W - rightSafe - 48;
  const availH = H - 108;
  const monW = Math.min(availW, Math.max(460, availH * 1.44));
  const monH = Math.min(availH, monW * 0.68);
  const monX = 42 + (availW - monW) * 0.5;
  const monY = (H - monH) * 0.5 - 12;

  const bezel = 16;
  const scrX = monX + bezel;
  const scrY = monY + bezel;
  const scrW = monW - bezel * 2;
  const scrH = monH - bezel * 2;

  // Ambient wall glow behind reference display
  const wallCol = patchOverlayAlpha > 0.25 ? activePatch.rgb : calSnap > 0.5 ? [245, 166, 128] : [92, 164, 152];
  const wallGrad = ctx.createRadialGradient(
    monX + monW * 0.5,
    monY + monH * 0.5,
    monW * 0.2,
    monX + monW * 0.5,
    monY + monH * 0.5,
    monW * 0.78
  );
  wallGrad.addColorStop(0, `rgba(${wallCol[0]}, ${wallCol[1]}, ${wallCol[2]}, ${0.18 + patchOverlayAlpha * 0.14})`);
  wallGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H);

  // Monitor aluminum stand neck & base
  const standW = monW * 0.14;
  ctx.fillStyle = '#1d2027';
  ctx.fillRect(monX + monW * 0.5 - standW * 0.5, monY + monH - 2, standW, 38);
  ctx.fillStyle = '#2a2e37';
  drawRoundedRect(monX + monW * 0.5 - monW * 0.24, monY + monH + 30, monW * 0.48, 12, 5);
  ctx.fill();

  // Monitor outer matte bezel chassis
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#17191f';
  drawRoundedRect(monX, monY, monW, monH, 10);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.2;
  drawRoundedRect(monX + 0.5, monY + 0.5, monW - 1, monH - 1, 10);
  ctx.stroke();

  // Screen interior clip
  ctx.save();
  drawRoundedRect(scrX, scrY, scrW, scrH, 4);
  ctx.clip();

  // Bottom Macbeth-style reference swatch rail height
  const stripH = 54;
  const imgH = scrH - stripH;

  // Draw photograph plate: blend from drifted cyan-green to true rich D65
  if (driftedPlate && truePlate) {
    ctx.drawImage(driftedPlate, scrX, scrY, scrW, imgH);
    if (calSnap > 0.01) {
      ctx.save();
      ctx.globalAlpha = calSnap;
      ctx.drawImage(truePlate, scrX, scrY, scrW, imgH);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#252932';
    ctx.fillRect(scrX, scrY, scrW, imgH);
  }

  // Bottom color-checker verification swatch bar inside display
  ctx.fillStyle = '#0c0d11';
  ctx.fillRect(scrX, scrY + imgH, scrW, stripH);
  const swPad = 10;
  const swGap = 6;
  const swW = (scrW - swPad * 2 - swGap * (PATCHES.length - 1)) / PATCHES.length;
  PATCHES.forEach((sw, idx) => {
    const sx = scrX + swPad + idx * (swW + swGap);
    const sy = scrY + imgH + 10;
    // Swatch drifts slightly muddy green-cyan before calibration snaps true
    const dr = lerp(lerp(sw.rgb[0], 112, 0.36), sw.rgb[0], calSnap);
    const dg = lerp(lerp(sw.rgb[1], 148, 0.28), sw.rgb[1], calSnap);
    const db = lerp(lerp(sw.rgb[2], 142, 0.28), sw.rgb[2], calSnap);
    ctx.fillStyle = `rgb(${Math.round(dr)}, ${Math.round(dg)}, ${Math.round(db)})`;
    drawRoundedRect(sx, sy, swW, stripH - 20, 3);
    ctx.fill();

    if (patchOverlayAlpha > 0.25 && idx === patchIdx) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      drawRoundedRect(sx - 2, sy - 2, swW + 4, stripH - 16, 4);
      ctx.stroke();
    }
  });

  // Staged calibration patch march overlay (mid-scroll centerpiece!)
  if (patchOverlayAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = patchOverlayAlpha;

    // Dim surround plate behind calibration patch matrix
    ctx.fillStyle = 'rgba(8, 10, 14, 0.72)';
    ctx.fillRect(scrX, scrY, scrW, imgH);

    // Big central active primary patch window behind the suction colorimeter
    const pBoxW = Math.min(scrW * 0.48, 360);
    const pBoxH = Math.min(imgH * 0.68, 250);
    const pBoxX = scrX + (scrW - pBoxW) * 0.5;
    const pBoxY = scrY + (imgH - pBoxH) * 0.5;

    // Side marching filmstrip of neighboring patches
    const sideW = 86;
    const sideH = 62;
    const prevP = PATCHES[(patchIdx - 1 + PATCHES.length) % PATCHES.length];
    const prev2P = PATCHES[(patchIdx - 2 + PATCHES.length) % PATCHES.length];
    const nextP = PATCHES[(patchIdx + 1) % PATCHES.length];
    const next2P = PATCHES[(patchIdx + 2) % PATCHES.length];

    const drawSidePatch = (x, y, pt, a) => {
      ctx.save();
      ctx.globalAlpha = patchOverlayAlpha * a;
      ctx.fillStyle = pt.hex;
      drawRoundedRect(x, y, sideW, sideH, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    };
    const midY = pBoxY + (pBoxH - sideH) * 0.5;
    drawSidePatch(pBoxX - sideW - 18, midY, prevP, 0.85);
    drawSidePatch(pBoxX - sideW * 2 - 32, midY, prev2P, 0.45);
    drawSidePatch(pBoxX + pBoxW + 18, midY, nextP, 0.85);
    drawSidePatch(pBoxX + pBoxW + sideW + 32, midY, next2P, 0.45);

    // Active blazing primary flash box
    ctx.fillStyle = activePatch.hex;
    drawRoundedRect(pBoxX, pBoxY, pBoxW, pBoxH, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Crisp calibration target reticle around puck center
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(pBoxX + pBoxW * 0.5, pBoxY + pBoxH * 0.5, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Patch label inside corner of active patch window
    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    drawRoundedRect(pBoxX + 12, pBoxY + 12, 118, 22, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 9.5px "Inter Var", sans-serif';
    ctx.fillText(`FLASH · ${activePatch.name}`, pBoxX + 20, pBoxY + 26.5);

    ctx.restore();
  }

  // Top-left display state label chip drawn AFTER overlay so it stays razor-crisp in all 3 frames
  ctx.save();
  const chipTxt =
    activeStep === 0
      ? 'RAW · DRIFTED (ΔE 11.4)'
      : activeStep === 1
        ? `CALIBRATING · ${activePatch.name}`
        : 'PROFILE ACTIVE · D65 (ΔE 0.36)';
  ctx.font = '600 10px "Inter Var", sans-serif';
  const cw = ctx.measureText(chipTxt).width + 24;
  ctx.fillStyle = 'rgba(12, 14, 18, 0.88)';
  drawRoundedRect(scrX + 14, scrY + 14, cw, 24, 3);
  ctx.fill();
  ctx.strokeStyle = activeStep === 2 ? 'rgba(60, 208, 125, 0.65)' : 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = activeStep === 2 ? '#6ee8a2' : '#f4f6fa';
  ctx.fillText(chipTxt, scrX + 26, scrY + 29.5);
  ctx.restore();

  // Subtle glass screen reflection diagonal band
  const glare = ctx.createLinearGradient(scrX, scrY, scrX + scrW * 0.55, scrY + scrH * 0.7);
  glare.addColorStop(0, 'rgba(255, 255, 255, 0.065)');
  glare.addColorStop(0.38, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glare;
  ctx.fillRect(scrX, scrY, scrW, scrH);

  ctx.restore(); // End screen clip

  // Bottom bezel power indicator LED
  ctx.fillStyle = activeStep === 2 ? '#3cd07d' : activeStep === 1 ? '#6aa4ff' : '#f0a846';
  ctx.beginPath();
  ctx.arc(monX + monW - 24, monY + monH - 8, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Compute colorimeter puck position & state:
  // Parked upper-right bezel corner at p=0 & p=1, sucked dead-center at p=0.5
  const centerDock = Math.pow(clamp(1 - Math.abs(p - 0.5) / 0.34, 0, 1), 1.3);
  const easedDock = smoothstep(0, 1, centerDock);
  const parkX = monX + monW - 44;
  const parkY = monY + 42;
  const targetX = scrX + scrW * 0.5;
  const targetY = scrY + imgH * 0.5;

  const puckX = lerp(parkX, targetX, easedDock);
  const puckY = lerp(parkY, targetY, easedDock);
  const puckScale = lerp(0.72, 1.06, easedDock);
  const ledColor =
    activeStep === 2 ? '#3cd07d' : activeStep === 1 ? activePatch.hex : '#f0a846';

  drawColorimeter(puckX, puckY, puckScale, ledColor, activePatch.rgb, marchAmt);
}

const proxy = { p: 0 };

plateImg = new Image();
plateImg.onload = () => {
  buildGradedPlates(plateImg);
  render(proxy.p);
};
plateImg.src = '/assets/depth-color.jpg';

resize();
window.addEventListener('resize', resize);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub,
    },
    onUpdate: () => render(proxy.p),
  });
} else {
  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      proxy.p = self.progress;
      render(proxy.p);
    },
  });
  render(0);
}
