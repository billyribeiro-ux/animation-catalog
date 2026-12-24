/**
 * Spore Print Gill Drop.
 *
 * A mushroom cap rests on cream botanical paper, then lifts as fine rust-brown spores rain
 * from its radial gills. Each grain's density and tone are sampled from a local photograph
 * modulated by radial gill channels, developing the full image in dry powder dust.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SPORE_COUNT = 9200; // deposited rust-brown powder grains composing the print
const GILL_COUNT = 84; // radial gill channels radiating from the cap center
const FALL_MOTE_COUNT = 460; // airborne spore motes drifting during the lift
const PRINT_CONTRAST = 1.35; // tonal contrast curve mapping photo luminance to spore density
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stageWrap = document.querySelector('[data-stage-wrap]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const stageEl = document.querySelector('[data-stage]');
const hoursEl = document.querySelector('[data-hours]');
const densityEl = document.querySelector('[data-density]');
const fillEl = document.querySelector('[data-fill]');

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

// Deterministic PRNG so the spore pattern is consistent across resizes and frames.
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Rust-brown spore palette (from pale ochre halo to deep sienna-umber)
const PALETTE = [
  'rgba(164, 86, 44, ',
  'rgba(138, 59, 25, ',
  'rgba(110, 42, 16, ',
  'rgba(82, 29, 11, ',
  'rgba(58, 19, 8, ',
];

let spores = [];
let fallMotes = [];
let photoPixels = null;
let photoSize = 256;
let currentProgress = reduced ? 1 : 0;

function samplePhotoDarkness(nx, ny) {
  if (!photoPixels) {
    // Fallback procedural landscape ridges before image finishes loading
    const ridge1 = 0.52 + Math.sin(nx * 5.2) * 0.12 + Math.cos(nx * 11.0) * 0.04;
    const ridge2 = 0.68 + Math.sin(nx * 3.8 + 1.4) * 0.1;
    if (ny > ridge2) return 0.85;
    if (ny > ridge1) return 0.62;
    return 0.22 + (1 - ny) * 0.18;
  }
  const ix = clamp(Math.floor(nx * (photoSize - 1)), 0, photoSize - 1);
  const iy = clamp(Math.floor(ny * (photoSize - 1)), 0, photoSize - 1);
  const idx = (iy * photoSize + ix) * 4;
  const r = photoPixels[idx] / 255;
  const g = photoPixels[idx + 1] / 255;
  const b = photoPixels[idx + 2] / 255;
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const darkness = clamp(Math.pow(1 - luma, PRINT_CONTRAST) * 1.15, 0.06, 1.0);
  return darkness;
}

function buildSpores() {
  const rng = createRng(90210);
  spores = [];

  for (let i = 0; i < SPORE_COUNT; i++) {
    // Radial distribution with subtle stipe void at the very center and blown dust rim
    const isHalo = i > SPORE_COUNT * 0.91;
    let r;
    if (isHalo) {
      r = 0.94 + Math.pow(rng(), 1.6) * 0.2;
    } else {
      r = 0.14 + Math.pow(rng(), 0.64) * 0.84;
    }

    const angle = rng() * Math.PI * 2;
    // Gill channel modulation: primary gills + shorter secondary lamellulae
    const primaryGill = 0.5 + 0.5 * Math.cos(angle * GILL_COUNT + Math.sin(r * 4.5) * 0.35);
    const secondaryGill = 0.5 + 0.5 * Math.cos(angle * (GILL_COUNT * 2) - 0.5);
    const gillWeight = r > 0.45 ? Math.max(primaryGill, secondaryGill * 0.82) : primaryGill;

    // Slight jitter off the gill line for fine powder scatter
    const jitter = (rng() - 0.5) * (isHalo ? 0.09 : 0.025);
    const px = Math.cos(angle) * r + jitter;
    const py = Math.sin(angle) * r + jitter;

    // Map [-1, 1] circle coordinates to [0, 1] photo coordinates
    const nx = clamp(px * 0.5 + 0.5, 0, 1);
    const ny = clamp(py * 0.5 + 0.5, 0, 1);
    const darkness = isHalo ? 0.28 * (1 - (r - 0.94) / 0.22) : samplePhotoDarkness(nx, ny);

    // Threshold probability so dark photo areas + gill rays get dense rust powder
    const keepChance = isHalo
      ? 0.65
      : clamp(darkness * 0.82 + gillWeight * 0.44 - 0.1, 0.14, 0.98);
    if (rng() > keepChance) continue;

    // Deposit arrival time: outer/dense gills begin earlier, fine details fill in through 0.92
    const threshold = isHalo
      ? 0.04 + rng() * 0.72
      : clamp(0.12 + (1 - darkness) * 0.32 + rng() * 0.46, 0.08, 0.94);

    const toneIdx = clamp(
      Math.floor((darkness * 0.75 + gillWeight * 0.25) * PALETTE.length),
      0,
      PALETTE.length - 1,
    );
    const size = isHalo ? 0.9 + rng() * 1.1 : 1.1 + darkness * 1.45 + rng() * 0.9;
    const alpha = isHalo
      ? 0.25 + rng() * 0.35
      : clamp(0.35 + darkness * 0.58, 0.32, 0.94);

    spores.push({ px, py, size, toneIdx, alpha, threshold });
  }

  fallMotes = [];
  for (let i = 0; i < FALL_MOTE_COUNT; i++) {
    const angle = rng() * Math.PI * 2;
    const rad = 0.12 + Math.sqrt(rng()) * 0.84;
    fallMotes.push({
      rx: Math.cos(angle) * rad,
      ry: Math.sin(angle) * rad,
      phase: rng(),
      speed: 0.7 + rng() * 0.9,
      driftX: (rng() - 0.5) * 0.14,
      size: 1.0 + rng() * 1.6,
      toneIdx: Math.floor(rng() * 4),
    });
  }
}

function drawPaperPlate(w, h, cx, cy, R) {
  // Warm rag paper backdrop
  ctx.fillStyle = '#f3ede0';
  ctx.fillRect(0, 0, w, h);

  // Subtle cream specimen sheet with soft deckled border and shadow
  const padX = Math.max(14, w * 0.04);
  const padY = Math.max(14, h * 0.035);
  const sx = padX;
  const sy = padY;
  const sw = w - padX * 2;
  const sh = h - padY * 2;

  ctx.save();
  ctx.shadowColor = 'rgba(54, 34, 18, 0.11)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#faf6ec';
  ctx.fillRect(sx, sy, sw, sh);
  ctx.restore();

  // Hairline botanical specimen frame
  ctx.strokeStyle = 'rgba(84, 54, 34, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + 10, sy + 10, sw - 20, sh - 20);

  // Fine registration crosshairs around the print center
  ctx.strokeStyle = 'rgba(116, 66, 36, 0.25)';
  ctx.beginPath();
  const tickR = R * 1.15;
  const tickLen = 10;
  ctx.moveTo(cx - tickR - tickLen, cy);
  ctx.lineTo(cx - tickR, cy);
  ctx.moveTo(cx + tickR, cy);
  ctx.lineTo(cx + tickR + tickLen, cy);
  ctx.moveTo(cx, cy - tickR - tickLen);
  ctx.lineTo(cx, cy - tickR);
  ctx.moveTo(cx, cy + tickR);
  ctx.lineTo(cx, cy + tickR + tickLen);
  ctx.stroke();

  // Subtle dashed circle indicating original cap seating footprint
  ctx.save();
  ctx.setLineDash([3, 6]);
  ctx.strokeStyle = 'rgba(130, 68, 34, 0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.99, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSporePrint(cx, cy, R, deposit) {
  if (deposit <= 0.001) return;

  // Soft warm rust undertone wash that develops underneath the powder grains
  const washAlpha = smoothstep(0.18, 0.95, deposit) * 0.14;
  if (washAlpha > 0.005) {
    const grad = ctx.createRadialGradient(cx, cy, R * 0.14, cx, cy, R * 1.08);
    grad.addColorStop(0, `rgba(250, 246, 236, 0)`);
    grad.addColorStop(0.2, `rgba(132, 54, 22, ${washAlpha})`);
    grad.addColorStop(0.88, `rgba(118, 44, 17, ${washAlpha * 0.85})`);
    grad.addColorStop(1, `rgba(148, 72, 34, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.08, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine radial gill-dust rays so the mycological gill structure reads clearly across the print
  const rayAlpha = smoothstep(0.14, 0.92, deposit) * 0.16;
  if (rayAlpha > 0.005) {
    ctx.save();
    ctx.strokeStyle = `rgba(122, 48, 19, ${rayAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.1;
    for (let g = 0; g < GILL_COUNT; g++) {
      const a = (g / GILL_COUNT) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 0.15, cy + Math.sin(a) * R * 0.15);
      ctx.lineTo(cx + Math.cos(a) * R * 0.97, cy + Math.sin(a) * R * 0.97);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Draw individual rust-brown spore grains using crisp fillRect for speed and matte powder texture
  for (let i = 0; i < spores.length; i++) {
    const sp = spores[i];
    if (deposit < sp.threshold) continue;
    const appear = clamp((deposit - sp.threshold) / 0.16, 0, 1);
    const a = (sp.alpha * appear).toFixed(3);
    ctx.fillStyle = `${PALETTE[sp.toneIdx]}${a})`;
    const x = cx + sp.px * R;
    const y = cy + sp.py * R;
    ctx.fillRect(x, y, sp.size, sp.size);
  }

  // Subtle pale cream stipe void in the center (where the stem met the plate)
  const voidAlpha = smoothstep(0.15, 0.8, deposit) * 0.72;
  const stipeGrad = ctx.createRadialGradient(cx, cy, R * 0.04, cx, cy, R * 0.16);
  stipeGrad.addColorStop(0, `rgba(250, 246, 236, ${voidAlpha})`);
  stipeGrad.addColorStop(0.65, `rgba(246, 238, 224, ${voidAlpha * 0.55})`);
  stipeGrad.addColorStop(1, 'rgba(250, 246, 236, 0)');
  ctx.fillStyle = stipeGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function drawFallingSpores(cx, cy, R, capX, capY, capScaleY, fallStrength, progress) {
  if (fallStrength <= 0.01) return;

  for (let i = 0; i < fallMotes.length; i++) {
    const m = fallMotes[i];
    // Deterministic travel from cap gills down toward the print plate
    const travel = (m.phase + progress * 2.4 * m.speed) % 1;
    const startX = capX + m.rx * R * 0.92;
    const startY = capY + m.ry * R * capScaleY * 0.85;
    const endX = cx + m.rx * R;
    const endY = cy + m.ry * R;

    const x = startX + (endX - startX) * travel + Math.sin(travel * Math.PI) * m.driftX * R;
    const y = startY + (endY - startY) * travel;

    const fade = Math.sin(travel * Math.PI) * fallStrength;
    if (fade <= 0.02) continue;

    ctx.fillStyle = `${PALETTE[m.toneIdx]}${(fade * 0.78).toFixed(3)})`;
    ctx.fillRect(x, y, m.size, m.size * 1.35);
  }
}

function drawMushroomCap(cx, cy, R, progress) {
  // Cap rests centered on the plate at progress = 0, lifts up-right smoothly through 0.55,
  // and exits cleanly above the plate by progress = 0.88 so the full print sits unobstructed.
  const lift = smoothstep(0.08, 0.86, progress);
  const capAlpha = 1 - smoothstep(0.72, 0.9, progress);
  if (capAlpha <= 0.01) return;

  const capX = cx + lift * R * 0.34;
  const capY = cy - lift * R * 0.72;
  // Perspective tilt as the cap lifts so we see the underside gills shedding spores
  const tilt = smoothstep(0.05, 0.65, progress);
  const gillReveal = smoothstep(0.14, 0.58, progress);
  const scaleY = 1 - tilt * 0.42;

  // Cast shadow on the cream paper softens and drifts as the cap rises
  ctx.save();
  ctx.globalAlpha = capAlpha * (1 - lift * 0.68);
  const shadowOffsetX = 10 + lift * 38;
  const shadowOffsetY = 14 + lift * 24;
  const shGrad = ctx.createRadialGradient(
    cx + shadowOffsetX,
    cy + shadowOffsetY,
    R * 0.35,
    cx + shadowOffsetX,
    cy + shadowOffsetY,
    R * (1.06 + lift * 0.14),
  );
  shGrad.addColorStop(0, 'rgba(42, 22, 10, 0.38)');
  shGrad.addColorStop(0.75, 'rgba(42, 22, 10, 0.18)');
  shGrad.addColorStop(1, 'rgba(42, 22, 10, 0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.arc(cx + shadowOffsetX, cy + shadowOffsetY, R * (1.08 + lift * 0.14), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Falling spore rain between the lifted gills and the plate
  const fallStrength = smoothstep(0.12, 0.32, progress) * (1 - smoothstep(0.68, 0.86, progress));
  drawFallingSpores(cx, cy, R, capX, capY + R * 0.12 * gillReveal, scaleY, fallStrength, progress);

  // Draw the underside gills peeking out below the lifted cap rim
  ctx.save();
  ctx.globalAlpha = capAlpha;
  if (gillReveal > 0.02) {
    ctx.save();
    ctx.translate(capX, capY + R * 0.1 * gillReveal);
    ctx.scale(1, scaleY);

    // Cream-rust gill bed
    const gillGrad = ctx.createRadialGradient(0, 0, R * 0.08, 0, 0, R);
    gillGrad.addColorStop(0, '#eadcc6');
    gillGrad.addColorStop(0.55, '#c99772');
    gillGrad.addColorStop(1, '#7a3c20');
    ctx.fillStyle = gillGrad;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.97, 0, Math.PI * 2);
    ctx.fill();

    // Radial gill lamellae lines
    ctx.strokeStyle = 'rgba(72, 28, 12, 0.5)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 60; g++) {
      const a = (g / 60) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * R * 0.14, Math.sin(a) * R * 0.14);
      ctx.lineTo(Math.cos(a) * R * 0.96, Math.sin(a) * R * 0.96);
      ctx.stroke();
    }

    // Cut stipe stub in the center of the gills
    ctx.fillStyle = '#efe5d3';
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Draw the top dome of the mushroom cap (rich organic sienna/umber pileus)
  ctx.save();
  ctx.translate(capX, capY - R * 0.04 * gillReveal);
  ctx.scale(1, scaleY);

  // Slightly organic undulating cap contour
  ctx.beginPath();
  const segs = 72;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const wobble =
      1 + Math.sin(a * 5 + 0.6) * 0.018 + Math.cos(a * 9 - 0.3) * 0.01 + Math.sin(a * 3) * 0.012;
    const x = Math.cos(a) * R * wobble;
    const y = Math.sin(a) * R * wobble;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const domeGrad = ctx.createRadialGradient(-R * 0.24, -R * 0.24, R * 0.06, 0, 0, R * 1.04);
  domeGrad.addColorStop(0, '#c67a47');
  domeGrad.addColorStop(0.28, '#9b4f26');
  domeGrad.addColorStop(0.68, '#652d14');
  domeGrad.addColorStop(0.93, '#3f1a0a');
  domeGrad.addColorStop(1, '#2b1106');
  ctx.fillStyle = domeGrad;
  ctx.fill();

  // Clip fibrous radial cap striations inside the dome
  ctx.clip();
  ctx.strokeStyle = 'rgba(235, 185, 138, 0.12)';
  ctx.lineWidth = 1.2;
  for (let s = 0; s < 56; s++) {
    const a = (s / 56) * Math.PI * 2;
    const inner = R * (0.12 + ((s * 17) % 10) * 0.02);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02);
    ctx.stroke();
  }

  // Subtle pale rim highlight along top-left edge
  ctx.strokeStyle = 'rgba(248, 224, 194, 0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.985, Math.PI * 0.95, Math.PI * 1.75);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function updateLedger(progress) {
  const totalMinutes = Math.round(progress * 14 * 60);
  const hrs = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mins = String(totalMinutes % 60).padStart(2, '0');
  hoursEl.textContent = `${hrs}h ${mins}m`;

  const deposit = smoothstep(0.05, 0.95, progress);
  densityEl.textContent = `${String(Math.round(deposit * 100)).padStart(2, '0')}%`;
  gsap.set(fillEl, { scaleX: progress });

  if (progress < 0.25) {
    stageEl.textContent = '01 · Capped Plate';
  } else if (progress < 0.78) {
    stageEl.textContent = '02 · First Fall';
  } else {
    stageEl.textContent = '03 · Full Spore Print';
  }
}

function render(progress) {
  currentProgress = clamp(progress, 0, 1);
  const rect = stageWrap.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const cx = w * 0.5;
  const cy = h * 0.54;
  const R = Math.min(w, h) * 0.34;

  drawPaperPlate(w, h, cx, cy, R);

  // Deposit rises smoothly across the scroll: faint rim dust at 0, half-developed at 0.5, full at 1.0
  const deposit = 0.06 + smoothstep(0.06, 0.94, currentProgress) * 0.94;
  drawSporePrint(cx, cy, R, deposit);
  drawMushroomCap(cx, cy, R, currentProgress);
  updateLedger(currentProgress);
}

// Build fallback spores immediately so the first paint is never empty
buildSpores();
render(currentProgress);

// Load local photograph and rebuild the spore map from its luminance
const img = new Image();
img.src = '/assets/depth-color.jpg';
img.onload = () => {
  const off = document.createElement('canvas');
  off.width = photoSize;
  off.height = photoSize;
  const octx = off.getContext('2d');
  // Center-crop the landscape photo into the circular spore plate
  const aspect = img.naturalWidth / img.naturalHeight;
  const drawH = photoSize;
  const drawW = drawH * aspect;
  const dx = (photoSize - drawW) * 0.5;
  octx.drawImage(img, dx, 0, drawW, drawH);
  photoPixels = octx.getImageData(0, 0, photoSize, photoSize).data;
  buildSpores();
  render(currentProgress);
};

if (!reduced) {
  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      render(self.progress);
    },
  });
}

window.addEventListener('resize', () => render(currentProgress));
