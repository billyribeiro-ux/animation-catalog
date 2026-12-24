/**
 * Orthorectify Aerial Grid.
 *
 * A scroll-scrubbed photogrammetric rectification of an oblique aerial survey frame.
 * At scroll 0, perspective keystone, lens/terrain warp, and building relief displacement
 * drape the ink-blue map grid askew while terracotta rooftops lean away from their
 * foundations, exposing limestone facades. As scroll advances to 1, tilt and relief
 * displacement undo smoothly until every roof sits true over its footprint and the grid
 * locks into exact orthographic squares.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.45; // seconds the rectification lags behind scroll
const GRID_COLS = 6; // easting grid intervals
const GRID_ROWS = 5; // northing grid intervals
const MAX_TILT_DEG = 34.0; // oblique pitch angle at scroll 0
const RELIEF_STRENGTH = 1.0; // multiplier for rooftop leaning displacement
const KEYSTONE_AMOUNT = 0.24; // perspective narrowing of far edge when oblique
const TERRAIN_WARP = 0.055; // radial/saddle undulation draped into the oblique grid
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const elStageName = document.querySelector('[data-stage-name]');
const elStagePill = document.querySelector('[data-stage-pill]');
const elTilt = document.querySelector('[data-tilt]');
const elShift = document.querySelector('[data-shift]');
const elRms = document.querySelector('[data-rms]');
const elPct = document.querySelector('[data-pct]');
const elFill = document.querySelector('[data-fill]');

// Architectural town blocks in normalized survey coordinates (0..GRID_COLS, 0..GRID_ROWS)
const BUILDINGS = [
  // Civic palace with courtyard
  { x: 0.42, y: 0.48, w: 1.32, d: 0.92, h: 1.05, roof: '#c44d2d', ridge: 'h', courtyard: true },
  // Tall campanile / clock tower
  { x: 1.92, y: 0.56, w: 0.44, d: 0.44, h: 2.15, roof: '#ad3d20', ridge: 'pyr', tower: true },
  // Terraced north row
  { x: 2.58, y: 0.42, w: 1.18, d: 0.72, h: 0.88, roof: '#cf5b39', ridge: 'h' },
  { x: 3.92, y: 0.46, w: 0.84, d: 0.82, h: 1.15, roof: '#bc4627', ridge: 'v' },
  { x: 4.92, y: 0.44, w: 0.74, d: 0.96, h: 0.92, roof: '#c95433', ridge: 'v' },

  // Mid-west blocks
  { x: 0.42, y: 1.72, w: 0.88, d: 1.05, h: 1.12, roof: '#b94426', ridge: 'v' },
  { x: 1.46, y: 1.82, w: 0.76, d: 0.78, h: 0.78, roof: '#d1613e', ridge: 'h' },

  // Central cathedral / market hall beside the piazza
  { x: 2.66, y: 1.54, w: 1.44, d: 0.94, h: 1.42, roof: '#b53f22', ridge: 'h', clerestory: true },
  { x: 4.38, y: 1.68, w: 1.24, d: 0.76, h: 0.96, roof: '#cc5736', ridge: 'h' },

  // South-west quarter
  { x: 0.46, y: 3.12, w: 1.14, d: 0.78, h: 0.86, roof: '#c85231', ridge: 'h' },
  { x: 0.52, y: 4.08, w: 0.96, d: 0.56, h: 0.68, roof: '#d46542', ridge: 'h' },
  { x: 1.78, y: 3.16, w: 0.72, d: 1.28, h: 1.18, roof: '#b64124', ridge: 'v' },

  // South-east blocks
  { x: 2.86, y: 2.94, w: 0.92, d: 0.82, h: 0.94, roof: '#c44d2d', ridge: 'h' },
  { x: 3.96, y: 2.82, w: 0.68, d: 0.96, h: 1.28, roof: '#ae3c20', ridge: 'v' },
  { x: 4.82, y: 2.74, w: 0.84, d: 1.08, h: 0.84, roof: '#cf5d3a', ridge: 'v' },
  { x: 2.92, y: 3.96, w: 1.38, d: 0.68, h: 0.76, roof: '#c04b2c', ridge: 'h' },
  { x: 4.52, y: 4.02, w: 1.12, d: 0.62, h: 0.98, roof: '#b84326', ridge: 'h' },
];

// Cypress & olive trees along avenues and piazza
const TREES = [
  { x: 2.34, y: 1.28, r: 0.13, h: 0.48 },
  { x: 2.34, y: 2.42, r: 0.14, h: 0.52 },
  { x: 2.38, y: 2.74, r: 0.12, h: 0.44 },
  { x: 1.48, y: 2.84, r: 0.15, h: 0.54 },
  { x: 3.74, y: 2.66, r: 0.13, h: 0.46 },
  { x: 4.56, y: 1.44, r: 0.12, h: 0.42 },
  { x: 5.56, y: 1.48, r: 0.13, h: 0.46 },
  { x: 1.66, y: 4.44, r: 0.14, h: 0.5 },
  { x: 2.72, y: 4.42, r: 0.12, h: 0.42 },
  { x: 0.24, y: 2.78, r: 0.12, h: 0.45 },
];

let width = 800;
let height = 640;
let dpr = 1;
const state = { progress: 0 };

function resize() {
  const rect = stage.getBoundingClientRect();
  width = Math.max(320, Math.round(rect.width));
  height = Math.max(240, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(state.progress);
}

/**
 * Project a true survey ground coordinate (gx, gy) and elevation (h) into canvas pixels.
 * u = 1 -> oblique distorted aerial photo; u = 0 -> true orthographic square map.
 */
function projectPoint(gx, gy, h, u, layout) {
  const nx = gx / GRID_COLS - 0.5; // -0.5 .. 0.5
  const ny = gy / GRID_ROWS - 0.5; // -0.5 .. 0.5

  // Oblique perspective keystone + slight aerial roll + terrain undulation
  // Centered slightly smaller when oblique so the entire warped frame clears the margin coordinates
  const obliqueFit = 1 - u * 0.1;
  const perspScale = (1 + u * KEYSTONE_AMOUNT * (ny * 1.65)) * obliqueFit;
  const shearX = u * 0.11 * ny;
  const rollAngle = u * -0.075;

  // Terrain/lens saddle warp so grid lines visibly bow and drape askew
  const r2 = nx * nx + ny * ny;
  const warpX = u * TERRAIN_WARP * (Math.sin(ny * 4.2) * 0.65 + nx * r2 * 1.9);
  const warpY = u * TERRAIN_WARP * (Math.cos(nx * 3.8) * 0.72 + ny * r2 * 1.7 - 0.16 * (nx * nx));

  let px = nx * perspScale + shearX + warpX;
  let py = ny * (1 - u * 0.14) * perspScale + warpY;

  const cosR = Math.cos(rollAngle);
  const sinR = Math.sin(rollAngle);
  const rx = px * cosR - py * sinR;
  const ry = px * sinR + py * cosR;

  let sx = layout.cx + rx * layout.mapW;
  let sy = layout.cy + ry * layout.mapH;

  // Relief displacement: elevated rooftops lean away from nadir + upward in oblique camera view
  if (h > 0 && u > 0.0001) {
    const radialX = (nx + 0.18) * 26;
    const radialY = (ny - 0.62) * 34;
    const lift = h * u * RELIEF_STRENGTH * layout.unitScale;
    sx += radialX * lift;
    sy += radialY * lift;
  }

  return [sx, sy];
}

function drawPoly(pts, fill, stroke, lineWidth = 1) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function updateReadout(p) {
  const u = 1 - p;
  const tilt = (MAX_TILT_DEG * u).toFixed(1);
  const shift = (18.4 * u).toFixed(1);
  const rms = (4.82 * u * u + 0.25 * u * (1 - u)).toFixed(2);
  const pct = Math.round(p * 100);

  elTilt.textContent = `${tilt}°`;
  elShift.textContent = u > 0.02 ? `+${shift} m` : '0.0 m';
  elRms.textContent = `${rms} px`;
  elPct.textContent = `${pct}%`;
  elFill.style.transform = `scaleX(${p})`;

  if (p < 0.25) {
    elStageName.textContent = '01 · Oblique Capture';
    elStagePill.textContent = 'UNRECTIFIED';
    elStagePill.style.background = '#b84a2b';
  } else if (p < 0.85) {
    elStageName.textContent = '02 · Relief Shear Solve';
    elStagePill.textContent = 'RECTIFYING';
    elStagePill.style.background = '#1b4b8a';
  } else {
    elStageName.textContent = '03 · True Orthophoto';
    elStagePill.textContent = 'GRID LOCKED';
    elStagePill.style.background = '#206b4f';
  }
}

function draw(progress) {
  const p = Math.max(0, Math.min(1, progress));
  // Smooth S-curve so endpoints settle crisply
  const eased = p * p * (3 - 2 * p);
  const u = 1 - eased;

  updateReadout(p);

  ctx.save();
  ctx.scale(dpr, dpr);

  // Survey cream sheet background
  ctx.fillStyle = '#ece5d6';
  ctx.fillRect(0, 0, width, height);

  // Compute square orthographic map box with clean margins for coordinate ticks
  const marginX = 86;
  const marginY = 66;
  const cellSize = Math.min((width - marginX * 2) / GRID_COLS, (height - marginY * 2) / GRID_ROWS);
  const mapW = cellSize * GRID_COLS;
  const mapH = cellSize * GRID_ROWS;
  const layout = {
    cx: width * 0.5,
    cy: height * 0.5 + 4,
    mapW,
    mapH,
    cellSize,
    unitScale: cellSize / 98,
  };

  const mapLeft = layout.cx - mapW * 0.5;
  const mapTop = layout.cy - mapH * 0.5;

  // 1. Faint true-orthographic reference grid on the survey sheet (shows target square grid!)
  ctx.save();
  ctx.strokeStyle = `rgba(27, 75, 138, ${0.14 + 0.14 * eased})`;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  for (let c = 0; c <= GRID_COLS; c++) {
    const x = mapLeft + c * cellSize;
    ctx.beginPath();
    ctx.moveTo(x, mapTop);
    ctx.lineTo(x, mapTop + mapH);
    ctx.stroke();
  }
  for (let r = 0; r <= GRID_ROWS; r++) {
    const y = mapTop + r * cellSize;
    ctx.beginPath();
    ctx.moveTo(mapLeft, y);
    ctx.lineTo(mapLeft + mapW, y);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Aerial photo perimeter polygon (deformed at u=1, exact rectangle at u=0)
  const borderPts = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) borderPts.push(projectPoint((i / steps) * GRID_COLS, 0, 0, u, layout));
  for (let i = 1; i <= steps; i++) borderPts.push(projectPoint(GRID_COLS, (i / steps) * GRID_ROWS, 0, u, layout));
  for (let i = 1; i <= steps; i++) borderPts.push(projectPoint((1 - i / steps) * GRID_COLS, GRID_ROWS, 0, u, layout));
  for (let i = 1; i < steps; i++) borderPts.push(projectPoint(0, (1 - i / steps) * GRID_ROWS, 0, u, layout));

  // Subtle drop shadow beneath the oblique photo sheet
  ctx.save();
  ctx.shadowColor = 'rgba(21, 33, 51, 0.16)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  drawPoly(borderPts, '#ded5c2', null);
  ctx.restore();

  // Clip interior of the aerial photograph
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(borderPts[0][0], borderPts[0][1]);
  for (let i = 1; i < borderPts.length; i++) ctx.lineTo(borderPts[i][0], borderPts[i][1]);
  ctx.closePath();
  ctx.clip();

  // Ground base: warm limestone city terrain
  drawPoly(borderPts, '#dbd2be', null);

  // Main paved boulevards & central piazza
  const drawRoadRect = (x, y, w, d, color) => {
    const pts = [
      projectPoint(x, y, 0, u, layout),
      projectPoint(x + w, y, 0, u, layout),
      projectPoint(x + w, y + d, 0, u, layout),
      projectPoint(x, y + d, 0, u, layout),
    ];
    drawPoly(pts, color, null);
  };

  // North-south & east-west avenues
  drawRoadRect(0, 1.44, GRID_COLS, 0.24, '#e6dfd0');
  drawRoadRect(0, 2.54, GRID_COLS, 0.28, '#e6dfd0');
  drawRoadRect(2.26, 0, 0.28, GRID_ROWS, '#e6dfd0');
  drawRoadRect(4.14, 0, 0.22, GRID_ROWS, '#e6dfd0');

  // Central cobblestone piazza
  drawRoadRect(1.74, 1.56, 0.84, 1.18, '#e9e2d4');
  // Fountain basin in piazza
  const fCenter = projectPoint(2.14, 2.08, 0, u, layout);
  ctx.beginPath();
  ctx.ellipse(fCenter[0], fCenter[1], cellSize * 0.16, cellSize * 0.16 * (1 - u * 0.16), -u * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = '#89a7bd';
  ctx.fill();
  ctx.strokeStyle = '#c8beaa';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle green garden courtyards
  drawRoadRect(0.24, 2.86, 1.46, 0.2, '#b9c29e');
  drawRoadRect(4.56, 1.38, 1.24, 0.22, '#b9c29e');

  // 3. Building cast shadows on ground (sun from bottom-left -> shadow to top-right)
  for (const b of BUILDINGS) {
    const shX = b.h * 0.14;
    const shY = -b.h * 0.12;
    const shadowPts = [
      projectPoint(b.x + shX, b.y + shY, 0, u, layout),
      projectPoint(b.x + b.w + shX, b.y + shY, 0, u, layout),
      projectPoint(b.x + b.w + shX, b.y + b.d + shY, 0, u, layout),
      projectPoint(b.x + shX, b.y + b.d + shY, 0, u, layout),
    ];
    drawPoly(shadowPts, 'rgba(26, 36, 52, 0.22)', null);
  }

  // 4. Buildings sorted back-to-front by northing y so oblique leaning overlaps properly
  const sortedBuildings = [...BUILDINGS].sort((a, b) => a.y - b.y);
  for (const b of sortedBuildings) {
    const base = [
      projectPoint(b.x, b.y, 0, u, layout),
      projectPoint(b.x + b.w, b.y, 0, u, layout),
      projectPoint(b.x + b.w, b.y + b.d, 0, u, layout),
      projectPoint(b.x, b.y + b.d, 0, u, layout),
    ];
    const top = [
      projectPoint(b.x, b.y, b.h, u, layout),
      projectPoint(b.x + b.w, b.y, b.h, u, layout),
      projectPoint(b.x + b.w, b.y + b.d, b.h, u, layout),
      projectPoint(b.x, b.y + b.d, b.h, u, layout),
    ];

    // Exposed vertical limestone facades (visible when u > 0, collapsing to zero at true orthophoto)
    if (u > 0.01) {
      // South wall (facing viewer, warm sunlit limestone)
      drawPoly([base[3], base[2], top[2], top[3]], '#e7dec9', 'rgba(42, 34, 24, 0.28)', 0.9);
      // East wall (shaded limestone)
      drawPoly([base[2], base[1], top[1], top[2]], '#c9bea7', 'rgba(42, 34, 24, 0.28)', 0.9);
      // West wall (in case building is on right side and leans right)
      drawPoly([base[0], base[3], top[3], top[0]], '#d6cbb5', 'rgba(42, 34, 24, 0.24)', 0.8);
      // North wall
      drawPoly([base[1], base[0], top[0], top[1]], '#bfb49c', 'rgba(42, 34, 24, 0.24)', 0.8);

      // Tiny architectural window ticks on south facade when visibly leaning
      if (u > 0.14) {
        const cols = Math.max(2, Math.floor(b.w * 4));
        ctx.fillStyle = `rgba(38, 46, 58, ${0.48 * Math.min(1, u * 1.4)})`;
        for (let i = 0; i < cols; i++) {
          const t = (i + 0.5) / cols;
          const bx = base[3][0] + (base[2][0] - base[3][0]) * t;
          const by = base[3][1] + (base[2][1] - base[3][1]) * t;
          const tx = top[3][0] + (top[2][0] - top[3][0]) * t;
          const ty = top[3][1] + (top[2][1] - top[3][1]) * t;
          const wx = bx + (tx - bx) * 0.55;
          const wy = by + (ty - by) * 0.55;
          ctx.fillRect(wx - 2, wy - 2, 4, 4);
        }
      }
    }

    // Terracotta roof polygon
    drawPoly(top, b.roof, '#7d2a16', 1.1);

    // Pitched roof ridge + sunlit/shaded roof slopes
    if (b.ridge === 'pyr') {
      const apex = projectPoint(b.x + b.w * 0.5, b.y + b.d * 0.5, b.h + 0.45, u, layout);
      drawPoly([top[0], top[1], apex], '#99341b', 'rgba(92,28,14,0.35)', 0.8);
      drawPoly([top[1], top[2], apex], '#8b2e17', 'rgba(92,28,14,0.35)', 0.8);
      drawPoly([top[2], top[3], apex], '#d26240', 'rgba(92,28,14,0.35)', 0.8);
      drawPoly([top[3], top[0], apex], '#be4c2c', 'rgba(92,28,14,0.35)', 0.8);
    } else if (b.ridge === 'h') {
      const rL = projectPoint(b.x + b.w * 0.14, b.y + b.d * 0.5, b.h + 0.22, u, layout);
      const rR = projectPoint(b.x + b.w * 0.86, b.y + b.d * 0.5, b.h + 0.22, u, layout);
      // North slope (darker)
      drawPoly([top[0], top[1], rR, rL], 'rgba(78, 22, 10, 0.2)', null);
      // South slope (sunlit warm highlight)
      drawPoly([top[3], top[2], rR, rL], 'rgba(255, 224, 194, 0.18)', null);
      // Ridge beam
      ctx.beginPath();
      ctx.moveTo(rL[0], rL[1]);
      ctx.lineTo(rR[0], rR[1]);
      ctx.strokeStyle = 'rgba(255, 236, 214, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      const rT = projectPoint(b.x + b.w * 0.5, b.y + b.d * 0.14, b.h + 0.22, u, layout);
      const rB = projectPoint(b.x + b.w * 0.5, b.y + b.d * 0.86, b.h + 0.22, u, layout);
      drawPoly([top[1], top[2], rB, rT], 'rgba(78, 22, 10, 0.22)', null);
      drawPoly([top[0], top[3], rB, rT], 'rgba(255, 224, 194, 0.16)', null);
      ctx.beginPath();
      ctx.moveTo(rT[0], rT[1]);
      ctx.lineTo(rB[0], rB[1]);
      ctx.strokeStyle = 'rgba(255, 236, 214, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Inner courtyard cutout for the civic palace
    if (b.courtyard) {
      const cw = b.w * 0.44;
      const cd = b.d * 0.44;
      const cx0 = b.x + (b.w - cw) * 0.5;
      const cy0 = b.y + (b.d - cd) * 0.5;
      const court = [
        projectPoint(cx0, cy0, b.h * 0.15, u, layout),
        projectPoint(cx0 + cw, cy0, b.h * 0.15, u, layout),
        projectPoint(cx0 + cw, cy0 + cd, b.h * 0.15, u, layout),
        projectPoint(cx0, cy0 + cd, b.h * 0.15, u, layout),
      ];
      drawPoly(court, '#d6ccb8', '#7d2a16', 1);
    }
  }

  // 5. Olive & cypress trees (also shift with relief!)
  for (const t of TREES) {
    const base = projectPoint(t.x, t.y, 0, u, layout);
    const crown = projectPoint(t.x, t.y, t.h, u, layout);
    const rad = t.r * cellSize;
    ctx.beginPath();
    ctx.arc(base[0] + 4, base[1] - 3, rad * 0.9, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(26, 36, 52, 0.2)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(crown[0], crown[1], rad, 0, Math.PI * 2);
    ctx.fillStyle = '#536842';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(crown[0] - rad * 0.24, crown[1] + rad * 0.2, rad * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = '#6f8558';
    ctx.fill();
  }

  // 6. Draped Survey Map Grid in Ink Blue (curved & askew at u=1 -> crisp square at u=0)
  ctx.strokeStyle = '#1b4b8a';
  ctx.lineWidth = 1.6;
  const gridSub = 18;
  for (let c = 0; c <= GRID_COLS; c++) {
    ctx.beginPath();
    for (let s = 0; s <= gridSub; s++) {
      const pt = projectPoint(c, (s / gridSub) * GRID_ROWS, 0, u, layout);
      if (s === 0) ctx.moveTo(pt[0], pt[1]);
      else ctx.lineTo(pt[0], pt[1]);
    }
    ctx.stroke();
  }
  for (let r = 0; r <= GRID_ROWS; r++) {
    ctx.beginPath();
    for (let s = 0; s <= gridSub; s++) {
      const pt = projectPoint((s / gridSub) * GRID_COLS, r, 0, u, layout);
      if (s === 0) ctx.moveTo(pt[0], pt[1]);
      else ctx.lineTo(pt[0], pt[1]);
    }
    ctx.stroke();
  }

  // 7. Ground Control Points (GCP) & Residual Error Vectors
  const gcps = [
    [1, 1], [3, 1], [5, 1],
    [1, 3], [3, 3], [5, 3],
    [2, 4], [4, 4],
  ];
  for (const [gx, gy] of gcps) {
    const warped = projectPoint(gx, gy, 0, u, layout);
    const ortho = [mapLeft + gx * cellSize, mapTop + gy * cellSize];

    // Residual displacement vector from warped point to true map intersection
    if (u > 0.03) {
      ctx.beginPath();
      ctx.moveTo(warped[0], warped[1]);
      ctx.lineTo(ortho[0], ortho[1]);
      ctx.strokeStyle = 'rgba(184, 74, 43, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ortho[0], ortho[1], 3, 0, Math.PI * 2);
      ctx.fillStyle = '#b84a2b';
      ctx.fill();
    }

    // Ink-blue GCP crosshair
    const arm = 7;
    ctx.strokeStyle = u < 0.05 ? '#1b4b8a' : '#13386b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(warped[0] - arm, warped[1]);
    ctx.lineTo(warped[0] + arm, warped[1]);
    ctx.moveTo(warped[0], warped[1] - arm);
    ctx.lineTo(warped[0], warped[1] + arm);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(warped[0], warped[1], 4.5, 0, Math.PI * 2);
    ctx.strokeStyle = u < 0.06 ? '#206b4f' : '#1b4b8a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  ctx.restore(); // end photo clip

  // Outer photo frame ink border
  drawPoly(borderPts, null, '#1b4b8a', 2);

  // 8. True Survey Margin Coordinate Ticks & Inter Labels (always crisp & unclipped)
  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.fillStyle = '#1b4b8a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let c = 0; c <= GRID_COLS; c++) {
    const x = mapLeft + c * cellSize;
    const label = `${484 + c * 10}E`;
    // Top tick & coordinate
    ctx.beginPath();
    ctx.moveTo(x, mapTop - 10);
    ctx.lineTo(x, mapTop - 3);
    ctx.strokeStyle = '#1b4b8a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillText(label, x, mapTop - 22);

    // Bottom tick & coordinate
    ctx.beginPath();
    ctx.moveTo(x, mapTop + mapH + 3);
    ctx.lineTo(x, mapTop + mapH + 10);
    ctx.stroke();
    ctx.fillText(label, x, mapTop + mapH + 22);
  }

  ctx.textAlign = 'right';
  for (let r = 0; r <= GRID_ROWS; r++) {
    const y = mapTop + r * cellSize;
    const label = `${516 - r * 10}N`;
    ctx.beginPath();
    ctx.moveTo(mapLeft - 10, y);
    ctx.lineTo(mapLeft - 3, y);
    ctx.strokeStyle = '#1b4b8a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillText(label, mapLeft - 14, y);
  }

  // Corner fiducial marks on the survey sheet
  const corners = [
    [20, 20, 1, 1],
    [width - 20, 20, -1, 1],
    [20, height - 20, 1, -1],
    [width - 20, height - 20, -1, -1],
  ];
  ctx.strokeStyle = 'rgba(27, 75, 138, 0.55)';
  ctx.lineWidth = 1.4;
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * 12);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * 12, cy);
    ctx.stroke();
  }

  ctx.restore();
}

// One scrubbed timeline drives state.progress from 0 -> 1 cleanly
const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  onUpdate: () => draw(state.progress),
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? false : SCRUB,
  },
});

tl.to(state, { progress: 1 }, 0);

window.addEventListener('resize', resize);
resize();
document.fonts.ready.then(() => draw(state.progress));
