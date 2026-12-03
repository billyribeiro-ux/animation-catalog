/**
 * Prism refraction bands: scroll drives optical dispersion through a pinned crown-glass prism,
 * fanning one incident white beam into seven distinct spectral bands with wavelength callouts.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds dispersion lags behind scroll
const MAX_SPREAD_DEG = 34; // total angular spread across all seven spectral bands
const MIN_SPREAD_DEG = 1.8; // initial narrow beam spread at scroll 0
const BANDS = [
  { name: 'Red', nm: '700 nm', color: '#ff3b30' },
  { name: 'Orange', nm: '620 nm', color: '#ff8a1f' },
  { name: 'Yellow', nm: '580 nm', color: '#ffd60a' },
  { name: 'Green', nm: '530 nm', color: '#30d158' },
  { name: 'Cyan', nm: '490 nm', color: '#32d4de' },
  { name: 'Blue', nm: '450 nm', color: '#2f7cff' },
  { name: 'Violet', nm: '405 nm', color: '#9d5cff' },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const bandsGroup = document.querySelector('[data-bands]');
const internalPoly = document.querySelector('[data-internal-poly]');
const swatchesEl = document.querySelector('[data-swatches]');
const angleEl = document.querySelector('[data-angle]');
const pctEl = document.querySelector('[data-pct]');

// Entry point on left face and exit face line segment (prism apex 552,188 -> right base 696,488).
const ENTRY = { x: 478, y: 366 };
const RIGHT_TOP = { x: 552, y: 188 };
const RIGHT_BOT = { x: 696, y: 488 };
const pointOnRightFace = (t) => ({
  x: RIGHT_TOP.x + (RIGHT_BOT.x - RIGHT_TOP.x) * t,
  y: RIGHT_TOP.y + (RIGHT_BOT.y - RIGHT_TOP.y) * t,
});

const bandNodes = BANDS.map((band) => {
  const glow = document.createElementNS(SVG_NS, 'polygon');
  glow.setAttribute('fill', band.color);
  glow.setAttribute('opacity', '0.26');
  const core = document.createElementNS(SVG_NS, 'polygon');
  core.setAttribute('fill', band.color);
  core.setAttribute('opacity', '0.92');
  bandsGroup.appendChild(glow);
  bandsGroup.appendChild(core);

  const swatch = document.createElement('div');
  swatch.className = 'swatch';
  swatch.style.setProperty('--band-color', band.color);
  swatch.innerHTML = `<b>${band.name}</b>${band.nm}`;
  swatchesEl.appendChild(swatch);

  return { glow, core, swatch };
});

const state = { progress: 0 };

function apply(p) {
  const ease = p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2;
  const spreadDeg = MIN_SPREAD_DEG + (MAX_SPREAD_DEG - MIN_SPREAD_DEG) * ease;
  const reach = 210 + 510 * Math.pow(p, 0.72);
  const centerDeg = 4; // slight downward refractive bend

  // Internal glass dispersion footprint grows along right face as scroll increases.
  const tStart = 0.54 - 0.1 * ease;
  const tEnd = 0.58 + 0.14 * ease;
  const pTop = pointOnRightFace(tStart);
  const pBot = pointOnRightFace(tEnd);
  internalPoly.setAttribute(
    'points',
    `${ENTRY.x},${ENTRY.y - 3} ${pTop.x.toFixed(1)},${pTop.y.toFixed(1)} ${pBot.x.toFixed(1)},${pBot.y.toFixed(1)} ${ENTRY.x},${ENTRY.y + 3}`,
  );

  const count = BANDS.length;
  bandNodes.forEach((node, i) => {
    const f0 = i / count;
    const f1 = (i + 1) / count;
    const fm = (f0 + f1) / 2;

    const s0 = pointOnRightFace(tStart + (tEnd - tStart) * f0);
    const s1 = pointOnRightFace(tStart + (tEnd - tStart) * f1);

    const a0 = (centerDeg - spreadDeg * 0.5 + spreadDeg * f0) * (Math.PI / 180);
    const a1 = (centerDeg - spreadDeg * 0.5 + spreadDeg * f1) * (Math.PI / 180);
    const am = (a0 + a1) * 0.5;

    const e0 = { x: s0.x + Math.cos(a0) * reach, y: s0.y + Math.sin(a0) * reach };
    const e1 = { x: s1.x + Math.cos(a1) * reach, y: s1.y + Math.sin(a1) * reach };

    // Wider soft bloom ribbon behind the crisp spectral core.
    const pad = 5 + 9 * ease;
    const g0y = e0.y - pad;
    const g1y = e1.y + pad;

    node.glow.setAttribute(
      'points',
      `${s0.x.toFixed(1)},${(s0.y - 2).toFixed(1)} ${e0.x.toFixed(1)},${g0y.toFixed(1)} ${e1.x.toFixed(1)},${g1y.toFixed(1)} ${s1.x.toFixed(1)},${(s1.y + 2).toFixed(1)}`,
    );
    node.core.setAttribute(
      'points',
      `${s0.x.toFixed(1)},${s0.y.toFixed(1)} ${e0.x.toFixed(1)},${e0.y.toFixed(1)} ${e1.x.toFixed(1)},${e1.y.toFixed(1)} ${s1.x.toFixed(1)},${s1.y.toFixed(1)}`,
    );

    const swatchAlpha = 0.34 + 0.66 * Math.max(0, Math.min(1, p * 1.4 - fm * 0.35));
    node.swatch.style.opacity = swatchAlpha.toFixed(2);
  });

  angleEl.textContent = `${spreadDeg.toFixed(1).padStart(4, '0')}°`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
}

apply(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => apply(state.progress),
});
