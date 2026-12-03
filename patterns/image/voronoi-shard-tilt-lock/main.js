/**
 * Voronoi shard tilt lock.
 * A photograph is partitioned into exact Voronoi convex polygons via half-plane clipping. Each
 * polygonal shard tilts in 3D perspective with directional facet light and flattens smoothly
 * on scroll into a seamless intact frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SEEDS = [
  [0.14, 0.18], [0.42, 0.14], [0.72, 0.16], [0.91, 0.24],
  [0.11, 0.52], [0.34, 0.46], [0.58, 0.48], [0.84, 0.56],
  [0.18, 0.84], [0.45, 0.82], [0.69, 0.85], [0.90, 0.86],
];
const MAX_TILT_DEG = 30; // peak 3D rotation amplitude per shard at scroll 0
const MAX_DEPTH_PX = 64; // peak Z-axis depth displacement per shard
const SHARD_SCALE = 0.92; // slight inset scale while tilted to reveal crisp fracture seams
const SCRUB = 0.7; // seconds the facet lock lags behind scroll
const IMAGE_SRC = '/assets/abstract-03.jpg';
// ---------------------------------------------------------------------------------------------

const shardsEl = document.querySelector('[data-shards]');
const wireEl = document.querySelector('[data-wire]');
const tiltOut = document.querySelector('[data-tilt]');
const stateOut = document.querySelector('[data-state]');

// Clip a convex polygon against the half-plane closer to seed A than seed B.
function clipHalfPlane(poly, ax, ay, bx, by) {
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5;
  const nx = bx - ax;
  const ny = by - ay;
  const out = [];
  const inside = (p) => (p[0] - mx) * nx + (p[1] - my) * ny <= 0;

  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i];
    const prev = poly[(i + poly.length - 1) % poly.length];
    const currIn = inside(curr);
    const prevIn = inside(prev);
    if (currIn !== prevIn) {
      const dx = curr[0] - prev[0];
      const dy = curr[1] - prev[1];
      const denom = dx * nx + dy * ny;
      const t = Math.abs(denom) > 1e-8 ? -((prev[0] - mx) * nx + (prev[1] - my) * ny) / denom : 0;
      out.push([prev[0] + dx * t, prev[1] + dy * t]);
    }
    if (currIn) out.push(curr);
  }
  return out;
}

function buildVoronoiCells(seeds) {
  return seeds.map(([sx, sy], idx) => {
    let poly = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let j = 0; j < seeds.length; j++) {
      if (j === idx) continue;
      poly = clipHalfPlane(poly, sx, sy, seeds[j][0], seeds[j][1]);
      if (!poly.length) break;
    }
    return { seed: [sx, sy], poly };
  });
}

const cells = buildVoronoiCells(SEEDS);
const shardNodes = [];
const glintNodes = [];

cells.forEach(({ seed, poly }, i) => {
  const clipStr = `polygon(${poly.map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`).join(', ')})`;

  const shard = document.createElement('div');
  shard.className = 'shard';
  shard.style.clipPath = clipStr;
  shard.style.transformOrigin = `${(seed[0] * 100).toFixed(1)}% ${(seed[1] * 100).toFixed(1)}%`;

  const img = document.createElement('img');
  img.src = IMAGE_SRC;
  img.alt = i === 0 ? 'Polygonal photographic study' : '';
  shard.appendChild(img);

  const glint = document.createElement('div');
  glint.className = 'facet-glint';
  const bright = i % 2 === 0;
  glint.style.background = bright
    ? 'linear-gradient(135deg, rgba(168, 206, 255, 0.34), rgba(168, 206, 255, 0.04) 60%)'
    : 'linear-gradient(315deg, rgba(6, 9, 16, 0.42), rgba(6, 9, 16, 0.06) 62%)';
  shard.appendChild(glint);

  shardsEl.appendChild(shard);
  shardNodes.push(shard);
  glintNodes.push(glint);

  const polygonEl = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
  polygonEl.setAttribute(
    'points',
    poly.map(([x, y]) => `${(x * 1000).toFixed(1)},${(y * 625).toFixed(1)}`).join(' ')
  );
  polygonEl.setAttribute('fill', 'none');
  polygonEl.setAttribute('stroke', 'rgba(140, 184, 255, 0.48)');
  polygonEl.setAttribute('stroke-width', '1.3');
  wireEl.appendChild(polygonEl);
});

// Deterministic 3D fracture poses set prior to building the ScrollTrigger timeline.
shardNodes.forEach((shard, i) => {
  const angle = i * 2.15 + 0.5;
  const rx = Math.sin(angle) * MAX_TILT_DEG;
  const ry = Math.cos(angle * 1.3) * MAX_TILT_DEG;
  const rz = Math.sin(angle * 0.7) * 5.5;
  const tz = (i % 3) * (MAX_DEPTH_PX * 0.45);
  const dx = (SEEDS[i][0] - 0.5) * 34;
  const dy = (SEEDS[i][1] - 0.5) * 26;
  gsap.set(shard, {
    rotationX: rx,
    rotationY: ry,
    rotationZ: rz,
    z: tz,
    x: dx,
    y: dy,
    scale: SHARD_SCALE,
  });
});
gsap.set(glintNodes, { opacity: 1 });
gsap.set(wireEl, { opacity: 0.9 });

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const deg = Math.max(0, (1 - p) * MAX_TILT_DEG);
      tiltOut.textContent = `${deg.toFixed(1)}°`;
      stateOut.textContent = p > 0.96 ? 'PLANAR LOCK' : p < 0.08 ? 'FRACTURED' : 'ALIGNING';
    },
  },
});

shardNodes.forEach((shard, i) => {
  const dist = Math.hypot(SEEDS[i][0] - 0.5, SEEDS[i][1] - 0.5);
  const startAt = Math.min(0.24, dist * 0.35);
  const dur = 1 - startAt;
  tl.to(
    shard,
    {
      rotationX: 0,
      rotationY: 0,
      rotationZ: 0,
      z: 0,
      x: 0,
      y: 0,
      scale: 1,
      duration: dur,
      ease: 'power2.out',
    },
    startAt
  );
  tl.to(glintNodes[i], { opacity: 0, duration: dur * 0.85, ease: 'power1.out' }, startAt + dur * 0.15);
});

tl.to(wireEl, { opacity: 0, duration: 0.45, ease: 'power2.out' }, 0.55);
