/**
 * Focus ring drawing around the focused element.
 *
 * Measures the focused control's screen rectangle and border radius, constructs a matching
 * rounded-rectangle SVG path padded by RING_OFFSET, and traces its perimeter with DrawSVGPlugin
 * while a leading pen-tip bead glides along the stroke.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const RING_OFFSET = 5; // px gap between the element border and drawn focus ring
const DRAW_DURATION = 1.65; // seconds for the full perimeter draw
const DRAW_EASE = 'power2.inOut';
const GLOW_LAG = 0.14; // seconds the soft outer halo trails behind the crisp stroke
// ---------------------------------------------------------------------------------------------

const overlay = document.querySelector('[data-overlay]');
const ringStroke = document.querySelector('[data-ring-stroke]');
const ringGlow = document.querySelector('[data-ring-glow]');
const ringTip = document.querySelector('[data-ring-tip]');
const badge = document.querySelector('[data-badge]');
const statusEl = document.querySelector('[data-status]');
const focusables = [...document.querySelectorAll('[data-focusable]')];

let currentTarget = null;
let drawTimeline = null;

function syncOverlaySize() {
  overlay.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);
}

function roundedRectPath(x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  return [
    `M ${x + rad} ${y}`,
    `H ${x + w - rad}`,
    `A ${rad} ${rad} 0 0 1 ${x + w} ${y + rad}`,
    `V ${y + h - rad}`,
    `A ${rad} ${rad} 0 0 1 ${x + w - rad} ${y + h}`,
    `H ${x + rad}`,
    `A ${rad} ${rad} 0 0 1 ${x} ${y + h - rad}`,
    `V ${y + rad}`,
    `A ${rad} ${rad} 0 0 1 ${x + rad} ${y}`,
    'Z',
  ].join(' ');
}

function setRingGeometry(element) {
  const rect = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const radius = (parseFloat(style.borderTopLeftRadius) || 12) + RING_OFFSET;
  const d = roundedRectPath(
    rect.left - RING_OFFSET,
    rect.top - RING_OFFSET,
    rect.width + RING_OFFSET * 2,
    rect.height + RING_OFFSET * 2,
    radius,
  );
  ringStroke.setAttribute('d', d);
  ringGlow.setAttribute('d', d);
}

function drawFocusRing(element) {
  focusables.forEach((item) => item.classList.toggle('is-focused', item === element));
  currentTarget = element;
  badge.classList.add('is-live');

  // Measure after class toggle so the ring tracks the focused card geometry cleanly.
  setRingGeometry(element);
  const totalLength = ringStroke.getTotalLength();
  const label = element.dataset.label || 'Control';
  const progress = { t: 0 };

  if (drawTimeline) drawTimeline.kill();

  gsap.set([ringStroke, ringGlow], { opacity: 1, drawSVG: '0% 0%' });
  gsap.set(ringTip, { opacity: 1, scale: 1 });

  drawTimeline = gsap.timeline();
  drawTimeline
    .to(
      ringStroke,
      {
        drawSVG: '0% 100%',
        duration: DRAW_DURATION,
        ease: DRAW_EASE,
      },
      0,
    )
    .to(
      ringGlow,
      {
        drawSVG: '0% 100%',
        duration: DRAW_DURATION,
        ease: DRAW_EASE,
      },
      GLOW_LAG,
    )
    .to(
      progress,
      {
        t: 1,
        duration: DRAW_DURATION,
        ease: DRAW_EASE,
        onUpdate() {
          const pt = ringStroke.getPointAtLength(progress.t * totalLength);
          ringTip.setAttribute('cx', pt.x.toFixed(1));
          ringTip.setAttribute('cy', pt.y.toFixed(1));
          const pct = Math.round(progress.t * 100);
          statusEl.textContent = pct < 100 ? `Drawing · ${label} (${pct}%)` : `Focused · ${label}`;
        },
      },
      0,
    )
    .to(ringTip, { opacity: 0, duration: 0.25, ease: 'power2.out' }, DRAW_DURATION);
}

focusables.forEach((element) => {
  element.addEventListener('focus', () => drawFocusRing(element));
  element.addEventListener('click', () => {
    if (document.activeElement !== element) element.focus();
    else drawFocusRing(element);
  });
});

window.addEventListener('resize', () => {
  syncOverlaySize();
  if (currentTarget) setRingGeometry(currentTarget);
});

syncOverlaySize();
