/**
 * A luminous highlight bar glides line by line through a syntax-styled code block, like a
 * debugger stepping through a deploy script. The bar is one absolutely positioned element
 * whose y is tweened on a repeating timeline; the active line brightens while the previous
 * one dims, the gutter number of the active line picks up the accent, and the status bar
 * tracks the step. After a rest on the last line the bar fades, returns to the top and loops.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP = 0.72; // seconds between line changes
const GLIDE = 0.45; // seconds the bar takes to glide one line
const EASE = 'power3.inOut';
const DIM = 0.45; // resting opacity of inactive lines
const HOLD = 1.15; // seconds the bar rests on the last line before the loop restarts
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('.line')];
const hl = document.querySelector('[data-hl]');
const stepReadout = document.querySelector('[data-step]');
const LINE = lines[0].offsetHeight || 27;
const NO_OFF = '#4c5766';
const NO_ON = '#7aa7ff';
const lastNo = lines[lines.length - 1].querySelector('.no');

const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.3 });

lines.forEach((line, i) => {
  const at = i * STEP;
  tl.to(hl, { y: i * LINE, duration: GLIDE, ease: EASE }, at)
    .to(line, { opacity: 1, duration: 0.3, ease: 'none' }, at + 0.08)
    .to(line.querySelector('.no'), { color: NO_ON, duration: 0.3, ease: 'none' }, at + 0.08)
    .call(
      () => {
        stepReadout.textContent = `stepping ${i + 1} / ${lines.length}`;
      },
      null,
      at + GLIDE * 0.6
    );
  if (i > 0) {
    const prev = lines[i - 1];
    tl.to(prev, { opacity: DIM, duration: 0.3, ease: 'none' }, at + GLIDE * 0.55)
      .to(prev.querySelector('.no'), { color: NO_OFF, duration: 0.3, ease: 'none' }, at + GLIDE * 0.55);
  }
});

const tailAt = (lines.length - 1) * STEP + GLIDE + HOLD;
tl.to(hl, { autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, tailAt)
  .to(lines[lines.length - 1], { opacity: DIM, duration: 0.3, ease: 'none' }, tailAt)
  .to(lastNo, { color: NO_OFF, duration: 0.3, ease: 'none' }, tailAt)
  .add(
    () => {
      gsap.set(hl, { y: 0 });
      stepReadout.textContent = `stepping 1 / ${lines.length}`;
    },
    tailAt + 0.32
  )
  .to(hl, { autoAlpha: 1, duration: 0.26, ease: 'power1.out' }, tailAt + 0.34);

gsap.from('.window', { autoAlpha: 0, y: 26, duration: 0.8, ease: 'power3.out', delay: 0.1 });
gsap.from(['.kicker', 'h1', '.lede', '.point'], {
  autoAlpha: 0,
  y: 18,
  duration: 0.7,
  stagger: 0.08,
  ease: 'power2.out',
  delay: 0.2,
});
