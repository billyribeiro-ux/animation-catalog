/**
 * Mesostic spine columns. The spine word (CHANCE) stands up the centre first; then each
 * branch line snaps in from left and right until its capital lands exactly on the spine
 * column. A margin readout counts the branches that have locked, taken from the drawing
 * itself. The whole assembly is one repeating timeline, so the loop restarts clean.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BRANCH_START = 1.3; // s before the first branch line snaps in
const BRANCH_STEP = 0.56; // s between successive branch rows
const SNAP = 0.4; // s one branch takes to snap into place
const HOLD = 2.4; // s the locked mesostic holds before it fades
const FADE = 0.45; // s the fade out takes
// ---------------------------------------------------------------------------------------------

const rows = gsap.utils.toArray('[data-row]');
const count = document.querySelector('[data-count]');
const score = document.querySelector('[data-score]');
const LOOP = BRANCH_START + (rows.length - 1) * BRANCH_STEP + SNAP + HOLD + FADE;

document.fonts.ready.then(() => {
  const setCount = (locked) => {
    count.textContent =
      locked >= rows.length ? 'branches 6 / 6 · locked' : `branches ${locked} / 6`;
  };

  const tl = gsap.timeline({ repeat: -1 });

  tl.set(score, { autoAlpha: 1 }, 0);
  tl.call(() => setCount(0), null, 0);
  tl.from('[data-axis]', { scaleY: 0, transformOrigin: '50% 0%', duration: 0.6, ease: 'power2.out' }, 0.05);
  tl.from('.cap-in', { yPercent: 135, duration: 0.55, ease: 'power3.out', stagger: 0.07 }, 0.1);

  rows.forEach((row, i) => {
    const at = BRANCH_START + i * BRANCH_STEP;
    const pre = row.querySelector('.pre');
    const post = row.querySelector('.post');
    const cap = row.querySelector('.cap-in');
    if (pre.textContent.trim()) {
      tl.from(pre, { x: -56, autoAlpha: 0, duration: SNAP, ease: 'power3.out' }, at);
    }
    tl.from(post, { x: 56, autoAlpha: 0, duration: SNAP, ease: 'power3.out' }, at);
    tl.to(cap, { scale: 1.16, duration: 0.13, ease: 'power2.out' }, at + SNAP * 0.5);
    tl.to(cap, { scale: 1, duration: 0.22, ease: 'power1.inOut' }, at + SNAP * 0.5 + 0.13);
    tl.call(() => setCount(i + 1), null, at + 0.1);
  });

  tl.to(score, { autoAlpha: 0, duration: FADE, ease: 'power1.in' }, LOOP - FADE);
});
