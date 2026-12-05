/**
 * News package swish slam.
 *
 * A composed broadcast package as a route change: swish-pan slabs fly across with motion
 * skew, the navy slab slams in and covers, a lower third lands in broadcast position while a
 * ticker strip races the base, and then the whole package locks — the lower third docks into
 * the reserved headline slot of the story page. Ends about 1.18 s after the click.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWISH_AT = 0.05; // red and white slabs swish across
const COVER_AT = 0.26; // the navy slab slams in to cover
const SWAP_T = 0.45; // the story page is swapped in underneath the cover
const LOCK_IN_AT = 0.46; // cover fades, story content arrives
const DOCK_AT = 0.9; // the lower third leaves broadcast position and docks as the headline
const DOCK_DUR = 0.28;
const TICKER_AT = 0.5; // the ticker strip races the base
const TICKER_RACE_MS = 0.3;
const TICKER_BRAKE_AT = 0.85;
// ----------------------------------------------------------------------------------------------

const views = {
  desk: document.querySelector('[data-view="desk"]'),
  story: document.querySelector('[data-view="story"]'),
};
const slabRed = document.querySelector('[data-slab-red]');
const slabWhite = document.querySelector('[data-slab-white]');
const slabNavy = document.querySelector('[data-slab-navy]');
const lower3 = document.querySelector('[data-lower3]');
const toprule = document.querySelector('[data-toprule]');
const ticker = document.querySelector('[data-ticker]');
const tickerInner = document.querySelector('[data-ticker-inner]');
const copyEls = [...document.querySelectorAll('[data-copy]')];

let running = false;
let cur = 'desk';

gsap.set('.slab', { skewX: -18 });
gsap.set(copyEls, { autoAlpha: 0, y: 26 });
gsap.set(tickerInner, { xPercent: 0 });

function dockDelta() {
  // Distance from the broadcast lower-third to the reserved headline slot.
  const rect = lower3.getBoundingClientRect();
  return Math.round(window.innerHeight * 0.15 - rect.top);
}

function run() {
  if (running) return;
  running = true;
  const to = cur === 'desk' ? 'story' : 'desk';
  const from = cur;
  const W = window.innerWidth;
  // Measure the docking distance BEFORE any timeline tween renders a from-state, otherwise
  // the lower-third's y:130 offset leaks into the measurement and the bar docks too high.
  const dockY = to === 'story' ? dockDelta() : 0;

  if (to === 'story') {
    const tl = gsap.timeline({
      onComplete: () => {
        views[from].style.visibility = 'hidden';
        cur = to;
        running = false;
      },
    });
    tl.fromTo(slabRed, { x: 0 }, { x: W * 2.6, duration: 0.25, ease: 'power2.in' }, SWISH_AT);
    tl.fromTo(slabWhite, { x: 0 }, { x: W * 2.9, duration: 0.24, ease: 'power2.in' }, SWISH_AT + 0.1);
    tl.fromTo(slabNavy, { x: 0 }, { x: W * 1.75, duration: 0.18, ease: 'power3.out' }, COVER_AT);
    tl.call(
      () => {
        views.story.style.visibility = 'visible';
        views[from].style.visibility = 'hidden';
      },
      null,
      SWAP_T
    );
    tl.to(slabNavy, { opacity: 0, duration: 0.16, ease: 'power1.out' }, LOCK_IN_AT);
    tl.fromTo(toprule, { scaleX: 0 }, { scaleX: 1, duration: 0.17, ease: 'power3.out' }, SWAP_T);
    tl.to(copyEls, { autoAlpha: 1, y: 0, duration: 0.26, ease: 'power2.out', stagger: 0.045 }, LOCK_IN_AT + 0.04);
    tl.fromTo(
      lower3,
      { y: 130, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.24, ease: 'back.out(1.6)' },
      SWAP_T + 0.01
    );
    tl.to(ticker, { autoAlpha: 1, duration: 0.14, ease: 'power1.out' }, TICKER_AT);
    tl.fromTo(tickerInner, { xPercent: 0 }, { xPercent: -38, duration: TICKER_RACE_MS, ease: 'none' }, TICKER_AT + 0.05);
    tl.to(tickerInner, { xPercent: -52, duration: 0.3, ease: 'power3.out' }, TICKER_BRAKE_AT);
    // The lock: the lower third travels up and becomes the story's headline.
    tl.to(lower3, { y: dockY, duration: DOCK_DUR, ease: 'power3.inOut' }, DOCK_AT);
  } else {
    // Return to the desk: the package sweeps out, the navy slab crosses and reveals the desk.
    const tl = gsap.timeline({
      onComplete: () => {
        views[from].style.visibility = 'hidden';
        gsap.set(lower3, { y: 0, autoAlpha: 0 });
        gsap.set(ticker, { autoAlpha: 0 });
        gsap.set(tickerInner, { xPercent: 0 });
        gsap.set(toprule, { scaleX: 0 });
        gsap.set(copyEls, { autoAlpha: 0, y: 26 });
        gsap.set(slabNavy, { opacity: 1 });
        cur = to;
        running = false;
      },
    });
    tl.to(lower3, { autoAlpha: 0, duration: 0.16, ease: 'power1.in' }, 0);
    tl.to(ticker, { autoAlpha: 0, duration: 0.16, ease: 'power1.in' }, 0);
    tl.fromTo(slabNavy, { x: 0 }, { x: W * 1.75, duration: 0.26, ease: 'power2.in' }, 0.05);
    tl.call(
      () => {
        views.desk.style.visibility = 'visible';
        views[from].style.visibility = 'hidden';
      },
      null,
      0.32
    );
    tl.to(slabNavy, { x: W * 3.4, duration: 0.3, ease: 'power2.out' }, 0.33);
    tl.to(slabRed, { x: 0, duration: 0.01 }, 0);
  }
}

document.querySelector('#roll-btn').addEventListener('click', run);
document.querySelector('#back-btn').addEventListener('click', run);
