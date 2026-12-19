/**
 * The Rosetta principle. One decree runs in three parallel columns — two hieroglyphs, a
 * Demotic cursive line and a Greek word per row — while a gold reading line sweeps down the
 * stone. As it passes, each row's equivalents ignite together and stay lit, the alignment
 * links between the columns harden, and the alignment count climbs to eight. Every frame is
 * a pure function of a clock that starts when the fonts are ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_T0 = 0.7; // second the reading line starts its descent
const SWEEP_DUR = 3.4; // seconds the line takes to reach the foot of the decree
const ROW0_Y = 300; // y of the first row's centre
const ROW_PITCH = 50; // pixels between two rows
const GLYPH = 38; // hieroglyph size
const ROWS = [
  ['sun', 'staff', 'ΠΤΟΛΕΜΑΙΟΣ'],
  ['ankh', 'water', 'ΒΑΣΙΛΕΥΣ'],
  ['eye', 'reed', 'ΙΕΡΕΥΣ'],
  ['feather', 'snake', 'ΑΘΑΝΑΤΟΙ'],
  ['sun', 'feather', 'ΘΕΟΙ'],
  ['staff', 'snake', 'ΜΕΜΦΙΣ'],
  ['scarab', 'reed', 'ΠΡΟΣΤΑΓΜΑ'],
  ['ankh', 'bird', 'ΕΥΕΡΓΕΤΗΣ'],
];
const CAP_T0 = 4.05; // second the closing caption fades in
const CAP_DUR = 0.2;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const alignedEl = document.querySelector('[data-aligned]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SAND = [203, 180, 121];
const GOLD = [240, 196, 99];
const HOT = [255, 226, 150];
const GREY = [148, 155, 166];
const CREAM = [242, 230, 200];
const mix = (a, b, t) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)}, ${Math.round(a[1] + (b[1] - a[1]) * t)}, ${Math.round(
    a[2] + (b[2] - a[2]) * t
  )})`;

let W = 1;
let H = 1;
let colX = [160, 540, 880];
let lastAligned = -1;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  colX = [W * 0.13, W * 0.42, W * 0.685];
}

function rowState(i, lineY) {
  const y = ROW0_Y + i * ROW_PITCH;
  const ignite = clamp((lineY - (y - 16)) / 40, 0, 1);
  const flare = Math.exp(-(((lineY - y) / 20) ** 2));
  return { y, ignite, flare };
}

function drawGlyph(name, x, y, s, stroke, lw) {
  ctx.save();
  ctx.translate(x, y);
  const k = s / 40;
  ctx.scale(k, k);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw / k;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (name === 'sun') {
    ctx.arc(0, -2, 13, 0, Math.PI * 2);
    ctx.moveTo(2.5, -2);
    ctx.arc(0, -2, 2.5, 0, Math.PI * 2);
    ctx.moveTo(-13, 13);
    ctx.lineTo(13, 13);
  } else if (name === 'ankh') {
    ctx.ellipse(0, -8, 6.5, 8.5, 0, 0, Math.PI * 2);
    ctx.moveTo(0, 0.5);
    ctx.lineTo(0, 16);
    ctx.moveTo(-9, 4);
    ctx.lineTo(9, 4);
  } else if (name === 'eye') {
    ctx.moveTo(-15, 0);
    ctx.quadraticCurveTo(0, -11, 15, 0);
    ctx.quadraticCurveTo(0, 9, -15, 0);
    ctx.moveTo(4.5, 0);
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.moveTo(15, 0);
    ctx.quadraticCurveTo(13, 9, 4, 12);
  } else if (name === 'reed') {
    ctx.moveTo(-5, 16);
    ctx.lineTo(-5, -12);
    ctx.moveTo(5, 16);
    ctx.lineTo(5, -12);
    ctx.moveTo(-8, -15);
    ctx.lineTo(-5, -12);
    ctx.lineTo(-2, -15);
    ctx.moveTo(2, -15);
    ctx.lineTo(5, -12);
    ctx.lineTo(8, -15);
  } else if (name === 'staff') {
    ctx.moveTo(-6, 16);
    ctx.lineTo(-6, -8);
    ctx.quadraticCurveTo(-6, -16, 2, -16);
    ctx.quadraticCurveTo(8, -16, 8, -10);
    ctx.moveTo(-6, 8);
    ctx.lineTo(-13, 16);
    ctx.moveTo(-6, 8);
    ctx.lineTo(1, 16);
  } else if (name === 'bird') {
    ctx.moveTo(-14, 10);
    ctx.quadraticCurveTo(-4, 14, 2, 8);
    ctx.quadraticCurveTo(8, 2, 12, -4);
    ctx.quadraticCurveTo(16, -8, 12, -10);
    ctx.quadraticCurveTo(8, -12, 6, -8);
    ctx.moveTo(-14, 10);
    ctx.quadraticCurveTo(-2, -2, 6, -6);
    ctx.moveTo(2, 8);
    ctx.lineTo(-2, 16);
    ctx.moveTo(-1.8, -3);
    ctx.arc(-3, -3, 1.2, 0, Math.PI * 2);
  } else if (name === 'snake') {
    ctx.moveTo(0, -14);
    ctx.bezierCurveTo(10, -8, -10, -2, 0, 2);
    ctx.bezierCurveTo(10, 6, -8, 12, -2, 16);
    ctx.arc(-4, 15, 2.5, 0, Math.PI * 2);
  } else if (name === 'water') {
    for (let r = 0; r < 3; r++) {
      const yy = -8 + r * 8;
      ctx.moveTo(-14, yy);
      ctx.lineTo(-7, yy - 4);
      ctx.lineTo(0, yy);
      ctx.lineTo(7, yy - 4);
      ctx.lineTo(14, yy);
    }
  } else if (name === 'feather') {
    ctx.moveTo(0, 16);
    ctx.quadraticCurveTo(-10, 0, -6, -14);
    ctx.quadraticCurveTo(-2, -18, 2, -12);
    ctx.quadraticCurveTo(8, 2, 0, 16);
    ctx.moveTo(0, 12);
    ctx.lineTo(0, -12);
  } else {
    // scarab
    ctx.ellipse(0, 0, 9, 12, 0, 0, Math.PI * 2);
    ctx.moveTo(3.5, -13);
    ctx.arc(0, -13, 3.5, 0, Math.PI * 2);
    ctx.moveTo(-9, -4);
    ctx.lineTo(-15, -8);
    ctx.moveTo(-9, 3);
    ctx.lineTo(-15, 4);
    ctx.moveTo(9, -4);
    ctx.lineTo(15, -8);
    ctx.moveTo(9, 3);
    ctx.lineTo(15, 4);
    ctx.moveTo(0, -8);
    ctx.lineTo(0, 10);
  }
  ctx.stroke();
  ctx.restore();
}

function drawDemotic(i, x, y, stroke, lw) {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  let px = 0;
  let py = 0;
  for (let k = 0; k <= 5; k++) {
    const nx = k * 22 + (((i * 37 + k * 53) % 13) - 6);
    const ny = ((i * 19 + k * 31) % 11) - 5;
    if (k === 0) {
      ctx.moveTo(x + nx, y + ny);
    } else {
      ctx.quadraticCurveTo(x + px, y + py, x + (px + nx) / 2, y + (py + ny) / 2);
    }
    px = nx;
    py = ny;
  }
  ctx.lineTo(x + px, y + py);
  ctx.stroke();
}

function drawGround() {
  ctx.fillStyle = '#0d1015';
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, H * 0.55, 60, W / 2, H * 0.55, H * 0.95);
  g.addColorStop(0, '#171b22');
  g.addColorStop(1, '#0d1015');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.beginPath();
  roundRectPath(W * 0.05, 226, W * 0.9, 462, 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.028)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(203, 180, 121, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W * 0.335, 258);
  ctx.lineTo(W * 0.335, 672);
  ctx.moveTo(W * 0.62, 258);
  ctx.lineTo(W * 0.62, 672);
  ctx.stroke();
}

function roundRectPath(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawLabels() {
  const labels = [
    ['Hieroglyphic', 'the sacred marks'],
    ['Demotic', 'the everyday hand'],
    ['Greek · the key', 'the translated line'],
  ];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  labels.forEach(([name, sub], i) => {
    ctx.fillStyle = 'rgba(203, 180, 121, 0.9)';
    ctx.font = `600 12px 'Inter', system-ui, sans-serif`;
    ctx.fillText(name.toUpperCase(), colX[i], 250);
    ctx.fillStyle = '#7d8492';
    ctx.font = `400 12px 'Inter', system-ui, sans-serif`;
    ctx.fillText(sub, colX[i], 268);
    ctx.fillStyle = 'rgba(203, 180, 121, 0.35)';
    ctx.fillRect(colX[i], 276, 96, 1);
  });
}

function drawReadingLine(lineY) {
  const g = ctx.createLinearGradient(0, lineY - 36, 0, lineY + 36);
  g.addColorStop(0, 'rgba(217, 169, 75, 0)');
  g.addColorStop(0.5, 'rgba(217, 169, 75, 0.1)');
  g.addColorStop(1, 'rgba(217, 169, 75, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, lineY - 36, W, 72);
  ctx.fillStyle = 'rgba(240, 196, 99, 0.9)';
  ctx.fillRect(0, lineY - 1, W, 2);
  ctx.save();
  ctx.translate(W * 0.055, lineY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = 'rgba(240, 196, 99, 0.95)';
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();
}

function drawRows(lineY) {
  let aligned = 0;
  ROWS.forEach((row, i) => {
    const [g1, g2, word] = row;
    const st = rowState(i, lineY);
    if (st.ignite > 0.98) aligned += 1;
    const bright = Math.min(1, st.ignite * 0.8 + st.flare * 0.5);
    const tone = mix(SAND, HOT, bright);
    const alpha = 0.45 + 0.55 * Math.max(st.ignite, st.flare * 0.9);
    ctx.globalAlpha = alpha;
    if (st.flare > 0.08) {
      ctx.shadowColor = 'rgba(240, 196, 99, 0.9)';
      ctx.shadowBlur = 18 * st.flare;
    }
    drawGlyph(g1, colX[0] + 19, st.y, GLYPH, tone, 2.6);
    drawGlyph(g2, colX[0] + 73, st.y, GLYPH, tone, 2.6);
    ctx.shadowBlur = 0;
    drawDemotic(i, colX[1], st.y, tone, 2.4);
    ctx.globalAlpha = 1;
    const greek = mix(mix(GREY, CREAM, st.ignite), HOT, st.flare * 0.5);
    ctx.globalAlpha = 0.62 + 0.38 * Math.max(st.ignite, st.flare * 0.8);
    if (st.flare > 0.15) {
      ctx.shadowColor = 'rgba(240, 196, 99, 0.8)';
      ctx.shadowBlur = 14 * st.flare;
    }
    ctx.fillStyle = greek;
    ctx.font = `500 21px 'Inter', system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, colX[2], st.y + 1);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    const link = 0.5 * st.ignite + 0.25 * st.flare;
    if (link > 0.03) {
      ctx.strokeStyle = `rgba(217, 169, 75, ${link})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(colX[0] + 104, st.y);
      ctx.lineTo(colX[1] - 16, st.y);
      ctx.moveTo(colX[1] + 124, st.y);
      ctx.lineTo(colX[2] - 16, st.y);
      ctx.stroke();
    }
  });
  return aligned;
}

function drawCaption(t) {
  const a = clamp((t - CAP_T0) / CAP_DUR, 0, 1);
  if (a <= 0) return;
  ctx.globalAlpha = a;
  ctx.fillStyle = '#b39b66';
  ctx.font = `italic 400 16px 'Lora', Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('one decree — each script yields the others', W / 2, H - 12);
  ctx.globalAlpha = 1;
}

function render(t) {
  drawGround();
  drawLabels();
  const u = clamp((t - SWEEP_T0) / SWEEP_DUR, 0, 1);
  const lineY = 296 + u * (684 - 296);
  drawReadingLine(lineY);
  const aligned = drawRows(lineY);
  drawCaption(t);
  if (aligned !== lastAligned) {
    alignedEl.textContent = String(aligned);
    lastAligned = aligned;
  }
}

let t0 = null;
function frame(nowMs) {
  const t = t0 == null ? 0 : (nowMs - t0) / 1000;
  render(t);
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
