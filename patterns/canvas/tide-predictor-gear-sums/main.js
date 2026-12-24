import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const DAYS_SPAN = 29.0; // day 2 -> day 31
const START_DAY = 2.0;
const SCRUB = 0.6;
const TENSION_GLOW = 1.0;

// Five classical harmonic tide constituents (realistic angular ratios & amplitudes)
const CONSTITUENTS = [
  { name: 'M2', label: 'Principal Lunar', freq: 1.93227, amp: 1.38, phase: 0.4, teeth: 32, radius: 42, throwR: 30, color: '#e2b75c', xOff: 0 },
  { name: 'S2', label: 'Principal Solar', freq: 2.00000, amp: 0.64, phase: 1.9, teeth: 28, radius: 37, throwR: 23, color: '#d79e49', xOff: 1 },
  { name: 'K1', label: 'Lunisolar Diurnal', freq: 1.00274, amp: 0.50, phase: 2.6, teeth: 42, radius: 46, throwR: 18, color: '#cfa55f', xOff: 2 },
  { name: 'O1', label: 'Lunar Diurnal', freq: 0.92954, amp: 0.36, phase: 0.9, teeth: 46, radius: 48, throwR: 14, color: '#c48f48', xOff: 3 },
  { name: 'N2', label: 'Lunar Elliptic', freq: 1.89598, amp: 0.28, phase: 4.1, teeth: 36, radius: 38, throwR: 11, color: '#dfbb70', xOff: 4 },
];

const TOTAL_MAX_AMP = CONSTITUENTS.reduce((s, c) => s + c.amp, 0);

function evalConstituent(c, day) {
  const angle = day * c.freq * Math.PI * 2 * 0.28 + c.phase;
  // Wait: use real-ish beats across 30 days so spring-neap envelope appears twice!
  //freq * 2π * 0.28 gives ~0.54 cycles/day for M2 (~16 peaks over 29 days, super readable on a 1280x720 drum!)
  const realBeatAngle = c.phase + day * ((c.freq - 1.93227) * Math.PI * 2 * 1.05 + 1.15 * (c.freq / 1.93227));
  return { angle: realBeatAngle, val: Math.sin(realBeatAngle) * c.amp, cos: Math.cos(realBeatAngle) };
}

// Actually let's use exact harmonic phase where M2 and S2 visibly beat twice in 30 days
function getPhase(c, day) {
  // Visual scaling: ~0.68 cycles/day for M2 so every peak is crisp and distinct on the drum,
  // while the beat difference (S2 - M2) is scaled cleanly to 2.0 full spring-neap cycles across 29 days.
  const baseDayFreq = c.name === 'M2' ? 0.620
    : c.name === 'S2' ? 0.689
    : c.name === 'K1' ? 0.340
    : c.name === 'O1' ? 0.295
    : 0.585;
  return c.phase + day * baseDayFreq * Math.PI * 2;
}

function getTideHeight(day) {
  let sum = 0;
  for (let i = 0; i < CONSTITUENTS.length; i++) {
    sum += Math.sin(getPhase(CONSTITUENTS[i], day)) * CONSTITUENTS[i].amp;
  }
  return sum;
}

// Precompute 720 samples for the full 31-day chart (zero allocations during render)
const CURVE_SAMPLES = 720;
const preHeights = new Float32Array(CURVE_SAMPLES);
const preDays = new Float32Array(CURVE_SAMPLES);
const MAX_DAY = START_DAY + DAYS_SPAN;
for (let i = 0; i < CURVE_SAMPLES; i++) {
  const d = (i / (CURVE_SAMPLES - 1)) * MAX_DAY;
  preDays[i] = d;
  preHeights[i] = getTideHeight(d);
}

// Precompute subtle spring/neap peak markers
const springPeaks = [];
for (let i = 2; i < CURVE_SAMPLES - 2; i++) {
  if (preHeights[i] > preHeights[i - 1] && preHeights[i] > preHeights[i + 1] && preHeights[i] > 2.25) {
    if (springPeaks.length === 0 || preDays[i] - springPeaks[springPeaks.length - 1].day > 3.5) {
      springPeaks.push({ day: preDays[i], val: preHeights[i], idx: i });
    }
  }
}

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stageLabel = document.getElementById('stageLabel');
const dayReadout = document.getElementById('dayReadout');
const tideHeightEl = document.getElementById('tideHeight');
const tideStateEl = document.getElementById('tideState');
const progressFill = document.getElementById('progressFill');
const scrollCue = document.getElementById('scrollCue');
const constituentsEl = document.getElementById('constituents');

// Build constituent HUD cells once
const constValEls = [];
for (let i = 0; i < CONSTITUENTS.length; i++) {
  const c = CONSTITUENTS[i];
  const item = document.createElement('div');
  item.className = 'const-item';
  const nm = document.createElement('span');
  nm.className = 'const-name';
  nm.textContent = c.name;
  const vl = document.createElement('span');
  vl.className = 'const-val';
  vl.textContent = '+0.00';
  item.append(nm, vl);
  constituentsEl.appendChild(item);
  constValEls.push(vl);
}

// Offscreen textures baked once for performance in software rendering
const texSize = 256;
const grainCanvas = document.createElement('canvas');
grainCanvas.width = texSize;
grainCanvas.height = texSize;
{
  const gctx = grainCanvas.getContext('2d');
  gctx.fillStyle = '#0d151e';
  gctx.fillRect(0, 0, texSize, texSize);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * texSize;
    const y = Math.random() * texSize;
    const a = 0.02 + Math.random() * 0.035;
    gctx.fillStyle = Math.random() > 0.5 ? `rgba(210,175,110,${a})` : `rgba(4,8,12,${a * 2})`;
    gctx.fillRect(x, y, 1 + Math.random() * 1.5, 1);
  }
  // Fine brushed horizontal grain
  gctx.strokeStyle = 'rgba(255, 225, 165, 0.022)';
  gctx.lineWidth = 1;
  for (let y = 0; y < texSize; y += 3) {
    gctx.beginPath();
    gctx.moveTo(0, y + (Math.random() - 0.5));
    gctx.lineTo(texSize, y + (Math.random() - 0.5));
    gctx.stroke();
  }
}

const glowSprite = document.createElement('canvas');
glowSprite.width = 96;
glowSprite.height = 96;
{
  const gctx = glowSprite.getContext('2d');
  const grad = gctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  grad.addColorStop(0, 'rgba(255, 215, 128, 0.95)');
  grad.addColorStop(0.28, 'rgba(235, 182, 82, 0.42)');
  grad.addColorStop(0.7, 'rgba(200, 140, 48, 0.08)');
  grad.addColorStop(1, 'rgba(200, 140, 48, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 96, 96);
}

const paperCanvas = document.createElement('canvas');
paperCanvas.width = 512;
paperCanvas.height = 384;
{
  const pctx = paperCanvas.getContext('2d');
  const pg = pctx.createLinearGradient(0, 0, 0, 384);
  pg.addColorStop(0, '#cfc3a7');
  pg.addColorStop(0.14, '#efe6d0');
  pg.addColorStop(0.5, '#f6efe0');
  pg.addColorStop(0.86, '#ece1ca');
  pg.addColorStop(1, '#c3b597');
  pctx.fillStyle = pg;
  pctx.fillRect(0, 0, 512, 384);

  // Subtle paper fiber speckles
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 384;
    pctx.fillStyle = Math.random() > 0.5 ? 'rgba(92, 68, 36, 0.035)' : 'rgba(255, 252, 244, 0.08)';
    pctx.fillRect(x, y, 2, 1);
  }
  // Fine horizontal height rulings
  for (let row = 0; row <= 12; row++) {
    const y = 32 + (row / 12) * 320;
    pctx.strokeStyle = row === 6 ? 'rgba(130, 54, 42, 0.45)' : 'rgba(54, 88, 104, 0.17)';
    pctx.lineWidth = row === 6 ? 1.4 : 0.9;
    pctx.beginPath();
    pctx.moveTo(0, y);
    pctx.lineTo(512, y);
    pctx.stroke();
  }
}

// Dust motes floating gently in warm brass lamp light
const DUST_COUNT = 54;
const dust = [];
for (let i = 0; i < DUST_COUNT; i++) {
  dust.push({
    x: Math.random(),
    y: Math.random(),
    r: 0.7 + Math.random() * 1.4,
    a: 0.12 + Math.random() * 0.28,
    drift: (Math.random() - 0.5) * 0.04,
  });
}

// World coordinates (virtual 1280 x 720 blueprint space)
const WORLD_W = 1280;
const WORLD_H = 720;

const GEAR_XS = [408, 498, 588, 678, 768];
const GEAR_BASE_Y = 478;
const LOWER_CRANK_Y = 415; // baseline Y for crank center
const UPPER_PULLEY_Y = 148;
const SLIDE_MID_Y = 300;
const SLIDE_SCALE = 18.5; // pixels per unit displacement in Scotch yoke

const DRUM = {
  x: 882,
  y: 196,
  w: 326,
  h: 356,
  midY: 196 + 178,
  ampPx: 112,
};

let vw = 1280;
let vh = 720;
let dpr = 1;
let grainPattern = null;

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  grainPattern = ctx.createPattern(grainCanvas, 'repeat');
}

function drawGear(cx, cy, outerR, teeth, angle, spokeCount, tone = 'brass') {
  const innerR = outerR - 6.5;
  const rootR = innerR - 7.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Drop shadow on frame plate
  ctx.save();
  ctx.translate(4, 7);
  ctx.beginPath();
  ctx.arc(0, 0, outerR + 1, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fill();
  ctx.restore();

  // Gear teeth path
  ctx.beginPath();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.16;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.56;
    const a4 = a0 + step * 0.72;
    if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
    ctx.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
  }
  ctx.closePath();

  const grad = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
  if (tone === 'copper') {
    grad.addColorStop(0, '#e3b386');
    grad.addColorStop(0.45, '#b67948');
    grad.addColorStop(1, '#5e391e');
  } else {
    grad.addColorStop(0, '#f3d88e');
    grad.addColorStop(0.4, '#c79740');
    grad.addColorStop(0.75, '#9d7127');
    grad.addColorStop(1, '#5e4214');
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 195, 0.28)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Inner recessed ring
  ctx.beginPath();
  ctx.arc(0, 0, rootR, 0, Math.PI * 2);
  ctx.fillStyle = '#0f161f';
  ctx.fill();

  // Spokes
  ctx.strokeStyle = grad;
  ctx.lineWidth = Math.max(4.5, outerR * 0.14);
  for (let s = 0; s < spokeCount; s++) {
    const sa = (s / spokeCount) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(sa) * (rootR + 2), Math.sin(sa) * (rootR + 2));
    ctx.stroke();
  }

  // Rim highlight
  ctx.beginPath();
  ctx.arc(0, 0, rootR + 2.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 236, 178, 0.24)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Hub boss
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.26, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#3b280d';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = '#18212b';
  ctx.fill();

  ctx.restore();
}

function drawPulley(cx, cy, r, angle, highlighted = false) {
  ctx.save();
  ctx.translate(cx, cy);

  // Subtle glow when highlighted in mid-scroll wire-linkage stage
  if (highlighted) {
    ctx.save();
    ctx.globalAlpha = 0.55 * TENSION_GLOW;
    ctx.drawImage(glowSprite, -r * 2.6, -r * 2.6, r * 5.2, r * 5.2);
    ctx.restore();
  }

  // Shadow
  ctx.beginPath();
  ctx.arc(2, 3, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();

  // Outer brass groove flange
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#f4dba0');
  g.addColorStop(0.5, '#c2923c');
  g.addColorStop(1, '#5d4012');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();

  // Inner groove
  ctx.beginPath();
  ctx.arc(0, 0, r - 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#1b242f';
  ctx.fill();

  // Turning spokes
  ctx.rotate(angle);
  ctx.strokeStyle = '#dcb059';
  ctx.lineWidth = 2.1;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (r - 3.5), Math.sin(a) * (r - 3.5));
    ctx.stroke();
  }

  // Center axle pin
  ctx.beginPath();
  ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
  ctx.fillStyle = '#f2ead8';
  ctx.fill();
  ctx.strokeStyle = '#3b280d';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
}

function drawBackboard() {
  // Subtle wood/slate cabinet backing spanning behind the gears and drum
  ctx.save();

  // Outer warm spotlight wash from upper-left of the machine
  const spot = ctx.createRadialGradient(540, 260, 40, 620, 360, 680);
  spot.addColorStop(0, 'rgba(223, 179, 90, 0.085)');
  spot.addColorStop(0.55, 'rgba(42, 72, 92, 0.06)');
  spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Cast-iron cabinet frame behind mechanism (clear of top-left editorial copy)
  const fx = 344;
  const fy = 92;
  const fw = 900;
  const fh = 556;

  // Frame shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.roundRect(fx + 8, fy + 10, fw, fh, 14);
  ctx.fill();

  // Deep mahogany-slate panel
  const panelGrad = ctx.createLinearGradient(fx, fy, fx, fy + fh);
  panelGrad.addColorStop(0, '#18222d');
  panelGrad.addColorStop(0.5, '#121a24');
  panelGrad.addColorStop(1, '#0d141c');
  ctx.fillStyle = panelGrad;
  ctx.beginPath();
  ctx.roundRect(fx, fy, fw, fh, 12);
  ctx.fill();

  // Subtle brass bevel border
  ctx.strokeStyle = 'rgba(223, 179, 90, 0.34)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Inner brass pinstripe
  ctx.strokeStyle = 'rgba(223, 179, 90, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(fx + 10, fy + 10, fw - 20, fh - 20, 8);
  ctx.stroke();

  // Corner brass rivets
  const corners = [
    [fx + 20, fy + 20],
    [fx + fw - 20, fy + 20],
    [fx + 20, fy + fh - 20],
    [fx + fw - 20, fy + fh - 20],
  ];
  for (let i = 0; i < corners.length; i++) {
    ctx.beginPath();
    ctx.arc(corners[i][0], corners[i][1], 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#c89a45';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(corners[i][0] - 1.1, corners[i][1] - 1.1, 1.4, 0, Math.PI * 2);
    ctx.fillStyle = '#f8e3a8';
    ctx.fill();
  }

  // Horizontal heavy brass upper pulley rail
  const railG = ctx.createLinearGradient(0, UPPER_PULLEY_Y - 18, 0, UPPER_PULLEY_Y + 6);
  railG.addColorStop(0, '#4f3a18');
  railG.addColorStop(0.5, '#b88b3a');
  railG.addColorStop(1, '#3d2c12');
  ctx.fillStyle = railG;
  ctx.fillRect(366, UPPER_PULLEY_Y - 14, 480, 12);

  // Horizontal lower gearbox sill
  const sillG = ctx.createLinearGradient(0, 588, 0, 616);
  sillG.addColorStop(0, '#2a2117');
  sillG.addColorStop(0.3, '#57411f');
  sillG.addColorStop(1, '#1d160e');
  ctx.fillStyle = sillG;
  ctx.fillRect(362, 588, 482, 22);
  ctx.strokeStyle = 'rgba(223,179,90,0.32)';
  ctx.lineWidth = 1;
  ctx.strokeRect(362, 588, 482, 22);

  // Main driving bevel shaft across the bottom of the gear bank
  const shaftG = ctx.createLinearGradient(0, GEAR_BASE_Y + 72, 0, GEAR_BASE_Y + 84);
  shaftG.addColorStop(0, '#d8e0e7');
  shaftG.addColorStop(0.5, '#7a8794');
  shaftG.addColorStop(1, '#2b333c');
  ctx.fillStyle = shaftG;
  ctx.fillRect(368, GEAR_BASE_Y + 72, 468, 11);

  ctx.restore();
}

function drawHarmonicBank(day, wireFocus, gearFocus) {
  const pulleyPts = [];

  // Draw vertical guide rods & back bevel pinions first
  for (let i = 0; i < CONSTITUENTS.length; i++) {
    const c = CONSTITUENTS[i];
    const x = GEAR_XS[i];
    const phase = getPhase(c, day);

    // Subtle column labelplate at bottom sill
    ctx.fillStyle = 'rgba(223,179,90,0.16)';
    ctx.fillRect(x - 24, 591, 48, 16);
    ctx.font = '600 9.5px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f2dca0';
    ctx.fillText(c.name, x, 599.5);

    // Twin vertical guide rods for the Scotch yoke crosshead
    ctx.strokeStyle = 'rgba(195, 208, 220, 0.36)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - 16, UPPER_PULLEY_Y + 6);
    ctx.lineTo(x - 16, 480);
    ctx.moveTo(x + 16, UPPER_PULLEY_Y + 6);
    ctx.lineTo(x + 16, 480);
    ctx.stroke();

    // Small drive gear on bottom shaft
    drawGear(x, GEAR_BASE_Y + 77, 17, 14, -phase * 2.1, 3, 'copper');

    // Vertical linking axle shaft
    ctx.strokeStyle = 'rgba(210, 175, 108, 0.48)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, GEAR_BASE_Y + 62);
    ctx.lineTo(x, LOWER_CRANK_Y);
    ctx.stroke();

    // Main harmonic gear wheel
    drawGear(x, LOWER_CRANK_Y, c.radius, c.teeth, phase, 5, 'brass');

    // Subtle harmonic glow on cranks when at Stop 0 (gear focus)
    if (gearFocus > 0.05) {
      ctx.save();
      ctx.globalAlpha = 0.28 * gearFocus;
      ctx.drawImage(glowSprite, x - c.radius * 1.4, LOWER_CRANK_Y - c.radius * 1.4, c.radius * 2.8, c.radius * 2.8);
      ctx.restore();
    }

    // Eccentric crank arm and pin
    const pinX = x + Math.cos(phase) * c.throwR;
    const pinY = LOWER_CRANK_Y + Math.sin(phase) * c.throwR;
    const crossY = SLIDE_MID_Y + Math.sin(phase) * (c.amp * SLIDE_SCALE);

    // Connecting pushrod from crank pin to vertical yoke
    ctx.strokeStyle = '#d9b56c';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pinX, pinY);
    ctx.lineTo(x, crossY + 14);
    ctx.stroke();

    ctx.strokeStyle = '#fff0c8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(pinX, pinY);
    ctx.lineTo(x, crossY + 14);
    ctx.stroke();

    // Crank pin jewel
    ctx.beginPath();
    ctx.arc(pinX, pinY, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f8e6b4';
    ctx.fill();
    ctx.strokeStyle = '#4a3210';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Subtle vertical deflection bar showing this constituent's signed contribution
    const contribPx = Math.sin(phase) * (c.amp * SLIDE_SCALE);
    ctx.strokeStyle = contribPx >= 0 ? 'rgba(124, 192, 201, 0.55)' : 'rgba(220, 108, 78, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 24, SLIDE_MID_Y);
    ctx.lineTo(x - 24, SLIDE_MID_Y + contribPx);
    ctx.stroke();
    // Tick at zero datum
    ctx.strokeStyle = 'rgba(242,234,216,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 28, SLIDE_MID_Y);
    ctx.lineTo(x - 20, SLIDE_MID_Y);
    ctx.stroke();

    // Brass Scotch-yoke crosshead carriage
    ctx.fillStyle = '#b98938';
    ctx.strokeStyle = '#f4dba0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - 20, crossY - 7, 40, 26, 4);
    ctx.fill();
    ctx.stroke();

    // Movable pulley mounted inside crosshead
    drawPulley(x, crossY + 4, 11.5, -phase * 1.4, wireFocus > 0.25);

    // Upper fixed pulley offset rightward to weave the summing wire smoothly
    const upX = x + 44;
    const upY = UPPER_PULLEY_Y + 8;
    if (i < CONSTITUENTS.length - 1) {
      drawPulley(upX, upY, 12.5, phase * 0.9, wireFocus > 0.25);
    }

    pulleyPts.push({ x, y: crossY + 4, upX, upY, phase, val: Math.sin(phase) * c.amp });
  }

  // Fixed anchor stud on the left end of the upper rail
  const anchorX = GEAR_XS[0] - 28;
  const anchorY = UPPER_PULLEY_Y + 6;
  ctx.beginPath();
  ctx.arc(anchorX, anchorY, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f2cf80';
  ctx.fill();
  ctx.strokeStyle = '#402c0e';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Exit guide pulley feeding straight toward the pen carriage on the right
  const exitPulleyX = 834;
  const exitPulleyY = UPPER_PULLEY_Y + 14;
  drawPulley(exitPulleyX, exitPulleyY, 14, day * 2.4, wireFocus > 0.25);

  // Summed pen vertical displacement
  const totalTide = getTideHeight(day);
  const norm = totalTide / TOTAL_MAX_AMP;
  const penY = DRUM.midY - norm * DRUM.ampPx;

  // Draw the continuous summing wire weaving over fixed upper pulleys and under movable crosshead pulleys
  ctx.save();
  if (wireFocus > 0.08) {
    ctx.shadowColor = 'rgba(255, 206, 102, 0.85)';
    ctx.shadowBlur = 10 * wireFocus * TENSION_GLOW;
  }

  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  for (let i = 0; i < pulleyPts.length; i++) {
    const p = pulleyPts[i];
    // Down to left edge of movable lower pulley
    ctx.lineTo(p.x - 10, p.y);
    // Wrap underside
    ctx.arc(p.x, p.y, 11.5, Math.PI, 0, true);
    if (i < pulleyPts.length - 1) {
      // Up to fixed upper pulley
      ctx.lineTo(p.upX - 11, p.upY);
      ctx.arc(p.upX, p.upY, 12.5, Math.PI, 0, false);
    } else {
      // Up to exit pulley
      ctx.lineTo(exitPulleyX - 12, exitPulleyY);
      ctx.arc(exitPulleyX, exitPulleyY, 14, Math.PI, 0, false);
    }
  }
  // Right edge of exit pulley straight down to pen carriage
  const penGuideX = DRUM.x - 14;
  ctx.lineTo(exitPulleyX + 14, exitPulleyY);
  ctx.lineTo(penGuideX, exitPulleyY + 6);
  ctx.lineTo(penGuideX, penY);

  ctx.strokeStyle = wireFocus > 0.25 ? '#ffe399' : '#f0c76e';
  ctx.lineWidth = wireFocus > 0.25 ? 2.8 : 2.1;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Animated tension pulse beads travelling along the summing wire during mid-scroll
  if (wireFocus > 0.12) {
    ctx.fillStyle = `rgba(255, 244, 205, ${0.88 * wireFocus})`;
    for (let i = 0; i < pulleyPts.length; i++) {
      const p = pulleyPts[i];
      const frac = ((day * 0.8 + i * 0.21) % 1 + 1) % 1;
      const segY = p.y - frac * (p.y - p.upY);
      ctx.beginPath();
      ctx.arc(p.x + 10.5, segY, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Counterweight brass plumb bob beneath pen carriage
  ctx.strokeStyle = 'rgba(240, 200, 110, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(penGuideX, penY + 14);
  ctx.lineTo(penGuideX, DRUM.y + DRUM.h + 26);
  ctx.stroke();

  ctx.fillStyle = '#c89a42';
  ctx.beginPath();
  ctx.roundRect(penGuideX - 7, DRUM.y + DRUM.h + 18, 14, 24, 3);
  ctx.fill();
  ctx.strokeStyle = '#f5dea0';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Mid-scroll annotation callout linking wire sum to pen height
  if (wireFocus > 0.2) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (wireFocus - 0.15) * 1.35);
    ctx.font = '600 10px "Inter Var", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f7df9d';
    ctx.fillText('Σ HARMONIC WIRE SUM', 402, UPPER_PULLEY_Y - 28);

    ctx.strokeStyle = 'rgba(247, 223, 157, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(570, UPPER_PULLEY_Y - 28);
    ctx.lineTo(exitPulleyX, UPPER_PULLEY_Y - 28);
    ctx.lineTo(exitPulleyX, exitPulleyY - 18);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  return { penGuideX, penY, totalTide };
}

function drawChartDrum(day, penGuideX, penY, drumFocus) {
  const { x, y, w, h, midY, ampPx } = DRUM;

  ctx.save();

  // Brass stanchions supporting drum
  ctx.fillStyle = '#8b6424';
  ctx.fillRect(x + w * 0.5 - 10, y - 34, 20, 34);
  ctx.fillRect(x + w * 0.5 - 10, y + h, 20, 48);

  // Subtle focus glow behind drum when Stop 2 highlights the inked curve
  if (drumFocus > 0.08) {
    const g = ctx.createRadialGradient(x + w * 0.5, midY, 30, x + w * 0.5, midY, 270);
    g.addColorStop(0, `rgba(244, 232, 204, ${0.14 * drumFocus})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 60, y - 60, w + 120, h + 120);
  }

  // Drum shadow
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.beginPath();
  ctx.roundRect(x + 10, y + 12, w, h, 8);
  ctx.fill();

  // Paper cylinder surface clipped cleanly
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.drawImage(paperCanvas, x, y, w, h);

  // Vertical day rulings scrolling with drum time
  // Map day 0 -> left edge of paper when full month is shown, so progress fills across drum width
  const dayToX = (d) => x + 16 + (d / MAX_DAY) * (w - 32);

  for (let d = 0; d <= 30; d += 5) {
    const gx = dayToX(d);
    ctx.strokeStyle = d % 10 === 0 ? 'rgba(32, 72, 92, 0.36)' : 'rgba(32, 72, 92, 0.16)';
    ctx.lineWidth = d % 10 === 0 ? 1.15 : 0.8;
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();

    if (d > 0) {
      ctx.font = '600 9.5px "Inter Var", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(42, 54, 62, 0.72)';
      ctx.fillText(`D${d}`, gx, y + h - 14);
    }
  }

  // Mean sea level zero datum label placed cleanly on right outer margin of drum
  ctx.font = '600 8.5px "Inter Var", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(130, 54, 42, 0.85)';
  ctx.fillRect(x + w - 48, midY - 14, 44, 11);
  ctx.fillStyle = '#f6efe0';
  ctx.fillText('MSL 0.0m', x + w - 6, midY - 6);

  // Subtle shaded tide envelope fill under the inked curve
  const maxIdx = Math.max(1, Math.min(CURVE_SAMPLES - 1, Math.floor((day / MAX_DAY) * (CURVE_SAMPLES - 1))));
  ctx.beginPath();
  ctx.moveTo(dayToX(preDays[0]), midY);
  for (let i = 0; i <= maxIdx; i++) {
    const px = dayToX(preDays[i]);
    const py = midY - (preHeights[i] / TOTAL_MAX_AMP) * ampPx;
    ctx.lineTo(px, py);
  }
  ctx.lineTo(dayToX(preDays[maxIdx]), midY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(21, 76, 107, 0.16)';
  ctx.fill();

  // Inked primary harmonic tide curve
  ctx.beginPath();
  for (let i = 0; i <= maxIdx; i++) {
    const px = dayToX(preDays[i]);
    const py = midY - (preHeights[i] / TOTAL_MAX_AMP) * ampPx;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = '#114769';
  ctx.lineWidth = 2.3;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Secondary subtle highlight along completed high-water spring peaks
  for (let p = 0; p < springPeaks.length; p++) {
    const pk = springPeaks[p];
    if (pk.day <= day) {
      const px = dayToX(pk.day);
      const py = midY - (pk.val / TOTAL_MAX_AMP) * ampPx;
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#c84b31';
      ctx.fill();

      ctx.font = '700 8.5px "Inter Var", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#a33820';
      ctx.fillText('SPRING', px, py - 9);
    }
  }

  // Soft cylindrical top/bottom edge vignette on paper
  const edgeShade = ctx.createLinearGradient(0, y, 0, y + h);
  edgeShade.addColorStop(0, 'rgba(18, 12, 6, 0.42)');
  edgeShade.addColorStop(0.11, 'rgba(18, 12, 6, 0)');
  edgeShade.addColorStop(0.89, 'rgba(18, 12, 6, 0)');
  edgeShade.addColorStop(1, 'rgba(18, 12, 6, 0.46)');
  ctx.fillStyle = edgeShade;
  ctx.fillRect(x, y, w, h);

  // Paper title stamp inside top right corner
  ctx.font = '700 10px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(30, 42, 50, 0.68)';
  ctx.fillText('PORT OF GLASGOW · 31 DAYS', x + w - 12, y + 20);

  // Current inked tip coordinate on paper
  const tipX = dayToX(day);
  const tipY = midY - (getTideHeight(day) / TOTAL_MAX_AMP) * ampPx;

  // Faint wet ink horizontal extension from nib guide to current day tip
  ctx.strokeStyle = 'rgba(200, 75, 49, 0.36)';
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x, tipY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inked fresh dot at pen tip
  ctx.beginPath();
  ctx.arc(tipX, tipY, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#c84b31';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(tipX, tipY, 8.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(200, 75, 49, 0.45)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.restore(); // end paper clip

  // Brass end-flange caps top & bottom of drum
  const capG = ctx.createLinearGradient(x, 0, x + w, 0);
  capG.addColorStop(0, '#5d4012');
  capG.addColorStop(0.28, '#e8c46e');
  capG.addColorStop(0.55, '#c79740');
  capG.addColorStop(0.85, '#8c6522');
  capG.addColorStop(1, '#47300d');

  ctx.fillStyle = capG;
  ctx.fillRect(x - 6, y - 12, w + 12, 13);
  ctx.fillRect(x - 6, y + h - 1, w + 12, 13);

  // Steel pen-carriage vertical guide bar on the left side of the drum
  const rodX = penGuideX;
  const rodG = ctx.createLinearGradient(rodX - 3, 0, rodX + 3, 0);
  rodG.addColorStop(0, '#596673');
  rodG.addColorStop(0.5, '#e8eef2');
  rodG.addColorStop(1, '#2b333c');
  ctx.fillStyle = rodG;
  ctx.fillRect(rodX - 2.5, y - 22, 5, h + 44);

  // Pen carriage sleeve riding the rod
  ctx.fillStyle = '#c89b44';
  ctx.strokeStyle = '#f8e3ab';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(rodX - 9, penY - 12, 18, 24, 3);
  ctx.fill();
  ctx.stroke();

  // Articulated brass pen arm extending horizontally to tipX
  ctx.strokeStyle = '#e5be69';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(rodX + 9, penY);
  ctx.lineTo(tipX - 5, penY);
  ctx.stroke();

  // Fountain pen nib triangle
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath();
  ctx.moveTo(tipX, penY);
  ctx.lineTo(tipX - 10, penY - 4);
  ctx.lineTo(tipX - 10, penY + 4);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function render(t) {
  const clamped = Math.max(0, Math.min(1, t));
  const day = START_DAY + clamped * DAYS_SPAN;
  const nextHeight = getTideHeight(day + 0.08);
  const currentHeight = getTideHeight(day);
  const rising = nextHeight >= currentHeight;

  // Subtle vertical shift removes overlap and dead code
  const gearFocus = Math.max(0, 1 - clamped * 2.1);
  const wireFocus = Math.max(0, 1 - Math.abs(clamped - 0.5) * 2.35);
  const drumFocus = Math.max(0, (clamped - 0.45) * 1.9);

  // Background fill
  ctx.fillStyle = '#0b1118';
  ctx.fillRect(0, 0, vw, vh);
  if (grainPattern) {
    ctx.fillStyle = grainPattern;
    ctx.fillRect(0, 0, vw, vh);
  }

  // Responsive world-to-viewport transform keeping full cabinet clear of left copy & right edge on all stops
  const baseScale = Math.min(vw / WORLD_W, vh / WORLD_H);
  const camZoom = 0.94 + 0.03 * Math.sin(clamped * Math.PI);
  const camPanX = gsap.utils.interpolate(26, -6, clamped);
  const camPanY = gsap.utils.interpolate(4, -2, clamped);

  const scale = baseScale * camZoom;
  const tx = (vw - WORLD_W * scale) * 0.5 + camPanX * baseScale;
  const ty = (vh - WORLD_H * scale) * 0.5 + camPanY * baseScale;

  ctx.save();
  ctx.translate(tx, ty);
  ctx.scale(scale, scale);

  drawBackboard();
  const { penGuideX, penY } = drawHarmonicBank(day, wireFocus, gearFocus);
  drawChartDrum(day, penGuideX, penY, drumFocus);

  // Ambient floating dust motes in the warm brass lamp beam
  for (let i = 0; i < DUST_COUNT; i++) {
    const m = dust[i];
    const mx = ((m.x + clamped * m.drift * 2.4) % 1 + 1) % 1;
    const my = ((m.y - clamped * 0.06) % 1 + 1) % 1;
    ctx.beginPath();
    ctx.arc(340 + mx * 900, 90 + my * 560, m.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 224, 152, ${m.a})`;
    ctx.fill();
  }

  ctx.restore();

  // Crisp HTML HUD updates
  const stageIdx = clamped < 0.34 ? '01 / Cranks Turning' : clamped < 0.72 ? '02 / Wire Linkage' : '03 / Inked Tide Curve';
  stageLabel.textContent = stageIdx;
  dayReadout.textContent = `DAY ${day.toFixed(1).padStart(4, '0')} / 31`;
  const sign = currentHeight >= 0 ? '+' : '';
  tideHeightEl.textContent = `${sign}${currentHeight.toFixed(2)} m`;
  tideStateEl.textContent = rising ? 'Flood · Rising' : 'Ebb · Falling';
  tideStateEl.style.color = rising ? '#7cc0c9' : '#e0896b';
  progressFill.style.width = `${(clamped * 100).toFixed(1)}%`;
  scrollCue.style.opacity = clamped > 0.85 ? '0' : '1';

  for (let i = 0; i < CONSTITUENTS.length; i++) {
    const v = Math.sin(getPhase(CONSTITUENTS[i], day)) * CONSTITUENTS[i].amp;
    constValEls[i].textContent = `${v >= 0 ? '+' : ''}${v.toFixed(2)}`;
  }
}

async function init() {
  await Promise.all([
    document.fonts.load('700 40px "Mona Sans Var"'),
    document.fonts.load('600 11px "Inter Var"'),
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
