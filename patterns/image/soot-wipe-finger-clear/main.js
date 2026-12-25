import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scrub = 0.65;
const plateW = 680;
const plateH = 425;

const canvas = document.getElementById('soot-canvas');
canvas.width = plateW;
canvas.height = plateH;
const ctx = canvas.getContext('2d');

const candleCanvas = document.getElementById('candle-canvas');
const cctx = candleCanvas.getContext('2d');

const clearValEl = document.getElementById('clear-val');
const densityValEl = document.getElementById('density-val');
const wipeFillEl = document.getElementById('wipe-fill');
const phaseLabelEl = document.getElementById('phase-label');
const passLabelEl = document.getElementById('pass-label');
const footLabelEl = document.getElementById('foot-label');
const metaStateEl = document.getElementById('meta-state');
const stepEls = Array.from(document.querySelectorAll('.step'));

// Offscreen layers
const photoCanvas = document.createElement('canvas');
photoCanvas.width = plateW;
photoCanvas.height = plateH;
const phCtx = photoCanvas.getContext('2d');

const sootBase = document.createElement('canvas');
sootBase.width = plateW;
sootBase.height = plateH;
const sbCtx = sootBase.getContext('2d');

const sootLive = document.createElement('canvas');
sootLive.width = plateW;
sootLive.height = plateH;
const slCtx = sootLive.getContext('2d');

const rimCanvas = document.createElement('canvas');
rimCanvas.width = plateW;
rimCanvas.height = plateH;
const rCtx = rimCanvas.getContext('2d');

const maskCanvas = document.createElement('canvas');
maskCanvas.width = plateW;
maskCanvas.height = plateH;
const mCtx = maskCanvas.getContext('2d');

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Five organic broad finger-wipe bezier strokes
// First 2 carve bold diagonal streaks at p=0.5; remaining 3 open the soot-framed print by p=1
const strokes = [
  {
    start: 0.06,
    end: 0.34,
    pts: [
      [115, 290],
      [265, 195],
      [420, 125],
      [560, 88],
    ],
    r0: 36,
    r1: 58,
  },
  {
    start: 0.24,
    end: 0.56,
    pts: [
      [148, 355],
      [300, 265],
      [462, 200],
      [592, 165],
    ],
    r0: 42,
    r1: 52,
  },
  {
    start: 0.54,
    end: 0.78,
    pts: [
      [115, 145],
      [275, 114],
      [420, 92],
      [560, 116],
    ],
    r0: 52,
    r1: 66,
  },
  {
    start: 0.64,
    end: 0.9,
    pts: [
      [165, 326],
      [335, 314],
      [485, 294],
      [575, 256],
    ],
    r0: 54,
    r1: 68,
  },
  {
    start: 0.74,
    end: 0.98,
    pts: [
      [148, 224],
      [310, 212],
      [455, 206],
      [556, 198],
    ],
    r0: 62,
    r1: 78,
  },
];

function cubicAt(pts, t) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return [
    uuu * pts[0][0] + 3 * uu * t * pts[1][0] + 3 * u * tt * pts[2][0] + ttt * pts[3][0],
    uuu * pts[0][1] + 3 * uu * t * pts[1][1] + 3 * u * tt * pts[2][1] + ttt * pts[3][1],
  ];
}

function cubicTan(pts, t) {
  const u = 1 - t;
  const dx =
    3 * u * u * (pts[1][0] - pts[0][0]) +
    6 * u * t * (pts[2][0] - pts[1][0]) +
    3 * t * t * (pts[3][0] - pts[2][0]);
  const dy =
    3 * u * u * (pts[1][1] - pts[0][1]) +
    6 * u * t * (pts[2][1] - pts[1][1]) +
    3 * t * t * (pts[3][1] - pts[2][1]);
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len];
}

function drawFallbackPhoto() {
  const sky = phCtx.createLinearGradient(0, 0, 0, plateH);
  sky.addColorStop(0, '#ffd4a0');
  sky.addColorStop(0.55, '#c88fb8');
  sky.addColorStop(1, '#261e36');
  phCtx.fillStyle = sky;
  phCtx.fillRect(0, 0, plateW, plateH);

  phCtx.fillStyle = '#fff3d4';
  phCtx.beginPath();
  phCtx.arc(plateW * 0.65, plateH * 0.3, 46, 0, Math.PI * 2);
  phCtx.fill();
}

function buildSootBase(noiseImg) {
  sbCtx.fillStyle = '#090706';
  sbCtx.fillRect(0, 0, plateW, plateH);

  // Velvety organic lampblack smoke plumes from bottom candle drift
  for (let i = 0; i < 64; i++) {
    const x = hash(i * 3.1) * plateW;
    const y = hash(i * 7.4) * plateH;
    const r = 70 + hash(i * 11.7) * 145;
    const warm = hash(i * 5.2) > 0.65;
    const g = sbCtx.createRadialGradient(x, y, r * 0.08, x, y, r);
    if (warm) {
      g.addColorStop(0, 'rgba(34, 24, 17, 0.42)');
      g.addColorStop(0.55, 'rgba(19, 14, 10, 0.25)');
      g.addColorStop(1, 'rgba(10, 8, 6, 0)');
    } else {
      g.addColorStop(0, 'rgba(5, 4, 3, 0.72)');
      g.addColorStop(0.65, 'rgba(12, 9, 7, 0.32)');
      g.addColorStop(1, 'rgba(10, 8, 6, 0)');
    }
    sbCtx.fillStyle = g;
    sbCtx.beginPath();
    sbCtx.arc(x, y, r, 0, Math.PI * 2);
    sbCtx.fill();
  }

  // Layer fine soot grain texture if local noise image loaded
  if (noiseImg && noiseImg.complete && noiseImg.naturalWidth > 0) {
    sbCtx.save();
    sbCtx.globalAlpha = 0.14;
    sbCtx.globalCompositeOperation = 'screen';
    sbCtx.drawImage(noiseImg, 0, 0, plateW, plateH);
    sbCtx.restore();
  }

  // Subtle matte charcoal stipple
  sbCtx.fillStyle = 'rgba(220, 180, 130, 0.025)';
  for (let i = 0; i < 420; i++) {
    const x = hash(i * 1.9 + 4) * plateW;
    const y = hash(i * 2.7 + 9) * plateH;
    const r = 1 + hash(i * 4.3) * 2.6;
    sbCtx.beginPath();
    sbCtx.arc(x, y, r, 0, Math.PI * 2);
    sbCtx.fill();
  }

  // Extra dense carbon accumulation near lower-right candle plume origin
  const plume = sbCtx.createRadialGradient(plateW * 0.86, plateH * 0.94, 24, plateW * 0.78, plateH * 0.78, 360);
  plume.addColorStop(0, 'rgba(2, 2, 2, 0.82)');
  plume.addColorStop(0.5, 'rgba(12, 9, 6, 0.4)');
  plume.addColorStop(1, 'rgba(12, 9, 6, 0)');
  sbCtx.fillStyle = plume;
  sbCtx.fillRect(0, 0, plateW, plateH);
}

// Precompute soft radial brush stamp for fast silky smudging
function makeBrushStamp(size, innerAlpha, midAlpha) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const half = size / 2;
  const g = gctx.createRadialGradient(half, half, size * 0.06, half, half, half);
  g.addColorStop(0, `rgba(0,0,0,${innerAlpha})`);
  g.addColorStop(0.52, `rgba(0,0,0,${midAlpha})`);
  g.addColorStop(0.84, `rgba(0,0,0,${(midAlpha * 0.25).toFixed(3)})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, size, size);
  return c;
}

const clearStamp = makeBrushStamp(128, 0.86, 0.42);
const rimStamp = makeBrushStamp(128, 0.26, 0.14);

function drawCandle(p) {
  const w = candleCanvas.width;
  const h = candleCanvas.height;
  cctx.clearRect(0, 0, w, h);

  // Soft amber flame halo
  const halo = cctx.createRadialGradient(w * 0.5, 52, 4, w * 0.5, 52, 60);
  const strength = 0.72 - p * 0.22;
  halo.addColorStop(0, `rgba(255, 214, 130, ${strength.toFixed(3)})`);
  halo.addColorStop(0.4, `rgba(227, 132, 46, ${(strength * 0.4).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(227, 132, 46, 0)');
  cctx.fillStyle = halo;
  cctx.fillRect(0, 0, w, h);

  // Wax taper body
  const wax = cctx.createLinearGradient(w * 0.5 - 16, 0, w * 0.5 + 16, 0);
  wax.addColorStop(0, '#c2ad91');
  wax.addColorStop(0.35, '#efe2ca');
  wax.addColorStop(0.8, '#cbb697');
  wax.addColorStop(1, '#7c684f');
  cctx.fillStyle = wax;
  cctx.beginPath();
  cctx.roundRect(w * 0.5 - 14, 82, 28, 114, [6, 6, 0, 0]);
  cctx.fill();

  // Wick
  cctx.strokeStyle = '#1b140f';
  cctx.lineWidth = 3;
  cctx.beginPath();
  cctx.moveTo(w * 0.5, 84);
  cctx.lineTo(w * 0.5, 68);
  cctx.stroke();

  // Outer teardrop flame leaning slightly with draft
  const lean = (Math.sin(p * 8) * 3.5);
  cctx.fillStyle = '#f28d28';
  cctx.beginPath();
  cctx.moveTo(w * 0.5, 72);
  cctx.quadraticCurveTo(w * 0.5 - 14, 52, w * 0.5 + lean, 22);
  cctx.quadraticCurveTo(w * 0.5 + 15, 52, w * 0.5, 72);
  cctx.fill();

  // Bright flame core
  cctx.fillStyle = '#fff5cf';
  cctx.beginPath();
  cctx.moveTo(w * 0.5, 68);
  cctx.quadraticCurveTo(w * 0.5 - 7, 54, w * 0.5 + lean * 0.5, 36);
  cctx.quadraticCurveTo(w * 0.5 + 7, 54, w * 0.5, 68);
  cctx.fill();
}

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));

  // 1. Draw the clean underlying photograph
  ctx.drawImage(photoCanvas, 0, 0);

  // 2. Rebuild live soot layer & displaced soot rim layer
  slCtx.globalCompositeOperation = 'source-over';
  slCtx.clearRect(0, 0, plateW, plateH);
  slCtx.drawImage(sootBase, 0, 0);

  mCtx.globalCompositeOperation = 'source-over';
  mCtx.clearRect(0, 0, plateW, plateH);

  rCtx.globalCompositeOperation = 'source-over';
  rCtx.clearRect(0, 0, plateW, plateH);

  let activeTip = null;
  let startedCount = 0;

  // Build organic finger-wipe mask and outer displaced carbon rims
  for (let s = 0; s < strokes.length; s++) {
    const st = strokes[s];
    const local = Math.max(0, Math.min(1, (p - st.start) / (st.end - st.start)));
    if (local <= 0) continue;
    startedCount++;

    const steps = Math.max(2, Math.floor(local * 52));
    for (let i = 0; i <= steps; i++) {
      const t = (i / 52);
      const [x, y] = cubicAt(st.pts, t);
      const [tx, ty] = cubicTan(st.pts, t);
      const nx = -ty;
      const ny = tx;
      // Taper slightly at ends like a real finger lifting off glass
      const taper = Math.sin(Math.min(1, t / 0.14) * Math.PI * 0.5) *
                    (t > 0.88 ? Math.cos(((t - 0.88) / 0.12) * Math.PI * 0.42) : 1);
      const r = (st.r0 + (st.r1 - st.r0) * t) * Math.max(0.55, taper);
      const d = r * 2.15;

      // Soft central clear smudge
      mCtx.globalAlpha = 0.72;
      mCtx.drawImage(clearStamp, x - d / 2, y - d / 2, d, d);

      // Displaced soot ridge pushed gently along left & right edges
      const off = r * 0.82;
      const rd = r * 0.92;
      rCtx.globalAlpha = 0.55;
      rCtx.drawImage(rimStamp, x + nx * off - rd / 2, y + ny * off - rd / 2, rd, rd);
      rCtx.drawImage(rimStamp, x - nx * off - rd / 2, y - ny * off - rd / 2, rd, rd);

      if (i === steps && local < 0.97) {
        activeTip = { x, y, r };
      }
    }
  }

  // Faintly let a whisper of the sun glow through thin soot even at p = 0
  if (p < 0.2) {
    const sunX = plateW * 0.65;
    const sunY = plateH * 0.3;
    const whisper = 0.08 * (1 - p / 0.2);
    mCtx.globalAlpha = whisper;
    mCtx.drawImage(clearStamp, sunX - 95, sunY - 95, 190, 190);
  }
  mCtx.globalAlpha = 1;
  rCtx.globalAlpha = 1;

  // Punch cleared strokes out of the soot layer
  slCtx.globalCompositeOperation = 'destination-out';
  slCtx.drawImage(maskCanvas, 0, 0);
  slCtx.globalCompositeOperation = 'source-over';

  // Composite soot layer on top of the photograph
  ctx.drawImage(sootLive, 0, 0);

  // Subtle displaced darker carbon smudge rim outside cleared channels
  if (startedCount > 0) {
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.drawImage(rimCanvas, 0, 0);
    ctx.restore();
  }

  // Delicate organic fingertip smudge streaks inside wiped area
  if (startedCount > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(20, 14, 10, 0.055)';
    ctx.lineCap = 'round';
    for (let s = 0; s < strokes.length; s++) {
      const st = strokes[s];
      const local = Math.max(0, Math.min(1, (p - st.start) / (st.end - st.start)));
      if (local <= 0) continue;
      for (let lane = -2; lane <= 2; lane++) {
        ctx.lineWidth = 4 + (Math.abs(lane) % 2) * 3;
        ctx.beginPath();
        const steps = Math.max(2, Math.floor(local * 30));
        for (let i = 0; i <= steps; i++) {
          const t = i / 30;
          const [x, y] = cubicAt(st.pts, t);
          const [tx, ty] = cubicTan(st.pts, t);
          const off = lane * 13 + Math.sin(t * 10 + s * 2.1) * 3.2;
          const px = x - ty * off;
          const py = y + tx * off;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Subtle warm candle glow reflecting off the lower-right glass corner
  const glassGlow = ctx.createRadialGradient(plateW * 0.96, plateH * 0.96, 12, plateW * 0.92, plateH * 0.92, 260);
  glassGlow.addColorStop(0, `rgba(255, 168, 72, ${(0.22 - p * 0.08).toFixed(3)})`);
  glassGlow.addColorStop(0.5, 'rgba(218, 120, 38, 0.05)');
  glassGlow.addColorStop(1, 'rgba(218, 120, 38, 0)');
  ctx.fillStyle = glassGlow;
  ctx.fillRect(0, 0, plateW, plateH);

  // Diagonal subtle cover-glass sheen
  const sheen = ctx.createLinearGradient(0, 0, plateW * 0.6, plateH * 0.6);
  sheen.addColorStop(0, 'rgba(255, 244, 224, 0.06)');
  sheen.addColorStop(0.32, 'rgba(255, 244, 224, 0.015)');
  sheen.addColorStop(0.5, 'rgba(255, 244, 224, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, plateW, plateH);

  // Soft fingertip contact shadow mark at head of active moving wipe
  if (activeTip && p > 0.08 && p < 0.92) {
    ctx.save();
    const tip = ctx.createRadialGradient(
      activeTip.x,
      activeTip.y,
      activeTip.r * 0.15,
      activeTip.x,
      activeTip.y,
      activeTip.r * 0.95
    );
    tip.addColorStop(0, 'rgba(255, 232, 200, 0.12)');
    tip.addColorStop(0.68, 'rgba(255, 232, 200, 0.2)');
    tip.addColorStop(1, 'rgba(15, 10, 6, 0)');
    ctx.fillStyle = tip;
    ctx.beginPath();
    ctx.arc(activeTip.x, activeTip.y, activeTip.r * 0.95, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(248, 222, 184, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(activeTip.x, activeTip.y, activeTip.r * 0.56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawCandle(p);

  // Readout UI
  const clearPct = Math.round(p * 78);
  clearValEl.textContent = `${clearPct}%`;
  wipeFillEl.style.width = `${Math.round(p * 100)}%`;
  passLabelEl.textContent = `${startedCount} / 5 Wipes`;

  if (p < 0.22) {
    densityValEl.textContent = 'Heavy';
    phaseLabelEl.textContent = 'Smoked Plate';
    footLabelEl.textContent = 'Lampblack deposit · Full extinction';
    metaStateEl.textContent = 'Lampblack Occlusion';
    setActiveStep(0);
  } else if (p < 0.78) {
    densityValEl.textContent = 'Streaked';
    phaseLabelEl.textContent = 'Half-Wiped';
    footLabelEl.textContent = 'Soft smudge ridges · Active sweep';
    metaStateEl.textContent = 'Displaced Carbon Channels';
    setActiveStep(1);
  } else {
    densityValEl.textContent = 'Border';
    phaseLabelEl.textContent = 'Soot-Framed';
    footLabelEl.textContent = 'Clear center · Carbon vignette held';
    metaStateEl.textContent = 'Soot-Framed Archival View';
    setActiveStep(2);
  }
}

function setActiveStep(idx) {
  stepEls.forEach((el, i) => el.classList.toggle('active', i === idx));
}

drawFallbackPhoto();
buildSootBase(null);
render(0);

const proxy = { p: 0 };
const photoImg = new Image();
photoImg.src = '/assets/depth-color.jpg';
photoImg.addEventListener('load', () => {
  phCtx.drawImage(photoImg, 0, 0, plateW, plateH);
  render(proxy.p);
});

const noiseImg = new Image();
noiseImg.src = '/assets/noise.png';
noiseImg.addEventListener('load', () => {
  buildSootBase(noiseImg);
  render(proxy.p);
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  proxy.p = 1;
  render(1);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub,
    },
    onUpdate: () => render(proxy.p),
  });
}
