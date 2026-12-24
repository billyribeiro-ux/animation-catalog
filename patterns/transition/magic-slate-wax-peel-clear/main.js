import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.65,
  curlWidthBase: 92,
  peelTiltPx: 220,
  dprCap: 1.5,
};

const winEl = document.getElementById('slate-window');
const canvas = document.getElementById('slate-canvas');
const ctx = canvas.getContext('2d');
const waxDomLayer = document.getElementById('wax-dom-layer');
const copyOld = document.getElementById('copy-old');
const copyNew = document.getElementById('copy-new');
const stylusEl = document.getElementById('stylus');
const slateBadge = document.getElementById('slate-badge');
const footLeft = document.getElementById('foot-left');
const footRight = document.getElementById('foot-right');
const progressFill = document.getElementById('progress-fill');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { progress: 0 };

let winW = 1090;
let winH = 566;
let dpr = 1;

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// Compute the diagonal peel line across the slate window.
// Left/top of this line = still-adhered wax sheet (outgoing sketch).
// Right/bottom of this line = peeled-clear black coated board (incoming page).
function getPeelGeometry(p) {
  // Position peel straight through the center of the graphite drawing at p = 0.5,
  // while leaving the left outgoing editorial copy cleanly untouched on the wax sheet!
  const sweep = smoothstep(0.04, 0.96, p);
  const tilt = 160 * Math.sin(clamp01(p) * Math.PI * 0.88 + 0.1);
  const startTop = winW + 380;
  const endTop = -80;
  const xTop = startTop + (endTop - startTop) * sweep;
  const xBot = xTop - tilt;
  return { xTop, xBot, tilt, sweep };
}

// Hand-drawn graphite carbon architectural/celestial sketch on the wax sheet
function drawGraphiteSketch(alpha, targetCtx = ctx, mirror = false) {
  if (alpha <= 0.01) return;
  targetCtx.save();
  targetCtx.globalAlpha = alpha;

  // Center graphite sketch nicely so the peel slices right through it at p = 0.5
  const cx = winW * 0.64;
  const cy = winH * 0.49;
  const rad = Math.min(winW, winH) * 0.305;

  if (mirror) {
    targetCtx.translate(cx, cy);
    targetCtx.scale(-0.6, 1);
    targetCtx.translate(-cx, -cy);
  }

  targetCtx.strokeStyle = 'rgba(30, 27, 24, 0.82)';
  targetCtx.fillStyle = 'rgba(30, 27, 24, 0.82)';
  targetCtx.lineCap = 'round';
  targetCtx.lineJoin = 'round';

  // Delicate double-hand drafting frame around the sketch area
  targetCtx.lineWidth = 1.4;
  targetCtx.strokeRect(winW * 0.41, winH * 0.11, winW * 0.51, winH * 0.78);
  targetCtx.lineWidth = 0.8;
  targetCtx.strokeRect(winW * 0.418, winH * 0.125, winW * 0.494, winH * 0.75);

  // Orbiting astrolabe / compass rings (slightly organic hand-drawn feel)
  targetCtx.lineWidth = 2.0;
  targetCtx.beginPath();
  targetCtx.arc(cx, cy, rad, 0, Math.PI * 2);
  targetCtx.stroke();

  targetCtx.lineWidth = 1.1;
  targetCtx.setLineDash([6, 5]);
  targetCtx.beginPath();
  targetCtx.arc(cx, cy, rad * 0.78, 0, Math.PI * 2);
  targetCtx.stroke();
  targetCtx.setLineDash([]);

  // Tilted planetary ring ellipse
  targetCtx.save();
  targetCtx.translate(cx, cy);
  targetCtx.rotate(-0.32);
  targetCtx.lineWidth = 1.9;
  targetCtx.beginPath();
  targetCtx.ellipse(0, 0, rad * 1.18, rad * 0.28, 0, 0, Math.PI * 2);
  targetCtx.stroke();
  targetCtx.restore();

  // Layered mountain contour arcs inside the lower half of the circle
  targetCtx.save();
  targetCtx.beginPath();
  targetCtx.arc(cx, cy, rad * 0.94, 0, Math.PI * 2);
  targetCtx.clip();

  targetCtx.lineWidth = 2.2;
  targetCtx.beginPath();
  targetCtx.moveTo(cx - rad, cy + rad * 0.34);
  targetCtx.quadraticCurveTo(cx - rad * 0.45, cy - rad * 0.14, cx - rad * 0.08, cy + rad * 0.16);
  targetCtx.quadraticCurveTo(cx + rad * 0.36, cy - rad * 0.26, cx + rad, cy + rad * 0.28);
  targetCtx.stroke();

  targetCtx.lineWidth = 1.4;
  targetCtx.beginPath();
  targetCtx.moveTo(cx - rad, cy + rad * 0.56);
  targetCtx.quadraticCurveTo(cx - rad * 0.22, cy + rad * 0.18, cx + rad * 0.2, cy + rad * 0.44);
  targetCtx.quadraticCurveTo(cx + rad * 0.62, cy + rad * 0.22, cx + rad, cy + rad * 0.52);
  targetCtx.stroke();

  // Hand-hatched diagonal shading lines inside lower slope
  targetCtx.lineWidth = 0.95;
  targetCtx.strokeStyle = 'rgba(30, 27, 24, 0.38)';
  for (let i = -rad; i < rad; i += 9) {
    targetCtx.beginPath();
    targetCtx.moveTo(cx + i, cy + rad * 0.38);
    targetCtx.lineTo(cx + i - 18, cy + rad * 0.96);
    targetCtx.stroke();
  }
  targetCtx.restore();

  // Crisp 8-point compass star above the peak
  targetCtx.strokeStyle = 'rgba(30, 27, 24, 0.82)';
  targetCtx.lineWidth = 1.6;
  const starY = cy - rad * 0.42;
  targetCtx.beginPath();
  targetCtx.moveTo(cx, starY - 28);
  targetCtx.lineTo(cx, starY + 28);
  targetCtx.moveTo(cx - 28, starY);
  targetCtx.lineTo(cx + 28, starY);
  targetCtx.moveTo(cx - 14, starY - 14);
  targetCtx.lineTo(cx + 14, starY + 14);
  targetCtx.moveTo(cx + 14, starY - 14);
  targetCtx.lineTo(cx - 14, starY + 14);
  targetCtx.stroke();

  // Drafting callout notes in neat technical lettering
  targetCtx.fillStyle = 'rgba(30, 27, 24, 0.68)';
  targetCtx.font = '700 10px "Inter Var", sans-serif';
  targetCtx.textAlign = 'left';
  targetCtx.fillText('FIG. 01 · NIGHT DOME STUDY', winW * 0.505, winH * 0.175);
  targetCtx.textAlign = 'right';
  targetCtx.fillText('42°N · WAX PRESS', winW * 0.915, winH * 0.835);

  targetCtx.restore();
}

function drawSubtleWaxSheetTexture(p) {
  // Subtle left-side vertical wax paper binding seam on the slate window
  const x = 14;
  ctx.save();
  ctx.fillStyle = 'rgba(130, 118, 102, 0.22)';
  ctx.fillRect(0, 0, x, winH);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, winH);
  ctx.stroke();

  // Slight cloudy glare sheen along top-left corner of adhered film
  if (p < 0.88) {
    const sheen = ctx.createLinearGradient(0, 0, winW * 0.4, winH * 0.6);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
    sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, winW, winH);
  }
  ctx.restore();
}

function drawCelluloidCurl(geo, p) {
  const curlAmount = Math.sin(clamp01((p - 0.03) / 0.92) * Math.PI);
  if (curlAmount <= 0.02) return;

  const { xTop, xBot } = geo;
  const cw = CONFIG.curlWidthBase * (0.45 + 0.72 * curlAmount);

  // Direction perpendicular to fold line (pointing left-up onto lifted flap)
  const dx = xBot - xTop;
  const dy = winH;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len; // normal pointing roughly LEFT
  const ny = dx / len; // normal pointing slightly UP

  ctx.save();

  // 1. Deep soft cast shadow falling onto the black coated board just RIGHT of the peel
  const sxOff = -nx * cw * 0.55;
  const syOff = -ny * cw * 0.45;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.moveTo(xTop, 0);
  ctx.lineTo(xTop + sxOff + 18, 0);
  ctx.lineTo(xBot + sxOff + 18, winH);
  ctx.lineTo(xBot, winH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2. Curved glossy translucent celluloid sheet folding back along the ridge
  const flapXTop = xTop + nx * cw;
  const flapYTop = Math.max(-20, ny * cw);
  const flapXBot = xBot + nx * cw;
  const flapYBot = Math.min(winH + 20, winH + ny * cw);

  const grad = ctx.createLinearGradient(xTop, winH * 0.5, xTop + nx * cw * 1.15, winH * 0.5);
  grad.addColorStop(0.0, 'rgba(196, 190, 178, 0.92)');
  grad.addColorStop(0.24, 'rgba(248, 246, 240, 0.94)');
  grad.addColorStop(0.46, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.68, 'rgba(218, 214, 206, 0.84)');
  grad.addColorStop(0.88, 'rgba(168, 166, 160, 0.62)');
  grad.addColorStop(1.0, 'rgba(220, 224, 228, 0.25)');

  ctx.beginPath();
  ctx.moveTo(xTop, 0);
  ctx.lineTo(xBot, winH);
  ctx.lineTo(flapXBot, flapYBot);
  ctx.quadraticCurveTo(
    (flapXTop + flapXBot) * 0.5 + nx * 18,
    winH * 0.5 + ny * 18,
    flapXTop,
    flapYTop
  );
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Ghosted reversed vanish drawing inside the lifted translucent celluloid roll!
  ctx.save();
  ctx.clip();
  // Faint reverse-vanished graphite echo on the lifted acetate flap
  drawGraphiteSketch(0.32 * curlAmount, ctx, true);

  // Diagonal glossy acetate specular streak running down the roll
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.lineWidth = 4 + curlAmount * 3;
  ctx.beginPath();
  ctx.moveTo(xTop + nx * cw * 0.36, -10);
  ctx.lineTo(xBot + nx * cw * 0.36, winH + 10);
  ctx.stroke();

  // Crisp edge glint on the separation crease
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(xTop, 0);
  ctx.lineTo(xBot, winH);
  ctx.stroke();
  ctx.restore();

  // Delicate curled outer edge stroke of the lifted acetate sheet
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(flapXTop, flapYTop);
  ctx.lineTo(flapXBot, flapYBot);
  ctx.stroke();

  // Small crisp label tag near top of peel seam explaining the reverse vanish
  if (p > 0.25 && p < 0.72) {
    const lx = (xTop + xBot) * 0.5;
    const ly = winH * 0.14;
    const text = 'WAX BOND RELEASED';
    ctx.font = '700 9.5px "Inter Var", sans-serif';
    const tw = ctx.measureText(text).width;
    const bw = tw + 20;
    const bh = 22;
    const bx = Math.min(winW - bw - 14, Math.max(14, lx - bw / 2));
    ctx.fillStyle = 'rgba(18, 16, 16, 0.88)';
    ctx.beginPath();
    ctx.roundRect(bx, ly, bw, bh, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 232, 194, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fff2d8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + bw / 2, ly + bh / 2 + 0.5);
  }

  ctx.restore();
}

function render(rawP) {
  const p = clamp01(rawP);
  const geo = getPeelGeometry(p);

  // Sync CSS polygon clip on the outgoing ivory wax sheet DOM layer to EXACT peel line
  const topPct = (geo.xTop / winW) * 100;
  const botPct = (geo.xBot / winW) * 100;
  waxDomLayer.style.clipPath = `polygon(0% 0%, ${topPct.toFixed(3)}% 0%, ${botPct.toFixed(3)}% 100%, 0% 100%)`;

  // Subtle stylus lift inside its resting slot
  const lift = Math.sin(p * Math.PI) * 10;
  stylusEl.style.transform = `translateY(${(-lift).toFixed(1)}px) rotate(${(lift * 0.18).toFixed(2)}deg)`;

  // Keep outgoing copy intact on the still-adhered wax sheet (clipped naturally by the peel polygon!),
  // and fade in incoming copy cleanly once the black board clears past the left copy column.
  copyOld.style.opacity = '1';
  copyNew.style.opacity = smoothstep(0.66, 0.86, p).toFixed(3);

  progressFill.style.transform = `scaleX(${p.toFixed(4)})`;
  const pct = Math.round(p * 100);
  if (p < 0.18) {
    slateBadge.textContent = `SHEET ADHERED · ${pct}%`;
    footLeft.textContent = 'WAX SHEET DOWN';
    footRight.textContent = 'SCROLL TO PEEL';
  } else if (p < 0.86) {
    slateBadge.textContent = `PEELING WAX · ${pct}%`;
    footLeft.textContent = 'REVERSE VANISH IN PROGRESS';
    footRight.textContent = 'CURLING CELLULOID';
  } else {
    slateBadge.textContent = 'BOARD CLEARED · 100%';
    footLeft.textContent = 'FRESH BLACK COATED BED';
    footRight.textContent = 'SLATE CLEAR';
  }

  // Paint canvas layers
  ctx.clearRect(0, 0, winW, winH);

  // Draw the graphite sketch clipped cleanly to the STILL-ADHERED side of the peel!
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(geo.xTop, 0);
  ctx.lineTo(geo.xBot, winH);
  ctx.lineTo(0, winH);
  ctx.closePath();
  ctx.clip();

  drawGraphiteSketch(1, ctx, false);
  drawSubtleWaxSheetTexture(p);
  ctx.restore();

  // Subtle residual wax-film tab along left binding strip when fully cleared
  if (p > 0.88) {
    const tabW = 14;
    const tGrad = ctx.createLinearGradient(0, 0, tabW, 0);
    tGrad.addColorStop(0, 'rgba(232, 226, 214, 0.72)');
    tGrad.addColorStop(1, 'rgba(255, 255, 255, 0.18)');
    ctx.fillStyle = tGrad;
    ctx.fillRect(0, 0, tabW, winH);
  }

  // Glossy translucent celluloid curl, cast shadow & reverse ghost drawing
  drawCelluloidCurl(geo, p);
}

function resize() {
  const rect = winEl.getBoundingClientRect();
  winW = Math.max(300, Math.round(rect.width));
  winH = Math.max(200, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, CONFIG.dprCap);
  canvas.width = Math.round(winW * dpr);
  canvas.height = Math.round(winH * dpr);
  canvas.style.width = `${winW}px`;
  canvas.style.height = `${winH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(state.progress);
}

resize();
window.addEventListener('resize', resize);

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
