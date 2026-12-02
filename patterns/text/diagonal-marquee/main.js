/**
 * Diagonal marquees. Three bands are rotated to shallow angles and stacked across the hero,
 * each running its own seamless marquee at its own speed and direction, so the diagonals
 * slide over one another. Each band is one group of words cloned until it covers the
 * viewport plus a copy, then translated by a modulo of the group's own width.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BANDS = [
  { selector: '.solid', SPEED: 140 }, // px per second; a negative speed runs to the right
  { selector: '.line', SPEED: -95 },
  { selector: '.note', SPEED: 220 },
];
const MAX_DT = 0.1; // seconds; clamps long frames so a band never teleports
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const strips = BANDS.map(({ selector, SPEED }) => {
  const el = document.querySelector(selector);
  return {
    el,
    inner: el.querySelector('[data-inner]'),
    group: el.querySelector('[data-group]'),
    SPEED,
    offset: 0,
    w: 0,
  };
});

function build(strip) {
  strip.inner.replaceChildren(strip.group);
  strip.w = strip.group.getBoundingClientRect().width;
  if (strip.w < 1) return;
  const copies = Math.ceil((strip.el.clientWidth + strip.w) / strip.w);
  for (let index = 0; index < copies; index++) {
    strip.inner.appendChild(strip.group.cloneNode(true));
  }
}

function layout() {
  strips.forEach(build);
}

layout();
document.fonts.ready.then(layout);
window.addEventListener('resize', layout);

if (!reduced) {
  gsap.ticker.add((time, deltaMs) => {
    const dt = Math.min(deltaMs, MAX_DT * 1000) / 1000;
    for (const strip of strips) {
      if (strip.w < 1) continue;
      strip.offset = (((strip.offset + strip.SPEED * dt) % strip.w) + strip.w) % strip.w;
      strip.inner.style.transform = `translate3d(${-strip.offset}px, 0, 0)`;
    }
  });
}
