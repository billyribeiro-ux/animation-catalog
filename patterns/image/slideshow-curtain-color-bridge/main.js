/**
 * Curtain colour bridge: a solid brand-colour panel sweeps across the page, covers the
 * slide swap, and leaves again, so each change reads as one decisive brush of colour.
 * Typography re-enters line by line from clipped masks once the curtain has cleared, and
 * the whole deck runs on one repeating master timeline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 4.0; // seconds one slide owns the page
const SWEEP_IN = 0.85; // seconds the curtain takes to cover
const SWEEP_OUT = 0.95; // seconds the curtain takes to leave
const FIRST = 0.95; // seconds before the first swap, so slide one is read first
const LINE_IN = 0.75; // seconds a headline line takes to rise
const LINE_STAGGER = 0.09; // seconds between headline lines
const KB_FROM = 1.02; // Ken Burns scale when a plate is uncovered
const KB_TO = 1.09; // Ken Burns scale at the end of its hold
// ---------------------------------------------------------------------------------------------

const curtain = document.querySelector('[data-curtain]');
const curtainLabel = document.querySelector('[data-curtain-label]');
const plates = [...document.querySelectorAll('[data-plate]')];
const looks = [...document.querySelectorAll('[data-look]')];
const N = plates.length;
const MASTER = FIRST + N * PERIOD; // one loop of the whole deck
// base = moment the curtain leaves plate i and its hold begins
const baseOf = (i) => FIRST + ((i - 1 + N) % N) * PERIOD;

const tl = gsap.timeline({ repeat: -1 });

// hidden headline lines: set on GSAP's own yPercent channel, never via CSS transforms
gsap.set(document.querySelectorAll('.line-inner'), { yPercent: 118 });

plates.forEach((plate, i) => {
  if (i > 0) gsap.set(plate, { autoAlpha: 0 });
  gsap.set(plate.querySelector('img'), { scale: KB_FROM });
  const base = baseOf(i);
  const prev = plates[(i - 1 + N) % N];
  // the swap happens while the curtain covers the page
  tl.set(plate.querySelector('img'), { scale: KB_FROM }, base - 0.1);
  tl.set(plate, { autoAlpha: 1 }, base - 0.1);
  tl.set(prev, { autoAlpha: 0 }, base - 0.1);
  tl.call(() => {
    curtainLabel.textContent = looks[i].querySelector('.kicker').textContent;
  }, undefined, base - 0.1);
  // slow drift while the plate holds
  tl.fromTo(
    plate.querySelector('img'),
    { scale: KB_FROM },
    { scale: KB_TO, duration: PERIOD - 1.0, ease: 'none', immediateRender: false },
    base - 0.1
  );
});

looks.forEach((look, i) => {
  const base = baseOf(i);
  const lines = look.querySelectorAll('.line-inner');
  const fades = look.querySelectorAll('[data-fade]');
  tl.fromTo(
    lines,
    { yPercent: 118 },
    { yPercent: 0, duration: LINE_IN, ease: 'power4.out', stagger: LINE_STAGGER, immediateRender: false },
    base + 0.3
  );
  tl.fromTo(
    fades,
    { autoAlpha: 0, y: 16 },
    { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power2.out', stagger: 0.08, immediateRender: false },
    base + 0.5
  );
  tl.to(lines, { yPercent: -118, duration: 0.5, ease: 'power2.in', stagger: 0.05 }, base + 2.5);
  tl.to(fades, { autoAlpha: 0, y: -12, duration: 0.4, ease: 'power2.in' }, base + 2.45);
});

for (let i = 0; i < N; i++) {
  const base = baseOf(i);
  tl.fromTo(
    curtain,
    { xPercent: 100 },
    { xPercent: 0, duration: SWEEP_IN, ease: 'power3.in', immediateRender: false },
    base - SWEEP_IN - 0.1
  );
  tl.fromTo(
    curtain,
    { xPercent: 0 },
    { xPercent: -100, duration: SWEEP_OUT, ease: 'power3.out', immediateRender: false },
    base
  );
  tl.set(curtain, { xPercent: 100 }, base + SWEEP_OUT + 0.15);
}

// hold the loop exactly on the master grid (a real tween, not a spacer)
tl.to(curtain, { xPercent: 100, duration: 0.2 }, MASTER - 0.2);
