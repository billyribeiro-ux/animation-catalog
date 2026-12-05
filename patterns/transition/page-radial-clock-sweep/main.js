/**
 * Clock sweep page transition. The incoming page is masked by an animated conic gradient
 * that runs one full turn clockwise from twelve, while a brass hand and a minimal
 * twelve-tick dial ride the same angle on top. Reversing unwinds the sweep.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_SECONDS = 1.0; // seconds for one full 360° turn
const EASE = 'power1.inOut'; // near-linear, like a mechanical hand
const TICKS = 12;
const TICK_RADIUS = 96; // px from centre
// ---------------------------------------------------------------------------------------------

const viewB = document.querySelector('[data-view-b]');
const dial = document.querySelector('[data-dial]');
const ticks = document.querySelector('[data-ticks]');
const hand = document.querySelector('[data-hand]');
const label = document.querySelector('[data-label]');
const arrow = document.querySelector('[data-arrow]');
const button = document.querySelector('[data-next]');

let onA = true;
let busy = false;
const sweep = { angle: 0 };

for (let i = 0; i < TICKS; i++) {
  const tick = document.createElement('span');
  tick.className = 'tick';
  tick.style.transform = `rotate(${(i * 360) / TICKS}deg) translateY(-${TICK_RADIUS}px)`;
  ticks.appendChild(tick);
}

function applySweep() {
  const a = sweep.angle;
  const value =
    a >= 359.5
      ? 'none'
      : `conic-gradient(from 0deg at 50% 50%, #000 0deg ${a}deg, rgba(0, 0, 0, 0) ${a}deg 360deg)`;
  viewB.style.setProperty('mask-image', value);
  viewB.style.setProperty('-webkit-mask-image', value);
  hand.style.transform = `rotate(${a - 90}deg)`;
}

function play() {
  if (busy) return;
  busy = true;
  const from = onA ? 0 : 360;
  const to = onA ? 360 : 0;
  sweep.angle = from;
  applySweep();
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
      onA = !onA;
      label.textContent = onA ? 'Open the movement' : 'Back to the journal';
      arrow.textContent = onA ? '→' : '←';
      gsap.set([dial, hand], { autoAlpha: 0 });
    },
  });
  tl.to([dial, hand], { autoAlpha: 1, duration: 0.3, ease: 'power1.out' }, 0.05)
    .to(sweep, { angle: to, duration: SWEEP_SECONDS, ease: EASE, onUpdate: applySweep }, 0.1)
    .to([dial, hand], { autoAlpha: 0, duration: 0.35, ease: 'power1.in' }, SWEEP_SECONDS - 0.15);
}

button.addEventListener('click', play);
