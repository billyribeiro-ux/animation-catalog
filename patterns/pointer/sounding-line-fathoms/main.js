import gsap from 'gsap';

const MAX_FATHOMS = 12;
const DROP_DURATION = 1.38;
const IMPACT_HOLD = 0.14;
const HAUL_DURATION = 0.24;
const LOUPE_OPEN = 0.18;

const FATHOM_MARKS = [
  { fm: 2, label: '2 fm · Leather', color: '#6b4226', kind: 'leather' },
  { fm: 3, label: '3 fm · Leather', color: '#6b4226', kind: 'leather' },
  { fm: 5, label: '5 fm · White', color: '#f3eee2', kind: 'bunting' },
  { fm: 7, label: '7 fm · Red', color: '#b03824', kind: 'bunting' },
  { fm: 10, label: '10 fm · Pierced', color: '#4a2c18', kind: 'leather-hole' },
];

const SEABEDS = {
  shell: {
    name: 'Shell & Sand',
    short: 'Crushed Shell',
    base: '#cdb98e',
    dark: '#8f754a',
    fleck: '#f4eee0',
    strata: ['#c9b382', '#9d855c', '#736044', '#4e4130'],
    note: 'Fine amber sand with broken bivalve shell pressed into tallow.',
  },
  sand: {
    name: 'Fine Quartz Sand',
    short: 'Amber Sand',
    base: '#d8bc7e',
    dark: '#9b7b44',
    fleck: '#f2e0b4',
    strata: ['#d5b97a', '#b69458', '#8c6f3e', '#654f2d'],
    note: 'Clean rippled shoal sand adhering uniformly across the cup.',
  },
  mud: {
    name: 'Blue Silt & Ooze',
    short: 'Blue Mud',
    base: '#5a6a68',
    dark: '#323f40',
    fleck: '#8ea19d',
    strata: ['#5d6f6e', '#445354', '#313d3f', '#222b2e'],
    note: 'Stiff estuarine blue mud with fine dark silt specks.',
  },
  slate: {
    name: 'Shingle & Slate',
    short: 'Dark Shingle',
    base: '#6f6c64',
    dark: '#413e38',
    fleck: '#a8a293',
    strata: ['#7c786e', '#59554d', '#3d3a35', '#2b2926'],
    note: 'Angular gravel chips and bruised slate scarring the soft wax.',
  },
};

const stage = document.getElementById('chart-stage');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const ui = {
  pill: document.getElementById('state-pill'),
  depth: document.getElementById('depth-value'),
  station: document.getElementById('station-val'),
  mark: document.getElementById('mark-val'),
  feet: document.getElementById('feet-val'),
  bottom: document.getElementById('bottom-val'),
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;
let chartLayer = null;
let grainPattern = null;

// Sounding geometry derived from viewport
function getLayout() {
  const compact = width < 760;
  const chartX = compact ? 16 : 350;
  const chartY = compact ? 185 : 46;
  const chartW = compact ? width - 32 : Math.max(300, width - 350 - 332);
  const chartH = compact ? height - 210 : height - 92;

  const colX = compact ? width - 110 : width - 296;
  const colY = compact ? 18 : 46;
  const colW = compact ? 94 : 254;
  const colH = compact ? 150 : height - 92;

  return {
    compact,
    chart: { x: chartX, y: chartY, w: chartW, h: chartH },
    col: { x: colX, y: colY, w: colW, h: colH },
    waterTop: colY + (compact ? 26 : 64),
    bedBase: colY + colH - (compact ? 26 : 86),
  };
}

// Smooth bathymetry field mapped across normalized chart coords (0..1, 0..1)
function sampleBathymetry(nx, ny) {
  const cx = nx - 0.56;
  const cy = ny - 0.5;
  const ridge = Math.exp(-((nx - 0.24) ** 2 / 0.09 + (ny - 0.34) ** 2 / 0.12)) * 4.5;
  const trench = Math.exp(-((nx - 0.72) ** 2 / 0.09 + (ny - 0.66) ** 2 / 0.13)) * 4.2;
  const shoal = Math.exp(-((nx - 0.48) ** 2 / 0.06 + (ny - 0.52) ** 2 / 0.08)) * 1.4;
  const wave = Math.sin(nx * 6.2 + ny * 2.1) * 0.6 + Math.cos(ny * 5.0 - nx * 3.0) * 0.45;
  const base = 6.9 + cx * 2.8 + cy * 1.6 + trench - ridge - shoal * 0.25 + wave;
  const depth = Math.max(2.1, Math.min(11.3, base));

  let bed = 'shell';
  if (depth < 4.5) bed = 'sand';
  else if (depth > 8.6) bed = 'mud';
  else if (nx > 0.65 && ny < 0.38) bed = 'slate';
  return { depth, bed };
}

function coordsToLatLon(nx, ny) {
  const latMin = 24.1 + (1 - ny) * 1.1;
  const lonMin = 17.5 + nx * 1.6;
  return `${51}°${latMin.toFixed(1)}'N · 001°${lonMin.toFixed(1)}'E`;
}

const initialSample = sampleBathymetry(0.5, 0.5);

// State
const state = {
  phase: 'ready', // 'ready' | 'dropping' | 'impact' | 'hauling' | 'revealed'
  castNx: 0.5,
  castNy: 0.5,
  hoverNx: 0.5,
  hoverNy: 0.5,
  targetDepth: initialSample.depth,
  targetBed: initialSample.bed,
  currentDepth: 0,
  lineOut: 0,
  ropeTension: 0,
  ripplePhase: 0,
  loupeOpen: 0,
  plume: 0,
  elapsed: 0,
  swing: 0,
  castCount: 0,
  lastClickTime: 0,
  ambientTime: 0,
};

let castTimeline = null;
const bubbles = [];
const ripples = [];
const plumeParticles = [];
let sedimentDots = [];

function seedSediment(bedKey) {
  sedimentDots = [];
  let s = bedKey.charCodeAt(0) * 9301 + state.castCount * 49297 + 12345;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 95; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = Math.sqrt(rand()) * 0.88;
    const size = 1.6 + rand() * (bedKey === 'slate' ? 5.8 : bedKey === 'shell' ? 4.4 : 2.8);
    sedimentDots.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      size,
      rot: rand() * Math.PI,
      kind: rand(),
    });
  }
}

function buildLinenPattern() {
  const tile = document.createElement('canvas');
  tile.width = 96;
  tile.height = 96;
  const t = tile.getContext('2d');
  t.fillStyle = '#ebe3d0';
  t.fillRect(0, 0, 96, 96);

  for (let i = 0; i < 96; i += 3) {
    t.fillStyle = i % 6 === 0 ? 'rgba(130, 108, 76, 0.045)' : 'rgba(255, 252, 242, 0.07)';
    t.fillRect(0, i, 96, 1);
    t.fillRect(i, 0, 1, 96);
  }
  let seed = 4219;
  for (let i = 0; i < 240; i++) {
    seed = (seed * 48271) % 2147483647;
    const x = seed % 96;
    seed = (seed * 48271) % 2147483647;
    const y = seed % 96;
    t.fillStyle = i % 2 === 0 ? 'rgba(92,75,55,0.04)' : 'rgba(255,255,255,0.05)';
    t.fillRect(x, y, 2, 1);
  }
  grainPattern = ctx.createPattern(tile, 'repeat');
}

function drawCompassRose(g, cx, cy, r) {
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = 'rgba(29, 45, 58, 0.34)';
  g.lineWidth = 1;

  // Outer rings
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(0, 0, r * 0.86, 0, Math.PI * 2);
  g.stroke();

  // Degree ticks
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18;
    const len = i % 9 === 0 ? r * 0.14 : i % 3 === 0 ? r * 0.09 : r * 0.05;
    g.beginPath();
    g.moveTo(Math.cos(a) * (r * 0.86), Math.sin(a) * (r * 0.86));
    g.lineTo(Math.cos(a) * (r * 0.86 + len), Math.sin(a) * (r * 0.86 + len));
    g.stroke();
  }

  // Rhumb points
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const major = i % 2 === 0;
    const tip = major ? r * 0.78 : r * 0.56;
    const waist = r * 0.13;
    g.beginPath();
    g.moveTo(Math.cos(a) * tip, Math.sin(a) * tip);
    g.lineTo(Math.cos(a + Math.PI / 2) * waist, Math.sin(a + Math.PI / 2) * waist);
    g.lineTo(0, 0);
    g.closePath();
    g.fillStyle = major ? 'rgba(29, 45, 58, 0.45)' : 'rgba(92, 75, 55, 0.25)';
    g.fill();

    g.beginPath();
    g.moveTo(Math.cos(a) * tip, Math.sin(a) * tip);
    g.lineTo(Math.cos(a - Math.PI / 2) * waist, Math.sin(a - Math.PI / 2) * waist);
    g.lineTo(0, 0);
    g.closePath();
    g.fillStyle = 'rgba(244, 238, 224, 0.65)';
    g.fill();
    g.stroke();
  }

  // North marker
  g.fillStyle = '#a83c28';
  g.font = '700 11px "Inter Var", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  g.fillText('N', 0, -r - 5);
  g.restore();
}

function buildStaticChart() {
  const layout = getLayout();
  chartLayer = document.createElement('canvas');
  chartLayer.width = Math.round(width * dpr);
  chartLayer.height = Math.round(height * dpr);
  const g = chartLayer.getContext('2d');
  g.scale(dpr, dpr);

  // Linen base
  g.fillStyle = grainPattern || '#ebe3d0';
  g.fillRect(0, 0, width, height);

  // Soft edge vignette on linen
  const vig = g.createRadialGradient(width * 0.52, height * 0.48, Math.min(width, height) * 0.25, width * 0.5, height * 0.5, Math.max(width, height) * 0.78);
  vig.addColorStop(0, 'rgba(255, 251, 240, 0.14)');
  vig.addColorStop(1, 'rgba(130, 108, 76, 0.16)');
  g.fillStyle = vig;
  g.fillRect(0, 0, width, height);

  // Decorative outer sheet border
  g.strokeStyle = 'rgba(29, 45, 58, 0.36)';
  g.lineWidth = 1.5;
  g.strokeRect(18, 18, width - 36, height - 36);
  g.lineWidth = 0.75;
  g.strokeStyle = 'rgba(92, 75, 55, 0.26)';
  g.strokeRect(24, 24, width - 48, height - 48);

  // Faint compass rose in lower left margin below copy
  if (!layout.compact) {
    drawCompassRose(g, 182, height - 154, 72);
  }

  // Nautical Chart Frame
  const { x, y, w, h } = layout.chart;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();

  // Sample bathymetry grid for smooth tinted washes
  const cell = 14;
  for (let py = 0; py < h; py += cell) {
    for (let px = 0; px < w; px += cell) {
      const { depth } = sampleBathymetry((px + cell * 0.5) / w, (py + cell * 0.5) / h);
      const t = Math.max(0, Math.min(1, (depth - 2) / 9.5));
      // Blend shallow seafoam parchment to deeper Prussian slate-blue
      const r = Math.round(220 - t * 94);
      const gr = Math.round(228 - t * 62);
      const b = Math.round(212 - t * 28);
      g.fillStyle = `rgb(${r},${gr},${b})`;
      g.fillRect(x + px, y + py, cell + 1, cell + 1);
    }
  }

  // Coastline headland in upper-left corner of the chart
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + w * 0.26, y);
  g.bezierCurveTo(x + w * 0.24, y + h * 0.12, x + w * 0.14, y + h * 0.18, x + w * 0.13, y + h * 0.27);
  g.bezierCurveTo(x + w * 0.11, y + h * 0.35, x + w * 0.04, y + h * 0.38, x, y + h * 0.42);
  g.closePath();
  g.fillStyle = '#ddd0b3';
  g.fill();
  g.strokeStyle = '#3b352c';
  g.lineWidth = 1.6;
  g.stroke();

  // Subtle headland hatching
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(92, 75, 55, 0.24)';
  g.lineWidth = 1;
  for (let i = -h; i < w + h; i += 7) {
    g.beginPath();
    g.moveTo(x + i, y);
    g.lineTo(x + i - 140, y + 140);
    g.stroke();
  }
  g.restore();

  // Contour lines (smooth isolines via marching grid points sampled sparsely)
  const levels = [3.5, 5.0, 6.5, 8.0, 9.5];
  g.font = '600 9.5px "Inter Var", sans-serif';
  levels.forEach((lv, li) => {
    const step = 10;
    g.fillStyle = li >= 3 ? 'rgba(29, 45, 58, 0.56)' : 'rgba(36, 70, 89, 0.44)';
    for (let py = step; py < h - step; py += step) {
      for (let px = step; px < w - step; px += step) {
        const d0 = sampleBathymetry(px / w, py / h).depth;
        const d1 = sampleBathymetry((px + step) / w, py / h).depth;
        const d2 = sampleBathymetry(px / w, (py + step) / h).depth;
        if ((d0 < lv && d1 >= lv) || (d0 >= lv && d1 < lv) || (d0 < lv && d2 >= lv) || (d0 >= lv && d2 < lv)) {
          if (li === 1 && ((px + py) % 20 === 0)) continue;
          g.fillRect(x + px, y + py, li === 2 ? 1.5 : 1.15, li === 2 ? 1.5 : 1.15);
        }
      }
    }
  });

  // Rhumb lines radiating faintly from a chart node
  const rhumbX = x + w * 0.78;
  const rhumbY = y + h * 0.24;
  g.strokeStyle = 'rgba(29, 45, 58, 0.11)';
  g.lineWidth = 0.8;
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    g.beginPath();
    g.moveTo(rhumbX, rhumbY);
    g.lineTo(rhumbX + Math.cos(a) * 900, rhumbY + Math.sin(a) * 900);
    g.stroke();
  }

  // Lat/lon grid lines
  g.strokeStyle = 'rgba(29, 45, 58, 0.14)';
  g.lineWidth = 0.75;
  for (let i = 1; i < 5; i++) {
    const gx = x + (w * i) / 5;
    g.beginPath();
    g.moveTo(gx, y);
    g.lineTo(gx, y + h);
    g.stroke();
  }
  for (let j = 1; j < 4; j++) {
    const gy = y + (h * j) / 4;
    g.beginPath();
    g.moveTo(x, gy);
    g.lineTo(x + w, gy);
    g.stroke();
  }

  // Engraved depth sounding numerals (spaced neatly)
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const rows = 6;
  const cols = 6;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nx = (c + 0.5) / cols;
      const ny = (r + 0.5) / rows;
      if (nx < 0.22 && ny < 0.34) continue;
      if (Math.abs(nx - 0.52) < 0.08 && Math.abs(ny - 0.5) < 0.08) continue;
      const s = sampleBathymetry(nx, ny);
      const major = Math.floor(s.depth);
      const frac = Math.round((s.depth - major) * 6); // feet sub-index
      const px = x + nx * w;
      const py = y + ny * h;
      g.font = '700 12px "Lora Var", serif';
      g.fillStyle = s.depth > 8.4 ? 'rgba(18, 34, 46, 0.85)' : 'rgba(29, 45, 58, 0.72)';
      g.fillText(`${major}`, px - (frac > 0 ? 3 : 0), py);
      if (frac > 0) {
        g.font = '600 8px "Inter Var", sans-serif';
        g.fillText(`${frac}`, px + 5, py + 2.5);
      }
      // tiny sediment code under select points
      if ((r + c) % 3 === 0) {
        g.font = '600 7.5px "Inter Var", sans-serif';
        g.fillStyle = 'rgba(92, 75, 55, 0.75)';
        const code = s.bed === 'sand' ? 'f.S' : s.bed === 'mud' ? 'bl.M' : s.bed === 'slate' ? 'Shg' : 'S.Sh';
        g.fillText(code, px, py + 11);
      }
    }
  }

  // Faint headland label
  g.font = '700 11px "Inter Var", sans-serif';
  g.fillStyle = 'rgba(65, 54, 40, 0.85)';
  g.textAlign = 'left';
  g.fillText('CAPE PENN', x + 14, y + 28);
  g.font = '500 9px "Inter Var", sans-serif';
  g.fillText('LIGHT · FL.W', x + 14, y + 41);

  // Dashed shipping track across channel
  g.save();
  g.setLineDash([6, 5]);
  g.strokeStyle = 'rgba(168, 60, 40, 0.55)';
  g.lineWidth = 1.25;
  g.beginPath();
  g.moveTo(x + w * 0.08, y + h * 0.88);
  g.quadraticCurveTo(x + w * 0.48, y + h * 0.56, x + w * 0.94, y + h * 0.34);
  g.stroke();
  g.restore();

  g.restore();

  // Neatline frame around chart with degree ticks
  g.strokeStyle = 'rgba(29, 45, 58, 0.78)';
  g.lineWidth = 1.5;
  g.strokeRect(x, y, w, h);
  g.strokeRect(x - 6, y - 6, w + 12, h + 12);

  g.fillStyle = 'rgba(29, 45, 58, 0.75)';
  g.font = '600 8.5px "Inter Var", sans-serif';
  g.textAlign = 'center';
  for (let i = 0; i <= 4; i++) {
    const tx = x + (w * i) / 4;
    g.fillRect(tx - 0.5, y - 6, 1, 6);
    g.fillRect(tx - 0.5, y + h, 1, 6);
    if (!layout.compact) {
      g.fillText(`001°${(17.5 + i * 0.4).toFixed(1)}'E`, tx, y - 11);
    }
  }
}

function drawRopeCoil(g, cx, cy, remainingRatio, payoutEnd) {
  const maxTurns = 9;
  const activeTurns = Math.max(2.1, 2.1 + remainingRatio * (maxTurns - 2.1));

  // Soft deck shadow under coil
  g.save();
  g.fillStyle = 'rgba(38, 30, 18, 0.18)';
  g.beginPath();
  g.ellipse(cx + 5, cy + 7, 56, 54, 0, 0, Math.PI * 2);
  g.fill();

  // Cork/canvas mat base
  g.fillStyle = 'rgba(222, 210, 182, 0.75)';
  g.strokeStyle = 'rgba(92, 75, 55, 0.45)';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(cx, cy, 52, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Draw laid hemp spiral coils
  const stepR = 4.6;
  const startR = 9;
  const totalPts = Math.floor(activeTurns * 26);

  // Dark recess stroke
  g.beginPath();
  for (let i = 0; i <= totalPts; i++) {
    const a = (i / 26) * Math.PI * 2;
    const r = startR + (i / 26) * stepR;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.strokeStyle = '#6f5129';
  g.lineWidth = 5.4;
  g.lineCap = 'round';
  g.stroke();

  // Warm hemp body
  g.strokeStyle = '#b99358';
  g.lineWidth = 3.8;
  g.stroke();

  // Highlighted twisted ply dashes
  g.setLineDash([3, 3.5]);
  g.strokeStyle = '#dfc185';
  g.lineWidth = 1.6;
  g.stroke();
  g.setLineDash([]);

  // Exit tail leading from outer coil turn directly to the sounding entry point
  const endA = (totalPts / 26) * Math.PI * 2;
  const endR = startR + (totalPts / 26) * stepR;
  const ex = cx + Math.cos(endA) * endR;
  const ey = cy + Math.sin(endA) * endR;

  const midX = (ex + payoutEnd.x) * 0.5 + (payoutEnd.y - ey) * 0.14 * (1 - state.ropeTension * 0.85);
  const midY = (ey + payoutEnd.y) * 0.5 + (state.ropeTension < 0.2 ? 24 : -12);

  g.beginPath();
  g.moveTo(ex, ey);
  g.quadraticCurveTo(midX, midY, payoutEnd.x, payoutEnd.y);
  g.strokeStyle = 'rgba(29, 45, 58, 0.22)';
  g.lineWidth = 4.6;
  g.stroke();

  g.beginPath();
  g.moveTo(ex, ey - 1);
  g.quadraticCurveTo(midX, midY - 2, payoutEnd.x, payoutEnd.y - 1);
  g.strokeStyle = '#8d6a36';
  g.lineWidth = 3.2;
  g.stroke();
  g.setLineDash([3, 3]);
  g.strokeStyle = '#e5cb94';
  g.lineWidth = 1.3;
  g.stroke();
  g.setLineDash([]);

  // Brass label badge under coil
  g.fillStyle = 'rgba(244, 238, 224, 0.9)';
  g.strokeStyle = 'rgba(92, 75, 55, 0.4)';
  g.lineWidth = 1;
  g.fillRect(cx - 38, cy + 56, 76, 17);
  g.strokeRect(cx - 38, cy + 56, 76, 17);
  g.fillStyle = '#3b3328';
  g.font = '700 8.5px "Inter Var", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('LINE TUB', cx, cy + 64.5);
  g.restore();
}

function drawBrassLead(g, x, y, scale, tiltRad, smearBed) {
  g.save();
  g.translate(x, y);
  g.rotate(tiltRad);
  g.scale(scale, scale);

  // Forged eye ring
  g.strokeStyle = '#5c4c34';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, -24, 6, 0, Math.PI * 2);
  g.stroke();

  // Whipped hemp binding collar
  g.fillStyle = '#b99358';
  g.fillRect(-4.5, -19, 9, 6);
  g.strokeStyle = '#6b4d24';
  g.lineWidth = 1;
  for (let i = -18; i < -13; i += 2) {
    g.beginPath();
    g.moveTo(-4.5, i);
    g.lineTo(4.5, i);
    g.stroke();
  }

  // Octagonal lead body (shaded beveled faces)
  const body = new Path2D();
  body.moveTo(-5.5, -13);
  body.lineTo(5.5, -13);
  body.lineTo(13, 18);
  body.lineTo(-13, 18);
  body.closePath();

  const leadGrad = g.createLinearGradient(-13, 0, 13, 0);
  leadGrad.addColorStop(0, '#3e474e');
  leadGrad.addColorStop(0.32, '#8b959e');
  leadGrad.addColorStop(0.55, '#59636c');
  leadGrad.addColorStop(0.85, '#343c42');
  leadGrad.addColorStop(1, '#262d33');
  g.fillStyle = leadGrad;
  g.fill(body);

  g.strokeStyle = '#1d252c';
  g.lineWidth = 1.1;
  g.stroke(body);

  // Brass bevel bands
  g.strokeStyle = 'rgba(200, 162, 84, 0.72)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(-6, -11);
  g.lineTo(6, -11);
  g.moveTo(-12.2, 15.5);
  g.lineTo(12.2, 15.5);
  g.stroke();

  // Tallow arming cup base
  g.beginPath();
  g.ellipse(0, 18, 12.2, 4.2, 0, 0, Math.PI * 2);
  g.fillStyle = smearBed ? SEABEDS[smearBed].base : '#f4eedd';
  g.fill();
  g.strokeStyle = '#3b352c';
  g.lineWidth = 1;
  g.stroke();

  if (smearBed) {
    g.fillStyle = SEABEDS[smearBed].dark;
    g.beginPath();
    g.ellipse(2, 18.4, 7, 2.2, 0.1, 0, Math.PI * 2);
    g.fill();
  }

  g.restore();
}

function drawElevationColumn(g, layout, dt) {
  const { col, waterTop, bedBase, compact } = layout;
  const { x, y, w, h } = col;

  // Frame backing shadow
  g.save();
  g.fillStyle = 'rgba(29, 45, 58, 0.14)';
  g.fillRect(x + 6, y + 7, w, h);

  // Clip interior
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();

  // Sky / deck strip
  const skyGrad = g.createLinearGradient(0, y, 0, waterTop);
  skyGrad.addColorStop(0, '#f3ecdc');
  skyGrad.addColorStop(1, '#dfd8c7');
  g.fillStyle = skyGrad;
  g.fillRect(x, y, w, waterTop - y);

  // Water column gradient
  const seaGrad = g.createLinearGradient(0, waterTop, 0, bedBase + 16);
  seaGrad.addColorStop(0, '#729cab');
  seaGrad.addColorStop(0.28, '#3f6e82');
  seaGrad.addColorStop(0.75, '#1e4254');
  seaGrad.addColorStop(1, '#122936');
  g.fillStyle = seaGrad;
  g.fillRect(x, waterTop, w, h - (waterTop - y));

  // Subtle sunlit caustic streaks inside upper column
  g.fillStyle = 'rgba(225, 244, 246, 0.08)';
  for (let i = 0; i < 4; i++) {
    const cx = x + 36 + i * 52 + Math.sin(state.ambientTime * 0.9 + i * 1.4) * 8;
    g.beginPath();
    g.moveTo(cx, waterTop);
    g.lineTo(cx + 18, waterTop);
    g.lineTo(cx - 12, waterTop + 170);
    g.lineTo(cx - 28, waterTop + 170);
    g.closePath();
    g.fill();
  }

  // Waterline wave surface
  g.beginPath();
  g.moveTo(x, waterTop + 4);
  for (let px = 0; px <= w; px += 8) {
    const wy = waterTop + Math.sin(px * 0.065 + state.ambientTime * 2.1) * 2.4;
    g.lineTo(x + px, wy);
  }
  g.lineTo(x + w, waterTop - 10);
  g.lineTo(x, waterTop - 10);
  g.closePath();
  g.fillStyle = '#e3ece8';
  g.globalAlpha = 0.25;
  g.fill();
  g.globalAlpha = 1;

  g.beginPath();
  for (let px = 0; px <= w; px += 8) {
    const wy = waterTop + Math.sin(px * 0.065 + state.ambientTime * 2.1) * 2.4;
    if (px === 0) g.moveTo(x + px, wy);
    else g.lineTo(x + px, wy);
  }
  g.strokeStyle = 'rgba(244, 248, 246, 0.85)';
  g.lineWidth = 1.6;
  g.stroke();

  // Column coordinate mapper
  const fmToY = (fm) => waterTop + (fm / MAX_FATHOMS) * (bedBase - waterTop);
  const actualBedFm = state.targetDepth;
  const actualBedY = fmToY(actualBedFm);

  // Depth tick rule on left edge
  if (!compact) {
    g.font = '600 9.5px "Inter Var", sans-serif';
    g.textBaseline = 'middle';
    for (let fm = 0; fm <= MAX_FATHOMS; fm++) {
      const ty = fmToY(fm);
      const isMajor = fm % 2 === 0;
      g.strokeStyle = fm <= actualBedFm ? 'rgba(244, 238, 224, 0.42)' : 'rgba(244, 238, 224, 0.14)';
      g.lineWidth = isMajor ? 1.2 : 0.7;
      g.beginPath();
      g.moveTo(x, ty);
      g.lineTo(x + (isMajor ? 18 : 10), ty);
      g.stroke();

      if (isMajor) {
        g.fillStyle = fm <= actualBedFm ? 'rgba(244, 238, 224, 0.88)' : 'rgba(244, 238, 224, 0.34)';
        g.textAlign = 'left';
        g.fillText(fm === 0 ? '0 fm' : `${fm}`, x + 22, fm === 0 ? ty + 8 : ty);
      }

      // Faint hairline across column for marked fathoms
      if (FATHOM_MARKS.some((m) => m.fm === fm) && fm <= actualBedFm) {
        g.strokeStyle = 'rgba(244, 238, 224, 0.12)';
        g.setLineDash([3, 4]);
        g.beginPath();
        g.moveTo(x + 36, ty);
        g.lineTo(x + w - 10, ty);
        g.stroke();
        g.setLineDash([]);
      }
    }
  }

  // Seabed geological strata starting at actualBedY
  const bedInfo = SEABEDS[state.targetBed];
  for (let s = 0; s < bedInfo.strata.length; s++) {
    const sy = actualBedY + s * 22;
    g.beginPath();
    g.moveTo(x, y + h);
    g.lineTo(x, sy);
    for (let px = 0; px <= w; px += 14) {
      const ridge = Math.sin(px * 0.048 + s * 1.9 + state.castNx * 6) * (s === 0 ? 4.5 : 3.2);
      g.lineTo(x + px, sy + ridge);
    }
    g.lineTo(x + w, y + h);
    g.closePath();
    g.fillStyle = bedInfo.strata[s];
    g.fill();
  }

  // Crisp seabed crest line & label
  g.strokeStyle = 'rgba(244, 238, 224, 0.45)';
  g.lineWidth = 1.2;
  g.beginPath();
  for (let px = 0; px <= w; px += 14) {
    const ridge = Math.sin(px * 0.048 + state.castNx * 6) * 4.5;
    if (px === 0) g.moveTo(x + px, actualBedY + ridge);
    else g.lineTo(x + px, actualBedY + ridge);
  }
  g.stroke();

  if (!compact) {
    g.fillStyle = '#f4eee0';
    g.font = '700 9px "Inter Var", sans-serif';
    g.textAlign = 'right';
    g.fillText(`${bedInfo.short.toUpperCase()} · ${actualBedFm.toFixed(1)} FM`, x + w - 12, actualBedY + 18);
  }

  // Rising bubbles & silt plume
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.y -= b.vy * dt;
    b.x += Math.sin(state.ambientTime * 4 + b.seed) * 0.35;
    b.life -= dt;
    if (b.life <= 0 || b.y < waterTop) {
      bubbles.splice(i, 1);
      continue;
    }
    g.strokeStyle = `rgba(232, 246, 248, ${Math.min(0.75, b.life)})`;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    g.stroke();
  }

  for (let i = plumeParticles.length - 1; i >= 0; i--) {
    const p = plumeParticles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.95;
    p.r += 16 * dt;
    p.life -= dt;
    if (p.life <= 0) {
      plumeParticles.splice(i, 1);
      continue;
    }
    g.fillStyle = bedInfo.base;
    g.globalAlpha = Math.max(0, p.life * 0.55);
    g.beginPath();
    g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }

  // Vertical sounding line inside column
  const lineX = x + w * (compact ? 0.56 : 0.58);
  const leadY = state.phase === 'ready' ? waterTop - 16 : fmToY(state.currentDepth) - 20;
  const lineTop = y + 10;

  // Rope pulley sheave at top of column
  g.fillStyle = '#8b6830';
  g.strokeStyle = '#3b2d18';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(lineX, lineTop + 8, 9, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#e5cfa0';
  g.beginPath();
  g.arc(lineX, lineTop + 8, 3, 0, Math.PI * 2);
  g.fill();

  // Taut hemp line
  g.strokeStyle = '#d3b278';
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(lineX, lineTop + 8);
  const swayOffset = Math.sin(state.ambientTime * 3) * (state.phase === 'dropping' ? 2.5 : 1.0);
  g.quadraticCurveTo(lineX + swayOffset, (lineTop + leadY) * 0.5, lineX + state.swing * 8, leadY - 22);
  g.stroke();

  g.setLineDash([3, 3]);
  g.strokeStyle = '#735325';
  g.lineWidth = 1.1;
  g.stroke();
  g.setLineDash([]);

  // Authentic Admiralty fathom rag markers along the line out
  const paidStart = lineYAtFathom(leadY, waterTop, bedBase);
  FATHOM_MARKS.forEach((mark) => {
    const distAboveLead = mark.fm;
    const my = leadY - 22 - distAboveLead * ((bedBase - waterTop) / MAX_FATHOMS);
    if (my < lineTop + 14 || my > leadY - 22) return;
    // Flag/rag fluttering horizontally
    const flutter = Math.sin(state.ambientTime * 7 + mark.fm) * (state.phase === 'dropping' ? 4 : 1.5);
    g.save();
    g.translate(lineX, my);
    if (mark.kind === 'bunting') {
      g.fillStyle = mark.color;
      g.beginPath();
      g.moveTo(0, -3);
      g.lineTo(18, -5 + flutter);
      g.lineTo(14, 1 + flutter * 0.6);
      g.lineTo(18, 5 + flutter);
      g.lineTo(0, 3);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(29,45,58,0.4)';
      g.lineWidth = 0.7;
      g.stroke();
    } else {
      g.fillStyle = mark.color;
      g.fillRect(0, -4, 15, 3);
      g.fillRect(0, 1, 13, 3);
      if (mark.kind === 'leather-hole') {
        g.fillStyle = '#1e4254';
        g.beginPath();
        g.arc(9, -2.5, 1.3, 0, Math.PI * 2);
        g.fill();
      }
    }
    if (!compact) {
      g.fillStyle = '#f4eee0';
      g.font = '700 8px "Inter Var", sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(`${mark.fm} fm`, 22, 0);
    }
    g.restore();
  });
  void paidStart;

  // Draw lead weight
  const smear = state.phase === 'hauling' || state.phase === 'revealed' ? state.targetBed : null;
  drawBrassLead(g, lineX + state.swing * 8, leadY, compact ? 0.85 : 1.15, state.swing * 0.16, smear);

  // Header label over column top strip
  if (!compact) {
    g.fillStyle = '#3f382e';
    g.font = '700 9.5px "Inter Var", sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText('DEPTH COLUMN', x + 12, y + 12);
    g.textAlign = 'right';
    g.fillStyle = '#735c3a';
    g.fillText('0 – 12 FMS', x + w - 12, y + 12);
  }

  g.restore();

  // Outer brass column border
  g.strokeStyle = '#6f5a35';
  g.lineWidth = 2;
  g.strokeRect(x, y, w, h);
  g.strokeStyle = 'rgba(200, 162, 84, 0.5)';
  g.lineWidth = 1;
  g.strokeRect(x + 3, y + 3, w - 6, h - 6);
}

function lineYAtFathom(leadY, waterTop, bedBase) {
  return (leadY - waterTop) / (bedBase - waterTop);
}

function drawSampleLoupe(g, layout) {
  if (state.loupeOpen <= 0.01) return;
  const open = state.loupeOpen;
  const ease = open * open * (3 - 2 * open);

  const cx = layout.chart.x + layout.chart.w * 0.52;
  const cy = layout.chart.y + layout.chart.h * 0.54;
  const r = (layout.compact ? 84 : 122) * (0.45 + ease * 0.55);

  const bed = SEABEDS[state.targetBed];

  g.save();
  g.globalAlpha = Math.min(1, ease * 1.1);

  // Deep shadow under loupe
  g.fillStyle = 'rgba(20, 29, 36, 0.28)';
  g.beginPath();
  g.arc(cx + 8, cy + 12, r + 10, 0, Math.PI * 2);
  g.fill();

  // Outer brass housing ring
  const brass = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  brass.addColorStop(0, '#d8b76c');
  brass.addColorStop(0.3, '#8d6828');
  brass.addColorStop(0.6, '#e2c57c');
  brass.addColorStop(1, '#5d4319');
  g.fillStyle = brass;
  g.beginPath();
  g.arc(cx, cy, r + 11, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#3a2b14';
  g.lineWidth = 1.5;
  g.stroke();

  // Inner dark lip
  g.fillStyle = '#242b31';
  g.beginPath();
  g.arc(cx, cy, r + 2, 0, Math.PI * 2);
  g.fill();

  // Magnified inverted lead base (arming cup) clipped inside loupe
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();

  // Steel-slate lead ring background
  g.fillStyle = '#2e383f';
  g.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Radial brushed metal sheen
  const cupOuter = g.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
  cupOuter.addColorStop(0, '#727c85');
  cupOuter.addColorStop(0.68, '#414a52');
  cupOuter.addColorStop(1, '#1d2429');
  g.fillStyle = cupOuter;
  g.beginPath();
  g.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
  g.fill();

  // Bevel rim of the hollow lead base
  g.strokeStyle = 'rgba(220, 210, 185, 0.28)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
  g.stroke();

  // Ivory tallow wax packed into the cup
  const waxR = r * 0.73;
  const waxGrad = g.createRadialGradient(cx - waxR * 0.22, cy - waxR * 0.25, waxR * 0.12, cx, cy, waxR);
  waxGrad.addColorStop(0, '#faf5e8');
  waxGrad.addColorStop(0.7, '#e5d9bc');
  waxGrad.addColorStop(1, '#b8a782');
  g.fillStyle = waxGrad;
  g.beginPath();
  g.arc(cx, cy, waxR, 0, Math.PI * 2);
  g.fill();

  // Smear impression of seabed material pressed across wax
  g.fillStyle = bed.base;
  g.globalAlpha = 0.88 * ease;
  g.beginPath();
  g.ellipse(cx + r * 0.04, cy + r * 0.03, waxR * 0.82, waxR * 0.74, -0.35, 0, Math.PI * 2);
  g.fill();

  // Secondary dragged smear streak
  g.fillStyle = bed.dark;
  g.globalAlpha = 0.42 * ease;
  g.beginPath();
  g.ellipse(cx + r * 0.12, cy - r * 0.05, waxR * 0.56, waxR * 0.28, -0.45, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;

  // Sediment grains, broken shells, or shingle chips
  sedimentDots.forEach((d) => {
    const px = cx + d.x * waxR * 0.84;
    const py = cy + d.y * waxR * 0.84;
    g.save();
    g.translate(px, py);
    g.rotate(d.rot);
    if (state.targetBed === 'shell' && d.kind > 0.72) {
      // Crushed cream shell shard
      g.fillStyle = bed.fleck;
      g.beginPath();
      g.moveTo(-d.size, 0);
      g.lineTo(0, -d.size * 0.7);
      g.lineTo(d.size * 1.1, d.size * 0.25);
      g.closePath();
      g.fill();
    } else if (state.targetBed === 'slate' && d.kind > 0.45) {
      // Angular shingle chip
      g.fillStyle = d.kind > 0.7 ? bed.fleck : bed.dark;
      g.fillRect(-d.size * 0.7, -d.size * 0.45, d.size * 1.4, d.size * 0.9);
    } else {
      g.fillStyle = d.kind > 0.5 ? bed.dark : bed.fleck;
      g.beginPath();
      g.arc(0, 0, d.size * 0.55, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  });

  // Curved glass specular reflection
  g.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(cx, cy, r * 0.86, -Math.PI * 0.82, -Math.PI * 0.52);
  g.stroke();

  g.restore();

  // Specimen Plate Banner below loupe
  if (!layout.compact && ease > 0.5) {
    const tagW = 248;
    const tagH = 54;
    const tagX = cx - tagW / 2;
    const tagY = cy + r + 20;

    g.fillStyle = 'rgba(244, 238, 224, 0.96)';
    g.strokeStyle = '#6f5a35';
    g.lineWidth = 1.5;
    g.fillRect(tagX, tagY, tagW, tagH);
    g.strokeRect(tagX, tagY, tagW, tagH);

    g.fillStyle = '#a83c28';
    g.font = '700 9.5px "Inter Var", sans-serif';
    g.textAlign = 'center';
    g.fillText('TALLOW SAMPLE REVEALED', cx, tagY + 15);

    g.fillStyle = '#1d2d3a';
    g.font = '700 15px "Lora Var", serif';
    g.fillText(`${bed.name} · ${state.targetDepth.toFixed(1)} fm`, cx, tagY + 35);

    // Subtle brass stamp seal at top-right of loupe bezel
    const sx = cx + r * 0.88;
    const sy = cy - r * 0.72;
    g.fillStyle = '#a83c28';
    g.beginPath();
    g.arc(sx, sy, 23, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#f4eee0';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(sx, sy, 19, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#f4eee0';
    g.font = '700 7.2px "Inter Var", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('BOTTOM', sx, sy - 4);
    g.fillText('LOGGED', sx, sy + 5);
  }

  g.restore();
}

function updateReadout() {
  const depthText = state.currentDepth.toFixed(1);
  ui.depth.textContent = depthText;
  ui.feet.textContent = `${Math.round(state.currentDepth * 6)} ft`;
  ui.station.textContent = coordsToLatLon(state.castNx, state.castNy).split(' · ')[0];

  if (state.phase === 'ready') {
    ui.pill.textContent = 'Ready';
    ui.pill.className = 'state-pill';
    ui.mark.textContent = 'Coiled';
    ui.bottom.textContent = 'Clean Tallow';
  } else if (state.phase === 'dropping') {
    ui.pill.textContent = 'Paying Out';
    ui.pill.className = 'state-pill sinking';
    const passed = [...FATHOM_MARKS].reverse().find((m) => state.currentDepth >= m.fm);
    ui.mark.textContent = passed ? passed.label : 'Under 2 fm';
    ui.bottom.textContent = 'Descending';
  } else if (state.phase === 'impact') {
    ui.pill.textContent = 'On Bottom';
    ui.pill.className = 'state-pill sinking';
    ui.mark.textContent = `${state.targetDepth.toFixed(1)} fm strike`;
    ui.bottom.textContent = 'Impacting';
  } else if (state.phase === 'hauling') {
    ui.pill.textContent = 'Hauling In';
    ui.pill.className = 'state-pill sinking';
    ui.mark.textContent = 'Recovered';
    ui.bottom.textContent = SEABEDS[state.targetBed].short;
  } else {
    ui.pill.textContent = 'Sampled';
    ui.pill.className = 'state-pill revealed';
    ui.mark.textContent = `${state.targetDepth.toFixed(1)} fm logged`;
    ui.bottom.textContent = SEABEDS[state.targetBed].short;
  }
}

function spawnRipple(x, y, maxR = 72) {
  ripples.push({ x, y, r: 8, maxR, alpha: 0.78 });
}

function castAt(nx, ny) {
  if (castTimeline) castTimeline.kill();
  const cNx = Math.max(0.18, Math.min(0.92, nx));
  const cNy = Math.max(0.16, Math.min(0.88, ny));
  const sample = sampleBathymetry(cNx, cNy);

  state.castNx = cNx;
  state.castNy = cNy;
  state.targetDepth = sample.depth;
  state.targetBed = sample.bed;
  state.castCount += 1;
  state.loupeOpen = 0;
  seedSediment(sample.bed);

  const layout = getLayout();
  const entryX = layout.chart.x + cNx * layout.chart.w;
  const entryY = layout.chart.y + cNy * layout.chart.h;
  spawnRipple(entryX, entryY, 92);

  if (reducedMotion) {
    state.phase = 'revealed';
    state.currentDepth = state.targetDepth;
    state.lineOut = state.targetDepth;
    state.loupeOpen = 1;
    state.ropeTension = 0.25;
    updateReadout();
    return;
  }

  state.phase = 'dropping';
  state.currentDepth = 0;
  state.lineOut = 0;
  state.ropeTension = 1;

  let lastBubbleAt = 0;
  let lastRippleAt = 0;
  const colLineX = layout.col.x + layout.col.w * (layout.compact ? 0.56 : 0.58);

  const tl = gsap.timeline();
  tl.to(state, {
    currentDepth: state.targetDepth,
    lineOut: state.targetDepth,
    duration: DROP_DURATION,
    ease: 'power1.inOut',
    onUpdate: () => {
      state.elapsed = tl.time();
      state.swing = Math.sin(tl.time() * 9) * 0.25;
      if (tl.time() - lastBubbleAt > 0.065) {
        lastBubbleAt = tl.time();
        const leadY = layout.waterTop + (state.currentDepth / MAX_FATHOMS) * (layout.bedBase - layout.waterTop) - 18;
        bubbles.push({
          x: colLineX + (Math.random() - 0.5) * 14,
          y: leadY,
          r: 1.5 + Math.random() * 2.4,
          vy: 28 + Math.random() * 24,
          life: 1.1 + Math.random() * 0.7,
          seed: Math.random() * 10,
        });
      }
      if (tl.time() - lastRippleAt > 0.28) {
        lastRippleAt = tl.time();
        spawnRipple(entryX, entryY, 74);
      }
      updateReadout();
    },
  });

  tl.call(() => {
    state.phase = 'impact';
    state.ropeTension = 0.2;
    const bedY = layout.waterTop + (state.targetDepth / MAX_FATHOMS) * (layout.bedBase - layout.waterTop);
    for (let i = 0; i < 16; i++) {
      plumeParticles.push({
        x: colLineX + (Math.random() - 0.5) * 18,
        y: bedY - 2,
        vx: (Math.random() - 0.5) * 65,
        vy: -14 - Math.random() * 34,
        r: 4 + Math.random() * 6,
        life: 0.7 + Math.random() * 0.6,
      });
    }
    updateReadout();
  });

  tl.to({}, { duration: IMPACT_HOLD });

  tl.call(() => {
    state.phase = 'hauling';
    state.ropeTension = 0.85;
    updateReadout();
  });

  tl.to(state, {
    currentDepth: 1.15,
    lineOut: 1.15,
    duration: HAUL_DURATION,
    ease: 'power2.out',
    onUpdate: updateReadout,
  });

  tl.call(() => {
    state.phase = 'revealed';
    state.currentDepth = state.targetDepth;
    state.ropeTension = 0.2;
    updateReadout();
  });

  tl.to(state, {
    loupeOpen: 1,
    duration: LOUPE_OPEN,
    ease: 'back.out(1.25)',
    onUpdate: updateReadout,
  });

  castTimeline = tl;
}

function render(dt) {
  state.ambientTime += dt;
  const layout = getLayout();

  // Base static linen & nautical chart
  if (chartLayer) {
    ctx.drawImage(chartLayer, 0, 0, width, height);
  }

  // Active target crosshairs & expanding ripples over chart
  const activeNx = state.phase === 'ready' ? state.hoverNx : state.castNx;
  const activeNy = state.phase === 'ready' ? state.hoverNy : state.castNy;
  const entryX = layout.chart.x + activeNx * layout.chart.w;
  const entryY = layout.chart.y + activeNy * layout.chart.h;

  // Expanding surface ripples
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    rp.r += 48 * dt;
    rp.alpha -= 0.42 * dt;
    if (rp.alpha <= 0 || rp.r > rp.maxR) {
      ripples.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = `rgba(29, 45, 58, ${rp.alpha})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Station brass reticle
  ctx.save();
  const pulse = 1 + Math.sin(state.ambientTime * 2.8) * 0.08;
  ctx.strokeStyle = state.phase === 'ready' ? '#a83c28' : '#1d2d3a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(entryX, entryY, (state.phase === 'ready' ? 18 : 13) * pulse, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(entryX - 28, entryY);
  ctx.lineTo(entryX - 8, entryY);
  ctx.moveTo(entryX + 8, entryY);
  ctx.lineTo(entryX + 28, entryY);
  ctx.moveTo(entryX, entryY - 28);
  ctx.lineTo(entryX, entryY - 8);
  ctx.moveTo(entryX, entryY + 8);
  ctx.lineTo(entryX, entryY + 28);
  ctx.stroke();

  ctx.fillStyle = '#a83c28';
  ctx.beginPath();
  ctx.arc(entryX, entryY, 3.2, 0, Math.PI * 2);
  ctx.fill();

  if (state.phase === 'ready' && !layout.compact) {
    const hoverSample = sampleBathymetry(activeNx, activeNy);
    ctx.fillStyle = 'rgba(244, 238, 224, 0.92)';
    ctx.strokeStyle = 'rgba(92, 75, 55, 0.5)';
    ctx.lineWidth = 1;
    const labelX = Math.min(layout.chart.x + layout.chart.w - 134, entryX + 24);
    const labelY = Math.max(layout.chart.y + 12, entryY - 38);
    ctx.fillRect(labelX, labelY, 120, 22);
    ctx.strokeRect(labelX, labelY, 120, 22);
    ctx.fillStyle = '#1d2d3a';
    ctx.font = '700 9.5px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`EST. ${hoverSample.depth.toFixed(1)} FM · READY`, labelX + 60, labelY + 11);
  }
  ctx.restore();

  // Coiled manila rope tub positioned neatly on upper-right chart corner
  const coilX = layout.compact ? layout.chart.x + 56 : layout.chart.x + 118;
  const coilY = layout.compact ? layout.chart.y + layout.chart.h - 68 : layout.chart.y + layout.chart.h - 102;
  const remainingRatio = 1 - Math.min(1, state.lineOut / MAX_FATHOMS);
  drawRopeCoil(ctx, coilX, coilY, remainingRatio, { x: entryX, y: entryY });

  // Draw the ready lead dangling near the coil entry point before cast
  if (state.phase === 'ready') {
    drawBrassLead(ctx, entryX, entryY - 26, layout.compact ? 0.65 : 0.9, Math.sin(state.ambientTime * 1.9) * 0.08, null);
  }

  // Right vertical sounding elevation column
  drawElevationColumn(ctx, layout, dt);

  // Brass tallow sample loupe on reveal
  drawSampleLoupe(ctx, layout);
}

function resize() {
  width = stage.clientWidth || window.innerWidth;
  height = stage.clientHeight || window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildLinenPattern();
  buildStaticChart();
}

function pointerToChartNorm(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  const lx = clientX - rect.left;
  const ly = clientY - rect.top;
  const layout = getLayout();
  const nx = Math.max(0.18, Math.min(0.92, (lx - layout.chart.x) / layout.chart.w));
  const ny = Math.max(0.16, Math.min(0.88, (ly - layout.chart.y) / layout.chart.h));
  return { nx, ny };
}

stage.addEventListener('pointermove', (event) => {
  const { nx, ny } = pointerToChartNorm(event.clientX, event.clientY);
  state.hoverNx = nx;
  state.hoverNy = ny;
});

stage.addEventListener('click', (event) => {
  const now = performance.now();
  if (now - state.lastClickTime < 120) return;
  state.lastClickTime = now;
  const { nx, ny } = pointerToChartNorm(event.clientX, event.clientY);
  castAt(nx, ny);
});

window.addEventListener('resize', resize);

let prevTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;
  render(dt);
  requestAnimationFrame(loop);
}

resize();
seedSediment('shell');
updateReadout();
requestAnimationFrame(loop);
