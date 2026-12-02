/**
 * Snow globe swirl.
 *
 * Projects a 3D spherical cloud of snowflakes inside a hand-drawn glass dome over a
 * miniature alpine valley and turned walnut base. A swirling vortex field with rhythmic
 * convective gusts keeps the snow tumbling across the dome, while pointer movement adds
 * rotational impulse. Snowflakes blit a pre-baked soft glow sprite for smooth software rendering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FLAKE_COUNT = 560; // snowflakes suspended in the dome
const SWIRL_SPEED = 2.9; // base angular swirl velocity in rad/s
const GUST_PERIOD = 3.2; // seconds between upward convective swirl gusts
const GRAVITY = 0.14; // gentle normalized settling speed inside glycerin
const WARMUP_SECONDS = 2.0; // seconds simulated before the initial capture
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let cx = 820;
let cy = 330;
let radius = 235;
let simTime = 0;
let userSpin = 0;

let seed = 8821;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-bake soft snowflake sprite once to avoid per-flake gradients.
const flakeSprite = document.createElement('canvas');
flakeSprite.width = 24;
flakeSprite.height = 24;
{
  const g = flakeSprite.getContext('2d');
  const grad = g.createRadialGradient(12, 12, 1, 12, 12, 11);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.45, 'rgba(232, 244, 255, 0.82)');
  grad.addColorStop(1, 'rgba(200, 228, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 24, 24);
}

// Pre-bake static interior diorama + base + glass overlay on layout for crisp speed.
const interiorCanvas = document.createElement('canvas');
const interiorCtx = interiorCanvas.getContext('2d');
const glassCanvas = document.createElement('canvas');
const glassCtx = glassCanvas.getContext('2d');

const flakes = [];
function initFlakes() {
  flakes.length = 0;
  for (let i = 0; i < FLAKE_COUNT; i++) {
    // Random point inside unit sphere.
    const u = rand();
    const v = rand();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const rr = Math.cbrt(rand()) * 0.92;
    flakes.push({
      x: rr * Math.sin(phi) * Math.cos(theta),
      y: rr * Math.cos(phi),
      z: rr * Math.sin(phi) * Math.sin(theta),
      vx: 0,
      vy: 0,
      vz: 0,
      size: 2.0 + rand() * 4.4,
      phase: rand() * Math.PI * 2,
      spinBias: 0.72 + rand() * 0.6,
    });
  }
}

function drawPine(g, x, y, h, w, shade) {
  g.fillStyle = shade;
  for (let tier = 0; tier < 3; tier++) {
    const ty = y - h * (0.28 + tier * 0.25);
    const tw = w * (1 - tier * 0.23);
    const th = h * 0.42;
    g.beginPath();
    g.moveTo(x, ty - th);
    g.lineTo(x - tw * 0.5, ty);
    g.lineTo(x + tw * 0.5, ty);
    g.closePath();
    g.fill();

    // Snow cap on each pine bough.
    g.fillStyle = 'rgba(232, 242, 252, 0.82)';
    g.beginPath();
    g.moveTo(x, ty - th);
    g.lineTo(x - tw * 0.22, ty - th * 0.54);
    g.lineTo(x + tw * 0.22, ty - th * 0.54);
    g.closePath();
    g.fill();
    g.fillStyle = shade;
  }
}

function paintStaticLayers() {
  const dim = Math.ceil(radius * 2 + 8);
  interiorCanvas.width = dim;
  interiorCanvas.height = dim;
  glassCanvas.width = dim;
  glassCanvas.height = dim;

  const ic = interiorCtx;
  const gc = glassCtx;
  const mid = dim * 0.5;
  const r = radius;

  // --- Interior Diorama ---
  ic.save();
  ic.beginPath();
  ic.arc(mid, mid, r, 0, Math.PI * 2);
  ic.clip();

  // Deep alpine twilight sky inside the globe.
  const sky = ic.createLinearGradient(mid, mid - r, mid, mid + r);
  sky.addColorStop(0, '#0c1b30');
  sky.addColorStop(0.45, '#193554');
  sky.addColorStop(0.75, '#2b557c');
  sky.addColorStop(1, '#1c324a');
  ic.fillStyle = sky;
  ic.fillRect(0, 0, dim, dim);

  // Soft moonlight halo and crisp crescent moon.
  const moonX = mid + r * 0.36;
  const moonY = mid - r * 0.46;
  const halo = ic.createRadialGradient(moonX, moonY, 2, moonX, moonY, r * 0.42);
  halo.addColorStop(0, 'rgba(218, 238, 255, 0.45)');
  halo.addColorStop(1, 'rgba(218, 238, 255, 0)');
  ic.fillStyle = halo;
  ic.fillRect(0, 0, dim, dim);

  ic.fillStyle = '#edf5ff';
  ic.beginPath();
  ic.arc(moonX, moonY, r * 0.085, 0, Math.PI * 2);
  ic.fill();
  ic.fillStyle = '#122844';
  ic.beginPath();
  ic.arc(moonX - r * 0.032, moonY - r * 0.015, r * 0.075, 0, Math.PI * 2);
  ic.fill();

  // Distant mountain range silhouettes.
  ic.fillStyle = '#1f4162';
  ic.beginPath();
  ic.moveTo(mid - r, mid + r * 0.36);
  ic.lineTo(mid - r * 0.56, mid - r * 0.14);
  ic.lineTo(mid - r * 0.22, mid + r * 0.14);
  ic.lineTo(mid + r * 0.14, mid - r * 0.24);
  ic.lineTo(mid + r * 0.52, mid + r * 0.08);
  ic.lineTo(mid + r * 0.82, mid - r * 0.08);
  ic.lineTo(mid + r, mid + r * 0.36);
  ic.closePath();
  ic.fill();

  // Snow-dusted ridges on the peaks.
  ic.fillStyle = 'rgba(216, 232, 246, 0.55)';
  ic.beginPath();
  ic.moveTo(mid + r * 0.14, mid - r * 0.24);
  ic.lineTo(mid + r * 0.04, mid - r * 0.08);
  ic.lineTo(mid + r * 0.16, mid - r * 0.11);
  ic.lineTo(mid + r * 0.27, mid - r * 0.06);
  ic.closePath();
  ic.fill();

  // Rolling snow hills in the foreground.
  const hillBack = ic.createLinearGradient(mid, mid + r * 0.22, mid, mid + r);
  hillBack.addColorStop(0, '#c8dceb');
  hillBack.addColorStop(1, '#8fb0ca');
  ic.fillStyle = hillBack;
  ic.beginPath();
  ic.ellipse(mid - r * 0.28, mid + r * 0.62, r * 0.82, r * 0.42, 0, 0, Math.PI * 2);
  ic.fill();

  const hillFront = ic.createLinearGradient(mid, mid + r * 0.28, mid, mid + r);
  hillFront.addColorStop(0, '#eef5fa');
  hillFront.addColorStop(0.65, '#d5e4f0');
  hillFront.addColorStop(1, '#a7c2d8');
  ic.fillStyle = hillFront;
  ic.beginPath();
  ic.ellipse(mid + r * 0.12, mid + r * 0.72, r * 0.98, r * 0.44, 0, 0, Math.PI * 2);
  ic.fill();

  // Alpine pines around the chalet.
  drawPine(ic, mid - r * 0.54, mid + r * 0.44, r * 0.36, r * 0.20, '#163547');
  drawPine(ic, mid - r * 0.34, mid + r * 0.48, r * 0.44, r * 0.24, '#1b4355');
  drawPine(ic, mid + r * 0.48, mid + r * 0.46, r * 0.42, r * 0.23, '#173a4c');
  drawPine(ic, mid + r * 0.65, mid + r * 0.52, r * 0.32, r * 0.18, '#132e3f');

  // Cozy miniature wooden cabin with glowing windows.
  const cabinX = mid + r * 0.04;
  const cabinY = mid + r * 0.46;
  const cw = r * 0.30;
  const ch = r * 0.20;
  ic.fillStyle = '#4c3224';
  ic.fillRect(cabinX - cw * 0.5, cabinY - ch, cw, ch);
  // Warm window glow spilled onto the snow.
  const spill = ic.createRadialGradient(cabinX, cabinY - ch * 0.35, 2, cabinX, cabinY + ch * 0.2, r * 0.34);
  spill.addColorStop(0, 'rgba(255, 198, 102, 0.45)');
  spill.addColorStop(1, 'rgba(255, 198, 102, 0)');
  ic.fillStyle = spill;
  ic.fillRect(cabinX - r * 0.35, cabinY - ch, r * 0.7, r * 0.55);

  // Steep snowy roof & chimney.
  ic.fillStyle = '#362218';
  ic.fillRect(cabinX + cw * 0.16, cabinY - ch * 1.65, cw * 0.14, ch * 0.5);
  ic.fillStyle = '#f2f7fb';
  ic.beginPath();
  ic.moveTo(cabinX, cabinY - ch * 1.68);
  ic.lineTo(cabinX - cw * 0.64, cabinY - ch * 0.86);
  ic.lineTo(cabinX + cw * 0.64, cabinY - ch * 0.86);
  ic.closePath();
  ic.fill();

  // Glowing golden cabin windows.
  ic.fillStyle = '#ffd178';
  ic.fillRect(cabinX - cw * 0.32, cabinY - ch * 0.66, cw * 0.22, ch * 0.32);
  ic.fillRect(cabinX + cw * 0.10, cabinY - ch * 0.66, cw * 0.22, ch * 0.32);

  ic.restore();

  // --- Glass Specular Overlay ---
  gc.save();
  gc.beginPath();
  gc.arc(mid, mid, r, 0, Math.PI * 2);
  gc.clip();

  // Spherical edge shading for glass thickness.
  const rim = gc.createRadialGradient(mid - r * 0.12, mid - r * 0.12, r * 0.62, mid, mid, r);
  rim.addColorStop(0, 'rgba(255, 255, 255, 0)');
  rim.addColorStop(0.84, 'rgba(18, 36, 56, 0.18)');
  rim.addColorStop(0.95, 'rgba(218, 238, 255, 0.35)');
  rim.addColorStop(1, 'rgba(16, 30, 46, 0.42)');
  gc.fillStyle = rim;
  gc.fillRect(0, 0, dim, dim);

  // Crisp upper-left crescent specular highlight.
  gc.save();
  gc.translate(mid - r * 0.44, mid - r * 0.44);
  gc.rotate(-0.78);
  const spec = gc.createLinearGradient(0, -r * 0.12, 0, r * 0.14);
  spec.addColorStop(0, 'rgba(255, 255, 255, 0.66)');
  spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
  gc.fillStyle = spec;
  gc.beginPath();
  gc.ellipse(0, 0, r * 0.34, r * 0.11, 0, 0, Math.PI * 2);
  gc.fill();
  gc.restore();

  // Soft bottom-right reflected light bounce.
  gc.save();
  gc.translate(mid + r * 0.48, mid + r * 0.44);
  gc.rotate(-0.78);
  gc.fillStyle = 'rgba(210, 232, 252, 0.22)';
  gc.beginPath();
  gc.ellipse(0, 0, r * 0.26, r * 0.06, 0, 0, Math.PI * 2);
  gc.fill();
  gc.restore();

  gc.restore();

  // Outer crisp glass rim stroke.
  gc.beginPath();
  gc.arc(mid, mid, r - 0.5, 0, Math.PI * 2);
  gc.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  gc.lineWidth = 1.5;
  gc.stroke();
}

function stepPhysics(dt) {
  simTime += dt;
  userSpin *= Math.max(0, 1 - dt * 1.4);

  // Rhythmic swirl gust lifts snow from the base and spirals it around the dome.
  const gustWave = 0.5 + 0.5 * Math.sin((simTime / GUST_PERIOD) * Math.PI * 2);
  const omega = SWIRL_SPEED * (0.55 + 0.85 * gustWave) + userSpin;
  const updraft = 0.55 * gustWave + Math.abs(userSpin) * 0.18;

  for (let i = 0; i < flakes.length; i++) {
    const f = flakes[i];
    const rHoriz = Math.hypot(f.x, f.z) + 0.001;
    const swirl = omega * f.spinBias * (0.45 + 0.55 * (1 - Math.abs(f.y)));

    // Tangential vortex acceleration + gentle secondary eddy.
    const tx = -f.z / rHoriz;
    const tz = f.x / rHoriz;
    const targetVx = tx * swirl * rHoriz * 0.75 + Math.cos(simTime * 1.4 + f.phase) * 0.12;
    const targetVz = tz * swirl * rHoriz * 0.75 + Math.sin(simTime * 1.2 + f.phase) * 0.12;
    // Center rises strongly during gusts while outer edges spiral down, keeping the whole dome alive.
    const radialLift = (0.64 - rHoriz) * updraft * 1.65;
    const targetVy = GRAVITY - radialLift + Math.sin(simTime * 2.2 + f.phase) * 0.24;

    const blend = Math.min(1, dt * 3.8);
    f.vx += (targetVx - f.vx) * blend;
    f.vy += (targetVy - f.vy) * blend;
    f.vz += (targetVz - f.vz) * blend;

    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.z += f.vz * dt;

    // Recycle snowflakes that reach the snow floor back up through the central vortex plume.
    if (f.y > 0.68) {
      f.y = 0.68;
      f.vy = -0.78 - rand() * 0.62;
      f.x *= 0.72;
      f.z *= 0.72;
    }
    const dist = Math.hypot(f.x, f.y, f.z);
    if (dist > 0.94) {
      const inv = 0.94 / dist;
      f.x *= inv;
      f.y *= inv;
      f.z *= inv;
      // Reflect velocity inward along normal.
      const dot = f.x * f.vx + f.y * f.vy + f.z * f.vz;
      if (dot > 0) {
        f.vx -= 1.4 * dot * f.x;
        f.vy -= 1.4 * dot * f.y;
        f.vz -= 1.4 * dot * f.z;
      }
    }
  }
}

function drawPedestal() {
  const baseTop = cy + radius * 0.74;
  const baseW = radius * 1.34;
  const baseH = radius * 0.38;

  // Ground shadow under the wooden plinth.
  ctx.save();
  const shadow = ctx.createRadialGradient(cx, baseTop + baseH * 0.95, baseW * 0.1, cx, baseTop + baseH * 0.95, baseW * 0.78);
  shadow.addColorStop(0, 'rgba(18, 30, 46, 0.34)');
  shadow.addColorStop(0.6, 'rgba(18, 30, 46, 0.14)');
  shadow.addColorStop(1, 'rgba(18, 30, 46, 0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(cx, baseTop + baseH * 0.95, baseW * 0.78, baseH * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Turned walnut trapezoid body.
  const wood = ctx.createLinearGradient(cx - baseW * 0.55, baseTop, cx + baseW * 0.55, baseTop);
  wood.addColorStop(0, '#2a1a12');
  wood.addColorStop(0.24, '#5a3927');
  wood.addColorStop(0.45, '#6e4731');
  wood.addColorStop(0.78, '#3f2619');
  wood.addColorStop(1, '#23140d');

  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.moveTo(cx - baseW * 0.44, baseTop);
  ctx.lineTo(cx + baseW * 0.44, baseTop);
  ctx.quadraticCurveTo(cx + baseW * 0.52, baseTop + baseH * 0.55, cx + baseW * 0.56, baseTop + baseH * 0.88);
  ctx.ellipse(cx, baseTop + baseH * 0.88, baseW * 0.56, baseH * 0.14, 0, 0, Math.PI);
  ctx.quadraticCurveTo(cx - baseW * 0.52, baseTop + baseH * 0.55, cx - baseW * 0.44, baseTop);
  ctx.closePath();
  ctx.fill();

  // Upper collar rim where glass meets wood.
  const collar = ctx.createLinearGradient(cx - baseW * 0.46, baseTop, cx + baseW * 0.46, baseTop);
  collar.addColorStop(0, '#3a2419');
  collar.addColorStop(0.42, '#8b6043');
  collar.addColorStop(1, '#2c1a11');
  ctx.fillStyle = collar;
  ctx.beginPath();
  ctx.ellipse(cx, baseTop + 3, baseW * 0.45, baseH * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brushed brass plaque on the pedestal.
  const pw = baseW * 0.34;
  const ph = baseH * 0.28;
  const px = cx - pw * 0.5;
  const py = baseTop + baseH * 0.34;
  const brass = ctx.createLinearGradient(px, py, px + pw, py + ph);
  brass.addColorStop(0, '#a88446');
  brass.addColorStop(0.48, '#e6c886');
  brass.addColorStop(1, '#926f37');
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 4);
  ctx.fill();

  ctx.fillStyle = '#33220e';
  ctx.font = `600 ${Math.max(9, Math.round(radius * 0.044))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ALPEN · 1924', cx, py + ph * 0.52);
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, width, height);

  // Subtle ambient radial studio spotlight behind the globe.
  const halo = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius * 1.75);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  const half = interiorCanvas.width * 0.5;
  // 1. Interior scene
  ctx.drawImage(interiorCanvas, cx - half, cy - half);

  // 2. Swirling snowflakes clipped to glass dome
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 1.5, 0, Math.PI * 2);
  ctx.clip();

  for (let i = 0; i < flakes.length; i++) {
    const f = flakes[i];
    const depth = (f.z + 1) * 0.5; // 0 = back, 1 = front
    const sx = cx + f.x * radius;
    const sy = cy + f.y * radius;
    const s = f.size * (0.55 + depth * 0.95) * (radius / 235);
    ctx.globalAlpha = 0.28 + depth * 0.72;
    ctx.drawImage(flakeSprite, sx - s, sy - s, s * 2, s * 2);
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  // 3. Curved glass specular overlay
  ctx.drawImage(glassCanvas, cx - half, cy - half);

  // 4. Walnut pedestal base overlapping the lower dome edge
  drawPedestal();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const wide = width >= 900;
  radius = Math.max(120, Math.min(width * (wide ? 0.23 : 0.36), height * 0.35));
  cx = wide ? width * 0.67 : width * 0.5;
  cy = wide ? height * 0.45 : height * 0.62;

  paintStaticLayers();
  if (flakes.length === 0) {
    initFlakes();
    const steps = Math.round(WARMUP_SECONDS / 0.02);
    for (let i = 0; i < steps; i++) stepPhysics(0.02);
  }
  render();
}

let lastPointerX = null;
hero.addEventListener('pointermove', (e) => {
  if (lastPointerX !== null) {
    const delta = (e.clientX - lastPointerX) * 0.06;
    userSpin = Math.max(-7, Math.min(7, userSpin + delta));
  }
  lastPointerX = e.clientX;
});

new ResizeObserver(layout).observe(hero);
layout();

let lastTime = performance.now();
function frame(now) {
  const elapsed = Math.min(0.45, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const substeps = Math.max(1, Math.min(18, Math.ceil(elapsed / 0.02)));
  const dt = elapsed / substeps;
  for (let i = 0; i < substeps; i++) stepPhysics(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
