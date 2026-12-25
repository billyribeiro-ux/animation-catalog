import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const PASS_COUNT = 5;
const MASK_W = 360;
const MASK_H = 225;
const OVERSPRAY_SCALE = 1.0;
const MAX_DPR = 1.5;

const canvas = document.getElementById('spray-canvas');
const ctx = canvas.getContext('2d');
const wrap = document.getElementById('booth-wrap');

const pctEl = document.getElementById('readout-pct');
const stateEl = document.getElementById('readout-state');
const passMetaEl = document.getElementById('meta-pass');
const fillEl = document.getElementById('progress-fill');
const passItems = Array.from(document.querySelectorAll('.pass-item'));

// Deterministic pass schedule tuned so:
//   p = 0.00 -> completely bare cotton plate with tape & registration marks
//   p = 0.50 -> active translucent first mist pass landing across upper/mid plate + overspray + rattling cap
//   p = 1.00 -> fully fogged-in rich layered terracotta photograph with overspray margin halos
const PASSES = [
  { start: 0.06, end: 0.62, yStart: 0.24, yEnd: 0.44, dir: 1, alpha: 0.56, soft: true,  radius: 0.50, steps: 26 },
  { start: 0.54, end: 0.72, yStart: 0.56, yEnd: 0.36, dir: -1, alpha: 0.54, soft: true, radius: 0.48, steps: 26 },
  { start: 0.64, end: 0.82, yStart: 0.68, yEnd: 0.52, dir: 1, alpha: 0.64, soft: false, radius: 0.46, steps: 26 },
  { start: 0.74, end: 0.90, yStart: 0.84, yEnd: 0.18, dir: -1, alpha: 0.74, soft: false, radius: 0.56, steps: 28 },
  { start: 0.84, end: 0.99, yStart: 0.22, yEnd: 0.82, dir: 1, alpha: 1.0,  soft: false, radius: 0.64, steps: 30 },
];

const photoImg = new Image();
const noiseImg = new Image();
let assetsLoaded = 0;

// Precomputed offscreen resources (no gradients created in frame loop!)
const softPhotoCanvas = makeOffscreen(MASK_W * 2, MASK_H * 2);
const mistStamp = buildMistStamp(192);
const grainTile = makeOffscreen(256, 256);
const passMaskCanvas = makeOffscreen(MASK_W, MASK_H);
const passLayerCanvas = makeOffscreen(MASK_W * 2, MASK_H * 2);
const maskCtx = passMaskCanvas.getContext('2d');
const layerCtx = passLayerCanvas.getContext('2d');

// Precomputed overspray drift dots around the plate margin
const OVERSPRAY_DOTS = buildOversprayDots(340);
const CONE_SPECKS = buildConeSpecks(72);

const proxy = { p: 0 };

function makeOffscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Build one soft Gaussian stippled aerosol cloud stamp once at init
function buildMistStamp(size) {
  const c = makeOffscreen(size, size);
  const g = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2;

  const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.62)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.40)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  // Add fine aerosol speckle texture into the stamp
  const rand = seededRand(4109);
  g.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 650; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 0.72) * r * 0.96;
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist;
    const s = 0.7 + rand() * 1.6;
    g.globalAlpha = (1 - dist / r) * (0.2 + rand() * 0.55);
    g.fillRect(x, y, s, s);
  }
  g.globalAlpha = 1;
  return c;
}

function buildOversprayDots(count) {
  const rand = seededRand(9021);
  const dots = [];
  for (let i = 0; i < count; i++) {
    const side = Math.floor(rand() * 4); // 0 top, 1 right, 2 bottom, 3 left
    let nx, ny;
    const spread = 0.015 + Math.pow(rand(), 1.55) * 0.095;
    if (side === 0) { nx = rand(); ny = -spread; }
    else if (side === 1) { nx = 1 + spread; ny = rand(); }
    else if (side === 2) { nx = rand(); ny = 1 + spread; }
    else { nx = -spread; ny = rand(); }
    dots.push({
      nx,
      ny,
      size: 0.65 + rand() * 1.9,
      appear: 0.14 + rand() * 0.78,
      hue: ny < 0.35 ? '232,199,169' : ny < 0.65 ? '209,128,94' : '92,48,38',
      alpha: (0.14 + rand() * 0.34) * (1 - spread / 0.115),
    });
  }
  return dots;
}

function buildConeSpecks(count) {
  const rand = seededRand(3317);
  const arr = [];
  for (let i = 0; i < count; i++) {
    const t = 0.08 + rand() * 0.9;
    arr.push({
      t,
      spread: (rand() - 0.5) * 2 * t,
      size: 0.8 + rand() * 2.1,
      alpha: (1 - t * 0.65) * (0.25 + rand() * 0.55),
    });
  }
  return arr;
}

function prepareAssets() {
  if (assetsLoaded < 2) return;

  // Prepare softly blurred under-fog version of the photograph once
  const sg = softPhotoCanvas.getContext('2d');
  sg.clearRect(0, 0, softPhotoCanvas.width, softPhotoCanvas.height);
  sg.filter = 'blur(7px) saturate(0.92)';
  sg.drawImage(photoImg, 0, 0, softPhotoCanvas.width, softPhotoCanvas.height);
  sg.filter = 'none';

  // Build subtle warm cotton paper grain tile
  const gg = grainTile.getContext('2d');
  gg.clearRect(0, 0, 256, 256);
  gg.globalAlpha = 0.09;
  gg.drawImage(noiseImg, 0, 0, 256, 256);
  gg.globalAlpha = 1;

  render();
}

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Compute current nozzle position in normalized plate coords [0..1]
function passPoint(pass, t) {
  const x = pass.dir === 1 ? -0.05 + 1.1 * t : 1.05 - 1.1 * t;
  const wave = Math.sin(t * Math.PI * 1.4) * 0.06;
  const y = pass.yStart + (pass.yEnd - pass.yStart) * t + wave;
  return { x, y };
}

function drawTape(x, y, angleDeg, len, thick) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.fillStyle = 'rgba(232, 224, 206, 0.72)';
  ctx.fillRect(-len / 2, -thick / 2, len, thick);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-len / 2 + 0.5, -thick / 2 + 0.5, len - 1, thick - 1);
  ctx.restore();
}

function drawCropMarks(px, py, pw, ph) {
  const m = 22;
  const len = 12;
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  // TL
  ctx.moveTo(px - m - len, py); ctx.lineTo(px - m, py);
  ctx.moveTo(px, py - m - len); ctx.lineTo(px, py - m);
  // TR
  ctx.moveTo(px + pw + m, py); ctx.lineTo(px + pw + m + len, py);
  ctx.moveTo(px + pw, py - m - len); ctx.lineTo(px + pw, py - m);
  // BL
  ctx.moveTo(px - m - len, py + ph); ctx.lineTo(px - m, py + ph);
  ctx.moveTo(px, py + ph + m); ctx.lineTo(px, py + ph + m + len);
  // BR
  ctx.moveTo(px + pw + m, py + ph); ctx.lineTo(px + pw + m + len, py + ph);
  ctx.moveTo(px + pw, py + ph + m); ctx.lineTo(px + pw, py + ph + m + len);
  ctx.stroke();
  ctx.restore();
}

function drawNozzleAndCone(tipX, tipY, dir, p, intensity) {
  if (intensity <= 0.01) return;

  // High-frequency mechanical cap rattle vibration
  const rattleX = Math.sin(p * 240) * 1.9 * intensity;
  const rattleY = Math.cos(p * 310) * 1.6 * intensity;

  // Nozzle rests slightly out in front of the landing cloud center
  const coneLen = 88;
  const capX = tipX + rattleX;
  const capY = tipY + coneLen * 0.56 + rattleY;

  ctx.save();

  // Translucent aerosol spray cone fanning upward onto the plate
  const fanHalf = 54;
  ctx.beginPath();
  ctx.moveTo(capX, capY - 10);
  ctx.lineTo(tipX - fanHalf, tipY - 14);
  ctx.lineTo(tipX + fanHalf, tipY - 14);
  ctx.closePath();
  ctx.fillStyle = `rgba(242, 224, 204, ${(0.16 * intensity).toFixed(3)})`;
  ctx.fill();

  // Fine airborne speckles inside the spray cone
  for (let i = 0; i < CONE_SPECKS.length; i++) {
    const s = CONE_SPECKS[i];
    const sx = capX + (tipX - capX) * s.t + s.spread * fanHalf * (0.35 + 0.65 * s.t);
    const sy = capY - 10 + (tipY - 14 - (capY - 10)) * s.t;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(217, 118, 84, 0.72)' : 'rgba(248, 240, 228, 0.8)';
    ctx.globalAlpha = s.alpha * intensity;
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  // Minimalist spray-can cap & shoulder silhouette
  ctx.save();
  ctx.translate(capX, capY);
  ctx.rotate((dir * 4 * Math.PI) / 180);

  // Subtle rattle vibration arcs around the cap (shows marble / cap rattle)
  ctx.strokeStyle = `rgba(116, 62, 46, ${(0.58 * intensity).toFixed(3)})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 20, Math.PI * 1.15, Math.PI * 1.42);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 25, Math.PI * 1.58, Math.PI * 1.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 20, Math.PI * 0.12, Math.PI * 0.36);
  ctx.stroke();

  // Can dome top
  ctx.fillStyle = '#2c2f36';
  ctx.beginPath();
  ctx.arc(0, 24, 24, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Crimped aluminum valve cup
  ctx.fillStyle = '#b4b8bf';
  ctx.fillRect(-13, 3, 26, 7);
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(-10, 3, 8, 7);

  // Classic fat pink-dot actuator cap
  ctx.fillStyle = '#f2ede4';
  ctx.fillRect(-9, -11, 18, 15);
  ctx.fillStyle = '#e65b75';
  ctx.beginPath();
  ctx.arc(0, -4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-9, -11, 18, 15);

  ctx.restore();
  ctx.restore();
}

function resize() {
  const rect = wrap.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  render();
}

function render() {
  const p = Math.max(0, Math.min(1, proxy.p));
  const w = canvas.width;
  const h = canvas.height;
  if (w === 0 || h === 0) return;

  ctx.clearRect(0, 0, w, h);

  // Reserve booth margin around the mounted plate so overspray drift reads clearly
  const padX = Math.round(w * 0.085);
  const padY = Math.round(h * 0.09);
  const px = padX;
  const py = padY;
  const pw = w - padX * 2;
  const ph = h - padY * 2;

  // Soft cast shadow behind mounted cotton board
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 18;
  ctx.fillRect(px, py, pw, ph);
  ctx.restore();

  // Registration crop marks in outer spray-booth margins
  drawCropMarks(px, py, pw, ph);

  // Bare pale archival cotton board
  ctx.fillStyle = '#e0d9cc';
  ctx.fillRect(px, py, pw, ph);

  // Subtle bare board paper tooth & corner registration guides
  if (assetsLoaded >= 2) {
    const pat = ctx.createPattern(grainTile, 'repeat');
    if (pat) {
      ctx.save();
      ctx.fillStyle = pat;
      ctx.fillRect(px, py, pw, ph);
      ctx.restore();
    }
  }

  // Faint graphite hairline guides on bare plate (fades gently under fog)
  const guideAlpha = 0.22 * (1 - smoothstep(0.62, 0.96, p));
  if (guideAlpha > 0.01) {
    ctx.save();
    ctx.strokeStyle = `rgba(60, 52, 46, ${guideAlpha.toFixed(3)})`;
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 22, py + 22, pw - 44, ph - 44);
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Overspray drift dots resting on the dark booth wall outside the plate edges
  if (p > 0.1) {
    for (let i = 0; i < OVERSPRAY_DOTS.length; i++) {
      const d = OVERSPRAY_DOTS[i];
      const a = smoothstep(d.appear, d.appear + 0.24, p) * d.alpha * OVERSPRAY_SCALE;
      if (a <= 0.005) continue;
      ctx.fillStyle = `rgba(${d.hue}, ${a.toFixed(3)})`;
      const ox = px + d.nx * pw;
      const oy = py + d.ny * ph;
      ctx.beginPath();
      ctx.arc(ox, oy, d.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Accumulate each translucent aerosol pass clipped cleanly to the plate rectangle
  let activePass = null;
  let activeT = 0;
  let startedCount = 0;

  if (assetsLoaded >= 2 && p > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();

    for (let i = 0; i < PASSES.length; i++) {
      const pass = PASSES[i];
      if (p < pass.start) continue;
      startedCount++;
      const tMax = Math.min(1, (p - pass.start) / (pass.end - pass.start));
      if (tMax > 0 && tMax < 1) {
        activePass = pass;
        activeT = tMax;
      }

      // Build deterministic mist mask for this pass up to tMax
      maskCtx.clearRect(0, 0, MASK_W, MASK_H);
      const stampPx = pass.radius * MASK_H * 1.45;
      const count = Math.ceil(pass.steps * tMax);
      for (let s = 0; s < count; s++) {
        const st = s / (pass.steps - 1);
        if (st > tMax) break;
        const pt = passPoint(pass, st);
        const edgeFade = Math.min(1, (tMax - st) / 0.14 + 0.28);
        maskCtx.globalAlpha = 0.56 * edgeFade;
        maskCtx.drawImage(
          mistStamp,
          pt.x * MASK_W - stampPx / 2,
          pt.y * MASK_H - stampPx / 2,
          stampPx,
          stampPx
        );
      }
      maskCtx.globalAlpha = 1;

      // Composite photograph through the stippled mist mask
      layerCtx.clearRect(0, 0, passLayerCanvas.width, passLayerCanvas.height);
      layerCtx.globalCompositeOperation = 'source-over';
      layerCtx.drawImage(
        pass.soft ? softPhotoCanvas : photoImg,
        0,
        0,
        passLayerCanvas.width,
        passLayerCanvas.height
      );
      layerCtx.globalCompositeOperation = 'destination-in';
      layerCtx.drawImage(passMaskCanvas, 0, 0, passLayerCanvas.width, passLayerCanvas.height);
      layerCtx.globalCompositeOperation = 'source-over';

      ctx.globalAlpha = pass.alpha;
      ctx.drawImage(layerCtx.canvas, px, py, pw, ph);
      ctx.globalAlpha = 1;
    }

    // Soft lock at final settle so 100% resolves cleanly to full velvety density
    const finalLock = smoothstep(0.90, 1.0, p);
    if (finalLock > 0.005) {
      ctx.globalAlpha = finalLock;
      ctx.drawImage(photoImg, px, py, pw, ph);
      ctx.globalAlpha = 1;
    }

    // Delicate matte aerosol speckle crowning the finished surface
    if (p > 0.25) {
      const tooth = ctx.createPattern(grainTile, 'repeat');
      if (tooth) {
        ctx.save();
        ctx.globalAlpha = smoothstep(0.25, 0.9, p) * 0.45;
        ctx.fillStyle = tooth;
        ctx.fillRect(px, py, pw, ph);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  // Four semi-translucent drafting tape strips pinning the board corners
  drawTape(px + 10, py + 8, -42, 54, 14);
  drawTape(px + pw - 10, py + 8, 42, 54, 14);
  drawTape(px + 10, py + ph - 8, 42, 54, 14);
  drawTape(px + pw - 10, py + ph - 8, -42, 54, 14);

  // Subtle soft overspray fog drifting over the left/right board margins
  if (p > 0.35) {
    const haloA = smoothstep(0.35, 0.95, p) * 0.14;
    ctx.save();
    ctx.globalAlpha = haloA;
    const hSize = pw * 0.22;
    ctx.drawImage(mistStamp, px - hSize * 0.52, py + ph * 0.28 - hSize * 0.5, hSize, hSize);
    ctx.drawImage(mistStamp, px + pw - hSize * 0.48, py + ph * 0.62 - hSize * 0.5, hSize, hSize);
    ctx.restore();
  }

  // Draw active aerosol spray cone & rattling nozzle cap during mid-passes
  if (activePass && p > 0.05 && p < 0.96) {
    const pt = passPoint(activePass, activeT);
    const tipX = px + pt.x * pw;
    const tipY = py + pt.y * ph;
    const intensity =
      smoothstep(0.05, 0.14, p) * (1 - smoothstep(0.90, 0.96, p));
    drawNozzleAndCone(tipX, tipY, activePass.dir, p, intensity);
  }

  updateUI(p, startedCount);
}

function updateUI(p, startedCount) {
  const pct = Math.round(p * 100);
  pctEl.textContent = `${pct}%`;
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;
  passMetaEl.textContent = `Pass ${startedCount} / ${PASS_COUNT}`;

  if (p < 0.05) {
    stateEl.textContent = 'Bare Plate';
  } else if (p < 0.56) {
    stateEl.textContent = 'First Mist';
  } else if (p < 0.94) {
    stateEl.textContent = 'Layering';
  } else {
    stateEl.textContent = 'Fogged In';
  }

  passItems.forEach((el, idx) => {
    const pass = PASSES[idx];
    const done = p >= pass.end;
    const active = p >= pass.start && p < pass.end;
    el.classList.toggle('done', done);
    el.classList.toggle('active', active);
  });
}

photoImg.onload = () => {
  assetsLoaded++;
  prepareAssets();
};
noiseImg.onload = () => {
  assetsLoaded++;
  prepareAssets();
};
photoImg.src = '/assets/abstract-05.jpg';
noiseImg.src = '/assets/noise.png';

window.addEventListener('resize', resize);
resize();

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: prefersReduced ? false : 0.65,
  },
  onUpdate: render,
});
