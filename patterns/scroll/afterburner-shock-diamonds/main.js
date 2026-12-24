import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const MAX_DIAMONDS = 6;
const MAX_PLUME_FRAC = 0.72;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const els = {
  canvas: document.getElementById('plumeCanvas'),
  nozzlePetals: document.getElementById('nozzlePetals'),
  throatGlow: document.getElementById('throatGlow'),
  flameRing: document.getElementById('flameRing'),
  ionCollar: document.getElementById('ionCollar'),
  actTop: document.getElementById('actTop'),
  actBot: document.getElementById('actBot'),
  rimTop: document.getElementById('rimTop'),
  rimBot: document.getElementById('rimBot'),
  subCopy: document.getElementById('subCopy'),
  stageText: document.getElementById('stageText'),
  stageDot: document.getElementById('stageDot'),
  valThrust: document.getElementById('valThrust'),
  valTemp: document.getElementById('valTemp'),
  valNpr: document.getElementById('valNpr'),
  valDiamonds: document.getElementById('valDiamonds'),
  barFill: document.getElementById('barFill'),
  barPct: document.getElementById('barPct'),
};

const ctx = els.canvas.getContext('2d');
let cw = 1280;
let ch = 720;
let dpr = 1;

// Pre-build 8 overlapping SVG nozzle turkey-feather petals once
const SVG_NS = 'http://www.w3.org/2000/svg';
const PETAL_COUNT = 8;
const petalEls = [];
for (let i = 0; i < PETAL_COUNT; i++) {
  const poly = document.createElementNS(SVG_NS, 'polygon');
  poly.setAttribute('stroke', '#11161e');
  poly.setAttribute('stroke-width', '1.3');
  els.nozzlePetals.appendChild(poly);
  petalEls.push(poly);
}

// Pre-baked offscreen spark & diamond glow sprites (fast software rendering)
function makeGlowSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const g = gctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([pos, color]) => g.addColorStop(pos, color));
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, size, size);
  return c;
}

const sparkSprite = makeGlowSprite(32, [
  [0, 'rgba(255, 250, 224, 1)'],
  [0.35, 'rgba(255, 160, 56, 0.72)'],
  [1, 'rgba(255, 84, 16, 0)'],
]);

const diamondSprite = makeGlowSprite(96, [
  [0, 'rgba(255, 255, 255, 0.98)'],
  [0.24, 'rgba(170, 236, 255, 0.85)'],
  [0.52, 'rgba(72, 164, 255, 0.42)'],
  [1, 'rgba(30, 80, 220, 0)'],
]);

const sparkSeeds = Array.from({ length: 30 }, (_, i) => ({
  u: (i * 0.137) % 1,
  v: ((i * 53) % 100) / 100 - 0.5,
  size: 5 + ((i * 17) % 11),
}));

// Runway perspective light positions (normalized 0..1 across x)
const edgeLights = Array.from({ length: 12 }, (_, i) => i / 11);

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cw = window.innerWidth;
  ch = window.innerHeight;
  els.canvas.width = Math.round(cw * dpr);
  els.canvas.height = Math.round(ch * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Compute SVG->screen coordinates for preserveAspectRatio="xMinYMid slice"
function nozzleExitScreen(p) {
  const scale = Math.max(cw / 1280, ch / 720);
  const oy = (ch - 720 * scale) * 0.5;
  const exitX = 294 * scale;
  const centerY = oy + 360 * scale;
  const halfR = (42 + p * 26) * scale;
  return { exitX, centerY, halfR, scale };
}

function updateNozzle(p) {
  // Inner throat stays pinned at x=192, half-height=82; exit flares from 42 -> 68
  const baseX = 192;
  const exitX = 294;
  const cy = 360;
  const baseHalf = 82;
  const exitHalf = 42 + p * 26;

  for (let i = 0; i < PETAL_COUNT; i++) {
    const f0 = i / PETAL_COUNT;
    const f1 = (i + 1) / PETAL_COUNT;
    const y0Base = cy - baseHalf + f0 * baseHalf * 2;
    const y1Base = cy - baseHalf + f1 * baseHalf * 2;
    const y0Exit = cy - exitHalf + f0 * exitHalf * 2;
    const y1Exit = cy - exitHalf + f1 * exitHalf * 2;

    // Slight heat-tint on center petals at high reheat
    const centerBias = 1 - Math.abs((f0 + f1) * 0.5 - 0.5) * 2;
    const r = Math.round(44 + centerBias * 38 + p * centerBias * 42);
    const g = Math.round(52 + centerBias * 32 + p * centerBias * 14);
    const b = Math.round(64 + centerBias * 30 - p * centerBias * 10);

    petalEls[i].setAttribute(
      'points',
      `${baseX},${y0Base.toFixed(1)} ${exitX},${y0Exit.toFixed(1)} ${exitX},${y1Exit.toFixed(1)} ${baseX},${y1Base.toFixed(1)}`
    );
    petalEls[i].setAttribute('fill', `rgb(${r},${g},${b})`);
  }

  els.actTop.setAttribute('x2', '242');
  els.actTop.setAttribute('y2', (cy - (baseHalf + exitHalf) * 0.5 + 4).toFixed(1));
  els.actBot.setAttribute('x2', '242');
  els.actBot.setAttribute('y2', (cy + (baseHalf + exitHalf) * 0.5 - 4).toFixed(1));

  els.rimTop.setAttribute('x1', String(baseX));
  els.rimTop.setAttribute('y1', String(cy - baseHalf));
  els.rimTop.setAttribute('x2', String(exitX));
  els.rimTop.setAttribute('y2', (cy - exitHalf).toFixed(1));
  els.rimBot.setAttribute('x1', String(baseX));
  els.rimBot.setAttribute('y1', String(cy + baseHalf));
  els.rimBot.setAttribute('x2', String(exitX));
  els.rimBot.setAttribute('y2', (cy + exitHalf).toFixed(1));

  // Burner cavity glow sits cleanly inside the nozzle exit lip (zero gap on fuselage side)
  els.throatGlow.setAttribute('rx', (12 + p * 18).toFixed(1));
  els.throatGlow.setAttribute('ry', (exitHalf - 2).toFixed(1));
  els.throatGlow.setAttribute('opacity', (0.24 + p * 0.76).toFixed(2));

  const ringGlow = gsap.utils.clamp(0, 1, (p - 0.16) / 0.45);
  els.flameRing.setAttribute('ry', (exitHalf - 4).toFixed(1));
  els.flameRing.setAttribute('stroke', p > 0.65 ? '#fff3c4' : '#ff922e');
  els.flameRing.setAttribute('opacity', (0.18 + ringGlow * 0.82).toFixed(2));
  els.flameRing.setAttribute('stroke-width', (2.5 + ringGlow * 4.5).toFixed(1));

  const ionAmt = gsap.utils.clamp(0, 1, (p - 0.58) / 0.36);
  els.ionCollar.setAttribute('ry', (exitHalf + 1).toFixed(1));
  els.ionCollar.setAttribute('opacity', ionAmt.toFixed(2));
}

function drawScene(p) {
  ctx.clearRect(0, 0, cw, ch);

  const horizonY = ch * 0.73;
  const { exitX, centerY, halfR, scale } = nozzleExitScreen(p);
  const plumeLen = (cw * (0.24 + p * (MAX_PLUME_FRAC - 0.22)));

  // 1. Night sky gradient + faint high-altitude stars
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#04070e');
  skyGrad.addColorStop(0.55, '#09111f');
  skyGrad.addColorStop(1, '#142033');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, cw, horizonY);

  // Faint organic night stars using trig hash so they never align in streaks
  for (let i = 0; i < 48; i++) {
    const h1 = Math.sin(i * 127.1 + 31.7) * 43758.5453;
    const h2 = Math.sin(i * 269.5 + 17.3) * 43758.5453;
    const sx = (h1 - Math.floor(h1)) * cw;
    const sy = (h2 - Math.floor(h2)) * horizonY * 0.72;
    const sr = 0.6 + (i % 3) * 0.42;
    const sa = 0.18 + ((i * 37) % 10) * 0.032;
    ctx.fillStyle = `rgba(220, 234, 255, ${sa.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Horizon ambient exhaust glow bleeding into night sky
  const skyBloom = ctx.createRadialGradient(
    exitX + plumeLen * 0.38,
    centerY,
    halfR * 0.4,
    exitX + plumeLen * 0.42,
    centerY,
    plumeLen * 0.92
  );
  skyBloom.addColorStop(0, `rgba(255, 130, 42, ${(0.08 + p * 0.28).toFixed(3)})`);
  skyBloom.addColorStop(0.42, `rgba(60, 148, 255, ${(0.06 + p * 0.22).toFixed(3)})`);
  skyBloom.addColorStop(1, 'rgba(6, 12, 24, 0)');
  ctx.fillStyle = skyBloom;
  ctx.fillRect(0, 0, cw, horizonY + 40);

  // 2. Wet dark night runway below horizon
  const tarmacGrad = ctx.createLinearGradient(0, horizonY, 0, ch);
  tarmacGrad.addColorStop(0, '#0f1724');
  tarmacGrad.addColorStop(0.28, '#0a0f18');
  tarmacGrad.addColorStop(1, '#04060b');
  ctx.fillStyle = tarmacGrad;
  ctx.fillRect(0, horizonY, cw, ch - horizonY);

  // Runway centerline dashes & edge lines
  ctx.strokeStyle = 'rgba(180, 198, 224, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(cw, horizonY);
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([28, 22]);
  ctx.strokeStyle = `rgba(220, 232, 248, ${(0.18 + p * 0.2).toFixed(2)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, horizonY + (ch - horizonY) * 0.28);
  ctx.lineTo(cw, horizonY + (ch - horizonY) * 0.28);
  ctx.stroke();
  ctx.restore();

  // Runway edge beacons (amber near zone, crisp blue taxiway dots)
  for (let i = 0; i < edgeLights.length; i++) {
    const lx = 70 + edgeLights[i] * (cw - 140);
    const ly = horizonY + 6;
    const beaconColor = i > 8 ? 'rgba(92, 184, 255, 0.85)' : 'rgba(255, 194, 88, 0.88)';
    ctx.fillStyle = beaconColor;
    ctx.beginPath();
    ctx.arc(lx, ly, 2.5 + (p * 0.8), 0, Math.PI * 2);
    ctx.fill();
    // Vertical wet reflection streak
    const streakH = 18 + p * 26;
    const sg = ctx.createLinearGradient(0, ly, 0, ly + streakH);
    sg.addColorStop(0, i > 8 ? 'rgba(92, 184, 255, 0.35)' : 'rgba(255, 194, 88, 0.35)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(lx - 2, ly + 2, 4, streakH);
  }

  // Dramatic wet-tarmac reflection of the roaring plume
  const refCenterX = exitX + plumeLen * 0.44;
  const refGrad = ctx.createRadialGradient(
    refCenterX,
    horizonY + 12,
    18,
    refCenterX,
    horizonY + 40,
    plumeLen * 0.65
  );
  refGrad.addColorStop(0, `rgba(110, 206, 255, ${(0.04 + p * 0.34).toFixed(3)})`);
  refGrad.addColorStop(0.38, `rgba(255, 128, 36, ${(0.08 + p * 0.36).toFixed(3)})`);
  refGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = refGrad;
  ctx.fillRect(0, horizonY, cw, ch - horizonY);

  // 3. Exhaust Plume Gas Physics
  const midAmt = gsap.utils.clamp(0, 1, (p - 0.12) / 0.44);
  const fullAmt = gsap.utils.clamp(0, 1, (p - 0.42) / 0.56);

  // Acoustic shock cone hint at high reheat
  if (fullAmt > 0.1) {
    ctx.save();
    ctx.strokeStyle = `rgba(140, 212, 255, ${(fullAmt * 0.14).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 2; k++) {
      const sign = k === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(exitX + 4, centerY + sign * halfR * 0.92);
      ctx.lineTo(exitX + plumeLen * 0.88, centerY + sign * (halfR * 2.55));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Outer turbulent amber-orange shear layer (soft diffused cone at mil, sharp rigid envelope at reheat)
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const softBlur = (1 - p) * 14;
  if (softBlur > 1.5) ctx.filter = `blur(${softBlur.toFixed(1)}px)`;
  const outerGrad = ctx.createLinearGradient(exitX - 10, centerY, exitX + plumeLen, centerY);
  outerGrad.addColorStop(0, `rgba(255, 168, 72, ${(0.34 + p * 0.62).toFixed(2)})`);
  outerGrad.addColorStop(0.28, `rgba(255, 108, 28, ${(0.2 + midAmt * 0.64).toFixed(2)})`);
  outerGrad.addColorStop(0.68, `rgba(218, 72, 22, ${(0.08 + fullAmt * 0.48).toFixed(2)})`);
  outerGrad.addColorStop(1, 'rgba(180, 40, 10, 0)');

  const tipHalf = halfR * (0.24 - p * 0.16);
  const bulge = halfR * (0.95 + midAmt * 0.22 - fullAmt * 0.08);
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.moveTo(exitX - 6, centerY - halfR * 0.9);
  ctx.bezierCurveTo(
    exitX + plumeLen * 0.25,
    centerY - bulge * 1.15,
    exitX + plumeLen * 0.72,
    centerY - bulge * 0.54,
    exitX + plumeLen,
    centerY - tipHalf
  );
  ctx.lineTo(exitX + plumeLen, centerY + tipHalf);
  ctx.bezierCurveTo(
    exitX + plumeLen * 0.72,
    centerY + bulge * 0.54,
    exitX + plumeLen * 0.25,
    centerY + bulge * 1.15,
    exitX - 6,
    centerY + halfR * 0.9
  );
  ctx.closePath();
  ctx.fill();
  ctx.filter = 'none';

  // Inner electric blue-white supersonic core jet
  const coreLen = plumeLen * (0.72 + p * 0.22);
  const coreR = halfR * (0.58 + p * 0.14);
  const coreGrad = ctx.createLinearGradient(exitX - 6, centerY, exitX + coreLen, centerY);
  coreGrad.addColorStop(0, `rgba(245, 252, 255, ${(0.45 + p * 0.55).toFixed(2)})`);
  coreGrad.addColorStop(0.24, `rgba(116, 218, 255, ${(0.3 + midAmt * 0.62).toFixed(2)})`);
  coreGrad.addColorStop(0.65, `rgba(52, 134, 255, ${(0.14 + fullAmt * 0.52).toFixed(2)})`);
  coreGrad.addColorStop(1, 'rgba(38, 72, 180, 0)');

  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.moveTo(exitX - 6, centerY - coreR);
  ctx.quadraticCurveTo(exitX + coreLen * 0.45, centerY - coreR * 0.72, exitX + coreLen, centerY);
  ctx.quadraticCurveTo(exitX + coreLen * 0.45, centerY + coreR * 0.72, exitX - 6, centerY + coreR);
  ctx.closePath();
  ctx.fill();

  // Burner ring ignition flare right at the nozzle lip (peaks mid/end)
  if (midAmt > 0.05) {
    const lipSz = (120 + p * 95) * scale;
    ctx.globalAlpha = 0.35 + midAmt * 0.55;
    ctx.drawImage(sparkSprite, exitX - lipSz * 0.36, centerY - lipSz * 0.5, lipSz, lipSz);
    ctx.globalAlpha = 1;
  }

  // 4. Crisp Shock Diamonds (standing Mach discs strung down the plume!)
  const activeDiamonds = p < 0.28 ? 0 : Math.min(MAX_DIAMONDS, Math.round(((p - 0.24) / 0.72) * MAX_DIAMONDS));
  if (activeDiamonds > 0) {
    const spacing = (coreLen * 0.88) / (MAX_DIAMONDS + 0.55);
    for (let i = 0; i < activeDiamonds; i++) {
      const decay = 1 - i * 0.115;
      const dx = exitX + spacing * (i + 0.72);
      const dw = spacing * 0.48 * decay;
      const dh = coreR * (0.72 * decay);
      const intensity = gsap.utils.clamp(0.25, 1, ((p - 0.25) / 0.5) * decay);

      // Soft cobalt/cyan halo behind each diamond
      const haloSz = Math.max(dw * 3.1, dh * 3.4);
      ctx.globalAlpha = intensity * 0.88;
      ctx.drawImage(diamondSprite, dx - haloSz * 0.5, centerY - haloSz * 0.5, haloSz, haloSz);

      // Crisp geometric Mach diamond standing-wave polygon
      ctx.globalAlpha = intensity;
      ctx.fillStyle = '#e8f9ff';
      ctx.beginPath();
      ctx.moveTo(dx - dw, centerY);
      ctx.lineTo(dx, centerY - dh);
      ctx.lineTo(dx + dw * 0.88, centerY);
      ctx.lineTo(dx, centerY + dh);
      ctx.closePath();
      ctx.fill();

      // Razor bright white compression node core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(dx - dw * 0.48, centerY);
      ctx.lineTo(dx, centerY - dh * 0.42);
      ctx.lineTo(dx + dw * 0.42, centerY);
      ctx.lineTo(dx, centerY + dh * 0.42);
      ctx.closePath();
      ctx.fill();

      // Oblique cyan-violet shockwave chevron edges connecting diamonds
      if (i < activeDiamonds - 1) {
        const nextX = dx + spacing;
        ctx.strokeStyle = `rgba(130, 224, 255, ${(intensity * 0.55).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(dx + dw * 0.65, centerY - dh * 0.2);
        ctx.lineTo(nextX - dw * 0.65, centerY - dh * 0.65);
        ctx.moveTo(dx + dw * 0.65, centerY + dh * 0.2);
        ctx.lineTo(nextX - dw * 0.65, centerY + dh * 0.65);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  // 5. Incandescent ignition sparks & unburned fuel embers streaking aft
  if (p > 0.25) {
    const spAmt = gsap.utils.clamp(0, 1, (p - 0.25) / 0.55);
    for (let i = 0; i < sparkSeeds.length; i++) {
      const s = sparkSeeds[i];
      const f = (s.u + p * 0.85) % 1;
      const sx = exitX + f * plumeLen * 1.08;
      const sy = centerY + s.v * halfR * (1.55 - f * 0.65);
      const sz = s.size * (0.7 + (1 - f) * 0.65) * scale;
      ctx.globalAlpha = spAmt * (1 - f * 0.78) * 0.72;
      ctx.drawImage(sparkSprite, sx - sz * 0.5, sy - sz * 0.5, sz, sz);
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

const state = { p: 0 };

function applyProgress(p) {
  state.p = p;
  const clamped = gsap.utils.clamp(0, 1, p);
  updateNozzle(clamped);
  drawScene(clamped);

  const diamonds = clamped < 0.28 ? 0 : Math.min(MAX_DIAMONDS, Math.round(((clamped - 0.24) / 0.72) * MAX_DIAMONDS));
  const thrust = Math.round(100 + clamped * 62);
  const temp = Math.round(680 + clamped * 1210);
  const npr = (2.8 + clamped * 2.6).toFixed(1);

  els.valThrust.textContent = clamped < 0.22 ? `${thrust}% MIL` : clamped < 0.78 ? `${thrust}% A/B` : `${thrust}% MAX`;
  els.valTemp.textContent = `${temp.toLocaleString()} °C`;
  els.valNpr.textContent = `NPR ${npr}`;
  els.valDiamonds.textContent = String(diamonds);
  gsap.set(els.barFill, { scaleX: clamped });
  els.barPct.textContent = `${Math.round(clamped * 100)}%`;

  if (clamped < 0.34) {
    els.stageText.textContent = 'Stage 01 · Mil Power';
    els.stageDot.style.background = '#59c8ff';
    els.subCopy.textContent = 'Dry mil power: a soft subsonic cone inside narrow petals.';
  } else if (clamped < 0.72) {
    els.stageText.textContent = 'Stage 02 · Light-Off';
    els.stageDot.style.background = '#ff8c2e';
    els.subCopy.textContent = 'Burner ring ignites bright orange as the plume stiffens.';
  } else {
    els.stageText.textContent = 'Stage 03 · Full Reheat';
    els.stageDot.style.background = '#e8f9ff';
    els.subCopy.textContent = 'Zone 5 reheat: six shock diamonds lock down the flame.';
  }
}

resize();
window.addEventListener('resize', () => {
  resize();
  applyProgress(state.p);
});

if (reducedMotion) {
  applyProgress(1);
} else {
  applyProgress(0);
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => applyProgress(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
