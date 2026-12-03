/**
 * Rainbow prism arc and drifting mist.
 *
 * A collimated white ray enters a glass triangular prism, refracts internally, and fans out
 * into a luminous spectral rainbow arc spanning 380–700 nm. Pre-baked mist sprites drift
 * continuously through the beam, lighting up in the exact spectral band they cross while the
 * prism gently sweeps incidence angle for continuous optical motion.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPECTRAL_BANDS = 18; // continuous wavelength ribbons forming the rainbow arc
const MIST_COUNT = 88; // drifting mist clouds illuminated by the refracted spectrum
const MOTE_COUNT = 140; // sunlit micro-droplets sparkling along the beam and arc
const MIST_SPEED = 56; // horizontal drift velocity of mist clouds (px/s)
const SWEEP_PERIOD = 6.4; // seconds for one gentle prism incidence oscillation
const SWEEP_AMPLITUDE = 0.085; // radians of rainbow elevation sweep across the chamber
const PRISM_X = 0.31; // normalized horizontal position of the crystal prism
const PRISM_Y = 0.34; // normalized vertical position of the crystal prism
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let scale = 1;
let prismCx = 370;
let prismCy = 316;
let prismSize = 118;

// Pre-bake white + 7 spectral-tinted radial mist puff sprites once (zero per-frame gradients).
const HUE_STOPS = [
  [255, 62, 78],   // crimson 700nm
  [255, 146, 54],  // amber
  [255, 224, 72],  // gold
  [82, 232, 134],  // emerald
  [64, 206, 255],  // cyan
  [92, 130, 255],  // indigo
  [168, 86, 255],  // violet 380nm
];

function makeMistSprite(r, g, b, coreAlpha) {
  const size = 128;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = off.getContext('2d');
  const half = size / 2;
  const grad = c.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${coreAlpha})`);
  grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${coreAlpha * 0.44})`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  c.fillStyle = grad;
  c.fillRect(0, 0, size, size);
  return off;
}

const neutralMist = makeMistSprite(188, 206, 230, 0.24);
const prismGlow = makeMistSprite(255, 252, 245, 0.85);
const spectralMist = HUE_STOPS.map(([r, g, b]) => makeMistSprite(r, g, b, 0.34));

let seed = 2819;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Drifting mist cloud pool.
const mx = new Float32Array(MIST_COUNT);
const my = new Float32Array(MIST_COUNT);
const mvx = new Float32Array(MIST_COUNT);
const mvy = new Float32Array(MIST_COUNT);
const mr = new Float32Array(MIST_COUNT);
const mPhase = new Float32Array(MIST_COUNT);

// Sparkling mist micro-droplets.
const dx = new Float32Array(MOTE_COUNT);
const dy = new Float32Array(MOTE_COUNT);
const dvx = new Float32Array(MOTE_COUNT);
const dvy = new Float32Array(MOTE_COUNT);
const dPhase = new Float32Array(MOTE_COUNT);

function spectralRgb(u) {
  const scaled = Math.max(0, Math.min(1, u)) * (HUE_STOPS.length - 1);
  const idx = Math.min(HUE_STOPS.length - 2, Math.floor(scaled));
  const f = scaled - idx;
  const a = HUE_STOPS[idx];
  const b = HUE_STOPS[idx + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);

  prismCx = width * PRISM_X;
  prismCy = height * PRISM_Y;
  prismSize = 114 * scale;

  seed = 2819;
  for (let i = 0; i < MIST_COUNT; i++) {
    mx[i] = rand() * (width + 240 * scale) - 120 * scale;
    my[i] = height * (0.12 + rand() * 0.82);
    mvx[i] = (MIST_SPEED * (0.6 + rand() * 0.9)) * scale;
    mvy[i] = ((rand() - 0.56) * 18) * scale;
    mr[i] = (68 + rand() * 116) * scale;
    mPhase[i] = rand() * Math.PI * 2;
  }

  for (let i = 0; i < MOTE_COUNT; i++) {
    dx[i] = rand() * width;
    dy[i] = rand() * height;
    dvx[i] = (16 + rand() * 34) * scale;
    dvy[i] = (-8 - rand() * 16) * scale;
    dPhase[i] = rand() * Math.PI * 2;
  }
}

// Evaluate vertical center of rainbow band u (0 = red outer, 1 = violet inner) at screen x.
function arcCurveY(x, u, sweep) {
  const exitX = prismCx + prismSize * 0.42;
  const exitY = prismCy - prismSize * 0.04 + (u - 0.5) * prismSize * 0.36;
  const span = Math.max(1, width - exitX);
  const t = Math.max(0, (x - exitX) / span);
  // Parabolic-like optical rainbow arc rising from prism then arching gracefully downward.
  const rise = (-210 - (1 - u) * 125 + sweep * 520) * scale;
  const drop = (310 + u * 165) * scale;
  return exitY + rise * t + drop * t * t;
}

function drawPrismAndBeams(time, sweep) {
  // Equilateral glass prism vertices (slightly tilted for optical elegance).
  const rot = -0.05 + sweep * 0.35;
  const verts = [];
  for (let k = 0; k < 3; k++) {
    const a = -Math.PI * 0.5 + rot + (k * Math.PI * 2) / 3;
    verts.push([prismCx + Math.cos(a) * prismSize, prismCy + Math.sin(a) * prismSize]);
  }

  // Entry point on left face, exit fan along right face.
  const entryX = prismCx - prismSize * 0.44;
  const entryY = prismCy + prismSize * 0.06;
  const sourceX = -20;
  const sourceY = prismCy + (48 - sweep * 190) * scale;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // 1. Incoming collimated white light ray (outer soft glow + crisp core).
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(218, 234, 255, 0.16)';
  ctx.lineWidth = 28 * scale;
  ctx.beginPath();
  ctx.moveTo(sourceX, sourceY);
  ctx.lineTo(entryX, entryY);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 253, 246, 0.88)';
  ctx.lineWidth = 5.5 * scale;
  ctx.beginPath();
  ctx.moveTo(sourceX, sourceY);
  ctx.lineTo(entryX, entryY);
  ctx.stroke();

  // Entry refraction flash on glass face.
  const gR = 54 * scale;
  ctx.globalAlpha = 0.65;
  ctx.drawImage(prismGlow, entryX - gR, entryY - gR, gR * 2, gR * 2);
  ctx.globalAlpha = 1;

  // 2. Internal refracted dispersion wedge inside the crystal prism.
  const exitX = prismCx + prismSize * 0.42;
  const exitTopY = prismCy - prismSize * 0.22;
  const exitBotY = prismCy + prismSize * 0.14;
  const wedgeGrad = ctx.createLinearGradient(entryX, entryY, exitX, (exitTopY + exitBotY) * 0.5);
  wedgeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  wedgeGrad.addColorStop(1, 'rgba(220, 236, 255, 0.28)');
  ctx.fillStyle = wedgeGrad;
  ctx.beginPath();
  ctx.moveTo(entryX, entryY - 3 * scale);
  ctx.lineTo(exitX, exitTopY);
  ctx.lineTo(exitX, exitBotY);
  ctx.lineTo(entryX, entryY + 3 * scale);
  ctx.closePath();
  ctx.fill();

  // 3. Sweeping full-spectrum rainbow arc fanning from the exit face across the chamber.
  const segs = 46;
  const startX = exitX - 4 * scale;
  const endX = width + 40 * scale;

  for (let b = 0; b < SPECTRAL_BANDS; b++) {
    const u = b / (SPECTRAL_BANDS - 1);
    const [r, g, bl] = spectralRgb(u);
    const shimmer = 0.85 + 0.15 * Math.sin(time * 2.2 + b * 0.6);

    // Wide atmospheric glow ribbon.
    ctx.beginPath();
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const x = startX + (endX - startX) * t;
      const y = arcCurveY(x, u, sweep);
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${0.14 * shimmer})`;
    ctx.lineWidth = (22 + u * 10) * scale;
    ctx.stroke();

    // Crisp luminous inner spectral filament.
    ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${0.34 * shimmer})`;
    ctx.lineWidth = 6.5 * scale;
    ctx.stroke();
  }

  // Subtle secondary atmospheric reflection arc above the primary rainbow.
  for (let b = 0; b < 7; b++) {
    const u = b / 6;
    const [r, g, bl] = spectralRgb(1 - u); // secondary rainbow reverses spectral order
    ctx.beginPath();
    for (let s = 0; s <= 32; s++) {
      const t = s / 32;
      const x = startX + (endX - startX) * t;
      const y = arcCurveY(x, u, sweep) - (78 + t * 55) * scale;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, 0.055)`;
    ctx.lineWidth = 9 * scale;
    ctx.stroke();
  }

  ctx.restore();

  // 4. Faceted glass triangular prism body & crisp optical bevel reflections.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(verts[0][0], verts[0][1]);
  ctx.lineTo(verts[1][0], verts[1][1]);
  ctx.lineTo(verts[2][0], verts[2][1]);
  ctx.closePath();

  const glassFill = ctx.createLinearGradient(
    prismCx - prismSize,
    prismCy - prismSize,
    prismCx + prismSize,
    prismCy + prismSize
  );
  glassFill.addColorStop(0.0, 'rgba(215, 232, 255, 0.2)');
  glassFill.addColorStop(0.5, 'rgba(130, 156, 198, 0.07)');
  glassFill.addColorStop(1.0, 'rgba(255, 255, 255, 0.16)');
  ctx.fillStyle = glassFill;
  ctx.fill();

  // Inner facet refraction rib.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.2 * scale;
  ctx.beginPath();
  ctx.moveTo(verts[0][0], verts[0][1]);
  ctx.lineTo(prismCx + prismSize * 0.06, prismCy + prismSize * 0.12);
  ctx.lineTo(verts[1][0], verts[1][1]);
  ctx.moveTo(prismCx + prismSize * 0.06, prismCy + prismSize * 0.12);
  ctx.lineTo(verts[2][0], verts[2][1]);
  ctx.stroke();

  // Bright polished outer crystal edges.
  ctx.strokeStyle = 'rgba(232, 244, 255, 0.68)';
  ctx.lineWidth = 2.1 * scale;
  ctx.beginPath();
  ctx.moveTo(verts[0][0], verts[0][1]);
  ctx.lineTo(verts[1][0], verts[1][1]);
  ctx.lineTo(verts[2][0], verts[2][1]);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawMistAndMotes(time, sweep) {
  const exitX = prismCx + prismSize * 0.35;
  const wrapW = width + 260 * scale;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // Drifting mist clouds that light up in the rainbow hue of the band they glide through.
  for (let i = 0; i < MIST_COUNT; i++) {
    const x = ((mx[i] + time * mvx[i] + 130 * scale) % wrapW) - 130 * scale;
    const y = my[i] + Math.sin(time * 0.7 + mPhase[i]) * 24 * scale;
    const r = mr[i];

    // Base faint ambient mist cloud.
    ctx.globalAlpha = 0.24;
    ctx.drawImage(neutralMist, x - r, y - r, r * 2, r * 2);

    // If cloud overlaps the refracted rainbow arc, tint it dynamically with that wavelength.
    if (x > exitX - r * 0.4) {
      const yTop = arcCurveY(x, 0, sweep);
      const yBot = arcCurveY(x, 1, sweep);
      const bandMid = (yTop + yBot) * 0.5;
      const bandHalf = Math.max(24 * scale, Math.abs(yBot - yTop) * 0.55 + r * 0.42);
      const dist = Math.abs(y - bandMid);
      if (dist < bandHalf) {
        const u = Math.max(0, Math.min(1, (y - yTop) / Math.max(1, yBot - yTop)));
        const spriteIdx = Math.min(spectralMist.length - 1, Math.floor(u * spectralMist.length));
        const proximity = 1 - dist / bandHalf;
        ctx.globalAlpha = proximity * proximity * 0.78;
        ctx.drawImage(spectralMist[spriteIdx], x - r * 1.05, y - r * 1.05, r * 2.1, r * 2.1);
      }
    }
  }

  // Tiny sunlit mist droplets twinkling inside the incoming ray and rainbow arc.
  for (let i = 0; i < MOTE_COUNT; i++) {
    const x = ((dx[i] + time * dvx[i]) % width + width) % width;
    const y = ((dy[i] + time * dvy[i]) % height + height) % height;
    const twinkle = 0.4 + 0.6 * Math.sin(time * 4.2 + dPhase[i]);

    if (x > exitX) {
      const yTop = arcCurveY(x, 0, sweep);
      const yBot = arcCurveY(x, 1, sweep);
      if (y >= yTop - 36 * scale && y <= yBot + 36 * scale) {
        const u = Math.max(0, Math.min(1, (y - yTop) / Math.max(1, yBot - yTop)));
        const [r, g, b] = spectralRgb(u);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.85 * twinkle})`;
        ctx.globalAlpha = 1;
        ctx.fillRect(x, y, 2.6 * scale, 2.6 * scale);
        continue;
      }
    }
    ctx.fillStyle = `rgba(220, 232, 250, ${0.22 * twinkle})`;
    ctx.globalAlpha = 1;
    ctx.fillRect(x, y, 1.8 * scale, 1.8 * scale);
  }

  ctx.restore();
}

function render(time) {
  // Deep optical dark-chamber background.
  const bg = ctx.createRadialGradient(prismCx, prismCy, 10, prismCx, prismCy, width * 0.9);
  bg.addColorStop(0.0, '#121724');
  bg.addColorStop(0.45, '#0b0e17');
  bg.addColorStop(1.0, '#06080d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const sweep = Math.sin((time / SWEEP_PERIOD) * Math.PI * 2) * SWEEP_AMPLITUDE;
  drawPrismAndBeams(time, sweep);
  drawMistAndMotes(time, sweep);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
