/**
 * Fresco giornata. A trowel lays the day's wet intonaco plaster band by band over the scored
 * arriccio, then a brush paints the headline straight into the wet surface, pigment bleeding
 * at the leading edge; as the lime sets, the sheen fades, the color sinks and the fresco goes
 * matte, and the brush comes to rest in the corner. Everything is a pure function of a clock
 * that starts when the fonts are ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BANDS = 6; // plaster bands laid across the wall
const BAND_T0 = 0.25; // second the trowel starts
const BAND_STAG = 0.22; // seconds between two bands
const BAND_DUR = 0.5; // seconds one band takes to lay
const PAINT_T0 = 1.8; // second the brush starts the headline
const PAINT_DUR = 1.5; // seconds the headline takes
const INSCR_T0 = 3.4; // second the inscription is written
const INSCR_DUR = 0.5; // seconds the inscription takes
const REST_T0 = 3.9; // second the brush lifts and moves to rest
const WORD_TEXT = 'GIORNATA';
const IN_TEXT = "AREZZO · ONE DAY'S WORK IN LIME AND PIGMENT";
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const header = document.querySelector('.bar');
const stateEl = document.querySelector('[data-state]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeOutCubic = (u) => 1 - (1 - u) ** 3;
const mix = (a, b, t) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)}, ${Math.round(a[1] + (b[1] - a[1]) * t)}, ${Math.round(
    a[2] + (b[2] - a[2]) * t
  )})`;

let W = 1;
let H = 1;
let headerH = 180;
let bandH = 90;
let FONT = 100;
let WORD_W = 10;
let WORD_X = 0;
let WORD_Y = 0;
let IN_W = 10;
let IN_X = 0;
let IN_Y = 0;

function roundRect(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  headerH = Math.min(header.offsetHeight, H * 0.4);
  const wall = Math.max(140, H - headerH);
  bandH = wall / BANDS;
  FONT = Math.round(clamp(58, wall * 0.225, 132));
  ctx.font = `700 ${FONT}px 'Lora', Georgia, serif`;
  WORD_W = ctx.measureText(WORD_TEXT).width;
  WORD_X = (W - WORD_W) / 2;
  WORD_Y = headerH + wall * 0.44 + FONT * 0.36;
  ctx.font = `600 14px 'Inter', system-ui, sans-serif`;
  IN_W = ctx.measureText(IN_TEXT).width + (IN_TEXT.length - 1) * 3.5;
  IN_X = (W - IN_W) / 2;
  IN_Y = Math.min(H - 26, WORD_Y + 62);
}

function drawArriccio() {
  ctx.fillStyle = '#a6895e';
  ctx.fillRect(0, headerH, W, H - headerH);
  ctx.strokeStyle = 'rgba(70, 45, 20, 0.16)';
  ctx.lineWidth = 1.5;
  for (let y = headerH + 18; y < H; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 60; x < W + 60; x += 60) {
      ctx.lineTo(x, y + (((x * 13 + y * 7) % 11) - 5));
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(60, 38, 18, 0.05)';
  for (let f = 0; f < 70; f++) {
    const fx = (((f * 167) % 1000) / 1000) * W;
    const fy = headerH + (((f * 211) % 1000) / 1000) * (H - headerH);
    ctx.beginPath();
    ctx.ellipse(fx, fy, 3 + ((f * 29) % 9), 2 + ((f * 17) % 5), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBands(t) {
  for (let i = 0; i < BANDS; i++) {
    const start = BAND_T0 + i * BAND_STAG;
    const p = easeOutCubic(clamp((t - start) / BAND_DUR, 0, 1));
    if (p <= 0.001) continue;
    const y0 = headerH + i * bandH;
    const dir = i % 2 === 0 ? 1 : -1;
    const edge = dir === 1 ? p * W : W - p * W;
    const wx0 = Math.min(dir === 1 ? 0 : W, edge);
    const wx1 = Math.max(dir === 1 ? 0 : W, edge);
    ctx.fillStyle = i % 2 ? '#c9c0ac' : '#cec6b3';
    ctx.fillRect(wx0, y0 - 1, Math.max(1, wx1 - wx0), bandH + 2);
    ctx.fillStyle = 'rgba(90, 74, 50, 0.05)';
    for (let f = 0; f < 6; f++) {
      const fx = wx0 + (wx1 - wx0) * (((i * 131 + f * 89) % 97) / 97);
      const fy = y0 + bandH * (((i * 57 + f * 43) % 89) / 89);
      ctx.beginPath();
      ctx.ellipse(fx, fy, 5 + ((f * 7) % 9), 3 + ((f * 5) % 5), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const dry = clamp((t - (start + BAND_DUR)) / 2.4, 0, 1);
    if (dry < 1) {
      const g = ctx.createLinearGradient(0, y0, 0, y0 + bandH);
      g.addColorStop(0, `rgba(255, 252, 240, ${0.26 * (1 - dry)})`);
      g.addColorStop(0.55, `rgba(255, 252, 240, ${0.08 * (1 - dry)})`);
      g.addColorStop(1, 'rgba(255, 252, 240, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(wx0, y0 - 1, Math.max(1, wx1 - wx0), bandH + 2);
    }
    ctx.strokeStyle = 'rgba(96, 82, 58, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(wx0, y0 - 0.5);
    ctx.lineTo(wx1, y0 - 0.5);
    ctx.stroke();
    if (p < 0.99 && p > 0.02) {
      ctx.fillStyle = 'rgba(255, 253, 244, 0.5)';
      ctx.fillRect(edge - 3 * dir, y0, 4, bandH);
    }
  }
}

function paintProgress(t) {
  return clamp((t - PAINT_T0) / PAINT_DUR, 0, 1);
}

function insProgress(t) {
  return clamp((t - INSCR_T0) / INSCR_DUR, 0, 1);
}

function wetness(t) {
  if (t < PAINT_T0 + PAINT_DUR) return 1;
  return clamp(1 - (t - PAINT_T0 - PAINT_DUR) / 1.2, 0, 1);
}

function drawWord(t) {
  const p = paintProgress(t);
  if (p <= 0) return;
  const wet = wetness(t);
  const clipX = WORD_X + WORD_W * p;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, clipX, H);
  ctx.clip();
  ctx.font = `700 ${FONT}px 'Lora', Georgia, serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = mix([168, 74, 38], [138, 56, 27], (1 - wet) * 0.7);
  ctx.shadowColor = 'rgba(122, 44, 16, 0.8)';
  ctx.shadowBlur = 2 + 9 * wet;
  ctx.fillText(WORD_TEXT, WORD_X, WORD_Y);
  ctx.restore();
  if (p < 1 && wet > 0.2) {
    const cy = WORD_Y - FONT * 0.36;
    const g = ctx.createRadialGradient(clipX, cy, 2, clipX, cy, 30);
    g.addColorStop(0, 'rgba(140, 58, 28, 0.32)');
    g.addColorStop(1, 'rgba(140, 58, 28, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(clipX - 30, cy - 30, 60, 60);
  }
}

function drawInscription(t) {
  const p = insProgress(t);
  if (p <= 0) return;
  const wet = wetness(t);
  const clipX = IN_X + IN_W * p;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, clipX, H);
  ctx.clip();
  ctx.font = `600 14px 'Inter', system-ui, sans-serif`;
  try {
    ctx.letterSpacing = '3.5px';
  } catch (e) {
    /* older canvas: spacing simply stays off */
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = mix([110, 90, 51], [94, 76, 42], (1 - wet) * 0.6);
  ctx.shadowColor = 'rgba(110, 90, 51, 0.5)';
  ctx.shadowBlur = 1 + 5 * wet;
  ctx.fillText(IN_TEXT, IN_X, IN_Y);
  ctx.restore();
  try {
    ctx.letterSpacing = '0px';
  } catch (e) {
    /* ignore */
  }
}

function drawTrowel(x, y, dir) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(0.08);
  ctx.beginPath();
  roundRect(-28, -5, 26, 10, 4);
  ctx.fillStyle = '#7a4a26';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(26, -14);
  ctx.lineTo(-2, -20);
  ctx.lineTo(-2, 20);
  ctx.lineTo(26, 14);
  ctx.closePath();
  ctx.fillStyle = '#c9ccd2';
  ctx.fill();
  ctx.strokeStyle = '#787e88';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawBrush(x, y, rot, painting, alpha) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(-6, -16);
  ctx.quadraticCurveTo(-7, -2, 0, 3);
  ctx.quadraticCurveTo(7, -2, 6, -16);
  ctx.closePath();
  ctx.fillStyle = '#6b4a2a';
  ctx.fill();
  if (painting) {
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.quadraticCurveTo(0, 5, 4, -3);
    ctx.closePath();
    ctx.fillStyle = '#a84a26';
    ctx.fill();
  }
  ctx.beginPath();
  roundRect(-7, -38, 14, 24, 3);
  ctx.fillStyle = '#b08d4c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 40, 16, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  roundRect(-4.5, -118, 9, 82, 4);
  ctx.fillStyle = '#7a4a26';
  ctx.fill();
  ctx.strokeStyle = 'rgba(48, 28, 12, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawTools(t) {
  const trowelEnd = BAND_T0 + (BANDS - 1) * BAND_STAG + BAND_DUR;
  if (t > BAND_T0 - 0.05 && t < trowelEnd) {
    const i = clamp(Math.floor((t - BAND_T0) / BAND_STAG), 0, BANDS - 1);
    const p = clamp((t - (BAND_T0 + i * BAND_STAG)) / BAND_DUR, 0, 1);
    if (p > 0.02 && p < 0.98) {
      const dir = i % 2 === 0 ? 1 : -1;
      const edge = dir === 1 ? p * W : W - p * W;
      drawTrowel(edge, headerH + (i + 0.5) * bandH, dir);
    }
  }
  const wordP = paintProgress(t);
  const insP = insProgress(t);
  const enter = clamp((t - (PAINT_T0 - 0.15)) / 0.15, 0, 1);
  if (t < PAINT_T0 - 0.15) return;
  if (t <= PAINT_T0 + PAINT_DUR) {
    const bx = WORD_X - 56 + (WORD_W * wordP + 56) * enter;
    drawBrush(bx, WORD_Y - FONT * 0.36, -0.55, wordP > 0.005, 1);
    return;
  }
  const hop = clamp((t - (PAINT_T0 + PAINT_DUR)) / 0.1, 0, 1);
  if (t <= INSCR_T0 + INSCR_DUR) {
    const fromX = WORD_X + WORD_W;
    const fromY = WORD_Y - FONT * 0.36;
    const bx = fromX + (IN_X - fromX) * hop;
    const by = fromY + (IN_Y - 5 - fromY) * hop;
    drawBrush(bx + (IN_W * insP + 0) * (hop >= 1 ? 1 : 0), by, -0.55, insP > 0.005 && hop >= 1, 1);
    return;
  }
  const restU = easeOutCubic(clamp((t - REST_T0) / 0.22, 0, 1));
  const endX = IN_X + IN_W;
  const endY = IN_Y - 5;
  const bx = endX + (W * 0.85 - endX) * restU;
  const by = endY + (H - 64 - endY) * restU;
  drawBrush(bx, by, -0.55 + 0.6 * restU, false, 1);
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  drawArriccio();
  drawBands(t);
  drawWord(t);
  drawInscription(t);
  drawTools(t);
}

function updateState(t) {
  let s = 'set — matte';
  if (t < PAINT_T0 - 0.1) s = 'laying the intonaco';
  else if (t <= PAINT_T0 + PAINT_DUR) s = 'painting the word';
  else if (t < INSCR_T0 + INSCR_DUR) s = 'writing the day';
  stateEl.textContent = s;
}

let t0 = null;
function frame(nowMs) {
  const t = t0 == null ? 0 : (nowMs - t0) / 1000;
  render(t);
  updateState(t);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
document.fonts.ready.then(() => {
  layout();
  t0 = performance.now();
});
window.addEventListener('resize', layout);
new ResizeObserver(layout).observe(hero);
