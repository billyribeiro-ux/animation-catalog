/**
 * Hover clip shape morph: samples 96 polar vertices for an architectural portal arch and a
 * sculpted eight-lobe floral medallion, smoothly blending both CSS clip-path and a matching
 * pixel-space SVG contour path on hover.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.25; // seconds for the clip silhouette morph
const EASE = 'power2.inOut';
const POINTS = 96; // vertices around the closed polygon
const LOBES = 8; // petal count of the hovered medallion
const INNER_SCALE = 1.1; // subtle image zoom inside the morphing clip
const ROTATION_RAD = Math.PI / 5; // rotational twist during the morph
// ---------------------------------------------------------------------------------------------

const readout = document.querySelector('[data-shape-readout]');

// Polar radius of an upright architectural arch (rounded top, flat base) in normalized [-1, 1] space
function archPoint(theta) {
  const halfW = 0.72;
  const topY = -0.14;
  const botY = 0.78;
  const c = Math.cos(theta);
  const s = Math.sin(theta);

  // Intersect ray from (0, 0.08) with arch boundary
  const ox = 0;
  const oy = 0.08;
  let best = 0.72;

  if (s < 0) {
    // Upper semicircle centered at (0, topY) with radius halfW
    const dy = oy - topY;
    const b = 2 * dy * s;
    const cc = dy * dy - halfW * halfW;
    const disc = Math.max(0, b * b - 4 * cc);
    const tCirc = (-b + Math.sqrt(disc)) / 2;
    const py = oy + tCirc * s;
    if (py <= topY) best = tCirc;
  }

  // Left/right vertical walls
  if (Math.abs(c) > 1e-4) {
    const tSide = halfW / Math.abs(c);
    const py = oy + tSide * s;
    if (py >= topY && py <= botY) best = tSide;
  }

  // Bottom horizontal edge
  if (s > 1e-4) {
    const tBot = (botY - oy) / s;
    const px = ox + tBot * c;
    if (Math.abs(px) <= halfW) best = tBot;
  }

  return [ox + best * c, oy + best * s];
}

// Polar point on a sculpted scalloped medallion with a slight rotational twist
function medallionPoint(theta, twist) {
  const r = 0.68 + 0.14 * Math.cos(LOBES * (theta + twist));
  return [r * Math.cos(theta), r * Math.sin(theta) - 0.02];
}

document.querySelectorAll('[data-morph-card]').forEach((card, cardIdx) => {
  const clipEl = card.querySelector('[data-clip]');
  const img = clipEl.querySelector('img');
  const svg = card.querySelector('[data-svg]');
  const pathEl = card.querySelector('[data-path]');
  const badge = card.querySelector('[data-badge]');

  const state = { t: 0 };
  let width = 1;
  let height = 1;

  function render() {
    const t = state.t;
    const twist = t * ROTATION_RAD;
    const poly = [];
    let d = '';

    for (let i = 0; i < POINTS; i++) {
      const theta = (i / POINTS) * Math.PI * 2;
      const [ax, ay] = archPoint(theta);
      const [mx, my] = medallionPoint(theta, twist);

      // Mid-morph passes through a slightly pinched diamond bulge for organic fluidity
      const bulge = Math.sin(t * Math.PI) * 0.09 * Math.cos(4 * theta - 0.6);
      const nx = ax + (mx - ax) * t + bulge * Math.cos(theta);
      const ny = ay + (my - ay) * t + bulge * Math.sin(theta);

      const px = 50 + nx * 50;
      const py = 50 + ny * 50;
      poly.push(`${px.toFixed(2)}% ${py.toFixed(2)}%`);

      const sx = (px / 100) * width;
      const sy = (py / 100) * height;
      d += `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)} `;
    }

    clipEl.style.clipPath = `polygon(${poly.join(', ')})`;
    pathEl.setAttribute('d', `${d}Z`);
    badge.textContent = t < 0.25 ? 'ARCH' : t < 0.75 ? 'MORPHING' : 'MEDALLION';
    if (cardIdx === 0 && readout) {
      readout.textContent = `${t < 0.5 ? 'ARCH' : 'MEDALLION'} · ${Math.round(t * 100)}%`;
    }
  }

  function resize() {
    const rect = card.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    svg.setAttribute('viewBox', `0 0 ${width.toFixed(1)} ${height.toFixed(1)}`);
    render();
  }

  new ResizeObserver(resize).observe(card);
  resize();

  card.addEventListener('pointerenter', () => {
    gsap.to(state, { t: 1, duration: DURATION, ease: EASE, overwrite: true, onUpdate: render });
    gsap.to(img, { scale: INNER_SCALE, rotation: 2.5, duration: DURATION, ease: EASE, overwrite: true });
  });

  card.addEventListener('pointerleave', () => {
    gsap.to(state, { t: 0, duration: DURATION * 0.75, ease: 'power3.out', overwrite: true, onUpdate: render });
    gsap.to(img, { scale: 1, rotation: 0, duration: DURATION * 0.75, ease: 'power3.out', overwrite: true });
  });
});
