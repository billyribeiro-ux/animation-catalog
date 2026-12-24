/**
 * Infinity mirror recursion shelf: a lit photograph floats between parallel two-way mirrors,
 * receding into an infinite corridor of itself. Dragging the mirror spacing control compresses
 * or dilates the recursive perspective depth in real time while neon edge-light ripples down
 * the chain of reflections.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BOUNCE_COUNT = 18; // number of recursive mirror reflections
const INITIAL_SPACING = 0.08; // starting normalized spacing (0 = compressed, 1 = dilated)
const FOCAL_LENGTH = 540; // perspective focal length in pixels
const RIPPLE_SPEED = 1.8; // radians per second for ambient neon edge-light wave
const GLASS_TINT_DECAY = 0.875; // per-bounce luminance retention through two-way glass
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const track = document.querySelector('[data-track]');
const thumb = document.querySelector('[data-thumb]');
const fill = document.querySelector('[data-fill]');
const spacingReadout = document.querySelector('[data-spacing-readout]');
const depthReadout = document.querySelector('[data-depth-readout]');

const photo = new Image();
photo.src = '/assets/sequence/frame-018.jpg';
let photoReady = false;

let width = 820;
let height = 720;
let dpr = 1;
let spacing = INITIAL_SPACING;
let dragging = false;

const clamp01 = (v) => Math.max(0, Math.min(1, v));

const updateSliderUI = () => {
  const pct = 8 + spacing * 84; // keep thumb neatly inside track ends
  thumb.style.left = `${pct}%`;
  fill.style.width = `${pct}%`;
  const mm = Math.round(10 + spacing * 90);
  spacingReadout.textContent = `${mm} mm`;
  thumb.setAttribute('aria-valuenow', String(mm));
  if (spacing < 0.34) {
    depthReadout.textContent = 'COMPRESSED';
  } else if (spacing < 0.72) {
    depthReadout.textContent = 'BALANCED';
  } else {
    depthReadout.textContent = 'DILATED';
  }
};

const setSpacingFromClientX = (clientX) => {
  const rect = track.getBoundingClientRect();
  const pad = rect.width * 0.08;
  const usable = Math.max(1, rect.width - pad * 2);
  spacing = clamp01((clientX - rect.left - pad) / usable);
  updateSliderUI();
};

const onPointerDown = (e) => {
  dragging = true;
  if (e.target.setPointerCapture) {
    try {
      e.target.setPointerCapture(e.pointerId);
    } catch (_) {
      // ignore synthetic events without active pointerId
    }
  }
  setSpacingFromClientX(e.clientX);
  draw(performance.now() / 1000);
};

const onPointerMove = (e) => {
  if (!dragging) return;
  setSpacingFromClientX(e.clientX);
  draw(performance.now() / 1000);
};

const onPointerUp = () => {
  dragging = false;
};

thumb.addEventListener('pointerdown', onPointerDown);
track.addEventListener('pointerdown', onPointerDown);
window.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', onPointerUp);
window.addEventListener('pointercancel', onPointerUp);

thumb.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    spacing = clamp01(spacing + 0.08);
    updateSliderUI();
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    spacing = clamp01(spacing - 0.08);
    updateSliderUI();
  }
});

// Neon edge color interpolates cyan -> violet -> hot coral down the ripple wave
const neonColor = (wave, alpha) => {
  const t = clamp01(wave);
  let r, g, b;
  if (t < 0.5) {
    const k = t * 2;
    r = Math.round(56 + (184 - 56) * k);
    g = Math.round(242 + (102 - 242) * k);
    b = 255;
  } else {
    const k = (t - 0.5) * 2;
    r = Math.round(184 + (255 - 184) * k);
    g = Math.round(102 + (90 - 102) * k);
    b = Math.round(255 + (146 - 255) * k);
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
};

const draw = (timeSec) => {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // Architectural mirror housing bounds (large, crisp, centered in right stage)
  const boxH = Math.min(height * 0.78, width * 0.74);
  const boxW = boxH * 1.18;
  const cx = width * 0.5;
  const cy = height * 0.48;
  const bx = cx - boxW * 0.5;
  const by = cy - boxH * 0.5;

  // Vanishing point offset to upper-right so the recursive corridor of photographs cascades diagonally
  // instead of being occluded behind the frontmost frame.
  const vpX = bx + boxW * 0.78;
  const vpY = by + boxH * 0.24;

  // Frontmost floating photograph sits in the lower-left foreground of the mirror shelf
  const frontCx = bx + boxW * 0.34;
  const frontCy = by + boxH * 0.62;

  // Outer ambient neon spill behind the mirror box
  const aura = ctx.createRadialGradient(cx, cy, boxH * 0.15, cx, cy, boxH * 0.72);
  aura.addColorStop(0, `rgba(56, 242, 255, ${0.11 + spacing * 0.08})`);
  aura.addColorStop(0.55, `rgba(184, 102, 255, ${0.06 + spacing * 0.05})`);
  aura.addColorStop(1, 'rgba(7, 9, 14, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, width, height);

  // Dark anodized aluminum outer mirror housing
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#090d14';
  ctx.fillRect(bx - 14, by - 14, boxW + 28, boxH + 28);
  ctx.restore();

  // Housing metallic rim
  ctx.strokeStyle = 'rgba(130, 162, 196, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bx - 13.5, by - 13.5, boxW + 27, boxH + 27);

  // Clip interior of the mirror cavity
  ctx.save();
  ctx.beginPath();
  ctx.rect(bx, by, boxW, boxH);
  ctx.clip();

  // Deep two-way mirror abyss background (cool emerald-tinted float glass)
  const cavityGrad = ctx.createRadialGradient(vpX, vpY, 8, cx, cy, boxW * 0.85);
  cavityGrad.addColorStop(0, '#040a10');
  cavityGrad.addColorStop(0.5, '#08151d');
  cavityGrad.addColorStop(1, '#0e202b');
  ctx.fillStyle = cavityGrad;
  ctx.fillRect(bx, by, boxW, boxH);

  // Mirror spacing controls z-step between successive reflections (dramatic compression vs dilation)
  const zStep = 34 + spacing * 230;
  const frontW = boxW * 0.45;
  const frontH = boxH * 0.45;

  // Perspective corner rays connecting the mirror cavity walls to the vanishing point
  const maxZ = BOUNCE_COUNT * zStep;
  const farScale = FOCAL_LENGTH / (FOCAL_LENGTH + maxZ);
  const corners = [
    [bx, by],
    [bx + boxW, by],
    [bx + boxW, by + boxH],
    [bx, by + boxH],
  ];
  ctx.strokeStyle = 'rgba(78, 240, 255, 0.16)';
  ctx.lineWidth = 1;
  corners.forEach(([x0, y0]) => {
    const x1 = vpX + (x0 - vpX) * farScale;
    const y1 = vpY + (y0 - vpY) * farScale;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  });

  // Draw recursive mirror planes back-to-front so nearer reflections cleanly overlap deeper ones
  const phase = (reduced ? 0 : timeSec * RIPPLE_SPEED) + spacing * 8.5;

  for (let i = BOUNCE_COUNT - 1; i >= 0; i--) {
    const z = i * zStep;
    const s = FOCAL_LENGTH / (FOCAL_LENGTH + z);
    const atten = Math.pow(GLASS_TINT_DECAY, i);

    const wave = 0.5 + 0.5 * Math.sin(i * 0.62 - phase);
    const pulse = 0.35 + 0.65 * Math.pow(wave, 2);

    // 1. Mirror cavity perimeter ring at depth i (the recursive architectural grid)
    const cw = boxW * s;
    const ch = boxH * s;
    const cx0 = vpX + (bx - vpX) * s;
    const cy0 = vpY + (by - vpY) * s;
    ctx.strokeStyle = neonColor(wave, (0.14 + 0.4 * pulse) * atten);
    ctx.lineWidth = Math.max(0.75, 2.0 * s);
    ctx.strokeRect(cx0, cy0, cw, ch);

    // 2. Floating lit photograph at depth i, stepping diagonally from foreground to vanishing point
    const w = frontW * s;
    const h = frontH * s;
    const fx = vpX + (frontCx - vpX) * s - w * 0.5;
    const fy = vpY + (frontCy - vpY) * s - h * 0.5;

    // Shelf floor neon reflection bar directly below each floating photograph
    const shelfY = fy + h + 12 * s;
    const reflGrad = ctx.createLinearGradient(fx, shelfY, fx + w, shelfY);
    reflGrad.addColorStop(0, neonColor(wave, 0.04 * atten));
    reflGrad.addColorStop(0.5, neonColor(wave, 0.48 * atten * pulse));
    reflGrad.addColorStop(1, neonColor(wave, 0.04 * atten));
    ctx.fillStyle = reflGrad;
    ctx.fillRect(fx, shelfY, w, Math.max(1.5, 4.5 * s));

    // Photo body
    ctx.save();
    ctx.globalAlpha = Math.max(0.14, atten * (i === 0 ? 1 : 0.94));
    ctx.fillStyle = '#091118';
    ctx.fillRect(fx, fy, w, h);

    if (photoReady) {
      ctx.drawImage(photo, fx + 2.5 * s, fy + 2.5 * s, w - 5 * s, h - 5 * s);
    } else {
      const fallback = ctx.createLinearGradient(fx, fy, fx + w, fy + h);
      fallback.addColorStop(0, '#1e334a');
      fallback.addColorStop(1, '#3b2442');
      ctx.fillStyle = fallback;
      ctx.fillRect(fx + 2.5 * s, fy + 2.5 * s, w - 5 * s, h - 5 * s);
    }

    // Two-way mirror emerald-teal glass absorption accumulates with bounce depth
    if (i > 0) {
      ctx.fillStyle = `rgba(10, 46, 52, ${Math.min(0.58, i * 0.038)})`;
      ctx.fillRect(fx, fy, w, h);
    }
    ctx.restore();

    // Luminous neon edge-light tube around the photograph, rippling down the depth chain
    ctx.save();
    ctx.strokeStyle = neonColor(wave, (0.5 + 0.5 * pulse) * atten);
    ctx.lineWidth = Math.max(1, (i === 0 ? 3.2 : 2.5) * s);
    ctx.shadowColor = neonColor(wave, 0.9 * atten);
    ctx.shadowBlur = Math.max(2, (8 + 16 * pulse) * s);
    ctx.strokeRect(fx, fy, w, h);
    ctx.restore();
  }

  // Subtle front two-way glass diagonal sheen
  const sheen = ctx.createLinearGradient(bx, by, bx + boxW * 0.85, by + boxH * 0.75);
  sheen.addColorStop(0, 'rgba(210, 240, 255, 0.06)');
  sheen.addColorStop(0.32, 'rgba(210, 240, 255, 0.015)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(56, 242, 255, 0.03)');
  ctx.fillStyle = sheen;
  ctx.fillRect(bx, by, boxW, boxH);

  ctx.restore();

  // Architectural glass shelf bracket line below the housing
  const shelfLineY = by + boxH + 14;
  const shelfGrad = ctx.createLinearGradient(bx - 30, shelfLineY, bx + boxW + 30, shelfLineY);
  shelfGrad.addColorStop(0, 'rgba(56, 242, 255, 0)');
  shelfGrad.addColorStop(0.25, 'rgba(56, 242, 255, 0.45)');
  shelfGrad.addColorStop(0.75, 'rgba(255, 90, 146, 0.45)');
  shelfGrad.addColorStop(1, 'rgba(255, 90, 146, 0)');
  ctx.fillStyle = shelfGrad;
  ctx.fillRect(bx - 30, shelfLineY, boxW + 60, 2);
};

const resize = () => {
  const rect = canvas.parentElement.getBoundingClientRect();
  width = Math.max(320, rect.width);
  height = Math.max(240, rect.height);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(performance.now() / 1000);
};

photo.addEventListener('load', () => {
  photoReady = true;
  draw(performance.now() / 1000);
});
if (photo.complete && photo.naturalWidth > 0) {
  photoReady = true;
}

updateSliderUI();
window.addEventListener('resize', resize);
resize();

const tick = (nowMs) => {
  draw(nowMs / 1000);
  if (!reduced) {
    requestAnimationFrame(tick);
  }
};
if (!reduced) {
  requestAnimationFrame(tick);
}
