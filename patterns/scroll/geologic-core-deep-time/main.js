/**
 * Geologic core, deep time. A pinned canvas shows a drill core sliding up through fixed
 * clamp jaws; scroll sets how far the core has been pulled. Each band keeps its sediment
 * texture, a typed label letters itself in beside a band as it rises to the jaws, and the
 * depth / age counters climb into deep time. Pure function of (progress, time).
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560; // track height lives in CSS; kept as the catalog knob
const CORE_W = 200; // design px, width of the cored sleeve
const JAW_Y = 200; // design px, where the clamp jaws grip
const RANGE_M = 1824; // metres spanned between the first and last stop
// ---------------------------------------------------------------------------------------------

const CORE_LEN = 2400; // design px of core
const TRAVEL = 1710; // design px the core moves between stop 0 and stop 1
const JAW_WORLD0 = 160; // world y held in the jaws at progress 0
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const depthOut = document.querySelector('[data-depth]');
const ageOut = document.querySelector('[data-age]');
const bandOut = document.querySelector('[data-band]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let dw = 1280;
let CORE_X0 = 470;
let CORE_X1 = 670;

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeBands() {
  const rnd = mulberry(23);
  const px = () => 12 + rnd() * (CORE_W - 24);
  const bands = [
    { y0: 0, y1: 260, kind: 'tillite', base: '#8d8375', label: 'Q · TILLITE', short: 'Quaternary tillite' },
    { y0: 260, y1: 470, kind: 'sand', base: '#c7ae86', label: 'N · SAND', short: 'Neogene sand' },
    { y0: 470, y1: 720, kind: 'chalk', base: '#dcd0b2', label: 'K · CHALK · FOSSIL HASH', short: 'Chalk, fossil hash' },
    { y0: 720, y1: 950, kind: 'shale', base: '#9a8e68', label: 'J · SHALE', short: 'Jurassic shale' },
    { y0: 950, y1: 985, kind: 'uncon', base: '#a89478', label: 'WAVY UNCONFORMITY', short: 'Unconformity' },
    { y0: 985, y1: 1220, kind: 'breccia', base: '#a8704e', label: 'TR · BRECCIA', short: 'Triassic breccia' },
    { y0: 1220, y1: 1440, kind: 'ss', base: '#c49a62', label: 'P · SANDSTONE', short: 'Permian sandstone' },
    { y0: 1440, y1: 1560, kind: 'coal', base: '#332e28', label: 'C · COAL SEAM', short: 'Carboniferous coal' },
    { y0: 1560, y1: 1760, kind: 'grit', base: '#b2946c', label: 'D · GRIT', short: 'Devonian grit' },
    { y0: 1760, y1: 1980, kind: 'qtz', base: '#9c8c78', label: 'CM · QUARTZITE', short: 'Cambrian quartzite' },
    { y0: 1980, y1: CORE_LEN, kind: 'gneiss', base: '#847a6e', short: 'Basement gneiss' },
  ];
  bands.forEach((b) => {
    b.items = [];
    const mid = () => b.y0 + 12 + rnd() * (b.y1 - b.y0 - 24);
    if (b.kind === 'tillite')
      for (let i = 0; i < 46; i++) b.items.push({ t: 'peb', x: px(), y: mid(), rx: 4 + rnd() * 7, ry: 3 + rnd() * 5, c: ['#655d50', '#b3aa97', '#776e5e'][i % 3] });
    if (b.kind === 'sand')
      for (let i = 0; i < 70; i++) b.items.push({ t: 'dot', x: px(), y: mid(), r: 1.2 + rnd() * 2, c: i % 2 ? '#a8906a' : '#dbc49c' });
    if (b.kind === 'chalk') {
      for (let i = 0; i < 24; i++) b.items.push({ t: 'curl', x: px(), y: mid(), r: 5 + rnd() * 5, a: rnd() * 6 });
      for (let i = 0; i < 40; i++) b.items.push({ t: 'dot', x: px(), y: mid(), r: 1 + rnd() * 1.8, c: '#b4a482' });
    }
    if (b.kind === 'shale') {
      for (let y = b.y0 + 10; y < b.y1 - 6; y += 11) b.items.push({ t: 'lam', y });
      for (let i = 0; i < 6; i++) b.items.push({ t: 'dot', x: px(), y: mid(), r: 1.6, c: '#c8b24a' });
    }
    if (b.kind === 'uncon')
      for (let i = 0; i < 22; i++) {
        const x = 10 + rnd() * (CORE_W - 20);
        b.items.push({ t: 'peb', x, y: 967 + Math.sin(x / 45) * 12 + (rnd() - 0.5) * 8, rx: 4 + rnd() * 5, ry: 3 + rnd() * 3, c: i % 2 ? '#7a6a50' : '#c8b898' });
      }
    if (b.kind === 'breccia')
      for (let i = 0; i < 40; i++) b.items.push({ t: 'ang', x: px(), y: mid(), s: 6 + rnd() * 10, c: ['#6e4630', '#c09070', '#54402e'][i % 3], rot: rnd() * 6 });
    if (b.kind === 'ss') for (let y = b.y0 + 16; y < b.y1 + 40; y += 26) b.items.push({ t: 'xbed', y });
    if (b.kind === 'coal') for (let i = 0; i < 12; i++) b.items.push({ t: 'dot', x: px(), y: mid(), r: 1.4, c: '#c8b24a' });
    if (b.kind === 'grit')
      for (let i = 0; i < 60; i++) b.items.push({ t: 'dot', x: px(), y: mid(), r: 1.8 + rnd() * 2.4, c: i % 2 ? '#8a7048' : '#d0b48c' });
    if (b.kind === 'qtz') {
      for (let y = b.y0 + 6; y < b.y1; y += 9) b.items.push({ t: 'lam', y });
      b.items.push({ t: 'vein', y: b.y0 + 70 }, { t: 'vein', y: b.y0 + 150 });
    }
    if (b.kind === 'gneiss')
      for (let i = 0; i < 34; i++) b.items.push({ t: 'wav', y: b.y0 + 10 + rnd() * (b.y1 - b.y0 - 20), amp: 3 + rnd() * 5, ph: rnd() * 6, c: i % 4 === 3 ? '#b08880' : '#5e564c' });
  });
  return bands;
}
const bands = makeBands();

const AGE_STOPS = [
  [160, 0.02],
  [470, 22],
  [720, 85],
  [950, 175],
  [985, 240],
  [1220, 252],
  [1440, 300],
  [1760, 455],
  [1870, 520],
];

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  const s = h / 720;
  ctx.setTransform(DPR * s, 0, 0, DPR * s, 0, 0);
  dw = w / s;
  const cx = dw * 0.445;
  CORE_X0 = cx - CORE_W / 2;
  CORE_X1 = cx + CORE_W / 2;
}

const rect = (x, y, w, h, c) => {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
};

function paintBand(b) {
  rect(CORE_X0, b.y0, CORE_W, b.y1 - b.y0, b.base);
  if (b.kind === 'coal') rect(CORE_X0, b.y0 + 3, CORE_W, 4, 'rgba(120,110,86,0.55)');
  if (b.kind === 'uncon') {
    ctx.strokeStyle = '#6e5c44';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = -6; x <= CORE_W + 6; x += 8) {
      const y = 967 + Math.sin(x / 45) * 12;
      if (x <= -6) ctx.moveTo(CORE_X0 + x, y);
      else ctx.lineTo(CORE_X0 + x, y);
    }
    ctx.stroke();
  }
  b.items.forEach((it) => {
    if (it.t === 'peb') {
      ctx.fillStyle = it.c;
      ctx.beginPath();
      ctx.ellipse(CORE_X0 + it.x, it.y, it.rx, it.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.t === 'dot') {
      ctx.fillStyle = it.c;
      ctx.beginPath();
      ctx.arc(CORE_X0 + it.x, it.y, it.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.t === 'curl') {
      ctx.strokeStyle = '#a08e6e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(CORE_X0 + it.x, it.y, it.r, it.a, it.a + 4.4);
      ctx.stroke();
    } else if (it.t === 'lam') {
      ctx.strokeStyle = 'rgba(96,86,58,0.6)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(CORE_X0 - 6, it.y);
      ctx.lineTo(CORE_X1 + 6, it.y);
      ctx.stroke();
    } else if (it.t === 'ang') {
      ctx.fillStyle = it.c;
      ctx.save();
      ctx.translate(CORE_X0 + it.x, it.y);
      ctx.rotate(it.rot);
      ctx.beginPath();
      ctx.moveTo(-it.s, -it.s * 0.6);
      ctx.lineTo(it.s * 0.4, -it.s);
      ctx.lineTo(it.s, it.s * 0.5);
      ctx.lineTo(-it.s * 0.3, it.s * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (it.t === 'xbed') {
      ctx.strokeStyle = 'rgba(150,112,60,0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(CORE_X0 - 20, it.y);
      ctx.lineTo(CORE_X1 + 20, it.y + 30);
      ctx.stroke();
    } else if (it.t === 'vein') {
      ctx.strokeStyle = '#c9bda9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(CORE_X0 - 6, it.y);
      ctx.lineTo(CORE_X1 + 6, it.y + 12);
      ctx.stroke();
    } else if (it.t === 'wav') {
      ctx.strokeStyle = it.c;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let x = -6; x <= CORE_W + 6; x += 12) {
        const y = it.y + Math.sin(x / 26 + it.ph) * it.amp;
        if (x === -6) ctx.moveTo(CORE_X0 + x, y);
        else ctx.lineTo(CORE_X0 + x, y);
      }
      ctx.stroke();
    }
  });
}

function drawBand(b, coreTop) {
  const sy0 = coreTop + b.y0;
  const sy1 = coreTop + b.y1;
  if (sy1 < -40 || sy0 > 760) return;
  const top = Math.max(sy0, -40);
  const bot = Math.min(sy1, 760);
  ctx.save();
  ctx.beginPath();
  ctx.rect(CORE_X0, top, CORE_W, bot - top);
  ctx.clip();
  ctx.translate(0, coreTop);
  paintBand(b);
  ctx.restore();
}

function sleeve(coreTop) {
  const top = Math.max(0, coreTop);
  let g = ctx.createLinearGradient(CORE_X0, 0, CORE_X0 + 54, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.3)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(CORE_X0, top, 54, 720 - top);
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fillRect(CORE_X0 + 18, top, 6, 720 - top);
  g = ctx.createLinearGradient(CORE_X1 - 44, 0, CORE_X1, 0);
  g.addColorStop(0, 'rgba(30,22,12,0)');
  g.addColorStop(1, 'rgba(30,22,12,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(CORE_X1 - 44, top, 44, 720 - top);
  ctx.fillStyle = 'rgba(90,78,60,0.9)';
  ctx.fillRect(CORE_X0, top, 3, 720 - top);
  ctx.fillRect(CORE_X1 - 3, top, 3, 720 - top);
}

function jaws() {
  // left pad
  rect(CORE_X0 - 40, JAW_Y - 25, 44, 50, '#443d31');
  rect(CORE_X0 - 4, JAW_Y - 22, 10, 44, '#241f18');
  for (let k = 0; k < 3; k++) rect(CORE_X0 - 4, JAW_Y - 16 + k * 14, 10, 4, '#120f0b');
  ctx.fillStyle = '#6a6250';
  ctx.beginPath();
  ctx.arc(CORE_X0 - 30, JAW_Y - 12, 3, 0, Math.PI * 2);
  ctx.arc(CORE_X0 - 30, JAW_Y + 12, 3, 0, Math.PI * 2);
  ctx.fill();
  // right pad
  rect(CORE_X1 - 4, JAW_Y - 25, 44, 50, '#443d31');
  rect(CORE_X1 - 6, JAW_Y - 22, 10, 44, '#241f18');
  for (let k = 0; k < 3; k++) rect(CORE_X1 - 6, JAW_Y - 16 + k * 14, 10, 4, '#120f0b');
  ctx.fillStyle = '#6a6250';
  ctx.beginPath();
  ctx.arc(CORE_X1 + 30, JAW_Y - 12, 3, 0, Math.PI * 2);
  ctx.arc(CORE_X1 + 30, JAW_Y + 12, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a7a5e';
  ctx.beginPath();
  ctx.moveTo(CORE_X1 + 54, JAW_Y - 6);
  ctx.lineTo(CORE_X1 + 63, JAW_Y);
  ctx.lineTo(CORE_X1 + 54, JAW_Y + 6);
  ctx.closePath();
  ctx.fill();
}

function labels(t, coreTop) {
  ctx.font = `600 13px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const labelX = CORE_X0 - 52; // ends 12px clear of the left jaw pad (its edge is CORE_X0 - 40)
  bands.forEach((b) => {
    if (!b.label) return;
    const sy = coreTop + (b.y0 + b.y1) / 2;
    if (sy < -20 || sy > 740) return;
    // typing runs over the last 56px below the jaws and is whole once the band reaches them
    const r = Math.min(1, Math.max(0, (JAW_Y + 60 - sy) / 56));
    if (r <= 0) return;
    const shown = b.label.slice(0, Math.max(1, Math.round(b.label.length * r)));
    ctx.globalAlpha = 0.35 + 0.65 * r;
    ctx.fillStyle = '#4a3f2e';
    ctx.fillText(shown, labelX, sy);
    if (r < 1 && t % 1 < 0.55) {
      const wpx = ctx.measureText(shown).width;
      ctx.fillRect(labelX - wpx - 10, sy - 8, 7, 16);
    }
    ctx.globalAlpha = 1;
  });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function ruler(coreTop) {
  ctx.font = `500 12px ${MONO}`;
  ctx.fillStyle = '#6e5f48';
  ctx.strokeStyle = '#8a7a5e';
  ctx.lineWidth = 1.5;
  for (let d = 250; d <= 2000; d += 250) {
    const sy = coreTop + JAW_WORLD0 + ((d - 40) * TRAVEL) / RANGE_M;
    if (sy < 24 || sy > 716) continue;
    ctx.beginPath();
    ctx.moveTo(CORE_X1 + 14, sy);
    ctx.lineTo(CORE_X1 + 30, sy);
    ctx.stroke();
    ctx.fillText(d.toLocaleString('en-US'), CORE_X1 + 36, sy + 4);
  }
}

function draw(p, t) {
  const coreTop = JAW_Y - (JAW_WORLD0 + p * TRAVEL);
  ctx.fillStyle = '#e6dbc2';
  ctx.fillRect(0, 0, dw, 720);
  const cx = (CORE_X0 + CORE_X1) / 2;
  if (coreTop > -320) rect(cx - 20, coreTop - 300, 40, 300, '#3f3a32'); // drill rod
  if (coreTop > -320) rect(cx - 24, coreTop - 40, 48, 14, '#2e2a24');
  bands.forEach((b) => drawBand(b, coreTop));
  bands.forEach((b) => {
    if (b.y0 > 0 && coreTop + b.y0 > 0 && coreTop + b.y0 < 720) rect(CORE_X0, coreTop + b.y0 - 1, CORE_W, 2, 'rgba(40,30,18,0.35)');
  });
  if (coreTop > -20) {
    ctx.fillStyle = '#cdc0a2';
    ctx.beginPath();
    ctx.ellipse(cx, coreTop + 3, CORE_W / 2, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a7c66';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  sleeve(coreTop);
  jaws();
  labels(t, coreTop);
  ruler(coreTop);
}

function ageAt(w) {
  for (let i = 1; i < AGE_STOPS.length; i++) {
    if (w <= AGE_STOPS[i][0]) {
      const [x0, a0] = AGE_STOPS[i - 1];
      const [x1, a1] = AGE_STOPS[i];
      return a0 + ((a1 - a0) * (w - x0)) / (x1 - x0);
    }
  }
  return 520;
}

let lastP = -1;
function frame(now) {
  const t = now / 1000;
  const range = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const p = Math.min(1, Math.max(0, (window.scrollY || 0) / range));
  draw(p, t);
  if (p !== lastP) {
    lastP = p;
    const jawWorld = JAW_WORLD0 + p * TRAVEL;
    const depth = Math.round(40 + ((jawWorld - JAW_WORLD0) * RANGE_M) / TRAVEL);
    const age = ageAt(jawWorld);
    depthOut.textContent = `${depth.toLocaleString('en-US')} m`;
    ageOut.textContent = age < 1 ? `${Math.max(1, Math.round(age * 1000))} ka` : `${Math.round(age)} Ma`;
    const band = bands.find((b) => jawWorld >= b.y0 && jawWorld < b.y1) || bands[0];
    bandOut.textContent = band.short;
  }
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
