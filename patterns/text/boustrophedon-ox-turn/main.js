import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.55;
const START_FRAC = 0.24; // cursor starts cleanly inside Line 01 so Frame 0 reads "first line normal"
const TURN_FRAC = 0.5;   // exact midpoint on the 180° right-side ox-turn bend
const END_FRAC = 0.99;   // cursor finishes mirrored Line 02 at left edge
const REDUCED_STOP = 1.0;

const SVG_NS = 'http://www.w3.org/2000/svg';
const LEFT_X = 128;
const RIGHT_X = 992;
const BASE_YS = [102, 198, 294, 390]; // 96px pitch -> hairpin radius 48px
const TURN_R = 48;

const LINES = [
  { text: 'AS THE PLOW TURNS', dir: 1, label: '01 →' },
  { text: 'BACK ACROSS STONE', dir: -1, label: '← 02' },
  { text: 'NO LETTER BREAKS', dir: 1, label: '03 →' },
  { text: 'FROM FIRST FURROW', dir: -1, label: '← 04' },
];

const bandLayer = document.getElementById('band-layer');
const railLayer = document.getElementById('rail-layer');
const glyphLayer = document.getElementById('glyph-layer');
const turnBadgeLayer = document.getElementById('turn-badge-layer');
const cursorLayer = document.getElementById('cursor-layer');

const dirLabel = document.getElementById('dir-label');
const captionEyebrow = document.getElementById('caption-eyebrow');
const captionCopy = document.getElementById('caption-copy');
const axisLabel = document.getElementById('axis-label');
const pctLabel = document.getElementById('pct-label');
const progressFill = document.getElementById('progress-fill');

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

// 1. Active line highlight bands (placed behind rails and glyphs)
const bandRects = BASE_YS.map((by, idx) =>
  el(
    'rect',
    {
      x: LEFT_X - 58,
      y: by - 66,
      width: RIGHT_X - LEFT_X + 116,
      height: 82,
      rx: 6,
      fill: idx % 2 === 1 ? 'rgba(191, 63, 36, 0.09)' : 'rgba(30, 25, 20, 0.045)',
      stroke: idx % 2 === 1 ? 'rgba(191, 63, 36, 0.28)' : 'rgba(30, 25, 20, 0.14)',
      'stroke-width': 1,
      opacity: idx === 0 ? 1 : 0,
    },
    bandLayer
  )
);

// 2. Full continuous serpentine furrow guide path (L1 -> R arc -> L2 -> L arc -> L3 -> R arc -> L4)
const FULL_SERPENTINE_D = [
  `M ${LEFT_X} ${BASE_YS[0]}`,
  `L ${RIGHT_X} ${BASE_YS[0]}`,
  `A ${TURN_R} ${TURN_R} 0 0 1 ${RIGHT_X} ${BASE_YS[1]}`,
  `L ${LEFT_X} ${BASE_YS[1]}`,
  `A ${TURN_R} ${TURN_R} 0 0 0 ${LEFT_X} ${BASE_YS[2]}`,
  `L ${RIGHT_X} ${BASE_YS[2]}`,
  `A ${TURN_R} ${TURN_R} 0 0 1 ${RIGHT_X} ${BASE_YS[3]}`,
  `L ${LEFT_X} ${BASE_YS[3]}`,
].join(' ');

// Pale carved guide groove across entire tablet
el(
  'path',
  {
    d: FULL_SERPENTINE_D,
    fill: 'none',
    stroke: 'rgba(62, 52, 40, 0.20)',
    'stroke-width': 2.2,
    'stroke-dasharray': '6 6',
    'stroke-linecap': 'round',
  },
  railLayer
);

// Primary L1 -> Turn 1 -> L2 active terracotta trail (measured & scrubbed with dashoffset)
const ACTIVE_D = [
  `M ${LEFT_X} ${BASE_YS[0]}`,
  `L ${RIGHT_X} ${BASE_YS[0]}`,
  `A ${TURN_R} ${TURN_R} 0 0 1 ${RIGHT_X} ${BASE_YS[1]}`,
  `L ${LEFT_X} ${BASE_YS[1]}`,
].join(' ');

const activeTrail = el(
  'path',
  {
    d: ACTIVE_D,
    fill: 'none',
    stroke: '#bf3f24',
    'stroke-width': 4,
    'stroke-linecap': 'round',
  },
  railLayer
);

const L1_LEN = RIGHT_X - LEFT_X;
const TURN1_LEN = Math.PI * TURN_R;
const L2_LEN = RIGHT_X - LEFT_X;
const TOTAL_ACTIVE_LEN = L1_LEN + TURN1_LEN + L2_LEN;

activeTrail.setAttribute('stroke-dasharray', String(TOTAL_ACTIVE_LEN));

// Small start anchor dot & margin index markers
el('circle', { cx: LEFT_X, cy: BASE_YS[0], r: 5, fill: '#bf3f24' }, railLayer);

const rowTagNodes = LINES.map((line, i) => {
  const by = BASE_YS[i];
  const isLeft = i % 2 === 0;
  const tagX = isLeft ? LEFT_X - 74 : RIGHT_X + 74;
  const t = el(
    'text',
    {
      x: tagX,
      y: by - 22,
      'text-anchor': isLeft ? 'end' : 'start',
      'font-family': 'var(--sans)',
      'font-size': 12,
      'font-weight': 600,
      'letter-spacing': '0.12em',
      fill: i === 0 ? '#bf3f24' : 'rgba(30, 25, 20, 0.42)',
    },
    railLayer
  );
  t.textContent = line.label;
  return t;
});

// Margin mirror badge appearing specifically when mirrored Line 02 activates
const mirrorCallout = el('g', { opacity: 0 }, railLayer);
el(
  'rect',
  {
    x: LEFT_X - 110,
    y: BASE_YS[1] - 58,
    width: 44,
    height: 22,
    rx: 3,
    fill: '#bf3f24',
  },
  mirrorCallout
);
const mirrorText = el(
  'text',
  {
    x: LEFT_X - 88,
    y: BASE_YS[1] - 43,
    'text-anchor': 'middle',
    'font-family': 'var(--sans)',
    'font-size': 9.5,
    'font-weight': 700,
    'letter-spacing': '0.08em',
    fill: '#fff7f0',
  },
  mirrorCallout
);
mirrorText.textContent = 'FLIP';

// Subtle faint decoded reading key beneath Line 02 (only visible once Line 02 is traced)
const decodedLine2 = el(
  'text',
  {
    x: (LEFT_X + RIGHT_X) / 2,
    y: BASE_YS[1] + 24,
    'text-anchor': 'middle',
    'font-family': 'var(--sans)',
    'font-size': 10.5,
    'font-weight': 600,
    'letter-spacing': '0.26em',
    fill: '#8f311c',
    opacity: 0,
  },
  railLayer
);
decodedLine2.textContent = 'READ RIGHT TO LEFT  ·  “BACK ACROSS STONE”';

// 3. Individual glyph construction (so alternate lines flip horizontally in true boustrophedon!)
const glyphRecords = [];

LINES.forEach((line, rowIdx) => {
  const chars = Array.from(line.text);
  const by = BASE_YS[rowIdx];
  const glyphY = by - 20;
  const padX = 28;
  const span = RIGHT_X - LEFT_X - padX * 2;
  const stepX = span / Math.max(1, chars.length - 1);

  chars.forEach((ch, idx) => {
    if (ch === ' ') return;
    // LTR marches left->right; RTL marches right->left
    const gx = line.dir === 1 ? LEFT_X + padX + idx * stepX : RIGHT_X - padX - idx * stepX;

    // Position on the active path (only rows 0 and 1 are traced in active travel)
    let threshold = 2; // rows 2 & 3 stay carved pale preview
    if (rowIdx === 0) {
      threshold = (gx - LEFT_X) / TOTAL_ACTIVE_LEN;
    } else if (rowIdx === 1) {
      threshold = (L1_LEN + TURN1_LEN + (RIGHT_X - gx)) / TOTAL_ACTIVE_LEN;
    }

    const g = el(
      'g',
      {
        transform: `translate(${gx.toFixed(1)}, ${glyphY.toFixed(1)})`,
      },
      glyphLayer
    );

    const textNode = el(
      'text',
      {
        x: 0,
        y: 0,
        'text-anchor': 'middle',
        'font-family': 'var(--wide)',
        'font-size': 46,
        'font-weight': 700,
        fill: '#1e1914',
        transform: line.dir === -1 ? 'scale(-1, 1)' : '',
      },
      g
    );
    textNode.textContent = ch;

    // Small underline tick lifted slightly above the red furrow so both read crisply
    const flipTick = null;

    glyphRecords.push({
      rowIdx,
      dir: line.dir,
      gx,
      threshold,
      textNode,
      flipTick,
    });
  });
});

// 4. Mid-turn architectural medallion glowing on the right 180° hairpin arc
const turnCenterX = RIGHT_X + TURN_R;
const turnCenterY = (BASE_YS[0] + BASE_YS[1]) / 2;

const turnBadge = el('g', { opacity: 0 }, turnBadgeLayer);
el(
  'circle',
  {
    cx: turnCenterX,
    cy: turnCenterY,
    r: 22,
    fill: 'rgba(191, 63, 36, 0.14)',
    stroke: '#bf3f24',
    'stroke-width': 1.5,
    'stroke-dasharray': '3 3',
  },
  turnBadge
);
// Callout tag right of the hairpin bend (kept clear of ← 02 tag below)
el(
  'line',
  {
    x1: turnCenterX + 24,
    y1: turnCenterY - 12,
    x2: turnCenterX + 44,
    y2: turnCenterY - 12,
    stroke: '#bf3f24',
    'stroke-width': 1.2,
  },
  turnBadge
);
const turnTagTop = el(
  'text',
  {
    x: turnCenterX + 50,
    y: turnCenterY - 16,
    'font-family': 'var(--sans)',
    'font-size': 10,
    'font-weight': 700,
    'letter-spacing': '0.1em',
    fill: '#bf3f24',
  },
  turnBadge
);
turnTagTop.textContent = '180°';
const turnTagBot = el(
  'text',
  {
    x: turnCenterX + 50,
    y: turnCenterY - 3,
    'font-family': 'var(--sans)',
    'font-size': 9.5,
    'font-weight': 600,
    'letter-spacing': '0.09em',
    fill: '#4a3d30',
  },
  turnBadge
);
turnTagBot.textContent = 'TURN';

// 5. Serpentine ox-plow reading cursor (chevron stylus arrowhead + halo ring)
const cursorGroup = el('g', {}, cursorLayer);
el(
  'circle',
  {
    cx: 0,
    cy: 0,
    r: 12,
    fill: 'rgba(191, 63, 36, 0.16)',
    stroke: '#bf3f24',
    'stroke-width': 1.4,
  },
  cursorGroup
);
el(
  'path',
  {
    d: 'M -7 -5.5 L 8.5 0 L -7 5.5 L -3.5 0 Z',
    fill: '#bf3f24',
    stroke: '#fff9f2',
    'stroke-width': 1.4,
    'stroke-linejoin': 'round',
  },
  cursorGroup
);

// Piecewise smooth position + tangent angle along ACTIVE_D
function sampleActivePath(sNorm) {
  const d = Math.max(0, Math.min(1, sNorm)) * TOTAL_ACTIVE_LEN;
  if (d <= L1_LEN) {
    return { x: LEFT_X + d, y: BASE_YS[0], deg: 0, seg: 0 };
  }
  if (d <= L1_LEN + TURN1_LEN) {
    const u = (d - L1_LEN) / TURN1_LEN; // 0..1
    const theta = -Math.PI / 2 + u * Math.PI; // -90° top -> 0° right apex -> +90° bottom
    return {
      x: RIGHT_X + Math.cos(theta) * TURN_R,
      y: turnCenterY + Math.sin(theta) * TURN_R,
      deg: u * 180,
      seg: 1,
    };
  }
  const u = Math.min(1, (d - L1_LEN - TURN1_LEN) / L2_LEN);
  return { x: RIGHT_X - u * L2_LEN, y: BASE_YS[1], deg: 180, seg: 2 };
}

// Smoothly map scroll p (0..1) so:
//   p = 0.0 -> START_FRAC (inside Line 01 normal LTR)
//   p = 0.5 -> TURN_FRAC  (dead-center mid-reversal on the 180° hairpin arc)
//   p = 1.0 -> END_FRAC   (completed mirrored Line 02 RTL)
function mapScrollToArc(p) {
  const turnMid = (L1_LEN + TURN1_LEN * 0.5) / TOTAL_ACTIVE_LEN;
  if (p <= 0.5) {
    const u = p / 0.5;
    return START_FRAC + (turnMid - START_FRAC) * u;
  }
  const u = (p - 0.5) / 0.5;
  return turnMid + (END_FRAC - turnMid) * u;
}

function render(p) {
  const clamped = Math.max(0, Math.min(1, p));
  const arcS = mapScrollToArc(clamped);
  const pt = sampleActivePath(arcS);

  // Update active terracotta furrow stroke
  activeTrail.setAttribute('stroke-dashoffset', String(TOTAL_ACTIVE_LEN * (1 - arcS)));

  // Move & rotate serpentine stylus cursor
  cursorGroup.setAttribute(
    'transform',
    `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) rotate(${pt.deg.toFixed(1)})`
  );

  // Highlight active row band
  const band0Op = pt.seg === 0 ? 1 : Math.max(0.22, 1 - clamped * 1.4);
  const band1Op = pt.seg === 2 ? 1 : pt.seg === 1 ? Math.max(0, (pt.deg - 95) / 85) * 0.6 : 0;
  bandRects[0].setAttribute('opacity', band0Op.toFixed(2));
  bandRects[1].setAttribute('opacity', band1Op.toFixed(2));

  // Turn medallion pops brightly while cursor is in or near the right hairpin turn
  const turnProx = pt.seg === 1 ? 1 : Math.max(0, 1 - Math.abs(arcS - (L1_LEN + TURN1_LEN * 0.5) / TOTAL_ACTIVE_LEN) / 0.085);
  turnBadge.setAttribute('opacity', turnProx.toFixed(2));

  // Mirror badge & decoded subtitle reveal with Line 02
  const line2Progress = pt.seg === 2 ? Math.min(1, (arcS - (L1_LEN + TURN1_LEN) / TOTAL_ACTIVE_LEN) / (L2_LEN / TOTAL_ACTIVE_LEN)) : 0;
  mirrorCallout.setAttribute('opacity', (line2Progress > 0.15 ? Math.min(1, (line2Progress - 0.15) * 2) : 0).toFixed(2));
  decodedLine2.setAttribute('opacity', (line2Progress > 0.45 ? Math.min(1, (line2Progress - 0.45) * 2.2) : 0).toFixed(2));

  // Update line margin tag colors
  rowTagNodes[0].setAttribute('fill', pt.seg === 0 ? '#bf3f24' : 'rgba(30, 25, 20, 0.48)');
  rowTagNodes[1].setAttribute('fill', pt.seg === 2 ? '#bf3f24' : 'rgba(30, 25, 20, 0.42)');

  // Reveal glyph darkness & mirrored underline ticks smoothly behind the cursor
  for (const g of glyphRecords) {
    if (g.rowIdx >= 2) {
      // Lower continuation lines stay delicately carved so the stele feels complete
      g.textNode.setAttribute('opacity', '0.26');
      continue;
    }
    const dist = arcS - g.threshold;
    let op;
    if (g.rowIdx === 0) {
      // Keep entire Line 01 readable at p=0 (normal LTR), slightly richer once cursor sweeps past
      op = dist >= 0 ? 1 : 0.72;
      g.textNode.setAttribute('fill', dist >= 0 ? '#18140f' : '#3a3026');
    } else {
      // Line 02 dramatic awakening as cursor reverses across the mirrored row
      op = dist >= 0 ? 1 : 0.24;
      g.textNode.setAttribute('fill', dist >= -0.015 ? '#18140f' : '#584b3c');
      if (g.flipTick) {
        g.flipTick.setAttribute('opacity', dist >= 0 ? '0.88' : '0');
      }
    }
    g.textNode.setAttribute('opacity', op.toFixed(2));
  }

  // Update HUD copy & telemetry
  const pct = Math.round(clamped * 100);
  pctLabel.textContent = `${String(pct).padStart(2, '0')}%`;
  progressFill.style.transform = `scaleX(${clamped.toFixed(4)})`;
  axisLabel.textContent = `Heading ${String(Math.round(pt.deg)).padStart(3, '0')}° ${
    pt.seg === 0 ? 'East' : pt.seg === 1 ? 'Turning' : 'West'
  }`;

  if (pt.seg === 0) {
    dirLabel.textContent = 'Line 01 · Normal LTR →';
    captionEyebrow.textContent = 'First Furrow · Left to Right';
    captionCopy.textContent =
      'Line 01 runs left-to-right in upright epigraphic capitals before bending into the eastern ox-turn.';
  } else if (pt.seg === 1) {
    dirLabel.textContent = `Turn 01 · Reversing ${Math.round(pt.deg)}° ↓`;
    captionEyebrow.textContent = 'Boustrophedon Turn · 180° Reversal';
    captionCopy.textContent =
      'Without lifting the chisel from stone, the reading stylus arcs downward and flips every glyph horizontally.';
  } else {
    dirLabel.textContent = 'Line 02 · Mirrored RTL ←';
    captionEyebrow.textContent = 'Return Furrow · Mirrored Right to Left';
    captionCopy.textContent =
      'Every glyph on Line 02 faces backward across the stone, leading directly back toward the western margin.';
  }
}

const proxy = { p: 0 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  proxy.p = REDUCED_STOP;
  render(proxy.p);
} else {
  render(0);
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
