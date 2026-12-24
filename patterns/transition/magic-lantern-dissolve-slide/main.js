/**
 * Magic lantern dissolve slide transition.
 *
 * Two side-by-side Victorian brass magic lanterns sit below the linen projection screen.
 * A toothed brass dissolving slider glides across their lenses: as it crosses the centre,
 * both limelight beams shine through drifting smoke and dust motes while Plate I dissolves
 * into Plate II.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DISSOLVE_DURATION = 1.82; // seconds for the brass slider to cross between lanterns
const DUST_COUNT = 120; // floating dust motes illuminated inside the limelight cones
const SMOKE_PUFFS = 18; // soft volumetric smoke wisps drifting across the beams
const LANTERN_SPREAD = 270; // horizontal distance in px between Lantern A and Lantern B lenses
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const slideA = document.querySelector('[data-slide-a]');
const slideB = document.querySelector('[data-slide-b]');
const copyA = slideA.querySelector('.slide-copy');
const copyB = slideB.querySelector('.slide-copy');
const trigger = document.querySelector('[data-trigger]');
const readout = document.querySelector('[data-readout]');
const lampAEl = document.querySelector('[data-lamp-a]');
const lampBEl = document.querySelector('[data-lamp-b]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  mix: 0, // 0 = Lantern A open (Plate I), 1 = Lantern B open (Plate II)
  target: 0,
};

let width = window.innerWidth;
let height = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let activeTween = null;

// Deterministic PRNG for dust motes and smoke wisps
let seed = 1884;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

const motes = Array.from({ length: DUST_COUNT }, () => ({
  u: rand(), // 0..1 along beam width
  v: rand(), // 0..1 from lens up to screen
  r: 0.9 + rand() * 2.1,
  speedX: (rand() - 0.5) * 0.035,
  speedY: -0.012 - rand() * 0.025,
  phase: rand() * Math.PI * 2,
  beam: rand() < 0.5 ? 0 : 1,
}));

const wisps = Array.from({ length: SMOKE_PUFFS }, () => ({
  x: rand(),
  y: 0.44 + rand() * 0.34,
  rx: 52 + rand() * 78,
  ry: 20 + rand() * 34,
  drift: 0.018 + rand() * 0.026,
  phase: rand() * Math.PI * 2,
}));

// Pre-rendered soft radial puff sprite so we never allocate gradients per particle
const puffCanvas = document.createElement('canvas');
puffCanvas.width = 64;
puffCanvas.height = 64;
const pctx = puffCanvas.getContext('2d');
const pGrad = pctx.createRadialGradient(32, 32, 2, 32, 32, 32);
pGrad.addColorStop(0, 'rgba(246, 244, 206, 0.34)');
pGrad.addColorStop(0.5, 'rgba(235, 226, 174, 0.12)');
pGrad.addColorStop(1, 'rgba(235, 226, 174, 0)');
pctx.fillStyle = pGrad;
pctx.fillRect(0, 0, 64, 64);

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
}

function drawLimelightBeam(lensX, lensY, intensity, screenLeft, screenRight, screenBottom, screenTop) {
  if (intensity <= 0.01) return;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Primary volumetric cone rising from the brass lens to the linen screen's bottom edge
  const beamGrad = ctx.createLinearGradient(lensX, lensY, width * 0.5, screenBottom - 12);
  beamGrad.addColorStop(0, `rgba(252, 250, 214, ${(0.58 * intensity).toFixed(3)})`);
  beamGrad.addColorStop(0.55, `rgba(242, 238, 184, ${(0.24 * intensity).toFixed(3)})`);
  beamGrad.addColorStop(0.92, `rgba(232, 224, 168, ${(0.06 * intensity).toFixed(3)})`);
  beamGrad.addColorStop(1, 'rgba(232, 224, 168, 0)');

  ctx.beginPath();
  ctx.moveTo(lensX - 24, lensY);
  ctx.lineTo(lensX + 24, lensY);
  ctx.lineTo(screenRight - 24, screenBottom);
  ctx.lineTo(screenLeft + 24, screenBottom);
  ctx.closePath();
  ctx.fillStyle = beamGrad;
  ctx.fill();

  // Brighter inner limelight core in the dark air gap, fading to zero before the screen edge
  const coreGrad = ctx.createLinearGradient(lensX, lensY, width * 0.5, screenBottom + 4);
  coreGrad.addColorStop(0, `rgba(255, 254, 230, ${(0.64 * intensity).toFixed(3)})`);
  coreGrad.addColorStop(0.6, `rgba(244, 240, 190, ${(0.22 * intensity).toFixed(3)})`);
  coreGrad.addColorStop(1, 'rgba(244, 240, 190, 0)');

  ctx.beginPath();
  ctx.moveTo(lensX - 14, lensY);
  ctx.lineTo(lensX + 14, lensY);
  ctx.lineTo(screenRight - 130, screenBottom + 4);
  ctx.lineTo(screenLeft + 130, screenBottom + 4);
  ctx.closePath();
  ctx.fillStyle = coreGrad;
  ctx.fill();

  // Soft limelight bloom across the screen face
  const glowX = width * 0.5 + (lensX < width * 0.5 ? -80 : 80);
  const glowY = (screenTop + screenBottom) * 0.52;
  const screenGlow = ctx.createRadialGradient(glowX, glowY, 20, glowX, glowY, 360);
  screenGlow.addColorStop(0, `rgba(250, 246, 204, ${(0.11 * intensity).toFixed(3)})`);
  screenGlow.addColorStop(1, 'rgba(250, 246, 204, 0)');
  ctx.fillStyle = screenGlow;
  ctx.fillRect(screenLeft + 10, screenTop, screenRight - screenLeft - 20, screenBottom - screenTop);

  ctx.restore();
}

function drawLantern(cx, baseY, tiltRad, glowIntensity, label) {
  ctx.save();
  ctx.translate(cx, baseY);

  // Mahogany plinth base
  ctx.fillStyle = '#24160c';
  ctx.strokeStyle = 'rgba(201, 154, 62, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-58, 36, 116, 18, 4);
  ctx.fill();
  ctx.stroke();

  // Tilted brass lantern body
  ctx.rotate(tiltRad);

  // Chimney cowl behind lamp house
  const cowlGrad = ctx.createLinearGradient(-28, -28, 28, -28);
  cowlGrad.addColorStop(0, '#4c3511');
  cowlGrad.addColorStop(0.35, '#d9ad52');
  cowlGrad.addColorStop(0.65, '#f2d58a');
  cowlGrad.addColorStop(1, '#5a3f14');
  ctx.fillStyle = cowlGrad;
  ctx.beginPath();
  ctx.roundRect(-22, -6, 44, 42, 6);
  ctx.fill();

  // Lamp housing box
  const bodyGrad = ctx.createLinearGradient(-44, 0, 44, 0);
  bodyGrad.addColorStop(0, '#3a270d');
  bodyGrad.addColorStop(0.28, '#b88830');
  bodyGrad.addColorStop(0.55, '#eccb76');
  bodyGrad.addColorStop(0.82, '#8b631e');
  bodyGrad.addColorStop(1, '#2f1f0a');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-42, -2, 84, 40, 5);
  ctx.fill();
  ctx.strokeStyle = '#140e06';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Brass condenser lens barrel pointing upward toward the screen
  const barrelGrad = ctx.createLinearGradient(-24, -46, 24, -46);
  barrelGrad.addColorStop(0, '#5a3f14');
  barrelGrad.addColorStop(0.35, '#e8c56e');
  barrelGrad.addColorStop(0.6, '#fff0bd');
  barrelGrad.addColorStop(1, '#4c3511');
  ctx.fillStyle = barrelGrad;
  ctx.beginPath();
  ctx.roundRect(-24, -44, 48, 44, 4);
  ctx.fill();

  // Brass focusing rings
  ctx.fillStyle = '#f2d58a';
  ctx.fillRect(-28, -32, 56, 6);
  ctx.fillRect(-26, -14, 52, 5);

  // Glowing limelight glass objective lens at barrel mouth
  ctx.beginPath();
  ctx.ellipse(0, -44, 21, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = glowIntensity > 0.05
    ? `rgba(255, 253, 224, ${(0.3 + 0.7 * glowIntensity).toFixed(3)})`
    : '#1d1811';
  ctx.fill();
  ctx.strokeStyle = '#c99a3e';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Engraved plate label on lantern side
  ctx.fillStyle = '#1b1206';
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 22);

  ctx.restore();
}

function drawDissolvingSlider(centerX, railY, lanternAX, lanternBX, mix) {
  // Horizontal brass rack-and-pinion guide bar spanning both lanterns
  const railLeft = lanternAX - 76;
  const railRight = lanternBX + 76;

  ctx.save();
  // Guide rods
  ctx.strokeStyle = '#8b631e';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(railLeft, railY);
  ctx.lineTo(railRight, railY);
  ctx.stroke();

  ctx.strokeStyle = '#f2d58a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(railLeft, railY - 1);
  ctx.lineTo(railRight, railY - 1);
  ctx.stroke();

  // End brass stanchions
  for (const x of [railLeft, railRight]) {
    ctx.fillStyle = '#c99a3e';
    ctx.beginPath();
    ctx.arc(x, railY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#171108';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Sliding brass shutter comb: covers Lantern B at mix=0, crosses centre at mix=0.5, covers Lantern A at mix=1
  const sliderX = lanternBX + (lanternAX - lanternBX) * mix;
  const plateW = 92;
  const plateH = 26;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;

  const sGrad = ctx.createLinearGradient(sliderX - plateW * 0.5, railY - 14, sliderX + plateW * 0.5, railY + 14);
  sGrad.addColorStop(0, '#785519');
  sGrad.addColorStop(0.28, '#e3ba60');
  sGrad.addColorStop(0.52, '#fff0bc');
  sGrad.addColorStop(0.78, '#b88830');
  sGrad.addColorStop(1, '#5e4110');

  ctx.fillStyle = sGrad;
  ctx.beginPath();
  ctx.roundRect(sliderX - plateW * 0.5, railY - plateH * 0.5, plateW, plateH, 5);
  ctx.fill();
  ctx.strokeStyle = '#1b1207';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Classic Victorian comb teeth on both sides of the brass shutter
  ctx.fillStyle = '#d4a64a';
  for (let i = -2; i <= 2; i++) {
    const ty = railY + i * 4.5;
    ctx.beginPath();
    ctx.moveTo(sliderX - plateW * 0.5, ty - 1.5);
    ctx.lineTo(sliderX - plateW * 0.5 - 12, ty);
    ctx.lineTo(sliderX - plateW * 0.5, ty + 1.5);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(sliderX + plateW * 0.5, ty - 1.5);
    ctx.lineTo(sliderX + plateW * 0.5 + 12, ty);
    ctx.lineTo(sliderX + plateW * 0.5, ty + 1.5);
    ctx.fill();
  }

  // Knurled central thumb knob
  ctx.beginPath();
  ctx.arc(sliderX, railY, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#241709';
  ctx.fill();
  ctx.strokeStyle = '#f2d58a';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function render(nowMs) {
  const t = nowMs / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const screenW = Math.min(940, width - 96);
  const screenLeft = (width - screenW) * 0.5;
  const screenRight = screenLeft + screenW;
  const screenTop = 66;
  const screenBottom = 472;

  const baseY = Math.min(height - 96, 616);
  const halfSpread = Math.min(LANTERN_SPREAD * 0.5, width * 0.14);
  const lanternAX = width * 0.5 - halfSpread;
  const lanternBX = width * 0.5 + halfSpread;
  const lensAY = baseY - 42;
  const lensBY = baseY - 42;

  const lampA = 1 - state.mix;
  const lampB = state.mix;

  // Sync DOM slides and gauges (cross-dissolve artwork across 0..1, hand off copy cleanly mid-pass)
  slideA.style.opacity = lampA.toFixed(3);
  slideB.style.opacity = lampB.toFixed(3);
  const copyAlphaA = Math.max(0, Math.min(1, 1 - state.mix * 2.1));
  const copyAlphaB = Math.max(0, Math.min(1, (state.mix - 0.42) * 2.1));
  copyA.style.opacity = copyAlphaA.toFixed(3);
  copyB.style.opacity = copyAlphaB.toFixed(3);
  lampAEl.textContent = `${String(Math.round(lampA * 100)).padStart(3, '0')}%`;
  lampBEl.textContent = `${String(Math.round(lampB * 100)).padStart(3, '0')}%`;

  const pct = String(Math.round(state.mix * 100)).padStart(2, '0');
  const activeName = state.mix < 0.15 ? 'Lantern A' : state.mix > 0.85 ? 'Lantern B' : 'Crossing';
  readout.textContent = `${pct}% · ${activeName}`;

  // 1. Volumetric limelight cones
  drawLimelightBeam(lanternAX + 8, lensAY, lampA, screenLeft, screenRight, screenBottom, screenTop);
  drawLimelightBeam(lanternBX - 8, lensBY, lampB, screenLeft, screenRight, screenBottom, screenTop);

  // 2. Drifting limelight smoke wisps in the air gap & lower screen edge
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < wisps.length; i++) {
    const w = wisps[i];
    const wx = ((w.x + t * w.drift) % 1.2 - 0.1) * width;
    const wy = w.y * height + Math.sin(t * 0.7 + w.phase) * 14;
    // Illuminate smoke only where an active beam crosses
    const distA = Math.abs(wx - (lanternAX + (width * 0.5 - lanternAX) * 0.4));
    const distB = Math.abs(wx - (lanternBX + (width * 0.5 - lanternBX) * 0.4));
    const litA = Math.max(0, 1 - distA / 260) * lampA;
    const litB = Math.max(0, 1 - distB / 260) * lampB;
    const alpha = Math.min(0.65, (litA + litB) * 0.55);
    if (alpha > 0.02) {
      ctx.globalAlpha = alpha;
      ctx.drawImage(puffCanvas, wx - w.rx, wy - w.ry, w.rx * 2, w.ry * 2);
    }
  }
  ctx.restore();

  // 3. Glowing dust motes drifting inside each active beam
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const intensity = m.beam === 0 ? lampA : lampB;
    if (intensity <= 0.03) continue;

    const v = ((m.v + t * m.speedY) % 1 + 1) % 1;
    const u = ((m.u + t * m.speedX + Math.sin(t * 0.8 + m.phase) * 0.02) % 1 + 1) % 1;
    const lensX = m.beam === 0 ? lanternAX + 8 : lanternBX - 8;
    const topLeft = screenLeft + 80;
    const topRight = screenRight - 80;

    const xMin = lensX - 18 + (topLeft - (lensX - 18)) * v;
    const xMax = lensX + 18 + (topRight - (lensX + 18)) * v;
    const mx = xMin + (xMax - xMin) * u;
    const my = lensAY - (lensAY - (screenBottom - 160)) * v;
    const twinkle = 0.45 + 0.55 * Math.sin(t * 2.2 + m.phase);

    ctx.fillStyle = `rgba(255, 252, 218, ${(intensity * twinkle * 0.78).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mx, my, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 4. Two side-by-side Victorian brass magic lanterns
  drawLantern(lanternAX, baseY, 0.14, lampA, 'LANTERN A');
  drawLantern(lanternBX, baseY, -0.14, lampB, 'LANTERN B');

  // 5. Brass dissolving slider bar crossing in front of both lenses
  drawDissolvingSlider(width * 0.5, lensAY - 8, lanternAX + 6, lanternBX - 6, state.mix);

  if (!reduced) {
    requestAnimationFrame(render);
  }
}

function toggleDissolve() {
  if (activeTween) activeTween.kill();
  const next = state.target === 0 ? 1 : 0;
  state.target = next;

  if (reduced) {
    state.mix = next;
    trigger.textContent = next === 1 ? 'Return to Plate I' : 'Slide brass dissolver';
    render(performance.now());
    return;
  }

  activeTween = gsap.to(state, {
    mix: next,
    duration: DISSOLVE_DURATION,
    ease: 'power2.inOut',
    onComplete() {
      trigger.textContent = next === 1 ? 'Return to Plate I' : 'Slide brass dissolver';
    },
  });
}

trigger.addEventListener('click', toggleDissolve);
window.addEventListener('resize', () => {
  resize();
  if (reduced) render(performance.now());
});

resize();
render(performance.now());
