/**
 * Inkjet CMYK passes. Four ink plates are rasterised from the same headline; a carriage
 * shuttles the bed revealing one plate per pass with multiply blending. Plates start
 * misregistered; after the black pass a registration move slides cyan, magenta and yellow
 * into alignment and the copy snaps to full colour. Pure clock-driven canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PASSES = [
  { name: 'CYAN', ink: 'C', color: '#00a8d8', mis: [3, -2] },
  { name: 'MAGENTA', ink: 'M', color: '#d92677', mis: [-3, 2.5] },
  { name: 'YELLOW', ink: 'Y', color: '#e8b400', mis: [2, 3] },
  { name: 'BLACK', ink: 'K', color: '#1d1a15', mis: [0, 0] },
];
const HEADLINE = 'OVERPRINT';
const SUBLINE = 'four passes · one page';
const PRINT_TIME = 1.55; // seconds for one pass across the bed
const RETURN_TIME = 0.4; // seconds for the carriage to shuttle back
const GAP_TIME = 0.14; // seconds of ink change between passes
const REGISTER_TIME = 0.95; // seconds the alignment move takes
const HOLD_TIME = 2.5; // seconds the finished print holds
const FADE_TIME = 0.6; // seconds the sheet fades before the next run
const MARGIN = 54; // px inside the bed the head travels
// ---------------------------------------------------------------------------------------------

const SEG = PRINT_TIME + RETURN_TIME + GAP_TIME;
const PASS_ZONE = PASSES.length * SEG;
const TOTAL = PASS_ZONE + REGISTER_TIME + HOLD_TIME + FADE_TIME;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const passEl = document.querySelector('[data-pass]');
const covEl = document.querySelector('[data-cov]');
const pctEl = document.querySelector('[data-pct]');
const swatchEl = document.querySelector('[data-swatch]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0;
let H = 0;
const plates = [];
let noisePattern = null;

const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

const noiseImg = new Image();
noiseImg.onload = () => {
  noisePattern = ctx.createPattern(noiseImg, 'repeat');
};
noiseImg.src = '/assets/noise.png';

function buildPlates() {
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = '900 100px "Mona Sans Var", sans-serif';
  const headSize = Math.min(100 * ((W * 0.84) / probe.measureText(HEADLINE).width), H * 0.34);
  plates.length = 0;
  for (const pass of PASSES) {
    const c = document.createElement('canvas');
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
    const g = c.getContext('2d');
    g.scale(DPR, DPR);
    g.fillStyle = pass.color;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = `900 ${Math.round(headSize)}px "Mona Sans Var", sans-serif`;
    g.fillText(HEADLINE, W / 2, H * 0.44);
    g.font = `400 ${Math.max(16, Math.round(headSize * 0.21))}px "Lora Var", serif`;
    g.fillText(SUBLINE, W / 2, H * 0.58);
    const n = 8;
    const sw = Math.round(W * 0.034);
    const gap = Math.round(sw * 0.42);
    const total = n * sw + (n - 1) * gap;
    for (let i = 0; i < n; i++) g.fillRect(W / 2 - total / 2 + i * (sw + gap), H * 0.68, sw, sw);
    plates.push(c);
  }
}

function layout() {
  W = Math.max(1, canvas.clientWidth);
  H = Math.round((W * 394) / 680);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildPlates();
}

function phaseOf(t) {
  if (t < PASS_ZONE) {
    const i = Math.floor(t / SEG);
    const local = t - i * SEG;
    if (local < PRINT_TIME) return { mode: 'print', i, p: local / PRINT_TIME };
    if (local < PRINT_TIME + RETURN_TIME) return { mode: 'return', i, p: (local - PRINT_TIME) / RETURN_TIME };
    return { mode: 'gap', i, p: 0 };
  }
  const u = t - PASS_ZONE;
  if (u < REGISTER_TIME) return { mode: 'register', i: 3, p: u / REGISTER_TIME };
  if (u < REGISTER_TIME + HOLD_TIME) return { mode: 'hold', i: 3, p: 0 };
  return { mode: 'fade', i: 3, p: (u - REGISTER_TIME - HOLD_TIME) / FADE_TIME };
}

function headX(ph) {
  const travel = W - 2 * MARGIN;
  if (ph.mode === 'print') return MARGIN + ph.p * travel;
  if (ph.mode === 'return') return MARGIN + (1 - ph.p) * travel;
  return W - MARGIN;
}

function drawHead(ph) {
  if (ph.mode === 'hold' || ph.mode === 'fade') return;
  const x = headX(ph);
  const lifted = ph.mode !== 'print';
  ctx.globalAlpha = lifted ? 0.35 : 1;
  ctx.strokeStyle = '#d9d2c2';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(MARGIN * 0.4, 16);
  ctx.lineTo(W - MARGIN * 0.4, 16);
  ctx.moveTo(MARGIN * 0.4, H - 16);
  ctx.lineTo(W - MARGIN * 0.4, H - 16);
  ctx.stroke();
  const ink = PASSES[ph.i];
  ctx.fillStyle = '#2a251c';
  ctx.beginPath();
  ctx.roundRect(x - 10, 10, 20, H - 20, 6);
  ctx.fill();
  ctx.fillStyle = ink.color;
  ctx.fillRect(x - 6, 14, 12, 10);
  ctx.fillStyle = '#f6f2e7';
  ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ink.ink, x, 19.5);
  ctx.fillStyle = lifted ? '#b9b2a2' : '#4a4436';
  for (let y = 34; y < H - 30; y += 9) ctx.fillRect(x - 1.5, y, 3, 2);
  ctx.globalAlpha = 1;
}

function render(nowMs) {
  const t = (nowMs / 1000) % TOTAL;
  const ph = phaseOf(t);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fcfaf5';
  ctx.fillRect(0, 0, W, H);
  if (noisePattern) {
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = noisePattern;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  const fadeAlpha = ph.mode === 'fade' ? 1 - ph.p : 1;
  const offScale =
    ph.mode === 'register' ? 1 - ease(ph.p) : ph.mode === 'hold' || ph.mode === 'fade' ? 0 : 1;
  const hx = headX(ph);
  const reveal = PASSES.map((_, j) => {
    if (ph.mode === 'print') return j < ph.i ? W : j === ph.i ? hx : 0;
    if (ph.mode === 'return' || ph.mode === 'gap') return j <= ph.i ? W : 0;
    return W;
  });

  for (let j = 0; j < PASSES.length; j++) {
    if (reveal[j] <= 0) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, reveal[j], H);
    ctx.clip();
    ctx.globalAlpha = fadeAlpha;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(plates[j], PASSES[j].mis[0] * offScale, PASSES[j].mis[1] * offScale, W, H);
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  drawHead(ph);

  const cov = ph.mode === 'print' ? hx / W : 1;
  covEl.style.transform = `scaleX(${cov})`;
  pctEl.textContent = `${Math.round(cov * 100)}%`;
  swatchEl.style.background = PASSES[ph.i].color;
  passEl.textContent = `PASS ${ph.i + 1}/4 · ${PASSES[ph.i].name}`;
  const status =
    ph.mode === 'print'
      ? `LAYING ${PASSES[ph.i].name}`
      : ph.mode === 'return'
        ? 'CARRIAGE RETURN'
        : ph.mode === 'gap'
          ? 'INK CHANGE'
          : ph.mode === 'register'
            ? 'ALIGNING REGISTRATION'
            : ph.mode === 'hold'
              ? 'DRY — REGISTRATION LOCKED'
              : 'EJECTING SHEET';
  if (statusEl.dataset.v !== status) {
    statusEl.textContent = status;
    statusEl.dataset.v = status;
  }
}

await document.fonts.load('900 100px "Mona Sans Var"');
await document.fonts.load('400 30px "Lora Var"');
await document.fonts.ready;
new ResizeObserver(layout).observe(canvas);
layout();
function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
