/**
 * Search-to-close icon morph: clicking unwinds the circular lens ring into the handle vertex
 * via DrawSVG, extends the handle into the first diagonal stroke via MorphSVG, and sweeps the
 * crossing arm outward from the center to form a crisp close mark.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin, MorphSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const UNWIND_DURATION = 0.85; // seconds for the circular lens to unwind into the handle
const CROSS_DURATION = 0.78; // seconds for the second close stroke to draw from center
const ICON_SPIN = 90; // degrees the icon group rotates while morphing
// ---------------------------------------------------------------------------------------------

const PATHS = {
  handle: 'M 58 58 L 76 76',
  armFull: 'M 24 24 L 72 72',
};

const btn = document.querySelector('[data-search-toggle]');
const group = document.querySelector('[data-icon-group]');
const lens = document.querySelector('[data-lens]');
const armA = document.querySelector('[data-arm-a]');
const armB = document.querySelector('[data-arm-b]');
const heading = document.querySelector('[data-heading]');
const sub = document.querySelector('[data-sub]');
const chip = document.querySelector('[data-chip]');
const results = [...document.querySelectorAll('[data-result]')];

gsap.set(group, { svgOrigin: '48 48' });
gsap.set(lens, { drawSVG: '0% 100%' });
gsap.set(armB, { drawSVG: '50% 50%', opacity: 0 });

let open = false;
let activeTl = null;

function setOpen(toOpen) {
  if (activeTl) activeTl.kill();
  const tl = gsap.timeline();
  activeTl = tl;

  if (toOpen) {
    // Phase 1: lens unwinds toward the handle junction while handle extends across the center.
    tl.to(lens, { drawSVG: '100% 100%', duration: UNWIND_DURATION, ease: 'power2.inOut' }, 0)
      .to(group, { rotation: ICON_SPIN, duration: UNWIND_DURATION + CROSS_DURATION * 0.65, ease: 'power2.inOut' }, 0)
      .to(armA, { morphSVG: PATHS.armFull, duration: UNWIND_DURATION + 0.25, ease: 'power2.inOut' }, 0.15)
      .call(
        () => {
          btn.classList.add('is-open');
          chip.classList.add('is-open');
          chip.textContent = 'Close · Esc';
          heading.textContent = 'Quick results ready';
          sub.textContent = 'Click the close mark to collapse the panel and rewind the lens.';
        },
        null,
        0.55
      )
      // Phase 2: crossing stroke draws out symmetrically from the center and results illuminate.
      .to(armB, { opacity: 1, duration: 0.08 }, UNWIND_DURATION * 0.85)
      .to(armB, { drawSVG: '0% 100%', duration: CROSS_DURATION, ease: 'back.out(1.2)' }, UNWIND_DURATION * 0.85)
      .to(
        results,
        { opacity: 1, y: 0, duration: 0.65, stagger: 0.1, ease: 'power3.out' },
        0.55
      );
  } else {
    tl.to(armB, { drawSVG: '50% 50%', duration: 0.55, ease: 'power2.in' }, 0)
      .to(armB, { opacity: 0, duration: 0.1 }, 0.5)
      .to(group, { rotation: 0, duration: 1.1, ease: 'power2.inOut' }, 0.1)
      .to(armA, { morphSVG: PATHS.handle, duration: 0.75, ease: 'power2.inOut' }, 0.25)
      .to(lens, { drawSVG: '0% 100%', duration: 0.8, ease: 'power2.out' }, 0.45)
      .to(results, { opacity: 0.35, y: 10, duration: 0.45, stagger: 0.05 }, 0.15)
      .call(
        () => {
          btn.classList.remove('is-open');
          chip.classList.remove('is-open');
          chip.textContent = 'Search';
          heading.textContent = 'Search the reference index';
          sub.textContent =
            'Click the icon to unwind the lens ring into the primary diagonal while the crossing stroke sweeps out from the center.';
        },
        null,
        0.55
      );
  }
}

btn.addEventListener('click', () => {
  open = !open;
  setOpen(open);
});
