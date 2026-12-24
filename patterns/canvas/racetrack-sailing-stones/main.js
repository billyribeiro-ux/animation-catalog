/**
 * Racetrack Sailing Stones.
 *
 * Scroll scrubs a single winter event across Death Valley's Racetrack Playa under a
 * dolomite ridge. As scroll progress advances from 0 to 1, thin windowpane ice breaks
 * into drifting shards behind three dolomite stones while each glides along a curving
 * wind-driven path, carving a lengthening furrow until the ice vanishes on the dry playa.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const HORIZON_Y = 0.43; // horizon line as a fraction of viewport height
const ICE_BREAK_START = 0.18; // scroll fraction where the ice sheet begins fracturing
const ICE_GONE_AT = 0.84; // scroll fraction where meltwater and ice finish evaporating
const STONES = [
  {
    // Hero foreground stone
    size: 46,
    p0: [0.22, 0.72],
    p1: [0.46, 0.78],
    p2: [0.66, 0.74],
    p3: [0.85, 0.83],
    seed: 17,
    baseTrail: 0.08,
  },
  {
    // Midground stone
    size: 28,
    p0: [0.16, 0.56],
    p1: [0.36, 0.59],
    p2: [0.54, 0.56],
    p3: [0.74, 0.61],
    seed: 43,
    baseTrail: 0.07,
  },
  {
    // Far-midground stone
    size: 18,
    p0: [0.32, 0.49],
    p1: [0.49, 0.51],
    p2: [0.64, 0.49],
    p3: [0.82, 0.52],
    seed: 89,
    baseTrail: 0.06,
  },
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 0;
let height = 0;
let currentProgress = 0;

function makeRng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// Precompute dolomite ridge profile (low on the far left to keep copy clear, rising across center-right)
const RIDGE_MAIN = [
  [0.0, 0.43],
  [0.14, 0.39],
  [0.26, 0.38],
  [0.36, 0.34],
  [0.45, 0.25],
  [0.54, 0.31],
  [0.64, 0.22],
  [0.74, 0.28],
  [0.84, 0.24],
  [0.93, 0.32],
  [1.0, 0.37],
];

const RIDGE_FORE = [
  [0.0, 0.43],
  [0.16, 0.41],
  [0.31, 0.39],
  [0.44, 0.35],
  [0.58, 0.32],
  [0.71, 0.36],
  [0.83, 0.33],
  [0.94, 0.38],
  [1.0, 0.40],
];

// Precompute polygonal playa mud-crack lines (normalized x, perspective depth z in 0..1)
const crackRng = makeRng(314);
const CRACKS = Array.from({ length: 54 }, () => {
  const x = crackRng();
  const z = 0.08 + crackRng() * 0.9;
  const len = 0.035 + crackRng() * 0.07;
  const angle = (crackRng() - 0.5) * 1.1;
  return { x, z, len, angle };
});

// Precompute breaking ice shards that raft behind the stones
const shardRng = makeRng(709);
const SHARDS = Array.from({ length: 34 }, (_, i) => {
  const cx = 0.06 + shardRng() * 0.78;
  const cy = 0.48 + shardRng() * 0.42;
  const rx = 18 + shardRng() * 44;
  const ry = 6 + shardRng() * 14;
  const rot = (shardRng() - 0.5) * 0.55;
  const driftX = 0.04 + shardRng() * 0.14;
  const driftY = (shardRng() - 0.42) * 0.045;
  const fadeStart = 0.32 + (i / 34) * 0.34;
  const sides = 4 + Math.floor(shardRng() * 3);
  const pts = Array.from({ length: sides }, (__, k) => {
    const a = (k / sides) * Math.PI * 2 + (shardRng() - 0.5) * 0.4;
    const rad = 0.72 + shardRng() * 0.35;
    return [Math.cos(a) * rad, Math.sin(a) * rad];
  });
  return { cx, cy, rx, ry, rot, driftX, driftY, fadeStart, pts };
});

// Cubic Bezier evaluation for stone paths
function evalBezier(stone, t) {
  const u = Math.max(0, Math.min(1, t));
  const inv = 1 - u;
  const x =
    inv * inv * inv * stone.p0[0] +
    3 * inv * inv * u * stone.p1[0] +
    3 * inv * u * u * stone.p2[0] +
    u * u * u * stone.p3[0];
  const y =
    inv * inv * inv * stone.p0[1] +
    3 * inv * inv * u * stone.p1[1] +
    3 * inv * u * u * stone.p2[1] +
    u * u * u * stone.p3[1];
  return [x * width, y * height];
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function drawDolomiteStone(cx, cy, size, seed) {
  const rng = makeRng(seed);
  const rx = size * 0.72;
  const ry = size * 0.5;

  ctx.save();
  // Grounded shadow on playa
  ctx.beginPath();
  ctx.ellipse(cx + size * 0.16, cy + ry * 0.62, rx * 1.08, ry * 0.52, 0.06, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(58, 43, 29, 0.42)';
  ctx.fill();

  // Angular dolomite silhouette
  const pts = [
    [-rx * 0.95, ry * 0.32],
    [-rx * 0.72, -ry * 0.58],
    [-rx * 0.14, -ry * 0.96],
    [rx * 0.48, -ry * 0.78],
    [rx * 0.96, -ry * 0.1],
    [rx * 0.84, ry * 0.52],
    [rx * 0.12, ry * 0.66],
    [-rx * 0.65, ry * 0.58],
  ].map(([px, py]) => [cx + px + (rng() - 0.5) * size * 0.08, cy + py + (rng() - 0.5) * size * 0.06]);

  // Base rock fill (dolomite grey)
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = '#5e6066';
  ctx.fill();

  // Sunlit dawn-rose top-left facet
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  ctx.lineTo(pts[1][0], pts[1][1]);
  ctx.lineTo(pts[2][0], pts[2][1]);
  ctx.lineTo(pts[3][0], pts[3][1]);
  ctx.lineTo(cx + rx * 0.08, cy - ry * 0.06);
  ctx.closePath();
  ctx.fillStyle = '#978d8e';
  ctx.fill();

  // Deep shadow right-bottom facet
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.08, cy - ry * 0.06);
  ctx.lineTo(pts[4][0], pts[4][1]);
  ctx.lineTo(pts[5][0], pts[5][1]);
  ctx.lineTo(pts[6][0], pts[6][1]);
  ctx.closePath();
  ctx.fillStyle = '#3f4249';
  ctx.fill();

  // Subtle dolomite mineral vein + crisp edge
  ctx.beginPath();
  ctx.moveTo(pts[1][0], pts[1][1]);
  ctx.lineTo(cx + rx * 0.08, cy - ry * 0.06);
  ctx.lineTo(pts[6][0], pts[6][1]);
  ctx.strokeStyle = 'rgba(235, 226, 218, 0.28)';
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.strokeStyle = '#2d2f35';
  ctx.lineWidth = Math.max(1.2, size * 0.035);
  ctx.stroke();
  ctx.restore();
}

function render(rawProgress) {
  const p = clamp01(rawProgress);
  currentProgress = p;

  const hy = height * HORIZON_Y;
  const iceMelt = clamp01((p - ICE_BREAK_START) / (ICE_GONE_AT - ICE_BREAK_START));
  const iceSheetAlpha = clamp01(1 - iceMelt * 2.2);

  // 1. Dawn rose sky (warms slightly as winter morning clears)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, hy);
  skyGrad.addColorStop(0, '#323748');
  skyGrad.addColorStop(0.45, '#7c6b7c');
  skyGrad.addColorStop(0.78, '#d99b9b');
  skyGrad.addColorStop(1, '#f3cbb3');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, hy + 2);

  // Subtle dawn glow behind eastern ridge
  const sunX = width * (0.76 + p * 0.04);
  const sunY = hy - height * (0.04 + p * 0.04);
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, width * 0.38);
  sunGlow.addColorStop(0, 'rgba(255, 232, 208, 0.55)');
  sunGlow.addColorStop(0.45, 'rgba(241, 178, 162, 0.22)');
  sunGlow.addColorStop(1, 'rgba(241, 178, 162, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, width, hy + 2);

  // 2. Distant dolomite ridge
  ctx.beginPath();
  ctx.moveTo(0, hy + 2);
  RIDGE_MAIN.forEach(([rx, ry]) => ctx.lineTo(rx * width, ry * height));
  ctx.lineTo(width, hy + 2);
  ctx.closePath();
  const ridgeGrad = ctx.createLinearGradient(0, height * 0.22, 0, hy);
  ridgeGrad.addColorStop(0, '#7e7d85');
  ridgeGrad.addColorStop(0.6, '#62636b');
  ridgeGrad.addColorStop(1, '#525158');
  ctx.fillStyle = ridgeGrad;
  ctx.fill();

  // Sunlit dolomite facets on eastern slopes
  ctx.fillStyle = 'rgba(222, 185, 176, 0.24)';
  for (let i = 1; i < RIDGE_MAIN.length - 1; i += 2) {
    const [x1, y1] = RIDGE_MAIN[i];
    const [x2, y2] = RIDGE_MAIN[i + 1];
    ctx.beginPath();
    ctx.moveTo(x1 * width, y1 * height);
    ctx.lineTo(x2 * width, y2 * height);
    ctx.lineTo(x1 * width + width * 0.03, hy);
    ctx.closePath();
    ctx.fill();
  }

  // Foreground dolomite foothills
  ctx.beginPath();
  ctx.moveTo(0, hy + 2);
  RIDGE_FORE.forEach(([rx, ry]) => ctx.lineTo(rx * width, ry * height));
  ctx.lineTo(width, hy + 2);
  ctx.closePath();
  ctx.fillStyle = '#4c4d54';
  ctx.fill();

  // 3. Playa tan floor
  const playaGrad = ctx.createLinearGradient(0, hy, 0, height);
  playaGrad.addColorStop(0, '#cbb08e');
  playaGrad.addColorStop(0.35, '#d5b994');
  playaGrad.addColorStop(1, '#ba9870');
  ctx.fillStyle = playaGrad;
  ctx.fillRect(0, hy, width, height - hy);

  // Subtle polygonal desiccation cracks (sharper as playa dries)
  const crackAlpha = lerp(0.11, 0.28, iceMelt);
  ctx.save();
  ctx.strokeStyle = `rgba(92, 68, 44, ${crackAlpha.toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  CRACKS.forEach((c) => {
    const py = hy + Math.pow(c.z, 1.35) * (height - hy);
    const px = c.x * width;
    const dx = Math.cos(c.angle) * c.len * width * (0.4 + c.z * 0.9);
    const dy = Math.sin(c.angle) * c.len * height * 0.24 * c.z;
    ctx.moveTo(px - dx * 0.5, py - dy * 0.5);
    ctx.lineTo(px + dx * 0.5, py + dy * 0.5);
  });
  ctx.stroke();
  ctx.restore();

  // 4. Thin winter meltwater sheen & intact ice sheet (fades as winter dries)
  const meltWaterAlpha = clamp01(1 - iceMelt * 1.12);
  if (meltWaterAlpha > 0.01) {
    const waterGrad = ctx.createLinearGradient(0, hy + 8, 0, height);
    waterGrad.addColorStop(0, `rgba(229, 210, 216, ${(0.36 * meltWaterAlpha).toFixed(3)})`);
    waterGrad.addColorStop(0.55, `rgba(196, 218, 232, ${(0.3 * meltWaterAlpha).toFixed(3)})`);
    waterGrad.addColorStop(1, `rgba(166, 194, 214, ${(0.22 * meltWaterAlpha).toFixed(3)})`);
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, hy + 4, width, height - hy - 4);
  }

  // Intact windowpane ice sheet at start (progress ~ 0..0.35)
  if (iceSheetAlpha > 0.02) {
    ctx.save();
    ctx.fillStyle = `rgba(232, 242, 248, ${(0.34 * iceSheetAlpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(0, hy + height * 0.06);
    ctx.lineTo(width * (0.86 - iceMelt * 0.32), hy + height * 0.08);
    ctx.lineTo(width * (0.78 - iceMelt * 0.35), height * 0.94);
    ctx.lineTo(0, height * 0.96);
    ctx.closePath();
    ctx.fill();

    // Hairline stress fractures across the ice sheet
    ctx.strokeStyle = `rgba(255, 252, 250, ${(0.55 * iceSheetAlpha).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let k = 0; k < 9; k++) {
      const sy = hy + height * (0.09 + k * 0.055);
      ctx.moveTo(width * 0.04, sy);
      ctx.lineTo(width * (0.32 + (k % 3) * 0.14), sy + (k % 2 ? 12 : -9));
      ctx.lineTo(width * (0.64 - iceMelt * 0.2), sy + 6);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 5. Carved stone trails (drawn back-to-front by stone depth)
  const orderedStones = [...STONES].sort((a, b) => a.p0[1] - b.p0[1]);
  orderedStones.forEach((stone) => {
    const stoneT = clamp01(stone.baseTrail + p * (1 - stone.baseTrail));
    const samples = 44;

    // Raised mud berm edges + dark damp furrow center
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer lighter berm rim
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const [sx, sy] = evalBezier(stone, (i / samples) * stoneT);
      if (i === 0) ctx.moveTo(sx, sy + stone.size * 0.28);
      else ctx.lineTo(sx, sy + stone.size * 0.28);
    }
    ctx.strokeStyle = 'rgba(235, 212, 180, 0.65)';
    ctx.lineWidth = stone.size * 0.92;
    ctx.stroke();

    // Inner carved furrow groove
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const [sx, sy] = evalBezier(stone, (i / samples) * stoneT);
      if (i === 0) ctx.moveTo(sx, sy + stone.size * 0.28);
      else ctx.lineTo(sx, sy + stone.size * 0.28);
    }
    ctx.strokeStyle =
      iceMelt > 0.7 ? 'rgba(130, 99, 68, 0.72)' : 'rgba(104, 80, 56, 0.78)';
    ctx.lineWidth = stone.size * 0.64;
    ctx.stroke();

    // Fine center scrape line
    ctx.strokeStyle = 'rgba(72, 54, 36, 0.42)';
    ctx.lineWidth = Math.max(1.5, stone.size * 0.12);
    ctx.stroke();
    ctx.restore();
  });

  // 6. Breaking & drifting ice shards behind the gliding stones (peak visibility around p = 0.35..0.72)
  const breakPresence =
    p < ICE_BREAK_START
      ? 0
      : p < 0.45
        ? clamp01((p - ICE_BREAK_START) / (0.45 - ICE_BREAK_START))
        : clamp01(1 - (p - 0.55) / (ICE_GONE_AT - 0.55));

  if (breakPresence > 0.01) {
    ctx.save();
    SHARDS.forEach((sh) => {
      const localFade = clamp01(1 - Math.max(0, p - sh.fadeStart) / 0.26);
      const alpha = breakPresence * localFade;
      if (alpha <= 0.02) return;

      const drift = clamp01((p - ICE_BREAK_START) / 0.65);
      const sx = (sh.cx + sh.driftX * drift) * width;
      const sy = (sh.cy + sh.driftY * drift) * height;
      const scale = 0.65 + (sh.cy - 0.45) * 1.1;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sh.rot + drift * 0.28);

      ctx.beginPath();
      sh.pts.forEach(([px, py], idx) => {
        const vx = px * sh.rx * scale;
        const vy = py * sh.ry * scale;
        if (idx === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      });
      ctx.closePath();

      ctx.fillStyle = `rgba(226, 239, 247, ${(0.58 * alpha).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 250, 246, ${(0.88 * alpha).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  // 7. Draw the sailing stones at their current progress along each spline
  orderedStones.forEach((stone) => {
    const stoneT = clamp01(stone.baseTrail + p * (1 - stone.baseTrail));
    const [sx, sy] = evalBezier(stone, stoneT);

    // Small pushed mud bow-wave ahead of the stone
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(
      sx + stone.size * 0.66,
      sy + stone.size * 0.34,
      stone.size * 0.26,
      stone.size * 0.16,
      0.15,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = 'rgba(138, 105, 72, 0.72)';
    ctx.fill();
    ctx.restore();

    drawDolomiteStone(sx, sy, stone.size, stone.seed);
  });

  // Update HUD readout
  const pct = Math.round(p * 100);
  pctEl.textContent = `${String(pct).padStart(2, '0')}%`;
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;
  if (p < 0.22) {
    phaseEl.textContent = 'Ice sheet intact';
  } else if (p < 0.78) {
    phaseEl.textContent = 'Ice sheet breaking';
  } else {
    phaseEl.textContent = 'Playa dry · trails set';
  }
}

function resize() {
  width = Math.max(320, window.innerWidth);
  height = Math.max(200, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render(currentProgress);
}

resize();

if (!reduced) {
  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      render(self.progress);
    },
  });
} else {
  // Respect reduced motion: still allow scrubbing without smooth lag
  window.addEventListener(
    'scroll',
    () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      render(window.scrollY / max);
    },
    { passive: true }
  );
}

window.addEventListener('resize', () => {
  resize();
  ScrollTrigger.refresh();
});
