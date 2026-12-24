/**
 * Carbon Paper Mirror Copy.
 *
 * Rubbing the pointer across a translucent onion-skin top sheet presses waxed purple carbon
 * tissue beneath it, transferring a mirrored reverse-writing copy and building a glossy
 * iridescent pressure sheen where you leaned hardest. Clicking (or rubbing into the lower-left
 * lift tab) peels the onion-skin sheet back to reveal the crisp reverse-writing original.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RUB_RADIUS = 54; // px radius of carbon transfer brush
const SHEEN_DECAY = 0.08; // how slowly pressure sheen relaxes after rubbing
const LIFT_SPEED = 5.4; // spring rate for lifting / lowering the onion-skin sheet
const TRANSFER_GAIN = 0.42; // ink density deposited per stroke sample
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const target = document.querySelector('[data-target]');
const pressureEl = document.querySelector('[data-pressure]');
const statusEl = document.querySelector('[data-status]');
const ctx = canvas.getContext('2d');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;

// Offscreen canvases for the sheet manifold:
// 1. maskCanvas: accumulates rub opacity + pressure sheen intensity
// 2. mirrorTextCanvas: pre-rendered mirrored (reverse-writing) purple carbon original
// 3. grainCanvas: subtle waxed carbon & onion-skin paper fiber texture
const maskCanvas = document.createElement('canvas');
const maskCtx = maskCanvas.getContext('2d');
const sheenCanvas = document.createElement('canvas');
const sheenCtx = sheenCanvas.getContext('2d');
const mirrorCanvas = document.createElement('canvas');
const mirrorCtx = mirrorCanvas.getContext('2d');
const transferCanvas = document.createElement('canvas');
const transferCtx = transferCanvas.getContext('2d');

const sheet = { x: 460, y: 58, w: 720, h: 604 };

const state = {
  pointerX: 0,
  pointerY: 0,
  lastX: null,
  lastY: null,
  inside: false,
  lifted: false,
  liftAmount: 0, // 0 = flat, 0.58 = corner peel, 1 = full sheet lift
  targetLift: 0,
  rubDistance: 0,
  pressure: 0,
  peakPressure: 0,
};

function computeSheetRect() {
  const w = Math.min(width * 0.56, 730);
  const h = Math.min(height * 0.82, 600);
  sheet.w = Math.max(220, Math.round(w));
  sheet.h = Math.max(150, Math.round(h));
  sheet.x = Math.round(width * 0.37);
  sheet.y = Math.round((height - sheet.h) * 0.5);
}

function buildMirrorOriginal() {
  const sw = sheet.w;
  const sh = sheet.h;
  mirrorCanvas.width = sw;
  mirrorCanvas.height = sh;
  mirrorCtx.clearRect(0, 0, sw, sh);

  // Draw authentic reverse-writing purple carbon manuscript (mirrored horizontally!).
  mirrorCtx.save();
  mirrorCtx.translate(sw, 0);
  mirrorCtx.scale(-1, 1);

  // Faint carbon wax dusting over the whole sheet.
  mirrorCtx.fillStyle = 'rgba(72, 26, 132, 0.045)';
  mirrorCtx.fillRect(0, 0, sw, sh);

  // Ruled ledger lines.
  mirrorCtx.strokeStyle = 'rgba(84, 34, 150, 0.16)';
  mirrorCtx.lineWidth = 1;
  const lineGap = Math.max(26, Math.round(sh * 0.068));
  for (let y = Math.round(sh * 0.24); y < sh - 34; y += lineGap) {
    mirrorCtx.beginPath();
    mirrorCtx.moveTo(36, y);
    mirrorCtx.lineTo(sw - 36, y);
    mirrorCtx.stroke();
  }

  // Stamp border box.
  mirrorCtx.strokeStyle = 'rgba(74, 24, 142, 0.52)';
  mirrorCtx.lineWidth = 1.6;
  mirrorCtx.strokeRect(36, 30, sw - 72, Math.round(sh * 0.145));

  // Header & mirrored editorial typewriter copy.
  const titleSize = Math.max(16, Math.round(sw * 0.046));
  const bodySize = Math.max(11, Math.round(sw * 0.025));
  const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';

  mirrorCtx.fillStyle = '#42167f';
  mirrorCtx.font = `700 ${titleSize}px ${mono}`;
  mirrorCtx.fillText('CARBON MANIFOLD № 047', 52, Math.round(sh * 0.11));

  mirrorCtx.fillStyle = '#5a24a6';
  mirrorCtx.font = `600 ${Math.round(bodySize * 0.85)}px ${mono}`;
  mirrorCtx.fillText('REVERSE IMPRESSION · ANILINE VIOLET WAX · DO NOT FOLD', 52, Math.round(sh * 0.15));

  const lines = [
    'PRESS FIRMLY THROUGH THE ONION-SKIN TOP SHEET.',
    'EVERY STROKE TRANSFERS IN MIRRORED VIOLET INK',
    'ONTO THE UNDERLEAF ARCHIVE RECORD BELOW.',
    '',
    'WHERE THE STYLUS LEANS HARDEST, THE WAX COAT',
    'BURNISHES TO AN IRIDESCENT PLUM SHEEN THAT',
    'MARKS THE HAND OF THE ORIGINAL DRAFTSMAN.',
    '',
    'SPECIMEN VERIFIED — DUPLICATE HELD IN VAULT.',
  ];

  mirrorCtx.fillStyle = '#3c1275';
  mirrorCtx.font = `600 ${bodySize}px ${mono}`;
  let ty = Math.round(sh * 0.24) - 6;
  for (const line of lines) {
    if (line) {
      // Slight double-strike carbon bleed for tactile authenticity.
      mirrorCtx.fillStyle = 'rgba(104, 48, 184, 0.28)';
      mirrorCtx.fillText(line, 44, ty + 1);
      mirrorCtx.fillStyle = '#3f157a';
      mirrorCtx.fillText(line, 43, ty);
    }
    ty += lineGap;
  }

  // Mirrored circular archive seal in lower-right (appears lower-left when mirrored!).
  const sx = sw - 110;
  const sy = sh - 92;
  const sr = Math.max(32, Math.round(sw * 0.068));
  mirrorCtx.strokeStyle = 'rgba(78, 26, 148, 0.65)';
  mirrorCtx.lineWidth = 2.2;
  mirrorCtx.beginPath();
  mirrorCtx.arc(sx, sy, sr, 0, Math.PI * 2);
  mirrorCtx.stroke();
  mirrorCtx.beginPath();
  mirrorCtx.arc(sx, sy, sr - 6, 0, Math.PI * 2);
  mirrorCtx.lineWidth = 1;
  mirrorCtx.stroke();
  mirrorCtx.font = `700 ${Math.max(9, Math.round(sr * 0.24))}px ${mono}`;
  mirrorCtx.textAlign = 'center';
  mirrorCtx.fillText('COPY', sx, sy - 4);
  mirrorCtx.fillText('1964', sx, sy + Math.round(sr * 0.34));
  mirrorCtx.textAlign = 'left';

  mirrorCtx.restore();
}

function resetTransferBuffers() {
  maskCanvas.width = sheet.w;
  maskCanvas.height = sheet.h;
  sheenCanvas.width = sheet.w;
  sheenCanvas.height = sheet.h;
  transferCanvas.width = sheet.w;
  transferCanvas.height = sheet.h;
  maskCtx.clearRect(0, 0, sheet.w, sheet.h);
  sheenCtx.clearRect(0, 0, sheet.w, sheet.h);
  transferCtx.clearRect(0, 0, sheet.w, sheet.h);
}

function updateMaskedTransfer() {
  // Composite mirrored reverse-writing text ONLY where the user has rubbed!
  transferCtx.clearRect(0, 0, sheet.w, sheet.h);
  transferCtx.globalCompositeOperation = 'source-over';
  transferCtx.drawImage(mirrorCanvas, 0, 0);
  transferCtx.globalCompositeOperation = 'destination-in';
  transferCtx.drawImage(maskCanvas, 0, 0);
  transferCtx.globalCompositeOperation = 'source-over';
}

function stampRub(lx, ly, pressure) {
  const r = RUB_RADIUS * Math.min(1, sheet.w / 680) * (0.85 + pressure * 0.45);
  // Deposit carbon transfer mask.
  const grad = maskCtx.createRadialGradient(lx, ly, r * 0.12, lx, ly, r);
  const alpha = Math.min(0.85, TRANSFER_GAIN * (0.55 + pressure * 0.75));
  grad.addColorStop(0, `rgba(74, 24, 144, ${alpha})`);
  grad.addColorStop(0.55, `rgba(92, 36, 168, ${alpha * 0.62})`);
  grad.addColorStop(1, 'rgba(92, 36, 168, 0)');
  maskCtx.fillStyle = grad;
  maskCtx.beginPath();
  maskCtx.arc(lx, ly, r, 0, Math.PI * 2);
  maskCtx.fill();

  // Deposit glossy pressure sheen where the user leaned hardest.
  const sr = r * 0.72;
  const sGrad = sheenCtx.createRadialGradient(lx, ly, 2, lx, ly, sr);
  const sAlpha = Math.min(0.75, 0.22 + pressure * 0.5);
  sGrad.addColorStop(0, `rgba(196, 128, 255, ${sAlpha})`);
  sGrad.addColorStop(0.5, `rgba(116, 46, 198, ${sAlpha * 0.45})`);
  sGrad.addColorStop(1, 'rgba(116, 46, 198, 0)');
  sheenCtx.fillStyle = sGrad;
  sheenCtx.beginPath();
  sheenCtx.arc(lx, ly, sr, 0, Math.PI * 2);
  sheenCtx.fill();

  updateMaskedTransfer();
}

function onPointerMove(e) {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const lx = px - sheet.x;
  const ly = py - sheet.y;

  state.inside = true;
  state.pointerX = px;
  state.pointerY = py;

  if (lx >= -20 && lx <= sheet.w + 20 && ly >= -20 && ly <= sheet.h + 20) {
    if (state.lastX === null) {
      state.lastX = lx;
      state.lastY = ly;
      state.pressure = 0.72;
      stampRub(lx, ly, state.pressure);
    } else {
      const dx = lx - state.lastX;
      const dy = ly - state.lastY;
      const dist = Math.hypot(dx, dy);
      state.rubDistance += dist;
      // Slower deliberate rubbing = heavier lean / higher pressure sheen.
      const instantPressure = Math.max(0.35, Math.min(1, 1.05 - dist / 65));
      state.pressure = state.pressure * 0.6 + instantPressure * 0.4;
      state.peakPressure = Math.max(state.peakPressure, state.pressure);

      const steps = Math.max(1, Math.ceil(dist / 10));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        stampRub(state.lastX + dx * t, state.lastY + dy * t, state.pressure);
      }
      state.lastX = lx;
      state.lastY = ly;
    }

    // When rubbed down into the lower-left lift zone after transferring, peel the sheet back
    // so both hover and click reveal the reverse-writing original.
    if (!state.lifted) {
      if (state.rubDistance > 160 && lx < sheet.w * 0.44 && ly > sheet.h * 0.56) {
        state.targetLift = 0.62;
      } else {
        state.targetLift = 0.08;
      }
    }
  }
}

function onPointerLeave() {
  state.inside = false;
  state.lastX = null;
  state.lastY = null;
  if (!state.lifted) state.targetLift = 0;
}

function onClick() {
  state.lifted = !state.lifted;
  state.targetLift = state.lifted ? 0.92 : 0;
  // Ensure there's a rich transfer to admire even if clicked immediately.
  if (state.rubDistance < 40) {
    for (let i = 0; i < 8; i++) {
      stampRub(sheet.w * (0.24 + i * 0.075), sheet.h * (0.34 + Math.sin(i * 0.8) * 0.16), 0.82);
    }
    state.rubDistance = 240;
    state.peakPressure = 0.85;
  }
}

target.addEventListener('pointerenter', onPointerMove);
target.addEventListener('pointermove', onPointerMove);
target.addEventListener('pointerleave', onPointerLeave);
target.addEventListener('click', onClick);

function drawDesk() {
  const bg = ctx.createRadialGradient(
    width * 0.62,
    height * 0.48,
    40,
    width * 0.55,
    height * 0.5,
    width * 0.82
  );
  bg.addColorStop(0, '#f3ede0');
  bg.addColorStop(0.65, '#e8dfd0');
  bg.addColorStop(1, '#d9cebb');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle archival desk mat rule lines.
  ctx.strokeStyle = 'rgba(72, 54, 96, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sheet.x - 24, sheet.y - 16);
  ctx.lineTo(sheet.x + sheet.w + 24, sheet.y - 16);
  ctx.moveTo(sheet.x - 24, sheet.y + sheet.h + 16);
  ctx.lineTo(sheet.x + sheet.w + 24, sheet.y + sheet.h + 16);
  ctx.stroke();
}

function drawTopSheetContent(x, y, w, h) {
  // Translucent cream onion-skin paper base.
  const paperGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  paperGrad.addColorStop(0, 'rgba(252, 249, 241, 0.92)');
  paperGrad.addColorStop(0.55, 'rgba(247, 242, 231, 0.88)');
  paperGrad.addColorStop(1, 'rgba(241, 234, 219, 0.91)');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(x, y, w, h);

  // Faint forward-reading guide text printed on the onion-skin top sheet.
  ctx.save();
  const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';
  const titleSize = Math.max(15, Math.round(w * 0.044));
  const bodySize = Math.max(11, Math.round(w * 0.024));
  const lineGap = Math.max(26, Math.round(h * 0.068));

  ctx.strokeStyle = 'rgba(42, 32, 56, 0.11)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 36, y + 30, w - 72, Math.round(h * 0.145));

  ctx.fillStyle = 'rgba(34, 26, 48, 0.42)';
  ctx.font = `700 ${titleSize}px ${mono}`;
  ctx.fillText('CARBON MANIFOLD № 047', x + 52, y + Math.round(h * 0.11));

  ctx.fillStyle = 'rgba(72, 46, 112, 0.44)';
  ctx.font = `500 ${Math.round(bodySize * 0.84)}px ${mono}`;
  ctx.fillText('ONION-SKIN TOP SHEET · RUB TO TRANSFER BELOW', x + 52, y + Math.round(h * 0.15));

  const lines = [
    'PRESS FIRMLY THROUGH THE ONION-SKIN TOP SHEET.',
    'EVERY STROKE TRANSFERS IN MIRRORED VIOLET INK',
    'ONTO THE UNDERLEAF ARCHIVE RECORD BELOW.',
    '',
    'WHERE THE STYLUS LEANS HARDEST, THE WAX COAT',
    'BURNISHES TO AN IRIDESCENT PLUM SHEEN THAT',
    'MARKS THE HAND OF THE ORIGINAL DRAFTSMAN.',
    '',
    'SPECIMEN VERIFIED — DUPLICATE HELD IN VAULT.',
  ];

  ctx.fillStyle = 'rgba(38, 30, 52, 0.28)';
  ctx.font = `500 ${bodySize}px ${mono}`;
  let ty = y + Math.round(h * 0.24) - 6;
  for (const line of lines) {
    if (line) ctx.fillText(line, x + 43, ty);
    ty += lineGap;
  }

  // Bleed-through of the rubbed purple carbon & mirrored text ONLY where rubbed!
  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.drawImage(maskCanvas, x, y);
  ctx.globalAlpha = 0.92;
  ctx.drawImage(transferCanvas, x, y);
  ctx.restore();

  // Pressure sheen specular highlight on top of rubbed zones.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.72;
  ctx.drawImage(sheenCanvas, x, y);
  ctx.restore();

  // Subtle onion-skin sheet edge border.
  ctx.strokeStyle = 'rgba(68, 52, 92, 0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function render(dt) {
  if (reduced) {
    state.liftAmount = state.targetLift;
  } else {
    state.liftAmount += (state.targetLift - state.liftAmount) * Math.min(1, dt * LIFT_SPEED);
  }
  if (!state.inside) {
    state.pressure = Math.max(0, state.pressure - SHEEN_DECAY * dt);
  }

  // Update status readout.
  const pct = Math.round(Math.max(state.pressure, state.peakPressure * 0.6) * 100);
  pressureEl.textContent = `${pct}% SHEEN`;
  if (state.liftAmount > 0.45) {
    statusEl.textContent = 'MIRROR REVEALED';
  } else if (state.rubDistance > 25) {
    statusEl.textContent = 'CARBON TRANSFER';
  } else {
    statusEl.textContent = 'SHEET DOWN';
  }

  ctx.save();
  ctx.scale(dpr, dpr);

  drawDesk();

  const { x, y, w, h } = sheet;

  // 1. Bottom archival cream backing sheet (with soft desk shadow).
  ctx.save();
  ctx.shadowColor = 'rgba(34, 22, 48, 0.22)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#fbf7ee';
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  // 2. Dark glossy purple carbon tissue peeking slightly askew underneath the top sheet.
  ctx.save();
  ctx.translate(x + w * 0.5, y + h * 0.5);
  ctx.rotate(0.018);
  const carbonGrad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  carbonGrad.addColorStop(0, '#2a124a');
  carbonGrad.addColorStop(0.45, '#3e1a6e');
  carbonGrad.addColorStop(0.72, '#51238f');
  carbonGrad.addColorStop(1, '#230e3d');
  ctx.fillStyle = carbonGrad;
  ctx.fillRect(-w / 2 + 10, -h / 2 - 8, w - 4, h - 4);
  ctx.restore();

  // 3. Revealed cream copy sheet underneath with the transferred mirrored purple original!
  ctx.fillStyle = '#faf5ea';
  ctx.fillRect(x, y, w, h);

  // Crisp full reverse-writing purple carbon original revealed underneath when sheet lifts!
  ctx.save();
  ctx.globalAlpha = 0.94;
  ctx.drawImage(mirrorCanvas, x, y);
  ctx.restore();

  // Rubbed purple carbon wax smudge + glossy burnished pressure sheen on the underleaf.
  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.drawImage(maskCanvas, x, y);
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.82;
  ctx.drawImage(sheenCanvas, x, y);
  ctx.restore();

  // 4. Translucent onion-skin top sheet with diagonal peel from the bottom-left corner!
  const peel = state.liftAmount;
  const foldDist = peel * (w * 0.92 + h * 0.45);
  // Fold line: x_local - y_local = -h + foldDist  =>  goes from bottom-left (0, h) toward top-right!
  const c = -h + foldDist;

  ctx.save();
  // Clip to the unpeeled portion of the top sheet (where lx - ly >= c).
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  if (foldDist <= h) {
    ctx.lineTo(x + Math.max(0, foldDist), y + h);
    ctx.lineTo(x, y + h - Math.max(0, foldDist));
  } else {
    const topX = Math.min(w, foldDist - h);
    const rightY = Math.max(0, h - (foldDist - w));
    if (foldDist <= w) {
      ctx.lineTo(x + foldDist, y + h);
      ctx.lineTo(x + topX, y);
    } else {
      ctx.lineTo(x + w, y + rightY);
      ctx.lineTo(x + topX, y);
    }
  }
  ctx.closePath();
  ctx.clip();

  drawTopSheetContent(x, y, w, h);
  ctx.restore();

  // Draw the curled-back underside of the lifted onion-skin sheet (showing purple carbon backing!).
  if (foldDist > 6) {
    const p1x = foldDist <= h ? x : x + Math.min(w, foldDist - h);
    const p1y = foldDist <= h ? y + h - foldDist : y;
    const p2x = foldDist <= w ? x + foldDist : x + w;
    const p2y = foldDist <= w ? y + h : y + Math.max(0, h - (foldDist - w));

    // Reflect bottom-left corner (x, y + h) across the diagonal fold line (45 deg).
    const cornerX = x + Math.min(w * 0.85, foldDist);
    const cornerY = y + h - Math.min(h * 0.85, foldDist);

    // Cast shadow beneath the lifted flap.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p1x, p1y);
    ctx.lineTo(p2x, p2y);
    ctx.lineTo(cornerX + 18, cornerY + 18);
    ctx.closePath();
    ctx.fillStyle = 'rgba(30, 14, 52, 0.22)';
    ctx.fill();
    ctx.restore();

    // Underside of the curled onion-skin flap (coated with purple carbon sheen!).
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p1x, p1y);
    ctx.lineTo(p2x, p2y);
    ctx.lineTo(cornerX, cornerY);
    ctx.closePath();
    const backGrad = ctx.createLinearGradient(p1x, p1y, cornerX, cornerY);
    backGrad.addColorStop(0, '#5a2b96');
    backGrad.addColorStop(0.55, '#8653c4');
    backGrad.addColorStop(1, '#dfd2ef');
    ctx.fillStyle = backGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(58, 24, 102, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  // Subtle brass stylus / pressure halo at the pointer when hovering the sheet.
  if (state.inside) {
    const haloR = 16 + state.pressure * 18;
    const halo = ctx.createRadialGradient(
      state.pointerX,
      state.pointerY,
      2,
      state.pointerX,
      state.pointerY,
      haloR
    );
    halo.addColorStop(0, 'rgba(130, 52, 224, 0.45)');
    halo.addColorStop(0.6, 'rgba(91, 40, 150, 0.16)');
    halo.addColorStop(1, 'rgba(91, 40, 150, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(state.pointerX, state.pointerY, haloR, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(state.pointerX, state.pointerY, 4.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#5b2896';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.restore();
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = Math.max(320, window.innerWidth);
  height = Math.max(200, window.innerHeight);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  computeSheetRect();
  buildMirrorOriginal();
  resetTransferBuffers();
  render(0);
}

let lastMs = performance.now();
function loop(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  render(dt);
  requestAnimationFrame(loop);
}

resize();
window.addEventListener('resize', resize);
requestAnimationFrame(loop);
