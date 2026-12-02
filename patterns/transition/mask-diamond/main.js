/**
 * Diamond-shaped mask transition.
 *
 * Uses pixel-space L1 vertices centered on the stage so the aperture stays a true 45-degree
 * square diamond at any viewport aspect ratio. A matching double-hairline SVG polygon traces
 * the expanding facet edge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.38; // seconds for the diamond to sweep past the corners
const IN_SCALE = 1.06; // starting scale on the incoming view before settling to 1
const OUT_SCALE = 0.96; // subtle pull-back on the outgoing view
const EASE = 'power3.in';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const svg = document.querySelector('[data-svg]');
const poly = document.querySelector('[data-poly]');
const polyInner = document.querySelector('[data-poly-inner]');

let current = 0;
let busy = false;

function sizeSvg() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
}

function diamondStrings(cx, cy, r) {
  const top = `${cx.toFixed(1)} ${(cy - r).toFixed(1)}`;
  const right = `${(cx + r).toFixed(1)} ${cy.toFixed(1)}`;
  const bottom = `${cx.toFixed(1)} ${(cy + r).toFixed(1)}`;
  const left = `${(cx - r).toFixed(1)} ${cy.toFixed(1)}`;
  return {
    clip: `polygon(${cx.toFixed(1)}px ${(cy - r).toFixed(1)}px, ${(cx + r).toFixed(1)}px ${cy.toFixed(1)}px, ${cx.toFixed(1)}px ${(cy + r).toFixed(1)}px, ${(cx - r).toFixed(1)}px ${cy.toFixed(1)}px)`,
    pts: `${top} ${right} ${bottom} ${left}`,
  };
}

sizeSvg();
window.addEventListener('resize', sizeSvg);

gsap.set(views[0], { zIndex: 2, scale: 1, clipPath: 'none', pointerEvents: 'auto' });
gsap.set(views[1], { zIndex: 1, scale: 1, clipPath: 'none', pointerEvents: 'none' });

function reveal(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const w = stage.clientWidth;
  const h = stage.clientHeight;
  const cx = w / 2;
  const cy = h / 2;
  const maxR = cx + cy + 12; // L1 distance from center to corner guarantees full coverage

  const outgoing = views[current];
  const incoming = views[nextIndex];
  const state = { radius: 0 };

  poly.setAttribute('stroke', nextIndex === 1 ? '#e4b878' : '#9b2c2c');
  poly.setAttribute('opacity', '1');
  polyInner.setAttribute('opacity', '0.8');

  gsap.set(outgoing, { zIndex: 1, scale: 1, clipPath: 'none', pointerEvents: 'none' });
  gsap.set(incoming, { zIndex: 2, scale: IN_SCALE, clipPath: diamondStrings(cx, cy, 0).clip, pointerEvents: 'none' });

  const tl = gsap.timeline({
    onComplete() {
      current = nextIndex;
      gsap.set(incoming, { zIndex: 2, scale: 1, clipPath: 'none', pointerEvents: 'auto' });
      gsap.set(outgoing, { zIndex: 1, scale: 1, clipPath: 'none', pointerEvents: 'none' });
      poly.setAttribute('opacity', '0');
      polyInner.setAttribute('opacity', '0');
      busy = false;
    },
  });

  tl.to(
    state,
    {
      radius: maxR,
      duration: DURATION,
      ease: EASE,
      onUpdate() {
        const r = state.radius;
        const outer = diamondStrings(cx, cy, r);
        const inner = diamondStrings(cx, cy, Math.max(0, r - 18));
        incoming.style.clipPath = outer.clip;
        poly.setAttribute('points', outer.pts);
        polyInner.setAttribute('points', inner.pts);
      },
    },
    0,
  );

  tl.to(incoming, { scale: 1, duration: DURATION, ease: 'power2.out' }, 0);
  tl.to(outgoing, { scale: OUT_SCALE, duration: DURATION, ease: 'power2.inOut' }, 0);
  tl.to([poly, polyInner], { attr: { opacity: 0 }, duration: DURATION * 0.22, ease: 'power1.in' }, DURATION * 0.78);
}

triggers.forEach((button) => {
  button.addEventListener('click', () => reveal(current === 0 ? 1 : 0));
});
