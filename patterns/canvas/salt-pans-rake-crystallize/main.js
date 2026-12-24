import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.65,
  crustCount: 280,
  waveBands: 16,
  pyramidScale: 1,
};

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const phaseLabel = document.getElementById('phaseLabel');
const phaseFill = document.getElementById('phaseFill');
const valSal = document.getElementById('valSal');
const valDepth = document.getElementById('valDepth');
const valYield = document.getElementById('valYield');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

let viewW = 1280;
let viewH = 720;
let dpr = 1;
let grainCanvas = null;

// Deterministic PRNG for stable architectural crystal placement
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

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function lerpRgb(c1, c2, t) {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r}, ${g}, ${b})`;
}

// Precompute smaller, crisper organic crystalline salt crust clusters biased toward pan edges
const rng = mulberry32(42817);
const crystalRafts = [];
for (let i = 0; i < CONFIG.crustCount; i++) {
  const panIdx = i % 3;
  // Bias distribution gently toward outer shallow walls where crust nucleates first
  let cx = 0.05 + rng() * 0.9;
  let cy = 0.06 + rng() * 0.88;
  if (rng() < 0.45) {
    if (rng() < 0.5) cx = rng() < 0.5 ? 0.04 + rng() * 0.2 : 0.76 + rng() * 0.2;
    else cy = rng() < 0.5 ? 0.05 + rng() * 0.22 : 0.73 + rng() * 0.22;
  }
  const edgeDist = Math.min(cx, 1 - cx, cy, 1 - cy);
  const threshold = clamp01(edgeDist * 1.6 + rng() * 0.48);
  const sides = 5 + Math.floor(rng() * 3);
  const rad = 0.015 + rng() * 0.036;
  const pts = [];
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * Math.PI * 2 + rng() * 0.45;
    const rr = rad * (0.68 + rng() * 0.58);
    pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * 0.78 });
  }
  crystalRafts.push({
    panIdx,
    cx,
    cy,
    threshold,
    pts,
    tint: rng(),
    glint: rng(),
  });
}

// Precompute delicate wave sparkle points
const sparkles = [];
for (let i = 0; i < 110; i++) {
  sparkles.push({
    panIdx: i % 4,
    x: 0.06 + rng() * 0.88,
    y: 0.06 + rng() * 0.88,
    size: 1.5 + rng() * 4.5,
    phase: rng() * Math.PI * 2,
  });
}

// Precompute fine mineral earth grain texture once
function buildMineralGrain() {
  const off = document.createElement('canvas');
  off.width = 256;
  off.height = 256;
  const c = off.getContext('2d');
  const gr = mulberry32(991);
  for (let i = 0; i < 2400; i++) {
    const x = Math.floor(gr() * 256);
    const y = Math.floor(gr() * 256);
    const light = gr() > 0.5;
    c.fillStyle = light ? 'rgba(255, 250, 240, 0.065)' : 'rgba(65, 50, 38, 0.075)';
    c.fillRect(x, y, 2, 2);
  }
  return off;
}

function getLayout(w, h) {
  // Architectural grid of evaporation pans with generous limestone bunds
  const wall = Math.max(12, Math.min(20, w * 0.014));
  const outerPad = Math.max(16, Math.min(28, w * 0.02));
  const colSplit = w * 0.355;
  const rowSplit = h * 0.445;

  return {
    wall,
    pans: [
      // Pan 0: Upper-left deep coastal feed canal (always holds calm dark slate-teal water under copy)
      {
        id: 'feed',
        kind: 'feed',
        x: outerPad,
        y: outerPad,
        w: colSplit - outerPad - wall * 0.5,
        h: rowSplit - outerPad - wall * 0.5,
      },
      // Pan 1: Upper-right large primary crystallizer pan
      {
        id: 'north',
        kind: 'crystallizer',
        x: colSplit + wall * 0.5,
        y: outerPad,
        w: w - colSplit - outerPad - wall * 0.5,
        h: rowSplit - outerPad - wall * 0.5,
      },
      // Pan 2: Lower-left mid evaporator / harvest apron
      {
        id: 'west',
        kind: 'crystallizer',
        x: outerPad,
        y: rowSplit + wall * 0.5,
        w: colSplit - outerPad - wall * 0.5,
        h: h - rowSplit - outerPad - wall * 0.5,
      },
      // Pan 3: Lower-right main grand harvest crystallizer pan (star of the show)
      {
        id: 'south',
        kind: 'harvest',
        x: colSplit + wall * 0.5,
        y: rowSplit + wall * 0.5,
        w: w - colSplit - outerPad - wall * 0.5,
        h: h - rowSplit - outerPad - wall * 0.5,
      },
    ],
  };
}

function drawBundWalls(layout, grainPattern, evapT) {
  // Base rammed-limestone bund terrace colour warms slightly as sun intensifies
  const wallBase = lerpRgb([184, 174, 158], [218, 206, 189], evapT);
  ctx.fillStyle = wallBase;
  ctx.fillRect(0, 0, viewW, viewH);

  if (grainPattern) {
    ctx.save();
    ctx.fillStyle = grainPattern;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();
  }

  // Sunlit top/left ridge lines and shaded bottom/right slopes around each pan opening
  for (const pan of layout.pans) {
    // Inner earth slope shadow (upper-left sun casts dark edge on top/left inner basin walls)
    ctx.save();
    ctx.fillStyle = lerpRgb([118, 108, 94], [148, 128, 112], evapT);
    ctx.fillRect(pan.x - 5, pan.y - 5, pan.w + 10, pan.h + 10);

    // Subtle bright limestone coping rim
    ctx.strokeStyle = 'rgba(255, 251, 244, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pan.x - 6, pan.y - 6, pan.w + 12, pan.h + 12);
    ctx.restore();
  }
}

function drawBrineSurface(pan, p, evapT, crustT, harvestT) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(pan.x, pan.y, pan.w, pan.h);
  ctx.clip();

  if (pan.kind === 'feed') {
    // Deep Atlantic coastal intake stays calm teal/slate throughout to anchor typography cleanly
    const g = ctx.createLinearGradient(pan.x, pan.y, pan.x + pan.w, pan.y + pan.h);
    g.addColorStop(0, lerpRgb([18, 48, 58], [22, 56, 68], evapT));
    g.addColorStop(1, lerpRgb([34, 78, 90], [50, 96, 108], evapT));
    ctx.fillStyle = g;
    ctx.fillRect(pan.x, pan.y, pan.w, pan.h);

    // Scrim baked strictly inside the feed pan so copy has rich contrast with zero spillover onto bund walls
    const scrim = ctx.createRadialGradient(
      pan.x + pan.w * 0.25,
      pan.y + pan.h * 0.25,
      10,
      pan.x + pan.w * 0.36,
      pan.y + pan.h * 0.36,
      pan.w * 0.85
    );
    scrim.addColorStop(0, 'rgba(10, 22, 28, 0.58)');
    scrim.addColorStop(0.65, 'rgba(10, 22, 28, 0.28)');
    scrim.addColorStop(1, 'rgba(10, 22, 28, 0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(pan.x, pan.y, pan.w, pan.h);
  } else {
    // Dramatic 3-stage color transformation:
    // 0.0: rich teal-amber brine shimmer
    // 0.5: intense Dunaliella salina rose-pink / coral crystallizer brine
    // 1.0: warm pale blush damp salt floor (gives strong contrast behind white salt pyramids)
    let topCol, botCol;
    if (p < 0.52) {
      const t = smoothstep(0.0, 0.52, p);
      topCol = lerpRgb([34, 100, 114], [192, 92, 108], t);
      botCol = lerpRgb([144, 122, 82], [224, 138, 138], t);
    } else {
      const t = smoothstep(0.52, 0.96, p);
      topCol = lerpRgb([192, 92, 108], [218, 184, 178], t);
      botCol = lerpRgb([224, 138, 138], [234, 206, 198], t);
    }

    const g = ctx.createLinearGradient(pan.x, pan.y, pan.x + pan.w * 0.85, pan.y + pan.h);
    g.addColorStop(0, topCol);
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.fillRect(pan.x, pan.y, pan.w, pan.h);

    // Subtle concentric depth terrace / receding shoreline rings as water evaporates
    const rimMargin = lerp(4, 24, evapT);
    ctx.strokeStyle = `rgba(255, 246, 238, ${lerp(0.18, 0.62, crustT)})`;
    ctx.lineWidth = lerp(2, 9, evapT);
    ctx.strokeRect(
      pan.x + rimMargin * 0.45,
      pan.y + rimMargin * 0.45,
      pan.w - rimMargin * 0.9,
      pan.h - rimMargin * 0.9
    );
  }

  // Fluid caustic shimmer wave ribbons (strong in frame 0, softening as brine thickens & dries)
  const waveAlpha = pan.kind === 'feed'
    ? 0.24
    : lerp(0.38, 0.04, smoothstep(0.18, 0.72, p));

  if (waveAlpha > 0.02) {
    ctx.save();
    ctx.strokeStyle = pan.kind === 'feed'
      ? `rgba(196, 234, 240, ${waveAlpha})`
      : `rgba(255, 244, 226, ${waveAlpha})`;
    ctx.lineWidth = pan.kind === 'feed' ? 1.5 : 2;
    const bands = pan.kind === 'feed' ? 10 : CONFIG.waveBands;
    for (let i = 0; i < bands; i++) {
      const baseY = pan.y + ((i + 0.5) / bands) * pan.h;
      const drift = p * 95 + i * 0.7;
      ctx.beginPath();
      for (let sx = 0; sx <= pan.w; sx += 24) {
        const wy = baseY + Math.sin(sx * 0.028 + drift) * 6 + Math.cos(sx * 0.013 - drift * 0.6) * 3.5;
        if (sx === 0) ctx.moveTo(pan.x + sx, wy);
        else ctx.lineTo(pan.x + sx, wy);
      }
      ctx.stroke();
    }

    // Delicate elongated sunlit wind shimmer streaks across the shimmering water
    for (const sp of sparkles) {
      if (pan.kind === 'feed' && sp.panIdx !== 0) continue;
      if (pan.kind !== 'feed' && sp.panIdx === 0) continue;
      const sx = pan.x + sp.x * pan.w;
      const sy = pan.y + sp.y * pan.h;
      const twinkle = 0.25 + 0.75 * Math.abs(Math.sin(sp.phase + p * 8));
      const len = 10 + sp.size * 5.2;
      ctx.strokeStyle = `rgba(255, 252, 244, ${waveAlpha * 1.15 * twinkle})`;
      ctx.lineWidth = pan.kind === 'feed' ? 0.9 : 1.3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - len * 0.5, sy);
      ctx.quadraticCurveTo(sx, sy - 1.2, sx + len * 0.5, sy + 0.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Sun-baked pink & white polygonal crystalline salt crust rafts (strong peak around frame 1!)
  if (pan.kind !== 'feed' && crustT > 0.02) {
    const panIdx = pan.id === 'north' ? 0 : pan.id === 'west' ? 1 : 2;
    const dissolveForRake = harvestT * 0.68; // crust breaks up as rakes sweep it into heaps
    for (const raft of crystalRafts) {
      if (raft.panIdx !== panIdx) continue;
      const grow = clamp01((crustT - raft.threshold * 0.62) * 2.15);
      if (grow <= 0.01) continue;

      const scale = lerp(0.15, 1.08, grow) * (1 - dissolveForRake * 0.38);
      const rx = pan.x + raft.cx * pan.w;
      const ry = pan.y + raft.cy * pan.h;
      const alpha = clamp01(grow * 0.92 * (1 - dissolveForRake * 0.72));
      if (alpha < 0.02) continue;

      ctx.save();
      ctx.translate(rx, ry);
      ctx.scale(scale, scale);

      ctx.beginPath();
      raft.pts.forEach((pt, idx) => {
        const px = pt.x * pan.w;
        const py = pt.y * pan.h;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();

      const fillCol = raft.tint > 0.45
        ? `rgba(255, 246, 242, ${alpha * 0.78})`
        : `rgba(248, 214, 212, ${alpha * 0.72})`;
      ctx.fillStyle = fillCol;
      ctx.fill();

      // Crisp crystallized hopper rim
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.92})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Inner faceted glint triangle
      if (raft.glint > 0.35) {
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.42})`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(raft.pts[0].x * pan.w * 0.7, raft.pts[0].y * pan.h * 0.7);
        ctx.lineTo(raft.pts[1].x * pan.w * 0.7, raft.pts[1].y * pan.h * 0.7);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Deep shadow along top/left inner basin edges (sun from upper-left)
  const topSh = ctx.createLinearGradient(pan.x, pan.y, pan.x, pan.y + 20);
  topSh.addColorStop(0, 'rgba(42, 34, 28, 0.32)');
  topSh.addColorStop(1, 'rgba(42, 34, 28, 0)');
  ctx.fillStyle = topSh;
  ctx.fillRect(pan.x, pan.y, pan.w, 20);

  const leftSh = ctx.createLinearGradient(pan.x, pan.y, pan.x + 20, pan.y);
  leftSh.addColorStop(0, 'rgba(42, 34, 28, 0.28)');
  leftSh.addColorStop(1, 'rgba(42, 34, 28, 0)');
  ctx.fillStyle = leftSh;
  ctx.fillRect(pan.x, pan.y, 20, pan.h);

  ctx.restore();
}

function drawRakedWindrowsAndHeaps(pan, harvestT) {
  if (pan.kind === 'feed' || harvestT <= 0.02) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(pan.x, pan.y, pan.w, pan.h);
  ctx.clip();

  // Combed parallel rake furrow grooves swept across the floor
  const furrowAlpha = smoothstep(0.0, 0.65, harvestT);
  const spacing = pan.id === 'south' ? 14 : 13;
  const sweepEnd = pan.x + pan.w * lerp(0.18, 0.96, harvestT);

  ctx.save();
  ctx.globalAlpha = furrowAlpha;
  for (let y = pan.y + 18; y < pan.y + pan.h - 14; y += spacing) {
    // Highlight crest of salt ridge
    ctx.strokeStyle = 'rgba(255, 255, 252, 0.88)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(pan.x + 14, y);
    ctx.lineTo(Math.min(sweepEnd, pan.x + pan.w - 14), y);
    ctx.stroke();

    // Trough shadow right beneath ridge
    ctx.strokeStyle = 'rgba(182, 150, 146, 0.56)';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(pan.x + 14, y + 3.2);
    ctx.lineTo(Math.min(sweepEnd, pan.x + pan.w - 14), y + 3.2);
    ctx.stroke();
  }
  ctx.restore();

  // Draw crisp conical white salt pyramids with diagonal cast sun shadows
  const drawPyramid = (cx, cy, r, h, grow) => {
    if (grow <= 0.02) return;
    const rr = r * grow;
    const hh = h * grow;
    const apexX = cx - rr * 0.08;
    const apexY = cy - hh;

    // Long warm diagonal sun shadow extending toward lower-right
    ctx.save();
    ctx.fillStyle = `rgba(146, 114, 112, ${0.42 * grow})`;
    ctx.beginPath();
    ctx.moveTo(cx + rr * 0.68, cy - rr * 0.12);
    ctx.lineTo(cx + rr * 1.95, cy + rr * 0.62);
    ctx.lineTo(cx + rr * 0.25, cy + rr * 0.72);
    ctx.lineTo(cx - rr * 0.35, cy + rr * 0.28);
    ctx.closePath();
    ctx.fill();

    // Base oval collar
    ctx.fillStyle = '#e7dfd6';
    ctx.beginPath();
    ctx.ellipse(cx, cy + rr * 0.06, rr, rr * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Left/upper sunlit dazzling chalk-white slope
    const litGrad = ctx.createLinearGradient(cx - rr, cy, apexX, apexY);
    litGrad.addColorStop(0, '#eee7de');
    litGrad.addColorStop(0.55, '#ffffff');
    litGrad.addColorStop(1, '#fffdf9');
    ctx.fillStyle = litGrad;
    ctx.beginPath();
    ctx.moveTo(apexX, apexY);
    ctx.lineTo(cx - rr, cy + rr * 0.04);
    ctx.lineTo(cx + rr * 0.06, cy + rr * 0.48);
    ctx.closePath();
    ctx.fill();

    // Right shaded mineral cool-taupe slope
    const shGrad = ctx.createLinearGradient(apexX, apexY, cx + rr, cy);
    shGrad.addColorStop(0, '#dfd6ce');
    shGrad.addColorStop(0.6, '#cabfb5');
    shGrad.addColorStop(1, '#b5a8a0');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.moveTo(apexX, apexY);
    ctx.lineTo(cx + rr * 0.06, cy + rr * 0.48);
    ctx.lineTo(cx + rr, cy + rr * 0.04);
    ctx.closePath();
    ctx.fill();

    // Crisp central sunlit ridge crease
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(apexX, apexY);
    ctx.lineTo(cx + rr * 0.06, cy + rr * 0.48);
    ctx.stroke();

    // Sparkling micro-crystal dots along crown
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fillRect(apexX - 1.5, apexY - 1.5, 3, 3);
    ctx.fillRect(apexX - rr * 0.25, apexY + hh * 0.4, 2, 2);
    ctx.restore();
  };

  if (pan.id === 'north') {
    const spots = [
      [0.24, 0.62, 46, 52],
      [0.48, 0.62, 54, 62],
      [0.74, 0.62, 48, 56],
      [0.36, 0.34, 34, 38],
      [0.64, 0.34, 36, 40],
    ];
    for (const [fx, fy, r, h] of spots) {
      drawPyramid(pan.x + fx * pan.w, pan.y + fy * pan.h, r * CONFIG.pyramidScale, h, smoothstep(0.18, 0.95, harvestT));
    }
  } else if (pan.id === 'south') {
    const spots = [
      [0.22, 0.68, 60, 70],
      [0.50, 0.70, 68, 78],
      [0.78, 0.68, 58, 66],
      [0.34, 0.36, 44, 52],
      [0.66, 0.36, 46, 54],
    ];
    for (const [fx, fy, r, h] of spots) {
      drawPyramid(pan.x + fx * pan.w, pan.y + fy * pan.h, r * CONFIG.pyramidScale, h, smoothstep(0.12, 0.92, harvestT));
    }
  } else if (pan.id === 'west') {
    const spots = [
      [0.34, 0.48, 42, 48],
      [0.68, 0.54, 46, 52],
    ];
    for (const [fx, fy, r, h] of spots) {
      drawPyramid(pan.x + fx * pan.w, pan.y + fy * pan.h, r * CONFIG.pyramidScale, h, smoothstep(0.28, 0.98, harvestT));
    }
  }

  // Wooden salt rake lying cleanly inside open furrow corridor between pyramid rows
  if (pan.id === 'south' || pan.id === 'north') {
    const rx = pan.id === 'south'
      ? pan.x + pan.w * lerp(0.16, 0.91, harvestT)
      : pan.x + pan.w * lerp(0.14, 0.90, harvestT);
    const ry = pan.id === 'south' ? pan.y + pan.h * 0.48 : pan.y + pan.h * 0.45;
    const angle = pan.id === 'south' ? 0.08 : -0.06;

    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(angle);
    // Cast shadow
    ctx.fillStyle = 'rgba(72, 48, 42, 0.36)';
    ctx.fillRect(-5 + 4, -26 + 5, 10, 52);
    ctx.fillRect(-74 + 4, -2.5 + 5, 74, 5);

    // Long ash wood handle
    ctx.fillStyle = '#8b623c';
    ctx.fillRect(-76, -2.5, 74, 5);
    ctx.fillStyle = '#b98d5d';
    ctx.fillRect(-76, -2.5, 74, 1.8);

    // Flat wooden pusher blade head with salt crust caught on front lip
    ctx.fillStyle = '#734d2c';
    ctx.fillRect(-4, -26, 9, 52);
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(3.5, -24, 4.5, 48);
    ctx.restore();
  }

  ctx.restore();
}

function drawSluiceAndDetails(layout, evapT, harvestT) {
  const { pans } = layout;
  const feed = pans[0];
  const north = pans[1];

  // Wooden sluice gate connecting feed basin to north crystallizer pan
  const gx = north.x - layout.wall * 0.5;
  const gy = feed.y + feed.h * 0.62;
  ctx.save();
  ctx.translate(gx, gy);
  // Water trickle channel open early, dry later
  ctx.fillStyle = evapT < 0.4 ? '#2b6f7f' : '#c6bfb2';
  ctx.fillRect(-layout.wall * 0.6, -10, layout.wall * 1.2, 20);
  // Timber gate posts
  ctx.fillStyle = '#5c432d';
  ctx.fillRect(-layout.wall * 0.55, -14, layout.wall * 1.1, 4.5);
  ctx.fillRect(-layout.wall * 0.55, 9.5, layout.wall * 1.1, 4.5);
  // Sliding timber weir board
  const boardShift = lerp(-8, 0, smoothstep(0.08, 0.35, evapT));
  ctx.fillStyle = '#8a6440';
  ctx.fillRect(-3.5, -12 + boardShift * 0.4, 7, 24);
  ctx.restore();

  // Woven harvest basket resting on the lower-right bund corner once piles rise
  if (harvestT > 0.35) {
    const ba = smoothstep(0.35, 0.72, harvestT);
    const bx = viewW - 58;
    const by = viewH - 54;
    ctx.save();
    ctx.globalAlpha = ba;
    ctx.fillStyle = 'rgba(65, 48, 36, 0.3)';
    ctx.beginPath();
    ctx.ellipse(bx + 6, by + 7, 17, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#a87d4c';
    ctx.beginPath();
    ctx.arc(bx, by, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6f4e2b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Mound of freshly scooped white salt inside basket
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.arc(bx - 1, by - 1, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function updateHUD(p) {
  if (p < 0.28) phaseLabel.textContent = 'Stage 01 · Brine Shimmer';
  else if (p < 0.72) phaseLabel.textContent = 'Stage 02 · Pink Crust Forms';
  else phaseLabel.textContent = 'Stage 03 · Raked Salt Heaps';

  phaseFill.style.width = `${Math.round(p * 100)}%`;
  valSal.textContent = `${lerp(3.5, 31.2, smoothstep(0, 0.85, p)).toFixed(1)}%`;
  valDepth.textContent = `${Math.round(lerp(180, 12, smoothstep(0, 0.9, p)))} mm`;
  valYield.textContent = `${lerp(0, 4.8, smoothstep(0.38, 1.0, p)).toFixed(1)} t`;
}

function render(p) {
  const evapT = smoothstep(0.0, 0.82, p);
  const crustT = smoothstep(0.18, 0.62, p);
  const harvestT = smoothstep(0.58, 0.98, p);
  const layout = getLayout(viewW, viewH);

  ctx.clearRect(0, 0, viewW, viewH);
  const pattern = grainCanvas ? ctx.createPattern(grainCanvas, 'repeat') : null;
  drawBundWalls(layout, pattern, evapT);

  for (const pan of layout.pans) {
    drawBrineSurface(pan, p, evapT, crustT, harvestT);
    drawRakedWindrowsAndHeaps(pan, harvestT);
  }

  drawSluiceAndDetails(layout, evapT, harvestT);
  updateHUD(p);
}

function resize() {
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!grainCanvas) grainCanvas = buildMineralGrain();
  render(proxy.p);
}

window.addEventListener('resize', resize);

document.fonts.ready.then(() => {
  resize();
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: reducedMotion ? false : CONFIG.scrub,
    },
    onUpdate: () => render(proxy.p),
  });
});
