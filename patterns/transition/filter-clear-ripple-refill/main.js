/**
 * Clear-all ripple and refill. Clearing every facet ripples the active chips closed one after
 * another — each pops, then shrinks and folds away width-first — and once the bar is clean the
 * unfiltered catalogue refloods the grid, hidden tiles rising home in a staggered wave while
 * the counter ticks up. Restore puts the facets and the filter back in one move.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CHIP_GAP = 0.16; // seconds between successive chips starting to close
const CHIP_POP = 0.13; // seconds a chip pops up before it folds away
const CHIP_CLOSE = 0.3; // seconds a chip takes to fold away
const REFILL_AT = 0.8; // timeline moment the grid starts refilling
const REFILL_GAP = 0.07; // seconds between hidden tiles in the refill wave
const REFILL_TIME = 0.6; // seconds one tile takes to rise home
// ---------------------------------------------------------------------------------------------

const clearButton = document.querySelector('[data-clear]');
const restoreButton = document.querySelector('[data-restore]');
const chips = gsap.utils.toArray('.chip');
const count = document.querySelector('[data-count]');
const outTiles = gsap.utils.toArray('.tile.out');
let busy = false;

clearButton.addEventListener('click', () => {
  if (busy || chips.every((chip) => chip.style.width === '0px')) return;
  busy = true;

  const tl = gsap.timeline({ onComplete: () => {
    restoreButton.hidden = false;
    gsap.from(restoreButton, { autoAlpha: 0, y: 8, duration: 0.4, ease: 'power2.out' });
    busy = false;
  } });

  // The ripple: each chip pops, then folds shut, a beat after its neighbour.
  chips.forEach((chip, index) => {
    const at = index * CHIP_GAP;
    tl.to(chip, { scale: 1.09, duration: CHIP_POP, ease: 'power1.out' }, at)
      .to(chip, {
        autoAlpha: 0,
        scale: 0.5,
        width: 0,
        padding: 0,
        borderWidth: 0,
        duration: CHIP_CLOSE,
        ease: 'back.in(2)',
      }, at + CHIP_POP);
  });

  // The refill: the unfiltered grid floods back in a staggered wave.
  tl.add(() => {
    count.textContent = '24 of 24 shown';
    gsap.fromTo(count, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' });
  }, REFILL_AT);

  outTiles.forEach((tile, index) => {
    const at = REFILL_AT + index * REFILL_GAP;
    tl.add(() => {
      tile.classList.remove('out');
    }, at);
    tl.fromTo(tile, { autoAlpha: 0, scale: 0.92, y: 16 }, {
      autoAlpha: 1,
      scale: 1,
      y: 0,
      duration: REFILL_TIME,
      ease: 'power2.out',
    }, at);
  });
});

restoreButton.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  restoreButton.hidden = true;

  // Send the extras home first, then bring the facets back with a small cascade.
  gsap.to(outTiles, {
    autoAlpha: 0,
    scale: 0.95,
    duration: 0.25,
    stagger: 0.03,
    ease: 'power2.in',
    onComplete: () => {
      outTiles.forEach((tile) => {
        gsap.set(tile, { clearProps: 'all' });
        tile.classList.add('out');
      });
    },
  });
  chips.forEach((chip) => {
    gsap.set(chip, { clearProps: 'all' });
  });
  gsap.from(chips, { autoAlpha: 0, scale: 0.6, duration: 0.35, stagger: 0.05, ease: 'back.out(1.8)' });
  count.textContent = '18 of 24 shown';
  gsap.fromTo(count, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' });
  gsap.delayedCall(0.9, () => {
    busy = false;
  });
});
