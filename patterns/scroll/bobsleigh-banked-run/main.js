import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const WORLD_PAN = -2560; // slides across 3 contiguous 1280px track zones
const NS = 'http://www.w3.org/2000/svg';

const el = (tag, attrs = {}, parent = null) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, v);
  }
  if (parent) parent.appendChild(node);
  return node;
};

// Populate alpine pine silhouettes along outer horizon ridge
const pines = document.getElementById('pines');
for (let i = 0; i < 64; i++) {
  const x = i * 62 + (i % 3) * 14;
  const h = 24 + (i % 5) * 8;
  const baseY = 384;
  el('polygon', {
    points: `${x},${baseY - h} ${x - 12},${baseY} ${x + 12},${baseY}`,
  }, pines);
}

// Populate dense crystalline ice-chip spray off the banked runners
const iceSprayBank = document.getElementById('iceSprayBank');
for (let i = 0; i < 42; i++) {
  const angle = Math.PI + (i / 42) * 0.78 - 0.14;
  const dist = 14 + ((i * 37) % 158);
  const cx = -102 + Math.cos(angle) * dist;
  const cy = 2 + Math.sin(angle) * dist * 0.45 - (i % 5) * 3.5;
  const r = 2.2 + (i % 4) * 1.6;
  el('polygon', {
    points: `${cx.toFixed(1)},${(cy - r).toFixed(1)} ${(cx + r * 1.25).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(cy + r).toFixed(1)} ${(cx - r * 1.25).toFixed(1)},${cy.toFixed(1)}`,
    fill: i % 2 === 0 ? '#ffffff' : '#9ad8f8',
    stroke: i % 3 === 0 ? '#2c76a1' : 'none',
    'stroke-width': '0.8',
    opacity: (0.68 + (i % 4) * 0.1).toFixed(2),
  }, iceSprayBank);
}

// Populate shaved-ice rooster-tail piling around biting brake shoe
const brakeSpray = document.getElementById('brakeSpray');
for (let i = 0; i < 32; i++) {
  const cx = -152 - ((i * 23) % 108);
  const cy = 22 - Math.pow((i % 8) / 7, 1.5) * 58 + (i % 3) * 5;
  const r = 2 + (i % 5) * 1.5;
  el('circle', {
    cx: cx.toFixed(1),
    cy: cy.toFixed(1),
    r: r.toFixed(1),
    fill: i % 4 === 0 ? '#d8eefc' : '#ffffff',
    opacity: (0.55 + (i % 4) * 0.11).toFixed(2),
  }, brakeSpray);
}

const world = document.getElementById('world');
const sledBankGroup = document.getElementById('sledBankGroup');
const speedVal = document.getElementById('speedVal');
const gVal = document.getElementById('gVal');
const splitVal = document.getElementById('splitVal');
const actCopy = document.getElementById('actCopy');
const courseCurve = document.getElementById('courseCurve');
const courseActive = document.getElementById('courseActive');
const courseDot = document.getElementById('courseDot');
const stop0 = document.getElementById('stop0');
const stop1 = document.getElementById('stop1');
const stop2 = document.getElementById('stop2');

const curveLen = courseCurve.getTotalLength();
courseActive.setAttribute('stroke-dasharray', curveLen.toFixed(1));

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const applyState = (p) => {
  const t = clamp01(p);

  // Pan continuously across Start -> Banked Wall -> Outrun Brake
  const tx = t * WORLD_PAN;
  // Subtle camera roll peaking inside the banked parabola (t = 0.5)
  const bankTilt = -2.4 * Math.sin(t * Math.PI);
  world.setAttribute(
    'transform',
    `translate(${tx.toFixed(1)} 0) rotate(${bankTilt.toFixed(2)} ${(640 - tx).toFixed(1)} 420)`
  );

  // Subtle sled ride climbing higher along the curve around midpoint
  const sledOffset = Math.sin((t - 0.5) * Math.PI) * 16;
  sledBankGroup.setAttribute(
    'transform',
    `translate(${(655 + sledOffset * 1.4).toFixed(1)} ${(432 - sledOffset * 0.8).toFixed(1)}) rotate(-24)`
  );

  // Mini course profile tracker
  const pt = courseCurve.getPointAtLength(curveLen * t);
  courseDot.setAttribute('cx', pt.x.toFixed(1));
  courseDot.setAttribute('cy', pt.y.toFixed(1));
  courseActive.setAttribute('stroke-dashoffset', (curveLen * (1 - t)).toFixed(1));

  // Telemetry interpolation matching the 3 acts
  let speed;
  let gLoad;
  if (t < 0.5) {
    const k = t * 2;
    speed = Math.round(lerp(28, 134, k));
    gLoad = lerp(1.0, 4.8, k);
  } else {
    const k = (t - 0.5) * 2;
    speed = Math.round(lerp(134, 14, k));
    gLoad = lerp(4.8, -2.4, k);
  }
  const split = lerp(4.92, 51.48, t);

  speedVal.textContent = `${speed} km/h`;
  gVal.textContent = `${gLoad >= 0 ? '' : ''}${gLoad.toFixed(1)} G`;
  splitVal.textContent = `${split.toFixed(2)} s`;

  // Act caption & active stop indicator
  stop0.classList.toggle('active', t < 0.34);
  stop1.classList.toggle('active', t >= 0.34 && t < 0.72);
  stop2.classList.toggle('active', t >= 0.72);

  if (t < 0.34) {
    actCopy.textContent = 'Push start — four-man sprint driving off the flat trench toward first timing split.';
  } else if (t < 0.72) {
    actCopy.textContent = 'Banked parabola — high ice wall takes 4.8 G lateral load as runners carve and spray chips.';
  } else {
    actCopy.textContent = 'Outrun brake — twin serrated steel shoes bite polished ice to arrest speed past the finish.';
  }
};

applyState(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => applyState(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
} else {
  window.addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    applyState(max > 0 ? window.scrollY / max : 0);
  }, { passive: true });
}
