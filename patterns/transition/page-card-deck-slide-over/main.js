/**
 * Card deck slide-over. The incoming page rises from the bottom edge as a rounded
 * sheet with a heavy top shadow while the outgoing page steps back: it scales down,
 * sinks slightly and dims, reading as a card being covered on a deck. The sheet's
 * corners square off as it lands, so the final state is a seamless full page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.9; // seconds for the sheet to ride up and cover the deck
const EASE = 'power3.inOut'; // fast rise, soft landing
const OUT_SCALE = 0.94; // how far the covered card steps back
const OUT_SINK = -1.6; // percent of viewport height the covered card sinks
const OUT_DIM = 0.55; // brightness of the covered card at the end
const SHEET_RADIUS = 22; // px on the sheet's top corners while in flight
// ---------------------------------------------------------------------------------------------

const outgoing = document.querySelector('[data-outgoing]');
const incoming = document.querySelector('[data-incoming]');
const count = document.querySelector('[data-count]');

const tl = gsap.timeline({ paused: true });
tl.fromTo(
  incoming,
  { yPercent: 103, borderRadius: `${SHEET_RADIUS}px ${SHEET_RADIUS}px 0 0` },
  {
    yPercent: 0,
    borderRadius: '0px 0px 0px 0px',
    duration: DURATION,
    ease: EASE,
  },
  0
).to(
  outgoing,
  {
    scale: OUT_SCALE,
    yPercent: OUT_SINK,
    filter: `brightness(${OUT_DIM})`,
    transformOrigin: '50% 40%',
    duration: DURATION,
    ease: EASE,
  },
  0
);

tl.eventCallback('onComplete', () => {
  count.textContent = '№12';
});
tl.eventCallback('onReverseComplete', () => {
  count.textContent = 'Q3';
});

const next = document.querySelector('.js-next');
const back = document.querySelector('.js-back');
next.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() < 1) tl.play();
});
back.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() > 0) tl.reverse();
});
