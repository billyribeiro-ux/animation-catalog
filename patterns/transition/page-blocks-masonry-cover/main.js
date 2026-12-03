/**
 * Masonry blocks cover transition.
 * Irregular-height rectangular blocks in 5 columns stack in bottom-up masonry order from above
 * to build a wall over the outgoing page, swap views at full cover, then unstack top-down.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLUMN_HEIGHTS = [
  [36, 28, 36], // column 1 (bottom-to-top percentages)
  [24, 38, 38], // column 2
  [42, 26, 32], // column 3
  [28, 36, 36], // column 4
  [34, 32, 34], // column 5
];
const STACK_DURATION = 0.52; // seconds one brick takes to drop into its stacked slot
const UNSTACK_DURATION = 0.54; // seconds one brick takes to lift off when unstacking
const COURSE_STAGGER = 0.036; // seconds between bricks in masonry stacking order
const HOLD = 0.03; // seconds the completed masonry wall holds before unstacking
const EASE_STACK = 'power3.out';
const EASE_UNSTACK = 'power2.out';
// ---------------------------------------------------------------------------------------------

const TONES = ['#211c19', '#2b2520', '#1a1715', '#322b25', '#b64b25', '#25201c'];
const views = [...document.querySelectorAll('[data-view]')];
const masonryEl = document.querySelector('[data-masonry]');

// Build columns with flex-direction: column-reverse so index 0 rests at the bottom.
const bricks = [];
COLUMN_HEIGHTS.forEach((heights, colIndex) => {
  const col = document.createElement('div');
  col.className = 'masonry-col';
  let cumulativeBottom = 0;
  heights.forEach((pct, rowIndex) => {
    const brick = document.createElement('div');
    brick.className = 'brick';
    brick.style.height = `${pct}%`;
    const isAccent = (colIndex === 1 && rowIndex === 1) || (colIndex === 3 && rowIndex === 0);
    brick.style.background = isAccent ? '#b64b25' : TONES[(colIndex * 3 + rowIndex) % TONES.length];
    brick.innerHTML = `<span class="brick-code">C${colIndex + 1}·0${rowIndex + 1}</span><span class="brick-dot"></span>`;
    col.appendChild(brick);
    // Masonry stacking rank: lower vertical resting position lands first, gently waved across columns.
    const stackKey = cumulativeBottom + colIndex * 2.2;
    bricks.push({ el: brick, stackKey });
    cumulativeBottom += pct;
  });
  masonryEl.appendChild(col);
});

// Sort ascending by masonry stacking order (bottom courses first, top courses last).
bricks.sort((a, b) => a.stackKey - b.stackKey);
const orderedEls = bricks.map((b) => b.el);

function offscreenY() {
  return -(window.innerHeight + 60);
}

gsap.set(orderedEls, { y: offscreenY() });

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % views.length;
  const outgoing = views[activeIndex];
  const incoming = views[nextIndex];
  const topY = offscreenY();

  gsap.set(orderedEls, { y: topY });

  const stackTotal = STACK_DURATION + (orderedEls.length - 1) * COURSE_STAGGER;
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  // Phase 1: stack bricks from bottom courses up to cover the outgoing page.
  orderedEls.forEach((el, i) => {
    tl.to(
      el,
      { y: 0, duration: STACK_DURATION, ease: EASE_STACK },
      i * COURSE_STAGGER
    );
  });

  // Swap views once the masonry wall covers the stage.
  tl.call(
    () => {
      outgoing.classList.remove('is-active');
      incoming.classList.add('is-active');
      const bg = nextIndex === 0 ? '#f5efe6' : '#141312';
      document.documentElement.style.background = bg;
      document.body.style.background = bg;
      activeIndex = nextIndex;
    },
    null,
    stackTotal
  );

  // Phase 2: unstack in reverse masonry order (top courses lift off first, bottom last).
  const unstackStart = stackTotal + HOLD;
  const reversed = [...orderedEls].reverse();
  reversed.forEach((el, i) => {
    tl.to(
      el,
      { y: topY, duration: UNSTACK_DURATION, ease: EASE_UNSTACK },
      unstackStart + i * COURSE_STAGGER
    );
  });

  const incomingCopy = incoming.querySelector('.body-copy');
  const incomingImg = incoming.querySelector('.media-card img');
  tl.fromTo(
    incomingCopy,
    { y: 24, opacity: 0.35 },
    { y: 0, opacity: 1, duration: 0.72, ease: 'power3.out', immediateRender: false },
    unstackStart + 0.16
  );
  tl.fromTo(
    incomingImg,
    { scale: 1.08 },
    { scale: 1, duration: 0.85, ease: 'power3.out', immediateRender: false },
    unstackStart + 0.1
  );
}

window.addEventListener('resize', () => {
  if (!busy) gsap.set(orderedEls, { y: offscreenY() });
});

document.querySelectorAll('[data-transition]').forEach((btn) => {
  btn.addEventListener('click', runTransition);
});
