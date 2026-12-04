/**
 * Vertical split swap: the stage is two half-width windows. For every change, the left
 * half of the next photograph slides up while its right half slides down, covering the
 * outgoing photo in one crisp expo move; the assembled photo then drifts on a slow Ken
 * Burns zoom whose origin sits on the seam, so the two columns stay perfectly registered.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 3.4; // seconds each assembled photo holds the stage
const SWAP = 1.15; // seconds the column swap takes
const FIRST = 1.6; // seconds of quiet before the first swap
const DRIFT_TO = 1.06; // Ken Burns scale the assembled photo drifts to
const N = 5;
const MASTER = FIRST + N * PERIOD;
// base = moment slide i's columns start moving in
const baseOf = (i) => FIRST + ((i - 1 + N) % N) * PERIOD;
// ---------------------------------------------------------------------------------------------

const halfL = [...document.querySelectorAll('[data-half="l"]')];
const halfR = [...document.querySelectorAll('[data-half="r"]')];
const imgL = halfL.map((half) => half.querySelector('img'));
const imgR = halfR.map((half) => half.querySelector('img'));
const looks = [...document.querySelectorAll('[data-look]')];
const counter = document.querySelector('[data-count]');

// slides other than the first wait offstage: left columns below, right columns above
halfL.forEach((half, i) => {
  if (i > 0) gsap.set(half, { yPercent: 100 });
});
halfR.forEach((half, i) => {
  if (i > 0) gsap.set(half, { yPercent: -100 });
});

// hidden headline lines live on GSAP's own yPercent channel, never on CSS transforms;
// the first project's lines start in view
gsap.set(document.querySelectorAll('.line-inner'), { yPercent: 118 });
gsap.set(document.querySelectorAll('.look--live .line-inner'), { yPercent: 0 });

const tl = gsap.timeline({ repeat: -1 });

for (let i = 0; i < N; i++) {
  const b = baseOf(i);
  const prev = (i - 1 + N) % N;
  const inEls = [halfL[i], halfR[i]];
  const outEls = [halfL[prev], halfR[prev]];

  tl.set(inEls, { zIndex: 30 }, b);
  tl.set(outEls, { zIndex: 20 }, b);
  tl.set(outEls, { zIndex: 10 }, b + SWAP);

  tl.fromTo(halfL[i], { yPercent: 100 }, { yPercent: 0, duration: SWAP, ease: 'expo.inOut', immediateRender: false }, b);
  tl.fromTo(halfR[i], { yPercent: -100 }, { yPercent: 0, duration: SWAP, ease: 'expo.inOut', immediateRender: false }, b);
  tl.to(halfL[prev], { yPercent: -100, duration: SWAP, ease: 'expo.inOut' }, b);
  tl.to(halfR[prev], { yPercent: 100, duration: SWAP, ease: 'expo.inOut' }, b);

  // Ken Burns on both halves at once; shared origin keeps the seam registered
  tl.fromTo(
    [imgL[i], imgR[i]],
    { scale: 1 },
    { scale: DRIFT_TO, duration: PERIOD - 0.4, ease: 'none', immediateRender: false },
    b
  );

  const lines = looks[i].querySelectorAll('.line-inner');
  const prevLines = looks[prev].querySelectorAll('.line-inner');
  const fades = looks[i].querySelectorAll('[data-fade]');
  const prevFades = looks[prev].querySelectorAll('[data-fade]');

  tl.to(prevLines, { yPercent: -118, duration: 0.4, ease: 'power2.in', stagger: 0.05 }, b);
  tl.to(prevFades, { autoAlpha: 0, duration: 0.3 }, b);
  tl.fromTo(
    lines,
    { yPercent: 118 },
    { yPercent: 0, duration: 0.8, ease: 'power4.out', stagger: 0.08, immediateRender: false },
    b + 0.7
  );
  tl.fromTo(
    fades,
    { autoAlpha: 0, y: 14 },
    { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: 0.07, immediateRender: false },
    b + 0.85
  );
  tl.call(() => {
    counter.textContent = String(i + 1).padStart(2, '0');
  }, undefined, b + 0.4);
}

// hold the loop exactly on the master grid (a real tween, not a spacer)
tl.to(counter, { opacity: 1, duration: 0.15 }, MASTER - 0.15);
