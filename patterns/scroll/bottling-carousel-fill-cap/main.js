/**
 * Bottling Carousel — Fill & Cap.
 *
 * Scroll drives three green-glass bottles through a stainless rotary monoblock:
 * 0.0 -> empty bottles on the infeed conveyor with the filler waiting,
 * 0.5 -> all three bottles lifted onto filler nozzles and half-full of orange juice,
 * 1.0 -> bottles capped with screw caps and tamper-evident bands on the outfeed rail.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the carousel motion lags behind scroll
const BOTTLE_COUNT = 3; // bottles in the active batch
const LIFT_PX = 68; // vertical stroke of the pneumatic bottle pedestals (at 1280x720)
const STAR_POCKETS = 6; // scalloped pockets on the infeed and outfeed star wheels
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const stageEl = document.querySelector('[data-stage]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { progress: 0 };

let width = 0;
let height = 0;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  render(state.progress);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function drawStainlessRect(x, y, w, h, vertical = false) {
  const g = vertical
    ? ctx.createLinearGradient(x, y, x, y + h)
    : ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, '#a6b1bd');
  g.addColorStop(0.28, '#e3e8ee');
  g.addColorStop(0.55, '#c6cfd9');
  g.addColorStop(0.82, '#eef2f6');
  g.addColorStop(1, '#8e9aa8');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#53606e';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
}

function drawStarWheel(cx, cy, r, rotation) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);

  // Outer stainless wheel body with scalloped pockets
  ctx.beginPath();
  const steps = STAR_POCKETS * 16;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const pocket = Math.pow(Math.max(0, Math.cos(a * STAR_POCKETS)), 2);
    const rad = r - pocket * (r * 0.24);
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#dce2e9';
  ctx.fill();
  ctx.strokeStyle = '#4d5a68';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Inner hub & spokes
  ctx.strokeStyle = '#7b8896';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < STAR_POCKETS; i++) {
    const a = (i / STAR_POCKETS) * Math.PI * 2 + Math.PI / STAR_POCKETS;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
  ctx.fillStyle = '#8b97a5';
  ctx.fill();
  ctx.strokeStyle = '#3f4b57';
  ctx.stroke();

  ctx.restore();
}

function drawBottle(cx, baseY, s, fillRatio, capProgress, capSpinAngle, hasTamperBand) {
  const bw = 44 * s;
  const bh = 128 * s;
  const neckW = 16 * s;
  const bodyTop = baseY - bh * 0.62;
  const neckTop = baseY - bh;

  const traceBottlePath = () => {
    ctx.beginPath();
    ctx.moveTo(cx - bw / 2, baseY - 6 * s);
    ctx.quadraticCurveTo(cx - bw / 2, baseY, cx - bw / 2 + 6 * s, baseY);
    ctx.lineTo(cx + bw / 2 - 6 * s, baseY);
    ctx.quadraticCurveTo(cx + bw / 2, baseY, cx + bw / 2, baseY - 6 * s);
    ctx.lineTo(cx + bw / 2, bodyTop);
    ctx.bezierCurveTo(cx + bw / 2, bodyTop - 22 * s, cx + neckW / 2, neckTop + 26 * s, cx + neckW / 2, neckTop + 14 * s);
    ctx.lineTo(cx + neckW / 2, neckTop);
    ctx.lineTo(cx - neckW / 2, neckTop);
    ctx.lineTo(cx - neckW / 2, neckTop + 14 * s);
    ctx.bezierCurveTo(cx - neckW / 2, neckTop + 26 * s, cx - bw / 2, bodyTop - 22 * s, cx - bw / 2, bodyTop);
    ctx.closePath();
  };

  ctx.save();

  // Subtle drop shadow on rail/pedestal
  ctx.fillStyle = 'rgba(22, 30, 38, 0.14)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2 * s, bw * 0.48, 4 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Green glass interior fill
  traceBottlePath();
  const glassGrad = ctx.createLinearGradient(cx - bw / 2, baseY, cx + bw / 2, baseY);
  glassGrad.addColorStop(0, 'rgba(34, 108, 68, 0.42)');
  glassGrad.addColorStop(0.28, 'rgba(78, 166, 114, 0.22)');
  glassGrad.addColorStop(0.65, 'rgba(46, 134, 84, 0.26)');
  glassGrad.addColorStop(1, 'rgba(26, 86, 54, 0.48)');
  ctx.fillStyle = glassGrad;
  ctx.fill();

  // Clipped orange juice inside bottle
  if (fillRatio > 0.005) {
    ctx.save();
    traceBottlePath();
    ctx.clip();

    const maxJuiceH = bh * 0.78;
    const juiceH = maxJuiceH * clamp(fillRatio, 0, 1);
    const juiceTopY = baseY - juiceH - 4 * s;

    const jGrad = ctx.createLinearGradient(cx - bw / 2, juiceTopY, cx + bw / 2, juiceTopY);
    jGrad.addColorStop(0, '#d96308');
    jGrad.addColorStop(0.32, '#ff9824');
    jGrad.addColorStop(0.68, '#f57f17');
    jGrad.addColorStop(1, '#c45206');
    ctx.fillStyle = jGrad;
    ctx.fillRect(cx - bw / 2 - 2, juiceTopY, bw + 4, juiceH + 8 * s);

    // Bright frothy meniscus at juice surface
    ctx.fillStyle = '#ffd58a';
    ctx.beginPath();
    ctx.ellipse(cx, juiceTopY, bw * 0.48, 3.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Green glass tint glaze over juice so it reads as juice inside green glass
    ctx.fillStyle = 'rgba(46, 134, 84, 0.14)';
    ctx.fillRect(cx - bw / 2, juiceTopY, bw, juiceH + 6 * s);
    ctx.restore();
  }

  // Green glass contour & specular highlight
  traceBottlePath();
  ctx.strokeStyle = '#1e5c3a';
  ctx.lineWidth = 2.1 * s;
  ctx.stroke();

  // Glass lip ring
  ctx.fillStyle = '#2d7a4f';
  ctx.fillRect(cx - neckW / 2 - 2 * s, neckTop - 2 * s, neckW + 4 * s, 4 * s);

  // Specular vertical highlight streak on glass
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 2.4 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - bw * 0.3, baseY - 12 * s);
  ctx.lineTo(cx - bw * 0.3, bodyTop + 6 * s);
  ctx.stroke();

  // Screw cap & tamper-evident band
  if (capProgress > 0.01) {
    const capH = 14 * s;
    const capW = neckW + 6 * s;
    const capY = neckTop - capH + 3 * s - (1 - capProgress) * 26 * s;

    // Tamper-evident band (vibrant orange safety collar right below cap)
    if (hasTamperBand) {
      const bandY = neckTop + 3.5 * s;
      ctx.fillStyle = '#f07814';
      ctx.fillRect(cx - capW / 2 + 0.5 * s, bandY, capW - 1 * s, 4.8 * s);
      ctx.strokeStyle = '#9c4306';
      ctx.lineWidth = 1 * s;
      ctx.strokeRect(cx - capW / 2 + 0.5 * s, bandY, capW - 1 * s, 4.8 * s);
      // Perforation bridge ticks
      ctx.fillStyle = '#ffffff';
      for (let t = -2; t <= 2; t++) {
        ctx.fillRect(cx + t * 3.8 * s - 0.6 * s, bandY - 0.5 * s, 1.2 * s, 1.8 * s);
      }
    }

    // Ribbed dark charcoal screw cap
    ctx.fillStyle = '#242c35';
    ctx.beginPath();
    ctx.roundRect(cx - capW / 2, capY, capW, capH, 2.5 * s);
    ctx.fill();
    ctx.strokeStyle = '#12161b';
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();

    // Rotating knurling ribs on cap to show spin
    ctx.strokeStyle = 'rgba(215, 224, 234, 0.55)';
    ctx.lineWidth = 1.2 * s;
    const phaseOffset = ((capSpinAngle % 1) + 1) % 1;
    for (let k = 0; k < 5; k++) {
      const rx = cx - capW * 0.38 + ((k + phaseOffset) / 5) * (capW * 0.76);
      if (rx >= cx - capW * 0.44 && rx <= cx + capW * 0.44) {
        ctx.beginPath();
        ctx.moveTo(rx, capY + 2 * s);
        ctx.lineTo(rx, capY + capH - 2 * s);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

function render(rawProgress) {
  const p = clamp(Number.isFinite(rawProgress) ? rawProgress : 0, 0, 1);
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Crisp white page background with subtle architectural floor grid line
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const s = Math.min(width / 1280, height / 720);
  const deckY = height * 0.775; // conveyor deck height
  const carouselTopY = height * 0.195; // top of filler turret (~75% of frame height down to base)
  const carouselBaseY = height * 0.935;
  const fillerCx = width * 0.49;
  const fillerW = 460 * s;

  // Nozzle X coordinates (3 front stations on the rotary carousel)
  const nozzleXs = [
    fillerCx - 138 * s,
    fillerCx,
    fillerCx + 138 * s,
  ];
  const infeedXs = [width * 0.085, width * 0.148, width * 0.212];
  const outfeedXs = [width * 0.785, width * 0.855, width * 0.925];
  const infeedStarX = width * 0.268;
  const outfeedStarX = width * 0.718;
  const capperX = width * 0.795;

  // Subtle floor baseline
  ctx.strokeStyle = '#e5ebf1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(36 * s, carouselBaseY);
  ctx.lineTo(width - 36 * s, carouselBaseY);
  ctx.stroke();

  // --- Rotary Filler Carousel Structure (approx. 3/4 of viewport height) ---
  // Base plinth
  drawStainlessRect(fillerCx - fillerW * 0.54, deckY + 42 * s, fillerW * 1.08, carouselBaseY - (deckY + 42 * s), true);

  // Central rotary column
  drawStainlessRect(fillerCx - 28 * s, carouselTopY + 96 * s, 56 * s, deckY - (carouselTopY + 96 * s) + 42 * s, false);

  // Upper rotary juice bowl / header tank
  const bowlY = carouselTopY + 14 * s;
  const bowlH = 88 * s;
  drawStainlessRect(fillerCx - fillerW * 0.48, bowlY, fillerW * 0.96, bowlH, true);

  // Top stainless crown cap & pressure dome
  drawStainlessRect(fillerCx - 66 * s, carouselTopY - 8 * s, 132 * s, 22 * s, false);

  // Sight-glass window on the stainless header tank showing orange juice level
  const glassW = 240 * s;
  const glassH = 44 * s;
  const glassX = fillerCx - glassW / 2;
  const glassY = bowlY + 22 * s;
  ctx.fillStyle = '#eef3f7';
  ctx.fillRect(glassX, glassY, glassW, glassH);
  const tankLevel = 0.82 - smoothstep(0.32, 0.7, p) * 0.24;
  const tankJuiceH = glassH * tankLevel;
  const tankGrad = ctx.createLinearGradient(glassX, glassY, glassX, glassY + glassH);
  tankGrad.addColorStop(0, '#ff9f2e');
  tankGrad.addColorStop(1, '#e06b0a');
  ctx.fillStyle = tankGrad;
  ctx.fillRect(glassX + 2, glassY + glassH - tankJuiceH, glassW - 4, tankJuiceH - 2);
  ctx.strokeStyle = '#4e5b68';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(glassX, glassY, glassW, glassH);

  // Tank sight-glass label
  ctx.fillStyle = '#46525f';
  ctx.font = `600 ${Math.max(9, Math.round(10 * s))}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('CITRUS HEADER TANK', fillerCx, bowlY + 15 * s);

  // --- Infeed & Outfeed Conveyor Rails ---
  drawStainlessRect(36 * s, deckY, width * 0.25, 16 * s, true);
  drawStainlessRect(width * 0.70, deckY, width * 0.27, 16 * s, true);
  // Conveyor legs
  drawStainlessRect(64 * s, deckY + 16 * s, 14 * s, carouselBaseY - (deckY + 16 * s), false);
  drawStainlessRect(width * 0.23, deckY + 16 * s, 14 * s, carouselBaseY - (deckY + 16 * s), false);
  drawStainlessRect(width * 0.74, deckY + 16 * s, 14 * s, carouselBaseY - (deckY + 16 * s), false);
  drawStainlessRect(width - 78 * s, deckY + 16 * s, 14 * s, carouselBaseY - (deckY + 16 * s), false);

  // --- Star Wheels (rotate continuously with scroll) ---
  const wheelRot = p * Math.PI * 3.2;
  drawStarWheel(infeedStarX, deckY + 8 * s, 34 * s, wheelRot);
  drawStarWheel(outfeedStarX, deckY + 8 * s, 34 * s, -wheelRot);

  // --- Capper Overhead Turret, Support Column & Chute (right side) ---
  const capperTopY = carouselTopY + 58 * s;
  // Grounded stainless support column behind capper turret
  drawStainlessRect(capperX + 26 * s, capperTopY + 20 * s, 16 * s, deckY - (capperTopY + 20 * s), false);
  drawStainlessRect(capperX - 24 * s, capperTopY, 66 * s, 94 * s, false);
  // Angled cap feed chute with queued screw caps
  ctx.save();
  ctx.strokeStyle = '#606d7b';
  ctx.lineWidth = 11 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(capperX + 86 * s, capperTopY + 16 * s);
  ctx.lineTo(capperX + 18 * s, capperTopY + 72 * s);
  ctx.stroke();
  ctx.strokeStyle = '#dde4ec';
  ctx.lineWidth = 7 * s;
  ctx.stroke();
  // Queued caps inside chute
  for (let c = 0; c < 4; c++) {
    const t = c / 4;
    const qx = capperX + (26 + t * 54) * s;
    const qy = capperTopY + (66 - t * 44) * s;
    ctx.fillStyle = '#242c35';
    ctx.beginPath();
    ctx.arc(qx, qy, 4.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Capper chuck spindle (plunges while bottles pass under at p = 0.74..0.94)
  const capStroke = Math.sin(clamp((p - 0.72) / 0.24, 0, 1) * Math.PI * 3);
  const chuckDrop = Math.max(0, capStroke) * 28 * s;
  const chuckY = capperTopY + 94 * s + chuckDrop;
  drawStainlessRect(capperX - 7 * s, capperTopY + 94 * s, 14 * s, 56 * s + chuckDrop, false);
  drawStainlessRect(capperX - 18 * s, chuckY + 48 * s, 36 * s, 18 * s, true);

  // --- Phase timing for the 3 active bottles ---
  // p = 0.00 -> 0.28: move from infeedXs to nozzleXs
  // p = 0.26 -> 0.36: pedestals lift onto nozzles
  // p = 0.35 -> 0.65: nozzles pour juice (at p = 0.50 all 3 are half full!)
  // p = 0.64 -> 0.72: pedestals lower back to deck
  // p = 0.70 -> 1.00: bottles exit via outfeed star wheel, pass capper, arrive at outfeedXs
  const enterT = smoothstep(0.02, 0.28, p);
  const liftUp = smoothstep(0.25, 0.36, p);
  const liftDown = 1 - smoothstep(0.64, 0.73, p);
  const liftT = liftUp * liftDown;
  const exitT = smoothstep(0.71, 0.99, p);

  const nozzleTipY = bowlY + bowlH + 114 * s;
  const liftOffset = liftT * LIFT_PX * s;

  // Draw the 3 stainless filler nozzles and lifting pedestals
  nozzleXs.forEach((nx, i) => {
    const fillStart = 0.34 + i * 0.015;
    const fillEnd = 0.64 + i * 0.015;
    const fillRatio = smoothstep(fillStart, fillEnd, p);
    const pouring = p > fillStart && p < fillEnd;

    // Upper nozzle manifold & valve spring
    drawStainlessRect(nx - 14 * s, bowlY + bowlH, 28 * s, 40 * s, false);
    drawStainlessRect(nx - 6 * s, bowlY + bowlH + 40 * s, 12 * s, 74 * s, false);

    // Valve bell collar
    ctx.fillStyle = pouring ? '#f58216' : '#8b97a5';
    ctx.fillRect(nx - 12 * s, nozzleTipY - 12 * s, 24 * s, 8 * s);

    // Pedestal cylinder & plate under each nozzle
    const pedY = deckY - liftOffset;
    drawStainlessRect(nx - 8 * s, pedY + 8 * s, 16 * s, (deckY + 42 * s) - (pedY + 8 * s), false);
    drawStainlessRect(nx - 28 * s, pedY, 56 * s, 10 * s, true);

    // Orange juice pouring stream inside the bottle neck when filling
    if (pouring) {
      const bottleBaseY = deckY - liftOffset;
      const juiceSurfaceY = bottleBaseY - (128 * s * 0.78 * fillRatio) - 4 * s;
      ctx.fillStyle = '#ff921e';
      ctx.fillRect(nx - 3.2 * s, nozzleTipY - 4 * s, 6.4 * s, Math.max(4, juiceSurfaceY - nozzleTipY + 6 * s));
    }
  });

  // Draw the 3 bottles moving along the line
  let fullCount = 0;
  for (let i = 0; i < BOTTLE_COUNT; i++) {
    let bx;
    if (p < 0.71) {
      bx = infeedXs[i] + (nozzleXs[i] - infeedXs[i]) * enterT;
    } else {
      bx = nozzleXs[i] + (outfeedXs[i] - nozzleXs[i]) * exitT;
    }

    const by = deckY - liftOffset;
    const fillStart = 0.34 + i * 0.015;
    const fillEnd = 0.64 + i * 0.015;
    const fillRatio = smoothstep(fillStart, fillEnd, p);
    if (fillRatio >= 0.98) fullCount++;

    // Cap spins down as each bottle passes or settles past the capper
    const capStart = 0.76 + (BOTTLE_COUNT - 1 - i) * 0.045;
    const capProgress = smoothstep(capStart, capStart + 0.11, p);
    const capSpin = capProgress * 3.5;
    const hasTamperBand = capProgress > 0.72;

    drawBottle(bx, by, s, fillRatio, capProgress, capSpin, hasTamperBand);
  }

  // Station labels along the bottom plinth (cleanly spaced, zero overlap)
  ctx.fillStyle = '#53606e';
  ctx.font = `600 ${Math.max(9, Math.round(10.5 * s))}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  const labelY = carouselBaseY + 20 * s;
  ctx.fillText('INFEED CONVEYOR', width * 0.145, labelY);
  ctx.fillText('STAR WHEEL', infeedStarX, labelY);
  ctx.fillText('ROTARY PISTON FILLER', fillerCx, labelY);
  ctx.fillText('SCREW CAPPER & OUTFEED', width * 0.845, labelY);

  // Tamper band callout on the capped outfeed bottle at the end stop
  if (p > 0.88) {
    const alpha = smoothstep(0.88, 0.96, p);
    const targetX = outfeedXs[2];
    const targetNeckY = deckY - 128 * s + 5 * s;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#d96b12';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(targetX + 14 * s, targetNeckY);
    ctx.lineTo(targetX + 26 * s, targetNeckY - 34 * s);
    ctx.lineTo(targetX - 58 * s, targetNeckY - 34 * s);
    ctx.stroke();

    ctx.fillStyle = '#d96b12';
    ctx.font = `600 ${Math.max(9, Math.round(10 * s))}px "Inter Var", sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText('TAMPER BAND', targetX + 24 * s, targetNeckY - 40 * s);
    ctx.restore();
  }

  // Update HUD counter & stage label
  countEl.textContent = String(fullCount).padStart(2, '0');
  if (p < 0.25) {
    stageEl.textContent = 'Infeed · Waiting';
    stageEl.classList.remove('filling');
  } else if (p < 0.72) {
    const avgFill = Math.round(smoothstep(0.34, 0.66, p) * 100);
    stageEl.textContent = `On Nozzles · ${avgFill}%`;
    stageEl.classList.add('filling');
  } else {
    stageEl.textContent = 'Capped · Outfeed';
    stageEl.classList.remove('filling');
  }

  ctx.restore();
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? 0 : SCRUB,
  },
  onUpdate() {
    render(state.progress);
  },
});

timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

window.addEventListener('resize', resize);
resize();
