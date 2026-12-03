/**
 * Curtain shutter horizontal: six horizontal matte architectural shutter bands sweep smoothly
 * from top and bottom edges to close at the horizontal midline, swap scenes, and open wide.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAND_COUNT = 6; // total horizontal bands (split evenly between top and bottom halves)
const CLOSE_DURATION = 0.68; // seconds for each shutter band to close
const OPEN_DURATION = 0.74; // seconds for each shutter band to open wide
const BAND_STAGGER = 0.055; // seconds separating outer and inner shutter blades
const HOLD_DURATION = 0.04; // brief beat at full closure while scenes swap
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const shutters = document.querySelector('[data-shutters]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const LABELS = ['Enter · Chamber Hall', 'Return · Monolith House'];
const BAND_TONES = ['#16181f', '#20242e', '#2a303d', '#2a303d', '#20242e', '#16181f'];

let current = 0;
let busy = false;

const half = BAND_COUNT / 2;
const bandHeight = 100 / BAND_COUNT;
const topBands = [];
const bottomBands = [];

for (let i = 0; i < BAND_COUNT; i++) {
  const band = document.createElement('div');
  band.className = 'band';
  band.style.top = `${(i * bandHeight).toFixed(4)}%`;
  band.style.height = `${(bandHeight + 0.12).toFixed(4)}%`;
  band.style.background = BAND_TONES[i % BAND_TONES.length];
  band.innerHTML = `<span>SHUTTER // 0${i + 1}</span><span>${i < half ? 'UPPER' : 'LOWER'} BLADE</span>`;
  shutters.appendChild(band);
  if (i < half) {
    topBands.push(band);
  } else {
    bottomBands.push(band);
  }
}

// Order inner-most bands first so the shutter blades fan open smoothly as they sweep in.
const topOrder = [...topBands].reverse();
const bottomOrder = [...bottomBands];

function resetBands() {
  gsap.set(topBands, { yPercent: -half * 100 - 15 });
  gsap.set(bottomBands, { yPercent: half * 100 + 15 });
}

resetBands();

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const outgoing = scenes[current];
  const incoming = scenes[next];
  const swapAt = CLOSE_DURATION + (half - 1) * BAND_STAGGER + HOLD_DURATION * 0.5;
  const openAt = swapAt + HOLD_DURATION * 0.5;

  resetBands();
  gsap.set(shutters, { visibility: 'visible' });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(shutters, { visibility: 'hidden' });
      current = next;
      label.textContent = LABELS[current];
      busy = false;
    },
  });

  tl.to(
    topOrder,
    { yPercent: 0, duration: CLOSE_DURATION, ease: EASE, stagger: BAND_STAGGER },
    0
  )
    .to(
      bottomOrder,
      { yPercent: 0, duration: CLOSE_DURATION, ease: EASE, stagger: BAND_STAGGER },
      0
    )
    .call(
      () => {
        outgoing.classList.remove('is-active');
        incoming.classList.add('is-active');
      },
      [],
      swapAt
    )
    .to(
      topOrder,
      {
        yPercent: -half * 100 - 15,
        duration: OPEN_DURATION,
        ease: EASE,
        stagger: BAND_STAGGER,
      },
      openAt
    )
    .to(
      bottomOrder,
      {
        yPercent: half * 100 + 15,
        duration: OPEN_DURATION,
        ease: EASE,
        stagger: BAND_STAGGER,
      },
      openAt
    );
}

trigger.addEventListener('click', () => {
  transitionTo(1 - current);
});
