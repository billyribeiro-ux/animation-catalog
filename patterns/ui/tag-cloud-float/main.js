/**
 * Tag cloud float: tags sit at curated non-overlapping anchors across three depth tiers and
 * drift gently along independent Lissajous paths (distinct X/Y periods, tilt, and phase).
 * Depth scales each tag's drift amplitude so closer tags travel slightly farther than distant ones.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLOAT_X = 20; // base horizontal drift radius in pixels
const FLOAT_Y = 24; // base vertical drift radius in pixels
const TILT_DEG = 3.2; // gentle rotational sway in degrees
const SPEED = 1.15; // global orbital speed multiplier
const POINTER_PULL = 14; // subtle parallax shift when the pointer moves across the cloud
// ---------------------------------------------------------------------------------------------

// Curated anchor grid (x%, y%) prevents collisions while keeping an organic cloud silhouette.
const TAGS = [
  { label: 'Design Systems', x: 16, y: 12, tier: 'front', depth: 1.15, fx: 0.72, fy: 0.94, phase: 0.2 },
  { label: 'Typography', x: 50, y: 8, tier: 'mid', depth: 0.9, fx: 0.64, fy: 0.86, phase: 1.4 },
  { label: 'Motion Tokens', x: 78, y: 16, tier: 'accent', depth: 1.1, fx: 0.81, fy: 0.78, phase: 2.6 },
  { label: 'Micro-Interactions', x: 6, y: 31, tier: 'mid', depth: 0.92, fx: 0.76, fy: 0.82, phase: 3.5 },
  { label: 'Spatial Audio', x: 38, y: 27, tier: 'front', depth: 1.2, fx: 0.68, fy: 1.02, phase: 0.9, selected: true },
  { label: 'Shaders', x: 68, y: 33, tier: 'back', depth: 0.72, fx: 0.58, fy: 0.76, phase: 4.1 },
  { label: 'Color Science', x: 86, y: 36, tier: 'mid', depth: 0.88, fx: 0.74, fy: 0.91, phase: 5.0 },
  { label: 'Variable Fonts', x: 14, y: 50, tier: 'accent', depth: 1.12, fx: 0.85, fy: 0.88, phase: 1.9 },
  { label: 'Kinetic Grids', x: 46, y: 47, tier: 'mid', depth: 0.96, fx: 0.69, fy: 0.96, phase: 2.9 },
  { label: 'Editorial Layout', x: 74, y: 52, tier: 'front', depth: 1.18, fx: 0.77, fy: 0.84, phase: 0.5 },
  { label: 'Accessibility', x: 4, y: 69, tier: 'back', depth: 0.7, fx: 0.62, fy: 0.74, phase: 4.7 },
  { label: 'Spring Physics', x: 28, y: 67, tier: 'front', depth: 1.15, fx: 0.79, fy: 0.92, phase: 3.1 },
  { label: 'Creative Coding', x: 60, y: 69, tier: 'accent', depth: 1.08, fx: 0.71, fy: 0.98, phase: 5.5 },
  { label: 'WebGPU', x: 86, y: 70, tier: 'back', depth: 0.74, fx: 0.66, fy: 0.8, phase: 2.1 },
  { label: 'Sound Design', x: 18, y: 86, tier: 'mid', depth: 0.9, fx: 0.73, fy: 0.87, phase: 1.1 },
  { label: 'Iconography', x: 48, y: 86, tier: 'back', depth: 0.75, fx: 0.61, fy: 0.79, phase: 3.8 },
  { label: 'Generative Art', x: 72, y: 87, tier: 'mid', depth: 0.94, fx: 0.78, fy: 0.89, phase: 0.7 },
];

const cloud = document.querySelector('[data-cloud]');
const selectedReadout = document.querySelector('[data-selected]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const pointer = { targetX: 0, targetY: 0, x: 0, y: 0 };
const nodes = TAGS.map((spec) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `cloud-tag tier-${spec.tier}`;
  if (spec.selected) button.classList.add('is-selected');
  button.innerHTML = `<span class="dot" aria-hidden="true"></span><span>${spec.label}</span>`;
  cloud.appendChild(button);

  const item = {
    el: button,
    spec,
    baseX: 0,
    baseY: 0,
    hoverScale: 1,
  };

  button.addEventListener('pointerenter', () => {
    gsap.to(item, { hoverScale: 1.08, duration: 0.35, ease: 'power2.out' });
  });
  button.addEventListener('pointerleave', () => {
    gsap.to(item, { hoverScale: 1, duration: 0.45, ease: 'power2.out' });
  });
  button.addEventListener('click', () => {
    nodes.forEach((other) => other.el.classList.toggle('is-selected', other === item));
    if (selectedReadout) selectedReadout.textContent = spec.label;
  });

  return item;
});

function measureAnchors() {
  const width = Math.max(1, cloud.clientWidth);
  const height = Math.max(1, cloud.clientHeight);
  const padX = 28;
  const padY = 24;
  nodes.forEach((item) => {
    const rect = item.el.getBoundingClientRect();
    const usableW = Math.max(1, width - rect.width - padX * 2);
    const usableH = Math.max(1, height - rect.height - padY * 2);
    item.baseX = padX + (item.spec.x / 100) * usableW;
    item.baseY = padY + (item.spec.y / 100) * usableH;
  });
}

cloud.addEventListener('pointermove', (event) => {
  const rect = cloud.getBoundingClientRect();
  pointer.targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
  pointer.targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
});
cloud.addEventListener('pointerleave', () => {
  pointer.targetX = 0;
  pointer.targetY = 0;
});

new ResizeObserver(measureAnchors).observe(cloud);
measureAnchors();

function render(nowMs) {
  const t = (nowMs / 1000) * SPEED;
  pointer.x += (pointer.targetX - pointer.x) * 0.08;
  pointer.y += (pointer.targetY - pointer.y) * 0.08;

  for (let index = 0; index < nodes.length; index++) {
    const item = nodes[index];
    const { depth, fx, fy, phase } = item.spec;
    const dx = reduced ? 0 : Math.sin(t * fx + phase) * FLOAT_X * depth + pointer.x * POINTER_PULL * depth;
    const dy = reduced ? 0 : Math.cos(t * fy + phase * 1.3) * FLOAT_Y * depth + pointer.y * POINTER_PULL * depth;
    const rot = reduced ? 0 : Math.sin(t * fx * 0.8 + phase) * TILT_DEG * depth;
    const x = item.baseX + dx;
    const y = item.baseY + dy;
    item.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${item.hoverScale.toFixed(3)})`;
  }
  requestAnimationFrame(render);
}

render(0);
requestAnimationFrame(render);
