import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const STRIKE_AMPS = 118;
const RUN_AMPS = 92;
const RUN_GAP_MM = 5.8;
const scrub = 0.65;

const canvas = document.getElementById('arc-canvas');
const ctx = canvas.getContext('2d');

const ampVal = document.getElementById('amp-val');
const gapVal = document.getElementById('gap-val');
const fluxVal = document.getElementById('flux-val');
const captionEl = document.getElementById('booth-caption');
const stepEls = Array.from(document.querySelectorAll('.st-item'));

let W = 0;
let H = 0;
let dpr = 1;
let duneImg = null;
let greyPlate = null;
let fullPlate = null;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Prebake glow sprites for fast software compositing
function makeGlow(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const glowCore = makeGlow(192, [
  [0, 'rgba(255, 255, 255, 1)'],
  [0.14, 'rgba(242, 232, 255, 0.95)'],
  [0.34, 'rgba(158, 126, 255, 0.56)'],
  [0.65, 'rgba(92, 68, 220, 0.16)'],
  [1, 'rgba(20, 12, 64, 0)'],
]);

const glowAmber = makeGlow(64, [
  [0, 'rgba(255, 240, 200, 1)'],
  [0.35, 'rgba(255, 142, 58, 0.72)'],
  [1, 'rgba(255, 80, 20, 0)'],
]);

const glowMote = makeGlow(32, [
  [0, 'rgba(242, 236, 255, 0.95)'],
  [0.4, 'rgba(182, 162, 255, 0.35)'],
  [1, 'rgba(120, 90, 240, 0)'],
]);

// Deterministic PRNG for dust motes & incandescent arc sparks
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

const dustMotes = (() => {
  const rand = mulberry32(7731);
  return Array.from({ length: 64 }, () => ({
    u: rand(), // 0 near lens, 1 near screen
    v: rand() * 2 - 1, // vertical fraction inside beam cone
    sz: 2.5 + rand() * 6.5,
    alpha: 0.25 + rand() * 0.65,
    drift: rand() * Math.PI * 2,
  }));
})();

const arcSparks = (() => {
  const rand = mulberry32(31415);
  return Array.from({ length: 34 }, () => ({
    ang: (rand() - 0.5) * Math.PI * 1.45,
    dist: 24 + rand() * 145,
    len: 8 + rand() * 24,
    w: 0.9 + rand() * 1.8,
    hot: rand() < 0.45,
  }));
})();

function buildPlates(img) {
  const pw = 640;
  const ph = 400;

  // Flat dull unlit monochrome grey screen state
  const gc = document.createElement('canvas');
  gc.width = pw;
  gc.height = ph;
  const gx = gc.getContext('2d');
  gx.drawImage(img, 0, 0, pw, ph);
  const gd = gx.getImageData(0, 0, pw, ph);
  const gp = gd.data;
  for (let i = 0; i < gp.length; i += 4) {
    const l = (0.299 * gp[i] + 0.587 * gp[i + 1] + 0.114 * gp[i + 2]) / 255;
    const flat = clamp(0.11 + l * 0.28, 0, 1);
    gp[i] = flat * 242;
    gp[i + 1] = flat * 244;
    gp[i + 2] = flat * 255;
  }
  gx.putImageData(gd, 0, 0);

  // Blazing projected full-color cinema plate with luminous punch
  const fc = document.createElement('canvas');
  fc.width = pw;
  fc.height = ph;
  const fx = fc.getContext('2d');
  fx.drawImage(img, 0, 0, pw, ph);
  const fd = fx.getImageData(0, 0, pw, ph);
  const fp = fd.data;
  for (let i = 0; i < fp.length; i += 4) {
    let r = fp[i] / 255;
    let g = fp[i + 1] / 255;
    let b = fp[i + 2] / 255;
    // Cinema S-curve contrast & brilliant highlight lift
    r = clamp(Math.pow(r, 0.94) * 1.15, 0, 1);
    g = clamp(Math.pow(g, 1.0) * 1.06, 0, 1);
    b = clamp(Math.pow(b, 1.08) * 1.04, 0, 1);
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    r = clamp(l + (r - l) * 1.28, 0, 1);
    g = clamp(l + (g - l) * 1.22, 0, 1);
    b = clamp(l + (b - l) * 1.16, 0, 1);
    fp[i] = r * 255;
    fp[i + 1] = g * 255;
    fp[i + 2] = b * 255;
  }
  fx.putImageData(fd, 0, 0);

  greyPlate = gc;
  fullPlate = fc;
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

function drawCarbonRod(baseX, baseY, tipX, tipY, thickness, hotAmt) {
  const dx = tipX - baseX;
  const dy = tipY - baseY;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const hw = thickness * 0.5;

  // Carbon graphite shaft
  ctx.beginPath();
  ctx.moveTo(baseX + nx * hw, baseY + ny * hw);
  ctx.lineTo(tipX - ux * 16 + nx * hw, tipY - uy * 16 + ny * hw);
  ctx.lineTo(tipX + nx * (hw * 0.42), tipY + ny * (hw * 0.42));
  ctx.lineTo(tipX - nx * (hw * 0.42), tipY - ny * (hw * 0.42));
  ctx.lineTo(tipX - ux * 16 - nx * hw, tipY - uy * 16 - ny * hw);
  ctx.lineTo(baseX - nx * hw, baseY - ny * hw);
  ctx.closePath();

  const shaftGrad = ctx.createLinearGradient(
    tipX + nx * hw,
    tipY + ny * hw,
    tipX - nx * hw,
    tipY - ny * hw
  );
  shaftGrad.addColorStop(0, '#3a3c47');
  shaftGrad.addColorStop(0.5, '#191a21');
  shaftGrad.addColorStop(1, '#2a2c36');
  ctx.fillStyle = shaftGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 196, 225, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Copper spring clamp collar around base
  const clampX = baseX + ux * 26;
  const clampY = baseY + uy * 26;
  ctx.save();
  ctx.translate(clampX, clampY);
  ctx.rotate(Math.atan2(uy, ux));
  ctx.fillStyle = '#9b6b43';
  ctx.fillRect(-16, -hw - 7, 32, (hw + 7) * 2);
  ctx.fillStyle = '#d19d6e';
  ctx.fillRect(-12, -hw - 4, 24, 5);
  ctx.strokeStyle = 'rgba(255, 224, 185, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-16, -hw - 7, 32, (hw + 7) * 2);
  ctx.restore();

  // Glowing incandescent carbon tip crater when hot
  if (hotAmt > 0.04) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gs = 26 + hotAmt * 38;
    ctx.globalAlpha = hotAmt * 0.9;
    ctx.drawImage(glowAmber, tipX - gs * 0.5, tipY - gs * 0.5, gs, gs);
    const ws = 14 + hotAmt * 22;
    ctx.globalAlpha = hotAmt;
    ctx.drawImage(glowCore, tipX - ws * 0.5, tipY - ws * 0.5, ws, ws);
    ctx.restore();
  }
}

function render(p) {
  p = clamp(p, 0, 1);

  // Key motion curves:
  // 0.0 -> cold unlit lamp, electrodes wide apart, grey screen
  // 0.5 -> electrodes touch/strike! Blinding violet-white bloom, sparks, volumetric flare
  // 1.0 -> settled crisp arc, steady projection cone, blazing full-color plate
  const strike = Math.pow(clamp(1 - Math.abs(p - 0.5) / 0.38, 0, 1), 1.45);
  const ignite = smoothstep(0.14, 0.42, p);
  const settled = smoothstep(0.58, 0.96, p);
  const plateReveal = smoothstep(0.32, 0.84, p);
  const activeStep = p < 0.25 ? 0 : p < 0.72 ? 1 : 2;

  // Electrode gap: starts wide (8.4 mm), pinches tight at strike (1.1 mm), runs steady (5.8 mm)
  let gapMm;
  if (p < 0.5) {
    gapMm = lerp(8.4, 1.1, smoothstep(0.05, 0.48, p));
  } else {
    gapMm = lerp(1.1, RUN_GAP_MM, smoothstep(0.52, 0.95, p));
  }
  const amps =
    p < 0.5
      ? Math.round(STRIKE_AMPS * smoothstep(0.18, 0.48, p))
      : Math.round(lerp(STRIKE_AMPS, RUN_AMPS, smoothstep(0.52, 0.95, p)));
  const flux =
    p < 0.5
      ? Math.round(42000 * smoothstep(0.2, 0.5, p))
      : Math.round(lerp(42000, 38400, smoothstep(0.55, 0.95, p)));

  ampVal.textContent = `${amps} A`;
  gapVal.textContent = `${gapMm.toFixed(1)} mm`;
  fluxVal.textContent = `${flux.toLocaleString()} lm`;

  stepEls.forEach((el, idx) => el.classList.toggle('active', idx === activeStep));
  if (activeStep === 0) {
    captionEl.textContent =
      'Copper jaws hold two separated graphite rods cold behind the condenser mirror while the unlit projection frame rests in flat grey.';
  } else if (activeStep === 1) {
    captionEl.textContent =
      'The carbon tips pinch close and strike a violet-white plasma arc; sparks shower the housing as brilliance blooms across the screen.';
  } else {
    captionEl.textContent =
      'The arc locks into a steady incandescent point source inside the mirror, snapping the projected plate from muted grey into full blazing colour.';
  }

  // Clear stage
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#06070b';
  ctx.fillRect(0, 0, W, H);

  // Horizontal cinema bench layout
  const padX = Math.max(36, W * 0.04);
  const topBand = 96;
  const botBand = 86;
  const midY = topBand + (H - topBand - botBand) * 0.5;

  // Left: lamp housing geometry
  const lampCX = padX + Math.min(185, W * 0.16);
  const lampW = Math.min(310, W * 0.25);
  const lampH = Math.min(340, H * 0.5);
  const lampLeft = lampCX - lampW * 0.48;
  const lampTop = midY - lampH * 0.5;

  // Arc point inside housing
  const arcX = lampCX + lampW * 0.06;
  const arcY = midY;
  const lensX = lampLeft + lampW - 10;

  // Right: framed projection screen plate
  const scrLeft = Math.max(lensX + 115, W * 0.41);
  const scrAvailW = W - scrLeft - padX;
  const scrAvailH = H - topBand - botBand - 16;
  const scrW = Math.min(scrAvailW, scrAvailH * 1.6);
  const scrH = scrW / 1.6;
  const scrX = scrLeft + (scrAvailW - scrW) * 0.5;
  const scrY = midY - scrH * 0.5;

  // Ambient violet booth illumination washing walls when ignited
  if (ignite > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const roomGlow = ctx.createRadialGradient(arcX, arcY, 10, arcX, arcY, W * 0.65);
    roomGlow.addColorStop(0, `rgba(178, 152, 255, ${0.22 * ignite + 0.28 * strike})`);
    roomGlow.addColorStop(0.45, `rgba(90, 74, 198, ${0.09 * ignite + 0.12 * strike})`);
    roomGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = roomGlow;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // Optical bench dark cast-iron table rail underneath housing
  const railY = lampTop + lampH + 14;
  ctx.fillStyle = '#12131c';
  ctx.fillRect(padX - 10, railY, lampW + 30, 14);
  ctx.fillStyle = 'rgba(180, 170, 225, 0.12)';
  ctx.fillRect(padX - 10, railY, lampW + 30, 2);

  // Subtle volumetric light cone traveling from condenser lens rightward to projection screen
  if (ignite > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const coneGrad = ctx.createLinearGradient(lensX, midY, scrX + scrW * 0.3, midY);
    const beamAlpha = 0.22 * ignite + 0.36 * strike + 0.06 * settled;
    coneGrad.addColorStop(0, `rgba(235, 226, 255, ${beamAlpha * 1.3})`);
    coneGrad.addColorStop(0.35, `rgba(154, 128, 255, ${beamAlpha * 0.65})`);
    coneGrad.addColorStop(1, `rgba(110, 92, 220, ${beamAlpha * 0.14})`);

    ctx.beginPath();
    ctx.moveTo(lensX, midY - 48);
    ctx.lineTo(scrX, scrY);
    ctx.lineTo(scrX, scrY + scrH);
    ctx.lineTo(lensX, midY + 48);
    ctx.closePath();
    ctx.fillStyle = coneGrad;
    ctx.fill();

    // Floating dust motes illuminated inside the beam cone
    for (let i = 0; i < dustMotes.length; i++) {
      const m = dustMotes[i];
      const u = (m.u + p * 0.14) % 1;
      const mx = lerp(lensX + 12, scrX - 8, u);
      const halfH = lerp(44, scrH * 0.48, u);
      const my = midY + m.v * halfH + Math.sin(m.drift + p * 5) * 6;
      const ms = m.sz * (0.7 + strike * 0.6);
      ctx.globalAlpha = m.alpha * (0.25 + ignite * 0.5 + strike * 0.4) * (1 - u * 0.35);
      ctx.drawImage(glowMote, mx - ms * 0.5, my - ms * 0.5, ms, ms);
    }
    ctx.restore();
  }

  // Projection Screen dark steel masking border & cinema aperture frame
  const maskPad = 14;
  ctx.save();
  ctx.fillStyle = '#0d0e14';
  ctx.fillRect(scrX - maskPad, scrY - maskPad, scrW + maskPad * 2, scrH + maskPad * 2);
  ctx.strokeStyle =
    ignite > 0.2
      ? `rgba(210, 196, 255, ${0.24 + strike * 0.4 + settled * 0.22})`
      : 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(scrX - maskPad + 0.5, scrY - maskPad + 0.5, scrW + maskPad * 2 - 1, scrH + maskPad * 2 - 1);
  ctx.restore();

  // Clip projected plate inside aperture
  ctx.save();
  ctx.beginPath();
  ctx.rect(scrX, scrY, scrW, scrH);
  ctx.clip();

  if (greyPlate && fullPlate) {
    ctx.drawImage(greyPlate, scrX, scrY, scrW, scrH);
    if (plateReveal > 0.01) {
      ctx.save();
      ctx.globalAlpha = plateReveal;
      ctx.drawImage(fullPlate, scrX, scrY, scrW, scrH);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#1e2028';
    ctx.fillRect(scrX, scrY, scrW, scrH);
  }

  // Blinding violet-white strike bloom washing over the plate during ignition
  if (strike > 0.04) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const plateBloom = ctx.createRadialGradient(
      scrX + scrW * 0.12,
      midY,
      20,
      scrX + scrW * 0.35,
      midY,
      scrW * 0.95
    );
    plateBloom.addColorStop(0, `rgba(248, 244, 255, ${0.88 * strike})`);
    plateBloom.addColorStop(0.32, `rgba(176, 148, 255, ${0.52 * strike})`);
    plateBloom.addColorStop(0.7, `rgba(116, 92, 230, ${0.18 * strike})`);
    plateBloom.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = plateBloom;
    ctx.fillRect(scrX, scrY, scrW, scrH);
    ctx.restore();
  }

  // Warm-crisp high-intensity cinema glow edge when settled
  if (settled > 0.05) {
    ctx.save();
    const edgeVig = ctx.createRadialGradient(
      scrX + scrW * 0.5,
      midY,
      scrW * 0.25,
      scrX + scrW * 0.5,
      midY,
      scrW * 0.72
    );
    edgeVig.addColorStop(0, 'rgba(255, 246, 224, 0.08)');
    edgeVig.addColorStop(0.7, 'rgba(0, 0, 0, 0)');
    edgeVig.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
    ctx.fillStyle = edgeVig;
    ctx.fillRect(scrX, scrY, scrW, scrH);
    ctx.restore();
  }

  // Tiny crisp plate state tag in upper-right corner inside frame
  const tagTxt =
    activeStep === 0
      ? 'UNLIT · GREY FRAME'
      : activeStep === 1
        ? 'ARC STRIKE · OVEREXPOSURE'
        : 'PROJECTED · FULL DENSITY';
  ctx.font = '600 9.5px "Inter Var", sans-serif';
  const tw = ctx.measureText(tagTxt).width + 20;
  ctx.fillStyle = 'rgba(8, 8, 14, 0.78)';
  ctx.fillRect(scrX + scrW - tw - 12, scrY + 12, tw, 22);
  ctx.strokeStyle = activeStep === 2 ? 'rgba(255, 200, 140, 0.5)' : 'rgba(183, 158, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(scrX + scrW - tw - 11.5, scrY + 12.5, tw - 1, 21);
  ctx.fillStyle = activeStep === 2 ? '#ffe1ba' : '#e6e0ff';
  ctx.fillText(tagTxt, scrX + scrW - tw - 2, scrY + 26.5);

  ctx.restore(); // End projection plate clip

  // === CARBON ARC LAMP HOUSING (Left Foreground) ===
  ctx.save();
  // Cast-iron housing frame back
  ctx.fillStyle = '#14151e';
  ctx.strokeStyle = 'rgba(200, 195, 225, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(lampLeft, lampTop, lampW, lampH, 10);
  ctx.fill();
  ctx.stroke();

  // Inner dark chamber recess
  ctx.fillStyle = '#090a10';
  ctx.beginPath();
  ctx.roundRect(lampLeft + 12, lampTop + 12, lampW - 24, lampH - 24, 6);
  ctx.fill();

  // Parabolic silvered condenser mirror curved behind the arc
  ctx.save();
  const mirrorX = lampLeft + 46;
  ctx.beginPath();
  ctx.moveTo(mirrorX + 38, lampTop + 42);
  ctx.quadraticCurveTo(mirrorX - 30, midY, mirrorX + 38, lampTop + lampH - 42);
  ctx.strokeStyle =
    ignite > 0.05
      ? `rgba(${lerp(140, 245, ignite)}, ${lerp(145, 232, ignite)}, 255, ${0.4 + ignite * 0.6})`
      : 'rgba(130, 136, 155, 0.5)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.stroke();
  if (ignite > 0.05) {
    ctx.strokeStyle = `rgba(175, 148, 255, ${0.35 * ignite + 0.4 * strike})`;
    ctx.lineWidth = 18;
    ctx.stroke();
  }
  ctx.restore();

  // Front glass condenser lens barrel exiting rightward
  ctx.save();
  const lensGrad = ctx.createLinearGradient(lensX - 18, midY - 52, lensX + 12, midY + 52);
  if (ignite < 0.05) {
    lensGrad.addColorStop(0, '#2a2e3a');
    lensGrad.addColorStop(0.5, '#191c25');
    lensGrad.addColorStop(1, '#343846');
  } else {
    lensGrad.addColorStop(0, `rgba(218, 206, 255, ${0.45 + ignite * 0.45})`);
    lensGrad.addColorStop(0.5, `rgba(255, 255, 255, ${0.55 + strike * 0.45})`);
    lensGrad.addColorStop(1, `rgba(148, 118, 255, ${0.4 + ignite * 0.45})`);
  }
  ctx.fillStyle = '#252631';
  ctx.fillRect(lensX - 18, midY - 58, 24, 116);
  ctx.fillStyle = lensGrad;
  ctx.beginPath();
  ctx.ellipse(lensX + 4, midY, 12, 50, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 215, 245, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Two angled carbon rod electrodes drawing together toward arcX, arcY
  const halfGapPx = lerp(3.5, 28, (gapMm - 1.1) / (8.4 - 1.1));
  const upperBaseX = arcX - 72;
  const upperBaseY = lampTop + 26;
  const upperTipX = arcX - halfGapPx * 0.38;
  const upperTipY = arcY - halfGapPx * 0.92;

  const lowerBaseX = arcX - 66;
  const lowerBaseY = lampTop + lampH - 26;
  const lowerTipX = arcX + halfGapPx * 0.38;
  const lowerTipY = arcY + halfGapPx * 0.92;

  drawCarbonRod(upperBaseX, upperBaseY, upperTipX, upperTipY, 17, ignite * 0.95 + strike * 0.25);
  drawCarbonRod(lowerBaseX, lowerBaseY, lowerTipX, lowerTipY, 15, ignite * 0.8 + strike * 0.25);

  // Violet-white plasma arc bridge & incandescent flare core
  if (ignite > 0.04) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Crisp violet-white plasma arc filament jumping between the carbon tips
    ctx.strokeStyle = `rgba(164, 134, 255, ${0.75 * ignite})`;
    ctx.lineWidth = 10 + strike * 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(upperTipX, upperTipY);
    ctx.quadraticCurveTo(arcX + 6 + strike * 10, arcY, lowerTipX, lowerTipY);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5 + strike * 4.5;
    ctx.beginPath();
    ctx.moveTo(upperTipX, upperTipY);
    ctx.quadraticCurveTo(arcX + 5 + strike * 8, arcY, lowerTipX, lowerTipY);
    ctx.stroke();

    // Intense core bloom sprite (tighter and crisper when settled so the spark gap reads clearly)
    const coreSz = 74 + ignite * 48 + strike * 165;
    ctx.globalAlpha = clamp(ignite * 0.56 + strike * 0.65, 0, 1);
    ctx.drawImage(glowCore, arcX - coreSz * 0.5, arcY - coreSz * 0.5, coreSz, coreSz);

    // Anamorphic horizontal violet-white flare streak during strike bloom
    if (strike > 0.08) {
      const flW = 260 + strike * 560;
      const flH = 14 + strike * 26;
      const flGrad = ctx.createLinearGradient(arcX - flW * 0.5, arcY, arcX + flW * 0.5, arcY);
      flGrad.addColorStop(0, 'rgba(130, 100, 255, 0)');
      flGrad.addColorStop(0.35, `rgba(168, 144, 255, ${0.48 * strike})`);
      flGrad.addColorStop(0.5, `rgba(255, 255, 255, ${0.95 * strike})`);
      flGrad.addColorStop(0.65, `rgba(168, 144, 255, ${0.48 * strike})`);
      flGrad.addColorStop(1, 'rgba(130, 100, 255, 0)');
      ctx.fillStyle = flGrad;
      ctx.fillRect(arcX - flW * 0.5, arcY - flH * 0.5, flW, flH);

      // Shower of hot incandescent arc strike sparks
      for (let i = 0; i < arcSparks.length; i++) {
        const s = arcSparks[i];
        const r = s.dist * (0.4 + strike * 0.8);
        const sx = arcX + Math.cos(s.ang) * r;
        const sy = arcY + Math.sin(s.ang) * r;
        ctx.strokeStyle = s.hot ? '#ffffff' : '#ffb86b';
        ctx.globalAlpha = strike * 0.88;
        ctx.lineWidth = s.w;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - Math.cos(s.ang) * s.len, sy - Math.sin(s.ang) * s.len);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // Housing inspection nameplate mounted cleanly above the housing bezel (never collides with clamps)
  ctx.save();
  const plateLabel = 'ARC CHAMBER · DC';
  ctx.font = '600 9.5px "Inter Var", sans-serif';
  const pw = ctx.measureText(plateLabel).width + 18;
  ctx.fillStyle = 'rgba(18, 19, 28, 0.9)';
  ctx.fillRect(lampLeft + 10, lampTop - 26, pw, 20);
  ctx.strokeStyle = 'rgba(200, 195, 225, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(lampLeft + 10.5, lampTop - 25.5, pw - 1, 19);
  ctx.fillStyle = 'rgba(220, 214, 240, 0.72)';
  ctx.fillText(plateLabel, lampLeft + 19, lampTop - 12.5);
  ctx.restore();

  ctx.restore();
}

const proxy = { p: 0 };

duneImg = new Image();
duneImg.onload = () => {
  buildPlates(duneImg);
  render(proxy.p);
};
duneImg.src = '/assets/abstract-05.jpg';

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
