/**
 * Checkbox check: clicking an option floods its box with colour while the corners morph from a
 * rounded square into a circle, the box squashes and springs back, and the tick draws itself.
 * Unchecking reverses everything.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const FILL_TIME = 0.22; // seconds for the fill, the corners and the row highlight to arrive
const RADIUS = '13px'; // corner radius the box morphs into when checked (half its width = a circle)
const SQUASH_TIME = 0.1; // seconds the box spends squashing before it springs back
const SQUASH_X = 1.14; // horizontal squash of the box
const SQUASH_Y = 0.86; // vertical squash of the box
const SETTLE = 0.7; // seconds the box takes to spring back to its size
const SETTLE_EASE = 'elastic.out(1, 0.4)'; // spring curve of the settle
const DRAW_START = 0.1; // seconds before the tick begins to draw
const DRAW_TIME = 0.3; // seconds for the tick to draw
const DRAW_EASE = 'power2.out'; // curve of the draw
const UNDRAW_TIME = 0.2; // seconds for the tick to retract when unchecked
const BOX_OFF = { backgroundColor: '#ffffff', borderColor: '#a9b5ad', borderRadius: '7px' };
const BOX_ON = { backgroundColor: '#127a55', borderColor: '#127a55', borderRadius: RADIUS };
const ROW_OFF = { borderColor: '#d3dbd5', backgroundColor: '#ffffff', boxShadow: '0px 0px 0px 0px rgba(18, 122, 85, 0)' };
const ROW_ON = { borderColor: '#127a55', backgroundColor: '#e1f2e8', boxShadow: '0px 0px 0px 3px rgba(18, 122, 85, 0.12)' };
// ---------------------------------------------------------------------------------------------

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.globalTimeline.timeScale(100);

gsap.utils.toArray('[data-option]').forEach((option) => {
  const box = option.querySelector('[data-box]');
  const tick = option.querySelector('[data-tick]');
  const state = option.querySelector('[data-state]');
  let checked = option.getAttribute('aria-checked') === 'true';

  function sync() {
    option.setAttribute('aria-checked', String(checked));
    option.classList.toggle('is-checked', checked);
    state.textContent = checked ? 'Added' : 'Optional';
  }

  // Paint the starting state without motion.
  sync();
  gsap.set(box, checked ? BOX_ON : BOX_OFF);
  gsap.set(option, checked ? ROW_ON : ROW_OFF);
  gsap.set(tick, { drawSVG: checked ? '0% 100%' : '0% 0%' });

  option.addEventListener('click', () => {
    checked = !checked;
    sync();
    gsap.killTweensOf([box, tick, option]);

    const timeline = gsap
      .timeline()
      .to(box, { ...(checked ? BOX_ON : BOX_OFF), duration: FILL_TIME, ease: 'power2.out' }, 0)
      .to(option, { ...(checked ? ROW_ON : ROW_OFF), duration: FILL_TIME, ease: 'power2.out' }, 0);

    if (checked) {
      timeline
        .to(box, { scaleX: SQUASH_X, scaleY: SQUASH_Y, duration: SQUASH_TIME, ease: 'power2.in' }, 0)
        .to(box, { scaleX: 1, scaleY: 1, duration: SETTLE, ease: SETTLE_EASE }, SQUASH_TIME)
        .to(tick, { drawSVG: '0% 100%', duration: DRAW_TIME, ease: DRAW_EASE }, DRAW_START);
    } else {
      timeline
        .to(box, { scaleX: 1, scaleY: 1, duration: UNDRAW_TIME, ease: 'power2.out' }, 0)
        .to(tick, { drawSVG: '100% 100%', duration: UNDRAW_TIME, ease: 'power2.in' }, 0);
    }
  });
});
