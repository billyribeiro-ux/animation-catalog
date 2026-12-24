import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunable constants
const CRANK_START = Math.PI * 0.55;     // horsehead raised high at rest
const CRANK_SWEEP = Math.PI * 2.45;     // dipped low mid-scroll, rising level at end
const L_HORSE = 186;                    // saddle -> horsehead vertical bridle radius
const L_TAIL = 148;                     // saddle -> equalizer tail bearing
const L_PITMAN = 194;                   // pitman arm length
const R_CRANK = 56;                     // crankpin radius
const MAX_BPD = 184;                    // peak barrels per day readout
const SLUG_COUNT = 16;                  // crude pulses traveling in casing & flowline

// Virtual coordinate space
const VW = 1280;
const VH = 720;
const GROUND_Y = 534;
const WELL_X = 446;
const SADDLE = { x: WELL_X + L_HORSE, y: 292 }; // (632, 292)
const GEAR = { x: 764, y: 468 };
const SHED = { x: 874, y: 398, w: 164, h: GROUND_Y - 398 };
const TANK = { x: 1072, y: 306, w: 136, h: GROUND_Y - 306 };

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d', { alpha: false });
const outState = document.getElementById('out-state');
const outBeam = document.getElementById('out-beam');
const outBpd = document.getElementById('out-bpd');
const outTank = document.getElementById('out-tank');
const railFill = document.getElementById('rail-fill');

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let vw = 1280;
let vh = 720;
let dpr = 1;

// Offscreen caches (never allocate per-frame gradients/noise)
const strataCanvas = document.createElement('canvas');
const strataCtx = strataCanvas.getContext('2d', { alpha: false });
const lampGlow = document.createElement('canvas');

// Deterministic dust/heat motes & splash droplets
const dustMotes = Array.from({ length: 34 }, (_, i) => ({
  x: 100 + ((i * 113) % 1080),
  y: 190 + ((i * 67) % 310),
  r: 0.9 + ((i * 13) % 10) * 0.14,
  s: 0.4 + ((i * 19) % 10) * 0.08,
}));

const tankDrops = Array.from({ length: 18 }, (_, i) => ({
  phase: i / 18,
  spread: (((i * 47) % 100) / 100 - 0.5) * 44,
  h: 18 + ((i * 23) % 26),
  r: 1.8 + ((i * 11) % 3) * 0.7,
}));

function buildLampGlow() {
  lampGlow.width = 160;
  lampGlow.height = 160;
  const gctx = lampGlow.getContext('2d');
  const g = gctx.createRadialGradient(80, 80, 4, 80, 80, 78);
  g.addColorStop(0, 'rgba(255, 206, 122, 0.95)');
  g.addColorStop(0.32, 'rgba(234, 146, 62, 0.45)');
  g.addColorStop(1, 'rgba(234, 120, 42, 0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 160, 160);
}

function buildStrataCache() {
  strataCanvas.width = VW;
  strataCanvas.height = VH - GROUND_Y;
  const c = strataCtx;

  const h = strataCanvas.height;
  // Desert topsoil sandstone
  const g1 = c.createLinearGradient(0, 0, 0, h);
  g1.addColorStop(0, '#784e34');
  g1.addColorStop(0.24, '#593927');
  g1.addColorStop(0.45, '#3b3330');
  g1.addColorStop(0.72, '#232022');
  g1.addColorStop(1, '#121011');
  c.fillStyle = g1;
  c.fillRect(0, 0, VW, h);

  // Geological bedding planes
  const layers = [
    { y: 26, amp: 5, freq: 0.008, color: '#613c28' },
    { y: 58, amp: 7, freq: 0.011, color: '#47362e' },
    { y: 92, amp: 6, freq: 0.009, color: '#332d2b' },
    { y: 124, amp: 8, freq: 0.007, color: '#211d1c' },
  ];
  for (const ly of layers) {
    c.fillStyle = ly.color;
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= VW; x += 24) {
      c.lineTo(x, ly.y + Math.sin(x * ly.freq) * ly.amp + Math.cos(x * 0.023) * 2.5);
    }
    c.lineTo(VW, h);
    c.closePath();
    c.fill();
  }

  // Subtle rock speckle grain
  for (let i = 0; i < 650; i++) {
    const rx = (i * 197.3) % VW;
    const ry = ((i * 83.7) % (h - 6)) + 3;
    const sz = 1 + (i % 3);
    c.fillStyle = i % 2 === 0 ? 'rgba(255, 224, 188, 0.06)' : 'rgba(0, 0, 0, 0.25)';
    c.fillRect(rx, ry, sz, sz * 0.8);
  }

  // Deep crude oil reservoir dome at bottom of well
  const resGrad = c.createRadialGradient(WELL_X, h - 14, 18, WELL_X, h + 16, 265);
  resGrad.addColorStop(0, '#070606');
  resGrad.addColorStop(0.55, '#19110d');
  resGrad.addColorStop(0.82, '#3d2414');
  resGrad.addColorStop(1, 'rgba(33, 29, 28, 0)');
  c.fillStyle = resGrad;
  c.beginPath();
  c.ellipse(WELL_X, h - 8, 250, 52, 0, Math.PI, 0, false);
  c.lineTo(WELL_X + 250, h);
  c.lineTo(WELL_X - 250, h);
  c.closePath();
  c.fill();

  // Golden oil-sheen cap horizon
  c.strokeStyle = 'rgba(227, 121, 57, 0.34)';
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(WELL_X, h - 12, 168, 30, 0, Math.PI * 1.08, Math.PI * 1.92, false);
  c.stroke();

  // Top desert crust edge highlight
  c.fillStyle = '#9a6844';
  c.fillRect(0, 0, VW, 3);
}

function solveKinematics(p) {
  const phi = CRANK_START + p * CRANK_SWEEP;
  const K = {
    x: GEAR.x + Math.cos(phi) * R_CRANK,
    y: GEAR.y + Math.sin(phi) * R_CRANK,
  };

  // Circle-circle intersection: |T - SADDLE| = L_TAIL, |T - K| = L_PITMAN
  const dx = K.x - SADDLE.x;
  const dy = K.y - SADDLE.y;
  const d = Math.hypot(dx, dy);
  const a = (L_TAIL * L_TAIL - L_PITMAN * L_PITMAN + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L_TAIL * L_TAIL - a * a));
  const ux = dx / d;
  const uy = dy / d;
  const mx = SADDLE.x + a * ux;
  const my = SADDLE.y + a * uy;
  const p1 = { x: mx + h * uy, y: my - h * ux };
  const p2 = { x: mx - h * uy, y: my + h * ux };
  const T = p1.x >= p2.x ? p1 : p2;

  // Walking beam angle (0 = horizontal; negative = horsehead high, positive = dipped)
  const theta = Math.atan2(T.y - SADDLE.y, T.x - SADDLE.x);

  // Polished rod vertical travel strictly locked to horsehead arc length
  const rodOffset = Math.sin(theta) * L_HORSE; // positive = horsehead HIGH
  const bridleTopY = SADDLE.y - rodOffset * 0.98 - 26;
  const carrierY = 446 - rodOffset * 0.62;
  const plungerY = 640 - rodOffset * 0.35;

  return { phi, theta, K, T, rodOffset, bridleTopY, carrierY, plungerY };
}

function lerpColor(c1, c2, t) {
  const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
  const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
  const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

function drawSkyAndDesert(p) {
  // Dramatic twilight -> burnt terracotta -> rich golden sunset progression
  const zenith = p < 0.5
    ? lerpColor([16, 22, 34], [24, 24, 34], p * 2)
    : lerpColor([24, 24, 34], [28, 20, 26], (p - 0.5) * 2);
  const mid = p < 0.5
    ? lerpColor([36, 46, 62], [72, 48, 46], p * 2)
    : lerpColor([72, 48, 46], [108, 56, 38], (p - 0.5) * 2);
  const horizon = p < 0.5
    ? lerpColor([92, 82, 78], [168, 94, 56], p * 2)
    : lerpColor([168, 94, 56], [228, 134, 62], (p - 0.5) * 2);

  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, zenith);
  sky.addColorStop(0.56, mid);
  sky.addColorStop(1, horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(-300, -200, VW + 600, GROUND_Y + 205);

  // Low Permian Basin sun disc rising/glowing warmer across scroll
  const sunX = 960 - p * 40;
  const sunY = GROUND_Y - 12 - p * 48;
  const sunGlowR = 190 + p * 140;
  ctx.save();
  ctx.globalAlpha = 0.25 + p * 0.52;
  ctx.drawImage(lampGlow, sunX - sunGlowR, sunY - sunGlowR, sunGlowR * 2, sunGlowR * 2);
  ctx.restore();

  ctx.fillStyle = `rgba(255, 220, 152, ${(0.28 + p * 0.58).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34 + p * 12, 0, Math.PI * 2);
  ctx.fill();

  // Distant mesa silhouettes (layered atmospheric perspective)
  ctx.fillStyle = lerpColor([38, 38, 46], [78, 44, 34], p);
  ctx.beginPath();
  ctx.moveTo(-260, GROUND_Y);
  ctx.lineTo(-100, 462);
  ctx.lineTo(140, 462);
  ctx.lineTo(195, 492);
  ctx.lineTo(310, 492);
  ctx.lineTo(360, 474);
  ctx.lineTo(540, 474);
  ctx.lineTo(598, 502);
  ctx.lineTo(840, 502);
  ctx.lineTo(902, 466);
  ctx.lineTo(1140, 466);
  ctx.lineTo(1235, 496);
  ctx.lineTo(1540, 496);
  ctx.lineTo(1540, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Closer dark scrubland ridge
  ctx.fillStyle = '#241b17';
  ctx.beginPath();
  ctx.moveTo(-260, GROUND_Y);
  ctx.quadraticCurveTo(180, 508, 460, 524);
  ctx.quadraticCurveTo(860, 506, 1540, 528);
  ctx.lineTo(1540, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Faint golden dust motes drifting across lit desert air
  if (p > 0.15) {
    ctx.save();
    for (let i = 0; i < dustMotes.length; i++) {
      const m = dustMotes[i];
      const mx = (m.x + p * 85 * m.s) % VW;
      const my = m.y + Math.sin(p * 5 + i) * 10;
      ctx.fillStyle = `rgba(255, 210, 146, ${(0.08 + p * 0.24).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSubsurfaceAndWell(k, p) {
  // Draw cached layered geology band across full width
  ctx.drawImage(strataCanvas, 0, GROUND_Y, VW, VH - GROUND_Y);
  // Extend ground edges smoothly on ultra-wide monitors
  ctx.fillStyle = '#211d1c';
  ctx.fillRect(-350, GROUND_Y, 350, VH - GROUND_Y + 200);
  ctx.fillRect(VW, GROUND_Y, 350, VH - GROUND_Y + 200);
  ctx.fillStyle = '#121011';
  ctx.fillRect(-350, VH, VW + 700, 220);

  // Subsurface concrete well pad
  ctx.fillStyle = '#474340';
  ctx.fillRect(398, GROUND_Y - 10, 404, 14);
  ctx.fillStyle = '#68625d';
  ctx.fillRect(398, GROUND_Y - 10, 404, 3);

  // Steel well casing running into reservoir pocket
  const casingW = 28;
  ctx.fillStyle = '#222428';
  ctx.fillRect(WELL_X - casingW / 2, GROUND_Y - 4, casingW, 178);
  ctx.strokeStyle = '#697078';
  ctx.lineWidth = 2;
  ctx.strokeRect(WELL_X - casingW / 2, GROUND_Y - 4, casingW, 178);

  // Inner cutaway tubing fluid rising with scroll
  const fluidAlpha = Math.max(0, (p - 0.08) / 0.92);
  ctx.fillStyle = `rgba(12, 9, 8, 0.95)`;
  ctx.fillRect(WELL_X - 8, GROUND_Y - 4, 16, 174);

  // Crude oil pulses surging UP the casing during strokes
  if (fluidAlpha > 0.02) {
    for (let i = 0; i < 6; i++) {
      const t = (i / 6 + p * 2.15) % 1;
      const py = 702 - t * 188;
      const sg = ctx.createLinearGradient(WELL_X - 8, py, WELL_X + 8, py);
      sg.addColorStop(0, `rgba(18, 12, 8, ${fluidAlpha})`);
      sg.addColorStop(0.5, `rgba(232, 128, 52, ${(fluidAlpha * 0.9).toFixed(3)})`);
      sg.addColorStop(1, `rgba(28, 16, 10, ${fluidAlpha})`);
      ctx.fillStyle = sg;
      ctx.fillRect(WELL_X - 7, py - 12, 14, 18);
    }
  }

  // Sucker rod + downhole traveling valve plunger moving with beam
  ctx.strokeStyle = '#c5cbd1';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(WELL_X, k.carrierY);
  ctx.lineTo(WELL_X, k.plungerY);
  ctx.stroke();

  ctx.fillStyle = '#ea9a48';
  ctx.fillRect(WELL_X - 6.5, k.plungerY - 5, 13, 10);

  // Wellhead Christmas tree / stuffing box above ground
  ctx.fillStyle = '#333a42';
  ctx.fillRect(WELL_X - 18, GROUND_Y - 38, 36, 30);
  ctx.fillStyle = '#ea9a48';
  ctx.fillRect(WELL_X - 11, GROUND_Y - 48, 22, 10);
  ctx.fillStyle = '#68737e';
  ctx.fillRect(WELL_X - 22, GROUND_Y - 26, 44, 6);
}

function drawFlowline(p) {
  // Surface gathering flowline: wellhead -> pump room -> elevated swan-neck -> stock tank
  const flowStrength = Math.max(0, (p - 0.14) / 0.86);

  const drawPipe = (pts, w) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#181c22';
    ctx.lineWidth = w + 5;
    ctx.beginPath();
    pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])));
    ctx.stroke();

    ctx.strokeStyle = '#47505c';
    ctx.lineWidth = w;
    ctx.beginPath();
    pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])));
    ctx.stroke();
  };

  // Segment 1: wellhead to pump room
  const seg1 = [
    [WELL_X + 18, 506],
    [SHED.x + 8, 506],
  ];
  drawPipe(seg1, 10);

  // Segment 2: elevated discharge pipe from pump room over stock tank rim
  const seg2 = [
    [SHED.x + SHED.w - 6, 452],
    [1052, 452],
    [1052, 286],
    [1138, 286],
    [1138, 312],
  ];
  drawPipe(seg2, 10);

  // Animated bright amber-crude pulse slugs flowing through pipes
  if (flowStrength > 0.02) {
    ctx.save();
    for (let i = 0; i < SLUG_COUNT; i++) {
      const t = (i / SLUG_COUNT + p * 1.9) % 1;
      const sx = WELL_X + 20 + t * (SHED.x - WELL_X - 18);
      ctx.fillStyle = `rgba(236, 134, 58, ${(flowStrength * 0.92).toFixed(3)})`;
      ctx.beginPath();
      ctx.roundRect(sx - 8, 503, 16, 6, 3);
      ctx.fill();
    }

    // Pulses climbing riser & crossing into stock tank
    for (let i = 0; i < 8; i++) {
      const t = (i / 8 + p * 2.1) % 1;
      let px = 1052;
      let py = 452;
      if (t < 0.58) {
        py = 452 - (t / 0.58) * (452 - 286);
      } else {
        px = 1052 + ((t - 0.58) / 0.42) * (1138 - 1052);
        py = 286;
      }
      ctx.fillStyle = `rgba(244, 152, 72, ${(flowStrength * 0.95).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawPumpRoomAndTank(k, p) {
  const roomLit = Math.max(0, (p - 0.16) / 0.84);

  // --- Cutaway Pump Room / Booster Shed ---
  const { x, y, w, h } = SHED;
  // Exterior roof eaves & back frame
  ctx.fillStyle = '#25282f';
  ctx.fillRect(x, y, w, h);

  // Interior glowing amber chamber behind cutaway opening
  const intGrad = ctx.createLinearGradient(x, y, x, y + h);
  intGrad.addColorStop(0, lerpColor([20, 22, 26], [88, 52, 26], roomLit));
  intGrad.addColorStop(1, lerpColor([14, 14, 18], [48, 28, 16], roomLit));
  ctx.fillStyle = intGrad;
  ctx.fillRect(x + 10, y + 18, w - 20, h - 22);

  // Overhead industrial pendant lamp blooming bright in stop 2
  const lx = x + w * 0.5;
  const ly = y + 32;
  if (roomLit > 0.04) {
    ctx.save();
    ctx.globalAlpha = roomLit * 0.88;
    ctx.drawImage(lampGlow, lx - 96, ly - 56, 192, 164);
    ctx.restore();
  }
  ctx.strokeStyle = '#55585f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx, y + 18);
  ctx.lineTo(lx, ly);
  ctx.stroke();
  ctx.fillStyle = roomLit > 0.25 ? '#ffe3a8' : '#585652';
  ctx.beginPath();
  ctx.arc(lx, ly + 4, 5, 0, Math.PI * 2);
  ctx.fill();

  // Interior booster pump motor + spinning belt wheel
  const motorX = x + 36;
  const motorY = y + h - 42;
  ctx.fillStyle = '#333b45';
  ctx.fillRect(motorX, motorY, 44, 34);
  ctx.fillStyle = '#53606e';
  ctx.fillRect(motorX + 4, motorY - 6, 36, 8);

  // Spinning pulley wheels inside pump room
  const w1 = { x: motorX + 22, y: motorY + 14 };
  const w2 = { x: x + w - 42, y: motorY + 10 };
  ctx.strokeStyle = '#1f2328';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w1.x, w1.y - 12);
  ctx.lineTo(w2.x, w2.y - 16);
  ctx.moveTo(w1.x, w1.y + 12);
  ctx.lineTo(w2.x, w2.y + 16);
  ctx.stroke();

  for (const [wx, wy, wr, mul] of [[w1.x, w1.y, 12, 3], [w2.x, w2.y, 16, 2]]) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(k.phi * mul);
    ctx.fillStyle = '#2d333b';
    ctx.beginPath();
    ctx.arc(0, 0, wr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d99a54';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-wr + 2, 0);
    ctx.lineTo(wr - 2, 0);
    ctx.moveTo(0, -wr + 2);
    ctx.lineTo(0, wr - 2);
    ctx.stroke();
    ctx.restore();
  }

  // Lit analog pressure gauge dial on back wall
  const gx = x + w - 44;
  const gy = y + 60;
  ctx.fillStyle = roomLit > 0.2 ? '#f7ebd4' : '#585c62';
  ctx.beginPath();
  ctx.arc(gx, gy, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c88c48';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const ga = -Math.PI * 0.78 + p * Math.PI * 1.48;
  ctx.strokeStyle = '#c43e2c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + Math.cos(ga) * 9, gy + Math.sin(ga) * 9);
  ctx.stroke();

  // Corrugated steel pitched roof over pump room
  ctx.fillStyle = '#3a3f47';
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 12);
  ctx.lineTo(x + w * 0.5, y - 22);
  ctx.lineTo(x + w + 10, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#737b85';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle exterior shed frame & clean dark signboard plaque for "PUMP ROOM"
  ctx.strokeStyle = '#5f6772';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 10, y + 18, w - 20, h - 22);

  ctx.fillStyle = '#1b1f26';
  ctx.fillRect(x + w * 0.5 - 40, y + 13, 80, 14);
  ctx.strokeStyle = '#5f6772';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + w * 0.5 - 40, y + 13, 80, 14);
  ctx.font = '600 8.5px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = `rgba(245, 239, 228, ${(0.58 + roomLit * 0.42).toFixed(3)})`;
  ctx.textAlign = 'center';
  ctx.fillText('PUMP ROOM', x + w * 0.5, y + 23);

  // --- Tall Cutaway Steel Crude Stock Tank ---
  const tx = TANK.x;
  const ty = TANK.y;
  const tw = TANK.w;
  const th = TANK.h;

  // Outer cylindrical steel tank shading
  const tankGrad = ctx.createLinearGradient(tx, 0, tx + tw, 0);
  tankGrad.addColorStop(0, '#2a2f36');
  tankGrad.addColorStop(0.28, '#5a636e');
  tankGrad.addColorStop(0.65, '#3b424c');
  tankGrad.addColorStop(1, '#1e2228');
  ctx.fillStyle = tankGrad;
  ctx.fillRect(tx, ty, tw, th);

  // Cutaway glass sight cavity revealing crude oil level rising from 14% -> 86%
  const fillFrac = 0.14 + p * 0.72;
  const winX = tx + 18;
  const winY = ty + 16;
  const winW = tw - 36;
  const winH = th - 26;
  ctx.fillStyle = '#12151a';
  ctx.fillRect(winX, winY, winW, winH);

  // Liquid crude level
  const oilH = winH * fillFrac;
  const oilY = winY + winH - oilH;
  const oilGrad = ctx.createLinearGradient(winX, oilY, winX, winY + winH);
  oilGrad.addColorStop(0, '#6e391b');
  oilGrad.addColorStop(0.18, '#26140c');
  oilGrad.addColorStop(1, '#0b0807');
  ctx.fillStyle = oilGrad;
  ctx.fillRect(winX, oilY, winW, oilH);

  // Rippling amber-lit meniscus wave on top of crude
  ctx.fillStyle = '#df8a44';
  ctx.beginPath();
  ctx.moveTo(winX, oilY + 3);
  for (let wx = 0; wx <= winW; wx += 6) {
    const wave = Math.sin(wx * 0.14 + p * 18) * (1.2 + p * 2.8);
    ctx.lineTo(winX + wx, oilY + wave);
  }
  ctx.lineTo(winX + winW, oilY + 5);
  ctx.closePath();
  ctx.fill();

  // Streaming crude pouring down from swan-neck spout into rising tank surface
  if (p > 0.14) {
    const flow = (p - 0.14) / 0.86;
    const streamX = 1138;
    const streamTop = 312;
    const streamW = 4 + flow * 7;
    const sg = ctx.createLinearGradient(streamX - streamW, 0, streamX + streamW, 0);
    sg.addColorStop(0, '#1f120b');
    sg.addColorStop(0.45, '#e88b3d');
    sg.addColorStop(1, '#26150c');
    ctx.fillStyle = sg;
    ctx.fillRect(streamX - streamW * 0.5, streamTop, streamW, Math.max(0, oilY - streamTop + 4));

    // Splashing golden-obsidian droplets at impact surface
    for (let i = 0; i < tankDrops.length; i++) {
      const dr = tankDrops[i];
      const age = (dr.phase + p * 3.1) % 1;
      const dx = streamX + dr.spread * age * (0.4 + flow * 0.9);
      const dy = oilY - Math.sin(age * Math.PI) * dr.h * (0.35 + flow * 0.75);
      ctx.fillStyle = `rgba(244, 158, 76, ${(Math.sin(age * Math.PI) * flow * 0.9).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(dx, dy, dr.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Cutaway sight gauge ticks & rivets
  ctx.strokeStyle = 'rgba(245, 239, 228, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 4; i++) {
    const gyTick = winY + (winH * i) / 5;
    ctx.beginPath();
    ctx.moveTo(winX, gyTick);
    ctx.lineTo(winX + 8, gyTick);
    ctx.stroke();
  }
  ctx.strokeStyle = '#7b8592';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(winX, winY, winW, winH);

  // Tank cap roof dome
  ctx.fillStyle = '#474f5a';
  ctx.beginPath();
  ctx.moveTo(tx - 6, ty + 2);
  ctx.lineTo(tx + tw * 0.5, ty - 18);
  ctx.lineTo(tx + tw + 6, ty + 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8b95a3';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Horizontal steel seam hoops
  ctx.fillStyle = '#252930';
  for (let hy = ty + 52; hy < ty + th; hy += 54) {
    ctx.fillRect(tx - 2, hy, 19, 4);
    ctx.fillRect(tx + tw - 17, hy, 19, 4);
  }
}

function drawPumpjack(k, p) {
  // --- Gearbox Housing & Concrete Pedestal ---
  ctx.fillStyle = '#2b3038';
  ctx.fillRect(GEAR.x - 42, GEAR.y + 8, 84, GROUND_Y - GEAR.y - 16);
  ctx.fillStyle = '#4a525d';
  ctx.beginPath();
  ctx.roundRect(GEAR.x - 36, GEAR.y - 34, 72, 54, 6);
  ctx.fill();

  // --- Samson Post A-Frame Lattice ---
  const baseL = { x: SADDLE.x - 76, y: GROUND_Y - 10 };
  const baseR = { x: SADDLE.x + 76, y: GROUND_Y - 10 };
  const drawBeam = (p1, p2, w, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  };

  drawBeam(baseL, SADDLE, 13, '#20242a');
  drawBeam(baseR, SADDLE, 13, '#20242a');
  drawBeam(baseL, SADDLE, 8, '#3f4752');
  drawBeam(baseR, SADDLE, 8, '#3f4752');

  // Lattice cross-bracing inside A-frame
  for (const frac of [0.28, 0.56, 0.78]) {
    const lx = baseL.x + (SADDLE.x - baseL.x) * frac;
    const ly = baseL.y + (SADDLE.y - baseL.y) * frac;
    const rx = baseR.x + (SADDLE.x - baseR.x) * frac;
    const ry = baseR.y + (SADDLE.y - baseR.y) * frac;
    drawBeam({ x: lx, y: ly }, { x: rx, y: ry }, 4.5, '#596370');
  }

  // Sunlit orange rim highlight on Samson right edge
  drawBeam(baseR, SADDLE, 2.2, `rgba(244, 166, 86, ${(0.25 + p * 0.55).toFixed(3)})`);

  // --- Rotating Crank Counterweight Arc Motion Trail (when active) ---
  if (p > 0.25) {
    const trailA = (p - 0.25) / 0.75;
    ctx.save();
    ctx.strokeStyle = `rgba(244, 168, 76, ${(trailA * 0.68).toFixed(3)})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(GEAR.x, GEAR.y, 76, k.phi + Math.PI - 0.85, k.phi + Math.PI - 0.04);
    ctx.stroke();
    ctx.restore();
  }

  // --- Pitman Arm connecting tail bearing T to crankpin K ---
  drawBeam(k.T, k.K, 12, '#1e2228');
  drawBeam(k.T, k.K, 6.5, '#7c8694');

  // --- Heavy Cast-Iron Crank Arm & Counterweight Lobe ---
  ctx.save();
  ctx.translate(GEAR.x, GEAR.y);
  ctx.rotate(k.phi);

  // Arm extending to crankpin (+R_CRANK)
  ctx.fillStyle = '#2d333c';
  ctx.beginPath();
  ctx.roundRect(-18, -14, R_CRANK + 34, 28, 8);
  ctx.fill();
  ctx.strokeStyle = '#687382';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Massive banana-shaped counterweight lobe opposite crankpin
  ctx.fillStyle = '#1b1f25';
  ctx.beginPath();
  ctx.arc(-28, 0, 56, Math.PI * 0.55, Math.PI * 1.45, false);
  ctx.lineTo(-10, -24);
  ctx.lineTo(-10, 24);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ea9a48';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Crankpin boss
  ctx.fillStyle = '#ea9a48';
  ctx.beginPath();
  ctx.arc(R_CRANK, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gearbox shaft cap
  ctx.fillStyle = '#181c21';
  ctx.beginPath();
  ctx.arc(GEAR.x, GEAR.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d99a54';
  ctx.beginPath();
  ctx.arc(GEAR.x, GEAR.y, 6, 0, Math.PI * 2);
  ctx.fill();

  // --- Walking Beam & Curved Horsehead ---
  ctx.save();
  ctx.translate(SADDLE.x, SADDLE.y);
  ctx.rotate(k.theta);

  // Heavy I-beam steel girder
  const bGrad = ctx.createLinearGradient(0, -18, 0, 18);
  bGrad.addColorStop(0, '#6a7482');
  bGrad.addColorStop(0.28, '#383f4a');
  bGrad.addColorStop(0.75, '#20242a');
  bGrad.addColorStop(1, '#14171c');
  ctx.fillStyle = bGrad;
  ctx.beginPath();
  ctx.moveTo(-L_HORSE + 22, -13);
  ctx.lineTo(L_TAIL + 10, -11);
  ctx.lineTo(L_TAIL + 10, 11);
  ctx.lineTo(-L_HORSE + 22, 13);
  ctx.closePath();
  ctx.fill();

  // Top orange safety flange highlight
  ctx.fillStyle = '#ea9a48';
  ctx.fillRect(-L_HORSE + 24, -15, L_HORSE + L_TAIL - 14, 3);

  // Iconic curved Horsehead (solid rounded arc lobe centered on saddle bearing!)
  ctx.fillStyle = '#252a32';
  ctx.beginPath();
  ctx.arc(0, 0, L_HORSE, Math.PI - 0.3, Math.PI + 0.3, false);
  ctx.lineTo(-L_HORSE + 34, -22);
  ctx.lineTo(-L_HORSE + 34, 24);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a6472';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Warm orange safety face along outer arc of horsehead
  ctx.strokeStyle = '#ea9a48';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, L_HORSE, Math.PI - 0.3, Math.PI + 0.3, false);
  ctx.stroke();

  // Tail equalizer bar cap
  ctx.fillStyle = '#ea9a48';
  ctx.beginPath();
  ctx.arc(L_TAIL, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Vertical flexible wire-rope bridle hanging dead straight from horsehead to carrier bar
  ctx.strokeStyle = '#cdd3da';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(WELL_X - 3.5, k.bridleTopY);
  ctx.lineTo(WELL_X - 3.5, k.carrierY);
  ctx.moveTo(WELL_X + 3.5, k.bridleTopY);
  ctx.lineTo(WELL_X + 3.5, k.carrierY);
  ctx.stroke();

  // Carrier bar clamping polished rod
  ctx.fillStyle = '#ea9a48';
  ctx.fillRect(WELL_X - 13, k.carrierY - 4, 26, 8);

  // Central saddle bearing cap
  ctx.fillStyle = '#181c22';
  ctx.beginPath();
  ctx.arc(SADDLE.x, SADDLE.y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ea9a48';
  ctx.beginPath();
  ctx.arc(SADDLE.x, SADDLE.y, 7.5, 0, Math.PI * 2);
  ctx.fill();

  // Mid-stroke annotation highlight beside horsehead arc
  if (p >= 0.25 && p <= 0.78) {
    const a = Math.sin(((p - 0.25) / 0.53) * Math.PI);
    ctx.save();
    ctx.globalAlpha = Math.min(1, a * 1.15);
    ctx.strokeStyle = 'rgba(234, 154, 72, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(SADDLE.x, SADDLE.y, L_HORSE + 12, Math.PI - 0.34, Math.PI + 0.34, false);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

function updateTelemetry(p) {
  const k = solveKinematics(p);
  const deg = (k.theta * 180) / Math.PI;
  const sign = deg >= 0 ? '+' : '';
  outBeam.textContent = `${sign}${deg.toFixed(1)}°`;
  outBpd.textContent = `${Math.round(Math.pow(p, 0.85) * MAX_BPD)} bpd`;
  outTank.textContent = `${Math.round(14 + p * 72)}%`;
  outState.textContent = p < 0.2 ? 'Idle beam' : p < 0.72 ? 'Nodding stroke' : 'Full flow';
  railFill.style.transform = `scaleY(${p.toFixed(4)})`;
}

function render(p) {
  const clamped = Math.max(0, Math.min(1, p));
  const k = solveKinematics(clamped);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#151820';
  ctx.fillRect(0, 0, vw, vh);

  const scale = Math.min(vw / VW, vh / VH);
  const ox = (vw - VW * scale) * 0.5;
  const oy = (vh - VH * scale) * 0.5;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawSkyAndDesert(clamped);
  drawSubsurfaceAndWell(k, clamped);
  drawFlowline(clamped);
  drawPumpRoomAndTank(k, clamped);
  drawPumpjack(k, clamped);

  ctx.restore();
}

const proxy = { p: 0 };

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(1, Math.round(vw * dpr));
  canvas.height = Math.max(1, Math.round(vh * dpr));
  render(proxy.p);
}

async function init() {
  buildLampGlow();
  buildStrataCache();
  await Promise.all([
    document.fonts.load('600 10px "Inter Var"'),
    document.fonts.load('640 38px "Mona Sans Var"'),
  ]);
  resize();
  updateTelemetry(0);

  if (prefersReduced) {
    ScrollTrigger.create({
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        proxy.p = self.progress;
        updateTelemetry(proxy.p);
        render(proxy.p);
      },
    });
  } else {
    gsap.to(proxy, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '.track',
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.6,
      },
      onUpdate: () => {
        updateTelemetry(proxy.p);
        render(proxy.p);
      },
    });
  }

  window.addEventListener('resize', resize, { passive: true });
}

init();
