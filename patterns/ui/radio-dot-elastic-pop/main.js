/**
 * Elastic radio dot. The native input keeps the semantics but stays invisible; the visible
 * dot is popped in with an elastic overshoot, one ripple ring marks the change, and the
 * summary line below the group reads the new choice back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POP_DURATION = 1.6; // seconds of elastic dot pop
const POP_EASE = 'elastic.out(1, 0.45)'; // overshoot curve; smaller second arg swings harder
const RIPPLE_DURATION = 1.0; // seconds for the ripple ring to expand and fade
const SHRINK_DURATION = 0.3; // seconds for the previously selected dot to disappear
const DIM = 0.62; // opacity of the options that are not selected
// ---------------------------------------------------------------------------------------------

const group = document.querySelector('[data-cadence-group]');
const options = [...group.querySelectorAll('.option')];
const readout = document.querySelector('[data-readout]');

const setChecked = (option) => {
  options.forEach((row) => row.classList.toggle('checked', row === option));
};

const writeReadout = (input) => {
  readout.innerHTML = `${input.dataset.label} · <b>${input.dataset.detail}</b>`;
};

// Initial state: the marked option shows its dot, the rest sit dimmed with empty rings.
const initial = group.querySelector('.option.checked') || options[0];
setChecked(initial);
options.forEach((row) => {
  gsap.set(row.querySelector('.dot'), { scale: row === initial ? 1 : 0, transformOrigin: '50% 50%' });
  gsap.set(row, { opacity: row === initial ? 1 : DIM });
});

group.addEventListener('change', (event) => {
  const option = event.target.closest('.option');
  if (!option) return;
  setChecked(option);
  writeReadout(event.target);

  options.forEach((row) => {
    if (row !== option) {
      gsap.to(row.querySelector('.dot'), { scale: 0, duration: SHRINK_DURATION, ease: 'power3.in', overwrite: 'auto' });
    }
  });
  gsap.to(options, { opacity: (index, el) => (el === option ? 1 : DIM), duration: 0.5, ease: 'power2.out' });

  // The pop: dot springs past 1 and settles, a single ripple ring expands once, and the
  // readout line nudges up as its text changes.
  gsap.fromTo(option.querySelector('.dot'), { scale: 0 }, { scale: 1, duration: POP_DURATION, ease: POP_EASE, overwrite: 'auto' });
  gsap.fromTo(
    option.querySelector('.ripple'),
    { scale: 0.55, opacity: 0.7 },
    { scale: 2.6, opacity: 0, duration: RIPPLE_DURATION, ease: 'power2.out', overwrite: 'auto' }
  );
  gsap.fromTo(readout, { y: 5, opacity: 0.35 }, { y: 0, opacity: 1, duration: 0.55, ease: 'power3.out', overwrite: 'auto' });
});
