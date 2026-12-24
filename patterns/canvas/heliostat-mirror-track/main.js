import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const elTime = document.getElementById('val-time');
const elSun = document.getElementById('val-sun');
const elMirror = document.getElementById('val-mirror');
const elHint = document.getElementById('hint');

// Logical design coordinates (1280 x 720)
const W = 1280;
const H = 720;

// Optical geometry: Mirror pivot M and fixed target patch T
const MIRROR = { x: 676, y: 416 };
const TARGET = { x: 992, y: 586 };
const HORIZON_Y = 548;
const FLOOR_Y = 594;
const SUN_RADIUS_ORBIT = 308;

// Precomputed target direction unit vector from MIRROR -> TARGET
const tvx = TARGET.x - MIRROR.x;
const tvy = TARGET.y - MIRROR.y;
const tLen = Math.hypot(tvx, tvy);
const tx = tvx / tLen;
const ty = tvy / tLen;

// Solar sweep from 07:00 (low right, -22 deg) to 12:00 (high zenith-left, -104 deg)
const SUN_DEG_START = -22;
const SUN_DEG_END = -104;

// Pre-seeded floating dust motes inside the fixed reflected beam
const MOTES = Array.from({ length: 44 }, (_, i) => {
  const s = Math.sin(i * 12.9898) * 43758.5453;
  const r1 = s - Math.floor(s);
  const s2 = Math.sin(i * 78.233 + 1.3) * 43758.5453;
  const r2 = s2 - Math.floor(s2);
  const s3 = Math.sin(i * 39.425 + 4.7) * 43758.5453;
  const r3 = s3 - Math.floor(s3);
  return {
    u: 0.06 + r1 * 0.88,
    v: (r2 - 0.5) * 26,
    size: 1.1 + r3 * 2.1,
    phase: r3 * Math.PI * 2,
    alpha: 0.28 + r1 * 0.55,
  };
});

// Pre-seeded faint morning stars
const STARS = Array.from({ length: 46 }, (_, i) => {
  const s = Math.sin(i * 91.137 + 0.5) * 43758.5453;
  const r1 = s - Math.floor(s);
  const s2 = Math.sin(i * 47.619 + 2.1) * 43758.5453;
  const r2 = s2 - Math.floor(s2);
  const s3 = Math.sin(i * 19.31 + 3.4) * 43758.5453;
  const r3 = s3 - Math.floor(s3);
  return {
    x: 42 + r1 * (W - 84),
    y: 26 + r2 * 310,
    r: 0.7 + r3 * 1.4,
    a: 0.3 + r1 * 0.6,
  };
});

// Offscreen textures: baked once
const stonePatternCanvas = document.createElement('canvas');
stonePatternCanvas.width = 160;
stonePatternCanvas.height = 160;

const sunGlowCanvas = document.createElement('canvas');
sunGlowCanvas.width = 256;
sunGlowCanvas.height = 256;

const patchGlowCanvas = document.createElement('canvas');
patchGlowCanvas.width = 256;
patchGlowCanvas.height = 160;

function bakeAssets() {
  // Subtle travertine limestone grain texture
  const sctx = stonePatternCanvas.getContext('2d');
  sctx.clearRect(0, 0, 160, 160);
  for (let i = 0; i < 650; i++) {
    const a = Math.sin(i * 17.3) * 43758.5453;
    const x = (a - Math.floor(a)) * 160;
    const b = Math.sin(i * 53.7) * 43758.5453;
    const y = (b - Math.floor(b)) * 160;
    const c = Math.sin(i * 29.1) * 43758.5453;
    const r = c - Math.floor(c);
    sctx.fillStyle = r > 0.5 ? 'rgba(255,248,232,0.055)' : 'rgba(42,32,20,0.055)';
    sctx.fillRect(x, y, 2 + r * 6, 1 + r * 1.4);
  }

  // Warm sun corona sprite (blitted via drawImage)
  const gctx = sunGlowCanvas.getContext('2d');
  const sg = gctx.createRadialGradient(128, 128, 14, 128, 128, 126);
  sg.addColorStop(0, 'rgba(255, 250, 224, 1)');
  sg.addColorStop(0.22, 'rgba(255, 222, 145, 0.85)');
  sg.addColorStop(0.48, 'rgba(248, 178, 92, 0.34)');
  sg.addColorStop(0.76, 'rgba(235, 138, 68, 0.10)');
  sg.addColorStop(1, 'rgba(235, 138, 68, 0)');
  gctx.fillStyle = sg;
  gctx.fillRect(0, 0, 256, 256);

  // Target sunlit floor glow sprite
  const pctx = patchGlowCanvas.getContext('2d');
  const pg = pctx.createRadialGradient(128, 80, 6, 128, 80, 120);
  pg.addColorStop(0, 'rgba(255, 248, 212, 0.96)');
  pg.addColorStop(0.32, 'rgba(255, 214, 124, 0.58)');
  pg.addColorStop(0.68, 'rgba(242, 172, 72, 0.18)');
  pg.addColorStop(1, 'rgba(242, 172, 72, 0)');
  pctx.fillStyle = pg;
  pctx.fillRect(0, 0, 256, 160);
}

bakeAssets();

let stonePattern = null;
let dpr = 1;
let cw = W;
let ch = H;
let currentT = 0;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function mixRGB(c1, c2, t) {
  const k = clamp(t, 0, 1);
  return `rgb(${Math.round(lerp(c1[0], c2[0], k))}, ${Math.round(
    lerp(c1[1], c2[1], k)
  )}, ${Math.round(lerp(c1[2], c2[2], k))})`;
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cw = window.innerWidth;
  ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  stonePattern = ctx.createPattern(stonePatternCanvas, 'repeat');
  render(currentT);
}

function drawGear(cx, cy, outerR, teeth, toothDepth, rot, fill, stroke) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.48;
    const a3 = a0 + step * 0.7;
    const innerR = outerR - toothDepth;
    if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = stroke;
  ctx.stroke();

  // Inner spokes cutout ring
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.56, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.stroke();

  for (let i = 0; i < 4; i++) {
    const sa = i * (Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(Math.cos(sa) * outerR * 0.2, Math.sin(sa) * outerR * 0.2);
    ctx.lineTo(Math.cos(sa) * outerR * 0.56, Math.sin(sa) * outerR * 0.56);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.17, 0, Math.PI * 2);
  ctx.fillStyle = '#3a2d1b';
  ctx.fill();
  ctx.strokeStyle = '#e7c27c';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawSky(t) {
  // Dramatic transition: Dawn twilight -> Crisp morning cerulean -> Luminous solar noon
  const zenith0 = [20, 31, 62];
  const zenith1 = [24, 60, 108];
  const zenith2 = [25, 76, 134];

  const mid0 = [52, 74, 118];
  const mid1 = [66, 122, 174];
  const mid2 = [68, 146, 206];

  const hor0 = [234, 166, 114];
  const hor1 = [194, 218, 232];
  const hor2 = [226, 239, 248];

  const u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
  const topCol = t < 0.5 ? mixRGB(zenith0, zenith1, u) : mixRGB(zenith1, zenith2, u);
  const midCol = t < 0.5 ? mixRGB(mid0, mid1, u) : mixRGB(mid1, mid2, u);
  const botCol = t < 0.5 ? mixRGB(hor0, hor1, u) : mixRGB(hor1, hor2, u);

  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  grad.addColorStop(0, topCol);
  grad.addColorStop(0.56, midCol);
  grad.addColorStop(1, botCol);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, HORIZON_Y + 2);

  // Subtle upper-left readability vignette spanning full sky to eliminate any clip seam
  const vig = ctx.createRadialGradient(140, 90, 20, 220, 130, 520);
  vig.addColorStop(0, `rgba(12, 22, 44, ${lerp(0.28, 0.36, t)})`);
  vig.addColorStop(1, 'rgba(12, 22, 44, 0)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, HORIZON_Y);

  // Faint fading morning stars at t = 0..0.45
  const starVis = clamp(1 - t * 2.4, 0, 1);
  if (starVis > 0.01) {
    ctx.fillStyle = '#fff5dc';
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      ctx.globalAlpha = s.a * starVis;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sweeping layered architectural clouds drifting right-to-left with the morning wind
  const cloudAlpha = lerp(0.26, 0.42, t);
  ctx.save();
  ctx.globalAlpha = cloudAlpha;
  const shift = -t * 150;
  const cloudCol = t < 0.5 ? mixRGB([246, 202, 168], [242, 246, 250], u) : '#f6f9fc';
  ctx.fillStyle = cloudCol;

  const drawCloudBand = (cx, cy, w, h) => {
    const x0 = cx + shift;
    ctx.beginPath();
    ctx.moveTo(x0 - w * 0.5, cy + h * 0.35);
    ctx.lineTo(x0 + w * 0.5, cy + h * 0.35);
    ctx.quadraticCurveTo(x0 + w * 0.52, cy - h * 0.32, x0 + w * 0.24, cy - h * 0.36);
    ctx.quadraticCurveTo(x0 + w * 0.12, cy - h * 0.96, x0 - w * 0.08, cy - h * 0.72);
    ctx.quadraticCurveTo(x0 - w * 0.26, cy - h * 0.98, x0 - w * 0.36, cy - h * 0.32);
    ctx.quadraticCurveTo(x0 - w * 0.54, cy - h * 0.28, x0 - w * 0.5, cy + h * 0.35);
    ctx.closePath();
    ctx.fill();
  };

  drawCloudBand(1120, 214, 210, 34);
  drawCloudBand(915, 290, 178, 28);
  drawCloudBand(590, 232, 150, 24);
  drawCloudBand(1265, 368, 224, 36);
  ctx.restore();
}

function drawHorizonAndCourtyard(t, sunX, sunY) {
  // Distant hazy mountain ridges (cool dawn -> bright warm slate-blue noon)
  const ridgeFar = mixRGB([84, 78, 102], [116, 152, 184], t);
  const ridgeNear = mixRGB([116, 98, 96], [148, 168, 184], t);

  ctx.beginPath();
  ctx.moveTo(0, HORIZON_Y);
  ctx.lineTo(0, 492);
  ctx.quadraticCurveTo(180, 456, 360, 490);
  ctx.quadraticCurveTo(560, 444, 740, 478);
  ctx.quadraticCurveTo(960, 434, 1150, 474);
  ctx.lineTo(W, 464);
  ctx.lineTo(W, HORIZON_Y);
  ctx.closePath();
  ctx.fillStyle = ridgeFar;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, HORIZON_Y);
  ctx.lineTo(0, 514);
  ctx.quadraticCurveTo(160, 496, 340, 518);
  ctx.quadraticCurveTo(540, 488, 790, 514);
  ctx.quadraticCurveTo(1030, 486, W, 512);
  ctx.lineTo(W, HORIZON_Y);
  ctx.closePath();
  ctx.fillStyle = ridgeNear;
  ctx.fill();

  // Architectural limestone observatory terrace & back parapet wall
  const wallTop = mixRGB([188, 162, 138], [228, 218, 201], t);
  const wallBot = mixRGB([132, 110, 92], [186, 174, 156], t);
  const wg = ctx.createLinearGradient(0, HORIZON_Y - 12, 0, FLOOR_Y);
  wg.addColorStop(0, wallTop);
  wg.addColorStop(1, wallBot);
  ctx.fillStyle = wg;
  ctx.fillRect(0, HORIZON_Y - 12, W, FLOOR_Y - (HORIZON_Y - 12));

  // Stone parapet coping line
  ctx.fillStyle = mixRGB([224, 198, 168], [248, 242, 232], t);
  ctx.fillRect(0, HORIZON_Y - 14, W, 7);
  ctx.fillStyle = 'rgba(42, 30, 18, 0.22)';
  ctx.fillRect(0, HORIZON_Y - 7, W, 2);

  // Subtle recessed architectural arches on far left & right parapet
  ctx.strokeStyle = 'rgba(54, 42, 30, 0.14)';
  ctx.lineWidth = 1.2;
  for (let x = 90; x < W; x += 140) {
    ctx.beginPath();
    ctx.moveTo(x, HORIZON_Y - 5);
    ctx.lineTo(x, FLOOR_Y);
    ctx.stroke();
  }

  // Courtyard travertine floor
  const flTop = mixRGB([194, 170, 146], [234, 224, 206], t);
  const flBot = mixRGB([148, 128, 108], [202, 190, 170], t);
  const fg = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
  fg.addColorStop(0, flTop);
  fg.addColorStop(1, flBot);
  ctx.fillStyle = fg;
  ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);

  // Apply subtle stone grain overlay
  if (stonePattern) {
    ctx.save();
    ctx.fillStyle = stonePattern;
    ctx.fillRect(0, HORIZON_Y - 12, W, H - (HORIZON_Y - 12));
    ctx.restore();
  }

  // Perspective courtyard tile joints converging softly toward center horizon
  ctx.save();
  ctx.strokeStyle = 'rgba(62, 48, 34, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y);
  ctx.lineTo(W, FLOOR_Y);
  ctx.stroke();

  const vpX = W * 0.52;
  const vpY = 390;
  for (let i = -8; i <= 10; i++) {
    const bx = i * 112 + 20;
    const tx0 = vpX + ((bx - vpX) * (FLOOR_Y - vpY)) / (H - vpY);
    ctx.beginPath();
    ctx.moveTo(tx0, FLOOR_Y);
    ctx.lineTo(bx, H);
    ctx.stroke();
  }
  const rows = [620, 654, 694];
  for (const ry of rows) {
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(W, ry);
    ctx.stroke();
  }
  ctx.restore();

  // Dynamic ground cast shadow from the heliostat pedestal (always opposite the sun!)
  const sunDx = sunX - MIRROR.x;
  const sunRatio = clamp(sunDx / 300, -0.45, 1.05);
  const shadowLen = 38 + sunRatio * 185;
  ctx.save();
  ctx.fillStyle = `rgba(34, 28, 36, ${lerp(0.32, 0.24, t)})`;
  ctx.beginPath();
  ctx.ellipse(MIRROR.x - shadowLen * 0.48, FLOOR_Y + 9, Math.abs(shadowLen) * 0.65 + 48, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSolarArcAndDial(t, sunRad) {
  ctx.save();

  // Subtle brass celestial arc showing the full day sweep (-108 deg to -12 deg)
  const startA = (-112 * Math.PI) / 180;
  const endA = (-12 * Math.PI) / 180;

  // Background dashed full track
  ctx.beginPath();
  ctx.arc(MIRROR.x, MIRROR.y, SUN_RADIUS_ORBIT, startA, endA);
  ctx.setLineDash([4, 7]);
  ctx.strokeStyle = `rgba(255, 240, 210, ${lerp(0.36, 0.44, t)})`;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.setLineDash([]);

  // Solid traced arc from sunrise edge to current sun position
  ctx.beginPath();
  ctx.arc(MIRROR.x, MIRROR.y, SUN_RADIUS_ORBIT, sunRad, (-22 * Math.PI) / 180);
  ctx.strokeStyle = 'rgba(255, 216, 132, 0.78)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Hour tick marks and crisp Roman numerals along the celestial arc
  const ticks = [
    { deg: -22, label: 'VII' },
    { deg: -38.4, label: 'VIII' },
    { deg: -54.8, label: 'IX' },
    { deg: -71.2, label: 'X' },
    { deg: -87.6, label: 'XI' },
    { deg: -104, label: 'XII' },
  ];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 11px "Inter Var", system-ui, sans-serif';

  for (const tk of ticks) {
    const r = (tk.deg * Math.PI) / 180;
    const x1 = MIRROR.x + Math.cos(r) * (SUN_RADIUS_ORBIT - 7);
    const y1 = MIRROR.y + Math.sin(r) * (SUN_RADIUS_ORBIT - 7);
    const x2 = MIRROR.x + Math.cos(r) * (SUN_RADIUS_ORBIT + 7);
    const y2 = MIRROR.y + Math.sin(r) * (SUN_RADIUS_ORBIT + 7);
    const lx = MIRROR.x + Math.cos(r) * (SUN_RADIUS_ORBIT + 24);
    const ly = MIRROR.y + Math.sin(r) * (SUN_RADIUS_ORBIT + 24);

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = 'rgba(255, 240, 206, 0.68)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 248, 228, 0.85)';
    ctx.fillText(tk.label, lx, ly);
  }

  // Subtle compass elevation line down to mirror pivot
  ctx.beginPath();
  ctx.moveTo(MIRROR.x, MIRROR.y);
  ctx.lineTo(MIRROR.x, MIRROR.y - SUN_RADIUS_ORBIT - 10);
  ctx.setLineDash([2, 6]);
  ctx.strokeStyle = 'rgba(255, 242, 214, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

function drawTargetPlinth(t) {
  const px = TARGET.x;
  const py = TARGET.y;

  // Low carved limestone target altar / receiver patch sitting right on the floor
  ctx.save();

  // Floor contact shadow
  ctx.fillStyle = 'rgba(34, 24, 16, 0.26)';
  ctx.beginPath();
  ctx.ellipse(px + 2, py + 24, 92, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Plinth stone base block
  const bx = px - 74;
  const by = py - 2;
  const bw = 148;
  const bh = 24;

  ctx.fillStyle = '#c8baa2';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#a4957e';
  ctx.fillRect(bx, by + bh - 8, bw, 8);
  ctx.strokeStyle = 'rgba(46, 36, 26, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(bx, by, bw, bh);

  // Brass inlay ring around fixed patch
  ctx.beginPath();
  ctx.ellipse(px, by + 1, 56, 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#5a4326';
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#d8ae62';
  ctx.stroke();

  // Illuminated fixed patch glow (always brightly lit!)
  const intensity = lerp(0.84, 1.0, t);
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = intensity;
  ctx.drawImage(patchGlowCanvas, px - 128, by - 78, 256, 160);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Crisp glowing inner ceramic disc
  ctx.beginPath();
  ctx.ellipse(px, by + 1, 46, 9.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#fff5cf';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#f8cc6c';
  ctx.stroke();

  // Crisp brass label plaque beside the target plinth
  ctx.fillStyle = '#2d241c';
  ctx.fillRect(px - 62, py + 34, 124, 22);
  ctx.strokeStyle = 'rgba(218, 178, 108, 0.65)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px - 62, py + 34, 124, 22);

  ctx.fillStyle = '#f8e3b8';
  ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FIXED TARGET PATCH', px, py + 45.5);

  ctx.restore();
}

function drawSunAndBeams(t, sunX, sunY, normalAngle) {
  // 1. Incoming sunbeam (wide volumetric wedge from sun -> mirror face)
  const dx = MIRROR.x - sunX;
  const dy = MIRROR.y - sunY;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;

  const beamWStart = 18;
  const beamWEnd = 36;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const inGrad = ctx.createLinearGradient(sunX, sunY, MIRROR.x, MIRROR.y);
  inGrad.addColorStop(0, `rgba(255, 228, 152, ${lerp(0.28, 0.38, t)})`);
  inGrad.addColorStop(1, `rgba(255, 240, 184, ${lerp(0.46, 0.56, t)})`);

  ctx.beginPath();
  ctx.moveTo(sunX + nx * beamWStart, sunY + ny * beamWStart);
  ctx.lineTo(MIRROR.x + nx * beamWEnd, MIRROR.y + ny * beamWEnd);
  ctx.lineTo(MIRROR.x - nx * beamWEnd, MIRROR.y - ny * beamWEnd);
  ctx.lineTo(sunX - nx * beamWStart, sunY - ny * beamWStart);
  ctx.closePath();
  ctx.fillStyle = inGrad;
  ctx.fill();

  // Sharp luminous core ray
  ctx.beginPath();
  ctx.moveTo(sunX, sunY);
  ctx.lineTo(MIRROR.x, MIRROR.y);
  ctx.strokeStyle = 'rgba(255, 249, 224, 0.62)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // 2. Reflected fixed beam (Mirror -> Target Patch — ALWAYS ROCK STEADY!)
  const rnx = -ty;
  const rny = tx;
  const refGrad = ctx.createLinearGradient(MIRROR.x, MIRROR.y, TARGET.x, TARGET.y);
  refGrad.addColorStop(0, `rgba(255, 248, 206, ${lerp(0.68, 0.84, t)})`);
  refGrad.addColorStop(0.55, `rgba(255, 228, 146, ${lerp(0.52, 0.68, t)})`);
  refGrad.addColorStop(1, `rgba(255, 214, 118, ${lerp(0.64, 0.78, t)})`);

  ctx.beginPath();
  ctx.moveTo(MIRROR.x + rnx * 24, MIRROR.y + rny * 24);
  ctx.lineTo(TARGET.x + rnx * 38, TARGET.y + rny * 38);
  ctx.lineTo(TARGET.x - rnx * 38, TARGET.y - rny * 38);
  ctx.lineTo(MIRROR.x - rnx * 24, MIRROR.y - rny * 24);
  ctx.closePath();
  ctx.fillStyle = refGrad;
  ctx.fill();

  // Concentrated centerline beam
  ctx.beginPath();
  ctx.moveTo(MIRROR.x, MIRROR.y);
  ctx.lineTo(TARGET.x, TARGET.y);
  ctx.strokeStyle = 'rgba(255, 252, 236, 0.92)';
  ctx.lineWidth = 4.4;
  ctx.stroke();

  ctx.restore();

  // Subtle floating golden dust motes inside the steady reflected beam
  ctx.save();
  ctx.fillStyle = '#fff3c4';
  for (let i = 0; i < MOTES.length; i++) {
    const m = MOTES[i];
    const drift = ((m.u + t * 0.35) % 0.92) + 0.04;
    const mx = MIRROR.x + tx * (tLen * drift) + rnx * (m.v + Math.sin(t * 9 + m.phase) * 5);
    const my = MIRROR.y + ty * (tLen * drift) + rny * (m.v + Math.sin(t * 9 + m.phase) * 5);
    ctx.globalAlpha = m.alpha * 0.75;
    ctx.beginPath();
    ctx.arc(mx, my, m.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Draw crisp normal bisector hairline indicator (classic optical diagram touch)
  ctx.save();
  const nLen = 84;
  const bx = MIRROR.x + Math.cos(normalAngle) * nLen;
  const by = MIRROR.y + Math.sin(normalAngle) * nLen;
  ctx.beginPath();
  ctx.moveTo(MIRROR.x, MIRROR.y);
  ctx.lineTo(bx, by);
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(255, 232, 168, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.setLineDash([]);

  // Small diamond tip + "n" label
  ctx.fillStyle = '#f8cf7a';
  ctx.beginPath();
  ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff4d4';
  ctx.shadowColor = 'rgba(12, 22, 42, 0.72)';
  ctx.shadowBlur = 4;
  ctx.font = '600 12px "Lora Var", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('n', bx + Math.cos(normalAngle) * 14, by + Math.sin(normalAngle) * 14 + 3);
  ctx.shadowBlur = 0;
  ctx.restore();

  // Draw blazing sun disc & pre-baked corona
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(sunGlowCanvas, sunX - 116, sunY - 116, 232, 232);
  ctx.globalCompositeOperation = 'source-over';

  const coreGrad = ctx.createRadialGradient(sunX - 4, sunY - 4, 2, sunX, sunY, 26);
  coreGrad.addColorStop(0, '#ffffff');
  coreGrad.addColorStop(0.55, '#fff3bf');
  coreGrad.addColorStop(1, t < 0.35 ? '#f9b35a' : '#ffd878');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPedestalAndClockwork(normalAngle) {
  const px = MIRROR.x;
  const baseY = FLOOR_Y + 6;
  const colTopY = MIRROR.y + 62;

  ctx.save();

  // Heavy masonry stepped base
  ctx.fillStyle = '#4e4842';
  ctx.fillRect(px - 76, baseY - 22, 152, 22);
  ctx.fillStyle = '#6c6359';
  ctx.fillRect(px - 62, baseY - 38, 124, 16);
  ctx.strokeStyle = '#2b2620';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(px - 76, baseY - 22, 152, 22);
  ctx.strokeRect(px - 62, baseY - 38, 124, 16);

  // Brass clockwork housing drum (cutaway showing rotating gears!)
  const drumW = 92;
  const drumH = 92;
  const drumX = px - drumW / 2;
  const drumY = colTopY;

  const casingGrad = ctx.createLinearGradient(drumX, drumY, drumX + drumW, drumY);
  casingGrad.addColorStop(0, '#7c5d32');
  casingGrad.addColorStop(0.28, '#cfa45c');
  casingGrad.addColorStop(0.55, '#9d763c');
  casingGrad.addColorStop(1, '#583f20');
  ctx.fillStyle = casingGrad;
  ctx.fillRect(drumX - 6, drumY, drumW + 12, drumH);
  ctx.strokeStyle = '#332412';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(drumX - 6, drumY, drumW + 12, drumH);

  // Dark recessed cutaway chamber
  ctx.fillStyle = '#1b1714';
  ctx.fillRect(drumX + 6, drumY + 12, drumW - 12, drumH - 22);
  ctx.strokeStyle = '#d6ae68';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(drumX + 6, drumY + 12, drumW - 12, drumH - 22);

  // Clockwork gears rotating directly proportional to mirror angle
  const gRot = normalAngle * 2.4;
  ctx.save();
  ctx.beginPath();
  ctx.rect(drumX + 7, drumY + 13, drumW - 14, drumH - 24);
  ctx.clip();

  drawGear(px - 10, drumY + 40, 22, 14, 3.8, gRot, '#c89b4e', '#4c3416');
  drawGear(px + 20, drumY + 62, 16, 10, 3.2, -gRot * 1.4 + 0.3, '#a97e38', '#3c2810');
  drawGear(px - 18, drumY + 72, 11, 8, 2.6, gRot * 1.75 + 0.1, '#e0bc74', '#4d3616');

  // Vertical brass drive shaft rising straight into gimbal
  ctx.fillStyle = '#dfc07c';
  ctx.fillRect(px - 4, drumY - 58, 8, 96);
  ctx.restore();

  // Gimbal U-fork rising from housing to mirror pivot
  ctx.strokeStyle = '#b48c48';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px - 16, drumY + 2);
  ctx.lineTo(px - 22, MIRROR.y + 8);
  ctx.moveTo(px + 16, drumY + 2);
  ctx.lineTo(px + 22, MIRROR.y + 8);
  ctx.stroke();

  ctx.strokeStyle = '#f2d492';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(px - 16, drumY + 2);
  ctx.lineTo(px - 22, MIRROR.y + 8);
  ctx.moveTo(px + 16, drumY + 2);
  ctx.lineTo(px + 22, MIRROR.y + 8);
  ctx.stroke();

  // Brass bolt caps on gimbal sides
  ctx.fillStyle = '#e8c780';
  ctx.strokeStyle = '#3a2a14';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(px, MIRROR.y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawMirrorAssembly(normalAngle) {
  ctx.save();
  ctx.translate(MIRROR.x, MIRROR.y);
  // Mirror surface is perpendicular to normalAngle: align local Y axis along surface
  ctx.rotate(normalAngle);

  // Rear brass structural backing frame
  ctx.fillStyle = '#5c4322';
  ctx.fillRect(-15, -56, 13, 112);
  ctx.fillStyle = '#c89b52';
  ctx.fillRect(-11, -54, 6, 108);
  ctx.strokeStyle = '#2d1e0c';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(-15, -56, 13, 112);

  // Counterweight arm extending behind mirror
  ctx.fillStyle = '#7c5c30';
  ctx.fillRect(-46, -4, 32, 8);
  ctx.beginPath();
  ctx.arc(-48, 0, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#c4974b';
  ctx.fill();
  ctx.strokeStyle = '#362612';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Silvered glass front mirror plate catching brilliant sky reflection
  const glassGrad = ctx.createLinearGradient(0, -54, 4, 54);
  glassGrad.addColorStop(0, '#eef7ff');
  glassGrad.addColorStop(0.32, '#fff9e6');
  glassGrad.addColorStop(0.55, '#b8d7f0');
  glassGrad.addColorStop(1, '#fff3cf');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(-2, -54, 10, 108);
  ctx.strokeStyle = '#3d2d18';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-2, -54, 10, 108);

  // Top & bottom beveled brass retention clips
  ctx.fillStyle = '#e5c176';
  ctx.fillRect(-17, -60, 29, 8);
  ctx.fillRect(-17, 52, 29, 8);
  ctx.strokeRect(-17, -60, 29, 8);
  ctx.strokeRect(-17, 52, 29, 8);

  // Pivot axle cap
  ctx.beginPath();
  ctx.arc(-7, 0, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#f2d38d';
  ctx.fill();
  ctx.strokeStyle = '#33230e';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();
}

function drawAnnotationProtractor(normalAngle, sunDeg) {
  // Subtle inlaid degree protractor arc behind mirror hub showing mirror tilt angle
  ctx.save();
  ctx.translate(MIRROR.x, MIRROR.y);
  ctx.beginPath();
  ctx.arc(0, 0, 96, (-112 * Math.PI) / 180, (18 * Math.PI) / 180);
  ctx.strokeStyle = 'rgba(255, 240, 206, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Small crisp angle marker showing live normal tilt
  const nx = Math.cos(normalAngle) * 96;
  const ny = Math.sin(normalAngle) * 96;
  ctx.fillStyle = '#f8d078';
  ctx.beginPath();
  ctx.arc(nx, ny, 3.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function updateReadouts(t, sunDeg, normalAngle) {
  // Solar time: 07:00 AM (t=0) -> 12:00 PM (t=1)
  const totalMins = Math.round(7 * 60 + t * 5 * 60);
  const hh = Math.floor(totalMins / 60);
  const mm = totalMins % 60;
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh > 12 ? hh - 12 : hh;
  elTime.textContent = `${String(h12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${ampm}`;

  const alt = sunDeg < -90 ? 180 + sunDeg : Math.abs(sunDeg);
  elSun.textContent = `${alt.toFixed(1)}°`;

  const nDeg = (normalAngle * 180) / Math.PI;
  elMirror.textContent = `${nDeg >= 0 ? '+' : ''}${nDeg.toFixed(1)}°`;

  elHint.style.opacity = t > 0.08 ? '0' : '1';
}

function render(t) {
  currentT = clamp(t, 0, 1);

  const sunDeg = lerp(SUN_DEG_START, SUN_DEG_END, currentT);
  const sunRad = (sunDeg * Math.PI) / 180;
  const sx = Math.cos(sunRad);
  const sy = Math.sin(sunRad);

  const sunX = MIRROR.x + sx * SUN_RADIUS_ORBIT;
  const sunY = MIRROR.y + sy * SUN_RADIUS_ORBIT;

  // True law of reflection: mirror normal bisects sun vector s and target vector t
  const bx = sx + tx;
  const by = sy + ty;
  const normalAngle = Math.atan2(by, bx);

  // Clear and scale logical 1280x720 coordinate system to cover viewport cleanly
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const scale = Math.max(cw / W, ch / H);
  const ox = (cw - W * scale) * 0.5;
  const oy = (ch - H * scale) * 0.5;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawSky(currentT);
  drawHorizonAndCourtyard(currentT, sunX, sunY);
  drawSolarArcAndDial(currentT, sunRad);
  drawTargetPlinth(currentT);
  drawSunAndBeams(currentT, sunX, sunY, normalAngle);
  drawAnnotationProtractor(normalAngle, sunDeg);
  drawPedestalAndClockwork(normalAngle);
  drawMirrorAssembly(normalAngle);

  ctx.restore();

  updateReadouts(currentT, sunDeg, normalAngle);
}

const proxy = { t: 0 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

async function init() {
  resize();
  await Promise.all([
    document.fonts.load('650 40px "Mona Sans Var"'),
    document.fonts.load('600 12px "Inter Var"'),
    document.fonts.load('400 16px "Lora Var"'),
  ]);
  render(proxy.t);

  if (reduced) {
    ScrollTrigger.create({
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        proxy.t = self.progress;
        render(proxy.t);
      },
    });
  } else {
    gsap.to(proxy, {
      t: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '.track',
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.6,
      },
      onUpdate: () => render(proxy.t),
    });
  }
}

window.addEventListener('resize', resize);
init();
