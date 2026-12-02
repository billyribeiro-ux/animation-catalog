/**
 * Paper tear transition.
 *
 * A deterministic jagged seam rips vertically through the outgoing view, exposing fibrous
 * raw-pulp paper deckle rims along both edges as the two torn halves peel apart, rotate,
 * and drop off-screen with drifting paper flecks to unveil the incoming view.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.8; // total seconds for the rip and torn-half exit
const TEAR_SEGMENTS = 68; // vertical vertices along the jagged tear seam
const TEAR_JAG = 3.2; // horizontal jag amplitude in viewport percent
const PULP_WIDTH = 18; // raw paper fiber rim width in 1000-unit SVG space
const FLECK_COUNT = 18; // small torn paper shreds scattered along the rip
const RIP_SPLIT = 0.28; // progress fraction where the full-height rip completes
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const tearStage = document.querySelector('[data-tear-stage]');
const buttons = [...document.querySelectorAll('[data-transition]')];

function makeRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function generateSeam(seed) {
  const rand = makeRandom(seed);
  const pts = [];
  for (let i = 0; i <= TEAR_SEGMENTS; i++) {
    const t = i / TEAR_SEGMENTS;
    const base = 52.5 - t * 5 + Math.sin(t * Math.PI * 3.1) * 2.1;
    const coarse = (rand() - 0.5) * TEAR_JAG * 1.4;
    const teeth = (i % 2 === 0 ? 1 : -1) * (0.35 + rand() * 0.75) * (TEAR_JAG * 0.48);
    pts.push({
      x: Math.max(20, Math.min(80, base + coarse + teeth)),
      y: t * 100,
      pulp: 0.45 + rand() * 0.95,
    });
  }
  return pts;
}

function buildPulpSvg(pts, side, pulpFill, shadowFill) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 1000 1000');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'tear-pulp');

  const dir = side === 'left' ? -1 : 1;
  const seamFwd = pts.map((p) => `${(p.x * 10).toFixed(1)},${(p.y * 10).toFixed(1)}`);
  const innerOuter = [...pts]
    .reverse()
    .map((p) => `${(p.x * 10 + dir * PULP_WIDTH * 1.55 * p.pulp).toFixed(1)},${(p.y * 10).toFixed(1)}`);
  const innerPulp = [...pts]
    .reverse()
    .map((p) => `${(p.x * 10 + dir * PULP_WIDTH * p.pulp).toFixed(1)},${(p.y * 10).toFixed(1)}`);

  const softBand = document.createElementNS(ns, 'polygon');
  softBand.setAttribute('points', [...seamFwd, ...innerOuter].join(' '));
  softBand.setAttribute('fill', shadowFill);
  softBand.setAttribute('opacity', '0.55');

  const fiberBand = document.createElementNS(ns, 'polygon');
  fiberBand.setAttribute('points', [...seamFwd, ...innerPulp].join(' '));
  fiberBand.setAttribute('fill', pulpFill);

  svg.appendChild(softBand);
  svg.appendChild(fiberBand);
  return svg;
}

function buildHalf(sourceView, pts, side, isDark) {
  const wrap = document.createElement('div');
  wrap.className = 'tear-half-wrap';
  wrap.style.transformOrigin = side === 'left' ? '18% 82%' : '82% 82%';

  const clip = document.createElement('div');
  clip.className = 'tear-half-clip';
  const seamCss = pts.map((p) => `${p.x.toFixed(2)}% ${p.y.toFixed(2)}%`).join(', ');
  clip.style.clipPath =
    side === 'left'
      ? `polygon(0% 0%, ${seamCss}, 0% 100%)`
      : `polygon(${seamCss}, 100% 100%, 100% 0%)`;

  const clone = sourceView.cloneNode(true);
  clone.querySelectorAll('[data-transition]').forEach((el) => el.removeAttribute('data-transition'));
  clone.classList.add('is-active');
  clip.appendChild(clone);

  const pulpFill = isDark ? '#d9d3c7' : '#fcf9f2';
  const shadowFill = isDark ? '#706c64' : '#cfc5b4';
  clip.appendChild(buildPulpSvg(pts, side, pulpFill, shadowFill));

  wrap.appendChild(clip);
  return wrap;
}

function buildSlitSvg(pts) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 1000 1000');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'tear-slit');

  const path = document.createElementNS(ns, 'polyline');
  path.setAttribute('points', pts.map((p) => `${(p.x * 10).toFixed(1)},${(p.y * 10).toFixed(1)}`).join(' '));
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', '#11100e');
  path.setAttribute('stroke-width', '3.2');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');

  svg.appendChild(path);
  return { svg, path };
}

function buildFlecks(pts, seed, isDark) {
  const rand = makeRandom(seed + 91);
  const layer = document.createElement('div');
  layer.className = 'tear-flecks';
  const items = [];

  for (let i = 0; i < FLECK_COUNT; i++) {
    const pt = pts[Math.floor(((i + 0.5) / FLECK_COUNT) * (pts.length - 1))];
    const el = document.createElement('div');
    el.className = 'fleck';
    const w = 6 + rand() * 14;
    const h = 4 + rand() * 10;
    el.style.width = `${w.toFixed(1)}px`;
    el.style.height = `${h.toFixed(1)}px`;
    el.style.left = `${pt.x.toFixed(2)}%`;
    el.style.top = `${pt.y.toFixed(2)}%`;
    el.style.background = isDark ? '#d9d3c7' : '#faf6ee';
    el.style.clipPath = `polygon(${Math.round(rand() * 25)}% 0%, 100% ${Math.round(rand() * 35)}%, ${Math.round(65 + rand() * 35)}% 100%, 0% ${Math.round(60 + rand() * 40)}%)`;
    el.style.opacity = '0';
    layer.appendChild(el);
    items.push({
      el,
      vx: (rand() > 0.5 ? 1 : -1) * (45 + rand() * 140),
      vy: 60 + rand() * 170,
      rot: (rand() - 0.5) * 420,
      delay: (pt.y / 100) * RIP_SPLIT,
    });
  }
  return { layer, items };
}

let current = 0;
let busy = false;
let ripCounter = 1;

function setActive(index) {
  views.forEach((view, i) => view.classList.toggle('is-active', i === index));
  const bg = index === 0 ? '#f6f1e7' : '#0f1615';
  document.documentElement.style.background = bg;
  document.body.style.background = bg;
}

function transitionTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const outgoing = views[current];
  const incoming = views[nextIndex];
  const isDarkOutgoing = current === 1;
  const seed = 1043 + ripCounter * 137;
  ripCounter += 1;

  const pts = generateSeam(seed);
  tearStage.innerHTML = '';

  const leftHalf = buildHalf(outgoing, pts, 'left', isDarkOutgoing);
  const rightHalf = buildHalf(outgoing, pts, 'right', isDarkOutgoing);
  const { svg: slitSvg, path: slitPath } = buildSlitSvg(pts);
  const { layer: fleckLayer, items: flecks } = buildFlecks(pts, seed, isDarkOutgoing);

  tearStage.appendChild(leftHalf);
  tearStage.appendChild(rightHalf);
  tearStage.appendChild(slitSvg);
  tearStage.appendChild(fleckLayer);
  tearStage.classList.add('is-running');

  const slitLen = slitPath.getTotalLength();
  slitPath.setAttribute('stroke-dasharray', String(slitLen));
  slitPath.setAttribute('stroke-dashoffset', String(slitLen));

  current = nextIndex;
  setActive(current);
  gsap.set(incoming, { scale: 0.965 });

  const state = { p: 0 };

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      const p = state.p;
      const ripT = Math.min(1, p / RIP_SPLIT);
      slitPath.setAttribute('stroke-dashoffset', String(slitLen * (1 - ripT)));
      slitSvg.style.opacity = String(p < RIP_SPLIT ? 0.85 : Math.max(0, 1 - (p - RIP_SPLIT) / 0.12));

      const pullRaw = Math.max(0, Math.min(1, (p - 0.24) / 0.76));
      const pull = Math.pow(pullRaw, 2.8);
      const lift = Math.min(1, p / 0.4) * 2.5;
      const fade = p > 0.89 ? Math.max(0, 1 - (p - 0.89) / 0.11) : 1;

      leftHalf.style.transform = `translate3d(${(-pull * 116 - lift * 0.4).toFixed(2)}%, ${(pull * pull * 26).toFixed(2)}%, 0) rotateZ(${(-pull * 24 - lift).toFixed(2)}deg) rotateY(${(pull * 22).toFixed(2)}deg)`;
      rightHalf.style.transform = `translate3d(${(pull * 118 + lift * 0.4).toFixed(2)}%, ${(pull * pull * 34).toFixed(2)}%, 0) rotateZ(${(pull * 27 + lift).toFixed(2)}deg) rotateY(${(-pull * 24).toFixed(2)}deg)`;
      leftHalf.style.opacity = String(fade);
      rightHalf.style.opacity = String(fade);

      for (const f of flecks) {
        const local = Math.max(0, Math.min(1, (p - f.delay) / (1 - f.delay)));
        const fAlpha = local <= 0 ? 0 : Math.sin(Math.min(1, local * 1.15) * Math.PI);
        f.el.style.opacity = String(Math.max(0, fAlpha * 0.95));
        f.el.style.transform = `translate3d(${(f.vx * local).toFixed(1)}px, ${(f.vy * local * local).toFixed(1)}px, 0) rotate(${(f.rot * local).toFixed(1)}deg)`;
      }

      const bgEase = 1 - Math.pow(1 - Math.min(1, p / 0.9), 2);
      gsap.set(incoming, { scale: 0.965 + 0.035 * bgEase });
    },
    onComplete() {
      gsap.set(incoming, { clearProps: 'transform' });
      tearStage.classList.remove('is-running');
      tearStage.innerHTML = '';
      busy = false;
    },
  });
}

buttons.forEach((button) => {
  button.addEventListener('click', () => transitionTo((current + 1) % views.length));
});
