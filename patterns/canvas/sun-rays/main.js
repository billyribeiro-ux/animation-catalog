/**
 * Crepuscular sun rays (volumetric god-rays) streaming from an upper-left solar origin.
 *
 * Pre-baked tapered ray shafts, solar corona and dust mote sprites are composited additively
 * so the render loop allocates nothing. Multi-harmonic drifting occluder waves modulate each
 * angular shaft's intensity and width as a pure function of wall-clock time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RAY_COUNT = 26; // volumetric shafts spanning the fan from the solar origin
const SUN_X = 0.12; // sun origin X as fraction of viewport width
const SUN_Y = -0.08; // sun origin Y as fraction of viewport height (just above canopy edge)
const OCCLUDER_SPEED = 0.52; // speed at which cloud/canopy gaps drift across the shafts
const SWEEP_SPEED = 0.34; // slow drift of the ray fan angle
const MOTE_COUNT = 115; // sunlit airborne dust motes drifting through the shafts
const RAY_INTENSITY = 0.56; // peak additive opacity of an unobstructed golden shaft
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

// Pre-bake a soft tapered vertical beam sprite (wide fan fading smoothly in X and Y).
function makeShaftSprite(w, h) {
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');

  // Horizontal Gaussian-like soft edge profile
  const gX = octx.createLinearGradient(0, 0, w, 0);
  gX.addColorStop(0, 'rgba(255, 206, 118, 0)');
  gX.addColorStop(0.24, 'rgba(255, 214, 132, 0.22)');
  gX.addColorStop(0.5, 'rgba(255, 236, 184, 0.85)');
  gX.addColorStop(0.76, 'rgba(255, 214, 132, 0.22)');
  gX.addColorStop(1, 'rgba(255, 206, 118, 0)');
  octx.fillStyle = gX;
  octx.fillRect(0, 0, w, h);

  // Longitudinal atmospheric attenuation from bright source to soft tail
  octx.globalCompositeOperation = 'destination-in';
  const gY = octx.createLinearGradient(0, 0, 0, h);
  gY.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
  gY.addColorStop(0.22, 'rgba(0, 0, 0, 0.82)');
  gY.addColorStop(0.62, 'rgba(0, 0, 0, 0.36)');
  gY.addColorStop(0.92, 'rgba(0, 0, 0, 0.06)');
  gY.addColorStop(1, 'rgba(0, 0, 0, 0)');
  octx.fillStyle = gY;
  octx.fillRect(0, 0, w, h);

  // Subtle widening cone mask
  octx.globalCompositeOperation = 'destination-in';
  octx.fillStyle = '#000';
  octx.beginPath();
  octx.moveTo(w * 0.42, 0);
  octx.lineTo(w * 0.58, 0);
  octx.lineTo(w, h);
  octx.lineTo(0, h);
  octx.closePath();
  octx.fill();

  return off;
}

function makeRadialSprite(size, stops) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const r = size * 0.5;
  const g = octx.createRadialGradient(r, r, 0, r, r, r);
  for (const [o, c] of stops) g.addColorStop(o, c);
  octx.fillStyle = g;
  octx.fillRect(0, 0, size, size);
  return off;
}

const SHAFT_SPRITE = makeShaftSprite(160, 512);
const CORONA_SPRITE = makeRadialSprite(320, [
  [0, 'rgba(255, 248, 224, 0.95)'],
  [0.18, 'rgba(255, 224, 152, 0.62)'],
  [0.48, 'rgba(255, 184, 92, 0.2)'],
  [1, 'rgba(255, 165, 70, 0)'],
]);
const MOTE_SPRITE = makeRadialSprite(32, [
  [0, 'rgba(255, 246, 214, 1)'],
  [0.4, 'rgba(255, 218, 138, 0.5)'],
  [1, 'rgba(255, 190, 96, 0)'],
]);

// Deterministic rays distributed across the fan angle pointing down-right
const rays = Array.from({ length: RAY_COUNT }, (_, i) => {
  const u = i / (RAY_COUNT - 1);
  return {
    u,
    baseAngle: -0.64 + u * 1.18, // radians relative to straight-down (+Y)
    widthScale: 0.65 + ((i * 37) % 100) / 110,
    lengthScale: 0.85 + ((i * 53) % 100) / 280,
    phase: i * 1.13,
  };
});

// Floating backlit dust motes
const motes = Array.from({ length: MOTE_COUNT }, (_, i) => ({
  x0: ((i * 61.7 + 9) % 100) / 100,
  y0: ((i * 37.3 + 17) % 100) / 100,
  vx: 0.012 + ((i * 19) % 23) * 0.0011,
  vy: -0.009 + ((i * 29) % 19) * 0.0012,
  size: 2.2 + (i % 5) * 1.45,
  phase: i * 0.87,
}));

// Evaluate drifting canopy/cloud transmission at angular coordinate `a` and time `t`.
function canopyGap(a, t) {
  const w1 = Math.sin(a * 5.2 - t * OCCLUDER_SPEED * 1.4);
  const w2 = Math.sin(a * 11.4 + t * OCCLUDER_SPEED * 0.9 + 1.4) * 0.65;
  const w3 = Math.sin(a * 19.0 - t * OCCLUDER_SPEED * 2.1 + 3.1) * 0.35;
  const raw = (w1 + w2 + w3) * 0.5 + 0.5;
  // Sharpen bright breaks between dark canopy shadows
  const clamped = Math.max(0, Math.min(1, raw));
  return clamped * clamped * (3 - 2 * clamped);
}

function drawRidge(yBase, amp, freq, phase, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, height);
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = u * width;
    const y =
      yBase -
      Math.sin(u * freq + phase) * amp -
      Math.sin(u * freq * 2.3 + phase * 1.7) * (amp * 0.38);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
}

function render(t) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, width, height);

  // Subtle distant ridge silhouettes for atmospheric depth
  drawRidge(height * 0.84, 34, 4.2, 0.7, 'rgba(13, 30, 31, 0.65)');
  drawRidge(height * 0.93, 24, 6.4, 2.3, 'rgba(8, 19, 20, 0.88)');

  const sunX = width * SUN_X + Math.sin(t * 0.25) * 18;
  const sunY = height * SUN_Y;
  const diag = Math.hypot(width, height);
  const fanShift = Math.sin(t * SWEEP_SPEED) * 0.09;

  ctx.globalCompositeOperation = 'lighter';

  // Warm solar corona blooming behind the upper-left canopy edge
  const coronaSize = Math.min(width, height) * 1.05;
  ctx.globalAlpha = 0.72 + 0.08 * Math.sin(t * 0.9);
  ctx.drawImage(
    CORONA_SPRITE,
    sunX - coronaSize * 0.5,
    sunY - coronaSize * 0.42,
    coronaSize,
    coronaSize
  );

  // Volumetric crepuscular shafts fanning downward-right from the sun origin
  for (let i = 0; i < rays.length; i++) {
    const r = rays[i];
    const angle = r.baseAngle + fanShift + Math.sin(t * 0.42 + r.phase) * 0.035;
    const transmission = canopyGap(angle, t);
    const alpha = (0.08 + transmission * 0.92) * RAY_INTENSITY;
    if (alpha < 0.04) continue;

    const beamLen = diag * (0.86 + transmission * 0.28) * r.lengthScale;
    const beamW = width * 0.145 * r.widthScale * (0.72 + transmission * 0.52);

    ctx.save();
    ctx.translate(sunX, sunY);
    // Shaft sprite points straight down (+Y), so rotating by -angle fans it across rightwards
    ctx.rotate(-angle);
    ctx.globalAlpha = alpha;
    ctx.drawImage(SHAFT_SPRITE, -beamW * 0.5, 0, beamW, beamLen);
    ctx.restore();
  }

  // Suspended sunlit dust motes that flare brighter when inside an illuminated ray shaft
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const mx = (((m.x0 + t * m.vx) % 1) + 1) % 1;
    const my = (((m.y0 + t * m.vy + Math.sin(t * 0.9 + m.phase) * 0.015) % 1) + 1) % 1;
    const px = mx * width;
    const py = my * height;

    const dx = px - sunX;
    const dy = py - sunY;
    const moteAngle = Math.atan2(dx, dy); // matches shaft angle convention relative to +Y
    const inBeam = canopyGap(moteAngle, t);
    const twinkle = 0.55 + 0.45 * Math.sin(t * 2.4 + m.phase);
    const alpha = (0.14 + inBeam * 0.86) * twinkle;
    const sz = m.size * (0.85 + inBeam * 0.55);

    ctx.globalAlpha = alpha;
    ctx.drawImage(MOTE_SPRITE, px - sz * 0.5, py - sz * 0.5, sz, sz);
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

layout();
render(0);

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
