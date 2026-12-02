/**
 * Lottery-ticket scratch-off transition.
 *
 * On click, the outgoing metallic foil view is snapshotted onto a full-viewport 2D canvas and
 * physically erased via `destination-out` jagged diagonal zig-zag coin strokes to reveal the
 * live DOM proof underneath, while a gleaming brass coin edge glides along the active stroke
 * tip and scatters falling metallic foil shavings. Visitors can also drag across the stage to
 * scratch off manually.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.25; // seconds for the full zig-zag coin scratch choreography
const BASE_STROKE = 0.115; // main scratch width as a share of viewport width
const EDGE_JITTER = 20; // px rough jagged edge tear along side tracks
const SHAVING_COUNT = 280; // metallic foil crumbs shed along the scratched path
const GRAVITY = 520; // px/s^2 downward acceleration of falling shavings
const ZIGZAG = [
  [-0.05, 0.15],
  [0.27, -0.05],
  [-0.05, 0.44],
  [0.56, -0.05],
  [-0.05, 0.76],
  [0.85, -0.04],
  [0.05, 1.06],
  [1.06, 0.15],
  [0.37, 1.07],
  [1.07, 0.5],
  [0.72, 1.07],
  [1.08, 0.86],
];
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const stage = document.querySelector('[data-stage]');
const topbar = document.querySelector('[data-topbar]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const snapCanvas = document.createElement('canvas');
const snapCtx = snapCanvas.getContext('2d');
const foilCanvas = document.createElement('canvas');
const foilCtx = foilCanvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const LABELS = ['Scratch to Reveal', 'Scratch Back to Foil'];
const FLAKE_PALETTES = [
  ['#ece8df', '#bdb8ad', '#8c877d', '#faf8f2'],
  ['#3c3632', '#e7c267', '#f0542c', '#231f1d'],
];

let width = window.innerWidth;
let height = window.innerHeight;
let current = 0;
let outIndex = 0;
let inIndex = 1;
let animating = false;
let manualActive = false;
let dragging = false;
let startTime = 0;
let tracks = { main: [], sideA: [], sideB: [], totalLen: 1 };
let flakes = [];

function hash(n) {
  const s = Math.sin(n * 113.5 + 29.7) * 43758.5453;
  return s - Math.floor(s);
}

function drawCover(targetCtx, img, x, y, w, h) {
  if (!img || !img.complete || !img.naturalWidth) return;
  const imgR = img.naturalWidth / img.naturalHeight;
  const boxR = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgR > boxR) {
    sw = img.naturalHeight * boxR;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / boxR;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  targetCtx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

// Build subdivided zig-zag polyline plus two jagged side tracks for authentic rough-foil tears.
function buildTracks() {
  const main = [];
  const sideA = [];
  const sideB = [];
  let accum = 0;
  let idx = 0;

  for (let s = 0; s < ZIGZAG.length - 1; s++) {
    const [ax, ay] = ZIGZAG[s];
    const [bx, by] = ZIGZAG[s + 1];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      if (s > 0 && i === 0) continue;
      const t = i / steps;
      const x = (ax + (bx - ax) * t) * width;
      const y = (ay + (by - ay) * t) * height;
      if (main.length > 0) {
        const prev = main[main.length - 1];
        accum += Math.hypot(x - prev.x, y - prev.y);
      }
      main.push({ x, y, dist: accum });

      const bias = width * 0.026;
      const jAx = (hash(idx * 17 + 11) - 0.5) * EDGE_JITTER * 2 - bias;
      const jAy = (hash(idx * 31 + 19) - 0.5) * EDGE_JITTER * 2 + bias * 0.6;
      const jBx = (hash(idx * 23 + 57) - 0.5) * EDGE_JITTER * 2 + bias;
      const jBy = (hash(idx * 41 + 63) - 0.5) * EDGE_JITTER * 2 - bias * 0.6;
      sideA.push({ x: x + jAx, y: y + jAy, dist: accum });
      sideB.push({ x: x + jBx, y: y + jBy, dist: accum });
      idx++;
    }
  }
  tracks = { main, sideA, sideB, totalLen: Math.max(1, accum) };
}

function pointAtDist(pts, targetDist) {
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].dist >= targetDist) {
      const a = pts[i - 1];
      const b = pts[i];
      const seg = Math.max(0.001, b.dist - a.dist);
      const t = (targetDist - a.dist) / seg;
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        ang: Math.atan2(b.y - a.y, b.x - a.x),
      };
    }
  }
  const last = pts[pts.length - 1];
  const prev = pts[Math.max(0, pts.length - 2)];
  return { x: last.x, y: last.y, ang: Math.atan2(last.y - prev.y, last.x - prev.x) };
}

function strokePolylineTo(targetCtx, pts, maxDist) {
  if (pts.length < 2 || maxDist <= 0) return;
  targetCtx.beginPath();
  targetCtx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p.dist <= maxDist) {
      targetCtx.lineTo(p.x, p.y);
    } else {
      const prev = pts[i - 1];
      const t = (maxDist - prev.dist) / Math.max(0.001, p.dist - prev.dist);
      targetCtx.lineTo(prev.x + (p.x - prev.x) * t, prev.y + (p.y - prev.y) * t);
      break;
    }
  }
  targetCtx.stroke();
}

// Render an exact brushed metallic foil snapshot of the outgoing view so `destination-out` erases it.
function snapshotView(viewIndex) {
  const view = views[viewIndex];
  const isFoil = viewIndex === 0;
  snapCtx.save();
  snapCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

  if (isFoil) {
    const grad = snapCtx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#dcd8cf');
    grad.addColorStop(0.32, '#bbb6ac');
    grad.addColorStop(0.54, '#e3dfd6');
    grad.addColorStop(0.8, '#aca79e');
    grad.addColorStop(1, '#ccc8be');
    snapCtx.fillStyle = grad;
    snapCtx.fillRect(0, 0, width, height);

    // Subtle brushed diagonal metallic foil sheen lines.
    snapCtx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    snapCtx.lineWidth = 2;
    for (let x = -height; x < width + height; x += 14) {
      snapCtx.beginPath();
      snapCtx.moveTo(x, 0);
      snapCtx.lineTo(x + height * 0.62, height);
      snapCtx.stroke();
    }
  } else {
    const rad = snapCtx.createRadialGradient(width * 0.75, height * 0.32, 0, width * 0.75, height * 0.32, width * 0.8);
    rad.addColorStop(0, '#2b1a16');
    rad.addColorStop(0.56, '#141110');
    rad.addColorStop(1, '#0c0a0a');
    snapCtx.fillStyle = rad;
    snapCtx.fillRect(0, 0, width, height);
  }

  // Draw the framed artwork card at its exact viewport rectangle.
  const card = view.querySelector('.card');
  const img = card.querySelector('img');
  const cr = card.getBoundingClientRect();
  drawCover(snapCtx, img, cr.left, cr.top, cr.width, cr.height);
  snapCtx.strokeStyle = isFoil ? 'rgba(23, 22, 20, 0.25)' : 'rgba(231, 194, 103, 0.36)';
  snapCtx.lineWidth = 1;
  snapCtx.strokeRect(cr.left, cr.top, cr.width, cr.height);

  // Draw matching typographic headline & serial stamp onto the foil layer.
  const copyRect = view.querySelector('.copy').getBoundingClientRect();
  const h1Rect = view.querySelector('h1').getBoundingClientRect();
  const hSize = Math.round(Math.min(92, Math.max(46, width * 0.056)));

  snapCtx.fillStyle = isFoil ? '#171614' : '#f6efe4';
  snapCtx.font = `700 ${hSize}px "Mona Sans", Inter, sans-serif`;
  snapCtx.textBaseline = 'top';
  snapCtx.fillText(isFoil ? 'SILVER' : 'VERMILION', h1Rect.left, h1Rect.top);

  snapCtx.fillStyle = isFoil ? '#4b4740' : '#f0542c';
  snapCtx.font = `italic 400 ${Math.round(hSize * 0.9)}px Lora, Georgia, serif`;
  snapCtx.fillText(isFoil ? 'Coating' : 'Reserve', h1Rect.left, h1Rect.top + hSize * 0.92);

  // Subtle foil-stamped serial tag & copy placeholder lines matching layout weight.
  snapCtx.strokeStyle = isFoil ? 'rgba(23, 22, 20, 0.3)' : 'rgba(231, 194, 103, 0.45)';
  snapCtx.strokeRect(copyRect.left, copyRect.top, 210, 26);
  snapCtx.fillStyle = isFoil ? '#2c2924' : '#e7c267';
  snapCtx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  snapCtx.fillText(isFoil ? 'LOT 042 · UNSCRATCHED FOIL' : 'PROOF 042 · COLLECTOR REVEAL', copyRect.left + 12, copyRect.top + 8);

  const ledeRect = view.querySelector('.lede').getBoundingClientRect();
  snapCtx.fillStyle = isFoil ? 'rgba(54, 51, 46, 0.72)' : 'rgba(183, 175, 165, 0.72)';
  snapCtx.font = '400 16px Inter, sans-serif';
  const lines = isFoil
    ? ['A brushed pewter latex layer seals the collector print beneath.', 'Rubbed off in rapid diagonal coin strokes to uncover the proof.']
    : ['With the metallic latex scraped away, the numbered vermilion proof', 'surfaces cleanly on deep obsidian stock.'];
  lines.forEach((line, idx) => snapCtx.fillText(line, ledeRect.left, ledeRect.top + idx * 26));

  snapCtx.restore();
}

function buildFlakes(paletteIndex) {
  const colors = FLAKE_PALETTES[paletteIndex];
  const list = [];
  for (let i = 0; i < SHAVING_COUNT; i++) {
    const tSpawn = (i / SHAVING_COUNT) * 0.92;
    const pt = pointAtDist(tracks.main, tSpawn * tracks.totalLen);
    const h1 = hash(i * 17 + paletteIndex * 101);
    const h2 = hash(i * 31 + 7.3);
    const h3 = hash(i * 53 + 19.1);
    const spread = width * BASE_STROKE * 0.55;
    list.push({
      tSpawn,
      life: 0.22 + h2 * 0.2,
      x: pt.x + (h1 - 0.5) * spread,
      y: pt.y + (h2 - 0.5) * spread,
      vx: (h1 - 0.5) * 250,
      vy: -70 - h3 * 140,
      w: 5 + h2 * 9,
      h: 3 + h1 * 5,
      rot: h3 * Math.PI * 2,
      spin: (h1 - 0.5) * 14,
      color: colors[Math.floor(h3 * colors.length) % colors.length],
    });
  }
  return list;
}

function drawCoin(x, y, angle, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(6, 10, 34, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createLinearGradient(-32, -18, 32, 18);
  grad.addColorStop(0, '#fce9aa');
  grad.addColorStop(0.45, '#d4a342');
  grad.addColorStop(0.75, '#f7dd8b');
  grad.addColorStop(1, '#856018');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#5e420e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 34, 17, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 252, 232, 0.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(-2, -1, 26, 10, -0.35, -2.5, -0.4);
  ctx.stroke();
  ctx.restore();
}

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  [canvas, snapCanvas, foilCanvas].forEach((c) => {
    c.width = Math.round(width * DPR);
    c.height = Math.round(height * DPR);
  });
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  foilCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildTracks();
}

function finishTransition() {
  ctx.clearRect(0, 0, width, height);
  current = inIndex;
  animating = false;
  manualActive = false;
}

function renderFrame(now) {
  if (!animating) return;
  const elapsed = (now - startTime) / 1000;
  const progress = Math.min(1, Math.max(0, elapsed / DURATION));

  const drawProgress = Math.min(1, progress / 0.88);
  const clamped = Math.pow(drawProgress, 1.12);
  const maxDist = clamped * tracks.totalLen;
  const extra = progress > 0.74 ? ((progress - 0.74) / 0.26) * width * 0.12 : 0;
  const bw = width * BASE_STROKE + extra;

  // Step 1: Copy cached foil view into offscreen foil buffer and punch out jagged coin tracks.
  foilCtx.save();
  foilCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  foilCtx.globalCompositeOperation = 'source-over';
  foilCtx.clearRect(0, 0, width, height);
  foilCtx.drawImage(snapCanvas, 0, 0, width, height);

  // Subtle scraped metallic lip border right before punching out the hole.
  foilCtx.lineCap = 'round';
  foilCtx.lineJoin = 'round';
  foilCtx.strokeStyle = outIndex === 0 ? 'rgba(65, 60, 54, 0.45)' : 'rgba(231, 194, 103, 0.45)';
  foilCtx.lineWidth = bw + 12;
  strokePolylineTo(foilCtx, tracks.main, maxDist);

  // Punch transparent scratched grooves straight through the foil coating!
  foilCtx.globalCompositeOperation = 'destination-out';
  foilCtx.strokeStyle = '#000';
  foilCtx.lineWidth = bw;
  strokePolylineTo(foilCtx, tracks.main, maxDist);
  foilCtx.lineWidth = bw * 0.56;
  strokePolylineTo(foilCtx, tracks.sideA, maxDist);
  strokePolylineTo(foilCtx, tracks.sideB, maxDist);
  foilCtx.restore();

  // Step 2: Paint the scratched foil onto the main canvas with final corner wisp fade.
  ctx.clearRect(0, 0, width, height);
  const foilAlpha = progress > 0.84 ? Math.max(0, 1 - (progress - 0.84) / 0.13) : 1;
  if (foilAlpha > 0.005) {
    ctx.globalAlpha = foilAlpha;
    ctx.drawImage(foilCanvas, 0, 0, width, height);
    ctx.globalAlpha = 1;
  }

  // Step 3: Scatter tumbling metallic foil shavings shed beneath the coin.
  for (let i = 0; i < flakes.length; i++) {
    const f = flakes[i];
    if (clamped < f.tSpawn) continue;
    const ageSec = ((clamped - f.tSpawn) * DURATION) / 0.88;
    if (ageSec <= 0 || ageSec >= f.life * DURATION) continue;
    const normAge = ageSec / (f.life * DURATION);

    const x = f.x + f.vx * ageSec;
    const y = f.y + f.vy * ageSec + 0.5 * GRAVITY * ageSec * ageSec;
    const alpha = Math.pow(1 - normAge, 1.25);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(f.rot + f.spin * ageSec);
    ctx.fillStyle = f.color;
    ctx.fillRect(-f.w * 0.5, -f.h * 0.5, f.w, f.h);
    ctx.restore();
  }

  // Step 4: Render gleaming brushed-brass coin edge scraping along the active tip.
  if (clamped > 0.01 && clamped < 0.96) {
    const tip = pointAtDist(tracks.main, maxDist);
    const coinAlpha = clamped > 0.84 ? (0.96 - clamped) / 0.12 : 1;
    drawCoin(tip.x, tip.y, tip.ang, coinAlpha);
  }

  if (progress >= 1) {
    finishTransition();
  } else {
    requestAnimationFrame(renderFrame);
  }
}

function triggerTransition() {
  if (animating) return;
  outIndex = current;
  inIndex = (current + 1) % views.length;

  snapshotView(outIndex);
  flakes = buildFlakes(outIndex);

  // Swap live DOM immediately underneath the opaque metallic foil snapshot!
  views[outIndex].classList.remove('is-active');
  views[inIndex].classList.add('is-active');
  topbar.classList.toggle('is-dark', inIndex === 1);
  triggerLabel.textContent = LABELS[inIndex];

  animating = true;
  manualActive = false;
  startTime = performance.now();
  renderFrame(startTime);
  requestAnimationFrame(renderFrame);
}

// Optional interactive rubbing: drag directly on the card to scratch custom grooves off manually.
stage.addEventListener('pointerdown', (e) => {
  if (animating || e.target.closest('[data-trigger]')) return;
  dragging = true;
  if (!manualActive) {
    outIndex = current;
    inIndex = (current + 1) % views.length;
    snapshotView(outIndex);
    views[outIndex].classList.remove('is-active');
    views[inIndex].classList.add('is-active');
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(snapCanvas, 0, 0, width, height);
    manualActive = true;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(e.clientX, e.clientY, width * 0.042, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
});

window.addEventListener('pointermove', (e) => {
  if (!dragging || animating) return;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(e.clientX, e.clientY, width * 0.042, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
});

window.addEventListener('pointerup', () => {
  dragging = false;
});

resize();
window.addEventListener('resize', resize);
trigger.addEventListener('click', triggerTransition);
