/**
 * Log Drive Jam Break.
 * A scroll-scrubbed spring river drive rendered on 2D canvas:
 * 0.00 -> pine logs riding the pewter current cleanly downriver
 * 0.50 -> key log wedged at the granite bend with a dense jam arch piled upstream
 * 1.00 -> key log pulled free and the pent-up river flushing logs through in whitewater
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOG_COUNT = 38;
const BEND_S = 0.52;
const JAM_PEAK = 0.52;
const CURRENT_RIBBONS = 24;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const jammedEl = document.querySelector('[data-jammed]');
const fillEl = document.querySelector('[data-fill]');

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(90311);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// River centerline parametric function s in [-0.15..1.15] -> normalized viewport (x, y)
// Keeps the entire river on the right ~56% of the viewport so the left spruce bank holds the copy cleanly.
function riverPoint(s) {
  const x =
    0.72 +
    Math.sin(s * Math.PI * 1.45 - 0.55) * 0.115 -
    Math.exp(-(((s - BEND_S) / 0.22) ** 2)) * 0.065;
  const y = -0.06 + s * 1.12;
  return { x, y };
}

function riverFrame(s) {
  const eps = 0.004;
  const p0 = riverPoint(s - eps);
  const p1 = riverPoint(s + eps);
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy) || 1;
  const tx = dx / len;
  const ty = dy / len;
  // Normal pointing right of flow
  const nx = -ty;
  const ny = tx;
  const angle = Math.atan2(ty, tx);
  return { pt: riverPoint(s), tx, ty, nx, ny, angle };
}

// Channel half-width narrows sharply at the granite bend choke
function riverHalfWidth(s) {
  const pinch = Math.exp(-(((s - BEND_S) / 0.11) ** 2)) * 0.042;
  return 0.122 - pinch;
}

// Precompute spruce trees along both banks
const trees = [];
for (let i = 0; i < 85; i++) {
  const rx = rng();
  const ry = rng();
  const sApprox = clamp((ry + 0.06) / 1.12, 0, 1);
  const center = riverPoint(sApprox);
  const hw = riverHalfWidth(sApprox);
  // Keep clear of the water channel and keep left copy zone airy
  if (Math.abs(rx - center.x) < hw + 0.032) continue;
  trees.push({
    x: rx,
    y: ry,
    r: 0.012 + rng() * 0.018,
    shade: rng(),
  });
}

// Precompute pine logs with three deterministic poses: free drift, jam arch, and flush
const logs = Array.from({ length: LOG_COUNT }, (_, i) => {
  const isKey = i === 0;
  const rank = i / (LOG_COUNT - 1);
  const len = isKey ? 0.095 : 0.056 + rng() * 0.032;
  const thick = isKey ? 0.0155 : 0.0105 + rng() * 0.0045;
  const tone = rng();

  // Stage 0 (free drift): evenly distributed down the full river
  const driftS = isKey ? 0.34 : 0.04 + rank * 0.92 + (rng() - 0.5) * 0.03;
  const driftLat = isKey ? 0.15 : (rng() - 0.5) * 1.15;
  const driftAngleOff = (rng() - 0.5) * 0.24;

  // Stage 1 (jam arch): key log wedged transversely at BEND_S, rest packed upstream in an arch
  const archRow = Math.floor(i / 5);
  const archCol = (i % 5) / 4 - 0.5;
  const jamS = isKey
    ? BEND_S + 0.005
    : BEND_S - 0.032 - archRow * 0.038 - Math.abs(archCol) * 0.025 + (rng() - 0.5) * 0.016;
  const jamLat = isKey ? 0.02 : archCol * 1.55 + (rng() - 0.5) * 0.28;
  const jamAngleOff = isKey
    ? Math.PI * 0.48
    : (rng() - 0.5) * 1.45 + archCol * 0.55;

  // Stage 2 (flush): key log swings downstream and all logs surge into the lower channel
  const flushS = isKey
    ? 0.88
    : 0.32 + (1 - rank) * 0.66 + (rng() - 0.5) * 0.04;
  const flushLat = isKey ? 0.12 : (rng() - 0.5) * 1.32;
  const flushAngleOff = (rng() - 0.5) * 0.42;

  return {
    isKey,
    len,
    thick,
    tone,
    driftS,
    driftLat,
    driftAngleOff,
    jamS,
    jamLat,
    jamAngleOff,
    flushS,
    flushLat,
    flushAngleOff,
  };
});

// Precompute pewter current ribbons
const ribbons = Array.from({ length: CURRENT_RIBBONS }, (_, i) => ({
  lat: ((i / (CURRENT_RIBBONS - 1)) - 0.5) * 1.45,
  sOffset: rng(),
  len: 0.07 + rng() * 0.11,
  bright: rng() > 0.5,
}));

let width = 1280;
let height = 720;
let dpr = 1;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(getScrollProgress());
}

function getScrollProgress() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return clamp(window.scrollY / maxScroll, 0, 1);
}

function drawBanksAndRiver(p) {
  // Spruce-green forested valley backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#1e352a');
  bgGrad.addColorStop(0.55, '#243f32');
  bgGrad.addColorStop(1, '#192d23');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle contour lines on the banks
  ctx.strokeStyle = 'rgba(130, 168, 146, 0.08)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    for (let k = 0; k <= 36; k++) {
      const s = -0.1 + (k / 36) * 1.2;
      const f = riverFrame(s);
      const hw = riverHalfWidth(s) + 0.045 + i * 0.038;
      const x = (f.pt.x - f.nx * hw) * width;
      const y = (f.pt.y - f.ny * hw) * height;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Gravel shoal / rocky river edge
  const steps = 44;
  function traceChannel(extraW) {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const s = -0.12 + (i / steps) * 1.24;
      const f = riverFrame(s);
      const hw = riverHalfWidth(s) + extraW;
      const x = (f.pt.x - f.nx * hw) * width;
      const y = (f.pt.y - f.ny * hw) * height;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const s = -0.12 + (i / steps) * 1.24;
      const f = riverFrame(s);
      const hw = riverHalfWidth(s) + extraW;
      const x = (f.pt.x + f.nx * hw) * width;
      const y = (f.pt.y + f.ny * hw) * height;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  traceChannel(0.016);
  ctx.fillStyle = '#475452';
  ctx.fill();

  // Spring pewter water channel
  traceChannel(0);
  const waterGrad = ctx.createLinearGradient(width * 0.5, 0, width * 0.9, height);
  waterGrad.addColorStop(0, '#72838c');
  waterGrad.addColorStop(0.5, '#596972');
  waterGrad.addColorStop(1, '#475760');
  ctx.fillStyle = waterGrad;
  ctx.fill();

  // Deeper mid-channel thalweg
  traceChannel(-0.042);
  ctx.fillStyle = 'rgba(34, 46, 54, 0.28)';
  ctx.fill();

  // Granite rock promontory at the bend (causes the key log to snag)
  const bendF = riverFrame(BEND_S);
  const bendHW = riverHalfWidth(BEND_S);
  const rockX = (bendF.pt.x + bendF.nx * (bendHW + 0.008)) * width;
  const rockY = (bendF.pt.y + bendF.ny * (bendHW + 0.008)) * height;

  ctx.save();
  ctx.translate(rockX, rockY);
  ctx.fillStyle = '#3b4346';
  ctx.beginPath();
  ctx.ellipse(0, 0, width * 0.036, height * 0.042, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5c666a';
  ctx.beginPath();
  ctx.ellipse(-6, -5, width * 0.024, height * 0.028, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Current ribbons & whitewater surge
  const jamFactor = smoothstep(0.18, JAM_PEAK, p) * (1 - smoothstep(0.58, 0.8, p));
  const flushFactor = smoothstep(0.58, 0.95, p);

  ctx.save();
  ctx.lineCap = 'round';
  for (const r of ribbons) {
    const flowShift = p * 0.95;
    let s0 = (r.sOffset + flowShift) % 1.05 - 0.05;
    // During the jam, downstream water slows and upstream piles with whitewater
    const isDownstream = s0 > BEND_S;
    const isFoam =
      (jamFactor > 0.25 && s0 > BEND_S - 0.24 && s0 < BEND_S + 0.02) ||
      (flushFactor > 0.2 && s0 > BEND_S - 0.12);

    ctx.beginPath();
    const segs = 10;
    for (let i = 0; i <= segs; i++) {
      const s = s0 + (i / segs) * r.len;
      const f = riverFrame(s);
      const hw = riverHalfWidth(s) * 0.84;
      const x = (f.pt.x + f.nx * hw * r.lat) * width;
      const y = (f.pt.y + f.ny * hw * r.lat) * height;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }

    if (isFoam) {
      ctx.strokeStyle = `rgba(232, 240, 243, ${lerp(0.28, 0.72, Math.max(jamFactor, flushFactor))})`;
      ctx.lineWidth = lerp(2, 4.2, flushFactor);
    } else {
      const alpha = isDownstream && jamFactor > 0.4 ? 0.14 : r.bright ? 0.34 : 0.22;
      ctx.strokeStyle = `rgba(186, 202, 210, ${alpha})`;
      ctx.lineWidth = r.bright ? 2.2 : 1.4;
    }
    ctx.stroke();
  }
  ctx.restore();

  // Whitewater splash collar at the bend during jam peak and flush release
  const churn = Math.max(jamFactor * 0.85, flushFactor);
  if (churn > 0.05) {
    const fx = bendF.pt.x * width;
    const fy = bendF.pt.y * height;
    const foamGrad = ctx.createRadialGradient(fx, fy, 6, fx, fy + flushFactor * 55, width * 0.11);
    foamGrad.addColorStop(0, `rgba(236, 244, 247, ${churn * 0.55})`);
    foamGrad.addColorStop(0.6, `rgba(188, 206, 214, ${churn * 0.22})`);
    foamGrad.addColorStop(1, 'rgba(140, 162, 172, 0)');
    ctx.fillStyle = foamGrad;
    ctx.beginPath();
    ctx.arc(fx, fy + flushFactor * 40, width * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spruce trees along the banks (top-down dark evergreen rosettes)
  for (const t of trees) {
    const tx = t.x * width;
    const ty = t.y * height;
    const tr = t.r * Math.min(width, height);
    ctx.fillStyle = 'rgba(10, 20, 15, 0.34)';
    ctx.beginPath();
    ctx.arc(tx + 3, ty + 4, tr, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = t.shade > 0.5 ? '#2c4f3d' : '#1f3b2d';
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = t.shade > 0.5 ? '#3d6b52' : '#2f5642';
    ctx.beginPath();
    ctx.arc(tx - tr * 0.18, ty - tr * 0.18, tr * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLogs(p) {
  // Two-phase interpolation:
  // p in [0 .. JAM_PEAK]: free drift -> jam arch
  // p in [JAM_PEAK .. 1]: jam arch -> key log pull & flush
  const toJam = smoothstep(0.04, JAM_PEAK, p);
  const toFlush = smoothstep(JAM_PEAK + 0.04, 0.98, p);
  const keyHighlight = smoothstep(0.24, 0.48, p) * (1 - smoothstep(0.76, 0.96, p));

  for (let i = logs.length - 1; i >= 0; i--) {
    const log = logs[i];
    let s, lat, angleOff;
    if (p <= JAM_PEAK) {
      s = lerp(log.driftS, log.jamS, toJam);
      lat = lerp(log.driftLat, log.jamLat, toJam);
      angleOff = lerp(log.driftAngleOff, log.jamAngleOff, toJam);
    } else {
      // Key log pulls out slightly earlier than the trailing raft
      const pullEase = log.isKey ? smoothstep(JAM_PEAK + 0.01, 0.84, p) : toFlush;
      s = lerp(log.jamS, log.flushS, pullEase);
      lat = lerp(log.jamLat, log.flushLat, pullEase);
      angleOff = lerp(log.jamAngleOff, log.flushAngleOff, pullEase);
    }

    const f = riverFrame(s);
    const hw = riverHalfWidth(s) * 0.78;
    const x = (f.pt.x + f.nx * hw * lat) * width;
    const y = (f.pt.y + f.ny * hw * lat) * height;
    const lenPx = log.len * Math.min(width, height) * 1.45;
    const thickPx = log.thick * Math.min(width, height) * 1.35;
    const angle = f.angle + angleOff;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Subtle water shadow beneath log
    ctx.fillStyle = 'rgba(20, 30, 36, 0.42)';
    ctx.beginPath();
    ctx.roundRect(-lenPx * 0.5 + 3, -thickPx * 0.5 + 4, lenPx, thickPx, thickPx * 0.42);
    ctx.fill();

    // Pine tan timber body
    const grad = ctx.createLinearGradient(0, -thickPx * 0.5, 0, thickPx * 0.5);
    if (log.isKey) {
      grad.addColorStop(0, '#f0cc96');
      grad.addColorStop(0.5, '#d9a462');
      grad.addColorStop(1, '#9c6b36');
    } else if (log.tone > 0.5) {
      grad.addColorStop(0, '#deb37e');
      grad.addColorStop(0.55, '#bd8c55');
      grad.addColorStop(1, '#7c552d');
    } else {
      grad.addColorStop(0, '#cfa06b');
      grad.addColorStop(0.55, '#a87845');
      grad.addColorStop(1, '#6b4725');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(-lenPx * 0.5, -thickPx * 0.5, lenPx, thickPx, thickPx * 0.42);
    ctx.fill();

    // Dark bark outline & grain line
    ctx.strokeStyle = 'rgba(64, 41, 20, 0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(248, 224, 186, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-lenPx * 0.36, -thickPx * 0.14);
    ctx.lineTo(lenPx * 0.36, -thickPx * 0.14);
    ctx.stroke();

    // Cut end-grain caps
    ctx.fillStyle = '#e7c694';
    ctx.beginPath();
    ctx.ellipse(lenPx * 0.46, 0, thickPx * 0.24, thickPx * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Key log red-ochre timber blaze & highlight ring when wedged
    if (log.isKey) {
      ctx.fillStyle = '#c84b31';
      ctx.fillRect(-lenPx * 0.12, -thickPx * 0.48, lenPx * 0.24, thickPx * 0.96);

      if (keyHighlight > 0.04) {
        ctx.strokeStyle = `rgba(244, 210, 146, ${keyHighlight * 0.95})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-lenPx * 0.5 - 5, -thickPx * 0.5 - 5, lenPx + 10, thickPx + 10, thickPx * 0.6);
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}

function updateTelemetry(p) {
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;

  let label = '01 · Free Current';
  let jammed = 0;
  if (p < 0.24) {
    label = '01 · Free Current';
    jammed = Math.round(smoothstep(0.1, 0.24, p) * 6);
  } else if (p < 0.66) {
    label = '02 · Jam Arch Locked';
    const build = smoothstep(0.24, JAM_PEAK, p);
    const hold = 1 - smoothstep(0.58, 0.66, p) * 0.2;
    jammed = Math.round(lerp(6, LOG_COUNT, build) * hold);
  } else {
    label = '03 · Key Log Flush';
    jammed = Math.round(lerp(30, 0, smoothstep(0.66, 0.92, p)));
  }

  stateEl.textContent = label;
  jammedEl.textContent = `${String(jammed).padStart(2, '0')} / ${LOG_COUNT}`;
}

function draw(progress) {
  const p = clamp(progress, 0, 1);
  ctx.save();
  ctx.scale(dpr, dpr);

  drawBanksAndRiver(p);
  drawLogs(p);

  ctx.restore();
  updateTelemetry(p);
}

let rafPending = false;
function onScroll() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    draw(getScrollProgress());
  });
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', resize);
resize();
