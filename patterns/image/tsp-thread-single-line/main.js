import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const TARGET_POINTS = 5200;
const STEEL_PIN_COUNT = 38;
const TWO_OPT_WINDOW = 64;
const THREAD_WIDTH = 1.18;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const phaseLabel = document.getElementById('phase-label');
const metricLen = document.getElementById('metric-len');
const metricPts = document.getElementById('metric-pts');
const railFill = document.getElementById('rail-fill');

const proxy = { p: 0 };
let vw = 1280;
let vh = 720;
let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let boardRect = { x: 450, y: 80, w: 740, h: 480 };

// Normalized [0..1] ordered TSP path points
let pathPoints = [];
let steelPins = [];
let totalMeters = 18.4;

// Offscreen paper grain cache so each scroll frame is instant
const paperCache = document.createElement('canvas');
let paperReady = false;

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildTSPFromImage(img) {
  const sw = 180;
  const sh = 112;
  const off = document.createElement('canvas');
  off.width = sw;
  off.height = sh;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0, sw, sh);
  const data = octx.getImageData(0, 0, sw, sh).data;

  // Build weighted luminance CDF: darker pixels receive far higher probability
  const weights = new Float32Array(sw * sh);
  const cdf = new Float32Array(sw * sh);
  let sum = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = y * sw + x;
      const idx = i * 4;
      const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
      // Keep glowing sun clean white paper; compress dark mountain ridges into rich thread
      let w = Math.pow(clamp(1 - lum, 0, 1), 1.65);
      if (lum > 0.91) w = 0.008;
      // Slight gentle contour emphasis near ridge transitions
      if (x > 0 && y > 0) {
        const li = (y * sw + (x - 1)) * 4;
        const ti = ((y - 1) * sw + x) * 4;
        const lumL = (0.299 * data[li] + 0.587 * data[li + 1] + 0.114 * data[li + 2]) / 255;
        const lumT = (0.299 * data[ti] + 0.587 * data[ti + 1] + 0.114 * data[ti + 2]) / 255;
        const edge = Math.abs(lum - lumL) + Math.abs(lum - lumT);
        w += edge * 3.8;
      }
      sum += w;
      weights[i] = w;
      cdf[i] = sum;
    }
  }

  const rng = makeRng(42079);
  const rawPts = [];
  for (let k = 0; k < TARGET_POINTS; k++) {
    const target = rng() * sum;
    // Binary search CDF
    let lo = 0;
    let hi = cdf.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const px = lo % sw;
    const py = Math.floor(lo / sw);
    const nx = clamp((px + rng()) / sw, 0.015, 0.985);
    const ny = clamp((py + rng()) / sh, 0.02, 0.98);
    rawPts.push({ x: nx, y: ny });
  }

  // Greedy Nearest-Neighbor tour starting from top-right (near the spool exit edge)
  const n = rawPts.length;
  const used = new Uint8Array(n);
  const tour = new Array(n);

  let curIdx = 0;
  let bestStart = Infinity;
  for (let i = 0; i < n; i++) {
    const dx = rawPts[i].x - 0.96;
    const dy = rawPts[i].y - 0.94;
    const d = dx * dx + dy * dy;
    if (d < bestStart) {
      bestStart = d;
      curIdx = i;
    }
  }

  used[curIdx] = 1;
  tour[0] = rawPts[curIdx];

  for (let step = 1; step < n; step++) {
    const prev = tour[step - 1];
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      const dx = (rawPts[i].x - prev.x) * 1.58;
      const dy = rawPts[i].y - prev.y;
      const d = dx * dx + dy * dy;
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    used[best] = 1;
    tour[step] = rawPts[best];
  }

  // Fast local 2-opt uncrossing pass so the thread reads silky and crisp
  const dist2 = (a, b) => {
    const dx = (a.x - b.x) * 1.6;
    const dy = a.y - b.y;
    return dx * dx + dy * dy;
  };
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < n - 3; i++) {
      const limit = Math.min(n - 2, i + TWO_OPT_WINDOW);
      for (let j = i + 2; j <= limit; j++) {
        const a = tour[i];
        const b = tour[i + 1];
        const c = tour[j];
        const d = tour[j + 1];
        if (dist2(a, b) + dist2(c, d) > dist2(a, c) + dist2(b, d) + 1e-7) {
          // Reverse sub-segment [i+1 .. j]
          let l = i + 1;
          let r = j;
          while (l < r) {
            const tmp = tour[l];
            tour[l] = tour[r];
            tour[r] = tmp;
            l++;
            r--;
          }
        }
      }
    }
  }

  pathPoints = tour;

  // Estimate physical thread length in meters for readout
  let lenSum = 0;
  for (let i = 1; i < n; i++) {
    lenSum += Math.hypot((tour[i].x - tour[i - 1].x) * 0.72, (tour[i].y - tour[i - 1].y) * 0.45);
  }
  totalMeters = lenSum;

  // Place crisp structural steel pins around the perimeter & inside key silhouette nodes
  steelPins = [
    { x: 0.03, y: 0.04 },
    { x: 0.97, y: 0.04 },
    { x: 0.03, y: 0.96 },
    { x: 0.97, y: 0.96 },
    { x: 0.5, y: 0.035 },
    { x: 0.5, y: 0.965 },
    { x: 0.03, y: 0.5 },
    { x: 0.97, y: 0.5 }
  ];
  const stepPin = Math.floor(n / (STEEL_PIN_COUNT - steelPins.length));
  for (let k = 10; k < n - 10 && steelPins.length < STEEL_PIN_COUNT; k += stepPin) {
    steelPins.push({ x: tour[k].x, y: tour[k].y });
  }
}

function buildPaperTexture() {
  paperCache.width = Math.max(1, Math.round(vw));
  paperCache.height = Math.max(1, Math.round(vh));
  const pctx = paperCache.getContext('2d');

  // Warm archival rag background
  const bg = pctx.createLinearGradient(0, 0, vw, vh);
  bg.addColorStop(0, '#f3ecdf');
  bg.addColorStop(0.6, '#ece2d1');
  bg.addColorStop(1, '#e1d4be');
  pctx.fillStyle = bg;
  pctx.fillRect(0, 0, vw, vh);

  // Fine cotton rag fibers
  const rng = makeRng(9121);
  for (let i = 0; i < 2600; i++) {
    const x = rng() * vw;
    const y = rng() * vh;
    const len = 3 + rng() * 11;
    const ang = rng() * Math.PI * 2;
    pctx.strokeStyle = rng() > 0.48 ? 'rgba(130, 112, 88, 0.065)' : 'rgba(255, 252, 244, 0.25)';
    pctx.lineWidth = 0.7;
    pctx.beginPath();
    pctx.moveTo(x, y);
    pctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    pctx.stroke();
  }

  paperReady = true;
}

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const availW = Math.min(vw * 0.56, 756);
  const availH = Math.min(vh * 0.76, 480);
  let w = availW;
  let h = w / 1.58;
  if (h > availH) {
    h = availH;
    w = h * 1.58;
  }
  const x = Math.max(vw * 0.365, vw - w - Math.max(54, vw * 0.055));
  const y = (vh - h) * 0.45;
  boardRect = { x, y, w, h };

  buildPaperTexture();
  render(proxy.p);
}

function drawPinboardSurface() {
  const { x, y, w, h } = boardRect;
  const pad = 20;

  // Soft realistic drop shadow under archival mounting board
  ctx.save();
  ctx.shadowColor = 'rgba(54, 41, 27, 0.16)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 16;
  ctx.shadowOffsetX = 6;
  ctx.fillStyle = '#f8f2e7';
  ctx.fillRect(x - pad, y - pad, w + pad * 2, h + pad * 2);
  ctx.restore();

  // Subtle recessed inner board edge
  ctx.strokeStyle = 'rgba(66, 52, 36, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - pad, y - pad, w + pad * 2, h + pad * 2);

  // Inner archival plate hairline + faint alignment rules (always visible on empty board)
  ctx.strokeStyle = 'rgba(104, 88, 68, 0.14)';
  ctx.lineWidth = 0.9;
  ctx.strokeRect(x, y, w, h);

  ctx.strokeStyle = 'rgba(104, 88, 68, 0.055)';
  for (let i = 1; i < 6; i++) {
    const gx = x + (w / 6) * i;
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  for (let j = 1; j < 4; j++) {
    const gy = y + (h / 4) * j;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
    ctx.stroke();
  }

  // Tiny registration crosses in corners
  ctx.strokeStyle = 'rgba(169, 68, 38, 0.42)';
  ctx.lineWidth = 1;
  [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h]
  ].forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy);
    ctx.lineTo(cx + 7, cy);
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx, cy + 7);
    ctx.stroke();
  });
}

function drawSteelPin(px, py) {
  // Subtle cast shadow angled down-right
  ctx.fillStyle = 'rgba(32, 24, 16, 0.24)';
  ctx.beginPath();
  ctx.ellipse(px + 2.8, py + 3.4, 3.1, 2.2, 0.65, 0, Math.PI * 2);
  ctx.fill();

  // Metallic pinhole halo
  ctx.fillStyle = 'rgba(40, 32, 24, 0.32)';
  ctx.beginPath();
  ctx.arc(px, py, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Brushed steel pinhead
  const g = ctx.createRadialGradient(px - 1.1, py - 1.2, 0.2, px, py, 3.3);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.38, '#c5cbd1');
  g.addColorStop(0.76, '#6e767f');
  g.addColorStop(1, '#31353a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(px, py, 3.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawBrassSpool(cx, cy, amount, progress) {
  const outerR = 32;
  const threadR = 11 + amount * 16.5;

  // Cast shadow
  ctx.save();
  ctx.shadowColor = 'rgba(36, 26, 16, 0.28)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 9;

  // Bottom brass flange
  const flange = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, outerR);
  flange.addColorStop(0, '#f3dcab');
  flange.addColorStop(0.55, '#c29248');
  flange.addColorStop(1, '#71501f');
  ctx.fillStyle = flange;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Dark coiled thread wound onto spool barrel
  const coil = ctx.createRadialGradient(cx - 4, cy - 4, 4, cx, cy, threadR);
  coil.addColorStop(0, '#3a342e');
  coil.addColorStop(0.7, '#1d1915');
  coil.addColorStop(1, '#100e0c');
  ctx.fillStyle = coil;
  ctx.beginPath();
  ctx.arc(cx, cy, threadR, 0, Math.PI * 2);
  ctx.fill();

  // Concentric winding rings rotating gently as it spools
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(progress * 26);
  ctx.strokeStyle = 'rgba(130, 120, 108, 0.28)';
  ctx.lineWidth = 0.8;
  for (let r = 13; r < threadR - 1; r += 3.2) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 1.65);
    ctx.stroke();
  }
  ctx.restore();

  // Top brass cap + spindle hole
  const cap = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 11);
  cap.addColorStop(0, '#fae6bc');
  cap.addColorStop(0.65, '#b88840');
  cap.addColorStop(1, '#5e4016');
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2d241b';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.8, 0, Math.PI * 2);
  ctx.fill();
}

function render(p) {
  const progress = clamp(p, 0, 1);

  if (paperReady) {
    ctx.drawImage(paperCache, 0, 0);
  } else {
    ctx.fillStyle = '#efe6d7';
    ctx.fillRect(0, 0, vw, vh);
  }

  drawPinboardSurface();

  if (!pathPoints.length) return;

  const { x, y, w, h } = boardRect;
  const spoolX = Math.min(vw - 56, x + w + 26);
  const spoolY = Math.min(vh - 54, y + h + 38);

  // Faint pinhole ghosts marking the empty pinboard silhouette (super subtle tactile clue)
  const ghostAlpha = 0.04 + progress * 0.055;
  ctx.fillStyle = `rgba(90, 76, 60, ${ghostAlpha.toFixed(3)})`;
  for (let i = 0; i < pathPoints.length; i += 6) {
    const pt = pathPoints[i];
    ctx.fillRect(x + pt.x * w - 0.5, y + pt.y * h - 0.5, 1.2, 1.2);
  }

  // How many vertices remain wound on the pinboard
  // p=0 => 100% wound; p=0.5 => ~48% wound with taut live filament to spool; p=1 => 0% empty pinboard
  const remainFrac = 1 - progress;
  const activeCount = Math.round(remainFrac * (pathPoints.length - 1));

  if (activeCount > 1) {
    ctx.save();
    ctx.strokeStyle = '#171310';
    ctx.lineWidth = THREAD_WIDTH;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.94;

    ctx.beginPath();
    ctx.moveTo(x + pathPoints[0].x * w, y + pathPoints[0].y * h);
    for (let i = 1; i <= activeCount; i++) {
      ctx.lineTo(x + pathPoints[i].x * w, y + pathPoints[i].y * h);
    }
    ctx.stroke();
    ctx.restore();

    // Subtle secondary tension highlight along top pass for fiber depth
    ctx.save();
    ctx.strokeStyle = 'rgba(28, 22, 18, 0.25)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(x + pathPoints[0].x * w + 0.8, y + pathPoints[0].y * h + 0.8);
    for (let i = 1; i <= activeCount; i += 2) {
      ctx.lineTo(x + pathPoints[i].x * w + 0.8, y + pathPoints[i].y * h + 0.8);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Steel pins pinned cleanly on the board (always stay put!)
  for (let i = 0; i < steelPins.length; i++) {
    const sp = steelPins[i];
    drawSteelPin(x + sp.x * w, y + sp.y * h);
  }

  // Live taut thread stretching from the unwinding vertex straight to the rotating brass spool
  if (activeCount > 0 && progress > 0.01 && progress < 0.995) {
    const head = pathPoints[activeCount];
    const hx = x + head.x * w;
    const hy = y + head.y * h;

    // Slight shadow beneath suspended taut filament
    ctx.save();
    ctx.strokeStyle = 'rgba(40, 28, 18, 0.16)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(hx + 3, hy + 5);
    ctx.lineTo(spoolX - 6, spoolY - 4);
    ctx.stroke();

    // Active rust-tinted marker ring around the unwinding point
    ctx.strokeStyle = '#a94426';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp taut thread filament
    ctx.strokeStyle = '#181410';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(spoolX - 9, spoolY - 8);
    ctx.stroke();
    ctx.restore();
  }

  // Short loose tail peeking beside spool on empty pinboard (Stop 2)
  if (progress >= 0.98) {
    ctx.save();
    ctx.strokeStyle = '#1b1612';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(spoolX - 20, spoolY - 12);
    ctx.quadraticCurveTo(spoolX - 58, spoolY - 36, spoolX - 78, spoolY - 18);
    ctx.stroke();
    ctx.restore();
  }

  // Draw rotating brass spool (grows fuller as scroll spools thread off the board)
  drawBrassSpool(spoolX, spoolY, progress, progress);

  // Small caption tucked cleanly below the pinboard mat
  ctx.fillStyle = 'rgba(92, 80, 66, 0.72)';
  ctx.font = '500 10px "Inter Var", sans-serif';
  ctx.fillText('WARM RAG BOARD · 720 × 450 MM', x, y + h + 40);

  // Update crisp UI readouts
  railFill.style.transform = `scaleX(${progress.toFixed(3)})`;
  metricLen.textContent = `${(remainFrac * totalMeters).toFixed(1)} m`;
  metricPts.textContent = Math.max(0, activeCount).toLocaleString('en-US');

  if (progress < 0.14) {
    phaseLabel.textContent = 'Fully Wound';
  } else if (progress < 0.92) {
    phaseLabel.textContent = 'Spooling Out';
  } else {
    phaseLabel.textContent = 'Empty Pinboard';
  }
}

const sourceImg = new Image();
sourceImg.src = '/assets/depth-color.jpg';
sourceImg.onload = () => {
  buildTSPFromImage(sourceImg);
  resize();
  initScroll();
};

function initScroll() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    proxy.p = 0;
    render(0);
    return;
  }

  render(0);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB
    },
    onUpdate: () => render(proxy.p)
  });
}

window.addEventListener('resize', resize);
