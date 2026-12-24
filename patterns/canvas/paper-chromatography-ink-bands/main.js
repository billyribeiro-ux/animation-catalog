/**
 * Paper Chromatography Ink Bands.
 *
 * Three black marker dots spotted on cellulose filter paper separate as a translucent
 * solvent front wicks upward through a glass developing chamber. Each dye climbs at its
 * own retention factor (Rf) and chalks its value on a slate lab ruler beside the strip.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 6.4; // seconds for one complete separation cycle
const STAGE_RISE = 0.85; // seconds when capillary rise begins
const STAGE_RESOLVED = 2.65; // seconds when solvent front reaches 1.00 and bands resolve
const STAGE_RESET = 5.1; // seconds when a fresh spotted strip fades in
const BANDS = [
  { name: 'Cyan', rf: 0.86, color: '#0d98ba', deep: '#075c73' },
  { name: 'Amber', rf: 0.62, color: '#e59a1a', deep: '#a36407' },
  { name: 'Magenta', rf: 0.39, color: '#d92b7a', deep: '#8a144b' },
  { name: 'Indigo', rf: 0.18, color: '#3b3c9e', deep: '#1e1f61' },
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const frontEl = document.querySelector('[data-front]');
const stageEl = document.querySelector('[data-stage]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;

// Pre-bake subtle cellulose paper fiber tile once at startup.
const paperTile = document.createElement('canvas');
paperTile.width = 96;
paperTile.height = 96;
{
  const pctx = paperTile.getContext('2d');
  pctx.fillStyle = '#fbf9f4';
  pctx.fillRect(0, 0, 96, 96);
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 240; i++) {
    const x = rand() * 96;
    const y = rand() * 96;
    const len = 3 + rand() * 7;
    const ang = rand() * Math.PI;
    pctx.strokeStyle = rand() > 0.5 ? 'rgba(180, 170, 152, 0.14)' : 'rgba(255, 255, 255, 0.45)';
    pctx.lineWidth = 0.8;
    pctx.beginPath();
    pctx.moveTo(x, y);
    pctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    pctx.stroke();
  }
}
const paperPattern = ctx.createPattern(paperTile, 'repeat');

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(320, rect.width || window.innerWidth);
  height = Math.max(200, rect.height || window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawBandBlob(x, y, rx, ry, color, deep, alpha) {
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  // Outer feathered dye edge.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Slightly denser lower-center core typical of paper chromatography.
  ctx.globalAlpha = clamp(alpha * 0.55, 0, 1);
  ctx.fillStyle = deep;
  ctx.beginPath();
  ctx.ellipse(x, y + ry * 0.15, rx * 0.72, ry * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function draw(t) {
  const resetBlend = smoothstep(STAGE_RESET, CYCLE - 0.15, t);
  const progress =
    t < STAGE_RISE
      ? lerp(0.0, 0.04, t / STAGE_RISE)
      : t < STAGE_RESOLVED
      ? lerp(0.04, 1.0, smoothstep(STAGE_RISE, STAGE_RESOLVED, t))
      : 1.0;
  const effectiveProgress = progress * (1 - resetBlend);
  const resolvedAlpha = smoothstep(STAGE_RESOLVED - 0.15, STAGE_RESOLVED + 0.35, t) * (1 - resetBlend);

  // Update DOM readout.
  frontEl.textContent = `${(effectiveProgress * 120).toFixed(1)} mm`;
  if (effectiveProgress < 0.12) stageEl.textContent = 'Spotted';
  else if (resolvedAlpha < 0.5) stageEl.textContent = 'Rising Front';
  else stageEl.textContent = 'Resolved';

  // --- Studio lab background ----------------------------------------------------------------
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#f3efe6');
  bg.addColorStop(0.55, '#ece6da');
  bg.addColorStop(1, '#dfd7c8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const scale = Math.min(width / 1280, height / 720);
  const benchY = height * 0.88;

  // Subtle architectural lab grid behind the chamber.
  ctx.strokeStyle = 'rgba(25, 28, 32, 0.045)';
  ctx.lineWidth = 1;
  const gridStep = 40 * scale;
  for (let gx = Math.round(width * 0.38); gx < width; gx += gridStep) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, benchY);
    ctx.stroke();
  }
  for (let gy = gridStep; gy < benchY; gy += gridStep) {
    ctx.beginPath();
    ctx.moveTo(width * 0.38, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Lab bench surface.
  ctx.fillStyle = '#d6cebf';
  ctx.fillRect(0, benchY, width, height - benchY);
  ctx.fillStyle = 'rgba(25, 28, 32, 0.14)';
  ctx.fillRect(0, benchY, width, 1.5);

  // --- Chamber & strip geometry (anchored right-center, clear of left copy) -----------------
  const chamberCx = width * (width < 900 ? 0.65 : 0.59);
  const chamberW = 290 * scale;
  const chamberTop = height * 0.11;
  const chamberBot = benchY - 6 * scale;
  const chamberLeft = chamberCx - chamberW / 2;

  const stripW = 216 * scale;
  const stripLeft = chamberCx - stripW / 2;
  const stripTop = chamberTop + 26 * scale;
  const stripBot = chamberBot - 16 * scale;

  const solventPoolTop = chamberBot - 44 * scale;
  const originY = chamberBot - 78 * scale;
  const frontMaxY = stripTop + 48 * scale;
  const travelSpan = originY - frontMaxY;
  const currentFrontY = originY - effectiveProgress * travelSpan;

  // Shadow under glass chamber.
  ctx.fillStyle = 'rgba(25, 28, 32, 0.12)';
  ctx.beginPath();
  ctx.ellipse(chamberCx, benchY + 2 * scale, chamberW * 0.52, 8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glass chamber back wall.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.beginPath();
  ctx.roundRect(chamberLeft, chamberTop, chamberW, chamberBot - chamberTop, [4 * scale, 4 * scale, 16 * scale, 16 * scale]);
  ctx.fill();

  // Glass suspension rod & brass clips at top of chamber.
  ctx.fillStyle = '#c5cdd4';
  ctx.fillRect(chamberLeft - 14 * scale, chamberTop + 18 * scale, chamberW + 28 * scale, 7 * scale);
  ctx.strokeStyle = 'rgba(25, 28, 32, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(chamberLeft - 14 * scale, chamberTop + 18 * scale, chamberW + 28 * scale, 7 * scale);

  // --- Cellulose filter paper strip ---------------------------------------------------------
  ctx.save();
  ctx.beginPath();
  ctx.rect(stripLeft, stripTop, stripW, stripBot - stripTop);
  ctx.clip();

  // Dry cream filter paper.
  ctx.fillStyle = paperPattern || '#fbf9f4';
  ctx.fillRect(stripLeft, stripTop, stripW, stripBot - stripTop);

  // Dampened solvent-wicked zone rising from the bottom of the strip up to currentFrontY.
  const wetGrad = ctx.createLinearGradient(0, currentFrontY, 0, stripBot);
  wetGrad.addColorStop(0, 'rgba(176, 198, 206, 0.34)');
  wetGrad.addColorStop(0.12, 'rgba(188, 206, 212, 0.22)');
  wetGrad.addColorStop(1, 'rgba(150, 184, 196, 0.34)');

  ctx.beginPath();
  ctx.moveTo(stripLeft, stripBot);
  ctx.lineTo(stripLeft, currentFrontY);
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const wx = stripLeft + u * stripW;
    const wave = Math.sin(u * Math.PI * 5 + effectiveProgress * 6) * 2.6 * scale + Math.cos(u * Math.PI * 3) * 1.4 * scale;
    ctx.lineTo(wx, currentFrontY + wave);
  }
  ctx.lineTo(stripLeft + stripW, stripBot);
  ctx.closePath();
  ctx.fillStyle = wetGrad;
  ctx.fill();

  // Crisp capillary meniscus edge at the rising solvent front.
  ctx.strokeStyle = 'rgba(14, 111, 140, 0.58)';
  ctx.lineWidth = 1.6 * scale;
  ctx.setLineDash([5 * scale, 4 * scale]);
  ctx.beginPath();
  ctx.moveTo(stripLeft + 4 * scale, currentFrontY);
  ctx.lineTo(stripLeft + stripW - 4 * scale, currentFrontY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Pencil origin baseline across the strip.
  ctx.strokeStyle = 'rgba(65, 68, 74, 0.45)';
  ctx.lineWidth = 1.2 * scale;
  ctx.beginPath();
  ctx.moveTo(stripLeft + 6 * scale, originY);
  ctx.lineTo(stripLeft + stripW - 6 * scale, originY);
  ctx.stroke();

  // Three parallel marker lanes on the filter paper.
  const laneXs = [chamberCx - 64 * scale, chamberCx, chamberCx + 64 * scale];
  const laneBias = [0.98, 1.0, 1.02];

  // Unseparated black marker dots fade as their pigments lift away.
  const blackRemain = 1 - smoothstep(0.05, 0.48, effectiveProgress);
  laneXs.forEach((lx) => {
    if (blackRemain > 0.02) {
      ctx.save();
      ctx.globalAlpha = blackRemain * 0.94;
      ctx.fillStyle = '#16171c';
      ctx.beginPath();
      ctx.ellipse(lx, originY, (12 + (1 - blackRemain) * 4) * scale, (10 + (1 - blackRemain) * 5) * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Faint pencil cross & residual carbon smudge left at the origin.
      ctx.fillStyle = 'rgba(35, 37, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(lx, originY, 9 * scale, 4 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Separated colour bands climbing with the solvent front.
  if (effectiveProgress > 0.03) {
    const appear = smoothstep(0.03, 0.22, effectiveProgress);
    const separation = smoothstep(0.18, 0.92, effectiveProgress);

    laneXs.forEach((lx, laneIdx) => {
      BANDS.forEach((band, bIdx) => {
        const rfPos = band.rf * laneBias[laneIdx];
        const bandY = originY - effectiveProgress * travelSpan * rfPos;
        // Bands start stretched vertically while migrating, then compact into crisp horizontal bands.
        const rx = lerp(11, 23, separation) * scale;
        const ry = lerp(16 + bIdx * 2, 11.5, separation) * scale;
        // Subtle vertical tail while moving.
        if (separation < 0.85) {
          drawBandBlob(lx, bandY + ry * 0.65, rx * 0.72, ry * 1.15, band.color, band.deep, appear * (1 - separation) * 0.36);
        }
        drawBandBlob(lx, bandY, rx, ry, band.color, band.deep, appear * 0.86);
      });
    });
  }

  ctx.restore(); // end paper strip clip

  // Paper strip border & brass binder clips.
  ctx.strokeStyle = 'rgba(25, 28, 32, 0.18)';
  ctx.lineWidth = 1.2 * scale;
  ctx.strokeRect(stripLeft, stripTop, stripW, stripBot - stripTop);

  [-68, 68].forEach((offset) => {
    ctx.fillStyle = '#b98b3e';
    ctx.beginPath();
    ctx.roundRect(chamberCx + offset * scale - 9 * scale, chamberTop + 14 * scale, 18 * scale, 19 * scale, 3 * scale);
    ctx.fill();
    ctx.strokeStyle = '#73531d';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // Translucent solvent pool at bottom of chamber (in front of paper bottom edge).
  const poolGrad = ctx.createLinearGradient(0, solventPoolTop, 0, chamberBot);
  poolGrad.addColorStop(0, 'rgba(130, 192, 208, 0.34)');
  poolGrad.addColorStop(1, 'rgba(84, 152, 174, 0.48)');
  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.roundRect(chamberLeft + 3 * scale, solventPoolTop, chamberW - 6 * scale, chamberBot - solventPoolTop - 2 * scale, [0, 0, 14 * scale, 14 * scale]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(14, 111, 140, 0.45)';
  ctx.lineWidth = 1.5 * scale;
  ctx.beginPath();
  ctx.moveTo(chamberLeft + 4 * scale, solventPoolTop);
  ctx.lineTo(chamberLeft + chamberW - 4 * scale, solventPoolTop);
  ctx.stroke();

  // Glass chamber outer contour & specular reflection.
  ctx.strokeStyle = 'rgba(42, 54, 66, 0.42)';
  ctx.lineWidth = 2.2 * scale;
  ctx.beginPath();
  ctx.roundRect(chamberLeft, chamberTop, chamberW, chamberBot - chamberTop, [4 * scale, 4 * scale, 16 * scale, 16 * scale]);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.fillRect(chamberLeft + 10 * scale, chamberTop + 16 * scale, 7 * scale, chamberBot - chamberTop - 36 * scale);

  // --- Right-side chalkboard lab slate for chalked Rf values --------------------------------
  const slateX = chamberLeft + chamberW + 28 * scale;
  const slateW = Math.min(206 * scale, width - slateX - 24 * scale);
  const slateTop = frontMaxY - 34 * scale;
  const slateBot = originY + 26 * scale;

  if (slateW > 110 * scale) {
    ctx.fillStyle = '#20262c';
    ctx.beginPath();
    ctx.roundRect(slateX, slateTop, slateW, slateBot - slateTop, 10 * scale);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Chalkboard header.
    ctx.fillStyle = 'rgba(241, 237, 228, 0.55)';
    ctx.font = `600 ${Math.round(10 * scale)}px "Inter Var", sans-serif`;
    ctx.fillText('RETENTION FACTOR', slateX + 16 * scale, slateTop + 20 * scale);

    // Origin tick & chalked 0.00 label.
    ctx.strokeStyle = 'rgba(241, 237, 228, 0.25)';
    ctx.setLineDash([3 * scale, 4 * scale]);
    ctx.beginPath();
    ctx.moveTo(stripLeft + stripW, originY);
    ctx.lineTo(slateX + 12 * scale, originY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(241, 237, 228, 0.65)';
    ctx.font = `500 ${Math.round(12 * scale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText('ORIGIN · 0.00', slateX + 16 * scale, originY + 4 * scale);

    // Live solvent front leader line & Rf 1.00 marker.
    if (effectiveProgress > 0.08) {
      ctx.strokeStyle = 'rgba(14, 111, 140, 0.72)';
      ctx.lineWidth = 1.4 * scale;
      ctx.setLineDash([4 * scale, 4 * scale]);
      ctx.beginPath();
      ctx.moveTo(stripLeft + stripW, currentFrontY);
      ctx.lineTo(slateX + 12 * scale, currentFrontY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#7ad4ea';
      ctx.font = `600 ${Math.round(12 * scale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText(
        resolvedAlpha > 0.4 ? 'FRONT  · 1.00' : `FRONT  · ${(effectiveProgress * 120).toFixed(0)}mm`,
        slateX + 16 * scale,
        currentFrontY + 4 * scale
      );
    }

    // Chalked Rf callouts beside each resolved colour band.
    BANDS.forEach((band, idx) => {
      const bandY = originY - effectiveProgress * travelSpan * band.rf;
      const showBand = smoothstep(0.55 + idx * 0.07, 0.92, effectiveProgress) * (1 - resetBlend);
      if (showBand < 0.04) return;

      ctx.save();
      ctx.globalAlpha = showBand;

      // Dashed coloured leader from band right edge to slate.
      ctx.strokeStyle = band.color;
      ctx.lineWidth = 1.5 * scale;
      ctx.setLineDash([3 * scale, 3 * scale]);
      ctx.beginPath();
      ctx.moveTo(chamberCx + 88 * scale, bandY);
      ctx.lineTo(slateX + 12 * scale, bandY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Swatch dot.
      ctx.fillStyle = band.color;
      ctx.beginPath();
      ctx.arc(slateX + 22 * scale, bandY, 5.5 * scale, 0, Math.PI * 2);
      ctx.fill();

      // Chalked Rf text.
      ctx.fillStyle = '#f4f0e6';
      ctx.font = `600 ${Math.round(13.5 * scale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText(`Rf ${band.rf.toFixed(2)}`, slateX + 35 * scale, bandY + 4.5 * scale);

      ctx.fillStyle = 'rgba(244, 240, 230, 0.62)';
      ctx.font = `500 ${Math.round(11 * scale)}px "Inter Var", sans-serif`;
      ctx.fillText(band.name, slateX + 114 * scale, bandY + 4 * scale);

      ctx.restore();
    });
  }
}

resize();
window.addEventListener('resize', () => {
  resize();
  if (reduced) draw(STAGE_RESOLVED + 0.5);
});

// Paint synchronously so the first frame is always populated.
draw(reduced ? STAGE_RESOLVED + 0.5 : 0.15);

if (!reduced) {
  let startTime = 0;
  const tick = (now) => {
    if (!startTime) startTime = now;
    const elapsed = ((now - startTime) / 1000) % CYCLE;
    draw(elapsed);
    requestAnimationFrame(tick);
  };
  document.fonts.ready.then(() => {
    startTime = performance.now();
    requestAnimationFrame(tick);
  });
}
