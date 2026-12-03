/**
 * Floating char orbit settle.
 * Scattered letters ride curved orbital arcs controlled by scroll progress and lock cleanly
 * into a sharp centered wordmark as the orbit rings fade into focus.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the orbital convergence lags behind scroll
const ORBIT_SWEEP = 1.25; // radians each letter sweeps along its curved arc while settling
const RADIUS_SCALE = 0.27; // orbital scatter radius relative to min viewport dimension
const MAX_TILT = 22; // peak letter rotation in degrees while drifting on orbit
const SHOW_GUIDE_RINGS = true; // draw subtle orbital guide rings and trajectory arcs in SVG
// ---------------------------------------------------------------------------------------------

const wordmark = document.querySelector('[data-wordmark]');
const svg = document.querySelector('[data-orbits]');
const rule = document.querySelector('[data-rule]');
const subtitle = document.querySelector('[data-subtitle]');
const fill = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');
const stateEl = document.querySelector('[data-state]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Deterministic per-letter orbital definitions: start angle (rad), radius multiplier, arc sign, stagger.
const ORBIT_SPEC = [
  { angle: -2.65, radius: 0.95, dir: 1, tilt: -0.95, delay: 0.0 },
  { angle: -2.05, radius: 1.02, dir: -1, tilt: 0.72, delay: 0.03 },
  { angle: -1.45, radius: 0.92, dir: 1, tilt: -0.65, delay: 0.06 },
  { angle: 2.15, radius: 0.98, dir: -1, tilt: 0.85, delay: 0.02 },
  { angle: 1.38, radius: 1.04, dir: 1, tilt: -0.78, delay: 0.05 },
  { angle: -0.82, radius: 0.88, dir: -1, tilt: 0.68, delay: 0.08 },
  { angle: 0.62, radius: 0.96, dir: 1, tilt: -0.82, delay: 0.04 },
  { angle: -0.25, radius: 0.92, dir: -1, tilt: 0.95, delay: 0.01 },
];

const text = wordmark.textContent.trim();
wordmark.textContent = '';
const chars = [...text].map((ch, index) => {
  const span = document.createElement('span');
  span.className = 'char';
  span.textContent = ch;
  wordmark.appendChild(span);
  return {
    el: span,
    spec: ORBIT_SPEC[index % ORBIT_SPEC.length],
    homeX: 0,
    homeY: 0,
  };
});

let vw = window.innerWidth || 1280;
let vh = window.innerHeight || 720;
let baseRadius = Math.min(vw, vh) * RADIUS_SCALE;
let guidePaths = [];
let guideRings = [];

function easeOutCubic(t) {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function charOffset(spec, settle) {
  const eased = easeOutCubic(settle);
  const remain = 1 - eased;
  const r = baseRadius * spec.radius * remain;
  const theta = spec.angle + spec.dir * ORBIT_SWEEP * eased;
  return {
    x: Math.cos(theta) * r * 1.38,
    y: Math.sin(theta) * r * 0.88,
    rot: spec.tilt * MAX_TILT * remain,
  };
}

function buildGuides() {
  vw = window.innerWidth || 1280;
  vh = window.innerHeight || 720;
  baseRadius = Math.min(vw, vh) * RADIUS_SCALE;
  svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
  svg.innerHTML = '';
  guidePaths = [];
  guideRings = [];

  if (!SHOW_GUIDE_RINGS) return;

  const ns = 'http://www.w3.org/2000/svg';
  const cx = vw * 0.5;
  const cy = vh * 0.5;

  [0.72, 1.02, 1.32].forEach((mult) => {
    const ellipse = document.createElementNS(ns, 'ellipse');
    ellipse.setAttribute('cx', String(cx));
    ellipse.setAttribute('cy', String(cy));
    ellipse.setAttribute('rx', String(baseRadius * mult * 1.38));
    ellipse.setAttribute('ry', String(baseRadius * mult * 0.88));
    ellipse.setAttribute('fill', 'none');
    ellipse.setAttribute('stroke', 'rgba(217, 184, 124, 0.14)');
    ellipse.setAttribute('stroke-width', '1');
    ellipse.setAttribute('stroke-dasharray', '4 8');
    svg.appendChild(ellipse);
    guideRings.push(ellipse);
  });

  // Measure resting letter centers relative to viewport.
  chars.forEach((c) => {
    gsap.set(c.el, { x: 0, y: 0, rotation: 0 });
  });
  chars.forEach((c) => {
    const rect = c.el.getBoundingClientRect();
    c.homeX = rect.left + rect.width * 0.5;
    c.homeY = rect.top + rect.height * 0.5;

    const pts = [];
    for (let step = 0; step <= 18; step++) {
      const s = step / 18;
      const off = charOffset(c.spec, s);
      pts.push(`${(c.homeX + off.x).toFixed(1)},${(c.homeY + off.y).toFixed(1)}`);
    }
    const path = document.createElementNS(ns, 'polyline');
    path.setAttribute('points', pts.join(' '));
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'rgba(217, 184, 124, 0.22)');
    path.setAttribute('stroke-width', '1');
    svg.appendChild(path);
    guidePaths.push(path);
  });
}

const state = { progress: 0 };

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));

  chars.forEach((c) => {
    const local = Math.max(0, Math.min(1, (p - c.spec.delay) / (1 - c.spec.delay)));
    const off = charOffset(c.spec, local);
    const opacity = 0.55 + 0.45 * easeOutCubic(local);
    gsap.set(c.el, { x: off.x, y: off.y, rotation: off.rot, opacity });
  });

  const ringFade = 1 - p * 0.82;
  guideRings.forEach((el) => {
    el.style.opacity = String(ringFade);
  });
  guidePaths.forEach((el) => {
    el.style.opacity = String(Math.max(0, 1 - p * 1.15));
  });

  const lockPhase = Math.max(0, Math.min(1, (p - 0.58) / 0.42));
  gsap.set(rule, { scaleX: 0.12 + 0.88 * easeOutCubic(lockPhase), opacity: 0.22 + 0.78 * lockPhase });
  gsap.set(subtitle, { y: (1 - lockPhase) * 14, opacity: 0.25 + 0.75 * lockPhase });
  gsap.set(fill, { scaleX: p });

  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  stateEl.textContent = p < 0.2 ? 'SCATTERED' : p < 0.92 ? 'IN ORBIT' : 'LOCKED';
}

buildGuides();
render(reduced ? 1 : 0);

window.addEventListener('resize', () => {
  buildGuides();
  render(reduced ? 1 : state.progress);
});

if (!reduced) {
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
  tl.to(state, {
    progress: 1,
    duration: 1,
    ease: 'none',
    onUpdate: () => render(state.progress),
  });
}
