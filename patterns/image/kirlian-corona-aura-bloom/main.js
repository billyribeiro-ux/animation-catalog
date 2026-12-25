import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const PEAK_KV = 28.4;
const SETTLE_KV = 19.2;
const FILAMENT_COUNT = 88;
const scrub = 0.65;

const canvas = document.getElementById('corona-canvas');
const ctx = canvas.getContext('2d');

const kvVal = document.getElementById('kv-val');
const ionVal = document.getElementById('ion-val');
const freqLabel = document.getElementById('freq-label');
const phaseName = document.getElementById('phase-name');
const chargeFill = document.getElementById('charge-fill');
const panelFoot = document.getElementById('panel-foot');
const phaseEls = Array.from(document.querySelectorAll('.phase'));

let W = 0;
let H = 0;
let dpr = 1;
let noiseImg = null;
let noisePattern = null;

// Prebaked soft glow sprites so rendering stays fast under software compositing
function makeGlowSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  for (const [offset, color] of stops) grad.addColorStop(offset, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const spriteBlue = makeGlowSprite(128, [
  [0, 'rgba(215, 240, 255, 0.92)'],
  [0.2, 'rgba(92, 168, 255, 0.6)'],
  [0.52, 'rgba(84, 72, 235, 0.22)'],
  [1, 'rgba(20, 12, 80, 0)'],
]);

const spriteViolet = makeGlowSprite(128, [
  [0, 'rgba(235, 224, 255, 0.72)'],
  [0.28, 'rgba(154, 102, 255, 0.42)'],
  [0.64, 'rgba(88, 60, 210, 0.16)'],
  [1, 'rgba(16, 10, 60, 0)'],
]);

const spriteHot = makeGlowSprite(64, [
  [0, 'rgba(255, 255, 255, 1)'],
  [0.25, 'rgba(185, 225, 255, 0.78)'],
  [0.65, 'rgba(118, 98, 255, 0.22)'],
  [1, 'rgba(40, 20, 120, 0)'],
]);

// Deterministic PRNG
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Build a sculptural veined ginkgo leaf silhouette in normalized coordinates centered at (0, 0)
function buildGinkgoContour() {
  const pts = [];
  // Fan upper rim from left edge to right edge with natural central cleft & slight ripples
  const fanSamples = 68;
  for (let i = 0; i <= fanSamples; i++) {
    const u = i / fanSamples; // 0 = left corner, 1 = right corner
    const angle = -Math.PI * 0.87 + u * Math.PI * 0.74;
    const lobeDist = Math.abs(u - 0.5);
    // Natural notch at center of ginkgo blade
    const cleft = -0.22 * Math.exp(-Math.pow((u - 0.5) / 0.055, 2));
    // Gentle organic scalloping
    const scallop =
      0.042 * Math.sin(u * Math.PI * 11) +
      0.024 * Math.sin(u * Math.PI * 23 + 0.9) +
      0.015 * Math.cos(u * Math.PI * 7 - 0.4);
    const rad = 0.96 - 0.14 * Math.pow(lobeDist * 2, 2.2) + cleft + scallop;
    const x = Math.cos(angle) * rad * 1.12;
    const y = Math.sin(angle) * rad * 1.02 + 0.24;
    pts.push({ x, y, rim: true });
  }
  // Right blade edge converging gently down to stem base
  const rightEdge = 10;
  const lastFan = pts[pts.length - 1];
  for (let i = 1; i <= rightEdge; i++) {
    const t = i / rightEdge;
    const x = lastFan.x * (1 - t) + 0.036 * t + Math.sin(t * Math.PI) * 0.12;
    const y = lastFan.y * (1 - t) + 0.34 * t;
    pts.push({ x, y, rim: false });
  }
  // Right side of stem down
  const stemSteps = 7;
  for (let i = 1; i <= stemSteps; i++) {
    const t = i / stemSteps;
    pts.push({ x: 0.036 - t * 0.008 + Math.sin(t * 2.1) * 0.012, y: 0.34 + t * 0.56, rim: false });
  }
  // Stem bottom tip
  pts.push({ x: -0.024, y: 0.91, rim: false });
  // Left side of stem up
  for (let i = stemSteps - 1; i >= 0; i--) {
    const t = i / stemSteps;
    pts.push({ x: -0.038 + t * 0.008 + Math.sin(t * 2.1) * 0.012, y: 0.34 + t * 0.56, rim: false });
  }
  // Left blade edge returning to first fan point
  const firstFan = pts[0];
  for (let i = rightEdge - 1; i >= 1; i--) {
    const t = i / rightEdge;
    const x = firstFan.x * (1 - t) - 0.038 * t - Math.sin(t * Math.PI) * 0.12;
    const y = firstFan.y * (1 - t) + 0.34 * t;
    pts.push({ x, y, rim: false });
  }
  return pts;
}

const contourNorm = buildGinkgoContour();

// Precompute outward normals along contour
function computeNormals(pts) {
  const n = pts.length;
  return pts.map((p, i) => {
    const prev = pts[(i - 1 + n) % n];
    const next = pts[(i + 1) % n];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    // Clockwise contour -> outward normal is (ty, -tx)
    return { nx: ty / len, ny: -tx / len };
  });
}

const normalsNorm = computeNormals(contourNorm);

// Precompute veins radiating from stem throat to fan rim
const veinsNorm = (() => {
  const rand = mulberry32(4172);
  const out = [];
  for (let i = 0; i < 36; i++) {
    const u = (i + 0.5) / 36;
    const rimIdx = Math.round(u * 68);
    const tip = contourNorm[rimIdx];
    const midBend = (rand() - 0.5) * 0.05;
    out.push({
      sx: (u - 0.5) * 0.06,
      sy: 0.34,
      cx: tip.x * 0.45 + midBend,
      cy: tip.y * 0.42 + 0.2,
      ex: tip.x * 0.96,
      ey: tip.y * 0.96,
      w: 0.6 + rand() * 0.8,
      glowBias: 0.5 + rand() * 0.5,
    });
  }
  return out;
})();

// Precompute seeded corona filaments anchored around contour
function buildFilaments() {
  const rand = mulberry32(90210);
  const list = [];
  const total = contourNorm.length;
  for (let i = 0; i < FILAMENT_COUNT; i++) {
    const idx = Math.floor((i / FILAMENT_COUNT) * total);
    const p = contourNorm[idx];
    const nrm = normalsNorm[idx];
    const isRim = p.rim;
    const baseLen = (isRim ? 0.32 : 0.16) + rand() * (isRim ? 0.58 : 0.24);
    const settledLen = (isRim ? 0.16 : 0.08) + rand() * (isRim ? 0.16 : 0.08);
    const segs = isRim ? 6 : 4;
    const jitters = [];
    for (let s = 0; s < segs; s++) {
      jitters.push((rand() - 0.5) * 0.95);
    }
    const hasFork = rand() < (isRim ? 0.68 : 0.32);
    const forkAt = 0.35 + rand() * 0.35;
    const forkSide = rand() < 0.5 ? -1 : 1;
    const forkLen = baseLen * (0.35 + rand() * 0.36);
    const forkJitters = [rand() - 0.5, rand() - 0.5, rand() - 0.5];
    const hasFork2 = hasFork && rand() < 0.38;
    const fork2Side = -forkSide;
    const fork2Len = baseLen * (0.24 + rand() * 0.24);
    list.push({
      x: p.x,
      y: p.y,
      nx: nrm.nx,
      ny: nrm.ny,
      isRim,
      baseLen,
      settledLen,
      segs,
      jitters,
      hasFork,
      forkAt,
      forkSide,
      forkLen,
      forkJitters,
      hasFork2,
      fork2Side,
      fork2Len,
      hueShift: rand(),
      beadSize: 0.7 + rand() * 1.1,
      angleBias: (rand() - 0.5) * 0.34,
      phase: rand() * Math.PI * 2,
    });
  }
  return list;
}

const filaments = buildFilaments();

function traceLeafPath(cx, cy, scale) {
  ctx.beginPath();
  for (let i = 0; i < contourNorm.length; i++) {
    const px = cx + contourNorm[i].x * scale;
    const py = cy + contourNorm[i].y * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawLightningBranch(x0, y0, dx, dy, len, segs, jitters, chaos, lineW, alpha, color) {
  const step = len / segs;
  const px = -dy;
  const py = dx;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  let cx = x0;
  let cy = y0;
  const pts = [{ x: cx, y: cy }];
  for (let s = 1; s <= segs; s++) {
    const t = s / segs;
    const amp = jitters[(s - 1) % jitters.length] * len * 0.3 * chaos * Math.sin(t * Math.PI);
    cx = x0 + dx * (step * s) + px * amp;
    cy = y0 + dy * (step * s) + py * amp;
    ctx.lineTo(cx, cy);
    pts.push({ x: cx, y: cy });
  }
  ctx.lineWidth = lineW;
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.stroke();
  return pts;
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(proxy.p);
}

function render(p) {
  p = clamp(p, 0, 1);

  // Key curves for 3 distinct stills:
  // 0.0 -> cold unenergized plate
  // 0.5 -> peak crackling breakdown surge
  // 1.0 -> settled violet-blue Kirlian aura halo
  const surge = Math.sin(Math.pow(clamp(p / 0.92, 0, 1), 0.85) * Math.PI); // peaks near 0.48
  const crackle = Math.pow(clamp(1 - Math.abs(p - 0.5) / 0.42, 0, 1), 1.4);
  const aura = smoothstep(0.08, 0.48, p) * 0.55 + smoothstep(0.45, 0.98, p) * 0.45;
  const settled = smoothstep(0.58, 1.0, p);
  const energize = smoothstep(0.04, 0.35, p);

  // Voltage & readout values
  const kv =
    p < 0.5
      ? PEAK_KV * smoothstep(0.02, 0.5, p)
      : PEAK_KV + (SETTLE_KV - PEAK_KV) * smoothstep(0.5, 1.0, p);
  const ionPct = Math.round(clamp(aura * 100 - (1 - energize) * 12, 0, 100));
  const freq = energize * (26.4 - 6.2 * settled);

  kvVal.textContent = kv.toFixed(1) + ' kV';
  ionVal.textContent = ionPct + '%';
  freqLabel.textContent = freq.toFixed(1) + ' kHz';
  chargeFill.style.width = (kv / PEAK_KV) * 100 + '%';

  const activeIdx = p < 0.28 ? 0 : p < 0.72 ? 1 : 2;
  phaseEls.forEach((el, idx) => el.classList.toggle('active', idx === activeIdx));
  if (activeIdx === 0) {
    phaseName.textContent = 'Plate Grounded';
    panelFoot.textContent = 'Silver emulsion · Electrode cold';
  } else if (activeIdx === 1) {
    phaseName.textContent = 'Breakdown Surge';
    panelFoot.textContent = 'Dielectric flash · Arcs active';
  } else {
    phaseName.textContent = 'Corona Settled';
    panelFoot.textContent = 'Equilibrium field · Aura locked';
  }

  // Clear backdrop
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#05070e';
  ctx.fillRect(0, 0, W, H);

  // Layout plate squarely in the right-center studio area, clear of left rail
  const railSafe = W > 820 ? 378 : 28;
  const availW = W - railSafe - 46;
  const availH = H - 72;
  const plateW = Math.min(availW, Math.max(420, availH * 1.18));
  const plateH = Math.min(availH, plateW * 0.78);
  const plateX = railSafe + (availW - plateW) * 0.5;
  const plateY = (H - plateH) * 0.5;
  const cx = plateX + plateW * 0.5;
  const cy = plateY + plateH * 0.48;
  const leafScale = Math.min(plateW, plateH) * 0.34;

  // Ambient electric spill on lab bench behind plate
  const spillAlpha = 0.14 + energize * 0.26 + crackle * 0.22;
  ctx.save();
  ctx.globalAlpha = spillAlpha;
  ctx.drawImage(
    crackle > 0.3 ? spriteBlue : spriteViolet,
    cx - plateW * 0.78,
    cy - plateH * 0.82,
    plateW * 1.56,
    plateH * 1.64
  );
  ctx.restore();

  // Lab bench high-voltage insulated surface grid
  ctx.save();
  ctx.strokeStyle = 'rgba(110, 145, 220, 0.055)';
  ctx.lineWidth = 1;
  const gridStep = 40;
  for (let gx = plateX - 80; gx <= W; gx += gridStep) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy <= H; gy += gridStep) {
    ctx.beginPath();
    ctx.moveTo(railSafe - 24, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }
  ctx.restore();

  // High-voltage insulated cable entering from bottom-right
  ctx.save();
  const cabStartX = plateX + plateW - 44;
  const cabStartY = plateY + plateH + 2;
  ctx.beginPath();
  ctx.moveTo(cabStartX, cabStartY);
  ctx.bezierCurveTo(
    cabStartX + 36,
    cabStartY + 52,
    W - 20,
    cabStartY + 38,
    W + 20,
    cabStartY + 70
  );
  ctx.strokeStyle = '#12151f';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.strokeStyle = `rgba(98, 152, 255, ${0.14 + energize * 0.35 + crackle * 0.25})`;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Outer copper electrode base tray underneath glass plate
  const pad = 16;
  const trayX = plateX - pad;
  const trayY = plateY - pad;
  const trayW = plateW + pad * 2;
  const trayH = plateH + pad * 2;

  const copperGrad = ctx.createLinearGradient(trayX, trayY, trayX + trayW, trayY + trayH);
  copperGrad.addColorStop(0, energize > 0.2 ? '#6e4933' : '#3a2920');
  copperGrad.addColorStop(0.5, energize > 0.2 ? '#b87a52' : '#573d2f');
  copperGrad.addColorStop(1, '#261a14');
  ctx.fillStyle = copperGrad;
  ctx.fillRect(trayX, trayY, trayW, trayH);
  ctx.strokeStyle = `rgba(218, 158, 118, ${0.32 + energize * 0.3})`;
  ctx.lineWidth = 1;
  ctx.strokeRect(trayX + 0.5, trayY + 0.5, trayW - 1, trayH - 1);

  // Brass mounting clamps on left/right edges
  const drawClamp = (x, y) => {
    ctx.fillStyle = '#4f3d2b';
    ctx.fillRect(x - 10, y - 16, 20, 32);
    ctx.fillStyle = '#b99667';
    ctx.fillRect(x - 5, y - 6, 10, 12);
    ctx.strokeStyle = 'rgba(255, 224, 175, 0.45)';
    ctx.strokeRect(x - 10, y - 16, 20, 32);
  };
  drawClamp(trayX + 6, plateY + plateH * 0.26);
  drawClamp(trayX + 6, plateY + plateH * 0.74);
  drawClamp(trayX + trayW - 6, plateY + plateH * 0.26);
  drawClamp(trayX + trayW - 6, plateY + plateH * 0.74);

  // Photographic glass emulsion plate surface
  ctx.save();
  ctx.beginPath();
  ctx.rect(plateX, plateY, plateW, plateH);
  ctx.clip();

  const plateGrad = ctx.createRadialGradient(
    cx,
    cy,
    leafScale * 0.2,
    cx,
    cy,
    Math.max(plateW, plateH) * 0.78
  );
  if (energize < 0.05) {
    plateGrad.addColorStop(0, '#131722');
    plateGrad.addColorStop(0.55, '#0c1019');
    plateGrad.addColorStop(1, '#06080f');
  } else {
    plateGrad.addColorStop(0, `rgba(${28 + crackle * 38}, ${34 + crackle * 46}, ${92 + aura * 70}, 1)`);
    plateGrad.addColorStop(0.42, `rgba(${16 + settled * 16}, ${18 + crackle * 16}, ${46 + aura * 36}, 1)`);
    plateGrad.addColorStop(1, '#070912');
  }
  ctx.fillStyle = plateGrad;
  ctx.fillRect(plateX, plateY, plateW, plateH);

  // Film emulsion grain overlay from local /assets/noise.png
  if (noisePattern) {
    ctx.save();
    ctx.globalAlpha = 0.08 + energize * 0.04;
    ctx.fillStyle = noisePattern;
    ctx.fillRect(plateX, plateY, plateW, plateH);
    ctx.restore();
  }

  // Faint ruler / millimeter registration ticks etched on glass plate bottom edge
  ctx.save();
  ctx.strokeStyle = `rgba(170, 198, 255, ${0.14 + energize * 0.16})`;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 14; i++) {
    const tx = plateX + 24 + (i / 14) * (plateW - 48);
    const th = i % 7 === 0 ? 9 : 4;
    ctx.beginPath();
    ctx.moveTo(tx, plateY + plateH - 12);
    ctx.lineTo(tx, plateY + plateH - 12 - th);
    ctx.stroke();
  }
  ctx.restore();

  // Ambient halo clouds behind leaf when energized
  if (energize > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Wide violet outer field
    const violetSize = leafScale * (3.2 + crackle * 0.9 + settled * 0.28);
    ctx.globalAlpha = (0.35 + aura * 0.55) * energize;
    ctx.drawImage(spriteViolet, cx - violetSize * 0.5, cy - violetSize * 0.48, violetSize, violetSize * 0.96);

    // Tighter electric cyan-blue core glow
    const blueSize = leafScale * (2.5 + crackle * 0.8 - settled * 0.15);
    ctx.globalAlpha = (0.28 + crackle * 0.52 + settled * 0.26) * energize;
    ctx.drawImage(spriteBlue, cx - blueSize * 0.5, cy - blueSize * 0.48, blueSize, blueSize * 0.96);

    // Settled velvety aura band hugging the exact leaf silhouette (smooth feathered falloff)
    if (aura > 0.02) {
      traceLeafPath(cx, cy, leafScale * 1.01);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      const layers = [
        [72, `rgba(92, 62, 220, ${aura * 0.1})`],
        [52, `rgba(104, 78, 245, ${aura * 0.12})`],
        [36, `rgba(96, 118, 255, ${aura * 0.16})`],
        [24, `rgba(88, 160, 255, ${aura * 0.22})`],
        [14, `rgba(130, 198, 255, ${aura * 0.28})`],
        [7, `rgba(205, 236, 255, ${aura * 0.42})`],
      ];
      for (const [lw, col] of layers) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw + settled * (lw * 0.12);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // Corona filaments blooming radially from exact silhouette contour
  if (energize > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 0; i < filaments.length; i++) {
      const f = filaments[i];
      const sx = cx + f.x * leafScale;
      const sy = cy + f.y * leafScale;

      // Rotate normal slightly for organic splay
      const ang = Math.atan2(f.ny, f.nx) + f.angleBias * (0.4 + crackle * 0.9);
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);

      // Filament stretches wildly at breakdown (p≈0.5), then calms into silky radial corona at p=1
      const lengthFactor =
        f.baseLen * crackle * 1.32 + f.settledLen * settled * 1.05 + f.settledLen * 0.35 * energize;
      const len = leafScale * lengthFactor;
      const chaos = 0.16 + crackle * 1.05;

      // Outer violet-blue streamer glow
      const glowCol =
        f.hueShift < 0.45
          ? 'rgba(104, 158, 255, 1)'
          : f.hueShift < 0.8
            ? 'rgba(156, 108, 255, 1)'
            : 'rgba(116, 212, 255, 1)';

      const pts = drawLightningBranch(
        sx,
        sy,
        dx,
        dy,
        len,
        f.segs,
        f.jitters,
        chaos,
        (f.isRim ? 4.4 : 3.0) * (0.65 + crackle * 0.55),
        (0.24 + crackle * 0.34 + settled * 0.18) * energize,
        glowCol
      );

      // Crisp incandescent inner white-cyan filament core
      drawLightningBranch(
        sx,
        sy,
        dx,
        dy,
        len * (0.82 + crackle * 0.18),
        f.segs,
        f.jitters,
        chaos,
        (f.isRim ? 1.55 : 1.05) * (0.6 + crackle * 0.6),
        (0.32 + crackle * 0.56 + settled * 0.32) * energize,
        f.hueShift < 0.5 ? '#eef6ff' : '#d8d0ff'
      );

      // Crackling secondary forks during breakdown peak
      if (f.hasFork && crackle > 0.08) {
        const idx = clamp(Math.floor(f.forkAt * (pts.length - 1)), 1, pts.length - 2);
        const fp = pts[idx];
        const fAng = ang + f.forkSide * (0.48 + 0.24 * f.hueShift);
        const fLen = leafScale * f.forkLen * crackle * 1.25;
        drawLightningBranch(
          fp.x,
          fp.y,
          Math.cos(fAng),
          Math.sin(fAng),
          fLen,
          3,
          f.forkJitters,
          0.95,
          2.8,
          crackle * 0.42,
          'rgba(150, 112, 255, 1)'
        );
        drawLightningBranch(
          fp.x,
          fp.y,
          Math.cos(fAng),
          Math.sin(fAng),
          fLen * 0.92,
          3,
          f.forkJitters,
          0.95,
          1.1,
          crackle * 0.78,
          '#e8f2ff'
        );

        if (f.hasFork2 && crackle > 0.28) {
          const fAng2 = ang + f.fork2Side * 0.58;
          drawLightningBranch(
            fp.x,
            fp.y,
            Math.cos(fAng2),
            Math.sin(fAng2),
            leafScale * f.fork2Len * crackle * 1.1,
            2,
            f.forkJitters,
            0.85,
            1.0,
            crackle * 0.62,
            '#b8d8ff'
          );
        }
      }

      // Bright plasma discharge bead hugging the leaf edge
      const bs = (14 + crackle * 20 + settled * 4) * f.beadSize;
      ctx.globalAlpha = clamp((0.35 + crackle * 0.6 + settled * 0.28) * energize, 0, 1);
      ctx.drawImage(spriteHot, sx - bs * 0.5, sy - bs * 0.5, bs, bs);
    }

    // Extra dramatic high-energy lightning bolts shooting from rim corners at peak breakdown
    if (crackle > 0.12) {
      const boltIndices = [4, 15, 29, 39, 52, 64];
      boltIndices.forEach((bIdx, k) => {
        const pt = contourNorm[bIdx];
        const nm = normalsNorm[bIdx];
        const ang = Math.atan2(nm.ny, nm.nx) + (k % 2 === 0 ? 0.12 : -0.14);
        const bx = cx + pt.x * leafScale;
        const by = cy + pt.y * leafScale;
        const bLen = leafScale * (0.95 + (k % 3) * 0.26) * crackle;
        const j = [0.65, -0.78, 0.52, -0.62, 0.4, -0.35, 0.22];
        drawLightningBranch(
          bx,
          by,
          Math.cos(ang),
          Math.sin(ang),
          bLen,
          7,
          j,
          1.15,
          6.5,
          crackle * 0.36,
          'rgba(102, 138, 255, 1)'
        );
        drawLightningBranch(
          bx,
          by,
          Math.cos(ang),
          Math.sin(ang),
          bLen,
          7,
          j,
          1.15,
          1.8,
          crackle * 0.92,
          '#ffffff'
        );
      });
    }

    ctx.restore();
  }

  // Draw the botanical ginkgo specimen silhouette on top of the corona root
  ctx.save();
  traceLeafPath(cx, cy, leafScale);
  const leafFill = ctx.createRadialGradient(
    cx,
    cy - leafScale * 0.08,
    leafScale * 0.04,
    cx,
    cy + leafScale * 0.05,
    leafScale * 1.15
  );
  if (energize < 0.05) {
    leafFill.addColorStop(0, '#2a303e');
    leafFill.addColorStop(0.6, '#1b1f29');
    leafFill.addColorStop(1, '#10131b');
  } else {
    leafFill.addColorStop(0, `rgba(${22 + settled * 12}, ${34 + aura * 28}, ${64 + aura * 52}, 0.96)`);
    leafFill.addColorStop(0.65, `rgba(${12 + crackle * 10}, ${18 + aura * 16}, ${38 + aura * 26}, 0.97)`);
    leafFill.addColorStop(1, 'rgba(6, 8, 16, 0.98)');
  }
  ctx.fillStyle = leafFill;
  ctx.fill();

  // Clip veins inside leaf
  ctx.save();
  ctx.clip();
  veinsNorm.forEach((v) => {
    ctx.beginPath();
    ctx.moveTo(cx + v.sx * leafScale, cy + v.sy * leafScale);
    ctx.quadraticCurveTo(
      cx + v.cx * leafScale,
      cy + v.cy * leafScale,
      cx + v.ex * leafScale,
      cy + v.ey * leafScale
    );
    ctx.lineWidth = v.w;
    if (energize < 0.05) {
      ctx.strokeStyle = 'rgba(130, 146, 178, 0.28)';
    } else {
      ctx.strokeStyle = `rgba(${96 + crackle * 60}, ${178 + crackle * 40}, 255, ${
        0.22 + aura * 0.42 * v.glowBias
      })`;
    }
    ctx.stroke();
  });
  ctx.restore();

  // Crisp glowing specimen rim highlight
  traceLeafPath(cx, cy, leafScale);
  ctx.lineWidth = energize < 0.05 ? 1.4 : 2.1;
  ctx.strokeStyle =
    energize < 0.05
      ? 'rgba(148, 164, 196, 0.42)'
      : `rgba(${180 + crackle * 70}, ${222 + crackle * 32}, 255, ${0.42 + aura * 0.56})`;
  ctx.stroke();
  ctx.restore();

  // Electrode discharge spark jumping onto the lower stem clip during active surge
  if (surge > 0.1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const stemX = cx - 0.02 * leafScale;
    const stemY = cy + 0.9 * leafScale;
    const clipX = cx - 0.02 * leafScale;
    const clipY = plateY + plateH - 12;
    const j = [0.45, -0.5, 0.35, -0.4];
    drawLightningBranch(stemX, stemY, 0, 1, clipY - stemY, 4, j, 0.5 * surge, 4.5, surge * 0.48, '#6e8cff');
    drawLightningBranch(stemX, stemY, 0, 1, clipY - stemY, 4, j, 0.5 * surge, 1.4, surge * 0.9, '#ffffff');
    const ss = 24 + surge * 26;
    ctx.globalAlpha = surge * 0.85;
    ctx.drawImage(spriteHot, stemX - ss * 0.5, stemY - ss * 0.5, ss, ss);
    ctx.restore();
  }

  // Subtle glass reflection sheen across top edge
  ctx.save();
  const sheen = ctx.createLinearGradient(plateX, plateY, plateX + plateW * 0.65, plateY + plateH * 0.55);
  sheen.addColorStop(0, `rgba(180, 212, 255, ${0.06 + energize * 0.06})`);
  sheen.addColorStop(0.42, 'rgba(180, 212, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(plateX, plateY, plateW, plateH);
  ctx.restore();

  ctx.restore(); // End plate clip

  // Crisp glowing glass plate bevel border
  ctx.save();
  ctx.strokeStyle = `rgba(${110 + crackle * 75}, ${156 + crackle * 55}, 255, ${
    0.26 + energize * 0.48
  })`;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(plateX + 0.5, plateY + 0.5, plateW - 1, plateH - 1);

  // Corner plate registration chips drawn on top so arcs never strike through text
  const drawChip = (txt, x, y, alignRight = false) => {
    ctx.font = '600 9px "Inter Var", sans-serif';
    const w = ctx.measureText(txt).width + 16;
    const rx = alignRight ? x - w : x;
    ctx.fillStyle = 'rgba(7, 10, 20, 0.82)';
    ctx.fillRect(rx, y, w, 20);
    ctx.strokeStyle = `rgba(140, 180, 255, ${0.24 + energize * 0.24})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 0.5, y + 0.5, w - 1, 19);
    ctx.fillStyle = `rgba(218, 230, 255, ${0.72 + energize * 0.24})`;
    ctx.textAlign = 'left';
    ctx.fillText(txt, rx + 8, y + 13.5);
  };
  drawChip('PLATE IV · EMULSION 4×5', plateX + 14, plateY + 14, false);
  drawChip(
    kv > 0.5 ? `BIAS ${kv.toFixed(1)} kV` : 'STANDBY 0.0 kV',
    plateX + plateW - 14,
    plateY + 14,
    true
  );
  ctx.restore();
}

const proxy = { p: 0 };

// Load local noise texture for authentic silver-gelatin emulsion grain
noiseImg = new Image();
noiseImg.onload = () => {
  noisePattern = ctx.createPattern(noiseImg, 'repeat');
  render(proxy.p);
};
noiseImg.src = '/assets/noise.png';

resize();
window.addEventListener('resize', resize);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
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
} else {
  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      proxy.p = self.progress;
      render(proxy.p);
    },
  });
  render(0);
}
