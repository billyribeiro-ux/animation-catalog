/**
 * Liquid blob SVG wash transition.
 *
 * A two-layer morphing SVG liquid wave washes downward from the top edge of the viewport
 * to submerge the outgoing view, swaps between dark and light compositions, and drains
 * downward off the bottom edge with organic multi-lobe bezier undulations.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WASH_IN = 1.08; // seconds for the liquid wave to wash down from the top edge
const WASH_OUT = 0.7; // seconds for the wave to drain downward off the bottom edge
const WAVE_AMPLITUDE = 165; // peak vertical organic wave curvature in SVG units
const LOBES = 3; // number of liquid wave lobes across the viewport width
const TRAIL_LAG = 0.08; // phase lag for the translucent seafoam trailing crest
const EASE_IN = 'power2.in';
const EASE_OUT = 'power2.out';
// ---------------------------------------------------------------------------------------------

const mainPath = document.querySelector('[data-wave="main"]');
const trailPath = document.querySelector('[data-wave="trail"]');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const W = 1440;
const H = 900;
const SAMPLES = 12;

function buildWashDownPath(progress, phaseOffset) {
  const p = Math.max(0, Math.min(1, progress));
  const amp = Math.sin(p * Math.PI) * WAVE_AMPLITUDE;
  const baseY = -180 + p * (H + 360);
  const pts = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const u = i / SAMPLES;
    const x = u * W;
    const lobeA = Math.sin(u * Math.PI * LOBES + p * 5.2 + phaseOffset);
    const lobeB = Math.cos(u * Math.PI * (LOBES - 1) - p * 3.6 + phaseOffset * 1.4) * 0.45;
    pts.push([x, baseY + (lobeA + lobeB) * amp]);
  }
  let d = `M 0 0 L 0 ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i][0] + pts[i + 1][0]) / 2;
    const midY = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)} L ${W} 0 Z`;
  return d;
}

function buildDrainDownPath(progress, phaseOffset) {
  const p = Math.max(0, Math.min(1, progress));
  const amp = Math.sin(p * Math.PI) * WAVE_AMPLITUDE;
  const baseY = -180 + p * (H + 360);
  const pts = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const u = i / SAMPLES;
    const x = u * W;
    const lobeA = Math.sin(u * Math.PI * LOBES + p * 4.8 + phaseOffset);
    const lobeB = Math.cos(u * Math.PI * (LOBES - 1) - p * 3.2 + phaseOffset * 1.3) * 0.45;
    pts.push([x, baseY + (lobeA + lobeB) * amp]);
  }
  let d = `M 0 ${H} L 0 ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i][0] + pts[i + 1][0]) / 2;
    const midY = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)} L ${W} ${H} Z`;
  return d;
}

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const currentView = views[activeIndex];
  const nextView = views[nextIndex];

  const wave = { down: 0, drain: 0 };

  const tl = gsap.timeline({
    onComplete() {
      mainPath.setAttribute('d', '');
      trailPath.setAttribute('d', '');
      activeIndex = nextIndex;
      triggerLabel.textContent = activeIndex === 0 ? 'Wash to Light' : 'Wash to Dark';
      busy = false;
    },
  });

  // Phase 1: Organic liquid wave washes downward from the top edge.
  tl.to(wave, {
    down: 1,
    duration: WASH_IN,
    ease: EASE_IN,
    onUpdate() {
      trailPath.setAttribute('d', buildWashDownPath(Math.min(1, wave.down + TRAIL_LAG), 1.1));
      mainPath.setAttribute('d', buildWashDownPath(wave.down, 0));
    },
  }, 0);

  // Swap dark and light views beneath full liquid coverage.
  tl.add(() => {
    currentView.classList.remove('is-active');
    nextView.classList.add('is-active');
  }, WASH_IN);

  // Phase 2: Liquid sheet drains downward off the bottom edge to unveil the new view.
  tl.to(wave, {
    drain: 1,
    duration: WASH_OUT,
    ease: EASE_OUT,
    onUpdate() {
      trailPath.setAttribute('d', buildDrainDownPath(Math.max(0, wave.drain - TRAIL_LAG), 1.4));
      mainPath.setAttribute('d', buildDrainDownPath(wave.drain, 0.3));
    },
  }, WASH_IN + 0.02);
}

trigger.addEventListener('click', runTransition);
