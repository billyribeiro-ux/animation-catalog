import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunable knobs matching pattern.json
const SCRUB = 0.6;
const GRID_COLS = 4;
const GRID_ROWS = 3;
const TESS_SIZE = 7;

const VW = 1280;
const VH = 720;

// Plan trench box (clear of left editorial rail)
const TX = 414;
const TY = 58;
const TW = 804;
const TH = 396;
const CW = TW / GRID_COLS; // 201
const CH = TH / GRID_ROWS; // 132

// Section cut window directly aligned under plan trench
const SX = TX;
const SY = 502;
const SW = TW;
const SH = 172;

// Excavation order: deliberate archaeologist wave across the 4x3 grid
const DIG_ORDER = [
  [0, 0], [1, 0], [0, 1],
  [2, 0], [1, 1], [0, 2],
  [3, 0], [2, 1], [1, 2],
  [3, 1], [2, 2], [3, 2],
];

const CONTEXT_NUMS = [
  'C-101', 'C-102', 'C-103',
  'C-104', 'C-105', 'C-106',
  'C-107', 'C-108', 'C-109',
  'C-110', 'C-111', 'C-112',
];

const COL_LETTERS = ['A', 'B', 'C', 'D'];

const CHAPTERS = [
  {
    at: 0,
    eyebrow: 'Site 214-B · Trench IV',
    phase: 'Stripping Topsoil',
    lead: 'Corner baulks are pegged and strung; square A1 opens first to reveal context chalk over the outer mosaic band.',
  },
  {
    at: 0.30,
    eyebrow: 'Site 214-B · Mid-Excavation',
    phase: 'Lifting Subsoil & Rubble',
    lead: 'Context tags chalk up square by square as dark loam gives way to Roman tesserae and the amphora emerges in section.',
  },
  {
    at: 0.80,
    eyebrow: 'Site 214-B · Full Exposure',
    phase: 'Mosaic Exposed',
    lead: 'All twelve squares stand clean beneath taut datum strings and levelling boards; the full amphora rests intact at base.',
  },
];

// Deterministic PRNG
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pre-render full Roman geometric mosaic floor made of individual tesserae ONCE
const mosaicCanvas = document.createElement('canvas');
mosaicCanvas.width = TW;
mosaicCanvas.height = TH;
const mCtx = mosaicCanvas.getContext('2d');

(function buildRomanMosaic() {
  const rng = mulberry32(41022);
  // Warm aged lime mortar grout base
  mCtx.fillStyle = '#bfb39a';
  mCtx.fillRect(0, 0, TW, TH);

  const colors = {
    cream: ['#e3d9c3', '#d8cdb5', '#ede4cf'],
    terra: ['#b55233', '#9d4329', '#c86240'],
    cobalt: ['#315d91', '#274c78', '#416ea5'],
    ochre: ['#cf9b48', '#b88536', '#dba958'],
    dark: ['#2e2924', '#3b342d', '#24201c'],
    sage: ['#6a7d5c', '#57684b', '#7b8e6b'],
  };

  function pick(group) {
    return group[Math.floor(rng() * group.length)];
  }

  const mCx = TW / 2;
  const mCy = TH / 2;

  for (let y = 0; y < TH; y += TESS_SIZE) {
    for (let x = 0; x < TW; x += TESS_SIZE) {
      const px = x + TESS_SIZE * 0.5;
      const py = y + TESS_SIZE * 0.5;
      const dx = px - mCx;
      const dy = py - mCy;
      const dist = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);

      const ex = Math.min(px, TW - px);
      const ey = Math.min(py, TH - py);
      const edge = Math.min(ex, ey);

      let col;

      // Outer dark frame band
      if (edge < 14) {
        col = pick(colors.dark);
      } else if (edge < 24) {
        col = pick(colors.cream);
      } else if (edge < 56) {
        // Braided guilloche border in terracotta, cobalt, ochre & dark
        const along = (ex < ey ? px : py) * 0.14;
        const across = (edge - 40) / 16;
        const s1 = Math.sin(along) * 0.6;
        const s2 = Math.sin(along + Math.PI) * 0.6;
        const d1 = Math.abs(across - s1);
        const d2 = Math.abs(across - s2);
        if (Math.min(d1, d2) < 0.28) {
          col = d1 < d2 ? pick(colors.terra) : pick(colors.cobalt);
        } else if (Math.min(d1, d2) < 0.48) {
          col = pick(colors.ochre);
        } else {
          col = pick(colors.dark);
        }
      } else if (edge < 66) {
        col = pick(colors.cream);
      } else if (edge < 78) {
        // Inner toothed wave crest
        const tooth = ((Math.floor(px / 14) + Math.floor(py / 14)) % 2 === 0);
        col = tooth ? pick(colors.dark) : pick(colors.cream);
      } else if (dist < 138) {
        // Central Roman circular rosette medallion
        if (dist < 18) {
          col = pick(colors.ochre);
        } else if (dist < 30) {
          col = pick(colors.dark);
        } else if (dist < 96) {
          const petal = Math.pow(Math.abs(Math.cos(4 * ang)), 0.72);
          const outerEdge = 36 + petal * 56;
          if (dist < outerEdge) {
            const pIdx = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 8) % 2;
            if (dist > outerEdge - 8) col = pick(colors.dark);
            else col = pIdx === 0 ? pick(colors.terra) : pick(colors.ochre);
          } else {
            col = pick(colors.cream);
          }
        } else if (dist < 108) {
          col = pick(colors.cobalt);
        } else if (dist < 126) {
          const leaf = Math.cos(16 * ang);
          col = leaf > 0 ? pick(colors.sage) : pick(colors.cream);
        } else {
          col = pick(colors.dark);
        }
      } else {
        // Corner ivy / palmette medallions & diamond field
        const cDist = Math.min(
          Math.hypot(px - 154, py - 140),
          Math.hypot(px - (TW - 154), py - 140),
          Math.hypot(px - 154, py - (TH - 140)),
          Math.hypot(px - (TW - 154), py - (TH - 140))
        );
        if (cDist < 42) {
          if (cDist < 12) col = pick(colors.ochre);
          else if (cDist < 26) col = pick(colors.cobalt);
          else if (cDist < 34) col = pick(colors.cream);
          else col = pick(colors.terra);
        } else if (Math.abs((Math.abs(dx) + Math.abs(dy)) % 42 - 21) < 3.5 && dist > 152) {
          col = pick(colors.dark);
        } else if (Math.abs(dx) > 158 && Math.abs(dy) < 58) {
          // Flanking diamond knots on left/right wings
          const kd = Math.abs(Math.abs(dx) - 245) + Math.abs(dy);
          if (kd < 20) col = pick(colors.terra);
          else if (kd < 34) col = pick(colors.ochre);
          else if (kd < 42) col = pick(colors.cobalt);
          else col = pick(colors.cream);
        } else {
          col = pick(colors.cream);
        }
      }

      // Draw slightly organic individual tessera tile
      const jx = (rng() - 0.5) * 0.8;
      const jy = (rng() - 0.5) * 0.8;
      mCtx.fillStyle = col;
      mCtx.fillRect(x + 0.7 + jx, y + 0.7 + jy, TESS_SIZE - 1.35, TESS_SIZE - 1.35);
    }
  }

  // Subtle sunlit warm patina across the antique floor
  const light = mCtx.createLinearGradient(0, 0, TW, TH);
  light.addColorStop(0, 'rgba(255, 244, 218, 0.14)');
  light.addColorStop(0.55, 'rgba(255, 244, 218, 0.02)');
  light.addColorStop(1, 'rgba(42, 32, 22, 0.18)');
  mCtx.fillStyle = light;
  mCtx.fillRect(0, 0, TW, TH);

  // Subtle antique fracture hairline
  mCtx.strokeStyle = 'rgba(54, 43, 33, 0.42)';
  mCtx.lineWidth = 1.5;
  mCtx.beginPath();
  mCtx.moveTo(210, 86);
  mCtx.lineTo(256, 134);
  mCtx.lineTo(298, 152);
  mCtx.lineTo(324, 198);
  mCtx.stroke();
})();

// Pre-render soil texture tile ONCE for each unexcavated square
const soilCanvas = document.createElement('canvas');
soilCanvas.width = TW;
soilCanvas.height = TH;
const soCtx = soilCanvas.getContext('2d');
(function buildSoilLayer() {
  const rng = mulberry32(99104);
  const grad = soCtx.createLinearGradient(0, 0, TW, TH);
  grad.addColorStop(0, '#5a4332');
  grad.addColorStop(0.5, '#4c3829');
  grad.addColorStop(1, '#3e2d21');
  soCtx.fillStyle = grad;
  soCtx.fillRect(0, 0, TW, TH);

  // Fine trowel drag streaks
  soCtx.strokeStyle = 'rgba(30, 20, 14, 0.28)';
  soCtx.lineWidth = 1.5;
  for (let y = 8; y < TH; y += 11) {
    soCtx.beginPath();
    soCtx.moveTo(0, y + (rng() - 0.5) * 4);
    soCtx.bezierCurveTo(TW * 0.3, y + 6, TW * 0.7, y - 5, TW, y + (rng() - 0.5) * 4);
    soCtx.stroke();
  }

  // Pebbles, root flecks, and pale limestone grit
  for (let i = 0; i < 1600; i++) {
    const px = rng() * TW;
    const py = rng() * TH;
    const sz = 1 + rng() * 3.2;
    const r = rng();
    if (r < 0.14) soCtx.fillStyle = 'rgba(198, 184, 158, 0.38)';
    else if (r < 0.28) soCtx.fillStyle = 'rgba(164, 92, 62, 0.32)'; // crushed tile fleck
    else soCtx.fillStyle = rng() > 0.5 ? 'rgba(28, 19, 13, 0.45)' : 'rgba(116, 89, 66, 0.35)';
    soCtx.fillRect(px, py, sz, sz * 0.85);
  }
})();

// Helper: draw rich terracotta Roman amphora in section
function drawAmphora(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Ambient shadow niche behind amphora
  ctx.fillStyle = 'rgba(18, 13, 9, 0.42)';
  ctx.beginPath();
  ctx.ellipse(3, 6, 28, 44, 0, 0, Math.PI * 2);
  ctx.fill();

  // Twin arched handles
  ctx.strokeStyle = '#9c4c2f';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, -32);
  ctx.quadraticCurveTo(-28, -34, -22, -8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(8, -32);
  ctx.quadraticCurveTo(28, -34, 22, -8);
  ctx.stroke();

  // Handle inner highlights
  ctx.strokeStyle = '#cb724d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9, -32);
  ctx.quadraticCurveTo(-26, -33, -21, -10);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(9, -32);
  ctx.quadraticCurveTo(26, -33, 21, -10);
  ctx.stroke();

  // Main body + pointed toe silhouette
  const bodyGrad = ctx.createLinearGradient(-22, 0, 22, 0);
  bodyGrad.addColorStop(0, '#7e3922');
  bodyGrad.addColorStop(0.32, '#c86a44');
  bodyGrad.addColorStop(0.62, '#ae5233');
  bodyGrad.addColorStop(1, '#5e2918');

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#2c170f';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-8, -38); // neck left
  ctx.lineTo(-8, -22);
  ctx.bezierCurveTo(-24, -14, -26, 8, -16, 26);
  ctx.quadraticCurveTo(-6, 42, -3, 52); // tapered spike toe
  ctx.lineTo(3, 52);
  ctx.quadraticCurveTo(6, 42, 16, 26);
  ctx.bezierCurveTo(26, 8, 24, -14, 8, -22);
  ctx.lineTo(8, -38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Horizontal wheel-thrown ribs
  ctx.strokeStyle = 'rgba(62, 26, 14, 0.35)';
  ctx.lineWidth = 1;
  for (const ry of [-8, 2, 12, 22]) {
    const rw = ry === 22 ? 14 : 20;
    ctx.beginPath();
    ctx.moveTo(-rw, ry);
    ctx.quadraticCurveTo(0, ry + 3.5, rw, ry);
    ctx.stroke();
  }

  // Flared terracotta rim lip
  ctx.fillStyle = '#cf744e';
  ctx.beginPath();
  ctx.roundRect(-12, -44, 24, 7, 3);
  ctx.fill();
  ctx.stroke();

  // Dark mouth opening ellipse
  ctx.fillStyle = '#2b1912';
  ctx.beginPath();
  ctx.ellipse(0, -43, 8, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawWoodenLevellingBoards(ctx) {
  const bw = 18; // board width
  // Drop shadows beneath raised shoring boards
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(TX - bw - 4, TY - bw + 6, TW + bw * 2 + 14, TH + bw * 2 + 10);
  ctx.restore();

  // Pale weathered pine levelling boards framing all four sides
  const woodGrad = ctx.createLinearGradient(TX - bw, TY - bw, TX + TW + bw, TY + TH + bw);
  woodGrad.addColorStop(0, '#c8b08a');
  woodGrad.addColorStop(0.5, '#b2976e');
  woodGrad.addColorStop(1, '#8f7550');

  ctx.fillStyle = woodGrad;
  ctx.strokeStyle = '#3f3020';
  ctx.lineWidth = 1.5;

  // Top board
  ctx.fillRect(TX - bw - 10, TY - bw, TW + (bw + 10) * 2, bw);
  ctx.strokeRect(TX - bw - 10, TY - bw, TW + (bw + 10) * 2, bw);
  // Bottom board
  ctx.fillRect(TX - bw - 10, TY + TH, TW + (bw + 10) * 2, bw);
  ctx.strokeRect(TX - bw - 10, TY + TH, TW + (bw + 10) * 2, bw);
  // Left board
  ctx.fillRect(TX - bw, TY, bw, TH);
  ctx.strokeRect(TX - bw, TY, bw, TH);
  // Right board
  ctx.fillRect(TX + TW, TY, bw, TH);
  ctx.strokeRect(TX + TW, TY, bw, TH);

  // Column meter ticks & labels along top board
  ctx.fillStyle = '#261d14';
  ctx.font = '700 11px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let c = 0; c < GRID_COLS; c++) {
    ctx.fillText(COL_LETTERS[c], TX + c * CW + CW / 2, TY - 5);
  }
  ctx.textAlign = 'right';
  for (let r = 0; r < GRID_ROWS; r++) {
    ctx.fillText(String(r + 1), TX - 6, TY + r * CH + CH / 2 + 4);
  }

  // Timber corner pegs & iron bolt heads
  const pegs = [
    [TX - 9, TY - 9], [TX + TW + 9, TY - 9],
    [TX - 9, TY + TH + 9], [TX + TW + 9, TY + TH + 9],
  ];
  for (const [px, py] of pegs) {
    ctx.fillStyle = '#433324';
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d4b47b';
    ctx.beginPath();
    ctx.arc(px, py, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStringGrid(ctx) {
  ctx.save();
  // Cast directional afternoon sun shadow from strings onto excavated trench below
  ctx.strokeStyle = 'rgba(20, 14, 10, 0.34)';
  ctx.lineWidth = 2;
  for (let c = 1; c < GRID_COLS; c++) {
    const x = TX + c * CW;
    ctx.beginPath();
    ctx.moveTo(x + 5, TY);
    ctx.lineTo(x + 5, TY + TH);
    ctx.stroke();
  }
  for (let r = 1; r < GRID_ROWS; r++) {
    const y = TY + r * CH;
    ctx.beginPath();
    ctx.moveTo(TX, y + 6);
    ctx.lineTo(TX + TW, y + 6);
    ctx.stroke();
  }

  // Crisp taut cream datum strings pinned to nails along the levelling boards
  ctx.strokeStyle = 'rgba(248, 244, 232, 0.92)';
  ctx.lineWidth = 1.4;
  for (let c = 1; c < GRID_COLS; c++) {
    const x = TX + c * CW;
    ctx.beginPath();
    ctx.moveTo(x, TY - 14);
    ctx.lineTo(x, TY + TH + 14);
    ctx.stroke();
  }
  for (let r = 1; r < GRID_ROWS; r++) {
    const y = TY + r * CH;
    ctx.beginPath();
    ctx.moveTo(TX - 14, y);
    ctx.lineTo(TX + TW + 14, y);
    ctx.stroke();
  }

  // Brass string tie-nails on board edges
  ctx.fillStyle = '#dfb86c';
  for (let c = 1; c < GRID_COLS; c++) {
    const x = TX + c * CW;
    ctx.beginPath();
    ctx.arc(x, TY - 11, 2.5, 0, Math.PI * 2);
    ctx.arc(x, TY + TH + 11, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let r = 1; r < GRID_ROWS; r++) {
    const y = TY + r * CH;
    ctx.beginPath();
    ctx.arc(TX - 11, y, 2.5, 0, Math.PI * 2);
    ctx.arc(TX + TW + 11, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSectionCut(ctx, p) {
  // Title hairline linking plan trench down to Section A–A'
  ctx.fillStyle = '#d0b289';
  ctx.font = '600 10.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("SECTION A–A'  ·  STRATIGRAPHIC PROFILE", SX, SY - 11);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(207, 196, 178, 0.72)';
  ctx.fillText('DEPTH 0.00 → −1.60 m', SX + SW, SY - 11);

  // Clip section window
  ctx.save();
  ctx.beginPath();
  ctx.rect(SX, SY, SW, SH);
  ctx.clip();

  // Dark cutaway earth background behind open trench air
  ctx.fillStyle = '#25211c';
  ctx.fillRect(SX, SY, SW, SH);

  // Strata layers (top to bottom)
  // Layer 1: Dark humus topsoil (y: 0..38)
  ctx.fillStyle = '#533e2e';
  ctx.fillRect(SX, SY, SW, 38);
  // Layer 2: Sandy colluvium / loam (y: 38..84)
  ctx.fillStyle = '#8b6d50';
  ctx.fillRect(SX, SY + 38, SW, 46);
  // Layer 3: Tile rubble & crushed lime mortar bed (y: 84..108)
  ctx.fillStyle = '#bfb294';
  ctx.fillRect(SX, SY + 84, SW, 24);
  // Layer 4: Bright Roman mosaic bedding plane (y: 108..116)
  ctx.fillStyle = '#b85335';
  ctx.fillRect(SX, SY + 108, SW, 8);
  // Layer 5: Deep ochre clay substrate (y: 116..172)
  ctx.fillStyle = '#6d5841';
  ctx.fillRect(SX, SY + 116, SW, 56);

  // Scatter subtle crushed tile specks in rubble bed
  const srng = mulberry32(5502);
  for (let i = 0; i < 160; i++) {
    const px = SX + srng() * SW;
    const py = SY + 42 + srng() * 58;
    ctx.fillStyle = srng() > 0.45 ? 'rgba(182, 84, 52, 0.55)' : 'rgba(235, 226, 206, 0.45)';
    ctx.fillRect(px, py, 3 + srng() * 5, 2 + srng() * 2.5);
  }

  // Excavated open air trench dropping column-by-column across the section
  for (let c = 0; c < GRID_COLS; c++) {
    const colOpen = Math.max(0, Math.min(1, (p - c * 0.14 + 0.08) / 0.34));
    if (colOpen <= 0.02) continue;
    const cutDepth = colOpen * 108;
    const cx0 = SX + c * CW;

    // Sky/warm museum cavity inside excavated cut
    const airGrad = ctx.createLinearGradient(cx0, SY, cx0, SY + cutDepth);
    airGrad.addColorStop(0, '#2a241e');
    airGrad.addColorStop(1, '#3b3228');
    ctx.fillStyle = airGrad;
    ctx.fillRect(cx0, SY, CW, cutDepth);

    // Crisp horizontal datum line matching exposed mosaic
    if (colOpen > 0.85) {
      ctx.fillStyle = '#e3d9c3';
      ctx.fillRect(cx0 + 2, SY + 105, CW - 4, 3);
    }

    // Crisp baulk wall line between excavated & unexcavated column
    ctx.strokeStyle = 'rgba(248, 242, 228, 0.32)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx0 + 0.5, SY + 0.5, CW - 1, cutDepth);
  }

  // Rising Roman amphora in stratigraphic lens directly at the base of trench!
  // Smoothly rises from buried (low/cropped at base) to fully exposed upright in section pocket
  const ampReveal = Math.max(0, Math.min(1, p * 1.15));
  const ampX = SX + SW * 0.5;
  const ampY = SY + 168 - ampReveal * 56; // p=0: mostly buried tip; p=0.5: halfway; p=1: fully standing proud
  drawAmphora(ctx, ampX, ampY, 0.96);

  // Subtle horizontal elevation tag next to amphora in clean clay band (zero overlap with floor stripe)
  if (p > 0.18) {
    const labelY = SY + 144;
    ctx.strokeStyle = 'rgba(235, 228, 213, 0.65)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(ampX + 34, labelY);
    ctx.lineTo(ampX + 94, labelY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f3eee3';
    ctx.font = '700 10px "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('AMPHORA  ·  EL. −1.42 m', ampX + 102, labelY + 3.5);
  }

  ctx.restore();

  // Crisp frame around Section A–A'
  ctx.strokeStyle = 'rgba(235, 228, 213, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(SX, SY, SW, SH);

  // Column tick projection marks linking plan grid down to section
  ctx.strokeStyle = 'rgba(235, 228, 213, 0.25)';
  ctx.lineWidth = 1;
  for (let c = 1; c < GRID_COLS; c++) {
    const x = SX + c * CW;
    ctx.beginPath();
    ctx.moveTo(x, TY + TH + 18);
    ctx.lineTo(x, SY);
    ctx.stroke();
  }
}

// DOM refs
const canvas = document.getElementById('trench-canvas');
const ctx = canvas.getContext('2d');
const eyebrowText = document.getElementById('eyebrow-text');
const chapterLead = document.getElementById('chapter-lead');
const phaseName = document.getElementById('phase-name');
const sqCountEl = document.getElementById('sq-count');
const progressFill = document.getElementById('progress-fill');
const elevLabel = document.getElementById('elev-label');

let lastIdx = -1;
let cw = 1280;
let ch = 720;
let dpr = 1;

function resize() {
  cw = window.innerWidth;
  ch = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(1, Math.round(cw * dpr));
  canvas.height = Math.max(1, Math.round(ch * dpr));
}

function updateUI(p, exposedCount) {
  let idx = 0;
  for (let i = CHAPTERS.length - 1; i >= 0; i--) {
    if (p >= CHAPTERS[i].at) {
      idx = i;
      break;
    }
  }
  if (idx !== lastIdx) {
    lastIdx = idx;
    const chp = CHAPTERS[idx];
    eyebrowText.textContent = chp.eyebrow;
    phaseName.textContent = chp.phase;
    chapterLead.textContent = chp.lead;
  }
  sqCountEl.textContent = `${String(exposedCount).padStart(2, '0')} / 12 SQ`;
  elevLabel.textContent = `Datum EL. −${(0.35 + p * 1.07).toFixed(2)} m`;
  progressFill.style.width = `${Math.round(p * 100)}%`;
}

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);

  // Fit 1280x720 virtual composition cleanly
  const scale = Math.min(cw / VW, ch / VH);
  const ox = (cw - VW * scale) * 0.5;
  const oy = (ch - VH * scale) * 0.5;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // 1. Draw full mosaic floor base underneath
  ctx.drawImage(mosaicCanvas, TX, TY);

  // 2. Square-by-square topsoil peel + chalk context numbers
  let exposedCount = 0;
  for (let idx = 0; idx < DIG_ORDER.length; idx++) {
    const [col, row] = DIG_ORDER[idx];
    const x = TX + col * CW;
    const y = TY + row * CH;
    // Square A1 starts partially opened at p = 0 so the first frame teases the mosaic right away!
    const startT = idx === 0 ? -0.10 : (idx - 0.35) / 13.0;
    const endT = startT + 0.19;
    const open = Math.max(0, Math.min(1, (p - startT) / (endT - startT)));
    if (open > 0.55) exposedCount++;

    if (open < 0.99) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, CW, CH);
      ctx.clip();

      // If partially open, sweep soil diagonally away leaving feathered crushed-mortar edge
      if (open > 0.01) {
        const cutPos = open * (CW + CH);
        // Pale lime mortar band hugging the moving trowel edge
        ctx.fillStyle = 'rgba(206, 194, 168, 0.85)';
        ctx.beginPath();
        ctx.moveTo(x + cutPos + 20, y);
        ctx.lineTo(x + CW + 20, y);
        ctx.lineTo(x + CW + 20, y + CH + 20);
        ctx.lineTo(x, y + CH + 20);
        ctx.lineTo(x, y + cutPos + 20);
        ctx.closePath();
        ctx.fill();

        // Remaining unexcavated topsoil polygon
        ctx.beginPath();
        ctx.moveTo(x + cutPos, y);
        ctx.lineTo(x + CW, y);
        ctx.lineTo(x + CW, y + CH);
        ctx.lineTo(x, y + CH);
        ctx.lineTo(x, y + cutPos);
        ctx.closePath();
        ctx.clip();
      }

      ctx.drawImage(soilCanvas, x - TX, y - TY, CW, CH, x, y, CW, CH);

      // Subtle inner edge shadow against excavated neighbour
      ctx.strokeStyle = 'rgba(18, 12, 8, 0.35)';
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 2, y + 2, CW - 4, CH - 4);
      ctx.restore();
    }

    // Crisp hand-chalked context number on excavating / active squares
    const ctxCode = CONTEXT_NUMS[idx];
    const sqCode = `${COL_LETTERS[col]}${row + 1}`;
    if (open > 0.04 && open < 0.96) {
      // Dark chalk tag pill at upper-left corner of active square (clear of mosaic core)
      ctx.save();
      ctx.fillStyle = 'rgba(26, 22, 18, 0.78)';
      ctx.strokeStyle = 'rgba(244, 236, 218, 0.8)';
      ctx.lineWidth = 1;
      ctx.fillRect(x + 8, y + 8, 66, 22);
      ctx.strokeRect(x + 8, y + 8, 66, 22);
      ctx.fillStyle = '#f4eedf';
      ctx.font = '700 11px "Inter Var", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(ctxCode, x + 15, y + 23);
      ctx.restore();
    } else if (open <= 0.04) {
      // Quiet chalked grid coordinate on untouched soil square
      ctx.fillStyle = 'rgba(235, 228, 213, 0.72)';
      ctx.font = '600 12px "Inter Var", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(sqCode, x + 12, y + 22);
    } else {
      // Subtle small excavated corner stamp
      ctx.fillStyle = 'rgba(28, 24, 18, 0.65)';
      ctx.fillRect(x + 6, y + 6, 48, 17);
      ctx.fillStyle = 'rgba(244, 236, 218, 0.92)';
      ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(ctxCode, x + 11, y + 18);
    }
  }

  // 3. Recessed baulk inner wall shadow
  ctx.strokeStyle = 'rgba(0,0,0,0.52)';
  ctx.lineWidth = 4;
  ctx.strokeRect(TX + 1, TY + 1, TW - 2, TH - 2);

  // 4. Weathered pine levelling boards framing the entire pit
  drawWoodenLevellingBoards(ctx);

  // 5. Crisp taut white string grid suspended above the mosaic floor
  drawStringGrid(ctx);

  // 6. Stratigraphic Section A–A' window directly beneath with rising Roman amphora
  drawSectionCut(ctx, p);

  ctx.restore();

  updateUI(p, exposedCount);
}

resize();
render(0);

const proxy = { p: 0 };
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduceMotion ? true : SCRUB,
    invalidateOnRefresh: true,
  },
  onUpdate: () => render(proxy.p),
});

window.addEventListener('resize', () => {
  resize();
  ScrollTrigger.refresh();
  render(proxy.p);
});

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => render(proxy.p));
}
