/**
 * Corner peel. The cover is a sheet clipped to one side of a 45° fold line; the flap is the
 * uncovered region reflected across that line, shaded like the back of a sheet of paper and
 * casting a shadow on the cover. Everything is drawn from one number: how far the corner has
 * travelled along the top and right edges.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the fold lags behind the scroll
const START = 40; // px already peeled at the top of the page, so the corner reads as liftable
const HOLD = 0.96; // scroll progress at which the photo is fully uncovered (the rest holds)
const FLAP = { crease: '#a9895f', edge: '#f3e6cc', face: '#cdb089', free: '#dcc6a0' }; // back of the sheet
const CAST = { color: '30, 18, 6', alpha: 0.42, width: 64 }; // shadow the flap throws on the photo
// ---------------------------------------------------------------------------------------------

const peel = document.querySelector('[data-peel]');
const cover = document.querySelector('[data-cover]');
const cast = document.querySelector('[data-cast]');
const flap = document.querySelector('[data-flap]');
const flapShadow = flap.parentElement;
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

let width = 1;
let height = 1;
const measure = () => {
  width = peel.clientWidth || 1;
  height = peel.clientHeight || 1;
};

// Sutherland–Hodgman clip of a convex polygon against the half-plane sign · (x − y − c) ≤ 0.
const clip = (polygon, c, sign) => {
  const out = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const da = sign * (a[0] - a[1] - c);
    const db = sign * (b[0] - b[1] - c);
    if (da <= 0) out.push(a);
    if (da < 0 !== db < 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
};
const css = (polygon) => `polygon(${polygon.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;
const show = (element, polygon) => {
  const visible = polygon.length > 2;
  element.style.visibility = visible ? 'visible' : 'hidden';
  if (visible) element.style.clipPath = css(polygon);
};

const state = { p: 0 };

function render() {
  const q = Math.min(1, state.p / HOLD);
  // The fold has to travel width + height along the top and right edges to clear the far corner.
  const d = START + (width + height - START) * q;
  const c = width - d; // the fold line is x − y = c
  const rect = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ];
  const keep = clip(rect, c, 1); // cover still glued down
  const gone = clip(rect, c, -1); // photo uncovered
  const folded = gone.map(([x, y]) => [y + c, x - c]); // reflected across the fold

  show(cover, keep);
  show(flap, folded);
  show(flapShadow, folded);
  show(cast, gone);

  // Light on the back of the sheet: a bright edge at the crease, falling off toward the free
  // corner. A 225° gradient starts at the top-right corner, where the peel began.
  const crease = d / Math.SQRT2;
  const near = Math.max(0, crease - 7);
  flap.style.background = `linear-gradient(225deg, ${FLAP.crease} 0px, ${FLAP.crease} ${near}px, ${FLAP.edge} ${near + 2}px, ${FLAP.edge} ${Math.max(0, crease - 1)}px, ${FLAP.face} ${crease + 8}px, ${FLAP.free} ${crease * 2}px)`;

  // Shadow just beyond the fold on the photo. A 45° gradient starts at the bottom-left corner.
  const at = (c + height) / Math.SQRT2;
  cast.style.opacity = q > 0.9 ? Math.max(0, 1 - (q - 0.9) / 0.1) : 1;
  cast.style.background = `linear-gradient(45deg, rgba(${CAST.color}, 0) ${Math.max(0, at - 1)}px, rgba(${CAST.color}, ${CAST.alpha}) ${at}px, rgba(${CAST.color}, 0) ${at + CAST.width}px)`;

  fill.style.transform = `scaleX(${q})`;
  readout.textContent = String(Math.round(q * 100)).padStart(3, '0');
}

const refresh = () => {
  measure();
  render();
};
refresh();

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  state.p = HOLD;
  render();
} else {
  gsap
    .timeline({
      defaults: { duration: 1, ease: 'none' },
      scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
    })
    .to(state, { p: 1, onUpdate: render }, 0);
}

ScrollTrigger.addEventListener('refresh', refresh);
window.addEventListener('resize', refresh);
