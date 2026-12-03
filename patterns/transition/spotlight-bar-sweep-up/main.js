/**
 * Spotlight bar upward sweep transition. A bright incandescent light band travels from the
 * bottom edge to the top while an inset clip-path tracks its centerline, converting the
 * outgoing view into the incoming view as the light passes over it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.05; // seconds for the light band to sweep from bottom to top
const BAND_HEIGHT = 160; // px height of the luminous bloom halo around the slit
const PARALLAX_SHIFT = 22; // px subtle upward settle on the incoming copy block
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const panels = [...document.querySelectorAll('[data-panel]')];
const band = document.querySelector('[data-band]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const LABELS = ['Scan Exposure 02', 'Scan Exposure 01'];

let current = 0;
let busy = false;

band.style.height = `${BAND_HEIGHT}px`;

function setRestingOrder(activeIndex) {
  const other = (activeIndex + 1) % panels.length;
  panels[activeIndex].style.zIndex = '2';
  panels[activeIndex].style.clipPath = 'inset(0% 0% 0% 0%)';
  panels[other].style.zIndex = '1';
  panels[other].style.clipPath = 'inset(100% 0% 0% 0%)';
  label.textContent = LABELS[activeIndex];
}

function sweepUp() {
  if (busy) return;
  busy = true;
  const next = (current + 1) % panels.length;
  const incoming = panels[next];
  const outgoing = panels[current];
  const incomingCopy = incoming.querySelector('.copy-block');

  outgoing.style.zIndex = '1';
  outgoing.style.clipPath = 'inset(0% 0% 0% 0%)';
  incoming.style.zIndex = '3';
  incoming.style.clipPath = 'inset(100% 0% 0% 0%)';

  gsap.set(incomingCopy, { y: PARALLAX_SHIFT });
  gsap.set(band, { top: '100%', opacity: 0 });

  const state = { y: 100 };

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      setRestingOrder(current);
      gsap.set(band, { opacity: 0, top: '100%' });
      busy = false;
    },
  });

  tl.to(band, { opacity: 1, duration: 0.22, ease: 'power2.out' }, 0);
  tl.to(
    state,
    {
      y: 0,
      duration: DURATION,
      ease: EASE,
      onUpdate() {
        const pct = `${state.y.toFixed(2)}%`;
        incoming.style.clipPath = `inset(${pct} 0% 0% 0%)`;
        band.style.top = pct;
      },
    },
    0,
  );
  tl.to(incomingCopy, { y: 0, duration: DURATION * 0.9, ease: 'power2.out' }, 0.15);
  tl.to(band, { opacity: 0, duration: 0.28, ease: 'power2.in' }, DURATION - 0.24);
}

setRestingOrder(current);
trigger.addEventListener('click', sweepUp);
