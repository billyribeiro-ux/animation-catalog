import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const PASSES = 6;
const MAX_DEPTH_MM = 18.0;
const STEP_DEPTH_MM = MAX_DEPTH_MM / PASSES;

// High-resolution offscreen buffer for buttery-smooth continuous CNC wave terrace contours
const BUF_W = 480;
const BUF_H = 220;

const track = document.getElementById('track');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const chipPassEl = document.getElementById('chip-pass');
const chipDepthEl = document.getElementById('chip-depth');
const chipDotEl = document.getElementById('chip-dot');

const reliefCanvas = document.createElement('canvas');
reliefCanvas.width = BUF_W;
reliefCanvas.height = BUF_H;
const rCtx = reliefCanvas.getContext('2d');
const reliefImg = rCtx.createImageData(BUF_W, BUF_H);
const reliefPixels = reliefImg.data;

// Deterministic PRNG for wood chips and sawdust
function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Precompute smooth quantized oak wave heightfield + realistic organic wood grain
const targetLevels = new Uint8Array(BUF_W * BUF_H);
const grainField = new Float32Array(BUF_W * BUF_H);

for (let y = 0; y < BUF_H; y++) {
  const v = y / (BUF_H - 1);
  for (let x = 0; x < BUF_W; x++) {
    const u = x / (BUF_W - 1);
    const idx = y * BUF_W + x;

    // Clean solid oak perimeter frame border around the carved relief
    const inInner = u >= 0.048 && u <= 0.952 && v >= 0.095 && v <= 0.905;
    if (!inInner) {
      targetLevels[idx] = 0;
    } else {
      const iu = (u - 0.048) / 0.904;
      const iv = (v - 0.095) / 0.81;

      const warp = Math.sin(iv * Math.PI * 1.8 + iu * 1.3) * 0.58;
      const swellA = 0.5 + 0.5 * Math.sin(iu * Math.PI * 3.1 + warp);
      const swellB = 0.5 + 0.5 * Math.cos((iu * 1.25 - iv * 0.95) * Math.PI * 2.5 + 0.5);
      const raw = swellA * 0.64 + swellB * 0.36;

      // Soft bevel ramp near inner frame walls so the pocket drops smoothly into waves
      const wallU = Math.min(iu, 1 - iu);
      const wallV = Math.min(iv, 1 - iv);
      const wallFade = Math.min(1, wallU / 0.055, wallV / 0.08);
      const shaped = Math.pow(raw, 1.06) * wallFade;
      // Quantize cleanly into stepped levels 1..PASSES (with tiny level-0 crests inside wave peaks)
      const lvl = Math.min(PASSES, Math.max(0, Math.round(shaped * PASSES)));
      targetLevels[idx] = lvl;
    }

    // Fine realistic white oak longitudinal grain
    const warpG = Math.sin(u * 10.5 + v * 3.2) * 1.25 + Math.cos(u * 4.3 - v * 2.1) * 0.9;
    const g1 = Math.sin((v * 34 + warpG) * Math.PI);
    const g2 = Math.sin((v * 82 + warpG * 1.6) * Math.PI);
    const g3 = Math.sin((v * 170 + u * 22) * Math.PI);
    grainField[idx] = g1 * 0.52 + g2 * 0.3 + g3 * 0.18;
  }
}

// Color ramp for each oak terrace level 0 (raw pale oak) -> 6 (deepest carved trough)
const TOP_COLORS = [
  [222, 189, 142], // 0 raw slab oak
  [207, 169, 118], // 1 pass 1
  [188, 145, 93],  // 2 pass 2
  [167, 122, 72],  // 3 pass 3
  [143, 98, 52],   // 4 pass 4
  [117, 75, 36],   // 5 pass 5
  [90, 54, 24],    // 6 deepest wave trough
];

// Deterministic flying wood chips & shavings
const chipSeeds = [];
const chipRand = seededRandom(4271);
for (let i = 0; i < 48; i++) {
  const angle = -Math.PI * 0.95 + chipRand() * Math.PI * 1.2;
  const speed = 26 + chipRand() * 106;
  chipSeeds.push({
    angle,
    speed,
    lift: 22 + chipRand() * 64,
    size: 3.4 + chipRand() * 5.6,
    aspect: 0.42 + chipRand() * 0.38,
    rot: chipRand() * Math.PI * 2,
    spin: (chipRand() - 0.5) * 7,
    tone: chipRand(),
    phase: chipRand(),
  });
}

// Settled sawdust shavings around the slab apron
const benchDust = [];
const dustRand = seededRandom(9931);
for (let i = 0; i < 110; i++) {
  const side = dustRand();
  let u, v;
  if (side < 0.55) {
    u = -0.05 + dustRand() * 1.1;
    v = 1.02 + dustRand() * 0.12;
  } else if (side < 0.78) {
    u = -0.075 + dustRand() * 0.07;
    v = 0.22 + dustRand() * 0.85;
  } else {
    u = 1.0 + dustRand() * 0.08;
    v = 0.2 + dustRand() * 0.88;
  }
  benchDust.push({
    u,
    v,
    len: 3.2 + dustRand() * 6.5,
    w: 1.2 + dustRand() * 2.1,
    rot: dustRand() * Math.PI,
    alpha: 0.34 + dustRand() * 0.46,
    dark: dustRand() > 0.45,
  });
}

function clamp(v, lo = 0, hi = 1) {
  return Math.min(hi, Math.max(lo, v));
}

let viewW = 1280;
let viewH = 720;
let currentProgress = 0;

function getLayout() {
  const boardW = Math.min(viewW * 0.665, 860);
  const boardH = Math.min(viewH * 0.46, 336);
  const centerX = viewW * 0.5;
  const topY = Math.max(206, viewH * 0.305);
  const slabThick = Math.max(28, boardH * 0.13);
  const stepPx = Math.max(4.5, slabThick * 0.165);
  return { boardW, boardH, centerX, topY, slabThick, stepPx };
}

function projectPoint(u, v, depthLevel, L) {
  const backScale = 0.88 + 0.12 * v;
  const xLocal = (u - 0.5) * L.boardW * backScale;
  const yDepth = depthLevel * L.stepPx * (0.85 + 0.15 * v);
  const x = L.centerX + xLocal;
  const y = L.topY + v * L.boardH + yDepth;
  return [x, y];
}

// Evaluate current carved terrace level at normalized board coordinates (u, v)
const carvedLevels = new Uint8Array(BUF_W * BUF_H);

function updateReliefBuffer(progress) {
  const early = progress < 0.14;
  const sweepT = clamp((progress - 0.14) / 0.82);
  const frontierU = 0.06 + sweepT * 1.09;

  // Populate carved depth field
  for (let y = 0; y < BUF_H; y++) {
    const v = y / (BUF_H - 1);
    const edgeTilt = (v - 0.5) * 0.11;
    for (let x = 0; x < BUF_W; x++) {
      const u = x / (BUF_W - 1);
      const idx = y * BUF_W + x;

      if (progress <= 0.001) {
        // First pass: crisp shallow groove cutting partway across front row
        const inLine = Math.abs(v - 0.62) < 0.036 && u >= 0.055 && u <= 0.38;
        carvedLevels[idx] = inLine ? 1 : 0;
      } else if (early) {
        const t = progress / 0.14;
        const lineEnd = 0.38 + t * 0.54;
        const inLine = Math.abs(v - 0.62) < 0.036 + t * 0.07 && u >= 0.05 && u <= lineEnd;
        carvedLevels[idx] = inLine ? Math.min(targetLevels[idx] || 1, 1) : 0;
      } else if (progress >= 0.96) {
        carvedLevels[idx] = targetLevels[idx];
      } else {
        const behind = (frontierU - edgeTilt) - u;
        if (behind <= 0) {
          carvedLevels[idx] = 0;
        } else {
          const allowed = Math.min(PASSES, Math.ceil((behind / 0.17) * PASSES));
          carvedLevels[idx] = Math.min(targetLevels[idx], allowed);
        }
      }
    }
  }

  // Shade every pixel with directional terrace drop shadows, risers, and lit contour lips
  for (let y = 0; y < BUF_H; y++) {
    const v = y / (BUF_H - 1);
    const rowOff = y * BUF_W;
    const frontShade = (v - 0.5) * 9;

    for (let x = 0; x < BUF_W; x++) {
      const idx = rowOff + x;
      const lvl = carvedLevels[idx];
      const base = TOP_COLORS[lvl];
      const grain = grainField[idx] * 9.5;

      let r = base[0] + grain + frontShade;
      let g = base[1] + grain * 0.8 + frontShade * 0.7;
      let b = base[2] + grain * 0.52 + frontShade * 0.45;

      // Ambient occlusion / cast shadow from adjacent higher step terraces (light from top-left? no, warm key from front-top)
      let shadow = 0;
      let lip = 0;

      // Detect vertical terrace wall below a higher back cell (dramatic dark oak riser band)
      if (y > 2) {
        const b1 = carvedLevels[(y - 1) * BUF_W + x];
        const b2 = carvedLevels[(y - 2) * BUF_W + x];
        const b3 = y > 3 ? carvedLevels[(y - 3) * BUF_W + x] : b2;
        if (lvl > b1) {
          shadow = Math.max(shadow, 0.48 + Math.min(0.18, (lvl - b1) * 0.08));
        } else if (lvl > b2) {
          shadow = Math.max(shadow, 0.34);
        } else if (lvl > b3) {
          shadow = Math.max(shadow, 0.18);
        }
      }

      // Subtle shadow from higher cell immediately to the left
      if (x > 2) {
        const l1 = carvedLevels[rowOff + x - 1];
        const l2 = carvedLevels[rowOff + x - 2];
        if (lvl > l1) {
          shadow = Math.max(shadow, 0.42);
        } else if (lvl > l2) {
          shadow = Math.max(shadow, 0.22);
        }
      }

      // Subtle shadow from higher cell immediately to the right
      if (x < BUF_W - 2) {
        const r1 = carvedLevels[rowOff + x + 1];
        if (lvl > r1) {
          shadow = Math.max(shadow, 0.24);
        }
      }

      // Crisp bright upper rim highlight where terrace edge drops downward or rightward
      if (y < BUF_H - 2 && lvl < carvedLevels[(y + 1) * BUF_W + x]) {
        lip = Math.max(lip, 0.28);
      }
      if (x < BUF_W - 2 && lvl < carvedLevels[rowOff + x + 1]) {
        lip = Math.max(lip, 0.18);
      }
      if (x > 1 && lvl < carvedLevels[rowOff + x - 1]) {
        lip = Math.max(lip, 0.14);
      }

      if (shadow > 0) {
        r *= 1 - shadow;
        g *= 1 - shadow * 1.03;
        b *= 1 - shadow * 1.08;
      }
      if (lip > 0) {
        r += (252 - r) * lip;
        g += (234 - g) * lip;
        b += (196 - b) * lip;
      }

      const p = idx * 4;
      reliefPixels[p] = Math.min(255, Math.max(0, r | 0));
      reliefPixels[p + 1] = Math.min(255, Math.max(0, g | 0));
      reliefPixels[p + 2] = Math.min(255, Math.max(0, b | 0));
      reliefPixels[p + 3] = 255;
    }
  }

  rCtx.putImageData(reliefImg, 0, 0);
}

function getCutterState(progress) {
  if (progress <= 0.001) {
    return {
      u: 0.38,
      v: 0.62,
      level: 1,
      pass: 1,
      depthMm: STEP_DEPTH_MM,
      parked: false,
      chipIntensity: 0.55,
    };
  }
  if (progress < 0.14) {
    const t = progress / 0.14;
    return {
      u: 0.38 + t * 0.54,
      v: 0.62,
      level: 1,
      pass: 1,
      depthMm: STEP_DEPTH_MM,
      parked: false,
      chipIntensity: 0.72,
    };
  }
  if (progress < 0.90) {
    const sweepT = (progress - 0.14) / 0.76;
    const u = Math.min(0.94, 0.08 + sweepT * 0.88);
    const oscV = 0.5 + Math.sin(sweepT * Math.PI * 5.0) * 0.24;
    const pass = Math.min(PASSES, 1 + Math.floor(sweepT * PASSES));
    const depthMm = Math.min(MAX_DEPTH_MM, pass * STEP_DEPTH_MM);
    return {
      u,
      v: clamp(oscV, 0.2, 0.82),
      level: pass,
      pass,
      depthMm,
      parked: false,
      chipIntensity: 1.0,
    };
  }
  // Retract cleanly to rear-right corner WHILE STAYING BOLTED TO THE GANTRY BAR!
  const parkT = clamp((progress - 0.90) / 0.10);
  const smooth = parkT * parkT * (3 - 2 * parkT);
  return {
    u: 0.94 - smooth * 0.03,
    v: 0.44 - smooth * 0.48,
    level: -1.4 * smooth,
    pass: PASSES,
    depthMm: MAX_DEPTH_MM,
    parked: parkT > 0.38,
    chipIntensity: Math.max(0, 1 - parkT * 2.4),
  };
}

function drawWorkbench(L) {
  const padX = L.boardW * 0.16;
  const benchTop = L.topY - 46;
  const benchBot = L.topY + L.boardH + L.slabThick + 64;

  const tlx = L.centerX - L.boardW * 0.44 - padX * 0.72;
  const trx = L.centerX + L.boardW * 0.44 + padX * 0.72;
  const brx = L.centerX + L.boardW * 0.5 + padX;
  const blx = L.centerX - L.boardW * 0.5 - padX;

  const benchGrad = ctx.createLinearGradient(0, benchTop, 0, benchBot);
  benchGrad.addColorStop(0, '#e3dfd7');
  benchGrad.addColorStop(1, '#d1cbc0');

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(tlx, benchTop);
  ctx.lineTo(trx, benchTop);
  ctx.lineTo(brx, benchBot);
  ctx.lineTo(blx, benchBot);
  ctx.closePath();
  ctx.fillStyle = benchGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 38, 41, 0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Subtle cutting-grid lines on bench surface
  ctx.strokeStyle = 'rgba(34, 38, 41, 0.045)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 10; i++) {
    const f = i / 10;
    ctx.beginPath();
    ctx.moveTo(tlx + (trx - tlx) * f, benchTop);
    ctx.lineTo(blx + (brx - blx) * f, benchBot);
    ctx.stroke();
  }
  for (let j = 1; j < 6; j++) {
    const f = j / 6;
    ctx.beginPath();
    ctx.moveTo(tlx + (blx - tlx) * f, benchTop + (benchBot - benchTop) * f);
    ctx.lineTo(trx + (brx - trx) * f, benchTop + (benchBot - benchTop) * f);
    ctx.stroke();
  }

  // Soft cast shadow beneath oak slab
  ctx.save();
  ctx.fillStyle = 'rgba(38, 28, 18, 0.24)';
  ctx.beginPath();
  const [s0x, s0y] = projectPoint(-0.012, 0.04, 0, L);
  const [s1x, s1y] = projectPoint(1.028, 0.04, 0, L);
  const [s2x, s2y] = projectPoint(1.028, 1.03, 0, L);
  const [s3x, s3y] = projectPoint(-0.012, 1.03, 0, L);
  ctx.moveTo(s0x, s0y + L.slabThick + 12);
  ctx.lineTo(s1x, s1y + L.slabThick + 12);
  ctx.lineTo(s2x + 8, s2y + L.slabThick + 22);
  ctx.lineTo(s3x - 4, s3y + L.slabThick + 22);
  ctx.closePath();
  ctx.filter = 'blur(12px)';
  ctx.fill();
  ctx.restore();

  drawLinearRail(-0.068, L);
  drawLinearRail(1.068, L);
  ctx.restore();
}

function drawLinearRail(uSide, L) {
  const [x0, y0] = projectPoint(uSide, -0.09, 0, L);
  const [x1, y1] = projectPoint(uSide, 1.05, 0, L);
  const rw = uSide < 0 ? -18 : 18;

  ctx.beginPath();
  ctx.moveTo(x0, y0 + 2);
  ctx.lineTo(x0 + rw, y0 + 2);
  ctx.lineTo(x1 + rw * 1.12, y1 + 10);
  ctx.lineTo(x1, y1 + 10);
  ctx.closePath();
  const grad = ctx.createLinearGradient(x0, y0, x0 + rw, y0);
  grad.addColorStop(0, '#c8d0d6');
  grad.addColorStop(0.45, '#f0f3f5');
  grad.addColorStop(1, '#8c969f');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 38, 41, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x0 + rw * 0.5, y0 + 1);
  ctx.lineTo(x1 + rw * 0.56, y1 + 8);
  ctx.strokeStyle = '#5e6870';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawOakSlabTopAndFace(progress, L) {
  updateReliefBuffer(progress);

  // Map the high-res shaded oak relief buffer cleanly onto the 3/4 trapezoid slab face
  // using horizontal scan-band slices so perspective taper matches the rails perfectly!
  const strips = 70;
  for (let i = 0; i < strips; i++) {
    const v0 = i / strips;
    const v1 = (i + 1) / strips;
    const sy = Math.floor(v0 * (BUF_H - 1));
    const sh = Math.max(1, Math.ceil(((v1 - v0) * BUF_H) + 0.5));
    const [lx, ty] = projectPoint(0, v0, 0, L);
    const [rx] = projectPoint(1, v0, 0, L);
    const [, by] = projectPoint(0, v1, 0, L);
    ctx.drawImage(reliefCanvas, 0, sy, BUF_W, sh, lx, ty, rx - lx, by - ty + 0.8);
  }

  // Front vertical oak slab thickness face showing warm end-grain bands
  const [f0x, f0y] = projectPoint(0, 1, 0, L);
  const [f1x, f1y] = projectPoint(1, 1, 0, L);

  const faceGrad = ctx.createLinearGradient(0, f0y, 0, f0y + L.slabThick);
  faceGrad.addColorStop(0, '#9e6f3c');
  faceGrad.addColorStop(0.5, '#7e5429');
  faceGrad.addColorStop(1, '#583718');

  ctx.beginPath();
  ctx.moveTo(f0x, f0y);
  ctx.lineTo(f1x, f1y);
  ctx.lineTo(f1x, f1y + L.slabThick);
  ctx.lineTo(f0x, f0y + L.slabThick);
  ctx.closePath();
  ctx.fillStyle = faceGrad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(42, 24, 10, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const yy = f0y + (L.slabThick * i) / 6;
    ctx.beginPath();
    ctx.moveTo(f0x, yy);
    ctx.lineTo(f1x, yy);
    ctx.stroke();
  }

  // Crisp top front edge highlight
  ctx.beginPath();
  ctx.moveTo(f0x, f0y + 0.6);
  ctx.lineTo(f1x, f1y + 0.6);
  ctx.strokeStyle = 'rgba(248, 228, 194, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Faint toolpath preview guide lines scored across uncut region ahead of cutter
  if (progress < 0.90) {
    ctx.save();
    ctx.strokeStyle = 'rgba(54, 42, 28, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 6]);
    const pathRows = 7;
    for (let i = 0; i < pathRows; i++) {
      const pv = 0.14 + (i / (pathRows - 1)) * 0.72;
      const startU = progress <= 0.001 ? 0.38 : Math.min(0.92, progress * 0.92 + 0.04);
      if (Math.abs(pv - 0.62) < 0.05 && progress < 0.14) continue;
      const [aX, aY] = projectPoint(startU, pv, 0, L);
      const [bX, bY] = projectPoint(0.94, pv, 0, L);
      if (bX > aX + 12) {
        ctx.beginPath();
        ctx.moveTo(aX, aY);
        ctx.lineTo(bX, bY);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawSettledShavings(progress, L) {
  const showRatio = clamp(progress * 1.15);
  const count = Math.floor(benchDust.length * showRatio);
  ctx.save();
  for (let i = 0; i < count; i++) {
    const d = benchDust[i];
    const [x, y] = projectPoint(d.u, d.v, 0, L);
    ctx.save();
    ctx.translate(x, y + (d.v > 1 ? L.slabThick * 0.65 : 10));
    ctx.rotate(d.rot);
    ctx.fillStyle = d.dark
      ? `rgba(142, 96, 48, ${d.alpha.toFixed(2)})`
      : `rgba(218, 178, 122, ${d.alpha.toFixed(2)})`;
    ctx.fillRect(-d.len / 2, -d.w / 2, d.len, d.w);
    ctx.restore();
  }
  ctx.restore();
}

function drawGantryAndCutter(cutter, progress, L) {
  const [cx, cy] = projectPoint(cutter.u, cutter.v, Math.max(0, cutter.level), L);
  const [, surfY] = projectPoint(cutter.u, cutter.v, 0, L);
  const railLeft = projectPoint(-0.078, cutter.v, 0, L);
  const railRight = projectPoint(1.078, cutter.v, 0, L);

  // Clamp spindle head strictly inside the span of the gantry bar so it NEVER detaches
  const clampedHeadX = Math.min(railRight[0] - 32, Math.max(railLeft[0] + 32, cx));

  if (!cutter.parked) {
    ctx.save();
    ctx.fillStyle = 'rgba(26, 20, 14, 0.14)';
    ctx.fillRect(railLeft[0] + 18, surfY - 8, railRight[0] - railLeft[0] - 36, 12);
    ctx.restore();
  }

  const beamY = cutter.parked ? surfY - 40 : surfY - 80;
  const beamH = 22;

  ctx.save();
  // End trucks bolted cleanly onto both linear Y-rails
  drawTruck(railLeft[0] - 6, beamY - 6, 22, Math.max(36, surfY - beamY + 12));
  drawTruck(railRight[0] - 16, beamY - 6, 22, Math.max(36, surfY - beamY + 12));

  // Horizontal extruded charcoal gantry bridge beam
  const barGrad = ctx.createLinearGradient(0, beamY, 0, beamY + beamH);
  barGrad.addColorStop(0, '#444b52');
  barGrad.addColorStop(0.35, '#2b3035');
  barGrad.addColorStop(1, '#181c1f');
  ctx.fillStyle = barGrad;
  ctx.beginPath();
  ctx.roundRect(railLeft[0], beamY, railRight[0] - railLeft[0], beamH, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#bcc5cc';
  ctx.fillRect(railLeft[0] + 14, beamY + 6, railRight[0] - railLeft[0] - 28, 2.5);
  ctx.fillRect(railLeft[0] + 14, beamY + 14, railRight[0] - railLeft[0] - 28, 2.5);

  // Z-axis carriage clamping the spindle firmly onto the gantry beam
  const zOffset = cutter.parked ? -18 : Math.max(0, cutter.level) * L.stepPx * 0.55;
  const headX = clampedHeadX;
  const headTop = beamY - 34 + zOffset * 0.3;

  // Back mounting plate linking spindle directly to the gantry bar
  ctx.fillStyle = '#202529';
  ctx.fillRect(headX - 28, beamY - 4, 56, 30);

  if (!cutter.parked) {
    ctx.beginPath();
    ctx.ellipse(headX, cy + 1, 13, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(30, 18, 8, 0.44)';
    ctx.fill();
  }

  // Spinning carbide spiral end-mill bit
  const bitTopY = headTop + 72;
  const bitBotY = cutter.parked ? bitTopY + 26 : cy + 1;
  ctx.fillStyle = '#9aa4ad';
  ctx.fillRect(headX - 3.2, bitTopY, 6.4, Math.max(10, bitBotY - bitTopY));
  ctx.strokeStyle = '#333b42';
  ctx.lineWidth = 1.4;
  const fluteShift = (progress * 42) % 8;
  for (let fy = bitTopY + fluteShift; fy < bitBotY - 2; fy += 8) {
    ctx.beginPath();
    ctx.moveTo(headX - 3.2, fy);
    ctx.lineTo(headX + 3.2, fy + 4);
    ctx.stroke();
  }

  // Brass collet nut
  const colletGrad = ctx.createLinearGradient(headX - 10, 0, headX + 10, 0);
  colletGrad.addColorStop(0, '#7d5a1c');
  colletGrad.addColorStop(0.45, '#f0d28b');
  colletGrad.addColorStop(1, '#996d24');
  ctx.fillStyle = colletGrad;
  ctx.beginPath();
  ctx.roundRect(headX - 9, headTop + 60, 18, 13, 2);
  ctx.fill();
  ctx.strokeStyle = '#4a3510';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Lower charcoal spindle neck
  const neckGrad = ctx.createLinearGradient(headX - 16, 0, headX + 16, 0);
  neckGrad.addColorStop(0, '#181c1f');
  neckGrad.addColorStop(0.35, '#464e56');
  neckGrad.addColorStop(1, '#1d2226');
  ctx.fillStyle = neckGrad;
  ctx.beginPath();
  ctx.roundRect(headX - 15, headTop + 40, 30, 22, 3);
  ctx.fill();

  // Main charcoal router motor body with cooling fins
  const bodyGrad = ctx.createLinearGradient(headX - 24, 0, headX + 24, 0);
  bodyGrad.addColorStop(0, '#191d20');
  bodyGrad.addColorStop(0.32, '#40474f');
  bodyGrad.addColorStop(0.75, '#252a2f');
  bodyGrad.addColorStop(1, '#14171a');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(headX - 23, headTop, 46, 44, 5);
  ctx.fill();
  ctx.strokeStyle = '#101315';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#171b1e';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(headX - 19, headTop + 7 + i * 7.5, 38, 2.8);
  }
  ctx.fillStyle = cutter.parked ? '#68a679' : '#d69442';
  ctx.fillRect(headX - 20, headTop + 38, 40, 3);

  ctx.fillStyle = '#2d3338';
  ctx.beginPath();
  ctx.roundRect(headX - 14, headTop - 8, 28, 9, 3);
  ctx.fill();
  ctx.fillStyle = '#b9c2c9';
  ctx.fillRect(headX - 3, headTop - 18, 6, 11);

  ctx.restore();
}

function drawTruck(x, y, w, h) {
  ctx.fillStyle = '#252a2e';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#5a636b';
  ctx.fillRect(x + 4, y + 6, w - 8, 4);
}

function drawFlyingChips(cutter, progress, L) {
  if (cutter.chipIntensity <= 0.02) return;
  const [cx, cy] = projectPoint(cutter.u, cutter.v, Math.max(0, cutter.level), L);
  const count = Math.floor(chipSeeds.length * cutter.chipIntensity);

  ctx.save();
  for (let i = 0; i < count; i++) {
    const s = chipSeeds[i];
    const t = ((progress * 5.2 + s.phase) % 1);
    const spread = Math.pow(t, 0.72);
    const dx = Math.cos(s.angle) * s.speed * spread;
    const dy = -Math.sin(Math.abs(s.angle) * 0.45 + 0.3) * s.lift * (1 - t * 0.45) * spread + t * t * 34;
    const alpha = Math.sin(t * Math.PI) * 0.96 * cutter.chipIntensity;
    if (alpha <= 0.06) continue;

    ctx.save();
    ctx.translate(cx + dx, cy - 6 + dy);
    ctx.rotate(s.rot + t * s.spin);
    ctx.fillStyle = s.tone > 0.42
      ? `rgba(244, 212, 162, ${alpha.toFixed(2)})`
      : `rgba(148, 98, 46, ${alpha.toFixed(2)})`;
    ctx.fillRect(-s.size / 2, (-s.size * s.aspect) / 2, s.size, s.size * s.aspect);
    ctx.restore();
  }
  ctx.restore();
}

function render(p) {
  currentProgress = clamp(p);
  const L = getLayout();

  ctx.clearRect(0, 0, viewW, viewH);

  drawWorkbench(L);
  drawSettledShavings(currentProgress, L);
  drawOakSlabTopAndFace(currentProgress, L);

  const cutter = getCutterState(currentProgress);
  drawFlyingChips(cutter, currentProgress, L);
  drawGantryAndCutter(cutter, currentProgress, L);

  if (cutter.parked) {
    chipPassEl.textContent = 'PARKED';
    chipDepthEl.textContent = `${MAX_DEPTH_MM.toFixed(1)} MM`;
    chipDotEl.classList.add('parked');
  } else {
    chipPassEl.textContent = `${String(cutter.pass).padStart(2, '0')} / ${String(PASSES).padStart(2, '0')}`;
    chipDepthEl.textContent = `${cutter.depthMm.toFixed(1)} MM`;
    chipDotEl.classList.remove('parked');
  }
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(currentProgress);
  ScrollTrigger.refresh();
}

resize();
window.addEventListener('resize', resize);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reducedMotion) {
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    duration: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
} else {
  render(1);
}
