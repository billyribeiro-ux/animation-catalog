/**
 * Border draw button: an SVG perimeter rect matched to the button's measured pixel dimensions
 * traces continuously around all four edges on hover via GSAP DrawSVGPlugin, accompanied by a
 * soft brass halo stroke and warm interior fill reveal.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_DURATION = 1.65; // seconds for the perimeter stroke to complete all four edges
const REVERSE_DURATION = 0.65; // seconds for the border to retract on pointer leave
const CORNER_RADIUS = 2; // pixel corner radius of the SVG perimeter rect
const EASE = 'sine.inOut'; // pacing curve along the perimeter
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-border-btn]');
const svg = document.querySelector('[data-svg]');
const ghost = document.querySelector('[data-ghost]');
const glow = document.querySelector('[data-glow]');
const trace = document.querySelector('[data-trace]');
const fill = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');
const stateEl = document.querySelector('[data-state]');

const progress = { value: 0 };
let drawTl = null;

function sizeSvg() {
  const width = Math.max(1, Math.round(btn.offsetWidth));
  const height = Math.max(1, Math.round(btn.offsetHeight));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  [ghost, glow, trace].forEach((rect) => {
    rect.setAttribute('x', '2');
    rect.setAttribute('y', '2');
    rect.setAttribute('width', String(width - 4));
    rect.setAttribute('height', String(height - 4));
    rect.setAttribute('rx', String(CORNER_RADIUS));
  });
}

function updateReadout() {
  const p = Math.round(progress.value * 100);
  pctEl.textContent = `${String(p).padStart(2, '0')}%`;
  if (p === 0) {
    stateEl.textContent = 'Outline Idle';
  } else if (p < 95) {
    stateEl.textContent = 'Drawing Perimeter';
  } else {
    stateEl.textContent = 'Border Complete';
  }
}

sizeSvg();
gsap.set([glow, trace], { drawSVG: '0% 0%' });

new ResizeObserver(() => {
  sizeSvg();
  const end = `${(progress.value * 100).toFixed(1)}%`;
  gsap.set([glow, trace], { drawSVG: `0% ${end}` });
}).observe(btn);

btn.addEventListener('pointerenter', () => {
  if (drawTl) drawTl.kill();
  drawTl = gsap.timeline({ onUpdate: updateReadout });
  drawTl
    .to([glow, trace], { drawSVG: '0% 100%', duration: DRAW_DURATION, ease: EASE }, 0)
    .to(progress, { value: 1, duration: DRAW_DURATION, ease: EASE }, 0)
    .to(fill, { opacity: 1, duration: DRAW_DURATION * 0.7, ease: 'power2.out' }, DRAW_DURATION * 0.25);
});

btn.addEventListener('pointerleave', () => {
  if (drawTl) drawTl.kill();
  drawTl = gsap.timeline({ onUpdate: updateReadout });
  drawTl
    .to([glow, trace], { drawSVG: '0% 0%', duration: REVERSE_DURATION, ease: 'power2.inOut' }, 0)
    .to(progress, { value: 0, duration: REVERSE_DURATION, ease: 'power2.inOut' }, 0)
    .to(fill, { opacity: 0, duration: REVERSE_DURATION * 0.6, ease: 'power2.out' }, 0);
});

updateReadout();
