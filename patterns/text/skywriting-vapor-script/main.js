import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const WIND_X = 0.056;
const WIND_Y = -0.022;
const TURBULENCE = 0.015;
const BASE_PUFF_R = 11.5;
const SCRUB = 0.6;
const REDUCED_STOP = 0.88;

const canvas = document.getElementById('sky-canvas');
const ctx = canvas.getContext('2d');
const phaseLabel = document.getElementById('phase-label');
const deckCopy = document.getElementById('deck-copy');
const altLabel = document.getElementById('alt-label');
const pctLabel = document.getElementById('pct-label');
const meterFill = document.getElementById('meter-fill');
const statusDot = document.getElementById('status-dot');

// Deterministic hash for stable smoke puffs when scrubbing forward/backward
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Build single-stroke stunt flight path spelling "DRIFT" in normalized coordinates (0..1)
// Each segment: { pts: [[x,y],...], smoke: bool }
function buildArc(cx, cy, rx, ry, a0, a1, steps = 14) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

const RAW_SEGMENTS = [
  // Approach from far-left into D
  { smoke: false, pts: [[0.03, 0.56], [0.09, 0.57], [0.155, 0.585]] },

  // D
  { smoke: true, pts: [[0.155, 0.585], [0.155, 0.34]] },
  { smoke: true, pts: [[0.155, 0.34], ...buildArc(0.185, 0.462, 0.088, 0.123, -Math.PI * 0.5, Math.PI * 0.5, 16), [0.155, 0.585]] },

  // Transit D -> R
  { smoke: false, pts: [[0.155, 0.585], [0.24, 0.61], [0.312, 0.585]] },

  // R
  { smoke: true, pts: [[0.312, 0.585], [0.312, 0.34]] },
  { smoke: true, pts: [[0.312, 0.34], ...buildArc(0.352, 0.402, 0.068, 0.062, -Math.PI * 0.5, Math.PI * 0.5, 12), [0.312, 0.464]] },
  { smoke: true, pts: [[0.348, 0.464], [0.422, 0.585]] },

  // Transit R -> I
  { smoke: false, pts: [[0.422, 0.585], [0.456, 0.47], [0.47, 0.34]] },

  // I (crisp serifed bar)
  { smoke: true, pts: [[0.468, 0.34], [0.532, 0.34]] },
  { smoke: false, pts: [[0.532, 0.34], [0.50, 0.34]] },
  { smoke: true, pts: [[0.50, 0.34], [0.50, 0.585]] },
  { smoke: false, pts: [[0.50, 0.585], [0.468, 0.585]] },
  { smoke: true, pts: [[0.468, 0.585], [0.532, 0.585]] },

  // Transit I -> F
  { smoke: false, pts: [[0.532, 0.585], [0.562, 0.585], [0.578, 0.585]] },

  // F
  { smoke: true, pts: [[0.578, 0.585], [0.578, 0.34], [0.684, 0.34]] },
  { smoke: false, pts: [[0.684, 0.34], [0.63, 0.41], [0.578, 0.462]] },
  { smoke: true, pts: [[0.578, 0.462], [0.662, 0.462]] },

  // Transit F -> T
  { smoke: false, pts: [[0.662, 0.462], [0.692, 0.385], [0.715, 0.34]] },

  // T
  { smoke: true, pts: [[0.715, 0.34], [0.858, 0.34]] },
  { smoke: false, pts: [[0.858, 0.34], [0.786, 0.34]] },
  { smoke: true, pts: [[0.786, 0.34], [0.786, 0.585]] },

  // Departure climb into clear upper-right sky
  { smoke: false, pts: [[0.786, 0.585], [0.84, 0.50], [0.885, 0.38], [0.922, 0.255]] },
];

// Resample segments evenly by arc length into dense flight samples
function sampleFlightPath(segments, step = 0.0046) {
  const rawSamples = [];
  let totalLen = 0;

  for (const seg of segments) {
    const { pts, smoke } = seg;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      // Weight non-smoke hops shorter in scroll time so the word forms cleanly
      const timeWeight = smoke ? 1.0 : 0.32;
      const sub = Math.max(1, Math.ceil(len / step));
      for (let j = 0; j < sub; j++) {
        const u = j / sub;
        const x = x0 + dx * u;
        const y = y0 + dy * u;
        const segLen = (len / sub) * timeWeight;
        rawSamples.push({ x, y, smoke, d: totalLen, angle: Math.atan2(dy, dx) });
        totalLen += segLen;
      }
    }
  }
  const lastSeg = segments[segments.length - 1];
  const lastPt = lastSeg.pts[lastSeg.pts.length - 1];
  const prevPt = lastSeg.pts[lastSeg.pts.length - 2];
  rawSamples.push({
    x: lastPt[0],
    y: lastPt[1],
    smoke: lastSeg.smoke,
    d: totalLen,
    angle: Math.atan2(lastPt[1] - prevPt[1], lastPt[0] - prevPt[0]),
  });

  // Normalize t in [0, 1] and precompute puff seeds + smoke wisp properties
  return rawSamples.map((s, idx) => ({
    ...s,
    t: s.d / totalLen,
    seed: idx + 1,
    jitterX: (hash(idx * 3.1) - 0.5) * 0.0042,
    jitterY: (hash(idx * 7.3) - 0.5) * 0.0045,
    scale: 0.84 + hash(idx * 11.7) * 0.38,
    wispDir: hash(idx * 17.9) * 0.7 + 0.65,
    wispBias: (hash(idx * 23.3) - 0.45) * 1.4,
    phase: hash(idx * 29.1) * Math.PI * 2,
    extra: hash(idx * 37.7) > 0.32,
  }));
}

const FLIGHT_SAMPLES = sampleFlightPath(RAW_SEGMENTS, 0.0038);

// Distant cirrus wisps & bottom cloud bank (deterministic)
const CIRRUS = Array.from({ length: 9 }, (_, i) => ({
  x: 0.06 + hash(i * 5.2 + 1) * 0.88,
  y: 0.14 + hash(i * 9.8 + 3) * 0.52,
  w: 0.12 + hash(i * 4.7 + 7) * 0.22,
  h: 0.012 + hash(i * 6.3 + 2) * 0.02,
  a: 0.07 + hash(i * 8.1 + 4) * 0.08,
  drift: 0.025 + hash(i * 2.9 + 5) * 0.035,
}));

const HORIZON_CLOUDS = Array.from({ length: 24 }, (_, i) => ({
  x: -0.05 + (i / 23) * 1.1 + (hash(i * 3.7) - 0.5) * 0.05,
  y: 0.905 + hash(i * 12.4) * 0.085,
  r: 0.055 + hash(i * 8.6) * 0.065,
  tint: hash(i * 15.1),
}));

let width = 1280;
let height = 720;
let dpr = 1;
let smokeSpriteLit = null;
let smokeSpriteShadow = null;
let smokeSpriteWisp = null;

function createSoftSprite(innerColor, midColor, outerColor) {
  const size = 96;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const g = octx.createRadialGradient(size * 0.5, size * 0.5, 0, size * 0.5, size * 0.5, size * 0.5);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.45, midColor);
  g.addColorStop(1, outerColor);
  octx.fillStyle = g;
  octx.fillRect(0, 0, size, size);
  return off;
}

smokeSpriteLit = createSoftSprite(
  'rgba(255, 255, 255, 0.95)',
  'rgba(244, 249, 255, 0.56)',
  'rgba(235, 245, 255, 0)'
);
smokeSpriteShadow = createSoftSprite(
  'rgba(182, 208, 236, 0.62)',
  'rgba(154, 189, 226, 0.28)',
  'rgba(154, 189, 226, 0)'
);
smokeSpriteWisp = createSoftSprite(
  'rgba(250, 253, 255, 0.58)',
  'rgba(225, 239, 252, 0.24)',
  'rgba(220, 236, 252, 0)'
);

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawSkyBackground(p) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#0f478d');
  sky.addColorStop(0.34, '#246ebf');
  sky.addColorStop(0.7, '#5fa3df');
  sky.addColorStop(0.92, '#badcf4');
  sky.addColorStop(1, '#dcecf8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Upper-left high-altitude solar glow
  const sunX = width * 0.14;
  const sunY = height * 0.12;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, width * 0.42);
  sunGrad.addColorStop(0, 'rgba(255, 251, 236, 0.34)');
  sunGrad.addColorStop(0.18, 'rgba(255, 244, 214, 0.14)');
  sunGrad.addColorStop(0.55, 'rgba(180, 220, 255, 0.04)');
  sunGrad.addColorStop(1, 'rgba(180, 220, 255, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle distant cirrus bands drifting steadily with upper-air wind
  ctx.save();
  for (const c of CIRRUS) {
    const cx = ((c.x + p * c.drift) % 1.25 - 0.1) * width;
    const cy = c.y * height;
    const rx = c.w * width * 0.5;
    const ry = c.h * height * 0.5;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
    grad.addColorStop(0, `rgba(255, 255, 255, ${c.a})`);
    grad.addColorStop(0.65, `rgba(232, 244, 255, ${c.a * 0.45})`);
    grad.addColorStop(1, 'rgba(232, 244, 255, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Subtle sunlit cumulus horizon deck along bottom edge
  for (const cl of HORIZON_CLOUDS) {
    const cx = (cl.x + p * 0.015) * width;
    const cy = cl.y * height;
    const r = cl.r * Math.min(width, height * 1.45);
    const cg = ctx.createRadialGradient(cx - r * 0.14, cy - r * 0.25, r * 0.1, cx, cy, r);
    const topAlpha = 0.28 + cl.tint * 0.18;
    cg.addColorStop(0, `rgba(255, 255, 255, ${topAlpha})`);
    cg.addColorStop(0.55, `rgba(222, 238, 252, ${topAlpha * 0.55})`);
    cg.addColorStop(1, 'rgba(196, 222, 246, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVaporTrail(p) {
  const scaleFactor = Math.min(width / 1280, height / 720);
  const baseR = BASE_PUFF_R * Math.max(0.75, scaleFactor);

  // Subtle starter puff at p=0 right behind entering plane nose so sky feels crisp & live
  if (p < 0.06) {
    const entry = FLIGHT_SAMPLES[0];
    const ex = entry.x * width;
    const ey = entry.y * height;
    ctx.globalAlpha = 0.18;
    ctx.drawImage(smokeSpriteWisp, ex - 22, ey - 8, 40, 16);
    ctx.globalAlpha = 1;
  }

  // Pass 1: Cool atmospheric underside shadows
  for (let i = 0; i < FLIGHT_SAMPLES.length; i++) {
    const s = FLIGHT_SAMPLES[i];
    if (!s.smoke || s.t > p) continue;

    const age = Math.max(0, p - s.t);
    const altShear = 1.0 + (0.62 - s.y) * 0.75;
    const shearEase = Math.pow(age, 1.38);

    const driftX = (shearEase * WIND_X * altShear + Math.sin(s.phase + age * 6.5) * age * TURBULENCE) * width;
    const driftY = (shearEase * WIND_Y * altShear + Math.cos(s.phase + age * 5.2) * age * TURBULENCE * 0.65) * height;

    const x = s.x * width + s.jitterX * width + driftX;
    const y = s.y * height + s.jitterY * height + driftY;

    const r = baseR * s.scale * (1 + age * 1.15);
    const coreAlpha = Math.max(0.16, 0.56 - age * 0.34);
    const shadowAlpha = coreAlpha * 0.32;

    ctx.globalAlpha = shadowAlpha;
    ctx.drawImage(smokeSpriteShadow, x - r * 0.9, y - r * 0.55 + r * 0.22, r * 1.85, r * 1.45);
  }

  // Pass 2: Bright sunlit core puffs + shearing downwind wisps
  for (let i = 0; i < FLIGHT_SAMPLES.length; i++) {
    const s = FLIGHT_SAMPLES[i];
    if (!s.smoke || s.t > p) continue;

    const age = Math.max(0, p - s.t);
    const altShear = 1.0 + (0.62 - s.y) * 0.75;
    const shearEase = Math.pow(age, 1.38);

    const driftX = (shearEase * WIND_X * altShear + Math.sin(s.phase + age * 6.5) * age * TURBULENCE) * width;
    const driftY = (shearEase * WIND_Y * altShear + Math.cos(s.phase + age * 5.2) * age * TURBULENCE * 0.65) * height;

    const x = s.x * width + s.jitterX * width + driftX;
    const y = s.y * height + s.jitterY * height + driftY;

    const r = baseR * s.scale * (1 + age * 1.05);
    const stretch = 1 + Math.pow(age, 1.25) * 0.95;
    const alpha = Math.max(0.22, 0.74 - age * 0.44);

    // Core smoke puff (slightly elongated eastward as wind pulls it)
    ctx.globalAlpha = alpha;
    ctx.drawImage(smokeSpriteLit, x - r * stretch * 0.78, y - r * 0.85, r * stretch * 1.62, r * 1.5);

    // Secondary frayed cirrus tendrils peeling off older letters (especially D & R at p=1)
    if (age > 0.14 && s.extra) {
      const wispAge = age - 0.14;
      const wispLen = (0.018 + wispAge * 0.115 * s.wispDir) * width;
      const wispRise = (-0.008 - wispAge * 0.028 + s.wispBias * wispAge * 0.026) * height;
      const wr = r * (0.9 + wispAge * 1.05);
      const wa = Math.min(0.32, wispAge * 0.62) * Math.max(0.18, 0.72 - age * 0.42);
      ctx.globalAlpha = wa;
      ctx.save();
      ctx.translate(x + wispLen * 0.6, y + wispRise);
      ctx.rotate(-0.12 + s.wispBias * 0.06);
      ctx.drawImage(smokeSpriteWisp, -wr * 1.85, -wr * 0.28, wr * 3.7, wr * 0.56);
      ctx.restore();
    }
  }

  ctx.globalAlpha = 1;
}

function getPlaneState(p) {
  const idxFloat = p * (FLIGHT_SAMPLES.length - 1);
  const i0 = Math.min(FLIGHT_SAMPLES.length - 1, Math.floor(idxFloat));
  const i1 = Math.min(FLIGHT_SAMPLES.length - 1, i0 + 1);
  const f = idxFloat - i0;
  const s0 = FLIGHT_SAMPLES[i0];
  const s1 = FLIGHT_SAMPLES[i1];

  const x = (s0.x + (s1.x - s0.x) * f) * width;
  const y = (s0.y + (s1.y - s0.y) * f) * height;

  // Smooth tangent angle using a wider lookahead window to prevent jitter at corners
  const lo = Math.max(0, i0 - 4);
  const hi = Math.min(FLIGHT_SAMPLES.length - 1, i0 + 5);
  const dx = (FLIGHT_SAMPLES[hi].x - FLIGHT_SAMPLES[lo].x) * width;
  const dy = (FLIGHT_SAMPLES[hi].y - FLIGHT_SAMPLES[lo].y) * height;
  const angle = Math.atan2(dy, dx);

  return { x, y, angle, smoke: s0.smoke };
}

function drawStuntPlane(state, p) {
  const { x, y, angle, smoke } = state;
  const s = Math.max(0.85, Math.min(width / 1280, height / 720)) * 1.05;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(s, s);

  // Subtle bright exhaust plume right at the smoke nozzle when valve is open
  if (smoke && p > 0.01) {
    const eg = ctx.createRadialGradient(-26, 1, 1, -38, 1, 20);
    eg.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    eg.addColorStop(0.5, 'rgba(235, 245, 255, 0.45)');
    eg.addColorStop(1, 'rgba(235, 245, 255, 0)');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.ellipse(-36, 1, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft cast drop shadow beneath fuselage for aerial depth
  ctx.fillStyle = 'rgba(10, 38, 78, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-2, 7, 16, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal tailplane
  ctx.fillStyle = '#d9e3ee';
  ctx.beginPath();
  ctx.moveTo(-19, -1);
  ctx.lineTo(-27, -11);
  ctx.lineTo(-22, -11);
  ctx.lineTo(-14, -1);
  ctx.lineTo(-22, 11);
  ctx.lineTo(-27, 11);
  ctx.closePath();
  ctx.fill();

  // Fuselage (sleek silver-white aerobatic monoplane)
  const fGrad = ctx.createLinearGradient(0, -6, 0, 6);
  fGrad.addColorStop(0, '#ffffff');
  fGrad.addColorStop(0.55, '#dce5ef');
  fGrad.addColorStop(1, '#7c94b0');
  ctx.fillStyle = fGrad;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.quadraticCurveTo(18, -5.5, 2, -5.2);
  ctx.lineTo(-22, -2.2);
  ctx.lineTo(-24, 0);
  ctx.lineTo(-22, 2.2);
  ctx.lineTo(2, 5.2);
  ctx.quadraticCurveTo(18, 5.5, 24, 0);
  ctx.closePath();
  ctx.fill();

  // Vermilion aerobatic wings with subtle sweep
  const wGrad = ctx.createLinearGradient(0, -24, 0, 24);
  wGrad.addColorStop(0, '#f25735');
  wGrad.addColorStop(0.5, '#d63b1f');
  wGrad.addColorStop(1, '#9e2612');
  ctx.fillStyle = wGrad;
  ctx.beginPath();
  ctx.moveTo(7, -3);
  ctx.lineTo(3, -25);
  ctx.lineTo(-4, -24);
  ctx.lineTo(-5, -3);
  ctx.lineTo(-5, 3);
  ctx.lineTo(-4, 24);
  ctx.lineTo(3, 25);
  ctx.lineTo(7, 3);
  ctx.closePath();
  ctx.fill();

  // White racing stripes on wingtips
  ctx.fillStyle = '#fff9f2';
  ctx.fillRect(-3.2, -21, 5.5, 3);
  ctx.fillRect(-3.2, 18, 5.5, 3);

  // Dark tinted bubble canopy
  ctx.fillStyle = '#142a44';
  ctx.beginPath();
  ctx.ellipse(-2, 0, 6.2, 2.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(205, 232, 255, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-0.5, -0.8, 3.2, 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nose spinner & spinning propeller blur arc
  ctx.fillStyle = '#e04224';
  ctx.beginPath();
  ctx.moveTo(23.5, -2.8);
  ctx.quadraticCurveTo(28.5, 0, 23.5, 2.8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(25.5, -10.5);
  ctx.lineTo(25.5, 10.5);
  ctx.stroke();

  ctx.restore();
}

function updateHud(p) {
  const pct = Math.round(p * 100);
  pctLabel.textContent = `${String(pct).padStart(2, '0')}%`;
  meterFill.style.transform = `scaleX(${p.toFixed(4)})`;

  const alt = Math.round(11400 + Math.sin(p * Math.PI) * 320 + p * 180);
  altLabel.textContent = `ALT ${alt.toLocaleString('en-US')} FT`;

  if (p < 0.14) {
    phaseLabel.textContent = 'Approach · Wind 22 kt ENE';
    deckCopy.textContent =
      'Clear cerulean ceiling before the smoke valve opens over the runway marker.';
    statusDot.style.background = '#ffb257';
    statusDot.style.boxShadow = '0 0 8px rgba(255, 178, 87, 0.75)';
  } else if (p < 0.76) {
    phaseLabel.textContent = 'Smoke On · Writing Script';
    deckCopy.textContent =
      'Paraffin oil vaporizes across the prop wash while early letters begin to feather east.';
    statusDot.style.background = '#7ef2a6';
    statusDot.style.boxShadow = '0 0 8px rgba(126, 242, 166, 0.8)';
  } else {
    phaseLabel.textContent = 'Breakaway · Shearing to Cloud';
    deckCopy.textContent =
      'Upper-air wind peels the trailing stems into ragged cirrus wisps as the aircraft climbs out.';
    statusDot.style.background = '#a8d8ff';
    statusDot.style.boxShadow = '0 0 8px rgba(168, 216, 255, 0.8)';
  }
}

function render(p) {
  const clamped = Math.max(0, Math.min(1, p));
  drawSkyBackground(clamped);
  drawVaporTrail(clamped);
  drawStuntPlane(getPlaneState(clamped), clamped);
  updateHud(clamped);
}

resize();
window.addEventListener('resize', () => {
  resize();
  render(proxy.p);
});

const proxy = { p: 0 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  proxy.p = REDUCED_STOP;
  render(proxy.p);
} else {
  render(0);
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
