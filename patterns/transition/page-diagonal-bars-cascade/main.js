/**
 * Diagonal bars cascade. Five skewed colour bars run across the viewport like a passing
 * train: each bar arrives from the left and parks, the fleet holds together long enough to
 * swap the view underneath, then the whole set carries on out to the right.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAR_VW = 30; // bar width, vw
const SLOT_STEP_VW = 20; // spacing between parked bars, vw
const SLOT_LEAD_VW = -8; // where the first bar parks, vw
const SKEW = -12; // degrees of slant
const STAGGER = 0.07; // seconds between bars
const RUN = 0.9; // seconds a bar takes to cross in or out
const HOLD_EXTRA = 0.4; // extra seconds the fleet holds, beyond the stagger tail
const OFFSCREEN_VW = 170; // rest position beyond either edge
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const barsWrap = document.querySelector('[data-bars]');
const bars = [...document.querySelectorAll('.bar')];
const label = document.querySelector('[data-label]');
const arrow = document.querySelector('[data-arrow]');
const button = document.querySelector('[data-next]');

let onA = true;
let busy = false;

const vw = (v) => (v * window.innerWidth) / 100;
const HOLD = (bars.length - 1) * STAGGER + HOLD_EXTRA;
const SWAP_AT = (bars.length - 1) * STAGGER + RUN + HOLD / 2;

gsap.set(bars, { x: vw(-OFFSCREEN_VW), skewX: SKEW });

function swap() {
  onA = !onA;
  viewA.style.visibility = onA ? 'visible' : 'hidden';
  viewB.style.visibility = onA ? 'hidden' : 'visible';
  label.textContent = onA ? 'Departures' : 'Atlas';
  arrow.textContent = onA ? '→' : '←';
}

function play() {
  if (busy) return;
  busy = true;
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
      barsWrap.style.visibility = 'hidden';
    },
  });
  tl.set(barsWrap, { visibility: 'visible' }, 0);
  bars.forEach((bar, i) => {
    tl.set(bar, { x: vw(-OFFSCREEN_VW), skewX: SKEW }, 0)
      .to(bar, { x: vw(i * SLOT_STEP_VW + SLOT_LEAD_VW), duration: RUN, ease: 'power3.in' }, i * STAGGER)
      .to(bar, { x: vw(OFFSCREEN_VW), duration: RUN, ease: 'power3.out' }, i * STAGGER + RUN + HOLD);
  });
  tl.call(swap, null, SWAP_AT);
}

button.addEventListener('click', play);
