import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunable constants
const DAMPING = 0.15;
const OMEGA = 1.6;
const X_MAX = 16.0;
const SCRUB = 0.6;
const TORQUE_GLOW = 1.0;

// Pre-solve coupled second-order ODE using RK4 (zero allocations in frame loop)
// y'' + 2 * DAMPING * OMEGA * y' + OMEGA^2 * y = 0
const SAMPLES = 720;
const xs = new Float32Array(SAMPLES);
const ys = new Float32Array(SAMPLES);
const dys = new Float32Array(SAMPLES);
const envs = new Float32Array(SAMPLES);

{
  let y = 1.0;
  let dy = 0.0;
  const h = X_MAX / (SAMPLES - 1);
  const c1 = 2 * DAMPING * OMEGA;
  const c2 = OMEGA * OMEGA;
  for (let i = 0; i < SAMPLES; i++) {
    const x = i * h;
    xs[i] = x;
    ys[i] = y;
    dys[i] = dy / OMEGA; // scaled cleanly for dual plotting
    envs[i] = Math.exp(-DAMPING * OMEGA * x);

    const k1y = dy;
    const k1v = -c1 * dy - c2 * y;
    const k2y = dy + 0.5 * h * k1v;
    const k2v = -c1 * (dy + 0.5 * h * k1v) - c2 * (y + 0.5 * h * k1y);
    const k3y = dy + 0.5 * h * k2v;
    const k3v = -c1 * (dy + 0.5 * h * k2v) - c2 * (y + 0.5 * h * k2y);
    const k4y = dy + h * k3v;
    const k4v = -c1 * (dy + h * k3v) - c2 * (y + h * k3y);

    y += (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
    dy += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
  }
}

// Find clean local peaks on y(x) for drafting board annotation
const peaks = [];
for (let i = 4; i < SAMPLES - 4; i++) {
  if (ys[i] > ys[i - 1] && ys[i] > ys[i + 1] && ys[i] > 0.16) {
    peaks.push({ x: xs[i], y: ys[i], idx: i });
  }
}

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stageLabel = document.getElementById('stageLabel');
const tauReadout = document.getElementById('tauReadout');
const valYEl = document.getElementById('valY');
const valDYEl = document.getElementById('valDY');
const valTauEl = document.getElementById('valTau');
const progressFill = document.getElementById('progressFill');
const scrollCue = document.getElementById('scrollCue');

// Offscreen textures baked once
const metalTile = document.createElement('canvas');
metalTile.width = 256;
metalTile.height = 256;
{
  const mctx = metalTile.getContext('2d');
  mctx.fillStyle = '#151a21';
  mctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const a = 0.018 + Math.random() * 0.03;
    mctx.fillStyle = Math.random() > 0.5 ? `rgba(210,220,235,${a})` : `rgba(5,7,10,${a * 2})`;
    mctx.fillRect(x, y, 2, 1);
  }
  mctx.strokeStyle = 'rgba(255,255,255,0.018)';
  for (let y = 0; y < 256; y += 4) {
    mctx.beginPath();
    mctx.moveTo(0, y);
    mctx.lineTo(256, y);
    mctx.stroke();
  }
}

const vellumCanvas = document.createElement('canvas');
vellumCanvas.width = 480;
vellumCanvas.height = 420;
{
  const vctx = vellumCanvas.getContext('2d');
  const bg = vctx.createLinearGradient(0, 0, 480, 420);
  bg.addColorStop(0, '#f4ecdb');
  bg.addColorStop(0.55, '#ede2cc');
  bg.addColorStop(1, '#dfd2b8');
  vctx.fillStyle = bg;
  vctx.fillRect(0, 0, 480, 420);

  // Subtle fiber speckles
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 480;
    const y = Math.random() * 420;
    vctx.fillStyle = Math.random() > 0.5 ? 'rgba(95,75,48,0.032)' : 'rgba(255,252,245,0.07)';
    vctx.fillRect(x, y, 2, 1);
  }

  // Minor millimeter sage-teal grid
  const padL = 36;
  const padR = 24;
  const padT = 48;
  const padB = 38;
  const gw = 480 - padL - padR;
  const gh = 420 - padT - padB;

  vctx.strokeStyle = 'rgba(72, 126, 122, 0.14)';
  vctx.lineWidth = 0.7;
  for (let i = 0; i <= 32; i++) {
    const gx = padL + (i / 32) * gw;
    vctx.beginPath();
    vctx.moveTo(gx, padT);
    vctx.lineTo(gx, padT + gh);
    vctx.stroke();
  }
  for (let j = 0; j <= 20; j++) {
    const gy = padT + (j / 20) * gh;
    vctx.beginPath();
    vctx.moveTo(padL, gy);
    vctx.lineTo(padL + gw, gy);
    vctx.stroke();
  }

  // Major engineering rulings
  vctx.strokeStyle = 'rgba(54, 102, 98, 0.30)';
  vctx.lineWidth = 1.05;
  for (let i = 0; i <= 8; i++) {
    const gx = padL + (i / 8) * gw;
    vctx.beginPath();
    vctx.moveTo(gx, padT);
    vctx.lineTo(gx, padT + gh);
    vctx.stroke();
  }
  for (let j = 0; j <= 4; j++) {
    const gy = padT + (j / 4) * gh;
    vctx.beginPath();
    vctx.moveTo(padL, gy);
    vctx.lineTo(padL + gw, gy);
    vctx.stroke();
  }
}

const glowSprite = document.createElement('canvas');
glowSprite.width = 96;
glowSprite.height = 96;
{
  const gctx = glowSprite.getContext('2d');
  const g = gctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, 'rgba(255, 194, 128, 0.92)');
  g.addColorStop(0.32, 'rgba(222, 134, 72, 0.38)');
  g.addColorStop(1, 'rgba(222, 134, 72, 0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 96, 96);
}

// World coordinates (1280 x 720)
const WORLD_W = 1280;
const WORLD_H = 720;

const BOARD = {
  x: 806,
  y: 146,
  w: 416,
  h: 412,
  padL: 34,
  padR: 22,
  padT: 48,
  padB: 36,
};

const SHAFT_YS = [242, 366, 492];

let vw = 1280;
let vh = 720;
let dpr = 1;
let metalPattern = null;

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  metalPattern = ctx.createPattern(metalTile, 'repeat');
}

function drawBedplate() {
  // Subtle tungsten drafting lamp glow over bedplate and right board
  const lamp = ctx.createRadialGradient(920, 260, 40, 760, 360, 650);
  lamp.addColorStop(0, 'rgba(235, 178, 118, 0.11)');
  lamp.addColorStop(0.55, 'rgba(80, 120, 138, 0.04)');
  lamp.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Heavy cast-iron machine base (kept clear of top-left editorial copy)
  const bx = 342;
  const by = 96;
  const bw = 904;
  const bh = 548;

  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.roundRect(bx + 10, by + 12, bw, bh, 12);
  ctx.fill();

  const frameG = ctx.createLinearGradient(bx, by, bx, by + bh);
  frameG.addColorStop(0, '#222831');
  frameG.addColorStop(0.5, '#191f27');
  frameG.addColorStop(1, '#12161c');
  ctx.fillStyle = frameG;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 10);
  ctx.fill();

  ctx.strokeStyle = 'rgba(222, 150, 98, 0.30)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Machined bedplate longitudinal channels
  for (let i = 0; i < 3; i++) {
    const cy = SHAFT_YS[i] - 18;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.fillRect(bx + 26, cy, 430, 36);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 26, cy, 430, 36);
  }

  // Structural corner bolts
  const bolts = [
    [bx + 18, by + 18],
    [bx + bw - 18, by + 18],
    [bx + 18, by + bh - 18],
    [bx + bw - 18, by + bh - 18],
  ];
  for (let i = 0; i < bolts.length; i++) {
    ctx.beginPath();
    ctx.arc(bolts[i][0], bolts[i][1], 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#8b96a3';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bolts[i][0] - 1, bolts[i][1] - 1, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = '#dbe2e8';
    ctx.fill();
  }

  // Assembly section labels along bottom edge of machine frame
  ctx.font = '600 9.5px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(222, 150, 98, 0.72)';
  ctx.fillText('INTEGRATORS I & II', 476, 622);
  ctx.fillText('TORQUE AMPS & BUS', 694, 622);
  ctx.fillText('OUTPUT DRAFTING TABLE', 1014, 622);
}

function drawIntegrator(cx, cy, label, sublabel, discAngle, wheelOffsetNorm, focusAmt) {
  const rx = 98;
  const ry = 46;

  ctx.save();

  // Warm highlight spotlight when Stop 0 emphasizes spinning discs
  if (focusAmt > 0.06) {
    ctx.save();
    ctx.globalAlpha = 0.42 * focusAmt;
    ctx.drawImage(glowSprite, cx - 140, cy - 95, 280, 190);
    ctx.restore();
  }

  // Cast pedestal base shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy + 28, rx + 8, ry + 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cast-iron cylindrical pedestal skirt
  const skirtG = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
  skirtG.addColorStop(0, '#272e36');
  skirtG.addColorStop(0.35, '#46505c');
  skirtG.addColorStop(0.7, '#2a323b');
  skirtG.addColorStop(1, '#14191f');
  ctx.fillStyle = skirtG;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 18, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - rx, cy, rx * 2, 18);

  // Horizontal rotating machined bronze/glass integrator disc
  const discG = ctx.createRadialGradient(cx - 18, cy - 12, 8, cx, cy, rx);
  discG.addColorStop(0, '#f3cfa6');
  discG.addColorStop(0.35, '#c98856');
  discG.addColorStop(0.78, '#8d532b');
  discG.addColorStop(1, '#4f2c15');
  ctx.fillStyle = discG;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 232, 200, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Concentric calibration rings etched into disc face
  ctx.strokeStyle = 'rgba(255, 240, 218, 0.22)';
  ctx.lineWidth = 0.9;
  for (let rFrac of [0.35, 0.62, 0.85]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * rFrac, ry * rFrac, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Spinning radial lines & specular wedge on disc surface so rotation is unmistakably vivid
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - 2, ry - 2, 0, 0, Math.PI * 2);
  ctx.clip();

  // Soft spinning highlight wedge
  const sweepA = discAngle;
  ctx.fillStyle = focusAmt > 0.2 ? 'rgba(255, 245, 224, 0.34)' : 'rgba(255, 245, 224, 0.22)';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(sweepA) * rx * 1.1, cy + Math.sin(sweepA) * ry * 1.1);
  ctx.lineTo(cx + Math.cos(sweepA + 0.52) * rx * 1.1, cy + Math.sin(sweepA + 0.52) * ry * 1.1);
  ctx.closePath();
  ctx.fill();

  // 16 radial index ticks rotating around the disc
  for (let i = 0; i < 16; i++) {
    const a = discAngle + (i / 16) * Math.PI * 2;
    const isMajor = i % 4 === 0;
    ctx.strokeStyle = isMajor ? 'rgba(255, 244, 220, 0.72)' : 'rgba(42, 22, 10, 0.45)';
    ctx.lineWidth = isMajor ? 2.1 : 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rx * (isMajor ? 0.14 : 0.72), cy + Math.sin(a) * ry * (isMajor ? 0.14 : 0.72));
    ctx.lineTo(cx + Math.cos(a) * rx * 0.96, cy + Math.sin(a) * ry * 0.96);
    ctx.stroke();
  }

  // Disc center brass spindle nut
  ctx.beginPath();
  ctx.ellipse(cx, cy, 10, 5.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f2dec2';
  ctx.fill();
  ctx.strokeStyle = '#47260e';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // Overhead horizontal lead-screw bridge carrying the vertical knife-edge integrating wheel
  const bridgeY = cy - 42;
  ctx.fillStyle = '#38414d';
  ctx.fillRect(cx - rx - 14, bridgeY - 5, rx * 2 + 28, 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 0.9;
  ctx.strokeRect(cx - rx - 14, bridgeY - 5, rx * 2 + 28, 10);

  // End uprights holding bridge
  ctx.fillStyle = '#2c343f';
  ctx.fillRect(cx - rx - 14, bridgeY - 6, 10, 58);
  ctx.fillRect(cx + rx + 4, bridgeY - 6, 10, 58);

  // Helical lead screw bar across bridge
  ctx.strokeStyle = '#cfd8e0';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(cx - rx - 4, bridgeY + 12);
  ctx.lineTo(cx + rx + 4, bridgeY + 12);
  ctx.stroke();

  // Sliding knife-edge wheel carriage positioned proportionally to integrand offset
  const wx = cx + wheelOffsetNorm * (rx * 0.72);
  const wy = cy - 6;

  // Vertical axle bar linking lead screw carriage down to contact wheel
  ctx.fillStyle = '#cfd8e0';
  ctx.fillRect(wx - 3, bridgeY + 4, 6, wy - bridgeY - 4);

  // Sliding brass carriage block on lead screw
  ctx.fillStyle = '#cf8d58';
  ctx.strokeStyle = '#f8dec0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(wx - 11, bridgeY - 9, 22, 24, 3);
  ctx.fill();
  ctx.stroke();

  // Vertical knife-edge steel integrating wheel resting directly on the spinning bronze disc
  ctx.fillStyle = '#dce4ec';
  ctx.strokeStyle = '#1b222a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(wx, wy - 14, 7.5, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Wheel inner rotation mark
  const wheelMark = Math.sin(discAngle * (1.2 + Math.abs(wheelOffsetNorm) * 2.5)) * 13;
  ctx.strokeStyle = '#c73a2b';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(wx - 5, wy - 14 + wheelMark);
  ctx.lineTo(wx + 5, wy - 14 + wheelMark);
  ctx.stroke();

  // Contact point ember sparkle on disc surface
  ctx.beginPath();
  ctx.ellipse(wx, wy + 7, 6, 2.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 212, 130, 0.85)';
  ctx.fill();

  // Crisp labels *beside/below* disc — zero overlap
  ctx.font = '700 10.5px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f1e9d8';
  ctx.fillText(label, cx - rx - 10, cy + ry + 26);

  ctx.font = '500 9.5px "Inter Var", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(222, 150, 98, 0.86)';
  ctx.fillText(sublabel, cx + rx + 10, cy + ry + 26);

  ctx.restore();
}

function drawTorqueAndShafts(t, yVal, dyVal, shaftFocus) {
  const shaftStartX = 576;
  const shaftEndX = BOARD.x - 4;
  const torqueX = 674;

  // Highlight glow pool around torque amplifiers during mid-scroll
  if (shaftFocus > 0.08) {
    ctx.save();
    ctx.globalAlpha = 0.44 * shaftFocus * TORQUE_GLOW;
    ctx.drawImage(glowSprite, torqueX - 115, 220, 230, 290);
    ctx.restore();
  }

  // Three horizontal rotating bus shafts with helical twist marks
  for (let s = 0; s < SHAFT_YS.length; s++) {
    const sy = SHAFT_YS[s];
    const speed = s === 0 ? 11.5 : s === 1 ? -9.2 : 14.0;
    const phase = t * speed;
    const shaftColor = s === 0 ? '#d86652' : s === 1 ? '#62adc9' : '#e0a16b';

    // Horizontal steel shaft cylinder
    const shG = ctx.createLinearGradient(0, sy - 7, 0, sy + 7);
    shG.addColorStop(0, '#46505c');
    shG.addColorStop(0.32, '#e2e9ef');
    shG.addColorStop(0.62, '#8b96a3');
    shG.addColorStop(1, '#262d36');
    ctx.fillStyle = shG;
    ctx.fillRect(shaftStartX, sy - 6.5, shaftEndX - shaftStartX, 13);

    // Helical rotation stripes visibly churning across the shaft surface
    ctx.save();
    ctx.beginPath();
    ctx.rect(shaftStartX, sy - 6.5, shaftEndX - shaftStartX, 13);
    ctx.clip();

    const spacing = 22;
    const offset = ((phase * 8) % spacing + spacing) % spacing;
    ctx.strokeStyle = shaftFocus > 0.2 ? shaftColor : 'rgba(25, 32, 42, 0.52)';
    ctx.lineWidth = shaftFocus > 0.2 ? 2.4 : 1.7;
    for (let sx = shaftStartX - spacing + offset; sx < shaftEndX + spacing; sx += spacing) {
      ctx.beginPath();
      ctx.moveTo(sx, sy - 7);
      ctx.lineTo(sx + 8, sy + 7);
      ctx.stroke();
    }
    ctx.restore();

    // Pillow-block cast-iron bearings clamping the shaft
    for (const bx of [602, 748]) {
      ctx.fillStyle = '#323a45';
      ctx.strokeStyle = '#6f7c8a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx - 8, sy - 14, 16, 28, 3);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(bx, sy, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#de9662';
      ctx.fill();
    }

    // Active torque directional chevron overlay at mid-scroll (placed clear of AMP labels)
    if (shaftFocus > 0.18) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, shaftFocus * 1.15);
      const dir = s === 1 ? -1 : 1;
      const cx = (s === 2 ? 718 : torqueX) + ((phase * 9 * dir) % 24);
      ctx.strokeStyle = shaftColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx - 5 * dir, sy - 20);
      ctx.lineTo(cx + 3 * dir, sy - 16);
      ctx.lineTo(cx - 5 * dir, sy - 12);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Twin vertical capstan torque amplifier drums bridging shafts 0↔1 and 1↔2
  const amps = [
    { x: torqueX - 18, y: 304, rot: t * 18, label: 'AMP A' },
    { x: torqueX + 20, y: 429, rot: -t * 15, label: 'AMP B' },
  ];
  for (const a of amps) {
    // Leather drive belt looping upward and downward between shafts
    ctx.strokeStyle = shaftFocus > 0.2 ? '#df995f' : '#7a5234';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(a.x - 16, a.y - 62, 32, 124, 15);
    ctx.stroke();

    // Animated belt seam ticks
    ctx.strokeStyle = 'rgba(255, 224, 178, 0.72)';
    ctx.lineWidth = 1.6;
    const seamY = ((a.rot * 5) % 28 + 28) % 28;
    ctx.beginPath();
    ctx.moveTo(a.x - 16, a.y - 45 + seamY);
    ctx.lineTo(a.x - 11, a.y - 45 + seamY);
    ctx.moveTo(a.x + 11, a.y + 30 - seamY);
    ctx.lineTo(a.x + 16, a.y + 30 - seamY);
    ctx.stroke();

    // Machined copper capstan drum
    const drG = ctx.createLinearGradient(a.x - 14, 0, a.x + 14, 0);
    drG.addColorStop(0, '#5a3217');
    drG.addColorStop(0.35, '#e8a670');
    drG.addColorStop(0.75, '#a86130');
    drG.addColorStop(1, '#3e210e');
    ctx.fillStyle = drG;
    ctx.beginPath();
    ctx.roundRect(a.x - 14, a.y - 26, 28, 52, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,232,200,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle label beside drum
    ctx.font = '600 8.5px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(241, 233, 216, 0.72)';
    ctx.fillText(a.label, a.x, a.y + 40);
  }

  // Vertical coupling shaft feeding feedback `-k·y` from output board back into Integrator I
  const fbX = 776;
  ctx.strokeStyle = '#9aa6b2';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(fbX, SHAFT_YS[0]);
  ctx.lineTo(fbX, SHAFT_YS[2]);
  ctx.stroke();

  // Meshing bevel gear collars at junctions
  for (let s = 0; s < SHAFT_YS.length; s++) {
    const sy = SHAFT_YS[s];
    ctx.fillStyle = s === 0 ? '#d66854' : s === 1 ? '#5ca7c4' : '#de9662';
    ctx.beginPath();
    ctx.moveTo(fbX - 11, sy - 9);
    ctx.lineTo(fbX + 11, sy - 6);
    ctx.lineTo(fbX + 11, sy + 6);
    ctx.lineTo(fbX - 11, sy + 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1e242c';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Shaft signal legend cleanly above top shaft during mid-scroll
  if (shaftFocus > 0.22) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (shaftFocus - 0.15) * 1.4);
    ctx.font = '600 9.5px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2be8f';
    ctx.fillText('FEEDBACK −k·y', 686, 198);
    ctx.restore();
  }

  // Lead-screw cross-couplings connecting left integrators to center shafts
  ctx.strokeStyle = '#cfd8e0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(576, SHAFT_YS[0]);
  ctx.lineTo(548, SHAFT_YS[0]);
  ctx.lineTo(548, 250);
  ctx.moveTo(576, SHAFT_YS[2]);
  ctx.lineTo(548, SHAFT_YS[2]);
  ctx.lineTo(548, 488);
  ctx.stroke();

  // Subtle indicator dot pulsing along feedback shaft representing torque value
  const pulseY = SHAFT_YS[2] - ((Math.abs(yVal) * 0.6 + Math.abs(dyVal) * 0.4) * (SHAFT_YS[2] - SHAFT_YS[0]));
  ctx.beginPath();
  ctx.arc(fbX, pulseY, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd59a';
  ctx.fill();
}

function drawOutputTable(t, boardFocus) {
  const { x, y, w, h, padL, padR, padT, padB } = BOARD;
  const plotX = x + padL;
  const plotY = y + padT;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const midY = plotY + plotH * 0.5;
  const ampPx = plotH * 0.42;

  ctx.save();

  // Subtle focus wash behind the drafting table at Stop 2
  if (boardFocus > 0.08) {
    const g = ctx.createRadialGradient(x + w * 0.5, y + h * 0.5, 40, x + w * 0.5, y + h * 0.5, 290);
    g.addColorStop(0, `rgba(244, 232, 204, ${0.18 * boardFocus})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 60, y - 60, w + 120, h + 120);
  }

  // Board drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 10, w, h, 6);
  ctx.fill();

  // Brushed aluminum/walnut outer frame
  ctx.fillStyle = '#3b4450';
  ctx.beginPath();
  ctx.roundRect(x - 8, y - 8, w + 16, h + 16, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(222, 150, 98, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Pre-baked archival vellum drafting sheet
  ctx.drawImage(vellumCanvas, x, y, w, h);

  // Zero axis line
  ctx.strokeStyle = 'rgba(38, 48, 56, 0.56)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(plotX, midY);
  ctx.lineTo(plotX + plotW, midY);
  ctx.stroke();

  // Vertical X axis line
  ctx.beginPath();
  ctx.moveTo(plotX, plotY);
  ctx.lineTo(plotX, plotY + plotH);
  ctx.stroke();

  // Axis ticks and numeric labels
  ctx.font = '600 8.5px "Inter Var", sans-serif';
  ctx.fillStyle = 'rgba(42, 54, 62, 0.7)';
  ctx.textAlign = 'center';
  for (let i = 0; i <= 4; i++) {
    const gx = plotX + (i / 4) * plotW;
    ctx.fillText(`${(i * 4).toFixed(0)}`, gx, plotY + plotH + 15);
  }
  ctx.textAlign = 'right';
  ctx.fillText('+1', plotX - 6, midY - ampPx + 3);
  ctx.fillText('0', plotX - 6, midY + 3);
  ctx.fillText('−1', plotX - 6, midY + ampPx + 3);

  // Current plot progress maps 0..1 across full sheet (start at 8% so Stop 0 clearly shows start of inked trace)
  const prog = 0.08 + t * 0.92;
  const maxIdx = Math.max(2, Math.min(SAMPLES - 1, Math.floor(prog * (SAMPLES - 1))));
  const toX = (xv) => plotX + (xv / X_MAX) * plotW;
  const toY = (yv) => midY - yv * ampPx;

  // Faint dashed exponential decay envelope ±e^(-ζωx)
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(130, 74, 40, 0.42)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i <= maxIdx; i += 2) {
    const ex = toX(xs[i]);
    const ey = toY(envs[i]);
    if (i === 0) ctx.moveTo(ex, ey);
    else ctx.lineTo(ex, ey);
  }
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i <= maxIdx; i += 2) {
    const ex = toX(xs[i]);
    const ey = toY(-envs[i]);
    if (i === 0) ctx.moveTo(ex, ey);
    else ctx.lineTo(ex, ey);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Secondary inked curve: velocity y'(x) in slate-teal
  ctx.beginPath();
  for (let i = 0; i <= maxIdx; i++) {
    const px = toX(xs[i]);
    const py = toY(dys[i]);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = 'rgba(31, 94, 125, 0.86)';
  ctx.lineWidth = 1.9;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Primary inked curve: displacement y(x) in rich vermilion red
  ctx.beginPath();
  for (let i = 0; i <= maxIdx; i++) {
    const px = toX(xs[i]);
    const py = toY(ys[i]);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = '#c43625';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Peak annotations once inked past each peak (on tiny vellum pill so lines never cross text)
  for (let p = 0; p < peaks.length; p++) {
    const pk = peaks[p];
    if (pk.idx <= maxIdx) {
      const px = toX(pk.x);
      const py = toY(pk.y);
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#c43625';
      ctx.fill();
      const label = `P${p + 1} · ${pk.y.toFixed(2)}`;
      ctx.font = '700 8.5px "Inter Var", sans-serif';
      const lw = ctx.measureText(label).width + 8;
      const ly = py - 18;
      ctx.fillStyle = 'rgba(244, 236, 219, 0.92)';
      ctx.beginPath();
      ctx.roundRect(px - lw * 0.5, ly - 6, lw, 12, 3);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#8d2418';
      ctx.fillText(label, px, ly + 0.2);
    }
  }

  // Active gantry X-carriage rail sliding cleanly across plot area (below header strip)
  const tipX = toX(xs[maxIdx]);
  const tipY = toY(ys[maxIdx]);
  const tipDY = toY(dys[maxIdx]);

  // Shadow of gantry bar
  ctx.fillStyle = 'rgba(20, 26, 30, 0.16)';
  ctx.fillRect(tipX + 3, y + 38, 7, h - 44);

  // Brushed aluminum gantry bar
  const barG = ctx.createLinearGradient(tipX - 3, 0, tipX + 4, 0);
  barG.addColorStop(0, '#5a6673');
  barG.addColorStop(0.45, '#e8eff5');
  barG.addColorStop(1, '#363f48');
  ctx.fillStyle = barG;
  ctx.fillRect(tipX - 3.5, y + 34, 7, h - 28);

  // Sheet header strip rendered above gantry bar so text is always crisp & unobstructed
  ctx.fillStyle = 'rgba(238, 228, 208, 0.96)';
  ctx.fillRect(x, y, w, 34);
  ctx.strokeStyle = 'rgba(54, 102, 98, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + 34);
  ctx.lineTo(x + w, y + 34);
  ctx.stroke();

  ctx.font = '700 10px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(30, 38, 44, 0.88)';
  ctx.fillText('SHEET IV · DAMPED HARMONIC SOLUTION', plotX, y + 21);

  ctx.font = '600 9px "Inter Var", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#b93626';
  ctx.fillText('— y(x) DISP', x + w - 92, y + 21);
  ctx.fillStyle = '#1f5e7d';
  ctx.fillText('— y′(x) VEL', x + w - 18, y + 21);

  // Secondary blue pen nib carriage (velocity)
  ctx.fillStyle = '#1f5e7d';
  ctx.beginPath();
  ctx.roundRect(tipX - 7, tipDY - 7, 14, 14, 3);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(tipX, tipDY, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#f4ecdb';
  ctx.fill();

  // Primary vermilion pen nib carriage (displacement)
  ctx.fillStyle = '#c43625';
  ctx.strokeStyle = '#f8e6ce';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(tipX - 9, tipY - 9, 18, 18, 4);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(tipX, tipY, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#fff5e6';
  ctx.fill();

  // Wet-ink highlight ring
  ctx.beginPath();
  ctx.arc(tipX, tipY, 13, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(196, 54, 37, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.restore();

  return { xVal: xs[maxIdx], yVal: ys[maxIdx], dyVal: dys[maxIdx] };
}

function render(t) {
  const clamped = Math.max(0, Math.min(1, t));

  // Emphasis envelopes per stop
  const discFocus = Math.max(0, 1 - clamped * 2.15);
  const shaftFocus = Math.max(0, 1 - Math.abs(clamped - 0.5) * 2.4);
  const boardFocus = Math.max(0, (clamped - 0.45) * 1.9);

  // Sample ODE values for live mechanical coupling
  const prog = 0.08 + clamped * 0.92;
  const idx = Math.max(0, Math.min(SAMPLES - 1, Math.floor(prog * (SAMPLES - 1))));
  const yVal = ys[idx];
  const dyVal = dys[idx];
  const xVal = xs[idx];

  // Background fill
  ctx.fillStyle = '#13171d';
  ctx.fillRect(0, 0, vw, vh);
  if (metalPattern) {
    ctx.fillStyle = metalPattern;
    ctx.fillRect(0, 0, vw, vh);
  }

  // Responsive world-to-viewport transform keeping bedplate clear of left copy & right edge on all stops
  const baseScale = Math.min(vw / WORLD_W, vh / WORLD_H);
  const camZoom = 0.94 + 0.03 * Math.sin(clamped * Math.PI);
  const camPanX = gsap.utils.interpolate(24, -6, clamped);
  const camPanY = gsap.utils.interpolate(2, -2, clamped);
  const scale = baseScale * camZoom;
  const tx = (vw - WORLD_W * scale) * 0.5 + camPanX * baseScale;
  const ty = (vh - WORLD_H * scale) * 0.5 + camPanY * baseScale;

  ctx.save();
  ctx.translate(tx, ty);
  ctx.scale(scale, scale);

  drawBedplate();
  drawTorqueAndShafts(clamped, yVal, dyVal, shaftFocus);

  // Dual wheel-and-disc integrators spinning visibly across scroll
  drawIntegrator(472, 272, 'INT I · y″ → y′', `r = ${(-yVal).toFixed(2)}`, clamped * Math.PI * 5.2, -yVal * 0.92, discFocus);
  drawIntegrator(472, 496, 'INT II · y′ → y', `r = ${dyVal.toFixed(2)}`, -clamped * Math.PI * 6.8 + 0.5, dyVal * 0.92, discFocus);

  drawOutputTable(clamped, boardFocus);

  ctx.restore();

  // HUD readouts
  const stageName = clamped < 0.34 ? '01 / Disc Spinning' : clamped < 0.72 ? '02 / Shafts Churning' : '03 / Curve Inked';
  stageLabel.textContent = stageName;
  tauReadout.textContent = `x = ${xVal.toFixed(1)} / ${X_MAX.toFixed(1)}`;
  valYEl.textContent = `${yVal >= 0 ? '+' : ''}${yVal.toFixed(2)}`;
  valDYEl.textContent = `${dyVal >= 0 ? '+' : ''}${dyVal.toFixed(2)}`;
  const torquePct = Math.round(18 + 76 * Math.sin(clamped * Math.PI * 0.92) * (0.68 + 0.32 * Math.abs(dyVal)));
  valTauEl.textContent = `${Math.min(99, torquePct)}%`;
  progressFill.style.width = `${(clamped * 100).toFixed(1)}%`;
  scrollCue.style.opacity = clamped > 0.85 ? '0' : '1';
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
