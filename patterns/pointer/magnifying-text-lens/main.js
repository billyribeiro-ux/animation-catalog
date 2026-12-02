/**
 * Magnifying text lens.
 *
 * Clones the dense typographic specimen into a circular high-contrast loupe layer and aligns
 * its scaled transform so the exact letterform under the smoothed pointer sits dead-center
 * inside the magnifying glass at MAGNIFICATION scale.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LENS_DIAMETER = 276; // diameter of the circular optical lens in pixels
const MAGNIFICATION = 1.48; // zoom factor applied inside the lens
const LERP = 0.2; // smoothing factor for optical loupe tracking
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const base = document.querySelector('[data-base]');
const lens = document.querySelector('[data-lens]');
const lensContent = document.querySelector('[data-lens-content]');
const badge = document.querySelector('[data-badge]');

// Clone the base typographic sheet once and switch it to the high-contrast specimen theme.
const zoomSheet = base.cloneNode(true);
zoomSheet.classList.remove('base');
zoomSheet.classList.add('high-contrast');
zoomSheet.removeAttribute('data-base');
lensContent.appendChild(zoomSheet);

const radius = LENS_DIAMETER * 0.5;
lens.style.width = `${LENS_DIAMETER}px`;
lens.style.height = `${LENS_DIAMETER}px`;
lens.style.marginLeft = `${-radius}px`;
lens.style.marginTop = `${-radius}px`;

const target = { x: 0, y: 0, active: false };
const current = { x: 0, y: 0 };
let stageW = 1;
let stageH = 1;

function measure() {
  const rect = stage.getBoundingClientRect();
  stageW = rect.width;
  stageH = rect.height;
  lensContent.style.width = `${stageW}px`;
  lensContent.style.height = `${stageH}px`;
  if (!target.active) {
    target.x = stageW * 0.78;
    target.y = stageH * 0.26;
    current.x = target.x;
    current.y = target.y;
  }
}

measure();
window.addEventListener('resize', measure);

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  target.x = event.clientX - rect.left;
  target.y = event.clientY - rect.top;
  target.active = true;
});

stage.addEventListener('pointerleave', () => {
  target.active = false;
});

let lastTime = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const mix = 1 - Math.pow(1 - LERP, dt * 60);
  current.x += (target.x - current.x) * mix;
  current.y += (target.y - current.y) * mix;

  // Map point (current.x, current.y) in the zoomed clone directly to (radius, radius) inside the lens.
  const offsetX = radius - current.x * MAGNIFICATION;
  const offsetY = radius - current.y * MAGNIFICATION;

  gsap.set(lens, { x: current.x, y: current.y });
  gsap.set(lensContent, { x: offsetX, y: offsetY, scale: MAGNIFICATION });
  gsap.set(badge, {
    x: Math.min(stageW - 185, Math.max(16, current.x - 74)),
    y: Math.min(stageH - 36, current.y + radius + 14),
  });

  const cx = String(Math.round(current.x)).padStart(4, '0');
  const cy = String(Math.round(current.y)).padStart(4, '0');
  badge.textContent = `${MAGNIFICATION.toFixed(2)}× LOUPE · ${cx}, ${cy}`;
});
