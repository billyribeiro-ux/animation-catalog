/**
 * Removable filter chip. Clicking a chip's × first fades its contents, then the chip itself
 * collapses to zero width — width, padding, border and the margins that act as the row's
 * gaps all tween together, so the neighbouring chips glide over as the space closes. A toast
 * with Undo slides up and the result count rolls to the new total.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLLAPSE = 1.6; // seconds for the width to close
const COLLAPSE_EASE = 'power2.inOut'; // in-out keeps the read calm mid-flight
const GAP = 12; // px margin between chips — must match the CSS
const FADE_OUT = 0.3; // seconds for the chip's contents to fade before the squeeze
// ----------------------------------------------------------------------------------------------

const chips = [...document.querySelectorAll('[data-chip]')];
const resultsEl = document.querySelector('[data-results]');
const toast = document.querySelector('[data-toast]');
const toastText = document.querySelector('[data-toast-text]');
const undoBtn = document.querySelector('[data-undo]');
const clearBtn = document.querySelector('[data-clear]');

let results = 183;
const removed = []; // stack of dismissed chips for Undo
let toastOut = null;

gsap.set(toast, { autoAlpha: 0, y: 18 });

const showResults = (to) => {
  gsap.to({ v: results }, {
    v: to,
    duration: 0.7,
    ease: 'power2.out',
    onUpdate() {
      resultsEl.textContent = String(Math.round(this.targets()[0].v));
    },
    onComplete() {
      results = to;
    },
  });
};

const showToast = (label) => {
  toastText.textContent = `Removed “${label}”`;
  if (toastOut) toastOut.kill();
  gsap.to(toast, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power3.out', overwrite: true });
  toastOut = gsap.delayedCall(4, () => gsap.to(toast, { autoAlpha: 0, y: 14, duration: 0.35, ease: 'power2.in' }));
};

const dismiss = (chip) => {
  if (chip.dataset.gone) return;
  chip.dataset.gone = '1';
  const label = chip.querySelector('.chip-label').textContent;
  removed.push(chip);

  // Freeze the auto width, then close every horizontal contribution to zero.
  const w = chip.offsetWidth;
  gsap.set(chip, { width: w });
  gsap.timeline()
    .to(chip.querySelector('.chip-x'), { rotation: 90, scale: 0.5, autoAlpha: 0, duration: FADE_OUT, ease: 'power2.in' }, 0)
    .to([chip.querySelector('.chip-label'), chip.querySelector('.chip-n')], { autoAlpha: 0, duration: FADE_OUT, ease: 'power2.in' }, 0.03)
    .to(
      chip,
      { width: 0, paddingLeft: 0, paddingRight: 0, marginLeft: -GAP, marginRight: 0, borderWidth: 0, duration: COLLAPSE, ease: COLLAPSE_EASE },
      0.12
    )
    .set(chip, { display: 'none' });

  showResults(results - Number(chip.dataset.count));
  showToast(label);
};

const restore = (chip) => {
  if (!chip.dataset.gone) return;
  delete chip.dataset.gone;
  removed.splice(removed.indexOf(chip), 1);
  gsap.set(chip, { display: 'inline-flex' });
  gsap
    .timeline()
    .to(
      chip,
      {
        width: Number(chip.dataset.w),
        paddingLeft: 14,
        paddingRight: 9,
        marginLeft: 0,
        marginRight: GAP,
        borderWidth: 1,
        duration: 0.7,
        ease: 'power3.out',
      },
      0
    )
    .to([chip.querySelector('.chip-label'), chip.querySelector('.chip-n')], { autoAlpha: 1, duration: 0.3 }, 0.12)
    .fromTo(chip.querySelector('.chip-x'), { rotation: -90, scale: 0.5, autoAlpha: 0 }, { rotation: 0, scale: 1, autoAlpha: 1, duration: 0.45, ease: 'back.out(2)' }, 0.18);
  showResults(results + Number(chip.dataset.count));
};

chips.forEach((chip) => {
  chip.dataset.w = String(chip.offsetWidth);
  chip.querySelector('[data-x]').addEventListener('click', () => dismiss(chip));
});

undoBtn.addEventListener('click', () => {
  const chip = removed[removed.length - 1];
  if (chip) restore(chip);
});
clearBtn.addEventListener('click', () => {
  chips.filter((chip) => !chip.dataset.gone).forEach((chip, i) => gsap.delayedCall(i * 0.06, () => dismiss(chip)));
});
