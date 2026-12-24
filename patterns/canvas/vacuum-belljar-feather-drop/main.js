import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const AIR_PARTICLES = 150;
const GRAVITY_LABEL = '9.81 m/s²';
const STREAM_COUNT = 16;
const VACUUM_ATM_KPA = 101.3;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d', { alpha: false });

const elKpa = document.getElementById('val-kpa');
const elGap = document.getElementById('val-gap');
const elF = document.getElementById('val-f');
const elC = document.getElementById('val-c');
const elPhaseDot = document.getElementById('phase-dot');
const elPhaseLabel = document.getElementById('phase-label');
const elProgress = document.getElementById('progress-fill');
const elKicker = document.getElementById('kicker');

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

let W = 1280;
let H = 720;
let dpr = 1;

let noiseTile = null;
let glowCyan = null;
let glowAmber = null;
let glowMint = null;

// Deterministic air molecule coordinates inside normalized dome
const molecules = Array.from({ length: AIR_PARTICLES }, (_, i) => {
  const s1 = Math.sin(i * 127.1 + 31.3) * 43758.5453;
  const s2 = Math.sin(i * 269.5 + 17.9) * 43758.5453;
  const s3 = Math.sin(i * 419.2 + 53.1) * 43758.5453;
  const s4 = Math.sin(i * 79.3 + 92.7) * 43758.5453;
  return {
    x: (s1 - Math.floor(s1)) * 2 - 1,
    y: s2 - Math.floor(s2),
    r: 1.1 + (s3 - Math.floor(s3)) * 1.9,
    seed: s4 - Math.floor(s4),
  };
});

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

function makeGlow(size, inner, mid, outer) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const r = size * 0.5;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.42, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function buildAssets() {
  noiseTile = document.createElement('canvas');
  noiseTile.width = 160;
  noiseTile.height = 160;
  const ng = noiseTile.getContext('2d');
  const img = ng.createImageData(160, 160);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const k = i >> 2;
    const h = Math.sin(k * 12.9898 + 41.23) * 43758.5453;
    const v = 128 + ((h - Math.floor(h)) - 0.5) * 34;
    d[i] = v;
    d[i + 1] = v + 2;
    d[i + 2] = v + 5;
    d[i + 3] = 18;
  }
  ng.putImageData(img, 0, 0);

  glowCyan = makeGlow(256, 'rgba(130,218,248,0.68)', 'rgba(66,158,198,0.2)', 'rgba(66,158,198,0)');
  glowAmber = makeGlow(256, 'rgba(255,208,118,0.82)', 'rgba(242,158,52,0.28)', 'rgba(242,158,52,0)');
  glowMint = makeGlow(256, 'rgba(116,242,188,0.78)', 'rgba(62,196,138,0.24)', 'rgba(62,196,138,0)');
}

// Compute exact story state for p in [0, 1]:
// 0.0 -> Lopsided drop (coin near base, feather high up with drift wakes, 101.3 kPa)
// 0.5 -> Evacuation (objects clamped at top, valve open, bright suction lines, dial ~28 kPa)
// 1.0 -> Matched fall (vacuum 0.0 kPa, feather & coin locked side by side near baseplate)
function computeState(p) {
  let kpa;
  let featherPos; // 0 = top clamp, 1 = bottom baseplate
  let coinPos;
  let featherTilt = 0;
  let pumpActive = 0;
  let vacuumSeal = 0;
  let clampLit = 0;
  let mode = 'lopsided';

  if (p <= 0.34) {
    // Transition from lopsided drop (p=0) up to clamped reset ready for pump
    const t = smoothstep(0.0, 0.34, p);
    kpa = VACUUM_ATM_KPA;
    featherPos = lerp(0.18, 0.0, t);
    coinPos = lerp(0.82, 0.0, t);
    featherTilt = lerp(-0.34, 0.0, t);
    clampLit = t;
    mode = 'lopsided';
  } else if (p <= 0.72) {
    // Evacuation phase: pressure drops steeply from 101.3 down to ~0.4 kPa
    const t = (p - 0.34) / (0.72 - 0.34);
    kpa = lerp(VACUUM_ATM_KPA, 0.3, Math.pow(t, 0.92));
    featherPos = 0.0;
    coinPos = 0.0;
    featherTilt = 0.0;
    clampLit = 1.0;
    pumpActive = Math.sin(t * Math.PI); // peaks cleanly at p ≈ 0.53 (strong at p=0.5!)
    if (p >= 0.45 && p <= 0.6) pumpActive = Math.max(pumpActive, 0.96);
    mode = 'pump';
  } else {
    // Matched vacuum drop: both fall together at exact identical acceleration
    const t = smoothstep(0.72, 0.98, p);
    kpa = lerp(0.3, 0.0, t);
    const drop = Math.pow(t, 1.35) * 0.82;
    featherPos = drop;
    coinPos = drop;
    featherTilt = 0;
    vacuumSeal = smoothstep(0.72, 0.9, p);
    clampLit = 1 - smoothstep(0.72, 0.8, p);
    mode = 'matched';
  }

  // Exact gauge pressure value at p=0.5: make it visibly mid-drop (~28 kPa)
  const evacNorm = clamp(1 - kpa / VACUUM_ATM_KPA, 0, 1);

  return {
    p,
    kpa,
    evacNorm,
    featherPos,
    coinPos,
    featherTilt,
    pumpActive,
    vacuumSeal,
    clampLit,
    mode,
  };
}

function updateHud(st) {
  const fHeightM = (1 - st.featherPos).toFixed(2);
  const cHeightM = (1 - st.coinPos).toFixed(2);
  const gapM = Math.abs(st.featherPos - st.coinPos).toFixed(2);

  elKpa.textContent = `${st.kpa.toFixed(1)} kPa`;
  elGap.textContent = `${gapM} m`;
  elF.textContent = `${fHeightM} m`;
  elC.textContent = `${cHeightM} m`;
  elProgress.style.transform = `scaleX(${st.p.toFixed(4)})`;

  if (st.mode === 'lopsided') {
    elKpa.style.color = '#82d4f2';
    elKicker.style.color = '#6ec6e6';
    elPhaseDot.style.background = '#6ec6e6';
    elPhaseLabel.textContent = '101.3 kPa · Lopsided drop';
  } else if (st.mode === 'pump') {
    elKpa.style.color = '#f5bd66';
    elKicker.style.color = '#f2ae4e';
    elPhaseDot.style.background = '#f2ae4e';
    elPhaseLabel.textContent = 'Evacuating · Gauge sinking';
  } else {
    elKpa.style.color = '#76e8b5';
    elKicker.style.color = '#5de0a6';
    elPhaseDot.style.background = '#5de0a6';
    elPhaseLabel.textContent = 'Near vacuum · Matched fall';
  }
}

function drawRoom(st, jarCx, benchY, jarW, jarH) {
  // Subtle mood shift: cool misty cyan -> amber pump energy -> crisp obsidian emerald vacuum
  const bg = ctx.createLinearGradient(0, 0, W, H);
  const r0 = Math.round(lerp(11, 8, st.vacuumSeal) + st.pumpActive * 10);
  const g0 = Math.round(lerp(20, 14, st.vacuumSeal) + st.pumpActive * 4);
  const b0 = Math.round(lerp(30, 18, st.vacuumSeal) - st.pumpActive * 5);
  const r1 = Math.round(lerp(19, 11, st.vacuumSeal) + st.pumpActive * 14);
  const g1 = Math.round(lerp(31, 21, st.vacuumSeal) + st.pumpActive * 6);
  const b1 = Math.round(lerp(44, 24, st.vacuumSeal) - st.pumpActive * 8);
  bg.addColorStop(0, `rgb(${r0},${g0},${b0})`);
  bg.addColorStop(0.56, `rgb(${Math.round((r0 + r1) * 0.5)},${Math.round((g0 + g1) * 0.5)},${Math.round((b0 + b1) * 0.5)})`);
  bg.addColorStop(1, `rgb(${r1},${g1},${b1})`);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural blueprint grid in apparatus bay
  ctx.save();
  const gridAlpha = 0.05;
  ctx.strokeStyle = st.mode === 'pump'
    ? `rgba(242,174,78,${gridAlpha * 1.15})`
    : st.mode === 'matched'
      ? `rgba(93,224,166,${gridAlpha * 1.15})`
      : `rgba(120,198,230,${gridAlpha * 1.25})`;
  ctx.lineWidth = 1;
  const step = 46;
  const startX = Math.round(W * 0.36);
  for (let x = startX; x < W; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, benchY);
    ctx.stroke();
  }
  for (let y = 32; y < benchY; y += step) {
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();

  // Soft studio halo behind the bell jar
  const halo = st.mode === 'pump' ? glowAmber : st.mode === 'matched' ? glowMint : glowCyan;
  const hs = Math.max(jarW, jarH) * 1.65;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = st.mode === 'pump' ? 0.32 : st.mode === 'matched' ? 0.22 : 0.26;
  ctx.drawImage(halo, jarCx - hs * 0.5, benchY - jarH * 0.55 - hs * 0.5, hs, hs);
  ctx.restore();

  // Machined anodized optical bench slab
  const benchH = H - benchY;
  const bGrad = ctx.createLinearGradient(0, benchY, 0, H);
  bGrad.addColorStop(0, '#24303a');
  bGrad.addColorStop(0.18, '#172028');
  bGrad.addColorStop(1, '#0b1014');
  ctx.fillStyle = bGrad;
  ctx.fillRect(0, benchY, W, benchH);

  // Brushed bevel highlight along top edge of optical table
  ctx.fillStyle = st.mode === 'pump'
    ? 'rgba(242,174,78,0.28)'
    : st.mode === 'matched'
      ? 'rgba(93,224,166,0.28)'
      : 'rgba(130,210,242,0.24)';
  ctx.fillRect(0, benchY, W, 2.5);

  // Optical table tapped hole row
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  for (let x = 28; x < W; x += 48) {
    ctx.beginPath();
    ctx.ellipse(x, benchY + Math.min(26, benchH * 0.28), 3.4, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFeather(x, y, size, tilt, dragMode) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  const len = size * 1.18;
  const halfW = size * 0.28;

  // Vanes shadow/glow silhouette
  const plumeGrad = ctx.createLinearGradient(-halfW, -len * 0.4, halfW, len * 0.4);
  plumeGrad.addColorStop(0, '#faf6ec');
  plumeGrad.addColorStop(0.5, '#eae2cf');
  plumeGrad.addColorStop(1, '#cbc0a8');

  ctx.beginPath();
  ctx.moveTo(0, -len * 0.56);
  ctx.bezierCurveTo(halfW * 1.12, -len * 0.34, halfW * 1.24, len * 0.14, halfW * 0.38, len * 0.34);
  ctx.quadraticCurveTo(0, len * 0.28, -halfW * 0.38, len * 0.36);
  ctx.bezierCurveTo(-halfW * 1.22, len * 0.14, -halfW * 1.08, -len * 0.3, 0, -len * 0.56);
  ctx.closePath();
  ctx.fillStyle = plumeGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,252,244,0.85)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Delicate barb notch grooves
  ctx.strokeStyle = 'rgba(130, 118, 96, 0.34)';
  ctx.lineWidth = 0.85;
  for (let i = -3; i <= 3; i++) {
    const yy = i * len * 0.1;
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(halfW * (0.95 - Math.abs(i) * 0.14), yy - len * 0.08);
    ctx.moveTo(0, yy);
    ctx.lineTo(-halfW * (0.95 - Math.abs(i) * 0.14), yy - len * 0.08);
    ctx.stroke();
  }

  // Central rachis / quill shaft
  ctx.strokeStyle = '#fffdf8';
  ctx.lineWidth = Math.max(1.5, size * 0.036);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -len * 0.56);
  ctx.quadraticCurveTo(dragMode ? 1.5 : 0, 0, 0, len * 0.58);
  ctx.stroke();

  ctx.restore();
}

function drawCoin(x, y, radius) {
  ctx.save();
  ctx.translate(x, y);

  // Subtle rim drop edge for 3D disc feel
  ctx.beginPath();
  ctx.arc(0, 2.2, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#5c3615';
  ctx.fill();

  // Gleaming copper-gold coin face
  const grad = ctx.createLinearGradient(-radius, -radius, radius, radius);
  grad.addColorStop(0, '#ffe39f');
  grad.addColorStop(0.32, '#e39e4b');
  grad.addColorStop(0.68, '#b86827');
  grad.addColorStop(1, '#784014');
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Milled inner ring
  ctx.strokeStyle = 'rgba(255,235,180,0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  // Small crisp stamped center star/diamond emblem
  ctx.fillStyle = 'rgba(255,244,208,0.62)';
  ctx.beginPath();
  ctx.moveTo(0, -radius * 0.34);
  ctx.lineTo(radius * 0.24, 0);
  ctx.lineTo(0, radius * 0.34);
  ctx.lineTo(-radius * 0.24, 0);
  ctx.closePath();
  ctx.fill();

  // Top-left glint
  ctx.fillStyle = 'rgba(255,252,238,0.75)';
  ctx.beginPath();
  ctx.arc(-radius * 0.34, -radius * 0.34, radius * 0.14, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBellJarAndContents(st, cx, benchY, jarW, jarH) {
  const halfW = jarW * 0.5;
  const domeR = halfW;
  const basePlateY = benchY - 22;
  const straightTopY = basePlateY - (jarH - domeR);

  // Baseplate shadow
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.58)';
  ctx.beginPath();
  ctx.ellipse(cx, benchY + 6, halfW * 1.18, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Brass flanged baseplate + rubber gasket ring
  const plateGrad = ctx.createLinearGradient(cx - halfW * 1.16, 0, cx + halfW * 1.16, 0);
  plateGrad.addColorStop(0, '#5a4326');
  plateGrad.addColorStop(0.26, '#d9ad64');
  plateGrad.addColorStop(0.54, '#f0ce8c');
  plateGrad.addColorStop(0.84, '#926932');
  plateGrad.addColorStop(1, '#3d2a16');

  ctx.fillStyle = plateGrad;
  ctx.beginPath();
  ctx.roundRect(cx - halfW * 1.16, basePlateY, jarW * 1.16, 22, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,232,180,0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Dark rubber O-ring sealing groove
  ctx.fillStyle = '#14171a';
  ctx.fillRect(cx - halfW * 1.04, basePlateY - 5, jarW * 1.04, 6);

  // Center exhaust port opening on the baseplate floor
  ctx.fillStyle = '#090c10';
  ctx.beginPath();
  ctx.ellipse(cx, basePlateY - 3, 22, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Build bell jar glass interior clip path
  function traceJarPath() {
    ctx.beginPath();
    ctx.moveTo(cx - halfW, basePlateY - 4);
    ctx.lineTo(cx - halfW, straightTopY);
    ctx.arc(cx, straightTopY, domeR, Math.PI, 0, false);
    ctx.lineTo(cx + halfW, basePlateY - 4);
    ctx.closePath();
  }

  // Interior atmosphere fill: hazy cyan-blue in air, deep clear obsidian in vacuum
  ctx.save();
  traceJarPath();
  ctx.clip();

  const airRatio = clamp(st.kpa / VACUUM_ATM_KPA, 0, 1);
  const innerGrad = ctx.createRadialGradient(
    cx - halfW * 0.28, straightTopY + domeR * 0.1, jarW * 0.1,
    cx, basePlateY - jarH * 0.45, jarH * 0.85
  );
  innerGrad.addColorStop(
    0,
    `rgba(${Math.round(lerp(18, 86, airRatio))},${Math.round(lerp(28, 162, airRatio))},${Math.round(lerp(36, 206, airRatio))},${lerp(0.54, 0.34, airRatio)})`
  );
  innerGrad.addColorStop(
    1,
    `rgba(${Math.round(lerp(6, 18, airRatio))},${Math.round(lerp(11, 36, airRatio))},${Math.round(lerp(15, 52, airRatio))},${lerp(0.84, 0.62, airRatio)})`
  );
  ctx.fillStyle = innerGrad;
  ctx.fillRect(cx - halfW - 6, straightTopY - domeR - 6, jarW + 12, jarH + 20);

  // Subtle top-down vacuum density mist band
  if (airRatio > 0.05) {
    const haze = ctx.createLinearGradient(0, straightTopY - domeR, 0, basePlateY);
    haze.addColorStop(0, `rgba(130, 214, 245, ${airRatio * 0.12})`);
    haze.addColorStop(0.55, `rgba(110, 198, 232, ${airRatio * 0.09})`);
    haze.addColorStop(1, `rgba(82, 162, 198, ${airRatio * 0.2})`);
    ctx.fillStyle = haze;
    ctx.fillRect(cx - halfW, straightTopY - domeR, jarW, jarH);
  }

  // Etched precision height ticks inside glass right wall (0.0 m .. 1.0 m)
  const topDropY = straightTopY + 34;
  const botDropY = basePlateY - 40;
  const dropSpan = botDropY - topDropY;

  ctx.strokeStyle = 'rgba(220,238,248,0.28)';
  ctx.fillStyle = 'rgba(220,238,248,0.52)';
  ctx.font = '500 10px "Inter Var"';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 5; i++) {
    const frac = i / 5;
    const yy = lerp(topDropY, botDropY, frac);
    const label = (1 - frac).toFixed(1);
    const tx = cx + halfW - 14;
    ctx.beginPath();
    ctx.moveTo(tx - 10, yy);
    ctx.lineTo(tx, yy);
    ctx.stroke();
    ctx.fillText(label, tx - 14, yy);
  }

  // Faint vertical lane guide hairlines for feather (left) and coin (right)
  const featherX = cx - jarW * 0.21;
  const coinX = cx + jarW * 0.19;
  ctx.setLineDash([4, 6]);
  ctx.strokeStyle = 'rgba(220,238,248,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(featherX, topDropY - 8);
  ctx.lineTo(featherX, botDropY + 12);
  ctx.moveTo(coinX, topDropY - 8);
  ctx.lineTo(coinX, botDropY + 12);
  ctx.stroke();
  ctx.setLineDash([]);

  // Air molecule motes inside chamber (thinning out as vacuum pulls)
  const activeCount = Math.round(AIR_PARTICLES * Math.pow(airRatio, 0.72));
  for (let i = 0; i < activeCount; i++) {
    const m = molecules[i];
    const mx = cx + m.x * (halfW - 16);
    const pullY = st.pumpActive * 28 * m.seed;
    const my = lerp(straightTopY - domeR * 0.65, basePlateY - 12, m.y) + pullY;
    ctx.fillStyle = `rgba(148, 224, 248, ${0.18 + airRatio * 0.34})`;
    ctx.beginPath();
    ctx.arc(mx, my, m.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Active suction flow streamlines rushing down into the floor exhaust port (Stop 1!)
  if (st.pumpActive > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < STREAM_COUNT; i++) {
      const f = (i / (STREAM_COUNT - 1)) * 2 - 1;
      const sx = cx + f * (halfW - 22);
      const sy = straightTopY + 16 + Math.abs(f) * 32;
      const cpx1 = sx * 0.72 + cx * 0.28;
      const cpy1 = basePlateY - jarH * 0.36;
      const cpx2 = cx + f * 30;
      const cpy2 = basePlateY - 38;

      const sGrad = ctx.createLinearGradient(sx, sy, cx, basePlateY - 2);
      sGrad.addColorStop(0, 'rgba(242,174,78,0)');
      sGrad.addColorStop(0.55, `rgba(245,190,92,${st.pumpActive * 0.45})`);
      sGrad.addColorStop(1, `rgba(130,224,252,${st.pumpActive * 0.75})`);
      ctx.strokeStyle = sGrad;
      ctx.lineWidth = 1.6 + (i % 2) * 0.7;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(cpx1, cpy1, cpx2, cpy2, cx + f * 12, basePlateY - 2);
      ctx.stroke();

      // Travelling packet dot along curve
      const tt = (0.35 + (i * 0.17) + st.p * 2.4) % 1;
      const inv = 1 - tt;
      const px = inv * inv * inv * sx + 3 * inv * inv * tt * cpx1 + 3 * inv * tt * tt * cpx2 + tt * tt * tt * (cx + f * 12);
      const py = inv * inv * inv * sy + 3 * inv * inv * tt * cpy1 + 3 * inv * tt * tt * cpy2 + tt * tt * tt * (basePlateY - 2);
      ctx.fillStyle = `rgba(255,228,158,${st.pumpActive * 0.85})`;
      ctx.beginPath();
      ctx.arc(px, py, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Feather & coin vertical coordinates inside drop zone
  const featherY = lerp(topDropY + 12, botDropY, st.featherPos);
  const coinY = lerp(topDropY + 12, botDropY, st.coinPos);

  // Stop 0: upward air-resistance curl wakes beneath feather + coin fall streak + Δh gap bracket
  if (st.mode === 'lopsided') {
    const wakeAlpha = 1 - smoothstep(0.05, 0.25, st.p);
    if (wakeAlpha > 0.04) {
      // Curled cyan drag ribbons underneath feather
      ctx.save();
      ctx.strokeStyle = `rgba(128, 218, 248, ${wakeAlpha * 0.65})`;
      ctx.lineWidth = 1.6;
      for (let side = -1; side <= 1; side += 2) {
        ctx.beginPath();
        ctx.moveTo(featherX + side * 6, featherY + 26);
        ctx.bezierCurveTo(
          featherX + side * 26, featherY + 42,
          featherX + side * 34, featherY + 62,
          featherX + side * 14, featherY + 72
        );
        ctx.stroke();
      }
      // Subtle downward drift chevron next to feather
      ctx.beginPath();
      ctx.moveTo(featherX, featherY + 44);
      ctx.lineTo(featherX, featherY + 68);
      ctx.stroke();

      // Coin rapid fall streak trailing upward
      const cStreak = ctx.createLinearGradient(coinX, topDropY + 12, coinX, coinY - 14);
      cStreak.addColorStop(0, 'rgba(242,174,78,0)');
      cStreak.addColorStop(1, `rgba(242,174,78,${wakeAlpha * 0.62})`);
      ctx.strokeStyle = cStreak;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(coinX, Math.max(topDropY + 12, coinY - 140));
      ctx.lineTo(coinX, coinY - 14);
      ctx.stroke();

      // Crisp Δh vertical gap bracket between featherY and coinY
      const brX = cx - 4;
      ctx.strokeStyle = `rgba(244, 236, 218, ${wakeAlpha * 0.8})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(brX - 8, featherY);
      ctx.lineTo(brX, featherY);
      ctx.lineTo(brX, coinY);
      ctx.lineTo(brX - 8, coinY);
      ctx.stroke();

      const midGapY = (featherY + coinY) * 0.5;
      ctx.fillStyle = `rgba(12, 20, 28, ${wakeAlpha * 0.82})`;
      ctx.fillRect(brX - 38, midGapY - 12, 76, 24);
      ctx.strokeStyle = `rgba(130, 212, 242, ${wakeAlpha * 0.6})`;
      ctx.strokeRect(brX - 38, midGapY - 12, 76, 24);
      ctx.fillStyle = `rgba(232, 244, 252, ${wakeAlpha * 0.96})`;
      ctx.font = '600 11px "Inter Var"';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`Δh ${(st.coinPos - st.featherPos).toFixed(2)}m`, brX, midGapY + 0.5);
      ctx.restore();
    }
  }

  // Stop 2: matched twin velocity trails + razor-sharp horizontal lockstep datum line
  if (st.mode === 'matched' && st.coinPos > 0.08) {
    const matchAlpha = smoothstep(0.76, 0.92, st.p);
    ctx.save();
    // Matching speed streaks above feather and coin
    for (const xx of [featherX, coinX]) {
      const mStreak = ctx.createLinearGradient(xx, topDropY, xx, coinY - 22);
      mStreak.addColorStop(0, 'rgba(93,224,166,0)');
      mStreak.addColorStop(1, `rgba(93,224,166,${matchAlpha * 0.56})`);
      ctx.strokeStyle = mStreak;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(xx, Math.max(topDropY, coinY - 135));
      ctx.lineTo(xx, coinY - 22);
      ctx.stroke();
    }

    // Crisp horizontal datum alignment line spanning right across feather & coin
    ctx.strokeStyle = `rgba(93, 224, 166, ${matchAlpha * 0.9})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - halfW + 18, coinY);
    ctx.lineTo(cx + halfW - 44, coinY);
    ctx.stroke();

    // Small crisp readout badge above the aligned pair
    const badgeW = 148;
    const badgeH = 24;
    const by = coinY - 62;
    ctx.fillStyle = `rgba(9, 22, 18, ${matchAlpha * 0.88})`;
    ctx.fillRect(cx - badgeW * 0.5, by, badgeW, badgeH);
    ctx.strokeStyle = `rgba(93, 224, 166, ${matchAlpha * 0.72})`;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx - badgeW * 0.5, by, badgeW, badgeH);
    ctx.fillStyle = `rgba(148, 250, 206, ${matchAlpha})`;
    ctx.font = '600 10.5px "Inter Var"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Δh 0.00m · ${GRAVITY_LABEL}`, cx, by + badgeH * 0.5 + 0.5);
    ctx.restore();
  }

  // Draw top brass electromagnetic release clamp bar
  const clampBarY = straightTopY - 2;
  ctx.fillStyle = '#382a18';
  ctx.fillRect(cx - halfW * 0.56, clampBarY - 6, jarW * 0.56, 10);
  ctx.strokeStyle = '#d9ad64';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(cx - halfW * 0.56, clampBarY - 6, jarW * 0.56, 10);
  for (const xx of [featherX, coinX]) {
    ctx.fillStyle = st.clampLit > 0.2 ? '#f5bd66' : '#6c7c8c';
    ctx.beginPath();
    ctx.arc(xx, clampBarY + 6, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw hero falling objects
  drawFeather(featherX, featherY, Math.min(54, jarW * 0.22), st.featherTilt, st.mode === 'lopsided');
  drawCoin(coinX, coinY, Math.min(18, jarW * 0.072));

  ctx.restore();

  // Outer heavy borosilicate glass dome outline & wall reflections
  traceJarPath();
  ctx.strokeStyle = st.mode === 'matched'
    ? 'rgba(130, 238, 192, 0.55)'
    : st.mode === 'pump'
      ? 'rgba(245, 204, 130, 0.5)'
      : 'rgba(175, 224, 245, 0.52)';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Thick double-wall highlight inside
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - halfW + 5, basePlateY - 5);
  ctx.lineTo(cx - halfW + 5, straightTopY);
  ctx.arc(cx, straightTopY, domeR - 5, Math.PI, 0, false);
  ctx.lineTo(cx + halfW - 5, basePlateY - 5);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Left-side tall glossy reflection ribbon
  ctx.strokeStyle = 'rgba(235, 248, 255, 0.24)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - halfW + 18, basePlateY - 46);
  ctx.lineTo(cx - halfW + 18, straightTopY + 12);
  ctx.stroke();

  // Curved shoulder highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, straightTopY, domeR - 14, -2.55, -1.9);
  ctx.stroke();
  ctx.restore();

  // Top blown-glass lifting knob
  ctx.beginPath();
  ctx.arc(cx, straightTopY - domeR - 14, 14, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(190,224,242,0.22)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,242,255,0.52)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawManifoldAndGauge(st, jarCx, benchY, jarW, gaugeCx, gaugeCy, gaugeR) {
  const flangeX = jarCx + jarW * 0.58;
  const flangeY = benchY - 11;
  const elbowX = gaugeCx;
  const pipeY = benchY - 11;

  // Braided steel vacuum hose connecting baseplate valve to Bourdon gauge & pump
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#1b242c';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(flangeX, flangeY);
  ctx.lineTo(elbowX, pipeY);
  ctx.lineTo(gaugeCx, gaugeCy + gaugeR - 4);
  ctx.stroke();

  // Braided metallic sheen
  ctx.strokeStyle = '#5c7284';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Moving suction pulses traveling inside hose toward gauge during pump phase
  if (st.pumpActive > 0.05) {
    ctx.strokeStyle = `rgba(245, 190, 92, ${st.pumpActive * 0.9})`;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([12, 16]);
    ctx.lineDashOffset = -(st.p * 260);
    ctx.beginPath();
    ctx.moveTo(flangeX, flangeY);
    ctx.lineTo(elbowX, pipeY);
    ctx.lineTo(gaugeCx, gaugeCy + gaugeR - 4);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Brass valve wheel right on the bell jar flange
  ctx.fillStyle = '#c89b52';
  ctx.fillRect(flangeX - 8, flangeY - 11, 22, 22);
  ctx.strokeStyle = '#f2d394';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(flangeX - 8, flangeY - 11, 22, 22);

  // Compact rotary vacuum pump housing sitting on bench right under gauge
  const pumpW = gaugeR * 1.48;
  const pumpH = 54;
  const pumpX = gaugeCx - pumpW * 0.5;
  const pumpY = benchY - pumpH;
  ctx.fillStyle = '#1a232b';
  ctx.beginPath();
  ctx.roundRect(pumpX, pumpY, pumpW, pumpH, 6);
  ctx.fill();
  ctx.strokeStyle = st.pumpActive > 0.2 ? 'rgba(242,174,78,0.75)' : 'rgba(130,175,205,0.32)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Pump vent louvers
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(pumpX + 14, pumpY + 14 + i * 8, pumpW * 0.52, 4);
  }

  // Pump status LED + crisp label
  const ledColor = st.mode === 'pump' ? '#f5bd66' : st.mode === 'matched' ? '#5de0a6' : '#58748a';
  ctx.fillStyle = ledColor;
  ctx.beginPath();
  ctx.arc(pumpX + pumpW - 18, pumpY + 18, 5, 0, Math.PI * 2);
  ctx.fill();
  if (st.pumpActive > 0.1 || st.vacuumSeal > 0.2) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gs = 40;
    ctx.drawImage(st.mode === 'pump' ? glowAmber : glowMint, pumpX + pumpW - 18 - gs * 0.5, pumpY + 18 - gs * 0.5, gs, gs);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(225,236,244,0.68)';
  ctx.font = '600 9px "Inter Var"';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(st.mode === 'pump' ? 'PUMPING' : st.mode === 'matched' ? 'SEALED' : 'STANDBY', pumpX + pumpW - 12, pumpY + pumpH - 13);

  // Classic large Bourdon vacuum dial gauge
  // Brass bezel
  const bezelGrad = ctx.createLinearGradient(gaugeCx - gaugeR, gaugeCy - gaugeR, gaugeCx + gaugeR, gaugeCy + gaugeR);
  bezelGrad.addColorStop(0, '#f2d394');
  bezelGrad.addColorStop(0.45, '#b68642');
  bezelGrad.addColorStop(1, '#4c361a');
  ctx.beginPath();
  ctx.arc(gaugeCx, gaugeCy, gaugeR + 10, 0, Math.PI * 2);
  ctx.fillStyle = bezelGrad;
  ctx.fill();

  // Inner dial face
  ctx.beginPath();
  ctx.arc(gaugeCx, gaugeCy, gaugeR, 0, Math.PI * 2);
  const dialGrad = ctx.createRadialGradient(gaugeCx, gaugeCy - gaugeR * 0.2, 6, gaugeCx, gaugeCy, gaugeR);
  dialGrad.addColorStop(0, '#182430');
  dialGrad.addColorStop(1, '#0c131a');
  ctx.fillStyle = dialGrad;
  ctx.fill();

  // Sweep angle mapping: 0 kPa (VAC) at left-bottom (135° / 0.75π) to 101.3 kPa (ATM) at right-bottom (405° / 2.25π)
  const aVac = Math.PI * 0.76;
  const aAtm = Math.PI * 2.24;
  const curAngle = lerp(aVac, aAtm, clamp(st.kpa / VACUUM_ATM_KPA, 0, 1));

  // Colored pressure track arc
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(gaugeCx, gaugeCy, gaugeR * 0.78, aVac, aAtm);
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.stroke();

  // Active swept arc showing remaining pressure vs evacuated drop
  ctx.beginPath();
  ctx.arc(gaugeCx, gaugeCy, gaugeR * 0.78, aVac, curAngle);
  ctx.strokeStyle = st.mode === 'pump' ? '#f2ae4e' : st.mode === 'matched' ? '#5de0a6' : '#6ec6e6';
  ctx.stroke();

  // Tick marks and numeric labels
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 10; i++) {
    const f = i / 10;
    const ang = lerp(aVac, aAtm, f);
    const isMajor = i % 2 === 0;
    const r0 = gaugeR * (isMajor ? 0.67 : 0.72);
    const r1 = gaugeR * 0.85;
    ctx.strokeStyle = isMajor ? 'rgba(238,243,247,0.88)' : 'rgba(238,243,247,0.36)';
    ctx.lineWidth = isMajor ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(gaugeCx + Math.cos(ang) * r0, gaugeCy + Math.sin(ang) * r0);
    ctx.lineTo(gaugeCx + Math.cos(ang) * r1, gaugeCy + Math.sin(ang) * r1);
    ctx.stroke();

    if (isMajor && i > 0 && i < 10) {
      const val = Math.round(f * 100);
      const lr = gaugeR * 0.54;
      ctx.fillStyle = 'rgba(230,238,245,0.8)';
      ctx.font = '600 9.5px "Inter Var"';
      ctx.fillText(String(val), gaugeCx + Math.cos(ang) * lr, gaugeCy + Math.sin(ang) * lr);
    }
  }

  // Dial title & digital pressure readout (positioned cleanly inside lower recess)
  ctx.fillStyle = 'rgba(230,238,245,0.5)';
  ctx.font = '600 8.5px "Inter Var"';
  ctx.fillText('kPa ABS', gaugeCx, gaugeCy - gaugeR * 0.25);

  ctx.fillStyle = 'rgba(230,238,245,0.5)';
  ctx.font = '600 8.5px "Inter Var"';
  ctx.fillText('VAC', gaugeCx - gaugeR * 0.36, gaugeCy + gaugeR * 0.56);
  ctx.fillText('ATM', gaugeCx + gaugeR * 0.36, gaugeCy + gaugeR * 0.56);

  // Sweeping amber ghost trail while needle sinks in Stop 1
  if (st.pumpActive > 0.1) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(gaugeCx, gaugeCy, gaugeR * 0.62, curAngle, aAtm);
    ctx.strokeStyle = `rgba(242,174,78,${st.pumpActive * 0.28})`;
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.restore();
  }

  // Bold needle
  ctx.save();
  ctx.translate(gaugeCx, gaugeCy);
  ctx.rotate(curAngle);
  ctx.fillStyle = '#ff6b42';
  ctx.beginPath();
  ctx.moveTo(-12, -3);
  ctx.lineTo(gaugeR * 0.7, -1.2);
  ctx.lineTo(gaugeR * 0.7, 1.2);
  ctx.lineTo(-12, 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Digital pressure readout pill cleanly centered below pivot
  ctx.fillStyle = 'rgba(10, 16, 22, 0.9)';
  ctx.beginPath();
  ctx.roundRect(gaugeCx - 28, gaugeCy + gaugeR * 0.24, 56, 22, 4);
  ctx.fill();
  ctx.strokeStyle = st.mode === 'pump' ? 'rgba(242,174,78,0.55)' : st.mode === 'matched' ? 'rgba(93,224,166,0.55)' : 'rgba(110,198,230,0.42)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = st.mode === 'pump' ? '#f5bd66' : st.mode === 'matched' ? '#76e8b5' : '#82d4f2';
  ctx.font = '700 13px "Mona Sans Var"';
  ctx.fillText(st.kpa.toFixed(1), gaugeCx, gaugeCy + gaugeR * 0.24 + 11.5);

  // Center pivot cap
  ctx.fillStyle = '#e8c47a';
  ctx.beginPath();
  ctx.arc(gaugeCx, gaugeCy, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d2010';
  ctx.beginPath();
  ctx.arc(gaugeCx, gaugeCy, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawGrain() {
  if (!noiseTile) return;
  const p = ctx.createPattern(noiseTile, 'repeat');
  if (!p) return;
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = p;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function render() {
  const st = computeState(proxy.p);
  updateHud(st);

  const isNarrow = W < 760;
  const benchY = isNarrow ? H * 0.87 : H * 0.83;
  const jarH = isNarrow ? H * 0.48 : Math.min(H * 0.64, 470);
  const jarW = isNarrow ? Math.min(W * 0.46, jarH * 0.56) : Math.min(W * 0.24, jarH * 0.62);
  const jarCx = isNarrow ? W * 0.36 : W * 0.56;

  const gaugeR = isNarrow ? Math.min(W * 0.14, 58) : Math.min(W * 0.088, H * 0.155, 108);
  const gaugeCx = isNarrow ? W * 0.79 : W * 0.84;
  const gaugeCy = benchY - gaugeR - 98;

  drawRoom(st, jarCx, benchY, jarW, jarH);
  drawBellJarAndContents(st, jarCx, benchY, jarW, jarH);
  drawManifoldAndGauge(st, jarCx, benchY, jarW, gaugeCx, gaugeCy, gaugeR);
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
      document.fonts.load('700 18px "Mona Sans Var"'),
      document.fonts.load('600 11px "Inter Var"'),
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
