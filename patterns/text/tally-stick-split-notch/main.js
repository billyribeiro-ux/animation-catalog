/**
 * Tally-stick split notch. The headline is carved into a hazel rod as deep notch glyphs;
 * scrolling drives a blade into the seam and the rod parts along the grain, leaving the
 * word in negative on the upper half and in positive relief on the lower half. Every
 * frame is drawn from scroll progress on one canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'SETTLED';
const SEAM_AT = 0.42; // progress where the blade reaches the seam
const WEDGE_AT = 0.62; // progress where the wedge is deepest
const APART_AT = 0.86; // progress where the halves settle apart
const GAP_FRAC = 0.225; // final gap between the halves, as a fraction of frame height
const TICKS = 11; // small notch ticks along the top edge
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const captions = [...document.querySelectorAll('[data-caption]')];
const chipEl = document.querySelector('[data-chip]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2, H = 2;
let bg = null;
let vignette = null;
let grainOff = [];
let dirty = true;
let fontsReady = false;
let lastChip = '';

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

function makeGrain() {
  let s = 11;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  grainOff = [];
  for (let i = 0; i < 14; i++) {
    const pts = [];
    for (let j = 0; j <= 12; j++) pts.push((rnd() - 0.5) * 7);
    grainOff.push(pts);
  }
}

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  makeGrain();
  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const b = bg.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  const grad = b.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#20150b');
  grad.addColorStop(0.6, '#170f08');
  grad.addColorStop(1, '#0f0a05');
  b.fillStyle = grad;
  b.fillRect(0, 0, W, H);
  const pool = b.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.42, Math.max(W, H) * 0.62);
  pool.addColorStop(0, 'rgba(96, 64, 32, 0.45)');
  pool.addColorStop(1, 'rgba(96, 64, 32, 0)');
  b.fillStyle = pool;
  b.fillRect(0, 0, W, H);
  b.fillStyle = 'rgba(8, 4, 2, 0.5)';
  b.fillRect(0, H * 0.8, W, H * 0.2);
  vignette = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.34, W * 0.5, H * 0.45, Math.max(W, H) * 0.76);
  vignette.addColorStop(0, 'rgba(10, 6, 3, 0)');
  vignette.addColorStop(1, 'rgba(10, 6, 3, 0.55)');
  dirty = true;
}

function geom(p) {
  const sw = W * 0.865;
  const sx = (W - sw) / 2;
  const cy = H * 0.46;
  const sh = H * 0.42;
  const gap = GAP_FRAC * H * gapCurve(p);
  return { sw, sx, cy, sh, bh: sh / 2, gap };
}

function gapCurve(p) {
  if (p <= SEAM_AT) return 0;
  if (p <= WEDGE_AT) return ease((p - SEAM_AT) / (WEDGE_AT - SEAM_AT)) * 0.24;
  if (p <= APART_AT) return mix(0.24, 1, ease((p - WEDGE_AT) / (APART_AT - WEDGE_AT)));
  return 1;
}

function boardY(top, g) {
  return top ? g.cy - g.sh / 2 - g.gap / 2 : g.cy + g.gap / 2;
}

function setCapFont(cap) {
  ctx.font = '800 100px "Mona Sans Var", sans-serif';
  const m = ctx.measureText('H');
  const cap100 = m.actualBoundingBoxAscent || 72;
  ctx.font = `800 ${((100 * cap) / cap100).toFixed(1)}px "Mona Sans Var", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawCarved(word, cx, cyCenter, cap, tracking, alpha) {
  setCapFont(cap);
  const baseline = cyCenter + cap / 2;
  let total = 0;
  const adv = [];
  for (const ch of word) { const a = ctx.measureText(ch).width; adv.push(a); total += a; }
  total += tracking * (word.length - 1);
  let x = cx - total / 2;
  ctx.globalAlpha = alpha;
  for (let i = 0; i < word.length; i++) {
    ctx.fillStyle = 'rgba(238, 206, 150, 0.28)';
    ctx.fillText(word[i], x, baseline + 2);
    ctx.fillStyle = '#2a160a';
    ctx.fillText(word[i], x, baseline);
    x += adv[i] + tracking;
  }
  ctx.globalAlpha = 1;
}

function drawRaised(word, cx, cyCenter, cap, tracking, alpha) {
  setCapFont(cap);
  const baseline = cyCenter + cap / 2;
  let total = 0;
  const adv = [];
  for (const ch of word) { const a = ctx.measureText(ch).width; adv.push(a); total += a; }
  total += tracking * (word.length - 1);
  let x = cx - total / 2;
  ctx.globalAlpha = alpha;
  for (let i = 0; i < word.length; i++) {
    ctx.save();
    ctx.shadowColor = 'rgba(16, 7, 2, 0.6)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#ecd39f';
    ctx.fillText(word[i], x, baseline);
    ctx.restore();
    x += adv[i] + tracking;
  }
  ctx.globalAlpha = 1;
}

function drawBoard(g, top, p) {
  const y0 = boardY(top, g);
  // grounding shadow, only under edges that face the bench
  const shadowK = top ? clamp01((g.gap - 40) / 80) : 1;
  if (shadowK > 0.01) {
    ctx.save();
    ctx.translate(W / 2, y0 + g.bh + 12);
    ctx.scale(1, 0.09);
    const sg = ctx.createRadialGradient(0, 0, 10, 0, 0, g.sw * 0.5);
    sg.addColorStop(0, `rgba(4, 2, 1, ${(0.45 * shadowK).toFixed(3)})`);
    sg.addColorStop(1, 'rgba(4, 2, 1, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, g.sw * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const wg = ctx.createLinearGradient(0, y0, 0, y0 + g.bh);
  if (top) { wg.addColorStop(0, '#a6764c'); wg.addColorStop(1, '#8d5e34'); }
  else { wg.addColorStop(0, '#9a6a3c'); wg.addColorStop(1, '#7f5530'); }
  ctx.beginPath();
  ctx.roundRect(g.sx, y0, g.sw, g.bh, 14);
  ctx.fillStyle = wg;
  ctx.fill();
  const part = ease((p - 0.5) / 0.22);
  if (!top && part > 0.01) {
    ctx.beginPath();
    ctx.roundRect(g.sx, y0, g.sw, g.bh, 14);
    ctx.fillStyle = `rgba(42, 22, 8, ${(0.3 * part).toFixed(3)})`;
    ctx.fill();
  }
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(g.sx, y0, g.sw, g.bh, 14);
  ctx.clip();
  ctx.strokeStyle = 'rgba(56, 32, 12, 0.34)';
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 5; i++) {
    const yb = y0 + g.bh * (0.16 + (0.68 * i) / 4);
    const off = grainOff[(top ? 0 : 7) + i];
    ctx.beginPath();
    for (let j = 0; j <= 12; j++) {
      const x = g.sx + 14 + ((g.sw - 28) * j) / 12;
      if (j === 0) ctx.moveTo(x, yb + off[j]);
      else ctx.lineTo(x, yb + off[j]);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(50, 28, 10, 0.2)';
  ctx.fillRect(g.sx, y0, 22, g.bh);
  ctx.fillRect(g.sx + g.sw - 22, y0, 22, g.bh);
  if (!top && part > 0.01) {
    ctx.fillStyle = `rgba(238, 206, 150, ${(0.3 * part).toFixed(3)})`;
    ctx.fillRect(g.sx + 4, y0, g.sw - 8, 2);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(g.sx, y0, g.sw, g.bh, 14);
  ctx.strokeStyle = 'rgba(30, 16, 6, 0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(g.sx + 1, y0 + 1, g.sw - 2, g.bh - 2, 13);
  ctx.strokeStyle = 'rgba(238, 202, 148, 0.14)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawTicks(g) {
  const y0 = boardY(true, g) + 3;
  ctx.fillStyle = '#2e1a0a';
  for (let i = 0; i < TICKS; i++) {
    const x = g.sx + 64 + ((g.sw - 128) * i) / (TICKS - 1);
    ctx.beginPath();
    ctx.moveTo(x - 7, y0);
    ctx.lineTo(x + 7, y0);
    ctx.lineTo(x, y0 + 11);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSeamGuide(g, p) {
  const a = 1 - ease((p - 0.36) / 0.12);
  if (a < 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.setLineDash([11, 9]);
  ctx.strokeStyle = 'rgba(44, 24, 8, 0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(g.sx + 30, g.cy);
  ctx.lineTo(g.sx + g.sw - 30, g.cy);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function knifePose(p, g) {
  const rest = { x: g.sx + g.sw * 0.8, y: H * 0.815, a: -8 };
  const seam = { x: W * 0.8, y: g.cy, a: -38 };
  if (p < 0.16) return rest;
  if (p < SEAM_AT) {
    const t = ease((p - 0.16) / (SEAM_AT - 0.16));
    return { x: mix(rest.x, seam.x, t), y: mix(rest.y, seam.y, t), a: mix(rest.a, seam.a, t) };
  }
  if (p < WEDGE_AT) {
    const t = ease((p - SEAM_AT) / (WEDGE_AT - SEAM_AT));
    return { x: seam.x - 10 * t, y: seam.y + 6 * t, a: mix(seam.a, -30, t) };
  }
  if (p < 0.8) {
    const t = ease((p - WEDGE_AT) / (0.8 - WEDGE_AT));
    return { x: mix(seam.x - 10, rest.x, t), y: mix(seam.y + 6, rest.y, t), a: mix(-30, rest.a, t) };
  }
  return rest;
}

function drawKnife(tipX, tipY, angleDeg) {
  const s = 0.85;
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(92, -14);
  ctx.quadraticCurveTo(150, -18, 194, -15);
  ctx.lineTo(194, 3);
  ctx.quadraticCurveTo(92, 13, 0, 0);
  ctx.closePath();
  const steel = ctx.createLinearGradient(0, -18, 0, 13);
  steel.addColorStop(0, '#dde4ea');
  steel.addColorStop(0.55, '#aeb8c1');
  steel.addColorStop(1, '#7e8891');
  ctx.fillStyle = steel;
  ctx.fill();
  ctx.strokeStyle = 'rgba(36, 42, 48, 0.75)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(192, -22, 122, 36, 15);
  ctx.fillStyle = '#46301d';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 10, 4, 0.8)';
  ctx.stroke();
  ctx.fillStyle = '#c9a24a';
  ctx.beginPath();
  ctx.arc(226, -4, 4.5, 0, Math.PI * 2);
  ctx.arc(272, -4, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function captionWeights(p) {
  const c0 = 1 - ease((p - 0.28) / 0.14);
  const c1 = ease((p - 0.32) / 0.14) * (1 - ease((p - 0.6) / 0.14));
  const c2 = ease((p - 0.66) / 0.14);
  return [clamp01(c0), clamp01(c1), clamp01(c2)];
}

function chipText(p) {
  if (p < SEAM_AT) return 'SEAM CLOSED';
  if (p < APART_AT) return 'PARTING · ALONG THE GRAIN';
  return 'HALVES MATCH · NEG + POS';
}

function draw(p) {
  const g = geom(p);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  drawBoard(g, true, p);
  drawBoard(g, false, p);
  drawTicks(g);
  drawSeamGuide(g, p);
  const bigA = 1 - ease((p - 0.5) / 0.2);
  const boardA = ease((p - 0.56) / 0.2);
  const tracking = W * 0.012;
  if (bigA > 0.01) drawCarved(WORD, W / 2, g.cy, g.sh * 0.5, tracking, bigA);
  if (boardA > 0.01) {
    drawCarved(WORD, W / 2, boardY(true, g) + g.bh / 2, g.bh * 0.62, tracking * 0.8, boardA);
    drawRaised(WORD, W / 2, boardY(false, g) + g.bh / 2, g.bh * 0.62, tracking * 0.8, boardA);
  }
  const pose = knifePose(p, g);
  drawKnife(pose.x, pose.y, pose.a);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
  const wts = captionWeights(p);
  captions.forEach((el, i) => { el.style.opacity = wts[i].toFixed(3); });
  const ct = chipText(p);
  if (ct !== lastChip) { chipEl.textContent = ct; lastChip = ct; }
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
