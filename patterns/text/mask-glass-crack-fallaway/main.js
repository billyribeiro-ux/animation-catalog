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

  // Exit points: corner rays land exactly on their corner so the shard fan covers the frame.
  const exits = rays.map((ray) => {
    const e = rayExit(ix, iy, ray.a, w, h);
    if (!ray.corner) {
      const vertical = e.x < 1 || e.x > w - 1;
      const slide = (rng() - 0.5) * (vertical ? h : w) * 0.07;
      if (vertical) e.y = Math.min(h, Math.max(0, e.y + slide));
      else e.x = Math.min(w, Math.max(0, e.x + slide));
    }
    return e;
  });

  const px = (v) => +(((v / w) * 100).toFixed(3));
  const py = (v) => +(((v / h) * 100).toFixed(3));

  // Dust cap over the impact, then the fan of shards.
  const dust = document.createElement('div');
  dust.className = 'shard';
  dust.style.clipPath = `circle(5vmin at ${IMPACT.x * 100}% ${IMPACT.y * 100}%)`;
  shardsWrap.appendChild(dust);
  const shards = [{ el: dust, fallY: 0.4, fallX: 0.2, rot: -5 }];

  exits.forEach((a, i) => {
    const b = exits[(i + 1) % exits.length];
    const jx = ix + (rng() - 0.5) * 28;
    const jy = iy + (rng() - 0.5) * 28;
    const el = document.createElement('div');
    el.className = 'shard';
    el.style.clipPath = `polygon(${px(jx)}% ${py(jy)}%, ${px(a.x)}% ${py(a.y)}%, ${px(b.x)}% ${py(b.y)}%)`;
    shardsWrap.appendChild(el);
    shards.push({
      el,
      fallY: 0.7 + rng() * 0.5,
      fallX: Math.sign((jx + a.x + b.x) / 3 - ix) || 1,
      rot: (rng() < 0.5 ? -1 : 1) * (7 + rng() * 13),
    });
  });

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
        `<path d="${d}" fill="none" stroke="#e6eef5" stroke-opacity="0.85" stroke-width="1.3" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>`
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
