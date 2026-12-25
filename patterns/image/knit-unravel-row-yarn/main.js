import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const COLS = 46;
const ROWS = 29;
const CURL_COUNT = 16;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const phaseLabel = document.getElementById('phase-label');
const metricRows = document.getElementById('metric-rows');
const metricYarn = document.getElementById('metric-yarn');
const railFill = document.getElementById('rail-fill');

const proxy = { p: 0 };
let vw = 1280;
let vh = 720;
let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let frameRect = { x: 460, y: 120, w: 720, h: 450 };

// Stitch color grid [row][col]
const stitches = [];
let img = null;
const curlSeeds = [];
for (let i = 0; i < CURL_COUNT; i++) {
  curlSeeds.push({
    phase: i * 1.37 + 0.4,
    amp: 6 + (i % 4) * 3.2,
    freq: 0.08 + (i % 3) * 0.025,
    lenMul: 0.72 + ((i * 29) % 100) / 150
  });
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function seeded(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function rgbStr(r, g, b, a = 1) {
  return `rgba(${clamp(Math.round(r), 0, 255)},${clamp(Math.round(g), 0, 255)},${clamp(Math.round(b), 0, 255)},${a})`;
}

function sampleImage() {
  const off = document.createElement('canvas');
  off.width = COLS;
  off.height = ROWS;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0, COLS, ROWS);
  const data = octx.getImageData(0, 0, COLS, ROWS).data;

  stitches.length = 0;
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      const idx = (r * COLS + c) * 4;
      const jitter = (seeded(r * 73 + c * 19) - 0.5) * 14;
      const cr = clamp(data[idx] + jitter, 18, 250);
      const cg = clamp(data[idx + 1] + jitter * 0.9, 14, 244);
      const cb = clamp(data[idx + 2] + jitter * 0.85, 12, 238);
      row.push({
        r: cr,
        g: cg,
        b: cb,
        hi: rgbStr(cr + 42, cg + 38, cb + 34),
        base: rgbStr(cr, cg, cb),
        sh: rgbStr(cr * 0.62, cg * 0.58, cb * 0.56),
        deep: rgbStr(cr * 0.36, cg * 0.32, cb * 0.30),
        jx: (seeded(r * 41 + c * 97) - 0.5) * 1.4,
        jy: (seeded(r * 59 + c * 31) - 0.5) * 1.2
      });
    }
    stitches.push(row);
  }
}

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const availW = Math.min(vw * 0.56, 760);
  const availH = Math.min(vh * 0.72, 480);
  let w = availW;
  let h = w / 1.6;
  if (h > availH) {
    h = availH;
    w = h * 1.6;
  }
  const x = Math.max(vw * 0.37, vw - w - Math.max(48, vw * 0.055));
  const y = (vh - h) * 0.48;
  frameRect = { x, y, w, h };

  render(proxy.p);
}

function drawStudioBackdrop() {
  const g = ctx.createRadialGradient(
    frameRect.x + frameRect.w * 0.5,
    frameRect.y + frameRect.h * 0.42,
    40,
    frameRect.x + frameRect.w * 0.5,
    frameRect.y + frameRect.h * 0.5,
    Math.max(vw, vh) * 0.72
  );
  g.addColorStop(0, '#2a221d');
  g.addColorStop(0.55, '#191512');
  g.addColorStop(1, '#100d0b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, vw, vh);

  // Subtle horizontal workshop shelf/rail line below the frame
  const railY = frameRect.y + frameRect.h + 52;
  ctx.strokeStyle = 'rgba(246, 239, 228, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(frameRect.x - 40, railY);
  ctx.lineTo(vw, railY);
  ctx.stroke();

  // Left scrim so editorial typography stays razor sharp
  const scrim = ctx.createLinearGradient(0, 0, frameRect.x - 20, 0);
  scrim.addColorStop(0, 'rgba(15, 12, 10, 0.92)');
  scrim.addColorStop(0.75, 'rgba(15, 12, 10, 0.55)');
  scrim.addColorStop(1, 'rgba(15, 12, 10, 0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, frameRect.x, vh);
}

function drawFrameAndPlate() {
  const { x, y, w, h } = frameRect;
  const pad = 18;

  // Frame drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 22;
  ctx.fillStyle = '#251c17';
  ctx.fillRect(x - pad, y - pad, w + pad * 2, h + pad * 2);
  ctx.restore();

  // Beveled walnut gallery frame
  const fGrad = ctx.createLinearGradient(x - pad, y - pad, x + w + pad, y + h + pad);
  fGrad.addColorStop(0, '#3e3026');
  fGrad.addColorStop(0.5, '#2b211a');
  fGrad.addColorStop(1, '#1d1611');
  ctx.fillStyle = fGrad;
  ctx.fillRect(x - pad, y - pad, w + pad * 2, h + pad * 2);

  // Cream inner mat lip
  ctx.fillStyle = '#ebe1d0';
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);

  // Crisp photographic print underneath
  if (img) {
    ctx.drawImage(img, x, y, w, h);
  }
}

function drawStitch(cx, cy, cw, ch, st) {
  const hw = cw * 0.48;
  const hh = ch * 0.56;
  const lw = Math.max(2.6, cw * 0.28);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Deep shadow under stitch valley
  ctx.strokeStyle = st.deep;
  ctx.lineWidth = lw + 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - hw * 0.9, cy - hh * 0.62);
  ctx.quadraticCurveTo(cx - hw * 0.35, cy + hh * 0.28, cx, cy + hh * 0.92);
  ctx.quadraticCurveTo(cx + hw * 0.35, cy + hh * 0.28, cx + hw * 0.9, cy - hh * 0.62);
  ctx.stroke();

  // Left arm of knit V-loop (base wool)
  ctx.strokeStyle = st.base;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(cx - hw * 0.88, cy - hh * 0.72);
  ctx.quadraticCurveTo(cx - hw * 0.42, cy + hh * 0.16, cx - cw * 0.04, cy + hh * 0.76);
  ctx.stroke();

  // Right arm slightly darker for twist depth
  ctx.strokeStyle = st.sh;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(cx + hw * 0.88, cy - hh * 0.72);
  ctx.quadraticCurveTo(cx + hw * 0.42, cy + hh * 0.16, cx + cw * 0.04, cy + hh * 0.76);
  ctx.stroke();

  // Warm upper-left fiber highlight on left yarn ply
  ctx.strokeStyle = st.hi;
  ctx.lineWidth = lw * 0.36;
  ctx.beginPath();
  ctx.moveTo(cx - hw * 0.78, cy - hh * 0.68);
  ctx.quadraticCurveTo(cx - hw * 0.42, cy + hh * 0.04, cx - cw * 0.12, cy + hh * 0.48);
  ctx.stroke();

  // Soft glint on right ply
  ctx.strokeStyle = st.base;
  ctx.lineWidth = lw * 0.34;
  ctx.beginPath();
  ctx.moveTo(cx + hw * 0.78, cy - hh * 0.62);
  ctx.quadraticCurveTo(cx + hw * 0.44, cy + hh * 0.06, cx + cw * 0.15, cy + hh * 0.44);
  ctx.stroke();
}

function drawCurlyStrand(x0, y0, len, thickness, st, seed, curlScale) {
  const steps = 26;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Cast shadow onto lower knit or print
  ctx.strokeStyle = 'rgba(12, 8, 6, 0.45)';
  ctx.lineWidth = thickness + 1.8;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const dy = t * len;
    const dx = Math.sin(dy * seed.freq + seed.phase) * seed.amp * curlScale * (0.25 + t * 0.95);
    if (i === 0) ctx.moveTo(x0 + dx + 3, y0 + dy + 5);
    else ctx.lineTo(x0 + dx + 3, y0 + dy + 5);
  }
  ctx.stroke();

  // Main yarn strand
  ctx.strokeStyle = st.base;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const dy = t * len;
    const dx = Math.sin(dy * seed.freq + seed.phase) * seed.amp * curlScale * (0.25 + t * 0.95);
    if (i === 0) ctx.moveTo(x0 + dx, y0 + dy);
    else ctx.lineTo(x0 + dx, y0 + dy);
  }
  ctx.stroke();

  // Twist ply highlight along the dangling curl
  ctx.strokeStyle = st.hi;
  ctx.lineWidth = thickness * 0.34;
  ctx.setLineDash([4.5, 5]);
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const dy = t * len;
    const dx = Math.sin(dy * seed.freq + seed.phase) * seed.amp * curlScale * (0.25 + t * 0.95) - 0.8;
    if (i === 0) ctx.moveTo(x0 + dx, y0 + dy);
    else ctx.lineTo(x0 + dx, y0 + dy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawYarnBall(cx, cy, radius) {
  if (radius < 4) return;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 12;

  const base = ctx.createRadialGradient(
    cx - radius * 0.32,
    cy - radius * 0.32,
    radius * 0.1,
    cx,
    cy,
    radius
  );
  base.addColorStop(0, '#e3966e');
  base.addColorStop(0.55, '#b85a38');
  base.addColorStop(1, '#4c2017');
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Wrapped yarn strand arcs inside clipped sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  const colors = ['#f0d7b8', '#d57b52', '#9c4329', '#e5a077', '#6a281d'];
  const turns = Math.round(10 + radius * 0.35);
  for (let i = 0; i < turns; i++) {
    const ang = seeded(i * 17.3) * Math.PI;
    const off = (seeded(i * 9.7) - 0.5) * radius * 1.1;
    ctx.strokeStyle = colors[i % colors.length];
    ctx.lineWidth = Math.max(1.8, radius * 0.08);
    ctx.globalAlpha = 0.72;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(0, off * 0.5, radius * 1.25, radius * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function render(p) {
  const progress = clamp(p, 0, 1);
  drawStudioBackdrop();
  drawFrameAndPlate();

  if (!stitches.length) return;

  const { x, y, w, h } = frameRect;
  const cw = w / COLS;
  const ch = h / ROWS;

  // Map scroll progress:
  // p=0 => completely full knit (front = -0.3)
  // p=0.5 => right across row ~14.5 (half print, half knit + big dangling yarn curls)
  // p=1.0 => clean uncovered plate + last few yarn tails falling below bottom edge
  const frontFloat = -0.25 + progress * (ROWS + 1.45);
  const fullRowsGone = Math.floor(frontFloat);
  const activeRow = clamp(fullRowsGone, 0, ROWS - 1);
  const rowFrac = frontFloat - fullRowsGone;

  // Slight organic knit weave seam height across columns
  const rowMask = new Float32Array(COLS);
  for (let c = 0; c < COLS; c++) {
    const wave = Math.sin(c * 0.24 + progress * 9.5) * 0.65 + Math.cos(c * 0.52) * 0.35;
    rowMask[c] = frontFloat + wave * (progress > 0.03 && progress < 0.94 ? 1.15 : 0);
  }

  // Dark recessed shadow directly under the unraveling knit edge so thickness reads vividly
  if (frontFloat > 0.1 && frontFloat < ROWS - 0.1) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = 'rgba(18, 10, 6, 0.42)';
    ctx.beginPath();
    for (let c = 0; c < COLS; c++) {
      const sy = y + Math.max(0, rowMask[c]) * ch;
      if (c === 0) ctx.moveTo(x, sy - 6);
      ctx.lineTo(x + (c + 0.5) * cw, sy + 7);
    }
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Draw remaining chunky knitted yarn rows
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 6, y - 6, w + 12, h + 14);
  ctx.clip();

  // Solid warm wool backing behind remaining knit so plate never peeks between intact stitches
  if (frontFloat < ROWS) {
    ctx.fillStyle = '#2c1914';
    ctx.beginPath();
    for (let c = 0; c < COLS; c++) {
      const sy = y + Math.max(0, rowMask[c]) * ch;
      if (c === 0) ctx.moveTo(x, sy);
      ctx.lineTo(x + (c + 0.5) * cw, sy + 1);
    }
    ctx.lineTo(x + w, y + h + 4);
    ctx.lineTo(x, y + h + 4);
    ctx.closePath();
    ctx.fill();
  }

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (r < rowMask[c]) continue;
      const st = stitches[r][c];
      const cx = x + (c + 0.5) * cw + st.jx;
      const cy = y + (r + 0.5) * ch + st.jy;
      drawStitch(cx, cy, cw, ch, st);
    }
  }
  ctx.restore();

  // Knit wooden needle resting quietly above top-right when full knit (Stop 0)
  const needleVis = clamp(1 - progress * 4.5, 0, 1);
  if (needleVis > 0.02) {
    ctx.save();
    ctx.globalAlpha = needleVis;
    ctx.translate(x + w - 18, y - 10);
    ctx.rotate(-0.18);
    const ng = ctx.createLinearGradient(0, -4, 0, 4);
    ng.addColorStop(0, '#deb988');
    ng.addColorStop(1, '#7c532d');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.roundRect(-210, -3.5, 224, 7, 3.5);
    ctx.fill();
    // Wooden finial cap
    ctx.fillStyle = '#5c391e';
    ctx.beginPath();
    ctx.arc(16, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Wound yarn ball swelling off the lower-right corner outside the frame
  const ballX = Math.min(vw - 56, x + w + 12);
  const ballY = Math.min(vh - 58, y + h + 20);
  const ballR = 8 + progress * 34;

  // Dangling curls during unravel (dramatic & lush at Stop 1!)
  const midPresence = Math.sin(clamp(progress / 0.96, 0, 1) * Math.PI);
  if (midPresence > 0.04 && progress < 0.96) {
    for (let i = 0; i < CURL_COUNT; i++) {
      const col = Math.floor((i + 0.5) * (COLS / CURL_COUNT));
      const rowPos = clamp(Math.floor(rowMask[col]), 0, ROWS - 1);
      const st = stitches[rowPos][col];
      const sx = x + (col + 0.5) * cw;
      const sy = y + clamp(rowMask[col], 0.2, ROWS) * ch;
      const len = (52 + midPresence * 138) * curlSeeds[i].lenMul;
      drawCurlyStrand(sx, sy - 2, len, 3.8, st, curlSeeds[i], 0.9 + midPresence * 0.45);
    }

    // Active continuous taut yarn strand pulling right off the seam into the spooling ball
    const activeCol = clamp(
      Math.round(progress * 9 % 2 < 1 ? rowFrac * (COLS - 1) : (1 - rowFrac) * (COLS - 1)),
      0,
      COLS - 1
    );
    const activeX = x + (activeCol + 0.5) * cw;
    const activeY = y + clamp(rowMask[activeCol], 0.4, ROWS - 0.5) * ch;
    const pullSt = stitches[activeRow][activeCol];

    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(activeX + 3, activeY + 4);
    ctx.bezierCurveTo(
      activeX + 85,
      activeY + 95,
      ballX - 70,
      ballY - 95,
      ballX - ballR * 0.45,
      ballY - ballR * 0.25
    );
    ctx.stroke();

    ctx.strokeStyle = pullSt.base;
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(activeX, activeY);
    ctx.bezierCurveTo(
      activeX + 85,
      activeY + 90,
      ballX - 70,
      ballY - 100,
      ballX - ballR * 0.45,
      ballY - ballR * 0.3
    );
    ctx.stroke();
    ctx.restore();
  }

  // Final loose threads gently falling below the bottom frame edge when clean plate is revealed (Stop 2)
  const tailFactor = clamp((progress - 0.78) / 0.22, 0, 1);
  if (tailFactor > 0.02) {
    const tailSpecs = [
      { col: 7, colorRow: 6 },
      { col: 18, colorRow: 13 },
      { col: 29, colorRow: 10 },
      { col: 39, colorRow: 16 }
    ];
    tailSpecs.forEach(({ col, colorRow }, i) => {
      const st = stitches[colorRow][col];
      const sx = x + (col + 0.5) * cw;
      const dropY = y + h + 16 + tailFactor * (14 + i * 7);
      const len = 64 + (i % 3) * 26;
      drawCurlyStrand(sx, dropY, len, 4.0, st, curlSeeds[i * 3], 1.2);
    });
  }

  drawYarnBall(ballX, ballY, ballR);

  // Update editorial readouts
  railFill.style.transform = `scaleX(${progress.toFixed(3)})`;
  const cleared = clamp(Math.round(progress * ROWS), 0, ROWS);
  metricRows.textContent = `${String(cleared).padStart(2, '0')} / ${ROWS}`;
  metricYarn.textContent = `${(progress * 26.4).toFixed(1)} m`;

  if (progress < 0.16) {
    phaseLabel.textContent = 'Full Knit Tapestry';
  } else if (progress < 0.88) {
    phaseLabel.textContent = 'Unraveling Seam';
  } else {
    phaseLabel.textContent = 'Clean Plate · Final Tails';
  }
}

img = new Image();
img.src = '/assets/abstract-05.jpg';
img.onload = () => {
  sampleImage();
  resize();
  initScroll();
};

function initScroll() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    proxy.p = 0.5;
    render(0.5);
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
