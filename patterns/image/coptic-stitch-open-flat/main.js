import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const SCRUB = 0.65;
const NUM_SIGS = 6;
const STATIONS = [232, 323, 414, 506, 597, 688];

const spineSvg = document.getElementById('spineSvg');
const stationGuides = document.getElementById('stationGuides');
const bookBlock = document.getElementById('bookBlock');
const stitchLayer = document.getElementById('stitchLayer');
const needleGroup = document.getElementById('needleGroup');
const benchShadow = document.getElementById('benchShadow');

const spreadScene = document.getElementById('spreadScene');
const wingLeft = document.getElementById('wingLeft');
const wingRight = document.getElementById('wingRight');
const gutterSeam = document.getElementById('gutterSeam');

const chip0 = document.getElementById('chip0');
const chip1 = document.getElementById('chip1');
const chip2 = document.getElementById('chip2');
const stageLabel = document.getElementById('stageLabel');
const railFill = document.getElementById('railFill');

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(t) {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

// Build vertical punch station registration guides
STATIONS.forEach((sx, idx) => {
  el(
    'line',
    {
      x1: sx,
      y1: 56,
      x2: sx,
      y2: 416,
      stroke: idx === 0 || idx === STATIONS.length - 1 ? '#df4d54' : '#a69c8b',
      'stroke-width': 1,
      'stroke-dasharray': '4 6',
    },
    stationGuides
  );
  el(
    'text',
    {
      x: sx,
      y: 26,
      'text-anchor': 'middle',
      fill: '#b5aa98',
      'font-size': 10,
      'font-family': 'Inter Var, sans-serif',
      'letter-spacing': '0.14em',
    },
    stationGuides
  ).textContent = `S0${idx + 1}`;
});

// Build stacked book elements: bottom board, 6 folded cotton signatures, top board
const layerNodes = [];
const totalLayers = NUM_SIGS + 2; // 0 = top board, 1..6 = sigs, 7 = bottom board
const X_LEFT = 160;
const WIDTH = 600;
const SPINE_H = 30;
const BOARD_H = 22;
const FINAL_TOP = 114;

for (let i = totalLayers - 1; i >= 0; i--) {
  const isTopBoard = i === 0;
  const isBottomBoard = i === totalLayers - 1;
  const g = el('g', {}, bookBlock);

  if (isTopBoard || isBottomBoard) {
    // Millboard cover with subtle top perspective bevel
    el(
      'path',
      {
        d: `M ${X_LEFT - 12} 0 L ${X_LEFT + WIDTH + 12} 0 L ${X_LEFT + WIDTH - 4} -26 L ${X_LEFT + 4} -26 Z`,
        fill: isTopBoard ? '#4a4138' : '#332d27',
        opacity: 0.92,
      },
      g
    );
    el(
      'rect',
      {
        x: X_LEFT - 12,
        y: 0,
        width: WIDTH + 24,
        height: BOARD_H,
        rx: 2.5,
        fill: 'url(#boardGrad)',
        stroke: 'rgba(255,244,222,0.16)',
        'stroke-width': 1,
      },
      g
    );
    // Brass eyelets at each station
    STATIONS.forEach((sx) => {
      el('ellipse', { cx: sx, cy: BOARD_H * 0.5, rx: 4.2, ry: 2.4, fill: '#191410' }, g);
      el(
        'ellipse',
        { cx: sx, cy: BOARD_H * 0.5, rx: 5.5, ry: 3.1, fill: 'none', stroke: '#9f7f44', 'stroke-width': 0.9 },
        g
      );
    });
  } else {
    // Folded cotton signature showing layered spine crest + subtle top page plane
    const shade = i % 2 === 0 ? 0.96 : 1.0;
    el(
      'path',
      {
        d: `M ${X_LEFT + 4} 0 L ${X_LEFT + WIDTH - 4} 0 L ${X_LEFT + WIDTH - 20} -22 L ${X_LEFT + 20} -22 Z`,
        fill: '#d8cbb4',
        opacity: 0.72,
      },
      g
    );
    el(
      'rect',
      {
        x: X_LEFT,
        y: 0,
        width: WIDTH,
        height: SPINE_H,
        rx: 12,
        fill: 'url(#sigFold)',
        stroke: '#9b8d75',
        'stroke-width': 0.9,
        opacity: shade,
      },
      g
    );
    // Inner paper crease lines across spine face
    el(
      'line',
      { x1: X_LEFT + 14, y1: SPINE_H * 0.3, x2: X_LEFT + WIDTH - 14, y2: SPINE_H * 0.3, stroke: 'rgba(130,115,92,0.32)', 'stroke-width': 0.8 },
      g
    );
    el(
      'line',
      { x1: X_LEFT + 14, y1: SPINE_H * 0.72, x2: X_LEFT + WIDTH - 14, y2: SPINE_H * 0.72, stroke: 'rgba(130,115,92,0.28)', 'stroke-width': 0.8 },
      g
    );
    // Signature label etched subtly on left margin
    el(
      'text',
      {
        x: X_LEFT + 22,
        y: SPINE_H * 0.62,
        fill: '#756854',
        'font-size': 9.5,
        'font-family': 'Lora Var, Georgia, serif',
      },
      g
    ).textContent = `0${i}`;

    // Punch holes for waxed linen sewing stations
    STATIONS.forEach((sx) => {
      el('ellipse', { cx: sx, cy: SPINE_H * 0.5, rx: 3.4, ry: 2.2, fill: '#221c17' }, g);
    });
  }

  // Final tight spine Y position
  let finalY = FINAL_TOP;
  if (i === 0) finalY = FINAL_TOP;
  else if (i <= NUM_SIGS) finalY = FINAL_TOP + BOARD_H + 4 + (i - 1) * (SPINE_H + 2);
  else finalY = FINAL_TOP + BOARD_H + 4 + NUM_SIGS * (SPINE_H + 2) + 2;

  // Stacked exploded initial Y position (clear breathing gaps + subtle horizontal cascade)
  const spreadStep = 10.5;
  const centerIdx = (totalLayers - 1) / 2;
  const startY = finalY + (i - centerIdx) * spreadStep + 14;
  const startX = (i - centerIdx) * -10;

  layerNodes[i] = { g, finalY, startY, startX };
}

// Precompute Coptic chain-stitch link segments across every station & layer seam
const stitchSegments = [];

// Order: bottom-up through stations like real Coptic kettle/chain sewing so partial state looks authentic
STATIONS.forEach((sx, sIdx) => {
  for (let row = NUM_SIGS; row >= 0; row--) {
    const yA = layerNodes[row].finalY + (row === 0 ? BOARD_H * 0.5 : SPINE_H * 0.5);
    const yB =
      layerNodes[row + 1].finalY + (row + 1 === totalLayers - 1 ? BOARD_H * 0.5 : SPINE_H * 0.5);
    const midY = (yA + yB) * 0.5;
    const isKettle = sIdx === 0 || sIdx === STATIONS.length - 1;
    const bow = isKettle ? 12 : 16;

    // Interlocking braided figure-8 chain loop
    const dBack = `M ${sx} ${yB} C ${sx - bow} ${yB - 4}, ${sx - bow} ${yA + 4}, ${sx} ${yA}`;
    const dFront = `M ${sx} ${yB} C ${sx + bow} ${yB - 4}, ${sx + bow} ${yA + 4}, ${sx} ${yA}`;
    const dCore = `M ${sx} ${yB} L ${sx} ${yA}`;

    const linkG = el('g', {}, stitchLayer);
    // Dark shadow base
    el('path', { d: dBack, fill: 'none', stroke: '#3c070b', 'stroke-width': 7.5, 'stroke-linecap': 'round', opacity: 0.45 }, linkG);
    el('path', { d: dFront, fill: 'none', stroke: '#3c070b', 'stroke-width': 7.5, 'stroke-linecap': 'round', opacity: 0.45 }, linkG);

    const pBack = el('path', { d: dBack, fill: 'none', stroke: 'url(#threadGrad)', 'stroke-width': 5.2, 'stroke-linecap': 'round' }, linkG);
    const pCore = el('path', { d: dCore, fill: 'none', stroke: '#9f1b24', 'stroke-width': 4.4, 'stroke-linecap': 'round' }, linkG);
    const pFront = el('path', { d: dFront, fill: 'none', stroke: 'url(#threadGrad)', 'stroke-width': 5.2, 'stroke-linecap': 'round' }, linkG);
    const pHi = el(
      'path',
      {
        d: `M ${sx + 1} ${yB - 2} C ${sx + bow * 0.85} ${midY + 6}, ${sx + bow * 0.85} ${midY - 6}, ${sx + 1} ${yA + 2}`,
        fill: 'none',
        stroke: '#f08287',
        'stroke-width': 1.2,
        'stroke-linecap': 'round',
        opacity: 0.72,
      },
      linkG
    );

    const lBack = pBack.getTotalLength();
    const lCore = pCore.getTotalLength();
    const lFront = pFront.getTotalLength();
    const lHi = pHi.getTotalLength();

    [
      [pBack, lBack],
      [pCore, lCore],
      [pFront, lFront],
      [pHi, lHi],
    ].forEach(([node, len]) => {
      node.style.strokeDasharray = `${len}`;
      node.style.strokeDashoffset = `${len}`;
    });

    stitchSegments.push({
      sIdx,
      row,
      sx,
      yA,
      yB,
      g: linkG,
      paths: [
        [pBack, lBack],
        [pCore, lCore],
        [pFront, lFront],
        [pHi, lHi],
      ],
    });
  }
});

// Active horizontal running threads linking adjacent stations along the exposed top & bottom edges
const topRunLine = el(
  'path',
  {
    d: `M ${STATIONS[0]} ${FINAL_TOP + BOARD_H * 0.5} L ${STATIONS[STATIONS.length - 1]} ${FINAL_TOP + BOARD_H * 0.5}`,
    fill: 'none',
    stroke: 'url(#threadGrad)',
    'stroke-width': 4.2,
    'stroke-linecap': 'round',
    opacity: 0.88,
  },
  stitchLayer
);
const topRunLen = topRunLine.getTotalLength();
topRunLine.style.strokeDasharray = `${topRunLen}`;
topRunLine.style.strokeDashoffset = `${topRunLen}`;

// Active working thread + curved brass binder's needle
const trailingThreadShadow = el(
  'path',
  { fill: 'none', stroke: '#090807', 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 0.35 },
  needleGroup
);
const trailingThread = el(
  'path',
  { fill: 'none', stroke: '#cf343e', 'stroke-width': 3.6, 'stroke-linecap': 'round' },
  needleGroup
);
const needleBody = el('g', {}, needleGroup);
el(
  'path',
  {
    d: 'M -52 14 C -24 -10, 14 -14, 48 6',
    fill: 'none',
    stroke: 'url(#brassGrad)',
    'stroke-width': 4.4,
    'stroke-linecap': 'round',
  },
  needleBody
);
el(
  'path',
  {
    d: 'M 40 2 L 54 10 L 42 10 Z',
    fill: '#fff0c4',
  },
  needleBody
);
// Needle eye
el('ellipse', { cx: -40, cy: 5, rx: 4.5, ry: 1.9, transform: 'rotate(-36 -40 5)', fill: '#1b1917' }, needleBody);

function updateChips(idx) {
  chip0.classList.toggle('active', idx === 0);
  chip1.classList.toggle('active', idx === 1);
  chip2.classList.toggle('active', idx === 2);
}

let currentProgress = 0;

function render(p) {
  currentProgress = clamp01(p);
  railFill.style.width = `${currentProgress * 100}%`;

  // Act timings:
  // 0.00 - 0.16: Signatures compress cleanly from exploded stack into tight exposed spine block
  // 0.12 - 0.58: Crimson waxed linen Coptic chain stitch braids across all 6 stations with curved needle
  // 0.60 - 1.00: Exposed spine transitions smoothly into the dead-flat open plate spread facing viewer
  const stackT = smooth(currentProgress / 0.16);
  const sewT = clamp01((currentProgress - 0.10) / 0.48);
  const openT = smooth((currentProgress - 0.58) / 0.36);

  // Move stacked signatures & millboard covers
  layerNodes.forEach(({ g, startY, finalY, startX }) => {
    const y = lerp(startY, finalY, stackT);
    const x = lerp(startX, 0, stackT);
    g.setAttribute('transform', `translate(${x.toFixed(2)}, ${y.toFixed(2)})`);
  });

  stationGuides.setAttribute('opacity', String(lerp(0.62, 0.12, stackT)));
  benchShadow.setAttribute('opacity', String(lerp(0.45, 0.62, stackT)));

  // Drive Coptic chain-stitch braid progress
  const totalSegs = stitchSegments.length;
  const activeFloat = sewT * totalSegs;
  let lastTipX = STATIONS[0] - 46;
  let lastTipY = layerNodes[totalLayers - 1].finalY + 12;

  stitchSegments.forEach((seg, idx) => {
    const localT = smooth(activeFloat - idx);
    seg.paths.forEach(([node, len]) => {
      node.style.strokeDashoffset = `${(len * (1 - localT)).toFixed(2)}`;
    });
    seg.g.setAttribute('opacity', localT > 0.01 ? '1' : '0');
    if (localT > 0.02 && localT < 1) {
      lastTipX = seg.sx;
      lastTipY = lerp(seg.yB, seg.yA, localT);
    } else if (localT >= 1 && idx === Math.floor(activeFloat) - 1) {
      lastTipX = seg.sx;
      lastTipY = seg.yA;
    }
  });

  topRunLine.style.strokeDashoffset = `${(topRunLen * (1 - smooth((sewT - 0.12) / 0.88))).toFixed(2)}`;

  // Position brass needle & trailing deep-red waxed linen thread
  const needleVisible = clamp01(1 - (currentProgress - 0.55) / 0.1);
  let nx;
  let ny;
  let nRot;
  let threadD;

  if (currentProgress < 0.10) {
    // Poised resting thread coil & needle beside stack before sewing starts
    const intro = smooth(currentProgress / 0.10);
    nx = lerp(128, STATIONS[0] - 40, intro);
    ny = lerp(396, layerNodes[totalLayers - 1].finalY + 10, intro);
    nRot = lerp(-14, -28, intro);
    threadD = `M ${nx - 42} ${ny + 18} C ${nx - 110} ${ny + 46}, 96 426, 204 426 C 236 426, ${STATIONS[0]} 416, ${STATIONS[0]} ${lerp(404, layerNodes[totalLayers - 1].finalY + 10, intro)}`;
  } else if (sewT < 0.99) {
    // Actively pulling taut loop out from the current exposed station
    const pullWave = Math.sin(sewT * Math.PI * 12) * 14;
    nx = lastTipX + 86 + pullWave * 0.4;
    ny = lastTipY - 12 + pullWave;
    nRot = -24 + pullWave * 0.6;
    threadD = `M ${lastTipX} ${lastTipY} C ${lastTipX + 26} ${lastTipY - 38}, ${nx - 58} ${ny + 44}, ${nx - 42} ${ny + 12}`;
  } else {
    // Needle exiting cleanly off-right once chain stitch is tied off
    const exitT = smooth((currentProgress - 0.55) / 0.08);
    nx = lerp(STATIONS[STATIONS.length - 1] + 92, 990, exitT);
    ny = FINAL_TOP - 10;
    nRot = -8;
    threadD = `M ${STATIONS[STATIONS.length - 1]} ${FINAL_TOP + BOARD_H * 0.5} Q ${STATIONS[STATIONS.length - 1] + 40} ${FINAL_TOP - 28}, ${nx - 42} ${ny + 10}`;
  }

  needleBody.setAttribute('transform', `translate(${nx.toFixed(2)}, ${ny.toFixed(2)}) rotate(${nRot.toFixed(1)})`);
  trailingThread.setAttribute('d', threadD);
  trailingThreadShadow.setAttribute('d', threadD);
  needleGroup.setAttribute('opacity', needleVisible.toFixed(3));

  // Cross-transition from exposed spine elevation to dead-flat open spread
  const spineOpacity = 1 - smooth((openT - 0.08) / 0.42);
  const spineScale = lerp(1, 0.86, openT);
  const spineShiftY = lerp(0, -40, openT);
  spineSvg.style.opacity = spineOpacity.toFixed(3);
  spineSvg.style.transform = `translateY(${spineShiftY.toFixed(1)}px) scale(${spineScale.toFixed(3)})`;

  const spreadOpacity = smooth((openT - 0.16) / 0.36);
  const foldAngle = lerp(74, 0, smooth((openT - 0.1) / 0.9));
  const spreadScale = lerp(0.84, 1, openT);

  spreadScene.style.opacity = spreadOpacity.toFixed(3);
  spreadScene.style.transform = `scale(${spreadScale.toFixed(3)})`;
  wingLeft.style.transform = `rotateY(${foldAngle.toFixed(2)}deg)`;
  wingRight.style.transform = `rotateY(${(-foldAngle).toFixed(2)}deg)`;
  gutterSeam.style.opacity = smooth((openT - 0.45) / 0.45).toFixed(3);

  // Stage label & chip indicators
  if (currentProgress < 0.22) {
    stageLabel.textContent = 'I · SIGNATURES STACKED';
    updateChips(0);
  } else if (currentProgress < 0.66) {
    stageLabel.textContent = 'II · CHAIN STITCH FORMING';
    updateChips(1);
  } else {
    stageLabel.textContent = 'III · OPEN FLAT SPREAD';
    updateChips(2);
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(1);
} else {
  const proxy = { p: 0 };
  render(0);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      invalidateOnRefresh: true,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => render(currentProgress));
