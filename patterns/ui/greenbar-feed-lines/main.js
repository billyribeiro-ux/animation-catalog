import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}) => {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};

// Geometry constants for continuous greenbar form
const SHEET_H = 388;
const LEFT_X = 140;
const RIGHT_X = 900;
const STRIP_W = 46;

// Build jagged serrated teeth along bottom (tear bar) AND vertical sprocket seams
function buildSerratedShapes() {
  const mainShape = document.getElementById('mainPaperShape');
  const stripLShape = document.getElementById('stripLeftShape');
  const stripRShape = document.getElementById('stripRightShape');
  const nextStubTeeth = document.getElementById('nextStubTeeth');

  // Top edge flat, right edge serrated down, bottom edge serrated across, left edge serrated up
  let d = `M${LEFT_X},0 L${RIGHT_X},0`;
  const vStep = 12;
  for (let y = 0; y < SHEET_H; y += vStep) {
    const mid = Math.min(SHEET_H, y + vStep * 0.5);
    d += ` L${RIGHT_X + 2.4},${mid.toFixed(1)} L${RIGHT_X},${Math.min(SHEET_H, y + vStep).toFixed(1)}`;
  }
  const hStep = 12;
  for (let x = RIGHT_X; x > LEFT_X; x -= hStep) {
    const mid = Math.max(LEFT_X, x - hStep * 0.5);
    d += ` L${mid.toFixed(1)},${SHEET_H + 3.2} L${Math.max(LEFT_X, x - hStep).toFixed(1)},${SHEET_H}`;
  }
  for (let y = SHEET_H; y > 0; y -= vStep) {
    const mid = Math.max(0, y - vStep * 0.5);
    d += ` L${LEFT_X - 2.4},${mid.toFixed(1)} L${LEFT_X},${Math.max(0, y - vStep).toFixed(1)}`;
  }
  d += ' Z';
  mainShape.setAttribute('d', d);

  // Left strip (x: 94..140)
  let dl = `M${LEFT_X - STRIP_W},0 L${LEFT_X},0`;
  for (let y = 0; y < SHEET_H; y += vStep) {
    const mid = Math.min(SHEET_H, y + vStep * 0.5);
    dl += ` L${LEFT_X + 2.2},${mid.toFixed(1)} L${LEFT_X},${Math.min(SHEET_H, y + vStep).toFixed(1)}`;
  }
  dl += ` L${LEFT_X - STRIP_W},${SHEET_H} Z`;
  stripLShape.setAttribute('d', dl);

  // Right strip (x: 900..946)
  let dr = `M${RIGHT_X},0 L${RIGHT_X + STRIP_W},0 L${RIGHT_X + STRIP_W},${SHEET_H} L${RIGHT_X},${SHEET_H}`;
  for (let y = SHEET_H; y > 0; y -= vStep) {
    const mid = Math.max(0, y - vStep * 0.5);
    dr += ` L${RIGHT_X - 2.2},${mid.toFixed(1)} L${RIGHT_X},${Math.max(0, y - vStep).toFixed(1)}`;
  }
  dr += ' Z';
  stripRShape.setAttribute('d', dr);

  // Next stub jagged upper edge peeking from printer throat
  let ns = `M94,416`;
  for (let x = 94; x < 946; x += 12) {
    ns += ` L${x + 6},412.6 L${Math.min(946, x + 12)},416`;
  }
  nextStubTeeth.setAttribute('d', ns);

  // Serrated steel tear bar across the printer throat
  const bar = document.getElementById('serratedTearBar');
  let bd = `M66,438`;
  for (let x = 66; x < 974; x += 10) {
    bd += ` L${x + 5},432.5 L${Math.min(974, x + 10)},438`;
  }
  bd += ` L974,447 L66,447 Z`;
  bar.setAttribute('d', bd);
}
buildSerratedShapes();

// Punched tractor feed holes down left & right sprocket strips
const holesL = document.getElementById('holesLeftGroup');
const holesR = document.getElementById('holesRightGroup');
for (let y = 16; y < SHEET_H - 6; y += 26) {
  holesL.appendChild(el('circle', { cx: 117, cy: y, r: 5.2, fill: '#181e21', stroke: '#9aa89c', 'stroke-width': 0.7 }));
  holesR.appendChild(el('circle', { cx: 923, cy: y, r: 5.2, fill: '#181e21', stroke: '#9aa89c', 'stroke-width': 0.7 }));
}

// Alternating classic greenbar accounting bands (every 2 lines = 36px)
const greenBars = document.getElementById('greenBarsGroup');
for (let i = 0; i < 9; i++) {
  const y = 52 + i * 36;
  if (i % 2 === 1 && y < SHEET_H - 12) {
    greenBars.appendChild(
      el('rect', {
        x: LEFT_X,
        y,
        width: RIGHT_X - LEFT_X,
        height: Math.min(36, SHEET_H - y),
        fill: i === 5 ? '#b3d9b7' : '#c0e1c3',
      })
    );
  }
}

// Loose perforation paper chads revealed after snapping & stripping away
const tearChads = document.getElementById('tearChads');
for (let i = 0; i < 20; i++) {
  const side = i % 3 === 0 ? 'bottom' : i % 2 === 0 ? 'left' : 'right';
  let cx = 0;
  let cy = 0;
  if (side === 'left') {
    cx = LEFT_X - 8 + ((i * 17) % 18);
    cy = 24 + i * 17;
  } else if (side === 'right') {
    cx = RIGHT_X - 8 + ((i * 13) % 18);
    cy = 34 + i * 16;
  } else {
    cx = 190 + i * 32;
    cy = SHEET_H + 10 + ((i * 9) % 18);
  }
  tearChads.appendChild(
    el('circle', {
      cx,
      cy,
      r: (1.5 + (i % 3) * 0.65).toFixed(1),
      fill: '#eef4eb',
      opacity: '0.88',
    })
  );
}

// Authentic mainframe accounting ledger lines with explicit tabular columns!
const COL_X = {
  acct: 162,
  center: 234,
  ref: 444,
  debit: 624,
  credit: 742,
  bal: 878,
};

const REPORT_ROWS = [
  { kind: 'banner', left: 'MERIDIAN GENERAL LEDGER', mid: 'RUN 2026-12-24   14:08:22', right: 'PAGE 001' },
  { kind: 'rule', ch: '-' },
  { kind: 'cols', acct: 'ACCT', center: 'COST CENTER', ref: 'REF', debit: 'DEBIT', credit: 'CREDIT', bal: 'BALANCE' },
  { kind: 'row', acct: '1010', center: 'OPERATING CASH', ref: 'GL-401', debit: '48,250.00', credit: '—', bal: '48,250.00' },
  { kind: 'row', acct: '1140', center: 'ACCOUNTS RECEIVABLE', ref: 'GL-402', debit: '19,600.00', credit: '—', bal: '67,850.00' },
  { kind: 'row', acct: '1205', center: 'RAW INVENTORY', ref: 'GL-403', debit: '12,480.00', credit: '—', bal: '80,330.00' },
  { kind: 'row', acct: '2010', center: 'TRADE PAYABLES', ref: 'GL-404', debit: '—', credit: '14,120.00', bal: '66,210.00' },
  { kind: 'row', acct: '2150', center: 'ACCRUED PAYROLL', ref: 'GL-405', debit: '—', credit: '8,940.00', bal: '57,270.00' },
  { kind: 'row', acct: '3100', center: 'RETAINED CAPITAL', ref: 'GL-406', debit: '—', credit: '22,000.00', bal: '35,270.00' },
  { kind: 'row', acct: '4010', center: 'HARDWARE REVENUE', ref: 'GL-407', debit: '—', credit: '31,450.00', bal: '3,820.00' },
  { kind: 'row', acct: '4090', center: 'MAINTENANCE FEES', ref: 'GL-408', debit: '—', credit: '6,780.00', bal: '-2,960.00' },
  { kind: 'row', acct: '5110', center: 'FACILITY LEASE', ref: 'GL-409', debit: '4,200.00', credit: '—', bal: '1,240.00' },
  { kind: 'row', acct: '5220', center: 'UTILITIES & POWER', ref: 'GL-410', debit: '1,840.00', credit: '—', bal: '3,080.00' },
  { kind: 'row', acct: '5305', center: 'FREIGHT LOGISTICS', ref: 'GL-411', debit: '960.00', credit: '—', bal: '4,040.00' },
  { kind: 'rule', ch: '=' },
  { kind: 'total', acct: 'TOTAL', center: '11 POSTED ENTRIES', ref: '', debit: '87,330.00', credit: '83,290.00', bal: '4,040.00' },
  { kind: 'end', left: '*** END OF REPORT — SYS/370 AUDIT CHECKSUM OK — BALANCED 0.00 ***' },
];

const reportLinesGroup = document.getElementById('reportLinesGroup');
const defsEl = document.querySelector('#printerSvg defs');
const ROW_NODES = REPORT_ROWS.map((row, idx) => {
  const y = 30 + idx * 19.6 + (idx >= 3 ? 6 : 0) + (idx >= 14 ? 6 : 0);

  // Per-row horizontal wipe clip so active line reveals crisply left-to-right!
  const clipId = `rowClip-${idx}`;
  const clipPath = el('clipPath', { id: clipId });
  const clipRect = el('rect', { x: 150, y: (y - 14).toFixed(1), width: 740, height: 22 });
  clipPath.appendChild(clipRect);
  defsEl.appendChild(clipPath);

  const g = el('g', { 'clip-path': `url(#${clipId})`, opacity: '0' });

  const addText = (txt, x, attrs = {}) => {
    const t = el('text', { x, y: y.toFixed(1), 'font-size': '11.4', 'letter-spacing': '0.3', ...attrs });
    t.textContent = txt;
    g.appendChild(t);
  };

  if (row.kind === 'banner') {
    addText(row.left, COL_X.acct, { 'font-size': '12.5', 'font-weight': '700', fill: '#17281e' });
    addText(row.mid, 470, { 'font-size': '11.2', 'font-weight': '600', fill: '#2c4635' });
    addText(row.right, COL_X.bal, { 'font-size': '11.5', 'font-weight': '700', 'text-anchor': 'end', fill: '#17281e' });
  } else if (row.kind === 'rule') {
    const double = row.ch === '=';
    g.appendChild(
      el('line', {
        x1: COL_X.acct,
        y1: (y - 4).toFixed(1),
        x2: COL_X.bal,
        y2: (y - 4).toFixed(1),
        stroke: double ? '#23422c' : '#58745f',
        'stroke-width': double ? '1.3' : '0.9',
        'stroke-dasharray': double ? '' : '4 3',
      })
    );
    if (double) {
      g.appendChild(
        el('line', {
          x1: COL_X.acct,
          y1: (y - 1).toFixed(1),
          x2: COL_X.bal,
          y2: (y - 1).toFixed(1),
          stroke: '#23422c',
          'stroke-width': '1.0',
        })
      );
    }
  } else if (row.kind === 'cols' || row.kind === 'row' || row.kind === 'total') {
    const bold = row.kind === 'cols' || row.kind === 'total';
    const color = row.kind === 'cols' ? '#23482d' : row.kind === 'total' ? '#12241a' : '#1b2622';
    const base = { 'font-weight': bold ? '700' : '500', fill: color };
    addText(row.acct, COL_X.acct, base);
    addText(row.center, COL_X.center, base);
    if (row.ref) addText(row.ref, COL_X.ref, base);
    addText(row.debit, COL_X.debit, { ...base, 'text-anchor': 'end' });
    addText(row.credit, COL_X.credit, { ...base, 'text-anchor': 'end' });
    addText(row.bal, COL_X.bal, { ...base, 'text-anchor': 'end' });
  } else if (row.kind === 'end') {
    addText(row.left, 520, { 'font-size': '11.2', 'font-weight': '700', 'text-anchor': 'middle', fill: '#1a5a2c', 'letter-spacing': '0.9' });
  }

  reportLinesGroup.appendChild(g);
  return { g, clipRect, y };
});

const paperWholeGroup = document.getElementById('paperWholeGroup');
const stripLeftGroup = document.getElementById('stripLeftGroup');
const stripRightGroup = document.getElementById('stripRightGroup');
const perfSeamL = document.getElementById('perfSeamL');
const perfSeamR = document.getElementById('perfSeamR');
const nextFormStub = document.getElementById('nextFormStub');
const printCarriage = document.getElementById('printCarriage');
const activeLineGlow = document.getElementById('activeLineGlow');
const pinL1 = document.getElementById('pinL1');
const pinL2 = document.getElementById('pinL2');
const pinR1 = document.getElementById('pinR1');
const pinR2 = document.getElementById('pinR2');
const ledOnline = document.getElementById('ledOnline');
const ledFeed = document.getElementById('ledFeed');
const ledTear = document.getElementById('ledTear');
const statusText = document.getElementById('statusText');
const statusDot = document.getElementById('statusDot');
const progressFill = document.getElementById('progressFill');
const marks = [
  document.getElementById('mark0'),
  document.getElementById('mark1'),
  document.getElementById('mark2'),
];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const range = (v, a, b) => clamp01((v - a) / (b - a));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

function render(rawP) {
  const p = clamp01(rawP);

  // Feed progression: starts already mid-feed at p=0 (4 lines peeking out ~136px tall!)
  // Feeds smoothly upward to full SHEET_H by p=0.72
  // Tears free upward by +48px gap from p=0.72..1.0
  const feedT = range(p, 0, 0.72);
  const tearT = easeOutCubic(range(p, 0.74, 0.98));

  const visibleHeight = 136 + feedT * (SHEET_H - 136);
  const paperTopY = 438 - visibleHeight - tearT * 42;
  const sheetTilt = tearT * -0.9;

  paperWholeGroup.setAttribute(
    'transform',
    `translate(0, ${paperTopY.toFixed(1)}) rotate(${sheetTilt.toFixed(2)} 520 190)`
  );

  // Visible lines progress: 4.5 lines visible at p=0 (4 crisp full rows + line 5 printing!)
  const floatLines = 4.65 + feedT * (ROW_NODES.length - 4.65);
  const activeIdx = Math.min(ROW_NODES.length - 1, Math.floor(floatLines));
  const partialFrac = floatLines - Math.floor(floatLines);

  for (let i = 0; i < ROW_NODES.length; i++) {
    const r = ROW_NODES[i];
    if (i < activeIdx || p >= 0.72) {
      r.clipRect.setAttribute('width', '740');
      r.g.setAttribute('opacity', '1');
    } else if (i === activeIdx) {
      const w = Math.max(24, partialFrac * 740);
      r.clipRect.setAttribute('width', w.toFixed(1));
      r.g.setAttribute('opacity', '1');
    } else {
      r.clipRect.setAttribute('width', '0');
      r.g.setAttribute('opacity', '0');
    }
  }

  // Highlight active printing line & move dot-matrix print carriage across the throat!
  if (p < 0.73) {
    const rowInfo = ROW_NODES[activeIdx];
    activeLineGlow.setAttribute('y', (rowInfo.y - 12).toFixed(1));
    activeLineGlow.setAttribute('opacity', '0.9');
    const carriageX = 180 + Math.min(1, partialFrac) * 680;
    printCarriage.setAttribute('transform', `translate(${carriageX.toFixed(1)}, 424)`);
    printCarriage.setAttribute('opacity', '1');
  } else {
    activeLineGlow.setAttribute('opacity', '0');
    const parkT = easeOutCubic(range(p, 0.73, 0.88));
    const carriageX = 760 - parkT * 520;
    printCarriage.setAttribute('transform', `translate(${carriageX.toFixed(1)}, 424)`);
    printCarriage.setAttribute('opacity', '0.88');
  }

  // Sprocket strip perforation detach motion (0.76 .. 0.99)
  const stripOff = easeOutCubic(range(p, 0.76, 0.99));
  stripLeftGroup.setAttribute(
    'transform',
    `translate(${(-stripOff * 46).toFixed(1)}, ${(stripOff * 16).toFixed(1)}) rotate(${(-stripOff * 5.2).toFixed(2)} 117 190)`
  );
  stripRightGroup.setAttribute(
    'transform',
    `translate(${(stripOff * 46).toFixed(1)}, ${(stripOff * 12).toFixed(1)}) rotate(${(stripOff * 5.4).toFixed(2)} 923 190)`
  );

  // Seam fade & chads burst as strips perforate away
  perfSeamL.setAttribute('opacity', (1 - stripOff).toFixed(2));
  perfSeamR.setAttribute('opacity', (1 - stripOff).toFixed(2));
  tearChads.setAttribute('opacity', range(p, 0.78, 0.96).toFixed(2));
  nextFormStub.setAttribute('opacity', range(p, 0.74, 0.90).toFixed(2));

  // Brass tractor feed pins bob softly matching paper motion
  const pinPhase = (feedT * 26) % 14;
  pinL1.setAttribute('cy', (11 + pinPhase * 0.45).toFixed(1));
  pinL2.setAttribute('cy', (25 + pinPhase * 0.45).toFixed(1));
  pinR1.setAttribute('cy', (11 + pinPhase * 0.45).toFixed(1));
  pinR2.setAttribute('cy', (25 + pinPhase * 0.45).toFixed(1));

  // Printer status LEDs & HUD readout
  progressFill.style.transform = `scaleX(${p.toFixed(4)})`;
  const lnDisp = String(Math.min(17, Math.max(1, Math.round(floatLines)))).padStart(2, '0');

  if (p < 0.25) {
    ledOnline.setAttribute('opacity', '1');
    ledFeed.setAttribute('opacity', '1');
    ledTear.setAttribute('opacity', '0.25');
    statusText.textContent = `MID-FEED · LN ${lnDisp}`;
    statusDot.style.background = '#4ade80';
    marks[0].classList.add('active');
    marks[1].classList.remove('active');
    marks[2].classList.remove('active');
  } else if (p < 0.74) {
    ledOnline.setAttribute('opacity', '1');
    ledFeed.setAttribute('opacity', '1');
    ledTear.setAttribute('opacity', '0.25');
    statusText.textContent = `PRINTING · LN ${lnDisp}`;
    statusDot.style.background = '#f59e0b';
    marks[0].classList.remove('active');
    marks[1].classList.add('active');
    marks[2].classList.remove('active');
  } else {
    ledOnline.setAttribute('opacity', '0.45');
    ledFeed.setAttribute('opacity', '0.2');
    ledTear.setAttribute('opacity', '1');
    statusText.textContent = `TORN FREE · STRIPS OFF`;
    statusDot.style.background = '#f0655a';
    marks[0].classList.remove('active');
    marks[1].classList.remove('active');
    marks[2].classList.add('active');
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  render(1);
} else {
  render(0);
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
