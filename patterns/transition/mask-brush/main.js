/**
 * Brush-stroke mask transition.
 *
 * Builds four alternating horizontal-diagonal brush passes inside an inline SVG mask, each
 * paired with staggered fine bristle sub-strokes so the leading edge reads as dry-brush ink
 * sweeping across the viewport.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.38; // total seconds for the full brush reveal
const PASS_STAGGER = 0.22; // seconds between the start of consecutive brush passes
const BRISTLES_PER_PASS = 10; // fine trailing dry-brush bristles accompanying each main stroke
const EASE = 'power1.inOut';
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const stage = document.querySelector('[data-stage]');
const maskSvg = document.querySelector('[data-mask-svg]');
const maskEl = document.getElementById('brush-mask');
const maskBg = document.querySelector('[data-mask-bg]');
const strokesGroup = document.querySelector('[data-strokes]');
const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];

let current = 0;
let busy = false;
let passStrokes = [];

function buildBrushPaths() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  maskSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  maskEl.setAttribute('width', String(w));
  maskEl.setAttribute('height', String(h));
  maskBg.setAttribute('width', String(w));
  maskBg.setAttribute('height', String(h));

  strokesGroup.textContent = '';
  passStrokes = [];

  const passes = [
    { y0: 0.08, y1: 0.17, bend: -0.05, dir: 1 },
    { y0: 0.34, y1: 0.42, bend: 0.05, dir: -1 },
    { y0: 0.61, y1: 0.68, bend: -0.04, dir: 1 },
    { y0: 0.87, y1: 0.95, bend: 0.05, dir: -1 },
  ];

  // Deterministic pseudo-random offsets so bristles stay organic and repeatable.
  let seed = 41;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed % 1000) / 1000;
  };

  passes.forEach((pass) => {
    const items = [];
    const xStart = pass.dir > 0 ? -w * 0.12 : w * 1.12;
    const xEnd = pass.dir > 0 ? w * 1.12 : -w * 0.12;
    const cx = w * 0.5;
    const coreWidth = h * 0.31;

    // Core broad brush body.
    const core = document.createElementNS(SVG_NS, 'path');
    const cy = h * ((pass.y0 + pass.y1) * 0.5 + pass.bend);
    core.setAttribute(
      'd',
      `M ${xStart.toFixed(1)} ${(h * pass.y0).toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${xEnd.toFixed(1)} ${(h * pass.y1).toFixed(1)}`,
    );
    core.setAttribute('fill', 'none');
    core.setAttribute('stroke', 'white');
    core.setAttribute('stroke-width', coreWidth.toFixed(1));
    core.setAttribute('stroke-linecap', 'round');
    strokesGroup.appendChild(core);
    const coreLen = core.getTotalLength();
    core.setAttribute('stroke-dasharray', coreLen.toFixed(1));
    core.setAttribute('stroke-dashoffset', coreLen.toFixed(1));
    items.push({ el: core, len: coreLen, lead: 0 });

    // Fine bristle streaks framing the top and bottom edges of the broad sweep.
    for (let i = 0; i < BRISTLES_PER_PASS; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = (0.42 + rand() * 0.28) * coreWidth * side;
      const jitterEnd = (rand() - 0.5) * h * 0.04;
      const width = Math.max(5, (0.015 + rand() * 0.032) * h);
      const bristle = document.createElementNS(SVG_NS, 'path');
      const by0 = h * pass.y0 + spread;
      const by1 = h * pass.y1 + spread + jitterEnd;
      const bcy = cy + spread * 0.92;
      bristle.setAttribute(
        'd',
        `M ${xStart.toFixed(1)} ${by0.toFixed(1)} Q ${cx.toFixed(1)} ${bcy.toFixed(1)} ${xEnd.toFixed(1)} ${by1.toFixed(1)}`,
      );
      bristle.setAttribute('fill', 'none');
      bristle.setAttribute('stroke', 'white');
      bristle.setAttribute('stroke-width', width.toFixed(1));
      bristle.setAttribute('stroke-linecap', 'round');
      strokesGroup.appendChild(bristle);
      const len = bristle.getTotalLength();
      bristle.setAttribute('stroke-dasharray', len.toFixed(1));
      bristle.setAttribute('stroke-dashoffset', len.toFixed(1));
      items.push({ el: bristle, len, lead: (rand() - 0.5) * 0.14 });
    }

    passStrokes.push(items);
  });
}

buildBrushPaths();
window.addEventListener('resize', () => {
  if (!busy) buildBrushPaths();
});

gsap.set(views[0], { zIndex: 2, pointerEvents: 'auto' });
gsap.set(views[1], { zIndex: 1, pointerEvents: 'none' });

function brushTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const outgoing = views[current];
  const incoming = views[nextIndex];

  // Reset all mask strokes to hidden before applying the mask to the incoming view.
  passStrokes.forEach((items) => {
    items.forEach(({ el, len }) => {
      el.setAttribute('stroke-dashoffset', len.toFixed(1));
    });
  });

  gsap.set(outgoing, { zIndex: 1, pointerEvents: 'none' });
  gsap.set(incoming, { zIndex: 2, pointerEvents: 'none' });
  incoming.style.mask = 'url(#brush-mask)';
  incoming.style.webkitMask = 'url(#brush-mask)';

  const passCount = passStrokes.length;
  const strokeDur = Math.max(0.35, DURATION - PASS_STAGGER * (passCount - 1));

  const tl = gsap.timeline({
    onComplete() {
      current = nextIndex;
      incoming.style.mask = 'none';
      incoming.style.webkitMask = 'none';
      gsap.set(incoming, { zIndex: 2, pointerEvents: 'auto' });
      gsap.set(outgoing, { zIndex: 1, pointerEvents: 'none' });
      busy = false;
    },
  });

  passStrokes.forEach((items, passIndex) => {
    const baseStart = passIndex * PASS_STAGGER;
    items.forEach(({ el, lead }) => {
      const start = Math.max(0, baseStart + lead);
      tl.to(
        el,
        {
          attr: { 'stroke-dashoffset': 0 },
          duration: strokeDur,
          ease: EASE,
        },
        start,
      );
    });
  });
}

triggers.forEach((button) => {
  button.addEventListener('click', () => brushTo(current === 0 ? 1 : 0));
});
