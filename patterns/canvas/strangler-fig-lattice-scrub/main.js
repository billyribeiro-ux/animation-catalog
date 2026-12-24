/**
 * Strangler Fig Lattice Scrub.
 * Scroll progress (0..1) drives 120 years of botanical succession on a 2D canvas:
 * 0.00 -> epiphyte seedling crown high on the dark charcoal host tree in mist
 * 0.50 -> sinuous aerial fig roots descending, braiding, and grafting across the bark
 * 1.00 -> full fused lattice trunk standing hollow with mist light shining through its core
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_YEARS = 120;
const ROOT_STRANDS = 16;
const GRAFT_BRIDGES = 28;
const MIST_LAYERS = 5;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageEl = document.querySelector('[data-stage]');
const yearEl = document.querySelector('[data-year]');
const fillEl = document.querySelector('[data-fill]');
const noteEl = document.querySelector('[data-note]');

const STAGES = [
  {
    until: 0.34,
    label: '01 · Epiphyte Crown',
    note: 'Seedling perched high in the upper fork, sending fine rootlets down the charcoal bark.',
  },
  {
    until: 0.72,
    label: '02 · Descending Lattice',
    note: 'Aerial roots reach the forest floor, thicken, and fuse into a braided living cage.',
  },
  {
    until: 1.01,
    label: '03 · Hollow Cathedral',
    note: 'The host core has decayed away, leaving a freestanding fig lattice open to the mist.',
  },
];

// Deterministic PRNG for organic botanical geometry
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Precompute botanical geometry in normalized tree-space
const rng = mulberry32(41827);

// Background rainforest tree silhouettes in mist
const bgTrees = Array.from({ length: 14 }, (_, i) => ({
  x: (i / 13) * 1.1 - 0.05 + (rng() - 0.5) * 0.06,
  w: 0.018 + rng() * 0.024,
  top: 0.05 + rng() * 0.25,
  depth: rng(),
}));

// Host tree bark fissures
const barkLines = Array.from({ length: 22 }, () => ({
  u: (rng() - 0.5) * 1.6,
  y0: 0.12 + rng() * 0.35,
  y1: 0.55 + rng() * 0.42,
  wobble: (rng() - 0.5) * 0.12,
  alpha: 0.14 + rng() * 0.2,
}));

// Descending strangler fig root strands (half back-facing, half front-facing)
const strands = Array.from({ length: ROOT_STRANDS }, (_, i) => {
  const isFront = i >= Math.floor(ROOT_STRANDS * 0.44);
  const lane = isFront
    ? (i - Math.floor(ROOT_STRANDS * 0.44)) / (ROOT_STRANDS - Math.floor(ROOT_STRANDS * 0.44) - 1)
    : i / Math.max(1, Math.floor(ROOT_STRANDS * 0.44) - 1);
  return {
    isFront,
    uStart: (lane - 0.5) * 1.55 + (rng() - 0.5) * 0.18,
    uEnd: (lane - 0.5) * 2.15 + (rng() - 0.5) * 0.3,
    freq: 1.4 + rng() * 1.9,
    phase: rng() * Math.PI * 2,
    amp: 0.16 + rng() * 0.24,
    startDelay: rng() * 0.14,
    widthScale: 0.72 + rng() * 0.65,
    hueShift: rng(),
  };
});

// Cross-grafting anastomosing bridges between neighboring strands
const bridges = Array.from({ length: GRAFT_BRIDGES }, () => {
  const isFront = rng() > 0.38;
  const pool = strands.filter((s) => s.isFront === isFront);
  const idxA = Math.floor(rng() * (pool.length - 1));
  const idxB = idxA + 1;
  return {
    isFront,
    a: pool[idxA],
    b: pool[idxB],
    yA: 0.14 + rng() * 0.74,
    dy: (rng() > 0.5 ? 1 : -1) * (0.05 + rng() * 0.1),
    appearAt: 0.24 + rng() * 0.36,
    thick: 0.65 + rng() * 0.55,
  };
});

// Epiphyte fig foliage clusters
const figLeaves = Array.from({ length: 68 }, (_, i) => {
  const angle = rng() * Math.PI * 2;
  const dist = Math.pow(rng(), 0.65);
  return {
    angle,
    dist,
    rx: 0.022 + rng() * 0.036,
    ry: 0.012 + rng() * 0.02,
    rot: (rng() - 0.5) * 1.2,
    tier: i < 16 ? 0 : i < 42 ? 1 : 2, // 0 = seedling crown, 1 = expanding, 2 = mature cathedral
    shade: rng(),
  };
});

// Host tree canopy boughs
const hostBoughs = [
  { side: -1, y: 0.2, len: 0.24, lift: -0.1, thick: 0.34 },
  { side: 1, y: 0.18, len: 0.26, lift: -0.12, thick: 0.36 },
  { side: -1, y: 0.28, len: 0.2, lift: -0.05, thick: 0.26 },
  { side: 1, y: 0.26, len: 0.22, lift: -0.06, thick: 0.28 },
];

let width = 1280;
let height = 720;
let dpr = 1;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(getScrollProgress());
}

function getScrollProgress() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return clamp(window.scrollY / maxScroll, 0, 1);
}

// Trunk half-width at normalized vertical position v (0 = top crown fork, 1 = forest floor)
function trunkHalfWidth(v, baseW) {
  const flare = Math.pow(clamp((v - 0.68) / 0.32, 0, 1), 2.1) * 0.95;
  const taper = 1 - (1 - v) * 0.28;
  return baseW * (taper + flare);
}

// Compute point along a root strand at normalized vertical position v in [0..1]
function strandPoint(strand, v, cx, topY, trunkH, baseW) {
  const hw = trunkHalfWidth(v, baseW);
  const uBase = lerp(strand.uStart, strand.uEnd, Math.pow(v, 1.15));
  const wave = Math.sin(v * Math.PI * strand.freq + strand.phase) * strand.amp * (0.3 + 0.7 * v);
  const u = clamp(uBase + wave, -1.18, 1.18);
  return {
    x: cx + u * hw,
    y: topY + v * trunkH,
  };
}

function drawBackground(p) {
  // Misty rainforest sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#dde4dd');
  skyGrad.addColorStop(0.45, '#c4cfc6');
  skyGrad.addColorStop(0.82, '#9fae9f');
  skyGrad.addColorStop(1, '#6f7e73');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft sunlit canopy haze behind the right-side hero tree
  const cx = width > 820 ? width * 0.69 : width * 0.5;
  const glow = ctx.createRadialGradient(cx, height * 0.38, height * 0.04, cx, height * 0.42, height * 0.56);
  glow.addColorStop(0, `rgba(241, 246, 238, ${lerp(0.48, 0.72, p)})`);
  glow.addColorStop(0.55, 'rgba(210, 222, 212, 0.18)');
  glow.addColorStop(1, 'rgba(170, 185, 174, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Distant rainforest tree silhouettes in mist
  for (const t of bgTrees) {
    const tx = t.x * width;
    const tw = t.w * width;
    const alpha = lerp(0.08, 0.2, t.depth);
    ctx.fillStyle = `rgba(62, 76, 67, ${alpha})`;
    ctx.fillRect(tx - tw * 0.5, t.top * height, tw, height * (1 - t.top));
  }

  // Layered mist ribbons
  for (let i = 0; i < MIST_LAYERS; i++) {
    const my = height * (0.28 + i * 0.15);
    const mh = height * (0.14 + (i % 2) * 0.06);
    const drift = (i % 2 === 0 ? 1 : -1) * p * width * 0.035;
    const mistGrad = ctx.createLinearGradient(0, my - mh, 0, my + mh);
    mistGrad.addColorStop(0, 'rgba(222, 230, 223, 0)');
    mistGrad.addColorStop(0.5, `rgba(225, 232, 225, ${0.24 - i * 0.025})`);
    mistGrad.addColorStop(1, 'rgba(222, 230, 223, 0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(-40 + drift, my - mh, width + 80, mh * 2);
  }
}

function drawForestFloor(cx, floorY, baseW) {
  const groundGrad = ctx.createLinearGradient(0, floorY - 30, 0, height);
  groundGrad.addColorStop(0, 'rgba(56, 70, 59, 0)');
  groundGrad.addColorStop(0.32, '#435446');
  groundGrad.addColorStop(1, '#222b24');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, floorY - 30, width, height - floorY + 30);

  // Subtle mossy root mound beneath the trunk
  ctx.fillStyle = '#2d3a2f';
  ctx.beginPath();
  ctx.ellipse(cx, floorY + 12, baseW * 3.1, height * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHostTree(cx, topY, trunkH, baseW, p) {
  // Host solidity fades out between p = 0.58 and p = 0.94 as the host decays inside the lattice
  const hostAlpha = 1 - smoothstep(0.56, 0.92, p);
  if (hostAlpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = hostAlpha;

  // Host canopy leaves (dark rainforest charcoal-olive, thinning as fig takes over)
  const canopyAlpha = 1 - smoothstep(0.32, 0.78, p);
  if (canopyAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = hostAlpha * canopyAlpha;
    for (const b of hostBoughs) {
      const bx = cx + b.side * baseW * 0.45;
      const by = topY + b.y * trunkH;
      const ex = cx + b.side * width * b.len;
      const ey = by + height * b.lift;
      ctx.strokeStyle = '#232825';
      ctx.lineWidth = baseW * b.thick;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(lerp(bx, ex, 0.5), by - height * 0.03, ex, ey);
      ctx.stroke();

      // Dark host foliage masses
      ctx.fillStyle = '#2b362e';
      ctx.beginPath();
      ctx.ellipse(ex, ey - 10, baseW * 1.45, baseW * 0.78, b.side * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#364539';
      ctx.beginPath();
      ctx.ellipse(ex - b.side * baseW * 0.4, ey - 22, baseW * 1.15, baseW * 0.62, -b.side * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Solid charcoal host trunk silhouette
  const steps = 28;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const v = i / steps;
    const hw = trunkHalfWidth(v, baseW * 0.92);
    const x = cx - hw;
    const y = topY + v * trunkH;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const v = i / steps;
    const hw = trunkHalfWidth(v, baseW * 0.92);
    const x = cx + hw;
    const y = topY + v * trunkH;
    ctx.lineTo(x, y);
  }
  ctx.closePath();

  const barkGrad = ctx.createLinearGradient(cx - baseW, 0, cx + baseW, 0);
  barkGrad.addColorStop(0, '#181b19');
  barkGrad.addColorStop(0.35, '#2b302d');
  barkGrad.addColorStop(0.68, '#383d3a');
  barkGrad.addColorStop(1, '#1d211f');
  ctx.fillStyle = barkGrad;
  ctx.fill();

  // Subtle vertical bark fissures
  ctx.lineCap = 'round';
  for (const f of barkLines) {
    const y0 = topY + f.y0 * trunkH;
    const y1 = topY + f.y1 * trunkH;
    const hw0 = trunkHalfWidth(f.y0, baseW * 0.78);
    const hw1 = trunkHalfWidth(f.y1, baseW * 0.78);
    ctx.strokeStyle = `rgba(14, 17, 15, ${f.alpha})`;
    ctx.lineWidth = Math.max(1.2, baseW * 0.032);
    ctx.beginPath();
    ctx.moveTo(cx + f.u * hw0 * 0.5, y0);
    ctx.quadraticCurveTo(
      cx + (f.u + f.wobble) * lerp(hw0, hw1, 0.5) * 0.5,
      lerp(y0, y1, 0.5),
      cx + f.u * hw1 * 0.5,
      y1
    );
    ctx.stroke();
  }

  ctx.restore();
}

function drawHollowMistShaft(cx, topY, trunkH, baseW, p) {
  // As the host decays (p > 0.55), luminous mist shines through the hollow center of the lattice
  const hollow = smoothstep(0.55, 0.95, p);
  if (hollow <= 0.01) return;

  ctx.save();
  const steps = 24;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const v = i / steps;
    const hw = trunkHalfWidth(v, baseW * 0.78);
    const x = cx - hw;
    const y = topY + v * trunkH;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const v = i / steps;
    const hw = trunkHalfWidth(v, baseW * 0.78);
    const x = cx + hw;
    const y = topY + v * trunkH;
    ctx.lineTo(x, y);
  }
  ctx.closePath();

  const innerGrad = ctx.createLinearGradient(cx - baseW, topY, cx + baseW, topY + trunkH);
  innerGrad.addColorStop(0, `rgba(235, 242, 234, ${hollow * 0.85})`);
  innerGrad.addColorStop(0.5, `rgba(221, 231, 222, ${hollow * 0.78})`);
  innerGrad.addColorStop(1, `rgba(182, 196, 185, ${hollow * 0.62})`);
  ctx.fillStyle = innerGrad;
  ctx.fill();
  ctx.restore();
}

function drawLatticeLayer(cx, topY, trunkH, baseW, p, isFront) {
  // Root descent progress: starts at 0.06 (short dangling rootlets at seedling), reaches 1.0 by p = 0.65
  const descent = lerp(0.11, 1.0, smoothstep(0.0, 0.66, p));
  // Thickening & woody fusion increases through p = 1.0
  const maturity = smoothstep(0.08, 0.95, p);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Draw cross-grafting bridges first so strands sit cleanly over/into them
  for (const br of bridges) {
    if (br.isFront !== isFront) continue;
    const reach = Math.max(br.yA, br.yA + br.dy);
    if (descent < reach) continue;
    const bGrow = smoothstep(br.appearAt, br.appearAt + 0.24, p);
    if (bGrow <= 0.02) continue;

    const pA = strandPoint(br.a, clamp(br.yA, 0.04, 0.98), cx, topY, trunkH, baseW);
    const pB = strandPoint(br.b, clamp(br.yA + br.dy, 0.04, 0.98), cx, topY, trunkH, baseW);
    const midX = lerp(pA.x, pB.x, 0.5);
    const midY = lerp(pA.y, pB.y, 0.5) + 6;
    const ex = lerp(pA.x, pB.x, bGrow);
    const ey = lerp(pA.y, pB.y, bGrow);

    const w = baseW * lerp(0.04, 0.125, maturity) * br.thick;
    ctx.strokeStyle = isFront ? '#4c5944' : '#263029';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.quadraticCurveTo(lerp(pA.x, midX, bGrow), lerp(pA.y, midY, bGrow), ex, ey);
    ctx.stroke();

    if (isFront) {
      ctx.strokeStyle = 'rgba(128, 168, 96, 0.42)';
      ctx.lineWidth = Math.max(1, w * 0.28);
      ctx.beginPath();
      ctx.moveTo(pA.x - 1, pA.y - 1);
      ctx.quadraticCurveTo(lerp(pA.x, midX, bGrow) - 1, lerp(pA.y, midY, bGrow) - 1, ex - 1, ey - 1);
      ctx.stroke();
    }
  }

  // Draw descending vertical/braided fig root strands
  const segs = 26;
  for (const s of strands) {
    if (s.isFront !== isFront) continue;
    const localDescent = clamp((descent - s.startDelay) / (1 - s.startDelay), 0.04, 1);
    const maxV = localDescent;
    const thick = baseW * lerp(0.032, 0.145, maturity) * s.widthScale * (isFront ? 1 : 0.88);

    // Base woody-moss root body
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const v = (i / segs) * maxV;
      const pt = strandPoint(s, v, cx, topY, trunkH, baseW);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }

    if (isFront) {
      // Darker bark-green edge shadow for 3D relief
      ctx.strokeStyle = '#1f2821';
      ctx.lineWidth = thick + 2.4;
      ctx.stroke();

      // Main woody epiphyte-olive root body
      const bodyColor = s.hueShift > 0.5 ? '#556649' : '#4a5742';
      ctx.strokeStyle = bodyColor;
      ctx.lineWidth = thick;
      ctx.stroke();

      // Sunlit moss highlight along the left/top edge of front strands
      ctx.strokeStyle = 'rgba(136, 179, 102, 0.45)';
      ctx.lineWidth = Math.max(1.2, thick * 0.28);
      ctx.stroke();
    } else {
      // Back-wall lattice strands seen through the hollow trunk openings
      ctx.strokeStyle = '#252f28';
      ctx.lineWidth = thick;
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawFigCrown(cx, topY, baseW, p) {
  // Crown grows from a tight bright seedling cluster on the upper fork into a sweeping canopy
  const spreadX = baseW * lerp(1.25, 4.1, smoothstep(0.0, 0.88, p));
  const spreadY = baseW * lerp(0.75, 1.95, smoothstep(0.0, 0.88, p));
  const crownY = topY + lerp(baseW * 0.3, -baseW * 0.35, smoothstep(0.0, 0.85, p));
  const crownX = cx + lerp(baseW * 0.25, 0, smoothstep(0.0, 0.5, p));

  ctx.save();
  for (const leaf of figLeaves) {
    let reveal = 1;
    if (leaf.tier === 1) reveal = smoothstep(0.14, 0.55, p);
    else if (leaf.tier === 2) reveal = smoothstep(0.42, 0.92, p);
    if (reveal <= 0.02) continue;

    const lx = crownX + Math.cos(leaf.angle) * leaf.dist * spreadX;
    const ly = crownY + Math.sin(leaf.angle) * leaf.dist * spreadY * 0.82;
    const rx = width * leaf.rx * lerp(0.55, 1.05, reveal);
    const ry = width * leaf.ry * lerp(0.55, 1.05, reveal);

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(leaf.rot);
    if (leaf.shade < 0.33) ctx.fillStyle = '#2f5c32';
    else if (leaf.shade < 0.7) ctx.fillStyle = '#487f42';
    else ctx.fillStyle = '#6da353';
    ctx.globalAlpha = 0.86 * reveal;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function updateReadout(p) {
  const year = Math.max(1, Math.round(lerp(1, MAX_YEARS, p)));
  yearEl.textContent = `YEAR ${String(year).padStart(3, '0')}`;
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;

  const current = STAGES.find((s) => p <= s.until) || STAGES[STAGES.length - 1];
  if (stageEl.textContent !== current.label) {
    stageEl.textContent = current.label;
    noteEl.textContent = current.note;
  }
}

function draw(progress) {
  const p = clamp(progress, 0, 1);
  ctx.save();
  ctx.scale(dpr, dpr);

  drawBackground(p);

  const cx = width > 820 ? width * 0.69 : width * 0.52;
  const topY = height * 0.21;
  const floorY = height * 0.91;
  const trunkH = floorY - topY;
  const baseW = Math.min(width, height) * 0.115;

  drawForestFloor(cx, floorY, baseW);

  // Back wall of the fig lattice (visible once host decays away)
  drawLatticeLayer(cx, topY, trunkH, baseW, p, false);

  // Luminous mist shining through the hollow center when host decays
  drawHollowMistShaft(cx, topY, trunkH, baseW, p);

  // Dark charcoal host tree (solid at p=0, wrapped at p=0.5, decayed away by p=0.92)
  drawHostTree(cx, topY, trunkH, baseW, p);

  // Front wall of the braided, fused fig lattice
  drawLatticeLayer(cx, topY, trunkH, baseW, p, true);

  // Epiphyte fig crown (seedling at p=0 -> full canopy at p=1)
  drawFigCrown(cx, topY, baseW, p);

  ctx.restore();
  updateReadout(p);
}

let rafPending = false;
function onScroll() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    draw(getScrollProgress());
  });
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', resize);
resize();
