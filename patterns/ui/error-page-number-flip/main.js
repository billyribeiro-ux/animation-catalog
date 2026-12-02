/**
 * Error page number flip: a mechanical 3D split-flap board cascades each digit of 404 through
 * upper and lower hinged leaves with dynamic shading, settles cleanly on 404, and cycles.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLAP_DURATION = 0.68; // seconds for one complete top-and-bottom leaf flip
const COLUMN_STAGGER = 0.28; // seconds between starting successive digit columns
const HOLD_DURATION = 1.6; // seconds the settled 404 holds before flipping again
const SHADE_PEAK = 0.56; // maximum shadow opacity cast across a folding leaf
// ---------------------------------------------------------------------------------------------

const units = [...document.querySelectorAll('[data-digit]')].map((el) => ({
  el,
  seq: el.dataset.seq.split(','),
  staticTop: el.querySelector('[data-static-top]'),
  staticBottom: el.querySelector('[data-static-bottom]'),
  leafTopCard: el.querySelector('[data-leaf-top-card]'),
  leafBottomCard: el.querySelector('[data-leaf-bottom-card]'),
  leafTop: el.querySelector('[data-leaf-top]'),
  leafBottom: el.querySelector('[data-leaf-bottom]'),
  shadeTop: el.querySelector('[data-shade-top]'),
  shadeBottom: el.querySelector('[data-shade-bottom]'),
}));

const replayButtons = document.querySelectorAll('[data-replay]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function setStaticDigit(unit, value) {
  unit.staticTop.textContent = value;
  unit.staticBottom.textContent = value;
  unit.leafTop.textContent = value;
  unit.leafBottom.textContent = value;
  gsap.set(unit.leafTopCard, { rotateX: 0, autoAlpha: 1 });
  gsap.set(unit.leafBottomCard, { rotateX: 90, autoAlpha: 0 });
  gsap.set([unit.shadeTop, unit.shadeBottom], { opacity: 0 });
}

function buildFlipStep(unit, fromVal, toVal) {
  const half = FLAP_DURATION * 0.5;
  const step = gsap.timeline();

  step.call(() => {
    unit.staticTop.textContent = toVal;
    unit.staticBottom.textContent = fromVal;
    unit.leafTop.textContent = fromVal;
    unit.leafBottom.textContent = toVal;
  }, null, 0);

  step.set(unit.leafTopCard, { rotateX: 0, autoAlpha: 1 }, 0);
  step.set(unit.leafBottomCard, { rotateX: 90, autoAlpha: 0 }, 0);
  step.set(unit.shadeTop, { opacity: 0 }, 0);
  step.set(unit.shadeBottom, { opacity: SHADE_PEAK }, 0);

  step.to(unit.leafTopCard, { rotateX: -90, duration: half, ease: 'power2.in' }, 0);
  step.to(unit.shadeTop, { opacity: SHADE_PEAK, duration: half, ease: 'power2.in' }, 0);
  step.set(unit.leafTopCard, { autoAlpha: 0 }, half);

  step.set(unit.leafBottomCard, { autoAlpha: 1 }, half);
  step.to(unit.leafBottomCard, { rotateX: 0, duration: half, ease: 'bounce.out' }, half);
  step.to(unit.shadeBottom, { opacity: 0, duration: half * 0.85, ease: 'power2.out' }, half);

  step.call(() => {
    unit.staticBottom.textContent = toVal;
    unit.leafTop.textContent = toVal;
  }, null, FLAP_DURATION);

  return step;
}

if (reduced) {
  units.forEach((unit) => setStaticDigit(unit, unit.seq[unit.seq.length - 1]));
} else {
  const master = gsap.timeline({ repeat: -1, repeatDelay: HOLD_DURATION });

  units.forEach((unit, colIndex) => {
    const startVal = unit.seq[0];
    setStaticDigit(unit, startVal);

    const colTimeline = gsap.timeline();
    for (let i = 0; i < unit.seq.length - 1; i++) {
      colTimeline.add(buildFlipStep(unit, unit.seq[i], unit.seq[i + 1]));
    }
    master.add(colTimeline, colIndex * COLUMN_STAGGER);
  });

  // Start slightly into the first flip so even an immediate capture shows 3D motion.
  master.time(0.28);

  replayButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      master.restart();
    });
  });
}
