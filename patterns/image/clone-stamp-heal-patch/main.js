import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const W = 960;
const H = 600;
const BRUSH_R = 76;

const mainCanvas = document.getElementById('plateCanvas');
const mainCtx = mainCanvas.getContext('2d');
const cursorSvg = document.getElementById('cursorSvg');
const plateBadge = document.getElementById('plateBadge');
const statusDot = document.getElementById('statusDot');
const valState = document.getElementById('valState');
const valPct = document.getElementById('valPct');
const valSrc = document.getElementById('valSrc');
const valDst = document.getElementById('valDst');
const statusFill = document.getElementById('statusFill');

// Offscreen buffers (allocated once, zero allocations in frame loop)
const cleanCanvas = document.createElement('canvas');
cleanCanvas.width = W;
cleanCanvas.height = H;
const cleanCtx = cleanCanvas.getContext('2d');

const damagedCanvas = document.createElement('canvas');
damagedCanvas.width = W;
damagedCanvas.height = H;
const damagedCtx = damagedCanvas.getContext('2d');

const maskCanvas = document.createElement('canvas');
maskCanvas.width = W;
maskCanvas.height = H;
const maskCtx = maskCanvas.getContext('2d');

const patchCanvas = document.createElement('canvas');
patchCanvas.width = W;
patchCanvas.height = H;
const patchCtx = patchCanvas.getContext('2d');

// Pre-rendered feathered brush dab for silky soft healing edges
const dabSize = BRUSH_R * 2;
const dabCanvas = document.createElement('canvas');
dabCanvas.width = dabSize;
dabCanvas.height = dabSize;
const dabCtx = dabCanvas.getContext('2d');
const dabGrad = dabCtx.createRadialGradient(BRUSH_R, BRUSH_R, BRUSH_R * 0.34, BRUSH_R, BRUSH_R, BRUSH_R);
dabGrad.addColorStop(0, 'rgba(255,255,255,1)');
dabGrad.addColorStop(0.68, 'rgba(255,255,255,0.92)');
dabGrad.addColorStop(1, 'rgba(255,255,255,0)');
dabCtx.fillStyle = dabGrad;
dabCtx.fillRect(0, 0, dabSize, dabSize);

// Curated clone-stamp stroke path sweeping left-half first (mid-frame shows healed left + torn corner right!)
const strokeWaypoints = [
  { x: 642, y: 120 },
  { x: 678, y: 178 },
  { x: 650, y: 248 },
  { x: 706, y: 274 },
  { x: 726, y: 204 },
  { x: 722, y: 112 },
  { x: 742, y: 74 },
  { x: 794, y: 148 },
  { x: 798, y: 244 },
  { x: 856, y: 266 },
  { x: 858, y: 162 },
  { x: 842, y: 72 },
  { x: 912, y: 74 },
  { x: 922, y: 184 },
  { x: 918, y: 280 },
];

// Dense polyline lookup for buttery smooth scrubbing
const strokePts = [];
for (let i = 0; i < strokeWaypoints.length - 1; i++) {
  const a = strokeWaypoints[i];
  const b = strokeWaypoints[i + 1];
  const steps = 14;
  for (let s = 0; s < steps; s++) {
    const t = s / steps;
    strokePts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
}
strokePts.push(strokeWaypoints[strokeWaypoints.length - 1]);

// Fixed clone offset so the linked source crosshair always rides smoothly over the clean left plate
let srcOffset = { x: -332, y: 36 };
let userStrokes = [];
let imgReady = false;

function buildDamagedPlate() {
  damagedCtx.clearRect(0, 0, W, H);
  damagedCtx.drawImage(cleanCanvas, 0, 0);

  // 1. Warm sepia water stain pooling across top-right quadrant
  const stain = damagedCtx.createRadialGradient(845, 118, 22, 815, 148, 235);
  stain.addColorStop(0, 'rgba(64, 42, 24, 0.72)');
  stain.addColorStop(0.45, 'rgba(116, 82, 48, 0.42)');
  stain.addColorStop(0.76, 'rgba(148, 114, 72, 0.16)');
  stain.addColorStop(1, 'rgba(148, 114, 72, 0)');
  damagedCtx.fillStyle = stain;
  damagedCtx.fillRect(540, 0, 420, 380);

  // 2. Jagged torn paper corner & raw white pulp edge
  damagedCtx.save();
  damagedCtx.beginPath();
  damagedCtx.moveTo(760, 0);
  damagedCtx.lineTo(960, 0);
  damagedCtx.lineTo(960, 212);
  damagedCtx.lineTo(918, 198);
  damagedCtx.lineTo(894, 174);
  damagedCtx.lineTo(852, 166);
  damagedCtx.lineTo(834, 134);
  damagedCtx.lineTo(796, 120);
  damagedCtx.lineTo(786, 78);
  damagedCtx.lineTo(760, 48);
  damagedCtx.closePath();
  damagedCtx.fillStyle = 'rgba(28, 20, 14, 0.25)';
  damagedCtx.fill();

  // Slightly inset raw cream paper tear
  damagedCtx.beginPath();
  damagedCtx.moveTo(772, 0);
  damagedCtx.lineTo(960, 0);
  damagedCtx.lineTo(960, 196);
  damagedCtx.lineTo(924, 186);
  damagedCtx.lineTo(900, 162);
  damagedCtx.lineTo(858, 152);
  damagedCtx.lineTo(840, 122);
  damagedCtx.lineTo(804, 108);
  damagedCtx.lineTo(792, 68);
  damagedCtx.lineTo(772, 36);
  damagedCtx.closePath();
  damagedCtx.fillStyle = '#e7dfcf';
  damagedCtx.fill();
  damagedCtx.strokeStyle = 'rgba(92, 72, 50, 0.45)';
  damagedCtx.lineWidth = 2;
  damagedCtx.stroke();
  damagedCtx.restore();

  // 3. Diagonal emulsion fold crease cutting sharply across concentric arcs
  damagedCtx.save();
  damagedCtx.lineCap = 'round';
  damagedCtx.lineJoin = 'round';
  const crease = [
    [624, 128], [678, 146], [712, 176], [774, 192], [826, 224], [898, 238], [948, 268],
  ];
  // Dark shadow beside crease
  damagedCtx.strokeStyle = 'rgba(34, 24, 16, 0.46)';
  damagedCtx.lineWidth = 10;
  damagedCtx.beginPath();
  crease.forEach(([x, y], i) => (i === 0 ? damagedCtx.moveTo(x, y + 3) : damagedCtx.lineTo(x, y + 3)));
  damagedCtx.stroke();
  // Cracked bright white emulsion core
  damagedCtx.strokeStyle = '#efe8d8';
  damagedCtx.lineWidth = 5.5;
  damagedCtx.beginPath();
  crease.forEach(([x, y], i) => (i === 0 ? damagedCtx.moveTo(x, y) : damagedCtx.lineTo(x, y)));
  damagedCtx.stroke();
  damagedCtx.strokeStyle = 'rgba(128, 98, 66, 0.55)';
  damagedCtx.lineWidth = 1.5;
  damagedCtx.stroke();
  damagedCtx.restore();

  // 4. Crisp flaking scratches & ink blotches across damaged zone
  const scratches = [
    [684, 48, 748, 258, 3.2],
    [714, 72, 650, 214, 2.4],
    [742, 108, 868, 152, 2.8],
    [820, 122, 766, 294, 3.0],
    [862, 192, 932, 152, 2.2],
    [658, 172, 738, 246, 2.5],
  ];
  scratches.forEach(([x0, y0, x1, y1, lw]) => {
    damagedCtx.strokeStyle = 'rgba(32, 22, 16, 0.36)';
    damagedCtx.lineWidth = lw + 1.4;
    damagedCtx.beginPath();
    damagedCtx.moveTo(x0, y0 + 1);
    damagedCtx.quadraticCurveTo((x0 + x1) * 0.5 + 14, (y0 + y1) * 0.5 - 12, x1, y1 + 1);
    damagedCtx.stroke();

    damagedCtx.strokeStyle = '#f3ece0';
    damagedCtx.lineWidth = lw;
    damagedCtx.beginPath();
    damagedCtx.moveTo(x0, y0);
    damagedCtx.quadraticCurveTo((x0 + x1) * 0.5 + 14, (y0 + y1) * 0.5 - 12, x1, y1);
    damagedCtx.stroke();
  });

  // Foxing dots & dark ink flecks in upper-right corner
  for (let i = 0; i < 64; i++) {
    const px = 610 + ((i * 73) % 330);
    const py = 24 + ((i * 117) % 270);
    const r = 1.6 + (i % 5) * 1.1;
    damagedCtx.fillStyle = i % 3 === 0 ? 'rgba(30, 20, 14, 0.55)' : 'rgba(240, 232, 214, 0.78)';
    damagedCtx.beginPath();
    damagedCtx.arc(px, py, r, 0, Math.PI * 2);
    damagedCtx.fill();
  }
}

function makeSvg(tag, attrs = {}) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
}

const img = new Image();
img.src = '/assets/abstract-02.jpg';
img.onload = () => {
  // Cover-fit image cleanly into 960×600 offscreen clean plate
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(W / iw, H / ih);
  const sw = W / scale;
  const sh = H / scale;
  const sx = (iw - sw) * 0.5;
  const sy = (ih - sh) * 0.5;
  cleanCtx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
  buildDamagedPlate();
  imgReady = true;
  render(proxy.p);
};

// Placeholder warm archival base before image decode completes
cleanCtx.fillStyle = '#efe8da';
cleanCtx.fillRect(0, 0, W, H);
damagedCtx.fillStyle = '#efe8da';
damagedCtx.fillRect(0, 0, W, H);

const proxy = { p: 0 };

function render(p) {
  if (!imgReady) return;

  // Rebuild feathered mask up to scroll progress p (plus any live user drags)
  maskCtx.clearRect(0, 0, W, H);

  // Stop 0 (p=0): untouched scarred corner
  // Stop 1 (p=0.5): roughly half of the scarred corner healed mid-stroke
  // Stop 2 (p=1.0): full feathered heal covering the entire scar
  const healT = Math.max(0, Math.min(1, p));
  const activeCount = Math.floor(healT * (strokePts.length - 1));

  if (healT > 0.01) {
    for (let i = 0; i <= activeCount; i++) {
      const pt = strokePts[i];
      maskCtx.drawImage(dabCanvas, pt.x - BRUSH_R, pt.y - BRUSH_R);
    }
    // At full completion, softly flood-feather the upper-right region so 0% scar remains anywhere
    if (healT > 0.88) {
      const finishA = Math.min(1, (healT - 0.88) / 0.12);
      const fg = maskCtx.createRadialGradient(840, 145, 110, 810, 155, 360);
      fg.addColorStop(0, `rgba(255,255,255,${finishA.toFixed(3)})`);
      fg.addColorStop(0.75, `rgba(255,255,255,${finishA.toFixed(3)})`);
      fg.addColorStop(1, 'rgba(255,255,255,0)');
      maskCtx.fillStyle = fg;
      maskCtx.fillRect(420, 0, 540, 520);
    }
  }

  for (const pt of userStrokes) {
    maskCtx.drawImage(dabCanvas, pt.x - BRUSH_R, pt.y - BRUSH_R);
  }

  // Composite clean plate through feathered clone mask
  patchCtx.globalCompositeOperation = 'source-over';
  patchCtx.clearRect(0, 0, W, H);
  patchCtx.drawImage(cleanCanvas, 0, 0);
  patchCtx.globalCompositeOperation = 'destination-in';
  patchCtx.drawImage(maskCanvas, 0, 0);
  patchCtx.globalCompositeOperation = 'source-over';

  mainCtx.clearRect(0, 0, W, H);
  mainCtx.drawImage(damagedCanvas, 0, 0);
  mainCtx.drawImage(patchCanvas, 0, 0);

  // Active target & linked source cursor coordinates
  const dst = healT < 0.01 ? strokePts[0] : strokePts[activeCount];
  const src = {
    x: Math.max(68, Math.min(W - 68, dst.x + srcOffset.x)),
    y: Math.max(68, Math.min(H - 68, dst.y + srcOffset.y)),
  };

  // Draw crisp linked pair of cursors in SVG overlay (cleanly fades out for spotless Stop 2)
  cursorSvg.innerHTML = '';
  const cursorAlpha = healT > 0.84 ? Math.max(0, 1 - (healT - 0.84) / 0.12) : 1;

  if (cursorAlpha > 0.04) {
    // Dashed tether connecting source sample crosshair to target brush ring
    cursorSvg.appendChild(makeSvg('line', {
      x1: src.x.toFixed(1),
      y1: src.y.toFixed(1),
      x2: dst.x.toFixed(1),
      y2: dst.y.toFixed(1),
      stroke: 'rgba(18, 18, 22, 0.55)',
      'stroke-width': 3,
      'stroke-dasharray': '7 6',
      opacity: cursorAlpha.toFixed(2),
    }));
    cursorSvg.appendChild(makeSvg('line', {
      x1: src.x.toFixed(1),
      y1: src.y.toFixed(1),
      x2: dst.x.toFixed(1),
      y2: dst.y.toFixed(1),
      stroke: '#ffffff',
      'stroke-width': 1.4,
      'stroke-dasharray': '7 6',
      opacity: cursorAlpha.toFixed(2),
    }));

    // Subtle trail preview showing completed brush path when actively healing
    if (healT > 0.04 && healT < 0.94) {
      let pathD = '';
      for (let i = 0; i <= activeCount; i += 4) {
        const pt = strokePts[i];
        pathD += i === 0 ? `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}` : ` L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      }
      cursorSvg.appendChild(makeSvg('path', {
        d: pathD,
        fill: 'none',
        stroke: 'rgba(255, 90, 31, 0.42)',
        'stroke-width': 2,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      }));
    }

    // Midpoint offset vector label
    if (healT > 0.06 && healT < 0.9) {
      const mx = (src.x + dst.x) * 0.5;
      const my = (src.y + dst.y) * 0.5 - 14;
      cursorSvg.appendChild(makeSvg('rect', {
        x: (mx - 48).toFixed(1),
        y: (my - 10).toFixed(1),
        width: 96,
        height: 20,
        rx: 3,
        fill: 'rgba(18, 20, 24, 0.86)',
        stroke: 'rgba(244, 241, 234, 0.25)',
        'stroke-width': 1,
      }));
      const offTxt = makeSvg('text', {
        x: mx.toFixed(1),
        y: (my + 3).toFixed(1),
        'text-anchor': 'middle',
        fill: '#f4f1ea',
        'font-family': "ui-monospace, 'SFMono-Regular', Menlo, monospace",
        'font-size': '10',
        'letter-spacing': '0.06em',
      });
      offTxt.textContent = `Δ ${Math.round(dst.x - src.x)}, ${Math.round(dst.y - src.y)}`;
      cursorSvg.appendChild(offTxt);
    }

    // 1. Source Sample Crosshair (⊕)
    const sg = makeSvg('g', { opacity: cursorAlpha.toFixed(2) });
    sg.appendChild(makeSvg('circle', {
      cx: src.x.toFixed(1),
      cy: src.y.toFixed(1),
      r: 22,
      fill: 'rgba(87, 226, 208, 0.12)',
      stroke: 'rgba(14, 16, 20, 0.72)',
      'stroke-width': 3.2,
    }));
    sg.appendChild(makeSvg('circle', {
      cx: src.x.toFixed(1),
      cy: src.y.toFixed(1),
      r: 22,
      fill: 'none',
      stroke: '#57e2d0',
      'stroke-width': 1.8,
    }));
    sg.appendChild(makeSvg('path', {
      d: `M ${(src.x - 30).toFixed(1)} ${src.y.toFixed(1)} H ${(src.x + 30).toFixed(1)} M ${src.x.toFixed(1)} ${(src.y - 30).toFixed(1)} V ${(src.y + 30).toFixed(1)}`,
      stroke: 'rgba(14, 16, 20, 0.75)',
      'stroke-width': 3,
    }));
    sg.appendChild(makeSvg('path', {
      d: `M ${(src.x - 30).toFixed(1)} ${src.y.toFixed(1)} H ${(src.x + 30).toFixed(1)} M ${src.x.toFixed(1)} ${(src.y - 30).toFixed(1)} V ${(src.y + 30).toFixed(1)}`,
      stroke: '#57e2d0',
      'stroke-width': 1.5,
    }));
    sg.appendChild(makeSvg('rect', {
      x: (src.x - 42).toFixed(1),
      y: (src.y + 34).toFixed(1),
      width: 84,
      height: 18,
      rx: 2,
      fill: 'rgba(14, 16, 20, 0.88)',
      stroke: '#57e2d0',
      'stroke-width': 1,
    }));
    const sLbl = makeSvg('text', {
      x: src.x.toFixed(1),
      y: (src.y + 46).toFixed(1),
      'text-anchor': 'middle',
      fill: '#57e2d0',
      'font-family': "ui-monospace, 'SFMono-Regular', Menlo, monospace",
      'font-size': '9',
      'font-weight': '700',
      'letter-spacing': '0.1em',
    });
    sLbl.textContent = 'ALT · SRC';
    sg.appendChild(sLbl);
    cursorSvg.appendChild(sg);

    // 2. Target Feathered Brush Ring (◯)
    const dg = makeSvg('g', { opacity: cursorAlpha.toFixed(2) });
    dg.appendChild(makeSvg('circle', {
      cx: dst.x.toFixed(1),
      cy: dst.y.toFixed(1),
      r: BRUSH_R,
      fill: 'rgba(255, 90, 31, 0.08)',
      stroke: 'rgba(14, 16, 20, 0.72)',
      'stroke-width': 3.4,
      'stroke-dasharray': '8 5',
    }));
    dg.appendChild(makeSvg('circle', {
      cx: dst.x.toFixed(1),
      cy: dst.y.toFixed(1),
      r: BRUSH_R,
      fill: 'none',
      stroke: '#ff5a1f',
      'stroke-width': 1.8,
      'stroke-dasharray': '8 5',
    }));
    // Inner hardness core ring
    dg.appendChild(makeSvg('circle', {
      cx: dst.x.toFixed(1),
      cy: dst.y.toFixed(1),
      r: Math.round(BRUSH_R * 0.42),
      fill: 'none',
      stroke: 'rgba(255, 255, 255, 0.85)',
      'stroke-width': 1.2,
    }));
    dg.appendChild(makeSvg('circle', {
      cx: dst.x.toFixed(1),
      cy: dst.y.toFixed(1),
      r: 3,
      fill: '#ff5a1f',
    }));
    dg.appendChild(makeSvg('rect', {
      x: (dst.x - 36).toFixed(1),
      y: (dst.y + BRUSH_R + 8).toFixed(1),
      width: 72,
      height: 18,
      rx: 2,
      fill: 'rgba(14, 16, 20, 0.88)',
      stroke: '#ff5a1f',
      'stroke-width': 1,
    }));
    const dLbl = makeSvg('text', {
      x: dst.x.toFixed(1),
      y: (dst.y + BRUSH_R + 20).toFixed(1),
      'text-anchor': 'middle',
      fill: '#ff8a5e',
      'font-family': "ui-monospace, 'SFMono-Regular', Menlo, monospace",
      'font-size': '9',
      'font-weight': '700',
      'letter-spacing': '0.1em',
    });
    dLbl.textContent = healT > 0.88 ? 'BLENDED' : 'HEAL DST';
    dg.appendChild(dLbl);
    cursorSvg.appendChild(dg);
  }

  // Update bench status bar & corner badge
  const pct = Math.round(healT * 100);
  valPct.textContent = `${pct}%`;
  valSrc.textContent = `${Math.round(src.x)}, ${Math.round(src.y)}`;
  valDst.textContent = `${Math.round(dst.x)}, ${Math.round(dst.y)}`;
  statusFill.style.width = `${pct}%`;

  if (healT < 0.12) {
    valState.textContent = 'DAMAGED PLATE';
    statusDot.style.background = '#ff5a1f';
    plateBadge.textContent = 'SCARRED CORNER · ALT-CLICK SET';
    plateBadge.className = 'plate-badge';
  } else if (healT < 0.88) {
    valState.textContent = 'HEALING STROKE';
    statusDot.style.background = '#f5b642';
    plateBadge.textContent = `FEATHER BLEND · ${pct}%`;
    plateBadge.className = 'plate-badge';
  } else {
    valState.textContent = 'HEALED PRINT';
    statusDot.style.background = '#57e2d0';
    plateBadge.textContent = 'PATCH BLENDED · 100%';
    plateBadge.className = 'plate-badge healed';
  }
}

// Live pointer interaction for real humans: Alt-click sets offset, drag paints extra heal strokes
let isPainting = false;
function getPlateCoords(e) {
  const rect = mainCanvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  };
}
mainCanvas.addEventListener('pointerdown', (e) => {
  const pt = getPlateCoords(e);
  if (e.altKey) {
    const active = strokePts[Math.floor(proxy.p * (strokePts.length - 1))];
    srcOffset = { x: pt.x - active.x, y: pt.y - active.y };
    render(proxy.p);
    return;
  }
  isPainting = true;
  userStrokes.push(pt);
  render(proxy.p);
});
mainCanvas.addEventListener('pointermove', (e) => {
  if (!isPainting) return;
  userStrokes.push(getPlateCoords(e));
  render(proxy.p);
});
window.addEventListener('pointerup', () => {
  isPainting = false;
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  ScrollTrigger.create({
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      proxy.p = self.progress;
      render(proxy.p);
    },
  });
} else {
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
