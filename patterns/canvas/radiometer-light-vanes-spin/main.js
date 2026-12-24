import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const MAX_RPM = 640;
const BEAM_TILT = -0.34;
const BLUR_SLICES = 28;
const DUST_COUNT = 110;
const CHAMBER_PA = 1.5;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d', { alpha: false });

const elLux = document.getElementById('val-lux');
const elRpm = document.getElementById('val-rpm');
const elIris = document.getElementById('val-iris');
const elDt = document.getElementById('val-dt');
const elPhaseDot = document.getElementById('phase-dot');
const elPhaseLabel = document.getElementById('phase-label');
const elProgress = document.getElementById('progress-fill');

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const proxy = { p: 0 };

let W = 1280;
let H = 720;
let dpr = 1;

// Offscreen textures built once
let noiseCanvas = null;
let walnutCanvas = null;
let glowAmberCanvas = null;
let glowCoolCanvas = null;
let glowWhiteCanvas = null;

// Deterministic dust motes (normalized inside beam space)
const dust = Array.from({ length: DUST_COUNT }, (_, i) => {
  const s1 = Math.sin(i * 127.1 + 13.7) * 43758.5453;
  const s2 = Math.sin(i * 269.5 + 71.3) * 43758.5453;
  const s3 = Math.sin(i * 419.2 + 19.1) * 43758.5453;
  const s4 = Math.sin(i * 93.7 + 44.9) * 43758.5453;
  return {
    u: s1 - Math.floor(s1),
    v: (s2 - Math.floor(s2)) * 2 - 1,
    r: 0.9 + (s3 - Math.floor(s3)) * 2.1,
    ph: (s4 - Math.floor(s4)) * Math.PI * 2,
    drift: 0.25 + (s3 - Math.floor(s3)) * 0.75,
  };
});

// Pre-allocated vane buffer for depth sorting
const vaneBuf = [
  { idx: 0, angle: 0, x: 0, z: 0, depth: 0 },
  { idx: 1, angle: 0, x: 0, z: 0, depth: 0 },
  { idx: 2, angle: 0, x: 0, z: 0, depth: 0 },
  { idx: 3, angle: 0, x: 0, z: 0, depth: 0 },
];

function clamp(x, a, b) {
  return x < a ? a : x > b ? b : x;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function buildGlowSprite(size, inner, mid, outer) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const r = size * 0.5;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.38, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function buildTextures() {
  // Subtle film grain tile
  noiseCanvas = document.createElement('canvas');
  noiseCanvas.width = 180;
  noiseCanvas.height = 180;
  const ng = noiseCanvas.getContext('2d');
  const img = ng.createImageData(180, 180);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const px = i >> 2;
    const h = Math.sin(px * 12.9898 + 78.233) * 43758.5453;
    const v = 128 + ((h - Math.floor(h)) - 0.5) * 42;
    d[i] = v;
    d[i + 1] = v - 2;
    d[i + 2] = v - 5;
    d[i + 3] = 20;
  }
  ng.putImageData(img, 0, 0);

  // Turned walnut plank texture
  walnutCanvas = document.createElement('canvas');
  walnutCanvas.width = 512;
  walnutCanvas.height = 160;
  const wg = walnutCanvas.getContext('2d');
  const base = wg.createLinearGradient(0, 0, 0, 160);
  base.addColorStop(0, '#362318');
  base.addColorStop(0.28, '#281911');
  base.addColorStop(0.75, '#190f0a');
  base.addColorStop(1, '#100906');
  wg.fillStyle = base;
  wg.fillRect(0, 0, 512, 160);
  for (let y = 0; y < 160; y += 2) {
    const wave = Math.sin(y * 0.23) * 0.5 + Math.sin(y * 0.08 + 1.4) * 0.5;
    wg.fillStyle = wave > 0 ? 'rgba(98,62,38,0.16)' : 'rgba(12,7,4,0.22)';
    wg.fillRect(0, y, 512, 1.5);
  }
  wg.strokeStyle = 'rgba(255,212,155,0.08)';
  wg.lineWidth = 1;
  for (let i = 0; i < 24; i++) {
    const y0 = (i / 24) * 160;
    wg.beginPath();
    for (let x = 0; x <= 512; x += 24) {
      const yy = y0 + Math.sin(x * 0.015 + i * 0.9) * 3.5;
      if (x === 0) wg.moveTo(x, yy);
      else wg.lineTo(x, yy);
    }
    wg.stroke();
  }

  glowAmberCanvas = buildGlowSprite(
    256,
    'rgba(255, 224, 148, 0.95)',
    'rgba(242, 152, 54, 0.36)',
    'rgba(242, 152, 54, 0)'
  );
  glowCoolCanvas = buildGlowSprite(
    256,
    'rgba(165, 198, 232, 0.55)',
    'rgba(98, 132, 172, 0.16)',
    'rgba(98, 132, 172, 0)'
  );
  glowWhiteCanvas = buildGlowSprite(
    256,
    'rgba(255, 248, 226, 0.96)',
    'rgba(255, 206, 118, 0.42)',
    'rgba(255, 206, 118, 0)'
  );
}

// Compute physical state from normalized scroll progress p (0..1)
function computeState(p) {
  // Aperture opens smoothly from 0 at p=0 to 1 at p=1
  const iris = smoothstep(0.06, 0.92, p);
  // Irradiance curve: 0 -> ~410 -> 1050 W/m^2
  const beam = Math.pow(iris, 1.12);
  // Speed lags slightly as vanes warm up
  const speedNorm = smoothstep(0.08, 0.96, p);
  const rpm = Math.pow(speedNorm, 1.45) * MAX_RPM;
  // Deterministic integrated rotor angle so scrolling feels physically continuous
  const baseAngle = 0.52;
  const theta = baseAngle + Math.pow(speedNorm, 2.2) * Math.PI * 19.5;
  // Temperature gradient between matte black and silver faces
  const deltaT = beam * 18.4;
  // Blur intensity peaks smoothly in final third
  const blur = smoothstep(0.32, 0.95, p);

  return { p, iris, beam, speedNorm, rpm, theta, deltaT, blur };
}

function updateHud(st) {
  elLux.textContent = `${Math.round(st.beam * 1050)} W/m²`;
  elRpm.textContent = `${Math.round(st.rpm)} RPM`;
  elIris.textContent = `${Math.round(st.iris * 100)}%`;
  elDt.textContent = `+${st.deltaT.toFixed(1)} K`;
  elProgress.style.transform = `scaleX(${st.p.toFixed(4)})`;

  if (st.p < 0.22) {
    elPhaseLabel.textContent = 'Shaded · Vanes stalled';
    elPhaseDot.style.background = '#8ea9c4';
  } else if (st.p < 0.72) {
    elPhaseLabel.textContent = 'Sunlit spin · Dark faces recoil';
    elPhaseDot.style.background = '#f0a447';
  } else {
    elPhaseLabel.textContent = 'Full beam · Luminous blur';
    elPhaseDot.style.background = '#ffe29c';
  }
}

function drawBackgroundAndBench(st, cx, benchY, bulbR) {
  // Background mood transitions from cool dim slate to warm golden-lit study
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  const r0 = Math.round(lerp(13, 28, st.beam));
  const g0 = Math.round(lerp(16, 20, st.beam));
  const b0 = Math.round(lerp(22, 16, st.beam));
  const r1 = Math.round(lerp(20, 56, st.beam));
  const g1 = Math.round(lerp(24, 37, st.beam));
  const b1 = Math.round(lerp(33, 22, st.beam));
  bgGrad.addColorStop(0, `rgb(${r0},${g0},${b0})`);
  bgGrad.addColorStop(0.55, `rgb(${Math.round(lerp(16, 36, st.beam))},${Math.round(lerp(19, 26, st.beam))},${Math.round(lerp(26, 18, st.beam))})`);
  bgGrad.addColorStop(1, `rgb(${r1},${g1},${b1})`);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Wall wainscoting subtle architectural ribs behind the instrument
  ctx.save();
  ctx.strokeStyle = `rgba(${Math.round(lerp(135, 232, st.beam))}, ${Math.round(lerp(160, 184, st.beam))}, ${Math.round(lerp(195, 118, st.beam))}, ${lerp(0.045, 0.085, st.beam)})`;
  ctx.lineWidth = 1;
  const ribStep = Math.max(54, W / 18);
  for (let x = Math.round(W * 0.42); x < W; x += ribStep) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, benchY);
    ctx.stroke();
  }
  // Wainscot chair rail line
  ctx.strokeStyle = `rgba(255,235,205,${lerp(0.06, 0.14, st.beam)})`;
  ctx.beginPath();
  ctx.moveTo(0, benchY - bulbR * 0.52);
  ctx.lineTo(W, benchY - bulbR * 0.52);
  ctx.stroke();
  ctx.restore();

  // Ambient studio halo behind bulb
  if (st.beam > 0.02) {
    const s = bulbR * (3.8 + st.beam * 1.9);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.18 + st.beam * 0.42;
    ctx.drawImage(glowAmberCanvas, cx - s * 0.5, (benchY - bulbR * 1.55) - s * 0.5, s, s);
    ctx.restore();
  } else {
    const s = bulbR * 3.4;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.25;
    ctx.drawImage(glowCoolCanvas, cx - s * 0.5, (benchY - bulbR * 1.55) - s * 0.5, s, s);
    ctx.restore();
  }

  // Walnut lab bench across bottom
  const benchH = H - benchY;
  const pattern = ctx.createPattern(walnutCanvas, 'repeat');
  ctx.save();
  ctx.translate(0, benchY);
  ctx.fillStyle = pattern || '#22150e';
  ctx.fillRect(0, 0, W, benchH);

  // Specular top bevel of bench
  const edgeGrad = ctx.createLinearGradient(0, 0, W, 0);
  edgeGrad.addColorStop(0, 'rgba(255,220,175,0.03)');
  edgeGrad.addColorStop(0.55, `rgba(${Math.round(lerp(150, 255, st.beam))},${Math.round(lerp(178, 214, st.beam))},${Math.round(lerp(215, 138, st.beam))},${lerp(0.18, 0.48, st.beam)})`);
  edgeGrad.addColorStop(0.88, `rgba(255,212,140,${lerp(0.1, 0.34, st.beam)})`);
  edgeGrad.addColorStop(1, 'rgba(255,220,175,0.05)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, W, 3);

  // Warm downward vignette on bench
  const vGrad = ctx.createLinearGradient(0, 0, 0, benchH);
  vGrad.addColorStop(0, 'rgba(0,0,0,0)');
  vGrad.addColorStop(1, 'rgba(0,0,0,0.68)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, W, benchH);
  ctx.restore();

  // Soft caustic sun pool splashed across bench left of the bulb when beam is active
  if (st.beam > 0.03) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const poolX = cx - bulbR * (0.95 + st.beam * 0.32);
    const poolY = benchY + benchH * 0.24;
    const poolW = bulbR * (2.6 + st.beam * 1.45);
    const poolH = benchH * (0.48 + st.beam * 0.32);

    ctx.translate(poolX, poolY);
    ctx.scale(1, poolH / poolW);
    ctx.globalAlpha = st.beam * 0.56;
    ctx.drawImage(glowAmberCanvas, -poolW * 0.5, -poolW * 0.5, poolW, poolW);

    // Focused lens caustic core from the curved glass bulb
    ctx.globalAlpha = st.beam * 0.72;
    ctx.drawImage(glowWhiteCanvas, -poolW * 0.2, -poolW * 0.2, poolW * 0.4, poolW * 0.4);
    ctx.restore();

    // Elongated bright caustic streaks on tabletop
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255, 224, 152, ${st.beam * 0.28})`;
    ctx.lineWidth = 2.2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(
        poolX + i * bulbR * 0.16,
        poolY + i * 2.5,
        bulbR * (0.65 - Math.abs(i) * 0.08),
        bulbR * (0.09 - Math.abs(i) * 0.01),
        -0.04,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBrassAperture(st, lampX, lampY, bulbR) {
  ctx.save();
  ctx.translate(lampX, lampY);
  ctx.rotate(BEAM_TILT + Math.PI); // aiming toward bulb (lower left)

  const housingL = bulbR * 0.92;
  const housingR = bulbR * 0.44;

  // Rear cylindrical brass barrel
  const barGrad = ctx.createLinearGradient(0, -housingR, 0, housingR);
  barGrad.addColorStop(0, '#5a4326');
  barGrad.addColorStop(0.24, '#d9ad65');
  barGrad.addColorStop(0.45, '#f2d393');
  barGrad.addColorStop(0.72, '#8b6330');
  barGrad.addColorStop(1, '#312110');
  ctx.fillStyle = barGrad;
  ctx.fillRect(-housingL, -housingR * 0.86, housingL, housingR * 1.72);

  // Machined cooling fins on lamp housing
  for (let i = 1; i <= 4; i++) {
    const fx = -housingL + i * (housingL * 0.17);
    ctx.fillStyle = 'rgba(20,12,6,0.48)';
    ctx.fillRect(fx, -housingR * 0.92, 4, housingR * 1.84);
    ctx.fillStyle = 'rgba(255,228,170,0.28)';
    ctx.fillRect(fx + 4, -housingR * 0.92, 1.8, housingR * 1.84);
  }

  // Front flange collar
  ctx.beginPath();
  ctx.ellipse(0, 0, housingR * 0.34, housingR * 1.06, 0, 0, Math.PI * 2);
  ctx.fillStyle = barGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,232,182,0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Inner aperture recess
  ctx.beginPath();
  ctx.ellipse(2, 0, housingR * 0.25, housingR * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#0e0b0a';
  ctx.fill();

  // Glowing solar lens opening proportional to iris
  if (st.iris > 0.02) {
    const openR = housingR * (0.08 + st.iris * 0.72);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(3, 0, housingR * 0.24, housingR * 0.8, 0, 0, Math.PI * 2);
    ctx.clip();

    const lensGrad = ctx.createRadialGradient(3, 0, 0, 3, 0, openR * 1.2);
    lensGrad.addColorStop(0, `rgba(255,253,240,${0.65 + st.beam * 0.35})`);
    lensGrad.addColorStop(0.55, `rgba(255,204,108,${0.4 + st.beam * 0.55})`);
    lensGrad.addColorStop(1, 'rgba(235,130,30,0)');
    ctx.fillStyle = lensGrad;
    ctx.fillRect(-housingR, -housingR, housingR * 2, housingR * 2);

    // Iris shutter leaves closing around the bright core
    const blades = 6;
    ctx.strokeStyle = 'rgba(24,18,12,0.92)';
    ctx.fillStyle = '#1f1814';
    for (let i = 0; i < blades; i++) {
      const a = (i / blades) * Math.PI * 2 + (1 - st.iris) * 0.5;
      const dist = lerp(housingR * 0.14, housingR * 0.96, st.iris);
      ctx.save();
      ctx.translate(3 + Math.cos(a) * dist * 0.28, Math.sin(a) * dist);
      ctx.rotate(a);
      ctx.fillRect(-housingR * 0.45, -housingR * 0.08, housingR * 0.9, housingR * 0.55);
      ctx.restore();
    }
    ctx.restore();

    // Rim glint on bright aperture
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gs = bulbR * (0.9 + st.beam * 1.25);
    ctx.globalAlpha = 0.28 + st.beam * 0.62;
    ctx.drawImage(glowWhiteCanvas, 4 - gs * 0.5, -gs * 0.5, gs, gs);
    ctx.restore();
  } else {
    // Closed dark mechanical shutter lines
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(3, 0, housingR * 0.24, housingR * 0.8, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#1c191a';
    ctx.fillRect(-housingR, -housingR, housingR * 2, housingR * 2);
    ctx.strokeStyle = 'rgba(130,145,165,0.28)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(3, 0);
      ctx.lineTo(3 + Math.cos(a) * housingR * 0.3, Math.sin(a) * housingR);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Brass label badge indicator dot
  ctx.fillStyle = st.iris > 0.05 ? '#ffca63' : '#58677a';
  ctx.beginPath();
  ctx.arc(-housingL * 0.22, -housingR * 0.5, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSunbeam(st, lampX, lampY, cx, cy, bulbR, backLayer) {
  if (st.beam < 0.015) return;

  const dirX = Math.cos(BEAM_TILT + Math.PI);
  const dirY = Math.sin(BEAM_TILT + Math.PI);
  const perpX = -dirY;
  const perpY = dirX;

  const len = bulbR * 6.2;
  const w0 = bulbR * (0.09 + st.iris * 0.26);
  const w1 = bulbR * (0.62 + st.iris * 1.15);

  const endX = lampX + dirX * len;
  const endY = lampY + dirY * len;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Primary volumetric cone
  const coneGrad = ctx.createLinearGradient(lampX, lampY, endX, endY);
  const alphaBase = backLayer ? st.beam * 0.24 : st.beam * 0.22;
  coneGrad.addColorStop(0, `rgba(255, 240, 190, ${alphaBase * 1.45})`);
  coneGrad.addColorStop(0.32, `rgba(255, 200, 108, ${alphaBase})`);
  coneGrad.addColorStop(0.7, `rgba(240, 150, 56, ${alphaBase * 0.55})`);
  coneGrad.addColorStop(1, 'rgba(240, 140, 42, 0)');

  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(lampX + perpX * w0, lampY + perpY * w0);
  ctx.lineTo(endX + perpX * w1, endY + perpY * w1);
  ctx.lineTo(endX - perpX * w1, endY - perpY * w1);
  ctx.lineTo(lampX - perpX * w0, lampY - perpY * w0);
  ctx.closePath();
  ctx.fill();

  // Sharp inner solar rays for editorial richness
  const rayCount = backLayer ? 5 : 4;
  for (let i = 0; i < rayCount; i++) {
    const f = ((i / (rayCount - 1)) * 2 - 1) * 0.72;
    const rw0 = w0 * 0.14;
    const rw1 = w1 * (0.09 + (i % 2) * 0.05);
    const rx0 = lampX + perpX * f * w0;
    const ry0 = lampY + perpY * f * w0;
    const rx1 = endX + perpX * f * w1;
    const ry1 = endY + perpY * f * w1;

    ctx.fillStyle = `rgba(255, 232, 168, ${st.beam * (backLayer ? 0.08 : 0.1)})`;
    ctx.beginPath();
    ctx.moveTo(rx0 + perpX * rw0, ry0 + perpY * rw0);
    ctx.lineTo(rx1 + perpX * rw1, ry1 + perpY * rw1);
    ctx.lineTo(rx1 - perpX * rw1, ry1 - perpY * rw1);
    ctx.lineTo(rx0 - perpX * rw0, ry0 - perpY * rw0);
    ctx.closePath();
    ctx.fill();
  }

  // Illuminated dust motes drifting across the sunbeam
  if (!backLayer) {
    for (let i = 0; i < dust.length; i++) {
      const m = dust[i];
      const u = (m.u + st.p * 0.18 * m.drift) % 1;
      const spread = lerp(w0, w1, u) * 0.92;
      const px = lampX + dirX * len * u + perpX * m.v * spread;
      const py = lampY + dirY * len * u + perpY * m.v * spread + Math.sin(m.ph + st.p * 8) * 6;
      const fade = Math.sin(u * Math.PI) * st.beam;
      if (fade < 0.03) continue;
      ctx.fillStyle = `rgba(255, 238, 192, ${fade * 0.72})`;
      ctx.beginPath();
      ctx.arc(px, py, m.r * (0.8 + st.beam * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawVaneQuad(centerX, centerY, armLen, vaneSize, angle, alpha, isBlackFront, thermalGlow, blurMode) {
  const tilt = 0.24; // slight downward isometric tilt so rotor sweeps a readable ellipse
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  // Vane center on rotor circle
  const vx = centerX + cosA * armLen;
  const vy = centerY + sinA * armLen * tilt;

  // Tangent axis gives apparent width of the diamond vane facing viewer
  const tangX = -sinA;
  const tangZ = cosA;
  const halfW = vaneSize * 0.56 * Math.abs(tangX);
  const halfH = vaneSize * 0.56;

  // Horizontal wire arm from spindle to vane
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = blurMode ? 'rgba(245, 212, 148, 0.28)' : 'rgba(218, 214, 202, 0.72)';
  ctx.lineWidth = Math.max(1.1, vaneSize * 0.032);
  ctx.beginPath();
  ctx.moveTo(centerX, centerY);
  ctx.lineTo(vx, vy);
  ctx.stroke();

  // Facing side determines matte carbon black vs polished silver mica
  const facingSign = tangZ >= 0 ? 1 : -1;
  const showBlack = isBlackFront ? facingSign > 0 : facingSign < 0;

  // Draw diamond vane (vertical diamond mounted on horizontal arm)
  ctx.beginPath();
  ctx.moveTo(vx, vy - halfH);
  ctx.lineTo(vx + Math.max(1.2, halfW), vy);
  ctx.lineTo(vx, vy + halfH);
  ctx.lineTo(vx - Math.max(1.2, halfW), vy);
  ctx.closePath();

  if (showBlack) {
    ctx.fillStyle = blurMode ? '#2b2421' : '#18171c';
    ctx.fill();
    ctx.strokeStyle = thermalGlow > 0.05
      ? `rgba(255, 168, 72, ${0.42 + thermalGlow * 0.52})`
      : 'rgba(130, 140, 158, 0.35)';
    ctx.lineWidth = blurMode ? 0.8 : 1.2;
    ctx.stroke();

    // Subtle warm thermal recoil rim along the black face edge
    if (thermalGlow > 0.12 && !blurMode) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255, 145, 48, ${thermalGlow * 0.75})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }
  } else {
    const silverShift = Math.round(lerp(210, 255, thermalGlow));
    ctx.fillStyle = `rgb(${silverShift}, ${Math.round(lerp(214, 246, thermalGlow))}, ${Math.round(lerp(220, 224, thermalGlow))})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = blurMode ? 0.8 : 1.1;
    ctx.stroke();

    // Specular metallic crease down the center of silver mica diamond
    if (halfW > 5 && !blurMode) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(vx, vy - halfH * 0.82);
      ctx.lineTo(vx, vy + halfH * 0.82);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawRadiometer(st, cx, benchY, bulbR) {
  const bulbCy = benchY - bulbR * 1.56;
  const stemTopY = bulbCy + bulbR * 0.86;
  const baseRingY = benchY - bulbR * 0.06;

  // Ground contact shadow on walnut bench
  ctx.save();
  const shGrad = ctx.createRadialGradient(cx, benchY + 6, bulbR * 0.1, cx, benchY + 6, bulbR * 0.92);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.72)');
  shGrad.addColorStop(0.65, 'rgba(0,0,0,0.34)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(cx, benchY + 6, bulbR * 0.92, bulbR * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Flared blown-glass pedestal foot
  const footGrad = ctx.createLinearGradient(cx - bulbR * 0.56, 0, cx + bulbR * 0.56, 0);
  footGrad.addColorStop(0, 'rgba(190,215,235,0.22)');
  footGrad.addColorStop(0.28, 'rgba(255,248,236,0.34)');
  footGrad.addColorStop(0.55, 'rgba(40,46,54,0.32)');
  footGrad.addColorStop(0.84, `rgba(${Math.round(lerp(175, 255, st.beam))},${Math.round(lerp(205, 215, st.beam))},${Math.round(lerp(225, 145, st.beam))},0.34)`);
  footGrad.addColorStop(1, 'rgba(160,185,205,0.18)');

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - bulbR * 0.23, stemTopY - bulbR * 0.06);
  ctx.bezierCurveTo(
    cx - bulbR * 0.22, baseRingY - bulbR * 0.36,
    cx - bulbR * 0.52, baseRingY - bulbR * 0.14,
    cx - bulbR * 0.56, baseRingY + bulbR * 0.04
  );
  ctx.quadraticCurveTo(cx, baseRingY + bulbR * 0.16, cx + bulbR * 0.56, baseRingY + bulbR * 0.04);
  ctx.bezierCurveTo(
    cx + bulbR * 0.52, baseRingY - bulbR * 0.14,
    cx + bulbR * 0.22, baseRingY - bulbR * 0.36,
    cx + bulbR * 0.23, stemTopY - bulbR * 0.06
  );
  ctx.closePath();
  ctx.fillStyle = footGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,232,0.42)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Glass base lip ring
  ctx.beginPath();
  ctx.ellipse(cx, baseRingY + bulbR * 0.04, bulbR * 0.56, bulbR * 0.09, 0, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(${Math.round(lerp(195, 255, st.beam))},${Math.round(lerp(218, 224, st.beam))},${Math.round(lerp(235, 165, st.beam))},0.55)`;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Rear inner dark cavity tint of the glass sphere
  ctx.beginPath();
  ctx.arc(cx, bulbCy, bulbR, 0, Math.PI * 2);
  const cavityGrad = ctx.createRadialGradient(
    cx + bulbR * 0.3, bulbCy - bulbR * 0.32, bulbR * 0.1,
    cx, bulbCy, bulbR
  );
  cavityGrad.addColorStop(0, `rgba(${Math.round(lerp(42, 118, st.beam))},${Math.round(lerp(52, 82, st.beam))},${Math.round(lerp(66, 40, st.beam))},${lerp(0.32, 0.42, st.beam)})`);
  cavityGrad.addColorStop(0.62, `rgba(18, 21, 27, ${lerp(0.54, 0.44, st.beam)})`);
  cavityGrad.addColorStop(1, `rgba(${Math.round(lerp(95, 232, st.beam))},${Math.round(lerp(122, 170, st.beam))},${Math.round(lerp(158, 92, st.beam))},${lerp(0.24, 0.36, st.beam)})`);
  ctx.fillStyle = cavityGrad;
  ctx.fill();

  // Central glass spindle rising from base up to needle point
  const rotorY = bulbCy + bulbR * 0.02;
  const spindleGrad = ctx.createLinearGradient(cx - 10, 0, cx + 10, 0);
  spindleGrad.addColorStop(0, 'rgba(205,222,238,0.34)');
  spindleGrad.addColorStop(0.5, 'rgba(255,250,242,0.52)');
  spindleGrad.addColorStop(1, 'rgba(130,150,170,0.22)');
  ctx.fillStyle = spindleGrad;
  ctx.beginPath();
  ctx.moveTo(cx - bulbR * 0.085, stemTopY + bulbR * 0.16);
  ctx.lineTo(cx - bulbR * 0.055, rotorY + bulbR * 0.24);
  ctx.lineTo(cx + bulbR * 0.055, rotorY + bulbR * 0.24);
  ctx.lineTo(cx + bulbR * 0.085, stemTopY + bulbR * 0.16);
  ctx.closePath();
  ctx.fill();

  // Inner dark needle pivot point
  ctx.strokeStyle = 'rgba(235, 230, 218, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, rotorY + bulbR * 0.25);
  ctx.lineTo(cx, rotorY - bulbR * 0.02);
  ctx.stroke();

  const armLen = bulbR * 0.56;
  const vaneSize = bulbR * 0.44;
  const tilt = 0.24;

  // Sweep ring and luminous motion-blur cylinder when spinning rapidly
  if (st.blur > 0.04) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Luminous swept disc/cylinder band around the full vane height
    const cylH = vaneSize * 1.12;
    const cylGrad = ctx.createLinearGradient(cx - armLen * 1.15, rotorY, cx + armLen * 1.15, rotorY);
    cylGrad.addColorStop(0, 'rgba(255,232,175,0)');
    cylGrad.addColorStop(0.14, `rgba(255,222,155,${st.blur * 0.24})`);
    cylGrad.addColorStop(0.5, `rgba(255,244,214,${st.blur * 0.12})`);
    cylGrad.addColorStop(0.86, `rgba(255,222,155,${st.blur * 0.24})`);
    cylGrad.addColorStop(1, 'rgba(255,232,175,0)');
    ctx.fillStyle = cylGrad;
    ctx.fillRect(cx - armLen * 1.14, rotorY - cylH * 0.48, armLen * 2.28, cylH * 0.96);

    // Concentric crisp circular specular streak bands
    for (let k = -2; k <= 2; k++) {
      const yy = rotorY + k * vaneSize * 0.19;
      const radX = armLen * (1.03 - Math.abs(k) * 0.06);
      const radY = radX * tilt;
      ctx.strokeStyle = k === 0
        ? `rgba(255,246,220,${st.blur * 0.55})`
        : `rgba(255,198,108,${st.blur * (0.34 - Math.abs(k) * 0.07)})`;
      ctx.lineWidth = k === 0 ? 2.2 : 1.3;
      ctx.beginPath();
      ctx.ellipse(cx, yy, radX, radY, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Sunlit trailing motion arcs behind the 4 vanes (strong in Stop 1, full halo in Stop 2)
  if (st.speedNorm > 0.08) {
    const arcSpan = lerp(0.18, Math.PI * 0.85, st.speedNorm);
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const aHead = st.theta + i * (Math.PI * 0.5);
      const aTail = aHead - arcSpan;
      const steps = 10;
      for (let s = 0; s < steps; s++) {
        const f0 = s / steps;
        const f1 = (s + 1) / steps;
        const ang0 = lerp(aTail, aHead, f0);
        const ang1 = lerp(aTail, aHead, f1);
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(255, 224, 152, ${f1 * st.speedNorm * 0.44})`
          : `rgba(244, 166, 72, ${f1 * st.speedNorm * 0.34})`;
        ctx.lineWidth = 1.6 + f1 * (2.6 + st.blur * 3.2);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang0) * armLen, rotorY + Math.sin(ang0) * armLen * tilt);
        ctx.lineTo(cx + Math.cos(ang1) * armLen, rotorY + Math.sin(ang1) * armLen * tilt);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // High-speed translucent ghost vane sweep slices
  if (st.blur > 0.06) {
    const slices = Math.round(lerp(6, BLUR_SLICES, st.blur));
    const sweepTotal = lerp(0.55, 2.35, st.blur);
    for (let s = slices; s >= 1; s--) {
      const frac = s / slices;
      const ghostTheta = st.theta - frac * sweepTotal;
      const ghostAlpha = (1 - frac) * st.blur * 0.24;
      for (let i = 0; i < 4; i++) {
        const ang = ghostTheta + i * (Math.PI * 0.5);
        drawVaneQuad(cx, rotorY, armLen, vaneSize, ang, ghostAlpha, true, st.beam, true);
      }
    }
  }

  // Primary 4 mica vanes (depth sorted back-to-front)
  for (let i = 0; i < 4; i++) {
    const ang = st.theta + i * (Math.PI * 0.5);
    vaneBuf[i].idx = i;
    vaneBuf[i].angle = ang;
    vaneBuf[i].depth = Math.sin(ang);
  }
  vaneBuf.sort((a, b) => a.depth - b.depth);

  // Back vanes (depth < 0)
  for (let i = 0; i < 4; i++) {
    if (vaneBuf[i].depth < 0) {
      drawVaneQuad(
        cx,
        rotorY,
        armLen,
        vaneSize,
        vaneBuf[i].angle,
        lerp(0.96, 0.36, st.blur * 0.78),
        true,
        st.beam,
        false
      );
    }
  }

  // Glass pivot cap sitting on needle
  ctx.fillStyle = `rgba(${Math.round(lerp(220, 255, st.beam))}, ${Math.round(lerp(232, 245, st.beam))}, ${Math.round(lerp(245, 215, st.beam))}, 0.92)`;
  ctx.beginPath();
  ctx.ellipse(cx, rotorY - 1, bulbR * 0.048, bulbR * 0.064, 0, 0, Math.PI * 2);
  ctx.fill();

  // Front vanes (depth >= 0)
  for (let i = 0; i < 4; i++) {
    if (vaneBuf[i].depth >= 0) {
      drawVaneQuad(
        cx,
        rotorY,
        armLen,
        vaneSize,
        vaneBuf[i].angle,
        lerp(1.0, 0.42, st.blur * 0.74),
        true,
        st.beam,
        false
      );
    }
  }

  // Subtle thermal recoil chevron indicators in Stop 1 (mid sunlit spin)
  const recoilAlpha = smoothstep(0.18, 0.38, st.p) * (1 - smoothstep(0.68, 0.88, st.p));
  if (recoilAlpha > 0.02) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 188, 92, ${recoilAlpha * 0.86})`;
    ctx.fillStyle = `rgba(255, 206, 128, ${recoilAlpha * 0.9})`;
    ctx.lineWidth = 1.6;
    const rr = armLen * 1.18;
    for (let k = 0; k < 2; k++) {
      const baseA = k === 0 ? -0.35 : Math.PI - 0.35;
      ctx.beginPath();
      ctx.ellipse(cx, rotorY, rr, rr * tilt * 1.18, 0, baseA, baseA + 0.65);
      ctx.stroke();

      const tipA = baseA + 0.65;
      const tx = cx + Math.cos(tipA) * rr;
      const ty = rotorY + Math.sin(tipA) * rr * tilt * 1.18;
      const dx = -Math.sin(tipA);
      const dy = Math.cos(tipA) * tilt * 1.18;
      const dLen = Math.hypot(dx, dy) || 1;
      const nx = dx / dLen;
      const ny = dy / dLen;
      ctx.beginPath();
      ctx.moveTo(tx + nx * 6, ty + ny * 6);
      ctx.lineTo(tx - nx * 4 - ny * 4.5, ty - ny * 4 + nx * 4.5);
      ctx.lineTo(tx - nx * 4 + ny * 4.5, ty - ny * 4 - nx * 4.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Outer blown-glass rim highlight & thick wall refraction
  ctx.beginPath();
  ctx.arc(cx, bulbCy, bulbR, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(${Math.round(lerp(185, 255, st.beam))}, ${Math.round(lerp(208, 224, st.beam))}, ${Math.round(lerp(235, 162, st.beam))}, ${lerp(0.42, 0.72, st.beam)})`;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, bulbCy, bulbR - 4.5, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(255, 248, 232, ${lerp(0.11, 0.24, st.beam)})`;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Curved specular window reflections on front glass
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, bulbCy, bulbR - 8, -2.55, -1.78);
  ctx.strokeStyle = `rgba(255, 252, 245, ${lerp(0.32, 0.56, st.beam)})`;
  ctx.lineWidth = Math.max(4, bulbR * 0.052);
  ctx.lineCap = 'round';
  ctx.stroke();

  // Small hot reflection facing the brass aperture
  ctx.beginPath();
  ctx.arc(cx, bulbCy, bulbR - 10, -0.78, -0.22);
  ctx.strokeStyle = `rgba(${Math.round(lerp(175, 255, st.beam))}, ${Math.round(lerp(202, 236, st.beam))}, ${Math.round(lerp(228, 178, st.beam))}, ${lerp(0.18, 0.85, st.beam)})`;
  ctx.lineWidth = Math.max(3, bulbR * 0.044);
  ctx.stroke();

  if (st.beam > 0.08) {
    ctx.globalCompositeOperation = 'lighter';
    const sg = bulbR * (0.75 + st.beam * 0.55);
    ctx.globalAlpha = st.beam * 0.6;
    ctx.drawImage(
      glowWhiteCanvas,
      cx + bulbR * 0.72 - sg * 0.5,
      bulbCy - bulbR * 0.36 - sg * 0.5,
      sg,
      sg
    );
  }
  ctx.restore();

  // Subtle etched crown tip on top of the blown-glass dome
  ctx.beginPath();
  ctx.moveTo(cx - bulbR * 0.08, bulbCy - bulbR + 1);
  ctx.quadraticCurveTo(cx, bulbCy - bulbR - bulbR * 0.14, cx + bulbR * 0.08, bulbCy - bulbR + 1);
  ctx.fillStyle = 'rgba(225,235,245,0.22)';
  ctx.fill();
  ctx.strokeStyle = `rgba(255,248,232,${lerp(0.32, 0.55, st.beam)})`;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawFilmGrain() {
  if (!noiseCanvas) return;
  const p = ctx.createPattern(noiseCanvas, 'repeat');
  if (!p) return;
  ctx.save();
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = p;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function render() {
  const st = computeState(proxy.p);
  updateHud(st);

  // Instrument framing kept clear of left editorial copy and inside viewport at all sizes
  const isNarrow = W < 760;
  const cx = isNarrow ? W * 0.5 : W * 0.625;
  const bulbR = isNarrow
    ? Math.min(W * 0.28, H * 0.21)
    : Math.min(H * 0.255, W * 0.155);
  const benchY = isNarrow ? H * 0.86 : H * 0.815;
  const bulbCy = benchY - bulbR * 1.56;

  // Brass lamp positioned upper-right aiming diagonally down-left into bulb (fully inside viewport)
  const lampDist = bulbR * 1.72;
  const lampX = cx - Math.cos(BEAM_TILT + Math.PI) * lampDist;
  const lampY = bulbCy - Math.sin(BEAM_TILT + Math.PI) * lampDist - bulbR * 0.08;

  drawBackgroundAndBench(st, cx, benchY, bulbR);
  drawSunbeam(st, lampX, lampY, cx, bulbCy, bulbR, true);
  drawRadiometer(st, cx, benchY, bulbR);
  drawSunbeam(st, lampX, lampY, cx, bulbCy, bulbR, false);
  drawBrassAperture(st, lampX, lampY, bulbR);
  drawFilmGrain();
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render();
}

async function init() {
  buildTextures();
  try {
    await Promise.all([
      document.fonts.load('500 52px "Lora Var"'),
      document.fonts.load('600 22px "Mona Sans Var"'),
      document.fonts.load('500 12px "Inter Var"'),
    ]);
  } catch {
    // fallback fonts acceptable
  }
  resize();

  window.addEventListener('resize', resize);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: prefersReduced ? false : SCRUB,
    },
    onUpdate: render,
  });
}

init();
