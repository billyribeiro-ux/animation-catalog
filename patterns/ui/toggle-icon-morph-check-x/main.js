/**
 * Toggle knob with an animated SVG icon morph. Clicking the knob fills it with colour while
 * the cross strokes retract, a checkmark draws itself in their place, a strikethrough rules
 * through the label and the knob pops on an elastic settle. Each row owns one paused timeline:
 * play to complete the task, reverse to reopen it.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const GREEN = '#1e8a5b';
const DIM = '#9a9482';
const FILL_TIME = 0.4; // seconds for the knob to fill with colour
const CROSS_OUT = 0.3; // seconds for each cross stroke to retract
const CROSS_STAGGER = 0.09; // seconds between the two cross strokes
const TICK_AT = 0.55; // when the checkmark starts drawing
const TICK_TIME = 0.55; // seconds for the checkmark to draw
const STRIKE_AT = 0.6; // when the strikethrough starts
const STRIKE_TIME = 0.55; // seconds for the strikethrough to rule across
const POP_AT = 0.85; // when the knob pops
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('.task')];
const counter = document.querySelector('[data-count]');

const counterText = () => `${rows.filter((row) => row.dataset.done === 'true').length} of ${rows.length} complete`;
counter.textContent = counterText();

const refreshCounter = () => {
  const text = counterText();
  if (refreshCounter._call) refreshCounter._call.kill();
  refreshCounter._call = gsap.delayedCall(0.95, () => {
    gsap
      .timeline()
      .to(counter, {
        opacity: 0,
        y: -6,
        duration: 0.2,
        ease: 'power2.in',
        overwrite: 'auto',
        onComplete: () => {
          counter.textContent = text;
        },
      })
      .fromTo(counter, { y: 6 }, { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out', immediateRender: false });
  });
};

rows.forEach((row) => {
  const knob = row.querySelector('.knob');
  const crosses = row.querySelectorAll('.ix');
  const tick = row.querySelector('.itick');
  const strike = row.querySelector('.strike');
  const label = row.querySelector('.task-label');
  const isDone = row.dataset.done === 'true';

  gsap.set(crosses, { drawSVG: isDone ? '0%' : '100%' });
  gsap.set(tick, { drawSVG: isDone ? '100%' : '0%' });
  if (isDone) {
    gsap.set(knob, { backgroundColor: GREEN, borderColor: GREEN });
    gsap.set(strike, { scaleX: 1 });
    gsap.set(label, { color: DIM });
  }

  const tl = gsap
    .timeline({ paused: true })
    .to(knob, { backgroundColor: GREEN, borderColor: GREEN, duration: FILL_TIME, ease: 'power1.inOut' }, 0)
    .to(crosses, { drawSVG: '0%', duration: CROSS_OUT, stagger: CROSS_STAGGER, ease: 'power2.in' }, 0.1)
    .fromTo(tick, { drawSVG: '0%' }, { drawSVG: '100%', duration: TICK_TIME, ease: 'power2.out', immediateRender: false }, TICK_AT)
    .to(label, { color: DIM, duration: 0.5 }, 0.5)
    .fromTo(strike, { scaleX: 0 }, { scaleX: 1, duration: STRIKE_TIME, ease: 'power2.inOut', immediateRender: false }, STRIKE_AT)
    .to(knob, { scale: 1.14, duration: 0.16, ease: 'power2.out' }, POP_AT)
    .to(knob, { scale: 1, duration: 0.75, ease: 'elastic.out(1.2, 0.45)' }, POP_AT + 0.16);
  row._tl = tl;

  knob.addEventListener('click', () => {
    const done = row.dataset.done !== 'true';
    row.dataset.done = String(done);
    knob.setAttribute('aria-pressed', String(done));
    if (done) tl.play();
    else tl.reverse();
    refreshCounter();
  });
});
