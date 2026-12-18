/**
 * Thermography powder raise. A printed word takes a dust of resin powder; loose excess is
 * blown off in streaks; a heat pass fuses the beads that stuck to the ink; the finished
 * type stands raised and glassy under a slow raking highlight. Every frame is a pure
 * function of the clock, so the sequence warm-starts cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'Aurelia';
const WARMUP = 1.5; // seconds of process already gone when the page opens
const POUR0 = 0.2; // powder starts falling
const POUR1 = 2.3; // last grain has landed
const BLOW0 = 2.1; // first excess leaves; the stream runs about 2 s
const HEAT0 = 4.7; // plate pass begins: glow, then the beads fuse
const HEAT1 = 7.2; // plate pass ends
const RAISED0 = 6.6; // glassy raised type starts arriving
const RAISED1 = 7.4; // fully raised
const SWEEP0 = 7.2; // the raking highlight starts its slow sweep
const SWEEP_PERIOD = 7.5; // seconds per sweep
const BEADS = 1400; // grains that stick to the ink
const EXCESS = 180; // loose grains sitting on the word
const DUST = 460; // loose grains scattered on the paper
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hero = document.querySelector('.hero');
const statusEl = document.querySelector('[data-status]');
const passEl = document.querySelector('[data-pass]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const STAGES = [
  [0, 'Pressing the sticky ink', 'PASS 0 · INK'],
  [POUR0, 'Dusting the resin powder', 'PASS 1 · DUST'],
  [BLOW0 + 0.2, 'Blowing off the excess', 'PASS 2 · AIR'],
  [HEAT0, 'Fusing the beads at 130 °C', 'PASS 3 · HEAT'],
  [RAISED1, 'Raised — set to the touch', 'SET'],
];

const INK = '#33241a';
const TAN = '190, 146, 84';
const HOT = '222, 158, 76';

const smooth = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const mulberry32 = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

let W = 1;
let H = 1;
let cx = 0;
let baselineY = 0;
let fs = 120;
let wordFont = '';
let box = { x: 0, y: 0, w: 1, h: 1 };
let mask = null;
let paperLayer = null;
let matteLayer = null;
let hotLayer = null;
let glassLayer = null;
let glassCtx = null;
let sprite = null;
let honeyGrad = null;
let sheenGrad = null;
let glowGrad = null;
let beads = [];
let excess = [];
let dust = [];
let stageIndex = -1;

const maskAt = (x, y) => {
  const xi = x | 0;
  const yi = y | 0;
  if (xi < 0 || yi < 0 || xi >= W || yi >= H) return 0;
  return mask[yi * W + xi];
};

const makeLayer = () => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(W * DPR));
  c.height = Math.max(1, Math.round(H * DPR));
  const x = c.getContext('2d');
  x.setTransform(DPR, 0, 0, DPR, 0, 0);
  return [c, x];
};

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  ctx.font = '600 100px "Lora Var", Georgia, serif';
  const w100 = Math.max(1, ctx.measureText(WORD).width);
  fs = Math.min((W * 0.74 / w100) * 100, (H * 0.44) / 0.74);
  wordFont = `600 ${Math.round(fs)}px "Lora Var", Georgia, serif`;
  ctx.font = wordFont;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(WORD);
  cx = W / 2;
  baselineY = H * 0.46 + m.actualBoundingBoxAscent / 2;
  box = {
    x: cx - m.width / 2,
    y: baselineY - m.actualBoundingBoxAscent,
    w: m.width,
    h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent,
  };

  // Ink mask of the word, for placing grains that stick to the sticky letters.
  const inkCan = document.createElement('canvas');
  inkCan.width = W;
  inkCan.height = H;
  const ic = inkCan.getContext('2d', { willReadFrequently: true });
  ic.font = wordFont;
  ic.textAlign = 'center';
  ic.textBaseline = 'alphabetic';
  ic.fillStyle = '#ffffff';
  ic.fillText(WORD, cx, baselineY);
  const data = ic.getImageData(0, 0, W, H).data;
  mask = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) mask[i] = data[i * 4 + 3] > 110 ? 1 : 0;

  // Grains. Deterministic seed, so a resize rebuilds the same dusting.
  const rng = mulberry32(20261218);
  const onInk = () => {
    for (let k = 0; k < 60; k++) {
      const x = box.x - 6 + rng() * (box.w + 12);
      const y = box.y - 6 + rng() * (box.h + 12);
      if (maskAt(x, y)) return [x, y];
    }
    return [cx, box.y + box.h / 2];
  };
  const land = () => POUR0 + 0.35 + rng() * (POUR1 - POUR0 - 0.8);
  const above = (y) => Math.max(y - 90 - rng() * 90, 70);
  beads = [];
  excess = [];
  dust = [];
  for (let i = 0; i < BEADS; i++) {
    const [x, y] = onInk();
    beads.push({ x, y, y0: Math.max(box.y - 60 - rng() * 90, 70), r: 1.5 + rng() * 1.3, land: land(), dur: 0.4 + rng() * 0.4 });
  }
  for (let i = 0; i < EXCESS; i++) {
    excess.push({
      x: box.x + rng() * box.w,
      y: box.y + rng() * box.h,
      y0: above(box.y + box.h * 0.4),
      r: 1.6 + rng() * 1.4,
      land: land(),
      dur: 0.4 + rng() * 0.4,
      d0: BLOW0 + rng() * 0.9,
      v: 380 + rng() * 420,
    });
  }
  for (let i = 0; i < DUST; i++) {
    let x = cx;
    let y = box.y + box.h;
    for (let k = 0; k < 40; k++) {
      const px = box.x - box.w * 0.3 + rng() * box.w * 1.6;
      const py = box.y - box.h * 0.45 + rng() * box.h * 2.0;
      if (px < 12 || px > W - 12 || py < 70) continue;
      if (py > H * 0.74 && px < W * 0.46) continue; // keep the copy clear
      if (px > box.x && px < box.x + box.w && maskAt(px, py)) continue;
      x = px;
      y = py;
      break;
    }
    dust.push({ x, y, y0: above(y), r: 1.3 + rng() * 1.1, land: land(), dur: 0.4 + rng() * 0.4, d0: BLOW0 + rng(), v: 320 + rng() * 460 });
  }

  // Soft grain sprite, stamped for every falling or blowing grain.
  sprite = document.createElement('canvas');
  sprite.width = 16;
  sprite.height = 16;
  const sc = sprite.getContext('2d');
  const sgr = sc.createRadialGradient(8, 8, 0.5, 8, 8, 7.5);
  sgr.addColorStop(0, `rgba(${TAN}, 0.95)`);
  sgr.addColorStop(0.55, `rgba(${TAN}, 0.5)`);
  sgr.addColorStop(1, `rgba(${TAN}, 0)`);
  sc.fillStyle = sgr;
  sc.fillRect(0, 0, 16, 16);

  // Paper: cream stock, edge vignette, fibre flecks.
  const [pCan, pc] = makeLayer();
  paperLayer = pCan;
  pc.fillStyle = '#f3ecdd';
  pc.fillRect(0, 0, W, H);
  const vg = pc.createRadialGradient(cx, H * 0.42, Math.min(W, H) * 0.28, cx, H * 0.5, Math.max(W, H) * 0.72);
  vg.addColorStop(0, 'rgba(118, 90, 50, 0)');
  vg.addColorStop(1, 'rgba(118, 90, 50, 0.15)');
  pc.fillStyle = vg;
  pc.fillRect(0, 0, W, H);
  const fr = mulberry32(77);
  for (let i = 0; i < 120; i++) {
    pc.globalAlpha = 0.05 + fr() * 0.08;
    pc.fillStyle = fr() > 0.5 ? '#a88d5f' : '#8a7350';
    pc.fillRect(fr() * W, fr() * H, 1 + fr() * 1.6, 1 + fr() * 1.6);
  }
  pc.globalAlpha = 1;

  // Powder on the letters, baked twice: matte before fusing, fused and glassy after.
  const [mCan, mc2] = makeLayer();
  matteLayer = mCan;
  mc2.fillStyle = `rgba(${TAN}, 0.94)`;
  mc2.beginPath();
  for (const b of beads) {
    mc2.moveTo(b.x + b.r, b.y);
    mc2.arc(b.x, b.y, b.r, 0, 6.2832);
  }
  mc2.fill();
  const [hCan, hc] = makeLayer();
  hotLayer = hCan;
  hc.fillStyle = `rgba(${HOT}, 0.95)`;
  hc.beginPath();
  for (const b of beads) {
    const r = b.r * 1.55;
    hc.moveTo(b.x + r, b.y);
    hc.arc(b.x, b.y, r, 0, 6.2832);
  }
  hc.fill();
  hc.fillStyle = 'rgba(255, 243, 218, 0.85)';
  hc.beginPath();
  for (const b of beads) {
    const r = b.r * 0.45;
    hc.moveTo(b.x - b.r * 0.5 + r, b.y - b.r * 0.5);
    hc.arc(b.x - b.r * 0.5, b.y - b.r * 0.5, r, 0, 6.2832);
  }
  hc.fill();

  // Raised glass face and the heat glow.
  [glassLayer, glassCtx] = makeLayer();
  honeyGrad = glassCtx.createLinearGradient(0, box.y, 0, box.y + box.h);
  honeyGrad.addColorStop(0, '#f4c26a');
  honeyGrad.addColorStop(0.45, '#da9a48');
  honeyGrad.addColorStop(1, '#a5651f');
  sheenGrad = glassCtx.createLinearGradient(box.x, box.y, box.x + box.w, box.y + box.h);
  sheenGrad.addColorStop(0, 'rgba(255, 248, 230, 0.55)');
  sheenGrad.addColorStop(0.35, 'rgba(255, 248, 230, 0.05)');
  sheenGrad.addColorStop(0.6, 'rgba(110, 55, 8, 0.12)');
  sheenGrad.addColorStop(1, 'rgba(110, 55, 8, 0.3)');
  glowGrad = ctx.createRadialGradient(cx, H * 0.44, 10, cx, H * 0.44, box.w * 1.05);
  glowGrad.addColorStop(0, 'rgba(255, 150, 48, 0.34)');
  glowGrad.addColorStop(0.55, 'rgba(255, 150, 48, 0.13)');
  glowGrad.addColorStop(1, 'rgba(255, 150, 48, 0)');
}

function grainPos(g, t) {
  const k = (t - g.land) / g.dur;
  if (k < 0) return [g.x, g.y0, 0, 0];
  if (k < 1) {
    const e = k * k;
    return [g.x, g.y0 + (g.y - g.y0) * e, Math.min(1, k * 3), 0];
  }
  if (g.d0 !== undefined && t > g.d0) {
    const dt = t - g.d0;
    const dist = g.v * dt * dt * 0.5;
    const a = 1 - dist / 640;
    if (a <= 0) return null;
    return [g.x + dist, g.y - Math.sin(Math.min(1, dt / 1.2) * Math.PI) * 15 - dt * 6, a, 1];
  }
  return [g.x, g.y, 1, 0];
}

function grain(g, t) {
  const p = grainPos(g, t);
  if (!p || p[2] <= 0.02) return;
  const s = g.r * 4.4;
  ctx.globalAlpha = p[2] * 0.92;
  ctx.drawImage(sprite, p[0] - s / 2, p[1] - s / 2, s, s);
  if (p[3]) {
    ctx.globalAlpha = p[2] * 0.4;
    ctx.fillRect(p[0] - s * 2.1, p[1] + 0.5, s * 1.9, 1.3);
  }
}

function drawGrains(t, batched) {
  for (const g of excess) grain(g, t);
  for (const g of dust) grain(g, t);
  if (!batched) for (const b of beads) grain(b, t);
}

function drawPlate(t) {
  const a = smooth(HEAT0 + 0.1, HEAT0 + 0.45, t) * (1 - smooth(HEAT1 - 0.3, HEAT1, t));
  if (a <= 0.01) return;
  const x = box.x - 150 + (box.w + 300) * smooth(HEAT0 + 0.25, HEAT1 - 0.25, t);
  const y = box.y - 76;
  ctx.globalAlpha = a;
  const ug = ctx.createRadialGradient(x, y + 60, 4, x, y + 60, 96);
  ug.addColorStop(0, 'rgba(255, 150, 48, 0.55)');
  ug.addColorStop(1, 'rgba(255, 150, 48, 0)');
  ctx.fillStyle = ug;
  ctx.beginPath();
  ctx.ellipse(x, y + 60, 96, 54, 0, 0, 6.2832);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x - 80, y, 160, 28, 14);
  ctx.fillStyle = '#4a3421';
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 190, 110, 0.55)';
  ctx.fillRect(x - 80, y + 26, 160, 2.5);
  ctx.globalAlpha = 1;
}

function drawRaised(t, raised) {
  // Height: a soft shadow under the raised face.
  ctx.globalAlpha = raised * 0.9;
  ctx.fillStyle = 'rgba(94, 60, 24, 0.34)';
  ctx.fillText(WORD, cx + fs * 0.02, baselineY + fs * 0.04);

  // Glass face: honey gradient with a static sheen and a slow raking highlight.
  const gc = glassCtx;
  gc.clearRect(0, 0, W, H);
  gc.font = wordFont;
  gc.textAlign = 'center';
  gc.textBaseline = 'alphabetic';
  gc.fillStyle = honeyGrad;
  gc.fillText(WORD, cx, baselineY);
  gc.globalCompositeOperation = 'source-atop';
  gc.fillStyle = sheenGrad;
  gc.fillRect(box.x - 30, box.y - 30, box.w + 60, box.h + 60);
  const sweep01 = ((t - SWEEP0) / SWEEP_PERIOD) % 1;
  const bandX = box.x + (-0.4 + 1.8 * sweep01) * box.w;
  const sg = gc.createLinearGradient(bandX - 180, box.y - 40, bandX + 180, box.y + box.h + 40);
  sg.addColorStop(0, 'rgba(255, 247, 228, 0)');
  sg.addColorStop(0.42, 'rgba(255, 247, 228, 0.65)');
  sg.addColorStop(0.58, 'rgba(255, 247, 228, 0.28)');
  sg.addColorStop(1, 'rgba(255, 247, 228, 0)');
  gc.fillStyle = sg;
  gc.fillRect(box.x - 30, box.y - 30, box.w + 60, box.h + 60);
  gc.globalCompositeOperation = 'source-over';

  ctx.globalAlpha = raised;
  ctx.drawImage(glassLayer, 0, 0, W, H);
  ctx.globalAlpha = 1;
}

function draw(now) {
  const t = now / 1000 + WARMUP;
  const melt = smooth(HEAT0 + 0.3, HEAT1 - 0.45, t);
  const raised = smooth(RAISED0, RAISED1, t);
  const glowA = smooth(HEAT0, HEAT0 + 0.35, t) * (1 - smooth(HEAT1 - 0.45, HEAT1, t));

  ctx.globalAlpha = 1;
  ctx.drawImage(paperLayer, 0, 0, W, H);
  ctx.fillStyle = INK;
  ctx.fillText(WORD, cx, baselineY);

  const batched = t > POUR1 + 0.2;
  const matteA = (1 - raised) * (1 - melt);
  const hotA = (1 - raised) * melt;
  if (batched && matteA > 0.01) {
    ctx.globalAlpha = matteA;
    ctx.drawImage(matteLayer, 0, 0, W, H);
  }
  if (batched && hotA > 0.01) {
    ctx.globalAlpha = hotA;
    ctx.drawImage(hotLayer, 0, 0, W, H);
  }

  if (glowA > 0.01) {
    ctx.globalAlpha = glowA;
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    drawPlate(t);
  }

  ctx.globalAlpha = 1;
  drawGrains(t, batched);

  if (raised > 0.01) drawRaised(t, raised);

  let si = 0;
  for (let i = STAGES.length - 1; i >= 0; i--) {
    if (t >= STAGES[i][0]) {
      si = i;
      break;
    }
  }
  if (si !== stageIndex) {
    stageIndex = si;
    statusEl.textContent = STAGES[si][1];
    passEl.textContent = STAGES[si][2];
  }
}

function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
}

async function start() {
  try {
    await document.fonts.load('600 100px "Lora Var"');
    await document.fonts.ready;
  } catch (error) {}
  layout();
  draw(performance.now());
  requestAnimationFrame(frame);
}

new ResizeObserver(() => layout()).observe(hero);
start();
