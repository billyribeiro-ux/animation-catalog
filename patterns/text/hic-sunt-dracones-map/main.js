import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const NS = 'http://www.w3.org/2000/svg';
const SCRUB = 0.65;
const COAST_END = 0.52;
const SERPENT_START = 0.34;
const SERPENT_END = 0.78;
const CARTOUCHE_START = 0.64;
const CARTOUCHE_END = 1.0;

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function span(p, start, end) {
  return clamp01((p - start) / (end - start));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function drawVellumGrain() {
  const canvas = document.getElementById('grain-canvas');
  const w = 480;
  const h = 270;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const data = img.data;
  let seed = 1584;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < data.length; i += 4) {
    const n = (rand() - 0.5) * 44;
    const base = 185 + n;
    data[i] = Math.min(255, Math.max(0, base + 8));
    data[i + 1] = Math.min(255, Math.max(0, base));
    data[i + 2] = Math.min(255, Math.max(0, base - 16));
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // Sparse aged foxing speckles
  ctx.fillStyle = 'rgba(98, 66, 36, 0.22)';
  for (let i = 0; i < 64; i++) {
    ctx.beginPath();
    ctx.arc(rand() * w, rand() * h, 0.6 + rand() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function buildNeatline() {
  const g = document.getElementById('neatline-layer');
  // Outer thick border & inner hairline
  el('rect', { x: 24, y: 24, width: 1232, height: 672, fill: 'none', stroke: '#2d2118', 'stroke-width': 2.2 }, g);
  el('rect', { x: 34, y: 34, width: 1212, height: 652, fill: 'none', stroke: '#2d2118', 'stroke-width': 1.1 }, g);
  el('rect', { x: 29, y: 29, width: 1222, height: 662, fill: 'none', stroke: '#5a432e', 'stroke-width': 0.55 }, g);

  // Degree bars along top & bottom
  const cols = 12;
  const xStep = 1212 / cols;
  for (let i = 0; i < cols; i++) {
    const x = 34 + i * xStep;
    const fill = i % 2 === 0 ? '#2d2118' : '#efe3c9';
    el('rect', { x, y: 24, width: xStep, height: 10, fill, stroke: '#2d2118', 'stroke-width': 0.6 }, g);
    el('rect', { x, y: 686, width: xStep, height: 10, fill, stroke: '#2d2118', 'stroke-width': 0.6 }, g);
    if (i > 0 && i % 2 === 0) {
      const deg = `${20 - i}°W`;
      const tx = el('text', { class: 'degree-label', x, y: 18 }, g);
      tx.textContent = deg;
      const bx = el('text', { class: 'degree-label', x, y: 709 }, g);
      bx.textContent = deg;
    }
  }

  // Degree bars along left & right
  const rows = 8;
  const yStep = 652 / rows;
  for (let i = 0; i < rows; i++) {
    const y = 34 + i * yStep;
    const fill = i % 2 === 0 ? '#2d2118' : '#efe3c9';
    el('rect', { x: 24, y, width: 10, height: yStep, fill, stroke: '#2d2118', 'stroke-width': 0.6 }, g);
    el('rect', { x: 1246, y, width: 10, height: yStep, fill, stroke: '#2d2118', 'stroke-width': 0.6 }, g);
    if (i > 0 && i % 2 === 0) {
      const lat = `${50 - i * 2}°N`;
      const lx = el('text', { class: 'degree-label', x: 14, y: y + 3, transform: `rotate(-90 14 ${y + 3})` }, g);
      lx.textContent = lat;
      const rx = el('text', { class: 'degree-label', x: 1266, y: y + 3, transform: `rotate(90 1266 ${y + 3})` }, g);
      rx.textContent = lat;
    }
  }

  // Corner brass studs
  [[29, 29], [1251, 29], [29, 691], [1251, 691]].forEach(([cx, cy]) => {
    el('rect', { x: cx - 5, y: cy - 5, width: 10, height: 10, fill: '#9f793e', stroke: '#2d2118', 'stroke-width': 0.8 }, g);
    el('circle', { cx, cy, r: 2, fill: '#efe3c9' }, g);
  });
}

function buildRhumbLines() {
  const g = document.getElementById('rhumb-layer');
  const cx = 1108;
  const cy = 168;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    el('line', {
      x1: cx,
      y1: cy,
      x2: cx + Math.cos(a) * 1400,
      y2: cy + Math.sin(a) * 1400,
      'stroke-width': i % 4 === 0 ? 0.85 : 0.45,
      'stroke-dasharray': i % 2 === 0 ? 'none' : '4 8',
    }, g);
  }
  // Faint parallel latitude arcs
  [180, 340, 500].forEach((y) => {
    el('line', { x1: 34, y1: y, x2: 1246, y2: y, 'stroke-width': 0.65 }, g);
  });
}

function prepStroke(node) {
  const len = node.getTotalLength();
  node.style.strokeDasharray = `${len}`;
  node.style.strokeDashoffset = `${len}`;
  return { node, len };
}

function buildCoastHatching() {
  const waterG = document.getElementById('hatch-waterlines');
  const cliffG = document.getElementById('hatch-cliffs');
  const wavesG = document.getElementById('ocean-waves');
  const baseCoast = document.getElementById('coast-outline');
  const baseLen = baseCoast.getTotalLength();

  // Compute outward coastline parallel ripple contours
  const waterPaths = [];
  const offsets = [9, 19, 31, 46, 64];
  const samples = 96;
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const d = (i / samples) * baseLen;
    const p = baseCoast.getPointAtLength(d);
    const p2 = baseCoast.getPointAtLength(Math.min(baseLen, d + 2));
    const dx = p2.x - p.x;
    const dy = p2.y - p.y;
    const mag = Math.hypot(dx, dy) || 1;
    // Outward normal pointing rightward into the ocean
    const nx = dy / mag;
    const ny = -dx / mag;
    pts.push({ x: p.x, y: p.y, nx, ny });
  }

  offsets.forEach((off, idx) => {
    let dStr = '';
    for (let i = 0; i < pts.length; i++) {
      const wobble = Math.sin(i * 0.45 + idx * 1.1) * (idx * 0.8);
      const px = pts[i].x + pts[i].nx * (off + wobble);
      const py = pts[i].y + pts[i].ny * (off + wobble);
      dStr += `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)} `;
    }
    const path = el('path', {
      d: dStr,
      'stroke-width': (1.18 - idx * 0.17).toFixed(2),
      'stroke-opacity': (0.76 - idx * 0.12).toFixed(2),
    }, waterG);
    waterPaths.push(prepStroke(path));
  });

  // Concentric ripples around both offshore islands
  [document.getElementById('island-1-outline'), document.getElementById('island-2-outline')].forEach((isl, ii) => {
    const cx = ii === 0 ? 546 : 487;
    const cy = ii === 0 ? 136 : 443;
    [1.14, 1.32, 1.54].forEach((sc, oi) => {
      const copy = el('path', {
        d: isl.getAttribute('d'),
        transform: `translate(${cx} ${cy}) scale(${sc}) translate(${-cx} ${-cy})`,
        'stroke-width': (0.95 - oi * 0.2).toFixed(2),
        'stroke-opacity': (0.62 - oi * 0.15).toFixed(2),
      }, waterG);
      waterPaths.push(prepStroke(copy));
    });
  });

  // Short angled copperplate cliff hachures marching down the inland edge of the coast
  const cliffTicks = [];
  for (let i = 2; i < pts.length - 1; i++) {
    const p = pts[i];
    const len = 7 + (i % 3) * 4.5;
    const x2 = p.x - p.nx * len - 2;
    const y2 = p.y - p.ny * len + 1.5;
    const line = el('line', {
      x1: p.x.toFixed(1),
      y1: p.y.toFixed(1),
      x2: x2.toFixed(1),
      y2: y2.toFixed(1),
      'stroke-width': i % 2 === 0 ? 1.05 : 0.72,
      'stroke-opacity': 0.68,
    }, cliffG);
    cliffTicks.push(prepStroke(line));
  }

  // Scattered engraved wave dashes across open sea (clear of serpent & cartouche)
  const waveGroups = [];
  const waveSpots = [
    [605, 84], [740, 96], [855, 80], [952, 118], [670, 145],
    [1010, 310], [1136, 336], [1174, 384], [1072, 412], [566, 396],
    [522, 540], [456, 594], [520, 628], [414, 650], [1192, 558],
    [624, 412], [750, 422], [935, 420],
  ];
  waveSpots.forEach(([x, y], i) => {
    const w = 22 + (i % 3) * 8;
    const p = el('path', {
      d: `M ${x} ${y} Q ${x + w * 0.25} ${y - 4} ${x + w * 0.5} ${y} T ${x + w} ${y}`,
      'stroke-width': 0.85,
      'stroke-opacity': 0.48,
    }, wavesG);
    waveGroups.push(prepStroke(p));
  });

  return { waterPaths, cliffTicks, waveGroups, coastPts: pts };
}

function buildMountains() {
  const g = document.getElementById('mountain-layer');
  // Positioned cleanly below y: 280 so upper-left folio header & progress rail stay clear
  const peaks = [
    [98, 336, 48, 34], [142, 346, 54, 42], [188, 334, 42, 30],
    [232, 352, 52, 38], [282, 338, 40, 28],
    [108, 422, 52, 38], [156, 434, 58, 44], [206, 418, 46, 32],
    [258, 430, 44, 31],
    [122, 532, 52, 38], [174, 544, 58, 44], [228, 530, 44, 31],
  ];
  const items = [];
  peaks.forEach(([cx, cy, w, h]) => {
    const grp = el('g', {}, g);
    // Warm left sunlit slope + deep copperplate right shadow slope
    el('path', {
      d: `M ${cx - w * 0.52} ${cy} Q ${cx - w * 0.16} ${cy - h * 0.48} ${cx} ${cy - h} Q ${cx + w * 0.14} ${cy - h * 0.45} ${cx + w * 0.52} ${cy} Q ${cx} ${cy + 5} ${cx - w * 0.52} ${cy} Z`,
      fill: '#e6d6b4',
      stroke: 'none',
    }, grp);
    // Right shaded wedge
    el('path', {
      d: `M ${cx} ${cy - h} Q ${cx + w * 0.04} ${cy - h * 0.42} ${cx + w * 0.06} ${cy + 2} Q ${cx + w * 0.3} ${cy + 2} ${cx + w * 0.52} ${cy} Q ${cx + w * 0.14} ${cy - h * 0.45} ${cx} ${cy - h} Z`,
      fill: '#cbb589',
      stroke: 'none',
    }, grp);
    // Crisp woodcut silhouette outline + center ridge
    el('path', {
      d: `M ${cx - w * 0.52} ${cy} Q ${cx - w * 0.16} ${cy - h * 0.48} ${cx} ${cy - h} Q ${cx + w * 0.14} ${cy - h * 0.45} ${cx + w * 0.52} ${cy}`,
      fill: 'none',
      'stroke-width': 1.25,
    }, grp);
    el('path', {
      d: `M ${cx} ${cy - h} Q ${cx + w * 0.04} ${cy - h * 0.42} ${cx + w * 0.06} ${cy + 1}`,
      fill: 'none',
      'stroke-width': 0.9,
      'stroke-opacity': 0.72,
    }, grp);
    // Angled copperplate cross-hatching along shadow slope
    for (let k = 1; k <= 5; k++) {
      const f = k / 6;
      const sx = cx + w * 0.04 + f * (w * 0.32);
      const syTop = cy - h * (1 - f * 0.74);
      const syBot = cy - h * (0.04 + f * 0.08);
      el('line', {
        x1: sx.toFixed(1),
        y1: syTop.toFixed(1),
        x2: (sx + 6).toFixed(1),
        y2: (syBot + 2).toFixed(1),
        'stroke-width': 0.75,
        'stroke-opacity': 0.72,
      }, grp);
    }
    items.push(grp);
  });
  return items;
}

function buildCompassRose() {
  const g = document.getElementById('compass-group');
  const ring = el('circle', { r: 66, fill: '#efe4ca', 'fill-opacity': 0.62, stroke: '#2d2118', 'stroke-width': 1.3 }, g);
  el('circle', { r: 58, fill: 'none', stroke: '#4b3825', 'stroke-width': 0.7 }, g);
  el('circle', { r: 54, fill: 'none', stroke: '#4b3825', 'stroke-width': 0.7, 'stroke-dasharray': '2 3' }, g);

  const star = el('g', { id: 'compass-star' }, g);
  // 8 intercardinal + secondary points
  for (let i = 0; i < 8; i++) {
    const a = (i * 45 + 22.5) * (Math.PI / 180);
    const tipX = Math.cos(a) * 44;
    const tipY = Math.sin(a) * 44;
    const lX = Math.cos(a - 0.14) * 14;
    const lY = Math.sin(a - 0.14) * 14;
    const rX = Math.cos(a + 0.14) * 14;
    const rY = Math.sin(a + 0.14) * 14;
    el('polygon', { points: `0,0 ${lX},${lY} ${tipX},${tipY}`, fill: '#8f6f3b', stroke: '#2d2118', 'stroke-width': 0.55 }, star);
    el('polygon', { points: `0,0 ${rX},${rY} ${tipX},${tipY}`, fill: '#f3e9d2', stroke: '#2d2118', 'stroke-width': 0.55 }, star);
  }
  // 4 cardinal points (dark/light copperplate bevel)
  for (let i = 0; i < 4; i++) {
    const a = i * 90 * (Math.PI / 180);
    const len = i === 3 ? 64 : 56;
    const tipX = Math.cos(a) * len;
    const tipY = Math.sin(a) * len;
    const lX = Math.cos(a - 0.22) * 15;
    const lY = Math.sin(a - 0.22) * 15;
    const rX = Math.cos(a + 0.22) * 15;
    const rY = Math.sin(a + 0.22) * 15;
    const dark = i === 3 ? '#8e2a1f' : '#2d2118';
    el('polygon', { points: `0,0 ${lX},${lY} ${tipX},${tipY}`, fill: dark, stroke: '#2d2118', 'stroke-width': 0.6 }, star);
    el('polygon', { points: `0,0 ${rX},${rY} ${tipX},${tipY}`, fill: '#f5ebd6', stroke: '#2d2118', 'stroke-width': 0.6 }, star);
  }
  // Center medallion & fleur-de-lis north marker
  el('circle', { r: 8, fill: '#f3e9d2', stroke: '#2d2118', 'stroke-width': 1 }, star);
  el('circle', { r: 3, fill: '#8e2a1f' }, star);
  const dirs = [['N', 0, -76], ['E', 78, 4], ['S', 0, 82], ['W', -80, 4]];
  dirs.forEach(([lbl, x, y]) => {
    const t = el('text', {
      x,
      y,
      'text-anchor': 'middle',
      'font-family': 'var(--serif)',
      'font-size': lbl === 'N' ? 13 : 11,
      'font-weight': 700,
      fill: lbl === 'N' ? '#8e2a1f' : '#2d2118',
    }, star);
    t.textContent = lbl;
  });

  return { group: g, star, ring };
}

function buildSerpent() {
  const g = document.getElementById('serpent-group');
  // Dramatic copperplate sea serpent arching cleanly inside x: 540..990, y: 195..385
  const spineGuide = el('path', {
    id: 'serpent-guide',
    d: 'M 575 304 C 594 252 630 226 654 258 C 674 286 690 326 734 328 C 770 330 784 268 824 266 C 864 264 878 326 920 328 C 950 329 964 298 974 272',
    fill: 'none',
    stroke: 'none',
  }, g);

  const strokes = [];

  // Refined antique copperplate sea serpent head, sweeping neck, crest fins & scales
  const headParts = [
    // Sweeping sinuous upper skull & tapered snout
    { d: 'M 632 342 C 626 308 616 286 604 270 C 594 256 576 254 558 260 C 548 264 544 268 552 271 C 568 273 582 269 594 272', sw: 2.0 },
    // Lower sleek jaw & curling chin beard
    { d: 'M 556 282 C 568 292 588 286 602 280 C 618 286 638 308 656 342', sw: 1.9 },
    { d: 'M 578 288 C 574 298 564 304 554 300', sw: 1.15 },
    // Delicate forked tongue
    { d: 'M 552 275 L 530 272 L 522 265 M 530 272 L 521 278', sw: 1.1, stroke: '#8e2a1f' },
    // Sharp brow ridge & fierce slanted eye
    { d: 'M 588 258 L 606 252', sw: 1.2 },
    { d: 'M 594 262 C 599 258 605 259 606 263 C 601 266 596 265 594 262 Z', sw: 1.15 },
    // Swept-back curved horns & engraved mane spines
    { d: 'M 604 255 C 614 236 626 226 638 222 C 628 238 622 248 618 258', sw: 1.55 },
    { d: 'M 616 262 C 630 248 644 240 656 240 C 642 252 632 262 624 274', sw: 1.4 },
    { d: 'M 626 278 C 640 270 654 266 664 268 C 650 276 638 284 632 292', sw: 1.25 },
  ];

  // Sweeping arched body coils with graceful tapered width
  const bodyParts = [
    // First high central coil
    { d: 'M 698 342 C 710 272 752 232 798 238 C 842 244 858 292 864 342', sw: 2.2 },
    { d: 'M 736 342 C 744 294 768 268 796 272 C 818 275 824 304 826 342', sw: 1.9 },
    // Second lower rear coil emerging cleanly
    { d: 'M 888 340 C 896 294 924 266 950 270 C 970 273 980 294 976 316', sw: 2.0 },
    { d: 'M 914 340 C 920 310 934 294 948 298 C 958 300 958 314 948 322', sw: 1.65 },
    // Sweeping scalloped sea-serpent fluke tail
    { d: 'M 966 276 C 980 248 1004 234 1022 240 C 1004 252 998 266 992 280 C 1004 288 1018 298 1026 316 C 1002 312 982 300 970 286', sw: 1.65 },
  ];

  // Graceful curved dorsal wave-fins (replacing blocky triangles)
  const finParts = [
    { d: 'M 730 264 C 728 242 738 228 750 226 C 746 240 746 248 752 252', sw: 1.2 },
    { d: 'M 754 248 C 756 226 768 214 780 214 C 774 228 772 238 778 240', sw: 1.2 },
    { d: 'M 780 238 C 788 218 802 212 814 216 C 804 226 798 234 804 240', sw: 1.2 },
    { d: 'M 808 242 C 820 226 834 224 844 232 C 832 238 824 244 826 254', sw: 1.15 },
    { d: 'M 912 282 C 912 264 922 254 932 254 C 926 266 926 272 930 274', sw: 1.1 },
    { d: 'M 932 270 C 938 254 950 248 960 252 C 950 260 946 266 948 272', sw: 1.1 },
  ];

  // Engraved copperplate belly cross-hatch scales inside coils
  const scaleParts = [];
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const x1 = 716 + t * 130;
    const yTop = 256 + Math.abs(t - 0.5) * 68;
    scaleParts.push({ d: `M ${x1.toFixed(1)} ${yTop.toFixed(1)} Q ${(x1 - 5).toFixed(1)} ${(yTop + 16).toFixed(1)} ${(x1 + 3).toFixed(1)} ${(yTop + 30).toFixed(1)}`, sw: 0.85 });
  }
  for (let i = 0; i < 6; i++) {
    const x1 = 900 + i * 11;
    const yTop = 286 + Math.abs(i - 2.5) * 9;
    scaleParts.push({ d: `M ${x1} ${yTop} Q ${x1 - 4} ${yTop + 12} ${x1 + 2} ${yTop + 24}`, sw: 0.8 });
  }
  // Swirling engraved foam troughs anchoring coils in the sea
  const foamParts = [
    { d: 'M 604 346 Q 624 334 646 344 T 684 344 T 716 342', sw: 1.45 },
    { d: 'M 616 356 Q 642 349 670 356 T 706 354', sw: 0.95 },
    { d: 'M 690 344 Q 724 332 760 344 T 834 344 T 876 342', sw: 1.45 },
    { d: 'M 704 356 Q 748 349 788 357 T 862 354', sw: 0.95 },
    { d: 'M 874 342 Q 904 331 938 342 T 986 340', sw: 1.35 },
    { d: 'M 888 352 Q 918 346 958 352', sw: 0.9 },
  ];

  // Warm parchment-tinted fills behind head and coils so ocean waves don't clash
  const fillLayer = el('g', { id: 'serpent-fill', opacity: 0 }, g);
  el('path', { d: 'M 556 260 C 576 254 594 256 604 270 C 616 286 626 308 632 342 L 656 342 C 638 308 618 286 602 280 C 588 286 568 292 556 282 L 552 271 Z', fill: '#e6d5af' }, fillLayer);
  el('path', { d: 'M 698 342 C 710 272 752 232 798 238 C 842 244 858 292 864 342 L 826 342 C 824 304 818 275 796 272 C 768 268 744 294 736 342 Z', fill: '#dfcfa8' }, fillLayer);
  el('path', { d: 'M 888 340 C 896 294 924 266 950 270 C 970 273 980 294 976 316 L 948 322 C 958 314 958 300 948 298 C 934 294 920 310 914 340 Z', fill: '#dfcfa8' }, fillLayer);

  [...headParts, ...bodyParts, ...finParts, ...scaleParts, ...foamParts].forEach((part) => {
    const p = el('path', {
      d: part.d,
      stroke: part.stroke || '#261a11',
      'stroke-width': part.sw,
    }, g);
    strokes.push(prepStroke(p));
  });

  // Tiny solid pupil dot
  const pupil = el('circle', { cx: 600, cy: 262, r: 1.8, fill: '#261a11', opacity: 0 }, g);

  return { strokes, fillLayer, pupil, guide: spineGuide };
}

function buildCartoucheRefs() {
  const bg = document.getElementById('cartouche-bg');
  const inner = document.getElementById('cartouche-inner');
  const scrolls = [...document.querySelectorAll('#cartouche-scrolls path')];
  const scrollStrokes = scrolls.map(prepStroke);
  const bgStroke = prepStroke(bg);
  const innerStroke = prepStroke(inner);
  return {
    group: document.getElementById('cartouche-group'),
    guide: document.getElementById('cartouche-guide'),
    bg,
    bgStroke,
    innerStroke,
    scrollStrokes,
    scrollFinials: document.querySelectorAll('#cartouche-scrolls circle'),
    stampMain: document.getElementById('stamp-main'),
    stampTop: document.getElementById('stamp-sub-top'),
    stampBottom: document.getElementById('stamp-sub-bottom'),
    waxSeal: document.getElementById('wax-seal'),
  };
}

function applyDash(item, t) {
  item.node.style.strokeDashoffset = `${(item.len * (1 - clamp01(t))).toFixed(2)}`;
}

// Initialize static layers once
drawVellumGrain();
buildNeatline();
buildRhumbLines();
const coast = buildCoastHatching();
const mountains = buildMountains();
const compass = buildCompassRose();
const serpent = buildSerpent();
const cartouche = buildCartoucheRefs();

const quillGroup = document.getElementById('quill-group');
const nibDrop = document.getElementById('nib-drop');
const phaseLabel = document.getElementById('phase-label');
const pctLabel = document.getElementById('pct-label');
const progressFill = document.getElementById('progress-fill');
const scrollCue = document.getElementById('scroll-cue');

const coastOutline = document.getElementById('coast-outline');
const coastTotal = coastOutline.getTotalLength();
const serpentGuide = serpent.guide;
const serpentTotal = serpentGuide.getTotalLength();

function render(p) {
  const progress = clamp01(p);

  // Update editorial phase indicator
  pctLabel.textContent = `${Math.round(progress * 100)}%`;
  progressFill.style.width = `${(progress * 100).toFixed(1)}%`;
  if (progress < 0.25) {
    phaseLabel.textContent = 'I. Bare Coastline';
  } else if (progress < 0.7) {
    phaseLabel.textContent = 'II. Hatching & Engraving';
  } else {
    phaseLabel.textContent = 'III. Cartouche Stamped';
  }
  scrollCue.style.opacity = `${(1 - span(progress, 0.0, 0.12)).toFixed(2)}`;

  // 1. Coastline hatching (0.04 -> 0.52)
  coast.waterPaths.forEach((wp, i) => {
    const delay = i * 0.05;
    const t = span(progress, 0.04 + delay, COAST_END);
    applyDash(wp, easeOutCubic(t));
  });

  // Cliff hachure ticks sweeping from north to south
  coast.cliffTicks.forEach((ct, i) => {
    const frac = i / coast.cliffTicks.length;
    const t = span(progress, 0.06 + frac * 0.34, 0.16 + frac * 0.34);
    applyDash(ct, t);
  });

  // Open sea wave dashes
  coast.waveGroups.forEach((wg, i) => {
    const frac = i / coast.waveGroups.length;
    const t = span(progress, 0.18 + frac * 0.42, 0.32 + frac * 0.42);
    applyDash(wg, t);
  });

  // Inland woodcut mountain peaks fade & settle in
  mountains.forEach((m, i) => {
    const frac = i / mountains.length;
    const t = easeOutCubic(span(progress, 0.1 + frac * 0.32, 0.26 + frac * 0.32));
    m.setAttribute('opacity', t.toFixed(2));
    m.setAttribute('transform', `translate(0 ${((1 - t) * 8).toFixed(1)})`);
  });

  // 2. Compass rose inks into full definition
  const compT = easeOutCubic(span(progress, 0.08, 0.46));
  compass.ring.setAttribute('stroke-opacity', (0.25 + 0.75 * compT).toFixed(2));
  compass.ring.setAttribute('fill-opacity', (0.2 + 0.48 * compT).toFixed(2));
  compass.star.setAttribute('opacity', (0.14 + 0.86 * compT).toFixed(2));
  compass.star.setAttribute('transform', `rotate(${((1 - compT) * -18).toFixed(2)}) scale(${(0.86 + 0.14 * compT).toFixed(3)})`);

  // 3. Sea serpent engraving (0.34 -> 0.78)
  serpent.strokes.forEach((st, i) => {
    const frac = i / serpent.strokes.length;
    const t = span(progress, SERPENT_START + frac * 0.32, SERPENT_START + 0.12 + frac * 0.32);
    applyDash(st, easeOutCubic(t));
  });
  const serpFillT = span(progress, 0.48, SERPENT_END);
  serpent.fillLayer.setAttribute('opacity', (serpFillT * 0.78).toFixed(2));
  serpent.pupil.setAttribute('opacity', span(progress, 0.42, 0.5).toFixed(2));

  // 4. Cartouche frame & stamped Roman capitals (0.64 -> 1.0)
  const guideFade = 1 - span(progress, 0.54, 0.72);
  cartouche.guide.setAttribute('opacity', (0.55 * guideFade).toFixed(2));

  const frameT = easeOutCubic(span(progress, CARTOUCHE_START - 0.14, 0.82));
  cartouche.bg.setAttribute('fill-opacity', (span(progress, 0.54, 0.76) * 0.96).toFixed(2));
  applyDash(cartouche.bgStroke, frameT);
  applyDash(cartouche.innerStroke, span(progress, 0.58, 0.84));
  cartouche.scrollStrokes.forEach((sc, i) => {
    applyDash(sc, span(progress, 0.62 + i * 0.02, 0.82 + i * 0.02));
  });
  const finialsT = span(progress, 0.74, 0.88);
  cartouche.scrollFinials.forEach((c) => c.setAttribute('opacity', finialsT.toFixed(2)));

  // Roman capitals stamp firmly with subtle press-down scale
  const stampT = span(progress, 0.74, 0.94);
  const stampEase = easeOutBack(stampT);
  const stampScale = 1.18 - 0.18 * stampEase;
  cartouche.stampMain.setAttribute('opacity', clamp01(stampT * 1.4).toFixed(2));
  cartouche.stampMain.setAttribute('transform', `translate(0 ${((1 - clamp01(stampT)) * -8).toFixed(1)}) scale(${stampScale.toFixed(3)})`);

  const subT = easeOutCubic(span(progress, 0.82, 0.98));
  cartouche.stampTop.setAttribute('opacity', subT.toFixed(2));
  cartouche.stampBottom.setAttribute('opacity', subT.toFixed(2));

  // Vermilion seal stamp lands last on lower-right scroll corner
  const sealT = span(progress, 0.86, CARTOUCHE_END);
  const sealScale = sealT <= 0 ? 0.4 : 1.4 - 0.4 * easeOutBack(sealT);
  cartouche.waxSeal.setAttribute('opacity', clamp01(sealT * 1.6).toFixed(2));
  cartouche.waxSeal.setAttribute('transform', `translate(216, 62) rotate(${((1 - sealT) * -28).toFixed(1)}) scale(${sealScale.toFixed(3)})`);

  // 5. Move the quill nib visibly inside the frame along the active drawing frontier
  let qx = 468;
  let qy = 220;
  let qRot = 0;

  if (progress < 0.36) {
    const u = 0.27 + span(progress, 0, 0.36) * 0.56;
    const pt = coastOutline.getPointAtLength(u * coastTotal);
    qx = pt.x + 8;
    qy = pt.y + Math.sin(u * 26) * 6;
    qRot = Math.sin(u * 30) * 6;
  } else if (progress < 0.74) {
    const u = span(progress, 0.36, 0.74);
    const pt = serpentGuide.getPointAtLength(u * serpentTotal);
    qx = pt.x;
    qy = pt.y - 12 + Math.sin(u * 38) * 5;
    qRot = -4 + Math.cos(u * 34) * 7;
  } else {
    const u = easeOutCubic(span(progress, 0.74, 1.0));
    const startX = 974;
    const startY = 272;
    const restX = 1152;
    const restY = 626;
    qx = startX + (restX - startX) * u;
    qy = startY + (restY - startY) * u;
    qRot = u * 16;
  }

  quillGroup.setAttribute('transform', `translate(${qx.toFixed(1)}, ${qy.toFixed(1)}) rotate(${qRot.toFixed(2)})`);
  nibDrop.setAttribute('opacity', (1 - span(progress, 0.88, 1.0) * 0.6).toFixed(2));
}

// Render initial stop immediately on load
render(0);

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: prefersReduced ? true : SCRUB,
  },
  onUpdate: () => render(proxy.p),
});

window.addEventListener('resize', () => ScrollTrigger.refresh());
