import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const canvas = document.getElementById('cage-canvas');
const ctx = canvas.getContext('2d');

const slateRound = document.getElementById('slate-round');
const slotGuide = document.getElementById('slot-guide');
const chalkTop = document.getElementById('chalk-t-top');
const chalkStem = document.getElementById('chalk-t-stem');
const chalkDust = document.getElementById('chalk-t-dust');
const chalkPuffs = document.getElementById('chalk-puffs');
const chalkUnderline = document.getElementById('chalk-underline');
const chalkStick = document.getElementById('chalk-stick');

const roRpm = document.getElementById('ro-rpm');
const roRail = document.getElementById('ro-rail');
const roWord = document.getElementById('ro-word');
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const progressFill = document.getElementById('progress-fill');

const topLen = chalkTop.getTotalLength();
const stemLen = chalkStem.getTotalLength();
const underLen = chalkUnderline.getTotalLength();

chalkTop.style.strokeDasharray = `${topLen}`;
chalkStem.style.strokeDasharray = `${stemLen}`;
chalkUnderline.style.strokeDasharray = `${underLen}`;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const range = (p, a, b) => clamp01((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// Ball palette & deterministic layout
const LETTERS = [
  'B', 'O', 'M', 'E', 'L', 'S', 'W', 'D',
  'K', 'N', 'P', 'H', 'G', 'V', 'I', 'U',
  'Y', 'Q', 'Z', 'J', 'X', 'C', 'A', 'T',
];
const BANDS = ['#d94a38', '#2a7c8c', '#c9932e', '#4c7c57'];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(8472);

// Precompute settled bottom-pile positions (in normalized cage-radius units)
// plus tumbling orbital parameters for the spinning phase
const BALLS = LETTERS.map((letter, i) => {
  const isHero = letter === 'T';
  // Orbit params (tumbling airborne inside sphere when spinning)
  const orbitR = 0.30 + rand() * 0.56;
  const orbitSpeed = 1.6 + rand() * 1.4;
  const phase = rand() * Math.PI * 2;
  const zBias = (rand() - 0.5) * 1.3;
  const tilt = (rand() - 0.5) * 0.9;

  // Settled layered pile at the bottom bowl of the sphere
  const row = i < 9 ? 0 : i < 16 ? 1 : 2;
  const colsInRow = row === 0 ? 9 : row === 1 ? 7 : 8;
  const colIdx = row === 0 ? i : row === 1 ? i - 9 : i - 16;
  const normX = colsInRow > 1 ? (colIdx / (colsInRow - 1)) * 2 - 1 : 0;
  const spreadX = row === 0 ? 0.62 : row === 1 ? 0.50 : 0.38;
  const settleX = normX * spreadX + (rand() - 0.5) * 0.06;
  const baseBowY = row === 0 ? 0.72 : row === 1 ? 0.50 : 0.30;
  const settleY = baseBowY - normX * normX * 0.16 + (rand() - 0.5) * 0.03;
  const settleZ = (rand() - 0.5) * 0.58;

  return {
    letter,
    isHero,
    band: isHero ? '#d94a38' : BANDS[i % BANDS.length],
    orbitR,
    orbitSpeed,
    phase,
    zBias,
    tilt,
    settleX,
    settleY,
    settleZ,
    settleRot: (rand() - 0.5) * 0.65,
  };
});

let vw = 1280;
let vh = 720;
let dpr = 1;

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;
}

// Compute virtual stage scaling anchored on 1280x720 so layout always fits cleanly
function getLayout() {
  const s = Math.min(vw / 1280, vh / 720);
  const ox = (vw - 1280 * s) * 0.5;
  const oy = (vh - 720 * s) * 0.5;
  return { s, ox, oy };
}

// Project a 3D point relative to cage center rotated around Y and X/Z
function projectWire(x, y, z, cx, cy, R, rotX, rotZ) {
  // Rotate around Z (main barrel spin)
  const cz = Math.cos(rotZ);
  const sz = Math.sin(rotZ);
  const x1 = x * cz - y * sz;
  const y1 = x * sz + y * cz;
  const z1 = z;

  // Mild tilt around X so hoops read volumetrically in 3D
  const cxA = Math.cos(rotX);
  const sxA = Math.sin(rotX);
  const y2 = y1 * cxA - z1 * sxA;
  const z2 = y1 * sxA + z1 * cxA;

  const persp = 680 / (680 - z2 * R);
  return {
    sx: cx + x1 * R * persp,
    sy: cy + y2 * R * persp,
    z: z2,
    persp,
  };
}

function drawCageStandBack(cx, cy, R, tableY) {
  ctx.save();
  // Grounded elliptical shadow on parlor baize table
  const shGrad = ctx.createRadialGradient(cx + 8, tableY + 4, 24, cx + 8, tableY + 4, R * 1.38);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(cx + 8, tableY + 4, R * 1.38, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal base walnut rail
  const baseGrad = ctx.createLinearGradient(cx - 170, tableY - 12, cx - 170, tableY + 12);
  baseGrad.addColorStop(0, '#6a472b');
  baseGrad.addColorStop(0.5, '#472c18');
  baseGrad.addColorStop(1, '#26150a');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.roundRect(cx - 182, tableY - 10, 364, 18, 5);
  ctx.fill();

  // Back axle A-frame strut (right side)
  ctx.strokeStyle = '#8b682c';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 188, cy);
  ctx.lineTo(cx + 150, tableY - 6);
  ctx.moveTo(cx + 188, cy);
  ctx.lineTo(cx + 174, tableY - 6);
  ctx.stroke();

  // Rear axle brass collar
  ctx.fillStyle = '#c49741';
  ctx.beginPath();
  ctx.arc(cx + 188, cy, 11, 0, Math.PI * 2);
  ctx.fill();

  // Main horizontal axle bar across behind cage
  ctx.strokeStyle = '#70521f';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - 196, cy);
  ctx.lineTo(cx + 190, cy);
  ctx.stroke();

  ctx.restore();
}

function drawCageStandFront(cx, cy, R, tableY, crankAngle, blur) {
  const hubX = cx - 186;
  const hubY = cy;

  ctx.save();
  // Front-left A-frame cast brass stand
  const strutGrad = ctx.createLinearGradient(hubX - 18, cy, hubX + 18, tableY);
  strutGrad.addColorStop(0, '#d8b05b');
  strutGrad.addColorStop(0.6, '#96712d');
  strutGrad.addColorStop(1, '#583f18');
  ctx.strokeStyle = strutGrad;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hubX, hubY);
  ctx.lineTo(hubX - 30, tableY - 6);
  ctx.moveTo(hubX, hubY);
  ctx.lineTo(hubX + 34, tableY - 6);
  ctx.stroke();

  // Subtle brass cross-brace
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#8b6628';
  ctx.beginPath();
  ctx.moveTo(hubX - 17, cy + 122);
  ctx.lineTo(hubX + 20, cy + 122);
  ctx.stroke();

  // Brass axle hub cap
  const capGrad = ctx.createRadialGradient(hubX - 3, hubY - 4, 2, hubX, hubY, 15);
  capGrad.addColorStop(0, '#f5d990');
  capGrad.addColorStop(0.7, '#b58835');
  capGrad.addColorStop(1, '#5c4116');
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.arc(hubX, hubY, 15, 0, Math.PI * 2);
  ctx.fill();

  // Crank motion-blur sweep arcs when spinning fast
  const armR = 88;
  if (blur > 0.04) {
    for (let k = 1; k <= 5; k++) {
      const a0 = crankAngle - k * 0.24 * blur;
      const a1 = crankAngle - (k - 1) * 0.24 * blur;
      ctx.beginPath();
      ctx.arc(hubX, hubY, armR, a0, a1);
      ctx.strokeStyle = `rgba(240, 207, 127, ${(blur * (0.42 - k * 0.068)).toFixed(3)})`;
      ctx.lineWidth = 14 - k * 1.6;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    // Inner arm smear
    ctx.beginPath();
    ctx.moveTo(hubX, hubY);
    ctx.arc(hubX, hubY, armR * 0.85, crankAngle - blur * 1.1, crankAngle);
    ctx.closePath();
    ctx.fillStyle = `rgba(232, 194, 110, ${(blur * 0.14).toFixed(3)})`;
    ctx.fill();
  }

  // Crank arm bar
  const knobX = hubX + Math.cos(crankAngle) * armR;
  const knobY = hubY + Math.sin(crankAngle) * armR;

  ctx.strokeStyle = '#d9b15f';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hubX, hubY);
  ctx.lineTo(knobX, knobY);
  ctx.stroke();

  // Highlight filament along arm
  ctx.strokeStyle = '#f8e3a8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hubX, hubY);
  ctx.lineTo(knobX, knobY);
  ctx.stroke();

  // Turned walnut crank knob
  const knobGrad = ctx.createRadialGradient(knobX - 4, knobY - 5, 2, knobX, knobY, 15);
  knobGrad.addColorStop(0, '#966642');
  knobGrad.addColorStop(0.55, '#59361e');
  knobGrad.addColorStop(1, '#261409');
  ctx.fillStyle = knobGrad;
  ctx.beginPath();
  ctx.arc(knobX, knobY, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 207, 127, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.restore();
}

function drawWireHalf(cx, cy, R, rotX, rotZ, frontPass, blur) {
  const SEG = 40;
  const lats = [-0.62, -0.31, 0, 0.31, 0.62]; // sin(latitude)
  const lonCount = 10;

  ctx.save();
  ctx.lineCap = 'round';

  // Speed blur halo arcs around outer rim when spinning fast
  if (frontPass && blur > 0.05) {
    for (let k = 0; k < 4; k++) {
      const start = rotZ + k * 1.57;
      ctx.beginPath();
      ctx.arc(cx, cy, R + 8 + (k % 2) * 10, start, start + 0.95 * blur);
      ctx.strokeStyle = `rgba(244, 212, 134, ${(blur * 0.28).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
  }

  function strokeCurve(pts) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const isFront = (a.z + b.z) * 0.5 >= 0;
      if (isFront !== frontPass) continue;
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      if (frontPass) {
        ctx.strokeStyle = '#e5be69';
        ctx.lineWidth = 2.6;
      } else {
        ctx.strokeStyle = '#6f5220';
        ctx.lineWidth = 2.0;
      }
      ctx.stroke();
    }
  }

  // Latitude hoops
  for (const sy of lats) {
    const r = Math.sqrt(Math.max(0, 1 - sy * sy));
    const pts = [];
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      pts.push(projectWire(Math.cos(a) * r, sy, Math.sin(a) * r, cx, cy, R, rotX, rotZ));
    }
    strokeCurve(pts);
  }

  // Longitude wire ribs
  for (let m = 0; m < lonCount; m++) {
    const phi = (m / lonCount) * Math.PI * 2;
    const pts = [];
    for (let i = 0; i <= SEG; i++) {
      const theta = (i / SEG) * Math.PI * 2;
      const x = Math.cos(theta) * Math.cos(phi);
      const y = Math.sin(theta);
      const z = Math.cos(theta) * Math.sin(phi);
      pts.push(projectWire(x, y, z, cx, cy, R, rotX, rotZ));
    }
    strokeCurve(pts);
  }

  // Outer brass rim silhouette
  if (frontPass) {
    const rimGrad = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    rimGrad.addColorStop(0, '#f5d98e');
    rimGrad.addColorStop(0.5, '#b88b35');
    rimGrad.addColorStop(1, '#f0cb73');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

// Quadratic bezier helper for the brass exit chute rail
const RAIL_P0 = { x: 562, y: 422 };
const RAIL_P1 = { x: 648, y: 468 };
const RAIL_P2 = { x: 742, y: 506 };

function railPoint(t) {
  const u = 1 - t;
  return {
    x: u * u * RAIL_P0.x + 2 * u * t * RAIL_P1.x + t * t * RAIL_P2.x,
    y: u * u * RAIL_P0.y + 2 * u * t * RAIL_P1.y + t * t * RAIL_P2.y,
  };
}

function drawBrassRail(gateOpen) {
  ctx.save();

  // Hinged brass trap gate on the cage side
  ctx.save();
  ctx.translate(RAIL_P0.x - 10, RAIL_P0.y - 26);
  ctx.rotate(-gateOpen * 0.92);
  ctx.fillStyle = '#c99b44';
  ctx.strokeStyle = '#f5dc99';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-4, -2, 10, 44, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Twin parallel curved brass rails (back & front)
  for (const dy of [-9, 13]) {
    const railGrad = ctx.createLinearGradient(RAIL_P0.x, RAIL_P0.y, RAIL_P2.x, RAIL_P2.y);
    railGrad.addColorStop(0, '#c89b44');
    railGrad.addColorStop(0.55, '#f2d385');
    railGrad.addColorStop(1, '#9c7328');
    ctx.strokeStyle = railGrad;
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(RAIL_P0.x - 8, RAIL_P0.y + dy);
    ctx.quadraticCurveTo(RAIL_P1.x, RAIL_P1.y + dy, RAIL_P2.x + 18, RAIL_P2.y + dy);
    ctx.stroke();
  }

  // Rail cross struts
  for (const t of [0.18, 0.5, 0.82]) {
    const pt = railPoint(t);
    ctx.strokeStyle = '#8b6624';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y - 8);
    ctx.lineTo(pt.x, pt.y + 12);
    ctx.stroke();
  }

  // Support post grounding the rail onto table
  ctx.strokeStyle = '#75561f';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(RAIL_P2.x + 2, RAIL_P2.y + 15);
  ctx.lineTo(RAIL_P2.x + 2, 592);
  ctx.stroke();

  // Cradle cup stop at end of rail
  ctx.strokeStyle = '#f0cb73';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(RAIL_P2.x + 2, RAIL_P2.y - 2, 26, Math.PI * 0.16, Math.PI * 0.84);
  ctx.stroke();

  // Upright brass stopper lip
  ctx.fillStyle = '#e5be69';
  ctx.beginPath();
  ctx.roundRect(RAIL_P2.x + 24, RAIL_P2.y - 26, 9, 44, 4);
  ctx.fill();

  ctx.restore();
}

function drawBall(x, y, r, letter, band, rot = 0, alpha = 1, isHero = false) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  // Subtle shadow behind hero resting ball
  if (isHero && alpha > 0.7) {
    ctx.beginPath();
    ctx.ellipse(0, r * 0.92, r * 0.78, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fill();
  }

  // Glossy ivory ceramic sphere
  const bodyGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.1, 0, 0, r);
  bodyGrad.addColorStop(0, '#fffdf7');
  bodyGrad.addColorStop(0.58, '#f0e7d4');
  bodyGrad.addColorStop(1, '#a9997c');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Colored collar band clip
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(rot);
  ctx.strokeStyle = band;
  ctx.lineWidth = r * 0.24;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  // Inner painted medallion ring
  ctx.fillStyle = isHero ? '#fff9ee' : '#faf4e6';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = band;
  ctx.lineWidth = Math.max(1.2, r * 0.08);
  ctx.stroke();

  // Crisp letter centered inside medallion
  ctx.fillStyle = isHero ? '#b42b1d' : '#1b1a18';
  ctx.font = `800 ${Math.round(r * 0.95)}px "Mona Sans Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 0, r * 0.04);
  ctx.restore();

  // Specular highlight gloss
  ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.34, r * 0.24, r * 0.14, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function render(p) {
  progressFill.style.width = `${(p * 100).toFixed(2)}%`;

  const { s, ox, oy } = getLayout();
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);

  ctx.translate(ox, oy);
  ctx.scale(s, s);

  const cx = 420;
  const cy = 374;
  const R = 152;
  const tableY = 592;

  // Motion phases:
  // 0.00      : spinning fast, crank & balls heavily motion-blurred, gate shut, T airborne
  // 0.00..0.52: cage decelerates rapidly to near-still, balls settle into bottom pile
  // 0.34..0.60: gate opens, hero ball T exits cage and rolls halfway down brass rail
  // 0.60..0.82: hero ball T settles large & gleaming into rail cradle
  // 0.78..0.98: chalk letter T + dust puffs + completion underline draw onto tally board

  const spinFrac = easeOutCubic(range(p, 0, 0.56));
  const settleFrac = easeInOut(range(p, 0.06, 0.46));
  const blur = Math.pow(1 - clamp01(p / 0.44), 1.65);
  const gateOpen = easeOutCubic(range(p, 0.30, 0.48));
  const railT = easeInOut(range(p, 0.34, 0.80));
  const heroOutside = p >= 0.34;

  // Subtle barrel spin deceleration + tiny damped tick near rest
  const rotZ = spinFrac * Math.PI * 5.2 - Math.sin(clamp01((p - 0.50) / 0.22) * Math.PI) * 0.08;
  const rotX = 0.30;
  const crankAngle = -0.6 + spinFrac * Math.PI * 5.4;

  // Back of table horizon trim line
  ctx.strokeStyle = 'rgba(224, 184, 101, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(40, tableY);
  ctx.lineTo(1240, tableY);
  ctx.stroke();

  // Back stand & axle
  drawCageStandBack(cx, cy, R, tableY);

  // Back half of wire sphere
  drawWireHalf(cx, cy, R, rotX, rotZ, false, blur);

  // Draw balls inside cage (sorted back-to-front by Z)
  const insideDraw = [];
  for (const b of BALLS) {
    if (b.isHero && heroOutside) continue;
    const ang = b.phase + spinFrac * b.orbitSpeed * Math.PI * 3.8;
    const oxB = Math.cos(ang) * b.orbitR * 0.92;
    const oyB = Math.sin(ang) * b.orbitR * 0.92;
    const ozB = b.zBias * 0.6;

    const nx = lerp(oxB, b.settleX, settleFrac);
    const ny = lerp(oyB, b.settleY, settleFrac);
    const nz = lerp(ozB, b.settleZ, settleFrac);
    const rot = lerp(ang * 0.5 + b.tilt, b.settleRot, settleFrac);

    insideDraw.push({
      b,
      x: cx + nx * R,
      y: cy + ny * R,
      z: nz,
      rot,
      ang,
    });
  }

  insideDraw.sort((a, b) => a.z - b.z);

  for (const item of insideDraw) {
    const ballR = 19.5 + item.z * 2.5;
    // Motion-blur ghost trails when cage spins fast
    if (blur > 0.08) {
      const steps = 3;
      for (let k = steps; k >= 1; k--) {
        const backAng = item.ang - k * 0.28 * blur;
        const bx = cx + Math.cos(backAng) * item.b.orbitR * 0.92 * R;
        const by = cy + Math.sin(backAng) * item.b.orbitR * 0.92 * R;
        drawBall(
          bx,
          by,
          ballR * (1 - k * 0.04),
          item.b.letter,
          item.b.band,
          item.rot - k * 0.3,
          blur * (0.34 - k * 0.08),
          item.b.isHero
        );
      }
    }
    drawBall(item.x, item.y, ballR, item.b.letter, item.b.band, item.rot, 1, item.b.isHero);
  }

  // Front half of wire sphere
  drawWireHalf(cx, cy, R, rotX, rotZ, true, blur);

  // Brass exit chute rail & gate
  drawBrassRail(gateOpen);

  // Hero ball "T" rolling down the rail and resting proudly in the cradle
  if (heroOutside) {
    const pt = railPoint(railT);
    const heroScale = lerp(22, 32, easeOutCubic(railT));
    const heroRot = lerp(0, Math.PI * 2, railT);
    drawBall(pt.x - railT * 4, pt.y - heroScale * 0.68, heroScale, 'T', '#d94a38', heroRot, 1, true);
    // Redraw front brass cradle lip over the very bottom edge so ball sits seated inside
    ctx.save();
    ctx.strokeStyle = '#f0cb73';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(RAIL_P2.x + 2, RAIL_P2.y - 2, 26, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
    ctx.restore();
  }

  // Front stand & crank handle
  drawCageStandFront(cx, cy, R, tableY, crankAngle, blur);

  ctx.restore();

  // Slate board chalk animation
  const chalkTopIn = easeOutCubic(range(p, 0.78, 0.87));
  const chalkStemIn = easeOutCubic(range(p, 0.84, 0.94));
  const chalkUnderIn = easeOutCubic(range(p, 0.90, 0.99));
  const guideOut = 1 - easeOutCubic(range(p, 0.74, 0.82));

  chalkTop.style.strokeDashoffset = `${(topLen * (1 - chalkTopIn)).toFixed(2)}`;
  chalkStem.style.strokeDashoffset = `${(stemLen * (1 - chalkStemIn)).toFixed(2)}`;
  chalkTop.style.opacity = chalkTopIn > 0.01 ? '0.96' : '0';
  chalkStem.style.opacity = chalkStemIn > 0.01 ? '0.96' : '0';
  chalkDust.style.opacity = `${(chalkStemIn * 0.85).toFixed(3)}`;
  chalkPuffs.style.opacity = `${easeOutCubic(range(p, 0.86, 0.97)).toFixed(3)}`;
  chalkUnderline.style.strokeDashoffset = `${(underLen * (1 - chalkUnderIn)).toFixed(2)}`;
  chalkUnderline.style.opacity = chalkUnderIn > 0.01 ? '1' : '0';
  slotGuide.style.opacity = `${(guideOut * (p > 0.25 ? 0.95 : 0.45)).toFixed(3)}`;
  chalkStick.style.transform = `translateX(${(chalkTopIn * -18).toFixed(1)}px) rotate(${lerp(-1.5, 4, chalkTopIn).toFixed(1)}deg)`;

  // HUD readouts
  const rpm = Math.round(94 * Math.pow(1 - clamp01(p / 0.56), 1.4));
  roRpm.textContent = rpm > 0 ? `${rpm} RPM` : '0 RPM · STILL';

  if (p < 0.34) {
    slateRound.textContent = '04 / 05 DRAWN';
    roRail.textContent = 'Empty';
    roWord.textContent = 'C R A F _';
    statusDot.className = 'status-dot';
    statusText.textContent = 'Spinning · 24 Balls In Play';
  } else if (p < 0.78) {
    slateRound.textContent = '04 / 05 DRAWN';
    roRail.textContent = 'Rolling “T”';
    roWord.textContent = 'C R A F _';
    statusDot.className = 'status-dot';
    statusText.textContent = 'Stilling · Gate Open';
  } else {
    slateRound.textContent = '05 / 05 COMPLETE';
    roRail.textContent = 'Ball “T” Seated';
    roWord.textContent = 'C R A F T';
    statusDot.className = 'status-dot is-locked';
    statusText.textContent = 'Locked · Letter “T” Drawn';
  }
}

const proxy = { p: 0 };

await document.fonts.ready;
resize();
render(REDUCED ? 1 : 0);

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  onUpdate: () => render(proxy.p),
  scrollTrigger: {
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: REDUCED ? 0 : SCRUB,
  },
});

window.addEventListener('resize', () => {
  resize();
  render(REDUCED ? 1 : proxy.p);
  ScrollTrigger.refresh();
});
