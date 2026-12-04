/**
 * Split-open card. The card's face is an image cut across its horizontal midline into two
 * lids; clicking the card parts them vertically like elevator doors, revealing a control
 * panel that lives between them. The panel's pieces cascade in as the gap opens and the
 * slider fills travel to their target values. Clicking again closes the lids.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPLIT_DURATION = 1.5; // seconds for the lids to travel apart
const SPLIT_EASE = 'power4.inOut';
const PIECES_DELAY = 0.5; // seconds before the control pieces cascade in
const PIECES_STAGGER = 0.06; // seconds between control pieces
const FILL_DELAY = 0.4; // seconds before the slider fills travel
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const lids = card.querySelectorAll('.lid');
const pieces = card.querySelectorAll('[data-piece]');
const fills = card.querySelectorAll('[data-fill]');

gsap.set(pieces, { autoAlpha: 0, y: 16 });

let open = false;

card.addEventListener('click', () => {
  open = !open;
  gsap.to(lids[0], { yPercent: open ? -101 : 0, duration: SPLIT_DURATION, ease: SPLIT_EASE, overwrite: true });
  gsap.to(lids[1], { yPercent: open ? 101 : 0, duration: SPLIT_DURATION, ease: SPLIT_EASE, overwrite: true });
  gsap.to(pieces, {
    autoAlpha: open ? 1 : 0,
    y: open ? 0 : 16,
    duration: 0.55,
    stagger: PIECES_STAGGER,
    delay: open ? PIECES_DELAY : 0,
    ease: 'power2.out',
    overwrite: true,
  });
  fills.forEach((fill) => {
    gsap.to(fill, {
      width: open ? fill.dataset.w : '6%',
      duration: 1.2,
      delay: open ? FILL_DELAY : 0,
      ease: 'power2.inOut',
      overwrite: true,
    });
  });
});
