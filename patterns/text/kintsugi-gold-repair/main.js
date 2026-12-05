/**
 * Kintsugi repair as a reveal. The headline is duplicated into clip-path shards cut along
 * three shared crack polylines; scrolling draws gold lacquer down every fracture while the
 * shards slide home over a dark blurred void, mending the type with glowing seams that stay.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the repair lags behind the scroll
const CRACKS = [
  [[150, -60], [118, 50], [186, 128], [146, 214], [192, 360]],
  [[468, -60], [502, 64], [452, 152], [508, 232], [476, 360]],
  [[764, -60], [734, 88], [796, 168], [752, 360]],
];
const SHARD_FROM = [
  { x: -36, y: -20, r: -2.8 },
  { x: 18, y: -26, r: 2.1 },
  { x: -14, y: 20, r: -1.7 },
  { x: 40, y: 14, r: 2.9 },
];
const GOLD_COLOR = '#e4a93b';
// ---------------------------------------------------------------------------------------------

const W = 1000;
const H = 300;
const WORD = 'KINTSUGI';
const [A, B, C] = CRACKS;

// Shard polygons: each is the region between two cracks (or a crack and the box edge).
const SHARD_CLIPS = [
  [[-60, -60], ...A, [-60, 360]],
  [A[0], B[0], B[1], B[2], B[3], B[4], A[4], A[3], A[2], A[1]],
  [B[0], C[0], C[1], C[2], C[3], B[4], B[3], B[2], B[1]],
  [C[0], [1060, -60], [1060, 360], C[3], C[2], C[1]],
];

const polygon = (points) =>
  'polygon(' +
  points.map(([x, y]) => `${((x / W) * 100).toFixed(2)}% ${((y / H) * 100).toFixed(2)}%`).join(', ') +
  ')';

const stage = document.querySelector('[data-shard-stage]');
const head = document.querySelector('[data-head]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let shards = [];
let goldPaths = [];
let chips = [];

function build() {
  // The source heading becomes the dark void that shows through the open cracks.
  head.classList.add('void');

  shards = SHARD_CLIPS.map((clip, i) => {
    const shard = document.createElement('div');
    shard.className = 'shard';
    const face = document.createElement('div');
    face.className = 'head';
    face.textContent = WORD;
    face.setAttribute('aria-hidden', 'true');
    shard.appendChild(face);
    shard.style.clipPath = polygon(clip);
    stage.appendChild(shard);
    const from = SHARD_FROM[i];
    gsap.set(shard, { x: from.x, y: from.y, rotation: from.r });
    return shard;
  });

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'cracks');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const NS = 'http://www.w3.org/2000/svg';
  const mkPath = (points, stroke, width, cls, opacity) => {
    const el = document.createElementNS(NS, 'polyline');
    el.setAttribute('points', points.map(([x, y]) => `${x},${y}`).join(' '));
    el.setAttribute('fill', 'none');
    el.setAttribute('stroke', stroke);
    el.setAttribute('stroke-width', width);
    el.setAttribute('stroke-linejoin', 'round');
    el.setAttribute('stroke-linecap', 'round');
    el.setAttribute('vector-effect', 'non-scaling-stroke');
    if (cls) el.setAttribute('class', cls);
    if (opacity != null) el.setAttribute('opacity', opacity);
    svg.appendChild(el);
    return el;
  };
  CRACKS.forEach((pts) => {
    mkPath(pts, '#181009', 2.4, '', 0.85);
    mkPath(pts, 'rgba(255, 186, 84, 0.35)', 9, 'gold-glow');
    goldPaths.push(mkPath(pts, GOLD_COLOR, 2.6, 'gold'));
  });
  stage.appendChild(svg);
  goldPaths.forEach((p) => {
    const len = p.getTotalLength();
    p.setAttribute('stroke-dasharray', `${len}`);
    p.setAttribute('stroke-dashoffset', `${len}`);
  });

  const host = document.createElement('div');
  host.className = 'chips';
  for (let i = 0; i < 14; i++) {
    const crack = CRACKS[i % CRACKS.length];
    const [x, y] = crack[1 + (i % (crack.length - 2))];
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.style.left = `${((x / W) * 100).toFixed(2)}%`;
    chip.style.top = `${((y / H) * 100).toFixed(2)}%`;
    gsap.set(chip, {
      x: (i % 2 ? 1 : -1) * (10 + ((i * 7) % 22)),
      y: ((i * 13) % 18) - 6,
      rotation: (i % 2 ? 1 : -1) * (20 + ((i * 11) % 50)),
      autoAlpha: 0.95,
    });
    host.appendChild(chip);
    chips.push(chip);
  }
  stage.appendChild(host);
}

document.fonts.ready.then(() => {
  build();

  if (reduced) {
    gsap.set(shards, { x: 0, y: 0, rotation: 0 });
    goldPaths.forEach((p) => {
      p.setAttribute('stroke-dashoffset', '0');
    });
    gsap.set(chips, { autoAlpha: 0 });
    return;
  }

  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });

  // The shards draw back together, outermost first.
  shards.forEach((shard, i) => tl.to(shard, { x: 0, y: 0, rotation: 0, duration: 0.36 }, 0.02 + i * 0.07));

  // Gold lacquer traces every fracture while the pieces travel.
  tl.to(goldPaths, { attr: { 'stroke-dashoffset': 0 }, duration: 0.42, ease: 'none', stagger: 0.02 }, 0.14);

  // Loose ceramic chips fall into the seams and vanish under the gold.
  tl.to(chips, { x: 0, y: 0, autoAlpha: 0, duration: 0.26, stagger: 0.012, ease: 'power1.in' }, 0.34);

  // The finished seams catch the light and stay.
  tl.to('.gold', { filter: 'drop-shadow(0 0 9px rgba(255, 193, 94, 0.95))', duration: 0.2 }, 0.6);
  tl.to('.gold-glow', { opacity: 0.55, duration: 0.2 }, 0.6);
});
