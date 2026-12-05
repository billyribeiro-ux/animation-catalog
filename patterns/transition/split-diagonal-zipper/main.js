/**
 * Split diagonal zipper transition.
 *
 * Computes N parallel diagonal strip polygons covering the viewport at ANGLE_DEG, clones
 * the incoming editorial spread into each clipped strip, and slides alternating strips from
 * opposite corners along the strip tangent axis until they interleave seamlessly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRIP_COUNT = 8; // number of alternating diagonal strips
const ANGLE_DEG = -32; // diagonal orientation in degrees (bottom-left to top-right)
const DURATION = 0.66; // seconds for each strip to slide from offscreen corner into place
const STAGGER = 0.055; // seconds between successive diagonal strips
const OVERLAP_PX = 2; // small normal bleed to eliminate hairline gaps once interleaved
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const spreads = [...document.querySelectorAll('[data-spread]')];
const diagStage = document.querySelector('[data-diag-stage]');
const trigger = document.querySelector('[data-transition-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');
const spreadLabel = document.querySelector('[data-spread-label]');

const TITLES = ['Essay 01 — Oblique Print', 'Essay 02 — Velvet Stripe'];
let activeIndex = 0;
let animating = false;

function buildDiagonalStrips(nextIndex) {
  diagStage.innerHTML = '';
  const w = window.innerWidth;
  const h = window.innerHeight;
  const rad = (ANGLE_DEG * Math.PI) / 180;
  const tx = Math.cos(rad);
  const ty = Math.sin(rad); // negative for -32 deg (points toward top-right)
  const nx = -ty; // positive (points toward bottom-right)
  const ny = tx; // positive

  // Viewport projections along normal (n) and tangent (t).
  const nMax = w * nx + h * ny;
  const tMin = h * ty;
  const tMax = w * tx;
  const tSpan = tMax - tMin;
  const band = nMax / STRIP_COUNT;
  const travel = tSpan + 80;
  const source = spreads[nextIndex];
  const strips = [];

  for (let i = 0; i < STRIP_COUNT; i++) {
    const n0 = i * band - OVERLAP_PX;
    const n1 = (i + 1) * band + OVERLAP_PX;
    const ta = tMin - 12;
    const tb = tMax + 12;

    const pt = (n, t) => `${(n * nx + t * tx).toFixed(1)}px ${(n * ny + t * ty).toFixed(1)}px`;
    const poly = `polygon(${pt(n0, ta)}, ${pt(n0, tb)}, ${pt(n1, tb)}, ${pt(n1, ta)})`;

    const strip = document.createElement('div');
    strip.className = 'diag-strip';
    strip.style.clipPath = poly;

    const clone = source.cloneNode(true);
    clone.classList.add('is-active');
    strip.appendChild(clone);
    diagStage.appendChild(strip);

    const dir = i % 2 === 0 ? -1 : 1;
    gsap.set(strip, { x: dir * travel * tx, y: dir * travel * ty });
    strips.push(strip);
  }
  return strips;
}

function runDiagonalZipper() {
  if (animating) return;
  animating = true;

  const nextIndex = (activeIndex + 1) % spreads.length;
  const strips = buildDiagonalStrips(nextIndex);

  spreadLabel.textContent = TITLES[nextIndex];
  btnLabel.textContent = nextIndex === 0 ? 'Interleave Essay 02 ↗' : 'Interleave Essay 01 ↗';
  trigger.classList.toggle('is-plum', nextIndex === 1);

  gsap.to(strips, {
    x: 0,
    y: 0,
    duration: DURATION,
    stagger: STAGGER,
    ease: EASE,
    onComplete() {
      spreads[activeIndex].classList.remove('is-active');
      spreads[nextIndex].classList.add('is-active');
      activeIndex = nextIndex;
      diagStage.innerHTML = '';
      animating = false;
    },
  });
}

trigger.addEventListener('click', runDiagonalZipper);
