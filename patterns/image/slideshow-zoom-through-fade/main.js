/**
 * Zoom-through fade: on every change the outgoing slide scales up and fades as though the
 * camera pushes straight through it, while the next slide — sitting behind it at a slightly
 * smaller scale — settles forward to take its place, then drifts on a slow Ken Burns hold.
 * Each layer owns two transforms: an outer zoom/fade and an inner drift, so the moves never
 * fight over the same property.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 3.8; // seconds between the starts of successive changes
const FIRST = 1.4; // seconds of hold before the first change
const ZOOM_TO = 1.62; // scale the outgoing slide flies to
const SETTLE_FROM = 0.94; // scale the incoming slide starts from, behind
const SETTLE_TO = 1.02; // scale the incoming slide settles to
const DRIFT_TO = 1.07; // Ken Burns scale reached by the end of a hold
const N = 5;
const MASTER = FIRST + N * PERIOD;
// B = moment change k starts (slide k zooms out, slide k+1 is revealed behind it)
const at = (k) => FIRST + k * PERIOD;
// ---------------------------------------------------------------------------------------------

const layers = [...document.querySelectorAll('[data-layer]')];
const looks = [...document.querySelectorAll('[data-look]')];
const counter = document.querySelector('[data-count]');

const tl = gsap.timeline({ repeat: -1 });

// hidden headline lines live on GSAP's own yPercent channel, never on CSS transforms;
// the first dispatch's lines start in view
gsap.set(document.querySelectorAll('.line-inner'), { yPercent: 118 });
gsap.set(document.querySelectorAll('.look--live .line-inner'), { yPercent: 0 });

for (let k = 0; k < N; k++) {
  const b = at(k);
  const out = layers[k];
  const inc = layers[(k + 1) % N];
  const outZoom = out.querySelector('.zoom');
  const incZoom = inc.querySelector('.zoom');
  const incImg = inc.querySelector('img');
  const prevB = at((k - 1 + N) % N); // when the incoming layer was last revealed

  // incoming slide is uncovered from behind
  tl.set(inc, { autoAlpha: 1, zIndex: 10 }, b);
  tl.set(incZoom, { scale: SETTLE_FROM }, b);
  tl.set(incImg, { scale: 1 }, b);
  tl.fromTo(
    incZoom,
    { scale: SETTLE_FROM },
    { scale: SETTLE_TO, duration: 1.5, ease: 'power3.out', immediateRender: false },
    b
  );
  tl.fromTo(
    incImg,
    { scale: 1 },
    { scale: DRIFT_TO, duration: PERIOD - 1.6, ease: 'none', immediateRender: false },
    prevB + 1.6
  );

  // outgoing slide pushes past the camera and fades
  tl.set(out, { zIndex: 20 }, b);
  tl.to(outZoom, { scale: ZOOM_TO, duration: 1.35, ease: 'power2.in' }, b);
  tl.to(out, { autoAlpha: 0, duration: 1.05, ease: 'power1.in' }, b + 0.12);
  tl.set(outZoom, { scale: SETTLE_FROM, zIndex: 5 }, b + 1.7);

  const lines = looks[k].querySelectorAll('.line-inner');
  const nextLines = looks[(k + 1) % N].querySelectorAll('.line-inner');
  const fades = looks[k].querySelectorAll('[data-fade]');
  const nextFades = looks[(k + 1) % N].querySelectorAll('[data-fade]');
  tl.to(lines, { yPercent: -118, duration: 0.45, ease: 'power2.in', stagger: 0.05 }, b + 0.15);
  tl.to(fades, { autoAlpha: 0, duration: 0.35 }, b + 0.15);
  tl.fromTo(
    nextLines,
    { yPercent: 118 },
    { yPercent: 0, duration: 0.75, ease: 'power4.out', stagger: 0.08, immediateRender: false },
    b + 0.9
  );
  tl.fromTo(
    nextFades,
    { autoAlpha: 0, y: 14 },
    { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: 0.07, immediateRender: false },
    b + 1.05
  );
  tl.call(() => {
    counter.textContent = String(((k + 1) % N) + 1).padStart(2, '0');
  }, undefined, b + 0.9);
}
