/**
 * Gear Epicycloid Spindle.
 *
 * Pre-renders procedural interlocking involute-style sun and planetary gears onto offscreen
 * canvases, orbits the planetary wheel around the fixed sun wheel with exact tooth meshing,
 * and traces a glowing multi-pass epitrochoid curve from an extended stylus spindle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SUN_TEETH = 40; // teeth on the central fixed sun wheel
const PLANET_TEETH = 16; // teeth on the orbiting planet wheel (40:16 = 5:2 -> 5 lobes)
const ORBIT_SPEED = 0.72; // carrier angular speed in radians per second
const ARM_RATIO = 1.28; // stylus offset as a multiple of the planet pitch radius
const TRAIL_SPAN = Math.PI * 3.75; // angular length of glowing curve retained behind nib
const TRAIL_SAMPLES = 420; // polyline resolution along the glowing epicycloid
const WARMUP = 3.4; // seconds already traced on initial render
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const orbitEl = document.querySelector('[data-orbit]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-rendered warm spark sprite for the glowing stylus nib.
const nibGlow = document.createElement('canvas');
nibGlow.width = 64;
nibGlow.height = 64;
const nCtx = nibGlow.getContext('2d');
const nGrad = nCtx.createRadialGradient(32, 32, 1, 32, 32, 32);
nGrad.addColorStop(0, 'rgba(255, 250, 224, 1)');
nGrad.addColorStop(0.25, 'rgba(255, 165, 86, 0.72)');
nGrad.addColorStop(0.6, 'rgba(255, 88, 42, 0.22)');
nGrad.addColorStop(1, 'rgba(255, 88, 42, 0)');
nCtx.fillStyle = nGrad;
nCtx.fillRect(0, 0, 64, 64);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let rSun = 100;
let rPlanet = 40;
let armLen = 52;
let sunSprite = null;
let planetSprite = null;
let sunSize = 1;
let planetSize = 1;

function buildGearSprite(teeth, pitchR, fillA, fillB, strokeColor, spokes) {
  const addendum = (pitchR * Math.PI) / teeth * 0.34;
  const dedendum = addendum * 1.18;
  const outerR = pitchR + addendum;
  const rootR = pitchR - dedendum;
  const pad = 10;
  const dim = Math.ceil((outerR + pad) * 2 * DPR);
  const off = document.createElement('canvas');
  off.width = dim;
  off.height = dim;
  const g = off.getContext('2d');
  const c = dim * 0.5;

  g.save();
  g.scale(DPR, DPR);
  const lc = c / DPR;

  // Trace gear perimeter with trapezoidal teeth.
  const step = (Math.PI * 2) / teeth;
  g.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.16;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.66;
    const a4 = a0 + step * 0.84;
    const p0x = lc + Math.cos(a0) * rootR;
    const p0y = lc + Math.sin(a0) * rootR;
    if (i === 0) g.moveTo(p0x, p0y);
    else g.lineTo(p0x, p0y);
    g.lineTo(lc + Math.cos(a1) * rootR, lc + Math.sin(a1) * rootR);
    g.lineTo(lc + Math.cos(a2) * outerR, lc + Math.sin(a2) * outerR);
    g.lineTo(lc + Math.cos(a3) * outerR, lc + Math.sin(a3) * outerR);
    g.lineTo(lc + Math.cos(a4) * rootR, lc + Math.sin(a4) * rootR);
  }
  g.closePath();

  // Metallic radial sheen.
  const grad = g.createLinearGradient(lc - outerR, lc - outerR, lc + outerR, lc + outerR);
  grad.addColorStop(0, fillA);
  grad.addColorStop(0.55, fillB);
  grad.addColorStop(1, fillA);
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = strokeColor;
  g.lineWidth = 1.3;
  g.stroke();

  // Cut out spoke windows using destination-out.
  const rimInner = rootR * 0.78;
  const hubOuter = rootR * 0.33;
  if (rimInner > hubOuter + 6) {
    g.globalCompositeOperation = 'destination-out';
    const spokeGap = (Math.PI * 2) / spokes;
    const padAng = 0.16;
    for (let i = 0; i < spokes; i++) {
      const sa = i * spokeGap + padAng;
      const ea = (i + 1) * spokeGap - padAng;
      g.beginPath();
      g.arc(lc, lc, rimInner, sa, ea);
      g.arc(lc, lc, hubOuter, ea, sa, true);
      g.closePath();
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';

    // Outline inner rim and hub rings.
    g.strokeStyle = strokeColor;
    g.lineWidth = 1.1;
    g.beginPath();
    g.arc(lc, lc, rimInner, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(lc, lc, hubOuter, 0, Math.PI * 2);
    g.stroke();
  }

  // Pitch circle hairline + center bore.
  g.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  g.setLineDash([3, 4]);
  g.beginPath();
  g.arc(lc, lc, pitchR, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);

  g.fillStyle = '#0b111c';
  g.beginPath();
  g.arc(lc, lc, Math.max(4, rootR * 0.12), 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = strokeColor;
  g.lineWidth = 1.2;
  g.stroke();

  g.restore();
  return { canvas: off, size: dim / DPR };
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  cx = side ? width * 0.65 : width * 0.5;
  cy = side ? height * 0.51 : height * 0.58;

  const maxOuter = Math.min(width * (side ? 0.33 : 0.44), height * 0.43);
  const ratio = PLANET_TEETH / SUN_TEETH;
  // Total extent = rSun + rPlanet * (1 + ARM_RATIO)
  rSun = maxOuter / (1 + ratio * (1 + ARM_RATIO));
  rPlanet = rSun * ratio;
  armLen = rPlanet * ARM_RATIO;

  const sunBuilt = buildGearSprite(SUN_TEETH, rSun, '#d8aa5b', '#87622b', 'rgba(255, 228, 170, 0.55)', 6);
  sunSprite = sunBuilt.canvas;
  sunSize = sunBuilt.size;

  const planetBuilt = buildGearSprite(PLANET_TEETH, rPlanet, '#a6bdd8', '#536882', 'rgba(220, 236, 255, 0.62)', 4);
  planetSprite = planetBuilt.canvas;
  planetSize = planetBuilt.size;
}

const traceX = new Float32Array(TRAIL_SAMPLES + 1);
const traceY = new Float32Array(TRAIL_SAMPLES + 1);

function epicycloidPoint(theta, out) {
  const orbitR = rSun + rPlanet;
  const spin = theta * (1 + SUN_TEETH / PLANET_TEETH);
  out.x = cx + Math.cos(theta) * orbitR + Math.cos(spin) * armLen;
  out.y = cy + Math.sin(theta) * orbitR + Math.sin(spin) * armLen;
}

const ptScratch = { x: 0, y: 0 };

function render(now) {
  const t = now + WARMUP;
  const theta = t * ORBIT_SPEED;
  const deg = (((theta * 180) / Math.PI) % 360 + 360) % 360;
  orbitEl.textContent = `${String(Math.round(deg)).padStart(3, '0')}°`;

  // Deep Prussian drafting blueprint background.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0b111c';
  ctx.fillRect(0, 0, width, height);

  // Blueprint drafting grid and concentric polar reticle.
  const gridStep = 44;
  ctx.strokeStyle = 'rgba(130, 168, 220, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = (cx % gridStep); gx < width; gx += gridStep) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
  }
  for (let gy = (cy % gridStep); gy < height; gy += gridStep) {
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
  }
  ctx.stroke();

  // Concentric construction circles.
  ctx.strokeStyle = 'rgba(165, 198, 240, 0.1)';
  ctx.setLineDash([4, 6]);
  for (const r of [rSun + rPlanet, rSun + rPlanet + armLen]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Draw fixed sun gear.
  ctx.drawImage(sunSprite, cx - sunSize * 0.5, cy - sunSize * 0.5, sunSize, sunSize);

  // Orbiting planet gear position and exact meshing rotation.
  const orbitR = rSun + rPlanet;
  const px = cx + Math.cos(theta) * orbitR;
  const py = cy + Math.sin(theta) * orbitR;
  const planetSpin = theta * (1 + SUN_TEETH / PLANET_TEETH) + Math.PI / PLANET_TEETH;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(planetSpin);
  ctx.drawImage(planetSprite, -planetSize * 0.5, -planetSize * 0.5, planetSize, planetSize);
  ctx.restore();

  // Articulated carrier arm connecting sun center to planet hub.
  ctx.save();
  ctx.strokeStyle = 'rgba(218, 178, 108, 0.58)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(px, py);
  ctx.stroke();

  ctx.strokeStyle = '#182234';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(px, py);
  ctx.stroke();

  // Brass center pin & planet hub pin.
  for (const [hx, hy, hr] of [[cx, cy, 7], [px, py, 5.5]]) {
    ctx.fillStyle = '#e5be78';
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b111c';
    ctx.beginPath();
    ctx.arc(hx, hy, hr * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Sample the epicycloid curve up to the current angle.
  const startTheta = Math.max(0, theta - TRAIL_SPAN);
  const span = Math.max(0.01, theta - startTheta);
  for (let i = 0; i <= TRAIL_SAMPLES; i++) {
    const a = startTheta + (i / TRAIL_SAMPLES) * span;
    epicycloidPoint(a, ptScratch);
    traceX[i] = ptScratch.x;
    traceY[i] = ptScratch.y;
  }

  // Draw glowing epicycloid in fading bands for smooth incandescent luminance without shadowBlur.
  const bands = 10;
  const segPerBand = Math.floor(TRAIL_SAMPLES / bands);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (let b = 0; b < bands; b++) {
    const i0 = b * segPerBand;
    const i1 = b === bands - 1 ? TRAIL_SAMPLES : (b + 1) * segPerBand;
    const strength = (b + 1) / bands;

    ctx.beginPath();
    ctx.moveTo(traceX[i0], traceY[i0]);
    for (let i = i0 + 1; i <= i1; i++) {
      ctx.lineTo(traceX[i], traceY[i]);
    }

    // Outer warm coral aura.
    ctx.strokeStyle = `rgba(255, 102, 54, ${(0.06 + strength * 0.24).toFixed(3)})`;
    ctx.lineWidth = 6.5 * (0.5 + strength * 0.65);
    ctx.stroke();

    // Crisp hot amber-gold filament core.
    ctx.strokeStyle = `rgba(255, 212, 138, ${(0.12 + strength * 0.85).toFixed(3)})`;
    ctx.lineWidth = 1.8 * (0.65 + strength * 0.55);
    ctx.stroke();
  }
  ctx.restore();

  // Stylus spindle arm from planet hub to glowing nib.
  const nibX = traceX[TRAIL_SAMPLES];
  const nibY = traceY[TRAIL_SAMPLES];
  ctx.strokeStyle = '#f2cc84';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(nibX, nibY);
  ctx.stroke();

  // Luminous nib bloom.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(nibGlow, nibX - 24, nibY - 24, 48, 48);
  ctx.restore();
  ctx.fillStyle = '#fff8dc';
  ctx.beginPath();
  ctx.arc(nibX, nibY, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
