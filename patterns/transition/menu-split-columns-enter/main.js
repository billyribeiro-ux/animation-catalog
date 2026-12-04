/**
 * Split-columns menu entrance.
 *
 * The menu overlay is two full-height columns with transparent space between them while
 * closed. On open, the navigation column drops in from the top while the contact column rises
 * from the bottom — opposite directions on the same strong in-out curve, the right one a beat
 * behind. The index links rise out of their own masks as the left column lands, and the right
 * column's blocks fade up last. One paused timeline plays forward and reverses, sped up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLUMN_DURATION = 1.25; // seconds a column takes to travel in
const COLUMN_EASE = 'power4.inOut';
const RIGHT_OFFSET = 0.12; // seconds the rising column lags the dropping one
const LINK_START = 0.68; // when the first link starts rising
const LINK_DURATION = 0.8;
const LINK_STAGGER = 0.09;
const RIGHT_START = 1.0; // when the right column's blocks fade up
const REVERSE_SPEED = 1.4; // how much faster the close plays
// ---------------------------------------------------------------------------------------------

const split = document.querySelector('[data-split]');
const left = document.querySelector('[data-split-left]');
const right = document.querySelector('[data-split-right]');
const links = gsap.utils.toArray('.big-link');
const rightItems = gsap.utils.toArray('[data-right-item]');
const toggle = document.querySelector('[data-split-toggle]');

gsap.set(left, { yPercent: -100 });
gsap.set(right, { yPercent: 100 });
gsap.set(links, { yPercent: 112 });
gsap.set(rightItems, { autoAlpha: 0, y: 26 });

const tl = gsap.timeline({
  paused: true,
  onStart() {
    split.classList.add('is-open');
  },
  onReverseComplete() {
    split.classList.remove('is-open');
  },
});
tl.to(left, { yPercent: 0, duration: COLUMN_DURATION, ease: COLUMN_EASE }, 0)
  .to(right, { yPercent: 0, duration: COLUMN_DURATION, ease: COLUMN_EASE }, RIGHT_OFFSET)
  .to(links, { yPercent: 0, duration: LINK_DURATION, ease: 'power4.out', stagger: LINK_STAGGER }, LINK_START)
  .to(rightItems, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power2.out', stagger: 0.09 }, RIGHT_START);

let open = false;
toggle.addEventListener('click', () => {
  open = !open;
  toggle.textContent = open ? 'Close' : 'Menu';
  toggle.setAttribute('aria-expanded', String(open));
  if (open) tl.timeScale(1).play();
  else tl.timeScale(REVERSE_SPEED).reverse();
});
