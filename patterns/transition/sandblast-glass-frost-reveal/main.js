import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.65,
  blastPressurePsi: 85,
  gritCount: 165,
  dprCap: 1.5,
  paneLeftRatio: 0.345,
  paneRightRatio: 0.955,
  paneTopRatio: 0.1,
  paneBottomRatio: 0.9,
};

const canvas = document.getElementById('frost-canvas');
const ctx = canvas.getContext('2d');
const paneA = document.getElementById('pane-a');
const paneBArt = document.getElementById('pane-b-art');
const incomingImg = paneBArt.querySelector('img');
const copyA = document.getElementById('copy-a');
const copyMid = document.getElementById('copy-mid');
const copyB = document.getElementById('copy-b');
const abradedPct = document.getElementById('abraded-pct');
const hudDot = document.getElementById('hud-dot');
const hudStudio = document.getElementById('hud-studio');
const hudStatus = document.getElementById('hud-status');
const footMeta = document.getElementById('foot-meta');
const footLabel = document.getElementById('foot-label');
const footRight = document.getElementById('foot-right');
const progressFill = document.getElementById('progress-fill');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { progress: 0 };

let viewW = 1280;
let viewH = 720;
let dpr = 1;

// Offscreen buffers for fast frosted grain & stencil mask compositing
const maskCanvas = document.createElement('canvas');
const maskCtx = maskCanvas.getContext('2d');
const grainCanvas = document.createElement('canvas');
grainCanvas.width = 256;
grainCanvas.height = 256;
let grainPattern = null;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildFrostGrain() {
  const gctx = grainCanvas.getContext('2d');
  const img = gctx.createImageData(256, 256);
  const rng = mulberry32(82012);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 225 + Math.floor((rng() - 0.5) * 44);
    img.data[i] = Math.min(255, n);
    img.data[i + 1] = Math.min(255, n - 4);
    img.data[i + 2] = Math.min(255, n - 12);
    img.data[i + 3] = Math.floor(34 + rng() * 58);
  }
  gctx.putImageData(img, 0, 0);
  grainPattern = ctx.createPattern(grainCanvas, 'repeat');
}

const rngGrit = mulberry32(551904);
const GRIT = Array.from({ length: CONFIG.gritCount }, () => ({
  u: rngGrit(),
  spread: (rngGrit() - 0.5) * 2,
  size: 1.0 + rngGrit() * 2.5,
  bright: 0.45 + rngGrit() * 0.55,
  phase: rngGrit(),
}));

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function getPaneRect() {
  const x = viewW * CONFIG.paneLeftRatio;
  const r = viewW * CONFIG.paneRightRatio;
  const y = viewH * CONFIG.paneTopRatio;
  const b = viewH * CONFIG.paneBottomRatio;
  return { x, y, w: r - x, h: b - y };
}

// Architectural resist stencil apertures: 3 tall rounded arches + 3 lower louver slots (zero overlap)
function traceStencilCutouts(targetCtx, rect) {
  const padX = rect.w * 0.065;
  const padY = rect.h * 0.085;
  const innerW = rect.w - padX * 2;
  const innerH = rect.h - padY * 2;
  const gap = innerW * 0.048;
  const colW = (innerW - gap * 2) / 3;
  const archBottom = rect.y + padY + innerH * 0.78;
  const slotTop = rect.y + padY + innerH * 0.84;
  const slotH = innerH * 0.095;

  targetCtx.beginPath();
  for (let i = 0; i < 3; i++) {
    const ax = rect.x + padX + i * (colW + gap);
    const radius = colW / 2;
    const topLift = i === 1 ? -innerH * 0.04 : i === 2 ? innerH * 0.06 : 0;
    const topY = rect.y + padY + innerH * 0.06 + topLift;
    // Tall rounded architectural arch
    targetCtx.moveTo(ax, archBottom);
    targetCtx.lineTo(ax, topY + radius);
    targetCtx.arc(ax + radius, topY + radius, radius, Math.PI, 0, false);
    targetCtx.lineTo(ax + colW, archBottom);
    targetCtx.closePath();

    // Matching lower transom slot separated cleanly below each arch
    targetCtx.roundRect(ax, slotTop, colW, slotH, slotH * 0.35);
  }
}

function drawImageCover(targetCtx, img, x, y, w, h) {
  if (!img || !img.complete || img.naturalWidth === 0) return;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const ir = iw / ih;
  const br = w / h;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;
  if (ir > br) {
    sw = ih * br;
    sx = (iw - sw) * 0.5;
  } else {
    sh = iw / br;
    sy = (ih - sh) * 0.5;
  }
  targetCtx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawBrassNozzle(nx, ny, blastActive, p) {
  if (blastActive <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = blastActive;

  // Rubber compressed-air hose curving off bottom-right edge (never crosses copy!)
  const hoseStartX = nx + 112;
  const hoseStartY = ny + 62;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.42)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(hoseStartX + 4, hoseStartY + 10);
  ctx.bezierCurveTo(
    hoseStartX + 120,
    hoseStartY + 75,
    viewW * 0.94,
    viewH * 0.84,
    viewW + 40,
    viewH * 0.92
  );
  ctx.stroke();

  const hoseGrad = ctx.createLinearGradient(hoseStartX, hoseStartY, viewW, viewH);
  hoseGrad.addColorStop(0, '#2a2d32');
  hoseGrad.addColorStop(0.5, '#191b1f');
  hoseGrad.addColorStop(1, '#111216');
  ctx.strokeStyle = hoseGrad;
  ctx.lineWidth = 14;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(180, 190, 200, 0.25)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  // Sandblast grit spray cone & bloom at impact point
  const sprayLen = 104;
  const coneGrad = ctx.createRadialGradient(nx, ny, 4, nx - 18, ny, sprayLen);
  coneGrad.addColorStop(0, 'rgba(255, 250, 236, 0.95)');
  coneGrad.addColorStop(0.24, 'rgba(244, 236, 222, 0.62)');
  coneGrad.addColorStop(0.62, 'rgba(224, 212, 194, 0.2)');
  coneGrad.addColorStop(1, 'rgba(224, 212, 194, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.arc(nx - 14, ny, sprayLen, 0, Math.PI * 2);
  ctx.fill();

  // Directional silica grit streaks shooting from nozzle tip onto the glass
  for (const g of GRIT) {
    const t = (g.phase + p * 6.5) % 1;
    const dist = 10 + t * 118;
    const spreadAng = Math.PI + 0.42 + g.spread * (0.28 + t * 0.34);
    const gx = nx + 18 + Math.cos(spreadAng) * dist;
    const gy = ny + 12 + Math.sin(spreadAng) * dist * 0.85;
    const alpha = (1 - t * 0.82) * g.bright;
    ctx.fillStyle = g.u > 0.35
      ? `rgba(255, 248, 234, ${alpha.toFixed(3)})`
      : `rgba(224, 174, 108, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(gx, gy, g.size * (0.65 + t * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }

  // Machined brass & steel spray gun body angled toward impact point
  ctx.save();
  ctx.translate(nx + 24, ny + 15);
  ctx.rotate(0.46);

  // Drop shadow on glass
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.roundRect(-2, 6, 118, 24, 6);
  ctx.fill();

  // Ceramic blast tip
  ctx.fillStyle = '#e7dfd2';
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.lineTo(12, -10);
  ctx.lineTo(12, 10);
  ctx.lineTo(-16, 6);
  ctx.closePath();
  ctx.fill();

  // Brass hex collar
  const brassGrad = ctx.createLinearGradient(0, -14, 0, 14);
  brassGrad.addColorStop(0, '#f3ce88');
  brassGrad.addColorStop(0.5, '#c48d3f');
  brassGrad.addColorStop(1, '#6c491b');
  ctx.fillStyle = brassGrad;
  ctx.beginPath();
  ctx.roundRect(10, -13, 30, 26, 3);
  ctx.fill();

  // Knurled steel barrel
  const steelGrad = ctx.createLinearGradient(0, -11, 0, 11);
  steelGrad.addColorStop(0, '#d8dde3');
  steelGrad.addColorStop(0.42, '#7b8591');
  steelGrad.addColorStop(1, '#2f353d');
  ctx.fillStyle = steelGrad;
  ctx.beginPath();
  ctx.roundRect(40, -10.5, 62, 21, 3);
  ctx.fill();

  // Valve trigger band
  ctx.fillStyle = '#b44b23';
  ctx.fillRect(58, -11.5, 8, 23);
  ctx.fillStyle = '#404750';
  ctx.beginPath();
  ctx.roundRect(96, -8.5, 22, 17, 4);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawRegistrationTape(rect, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const strips = [
    { x: rect.x - 16, y: rect.y + 18, w: 48, h: 16, rot: -0.62 },
    { x: rect.x + rect.w - 32, y: rect.y + 18, w: 48, h: 16, rot: 0.62 },
    { x: rect.x - 16, y: rect.y + rect.h - 32, w: 48, h: 16, rot: 0.62 },
    { x: rect.x + rect.w - 32, y: rect.y + rect.h - 32, w: 48, h: 16, rot: -0.62 },
  ];
  for (const s of strips) {
    ctx.save();
    ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
    ctx.rotate(s.rot);
    ctx.fillStyle = 'rgba(222, 162, 86, 0.86)';
    ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
    ctx.strokeStyle = 'rgba(84, 54, 24, 0.32)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h);
    ctx.restore();
  }
  ctx.restore();
}

function render(rawP) {
  const p = clamp01(rawP);
  const rect = getPaneRect();

  // Blast sweep moves across the stencil pane from left -> right during p = 0.06..0.76
  const blastP = smoothstep(0.06, 0.76, p);
  // Stencil peel lifts away during p = 0.72..0.96 revealing full frosted architectural glass
  const peelP = smoothstep(0.72, 0.96, p);

  // Fade out dark background pane cleanly as frost completes & stencil lifts
  const paneAOpacity = 1 - smoothstep(0.70, 0.92, p);
  paneA.style.opacity = paneAOpacity.toFixed(3);

  // Slight reveal brightness polish on incoming art
  paneBArt.style.filter = `opacity(${(0.92 + peelP * 0.08).toFixed(3)})`;

  // Update copy states cleanly (zero overlap)
  const aOp = 1 - smoothstep(0.14, 0.33, p);
  const midOp = smoothstep(0.32, 0.44, p) * (1 - smoothstep(0.56, 0.68, p));
  const bOp = smoothstep(0.68, 0.86, p);

  copyA.style.opacity = aOp.toFixed(3);
  copyA.style.transform = `translateY(${(-50 - (1 - aOp) * 12).toFixed(2)}%)`;
  copyMid.style.opacity = midOp.toFixed(3);
  copyMid.style.transform = `translateY(${(-50 + (0.5 - p) * 20).toFixed(2)}%)`;
  copyB.style.opacity = bOp.toFixed(3);
  copyB.style.transform = `translateY(${(-50 + (1 - bOp) * 12).toFixed(2)}%)`;

  abradedPct.textContent = `${Math.round(blastP * 100)}%`;
  progressFill.style.transform = `scaleX(${p.toFixed(4)})`;

  if (p < 0.35) {
    hudDot.style.background = '#8cc4d4';
    hudStudio.textContent = 'GLASS STUDIO · BAY 02';
    hudStatus.textContent = 'UNABRADED · 0 PSI';
    footMeta.style.color = 'rgba(244, 241, 234, 0.66)';
    footLabel.textContent = 'MASKED FLOAT GLASS';
    footRight.textContent = 'SCROLL TO BLAST';
  } else if (p <= 0.68) {
    hudDot.style.background = '#d9a45b';
    hudStudio.textContent = 'SILICA BLAST · PASS 01';
    hudStatus.textContent = `ACTIVE · ${CONFIG.blastPressurePsi} PSI · ${Math.round(blastP * 100)}%`;
    footMeta.style.color = 'rgba(244, 241, 234, 0.72)';
    footLabel.textContent = 'FROST BLOOM THROUGH STENCIL';
    footRight.textContent = 'ABRADING PANE';
  } else {
    hudDot.style.background = '#b44b23';
    hudStudio.textContent = 'ETCHED PANE · COMPLETE';
    hudStatus.textContent = 'SATIN FROST · 120 MESH';
    footMeta.style.color = 'rgba(27, 23, 20, 0.68)';
    footLabel.textContent = 'RESIST MASK REMOVED';
    footRight.textContent = 'FROST COMPLETE';
  }

  // Paint main canvas
  ctx.clearRect(0, 0, viewW, viewH);

  // Build masked stencil sheet on offscreen canvas when still present
  const stencilAlpha = 1 - peelP;
  if (stencilAlpha > 0.01) {
    maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    maskCtx.clearRect(0, 0, viewW, viewH);

    // Slight horizontal slide as stencil lifts off to the right near end
    const slideX = peelP * (viewW * 0.24);
    maskCtx.save();
    maskCtx.translate(slideX, 0);

    // Dark matte vinyl resist sheet framing the entire glass pane
    maskCtx.fillStyle = '#182126';
    maskCtx.beginPath();
    maskCtx.roundRect(rect.x, rect.y, rect.w, rect.h, 6);
    maskCtx.fill();

    // Subtle matte vinyl crosshatch sheen
    const vinylGrad = maskCtx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
    vinylGrad.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
    vinylGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.12)');
    vinylGrad.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
    maskCtx.fillStyle = vinylGrad;
    maskCtx.fillRect(rect.x, rect.y, rect.w, rect.h);

    // Cut crisp architectural arch windows out of the resist stencil
    maskCtx.globalCompositeOperation = 'destination-out';
    traceStencilCutouts(maskCtx, rect);
    maskCtx.fill();
    maskCtx.globalCompositeOperation = 'source-over';

    // Sharp beveled white edge along the vinyl stencil cutouts
    traceStencilCutouts(maskCtx, rect);
    maskCtx.strokeStyle = 'rgba(244, 241, 234, 0.42)';
    maskCtx.lineWidth = 1.6;
    maskCtx.stroke();

    // Technical stencil border frame & crop ticks (safely clear of corner tape strips)
    maskCtx.strokeStyle = 'rgba(217, 164, 91, 0.34)';
    maskCtx.lineWidth = 1;
    maskCtx.strokeRect(rect.x + 12, rect.y + 12, rect.w - 24, rect.h - 24);
    maskCtx.fillStyle = 'rgba(244, 241, 234, 0.56)';
    maskCtx.font = '600 9.5px "Inter Var", sans-serif';
    maskCtx.textAlign = 'left';
    maskCtx.fillText('RESIST MASK · ARCH SERIES 04', rect.x + 56, rect.y + rect.h - 20);
    maskCtx.textAlign = 'right';
    maskCtx.fillText('CUT 3 × ARCH + VENT', rect.x + rect.w - 56, rect.y + rect.h - 20);

    maskCtx.restore();

    // Composite the resist stencil mask first, then paint the interiors of the cut apertures!
    ctx.save();
    ctx.globalAlpha = stencilAlpha;
    ctx.drawImage(maskCanvas, 0, 0, viewW, viewH);
    ctx.restore();

    // Inside the crisp stencil cutouts: dark gloss float glass on right, frosted etched incoming reveal on left!
    const blastX = rect.x + blastP * (rect.w + 90);
    ctx.save();
    ctx.globalAlpha = stencilAlpha;
    traceStencilCutouts(ctx, rect);
    ctx.clip();

    // 1. Base dark unabraded float glass inside all cutouts
    const darkGlass = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
    darkGlass.addColorStop(0, '#0f2026');
    darkGlass.addColorStop(0.45, '#19343d');
    darkGlass.addColorStop(1, '#091216');
    ctx.fillStyle = darkGlass;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    // Diagonal plate-glass specular reflection ribbons
    ctx.fillStyle = 'rgba(180, 224, 236, 0.16)';
    ctx.beginPath();
    ctx.moveTo(rect.x + rect.w * 0.22, rect.y);
    ctx.lineTo(rect.x + rect.w * 0.36, rect.y);
    ctx.lineTo(rect.x + rect.w * 0.08, rect.y + rect.h);
    ctx.lineTo(rect.x - rect.w * 0.06, rect.y + rect.h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(180, 224, 236, 0.09)';
    ctx.beginPath();
    ctx.moveTo(rect.x + rect.w * 0.64, rect.y);
    ctx.lineTo(rect.x + rect.w * 0.74, rect.y);
    ctx.lineTo(rect.x + rect.w * 0.44, rect.y + rect.h);
    ctx.lineTo(rect.x + rect.w * 0.34, rect.y + rect.h);
    ctx.closePath();
    ctx.fill();

    // 2. Frosted etched reveal of the incoming warm terracotta arcs on the blasted left side
    if (blastP > 0.02) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(rect.x, rect.y, Math.max(0, blastX - rect.x), rect.h);
      ctx.clip();

      // Warm frosted glass backing & incoming artwork revealed through the etched arches
      ctx.fillStyle = '#efe9de';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      drawImageCover(ctx, incomingImg, rect.x, rect.y, rect.w, rect.h);

      // Luminous milky translucent frost diffusion haze over the abraded glass
      ctx.fillStyle = 'rgba(255, 250, 240, 0.22)';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

      if (grainPattern) {
        ctx.fillStyle = grainPattern;
        ctx.globalAlpha = stencilAlpha * 0.85;
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      }
      ctx.restore();

      // Glowing silica frost bloom feather right along the active abrasion edge
      const bloomGrad = ctx.createLinearGradient(blastX - 110, 0, blastX + 26, 0);
      bloomGrad.addColorStop(0, 'rgba(255, 250, 242, 0.0)');
      bloomGrad.addColorStop(0.55, 'rgba(255, 250, 242, 0.44)');
      bloomGrad.addColorStop(0.84, 'rgba(255, 248, 236, 0.92)');
      bloomGrad.addColorStop(1, 'rgba(255, 248, 236, 0.0)');
      ctx.fillStyle = bloomGrad;
      ctx.fillRect(blastX - 110, rect.y, 136, rect.h);
    }

    ctx.restore();

    // Crisp beveled rim stroke framing every stencil cutout above both glass & frost
    ctx.save();
    ctx.globalAlpha = stencilAlpha;
    traceStencilCutouts(ctx, rect);
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.56)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    drawRegistrationTape(rect, stencilAlpha);
  } else if (grainPattern) {
    // Subtle finished satin frosted grain across the revealed pane
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = grainPattern;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
  }

  // Anodized architectural perimeter frame lines on the revealed glass
  ctx.save();
  ctx.strokeStyle = p > 0.78 ? 'rgba(27, 23, 20, 0.18)' : 'rgba(244, 241, 234, 0.22)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 6);
  ctx.stroke();
  ctx.restore();

  // Sandblast gun nozzle sweeps cleanly down/up in a raster wave across the open stencil zone
  const gunX = rect.x + 28 + blastP * (rect.w - 48);
  const gunY = rect.y + rect.h * (0.48 + Math.sin(blastP * Math.PI * 3.0) * 0.14);
  const nozzleVis = smoothstep(0.05, 0.14, p) * (1 - smoothstep(0.68, 0.79, p));
  drawBrassNozzle(gunX, gunY, nozzleVis, p);
}

function resize() {
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, CONFIG.dprCap);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  maskCanvas.width = canvas.width;
  maskCanvas.height = canvas.height;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildFrostGrain();
  render(state.progress);
}

resize();
window.addEventListener('resize', resize);
if (incomingImg && !incomingImg.complete) {
  incomingImg.addEventListener('load', () => render(state.progress), { once: true });
}

if (reducedMotion) {
  ScrollTrigger.create({
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      state.progress = self.progress < 0.5 ? 0 : 1;
      render(state.progress);
    },
  });
} else {
  gsap.to(state, {
    progress: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scrub,
    },
    onUpdate: () => render(state.progress),
  });
}
