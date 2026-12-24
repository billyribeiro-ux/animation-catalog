import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('bookCanvas');
const ctx = canvas.getContext('2d');
const pencilProp = document.getElementById('pencilProp');
const eraserProp = document.getElementById('eraserProp');
const statusText = document.getElementById('statusText');
const statusDot = document.getElementById('statusDot');
const progressFill = document.getElementById('progressFill');
const marks = [
  document.getElementById('mark0'),
  document.getElementById('mark1'),
  document.getElementById('mark2'),
];

const W = 1040;
const H = 516;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
canvas.width = Math.round(W * DPR);
canvas.height = Math.round(H * DPR);
ctx.scale(DPR, DPR);

// Deterministic PRNG for organic toothy graphite texture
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

// Book grid layout (clean dedicated row for stylist headers so zero overlap!)
const TOP_HEADER = 88;
const ROW_H = 48; // 8 rows: 09:00..16:00 -> 384px + header 88 + footer 44 = 516
const HOURS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'];

// 2 columns per page, clean center spine around x=520
const COLS = [
  { name: 'MARGOT', sub: 'CHAIR 01', x: 76, w: 204, timeX: 20 },
  { name: 'SORA', sub: 'CHAIR 02', x: 288, w: 204, timeX: 20 },
  { name: 'DAVID', sub: 'CHAIR 03', x: 584, w: 204, timeX: 528 },
  { name: 'CLAIRE', sub: 'CHAIR 04', x: 796, w: 204, timeX: 528 },
];

// Schedule entries (span = hours, erasable flags Hannah Park in Sora 12:00!)
const ENTRIES = [
  // Morning wave (written first, complete before p = 0.50)
  { col: 0, row: 0, span: 1.5, name: 'Elena Moss', service: 'Cut & Blowdry', vip: true, t0: 0.05, t1: 0.13 },
  { col: 1, row: 0, span: 1.0, name: 'Maya Chen', service: 'Gloss Tone', t0: 0.10, t1: 0.17 },
  { col: 2, row: 0, span: 1.0, name: 'Julian West', service: 'Classic Taper', t0: 0.15, t1: 0.22 },
  { col: 3, row: 0.5, span: 1.5, name: 'Nadia Patel', service: 'Silk Press', t0: 0.20, t1: 0.27 },
  { col: 0, row: 2, span: 1.0, name: 'Iris Varga', service: 'Bang Trim + Style', t0: 0.25, t1: 0.31 },
  { col: 2, row: 1.5, span: 1.5, name: 'Theo Brooks', service: 'Scissor Cut', t0: 0.29, t1: 0.36 },
  { col: 1, row: 1.5, span: 1.0, name: 'Priya Rao', service: 'Root Touch-up', t0: 0.34, t1: 0.40 },
  { col: 3, row: 2.5, span: 1.0, name: 'Claire Dunn', service: 'Keratin Express', t0: 0.38, t1: 0.44 },

  // Midday wave — THIS is the featured slot being written at p = 0.50 and ERASED at p = 1.0!
  {
    col: 1,
    row: 3,
    span: 2.0,
    name: 'Hannah Park',
    service: 'Full Balayage',
    vip: true,
    note: 'patch ok',
    erasable: true,
    t0: 0.43,
    t1: 0.55,
  },

  // Afternoon wave
  { col: 0, row: 3.5, span: 1.5, name: 'Camille Leroy', service: 'French Bob', t0: 0.51, t1: 0.57 },
  { col: 2, row: 3.5, span: 1.0, name: 'Omar Hassan', service: 'Cut & Beard', t0: 0.54, t1: 0.60 },
  { col: 3, row: 4, span: 1.5, name: 'Sofia Lind', service: 'Bridal Trial', vip: true, t0: 0.57, t1: 0.63 },
  { col: 0, row: 5.5, span: 1.5, name: 'Tessa Reid', service: 'Copper Tint', t0: 0.60, t1: 0.66 },
  { col: 1, row: 5.5, span: 1.5, name: 'Leo Martins', service: 'Dry Texture Cut', t0: 0.62, t1: 0.68 },
  { col: 2, row: 5.5, span: 1.5, name: 'Amina Cole', service: 'Scalp Spa + Blow', t0: 0.64, t1: 0.70 },
  { col: 3, row: 6, span: 1.5, name: 'Grace Kim', service: 'Tone & Trim', t0: 0.66, t1: 0.72 },
];

// Precompute realistic pink eraser crumbs + graphite dust flecks around SORA 12:00 slot
const ERASED_SLOT = {
  x: COLS[1].x + 2,
  y: TOP_HEADER + 3 * ROW_H + 2,
  w: COLS[1].w - 4,
  h: 2 * ROW_H - 4,
};

const CRUMBS = [];
{
  const rand = mulberry32(90210);
  for (let i = 0; i < 48; i++) {
    const spreadX = (rand() - 0.42) * (ERASED_SLOT.w + 74);
    const spreadY = (rand() - 0.46) * (ERASED_SLOT.h + 52);
    const cx = ERASED_SLOT.x + ERASED_SLOT.w * 0.5 + spreadX;
    const cy = ERASED_SLOT.y + ERASED_SLOT.h * 0.5 + spreadY;
    const kind = rand() < 0.72 ? 'pink' : 'dust';
    CRUMBS.push({
      cx,
      cy,
      rx: kind === 'pink' ? 1.8 + rand() * 3.8 : 0.8 + rand() * 1.4,
      ry: kind === 'pink' ? 1.0 + rand() * 1.8 : 0.6 + rand() * 1.0,
      rot: rand() * Math.PI,
      shade: kind === 'pink' ? (rand() < 0.5 ? '#df8b8e' : '#cb7276') : '#5d5b59',
      appear: 0.73 + rand() * 0.21,
      driftX: (rand() - 0.5) * 14,
      driftY: rand() * 8,
    });
  }
}

// Precompute subtle cream paper tooth specks once
const paperGrain = document.createElement('canvas');
paperGrain.width = 240;
paperGrain.height = 240;
{
  const pctx = paperGrain.getContext('2d');
  const r = mulberry32(1337);
  for (let i = 0; i < 1600; i++) {
    const x = r() * 240;
    const y = r() * 240;
    const a = r() * 0.055;
    pctx.fillStyle = r() < 0.5 ? `rgba(125,105,74,${a})` : `rgba(255,252,244,${a * 1.4})`;
    pctx.fillRect(x, y, 1.5, 1.5);
  }
}
const grainPattern = ctx.createPattern(paperGrain, 'repeat');

// Draw the ruled cream spread base
function drawPaperSpread() {
  // Base cream tone
  ctx.fillStyle = '#f6efde';
  ctx.fillRect(0, 0, W, H);

  // Subtle paper fiber grain
  ctx.fillStyle = grainPattern;
  ctx.fillRect(0, 0, W, H);

  // Subtle left/right page curvature & center binding gutter shadow
  const gutter = ctx.createLinearGradient(470, 0, 560, 0);
  gutter.addColorStop(0, 'rgba(65, 48, 30, 0)');
  gutter.addColorStop(0.46, 'rgba(65, 48, 30, 0.14)');
  gutter.addColorStop(0.55, 'rgba(40, 28, 16, 0.26)');
  gutter.addColorStop(0.62, 'rgba(65, 48, 30, 0.12)');
  gutter.addColorStop(1, 'rgba(65, 48, 30, 0)');
  ctx.fillStyle = gutter;
  ctx.fillRect(470, 0, 90, H);

  // Crisp page outer edge shading
  const leftEdge = ctx.createLinearGradient(0, 0, 18, 0);
  leftEdge.addColorStop(0, 'rgba(72, 54, 34, 0.12)');
  leftEdge.addColorStop(1, 'rgba(72, 54, 34, 0)');
  ctx.fillStyle = leftEdge;
  ctx.fillRect(0, 0, 18, H);

  const rightEdge = ctx.createLinearGradient(W - 18, 0, W, 0);
  rightEdge.addColorStop(0, 'rgba(72, 54, 34, 0)');
  rightEdge.addColorStop(1, 'rgba(72, 54, 34, 0.12)');
  ctx.fillStyle = rightEdge;
  ctx.fillRect(W - 18, 0, 18, H);

  // Printed page headers (top dedicated title band y=18..46)
  ctx.fillStyle = '#3d332a';
  ctx.font = '600 17px "Lora Var", Georgia, serif';
  ctx.fillText('Saturday, 14 November', 24, 30);
  ctx.fillStyle = '#8b7968';
  ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  ctx.fillText('WEEK 46  ·  SALON LEDGER', 24, 46);

  ctx.fillStyle = '#3d332a';
  ctx.font = '600 14.5px "Lora Var", Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText('ATELIER NO. 9', 1002, 30);
  ctx.fillStyle = '#8b7968';
  ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  ctx.fillText('FOUR CHAIRS  ·  OPEN 09–17', 1002, 46);
  ctx.textAlign = 'left';

  // Subtle divider above stylist names band
  ctx.strokeStyle = 'rgba(139, 121, 104, 0.28)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(20, 56);
  ctx.lineTo(494, 56);
  ctx.moveTo(532, 56);
  ctx.lineTo(1002, 56);
  ctx.stroke();

  // Stylist column headers on their OWN dedicated row (y=72) — zero overlap!
  for (const col of COLS) {
    ctx.fillStyle = '#2d2621';
    ctx.font = '700 10.5px "Inter Var", system-ui, sans-serif';
    ctx.fillText(col.name, col.x + 8, 72);
    ctx.fillStyle = '#927f6e';
    ctx.font = '500 9px "Inter Var", system-ui, sans-serif';
    ctx.fillText(col.sub, col.x + 76, 72);
  }

  // Terracotta double rules right below stylist names
  ctx.strokeStyle = '#b96556';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(20, 81);
  ctx.lineTo(494, 81);
  ctx.moveTo(532, 81);
  ctx.lineTo(1002, 81);
  ctx.stroke();

  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(20, 84);
  ctx.lineTo(494, 84);
  ctx.moveTo(532, 84);
  ctx.lineTo(1002, 84);
  ctx.stroke();

  // Printed horizontal hour & half-hour rules
  for (let r = 0; r <= HOURS.length; r++) {
    const y = TOP_HEADER + r * ROW_H;
    ctx.strokeStyle = r === 0 ? '#9aa6ab' : '#bcc5c8';
    ctx.lineWidth = r === 0 ? 1 : 0.85;
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(494, y);
    ctx.moveTo(532, y);
    ctx.lineTo(1002, y);
    ctx.stroke();

    if (r < HOURS.length) {
      // Half-hour faint dashed rule
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = '#d3d9db';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(76, y + ROW_H * 0.5);
      ctx.lineTo(494, y + ROW_H * 0.5);
      ctx.moveTo(584, y + ROW_H * 0.5);
      ctx.lineTo(1002, y + ROW_H * 0.5);
      ctx.stroke();
      ctx.restore();

      // Time labels on both pages
      ctx.fillStyle = '#756a5f';
      ctx.font = '500 10.5px ui-monospace, "SFMono-Regular", Menlo, monospace';
      ctx.fillText(HOURS[r], 24, y + 17);
      ctx.fillText(HOURS[r], 534, y + 17);
    }
  }

  // Red vertical margin rules + column dividers
  ctx.strokeStyle = 'rgba(185, 92, 78, 0.52)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(72, 84);
  ctx.lineTo(72, H - 44);
  ctx.moveTo(580, 84);
  ctx.lineTo(580, H - 44);
  ctx.stroke();

  ctx.strokeStyle = '#c9d0d2';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(284, 58);
  ctx.lineTo(284, H - 44);
  ctx.moveTo(792, 58);
  ctx.lineTo(792, H - 44);
  ctx.stroke();

  // Footer rule & subtle page numbers
  ctx.fillStyle = '#8b7b6a';
  ctx.font = '500 9.5px ui-monospace, "SFMono-Regular", Menlo, monospace';
  ctx.fillText('NOTES & WALK-INS', 24, H - 18);
  ctx.textAlign = 'right';
  ctx.fillText('P. 142', 494, H - 18);
  ctx.fillText('P. 143', 1002, H - 18);
  ctx.textAlign = 'left';
}

// Draw a hand-penciled jittered line segment between (x1,y1) and (x2,y2)
function pencilLine(x1, y1, x2, y2, seed, alpha = 0.72, width = 1.1) {
  const r = mulberry32(seed);
  ctx.save();
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass === 0 ? `rgba(48, 51, 56, ${alpha})` : `rgba(88, 92, 100, ${alpha * 0.52})`;
    ctx.lineWidth = pass === 0 ? width : width * 0.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const steps = Math.max(4, Math.hypot(x2 - x1, y2 - y1) / 8);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t + (r() - 0.5) * 1.1;
      const py = y1 + (y2 - y1) * t + (r() - 0.5) * 1.1;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// Draw textured graphite entry inside its slot with progressive reveal `lt` (0..1)
function drawPencilEntry(entry, idx, lt, eraseT) {
  if (lt <= 0) return null;

  const col = COLS[entry.col];
  const x = col.x + 4;
  const y = TOP_HEADER + entry.row * ROW_H + 3;
  const w = col.w - 10;
  const h = entry.span * ROW_H - 6;

  // Fade down to faint "rub ghost" when erased
  const ghostAlpha = entry.erasable ? 1 - eraseT * 0.82 : 1;
  const r = mulberry32(1000 + idx * 77);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 4, y - 4, (w + 10) * Math.min(1, lt * 1.08), h + 8);
  ctx.clip();

  // Subtle graphite hatch fill across slot block (feels sketched!)
  const hatchProg = Math.min(1, lt * 1.25);
  ctx.fillStyle = `rgba(60, 64, 70, ${(0.075 * ghostAlpha).toFixed(3)})`;
  ctx.fillRect(x, y, w * hatchProg, h);

  // Diagonal pencil hatch strokes inside the duration card
  ctx.strokeStyle = `rgba(74, 78, 86, ${(0.14 * ghostAlpha).toFixed(3)})`;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let hx = x - h; hx < x + w; hx += 13) {
    ctx.moveTo(hx + (r() - 0.5) * 2, y + h);
    ctx.lineTo(hx + h * 0.55 + (r() - 0.5) * 2, y + 1);
  }
  ctx.stroke();

  // Hand-drawn graphite left bracket bar & subtle top/bottom box edges
  pencilLine(x + 1, y + 2, x + 1, y + h - 2, idx * 31 + 1, 0.86 * ghostAlpha, 2.4);
  pencilLine(x + 1, y + 2, x + w - 2, y + 2, idx * 31 + 2, 0.55 * ghostAlpha, 1.0);
  pencilLine(x + 1, y + h - 2, x + w - 2, y + h - 2, idx * 31 + 3, 0.5 * ghostAlpha, 0.9);

  // Client name rendered in layered graphite texture passes
  const nameY = y + 20;
  const serviceY = y + 36;
  ctx.textBaseline = 'alphabetic';

  // Primary graphite pass
  ctx.fillStyle = `rgba(42, 44, 49, ${(0.92 * ghostAlpha).toFixed(3)})`;
  ctx.font = '600 13.5px "Lora Var", Georgia, serif';
  ctx.fillText(entry.name, x + 10, nameY);

  // Toothy micro-offset second pass for real pencil lead texture
  ctx.fillStyle = `rgba(78, 82, 90, ${(0.34 * ghostAlpha).toFixed(3)})`;
  ctx.fillText(entry.name, x + 10.7, nameY + 0.5);

  // Service description
  ctx.fillStyle = `rgba(68, 72, 78, ${(0.84 * ghostAlpha).toFixed(3)})`;
  ctx.font = '500 10.8px "Inter Var", system-ui, sans-serif';
  ctx.fillText(entry.service, x + 10, serviceY);

  // Extra scribbled note inside tall slot
  if (entry.note && entry.span >= 1.5) {
    ctx.fillStyle = `rgba(92, 96, 102, ${(0.68 * ghostAlpha).toFixed(3)})`;
    ctx.font = '500 9.5px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.fillText(`(${entry.note})`, x + 10, y + h - 12);
  }

  // Hand-drawn graphite underline beneath name
  pencilLine(x + 10, nameY + 4, x + 10 + Math.min(w - 28, entry.name.length * 7.6), nameY + 4, idx * 31 + 9, 0.42 * ghostAlpha, 0.85);

  // VIP small hand-circled star mark
  if (entry.vip) {
    ctx.strokeStyle = `rgba(54, 57, 63, ${(0.72 * ghostAlpha).toFixed(3)})`;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(x + w - 16, y + 16, 6.2, 0, Math.PI * 1.9);
    ctx.stroke();
    ctx.fillStyle = `rgba(48, 50, 56, ${(0.85 * ghostAlpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x + w - 16, y + 16, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Return active pencil tip coordinates while scribbling
  if (lt > 0.02 && lt < 0.98) {
    return {
      x: x + 10 + lt * (w - 24),
      y: y + 18 + Math.sin(lt * 26) * 7,
    };
  }
  return null;
}

// Draw realistic smudged rub ghost sheen & curled pink crumbs over the erased slot
function drawEraserRub(eraseT) {
  if (eraseT <= 0) return;

  const { x, y, w, h } = ERASED_SLOT;
  ctx.save();

  // Pale cream-gray rub smudge halo (smearing graphite into paper fibers)
  const sm = ctx.createRadialGradient(
    x + w * 0.5,
    y + h * 0.48,
    12,
    x + w * 0.5,
    y + h * 0.48,
    w * 0.72
  );
  sm.addColorStop(0, `rgba(246, 240, 224, ${(eraseT * 0.66).toFixed(3)})`);
  sm.addColorStop(0.55, `rgba(194, 189, 178, ${(eraseT * 0.42).toFixed(3)})`);
  sm.addColorStop(1, 'rgba(194, 189, 178, 0)');
  ctx.fillStyle = sm;
  ctx.fillRect(x - 24, y - 18, w + 48, h + 36);

  // Diagonal rubber-friction streak bands across erased slot
  ctx.strokeStyle = `rgba(130, 128, 124, ${(eraseT * 0.19).toFixed(3)})`;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const sy = y + 14 + i * 14;
    const sweep = Math.min(1, eraseT * 1.4 - i * 0.08);
    if (sweep > 0) {
      ctx.beginPath();
      ctx.moveTo(x + 6, sy + 6);
      ctx.lineTo(x + 6 + (w - 12) * sweep, sy - 8);
      ctx.stroke();
    }
  }

  // Soft crisp faint annotation tag showing slot reopened
  if (eraseT > 0.62) {
    const a = (eraseT - 0.62) / 0.38;
    ctx.strokeStyle = `rgba(192, 92, 86, ${(a * 0.48).toFixed(3)})`;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.1;
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(164, 74, 70, ${(a * 0.72).toFixed(3)})`;
    ctx.font = '600 9.5px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.fillText('CANCELLED · OPEN', x + 12, y + h - 10);
  }

  ctx.restore();

  // Scattered pink rubber crumbs + dark graphite dust flakes
  for (const c of CRUMBS) {
    const ct = Math.max(0, Math.min(1, (0.72 + eraseT * 0.28 - c.appear) / 0.08));
    if (ct <= 0) continue;
    const px = c.cx + c.driftX * (1 - ct);
    const py = c.cy + c.driftY * (1 - ct);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(c.rot);
    // Tiny contact shadow
    ctx.fillStyle = `rgba(40, 28, 22, ${(ct * 0.22).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0.9, 1.4, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // Crumb body
    ctx.fillStyle = c.shade;
    ctx.globalAlpha = ct * 0.94;
    ctx.beginPath();
    ctx.ellipse(0, 0, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Handwritten bottom tally note once day fills
function drawDayTally(p) {
  const t = Math.max(0, Math.min(1, (p - 0.66) / 0.14));
  if (t <= 0) return;
  ctx.save();
  ctx.globalAlpha = t * 0.82;
  ctx.fillStyle = '#383b40';
  ctx.font = '600 11px ui-monospace, "SFMono-Regular", Menlo, monospace';
  const label = p > 0.88 ? '15 BOOKED  ·  1 ERASED  ·  10.5 HRS' : '16 BOOKED  ·  12.5 HRS';
  ctx.fillText(label, 584, H - 18);
  pencilLine(584, H - 13, 810, H - 13, 888, t * 0.5, 0.85);
  ctx.restore();
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const range = (v, a, b) => clamp01((v - a) / (b - a));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

function render(rawP) {
  const p = clamp01(rawP);
  const eraseT = easeOutCubic(range(p, 0.72, 0.96));

  drawPaperSpread();

  let activeTip = null;
  for (let i = 0; i < ENTRIES.length; i++) {
    const e = ENTRIES[i];
    const lt = range(p, e.t0, e.t1);
    const tip = drawPencilEntry(e, i, lt, e.erasable ? eraseT : 0);
    if (tip) activeTip = tip;
  }

  drawEraserRub(eraseT);
  drawDayTally(p);

  // Move cedar #2 pencil prop (in props-svg viewBox space aligned to book canvas 0..1040, 0..516)
  let px = 770;
  let py = 510;
  let prot = 4;

  if (p < 0.05) {
    // Resting patiently along lower-right tray before writing
    px = 768;
    py = 518;
    prot = 3;
  } else if (activeTip && p < 0.73) {
    px = activeTip.x + 12;
    py = activeTip.y + 12;
    prot = -28 + Math.sin(p * 65) * 4;
  } else {
    // Settled off to lower right margin
    const t = easeOutCubic(range(p, 0.72, 0.88));
    px = 740 + t * 44;
    py = 440 + t * 76;
    prot = -26 + t * 30;
  }
  pencilProp.setAttribute('transform', `translate(${px.toFixed(1)}, ${py.toFixed(1)}) rotate(${prot.toFixed(1)})`);

  // Move beveled pink eraser prop
  let ex = 1020;
  let ey = 90;
  let erot = -24;

  if (p < 0.70) {
    // Resting neatly along the bottom right cloth bezel tray beside the pencil (grid stays spotless!)
    ex = 640;
    ey = 510;
    erot = -3;
  } else if (p < 0.96) {
    // Actively scrubbing diagonally across SORA 12:00 slot!
    const st = range(p, 0.70, 0.96);
    const scrubWave = Math.sin(st * Math.PI * 5);
    ex = ERASED_SLOT.x + ERASED_SLOT.w * 0.5 + scrubWave * 56;
    ey = ERASED_SLOT.y + ERASED_SLOT.h * 0.45 + Math.cos(st * Math.PI * 3) * 20;
    erot = -18 + scrubWave * 10;
  } else {
    // Parked neatly right beside the rubbed ghost & crumbs
    const st = easeOutCubic(range(p, 0.96, 1));
    ex = ERASED_SLOT.x + ERASED_SLOT.w + 38 + st * 12;
    ey = ERASED_SLOT.y + ERASED_SLOT.h * 0.6 + st * 10;
    erot = -14;
  }
  eraserProp.setAttribute('transform', `translate(${ex.toFixed(1)}, ${ey.toFixed(1)}) rotate(${erot.toFixed(1)})`);

  // Update HUD status
  const pct = Math.round(p * 100);
  progressFill.style.transform = `scaleX(${p.toFixed(4)})`;

  if (p < 0.06) {
    statusText.textContent = `BLANK GRID · ${String(pct).padStart(2, '0')}%`;
    statusDot.style.background = '#c9bfae';
    marks[0].classList.add('active');
    marks[1].classList.remove('active');
    marks[2].classList.remove('active');
  } else if (p < 0.72) {
    statusText.textContent = `SCRIBBLING · ${String(pct).padStart(2, '0')}%`;
    statusDot.style.background = '#d9a434';
    marks[0].classList.remove('active');
    marks[1].classList.add('active');
    marks[2].classList.remove('active');
  } else {
    statusText.textContent = `1 ERASURE · ${String(pct).padStart(2, '0')}%`;
    statusDot.style.background = '#df8b8e';
    marks[0].classList.remove('active');
    marks[1].classList.remove('active');
    marks[2].classList.add('active');
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

document.fonts.ready.then(() => {
  if (reduced) {
    render(1);
    return;
  }
  render(0);
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.65,
    },
    onUpdate: () => render(proxy.p),
  });
});

window.addEventListener('resize', () => ScrollTrigger.refresh());
