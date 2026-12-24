/**
 * Rabbit Ears Snow Tune.
 *
 * A vintage walnut-cabinet CRT television with telescoping chrome rabbit-ear antennas.
 * Moving the pointer bends each ear's angle; signal quality peaks on the true bearing,
 * resolving the screen from heavy analog RF static through multipath ghosting and RGB
 * convergence drift into a razor-sharp locked broadcast picture.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRUE_BEARING_X = 0.3; // normalized X (0..1) that tunes the left ear to true bearing
const TRUE_BEARING_Y = 0.7; // normalized Y (0..1) that tunes the right ear to true bearing
const LOCK_RADIUS = 0.34; // tuning falloff radius in normalized pointer space
const EAR_SPRING = 12; // responsiveness of antenna angle smoothing
const GHOST_OFFSET_MAX = 46; // maximum horizontal ghost echo offset in px
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const statusEl = document.querySelector('[data-status]');
const signalEl = document.querySelector('[data-signal]');
const leftEl = document.querySelector('[data-left]');
const rightEl = document.querySelector('[data-right]');
const barEl = document.querySelector('[data-bar]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Offscreen broadcast picture & analog snow noise buffers
const broadcastCanvas = document.createElement('canvas');
const broadcastCtx = broadcastCanvas.getContext('2d');
const snowCanvas = document.createElement('canvas');
const snowCtx = snowCanvas.getContext('2d');
const crtCanvas = document.createElement('canvas');
const crtCtx = crtCanvas.getContext('2d');

// Pointer & antenna state (starts untuned = full static)
const state = {
  active: false,
  nx: 0.92,
  ny: 0.12,
  tx: 0.92,
  ty: 0.12,
  leftAngle: -64, // degrees from vertical
  rightAngle: 66,
  signal: 0.06,
};

function buildAnalogNoiseTile() {
  const nw = 280;
  const nh = 210;
  snowCanvas.width = nw;
  snowCanvas.height = nh;
  const img = snowCtx.createImageData(nw, nh);
  const data = img.data;
  let seed = 918273;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 255;
    // Slight analog scan-streak contrast
    const lum = v > 128 ? Math.min(255, v * 1.15) : v * 0.72;
    data[i] = lum;
    data[i + 1] = lum;
    data[i + 2] = Math.min(255, lum + 8);
    data[i + 3] = 255;
  }
  snowCtx.putImageData(img, 0, 0);
}

function buildBroadcastPicture(sw, sh) {
  broadcastCanvas.width = sw;
  broadcastCanvas.height = sh;
  const b = broadcastCtx;

  // Crisp mid-century coastal broadcast / station ID test card
  const sky = b.createLinearGradient(0, 0, 0, sh * 0.68);
  sky.addColorStop(0, '#13315c');
  sky.addColorStop(0.55, '#2b6cb0');
  sky.addColorStop(1, '#f4a261');
  b.fillStyle = sky;
  b.fillRect(0, 0, sw, sh);

  // Warm setting sun disc
  b.fillStyle = '#fde4a6';
  b.beginPath();
  b.arc(sw * 0.68, sh * 0.42, sh * 0.16, 0, Math.PI * 2);
  b.fill();

  // Distant headland hills
  b.fillStyle = '#1b3a4b';
  b.beginPath();
  b.moveTo(0, sh * 0.66);
  b.quadraticCurveTo(sw * 0.24, sh * 0.46, sw * 0.48, sh * 0.62);
  b.quadraticCurveTo(sw * 0.74, sh * 0.5, sw, sh * 0.64);
  b.lineTo(sw, sh);
  b.lineTo(0, sh);
  b.closePath();
  b.fill();

  // Sea band with sun shimmer bars
  const sea = b.createLinearGradient(0, sh * 0.64, 0, sh * 0.84);
  sea.addColorStop(0, '#0f2942');
  sea.addColorStop(1, '#09192a');
  b.fillStyle = sea;
  b.fillRect(0, sh * 0.64, sw, sh * 0.22);

  b.fillStyle = 'rgba(253, 228, 166, 0.72)';
  for (let i = 0; i < 6; i++) {
    const rw = sw * (0.24 - i * 0.028);
    b.fillRect(sw * 0.68 - rw * 0.5, sh * (0.67 + i * 0.028), rw, 3);
  }

  // Broadcast tower & lighthouse silhouette on left headland
  const lx = sw * 0.28;
  const ly = sh * 0.56;
  b.fillStyle = '#f5f0e6';
  b.beginPath();
  b.moveTo(lx - 10, ly);
  b.lineTo(lx - 6, ly - sh * 0.26);
  b.lineTo(lx + 6, ly - sh * 0.26);
  b.lineTo(lx + 10, ly);
  b.closePath();
  b.fill();

  // Red signal stripes on lighthouse
  b.fillStyle = '#d9483b';
  b.fillRect(lx - 8, ly - sh * 0.19, 16, sh * 0.05);
  b.fillRect(lx - 9, ly - sh * 0.09, 18, sh * 0.045);

  // Lantern dome + glowing beam
  b.fillStyle = '#18222d';
  b.fillRect(lx - 8, ly - sh * 0.3, 16, sh * 0.045);
  const beam = b.createLinearGradient(lx, ly - sh * 0.28, sw * 0.9, ly - sh * 0.38);
  beam.addColorStop(0, 'rgba(255, 244, 196, 0.72)');
  beam.addColorStop(1, 'rgba(255, 244, 196, 0)');
  b.fillStyle = beam;
  b.beginPath();
  b.moveTo(lx + 6, ly - sh * 0.285);
  b.lineTo(sw * 0.92, ly - sh * 0.42);
  b.lineTo(sw * 0.92, ly - sh * 0.22);
  b.closePath();
  b.fill();

  // Classic SMPTE color bars along bottom strip
  const colors = ['#e5e7eb', '#f5c542', '#38bdf8', '#4ade80', '#e879f9', '#ef4444', '#2563eb'];
  const barY = Math.round(sh * 0.84);
  const barH = sh - barY;
  const barW = sw / colors.length;
  colors.forEach((col, i) => {
    b.fillStyle = col;
    b.fillRect(i * barW, barY, Math.ceil(barW), barH);
  });

  // Crisp broadcast registration ring + station ID callsign
  b.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  b.lineWidth = 2;
  b.beginPath();
  b.arc(sw * 0.5, sh * 0.44, sh * 0.27, 0, Math.PI * 2);
  b.stroke();

  // Registration ticks
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    b.beginPath();
    b.moveTo(sw * 0.5 + Math.cos(a) * sh * 0.23, sh * 0.44 + Math.sin(a) * sh * 0.23);
    b.lineTo(sw * 0.5 + Math.cos(a) * sh * 0.31, sh * 0.44 + Math.sin(a) * sh * 0.31);
    b.stroke();
  }

  // Station badge top-left
  b.fillStyle = 'rgba(12, 18, 28, 0.78)';
  b.fillRect(sw * 0.06, sh * 0.08, 114, 32);
  b.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  b.lineWidth = 1;
  b.strokeRect(sw * 0.06, sh * 0.08, 114, 32);
  b.fillStyle = '#f8fafc';
  b.font = '700 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  b.textAlign = 'left';
  b.textBaseline = 'middle';
  b.fillText('KTV · CH 04', sw * 0.06 + 12, sh * 0.08 + 16);
}

function roundedRectPath(targetCtx, x, y, w, h, r) {
  targetCtx.beginPath();
  targetCtx.moveTo(x + r, y);
  targetCtx.lineTo(x + w - r, y);
  targetCtx.quadraticCurveTo(x + w, y, x + w, y + r);
  targetCtx.lineTo(x + w, y + h - r);
  targetCtx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  targetCtx.lineTo(x + r, y + h);
  targetCtx.quadraticCurveTo(x, y + h, x, y + h - r);
  targetCtx.lineTo(x, y + r);
  targetCtx.quadraticCurveTo(x, y, x + r, y);
  targetCtx.closePath();
}

function drawAntennas(baseX, baseY, cabW, signal) {
  const earLen = Math.min(height * 0.25, 165);

  // Chromed oval base mount sitting on top of the CRT cabinet
  ctx.save();
  const baseGrad = ctx.createLinearGradient(baseX - 46, baseY - 12, baseX + 46, baseY + 12);
  baseGrad.addColorStop(0, '#444b54');
  baseGrad.addColorStop(0.5, '#9ea7b2');
  baseGrad.addColorStop(1, '#2b3038');
  ctx.fillStyle = baseGrad;
  roundedRectPath(ctx, baseX - 48, baseY - 14, 96, 18, 7);
  ctx.fill();

  // Subtle bearing arc ticks behind the antennas
  ctx.strokeStyle = 'rgba(232, 167, 78, 0.22)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.arc(baseX, baseY - 10, earLen * 0.64, -Math.PI * 0.88, -Math.PI * 0.12);
  ctx.stroke();
  ctx.setLineDash([]);

  // Draw left and right telescoping chrome ears
  const ears = [
    { ox: -18, deg: state.leftAngle },
    { ox: 18, deg: state.rightAngle },
  ];

  ears.forEach(({ ox, deg }) => {
    const px = baseX + ox;
    const py = baseY - 10;
    const rad = ((deg - 90) * Math.PI) / 180;
    const ex = px + Math.cos(rad) * earLen;
    const ey = py + Math.sin(rad) * earLen;

    // Swivel ball joint
    ctx.fillStyle = '#c8d0da';
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fill();

    // Telescoping chrome segments (thick -> mid -> thin)
    const segs = [
      { f0: 0, f1: 0.38, lw: 4.5, col: '#b8c1cc' },
      { f0: 0.38, f1: 0.72, lw: 3.1, col: '#dce2ea' },
      { f0: 0.72, f1: 1.0, lw: 2.0, col: '#f3f6fa' },
    ];
    ctx.lineCap = 'round';
    segs.forEach((s) => {
      ctx.strokeStyle = s.col;
      ctx.lineWidth = s.lw;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(rad) * earLen * s.f0, py + Math.sin(rad) * earLen * s.f0);
      ctx.lineTo(px + Math.cos(rad) * earLen * s.f1, py + Math.sin(rad) * earLen * s.f1);
      ctx.stroke();
    });

    // Tip ball (glows subtly warm gold when signal locks)
    ctx.fillStyle = signal > 0.82 ? '#f7c96c' : '#d5dce4';
    ctx.beginPath();
    ctx.arc(ex, ey, 4.8, 0, Math.PI * 2);
    ctx.fill();
  });

  // Coaxial lead-in loop dipping behind cabinet
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.75)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(baseX, baseY - 6);
  ctx.quadraticCurveTo(baseX + cabW * 0.06, baseY + 14, baseX + cabW * 0.09, baseY + 4);
  ctx.stroke();
  ctx.restore();
}

function drawCrtScreen(sx, sy, sw, sh, signal, nowSec) {
  if (crtCanvas.width !== Math.round(sw) || crtCanvas.height !== Math.round(sh)) {
    crtCanvas.width = Math.max(1, Math.round(sw));
    crtCanvas.height = Math.max(1, Math.round(sh));
    buildBroadcastPicture(crtCanvas.width, crtCanvas.height);
  }

  const cw = crtCanvas.width;
  const ch = crtCanvas.height;
  crtCtx.clearRect(0, 0, cw, ch);

  // Dark phosphor base
  crtCtx.fillStyle = '#0d1015';
  crtCtx.fillRect(0, 0, cw, ch);

  // 1. Broadcast picture + multipath ghosting when signal > 0.14
  const picStrength = Math.max(0, Math.min(1, (signal - 0.12) / 0.88));
  const ghostAmt = Math.max(0, 1 - signal) * picStrength;
  const ghostDx = Math.round(ghostAmt * GHOST_OFFSET_MAX);
  const jitterX = reducedMotion ? 0 : (1 - signal) * Math.sin(nowSec * 37) * 6;
  const vRoll = reducedMotion ? 0 : (1 - signal) * ((nowSec * 90) % ch);

  if (picStrength > 0.02) {
    // Primary image (slightly rolling/jittery when weak, rock steady when locked)
    crtCtx.save();
    crtCtx.globalAlpha = Math.min(1, picStrength * 1.15);
    if (signal < 0.35) {
      const yOff = Math.round(vRoll);
      crtCtx.drawImage(broadcastCanvas, jitterX, yOff - ch);
      crtCtx.drawImage(broadcastCanvas, jitterX, yOff);
    } else {
      crtCtx.drawImage(broadcastCanvas, jitterX * 0.4, 0);
    }

    // Multipath ghost echoes (clear, unmistakable double/triple ghosting in mid-signal!)
    if (ghostDx > 2) {
      crtCtx.globalAlpha = ghostAmt * 0.62;
      crtCtx.drawImage(broadcastCanvas, ghostDx, -3);
      crtCtx.globalAlpha = ghostAmt * 0.38;
      crtCtx.drawImage(broadcastCanvas, -ghostDx * 0.72, 2);
      crtCtx.globalAlpha = ghostAmt * 0.25;
      crtCtx.drawImage(broadcastCanvas, ghostDx * 1.75, -5);
    }
    crtCtx.restore();

    // Horizontal sync tear bands during ghosting state
    if (signal < 0.85) {
      const tearCount = Math.round((1 - signal) * 5);
      for (let i = 0; i < tearCount; i++) {
        const ty = Math.floor(((i * 0.23 + nowSec * 0.31) % 1) * ch);
        const th = 8 + (i % 3) * 6;
        const shift = ((i % 2 === 0 ? 1 : -1) * (1 - signal) * 24) | 0;
        crtCtx.drawImage(broadcastCanvas, 0, ty, cw, th, shift, ty, cw, th);
      }
    }
  }

  // 2. Analog RF snow overlay (heavy static at low signal, whisper-clean at lock)
  const snowAlpha = Math.max(0.03, Math.pow(1 - signal, 1.35) * 0.96);
  const ox = reducedMotion ? 0 : Math.floor((nowSec * 193) % snowCanvas.width);
  const oy = reducedMotion ? 0 : Math.floor((nowSec * 257) % snowCanvas.height);

  crtCtx.save();
  crtCtx.globalAlpha = snowAlpha;
  for (let y = -oy; y < ch; y += snowCanvas.height) {
    for (let x = -ox; x < cw; x += snowCanvas.width) {
      crtCtx.drawImage(snowCanvas, x, y);
    }
  }
  crtCtx.restore();

  // Analog horizontal RF interference bars when untuned
  if (signal < 0.78) {
    const barAlpha = (1 - signal) * 0.32;
    crtCtx.fillStyle = `rgba(235, 244, 255, ${barAlpha})`;
    const bandY = ((nowSec * 0.42) % 1) * ch;
    crtCtx.fillRect(0, bandY, cw, 16);
    crtCtx.fillStyle = `rgba(12, 16, 22, ${barAlpha * 1.1})`;
    crtCtx.fillRect(0, (bandY + ch * 0.48) % ch, cw, 22);
  }

  // 3. CRT scanlines
  crtCtx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  for (let y = 0; y < ch; y += 3) {
    crtCtx.fillRect(0, y, cw, 1);
  }

  // Blit CRT buffer into rounded glass mask
  ctx.save();
  roundedRectPath(ctx, sx, sy, sw, sh, 26);
  ctx.clip();
  ctx.drawImage(crtCanvas, sx, sy, sw, sh);

  // Curved glass vignette & top-left specular sheen
  const vig = ctx.createRadialGradient(
    sx + sw * 0.5,
    sy + sh * 0.5,
    Math.min(sw, sh) * 0.34,
    sx + sw * 0.5,
    sy + sh * 0.5,
    Math.max(sw, sh) * 0.68
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(4, 7, 12, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(sx, sy, sw, sh);

  const sheen = ctx.createLinearGradient(sx, sy, sx + sw * 0.55, sy + sh * 0.55);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  sheen.addColorStop(0.32, 'rgba(255, 255, 255, 0.03)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(sx, sy, sw, sh);
  ctx.restore();

  // Recessed CRT glass bevel stroke
  ctx.save();
  roundedRectPath(ctx, sx, sy, sw, sh, 26);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawTelevision(nowSec) {
  ctx.clearRect(0, 0, width, height);

  // Cabinet geometry — positioned cleanly below antenna headroom
  const cabW = Math.min(width * 0.9, 640);
  const cabH = Math.min(height * 0.64, 430);
  const cabX = (width - cabW) * 0.5;
  const cabY = height * 0.3;

  // Ambient screen glow spilling onto wall behind TV
  const glow = ctx.createRadialGradient(
    cabX + cabW * 0.44,
    cabY + cabH * 0.48,
    40,
    cabX + cabW * 0.44,
    cabY + cabH * 0.48,
    cabW * 0.68
  );
  const gCol =
    state.signal > 0.78
      ? 'rgba(84, 170, 232, 0.22)'
      : state.signal > 0.35
      ? 'rgba(180, 195, 215, 0.16)'
      : 'rgba(210, 222, 238, 0.14)';
  glow.addColorStop(0, gCol);
  glow.addColorStop(1, 'rgba(14, 17, 22, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Rabbit-ear antennas rising above top center of cabinet
  drawAntennas(cabX + cabW * 0.46, cabY, cabW, state.signal);

  // Console shadow & stubby mid-century legs
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(cabX + cabW * 0.5, cabY + cabH + 22, cabW * 0.47, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#221813';
  ctx.fillRect(cabX + 46, cabY + cabH - 4, 24, 20);
  ctx.fillRect(cabX + cabW - 70, cabY + cabH - 4, 24, 20);

  // Walnut wood cabinet body
  const wood = ctx.createLinearGradient(cabX, cabY, cabX, cabY + cabH);
  wood.addColorStop(0, '#5a3a24');
  wood.addColorStop(0.5, '#3d2516');
  wood.addColorStop(1, '#28170d');
  ctx.fillStyle = wood;
  roundedRectPath(ctx, cabX, cabY, cabW, cabH, 20);
  ctx.fill();

  ctx.strokeStyle = 'rgba(244, 210, 168, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Recessed charcoal face bezel
  const pad = 18;
  ctx.fillStyle = '#1b1f26';
  roundedRectPath(ctx, cabX + pad, cabY + pad, cabW - pad * 2, cabH - pad * 2, 14);
  ctx.fill();
  ctx.restore();

  // CRT 4:3 screen on left 76% of the bezel
  const innerX = cabX + pad + 14;
  const innerY = cabY + pad + 14;
  const innerH = cabH - (pad + 14) * 2;
  const screenW = Math.round((cabW - (pad + 14) * 2) * 0.77);
  drawCrtScreen(innerX, innerY, screenW, innerH, state.signal, nowSec);

  // Right-hand brushed aluminum control strip (VHF/UHF dials, lock LED, speaker grille)
  const ctrlX = innerX + screenW + 14;
  const ctrlW = cabX + cabW - pad - 14 - ctrlX;
  const ctrlY = innerY;
  const ctrlH = innerH;

  ctx.save();
  const metal = ctx.createLinearGradient(ctrlX, ctrlY, ctrlX + ctrlW, ctrlY + ctrlH);
  metal.addColorStop(0, '#303640');
  metal.addColorStop(1, '#1e222a');
  ctx.fillStyle = metal;
  roundedRectPath(ctx, ctrlX, ctrlY, ctrlW, ctrlH, 10);
  ctx.fill();

  // Signal lock LED indicator
  const ledX = ctrlX + ctrlW * 0.5;
  const ledY = ctrlY + 26;
  const locked = state.signal > 0.82;
  const mid = state.signal > 0.35 && !locked;
  ctx.fillStyle = locked ? '#55e28c' : mid ? '#e8a74e' : '#e05a3a';
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = locked ? 12 : 5;
  ctx.beginPath();
  ctx.arc(ledX, ledY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#9aa4b2';
  ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(locked ? 'LOCK' : mid ? 'TUNE' : 'SNOW', ledX, ledY + 18);

  // VHF and UHF rotary tuning knobs
  const dialR = Math.min(ctrlW * 0.34, 24);
  [ctrlY + 86, ctrlY + 154].forEach((dy, idx) => {
    ctx.fillStyle = '#14171d';
    ctx.beginPath();
    ctx.arc(ledX, dy, dialR + 4, 0, Math.PI * 2);
    ctx.fill();

    const kg = ctx.createLinearGradient(ledX - dialR, dy - dialR, ledX + dialR, dy + dialR);
    kg.addColorStop(0, '#c8d0da');
    kg.addColorStop(1, '#586270');
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.arc(ledX, dy, dialR, 0, Math.PI * 2);
    ctx.fill();

    const angle = idx === 0 ? (state.leftAngle * Math.PI) / 180 : (state.rightAngle * Math.PI) / 180;
    ctx.strokeStyle = '#181c22';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ledX, dy);
    ctx.lineTo(ledX + Math.cos(angle) * (dialR - 4), dy + Math.sin(angle) * (dialR - 4));
    ctx.stroke();
  });

  // Speaker grille slats at bottom of control panel
  ctx.fillStyle = '#111419';
  const grilleY = ctrlY + 202;
  const grilleH = Math.max(40, ctrlY + ctrlH - grilleY - 14);
  for (let y = grilleY; y < grilleY + grilleH; y += 7) {
    ctx.fillRect(ctrlX + 12, y, ctrlW - 24, 3);
  }
  ctx.restore();
}

function updateTelemetry() {
  const pct = Math.round(state.signal * 100);
  signalEl.textContent = `${String(pct).padStart(2, '0')}%`;
  barEl.style.width = `${Math.max(5, pct)}%`;
  leftEl.textContent = `${state.leftAngle >= 0 ? '+' : ''}${Math.round(state.leftAngle)}°`;
  rightEl.textContent = `${state.rightAngle >= 0 ? '+' : ''}${Math.round(state.rightAngle)}°`;

  if (state.signal > 0.82) {
    statusEl.textContent = 'LOCKED SIGNAL';
  } else if (state.signal > 0.34) {
    statusEl.textContent = 'GHOSTING';
  } else {
    statusEl.textContent = 'FULL STATIC';
  }
}

function resize() {
  const rect = stage.getBoundingClientRect();
  width = Math.max(320, rect.width);
  height = Math.max(260, rect.height);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawTelevision(0);
}

let lastMs = performance.now();

function tick(nowMs) {
  const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  const nowSec = nowMs / 1000;

  const ease = reducedMotion ? 1 : 1 - Math.exp(-EAR_SPRING * dt);
  state.nx += (state.tx - state.nx) * ease;
  state.ny += (state.ty - state.ny) * ease;

  // Map pointer X/Y to distinct chrome ear angles
  const targetLeft = -72 + state.nx * 96; // at x=0.30 -> -43°
  const targetRight = 76 - state.ny * 74; // at y=0.70 -> +24°
  state.leftAngle += (targetLeft - state.leftAngle) * ease;
  state.rightAngle += (targetRight - state.rightAngle) * ease;

  // Signal peaks smoothly on the true bearing (0.30, 0.70)
  const dist = Math.hypot(state.nx - TRUE_BEARING_X, state.ny - TRUE_BEARING_Y);
  const rawSig = Math.exp(-Math.pow(dist / LOCK_RADIUS, 2.2));
  state.signal = Math.max(0.06, Math.min(0.99, rawSig));

  drawTelevision(nowSec);
  updateTelemetry();
  requestAnimationFrame(tick);
}

function onPointer(event) {
  const rect = stage.getBoundingClientRect();
  state.active = true;
  state.tx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  state.ty = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerdown', onPointer);
window.addEventListener('resize', resize);

buildAnalogNoiseTile();
resize();
requestAnimationFrame(tick);
