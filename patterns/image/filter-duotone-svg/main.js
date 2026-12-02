/**
 * Duotone through an SVG filter.
 * Scrubs the feComponentTransfer tableValues of an inline SVG <filter> to interpolate
 * shadow and highlight ink pairs across scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the ink transition lags behind the scroll
const DUOTONES = [
  { name: 'EDITION 01 · INDIGO / PEACH', shadow: [20, 16, 66], highlight: [255, 176, 133] },
  { name: 'EDITION 02 · FOREST / MINT', shadow: [8, 47, 38], highlight: [126, 245, 196] },
  { name: 'EDITION 03 · CRIMSON / CREAM', shadow: [74, 11, 29], highlight: [255, 228, 181] },
];
// ---------------------------------------------------------------------------------------------

const funcR = document.querySelector('[data-r]');
const funcG = document.querySelector('[data-g]');
const funcB = document.querySelector('[data-b]');
const editionEl = document.querySelector('[data-edition]');
const shadowChip = document.querySelector('[data-shadow-chip]');
const highlightChip = document.querySelector('[data-highlight-chip]');
const shadowHex = document.querySelector('[data-shadow-hex]');
const highlightHex = document.querySelector('[data-highlight-hex]');

const lerp = (a, b, t) => a + (b - a) * t;
const toHex = ([r, g, b]) =>
  '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

const state = { progress: 0 };

function applyDuotone(progress) {
  const scaled = progress * (DUOTONES.length - 1);
  const idx = Math.min(DUOTONES.length - 2, Math.floor(scaled));
  const local = scaled - idx;
  const from = DUOTONES[idx];
  const to = DUOTONES[idx + 1];

  const sh = [0, 1, 2].map((c) => lerp(from.shadow[c], to.shadow[c], local));
  const hi = [0, 1, 2].map((c) => lerp(from.highlight[c], to.highlight[c], local));

  funcR.setAttribute('tableValues', `${(sh[0] / 255).toFixed(4)} ${(hi[0] / 255).toFixed(4)}`);
  funcG.setAttribute('tableValues', `${(sh[1] / 255).toFixed(4)} ${(hi[1] / 255).toFixed(4)}`);
  funcB.setAttribute('tableValues', `${(sh[2] / 255).toFixed(4)} ${(hi[2] / 255).toFixed(4)}`);

  const shHex = toHex(sh);
  const hiHex = toHex(hi);
  shadowChip.style.background = shHex;
  highlightChip.style.background = hiHex;
  shadowHex.textContent = shHex;
  highlightHex.textContent = hiHex;
  document.documentElement.style.setProperty('--hi', hiHex);
  editionEl.textContent = local < 0.5 ? from.name : to.name;
}

applyDuotone(0);

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  progress: 1,
  onUpdate: () => applyDuotone(state.progress),
}, 0);
