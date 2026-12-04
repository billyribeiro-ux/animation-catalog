/**
 * Glyph wave typography. The headline is laid out glyph by glyph on canvas; every glyph rides
 * the same travelling sine — vertical drift, a size pulse, a touch of rotation and a
 * variable-weight sweep, each keyed to the glyph's phase along the line — so a ripple rolls
 * through the letters forever. A ruled phase line with a moving readout anchors the bottom
 * of the page. The whole frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LINES = [
  { text: 'Riding the', serif: false, accent: false },
  { text: 'sine wave', serif: true, accent: true },
];
const FREQ = 0.016;      // radians of phase per px along the line
const SPEED = 1.9;       // radians per second the wave travels
const AMP_Y = 0.13;      // vertical drift, em
const AMP_SCALE = 0.12;  // size pulse
const AMP_ROT = 0.05;    // rotation, radians
const WEIGHT_LO = 240;   // Mona Sans weight sweep, low end
const WEIGHT_HI = 760;   // Mona Sans weight sweep, high end
const MARK_SPEED = 0.45; // rad/s of the phase readout marker
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const INK = '#191713';
const ACCENT = '#b8451a';

let W = 1, H = 1, size = 100;
let glyphs = []; // { ch, cx, baselineY, serif, accent, line }

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  size = Math.max(46, Math.min(W * 0.115, H * 0.21));
  glyphs = [];
  const gap = size * 1.04;
  const cy1 = H * 0.46 - gap * 0.5;
  LINES.forEach((line, li) => {
    const font = line.serif ? `500 ${size}px "Lora Var"` : `450 ${size}px "Mona Sans Var"`;
    ctx.font = font;
    const widths = [...line.text].map((ch) => ctx.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0);
    let x = (W - total) / 2;
    [...line.text].forEach((ch, i) => {
      glyphs.push({ ch, cx: x + widths[i] / 2, baselineY: cy1 + li * gap, serif: line.serif, accent: line.accent, line: li });
      x += widths[i];
    });
  });
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const g of glyphs) {
    const phase = g.cx * FREQ + t * SPEED + g.line * 2.3;
    const yOff = Math.sin(phase) * AMP_Y * size;
    const sc = 1 + AMP_SCALE * Math.sin(phase * 1.32 + 1.4);
    const rot = AMP_ROT * Math.sin(phase * 0.76 + 0.6);
    let font;
    if (g.serif) font = `500 ${size}px "Lora Var"`;
    else {
      const weight = Math.round(WEIGHT_LO + (WEIGHT_HI - WEIGHT_LO) * (0.5 + 0.5 * Math.sin(phase * 0.9 + 2.1)));
      font = `${weight} ${size}px "Mona Sans Var"`;
    }
    ctx.save();
    ctx.translate(g.cx, g.baselineY + yOff);
    ctx.rotate(rot);
    ctx.scale(sc, sc);
    ctx.font = font;
    ctx.fillStyle = g.accent ? ACCENT : INK;
    ctx.fillText(g.ch, 0, 0);
    ctx.restore();
  }

  // Phase rule: a quiet instrument that shows where the wave is right now.
  const ry = H - 72;
  const mx = Math.round(W * 0.08);
  const span = W - mx * 2;
  ctx.strokeStyle = 'rgba(25, 23, 19, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(mx, ry);
  ctx.lineTo(mx + span, ry);
  ctx.stroke();
  ctx.beginPath();
  for (let x = mx; x <= mx + span; x += 26) {
    const tall = ((x - mx) / 26) % 4 === 0;
    ctx.moveTo(x, ry);
    ctx.lineTo(x, ry + (tall ? 9 : 5));
  }
  ctx.stroke();
  const mark = mx + (0.5 + 0.5 * Math.sin(t * MARK_SPEED)) * span;
  const value = Math.sin(t * SPEED + W * 0.5 * FREQ);
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(mark, ry, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `500 11px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(25, 23, 19, 0.6)';
  ctx.fillText(`φ ${value.toFixed(2)}`, mark, ry + 26);
  ctx.textAlign = 'left';
}

new ResizeObserver(layout).observe(hero);

Promise.all([
  document.fonts.load(`450 ${Math.round(size)}px "Mona Sans Var"`),
  document.fonts.load(`760 ${Math.round(size)}px "Mona Sans Var"`),
  document.fonts.load(`500 ${Math.round(size)}px "Lora Var"`),
]).then(() => {
  layout();
  let last = null;
  function frame(now) {
    const t = now / 1000;
    if (last === null) last = now;
    last = now;
    draw(t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
});
