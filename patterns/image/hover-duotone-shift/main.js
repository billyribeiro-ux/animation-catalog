/**
 * Hover duotone shift: animates the RGB table stops of an SVG feComponentTransfer filter
 * so each photograph smoothly re-maps its shadows, midtones and highlights on hover.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.25; // seconds for the tonal ramp to shift
const EASE = 'power2.inOut';
const HOVER_SCALE = 1.055; // gentle scale inside the clipped frame
const PALETTES = [
  {
    rest: [[15, 28, 72], [62, 108, 189], [230, 242, 255]],
    hover: [[54, 10, 18], [228, 62, 34], [255, 232, 142]],
    restName: 'COBALT / ICE',
    midName: 'VIOLET / CORAL',
    hoverName: 'VERMILION / GOLD',
  },
  {
    rest: [[18, 48, 41], [46, 122, 102], [220, 240, 214]],
    hover: [[58, 14, 34], [198, 54, 98], [255, 216, 206]],
    restName: 'PINE / MINT',
    midName: 'SLATE / ROSE',
    hoverName: 'CRIMSON / BLUSH',
  },
  {
    rest: [[44, 22, 54], [142, 62, 118], [244, 220, 240]],
    hover: [[10, 38, 68], [34, 152, 204], [246, 244, 162]],
    restName: 'PLUM / LILAC',
    midName: 'INDIGO / TEAL',
    hoverName: 'CERULEAN / CITRON',
  },
];
// ---------------------------------------------------------------------------------------------

const lerp = (a, b, t) => a + (b - a) * t;
const toRgb = (c) => `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`;

document.querySelectorAll('[data-card]').forEach((card, index) => {
  const palette = PALETTES[index];
  const img = card.querySelector('img');
  const label = card.querySelector('[data-label]');
  const dot0 = card.querySelector('[data-dot="0"]');
  const dot1 = card.querySelector('[data-dot="1"]');
  const filter = document.querySelector(`#duo-${index}`);
  const funcR = filter.querySelector('feFuncR');
  const funcG = filter.querySelector('feFuncG');
  const funcB = filter.querySelector('feFuncB');

  const state = { t: 0 };

  function apply() {
    const t = state.t;
    const stops = [0, 1, 2].map((s) => [
      lerp(palette.rest[s][0], palette.hover[s][0], t),
      lerp(palette.rest[s][1], palette.hover[s][1], t),
      lerp(palette.rest[s][2], palette.hover[s][2], t),
    ]);
    funcR.setAttribute('tableValues', stops.map((c) => (c[0] / 255).toFixed(4)).join(' '));
    funcG.setAttribute('tableValues', stops.map((c) => (c[1] / 255).toFixed(4)).join(' '));
    funcB.setAttribute('tableValues', stops.map((c) => (c[2] / 255).toFixed(4)).join(' '));

    dot0.style.background = toRgb(stops[1]);
    dot1.style.background = toRgb(stops[2]);
    label.textContent = t < 0.28 ? palette.restName : t < 0.72 ? palette.midName : palette.hoverName;
  }

  apply();

  card.addEventListener('pointerenter', () => {
    gsap.to(state, { t: 1, duration: DURATION, ease: EASE, overwrite: true, onUpdate: apply });
    gsap.to(img, { scale: HOVER_SCALE, duration: DURATION, ease: EASE, overwrite: true });
  });

  card.addEventListener('pointerleave', () => {
    gsap.to(state, { t: 0, duration: DURATION * 0.75, ease: 'power3.out', overwrite: true, onUpdate: apply });
    gsap.to(img, { scale: 1, duration: DURATION * 0.75, ease: 'power3.out', overwrite: true });
  });
});
