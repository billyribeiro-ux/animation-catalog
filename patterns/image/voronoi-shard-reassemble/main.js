/**
 * Voronoi shard reassemble.
 *
 * Computes exact convex Voronoi polygons by clipping a rectangle against perpendicular bisector
 * half-planes for 24 jittered seeds. On scroll, the separated image shards glide inward and
 * magnetically snap into the seamless intact photograph.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 6;
const GRID_ROWS = 4;
const EXPLODE_DIST = 58; // peak radial separation in pixels
const MAX_ROT_DEG = 12; // peak per-shard rotation in degrees
const SCRUB = 0.75; // seconds the reassembly lags behind scroll
const IMAGE_SRC = '/assets/abstract-01.jpg';
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const pctEl = document.querySelector('[data-pct]');
const gapEl = document.querySelector('[data-gap]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const driver = { progress: 0 };

let width = 1;
let height = 1;
let plate = { x: 0, y: 0, w: 1, h: 1 };
let crop = { sx: 0, sy: 0, sw: 1, sh: 1 };
let shards = [];
let img = null;

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Clip convex polygon against half-plane (p - mid) . normal <= 0.
function clipHalfPlane(poly, mx, my, nx, ny) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = (a[0] - mx) * nx + (a[1] - my) * ny;
    const db = (b[0] - mx) * nx + (b[1] - my) * ny;
    if (da <= 0) {
      out.push(a);
      if (db > 0) {
        const t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    } else if (db <= 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function buildVoronoi() {
  const rand = mulberry32(42);
  const seeds = [];
  const stepX = plate.w / GRID_COLS;
  const stepY = plate.h / GRID_ROWS;

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      seeds.push([
        (c + 0.22 + rand() * 0.56) * stepX,
        (r + 0.22 + rand() * 0.56) * stepY,
      ]);
    }
  }

  const centerX = plate.w * 0.5;
  const centerY = plate.h * 0.5;
  const maxDist = Math.hypot(centerX, centerY) || 1;

  shards = seeds.map((site, i) => {
    let poly = [
      [0, 0],
      [plate.w, 0],
      [plate.w, plate.h],
      [0, plate.h],
    ];
    for (let j = 0; j < seeds.length; j++) {
      if (i === j) continue;
      const other = seeds[j];
      const mx = (site[0] + other[0]) * 0.5;
      const my = (site[1] + other[1]) * 0.5;
      poly = clipHalfPlane(poly, mx, my, other[0] - site[0], other[1] - site[1]);
      if (poly.length < 3) break;
    }

    let cx = 0;
    let cy = 0;
    for (const pt of poly) {
      cx += pt[0];
      cy += pt[1];
    }
    cx /= poly.length || 1;
    cy /= poly.length || 1;

    const vx = cx - centerX;
    const vy = cy - centerY;
    const dist = Math.hypot(vx, vy) || 1;
    const distNorm = dist / maxDist;
    const mag = EXPLODE_DIST * (0.45 + 0.72 * distNorm);
    const angle = (rand() - 0.5) * 2 * ((MAX_ROT_DEG * Math.PI) / 180);

    return {
      poly,
      cx,
      cy,
      dx: (vx / dist) * mag + (rand() - 0.5) * 14,
      dy: (vy / dist) * mag + (rand() - 0.5) * 14,
      rot: angle,
      // Inner shards lock slightly sooner than outer shards for a magnetic pull-in cadence.
      delay: distNorm * 0.28,
    };
  });
}

function computeCoverCrop(imgW, imgH, boxW, boxH) {
  const imgRatio = imgW / imgH;
  const boxRatio = boxW / boxH;
  if (imgRatio > boxRatio) {
    const sw = imgH * boxRatio;
    return { sx: (imgW - sw) * 0.5, sy: 0, sw, sh: imgH };
  }
  const sh = imgW / boxRatio;
  return { sx: 0, sy: (imgH - sh) * 0.5, sw: imgW, sh };
}

function render(progress) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const pct = Math.round(progress * 100);
  pctEl.textContent = `${String(pct).padStart(3, '0')}%`;
  const gapPx = EXPLODE_DIST * Math.pow(1 - progress, 1.4);
  gapEl.textContent = `${gapPx.toFixed(1)}PX`;
  stateEl.textContent =
    progress < 0.12
      ? 'SHARDS · FLOATING'
      : progress > 0.94
        ? '24 CELLS · LOCKED'
        : 'MAGNETIC LOCK-IN';

  if (!img || !shards.length) return;

  // Subtle architectural plate registration guide visible while shards are apart.
  if (progress < 0.98) {
    ctx.save();
    ctx.strokeStyle = `rgba(43, 80, 130, ${((1 - progress) * 0.22).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(plate.x + 0.5, plate.y + 0.5, plate.w - 1, plate.h - 1);
    ctx.restore();
  }

  if (progress >= 0.992) {
    ctx.save();
    ctx.shadowColor = 'rgba(21, 23, 27, 0.18)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, plate.x, plate.y, plate.w, plate.h);
    ctx.restore();
    return;
  }

  for (let i = 0; i < shards.length; i++) {
    const s = shards[i];
    const localP = Math.max(0, Math.min(1, (progress - s.delay * 0.55) / (1 - s.delay * 0.55)));
    // Magnetic snap-in ease: gentle float apart, accelerating sharply as shards lock together.
    const loosen = Math.pow(1 - localP, 1.65);

    const tx = plate.x + s.cx + s.dx * loosen;
    const ty = plate.y + s.cy + s.dy * loosen;
    const rot = s.rot * loosen;

    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(rot);

    ctx.beginPath();
    for (let k = 0; k < s.poly.length; k++) {
      const px = s.poly[k][0] - s.cx;
      const py = s.poly[k][1] - s.cy;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    // Soft cast shadow behind separated shards.
    ctx.save();
    ctx.shadowColor = `rgba(21, 23, 27, ${(0.22 * loosen + 0.04).toFixed(3)})`;
    ctx.shadowBlur = 18 * loosen + 3;
    ctx.shadowOffsetX = 4 * loosen;
    ctx.shadowOffsetY = 10 * loosen + 2;
    ctx.fillStyle = '#15171b';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.clip();
    ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, -s.cx, -s.cy, plate.w, plate.h);
    ctx.restore();

    // Crisp hairline bevel on shard perimeter that fades as shards fuse.
    if (loosen > 0.02) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.55 * loosen).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    ctx.restore();
  }
}

function resize() {
  width = Math.max(1, wrap.clientWidth);
  height = Math.max(1, wrap.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);

  // Leave generous margin around the target plate so floating shards never clip at the edge.
  const marginX = Math.min(115, width * 0.13);
  const marginY = Math.min(72, height * 0.14);
  const maxW = Math.max(120, width - marginX * 2);
  const maxH = Math.max(100, height - marginY * 2);
  const aspect = 16 / 9.8;
  let pw = maxW;
  let ph = pw / aspect;
  if (ph > maxH) {
    ph = maxH;
    pw = ph * aspect;
  }
  plate = { x: (width - pw) * 0.5, y: (height - ph) * 0.5, w: pw, h: ph };
  buildVoronoi();
  if (img && img.naturalWidth) {
    crop = computeCoverCrop(img.naturalWidth, img.naturalHeight, plate.w, plate.h);
  }
  render(driver.progress);
}

const loader = new Image();
loader.onload = () => {
  img = loader;
  resize();
};
loader.src = IMAGE_SRC;

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(driver, {
  progress: 1,
  onUpdate: () => render(driver.progress),
});

new ResizeObserver(resize).observe(wrap);
resize();
