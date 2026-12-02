/**
 * Seamless infinite text marquee. Each band is one group of words cloned until the strip is
 * wider than the viewport plus a full group, then translated by a modulo of the group's own
 * width. Because the wrap distance equals exactly one copy of the content, the loop point is
 * invisible and the band can run forever in either direction.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BANDS = [
  { selector: '.band-a', SPEED: 150 }, // px per second; a negative speed runs to the right
  { selector: '.band-b', SPEED: -55 },
];
const MAX_DT = 0.1; // seconds; clamps long frames so the strip never teleports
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

// Rebuild the strip: keep the original group first, then clone it until the band is covered.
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
