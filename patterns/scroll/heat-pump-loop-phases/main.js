/**
 * Heat Pump Loop Phases.
 *
 * Scroll pushes refrigerant around a closed copper vapour-compression loop:
 * - 0%: Cool grey vapour enters the bottom compressor; the loop is neutral grey and room temp is 18.0 °C.
 * - 50%: Compressed hot red gas fills the indoor condenser coil, radiating warmth as room temperature climbs.
 * - 100%: The expansion valve flashes refrigerant to glacier blue, boiling in the frosted outdoor evaporator coil.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_WIDTH_RATIO = 0.74; // diagram width ~three quarters of the frame
const COIL_TURNS = 4; // serpentine passes in each heat-exchanger coil
const ROOM_TEMP_RANGE = [18.0, 23.6]; // indoor temperature climb in Celsius
const PIPE_RADIUS = 9.5; // outer copper pipe half-width in px
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const tempEl = document.querySelector('[data-temp]');
const pressureEl = document.querySelector('[data-pressure]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

let width = 1280;
let height = 720;
let dpr = 1;
let currentProgress = 0;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerpColor(c1, c2, t) {
  const k = clamp(t, 0, 1);
  const r = Math.round(lerp(c1[0], c2[0], k));
  const g = Math.round(lerp(c1[1], c2[1], k));
  const b = Math.round(lerp(c1[2], c2[2], k));
  return `rgb(${r}, ${g}, ${b})`;
}

const COL_GREY = [152, 156, 162];
const COL_RED = [218, 60, 42];
const COL_WARM = [228, 114, 58];
const COL_BLUE = [36, 118, 202];
const COL_ICE = [76, 162, 235];

/**
 * Build a sampled closed polyline representing the complete refrigerant loop starting at
 * the compressor inlet (bottom-center-left), going right & up through the indoor coil,
 * left across the expansion valve, and down through the outdoor coil back to the compressor.
 */
function buildLoopGeometry() {
  const loopW = width * LOOP_WIDTH_RATIO;
  const leftX = (width - loopW) * 0.5;
  const rightX = leftX + loopW;
  const topY = height * 0.27;
  const botY = height * 0.84;
  const midX = width * 0.5;

  const coilW = loopW * 0.25;
  const outLeft = leftX + loopW * 0.04;
  const outRight = outLeft + coilW;
  const inRight = rightX - loopW * 0.04;
  const inLeft = inRight - coilW;

  const coilTop = topY + (botY - topY) * 0.16;
  const coilBot = botY - (botY - topY) * 0.16;

  const pts = [];
  const push = (x, y) => pts.push({ x, y });

  // 1. Compressor discharge (bottom-center -> bottom-right -> up into indoor coil bottom)
  push(midX, botY);
  push(inRight, botY);
  push(inRight, coilBot);

  // 2. Indoor serpentine condenser coil (bottom to top)
  const stepY = (coilBot - coilTop) / COIL_TURNS;
  for (let i = 0; i < COIL_TURNS; i++) {
    const y0 = coilBot - i * stepY;
    const y1 = y0 - stepY;
    const goLeft = i % 2 === 0;
    const xEnd = goLeft ? inLeft : inRight;
    push(xEnd, y0);
    // Semicircular U-bend
    const bendR = stepY * 0.5;
    const bendCy = y0 - bendR;
    const bendSteps = 8;
    for (let k = 1; k <= bendSteps; k++) {
      const a = goLeft
        ? Math.PI * 0.5 + (k / bendSteps) * Math.PI
        : Math.PI * 0.5 - (k / bendSteps) * Math.PI;
      push(xEnd + Math.cos(a) * bendR * 0.72, bendCy + Math.sin(a) * bendR);
    }
    push(xEnd, y1);
  }

  // 3. Top liquid line (clean vertical riser from indoor coil exit -> Expansion valve -> Outdoor coil top)
  const inExitX = COIL_TURNS % 2 === 0 ? inRight : inLeft;
  push(inExitX, topY);
  push(midX, topY);
  push(outLeft, topY);
  push(outLeft, coilTop);

  // 4. Outdoor serpentine evaporator coil (top to bottom)
  for (let i = 0; i < COIL_TURNS; i++) {
    const y0 = coilTop + i * stepY;
    const y1 = y0 + stepY;
    const goRight = i % 2 === 0;
    const xEnd = goRight ? outRight : outLeft;
    push(xEnd, y0);
    const bendR = stepY * 0.5;
    const bendCy = y0 + bendR;
    const bendSteps = 8;
    for (let k = 1; k <= bendSteps; k++) {
      const a = goRight
        ? -Math.PI * 0.5 + (k / bendSteps) * Math.PI
        : -Math.PI * 0.5 - (k / bendSteps) * Math.PI;
      push(xEnd + Math.cos(a) * bendR * 0.72, bendCy + Math.sin(a) * bendR);
    }
    push(xEnd, y1);
  }

  // 5. Return suction vapour line (clean vertical drop from outdoor coil exit -> Compressor)
  const outExitX = COIL_TURNS % 2 === 0 ? outLeft : outRight;
  push(outExitX, botY);
  push(midX, botY);

  // Subdivide into fine uniform-ish arc-length segments
  const segs = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d < 0.5) continue;
    const n = Math.max(1, Math.ceil(d / 10));
    for (let k = 0; k < n; k++) {
      const t0 = k / n;
      const t1 = (k + 1) / n;
      const x0 = lerp(a.x, b.x, t0);
      const y0 = lerp(a.y, b.y, t0);
      const x1 = lerp(a.x, b.x, t1);
      const y1 = lerp(a.y, b.y, t1);
      const len = Math.hypot(x1 - x0, y1 - y0);
      segs.push({ x0, y0, x1, y1, s0: totalLen, s1: totalLen + len });
      totalLen += len;
    }
  }
  for (const s of segs) {
    s.u = (s.s0 + s.s1) * 0.5 / totalLen;
  }

  return {
    segs,
    totalLen,
    leftX,
    rightX,
    topY,
    botY,
    midX,
    outLeft,
    outRight,
    inLeft,
    inRight,
    coilTop,
    coilBot,
  };
}

/**
 * Color along loop parameter s in [0..1] given scroll progress u in [0..1].
 * - s in [0.00..0.46]: Compressor discharge & Indoor coil (turns hot red -> warm coral)
 * - s in [0.46..0.52]: Expansion valve transition
 * - s in [0.52..0.94]: Outdoor frosted coil (flashes to glacier blue)
 * - s in [0.94..1.00]: Return vapour line back to compressor
 */
function colorAtLoop(s, u) {
  if (u <= 0.01) {
    return lerpColor(COL_GREY, COL_GREY, 0);
  }
  // Active thermal front travels from s=0.0 at u=0 to s=0.50 at u=0.5 and s=0.99 at u=1.0
  const front = lerp(0.0, 0.99, u);
  if (s > front) {
    return lerpColor(COL_GREY, COL_GREY, 0);
  }
  const edgeFade = smoothstep(front, Math.max(0, front - 0.055), s);

  let target;
  if (s < 0.34) {
    target = COL_RED;
  } else if (s < 0.48) {
    target = [
      lerp(COL_RED[0], COL_WARM[0], (s - 0.34) / 0.14),
      lerp(COL_RED[1], COL_WARM[1], (s - 0.34) / 0.14),
      lerp(COL_RED[2], COL_WARM[2], (s - 0.34) / 0.14),
    ];
  } else if (s < 0.52) {
    const k = (s - 0.48) / 0.04;
    target = [
      lerp(COL_WARM[0], COL_BLUE[0], k),
      lerp(COL_WARM[1], COL_BLUE[1], k),
      lerp(COL_WARM[2], COL_BLUE[2], k),
    ];
  } else if (s < 0.88) {
    target = [
      lerp(COL_BLUE[0], COL_ICE[0], (s - 0.52) / 0.36),
      lerp(COL_BLUE[1], COL_ICE[1], (s - 0.52) / 0.36),
      lerp(COL_BLUE[2], COL_ICE[2], (s - 0.52) / 0.36),
    ];
  } else {
    const k = (s - 0.88) / 0.12;
    target = [
      lerp(COL_ICE[0], COL_GREY[0], k * 0.65),
      lerp(COL_ICE[1], COL_GREY[1], k * 0.65),
      lerp(COL_ICE[2], COL_GREY[2], k * 0.65),
    ];
  }

  return lerpColor(COL_GREY, target, edgeFade);
}

function drawFrostCrystal(x, y, size, alpha) {
  if (alpha <= 0.03) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = `rgba(116, 186, 245, ${alpha.toFixed(3)})`;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
    ctx.stroke();
    // Little crystal branch
    const bx = Math.cos(a) * size * 0.6;
    const by = Math.sin(a) * size * 0.6;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a + 0.65) * size * 0.32, by + Math.sin(a + 0.65) * size * 0.32);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.65) * size * 0.32, by + Math.sin(a - 0.65) * size * 0.32);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCompressor(cx, cy, u) {
  ctx.save();
  ctx.translate(cx, cy);
  const r = 34;

  // Outer cast housing
  ctx.fillStyle = '#2d2925';
  ctx.beginPath();
  ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
  ctx.fill();

  const bodyGrad = ctx.createLinearGradient(-r, -r, r, r);
  bodyGrad.addColorStop(0, '#d89b6e');
  bodyGrad.addColorStop(0.5, '#a86438');
  bodyGrad.addColorStop(1, '#6f3e20');
  ctx.strokeStyle = bodyGrad;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Internal compression glow
  const hot = smoothstep(0.06, 0.35, u);
  ctx.fillStyle = hot > 0.05 ? `rgba(218, 60, 42, ${(hot * 0.32).toFixed(3)})` : 'rgba(152, 156, 162, 0.16)';
  ctx.beginPath();
  ctx.arc(0, 0, r - 3, 0, Math.PI * 2);
  ctx.fill();

  // Rotating scroll vane
  ctx.save();
  ctx.rotate(u * Math.PI * 6);
  ctx.strokeStyle = '#f5e6d3';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(Math.cos(a + 0.5) * 14, Math.sin(a + 0.5) * 14, Math.cos(a) * 22, Math.sin(a) * 22);
  }
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#d89b6e';
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Label below compressor
  ctx.font = '600 10.5px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = '#4a433a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('COMPRESSOR', 0, r + 13);
  ctx.restore();
}

function drawExpansionValve(cx, cy, u) {
  ctx.save();
  ctx.translate(cx, cy);

  // Brass/copper butterfly valve bowtie
  const w = 26;
  const h = 18;
  ctx.fillStyle = '#b97343';
  ctx.strokeStyle = '#5f371c';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-w, -h);
  ctx.lineTo(w, h);
  ctx.lineTo(w, -h);
  ctx.lineTo(-w, h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center throttling orifice flashing blue when active
  const cold = smoothstep(0.48, 0.62, u);
  ctx.fillStyle = cold > 0.1 ? '#4da3eb' : '#f5f1e8';
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Valve actuator stem above
  ctx.strokeStyle = '#5f371c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(0, -24);
  ctx.moveTo(-11, -24);
  ctx.lineTo(11, -24);
  ctx.stroke();

  // Label above valve
  ctx.font = '600 10.5px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = '#4a433a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('EXPANSION VALVE', 0, -30);
  ctx.restore();
}

function draw(progress) {
  currentProgress = clamp(progress, 0, 1);
  const u = currentProgress;

  // Readout values derived from cycle progress
  const roomTemp = lerp(ROOM_TEMP_RANGE[0], ROOM_TEMP_RANGE[1], smoothstep(0.18, 0.85, u));
  const pressure =
    u < 0.55
      ? Math.round(lerp(310, 1840, smoothstep(0.05, 0.45, u)))
      : Math.round(lerp(1840, 340, smoothstep(0.55, 0.88, u)));

  let phaseText = 'VAPOUR IN';
  if (u >= 0.14 && u < 0.64) phaseText = 'CONDENSING';
  else if (u >= 0.64) phaseText = 'EVAPORATING';

  phaseEl.textContent = phaseText;
  phaseEl.className = u >= 0.64 ? 'cool' : u >= 0.14 ? 'warm' : '';
  tempEl.textContent = `${roomTemp.toFixed(1)} °C`;
  pressureEl.textContent = `${String(pressure).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} kPa`;
  pctEl.textContent = `${String(Math.round(u * 100)).padStart(2, '0')}%`;
  fillEl.style.transform = `scaleX(${u})`;

  ctx.save();
  ctx.scale(dpr, dpr);

  // --- 1. Warm cream drafting page ---
  ctx.fillStyle = '#f5f1e8';
  ctx.fillRect(0, 0, width, height);

  // Faint drafting grid
  ctx.strokeStyle = 'rgba(130, 118, 100, 0.07)';
  ctx.lineWidth = 1;
  const gridStep = 40;
  for (let x = gridStep; x < width; x += gridStep) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = gridStep; y < height; y += gridStep) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  const g = buildLoopGeometry();
  const warmLevel = smoothstep(0.22, 0.52, u);
  const coldLevel = smoothstep(0.58, 0.94, u);

  // --- 2. Outdoor & Indoor architectural zone boxes ---
  const zonePadX = 36;
  const zonePadY = 34;
  const outBox = {
    x: g.outLeft - zonePadX,
    y: g.coilTop - zonePadY,
    w: g.outRight - g.outLeft + zonePadX * 2,
    h: g.coilBot - g.coilTop + zonePadY * 2,
  };
  const inBox = {
    x: g.inLeft - zonePadX,
    y: g.coilTop - zonePadY,
    w: g.inRight - g.inLeft + zonePadX * 2,
    h: g.coilBot - g.coilTop + zonePadY * 2,
  };

  // Outdoor zone fill (frosts cool blue when boiling)
  ctx.save();
  ctx.fillStyle = `rgba(54, 134, 214, ${(0.04 + coldLevel * 0.14).toFixed(3)})`;
  ctx.strokeStyle = coldLevel > 0.2 ? 'rgba(38, 118, 198, 0.42)' : 'rgba(120, 112, 98, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.roundRect(outBox.x, outBox.y, outBox.w, outBox.h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Indoor zone fill (blushes warm red as condenser warms room)
  ctx.save();
  ctx.fillStyle = `rgba(218, 68, 44, ${(0.04 + warmLevel * 0.14).toFixed(3)})`;
  ctx.strokeStyle = warmLevel > 0.2 ? 'rgba(204, 62, 42, 0.42)' : 'rgba(120, 112, 98, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.roundRect(inBox.x, inBox.y, inBox.w, inBox.h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Zone headers (placed cleanly on the clear side opposite each vertical pipe riser)
  ctx.save();
  ctx.font = '600 10.5px "Inter Var", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'right';
  ctx.fillStyle = coldLevel > 0.35 ? '#1c65b0' : '#6c655a';
  ctx.fillText('OUTDOOR COIL · EVAPORATOR', outBox.x + outBox.w - 14, outBox.y + 9);

  ctx.textAlign = 'left';
  ctx.fillStyle = warmLevel > 0.35 ? '#b83824' : '#6c655a';
  ctx.fillText('INDOOR COIL · CONDENSER', inBox.x + 14, inBox.y + 9);
  ctx.restore();

  // --- 3. Radiator / Heat-Exchanger vertical fins behind coils ---
  ctx.save();
  ctx.lineWidth = 1.4;
  const finCount = 11;
  // Outdoor fins
  ctx.strokeStyle = coldLevel > 0.3 ? 'rgba(84, 154, 218, 0.42)' : 'rgba(162, 134, 110, 0.28)';
  for (let i = 1; i < finCount; i++) {
    const fx = lerp(g.outLeft + 10, g.outRight - 10, i / finCount);
    ctx.beginPath();
    ctx.moveTo(fx, g.coilTop + 6);
    ctx.lineTo(fx, g.coilBot - 6);
    ctx.stroke();
  }
  // Indoor fins
  ctx.strokeStyle = warmLevel > 0.3 ? 'rgba(218, 92, 62, 0.38)' : 'rgba(162, 134, 110, 0.28)';
  for (let i = 1; i < finCount; i++) {
    const fx = lerp(g.inLeft + 10, g.inRight - 10, i / finCount);
    ctx.beginPath();
    ctx.moveTo(fx, g.coilTop + 6);
    ctx.lineTo(fx, g.coilBot - 6);
    ctx.stroke();
  }
  ctx.restore();

  // --- 4. Copper Pipe Outer Casing + Colored Refrigerant Core ---
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft drop shadow
  ctx.strokeStyle = 'rgba(42, 32, 22, 0.14)';
  ctx.lineWidth = PIPE_RADIUS * 2 + 4;
  ctx.beginPath();
  g.segs.forEach((s, idx) => {
    if (idx === 0) ctx.moveTo(s.x0, s.y0 + 3);
    ctx.lineTo(s.x1, s.y1 + 3);
  });
  ctx.stroke();

  // Outer metallic copper pipe wall
  ctx.strokeStyle = '#b46c3d';
  ctx.lineWidth = PIPE_RADIUS * 2;
  ctx.beginPath();
  g.segs.forEach((s, idx) => {
    if (idx === 0) ctx.moveTo(s.x0, s.y0);
    ctx.lineTo(s.x1, s.y1);
  });
  ctx.stroke();

  // Copper specular rim highlight
  ctx.strokeStyle = 'rgba(244, 206, 170, 0.55)';
  ctx.lineWidth = PIPE_RADIUS * 1.45;
  ctx.beginPath();
  g.segs.forEach((s, idx) => {
    if (idx === 0) ctx.moveTo(s.x0, s.y0 - 1.5);
    ctx.lineTo(s.x1, s.y1 - 1.5);
  });
  ctx.stroke();

  // Inner cutaway refrigerant stream colored per segment along the loop
  ctx.lineWidth = PIPE_RADIUS * 1.08;
  for (let i = 0; i < g.segs.length; i++) {
    const s = g.segs[i];
    ctx.strokeStyle = colorAtLoop(s.u, u);
    ctx.beginPath();
    ctx.moveTo(s.x0, s.y0);
    ctx.lineTo(s.x1, s.y1);
    ctx.stroke();
  }

  // Animated flow chevrons / vapour-boiling bubbles traveling along the loop
  const bubbleCount = 26;
  for (let i = 0; i < bubbleCount; i++) {
    const pos = ((i / bubbleCount) + u * 1.25) % 1;
    // Find segment closest to pos
    const seg = g.segs[Math.min(g.segs.length - 1, Math.floor(pos * g.segs.length))];
    const inOutdoor = pos > 0.54 && pos < 0.90;
    const isBoiling = inOutdoor && coldLevel > 0.25 && pos < lerp(0.02, 0.99, u);

    if (isBoiling) {
      // Crisp white boiling vapour bubbles inside the blue outdoor coil
      ctx.fillStyle = 'rgba(235, 248, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(seg.x0, seg.y0, 3.2 + (i % 3) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (pos < lerp(0.02, 0.99, u) || pos > 0.90) {
      // Flow indicator dot
      ctx.fillStyle = 'rgba(255, 252, 245, 0.62)';
      ctx.beginPath();
      ctx.arc(seg.x0, seg.y0, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // --- 5. Indoor warm convection waves (visible at stop 1 & 2) ---
  if (warmLevel > 0.08) {
    ctx.save();
    ctx.strokeStyle = `rgba(214, 66, 42, ${(warmLevel * 0.62).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    const waveX = inBox.x + inBox.w + 18;
    for (let i = 0; i < 3; i++) {
      const wy = lerp(g.coilTop + 42, g.coilBot - 42, i / 2);
      ctx.beginPath();
      for (let t = 0; t <= 1; t += 0.1) {
        const px = waveX + t * 34;
        const py = wy + Math.sin(t * Math.PI * 2.2 - u * 8 + i) * 7;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // --- 6. Outdoor frost crystals on the frosted evaporator coil (visible at stop 2) ---
  if (coldLevel > 0.08) {
    const frostSpots = [
      [g.outLeft + 26, g.coilTop + 26, 11],
      [g.outRight - 28, g.coilTop + 56, 13],
      [g.outLeft + 44, (g.coilTop + g.coilBot) * 0.5, 12],
      [g.outRight - 32, g.coilBot - 52, 10],
      [g.outLeft + 22, g.coilBot - 22, 12],
      [outBox.x - 18, (g.coilTop + g.coilBot) * 0.42, 10],
      [outBox.x - 22, (g.coilTop + g.coilBot) * 0.62, 13],
    ];
    for (const [fx, fy, fsize] of frostSpots) {
      drawFrostCrystal(fx, fy, fsize, coldLevel * 0.9);
    }
  }

  // --- 7. Compressor (bottom) & Expansion Valve (top) ---
  drawCompressor(g.midX, g.botY, u);
  drawExpansionValve(g.midX, g.topY, u);

  // --- 8. Center loop legend pill showing live flow state ---
  ctx.save();
  const centerCy = (g.topY + g.botY) * 0.5;
  ctx.font = '600 10.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#756d60';
  ctx.fillText('REFRIGERANT FLOW', g.midX, centerCy - 18);

  const stageCaption =
    u < 0.18
      ? 'Vapour entering compressor'
      : u < 0.62
      ? 'Hot gas condensing indoors'
      : 'Cold liquid boiling outdoors';
  ctx.font = '600 13.5px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = u >= 0.62 ? '#1c65b0' : u >= 0.18 ? '#bd3a25' : '#4a433a';
  ctx.fillText(stageCaption, g.midX, centerCy + 4);

  // Room temperature mini bar in center
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#6c6356';
  ctx.fillText(`ROOM  ${roomTemp.toFixed(1)} °C`, g.midX, centerCy + 26);
  ctx.restore();

  ctx.restore();
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(currentProgress);
}

resize();
window.addEventListener('resize', resize);

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    draw(self.progress);
  },
});
