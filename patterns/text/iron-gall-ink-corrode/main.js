/**
 * Iron-gall ink corrosion.
 * A manuscript receipt writes itself onto a parchment leaf, rust halos bloom out of the
 * wet strokes, and the vitriol finally burns clean holes through the page where the ink
 * lies thickest. Every frame is a pure function of a clock t in seconds, so the gate can
 * land anywhere and the leaf is always in a truthful state of decay.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WRITE_END = 1.05;  // seconds the pen takes to lay the manuscript
const HALO_START = 1.9;  // seconds before the rust halo begins to bloom
const HALO_FULL = 4.6;   // seconds until the halo is fully fledged
const BURN_START = 4.2;  // seconds before the first fall-out opens
const BURN_SPAN = 2.2;   // seconds from the first hole to the last
const HOLE_MAX = 16;     // most holes the ink-density map may place
const HOLE_GAP = 30;     // minimum distance between hole centres, px
const LEAF_H = 0.6;      // leaf height as a share of the viewport height
const LEAF_RATIO = 1.46; // leaf width over height
// ---------------------------------------------------------------------------------------------

const LINES = [
  { text: 'Take of the vitriol one part,', size: 0.08, y: 0.26 },
  { text: 'of rain-water four;', size: 0.08, y: 0.38 },
  { text: 'steep it, and write.', size: 0.08, y: 0.5 },
  { text: '— a scribe’s receipt, 1487', size: 0.048, y: 0.72 },
];
const STAGES = [
  { at: 0, label: 'fresh ink' },
  { at: HALO_START, label: 'rust halo' },
  { at: BURN_START + 0.4, label: 'falling-out' },
];

const wrap = document.querySelector('.leaf');
const canvas = wrap.querySelector('canvas');
const ctx = canvas.getContext('2d');
const stageLabel = document.querySelector('[data-stage]');
const ticks = [...document.querySelectorAll('[data-tick]')];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let parchment = null;
let ink = null;
let haloWide = null;
let haloTight = null;
let holes = [];
let t0 = 0;
let stageIdx = -1;

let seed = 41;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeInOut = (x) => x * x * (3 - 2 * x);
const easeOut = (x) => 1 - (1 - x) * (1 - x);

function layout() {
  H = Math.max(320, Math.round(window.innerHeight * LEAF_H));
  W = Math.round(H * LEAF_RATIO);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawParchment() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, W * 0.25, H);
  base.addColorStop(0, '#ecdcb4');
  base.addColorStop(0.55, '#e3cf9f');
  base.addColorStop(1, '#d6bd8a');
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const r = (0.04 + rnd() * 0.16) * H;
    const st = g.createRadialGradient(x, y, 0, x, y, r);
    const tone = rnd() > 0.5 ? '188, 150, 92' : '146, 104, 58';
    st.addColorStop(0, `rgba(${tone}, ${0.05 + rnd() * 0.07})`);
    st.addColorStop(1, 'rgba(146, 104, 58, 0)');
    g.fillStyle = st;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.fillStyle = 'rgba(92, 62, 30, 0.16)';
  for (let i = 0; i < 700; i++) g.fillRect(rnd() * W, rnd() * H, 1.2, 1.2);
  g.strokeStyle = 'rgba(120, 88, 50, 0.14)';
  g.lineWidth = 1;
  for (const line of LINES) {
    const y = line.y * H + line.size * H * 0.14;
    g.beginPath();
    g.moveTo(W * 0.1, y);
    g.lineTo(W * 0.9, y);
    g.stroke();
  }
  const rim = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.62);
  rim.addColorStop(0, 'rgba(96, 64, 30, 0)');
  rim.addColorStop(1, 'rgba(70, 44, 18, 0.48)');
  g.fillStyle = rim;
  g.fillRect(0, 0, W, H);
  return c;
}

function drawInk() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.strokeStyle = '#2a180c';
  g.fillStyle = '#2a180c';
  g.lineCap = 'round';
  g.textBaseline = 'alphabetic';
  LINES.forEach((line, i) => {
    const px = line.size * H;
    g.font = `italic ${i < 3 ? 600 : 400} ${px}px 'Lora Var', 'Lora', serif`;
    const x = W * 0.1;
    const y = line.y * H;
    g.lineWidth = px * 0.03;
    g.strokeText(line.text, x, y);
    g.fillText(line.text, x, y);
    g.fillText(line.text, x + 0.7, y + 0.4);
  });
  // a paraph flourish under the receipt
  g.lineWidth = Math.max(2, H * 0.011);
  g.beginPath();
  g.moveTo(W * 0.1, H * 0.575);
  g.bezierCurveTo(W * 0.28, H * 0.63, W * 0.5, H * 0.53, W * 0.68, H * 0.59);
  g.bezierCurveTo(W * 0.77, H * 0.62, W * 0.82, H * 0.6, W * 0.86, H * 0.615);
  g.stroke();
  return c;
}

function drawHaloLayer(blurPx, color) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.filter = `blur(${blurPx}px)`;
  g.drawImage(ink, 0, 0);
  g.filter = 'none';
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, W, H);
  return c;
}

function findHoles() {
  // sample the ink on a half-size canvas: where the pen pressed twice, the vitriol pools
  const s = 0.5;
  const c = document.createElement('canvas');
  c.width = Math.round(W * s);
  c.height = Math.round(H * s);
  const g = c.getContext('2d');
  g.filter = 'blur(4px)';
  g.drawImage(ink, 0, 0, c.width, c.height);
  g.drawImage(ink, 0, 0, c.width, c.height);
  g.drawImage(ink, 0, 0, c.width, c.height);
  g.filter = 'none';
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const cells = [];
  const cell = Math.max(8, Math.round(HOLE_GAP * s));
  for (let y = cell; y < c.height - cell; y += cell) {
    for (let x = cell; x < c.width - cell; x += cell) {
      const a = data[(y * c.width + x) * 4 + 3];
      if (a > 110) cells.push({ x, y, a });
    }
  }
  cells.sort((p, q) => q.a - p.a);
  const chosen = [];
  for (const spot of cells) {
    if (chosen.length >= HOLE_MAX) break;
    const far = chosen.every((h) => Math.hypot(h.x - spot.x, h.y - spot.y) > HOLE_GAP * s * 1.2);
    if (far) chosen.push(spot);
  }
  return chosen.map((spot, i) => ({
    x: spot.x / s,
    y: spot.y / s,
    r: (4.5 + ((spot.a - 110) / 145) * 11) * (H / 430),
    delay: (i / Math.max(1, chosen.length - 1)) * (BURN_SPAN - 1.6),
    dir: rnd() * Math.PI * 2,
  }));
}

function prep() {
  parchment = drawParchment();
  ink = drawInk();
  haloWide = drawHaloLayer(Math.round(H * 0.05), '#8a3810');
  haloTight = drawHaloLayer(Math.round(H * 0.018), '#aa4f1c');
  holes = findHoles();
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(parchment, 0, 0);

  // the pen: ink arrives left to right, one band at a time
  const pen = clamp(t / WRITE_END, 0, 1);
  let penTip = null;
  if (pen > 0) {
    const weights = LINES.map((l) => l.text.length);
    weights.push(24); // the paraph
    const total = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    for (let i = 0; i < LINES.length + 1; i++) {
      const from = acc / total;
      acc += weights[i];
      const to = acc / total;
      const local = clamp((pen - from) / (to - from), 0, 1);
      if (local <= 0) break;
      const last = i === LINES.length;
      const line = last ? null : LINES[i];
      const size = last ? 0.05 : line.size;
      const y0 = last ? 0.53 : line.y * H - size * H * 1.05;
      const bandH = last ? 0.11 * H : size * H * 1.45;
      const x0 = W * 0.1;
      const x1 = last ? W * 0.86 : Math.min(W * 0.9, x0 + line.text.length * size * H * 0.52);
      const px = x0 + (x1 - x0) * easeInOut(local);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 - 14, y0, px - x0 + 16, bandH);
      ctx.clip();
      if (last) ctx.globalAlpha = 0.85;
      ctx.drawImage(ink, 0, 0);
      ctx.restore();
      if (local < 1) penTip = { x: px, y: last ? H * 0.585 : line.y * H, size: size * H };
    }
  }
  if (penTip) {
    ctx.fillStyle = '#1d1006';
    ctx.beginPath();
    ctx.arc(penTip.x + 2, penTip.y - penTip.size * 0.16, penTip.size * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 244, 214, 0.5)';
    ctx.beginPath();
    ctx.arc(penTip.x + penTip.size * 0.03, penTip.y - penTip.size * 0.24, penTip.size * 0.02, 0, Math.PI * 2);
    ctx.fill();
  }

  // the halo: rust blooming out of every stroke
  const haloP = clamp((t - HALO_START) / (HALO_FULL - HALO_START), 0, 1);
  if (haloP > 0) {
    const bloom = easeInOut(haloP);
    ctx.globalAlpha = bloom;
    ctx.drawImage(haloWide, 0, 0);
    ctx.globalAlpha = 0.85 * bloom;
    ctx.drawImage(haloTight, 0, 0);
    ctx.globalAlpha = 1;
    // the whole leaf browns as the vitriol wakes
    ctx.fillStyle = `rgba(150, 88, 28, ${(0.12 * haloP).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }

  // scorched rings, then the clean fall-out
  for (const hole of holes) {
    const p = easeOut(clamp((t - BURN_START - hole.delay) / 1.1, 0, 1));
    if (p <= 0) continue;
    ctx.globalAlpha = 0.8 * p;
    ctx.fillStyle = '#6e2f10';
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, hole.r * (1 + 1.2 * p), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (holes.length) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (const hole of holes) {
      const p = easeOut(clamp((t - BURN_START - hole.delay) / 1.1, 0, 1));
      if (p <= 0) continue;
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, hole.r * p, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(hole.x + Math.cos(hole.dir) * hole.r * 0.5 * p, hole.y + Math.sin(hole.dir) * hole.r * 0.5 * p, hole.r * 0.72 * p, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // a live ember edge on the finished fall-outs
    const burnt = clamp((t - BURN_START - BURN_SPAN + 0.4) / 0.5, 0, 1);
    if (burnt > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.lineWidth = 2;
      holes.forEach((hole, i) => {
        ctx.strokeStyle = '#c2591e';
        ctx.globalAlpha = burnt * (0.12 + 0.1 * Math.sin(t * 2.2 + i * 1.7));
        ctx.beginPath();
        ctx.arc(hole.x, hole.y, hole.r + 2.5, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    }
  }
}

function updateStage(t) {
  let s = 0;
  for (let i = 0; i < STAGES.length; i++) if (t >= STAGES[i].at) s = i;
  if (s !== stageIdx) {
    stageIdx = s;
    stageLabel.textContent = STAGES[s].label;
    ticks.forEach((tick, i) => tick.classList.toggle('on', i <= s));
  }
}

function frame(nowMs) {
  const t = (nowMs - t0) / 1000;
  render(t);
  updateStage(t);
  requestAnimationFrame(frame);
}

async function boot() {
  try {
    await Promise.all([
      document.fonts.load("italic 600 34px 'Lora Var'"),
      document.fonts.load("italic 400 20px 'Lora Var'"),
    ]);
  } catch {
    /* the fallback serif still reads */
  }
  layout();
  prep();
  t0 = performance.now();
  render(0);
  updateStage(0);
  requestAnimationFrame(frame);
}

new ResizeObserver(() => {
  layout();
  if (ink) prep();
}).observe(wrap);

boot();
