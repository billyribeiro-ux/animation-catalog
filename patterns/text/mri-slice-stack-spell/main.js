/**
 * MRI slice-stack spell. A scanner table slides a 3D extruded headline into the bore
 * while a monitor ticks through a coronal slice stack; deep in the stack the scan plane
 * cuts the letters as dim slivers, and at the bright slice the word burns whole. Every
 * frame is drawn from scroll progress on one canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'SCAN';
const TOTAL_SLICES = 180;
const GHOST_AT = 0.3; // progress where the word ghost first appears on the monitor
const PEAK_AT = 0.92; // progress where the slice reaches full brightness
const BORE_X = 0.727; // bore centre, fraction of frame width
const BORE_Y = 0.458; // bore centre, fraction of frame height
const BORE_R = 0.396; // bore outer radius, fraction of frame height
const SLAB_X0 = 0.5625; // slab start, fraction of width
const SLAB_Y0 = 0.522; // slab start, fraction of height
const SLAB_X1 = 0.727; // slab end, fraction of width
const SLAB_Y1 = 0.54; // slab end, fraction of height
const SLAB_SCALE_END = 0.52; // slab scale once inside the bore
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const elSlice = document.querySelector('[data-slice]');
const elTable = document.querySelector('[data-table]');
const elSig = document.querySelector('[data-sig]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2, H = 2;
let bg = null, metalGrad = null, holeGrad = null, mouthGrad = null, vignette = null;
let dirty = true;
let fontsReady = false;
let last1 = '', last2 = '', last3 = '';

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const b = bore();
  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0d1016');
  grad.addColorStop(1, '#090c11');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const amb = g.createRadialGradient(b.x, b.y, 20, b.x, b.y, b.r * 2.4);
  amb.addColorStop(0, 'rgba(40, 60, 75, 0.20)');
  amb.addColorStop(1, 'rgba(40, 60, 75, 0)');
  g.fillStyle = amb;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(4, 6, 9, 0.6)';
  g.fillRect(0, H * 0.86, W, H * 0.14);
  metalGrad = ctx.createLinearGradient(b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r);
  metalGrad.addColorStop(0, '#414b56');
  metalGrad.addColorStop(0.35, '#6a7580');
  metalGrad.addColorStop(0.7, '#2b323a');
  metalGrad.addColorStop(1, '#454f59');
  holeGrad = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.r * 0.72);
  holeGrad.addColorStop(0, '#0a1016');
  holeGrad.addColorStop(1, '#020409');
  const mx0 = b.x - b.r * 0.72;
  mouthGrad = ctx.createLinearGradient(mx0, 0, mx0 + b.r * 0.9, 0);
  mouthGrad.addColorStop(0, 'rgba(4, 7, 11, 0)');
  mouthGrad.addColorStop(0.55, 'rgba(4, 7, 11, 0.75)');
  mouthGrad.addColorStop(1, 'rgba(4, 7, 11, 0.96)');
  vignette = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.4, W * 0.5, H * 0.45, Math.max(W, H) * 0.78);
  vignette.addColorStop(0, 'rgba(3, 5, 8, 0)');
  vignette.addColorStop(1, 'rgba(3, 5, 8, 0.5)');
  dirty = true;
}

function bore() {
  return { x: BORE_X * W, y: BORE_Y * H, r: BORE_R * H };
}

function slabState(p) {
  const t = ease(p);
  return {
    x: mix(SLAB_X0 * W, SLAB_X1 * W, t),
    y: mix(SLAB_Y0 * H, SLAB_Y1 * H, t),
    s: mix(1, SLAB_SCALE_END, t),
  };
}

function brightness(p) {
  return p <= GHOST_AT ? 0 : ease((p - GHOST_AT) / (PEAK_AT - GHOST_AT));
}

function drawBore(b, br) {
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.arc(b.x, b.y, b.r * 0.72, 0, Math.PI * 2, true);
  ctx.fillStyle = metalGrad;
  ctx.fill('evenodd');
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(6, 9, 12, 0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r * 0.72, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(210, 228, 238, 0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    const bx = b.x + Math.cos(a) * b.r * 0.86;
    const by = b.y + Math.sin(a) * b.r * 0.86;
    ctx.beginPath();
    ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#39434e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(12, 16, 20, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = holeGrad;
  ctx.fill();
}

function drawTable(b) {
  const x0 = 0.36 * W;
  const x1 = b.x - b.r * 0.72 + 60;
  const y0a = 0.648 * H, y0b = 0.688 * H;
  const y1a = 0.606 * H, y1b = 0.634 * H;
  ctx.beginPath();
  ctx.moveTo(x0, y0a);
  ctx.lineTo(x1, y1a);
  ctx.lineTo(x1, y1b);
  ctx.lineTo(x0, y0b);
  ctx.closePath();
  ctx.fillStyle = '#26303b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(170, 195, 210, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x0, y0a);
  ctx.lineTo(x1, y1a);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x0, y0b);
  ctx.lineTo(x1, y1b);
  ctx.lineTo(x1, y1b + 16);
  ctx.lineTo(x0, y0b + 18);
  ctx.closePath();
  ctx.fillStyle = '#141a21';
  ctx.fill();
}

function drawInnerBed(b) {
  const r = b.r * 0.72;
  ctx.save();
  ctx.beginPath();
  ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
  ctx.clip();
  const y0 = 0.63 * H, y1 = 0.597 * H;
  ctx.beginPath();
  ctx.moveTo(b.x - r, y0);
  ctx.lineTo(b.x + r, y1);
  ctx.lineTo(b.x + r, y1 + 22);
  ctx.lineTo(b.x - r, y0 + 22);
  ctx.closePath();
  ctx.fillStyle = '#151b22';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 140, 155, 0.18)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(b.x - r, y0);
  ctx.lineTo(b.x + r, y1);
  ctx.stroke();
  ctx.restore();
}

function drawSlab(s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(s.s, s.s);
  ctx.font = '800 100px "Mona Sans Var", sans-serif';
  const m = ctx.measureText('H');
  const cap100 = m.actualBoundingBoxAscent || 72;
  const capLocal = 0.1305 * H;
  const size = (100 * capLocal) / cap100;
  ctx.font = `800 ${size.toFixed(1)}px "Mona Sans Var", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const tracking = size * 0.06;
  const adv = [];
  let lettersW = 0;
  for (const ch of WORD) { const a = ctx.measureText(ch).width; adv.push(a); lettersW += a; }
  lettersW += tracking * (WORD.length - 1);
  const plateW = lettersW + 70;
  const plateH = capLocal * 1.62;
  const bl = capLocal / 2;
  let x0 = -lettersW / 2;
  for (let i = 7; i >= 1; i--) {
    const t = i / 7;
    const dx = 13 * t, dy = -9 * t;
    ctx.beginPath();
    ctx.roundRect(-plateW / 2 + dx, -plateH / 2 + dy, plateW, plateH, 10);
    ctx.fillStyle = '#151b23';
    ctx.fill();
    let x = x0 + dx;
    ctx.fillStyle = '#20262e';
    for (let k = 0; k < WORD.length; k++) {
      ctx.fillText(WORD[k], x, bl + dy);
      x += adv[k] + tracking;
    }
  }
  ctx.beginPath();
  ctx.roundRect(-plateW / 2, -plateH / 2, plateW, plateH, 10);
  ctx.fillStyle = '#252d37';
  ctx.fill();
  ctx.strokeStyle = '#414c58';
  ctx.lineWidth = 2;
  ctx.stroke();
  let x = x0;
  ctx.fillStyle = '#e9eef4';
  for (let k = 0; k < WORD.length; k++) {
    ctx.fillText(WORD[k], x, bl);
    x += adv[k] + tracking;
  }
  ctx.restore();
}

function drawHoleFade(b) {
  const r = b.r * 0.72;
  ctx.save();
  ctx.beginPath();
  ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = mouthGrad;
  ctx.fillRect(b.x - r, b.y - r, 2 * r, 2 * r);
  ctx.restore();
}

function drawBoreGlow(b, br) {
  const k = clamp01((br - 0.85) / 0.15);
  const r = b.r * 0.72;
  const g = ctx.createRadialGradient(b.x, b.y, 8, b.x, b.y, r);
  g.addColorStop(0, `rgba(95, 216, 239, ${(0.28 * k).toFixed(3)})`);
  g.addColorStop(1, 'rgba(95, 216, 239, 0)');
  ctx.save();
  ctx.beginPath();
  ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = g;
  ctx.fillRect(b.x - r, b.y - r, 2 * r, 2 * r);
  ctx.restore();
}

function drawNoise(slice, sx, sy, sw, sh) {
  let s = (slice * 2654435761) % 2147483647 || 1;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  ctx.fillStyle = 'rgba(159, 220, 233, 0.12)';
  for (let i = 0; i < 150; i++) {
    ctx.globalAlpha = 0.05 + rnd() * 0.12;
    ctx.fillRect(sx + rnd() * sw, sy + rnd() * sh, 6 + rnd() * 26, 1.4);
  }
  ctx.globalAlpha = 1;
}

function fitMonitorWord(sw) {
  ctx.font = '800 100px "Mona Sans Var", sans-serif';
  let w = 0;
  for (const ch of WORD) w += ctx.measureText(ch).width;
  return Math.min(100 * (sw * 0.6) / w, 96);
}

function drawMonitor(p, slice, br) {
  const mx = 0.044 * W, my = 0.092 * H;
  const mw = 0.344 * W, mh = 0.417 * H;
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 12);
  ctx.fillStyle = '#161b22';
  ctx.fill();
  ctx.strokeStyle = '#2e3843';
  ctx.lineWidth = 2;
  ctx.stroke();
  const sx = mx + 20, sy = my + 20, sw = mw - 40, sh = mh - 40;
  ctx.fillStyle = '#05080c';
  ctx.fillRect(sx, sy, sw, sh);
  ctx.save();
  ctx.beginPath();
  ctx.rect(sx, sy, sw, sh);
  ctx.clip();
  ctx.strokeStyle = 'rgba(95, 216, 239, 0.06)';
  ctx.lineWidth = 1;
  for (let x = sx + 26; x < sx + sw; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, sy);
    ctx.lineTo(x, sy + sh);
    ctx.stroke();
  }
  for (let y = sy + 26; y < sy + sh; y += 26) {
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + sw, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(95, 216, 239, 0.2)';
  ctx.beginPath();
  ctx.moveTo(sx + sw / 2 - 34, sy + sh / 2);
  ctx.lineTo(sx + sw / 2 + 34, sy + sh / 2);
  ctx.moveTo(sx + sw / 2, sy + sh / 2 - 30);
  ctx.lineTo(sx + sw / 2, sy + sh / 2 + 30);
  ctx.stroke();
  drawNoise(slice, sx, sy, sw, sh);
  const ly = sy + (slice / TOTAL_SLICES) * sh;
  const lg = ctx.createLinearGradient(0, ly - 22, 0, ly);
  lg.addColorStop(0, 'rgba(95, 216, 239, 0)');
  lg.addColorStop(1, 'rgba(95, 216, 239, 0.2)');
  ctx.fillStyle = lg;
  ctx.fillRect(sx, Math.max(sy, ly - 22), sw, Math.min(22, ly - sy));
  ctx.fillStyle = 'rgba(180, 240, 250, 0.5)';
  ctx.fillRect(sx, ly - 1, sw, 1.6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (br > 0.001) {
    const size = fitMonitorWord(sw);
    ctx.font = `800 ${size.toFixed(1)}px "Mona Sans Var", sans-serif`;
    const cx = sx + sw / 2, cy = sy + sh / 2;
    if (br > 0.7) {
      const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, size * 2.2);
      g.addColorStop(0, `rgba(95, 216, 239, ${(0.3 * br).toFixed(3)})`);
      g.addColorStop(1, 'rgba(95, 216, 239, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx, sy, sw, sh);
    }
    ctx.save();
    if (br > 0.55) {
      ctx.shadowColor = 'rgba(95, 216, 239, 0.9)';
      ctx.shadowBlur = 26 * br;
    }
    ctx.fillStyle = br > 0.55 ? '#eaffff' : '#9fdce9';
    ctx.globalAlpha = 0.12 + 0.88 * br;
    ctx.fillText(WORD, cx, cy);
    ctx.restore();
  } else {
    ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    const label = p < 0.04 ? 'STANDBY · TABLE OUT' : 'ACQUIRING ·';
    const lw = ctx.measureText(label).width;
    ctx.fillStyle = '#05080c';
    ctx.fillRect(sx + sw / 2 - lw / 2 - 10, sy + sh / 2 - 12, lw + 20, 24);
    ctx.fillStyle = 'rgba(159, 220, 233, 0.55)';
    ctx.fillText(label, sx + sw / 2, sy + sh / 2);
  }
  ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(159, 220, 233, 0.75)';
  ctx.fillText('CORONAL · T2 · BAY 3', sx + 12, sy + 22);
  ctx.textAlign = 'right';
  ctx.fillText('TR 12 MS · TE 4.2 MS', sx + sw - 12, sy + 22);
  const bw = 170;
  const bx = sx + sw - bw - 12;
  const byy = sy + sh - 14;
  ctx.textAlign = 'left';
  ctx.fillText(`SLICE ${String(slice).padStart(3, '0')}/${TOTAL_SLICES}`, sx + 12, byy);
  ctx.strokeStyle = 'rgba(95, 216, 239, 0.3)';
  ctx.strokeRect(bx, byy - 9, bw, 6);
  ctx.fillStyle = 'rgba(95, 216, 239, 0.75)';
  ctx.fillRect(bx + 1, byy - 8, (bw - 2) * (slice / TOTAL_SLICES), 4);
  ctx.restore();
}

function updateChips(p, slice, br) {
  const s1 = `${String(slice).padStart(3, '0')}/${TOTAL_SLICES}`;
  const s2 = `+${String(Math.round(80 + ease(p) * 944)).padStart(4, '0')} MM`;
  const s3 = `${String(Math.round(br * 100)).padStart(3, '0')}%${br >= 0.995 ? ' · PEAK' : ''}`;
  if (s1 !== last1) { elSlice.textContent = s1; last1 = s1; }
  if (s2 !== last2) { elTable.textContent = s2; last2 = s2; }
  if (s3 !== last3) { elSig.textContent = s3; last3 = s3; }
}

function draw(p) {
  const b = bore();
  const br = brightness(p);
  const slice = Math.min(TOTAL_SLICES, Math.round(p * TOTAL_SLICES));
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  drawBore(b, br);
  drawTable(b);
  drawInnerBed(b);
  drawSlab(slabState(p));
  drawHoleFade(b);
  if (br > 0.85) drawBoreGlow(b, br);
  drawMonitor(p, slice, br);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
  updateChips(p, slice, br);
}

function current() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp01(window.scrollY / max) : 0;
}

function frame() {
  if (dirty && fontsReady) {
    dirty = false;
    draw(current());
  }
  requestAnimationFrame(frame);
}

window.addEventListener('scroll', () => { dirty = true; }, { passive: true });
window.addEventListener('resize', layout);
layout();
(async () => {
  try {
    await document.fonts.load('800 100px "Mona Sans Var"');
    await document.fonts.load('400 16px "Inter Var"');
  } catch (e) { /* fall back to system fonts */ }
  fontsReady = true;
  dirty = true;
})();
requestAnimationFrame(frame);
