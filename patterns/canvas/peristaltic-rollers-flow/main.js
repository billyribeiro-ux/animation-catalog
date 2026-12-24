import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const ROLLER_COUNT = 3;
const MAX_FLOW = 48.0;
const TUBE_SAMPLES = 96;
const BOLUS_BRIGHTNESS = 1.0;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d', { alpha: false });

const elFlow = document.getElementById('val-flow');
const elRpm = document.getElementById('val-rpm');
const elOcc = document.getElementById('val-occ');
const elVol = document.getElementById('val-vol');
const elPhaseDot = document.getElementById('phase-dot');
const elPhaseLabel = document.getElementById('phase-label');
const elProgress = document.getElementById('progress-fill');

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

let W = 1280;
let H = 720;
let dpr = 1;

let grainTile = null;
let glowCoral = null;
let glowWarm = null;
let glowCool = null;

// Pre-allocated sample buffers for curved silicone lumen
const outerPts = Array.from({ length: TUBE_SAMPLES + 1 }, () => ({ x: 0, y: 0 }));
const innerPts = Array.from({ length: TUBE_SAMPLES + 1 }, () => ({ x: 0, y: 0 }));
const centerPts = Array.from({ length: TUBE_SAMPLES + 1 }, () => ({ x: 0, y: 0, fill: 0, squeeze: 0, ang: 0 }));

function clamp(x, a, b) {
  return x < a ? a : x > b ? b : x;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function wrapAngleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function makeGlow(size, inner, mid, outer) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const r = size * 0.5;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.45, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function buildAssets() {
  grainTile = document.createElement('canvas');
  grainTile.width = 160;
  grainTile.height = 160;
  const ng = grainTile.getContext('2d');
  const img = ng.createImageData(160, 160);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const k = i >> 2;
    const h = Math.sin(k * 12.9898 + 91.11) * 43758.5453;
    const v = 128 + ((h - Math.floor(h)) - 0.5) * 32;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v + 2;
    d[i + 3] = 18;
  }
  ng.putImageData(img, 0, 0);

  glowCoral = makeGlow(256, 'rgba(255,112,72,0.85)', 'rgba(255,74,42,0.28)', 'rgba(255,74,42,0)');
  glowWarm = makeGlow(256, 'rgba(255,214,158,0.8)', 'rgba(255,126,64,0.28)', 'rgba(255,126,64,0)');
  glowCool = makeGlow(256, 'rgba(130,162,196,0.4)', 'rgba(84,112,142,0.12)', 'rgba(84,112,142,0)');
}

function computeState(p) {
  // Occlusion engages smoothly from 0 at rest to 100% by p=0.22
  const engage = smoothstep(0.05, 0.22, p);
  // Rotor speed ramps smoothly
  const speedNorm = smoothstep(0.08, 0.96, p);
  const rpm = speedNorm * 120;
  const flow = speedNorm * MAX_FLOW;
  // Total rotor rotation angle (clockwise around top arc)
  const theta = -0.35 + Math.pow(speedNorm, 1.38) * Math.PI * 2.55;
  // Fluid fill progression along the tube (0=inlet stub only, 0.62=bolus in arc+start outlet, 1=full pulsed discharge)
  const prime = smoothstep(0.08, 0.54, p);
  const pulseMode = smoothstep(0.56, 0.95, p);
  // Delivered volume into right graduated cylinder (mL)
  const deliveredMl = Math.round(smoothstep(0.32, 1.0, p) * 92);
  // Inlet reservoir level lowers gently as volume is pumped
  const inletLevel = lerp(0.86, 0.28, smoothstep(0.18, 1.0, p));

  return { p, engage, speedNorm, rpm, flow, theta, prime, pulseMode, deliveredMl, inletLevel };
}

function updateHud(st) {
  elFlow.textContent = `${st.flow.toFixed(1)} mL/m`;
  elRpm.textContent = `${Math.round(st.rpm)} RPM`;
  elOcc.textContent = `${Math.round(st.engage * 100)}%`;
  elVol.textContent = `${st.deliveredMl} mL`;
  elProgress.style.transform = `scaleX(${st.p.toFixed(4)})`;

  if (st.p < 0.22) {
    elPhaseLabel.textContent = 'Standby · Idle tube';
    elPhaseDot.style.background = '#7e92a6';
  } else if (st.p < 0.72) {
    elPhaseLabel.textContent = 'Engaged · Rolling pinch';
    elPhaseDot.style.background = '#ff5e3a';
  } else {
    elPhaseLabel.textContent = 'Peak flow · Pulsed bolus';
    elPhaseDot.style.background = '#ffb27a';
  }
}

function drawStudioBackground(st, cx, cy, R) {
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0e1115');
  bg.addColorStop(0.55, '#13171c');
  bg.addColorStop(1, st.p > 0.5 ? '#1c1514' : '#101419');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle radial brushed backdrop glow behind stator
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gs = R * 4.4;
  ctx.globalAlpha = lerp(0.28, 0.42, st.speedNorm);
  ctx.drawImage(st.engage > 0.1 ? glowCoral : glowCool, cx - gs * 0.5, cy - gs * 0.5, gs, gs);
  ctx.restore();

  // Horizontal lab bench line beneath vessels and pump base
  const floorY = cy + R * 1.48;
  const fGrad = ctx.createLinearGradient(0, floorY, 0, H);
  fGrad.addColorStop(0, '#1e232a');
  fGrad.addColorStop(0.25, '#14171c');
  fGrad.addColorStop(1, '#0b0d10');
  ctx.fillStyle = fGrad;
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.fillStyle = st.engage > 0.15
    ? `rgba(255, 118, 78, ${lerp(0.16, 0.34, st.speedNorm)})`
    : 'rgba(150, 174, 198, 0.18)';
  ctx.fillRect(0, floorY, W, 2);

  // Subtle precision bench marks
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let x = Math.round(W * 0.35); x < W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, floorY);
    ctx.stroke();
  }
  return floorY;
}

function drawVessels(st, cx, cy, R, floorY) {
  // Supply reservoir bottle (left of horseshoe stator)
  const inW = R * 0.56;
  const inH = R * 1.18;
  const inX = cx - R * 2.18;
  const inY = floorY - inH;

  // Outlet graduated cylinder (right of horseshoe stator with generous horizontal bolus sight-glass)
  const outW = R * 0.54;
  const outH = R * 1.38;
  const outX = cx + R * 1.88;
  const outY = floorY - outH;

  // Shadows
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(inX + inW * 0.5, floorY + 5, inW * 0.62, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(outX + outW * 0.5, floorY + 5, outW * 0.64, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- SUPPLY RESERVOIR ---
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(inX, inY, inW, inH, 8);
  ctx.fillStyle = 'rgba(24, 30, 38, 0.56)';
  ctx.fill();
  ctx.clip();

  // Coral fluid inside supply bottle
  const fillH = inH * st.inletLevel;
  const fy = inY + inH - fillH;
  const fGrad = ctx.createLinearGradient(inX, fy, inX + inW, floorY);
  fGrad.addColorStop(0, '#ff7f54');
  fGrad.addColorStop(0.55, '#e8472b');
  fGrad.addColorStop(1, '#8c2214');
  ctx.fillStyle = fGrad;
  ctx.fillRect(inX, fy, inW, fillH);

  // Meniscus rim
  ctx.fillStyle = 'rgba(255, 224, 198, 0.65)';
  ctx.fillRect(inX, fy - 1.5, inW, 3);
  ctx.restore();

  // Bottle outline & glass specular stripe
  ctx.strokeStyle = 'rgba(205, 220, 232, 0.38)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(inX, inY, inW, inH, 8);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(inX + 8, inY + 12, 5, inH - 24);

  // Bottle cap + label
  ctx.fillStyle = '#262d36';
  ctx.fillRect(inX + inW * 0.16, inY - 12, inW * 0.68, 12);
  ctx.fillStyle = 'rgba(235, 240, 244, 0.58)';
  ctx.font = '600 9.5px "Inter Var"';
  ctx.textAlign = 'center';
  ctx.fillText('SUPPLY', inX + inW * 0.5, floorY + 20);

  // --- OUTLET GRADUATED VESSEL ---
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(outX, outY, outW, outH, [4, 4, 8, 8]);
  ctx.fillStyle = 'rgba(24, 30, 38, 0.56)';
  ctx.fill();
  ctx.clip();

  const outLevel = clamp(st.deliveredMl / 105, 0, 0.94);
  if (outLevel > 0.01) {
    const oFillH = outH * outLevel;
    const oy = outY + outH - oFillH;
    const oGrad = ctx.createLinearGradient(outX, oy, outX + outW, floorY);
    oGrad.addColorStop(0, '#ff9868');
    oGrad.addColorStop(0.38, '#ff5330');
    oGrad.addColorStop(1, '#9e2315');
    ctx.fillStyle = oGrad;
    ctx.fillRect(outX, oy, outW, oFillH);

    // Energized curved meniscus dome during pulsed high flow
    ctx.fillStyle = 'rgba(255, 224, 190, 0.78)';
    ctx.beginPath();
    ctx.ellipse(outX + outW * 0.5, oy, outW * 0.5, 4 + st.pulseMode * 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rising entrained micro-bubbles inside receiving column
    const bubCount = st.pulseMode > 0.15 ? 14 : 5;
    for (let i = 0; i < bubCount; i++) {
      const bx = outX + 10 + ((i * 29) % (outW - 20));
      const by = oy + 12 + (((i * 41) + st.p * 180) % Math.max(12, oFillH - 18));
      ctx.fillStyle = 'rgba(255,232,212,0.52)';
      ctx.beginPath();
      ctx.arc(bx, by, 1.5 + (i % 3) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Graduated volume ticks along glass wall
  ctx.strokeStyle = 'rgba(220, 232, 240, 0.34)';
  ctx.lineWidth = 1;
  ctx.fillStyle = 'rgba(220, 232, 240, 0.52)';
  ctx.font = '500 8.5px "Inter Var"';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let m = 20; m <= 100; m += 20) {
    const yy = outY + outH - (m / 105) * outH;
    ctx.beginPath();
    ctx.moveTo(outX + outW - 10, yy);
    ctx.lineTo(outX + outW, yy);
    ctx.stroke();
    ctx.fillText(String(m), outX + outW - 13, yy);
  }

  ctx.strokeStyle = st.pulseMode > 0.4
    ? 'rgba(255, 168, 128, 0.58)'
    : 'rgba(205, 220, 232, 0.38)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(outX, outY, outW, outH, [4, 4, 8, 8]);
  ctx.stroke();

  // Glass base flange
  ctx.fillStyle = '#262d36';
  ctx.fillRect(outX - 6, floorY - 6, outW + 12, 8);
  ctx.fillStyle = 'rgba(235, 240, 244, 0.58)';
  ctx.font = '600 9.5px "Inter Var"';
  ctx.textAlign = 'center';
  ctx.fillText('OUTLET mL', outX + outW * 0.5, floorY + 20);

  return {
    inletPortX: inX + inW,
    inletPortY: cy + R * 0.62,
    outletPortX: outX,
    outletPortY: cy + R * 0.42,
  };
}

function drawTubeAndRollers(st, cx, cy, R, floorY, ports) {
  const tubeThick = Math.max(20, R * 0.22);
  const statorOuterR = R + tubeThick + 22;
  const statorWallR = R + tubeThick * 0.56;

  // Pump pedestal mount resting cleanly on the bench
  ctx.fillStyle = '#1b2027';
  ctx.beginPath();
  ctx.roundRect(cx - R * 0.88, cy + R * 0.6, R * 1.76, floorY - (cy + R * 0.6), 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Machined horseshoe aluminum stator housing (spanning upper ~216° arc around rotor)
  const arcStart = Math.PI * 0.88; // lower-left inlet
  const arcEnd = Math.PI * 2.12;   // lower-right outlet (clockwise through top!)

  ctx.save();
  // Outer milled body
  ctx.beginPath();
  ctx.arc(cx, cy, statorOuterR, arcStart - 0.14, arcEnd + 0.14, false);
  ctx.arc(cx, cy, statorWallR + 2, arcEnd + 0.14, arcStart - 0.14, true);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(cx - statorOuterR, cy - statorOuterR, cx + statorOuterR, cy + statorOuterR);
  bodyGrad.addColorStop(0, '#5a6672');
  bodyGrad.addColorStop(0.28, '#363f48');
  bodyGrad.addColorStop(0.62, '#222830');
  bodyGrad.addColorStop(1, '#3e4752');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.strokeStyle = st.speedNorm > 0.35
    ? `rgba(255, 168, 128, ${lerp(0.24, 0.58, st.speedNorm)})`
    : 'rgba(210, 224, 236, 0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Machined socket-head flange bolts along the stator housing
  for (let i = 0; i <= 5; i++) {
    const ba = lerp(arcStart - 0.04, arcEnd + 0.04, i / 5);
    const br = (statorOuterR + statorWallR) * 0.5 + 2;
    const bx = cx + Math.cos(ba) * br;
    const by = cy + Math.sin(ba) * br;
    ctx.fillStyle = '#15191f';
    ctx.beginPath();
    ctx.arc(bx, by, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,232,240,0.42)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();

  // Inner dark recessed cavity behind the rotor
  ctx.beginPath();
  ctx.arc(cx, cy, statorWallR + 1, 0, Math.PI * 2);
  ctx.fillStyle = '#101418';
  ctx.fill();

  // Roller angular positions
  const rollerAngles = [];
  for (let i = 0; i < ROLLER_COUNT; i++) {
    rollerAngles.push(st.theta + (i * Math.PI * 2) / ROLLER_COUNT);
  }

  // Exact curved lumen anchor points where silicone tubing meets stator ends
  const midStartX = cx + Math.cos(arcStart) * (statorWallR - tubeThick * 0.5);
  const midStartY = cy + Math.sin(arcStart) * (statorWallR - tubeThick * 0.5);
  const midEndX = cx + Math.cos(arcEnd) * (statorWallR - tubeThick * 0.5);
  const midEndY = cy + Math.sin(arcEnd) * (statorWallR - tubeThick * 0.5);

  // Brass bulkhead fittings on supply & outlet vessel walls
  ctx.fillStyle = '#c89b52';
  ctx.fillRect(ports.inletPortX - 2, ports.inletPortY - tubeThick * 0.56, 12, tubeThick * 1.12);
  ctx.fillRect(ports.outletPortX - 10, ports.outletPortY - tubeThick * 0.56, 12, tubeThick * 1.12);

  // --- INLET SILICONE TUBE (seamless horizontal-to-arc connection!) ---
  drawPipeSegment(
    ports.inletPortX + 8,
    ports.inletPortY,
    midStartX,
    midStartY,
    tubeThick,
    st.engage > 0.08 ? 1.0 : 0.92,
    st.p,
    false
  );

  // --- OUTLET SILICONE TUBE (wide horizontal sight-glass for pulsing coral boluses!) ---
  drawPipeSegment(
    midEndX,
    midEndY,
    ports.outletPortX - 8,
    ports.outletPortY,
    tubeThick,
    st.p < 0.2 ? 0 : smoothstep(0.24, 0.56, st.p),
    st.p,
    st.pulseMode > 0.2
  );

  // --- CURVED PINCHED SILICONE TUBE AROUND STATOR TRACK ---
  const pinchSpan = 0.34;
  for (let i = 0; i <= TUBE_SAMPLES; i++) {
    const f = i / TUBE_SAMPLES;
    const ang = lerp(arcStart, arcEnd, f);

    // Closest active roller determines local occlusion squeeze
    let maxSqueeze = 0;
    let aheadBoost = 0;
    for (let r = 0; r < ROLLER_COUNT; r++) {
      const diff = wrapAngleDiff(ang, rollerAngles[r]);
      const absD = Math.abs(diff);
      if (absD < pinchSpan) {
        const s = Math.pow(Math.cos((absD / pinchSpan) * Math.PI * 0.5), 1.4);
        if (s > maxSqueeze) maxSqueeze = s;
      }
      // Bolus pressure peaks immediately ahead (clockwise +) of each roller
      if (diff > 0.18 && diff < 1.12) {
        const peak = Math.sin(((diff - 0.18) / 0.94) * Math.PI);
        if (peak > aheadBoost) aheadBoost = peak;
      }
    }

    const squeeze = maxSqueeze * st.engage;
    // Slight outward bulge of pressurized bolus ahead of pinch
    const bulge = aheadBoost * st.engage * 5.2;
    const lumenThickness = Math.max(0.5, tubeThick * (1 - squeeze * 0.96) + bulge);

    const rOut = statorWallR - 1;
    const rIn = rOut - lumenThickness;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);

    outerPts[i].x = cx + cosA * rOut;
    outerPts[i].y = cy + sinA * rOut;
    innerPts[i].x = cx + cosA * rIn;
    innerPts[i].y = cy + sinA * rIn;
    centerPts[i].x = cx + cosA * ((rOut + rIn) * 0.5);
    centerPts[i].y = cy + sinA * ((rOut + rIn) * 0.5);
    centerPts[i].ang = ang;
    centerPts[i].squeeze = squeeze;

    // Fluid fill fraction along horseshoe arc:
    // Stop 0: only first 24% passive; Stop 1: fills across to exit; Stop 2: 100% rich pulsed coral
    const front = lerp(0.24, 1.12, smoothstep(0.06, 0.52, st.p));
    centerPts[i].fill = f < front ? clamp(1 - squeeze * 0.98, 0, 1) * (0.62 + aheadBoost * st.engage * 0.48) : 0;
  }

  // Draw silicone tube outer casing
  ctx.beginPath();
  for (let i = 0; i <= TUBE_SAMPLES; i++) {
    if (i === 0) ctx.moveTo(outerPts[i].x, outerPts[i].y);
    else ctx.lineTo(outerPts[i].x, outerPts[i].y);
  }
  for (let i = TUBE_SAMPLES; i >= 0; i--) {
    ctx.lineTo(innerPts[i].x, innerPts[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(218, 232, 244, 0.16)';
  ctx.fill();

  // Draw glowing fluid bolus pockets inside the silicone lumen
  for (let i = 0; i < TUBE_SAMPLES; i++) {
    const c0 = centerPts[i];
    const c1 = centerPts[i + 1];
    const avgFill = (c0.fill + c1.fill) * 0.5;
    if (avgFill < 0.04) continue;

    ctx.beginPath();
    ctx.moveTo(outerPts[i].x, outerPts[i].y);
    ctx.lineTo(outerPts[i + 1].x, outerPts[i + 1].y);
    ctx.lineTo(innerPts[i + 1].x, innerPts[i + 1].y);
    ctx.lineTo(innerPts[i].x, innerPts[i].y);
    ctx.closePath();

    const heat = clamp(avgFill * BOLUS_BRIGHTNESS, 0, 1);
    const r = Math.round(lerp(185, 255, heat));
    const g = Math.round(lerp(56, 134, heat));
    const b = Math.round(lerp(42, 76, heat));
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${lerp(0.5, 0.96, avgFill)})`;
    ctx.fill();
  }

  // Additive highlight bloom on pressurized bolus crests
  if (st.engage > 0.15) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 4; i < TUBE_SAMPLES - 4; i += 6) {
      const c = centerPts[i];
      if (c.fill > 0.86) {
        const gs = tubeThick * (1.8 + st.pulseMode * 0.7);
        ctx.globalAlpha = 0.22 * st.engage;
        ctx.drawImage(glowWarm, c.x - gs * 0.5, c.y - gs * 0.5, gs, gs);
      }
    }
    ctx.restore();
  }

  // Crisp translucent silicone wall edges (shows pinch seam sharply!)
  ctx.beginPath();
  for (let i = 0; i <= TUBE_SAMPLES; i++) {
    if (i === 0) ctx.moveTo(outerPts[i].x, outerPts[i].y);
    else ctx.lineTo(outerPts[i].x, outerPts[i].y);
  }
  ctx.strokeStyle = 'rgba(240, 246, 252, 0.56)';
  ctx.lineWidth = 2.1;
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i <= TUBE_SAMPLES; i++) {
    if (i === 0) ctx.moveTo(innerPts[i].x, innerPts[i].y);
    else ctx.lineTo(innerPts[i].x, innerPts[i].y);
  }
  ctx.strokeStyle = 'rgba(245, 250, 255, 0.76)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Suspended translucent tracer beads riding inside active fluid boluses
  if (st.engage > 0.12) {
    for (let i = 0; i < TUBE_SAMPLES; i += 5) {
      const c = centerPts[i];
      if (c.fill < 0.35 || c.squeeze > 0.3) continue;
      ctx.fillStyle = `rgba(255, 242, 224, ${0.42 + c.fill * 0.45})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 2.2 + (i % 2) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- CURVED MOTION SWEEP ARCS BEHIND ROTOR (Stop 1 & Stop 2) ---
  if (st.speedNorm > 0.12) {
    ctx.save();
    for (let i = 0; i < ROLLER_COUNT; i++) {
      const head = rollerAngles[i];
      const span = lerp(0.28, 1.05, st.speedNorm);
      ctx.strokeStyle = `rgba(255, 148, 92, ${st.speedNorm * 0.42})`;
      ctx.lineWidth = lerp(2.5, 6, st.speedNorm);
      ctx.beginPath();
      ctx.arc(cx, cy, R - tubeThick * 0.32, head - span, head);
      ctx.stroke();
    }
    ctx.restore();
  }

  // --- 3-ARM STAINLESS ROTOR & ROLLERS ---
  const rollerR = Math.max(16, tubeThick * 0.92);
  // Retract rollers gently inward during idle standby so tube looks unmistakably round/unsqueezed
  const rollerOrbit = lerp(statorWallR - tubeThick - rollerR - 7, statorWallR - rollerR - 2.5, st.engage);

  // Rotor triangular hub spider
  ctx.save();
  for (let i = 0; i < ROLLER_COUNT; i++) {
    const a = rollerAngles[i];
    const rx = cx + Math.cos(a) * rollerOrbit;
    const ry = cy + Math.sin(a) * rollerOrbit;

    // Brushed steel arm
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    const armGrad = ctx.createLinearGradient(0, -14, 0, 14);
    armGrad.addColorStop(0, '#5a6672');
    armGrad.addColorStop(0.45, '#c2ccd6');
    armGrad.addColorStop(1, '#343c44');
    ctx.fillStyle = armGrad;
    ctx.beginPath();
    ctx.roundRect(0, -14, rollerOrbit, 28, 10);
    ctx.fill();
    ctx.restore();

    // Roller outer neoprene/steel contact drum
    const rGrad = ctx.createRadialGradient(rx - rollerR * 0.25, ry - rollerR * 0.28, 2, rx, ry, rollerR);
    rGrad.addColorStop(0, '#dfe7ee');
    rGrad.addColorStop(0.48, '#8592a0');
    rGrad.addColorStop(0.84, '#363f4a');
    rGrad.addColorStop(1, '#1d2228');
    ctx.beginPath();
    ctx.arc(rx, ry, rollerR, 0, Math.PI * 2);
    ctx.fillStyle = rGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Brass bearing hub inside roller
    ctx.beginPath();
    ctx.arc(rx, ry, rollerR * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = st.engage > 0.1 ? '#f2ae5c' : '#96a4b4';
    ctx.fill();
    ctx.fillStyle = '#201812';
    ctx.beginPath();
    ctx.arc(rx, ry, rollerR * 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Contact pinch compression spark line on active rollers inside the stator arc
    const inArc = wrapAngleDiff(a, (arcStart + arcEnd) * 0.5);
    if (st.engage > 0.45 && Math.abs(inArc) < (arcEnd - arcStart) * 0.5) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255, 224, 180, ${st.engage * 0.72})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(rx, ry, rollerR + 2, a - 0.55, a + 0.55);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();

  // Central rotor shaft & indicator arrow
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(24, R * 0.24), 0, Math.PI * 2);
  const hubGrad = ctx.createRadialGradient(cx - 6, cy - 8, 2, cx, cy, R * 0.26);
  hubGrad.addColorStop(0, '#eef3f7');
  hubGrad.addColorStop(0.55, '#687482');
  hubGrad.addColorStop(1, '#262d35');
  ctx.fillStyle = hubGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Rotating index notch on central shaft
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(st.theta);
  ctx.fillStyle = st.engage > 0.1 ? '#ff6a42' : '#96a8ba';
  ctx.fillRect(6, -2.5, Math.max(12, R * 0.13), 5);
  ctx.restore();
}

function drawPipeSegment(x0, y0, x1, y1, thickness, fillAmount, p, pulsedPackets) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const half = thickness * 0.5;

  // Translucent silicone tube body
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0 + nx * half, y0 + ny * half);
  ctx.lineTo(x1 + nx * half, y1 + ny * half);
  ctx.lineTo(x1 - nx * half, y1 - ny * half);
  ctx.lineTo(x0 - nx * half, y0 - ny * half);
  ctx.closePath();
  ctx.fillStyle = 'rgba(210, 224, 238, 0.13)';
  ctx.fill();

  if (fillAmount > 0.02) {
    if (pulsedPackets) {
      // Base continuous warm fluid stream
      ctx.fillStyle = 'rgba(220, 62, 36, 0.42)';
      ctx.fill();

      // Distinct bulging pressurized coral boluses surging along the outlet tube!
      const packetCount = 3;
      for (let k = 0; k < packetCount; k++) {
        const t = ((k / packetCount) + p * 1.45) % 1;
        const px = lerp(x0, x1, t);
        const py = lerp(y0, y1, t);
        const ang = Math.atan2(dy, dx);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);

        const pw = Math.min(48, len * 0.24);
        const ph = half * 1.34;
        const pGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, pw);
        pGrad.addColorStop(0, '#ffd4a2');
        pGrad.addColorStop(0.38, '#ff683e');
        pGrad.addColorStop(1, 'rgba(255, 78, 38, 0)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, pw, ph, 0, 0, Math.PI * 2);
        ctx.fill();

        // Bright shock-ring leading edge on bolus packet
        ctx.strokeStyle = 'rgba(255, 228, 198, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pw * 0.25, 0, ph * 0.72, -1.1, 1.1);
        ctx.stroke();

        ctx.restore();
      }
    } else {
      // Continuous fluid column advancing up to fillAmount
      const fx = lerp(x0, x1, fillAmount);
      const fy = lerp(y0, y1, fillAmount);
      const fg = ctx.createLinearGradient(x0, y0, fx, fy);
      fg.addColorStop(0, '#ff6b44');
      fg.addColorStop(1, '#d63f24');
      ctx.beginPath();
      ctx.moveTo(x0 + nx * (half - 1.5), y0 + ny * (half - 1.5));
      ctx.lineTo(fx + nx * (half - 1.5), fy + ny * (half - 1.5));
      ctx.lineTo(fx - nx * (half - 1.5), fy - ny * (half - 1.5));
      ctx.lineTo(x0 - nx * (half - 1.5), y0 - ny * (half - 1.5));
      ctx.closePath();
      ctx.fillStyle = fg;
      ctx.fill();
    }
  }

  // Crisp silicone pipe walls
  ctx.strokeStyle = 'rgba(235, 244, 252, 0.48)';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(x0 + nx * half, y0 + ny * half);
  ctx.lineTo(x1 + nx * half, y1 + ny * half);
  ctx.moveTo(x0 - nx * half, y0 - ny * half);
  ctx.lineTo(x1 - nx * half, y1 - ny * half);
  ctx.stroke();
  ctx.restore();
}

function drawFlowWaveform(st, cx, floorY, R) {
  const wfW = R * 3.6;
  const wfH = 56;
  const wfX = cx - wfW * 0.5 + R * 0.14;
  const wfY = Math.min(H - wfH - 14, floorY + 34);

  if (wfY + wfH > H - 4) return;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 18, 0.84)';
  ctx.fillRect(wfX, wfY, wfW, wfH);
  ctx.strokeStyle = 'rgba(243, 242, 238, 0.15)';
  ctx.lineWidth = 1;
  ctx.strokeRect(wfX, wfY, wfW, wfH);

  // Subtle divider separating header labels from waveform plotting band
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.moveTo(wfX, wfY + 19);
  ctx.lineTo(wfX + wfW, wfY + 19);
  ctx.stroke();

  // Center baseline rule inside plotting band
  const baseY = wfY + wfH - 8;
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(wfX + 8, baseY);
  ctx.lineTo(wfX + wfW - 8, baseY);
  ctx.stroke();

  // Peristaltic rhythmic pulse curve strictly bounded below header band
  ctx.strokeStyle = st.engage > 0.1
    ? st.pulseMode > 0.3 ? '#ffb27a' : '#ff6842'
    : '#6e8296';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  const samples = 96;
  const maxAmp = wfH - 32;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const x = wfX + 10 + u * (wfW - 20);
    const wave = Math.abs(Math.sin(u * Math.PI * 3 - st.theta * 1.4));
    const amp = st.speedNorm * maxAmp * (0.28 + 0.72 * Math.pow(wave, 1.4));
    const y = baseY - amp;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Crisp waveform labels inside dedicated top header strip
  ctx.fillStyle = 'rgba(235, 240, 244, 0.56)';
  ctx.font = '600 8.5px "Inter Var"';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('PULSE FLOW PROFILE', wfX + 10, wfY + 10);
  ctx.textAlign = 'right';
  ctx.fillStyle = st.engage > 0.1 ? '#ff966e' : 'rgba(235,240,244,0.44)';
  ctx.fillText(`${st.flow.toFixed(1)} mL/min`, wfX + wfW - 10, wfY + 10);
  ctx.restore();
}

function drawGrain() {
  if (!grainTile) return;
  const p = ctx.createPattern(grainTile, 'repeat');
  if (!p) return;
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = p;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function render() {
  const st = computeState(proxy.p);
  updateHud(st);

  const isNarrow = W < 760;
  const cx = isNarrow ? W * 0.48 : W * 0.625;
  const R = isNarrow
    ? Math.min(W * 0.19, H * 0.15)
    : Math.min(H * 0.215, W * 0.112, 146);
  const cy = isNarrow ? H * 0.58 : H * 0.47;

  const floorY = drawStudioBackground(st, cx, cy, R);
  const ports = drawVessels(st, cx, cy, R, floorY);
  drawTubeAndRollers(st, cx, cy, R, floorY, ports);
  drawFlowWaveform(st, cx, floorY, R);
  drawGrain();
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render();
}

async function init() {
  buildAssets();
  try {
    await Promise.all([
      document.fonts.load('500 48px "Lora Var"'),
      document.fonts.load('600 22px "Mona Sans Var"'),
      document.fonts.load('600 10px "Inter Var"'),
    ]);
  } catch {
    // ignore
  }
  resize();
  window.addEventListener('resize', resize);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: prefersReduced ? false : SCRUB,
    },
    onUpdate: render,
  });
}

init();
