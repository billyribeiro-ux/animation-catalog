/**
 * Glass crack fallaway, scrubbed by scroll. A fan of shards is cut from a full-viewport pane
 * with percentage clip-path polygons; rays radiate from one impact point, and SVG crack
 * polylines are built from the same rays so the web and the shard edges agree. The scrubbed
 * timeline draws the cracks (DrawSVG), then tips each shard out of the frame, revealing the
 * headline beneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the timeline lags behind the scroll
const CRACK_DRAW = 0.4; // share of the scroll spent propagating cracks
const SHARD_START = 0.42; // timeline position where shards begin falling
const SHARD_STAGGER = 0.02; // timeline seconds between shard releases
const RAYS = 12; // crack rays radiating from the impact point
const IMPACT = { x: 0.56, y: 0.4 }; // impact point, as a fraction of the stage
const SEED = 9;
// ---------------------------------------------------------------------------------------------

const svg = document.querySelector('[data-cracks]');
const shardsWrap = document.querySelector('[data-shards]');
const integrity = document.querySelector('[data-integrity]');

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function rayExit(ix, iy, angle, w, h) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let t = Infinity;
  if (dx > 1e-9) t = Math.min(t, (w - ix) / dx);
  else if (dx < -1e-9) t = Math.min(t, -ix / dx);
  if (dy > 1e-9) t = Math.min(t, (h - iy) / dy);
  else if (dy < -1e-9) t = Math.min(t, -iy / dy);
  return { x: ix + dx * t, y: iy + dy * t };
}

function buildGlass() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const ix = IMPACT.x * w;
  const iy = IMPACT.y * h;
  const rng = makeRng(SEED);
  const corners = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ]
    .map(([x, y]) => ({ a: Math.atan2(y - iy, x - ix), corner: true }))
    .sort((p, q) => p.a - q.a);
  const rays = [...corners];
  const spread = [0.34, 0.58, 0.79];
  for (let k = 0; k < RAYS - 4; k++) {
    const a0 = corners[k % 4].a;
    const a1 = corners[(k + 1) % 4].a;
    let gap = a1 - a0;
    if (gap < 0) gap += Math.PI * 2;
    rays.push({ a: a0 + gap * spread[k % 3] + (rng() - 0.5) * 0.16, corner: false });
  }
  rays.sort((p, q) => p.a - q.a);

  // Exit points along each ray; corner rays land exactly on their corner.
  const exits = rays.map((ray) => rayExit(ix, iy, ray.a, w, h));

  const px = (v) => +(((v / w) * 100).toFixed(3));
  const py = (v) => +(((v / h) * 100).toFixed(3));

  // Unclipped base pane under the fan so subpixel seams between shard triangles
  // never read as cracks; it is faded out the moment the shards release.
  const base = document.createElement('div');
  base.className = 'shard pane-base';
  shardsWrap.appendChild(base);

  // Dust cap over the impact, then the fan of shards. Every triangle shares the exact
  // impact apex and reaches OVERLAP_DEG past both of its shared edges, so adjacent
  // shards overlap instead of abutting — every shard shows the same full-viewport
  // gradient, so the overlap is invisible and no dark seam can bleed through.
  const OVERLAP_DEG = 0.4;
  const overlapRad = (OVERLAP_DEG * Math.PI) / 180;
  const dust = document.createElement('div');
  dust.className = 'shard';
  dust.style.clipPath = `circle(5vmin at ${IMPACT.x * 100}% ${IMPACT.y * 100}%)`;
  shardsWrap.appendChild(dust);
  const shards = [{ el: dust, fallY: 0.4, fallX: 0.2, rot: -5 }];

  const n = rays.length;
  for (let i = 0; i < n; i++) {
    const a0 = rays[i].a - overlapRad;
    const a1 = rays[(i + 1) % n].a + overlapRad + (i === n - 1 ? Math.PI * 2 : 0);
    const p0 = rayExit(ix, iy, a0, w, h);
    const p1 = rayExit(ix, iy, a1, w, h);
    const el = document.createElement('div');
    el.className = 'shard';
    el.style.clipPath = `polygon(${px(ix)}% ${py(iy)}%, ${px(p0.x)}% ${py(p0.y)}%, ${px(p1.x)}% ${py(p1.y)}%)`;
    shardsWrap.appendChild(el);
    shards.push({
      el,
      fallY: 0.7 + rng() * 0.5,
      fallX: Math.sign((exits[i].x + exits[(i + 1) % n].x) / 2 - ix) || 1,
      rot: (rng() < 0.5 ? -1 : 1) * (7 + rng() * 13),
    });
  }

  // Crack polylines along the same rays, with two kinks each.
  const dList = exits.map((e) => {
    const k1x = ix + (e.x - ix) * 0.36 + (rng() - 0.5) * w * 0.03;
    const k1y = iy + (e.y - iy) * 0.36 + (rng() - 0.5) * h * 0.03;
    const k2x = ix + (e.x - ix) * 0.68 + (rng() - 0.5) * w * 0.025;
    const k2y = iy + (e.y - iy) * 0.68 + (rng() - 0.5) * h * 0.025;
    return `M ${px(ix)} ${py(iy)} L ${px(k1x)} ${py(k1y)} L ${px(k2x)} ${py(k2y)} L ${px(e.x)} ${py(e.y)}`;
  });
  svg.innerHTML = dList
    .map(
      (d) =>
        `<path d="${d}" fill="none" stroke="#eef4f9" stroke-opacity="0.95" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>`
    )
    .join('');
  return shards;
}

const shards = buildGlass();
const paths = [...svg.querySelectorAll('path')];
const origin = `${IMPACT.x * 100}% ${IMPACT.y * 100}%`;

const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      integrity.textContent = `INTEGRITY ${String(Math.max(0, Math.round((1 - self.progress) * 100))).padStart(3, '0')}%`;
    },
  },
});

tl.fromTo(paths, { drawSVG: '0%' }, { drawSVG: '100%', duration: CRACK_DRAW, ease: 'power1.in', stagger: 0.015 }, 0);
tl.fromTo('.ringlet.one', { scale: 0.2, autoAlpha: 0.9 }, { scale: 1, autoAlpha: 0, duration: 0.2, ease: 'power1.out' }, 0.02);
tl.fromTo('.ringlet.two', { scale: 0.2, autoAlpha: 0.8 }, { scale: 1, autoAlpha: 0, duration: 0.3, ease: 'power1.out' }, 0.1);
tl.to('.pane-print', { autoAlpha: 0, duration: 0.08 }, SHARD_START);
// The base pane stays behind the falling shards and clears once they are well
// into their tumble, so the cracked pane still reads whole at the mid-scrub stop.
tl.to('.pane-base', { autoAlpha: 0, duration: 0.15 }, SHARD_START + 0.13);
tl.to(paths, { autoAlpha: 0, duration: 0.1 }, 0.6);
shards.forEach((shard, i) => {
  tl.to(
    shard.el,
    {
      y: () => window.innerHeight * shard.fallY,
      x: () => shard.fallX * window.innerWidth * 0.3,
      rotation: shard.rot,
      transformOrigin: origin,
      duration: 0.34,
      ease: 'power2.in',
    },
    SHARD_START + i * SHARD_STAGGER
  );
  tl.to(shard.el, { autoAlpha: 0, duration: 0.1 }, SHARD_START + i * SHARD_STAGGER + 0.24);
});
