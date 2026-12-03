/**
 * Accordion book close open.
 *
 * Splits the viewport along its vertical spine into left and right hinged book pages, folds
 * both halves shut in 3D perspective, swaps the spread cleanly at the crease, and unfolds
 * the incoming spread flat across the viewport.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.25; // total seconds for closing the book, swapping spreads and opening flat
const CLOSE_SHARE = 0.36; // fraction of total duration spent folding the outgoing spread shut
const FOLD_ANGLE = 88; // maximum fold angle in degrees at the vertical centerline spine
const MAX_SHADE = 0.72; // peak crease shadow opacity when the pages close inward
const EASE_CLOSE = 'power2.in';
const EASE_OPEN = 'power2.out';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const bookLayer = document.querySelector('[data-book]');
const leftLeaf = document.querySelector('[data-left]');
const rightLeaf = document.querySelector('[data-right]');
const leftSlot = document.querySelector('[data-left-slot]');
const rightSlot = document.querySelector('[data-right-slot]');
const leftShade = document.querySelector('[data-left-shade]');
const rightShade = document.querySelector('[data-right-shade]');
const spineGlow = document.querySelector('[data-spine]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const LABELS = ['Turn Folio Spread', 'Return to Spread I'];
let activeIndex = 0;
let timeline = null;

function setResting(index) {
  const other = 1 - index;
  gsap.set(views[index], { zIndex: 2, autoAlpha: 1 });
  gsap.set(views[other], { zIndex: 1, autoAlpha: 0 });
  bookLayer.style.visibility = 'hidden';
  leftSlot.innerHTML = '';
  rightSlot.innerHTML = '';
  triggerLabel.textContent = LABELS[index];
  trigger.classList.toggle('is-light', index === 1);
}

function mountSpread(viewEl) {
  const stageW = stage.clientWidth;
  const stageH = stage.clientHeight;
  leftSlot.innerHTML = '';
  rightSlot.innerHTML = '';

  const leftClone = viewEl.cloneNode(true);
  const rightClone = viewEl.cloneNode(true);
  [leftClone, rightClone].forEach((clone) => {
    clone.removeAttribute('data-view');
    clone.style.position = 'absolute';
    clone.style.top = '0px';
    clone.style.width = `${stageW}px`;
    clone.style.height = `${stageH}px`;
    clone.style.opacity = '1';
    clone.style.visibility = 'visible';
  });
  leftClone.style.left = '0px';
  rightClone.style.left = `${-stageW * 0.5}px`;

  leftSlot.appendChild(leftClone);
  rightSlot.appendChild(rightClone);
}

function foldBook() {
  if (timeline && timeline.isActive()) return;

  const outgoing = views[activeIndex];
  const nextIndex = 1 - activeIndex;
  const incoming = views[nextIndex];

  const closeDur = DURATION * CLOSE_SHARE;
  const openDur = DURATION * (1 - CLOSE_SHARE);

  mountSpread(outgoing);
  bookLayer.style.visibility = 'visible';
  gsap.set([outgoing, incoming], { autoAlpha: 0 });
  gsap.set(leftLeaf, { rotationY: 0 });
  gsap.set(rightLeaf, { rotationY: 0 });
  gsap.set([leftShade, rightShade], { opacity: 0 });
  gsap.set(spineGlow, { opacity: 0.7 });

  timeline = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      setResting(activeIndex);
    },
  });

  // 1. Both halves fold inward along the vertical centerline spine like a closing book.
  timeline.to(
    leftLeaf,
    { rotationY: -FOLD_ANGLE, duration: closeDur, ease: EASE_CLOSE },
    0
  );
  timeline.to(
    rightLeaf,
    { rotationY: FOLD_ANGLE, duration: closeDur, ease: EASE_CLOSE },
    0
  );
  timeline.to(
    [leftShade, rightShade],
    { opacity: MAX_SHADE, duration: closeDur, ease: EASE_CLOSE },
    0
  );

  // 2. Swap the spread cleanly while folded shut at the spine.
  timeline.call(
    () => {
      mountSpread(incoming);
    },
    null,
    closeDur
  );

  // 3. Unfold flat from the centerline spine to reveal the incoming spread.
  timeline.to(
    leftLeaf,
    { rotationY: 0, duration: openDur, ease: EASE_OPEN },
    closeDur
  );
  timeline.to(
    rightLeaf,
    { rotationY: 0, duration: openDur, ease: EASE_OPEN },
    closeDur
  );
  timeline.to(
    [leftShade, rightShade],
    { opacity: 0, duration: openDur, ease: EASE_OPEN },
    closeDur
  );
  timeline.to(
    spineGlow,
    { opacity: 0, duration: openDur * 0.4, ease: 'power1.out' },
    closeDur + openDur * 0.6
  );

  triggerLabel.textContent = LABELS[nextIndex];
  trigger.classList.toggle('is-light', nextIndex === 1);
}

setResting(activeIndex);
trigger.addEventListener('click', foldBook);
window.addEventListener('resize', () => {
  if (!timeline || !timeline.isActive()) setResting(activeIndex);
});
