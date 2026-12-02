/**
 * Same-document view transition between two layouts and two themes.
 *
 * Pressing the layout switch changes the DOM in one step inside document.startViewTransition.
 * The browser then animates from the old state to the new: the featured picture, its title
 * and the switch's thumb are named elements, so each glides from its old box to its new one,
 * while everything else is uncovered by a circle of the new theme that grows from the button.
 */
// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 800; // milliseconds for the glide and the theme circle
const EASE = 'cubic-bezier(0.65, 0, 0.15, 1)'; // matches --vt-ease in the stylesheet
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const options = [...document.querySelectorAll('[data-layout-opt]')];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The whole state change, done in one synchronous step.
function apply(name) {
  root.dataset.layout = name;
  options.forEach((option) => {
    const on = option.dataset.layoutOpt === name;
    option.classList.toggle('is-on', on);
    option.setAttribute('aria-pressed', String(on));
  });
}

async function setLayout(name, event) {
  if (root.dataset.layout === name) return;

  // Without the API, or with reduced motion, the layout and theme simply change at once.
  if (reduceMotion || !document.startViewTransition) {
    apply(name);
    return;
  }

  // Centre the theme circle on the button that was pressed.
  const box = event.currentTarget.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

  // The attribute lets the stylesheet restyle the transition's pseudo-elements while it runs.
  root.dataset.vt = 'theme';
  const transition = document.startViewTransition(() => apply(name));
  const cleanup = () => {
    delete root.dataset.vt;
  };
  transition.finished.then(cleanup, cleanup);

  try {
    await transition.ready;
  } catch {
    return; // the transition was skipped; the DOM change still happened
  }

  // Replace the default crossfade: the new page grows out of the button as a circle.
  root.animate(
    { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
    { duration: DURATION, easing: EASE, pseudoElement: '::view-transition-new(root)' },
  );
}

options.forEach((option) => {
  option.addEventListener('click', (event) => setLayout(option.dataset.layoutOpt, event));
});
