import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const HEADLINE_WORD = 'HARVEST';
const GRID_COLS = 94;
const GRID_ROWS = 42;

const canvas = document.getElementById('paddyCanvas');
const ctx = canvas.getContext('2d');
const dateReadout = document.getElementById('dateReadout');
const stageReadout = document.getElementById('stageReadout');
const heightReadout = document.getElementById('heightReadout');
const seasonFill = document.getElementById('seasonFill');

let viewW = 1280;
let viewH = 720;
let dpr = 1;
let terrace = { x: 0, y: 0, w: 0, h: 0, r: 22 };
let tufts = [];
let bgCanvas = null;

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerpRgb(c1, c2, t) {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r},${g},${b})`;
}

// Deterministic pseudo-random helper
function hash2(ix, iy) {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function drawRoundedRectPath(context, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  context.beginPath();
  context.moveTo(x + rad, y);
  context.lineTo(x + w - rad, y);
  context.quadraticCurveTo(x + w, y, x + w, y + rad);
  context.lineTo(x + w, y + h - rad);
  context.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  context.lineTo(x + rad, y + h);
  context.quadraticCurveTo(x, y + h, x, y + h - rad);
  context.lineTo(x, y + rad);
  context.quadraticCurveTo(x, y, x + rad, y);
  context.closePath();
}

function buildStaticTerrain() {
  bgCanvas = document.createElement('canvas');
  bgCanvas.width = Math.round(viewW * dpr);
  bgCanvas.height = Math.round(viewH * dpr);
  const bctx = bgCanvas.getContext('2d');
  bctx.scale(dpr, dpr);

  // Surrounding valley earth and grassy bund ground
  const g = bctx.createLinearGradient(0, 0, viewW, viewH);
  g.addColorStop(0, '#5a633d');
  g.addColorStop(0.5, '#4b5633');
  g.addColorStop(1, '#3c4529');
  bctx.fillStyle = g;
  bctx.fillRect(0, 0, viewW, viewH);

  // Subtle mowed grass texture bands on outer terrain
  bctx.fillStyle = 'rgba(255, 248, 210, 0.035)';
  for (let i = -viewH; i < viewW + viewH; i += 24) {
    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i + 10, 0);
    bctx.lineTo(i + 10 - viewH * 0.4, viewH);
    bctx.lineTo(i - viewH * 0.4, viewH);
    bctx.closePath();
    bctx.fill();
  }

  // Neighboring outer paddy edge hints along the margins for aerial scale
  const marginPads = [
    { x: -120, y: -40, w: terrace.x + 92, h: viewH * 0.48, c: '#39552c' },
    { x: -120, y: viewH * 0.54, w: terrace.x + 88, h: viewH * 0.56, c: '#3e4d30' },
    { x: terrace.x + terrace.w + 30, y: -40, w: 220, h: viewH * 0.58, c: '#354f2a' },
    { x: terrace.x + terrace.w + 30, y: viewH * 0.61, w: 220, h: viewH * 0.5, c: '#445732' },
  ];
  marginPads.forEach((p) => {
    drawRoundedRectPath(bctx, p.x, p.y, p.w, p.h, 16);
    bctx.fillStyle = p.c;
    bctx.fill();
    bctx.strokeStyle = 'rgba(130, 120, 88, 0.42)';
    bctx.lineWidth = 4;
    bctx.stroke();
  });

  // Raised earthen bund (aze) surrounding the main headline terrace
  const bundPad = 18;
  drawRoundedRectPath(
    bctx,
    terrace.x - bundPad,
    terrace.y - bundPad,
    terrace.w + bundPad * 2,
    terrace.h + bundPad * 2,
    terrace.r + 12
  );
  const bundGrad = bctx.createLinearGradient(0, terrace.y - bundPad, 0, terrace.y + terrace.h + bundPad);
  bundGrad.addColorStop(0, '#78754b');
  bundGrad.addColorStop(0.45, '#686043');
  bundGrad.addColorStop(1, '#544a35');
  bctx.fillStyle = bundGrad;
  bctx.fill();

  // Inner dark footpath bevel & sunlit stone rim
  drawRoundedRectPath(bctx, terrace.x - 5, terrace.y - 5, terrace.w + 10, terrace.h + 10, terrace.r + 3);
  bctx.strokeStyle = '#3b3326';
  bctx.lineWidth = 9;
  bctx.stroke();

  drawRoundedRectPath(bctx, terrace.x - 2, terrace.y - 2, terrace.w + 4, terrace.h + 4, terrace.r + 1);
  bctx.strokeStyle = 'rgba(195, 186, 142, 0.25)';
  bctx.lineWidth = 2;
  bctx.stroke();

  // Tiny wooden irrigation sluice gate on the left dike
  const sy = terrace.y + terrace.h * 0.52;
  bctx.fillStyle = '#4e3c2c';
  bctx.fillRect(terrace.x - 24, sy - 16, 26, 32);
  bctx.fillStyle = '#735a42';
  bctx.fillRect(terrace.x - 20, sy - 12, 18, 5);
  bctx.fillRect(terrace.x - 20, sy + 7, 18, 5);

  // Subtle corner bamboo markers around the bund
  const stakes = [
    [terrace.x - 8, terrace.y + 42],
    [terrace.x - 8, terrace.y + terrace.h - 42],
    [terrace.x + terrace.w + 8, terrace.y + 42],
    [terrace.x + terrace.w + 8, terrace.y + terrace.h - 42],
  ];
  stakes.forEach(([sx, y]) => {
    bctx.fillStyle = '#d4be8a';
    bctx.beginPath();
    bctx.arc(sx, y, 3.2, 0, Math.PI * 2);
    bctx.fill();
  });
}

function buildTuftGrid() {
  const maskW = 640;
  const maskH = Math.round(maskW * (terrace.h / terrace.w));
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = maskW;
  maskCanvas.height = maskH;
  const mctx = maskCanvas.getContext('2d', { willReadFrequently: true });

  mctx.clearRect(0, 0, maskW, maskH);
  mctx.fillStyle = '#000';
  mctx.textAlign = 'center';
  mctx.textBaseline = 'middle';

  // Fit bold tracked headline generously across the terrace
  const fontSize = Math.round(maskH * 0.44);
  mctx.font = `800 ${fontSize}px "Mona Sans Var", sans-serif`;
  if ('letterSpacing' in mctx) {
    mctx.letterSpacing = `${Math.round(fontSize * 0.03)}px`;
  }
  mctx.fillText(HEADLINE_WORD, maskW / 2, maskH / 2 + 2);

  const img = mctx.getImageData(0, 0, maskW, maskH).data;

  tufts = [];
  const padX = 24;
  const padY = 22;
  const innerW = terrace.w - padX * 2;
  const innerH = terrace.h - padY * 2;
  const dx = innerW / (GRID_COLS - 1);
  const dy = innerH / (GRID_ROWS - 1);

  for (let r = 0; r < GRID_ROWS; r += 1) {
    for (let c = 0; c < GRID_COLS; c += 1) {
      const rnd = hash2(c, r);
      const rnd2 = hash2(c + 17, r + 43);
      // Slight gentle terrace arc bow across rows
      const u = c / (GRID_COLS - 1);
      const v = r / (GRID_ROWS - 1);
      const bowY = Math.sin(u * Math.PI) * 5.5;
      const x = terrace.x + padX + c * dx + (rnd - 0.5) * 2.2;
      const y = terrace.y + padY + r * dy + bowY + (rnd2 - 0.5) * 1.8;

      const mx = Math.min(maskW - 1, Math.max(0, Math.round(u * (maskW - 1))));
      const my = Math.min(maskH - 1, Math.max(0, Math.round(v * (maskH - 1))));
      const alpha = img[(my * maskW + mx) * 4 + 3];

      let cultivar = 0; // emerald-jade terrace field
      if (alpha > 110) {
        cultivar = 1; // golden-amber Yukiasobi headline cultivar
      } else if (r === 1 || r === GRID_ROWS - 2 || c === 1 || c === GRID_COLS - 2) {
        cultivar = 2; // dark plum heirloom Kuroine border frame
      }

      tufts.push({
        x,
        y,
        u,
        v,
        cultivar,
        seed: rnd,
        angle: -0.45 + (rnd2 - 0.5) * 0.5,
        scale: 0.88 + rnd * 0.28,
      });
    }
  }
}

function resize() {
  dpr = Math.min(1.5, window.devicePixelRatio || 1);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);

  const sideMargin = Math.max(52, Math.round(viewW * 0.055));
  const topMargin = Math.max(76, Math.round(viewH * 0.125));
  const bottomMargin = Math.max(82, Math.round(viewH * 0.13));

  terrace = {
    x: sideMargin,
    y: topMargin,
    w: viewW - sideMargin * 2,
    h: viewH - topMargin - bottomMargin,
    r: 22,
  };

  buildStaticTerrain();
  buildTuftGrid();
}

function render(progress) {
  const p = clamp01(progress);
  seasonFill.style.transform = `scaleX(${p.toFixed(4)})`;

  // Update date/stage HUD
  const dayVal = Math.round(lerp(8, 118, p));
  const monthNames = [
    { start: 1, name: 'May', offset: 0 },
    { start: 32, name: 'Jun', offset: 31 },
    { start: 62, name: 'Jul', offset: 61 },
    { start: 93, name: 'Aug', offset: 92 },
  ];
  let mInfo = monthNames[0];
  for (const m of monthNames) {
    if (dayVal >= m.start) mInfo = m;
  }
  const dayOfMonth = String(Math.max(1, dayVal - mInfo.offset)).padStart(2, '0');
  dateReadout.textContent = `${mInfo.name} ${dayOfMonth}`;

  const plantCm = Math.round(Math.pow(smoothstep(0.14, 0.98, p), 1.45) * 94);
  heightReadout.textContent = `${String(plantCm).padStart(2, '0')} cm`;

  if (p < 0.16) {
    stageReadout.textContent = 'Flooded Mirror';
  } else if (p < 0.62) {
    stageReadout.textContent = 'Young Sprouts';
  } else {
    stageReadout.textContent = 'Lush Canopy';
  }

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1. Static outer valley and earthen bund
  ctx.drawImage(bgCanvas, 0, 0, viewW, viewH);

  // Clip inside main terrace basin
  drawRoundedRectPath(ctx, terrace.x, terrace.y, terrace.w, terrace.h, terrace.r);
  ctx.clip();

  // 2. Damp mud base
  const mudTone = smoothstep(0.15, 0.85, p);
  const mudGrad = ctx.createLinearGradient(terrace.x, terrace.y, terrace.x, terrace.y + terrace.h);
  mudGrad.addColorStop(0, lerpRgb([86, 78, 66], [42, 46, 30], mudTone));
  mudGrad.addColorStop(1, lerpRgb([64, 57, 47], [28, 34, 22], mudTone));
  ctx.fillStyle = mudGrad;
  ctx.fillRect(terrace.x, terrace.y, terrace.w, terrace.h);

  // Plowed horizontal mud furrow lines
  const rowStep = terrace.h / (GRID_ROWS - 1);
  ctx.strokeStyle = `rgba(26, 22, 16, ${(0.34 * (1 - smoothstep(0.65, 0.95, p))).toFixed(3)})`;
  ctx.lineWidth = Math.max(1.5, rowStep * 0.24);
  ctx.beginPath();
  for (let r = 0; r < GRID_ROWS; r += 1) {
    const yy = terrace.y + 22 + r * ((terrace.h - 44) / (GRID_ROWS - 1));
    ctx.moveTo(terrace.x, yy + 3);
    ctx.quadraticCurveTo(terrace.x + terrace.w * 0.5, yy + 8.5, terrace.x + terrace.w, yy + 3);
  }
  ctx.stroke();

  // 3. Flooded sky-mirror water film (fades cleanly as leaves close canopy)
  const floodAlpha = 1 - smoothstep(0.32, 0.88, p);
  if (floodAlpha > 0.01) {
    const waterGrad = ctx.createLinearGradient(terrace.x, terrace.y, terrace.x + terrace.w * 0.28, terrace.y + terrace.h);
    waterGrad.addColorStop(0, `rgba(148, 178, 196, ${(0.82 * floodAlpha).toFixed(3)})`);
    waterGrad.addColorStop(0.38, `rgba(198, 216, 224, ${(0.76 * floodAlpha).toFixed(3)})`);
    waterGrad.addColorStop(0.72, `rgba(164, 189, 202, ${(0.74 * floodAlpha).toFixed(3)})`);
    waterGrad.addColorStop(1, `rgba(104, 132, 148, ${(0.82 * floodAlpha).toFixed(3)})`);
    ctx.fillStyle = waterGrad;
    ctx.fillRect(terrace.x, terrace.y, terrace.w, terrace.h);

    // Reflected soft feathered sky cumulus clouds (radial gradients, zero hard oval edges!)
    ctx.save();
    const drift = p * 78;
    const cloudClusters = [
      [0.19, 0.26, 170, 0.34],
      [0.27, 0.31, 135, 0.26],
      [0.52, 0.42, 230, 0.32],
      [0.62, 0.36, 155, 0.24],
      [0.44, 0.48, 145, 0.22],
      [0.79, 0.24, 165, 0.30],
      [0.34, 0.71, 205, 0.28],
      [0.45, 0.75, 135, 0.22],
      [0.72, 0.72, 185, 0.26],
      [0.82, 0.67, 130, 0.20],
    ];
    cloudClusters.forEach(([cx, cy, rad, op]) => {
      const px = terrace.x + terrace.w * cx + drift;
      const py = terrace.y + terrace.h * cy;
      const cg = ctx.createRadialGradient(px, py, rad * 0.08, px, py, rad);
      cg.addColorStop(0, `rgba(248, 251, 252, ${(op * floodAlpha).toFixed(3)})`);
      cg.addColorStop(0.5, `rgba(232, 240, 244, ${(op * 0.48 * floodAlpha).toFixed(3)})`);
      cg.addColorStop(1, 'rgba(220, 232, 238, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // Soft reflected earthen-bank edge shadow along water perimeter
    ctx.strokeStyle = `rgba(42, 48, 36, ${(0.34 * floodAlpha).toFixed(3)})`;
    ctx.lineWidth = 26;
    drawRoundedRectPath(ctx, terrace.x, terrace.y, terrace.w, terrace.h, terrace.r);
    ctx.stroke();

    // Subtle wind ripples across mirrored water
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.22 * floodAlpha).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 42; i += 1) {
      const rx = terrace.x + hash2(i, 9) * terrace.w;
      const ry = terrace.y + hash2(i, 21) * terrace.h;
      const rlen = 24 + hash2(i, 33) * 84;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + rlen, ry);
    }
    ctx.stroke();

    // Faint taut surveyor planting twine lines (early season only)
    const twineAlpha = (1 - smoothstep(0.05, 0.54, p)) * 0.24;
    if (twineAlpha > 0.01) {
      ctx.strokeStyle = `rgba(246, 241, 222, ${twineAlpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = 0; c < GRID_COLS; c += 6) {
        const tx = terrace.x + 24 + (c / (GRID_COLS - 1)) * (terrace.w - 48);
        ctx.moveTo(tx, terrace.y);
        ctx.lineTo(tx, terrace.y + terrace.h);
      }
      ctx.stroke();
    }
  }

  // 4. Rice Cultivar Growth (0 at p<=0.10, delicate sparse young sprouts at p=0.50, lush canopy at p=1.0)
  const rawGrowth = smoothstep(0.14, 0.96, p);
  const growth = Math.pow(rawGrowth, 1.48);
  const seasonHue = smoothstep(0.26, 1.0, p);

  if (growth > 0.01) {
    // Field cultivar: tender spring chartreuse -> lush deep emerald-jade
    const fieldShadow = lerpRgb([78, 98, 42], [20, 52, 22], seasonHue);
    const fieldBody = lerpRgb([138, 174, 76], [42, 94, 38], seasonHue);
    const fieldTip = lerpRgb([188, 214, 118], [84, 146, 62], seasonHue);

    // Headline cultivar: pale wheat-ivory shoots -> rich radiant golden-amber
    const wordShadow = lerpRgb([144, 136, 70], [150, 112, 22], seasonHue);
    const wordBody = lerpRgb([222, 216, 128], [220, 180, 62], seasonHue);
    const wordTip = lerpRgb([248, 244, 190], [248, 222, 126], seasonHue);

    // Accent heirloom border cultivar: dusty rose-plum -> velvety deep burgundy-plum
    const borderShadow = lerpRgb([96, 64, 82], [50, 20, 40], seasonHue);
    const borderBody = lerpRgb([134, 92, 116], [96, 40, 72], seasonHue);

    const tuftR = lerp(2.0, 13.8, growth);
    const tuftH = lerp(2.4, 11.4, growth);
    const breezePhase = p * 5.2;

    // Pass A: Ground shadows underneath growing foliage
    ctx.fillStyle = `rgba(14, 22, 12, ${(lerp(0.16, 0.36, growth)).toFixed(3)})`;
    ctx.beginPath();
    for (let i = 0; i < tufts.length; i += 1) {
      const t = tufts[i];
      const rad = tuftR * t.scale;
      ctx.moveTo(t.x + 2.5 + rad, t.y + 3.2);
      ctx.ellipse(t.x + 2.5, t.y + 3.2, rad * 0.96, tuftH * t.scale * 0.78, 0.25, 0, Math.PI * 2);
    }
    ctx.fill();

    // Pass B: Layered foliage tufts per cultivar
    function drawCultivarLayer(cultIdx, color, sx, sy, rxMult, ryMult, tipBoost) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < tufts.length; i += 1) {
        const t = tufts[i];
        if (t.cultivar !== cultIdx) continue;
        // Subtle breeze wave across the terrace at mid/late season
        const wave = Math.sin(t.u * 7.5 + t.v * 3.0 - breezePhase) * growth * (tipBoost ? 2.8 : 1.0);
        const rx = tuftR * t.scale * rxMult;
        const ry = tuftH * t.scale * ryMult;
        const px = t.x + sx + wave;
        const py = t.y + sy - (tipBoost ? wave * 0.35 : 0);
        ctx.moveTo(px + rx, py);
        ctx.ellipse(px, py, rx, ry, t.angle, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    // Shadow layer
    drawCultivarLayer(0, fieldShadow, 0.9, 1.3, 1.02, 0.86, false);
    drawCultivarLayer(2, borderShadow, 0.9, 1.3, 1.02, 0.86, false);
    drawCultivarLayer(1, wordShadow, 1.1, 1.6, 1.06, 0.88, false);

    // Mid foliage body layer
    drawCultivarLayer(0, fieldBody, 0, 0, 0.96, 0.76, false);
    drawCultivarLayer(2, borderBody, 0, 0, 0.96, 0.76, false);
    drawCultivarLayer(1, wordBody, 0, 0, 1.0, 0.80, false);

    // Sunlit tip blade layer (creates velvety texture + breeze shimmer)
    if (growth > 0.12) {
      drawCultivarLayer(0, fieldTip, -1.6, -1.8, 0.58, 0.44, true);
      drawCultivarLayer(1, wordTip, -1.6, -1.9, 0.62, 0.46, true);
    }

    // Delicate diagonal summer breeze highlights sweeping across full canopy
    const canopySheen = smoothstep(0.66, 1.0, p) * 0.18;
    if (canopySheen > 0.01) {
      const waveGrad = ctx.createLinearGradient(terrace.x, terrace.y, terrace.x + terrace.w, terrace.y + terrace.h * 0.6);
      waveGrad.addColorStop(0.0, 'rgba(255, 248, 200, 0)');
      waveGrad.addColorStop(0.28, `rgba(255, 248, 200, ${canopySheen.toFixed(3)})`);
      waveGrad.addColorStop(0.46, 'rgba(255, 248, 200, 0)');
      waveGrad.addColorStop(0.72, `rgba(255, 248, 200, ${(canopySheen * 0.8).toFixed(3)})`);
      waveGrad.addColorStop(1.0, 'rgba(255, 248, 200, 0)');
      ctx.fillStyle = waveGrad;
      ctx.fillRect(terrace.x, terrace.y, terrace.w, terrace.h);
    }
  }

  // Soft interior dike edge vignette for grounded depth
  const rimGrad = ctx.createRadialGradient(
    terrace.x + terrace.w / 2,
    terrace.y + terrace.h / 2,
    Math.min(terrace.w, terrace.h) * 0.4,
    terrace.x + terrace.w / 2,
    terrace.y + terrace.h / 2,
    terrace.w * 0.62
  );
  rimGrad.addColorStop(0, 'rgba(0,0,0,0)');
  rimGrad.addColorStop(1, 'rgba(18, 22, 12, 0.28)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(terrace.x, terrace.y, terrace.w, terrace.h);

  ctx.restore();
}

async function init() {
  try {
    await document.fonts.load('800 180px "Mona Sans Var"');
  } catch {
    // Fallback font still renders cleanly
  }

  resize();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    render(1);
  } else {
    render(0);
    const proxy = { p: 0 };
    gsap.to(proxy, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: '#track',
        start: 'top top',
        end: 'bottom bottom',
        scrub: SCRUB,
      },
      onUpdate: () => render(proxy.p),
    });
  }

  window.addEventListener('resize', () => {
    resize();
    ScrollTrigger.refresh();
    render(ScrollTrigger.getAll()[0]?.progress ?? (reduced ? 1 : 0));
  });
}

init();
