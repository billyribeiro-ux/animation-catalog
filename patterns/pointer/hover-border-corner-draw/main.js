/**
 * Border corner draw: each card carries an exact-pixel SVG frame whose four corner brackets
 * draw smoothly outward from every vertex via DrawSVGPlugin on hover, followed by secondary
 * inner framing hairlines and a subtle corner glow weighted toward the cursor.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const OUTER_ARM_RATIO = 0.36; // fraction of each card edge drawn by the gold corner bracket
const INNER_ARM_RATIO = 0.22; // fraction of each edge drawn by the inset secondary bracket
const INNER_INSET = 14; // px offset between outer and inner corner brackets
const DRAW_DURATION = 1.65; // seconds for outer brackets to complete their stroke
const INNER_DELAY = 0.72; // seconds before the inner hairline corners begin drawing
const CORNER_STAGGER = 0.09; // seconds staggered across the four corners
const EASE = 'power1.inOut';
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function setupCard(card) {
  const svg = card.querySelector('.corner-svg');
  let tl = null;
  let outerPaths = [];
  let innerPaths = [];
  let nodes = [];
  let hovered = false;

  function buildGeometry() {
    const w = Math.round(svg.clientWidth);
    const h = Math.round(svg.clientHeight);
    if (w < 10 || h < 10) return;

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = '';

    const ax = Math.round(w * OUTER_ARM_RATIO);
    const ay = Math.round(h * OUTER_ARM_RATIO);
    const ix = Math.round(w * INNER_ARM_RATIO);
    const iy = Math.round(h * INNER_ARM_RATIO);
    const p = 1.5;
    const q = INNER_INSET;

    // Two arms per corner originating at the vertex so DrawSVG draws outward along both axes.
    const outerSpecs = [
      `M ${p} ${p} L ${p + ax} ${p}`,
      `M ${p} ${p} L ${p} ${p + ay}`,
      `M ${w - p} ${p} L ${w - p - ax} ${p}`,
      `M ${w - p} ${p} L ${w - p} ${p + ay}`,
      `M ${w - p} ${h - p} L ${w - p - ax} ${h - p}`,
      `M ${w - p} ${h - p} L ${w - p} ${h - p - ay}`,
      `M ${p} ${h - p} L ${p + ax} ${h - p}`,
      `M ${p} ${h - p} L ${p} ${h - p - ay}`,
    ];
    const innerSpecs = [
      `M ${q} ${q} L ${q + ix} ${q}`,
      `M ${q} ${q} L ${q} ${q + iy}`,
      `M ${w - q} ${q} L ${w - q - ix} ${q}`,
      `M ${w - q} ${q} L ${w - q} ${q + iy}`,
      `M ${w - q} ${h - q} L ${w - q - ix} ${h - q}`,
      `M ${w - q} ${h - q} L ${w - q} ${h - q - iy}`,
      `M ${q} ${h - q} L ${q + ix} ${h - q}`,
      `M ${q} ${h - q} L ${q} ${h - q - iy}`,
    ];
    const corners = [
      [p, p],
      [w - p, p],
      [w - p, h - p],
      [p, h - p],
    ];

    outerPaths = outerSpecs.map((d) => {
      const path = el('path', { class: 'corner-outer', d });
      svg.appendChild(path);
      return path;
    });
    innerPaths = innerSpecs.map((d) => {
      const path = el('path', { class: 'corner-inner', d });
      svg.appendChild(path);
      return path;
    });
    nodes = corners.map(([cx, cy]) => {
      const dot = el('rect', { class: 'corner-node', x: cx - 3, y: cy - 3, width: 6, height: 6 });
      svg.appendChild(dot);
      return dot;
    });

    gsap.set(outerPaths, { drawSVG: hovered ? '0% 100%' : '0% 0%' });
    gsap.set(innerPaths, { drawSVG: hovered ? '0% 100%' : '0% 0%' });
    gsap.set(nodes, { opacity: hovered ? 1 : 0, scale: hovered ? 1 : 0.4, transformOrigin: '50% 50%' });

    if (tl) tl.kill();
    tl = gsap.timeline({ paused: true });
    tl.to(nodes, { opacity: 1, scale: 1, duration: 0.25, stagger: CORNER_STAGGER, ease: 'power2.out' }, 0)
      .to(
        outerPaths,
        {
          drawSVG: '0% 100%',
          duration: DRAW_DURATION,
          ease: EASE,
          stagger: { each: CORNER_STAGGER * 0.5 },
        },
        0.04,
      )
      .to(
        innerPaths,
        {
          drawSVG: '0% 100%',
          duration: DRAW_DURATION * 0.72,
          ease: EASE,
          stagger: { each: CORNER_STAGGER * 0.5 },
        },
        INNER_DELAY,
      );

    if (hovered) tl.progress(1);
  }

  card.addEventListener('pointerenter', (e) => {
    hovered = true;
    card.classList.add('is-hovered');
    updatePointer(e);
    if (tl) tl.timeScale(1).play();
  });

  card.addEventListener('pointermove', updatePointer);

  card.addEventListener('pointerleave', () => {
    hovered = false;
    card.classList.remove('is-hovered');
    if (tl) tl.timeScale(1.6).reverse();
  });

  function updatePointer(e) {
    const r = card.getBoundingClientRect();
    const x = ((e.clientX - r.left) / Math.max(1, r.width)) * 100;
    const y = ((e.clientY - r.top) / Math.max(1, r.height)) * 100;
    card.style.setProperty('--mx', `${x.toFixed(1)}%`);
    card.style.setProperty('--my', `${y.toFixed(1)}%`);
  }

  new ResizeObserver(buildGeometry).observe(card);
  buildGeometry();
}

document.querySelectorAll('[data-corner-card]').forEach(setupCard);
