import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const CORD_COUNT = 16;
const TRACK_VH = 450;

const FAMILIES = [
  { name: 'Cochineal', base: '#9f3425', dark: '#661d13', light: '#cb6552', values: [342, 218, 176, 409] },
  { name: 'Indigo',    base: '#234366', dark: '#13263c', light: '#4d77a3', values: [184, 265, 127, 319] },
  { name: 'Ochre',     base: '#b5771b', dark: '#73480b', light: '#dfa94c', values: [458, 372, 294, 163] },
  { name: 'Lichen',    base: '#3d5b3e', dark: '#213522', light: '#6e946d', values: [146, 229, 308, 152] },
];

// Flatten 16 pendant strands in 4 color families
const CORDS = [];
FAMILIES.forEach((fam, fIdx) => {
  fam.values.forEach((val, vIdx) => {
    const h = Math.floor(val / 100);
    const t = Math.floor((val % 100) / 10);
    const u = val % 10;
    const seed = fIdx * 17 + vIdx * 7 + 3;
    CORDS.push({
      index: fIdx * 4 + vIdx,
      family: fIdx,
      localIndex: vIdx,
      value: val,
      digits: [h, t, u],
      base: fam.base,
      dark: fam.dark,
      light: fam.light,
      lengthFactor: 0.94 + ((seed * 13) % 10) * 0.011,
      swayOffset: Math.sin(seed) * 4.5,
      hasAux: vIdx === 1 && fIdx < 3,
      auxValue: 18 + fIdx * 14,
    });
  });
});

const TOTAL_VALUE = CORDS.reduce((sum, c) => sum + c.value, 0);
const TOTAL_CLUSTERS = CORD_COUNT * 3; // hundreds, tens, units

const canvas = document.getElementById('quipu-canvas');
const ctx = canvas.getContext('2d');

const phaseEl = document.getElementById('phase-val');
const knotsEl = document.getElementById('knots-val');
const totalEl = document.getElementById('total-val');
const stampEl = document.getElementById('folio-stamp');
const fillEl = document.getElementById('progress-fill');
const famEls = [0, 1, 2, 3].map((i) => document.getElementById(`fam-${i}`));

const trackEl = document.querySelector('.track');
if (trackEl) trackEl.style.height = `${TRACK_VH}vh`;

// Pre-build a delicate woven parchment noise tile once (offscreen, zero per-frame alloc)
const weaveCanvas = document.createElement('canvas');
weaveCanvas.width = 64;
weaveCanvas.height = 64;
const wctx = weaveCanvas.getContext('2d');
wctx.strokeStyle = 'rgba(72, 54, 34, 0.032)';
wctx.lineWidth = 1;
for (let i = 0; i < 64; i += 4) {
  wctx.beginPath();
  wctx.moveTo(0, i + 0.5);
  wctx.lineTo(64, i + 0.5);
  wctx.stroke();
  wctx.beginPath();
  wctx.moveTo(i + 0.5, 0);
  wctx.lineTo(i + 0.5, 64);
  wctx.stroke();
}
let weavePattern = null;

let width = 1280;
let height = 720;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  weavePattern = ctx.createPattern(weaveCanvas, 'repeat');
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smooth(t) {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

// Draw a twisted 2-ply yarn segment between (x0, y0) and (x1, y1)
function drawTwistedCord(x, yTop, yBottom, thickness, base, dark, light, sway) {
  const segs = 28;
  const dy = (yBottom - yTop) / segs;

  // Soft cast shadow onto the linen parchment
  ctx.save();
  ctx.strokeStyle = 'rgba(36, 26, 19, 0.14)';
  ctx.lineWidth = thickness + 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 4, yTop + 4);
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const ox = Math.sin(t * Math.PI) * sway + Math.sin(t * 9) * 0.4;
    ctx.lineTo(x + ox + 4, yTop + i * dy + 4);
  }
  ctx.stroke();
  ctx.restore();

  // Main cord body
  ctx.save();
  ctx.strokeStyle = base;
  ctx.lineWidth = thickness;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, yTop);
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const ox = Math.sin(t * Math.PI) * sway;
    ctx.lineTo(x + ox, yTop + i * dy);
  }
  ctx.stroke();

  // Twisted diagonal ply notches (gives rich tactile yarn feel)
  ctx.lineCap = 'round';
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 0.55) / segs;
    const ox0 = Math.sin(t0 * Math.PI) * sway;
    const ox1 = Math.sin(t1 * Math.PI) * sway;
    const yy0 = yTop + t0 * (yBottom - yTop);
    const yy1 = yTop + t1 * (yBottom - yTop);
    ctx.strokeStyle = i % 2 === 0 ? light : dark;
    ctx.globalAlpha = i % 2 === 0 ? 0.52 : 0.45;
    ctx.lineWidth = Math.max(1.1, thickness * 0.34);
    ctx.beginPath();
    ctx.moveTo(x + ox0 - thickness * 0.28, yy0);
    ctx.lineTo(x + ox1 + thickness * 0.28, yy1);
    ctx.stroke();
  }
  ctx.restore();
}

// Draw braided horizontal primary cord across the top of the quipu
function drawPrimaryCord(xStart, xEnd, y) {
  const segs = 64;
  const dx = (xEnd - xStart) / segs;

  // Shadow
  ctx.save();
  ctx.strokeStyle = 'rgba(36, 26, 19, 0.16)';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(xStart + 3, y + 6);
  ctx.quadraticCurveTo((xStart + xEnd) / 2, y + 14, xEnd + 3, y + 6);
  ctx.stroke();
  ctx.restore();

  // Braided cream-umber cord body
  ctx.save();
  ctx.strokeStyle = '#6c5439';
  ctx.lineWidth = 9.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(xStart, y);
  ctx.quadraticCurveTo((xStart + xEnd) / 2, y + 8, xEnd, y);
  ctx.stroke();

  // Herringbone ply wrap
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const px = xStart + i * dx;
    const py = y + 4 * t * (1 - t) * 8;
    ctx.strokeStyle = i % 2 === 0 ? '#a98c63' : '#4a3723';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(px, py - 3.6);
    ctx.lineTo(px + dx * 0.8, py + 3.6);
    ctx.stroke();
  }

  // Left end binding knot
  ctx.fillStyle = '#5a422b';
  ctx.beginPath();
  ctx.ellipse(xStart, y, 8.5, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d3be97';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Right end braided tassel
  for (let k = -2; k <= 2; k++) {
    ctx.strokeStyle = k === 0 ? '#9f3425' : '#856947';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(xEnd + 4, y + k * 2.2);
    ctx.quadraticCurveTo(xEnd + 16, y + k * 3.8, xEnd + 28, y + k * 5.2 + 5);
    ctx.stroke();
  }
  ctx.restore();
}

// Draw a half-hitch mounting loop around the primary cord
function drawHitch(x, y, base, dark) {
  ctx.save();
  ctx.fillStyle = base;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x - 5.5, y - 8, 11, 16, 4);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - 3.5, y - 4);
  ctx.lineTo(x + 3.5, y - 1);
  ctx.moveTo(x - 3.5, y + 1);
  ctx.lineTo(x + 3.5, y + 4);
  ctx.stroke();
  ctx.restore();
}

// Draw a frayed wool tassel at the tip of each pendant cord
function drawTassel(x, y, base, dark, light) {
  ctx.save();
  const strands = [-2, -1, 0, 1, 2];
  strands.forEach((s) => {
    ctx.strokeStyle = s === 0 ? light : s % 2 === 0 ? base : dark;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(x, y - 2);
    ctx.quadraticCurveTo(x + s * 2.4, y + 7, x + s * 3.8, y + 14 + Math.abs(s) * 1.4);
    ctx.stroke();
  });
  ctx.restore();
}

// Draw an authentic knot cluster for a given decimal place (band: 0=hundreds, 1=tens, 2=units)
function drawKnotCluster(x, y, digit, band, scale, base, dark, light, activePulse) {
  if (digit <= 0 || scale <= 0.01) return;

  ctx.save();
  ctx.translate(x, y);

  // Subtle brass-cochineal halo ring while this exact knot cluster is tightening
  if (activePulse > 0.01) {
    ctx.strokeStyle = `rgba(159, 52, 37, ${0.65 * activePulse})`;
    ctx.fillStyle = `rgba(255, 244, 218, ${0.42 * activePulse})`;
    ctx.lineWidth = 1.8;
    const hr = 14 + (1 - activePulse) * 8 + digit * 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, hr * 0.85, hr * 1.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const s = 0.55 + 0.45 * scale;
  ctx.scale(s, s);

  if (band === 2) {
    // Units place: Figure-8 knot for 1, multi-turn long knot for 2–9
    if (digit === 1) {
      drawKnotShadow(0, 0, 8.5, 9);
      ctx.fillStyle = dark;
      ctx.strokeStyle = light;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(-2.6, -2.5, 4.4, 3.6, -0.4, 0, Math.PI * 2);
      ctx.ellipse(2.6, 2.5, 4.4, 3.6, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const wrapCount = Math.min(digit, 9);
      const halfH = Math.min(26, 5 + wrapCount * 2.8);
      const w = 8.2 + Math.min(wrapCount, 6) * 0.7;
      drawKnotShadow(0, 0, w + 1.5, halfH + 2);
      // Barrel cylinder
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.roundRect(-w, -halfH, w * 2, halfH * 2, 5);
      ctx.fill();
      // Distinct diagonal coils representing value
      for (let i = 0; i < wrapCount; i++) {
        const wy = -halfH + 4 + (i * (halfH * 2 - 8)) / Math.max(1, wrapCount - 1);
        ctx.strokeStyle = i % 2 === 0 ? light : base;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-w + 1, wy - 1.6);
        ctx.lineTo(w - 1, wy + 1.6);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 245, 224, 0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-w + 0.8, -halfH + 0.8, w * 2 - 1.6, halfH * 2 - 1.6);
    }
  } else {
    // Hundreds / Tens: stacked thick overhand knot beads
    const spacing = band === 0 ? 9.5 : 8.5;
    const totalH = (digit - 1) * spacing;
    const startY = -totalH / 2;
    const rx = band === 0 ? 9.5 : 7.8;
    const ry = band === 0 ? 5.6 : 4.9;
    for (let i = 0; i < digit; i++) {
      const ky = startY + i * spacing;
      drawKnotShadow(0, ky, rx + 0.8, ry + 1);
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.ellipse(0, ky, rx, ry, i % 2 === 0 ? -0.14 : 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Upper fiber highlight
      ctx.strokeStyle = light;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, ky - 0.8, rx * 0.62, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawKnotShadow(cx, cy, rx, ry) {
  ctx.save();
  ctx.fillStyle = 'rgba(30, 20, 12, 0.22)';
  ctx.beginPath();
  ctx.ellipse(cx + 3.2, cy + 3.8, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Draw delicate brass counting caliper at active strand during mid-sort
function drawActiveIndicator(x, yTop, yBottom, digitLabel, valueStr) {
  ctx.save();
  ctx.strokeStyle = 'rgba(159, 52, 37, 0.42)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x, yTop + 18);
  ctx.lineTo(x, yBottom + 16);
  ctx.stroke();
  ctx.setLineDash([]);

  // Small archival callout tag positioned just above primary cord
  const label = `${digitLabel} · ${valueStr}`;
  ctx.font = '700 10px "Inter Var", system-ui, sans-serif';
  const tw = ctx.measureText(label).width + 14;
  const tagY = yTop - 30;
  ctx.fillStyle = '#9f3425';
  ctx.beginPath();
  ctx.roundRect(x - tw / 2, tagY, tw, 20, 2);
  ctx.fill();
  ctx.fillStyle = '#f8f2e6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, tagY + 10.5);

  // Small pointer triangle
  ctx.fillStyle = '#9f3425';
  ctx.beginPath();
  ctx.moveTo(x - 4, tagY + 20);
  ctx.lineTo(x + 4, tagY + 20);
  ctx.lineTo(x, tagY + 25);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawArchivalGrid(yCord, bandY) {
  const compact = width < 720;
  const leftEdge = compact ? 18 : 48;
  const rightEdge = width - (compact ? 18 : 48);

  // Subtle woven linen texture overlay
  if (weavePattern) {
    ctx.save();
    ctx.fillStyle = weavePattern;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Quiet double hairline archival frame inside margins
  if (!compact) {
    ctx.save();
    ctx.strokeStyle = 'rgba(36, 26, 19, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftEdge, yCord - 48);
    ctx.lineTo(rightEdge, yCord - 48);
    ctx.stroke();
    ctx.restore();
  }

  // Horizontal decimal register guide lines
  const labels = ['100s', '10s', '1s'];
  const subLabels = ['OVERHAND', 'STACKED', 'LONG KNOT'];
  ctx.save();
  labels.forEach((lbl, idx) => {
    const yy = bandY[idx];
    ctx.strokeStyle = 'rgba(36, 26, 19, 0.14)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(leftEdge + (compact ? 0 : 78), yy);
    ctx.lineTo(rightEdge, yy);
    ctx.stroke();
    ctx.setLineDash([]);

    if (!compact) {
      ctx.fillStyle = '#645343';
      ctx.font = '700 11px "Inter Var", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, leftEdge, yy - 6);
      ctx.fillStyle = 'rgba(100, 83, 67, 0.68)';
      ctx.font = '500 8.5px "Inter Var", system-ui, sans-serif';
      ctx.fillText(subLabels[idx], leftEdge, yy + 8);
    }
  });
  ctx.restore();
}

function render(progress) {
  const p = clamp01(progress);
  const compact = width < 720;

  ctx.clearRect(0, 0, width, height);

  // Key vertical geometry scaled cleanly to viewport height
  const yCord = compact ? height * 0.28 : height * 0.295;
  const bandY = [
    compact ? height * 0.42 : height * 0.415,
    compact ? height * 0.56 : height * 0.555,
    compact ? height * 0.70 : height * 0.695,
  ];
  const yEndBase = compact ? height * 0.80 : height * 0.775;

  drawArchivalGrid(yCord, bandY);

  // Horizontal span of pendant cords (leaving room for left decimal legend)
  const spanLeft = compact ? 36 : Math.max(166, width * 0.13);
  const spanRight = width - (compact ? 28 : Math.max(76, width * 0.065));
  const familyGapCount = 3;
  const innerUnits = 15 + familyGapCount * 0.55;
  const unitStep = (spanRight - spanLeft) / innerUnits;

  // Draw braided primary cord across the full rack
  drawPrimaryCord(spanLeft - (compact ? 18 : 34), spanRight + (compact ? 8 : 22), yCord);

  // Progress mapping:
  // 0.00 -> 0.06: Bare loom completely quiet, no knots yet
  // 0.06 -> 0.94: Strands tie sequentially left-to-right (16 strands, each ties 100s -> 10s -> 1s)
  // 0.94 -> 1.00: All 16 strands sealed + summary folio badge
  const tyingP = clamp01((p - 0.06) / 0.84);
  const strandOverlap = 1.12;
  const strandStep = (1 - strandOverlap / CORD_COUNT) / Math.max(1, CORD_COUNT - 1);
  const strandDur = strandOverlap / CORD_COUNT;

  let totalTiedValue = 0;
  let tiedClusters = 0;
  let activeCordX = null;
  let activeCordInfo = null;
  const famTotals = [0, 0, 0, 0];

  CORDS.forEach((cord, idx) => {
    const gapOffset = cord.family * 0.55 * unitStep;
    const x = spanLeft + (idx * unitStep) + gapOffset;
    const cordBottom = yEndBase + (cord.lengthFactor - 0.99) * 52;
    const sagAtX = 4 * ((x - spanLeft) / Math.max(1, spanRight - spanLeft)) * (1 - ((x - spanLeft) / Math.max(1, spanRight - spanLeft))) * 8;
    const yStart = yCord + sagAtX;

    // Strand local progress 0..1 (reaches 1.0 cleanly before p=0.90)
    const sStart = idx * strandStep;
    const localP = clamp01((tyingP - sStart) / strandDur);

    // Subtle decorative family divider knot on the primary cord between families
    if (cord.localIndex === 0 && cord.family > 0) {
      const divX = x - unitStep * 0.77;
      ctx.save();
      ctx.fillStyle = '#3b2c1e';
      ctx.beginPath();
      ctx.ellipse(divX, yStart - 1, 5.5, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Twisted hanging pendant cord
    drawTwistedCord(x, yStart, cordBottom, compact ? 2.4 : 4.2, cord.base, cord.dark, cord.light, cord.swayOffset * (1 - localP * 0.35));

    // Subsidiary cord branching off mid-strand for census sub-notes
    if (cord.hasAux && !compact) {
      const auxTop = yStart + 38;
      const auxBot = bandY[1] + 24;
      const auxX = x + 22;
      ctx.save();
      ctx.strokeStyle = cord.dark;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x + 2, auxTop);
      ctx.quadraticCurveTo(auxX, auxTop + 12, auxX, auxBot);
      ctx.stroke();
      ctx.restore();
      const auxScale = smooth((localP - 0.55) / 0.35);
      if (auxScale > 0.02) {
        drawKnotCluster(auxX, bandY[0] + 18, 2, 1, auxScale, '#6e5232', '#3d2a16', '#b6905c', 0);
        drawKnotCluster(auxX, bandY[1] - 4, Math.min(5, Math.floor(cord.auxValue / 10)), 2, auxScale, '#6e5232', '#3d2a16', '#b6905c', 0);
      }
    }

    // Top mounting hitch knot
    drawHitch(x, yStart, cord.base, cord.dark);

    // Bottom frayed wool tassel
    drawTassel(x, cordBottom, cord.base, cord.dark, cord.light);

    // Tie each decimal cluster (hundreds -> tens -> units)
    const bandReveals = [
      smooth(localP / 0.36),
      smooth((localP - 0.28) / 0.36),
      smooth((localP - 0.56) / 0.38),
    ];

    const isActiveStrand = localP > 0.02 && localP < 0.99;
    if (isActiveStrand) {
      activeCordX = x;
      activeCordInfo = {
        family: FAMILIES[cord.family].name.toUpperCase(),
        value: cord.value,
        yStart,
        cordBottom,
      };
    }

    for (let b = 0; b < 3; b++) {
      const kScale = bandReveals[b];
      if (kScale > 0.02) {
        const pulse = kScale > 0.05 && kScale < 0.98 ? Math.sin(kScale * Math.PI) : 0;
        drawKnotCluster(x, bandY[b], cord.digits[b], b, kScale, cord.base, cord.dark, cord.light, pulse);
      }
      if (kScale >= 0.45) {
        tiedClusters += 1;
      }
    }

    // Accumulate tallied census figure proportionally as clusters lock in
    const partialVal =
      cord.digits[0] * 100 * (bandReveals[0] >= 0.35 ? 1 : 0) +
      cord.digits[1] * 10 * (bandReveals[1] >= 0.35 ? 1 : 0) +
      cord.digits[2] * (bandReveals[2] >= 0.35 ? 1 : 0);

    famTotals[cord.family] += partialVal;
    totalTiedValue += partialVal;

    // Decoded numeral stamped quietly underneath tassel once strand completes
    if (!compact && localP > 0.65) {
      const alpha = smooth((localP - 0.65) / 0.35);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = cord.dark;
      ctx.font = '700 11.5px "Mona Sans Var", "Inter Var", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(cord.value), x, cordBottom + 28);
      ctx.restore();
    }
  });

  // Draw active strand caliper highlight during mid-census
  if (!compact && activeCordX !== null && activeCordInfo) {
    drawActiveIndicator(
      activeCordX,
      activeCordInfo.yStart,
      activeCordInfo.cordBottom,
      activeCordInfo.family,
      String(activeCordInfo.value)
    );
  }

  // Update DOM editorial readouts
  if (p < 0.08) {
    phaseEl.textContent = 'Bare Loom';
  } else if (p < 0.92) {
    phaseEl.textContent = 'Tying Strands';
  } else {
    phaseEl.textContent = 'Full Record';
  }

  knotsEl.textContent = `${tiedClusters} / ${TOTAL_CLUSTERS}`;
  totalEl.textContent = totalTiedValue.toLocaleString('en-US');
  famTotals.forEach((ft, i) => {
    famEls[i].textContent = ft.toLocaleString('en-US');
  });

  const stampAlpha = smooth((p - 0.88) / 0.12);
  stampEl.style.opacity = stampAlpha.toFixed(3);
  fillEl.style.width = `${(p * 100).toFixed(2)}%`;
}

async function init() {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  resize();
  window.addEventListener('resize', () => {
    resize();
    render(proxy.p);
  });

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proxy = { p: prefersReduced ? 1 : 0 };
  render(proxy.p);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: prefersReduced ? false : SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}

init();
