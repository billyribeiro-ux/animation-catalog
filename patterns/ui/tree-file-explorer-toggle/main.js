/**
 * File explorer tree: clicking a folder rotates its caret upright, grows the branch open
 * with an eased height animation, draws the indent guide in and staggers the child rows
 * into place. Collapsing runs the same move, slightly quicker, in reverse order.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.9; // seconds for a branch to grow open
const EASE = 'power2.inOut'; // long in-out curve reads as deliberate
const STAGGER = 0.05; // seconds between child rows arriving
const CARET_DURATION = 0.45; // seconds for the caret to rotate 90 degrees
const COLLAPSE_SHARE = 0.72; // collapse takes this share of the expand duration
// ---------------------------------------------------------------------------------------------

const pairs = [];
document.querySelectorAll('.row[data-folder]').forEach((row) => {
  const branch = row.nextElementSibling;
  if (!branch || !branch.matches('.children')) return;
  pairs.push({
    row,
    branch,
    guide: branch.querySelector(':scope > .guide'),
    items: branch.querySelectorAll(':scope > li'),
  });
});

function setOpen(pair, open) {
  const { row, branch, guide, items } = pair;
  if (row.classList.contains('open') === open) return;
  row.classList.toggle('open', open);
  row.setAttribute('aria-expanded', String(open));
  gsap.to(row.querySelector('.caret'), {
    rotation: open ? 90 : 0,
    duration: CARET_DURATION,
    ease: 'back.out(2)',
  });
  gsap.killTweensOf([branch, guide, items]);
  if (open) {
    gsap.fromTo(
      branch,
      { height: 0 },
      {
        height: branch.scrollHeight,
        duration: DURATION,
        ease: EASE,
        onComplete: () => gsap.set(branch, { height: 'auto' }),
      }
    );
    gsap.fromTo(guide, { scaleY: 0 }, { scaleY: 1, duration: DURATION * 0.72, ease: 'power2.out' });
    gsap.fromTo(
      items,
      { autoAlpha: 0, x: -10 },
      { autoAlpha: 1, x: 0, duration: DURATION * 0.42, ease: 'power2.out', stagger: STAGGER }
    );
  } else {
    gsap.to(branch, { height: 0, duration: DURATION * COLLAPSE_SHARE, ease: EASE });
    gsap.to(guide, { scaleY: 0, duration: 0.28, ease: 'power2.in' });
    gsap.to(items, {
      autoAlpha: 0,
      x: -8,
      duration: 0.22,
      ease: 'power2.in',
      stagger: { each: 0.02, from: 'end' },
    });
  }
}

pairs.forEach((pair) => {
  pair.row.addEventListener('click', () => setOpen(pair, !pair.row.classList.contains('open')));
});

// File rows highlight on click so the tree feels alive for a person browsing it.
document.querySelectorAll('.row[data-file]').forEach((row) => {
  row.addEventListener('click', () => {
    document.querySelectorAll('.row.active').forEach((active) => {
      if (active !== row) active.classList.remove('active');
    });
    row.classList.add('active');
  });
});
