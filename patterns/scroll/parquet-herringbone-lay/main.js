import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunable knobs matching pattern.json
const SCRUB = 0.6;
const UNIT = 25;         // plank width in virtual px; length = 3 * UNIT
const RATIO = 3;         // exact 1:3 interlocking herringbone proportion
const BORDER_W = 34;     // outer quarter-sawn oak border width
const INLAY_W = 8;       // dark smoked-walnut pinstripe inlay

const VW = 1280;
const VH = 720;

// Outer room frame rectangle (clear of left editorial rail)
const RX = 408;
const RY = 78;
const RW = 812;
const RH = 564;

// Inner herringbone field rectangle inside border + walnut inlay
const FX = RX + BORDER_W + INLAY_W;
const FY = RY + BORDER_W + INLAY_W;
const FW = RW - (BORDER_W + INLAY_W) * 2;
const FH = RH - (BORDER_W + INLAY_W) * 2;
const FCX = FX + FW * 0.5;
const FCY = FY + FH * 0.5;

const CHAPTERS = [
  {
    at: 0,
    eyebrow: 'Joinery · Stage 01 / 03',
    phase: 'Setting First Rows',
    lead: 'Chalk snap lines bisect the acoustic subfloor as the first European oak tongues lock into reversed 45° arrows.',
    hint: 'Scroll to lock chevrons & plane ridge',
  },
  {
    at: 0.34,
    eyebrow: 'Joinery · Stage 02 / 03',
    phase: 'Border & Hand Plane',
    lead: 'Smoked walnut inlays frame the advancing chevron field while a brass smoothing plane skims the proud seam ridge.',
    hint: 'Fine shaving lifts flush across the miter',
  },
  {
    at: 0.78,
    eyebrow: 'Joinery · Stage 03 / 03',
    phase: 'Gleaming Finish',
    lead: 'Every arrow lies dead-flat beneath a satin oil coat as low afternoon light rakes diagonally across opposing grain.',
    hint: 'Complete · Quarter-sawn oak sheen',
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

// Pre-render 8 distinct European oak woodgrain plank sprites ONCE (2x resolution)
const OAK_VARIANTS = 8;
const OAK_PALETTE = [
  ['#c99c62', '#a87842'],
  ['#d4ad74', '#b6894f'],
  ['#bf9058', '#9e6f3b'],
  ['#cfa369', '#b08049'],
  ['#b7864e', '#946534'],
  ['#dab680', '#bb8f57'],
  ['#c5965e', '#a1733f'],
  ['#cba066', '#a97a44'],
];

const plankSprites = [];
(function buildOakSprites() {
  const pw = UNIT * RATIO * 2;
  const ph = UNIT * 2;
  for (let v = 0; v < OAK_VARIANTS; v++) {
    const c = document.createElement('canvas');
    c.width = pw;
    c.height = ph;
    const g = c.getContext('2d');
    const rng = mulberry32(7700 + v * 131);
    const [hi, lo] = OAK_PALETTE[v];

    // Base plank linear tone gradient
    const bg = g.createLinearGradient(0, 0, 0, ph);
    bg.addColorStop(0, hi);
    bg.addColorStop(0.52, lo);
    bg.addColorStop(1, hi);
    g.fillStyle = bg;
    g.fillRect(0, 0, pw, ph);

    // Rich longitudinal woodgrain cathedral fibers
    for (let i = 0; i < 24; i++) {
      const y0 = rng() * ph;
      const amp = 1.5 + rng() * 4;
      const phase = rng() * Math.PI * 2;
      g.strokeStyle = rng() > 0.35 ? 'rgba(84, 52, 24, 0.16)' : 'rgba(255, 232, 192, 0.16)';
      g.lineWidth = 0.7 + rng() * 1.4;
      g.beginPath();
      for (let x = 0; x <= pw; x += 8) {
        const yy = y0 + Math.sin(x * 0.035 + phase) * amp;
        if (x === 0) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
    }

    // Subtle tiny dark oak pores
    g.fillStyle = 'rgba(64, 38, 16, 0.22)';
    for (let i = 0; i < 38; i++) {
      g.fillRect(rng() * pw, rng() * ph, 3 + rng() * 9, 0.9);
    }

    // Occasional subtle tight pin knot
    if (v % 3 === 1) {
      const kx = 24 + rng() * (pw - 48);
      const ky = 12 + rng() * (ph - 24);
      g.fillStyle = 'rgba(72, 42, 18, 0.38)';
      g.beginPath();
      g.ellipse(kx, ky, 5, 2.5, 0.1, 0, Math.PI * 2);
      g.fill();
    }

    // Crisp micro-bevel seam highlight & shadow around block perimeter
    g.strokeStyle = 'rgba(255, 242, 214, 0.34)';
    g.lineWidth = 1.5;
    g.strokeRect(1, 1, pw - 2, ph - 2);
    g.strokeStyle = 'rgba(56, 34, 15, 0.56)';
    g.lineWidth = 1.5;
    g.strokeRect(0.25, 0.25, pw - 0.5, ph - 0.5);

    plankSprites.push(c);
  }
})();

// Build exact periodic 1:3 herringbone plank lattice rotated -45 deg
// e1 = (1, 1) -> pure horizontal +x chevron column after -45° rotation!
// e2 = (3, -3) -> pure vertical -y stack after -45° rotation!
const planks = [];
const COS45 = Math.SQRT1_2;
const SIN45 = Math.SQRT1_2;
function gridToLocal(gx, gy) {
  // Rotate by -45 degrees
  return [
    (gx * COS45 + gy * SIN45) * UNIT,
    (-gx * SIN45 + gy * COS45) * UNIT,
  ];
}

const seedRng = mulberry32(2026);
for (let m = -18; m <= 18; m++) {
  for (let n = -6; n <= 6; n++) {
    const bx = m + RATIO * n;
    const by = m - RATIO * n;

    // Two planks per periodic pair: H (k x 1) and V (1 x k)
    const items = [
      { gx: bx, gy: by, horiz: true },
      { gx: bx, gy: by + 1, horiz: false },
    ];
    for (const it of items) {
      const cxG = it.gx + (it.horiz ? RATIO * 0.5 : 0.5);
      const cyG = it.gy + (it.horiz ? 0.5 : RATIO * 0.5);
      const [lx, ly] = gridToLocal(cxG, cyG);
      // Generous bounding test so edge planks clip cleanly against border
      if (Math.abs(lx) > FW * 0.5 + 88 || Math.abs(ly) > FH * 0.5 + 88) continue;

      planks.push({
        lx,
        ly,
        m,
        horiz: it.horiz,
        variant: Math.floor(seedRng() * OAK_VARIANTS),
        jitter: seedRng() * 0.015,
      });
    }
  }
}

// Normalize row index m into 0..1 from left edge to right edge
let minX = Infinity;
let maxX = -Infinity;
for (const pk of planks) {
  if (pk.lx < minX) minX = pk.lx;
  if (pk.lx > maxX) maxX = pk.lx;
}
const TOTAL_M = new Set(planks.map((p) => p.m)).size;
const minM = Math.min(...planks.map((p) => p.m));
const maxM = Math.max(...planks.map((p) => p.m));

// Helper: easeOutBack for crisp tongue-and-groove click feel
function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// Draw top-down brass & rosewood smoothing hand plane with curling wood shaving
function drawHandPlane(ctx, x, y, angle, curlProgress) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Crisp directional floor shadow beneath plane body
  ctx.save();
  ctx.fillStyle = 'rgba(32, 20, 10, 0.34)';
  ctx.beginPath();
  ctx.roundRect(-48 + 8, -20 + 11, 104, 42, 6);
  ctx.fill();
  ctx.restore();

  // Golden curling spiral oak wood shaving emerging forward/side from plane mouth
  const curlLen = 0.55 + Math.sin(curlProgress * Math.PI) * 0.45;
  ctx.save();
  ctx.translate(4, -8);
  const shGrad = ctx.createLinearGradient(0, 0, -48, -46);
  shGrad.addColorStop(0, '#f3d49b');
  shGrad.addColorStop(0.55, '#dfa85c');
  shGrad.addColorStop(1, '#c3843c');
  ctx.strokeStyle = shGrad;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-18, -18 * curlLen, -42, -8, -48, -32 * curlLen);
  ctx.bezierCurveTo(-52, -48 * curlLen, -26, -54 * curlLen, -20, -34 * curlLen);
  ctx.stroke();

  // Shaving dark edge outline
  ctx.strokeStyle = 'rgba(110, 68, 28, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Cast dark steel & brass sole plate
  const soleGrad = ctx.createLinearGradient(-50, -21, 52, 21);
  soleGrad.addColorStop(0, '#2a2a2e');
  soleGrad.addColorStop(0.35, '#46474d');
  soleGrad.addColorStop(0.6, '#b88940');
  soleGrad.addColorStop(1, '#222226');
  ctx.fillStyle = soleGrad;
  ctx.strokeStyle = '#1b1815';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-50, -20, 102, 40, 5);
  ctx.fill();
  ctx.stroke();

  // Brass cheek rim highlights
  ctx.strokeStyle = '#e5be70';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-44, -17);
  ctx.lineTo(44, -17);
  ctx.moveTo(-44, 17);
  ctx.lineTo(44, 17);
  ctx.stroke();

  // Polished steel blade iron & brass lever cap
  ctx.fillStyle = '#c9cdd1';
  ctx.fillRect(-10, -14, 16, 28);
  ctx.fillStyle = '#c99748';
  ctx.fillRect(-20, -11, 14, 22);
  ctx.strokeStyle = '#3a2b1c';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-20, -11, 14, 22);

  // Brass cap screw
  ctx.fillStyle = '#f2d38a';
  ctx.beginPath();
  ctx.arc(-13, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Turned rosewood front knob
  const knobGrad = ctx.createRadialGradient(28, -2, 2, 30, 0, 12);
  knobGrad.addColorStop(0, '#854630');
  knobGrad.addColorStop(0.65, '#4e2418');
  knobGrad.addColorStop(1, '#29110a');
  ctx.fillStyle = knobGrad;
  ctx.beginPath();
  ctx.arc(30, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#200f09';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Rosewood rear tote handle
  const toteGrad = ctx.createLinearGradient(-44, -7, -22, 7);
  toteGrad.addColorStop(0, '#30160d');
  toteGrad.addColorStop(0.45, '#783c28');
  toteGrad.addColorStop(1, '#3e1b10');
  ctx.fillStyle = toteGrad;
  ctx.beginPath();
  ctx.roundRect(-45, -7, 24, 14, 6);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawSubfloor(ctx) {
  // Architectural recessed shadow outside room border
  ctx.save();
  ctx.fillStyle = 'rgba(42, 30, 18, 0.16)';
  ctx.fillRect(RX + 8, RY + 12, RW + 4, RH + 4);
  ctx.restore();

  // Dark acoustic cork/plywood subfloor base
  const subGrad = ctx.createLinearGradient(RX, RY, RX + RW, RY + RH);
  subGrad.addColorStop(0, '#494743');
  subGrad.addColorStop(1, '#3a3834');
  ctx.fillStyle = subGrad;
  ctx.fillRect(RX, RY, RW, RH);

  // Subtle acoustic grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  for (let x = FX; x < FX + FW; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, FY);
    ctx.lineTo(x, FY + FH);
    ctx.stroke();
  }
  for (let y = FY; y < FY + FH; y += 64) {
    ctx.beginPath();
    ctx.moveTo(FX, y);
    ctx.lineTo(FX + FW, y);
    ctx.stroke();
  }

  // Crisp blue-white chalk snap centerlines & 45° herringbone guide axes
  ctx.save();
  ctx.strokeStyle = 'rgba(182, 206, 224, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(FX, FCY);
  ctx.lineTo(FX + FW, FCY);
  ctx.moveTo(FCX, FY);
  ctx.lineTo(FCX, FY + FH);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(222, 198, 152, 0.25)';
  ctx.beginPath();
  ctx.moveTo(FCX - 240, FCY - 240);
  ctx.lineTo(FCX + 240, FCY + 240);
  ctx.moveTo(FCX - 240, FCY + 240);
  ctx.lineTo(FCX + 240, FCY - 240);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawBorderSide(ctx, side, t) {
  if (t <= 0.01) return;
  const e = Math.min(1, t);
  const offset = (1 - e) * 32;

  ctx.save();
  ctx.globalAlpha = Math.min(1, e * 1.4);

  const oakGrad = ctx.createLinearGradient(RX, RY, RX + RW, RY + RH);
  oakGrad.addColorStop(0, '#c99c62');
  oakGrad.addColorStop(0.5, '#b6864c');
  oakGrad.addColorStop(1, '#9d6e3b');

  // Mitered trapezoid helper
  function drawTrapezoid(pts, fill) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = '#3b2613';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const x0 = RX, y0 = RY, x1 = RX + RW, y1 = RY + RH;
  const b = BORDER_W;
  const w = INLAY_W;

  if (side === 'top') {
    ctx.translate(0, -offset);
    drawTrapezoid([[x0, y0], [x1, y0], [x1 - b, y0 + b], [x0 + b, y0 + b]], oakGrad);
    drawTrapezoid([[x0 + b, y0 + b], [x1 - b, y0 + b], [x1 - b - w, y0 + b + w], [x0 + b + w, y0 + b + w]], '#3a2417');
  } else if (side === 'bottom') {
    ctx.translate(0, offset);
    drawTrapezoid([[x0, y1], [x1, y1], [x1 - b, y1 - b], [x0 + b, y1 - b]], oakGrad);
    drawTrapezoid([[x0 + b, y1 - b], [x1 - b, y1 - b], [x1 - b - w, y1 - b - w], [x0 + b + w, y1 - b - w]], '#3a2417');
  } else if (side === 'left') {
    ctx.translate(-offset, 0);
    drawTrapezoid([[x0, y0], [x0 + b, y0 + b], [x0 + b, y1 - b], [x0, y1]], oakGrad);
    drawTrapezoid([[x0 + b, y0 + b], [x0 + b + w, y0 + b + w], [x0 + b + w, y1 - b - w], [x0 + b, y1 - b]], '#3a2417');
  } else if (side === 'right') {
    ctx.translate(offset, 0);
    drawTrapezoid([[x1, y0], [x1 - b, y0 + b], [x1 - b, y1 - b], [x1, y1]], oakGrad);
    drawTrapezoid([[x1 - b, y0 + b], [x1 - b - w, y0 + b + w], [x1 - b - w, y1 - b - w], [x1 - b, y1 - b]], '#3a2417');
  }

  ctx.restore();
}

function drawRakingLightAndSheen(ctx, lightGain) {
  if (lightGain <= 0.01) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(RX, RY, RW, RH);
  ctx.clip();

  // Warm diagonal low-angle window sunlight sweeping left-top -> right-bottom
  const sweepGrad = ctx.createLinearGradient(RX - 40, RY + 40, RX + RW * 0.92, RY + RH * 0.88);
  sweepGrad.addColorStop(0, `rgba(255, 244, 214, ${0.42 * lightGain})`);
  sweepGrad.addColorStop(0.28, `rgba(255, 232, 184, ${0.28 * lightGain})`);
  sweepGrad.addColorStop(0.62, `rgba(255, 224, 168, ${0.06 * lightGain})`);
  sweepGrad.addColorStop(1, `rgba(38, 22, 10, ${0.26 * lightGain})`);
  ctx.fillStyle = sweepGrad;
  ctx.fillRect(RX, RY, RW, RH);

  // Soft architectural window mullion shafts raking across varnished oak
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = `rgba(255, 238, 198, ${0.19 * lightGain})`;
  for (let i = 0; i < 3; i++) {
    const sx = RX + 60 + i * 240;
    ctx.beginPath();
    ctx.moveTo(sx, RY - 20);
    ctx.lineTo(sx + 135, RY - 20);
    ctx.lineTo(sx + 320, RY + RH + 20);
    ctx.lineTo(sx + 185, RY + RH + 20);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

// DOM refs
const canvas = document.getElementById('parquet-canvas');
const ctx = canvas.getContext('2d');
const eyebrowText = document.getElementById('eyebrow-text');
const chapterLead = document.getElementById('chapter-lead');
const phaseName = document.getElementById('phase-name');
const rowCountEl = document.getElementById('row-count');
const progressFill = document.getElementById('progress-fill');
const phaseHint = document.getElementById('phase-hint');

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

function updateUI(p, lockedRows) {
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
    phaseHint.textContent = chp.hint;
  }
  const shown = Math.max(2, Math.min(TOTAL_M, lockedRows));
  rowCountEl.textContent = `${String(shown).padStart(2, '0')} / ${TOTAL_M} rows`;
  progressFill.style.width = `${Math.round(p * 100)}%`;
}

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);

  const scale = Math.min(cw / VW, ch / VH);
  const ox = (cw - VW * scale) * 0.5;
  const oy = (ch - VH * scale) * 0.5;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  // 1. Acoustic subfloor + chalk snap lines
  drawSubfloor(ctx);

  // Raking anisotropic chevron sheen rises across final chapter
  const sheenGain = Math.max(0, Math.min(1, (p - 0.68) / 0.30));

  // 2. Clip herringbone field inside walnut inlay frame
  ctx.save();
  ctx.beginPath();
  ctx.rect(FX, FY, FW, FH);
  ctx.clip();

  const wDraw = UNIT * RATIO;
  const hDraw = UNIT;
  let maxLockedM = minM;

  // Draw settled planks first, then lifting/clicking planks on top for crisp shadow depth
  const activePlanks = [];
  for (let i = 0; i < planks.length; i++) {
    const pk = planks[i];
    const rowNorm = (pk.m - minM) / (maxM - minM);
    // Keep first 3 chevron rows solid and gleaming right at p=0 so stop 0 reads vividly
    const startT = rowNorm * 0.60 - 0.16 + pk.jitter;
    const endT = startT + 0.14;
    const localT = (p - startT) / (endT - startT);
    if (localT <= 0) continue;
    if (localT >= 1) {
      if (pk.m > maxLockedM) maxLockedM = pk.m;
      ctx.save();
      ctx.translate(FCX + pk.lx, FCY + pk.ly);
      ctx.rotate(pk.horiz ? -Math.PI / 4 : Math.PI / 4);
      ctx.drawImage(plankSprites[pk.variant], -wDraw / 2, -hDraw / 2, wDraw, hDraw);

      // Anisotropic grain sheen: opposite arrows catch raking light differently!
      if (sheenGain > 0.01) {
        ctx.fillStyle = pk.horiz
          ? `rgba(255, 240, 200, ${(0.22 * sheenGain).toFixed(3)})`
          : `rgba(52, 28, 10, ${(0.16 * sheenGain).toFixed(3)})`;
        ctx.fillRect(-wDraw / 2, -hDraw / 2, wDraw, hDraw);
      }
      ctx.restore();
    } else {
      activePlanks.push({ pk, localT });
    }
  }

  // Draw clicking-in planks lifted gently with exposed tongue & drop shadow
  for (const { pk, localT } of activePlanks) {
    const ease = easeOutBack(Math.min(1, localT));
    const slide = (1 - ease) * 34;
    const lift = Math.max(0, 1 - localT) * 10;
    const alpha = Math.min(1, localT * 1.6);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(FCX + pk.lx, FCY + pk.ly);
    ctx.rotate(pk.horiz ? -Math.PI / 4 : Math.PI / 4);
    ctx.translate(slide, -lift);

    // Contact shadow on subfloor below lifted oak block
    ctx.fillStyle = `rgba(24, 16, 10, ${(0.38 * (1 - localT)).toFixed(3)})`;
    ctx.fillRect(-wDraw / 2 + 6, -hDraw / 2 + 10, wDraw, hDraw);

    // Tiny protruding pale oak tongue edge on trailing end
    if (localT < 0.85) {
      ctx.fillStyle = '#e1be88';
      ctx.fillRect(-wDraw / 2 - 4, -hDraw / 2 + 6, 4, hDraw - 12);
    }

    ctx.drawImage(plankSprites[pk.variant], -wDraw / 2, -hDraw / 2, wDraw, hDraw);
    ctx.restore();
  }

  ctx.restore();

  // 3. Mitered oak & smoked-walnut border framing the field
  drawBorderSide(ctx, 'left', (p - 0.16) / 0.22);
  drawBorderSide(ctx, 'top', (p - 0.28) / 0.22);
  drawBorderSide(ctx, 'bottom', (p - 0.34) / 0.22);
  drawBorderSide(ctx, 'right', (p - 0.64) / 0.20);

  // Outer brass edge hairline trim once border settles
  const roomDone = Math.max(0, Math.min(1, (p - 0.72) / 0.22));
  if (roomDone > 0.02) {
    ctx.strokeStyle = `rgba(182, 138, 66, ${(0.72 * roomDone).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(RX - 1, RY - 1, RW + 2, RH + 2);
  }

  // 4. Low-angle raking afternoon window light across completed chevrons
  drawRakingLightAndSheen(ctx, sheenGain);

  // 5. Traditional brass & rosewood hand plane skimming the last ridge
  // Visible and active through mid-frame (~0.40..0.90), gliding right off by 0.94
  if (p >= 0.36 && p <= 0.94) {
    const pt = (p - 0.36) / 0.58;
    const planeX = FX + 110 + pt * (FW + 130);
    const planeY = FY + 48; // cleanly framed inside the inner field ridge seam with curling shaving clear of border
    const fade = pt > 0.88 ? Math.max(0, 1 - (pt - 0.88) / 0.12) : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    drawHandPlane(ctx, planeX, planeY, 0.04, pt);
    ctx.restore();
  }

  // Clean architectural dimension callouts outside floor edge
  ctx.fillStyle = '#7d6b58';
  ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('4,800 mm · FINISHED ROOM FIELD', RX + RW / 2, RY + RH + 24);

  ctx.restore();

  const lockedRows = p > 0.72 ? TOTAL_M : maxLockedM - minM + 1;
  updateUI(p, lockedRows);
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
