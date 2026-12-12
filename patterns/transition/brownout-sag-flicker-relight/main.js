/**
 * Brown-out relight. On the click, the feeder voltage sags: the incandescent lamp glow
 * deepens red and dims, a brown veil falls over the page, and both gutter with stuttering
 * flickers and drop-outs while the meter falls. At the deepest dip the views swap, the
 * veil snaps clear, a filament surge flashes, and the new page stands in full brightness.
 * A back button pulls the feeder again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SAG_TO = 184; // volts at the bottom of the sag
const SAG_TIME = 0.8; // seconds for the initial fall
const FLICKER_AT = 0.92; // timeline position where the stuttering starts
const RELIGHT_AT = 1.77; // timeline position where the supply recovers
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const veil = document.querySelector('[data-veil]');
const surge = document.querySelector('[data-surge]');
const glowWarm = document.querySelector('[data-glow-warm]');
const glowRed = document.querySelector('[data-glow-red]');
const core = document.querySelector('[data-core]');
const volts = document.querySelector('[data-volts]');
const bar = document.querySelector('[data-bar]');
const goBtn = document.querySelector('.go-btn');
const backBtn = document.querySelector('.back-btn');
const bEls = viewB.querySelectorAll(':scope > *');

const vState = { v: 230 };

function drawMeters() {
  const v = vState.v;
  volts.textContent = v.toFixed(1);
  gsap.set(bar, { scaleX: Math.max(0.08, Math.min(1, (v - 150) / 90)) });
  bar.style.background = v < 196 ? '#c8502e' : '#e8a35c';
}

let tl = null;
let busy = false;

function openPass() {
  if (busy) return;
  busy = true;

  vState.v = 230;
  drawMeters();
  gsap.set(veil, { opacity: 0 });
  gsap.set(surge, { opacity: 0 });
  gsap.set(glowWarm, { opacity: 1 });
  gsap.set(glowRed, { opacity: 0 });
  gsap.set(core, { backgroundColor: 'rgba(255, 243, 214, 0)' });
  gsap.set(bEls, { autoAlpha: 0, y: 26 });

  tl = gsap.timeline();
  tl.eventCallback('onReverseComplete', () => {
    busy = false;
    tl = null;
  });
  tl.to(vState, { v: SAG_TO, duration: SAG_TIME, ease: 'power2.in', onUpdate: drawMeters }, 0.1)
    .to(veil, { opacity: 0.62, duration: SAG_TIME, ease: 'power2.in' }, 0.1)
    .to(glowWarm, { opacity: 0.36, duration: SAG_TIME, ease: 'power2.in' }, 0.1)
    .to(glowRed, { opacity: 0.85, duration: SAG_TIME, ease: 'power2.in' }, 0.1)
    .to(core, { backgroundColor: 'rgba(200, 80, 46, 0.85)', duration: 0.6, ease: 'power2.in' }, 0.16)
    .to(veil, {
      keyframes: [
        { opacity: 0.72, duration: 0.14 },
        { opacity: 0.55, duration: 0.12 },
        { opacity: 0.78, duration: 0.14 },
        { opacity: 0.6, duration: 0.12 },
        { opacity: 0.82, duration: 0.16 },
        { opacity: 0.68, duration: 0.15 },
      ],
      ease: 'power1.inOut',
    }, FLICKER_AT)
    .to(glowRed, {
      keyframes: [
        { opacity: 0.6, duration: 0.14 },
        { opacity: 0.92, duration: 0.12 },
        { opacity: 0.55, duration: 0.14 },
        { opacity: 0.9, duration: 0.12 },
        { opacity: 0.5, duration: 0.16 },
        { opacity: 0.86, duration: 0.15 },
      ],
      ease: 'power1.inOut',
    }, FLICKER_AT)
    .to(vState, {
      keyframes: [
        { v: 191, duration: 0.15 },
        { v: 182, duration: 0.14 },
        { v: 187, duration: 0.15 },
        { v: 179, duration: 0.14 },
        { v: 184, duration: 0.14 },
      ],
      ease: 'power1.inOut',
      onUpdate: drawMeters,
    }, FLICKER_AT + 0.05)
    .set(viewA, { autoAlpha: 0 }, 1.75)
    .set(viewB, { autoAlpha: 1 }, 1.75)
    .to(veil, { opacity: 0, duration: 0.12, ease: 'power3.out' }, RELIGHT_AT)
    .fromTo(surge, { opacity: 0.55 }, { opacity: 0, duration: 0.23, ease: 'power2.out' }, RELIGHT_AT)
    .to(bEls, { autoAlpha: 1, y: 0, duration: 0.24, stagger: 0.06, ease: 'power2.out' }, 1.78)
    .to(glowRed, { opacity: 0, duration: 0.25 }, RELIGHT_AT)
    .to(glowWarm, { opacity: 1, duration: 0.25 }, RELIGHT_AT);
}

goBtn.addEventListener('click', openPass);
backBtn.addEventListener('click', () => {
  if (tl && !tl.isActive()) tl.reverse();
});
