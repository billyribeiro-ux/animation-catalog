/**
 * Text link roll: on hover (and on keyboard focus) a link's label rolls up out of its clip
 * while a second copy of it rolls in from below. The copy may be styled differently; here it
 * switches to an italic serif in the accent colour. The original nodes move into the clip, so
 * the accessible name and the box of the link never change.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL = { duration: 0.5, ease: 'power3.out' }; // one roll of the label
const TRAVEL = 115; // percent of a line the label travels; just over 100 leaves no sliver behind
// ---------------------------------------------------------------------------------------------

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-roll]').forEach((roll) => {
  // Wrap the label's own nodes in a line, then stack an inert copy on top of it in one cell.
  const line = document.createElement('span');
  line.className = 'roll__line';
  line.append(...roll.childNodes);
  const copy = line.cloneNode(true);
  copy.className = 'roll__copy';
  copy.setAttribute('aria-hidden', 'true');
  copy.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
  roll.append(line, copy);
  gsap.set(copy, { yPercent: TRAVEL });

  const control = roll.closest('a, button') ?? roll;
  let hovered = false;
  let focused = false;
  const rollTo = (hot) => {
    const vars = { ...ROLL, duration: reducedMotion ? 0 : ROLL.duration, overwrite: 'auto' };
    gsap.to(line, { yPercent: hot ? -TRAVEL : 0, ...vars });
    gsap.to(copy, { yPercent: hot ? 0 : TRAVEL, ...vars });
  };
  const update = () => rollTo(hovered || focused);

  control.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovered = true;
    update();
  });
  control.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovered = false;
    update();
  });
  control.addEventListener('focusin', (event) => {
    focused = event.target.matches(':focus-visible');
    update();
  });
  control.addEventListener('focusout', () => {
    focused = false;
    update();
  });
});
