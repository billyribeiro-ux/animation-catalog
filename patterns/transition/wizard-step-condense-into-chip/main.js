/**
 * Wizard step condense. Pressing Continue folds the finished step's panel into its numbered
 * chip: the panel collapses in height while its content shrinks toward the chip's position,
 * the chip fills and swaps its number for a check, and the summary line it condensed into
 * fades in beside the chip. The next step's panel expands beneath its own chip in the same
 * breath, so the rail reads as one continuous motion.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLD = 1.1; // seconds the finished panel takes to fold into its chip
const OPEN = 1.35; // seconds the next panel takes to expand
const OVERLAP = 0.7; // timeline moment the next panel starts opening
const CHIP_POP = 0.45; // seconds the chip takes to turn into its done state
const ACCENT = '#b8451a'; // the done state's chip colour
// ---------------------------------------------------------------------------------------------

const steps = gsap.utils.toArray('.step');
const continueButtons = gsap.utils.toArray('.continue');
const publishButton = document.querySelector('.publish');

gsap.utils.toArray('.chip-summary').forEach((summary) => {
  gsap.set(summary, { autoAlpha: 0, x: -10 });
});

function setBusy(busy) {
  continueButtons.forEach((button) => {
    button.style.pointerEvents = busy ? 'none' : 'auto';
  });
  if (publishButton) publishButton.style.pointerEvents = busy ? 'none' : 'auto';
}

function markChipDone(step, summaryText) {
  const chip = step.querySelector('.chip');
  const num = step.querySelector('.chip-num');
  const check = step.querySelector('.chip-check');
  const summary = step.querySelector('.chip-summary');
  const tl = gsap.timeline();
  tl.to(num, { autoAlpha: 0, scale: 0.4, duration: CHIP_POP * 0.5, ease: 'power2.in' }, 0)
    .set(num, { display: 'none' })
    .to(check, { autoAlpha: 1, scale: 1, duration: CHIP_POP * 0.5, ease: 'back.out(2.4)' })
    .to(chip, { backgroundColor: ACCENT, borderColor: ACCENT, duration: CHIP_POP, ease: 'power2.inOut' }, 0)
    .to(summary, { autoAlpha: 1, x: 0, duration: 0.5, ease: 'power2.out' }, CHIP_POP * 0.6);
  return tl;
}

function advance(index) {
  const step = steps[index];
  const next = steps[index + 1];
  const panel = step.querySelector('.panel');
  const inner = panel.querySelector('.panel-inner');
  setBusy(true);

  const tl = gsap.timeline({ onComplete: () => setBusy(false) });

  // Fold the finished panel into its chip.
  tl.to(panel, { height: 0, duration: FOLD, ease: 'power3.inOut' }, 0)
    .to(inner, {
      autoAlpha: 0,
      scale: 0.035,
      y: -8,
      transformOrigin: '18px -30px', // the chip's position relative to the panel
      duration: FOLD * 0.62,
      ease: 'power3.in',
    }, 0)
    .to(step.querySelector('.chip'), { backgroundColor: ACCENT, borderColor: ACCENT, duration: CHIP_POP, ease: 'power2.inOut' }, FOLD * 0.18)
    .to(step.querySelector('.chip-num'), { autoAlpha: 0, scale: 0.4, duration: CHIP_POP * 0.5, ease: 'power2.in' }, FOLD * 0.22)
    .set(step.querySelector('.chip-num'), { display: 'none' })
    .to(step.querySelector('.chip-check'), { autoAlpha: 1, scale: 1, duration: CHIP_POP * 0.5, ease: 'back.out(2.4)' }, FOLD * 0.22 + CHIP_POP * 0.5)
    .to(step.querySelector('.chip-summary'), { autoAlpha: 1, x: 0, duration: 0.5, ease: 'power2.out' }, FOLD * 0.6);

  // Expand the next panel beneath its own chip in the same breath.
  if (next) {
    const nextPanel = next.querySelector('.panel');
    const nextInner = nextPanel.querySelector('.panel-inner');
    const target = nextInner.offsetHeight;
    tl.fromTo(nextPanel, { height: 0 }, {
      height: target,
      duration: OPEN,
      ease: 'power3.inOut',
      onComplete: () => gsap.set(nextPanel, { height: 'auto' }),
    }, OVERLAP)
      .fromTo(nextInner, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: OPEN * 0.6, ease: 'power2.out' }, OVERLAP + OPEN * 0.25);
  }
}

continueButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const stepEl = button.closest('.step');
    const index = steps.indexOf(stepEl);
    if (index >= 0) advance(index);
  });
});

publishButton.addEventListener('click', () => {
  const stepEl = publishButton.closest('.step');
  setBusy(true);
  markChipDone(stepEl, 'Published · ateliernord.no is live');
  publishButton.textContent = 'Published';
  gsap.fromTo(publishButton, { backgroundColor: '#2e7d4f' }, { backgroundColor: '#2e7d4f', duration: 0.4 });
  gsap.delayedCall(0.8, () => setBusy(false));
});
