/**
 * Page folds to paper plane.
 * Clicking the broadsheet trigger switches to a 2D-canvas origami simulation that folds
 * the newsprint sheet through crisp 3D-projected creases (corner flaps, wing folds, center
 * valley) into a dart paper plane, then flies it along a rising curve into the top-right
 * corner while revealing the sky-blue next page underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TOTAL_DURATION = 1.92; // seconds from click to plane resting in the top-right corner
const FOLD_SPLIT = 0.7; // normalized progress where folding completes and flight begins
const PLANE_REST_X = 0.895; // final resting horizontal viewport fraction
const PLANE_REST_Y = 0.125; // final resting vertical viewport fraction
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const newsprintEl = document.querySelector('[data-newsprint]');
const foldBtn = document.querySelector('.fold-trigger');
const unfoldBtn = document.querySelector('[data-unfold]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

let width = 1280;
let height = 720;
let dpr = 1;
let isFolded = false;
const anim = { t: 0 };

// Preload the two photographs so the origami canvas draws real newsprint imagery
const photoMain = new Image();
photoMain.src = '/assets/depth-color.jpg';
const photoSide = new Image();
photoSide.src = '/assets/abstract-05.jpg';

// Offscreen newsprint texture rendered once per resize
const sheetCanvas = document.createElement('canvas');
const sheetCtx = sheetCanvas.getContext('2d');

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function paintSheetTexture() {
  sheetCanvas.width = width;
  sheetCanvas.height = height;
  const g = sheetCtx;

  // Newsprint stock
  g.fillStyle = '#f2ece0';
  g.fillRect(0, 0, width, height);

  // Subtle vertical column rules & masthead
  const padX = Math.round(width * 0.05);
  const padY = Math.round(height * 0.048);

  g.strokeStyle = '#181714';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(padX, padY + 46);
  g.lineTo(width - padX, padY + 46);
  g.moveTo(padX, padY + 51);
  g.lineTo(width - padX, padY + 51);
  g.stroke();

  g.fillStyle = '#181714';
  g.font = '700 34px "Lora Var", Georgia, serif';
  g.textAlign = 'center';
  g.fillText('THE MORNING DISPATCH', width * 0.5, padY + 34);

  // Left column headline + large photo
  g.textAlign = 'left';
  g.fillStyle = '#8c3d22';
  g.font = '700 11px "Inter Var", sans-serif';
  g.fillText('AVIATION & WEATHER', padX, padY + 84);

  g.fillStyle = '#181714';
  g.font = '700 42px "Lora Var", Georgia, serif';
  g.fillText('Trade winds lift early', padX, padY + 130);
  g.fillText('mail across the channel', padX, padY + 176);

  const col1W = Math.round(width * 0.37);
  if (photoMain.complete && photoMain.naturalWidth > 0) {
    g.drawImage(photoMain, padX, padY + 206, col1W, Math.round(height * 0.35));
  } else {
    g.fillStyle = '#4e6775';
    g.fillRect(padX, padY + 206, col1W, Math.round(height * 0.35));
  }
  g.strokeStyle = 'rgba(24,23,20,0.28)';
  g.lineWidth = 1;
  g.strokeRect(padX, padY + 206, col1W, Math.round(height * 0.35));

  // Middle column text blocks + secondary photo
  const col2X = padX + col1W + 34;
  const col2W = Math.round(width * 0.26);
  g.fillStyle = '#181714';
  g.font = '700 20px "Lora Var", Georgia, serif';
  g.fillText('Paper routes yield to', col2X, padY + 96);
  g.fillText('high-altitude relays', col2X, padY + 122);

  g.fillStyle = 'rgba(24,23,20,0.45)';
  for (let row = 0; row < 8; row++) {
    const rw = row === 7 ? col2W * 0.65 : col2W;
    g.fillRect(col2X, padY + 144 + row * 16, rw, 5);
  }

  if (photoSide.complete && photoSide.naturalWidth > 0) {
    g.drawImage(photoSide, col2X, padY + 296, col2W, Math.round(height * 0.22));
  } else {
    g.fillStyle = '#8b775c';
    g.fillRect(col2X, padY + 296, col2W, Math.round(height * 0.22));
  }

  // Right column briefs
  const col3X = col2X + col2W + 34;
  const col3W = width - padX - col3X;
  g.fillStyle = 'rgba(24,23,20,0.35)';
  for (let b = 0; b < 3; b++) {
    const by = padY + 86 + b * 96;
    g.fillStyle = '#181714';
    g.fillRect(col3X, by, col3W * 0.72, 9);
    g.fillStyle = 'rgba(24,23,20,0.35)';
    g.fillRect(col3X, by + 20, col3W, 5);
    g.fillRect(col3X, by + 34, col3W * 0.88, 5);
    g.fillRect(col3X, by + 48, col3W * 0.76, 5);
  }

  // Crease guide lines
  g.strokeStyle = 'rgba(24,23,20,0.22)';
  g.setLineDash([8, 7]);
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(width * 0.5, 0);
  g.lineTo(width * 0.5, height);
  g.moveTo(width * 0.5, 0);
  g.lineTo(0, height * 0.78);
  g.moveTo(width * 0.5, 0);
  g.lineTo(width, height * 0.78);
  g.stroke();
  g.setLineDash([]);
}

function drawPolygon(pts, fill, stroke, shadowAlpha = 0) {
  ctx.save();
  if (shadowAlpha > 0) {
    ctx.shadowColor = `rgba(12, 34, 52, ${shadowAlpha.toFixed(3)})`;
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 14;
  }
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawTexturedPoly(pts, shade = 0, shadowAlpha = 0) {
  ctx.save();
  if (shadowAlpha > 0) {
    ctx.shadowColor = `rgba(12, 34, 52, ${shadowAlpha.toFixed(3)})`;
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 16;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fillStyle = '#e7dfd0';
    ctx.fill();
    ctx.shadowColor = 'transparent';
  }
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(sheetCanvas, 0, 0, width, height);
  if (shade !== 0) {
    ctx.fillStyle = shade > 0 ? `rgba(24, 22, 18, ${shade.toFixed(3)})` : `rgba(255, 252, 244, ${(-shade).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(24, 23, 20, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawPaperPlane(cx, cy, scale, angleRad, flightT) {
  // Dotted airmail flight trail behind the plane
  if (flightT > 0.04) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.55 * Math.min(1, flightT * 1.4)).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(width * 0.52, height * 0.56);
    ctx.quadraticCurveTo(width * 0.68, height * 0.28, cx - Math.cos(angleRad) * 34 * scale, cy - Math.sin(angleRad) * 34 * scale);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  ctx.scale(scale, scale);

  // Soft cast shadow on the sky beneath
  ctx.save();
  ctx.translate(10, 26);
  ctx.fillStyle = 'rgba(14, 42, 66, 0.16)';
  ctx.beginPath();
  ctx.moveTo(150, 0);
  ctx.lineTo(-125, -74);
  ctx.lineTo(-86, 0);
  ctx.lineTo(-125, 74);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Left upper wing (warm newsprint ivory)
  drawPolygon(
    [
      [150, 0],
      [-125, -76],
      [-86, -12],
    ],
    '#f5efe3',
    'rgba(24, 23, 20, 0.28)'
  );

  // Inner fuselage keel (shaded paper fold)
  drawPolygon(
    [
      [150, 0],
      [-86, -12],
      [-104, 18],
    ],
    '#d6cdbc',
    'rgba(24, 23, 20, 0.26)'
  );

  // Deep underside crease
  drawPolygon(
    [
      [150, 0],
      [-104, 18],
      [-76, 6],
    ],
    '#bfb5a2',
    'rgba(24, 23, 20, 0.24)'
  );

  // Right lower wing (lit paper)
  drawPolygon(
    [
      [150, 0],
      [-76, 6],
      [-118, 76],
    ],
    '#ebe3d3',
    'rgba(24, 23, 20, 0.28)'
  );

  // Subtle printed newsprint masthead lines on the upper wing
  ctx.strokeStyle = 'rgba(24, 23, 20, 0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-20, -28);
  ctx.lineTo(-92, -52);
  ctx.moveTo(-28, -19);
  ctx.lineTo(-84, -38);
  ctx.stroke();

  ctx.restore();
}

function render(t) {
  ctx.clearRect(0, 0, width, height);

  if (t <= 0.001) {
    newsprintEl.style.visibility = 'visible';
    newsprintEl.style.pointerEvents = 'auto';
    return;
  }

  // Hide flat DOM newsprint once the origami canvas takes over
  newsprintEl.style.visibility = 'hidden';
  newsprintEl.style.pointerEvents = 'none';

  const cx = width * 0.5;
  const cy = height * 0.5;

  // Stage 1 (0 -> 0.44): Top corners fold inward to the center spine (classic origami step 1)
  // Stage 2 (0.44 -> 0.70): Wings fold inward again & sheet narrows into a sleek paper plane
  // Stage 3 (0.70 -> 1.00): Plane banks, lifts off, and flies smoothly to the top-right corner
  if (t < FOLD_SPLIT) {
    const foldP = t / FOLD_SPLIT;
    const s1 = easeInOutCubic(clamp01(foldP / 0.58));
    const s2 = easeInOutCubic(clamp01((foldP - 0.42) / 0.58));

    // Scale sheet slightly inward as it lifts off the sky-blue page
    const margin = lerp(0, 54, s1) + lerp(0, 60, s2);
    const left = margin;
    const right = width - margin;
    const top = margin * 0.55;
    const bottom = height - margin * 0.75;
    const midX = cx;

    // Hinge points along the left & right edges for corner fold
    const hingeY = lerp(top + (bottom - top) * 0.62, top + (bottom - top) * 0.76, s1);

    // Remaining flat base pentagon of the newsprint sheet
    const basePts = [
      [midX, top],
      [right, hingeY],
      [lerp(right, midX + (right - midX) * 0.36, s2), bottom],
      [lerp(left, midX - (midX - left) * 0.36, s2), bottom],
      [left, hingeY],
    ];
    drawTexturedPoly(basePts, s2 * 0.06, 0.24);

    // Left corner flap folding across the diagonal (midX, top) -> (left, hingeY)
    const lx0 = left;
    const ly0 = top;
    // Reflected point of top-left corner across the fold crease lands near the center spine
    const lxFolded = midX - lerp(0, 12, s2);
    const lyFolded = lerp(top + (hingeY - top) * 0.82, bottom - 28, s2);
    const lxTip = lerp(lx0, lxFolded, s1);
    const lyTip = lerp(ly0, lyFolded, s1) - Math.sin(s1 * Math.PI) * 52;

    if (s1 < 0.5) {
      drawTexturedPoly(
        [
          [midX, top],
          [lxTip, lyTip],
          [left, hingeY],
        ],
        s1 * 0.14,
        0.16
      );
    } else {
      // Back side of newsprint paper visible as flap folds over
      const backShade = lerp(0.18, 0.04, (s1 - 0.5) * 2);
      drawPolygon(
        [
          [midX, top],
          [lxTip, lyTip],
          [left, hingeY],
        ],
        `rgb(${Math.round(234 - backShade * 40)}, ${Math.round(227 - backShade * 40)}, ${Math.round(213 - backShade * 40)})`,
        'rgba(24, 23, 20, 0.26)',
        0.2
      );
    }

    // Right corner flap folding across (midX, top) -> (right, hingeY)
    const rx0 = right;
    const ry0 = top;
    const rxFolded = midX + lerp(0, 12, s2);
    const ryFolded = lerp(top + (hingeY - top) * 0.82, bottom - 28, s2);
    const rxTip = lerp(rx0, rxFolded, s1);
    const ryTip = lerp(ry0, ryFolded, s1) - Math.sin(s1 * Math.PI) * 52;

    if (s1 < 0.5) {
      drawTexturedPoly(
        [
          [midX, top],
          [right, hingeY],
          [rxTip, ryTip],
        ],
        s1 * 0.14,
        0.16
      );
    } else {
      const backShade = lerp(0.24, 0.08, (s1 - 0.5) * 2);
      drawPolygon(
        [
          [midX, top],
          [right, hingeY],
          [rxTip, ryTip],
        ],
        `rgb(${Math.round(226 - backShade * 40)}, ${Math.round(219 - backShade * 40)}, ${Math.round(205 - backShade * 40)})`,
        'rgba(24, 23, 20, 0.26)',
        0.2
      );
    }

    // Second origami step: outer wing edges fold inward toward the spine
    if (s2 > 0.05) {
      const wingSpread = lerp((right - left) * 0.44, (right - left) * 0.2, s2);
      const noseY = lerp(top, cy - 175, s2);
      const tailY = lerp(bottom, cy + 165, s2);

      // Left folded dart wing
      drawPolygon(
        [
          [midX, noseY],
          [midX - wingSpread, tailY],
          [midX - wingSpread * 0.22, tailY - 26],
        ],
        '#f4eee2',
        'rgba(24, 23, 20, 0.28)',
        0.18 * s2
      );

      // Right folded dart wing
      drawPolygon(
        [
          [midX, noseY],
          [midX + wingSpread * 0.22, tailY - 26],
          [midX + wingSpread, tailY],
        ],
        '#e6dece',
        'rgba(24, 23, 20, 0.28)',
        0.18 * s2
      );
    }

    // Crisp center valley crease shadow
    ctx.save();
    ctx.strokeStyle = `rgba(24, 23, 20, ${(0.25 + s1 * 0.35).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(midX, top);
    ctx.lineTo(midX, bottom);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Stage 3: Paper plane lifts off from center and flies to the top-right corner
  const flightRaw = clamp01((t - FOLD_SPLIT) / (1 - FOLD_SPLIT));
  const flight = easeOutCubic(flightRaw);

  const startX = width * 0.5;
  const startY = height * 0.5;
  const ctrlX = width * 0.67;
  const ctrlY = height * 0.24;
  const endX = width * PLANE_REST_X;
  const endY = height * PLANE_REST_Y;

  // Quadratic Bezier position
  const inv = 1 - flight;
  const px = inv * inv * startX + 2 * inv * flight * ctrlX + flight * flight * endX;
  const py = inv * inv * startY + 2 * inv * flight * ctrlY + flight * flight * endY;

  // Tangent angle along the curve (from pointing up -PI/2 toward banking top-right -0.45 rad)
  const dx = 2 * inv * (ctrlX - startX) + 2 * flight * (endX - ctrlX);
  const dy = 2 * inv * (ctrlY - startY) + 2 * flight * (endY - ctrlY);
  const tangent = Math.atan2(dy, dx);
  const startAngle = -Math.PI * 0.5;
  const angle = lerp(startAngle, tangent, Math.min(1, flight * 2.2));

  // Scale shrinks from full folded dart (1.15) to small plane perched at top-right (0.34)
  const scale = lerp(1.15, 0.34, flight);

  drawPaperPlane(px, py, scale, angle, flight);
}

function playTo(target) {
  gsap.killTweensOf(anim);
  isFolded = target > 0.5;
  if (reduced) {
    anim.t = target;
    render(anim.t);
    return;
  }
  gsap.to(anim, {
    t: target,
    duration: target > 0.5 ? TOTAL_DURATION : TOTAL_DURATION * 0.75,
    ease: 'none',
    onUpdate: () => render(anim.t),
  });
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  paintSheetTexture();
  render(anim.t);
}

foldBtn.addEventListener('click', () => {
  if (!isFolded) playTo(1);
});

unfoldBtn.addEventListener('click', () => {
  if (isFolded) playTo(0);
});

photoMain.addEventListener('load', () => {
  paintSheetTexture();
  render(anim.t);
});
photoSide.addEventListener('load', () => {
  paintSheetTexture();
  render(anim.t);
});

window.addEventListener('resize', resize);
document.fonts.ready.then(resize);
resize();
