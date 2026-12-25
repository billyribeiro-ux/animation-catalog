import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SIM_W = 440;
const SIM_H = 275;
const AGENT_COUNT = 3400;
const TOTAL_STEPS = 152;
const SPARSE_STEP = 34;
const FILIGREE_STEP = 108;
const SENSOR_ANGLE = 0.42;
const SENSOR_DIST = 5.4;
const TURN_ANGLE = 0.34;
const STEP_SIZE = 1.3;
const DEPOSIT = 0.34;
const DECAY = 0.946;
const SCRUB = 0.6;

const PLATE_SRC = '/assets/depth-color.jpg';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const track = document.getElementById('track');
const phaseText = document.getElementById('phaseText');
const massText = document.getElementById('massText');
const kickerText = document.getElementById('kickerText');
const scrollLabel = document.getElementById('scrollLabel');
const barFill = document.getElementById('barFill');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Seeded PRNG for deterministic growth frames across loads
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

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Compute nutrient field (luminance + gradient magnitude) from loaded image
function buildNutrientField(img) {
  const off = document.createElement('canvas');
  off.width = SIM_W;
  off.height = SIM_H;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.drawImage(img, 0, 0, SIM_W, SIM_H);
  const src = octx.getImageData(0, 0, SIM_W, SIM_H).data;

  const size = SIM_W * SIM_H;
  const luma = new Float32Array(size);
  const plateRGB = new Uint8ClampedArray(size * 3);

  for (let i = 0; i < size; i++) {
    const r = src[i * 4];
    const g = src[i * 4 + 1];
    const b = src[i * 4 + 2];
    plateRGB[i * 3] = r;
    plateRGB[i * 3 + 1] = g;
    plateRGB[i * 3 + 2] = b;
    luma[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  const nutrient = new Float32Array(size);
  const edgeMap = new Float32Array(size);

  for (let y = 1; y < SIM_H - 1; y++) {
    for (let x = 1; x < SIM_W - 1; x++) {
      const i = y * SIM_W + x;
      const gx = luma[i + 1] - luma[i - 1];
      const gy = luma[i + SIM_W] - luma[i - SIM_W];
      const grad = Math.min(1, Math.sqrt(gx * gx + gy * gy) * 7.5);
      edgeMap[i] = grad;
      // Bias slightly toward ridges and bright sun corona while staying responsive across plate
      nutrient[i] = luma[i] * 0.48 + grad * 0.92;
    }
  }

  return { nutrient, edgeMap, luma, plateRGB };
}

// Run deterministic Physarum simulation and capture 3 distinct growth snapshots
function simulatePhysarum(nutrient) {
  const rand = mulberry32(42173);
  const size = SIM_W * SIM_H;
  let trail = new Float32Array(size);
  let nextTrail = new Float32Array(size);

  const ax = new Float32Array(AGENT_COUNT);
  const ay = new Float32Array(AGENT_COUNT);
  const aa = new Float32Array(AGENT_COUNT);

  // Five inoculation nodes: sun disc and four major landscape ridge junctions
  const nodes = [
    [0.64 * SIM_W, 0.30 * SIM_H],
    [0.28 * SIM_W, 0.48 * SIM_H],
    [0.49 * SIM_W, 0.57 * SIM_H],
    [0.80 * SIM_W, 0.54 * SIM_H],
    [0.16 * SIM_W, 0.69 * SIM_H],
  ];

  for (let i = 0; i < AGENT_COUNT; i++) {
    const n = nodes[i % nodes.length];
    const r = rand() * 9;
    const theta = rand() * Math.PI * 2;
    ax[i] = clamp(n[0] + Math.cos(theta) * r, 2, SIM_W - 3);
    ay[i] = clamp(n[1] + Math.sin(theta) * r, 2, SIM_H - 3);
    aa[i] = theta + (rand() - 0.5) * 0.6;
  }

  // Seed soft agar nutrient rings around nodes for visual anchoring
  const seedGlow = (cx, cy, radius, strength) => {
    const r2 = radius * radius;
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(SIM_W - 1, Math.ceil(cx + radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const y1 = Math.min(SIM_H - 1, Math.ceil(cy + radius));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d2 < r2) {
          trail[y * SIM_W + x] += Math.exp(-d2 / (r2 * 0.35)) * strength;
        }
      }
    }
  };
  for (const [nx, ny] of nodes) seedGlow(nx, ny, 8, 0.85);

  const birth = new Float32Array(size).fill(2);
  let snapSparse = null;
  let snapFiligree = null;
  let snapMature = null;

  const sampleField = (x, y) => {
    const xi = x < 0 ? 0 : x >= SIM_W ? SIM_W - 1 : x | 0;
    const yi = y < 0 ? 0 : y >= SIM_H ? SIM_H - 1 : y | 0;
    const idx = yi * SIM_W + xi;
    return trail[idx] * 0.72 + nutrient[idx] * 0.88;
  };

  for (let step = 0; step < TOTAL_STEPS; step++) {
    const sd = SENSOR_DIST * (step < 50 ? 1.15 : 0.95);
    for (let i = 0; i < AGENT_COUNT; i++) {
      const x = ax[i];
      const y = ay[i];
      const ang = aa[i];

      const fl = sampleField(x + Math.cos(ang - SENSOR_ANGLE) * sd, y + Math.sin(ang - SENSOR_ANGLE) * sd);
      const fc = sampleField(x + Math.cos(ang) * sd, y + Math.sin(ang) * sd);
      const fr = sampleField(x + Math.cos(ang + SENSOR_ANGLE) * sd, y + Math.sin(ang + SENSOR_ANGLE) * sd);

      let na = ang;
      if (fc > fl && fc > fr) {
        // stay on ridge/vein
      } else if (fc < fl && fc < fr) {
        na += (rand() < 0.5 ? -1 : 1) * TURN_ANGLE;
      } else if (fl > fr) {
        na -= TURN_ANGLE;
      } else {
        na += TURN_ANGLE;
      }
      na += (rand() - 0.5) * 0.08;

      let nx = x + Math.cos(na) * STEP_SIZE;
      let ny = y + Math.sin(na) * STEP_SIZE;
      if (nx < 2 || nx >= SIM_W - 2) {
        na = Math.PI - na;
        nx = clamp(nx, 2, SIM_W - 3);
      }
      if (ny < 2 || ny >= SIM_H - 2) {
        na = -na;
        ny = clamp(ny, 2, SIM_H - 3);
      }

      ax[i] = nx;
      ay[i] = ny;
      aa[i] = na;

      const idx = (ny | 0) * SIM_W + (nx | 0);
      const val = trail[idx] + DEPOSIT * (0.65 + nutrient[idx] * 0.75);
      trail[idx] = val > 2.2 ? 2.2 : val;
    }

    // Fast 5-tap diffusion + gentle decay
    for (let y = 1; y < SIM_H - 1; y++) {
      const row = y * SIM_W;
      for (let x = 1; x < SIM_W - 1; x++) {
        const i = row + x;
        const avg = (trail[i] * 4 + trail[i - 1] + trail[i + 1] + trail[i - SIM_W] + trail[i + SIM_W]) * 0.125;
        const v = avg * DECAY;
        nextTrail[i] = v;
        if (v > 0.14 && birth[i] > 1.5) {
          birth[i] = step / TOTAL_STEPS;
        }
      }
    }
    const tmp = trail;
    trail = nextTrail;
    nextTrail = tmp;

    if (step === SPARSE_STEP) snapSparse = trail.slice();
    if (step === FILIGREE_STEP) snapFiligree = trail.slice();
    if (step === TOTAL_STEPS - 1) snapMature = trail.slice();
  }

  // Build synthetic vascular ridge boost so dense/mature stops wrap every contour crisply
  const boostTrail = (src, mult) => {
    const out = new Float32Array(size);
    for (let i = 0; i < size; i++) {
      out[i] = clamp(src[i] * mult, 0, 1.8);
    }
    return out;
  };

  return {
    nodes,
    birth,
    sparse: boostTrail(snapSparse, 1.18),
    filigree: boostTrail(snapFiligree, 1.25),
    mature: boostTrail(snapMature, 1.4),
  };
}

let plateImg = null;
let simData = null;
let fieldData = null;
let veinCanvas = null;
let veinCtx = null;
let veinImgData = null;
let currentP = 0;
let dpr = 1;
let viewW = 1280;
let viewH = 720;

function computeCoverRect(imgW, imgH, boxW, boxH) {
  const ir = imgW / imgH;
  const br = boxW / boxH;
  let dw, dh, dx, dy;
  if (br > ir) {
    dw = boxW;
    dh = boxW / ir;
    dx = 0;
    dy = (boxH - dh) * 0.5;
  } else {
    dh = boxH;
    dw = boxH * ir;
    dx = (boxW - dw) * 0.5;
    dy = 0;
  }
  return { dx, dy, dw, dh };
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (simData) render(currentP);
}

function updateHUD(p) {
  barFill.style.transform = `scaleX(${p.toFixed(4)})`;
  scrollLabel.textContent = `Growth ${String(Math.round(p * 100)).padStart(2, '0')}%`;
  const mass = Math.round(18 + p * 82);
  massText.textContent = `${mass}%`;

  if (p < 0.32) {
    kickerText.textContent = '01 / Inoculation';
    phaseText.textContent = 'Forage';
  } else if (p < 0.72) {
    kickerText.textContent = '02 / Anastomosis';
    phaseText.textContent = 'Filigree';
  } else {
    kickerText.textContent = '03 / Confluence';
    phaseText.textContent = 'Imaged';
  }
}

function render(p) {
  currentP = clamp(p, 0, 1);
  updateHUD(currentP);
  if (!simData || !plateImg) return;

  const { sparse, filigree, mature, nodes } = simData;
  const { edgeMap, luma } = fieldData;
  const pixels = veinImgData.data;

  // Stage blend factors for unmistakable 3-stop evolution
  const toFiligree = smoothstep(0.0, 0.54, currentP);
  const toImaged = smoothstep(0.52, 0.98, currentP);
  const veinFade = 1.0 - smoothstep(0.62, 1.0, currentP) * 0.62;
  const edgeFilament = smoothstep(0.22, 0.65, currentP) * (1.0 - smoothstep(0.75, 1.0, currentP) * 0.55);

  const heightBuf = render._hBuf;
  for (let i = 0; i < SIM_W * SIM_H; i++) {
    const v0 = sparse[i];
    const v1 = filigree[i];
    const v2 = mature[i];
    const base = v0 * (1 - toFiligree) + v1 * toFiligree;
    const grown = base * (1 - toImaged) + v2 * toImaged;
    // Add crisp contour-hugging tendrils during filigree phase
    const contour = edgeMap[i] * edgeFilament * (0.28 + 0.55 * luma[i]);
    heightBuf[i] = Math.min(1.8, grown + contour * 0.58);
  }

  for (let y = 0; y < SIM_H; y++) {
    const row = y * SIM_W;
    const yUp = y > 0 ? y - 1 : y;
    const yDn = y < SIM_H - 1 ? y + 1 : y;
    for (let x = 0; x < SIM_W; x++) {
      const i = row + x;
      const h = heightBuf[i];

      // Wet agar normal specular highlight from vein thickness gradient
      const xL = x > 0 ? x - 1 : x;
      const xR = x < SIM_W - 1 ? x + 1 : x;
      const dx = heightBuf[row + xR] - heightBuf[row + xL];
      const dy = heightBuf[yDn * SIM_W + x] - heightBuf[yUp * SIM_W + x];
      const nx = -dx * 2.8;
      const ny = -dy * 2.8;
      const nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      const specDot = Math.max(0, (nx * -0.45 + ny * -0.58 + nz * 0.68) * invLen);
      const spec = Math.pow(specDot, 16) * clamp(h * 1.4, 0, 1) * 0.95;

      // Amber-gold mucilage ramp: deep resin -> luminous amber -> hot honey highlight
      const t = clamp(h * 0.96, 0, 1);
      const glow = Math.pow(t, 0.85);
      const core = Math.pow(t, 2.15);

      // Darken vein pigment into etched umber capillaries as image fills in
      const rGlow = glow * 232 + core * 34 + spec * 255;
      const gGlow = glow * 124 + core * 88 + spec * 224;
      const bGlow = glow * 22 + core * 48 + spec * 165;

      const rEtch = 48 + t * 112;
      const gEtch = 26 + t * 62;
      const bEtch = 12 + t * 24;

      const r = rGlow * (1 - toImaged * 0.78) + rEtch * (toImaged * 0.78);
      const g = gGlow * (1 - toImaged * 0.78) + gEtch * (toImaged * 0.78);
      const b = bGlow * (1 - toImaged * 0.78) + bEtch * (toImaged * 0.78);

      const alpha = clamp(Math.pow(t, 0.9) * 1.24 * veinFade + spec * 0.42 * veinFade, 0, 1);
      const o = i * 4;
      pixels[o] = clamp(r, 0, 255);
      pixels[o + 1] = clamp(g, 0, 255);
      pixels[o + 2] = clamp(b, 0, 255);
      pixels[o + 3] = Math.round(alpha * 255);
    }
  }
  veinCtx.putImageData(veinImgData, 0, 0);

  // Paint deep black agar base
  ctx.fillStyle = '#060504';
  ctx.fillRect(0, 0, viewW, viewH);

  const { dx, dy, dw, dh } = computeCoverRect(plateImg.naturalWidth, plateImg.naturalHeight, viewW, viewH);

  // Subtle wet agar dish radial sheen
  const agarGrad = ctx.createRadialGradient(
    viewW * 0.56,
    viewH * 0.42,
    viewW * 0.04,
    viewW * 0.5,
    viewH * 0.5,
    viewW * 0.72
  );
  agarGrad.addColorStop(0, 'rgba(34, 24, 14, 0.52)');
  agarGrad.addColorStop(0.55, 'rgba(10, 8, 6, 0.35)');
  agarGrad.addColorStop(1, 'rgba(2, 2, 1, 0.92)');
  ctx.fillStyle = agarGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // Reveal the underlying photograph as veins thicken and darken into tone
  const imgAlpha = smoothstep(0.24, 0.92, currentP);
  if (imgAlpha > 0.004) {
    ctx.save();
    ctx.globalAlpha = imgAlpha * 0.98;
    ctx.filter = `brightness(${(0.52 + 0.44 * imgAlpha).toFixed(2)}) contrast(${(1.18 - 0.14 * imgAlpha).toFixed(2)}) saturate(${(0.45 + 0.58 * imgAlpha).toFixed(2)})`;
    ctx.drawImage(plateImg, dx, dy, dw, dh);
    ctx.restore();
  }

  // Faint amber ghost of the plate horizon even at stop 0 for spatial grounding
  if (imgAlpha < 0.3) {
    ctx.save();
    ctx.globalAlpha = 0.06 * (1 - imgAlpha * 2.5);
    ctx.drawImage(plateImg, dx, dy, dw, dh);
    ctx.restore();
  }

  // Composite wet amber Physarum network
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.globalCompositeOperation = currentP < 0.65 ? 'screen' : 'source-over';
  ctx.drawImage(veinCanvas, dx, dy, dw, dh);
  ctx.restore();

  // Add subtle warm agar glow pass during foraging and filigree
  if (currentP < 0.78) {
    const haloAlpha = (1 - smoothstep(0.35, 0.78, currentP)) * 0.34;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = haloAlpha;
    for (const [nx, ny] of nodes) {
      const sx = dx + (nx / SIM_W) * dw;
      const sy = dy + (ny / SIM_H) * dh;
      const rad = Math.max(dw, dh) * (0.045 + currentP * 0.03);
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
      g.addColorStop(0, 'rgba(255, 212, 128, 0.75)');
      g.addColorStop(0.35, 'rgba(220, 124, 24, 0.25)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
    }
    ctx.restore();
  }

  // Delicate capillary vignette framing the agar plate
  const vig = ctx.createRadialGradient(
    viewW * 0.5,
    viewH * 0.48,
    Math.min(viewW, viewH) * 0.28,
    viewW * 0.5,
    viewH * 0.5,
    Math.max(viewW, viewH) * 0.76
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, `rgba(4, 3, 2, ${(0.72 - toImaged * 0.34).toFixed(2)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);
}
render._hBuf = new Float32Array(SIM_W * SIM_H);

function init() {
  const img = new Image();
  img.onload = () => {
    plateImg = img;
    fieldData = buildNutrientField(img);
    simData = simulatePhysarum(fieldData.nutrient);

    veinCanvas = document.createElement('canvas');
    veinCanvas.width = SIM_W;
    veinCanvas.height = SIM_H;
    veinCtx = veinCanvas.getContext('2d');
    veinImgData = veinCtx.createImageData(SIM_W, SIM_H);

    resize();
    window.addEventListener('resize', resize);

    const proxy = { p: 0 };
    if (reducedMotion) {
      ScrollTrigger.create({
        trigger: track,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => render(self.progress),
      });
      render(0);
    } else {
      gsap.to(proxy, {
        p: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: track,
          start: 'top top',
          end: 'bottom bottom',
          scrub: SCRUB,
        },
        onUpdate: () => render(proxy.p),
      });
      render(0);
    }
  };
  img.src = PLATE_SRC;
}

init();
