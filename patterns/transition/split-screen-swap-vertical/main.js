/**
 * Split-screen vertical swap: the viewport divides down its center seam; the left half slides
 * upward while the right half slides downward in opposition, locking both halves into the new view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds for each half to travel its full viewport height
const HALF_STAGGER = 0.08; // slight beat offsetting the right column behind the left
const SEAM_OPACITY = 0.72; // center shear hairline brightness during the swap
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const spreads = [...document.querySelectorAll('[data-spread]')];
const stage = document.querySelector('[data-stage]');
const leftTrack = document.querySelector('[data-left-track]');
const rightTrack = document.querySelector('[data-right-track]');
const seam = document.querySelector('[data-seam]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const LABELS = ['Swap · Daybreak 02', 'Swap · Nocturne 01'];
let current = 0;
let busy = false;

function makeSlot(sourceView) {
  const slot = document.createElement('div');
  slot.className = 'slot';
  const full = document.createElement('div');
  full.className = 'slot-full';
  const clone = sourceView.cloneNode(true);
  clone.classList.add('is-active');
  clone.removeAttribute('data-spread');
  full.appendChild(clone);
  slot.appendChild(full);
  return slot;
}

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const outgoing = spreads[current];
  const incoming = spreads[next];

  leftTrack.innerHTML = '';
  rightTrack.innerHTML = '';

  // Left track: outgoing on top, incoming below -> slides upward (0 to -50%).
  leftTrack.appendChild(makeSlot(outgoing));
  leftTrack.appendChild(makeSlot(incoming));

  // Right track: incoming on top, outgoing below -> starts at -50%, slides downward to 0%.
  rightTrack.appendChild(makeSlot(incoming));
  rightTrack.appendChild(makeSlot(outgoing));

  gsap.set(stage, { visibility: 'visible' });
  gsap.set(leftTrack, { yPercent: 0 });
  gsap.set(rightTrack, { yPercent: -50 });
  gsap.set(seam, { opacity: 0 });

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-active');
      incoming.classList.add('is-active');
      gsap.set(stage, { visibility: 'hidden' });
      leftTrack.innerHTML = '';
      rightTrack.innerHTML = '';
      current = next;
      label.textContent = LABELS[current];
      busy = false;
    },
  });

  tl.to(seam, { opacity: SEAM_OPACITY, duration: 0.35, ease: 'power1.out' }, 0)
    .to(leftTrack, { yPercent: -50, duration: DURATION, ease: EASE }, 0)
    .to(rightTrack, { yPercent: 0, duration: DURATION, ease: EASE }, HALF_STAGGER)
    .to(seam, { opacity: 0, duration: 0.4, ease: 'power1.in' }, DURATION - 0.35);
}

trigger.addEventListener('click', () => {
  transitionTo(1 - current);
});
