/**
 * Easel blades frame tighten: four machined darkroom easel blades slide inward along
 * calibrated channels with subtle click-stop detents, squaring an oversized enlarger
 * projection down to a crisp white archival border framed by shadowed beveled steel.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the blade travel lags behind scroll
const CLICK_STOPS = 5; // mechanical detent stops along the blade travel
const DETENT_GRIP = 0.34; // strength of click-stop stepping (0 = linear, 1 = hard steps)
const FINAL_MARGIN_RATIO = 0.068; // crisp white border width relative to paper height
const BEVEL_SHADOW_PX = 14; // shadowed bevel depth cast by the closed steel blades
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const marginEl = document.querySelector('[data-margin]');
const detentEl = document.querySelector('[data-detent]');
const pips = [...document.querySelectorAll('[data-pips] .detent-pip')];

const photo = new Image();
photo.src = '/assets/abstract-05.jpg';
let photoReady = false;

let width = 840;
let height = 720;
let dpr = 1;
let currentProgress = 0;

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Mechanical click-stop transfer curve: smoothly resists between detents and snaps lightly into stops
const withDetents = (p) => {
  const scaled = clamp01(p) * CLICK_STOPS;
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const stepped = idx + (frac < 0.5 ? 2 * frac * frac : 1 - Math.pow(-2 * frac + 2, 2) / 2);
  const detented = stepped / CLICK_STOPS;
  return p * (1 - DETENT_GRIP) + detented * DETENT_GRIP;
};

const drawRulerChannel = (x, y, w, h, horizontal, notchPos) => {
  // Recessed machined aluminum channel groove
  ctx.fillStyle = '#25221f';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255, 240, 215, 0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  // Inner dark track slot
  ctx.fillStyle = '#0e0d0c';
  if (horizontal) {
    ctx.fillRect(x + 8, y + h * 0.42, w - 16, h * 0.16);
  } else {
    ctx.fillRect(x + w * 0.42, y + 8, w * 0.16, h - 16);
  }

  // Engraved millimeter scale ticks & detent notches
  ctx.strokeStyle = 'rgba(226, 214, 194, 0.34)';
  ctx.lineWidth = 1;
  const ticks = 28;
  for (let i = 1; i < ticks; i++) {
    const t = i / ticks;
    const major = i % 5 === 0;
    ctx.beginPath();
    if (horizontal) {
      const tx = x + 12 + t * (w - 24);
      ctx.moveTo(tx, y + h);
      ctx.lineTo(tx, y + h - (major ? 8 : 4));
    } else {
      const ty = y + 12 + t * (h - 24);
      ctx.moveTo(x + w, ty);
      ctx.lineTo(x + w - (major ? 8 : 4), ty);
    }
    ctx.stroke();
  }

  // Knurled brass locking thumbscrew riding in the channel
  const kx = horizontal ? notchPos : x + w * 0.5;
  const ky = horizontal ? y + h * 0.5 : notchPos;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  const knobGrad = ctx.createRadialGradient(kx - 2, ky - 2, 1, kx, ky, 7.5);
  knobGrad.addColorStop(0, '#f3ca82');
  knobGrad.addColorStop(0.6, '#b87d32');
  knobGrad.addColorStop(1, '#5e3c14');
  ctx.fillStyle = knobGrad;
  ctx.beginPath();
  ctx.arc(kx, ky, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const draw = (rawP) => {
  const p = clamp01(rawP);
  currentProgress = p;
  const t = withDetents(p);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // Easel baseplate geometry centered in right stage (fills ~82% viewport height)
  const easelH = Math.min(height * 0.84, width * 0.78);
  const easelW = easelH * 1.18;
  const ex = (width - easelW) * 0.5;
  const ey = (height - easelH) * 0.5;
  const channelT = 22;

  // Heavy cast-iron easel baseplate shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = '#1b1815';
  ctx.fillRect(ex, ey, easelW, easelH);
  ctx.restore();

  // Baseplate surface
  ctx.fillStyle = '#1d1a17';
  ctx.fillRect(ex, ey, easelW, easelH);

  // Inner workbed inside the four machined channels
  const bedX = ex + channelT;
  const bedY = ey + channelT;
  const bedW = easelW - channelT * 2;
  const bedH = easelH - channelT * 2;

  // Clip everything inside the easel workbed
  ctx.save();
  ctx.beginPath();
  ctx.rect(bedX, bedY, bedW, bedH);
  ctx.clip();

  // Target archival fiber paper sheet resting on the easel bed
  const paperW = bedW * 0.74;
  const paperH = bedH * 0.74;
  const paperX = bedX + (bedW - paperW) * 0.5;
  const paperY = bedY + (bedH - paperH) * 0.5;

  // Crisp white margin width at final lock
  const whiteMargin = paperH * FINAL_MARGIN_RATIO;

  // Draw the matte bed surface
  ctx.fillStyle = '#141210';
  ctx.fillRect(bedX, bedY, bedW, bedH);

  // 1. Oversized enlarger projection: spills beyond the paper sheet when blades are open!
  // At p=0, enlarger projects warm oversized image across almost the entire bed.
  const projPad = bedH * 0.03;
  const projX = bedX + projPad;
  const projY = bedY + projPad;
  const projW = bedW - projPad * 2;
  const projH = bedH - projPad * 2;

  // Draw bright fiber-paper sheet underneath
  ctx.fillStyle = '#f5f0e6';
  ctx.fillRect(paperX, paperY, paperW, paperH);

  // Draw projected image across the oversized projection area (slightly dimmer outside paper)
  if (photoReady) {
    // Spill projection on dark easel bed (dimmed warm enlarger spill)
    ctx.save();
    ctx.globalAlpha = 0.42 * (1 - t * 0.75);
    ctx.drawImage(photo, projX, projY, projW, projH);
    ctx.restore();

    // Bright enlarger projection landing on the photographic paper
    ctx.save();
    ctx.beginPath();
    ctx.rect(paperX, paperY, paperW, paperH);
    ctx.clip();
    ctx.drawImage(photo, projX, projY, projW, projH);
    ctx.restore();
  } else {
    const grad = ctx.createLinearGradient(projX, projY, projX, projY + projH);
    grad.addColorStop(0, '#c89b6e');
    grad.addColorStop(1, '#3b281c');
    ctx.fillStyle = grad;
    ctx.fillRect(paperX, paperY, paperW, paperH);
  }

  // Enlarger overhead warm light cone vignette on the open projection
  const cone = ctx.createRadialGradient(
    bedX + bedW * 0.5,
    bedY + bedH * 0.48,
    paperH * 0.15,
    bedX + bedW * 0.5,
    bedY + bedH * 0.48,
    bedW * 0.62
  );
  cone.addColorStop(0, 'rgba(255, 236, 205, 0.08)');
  cone.addColorStop(0.7, 'rgba(255, 220, 170, 0.02)');
  cone.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
  ctx.fillStyle = cone;
  ctx.fillRect(bedX, bedY, bedW, bedH);

  // Subtle dashed crop registration lines visible before blades arrive
  if (t < 0.92) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 244, 224, ${0.42 * (1 - t)})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(
      paperX + whiteMargin,
      paperY + whiteMargin,
      paperW - whiteMargin * 2,
      paperH - whiteMargin * 2
    );
    ctx.restore();
  }

  // 2. Crisp white archival border mask: emerges cleanly as the blades close over the paper edges!
  // In a real darkroom easel, the steel blades block enlarger light from hitting the paper's outer
  // margin so that border develops pure paper-white; we reveal that crisp white border band
  // right inside the closing blade edges as they approach lock.
  const openLeft = bedX + 12;
  const openRight = bedX + bedW - 12;
  const openTop = bedY + 12;
  const openBottom = bedY + bedH - 12;

  const targetLeft = paperX + whiteMargin;
  const targetRight = paperX + paperW - whiteMargin;
  const targetTop = paperY + whiteMargin;
  const targetBottom = paperY + paperH - whiteMargin;

  // Each pair of blades travels smoothly along its channel (slight stagger between H & V pairs)
  const tH = clamp01(t * 1.06);
  const tV = clamp01((t - 0.04) / 0.96);

  const innerL = openLeft + (targetLeft - openLeft) * tH;
  const innerR = openRight + (targetRight - openRight) * tH;
  const innerT = openTop + (targetTop - openTop) * tV;
  const innerB = openBottom + (targetBottom - openBottom) * tV;

  // Crisp white paper border visible between the blade opening and the exposed image window
  // As blades tighten past the paper edge, the unexposed fiber margin shines clean archival white
  const marginReveal = clamp01((t - 0.38) / 0.62);
  if (marginReveal > 0.01) {
    const borderW = whiteMargin * 0.95 * marginReveal;
    ctx.save();
    ctx.fillStyle = `rgba(247, 243, 235, ${0.98 * marginReveal})`;
    // Top, bottom, left, right crisp white margin strips inside the blade aperture
    ctx.fillRect(innerL, innerT, innerR - innerL, borderW);
    ctx.fillRect(innerL, innerB - borderW, innerR - innerL, borderW);
    ctx.fillRect(innerL, innerT, borderW, innerB - innerT);
    ctx.fillRect(innerR - borderW, innerT, borderW, innerB - innerT);

    // Razor-sharp hairline where the exposed print meets the white archival border
    ctx.strokeStyle = `rgba(24, 20, 16, ${0.22 * marginReveal})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(
      innerL + borderW + 0.5,
      innerT + borderW + 0.5,
      innerR - innerL - borderW * 2 - 1,
      innerB - innerT - borderW * 2 - 1
    );
    ctx.restore();
  }

  // 3. Shadowed bevel cast by the four steel blades onto the print & white border
  const shadowDepth = 6 + BEVEL_SHADOW_PX * (0.45 + 0.55 * t);
  const drawEdgeShadow = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(10, 8, 6, ${0.52 + 0.2 * t})`);
    g.addColorStop(0.45, `rgba(10, 8, 6, ${0.18 + 0.1 * t})`);
    g.addColorStop(1, 'rgba(10, 8, 6, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  };
  drawEdgeShadow(innerL, innerT, innerL, innerT + shadowDepth, innerL, innerT, innerR - innerL, shadowDepth);
  drawEdgeShadow(innerL, innerT, innerL + shadowDepth, innerT, innerL, innerT, shadowDepth, innerB - innerT);
  drawEdgeShadow(innerR, innerT, innerR - shadowDepth * 0.7, innerT, innerR - shadowDepth * 0.7, innerT, shadowDepth * 0.7, innerB - innerT);
  drawEdgeShadow(innerL, innerB, innerL, innerB - shadowDepth * 0.7, innerL, innerB - shadowDepth * 0.7, innerR - innerL, shadowDepth * 0.7);

  // 4. Four machined matte-black steel easel blades with chamfered metallic inner bevels
  const drawBlade = (bx, by, bw, bh, bevelSide) => {
    // Matte powder-coated steel blade body
    const bladeGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    bladeGrad.addColorStop(0, '#242220');
    bladeGrad.addColorStop(0.5, '#191715');
    bladeGrad.addColorStop(1, '#12100f');
    ctx.fillStyle = bladeGrad;
    ctx.fillRect(bx, by, bw, bh);

    // Machined chamfered inner bevel catching overhead enlarger light
    const bevelW = 3.5;
    if (bevelSide === 'bottom') {
      ctx.fillStyle = 'rgba(232, 198, 148, 0.36)';
      ctx.fillRect(bx, by + bh - bevelW, bw, bevelW);
      ctx.fillStyle = 'rgba(255, 245, 228, 0.55)';
      ctx.fillRect(bx, by + bh - 1, bw, 1);
    } else if (bevelSide === 'top') {
      ctx.fillStyle = 'rgba(160, 145, 128, 0.28)';
      ctx.fillRect(bx, by, bw, bevelW);
      ctx.fillStyle = 'rgba(255, 242, 222, 0.42)';
      ctx.fillRect(bx, by, bw, 1);
    } else if (bevelSide === 'right') {
      ctx.fillStyle = 'rgba(232, 198, 148, 0.34)';
      ctx.fillRect(bx + bw - bevelW, by, bevelW, bh);
      ctx.fillStyle = 'rgba(255, 245, 228, 0.52)';
      ctx.fillRect(bx + bw - 1, by, 1, bh);
    } else if (bevelSide === 'left') {
      ctx.fillStyle = 'rgba(160, 145, 128, 0.26)';
      ctx.fillRect(bx, by, bevelW, bh);
      ctx.fillStyle = 'rgba(255, 242, 222, 0.4)';
      ctx.fillRect(bx, by, 1, bh);
    }
  };

  // Left & Right blades ride underneath Top & Bottom blades (authentic 4-blade overlap)
  drawBlade(bedX, bedY, innerL - bedX, bedH, 'right');
  drawBlade(innerR, bedY, bedX + bedW - innerR, bedH, 'left');
  drawBlade(bedX, bedY, bedW, innerT - bedY, 'bottom');
  drawBlade(bedX, innerB, bedW, bedY + bedH - innerB, 'top');

  // Corner overlap miter rivets / shadow seams where horizontal blades cross vertical blades
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(bedX, innerT, innerL - bedX, 3);
  ctx.fillRect(innerR, innerT, bedX + bedW - innerR, 3);
  ctx.fillRect(bedX, innerB - 3, innerL - bedX, 3);
  ctx.fillRect(innerR, innerB - 3, bedX + bedW - innerR, 3);

  ctx.restore(); // end bed clip

  // 5. Four outer machined blade channels with millimeter scales & brass lock knobs
  drawRulerChannel(ex + channelT, ey, bedW, channelT, true, innerL);
  drawRulerChannel(ex + channelT, ey + easelH - channelT, bedW, channelT, true, innerR);
  drawRulerChannel(ex, ey + channelT, channelT, bedH, false, innerT);
  drawRulerChannel(ex + easelW - channelT, ey + channelT, channelT, bedH, false, innerB);

  // Corner machined anodized blocks with hex socket bolts
  const corners = [
    [ex, ey],
    [ex + easelW - channelT, ey],
    [ex, ey + easelH - channelT],
    [ex + easelW - channelT, ey + easelH - channelT],
  ];
  corners.forEach(([cx0, cy0]) => {
    ctx.fillStyle = '#2b2824';
    ctx.fillRect(cx0, cy0, channelT, channelT);
    ctx.strokeStyle = 'rgba(255, 240, 215, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx0 + 0.5, cy0 + 0.5, channelT - 1, channelT - 1);
    ctx.fillStyle = '#12100f';
    ctx.beginPath();
    ctx.arc(cx0 + channelT * 0.5, cy0 + channelT * 0.5, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Update darkroom instrument readouts
  const stopIdx = Math.min(CLICK_STOPS, Math.round(p * CLICK_STOPS));
  if (p < 0.16) {
    stateEl.textContent = 'OVERSIZED';
  } else if (p < 0.86) {
    stateEl.textContent = 'BLADES CLOSING';
  } else {
    stateEl.textContent = 'FRAMED LOCK';
  }
  marginEl.textContent = `${(p * 24).toFixed(1)} mm`;
  detentEl.textContent = `STOP ${stopIdx} / ${CLICK_STOPS}`;
  pips.forEach((pip, idx) => {
    pip.classList.toggle('active', idx <= stopIdx);
  });
};

const resize = () => {
  const rect = canvas.parentElement.getBoundingClientRect();
  width = Math.max(320, rect.width);
  height = Math.max(240, rect.height);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(currentProgress);
};

// Single scrubbed ScrollTrigger timeline spanning 0..1
const state = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? 0 : SCRUB,
  },
  onUpdate() {
    draw(timeline.progress());
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

photo.addEventListener('load', () => {
  photoReady = true;
  draw(currentProgress);
});
if (photo.complete && photo.naturalWidth > 0) {
  photoReady = true;
}

window.addEventListener('resize', resize);
resize();
