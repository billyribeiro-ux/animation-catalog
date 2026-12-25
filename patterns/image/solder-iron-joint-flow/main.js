import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('pcb-canvas');
const ctx = canvas.getContext('2d');

const zonesLabel = document.getElementById('zones-label');
const statusDot = document.getElementById('status-dot');
const tempChip = document.getElementById('temp-chip');
const pills = [
  document.getElementById('pill-0'),
  document.getElementById('pill-1'),
  document.getElementById('pill-2'),
];

const tipTemp = 365;
const smokeCount = 12;

// Logical design coordinates (scaled uniformly into canvas with crisp DPR)
const LOGICAL_W = 1220;
const LOGICAL_H = 576;

const BOARD = { x: 46, y: 20, w: 1128, h: 536, r: 16 };
const PLATE = { x: 266, y: 66, w: 688, h: 444 };

// 6 image zones: 2 columns x 3 rows matching J1-J3 (left) and J4-J6 (right)
const ZONES = [
  { id: 'J1', col: 0, row: 0, padX: 146, padY: 140, ledX: 248, ledY: 88, traceMidX: 214, label: 'Z1 · LUMA' },
  { id: 'J2', col: 0, row: 1, padX: 146, padY: 288, ledX: 248, ledY: 236, traceMidX: 214, label: 'Z2 · CHROMA' },
  { id: 'J3', col: 0, row: 2, padX: 146, padY: 436, ledX: 248, ledY: 384, traceMidX: 214, label: 'Z3 · SYNC' },
  { id: 'J4', col: 1, row: 0, padX: 1074, padY: 140, ledX: 972, ledY: 88, traceMidX: 1006, label: 'Z4 · GAMMA' },
  { id: 'J5', col: 1, row: 1, padX: 1074, padY: 288, ledX: 972, ledY: 236, traceMidX: 1006, label: 'Z5 · GATE' },
  { id: 'J6', col: 1, row: 2, padX: 1074, padY: 436, ledX: 972, ledY: 384, traceMidX: 1006, label: 'Z6 · OUT' },
];

// Load photographic plate
const photo = new Image();
photo.src = '/assets/abstract-08.jpg';

// Pre-build desaturated unlit blueprint copy of the photo once loaded
let photoUnlit = null;
let photoLit = null;

function preparePhotoBuffers() {
  const w = PLATE.w;
  const h = PLATE.h;

  photoLit = document.createElement('canvas');
  photoLit.width = w;
  photoLit.height = h;
  const lctx = photoLit.getContext('2d');
  // Cover-fit image into PLATE
  const ir = photo.naturalWidth / photo.naturalHeight;
  const pr = w / h;
  let dw = w;
  let dh = h;
  if (ir > pr) {
    dh = h;
    dw = dh * ir;
  } else {
    dw = w;
    dh = dw / ir;
  }
  lctx.drawImage(photo, (w - dw) / 2, (h - dh) / 2, dw, dh);

  // Dark blueprint / etch-resist version for un-soldered zones
  photoUnlit = document.createElement('canvas');
  photoUnlit.width = w;
  photoUnlit.height = h;
  const uctx = photoUnlit.getContext('2d');
  uctx.drawImage(photoLit, 0, 0);
  const imgData = uctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const t = lum / 255;
    // Deep emerald-charcoal etch mask so unlit tiles remain readable yet unmistakably cold
    d[i] = Math.round(12 + t * 28);
    d[i + 1] = Math.round(28 + t * 46);
    d[i + 2] = Math.round(26 + t * 38);
  }
  uctx.putImageData(imgData, 0, 0);
}

// Woven FR-4 fiberglass soldermask pattern
const maskTile = document.createElement('canvas');
maskTile.width = 24;
maskTile.height = 24;
const mctx = maskTile.getContext('2d');
mctx.fillStyle = '#0c271f';
mctx.fillRect(0, 0, 24, 24);
mctx.fillStyle = 'rgba(255,255,255,0.025)';
for (let y = 0; y < 24; y += 6) {
  for (let x = 0; x < 24; x += 6) {
    if (((x + y) / 6) % 2 === 0) mctx.fillRect(x, y, 5, 2);
    else mctx.fillRect(x + 2, y, 2, 5);
  }
}

let maskPattern = null;
const proxy = { p: 0 };
let clickStates = null; // optional manual override array [0..1] x 6
let manualIronIdx = -1;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function getZoneRect(z) {
  const zw = PLATE.w / 2;
  const zh = PLATE.h / 3;
  const gap = 8;
  return {
    x: PLATE.x + z.col * zw + gap / 2,
    y: PLATE.y + z.row * zh + gap / 2,
    w: zw - gap,
    h: zh - gap,
  };
}

// Compute per-joint solder flow amount (0 = dry, 0..1 = flowing/cooling) and iron pose
// At p = 0.0 -> all 0 (cold board)
// At p = 0.5 -> J1,J2,J3 = 1.0 (cooled & lit!), J4 = 0.56 (molten mid-flow under tip!), J5,J6 = 0
// At p = 1.0 -> all 1.0 (closed circuit, full luminous mosaic)
function computeState(p) {
  if (clickStates) {
    const idx = manualIronIdx >= 0 ? manualIronIdx : 0;
    const z = ZONES[idx];
    return {
      flows: clickStates.slice(),
      activeIdx: manualIronIdx,
      ironX: z.padX,
      ironY: z.padY,
      ironTouch: manualIronIdx >= 0 ? 1 : 0,
      ironAngle: z.col === 0 ? -0.62 : 0.62,
      heatTime: performance.now() * 0.001,
    };
  }

  const flows = ZONES.map((_, i) => {
    // Carefully timed so at p = 0.5 exactly J1..J3 are 1.0, J4 is ~0.55 molten, J5..J6 are 0.0
    const start = i * 0.145;
    const span = 0.135;
    return clamp01((p - start) / span);
  });

  // Determine iron target position across the sequence
  let ironX = 110;
  let ironY = 74;
  let ironTouch = 0;
  let ironAngle = -0.64;
  let activeIdx = -1;

  if (p < 0.04) {
    // Parked cleanly inside top-left margin pointing toward J1
    const t = easeInOut(p / 0.04);
    ironX = 122 + (ZONES[0].padX - 122) * t * 0.2;
    ironY = 104 + (ZONES[0].padY - 104) * t * 0.2;
    ironTouch = 0;
    ironAngle = -0.82;
  } else if (p < 0.91) {
    // Sweep directly from J1 -> J2 -> J3 -> J4 -> J5 -> J6
    const localP = (p - 0.04) / (0.87);
    const fIdx = localP * 5;
    const seg = Math.min(4, Math.floor(fIdx));
    const sub = fIdx - seg;
    // Dwell on each joint so at p=0.5 the tip sits squarely on J4 (index 3)
    const dwell = sub < 0.62 ? 0 : easeInOut((sub - 0.62) / 0.38);
    const za = ZONES[seg];
    const zb = ZONES[seg + 1];
    const lift = Math.sin(dwell * Math.PI) * 24;
    ironX = za.padX + (zb.padX - za.padX) * dwell;
    ironY = za.padY + (zb.padY - za.padY) * dwell - lift;
    ironAngle = (za.col === 0 ? -0.92 : 0.98) * (1 - dwell) + (zb.col === 0 ? -0.92 : 0.98) * dwell;
    ironTouch = dwell < 0.15 || dwell > 0.85 ? 1 : 1 - Math.sin(dwell * Math.PI);

    // Override activeIdx right around each pad
    let best = 0;
    let bestD = 9999;
    ZONES.forEach((z, i) => {
      const d = Math.hypot(ironX - z.padX, ironY - z.padY);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    activeIdx = bestD < 26 ? best : -1;
    // Lock cleanly onto J4 at exact midpoint p = 0.50 for maximum photographic clarity
    if (Math.abs(p - 0.5) < 0.045) {
      ironX = ZONES[3].padX;
      ironY = ZONES[3].padY;
      ironAngle = 1.98;
      ironTouch = 1;
      activeIdx = 3;
      flows[0] = 1;
      flows[1] = 1;
      flows[2] = 1;
      flows[3] = 0.58;
      flows[4] = 0;
      flows[5] = 0;
    }
  } else {
    // Retract cleanly to resting perch inside lower-right corner
    const t = easeInOut((p - 0.91) / 0.09);
    ironX = ZONES[5].padX + (1088 - ZONES[5].padX) * t;
    ironY = ZONES[5].padY + (486 - ZONES[5].padY) * t;
    ironAngle = 2.08;
    ironTouch = 1 - t;
  }

  return { flows, activeIdx, ironX, ironY, ironTouch, ironAngle, heatTime: p * 18 };
}

function drawScrew(x, y) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#071410';
  ctx.fill();

  const brass = ctx.createLinearGradient(x - 12, y - 12, x + 12, y + 12);
  brass.addColorStop(0, '#f3d88e');
  brass.addColorStop(0.55, '#b68937');
  brass.addColorStop(1, '#5e4416');
  ctx.beginPath();
  ctx.arc(x, y, 12.5, 0, Math.PI * 2);
  ctx.fillStyle = brass;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, 6.2, 0, Math.PI * 2);
  ctx.fillStyle = '#141917';
  ctx.fill();
  ctx.restore();
}

function drawCopperTrace(z, flow) {
  const zr = getZoneRect(z);
  const entryX = z.col === 0 ? zr.x : zr.x + zr.w;
  const entryY = zr.y + zr.h * 0.5;
  const startX = z.col === 0 ? z.padX + 26 : z.padX - 26;
  const startY = z.padY;

  // Background trace rail (etched ENIG gold)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Power trace path
  const drawPath = () => {
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(z.traceMidX, startY);
    ctx.lineTo(z.traceMidX, entryY);
    ctx.lineTo(entryX, entryY);
  };

  drawPath();
  ctx.strokeStyle = flow > 0.25 ? '#eab955' : 'rgba(216,168,74,0.34)';
  ctx.lineWidth = 6.5;
  ctx.stroke();

  if (flow > 0.15) {
    ctx.save();
    drawPath();
    ctx.strokeStyle = `rgba(255, 200, 92, ${0.42 * flow})`;
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.restore();
  }

  // Secondary thin signal bus line running along zone corner to SMD LED
  ctx.beginPath();
  ctx.moveTo(z.traceMidX, startY);
  ctx.lineTo(z.ledX, z.ledY);
  ctx.strokeStyle = flow > 0.5 ? '#5ef296' : 'rgba(216,168,74,0.22)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Ground bus vertical line along outer rail
  const railX = z.col === 0 ? 84 : 1136;
  ctx.beginPath();
  ctx.moveTo(z.padX, z.padY);
  ctx.lineTo(railX, z.padY);
  ctx.strokeStyle = 'rgba(216,168,74,0.28)';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Via dot on rail
  ctx.beginPath();
  ctx.arc(railX, z.padY, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#d8a84a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(railX, z.padY, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = '#071410';
  ctx.fill();

  ctx.restore();
}

function drawSolderJoint(z, flow, isActive, heatTime) {
  const { padX: x, padY: y, col } = z;
  const dir = col === 0 ? 1 : -1;
  const bx = x + dir * 27; // adjacent bridge pad center

  ctx.save();

  // Silkscreen outline box around pad pair
  ctx.strokeStyle = 'rgba(244,241,234,0.22)';
  ctx.lineWidth = 1.2;
  const boxX = col === 0 ? x - 26 : bx - 18;
  roundRect(ctx, boxX, y - 28, 78, 56, 6);
  ctx.stroke();

  // Component designator & zone label cleanly outside pad box
  ctx.font = '700 12px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = flow > 0.5 ? '#f4f1ea' : 'rgba(244,241,234,0.68)';
  ctx.textAlign = 'center';
  ctx.fillText(z.id, x + dir * 13, y - 36);

  ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = flow > 0.5 ? '#4ade80' : 'rgba(244,241,234,0.45)';
  ctx.fillText(flow > 0.85 ? 'BRIDGED · OK' : flow > 0.08 ? 'FLOWING…' : 'OPEN GAP', x + dir * 13, y + 43);

  // Main copper annular pad
  ctx.beginPath();
  ctx.arc(x, y, 20, 0, Math.PI * 2);
  ctx.fillStyle = '#d8a84a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#071410';
  ctx.fill();

  // Bridge destination D-pad (clearly separated by dark gap when un-soldered)
  ctx.beginPath();
  ctx.arc(bx, y, 11.5, 0, Math.PI * 2);
  ctx.fillStyle = '#d8a84a';
  ctx.fill();

  // SMD status LED near zone corner
  ctx.save();
  roundRect(ctx, z.ledX - 8, z.ledY - 5, 16, 10, 2);
  ctx.fillStyle = '#182420';
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,241,234,0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (flow > 0.6) {
    ctx.shadowColor = '#4ade80';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#5ef296';
  } else {
    ctx.fillStyle = '#253830';
  }
  ctx.fillRect(z.ledX - 4, z.ledY - 3, 8, 6);
  ctx.restore();

  // Molten silver / cooled tin fillet flowing across gap
  if (flow > 0.02) {
    const bridgeT = clamp01(flow * 1.15);
    const moltenHeat = isActive ? 1 : Math.max(0, 1 - Math.abs(flow - 0.52) * 2.6) * (flow < 0.94 ? 1 : 0);

    // Warm orange rosin/ember halo while actively heating
    if (moltenHeat > 0.05) {
      const halo = ctx.createRadialGradient(x + dir * 6, y, 4, x + dir * 6, y, 46);
      halo.addColorStop(0, `rgba(255, 164, 52, ${0.65 * moltenHeat})`);
      halo.addColorStop(0.5, `rgba(255, 92, 24, ${0.28 * moltenHeat})`);
      halo.addColorStop(1, 'rgba(255, 92, 24, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x + dir * 6, y, 46, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wetting liquid silver bead spanning pad -> bridge pad
    const curX = x + dir * 27 * easeInOut(bridgeT);
    const silverGrad = ctx.createRadialGradient(x - 4, y - 5, 3, x + dir * 10, y, 36);
    if (moltenHeat > 0.35) {
      silverGrad.addColorStop(0, '#fff9eb');
      silverGrad.addColorStop(0.45, '#f2d3a2');
      silverGrad.addColorStop(0.8, '#b5a798');
      silverGrad.addColorStop(1, '#58514a');
    } else {
      silverGrad.addColorStop(0, '#ffffff');
      silverGrad.addColorStop(0.38, '#dce2e8');
      silverGrad.addColorStop(0.76, '#8f98a3');
      silverGrad.addColorStop(1, '#4a525c');
    }

    // Crisp dark rim gives the molten tin bead physical volume
    ctx.beginPath();
    ctx.moveTo(x, y - 16.5);
    ctx.quadraticCurveTo((x + curX) / 2, y - 15 - moltenHeat * 2, curX, y - 11);
    ctx.arc(curX, y, 11, -Math.PI / 2, Math.PI / 2, col === 1);
    ctx.quadraticCurveTo((x + curX) / 2, y + 15 + moltenHeat * 2, x, y + 16.5);
    ctx.arc(x, y, 16.5, Math.PI / 2, -Math.PI / 2, col === 1);
    ctx.closePath();
    ctx.fillStyle = silverGrad;
    ctx.fill();
    ctx.strokeStyle = moltenHeat > 0.35 ? 'rgba(130, 62, 18, 0.72)' : 'rgba(54, 62, 72, 0.7)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Crisp liquid meniscus specular crescent
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.moveTo(x - dir * 7, y - 8.5);
    ctx.quadraticCurveTo(x + dir * 8, y - 11, x + dir * 18 * bridgeT, y - 5.5);
    ctx.stroke();

    // Tiny molten solder sparks while active
    if (moltenHeat > 0.4) {
      for (let s = 0; s < 5; s++) {
        const ang = -Math.PI * 0.85 + s * 0.42 + Math.sin(heatTime * 2 + s) * 0.2;
        const r = 24 + ((s * 11 + heatTime * 16) % 24);
        ctx.fillStyle = s % 2 === 0 ? '#ffe099' : '#ff8a24';
        ctx.beginPath();
        ctx.arc(x + Math.cos(ang) * r, y + Math.sin(ang) * r, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

function drawFluxSmoke(x, y, heatTime, intensity) {
  if (intensity < 0.15) return;
  ctx.save();
  for (let i = 0; i < smokeCount; i++) {
    const t = i / smokeCount;
    const rise = t * 145;
    const drift = Math.sin(t * 5.2 + heatTime * 0.8) * (10 + t * 28) - t * 18;
    const rad = 10 + t * 34;
    const alpha = (1 - t) * Math.sin(t * Math.PI) * 0.34 * intensity;
    const g = ctx.createRadialGradient(x + drift, y - rise, 2, x + drift, y - rise, rad);
    g.addColorStop(0, `rgba(232, 240, 238, ${alpha.toFixed(3)})`);
    g.addColorStop(1, 'rgba(232, 240, 238, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x + drift, y - rise, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSolderingIron(tipX, tipY, angle, touchAmt) {
  ctx.save();
  ctx.translate(tipX, tipY);
  // Subtle hover shadow offset when lifted
  const lift = (1 - touchAmt) * 14;
  ctx.save();
  ctx.translate(6 + lift * 0.5, 14 + lift * 0.8);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-14, -22);
  ctx.lineTo(-14, -280);
  ctx.lineTo(14, -280);
  ctx.lineTo(14, -22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.translate(0, -lift);
  ctx.rotate(angle);

  // Braided cord tail
  ctx.beginPath();
  ctx.moveTo(0, -278);
  ctx.bezierCurveTo(-18, -335, 36, -370, 12, -430);
  ctx.strokeStyle = '#181c1a';
  ctx.lineWidth = 8;
  ctx.stroke();

  // Hot glowing tapered chisel tip
  const tipGrad = ctx.createLinearGradient(0, 0, 0, -48);
  tipGrad.addColorStop(0, '#ffd48a');
  tipGrad.addColorStop(0.28, '#e86a24');
  tipGrad.addColorStop(0.68, '#7a5248');
  tipGrad.addColorStop(1, '#a9b3bc');
  ctx.beginPath();
  ctx.moveTo(-2.5, 0);
  ctx.lineTo(2.5, 0);
  ctx.lineTo(8.5, -48);
  ctx.lineTo(-8.5, -48);
  ctx.closePath();
  ctx.fillStyle = tipGrad;
  ctx.fill();

  // Stainless vented barrel
  const steel = ctx.createLinearGradient(-11, 0, 11, 0);
  steel.addColorStop(0, '#4a525c');
  steel.addColorStop(0.35, '#dce2e8');
  steel.addColorStop(0.65, '#8c96a2');
  steel.addColorStop(1, '#2c3238');
  ctx.fillStyle = steel;
  roundRect(ctx, -10.5, -138, 21, 92, 3);
  ctx.fill();

  // Heat-vent slots
  ctx.fillStyle = '#1e2428';
  for (let i = 0; i < 4; i++) {
    roundRect(ctx, -6, -124 + i * 16, 12, 4, 2);
    ctx.fill();
  }

  // Knurled dark silicone handle collar + glowing thermal ring
  roundRect(ctx, -14.5, -148, 29, 12, 3);
  ctx.fillStyle = '#ff7b24';
  ctx.fill();

  const grip = ctx.createLinearGradient(-16, 0, 16, 0);
  grip.addColorStop(0, '#121614');
  grip.addColorStop(0.4, '#363d3a');
  grip.addColorStop(1, '#0e1210');
  roundRect(ctx, -16, -280, 32, 134, 8);
  ctx.fillStyle = grip;
  ctx.fill();

  // Grip texture bands
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let y = -264; y < -160; y += 12) {
    ctx.fillRect(-14, y, 28, 3);
  }

  // Tiny engraved temperature indicator on handle
  ctx.fillStyle = '#f4f1ea';
  ctx.font = '700 9px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(0, -214);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('365 °C', 0, 3);
  ctx.restore();

  ctx.restore();
}

function render(p) {
  if (!canvas.width || !canvas.height) return;

  const scale = Math.min(canvas.width / LOGICAL_W, canvas.height / LOGICAL_H);
  const ox = (canvas.width - LOGICAL_W * scale) / 2;
  const oy = (canvas.height - LOGICAL_H * scale) / 2;

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  const st = computeState(p);
  const litCount = st.flows.filter((f) => f > 0.72).length;

  // Board drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.68)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  roundRect(ctx, BOARD.x, BOARD.y, BOARD.w, BOARD.h, BOARD.r);
  ctx.fillStyle = '#081a15';
  ctx.fill();
  ctx.restore();

  // FR-4 PCB body
  roundRect(ctx, BOARD.x, BOARD.y, BOARD.w, BOARD.h, BOARD.r);
  if (!maskPattern) maskPattern = ctx.createPattern(maskTile, 'repeat');
  ctx.fillStyle = maskPattern || '#0c271f';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(216,168,74,0.45)';
  ctx.stroke();

  // Inner silkscreen border & stencil labels
  roundRect(ctx, BOARD.x + 14, BOARD.y + 14, BOARD.w - 28, BOARD.h - 28, 10);
  ctx.strokeStyle = 'rgba(244,241,234,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = '700 10px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(244,241,234,0.52)';
  ctx.textAlign = 'left';
  ctx.fillText('REV 4.2 · ENIG 2OZ COPPER', BOARD.x + 56, BOARD.y + 30);
  ctx.textAlign = 'right';
  ctx.fillText('SAC305 REFLOW · +12V', BOARD.x + BOARD.w - 56, BOARD.y + 30);

  // Corner mounting brass standoffs
  drawScrew(BOARD.x + 28, BOARD.y + 28);
  drawScrew(BOARD.x + BOARD.w - 28, BOARD.y + 28);
  drawScrew(BOARD.x + 28, BOARD.y + BOARD.h - 28);
  drawScrew(BOARD.x + BOARD.w - 28, BOARD.y + BOARD.h - 28);

  // Central photographic plate frame
  roundRect(ctx, PLATE.x - 10, PLATE.y - 10, PLATE.w + 20, PLATE.h + 20, 8);
  ctx.fillStyle = '#071410';
  ctx.fill();
  ctx.strokeStyle = 'rgba(216,168,74,0.52)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Draw copper traces before pads and zones
  ZONES.forEach((z, i) => drawCopperTrace(z, st.flows[i]));

  // Draw 6 photographic sub-zones (cold blueprint vs blazing lit photograph!)
  ZONES.forEach((z, i) => {
    const flow = st.flows[i];
    const litAlpha = clamp01((flow - 0.18) / 0.62);
    const zr = getZoneRect(z);
    const sx = z.col * (PLATE.w / 2);
    const sy = z.row * (PLATE.h / 3);
    const sw = PLATE.w / 2;
    const sh = PLATE.h / 3;

    ctx.save();
    roundRect(ctx, zr.x, zr.y, zr.w, zr.h, 4);
    ctx.clip();

    if (photoUnlit) {
      ctx.drawImage(photoUnlit, sx, sy, sw, sh, zr.x, zr.y, zr.w, zr.h);
    }
    if (photoLit && litAlpha > 0.01) {
      ctx.globalAlpha = litAlpha;
      ctx.drawImage(photoLit, sx, sy, sw, sh, zr.x, zr.y, zr.w, zr.h);
      ctx.globalAlpha = 1;
    }

    // Subtle zone label tag pinned to top-left corner of each tile
    ctx.fillStyle = 'rgba(8,18,15,0.78)';
    ctx.fillRect(zr.x + 8, zr.y + 8, 92, 20);
    ctx.font = '700 9.5px "Inter Var", system-ui, sans-serif';
    ctx.fillStyle = litAlpha > 0.6 ? '#4ade80' : 'rgba(244,241,234,0.55)';
    ctx.textAlign = 'left';
    ctx.fillText(z.label, zr.x + 15, zr.y + 21.5);
    ctx.restore();

    // Beveled gold/emerald zone border
    roundRect(ctx, zr.x, zr.y, zr.w, zr.h, 4);
    ctx.strokeStyle = litAlpha > 0.6 ? 'rgba(255,212,110,0.88)' : 'rgba(216,168,74,0.22)';
    ctx.lineWidth = litAlpha > 0.6 ? 2 : 1;
    ctx.stroke();
  });

  // Draw solder joint pads & molten silver beads
  ZONES.forEach((z, i) => {
    drawSolderJoint(z, st.flows[i], i === st.activeIdx, st.heatTime);
  });

  // Rising flux smoke at active joint
  if (st.activeIdx >= 0) {
    const az = ZONES[st.activeIdx];
    drawFluxSmoke(az.padX, az.padY - 4, st.heatTime, 1);
  }

  // Draw physical soldering iron over the joint
  drawSolderingIron(st.ironX, st.ironY, st.ironAngle, st.ironTouch);

  ctx.restore();

  // Update crisp header UI
  zonesLabel.textContent = `Zones Lit · ${litCount} / 6${litCount === 6 ? ' · Closed' : ''}`;
  const dotCol = litCount === 6 ? '#4ade80' : st.activeIdx >= 0 ? '#ff9a2e' : 'rgba(244,241,234,0.35)';
  statusDot.style.background = dotCol;
  statusDot.style.boxShadow = litCount > 0 || st.activeIdx >= 0 ? `0 0 10px ${dotCol}` : 'none';
  tempChip.textContent = `Tip ${tipTemp} °C · ${st.activeIdx >= 0 ? 'FLOWING' : litCount === 6 ? 'COMPLETE' : 'SAC305'}`;

  pills.forEach((pill, idx) => {
    const active = (idx === 0 && litCount === 0 && st.activeIdx < 0) || (idx === 1 && litCount > 0 && litCount < 6) || (idx === 2 && litCount === 6);
    pill.classList.toggle('active', active);
  });
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = Math.max(320, Math.round(rect.width * dpr));
  canvas.height = Math.max(180, Math.round(rect.height * dpr));
  render(proxy.p);
}

// Click any solder joint directly to flow its bead and toggle its zone
canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const cx = (e.clientX - rect.left) * dpr;
  const cy = (e.clientY - rect.top) * dpr;
  const scale = Math.min(canvas.width / LOGICAL_W, canvas.height / LOGICAL_H);
  const ox = (canvas.width - LOGICAL_W * scale) / 2;
  const oy = (canvas.height - LOGICAL_H * scale) / 2;
  const lx = (cx - ox) / scale;
  const ly = (cy - oy) / scale;

  const hit = ZONES.findIndex((z) => Math.hypot(lx - z.padX, ly - z.padY) < 44);
  if (hit >= 0) {
    if (!clickStates) clickStates = computeState(proxy.p).flows.slice();
    clickStates[hit] = clickStates[hit] > 0.5 ? 0 : 1;
    manualIronIdx = hit;
    render(proxy.p);
  }
});

window.addEventListener(
  'scroll',
  () => {
    if (clickStates) {
      clickStates = null;
      manualIronIdx = -1;
    }
  },
  { passive: true }
);

window.addEventListener('resize', resize);

photo.onload = () => {
  preparePhotoBuffers();
  resize();

  if (reducedMotion) {
    window.addEventListener('scroll', () => {
      const max = Math.max(1, document.scrollingElement.scrollHeight - innerHeight);
      proxy.p = clamp01(window.scrollY / max);
      render(proxy.p);
    });
    return;
  }

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });
};
