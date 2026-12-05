/**
 * Phyllotaxis bloom driven by scroll. 420 seed circles are pre-built with their Vogel-spiral
 * positions (r = c·√i, angle = i·137.508°); scroll reveals them one per step outward from the
 * centre. Colour cycles through 13 golds so the parastichy arms read, and the telemetry block
 * counts seeds, turns of the head and the fan angle on a small dial.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SEEDS = 420; // seeds in the finished head
const START_SEEDS = 12; // seeds already deposited at scroll 0
const GOLDEN_ANGLE = 137.508; // degrees between successive seeds
const SCRUB = 0.5; // seconds the bloom lags behind the scroll
const TRACK_VH = 520; // scroll track length, in viewport heights
const CX = 0.62; // bloom centre, fraction of stage width
const CY = 0.53; // bloom centre, fraction of stage height
const R_MAX_SHARE = 0.33; // outer seed radius as a fraction of stage width
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const svg = document.querySelector('[data-bloom]');
const needle = document.querySelector('[data-needle]');
const seedsEl = document.querySelector('[data-seeds]');
const turnsEl = document.querySelector('[data-turns]');
const track = document.querySelector('[data-track]');
track.style.height = TRACK_VH + 'vh';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs) => {
  const node = document.createElementNS(NS, tag);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  return node;
};

// thirteen golds, inner to outer; seed i takes colour i % 13 so 13 arms emerge
const PALETTE = [];
for (let k = 0; k < 13; k++) {
  const t = k / 12;
  const a = [242, 193, 78];
  const b = t < 0.5 ? [207, 143, 46] : [124, 74, 29];
  const u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
  PALETTE.push(
    'rgb(' + Math.round(a[0] + (b[0] - a[0]) * u) + ',' + Math.round(a[1] + (b[1] - a[1]) * u) + ',' + Math.round(a[2] + (b[2] - a[2]) * u) + ')'
  );
}

let seeds = [];
let shown = 0;
let progress = 0;

function build() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);
  svg.innerHTML = '';
  const cx = w * CX;
  const cy = h * CY;
  const rMax = Math.min(w * R_MAX_SHARE, h * 0.4);
  const spacing = rMax / Math.sqrt(MAX_SEEDS);
  const head = el('circle', { cx, cy, r: (rMax + 16).toFixed(1), fill: '#171008', stroke: 'rgba(232,197,106,0.25)' });
  svg.appendChild(head);
  seeds = [];
  for (let i = 0; i < MAX_SEEDS; i++) {
    const r = spacing * Math.sqrt(i);
    const a = (i * GOLDEN_ANGLE * Math.PI) / 180;
    const seed = el('circle', {
      cx: (cx + Math.cos(a) * r).toFixed(1),
      cy: (cy + Math.sin(a) * r).toFixed(1),
      r: (2 + 4.2 * (i / MAX_SEEDS)).toFixed(2),
      fill: PALETTE[i % 13],
    });
    seed.style.opacity = '0';
    svg.appendChild(seed);
    seeds.push(seed);
  }
}

function render(p) {
  progress = p;
  const n = Math.min(MAX_SEEDS, START_SEEDS + Math.floor(p * (MAX_SEEDS - START_SEEDS) + 1e-4));
  if (n > shown) {
    for (let i = shown; i < n; i++) seeds[i].style.opacity = '1';
  } else if (n < shown) {
    for (let i = n; i < shown; i++) seeds[i].style.opacity = '0';
  }
  shown = n;
  seedsEl.textContent = String(n).padStart(3, '0');
  const turns = (n * GOLDEN_ANGLE) / 360;
  turnsEl.textContent = turns.toFixed(2);
  needle.setAttribute('transform', 'rotate(' + ((n * GOLDEN_ANGLE) % 360).toFixed(1) + ' 32 32)');
}

build();
render(0);
const state = { p: 0 };
gsap.to(state, {
  p: 1,
  ease: 'none',
  duration: 1,
  onUpdate: () => render(state.p),
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

window.addEventListener('resize', () => {
  build();
  render(progress);
});
