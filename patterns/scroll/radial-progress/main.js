/**
 * Radial progress. The page scroll drives a bezel-style dial fixed in the corner: an SVG
 * arc fills clockwise, sixty bezel ticks light up in sequence, a marker rides the arc's
 * end, and the chapter label under the dial follows the section in view.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TICKS = 60; // bezel ticks around the dial
const DIAL_RADIUS = 56; // radius of the progress arc, in the SVG's coordinates
const TICK_INNER = 68; // inner radius of the bezel ticks
const TICK_OUTER = 74; // outer radius of the bezel ticks
const ACTIVE_COLOR = '#2f6b4f';
const IDLE_COLOR = '#d8d2c0';
// ---------------------------------------------------------------------------------------------

const svgNS = 'http://www.w3.org/2000/svg';
const CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;

const arc = document.querySelector('[data-arc]');
const marker = document.querySelector('[data-marker]');
const ticksGroup = document.querySelector('[data-ticks]');
const percentEl = document.querySelector('[data-percent]');
const chapterEl = document.querySelector('[data-chapter]');
const parts = [...document.querySelectorAll('[data-part]')];

const tickEls = [];
for (let i = 0; i < TICKS; i++) {
  const angle = (i / TICKS) * Math.PI * 2;
  const line = document.createElementNS(svgNS, 'line');
  line.setAttribute('x1', (80 + Math.cos(angle) * TICK_INNER).toFixed(2));
  line.setAttribute('y1', (80 + Math.sin(angle) * TICK_INNER).toFixed(2));
  line.setAttribute('x2', (80 + Math.cos(angle) * TICK_OUTER).toFixed(2));
  line.setAttribute('y2', (80 + Math.sin(angle) * TICK_OUTER).toFixed(2));
  line.setAttribute('stroke', IDLE_COLOR);
  line.setAttribute('stroke-width', '1.6');
  ticksGroup.appendChild(line);
  tickEls.push(line);
}

let lastTick = -1;
let lastChapter = -1;

const update = () => {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;

  arc.setAttribute('stroke-dashoffset', (CIRCUMFERENCE * (1 - p)).toFixed(2));
  const angle = -Math.PI / 2 + p * Math.PI * 2;
  marker.setAttribute('cx', (80 + Math.cos(angle) * DIAL_RADIUS).toFixed(2));
  marker.setAttribute('cy', (80 + Math.sin(angle) * DIAL_RADIUS).toFixed(2));
  percentEl.textContent = String(Math.round(p * 100)).padStart(3, '0');

  const active = Math.round(p * TICKS);
  if (active !== lastTick) {
    lastTick = active;
    tickEls.forEach((tick, i) => tick.setAttribute('stroke', i < active ? ACTIVE_COLOR : IDLE_COLOR));
  }

  let current = 0;
  parts.forEach((part, i) => {
    if (part.getBoundingClientRect().top <= window.innerHeight * 0.5) current = i;
  });
  if (current !== lastChapter) {
    lastChapter = current;
    chapterEl.textContent = parts[current].dataset.title;
  }
};

window.addEventListener('scroll', update, { passive: true });
window.addEventListener('resize', update);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
update();
