/**
 * RGB-to-press proof, swept by scroll. A poster plate is drawn once at display resolution;
 * a per-pixel pass derives the press-clamped version, a magenta alarm mask of every pixel
 * beyond the gamut, and the mask's contour. Scroll drives a conversion line across the
 * plate: left of the line the proof shows clamped ink, right of it the vivid screen colour
 * still carries the hatched alarm. At 100% the whole plate is the tamed press proof.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GAMUT_SAT = 0.72;  // saturation above which a pixel is beyond the press gamut
const CLAMP_SAT = 0.46;  // saturation the press clamp leaves in out-of-range colour
const GLOBAL_TAME = 0.88; // share of saturation kept on in-gamut colour in the proof
const PAD = 26;          // px of bare sheet around the plate, for the crop marks
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const wrap = document.querySelector('[data-plate-wrap]');
const canvas = document.querySelector('[data-plate]');
const ctx = canvas.getContext('2d');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');
const stateEl = document.querySelector('[data-state]');
const vivid = document.createElement('canvas');
const clamped = document.createElement('canvas');
const alarm = document.createElement('canvas');
const contour = document.createElement('canvas');
let PW = 4;
let PH = 4;
let progress = 0;

function ridge(g, w, h, base, amp, seed, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, h);
  g.lineTo(0, base);
  for (let i = 0; i <= 28; i++) {
    const u = i / 28;
    const x = u * w;
    const y = base - h * amp * (0.45 + 0.55 * Math.abs(Math.sin(u * 5.2 + seed))) * (0.55 + 0.45 * Math.sin(u * 11.8 + seed * 2.3));
    g.lineTo(x, y);
  }
  g.lineTo(w, h);
  g.closePath();
  g.fill();
}

function drawPoster(g, w, h) {
  const horizon = h * 0.58;
  let grad = g.createLinearGradient(0, 0, 0, horizon);
  grad.addColorStop(0, '#00c3ff');
  grad.addColorStop(0.42, '#2e63ff');
  grad.addColorStop(0.7, '#8b2dff');
  grad.addColorStop(0.88, '#ff3fd6');
  grad.addColorStop(1, '#ff7a45');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, horizon + 1);

  const sx = w * 0.64;
  const sy = horizon * 0.8;
  grad = g.createRadialGradient(sx, sy, 2, sx, sy, h * 0.26);
  grad.addColorStop(0, 'rgba(255, 220, 150, 0.9)');
  grad.addColorStop(0.4, 'rgba(255, 160, 90, 0.4)');
  grad.addColorStop(1, 'rgba(255, 160, 90, 0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(sx, sy, h * 0.26, 0, TAU);
  g.fill();
  g.fillStyle = '#ffd07c';
  g.beginPath();
  g.arc(sx, sy, h * 0.052, 0, TAU);
  g.fill();

  g.fillStyle = 'rgba(255, 255, 255, 0.08)';
  const streaks = [[0.08, 0.14, 0.34], [0.52, 0.24, 0.28], [0.16, 0.38, 0.42], [0.6, 0.5, 0.22], [0.3, 0.62, 0.3], [0.05, 0.74, 0.2]];
  for (const [fx, fy, fw] of streaks) {
    g.fillRect(w * fx, horizon * fy, w * fw, Math.max(2, h * 0.012));
  }

  ridge(g, w, h, horizon + h * 0.02, 0.1, 1.3, '#0e5049');
  ridge(g, w, h, horizon + h * 0.16, 0.12, 2.6, '#135f44');
  ridge(g, w, h, horizon + h * 0.3, 0.13, 4.2, '#0b3d2e');
}

function build() {
  vivid.width = PW;
  vivid.height = PH;
  const vg = vivid.getContext('2d');
  drawPoster(vg, PW, PH);
  const src = vg.getImageData(0, 0, PW, PH);
  const s = src.data;
  const mask = new Uint8Array(PW * PH);

  clamped.width = PW;
  clamped.height = PH;
  const cg = clamped.getContext('2d');
  const out = cg.createImageData(PW, PH);
  const d = out.data;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    let r = s[i];
    let g = s[i + 1];
    let b = s[i + 2];
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const isOut = mx >= 140 && (mx - mn) / mx > GAMUT_SAT && !(r > g && g > b);
    if (isOut) mask[p] = 1;
    let k;
    if (isOut) {
      const c = mx - mn;
      const nc = Math.min(c, mx * CLAMP_SAT);
      const f = c > 0 ? nc / c : 1;
      r = mx + (r - mx) * f;
      g = mx + (g - mx) * f;
      b = mx + (b - mx) * f;
      k = 0.94;
    } else {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = gray + (r - gray) * GLOBAL_TAME;
      g = gray + (g - gray) * GLOBAL_TAME;
      b = gray + (b - gray) * GLOBAL_TAME;
      k = 0.97;
    }
    d[i] = Math.max(0, Math.min(255, Math.round(r * k)));
    d[i + 1] = Math.max(0, Math.min(255, Math.round(g * k)));
    d[i + 2] = Math.max(0, Math.min(255, Math.round(b * k)));
    d[i + 3] = 255;
  }
  cg.putImageData(out, 0, 0);

  alarm.width = PW;
  alarm.height = PH;
  const ag = alarm.getContext('2d');
  const aImg = ag.createImageData(PW, PH);
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p]) continue;
    const i = p * 4;
    aImg.data[i] = 214;
    aImg.data[i + 1] = 15;
    aImg.data[i + 2] = 150;
    aImg.data[i + 3] = 112;
  }
  ag.putImageData(aImg, 0, 0);
  ag.globalCompositeOperation = 'source-atop';
  ag.strokeStyle = 'rgba(64, 0, 44, 0.6)';
  ag.lineWidth = 2.5;
  ag.beginPath();
  for (let x = -PH; x < PW; x += 9) {
    ag.moveTo(x, 0);
    ag.lineTo(x + PH, PH);
  }
  ag.stroke();

  contour.width = PW;
  contour.height = PH;
  const kg = contour.getContext('2d');
  kg.fillStyle = '#e90fa3';
  for (let y = 0; y < PH; y++) {
    for (let x = 0; x < PW; x++) {
      const p = y * PW + x;
      if (!mask[p]) continue;
      const l = x > 0 ? mask[p - 1] : 0;
      const r = x < PW - 1 ? mask[p + 1] : 0;
      const u = y > 0 ? mask[p - PW] : 0;
      const dn = y < PH - 1 ? mask[p + PW] : 0;
      if (!l || !r || !u || !dn) kg.fillRect(x, y, 2, 2);
    }
  }
}

function drawCropMarks() {
  const pw = PW;
  const ph = PH;
  ctx.strokeStyle = 'rgba(25, 23, 19, 0.8)';
  ctx.lineWidth = 1.5;
  const corners = [
    [PAD, PAD, -1, -1],
    [PAD + pw, PAD, 1, -1],
    [PAD + pw, PAD + ph, 1, 1],
    [PAD, PAD + ph, -1, 1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * 8, cy + sy * 6);
    ctx.lineTo(cx + sx * 22, cy + sy * 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + sx * 6, cy + sy * 8);
    ctx.lineTo(cx + sx * 6, cy + sy * 22);
    ctx.stroke();
  }
}

function render() {
  const p = Math.max(0, Math.min(1, progress));
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawCropMarks();
  ctx.drawImage(vivid, PAD, PAD);
  const line = Math.round(p * PW);
  if (line > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD, PAD, line, PH);
    ctx.clip();
    ctx.drawImage(clamped, PAD, PAD);
    ctx.drawImage(contour, PAD, PAD);
    ctx.restore();
  }
  if (line > 1 && line < PW - 1) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(PAD + line, PAD, PW - line, PH);
    ctx.clip();
    ctx.drawImage(alarm, PAD, PAD);
    ctx.restore();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fillRect(PAD + line - 1.5, PAD, 3, PH);
    ctx.fillStyle = '#e90fa3';
    ctx.fillRect(PAD + line + 1.5, PAD, 2, PH);
  }

  pctEl.textContent = String(Math.round(p * 100)).padStart(3, '0') + '%';
  fillEl.style.transform = `scaleX(${p})`;
  if (p <= 0.002) {
    stateEl.textContent = 'SCREEN · sRGB · NOTHING CLAMPED';
    stateEl.classList.remove('alarm');
  } else if (p >= 0.998) {
    stateEl.textContent = 'CLAMPED · PROOF AT PRESS GAMUT';
    stateEl.classList.remove('alarm');
  } else {
    stateEl.textContent = 'ALARM · SKY BEYOND GAMUT';
    stateEl.classList.add('alarm');
  }
}

function layout() {
  const box = wrap.getBoundingClientRect();
  canvas.width = Math.max(8, Math.round(box.width));
  canvas.height = Math.max(8, Math.round(box.height));
  PW = canvas.width - PAD * 2;
  PH = canvas.height - PAD * 2;
  if (PW < 16 || PH < 16) return;
  build();
  render();
}

function onScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress = max > 0 ? Math.max(0, Math.min(1, window.scrollY / max)) : 0;
  render();
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', layout);
layout();
onScroll();
