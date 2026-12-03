/**
 * Origami corner peel left: peels the bottom-right corner of the outgoing editorial spread
 * diagonally upward and off-screen using exact half-plane polygon clipping and reflection across
 * the moving 45-degree crease line.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.95; // seconds for the corner peel to fold diagonally off-screen
const EASE = 'sine.inOut'; // smooth corner lift and sweep across the spread
const OVERSHOOT = 0.08; // fraction past zero so the fold clears the top-left corner cleanly
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const spreads = [...document.querySelectorAll('[data-spread]')];
const shadow = document.querySelector('[data-shadow]');
const flap = document.querySelector('[data-flap]');
const crease = document.querySelector('[data-crease]');
const trigger = document.querySelector('[data-trigger]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let currentIndex = 0;
let busy = false;

function clipHalfPlane(poly, evalFn) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = evalFn(a[0], a[1]);
    const db = evalFn(b[0], b[1]);
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function toPolygonCss(points) {
  if (points.length < 3) return 'polygon(0px 0px, 0px 0px, 0px 0px)';
  return `polygon(${points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;
}

function updatePeel(outgoing, progress) {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const rect = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ];

  // Crease line x + y = k travels from bottom-right (width + height) to past top-left (< 0).
  const k = (width + height) * (1 - progress * (1 + OVERSHOOT));

  const unpeeled = clipHalfPlane(rect, (x, y) => k - (x + y));
  const peeled = clipHalfPlane(rect, (x, y) => x + y - k);

  outgoing.style.clipPath = toPolygonCss(unpeeled);

  // Reflect every peeled vertex across the 45-degree crease x + y = k: (x, y) -> (k - y, k - x).
  const reflected = peeled.map(([x, y]) => [k - y, k - x]);
  flap.style.clipPath = toPolygonCss(reflected);

  // Anchor the diagonal crease shadow & fold highlight along x + y = k.
  const cx = k * 0.5;
  const cy = k * 0.5;
  const edgeFade = Math.sin(Math.min(1, Math.max(0, progress)) * Math.PI);
  shadow.style.left = `${cx.toFixed(1)}px`;
  shadow.style.top = `${cy.toFixed(1)}px`;
  shadow.style.transform = 'translate(-50%, 0) rotate(-45deg)';
  shadow.style.opacity = Math.min(1, edgeFade * 1.4).toFixed(3);

  crease.style.left = `${cx.toFixed(1)}px`;
  crease.style.top = `${cy.toFixed(1)}px`;
  crease.style.transform = 'translate(-50%, -100%) rotate(-45deg)';
  crease.style.opacity = Math.min(1, edgeFade * 1.4).toFixed(3);
}

function swap() {
  if (busy) return;
  const nextIndex = (currentIndex + 1) % spreads.length;
  const outgoing = spreads[currentIndex];
  const incoming = spreads[nextIndex];

  if (reduced) {
    outgoing.classList.remove('is-top');
    outgoing.setAttribute('aria-hidden', 'true');
    incoming.classList.add('is-top');
    incoming.setAttribute('aria-hidden', 'false');
    currentIndex = nextIndex;
    return;
  }

  busy = true;
  incoming.classList.add('is-under');
  incoming.setAttribute('aria-hidden', 'false');
  flap.classList.toggle('is-dark-back', currentIndex === 1);

  [shadow, flap, crease].forEach((el) => {
    el.style.visibility = 'visible';
  });

  const state = { progress: 0 };
  updatePeel(outgoing, 0);

  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      updatePeel(outgoing, state.progress);
    },
    onComplete() {
      outgoing.classList.remove('is-top');
      outgoing.setAttribute('aria-hidden', 'true');
      outgoing.style.clipPath = '';
      incoming.classList.remove('is-under');
      incoming.classList.add('is-top');
      [shadow, flap, crease].forEach((el) => {
        el.style.visibility = 'hidden';
      });
      flap.style.clipPath = '';
      currentIndex = nextIndex;
      busy = false;
    },
  });
}

trigger.addEventListener('click', swap);
