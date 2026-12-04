/**
 * Iris aperture page transition. The hole is a transparent circle; the ink that floods the
 * screen is one enormous box-shadow around it, so shutting and reopening the aperture is a
 * single scale tween on two elements (the hole and its thin amber ring). The view swaps
 * while the aperture is shut and a wordmark holds the covered beat.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLOSE_SECONDS = 1.15; // aperture shut
const OPEN_SECONDS = 1.2; // aperture reopens on the next page
const HOLD = 0.4; // covered beat while the wordmark shows
const MIN_SCALE = 0.02; // smallest hole, as a fraction of its full size
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const iris = document.querySelector('[data-iris]');
const ring = document.querySelector('[data-ring]');
const mark = document.querySelector('[data-mark]');
const label = document.querySelector('[data-label]');
const arrow = document.querySelector('[data-arrow]');
const button = document.querySelector('[data-next]');

let onA = true;
let busy = false;

function swap() {
  onA = !onA;
  viewA.style.visibility = onA ? 'visible' : 'hidden';
  viewB.style.visibility = onA ? 'hidden' : 'visible';
  label.textContent = onA ? 'Next folio' : 'Previous folio';
  arrow.textContent = onA ? '→' : '←';
}

function play() {
  if (busy) return;
  busy = true;
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });
  tl.to([iris, ring], { scale: MIN_SCALE, duration: CLOSE_SECONDS, ease: 'power3.in' }, 0)
    .fromTo(
      mark,
      { autoAlpha: 0, letterSpacing: '0.2em' },
      { autoAlpha: 1, letterSpacing: '0.52em', duration: 0.42, ease: 'power1.out' },
      CLOSE_SECONDS - 0.45
    )
    .call(swap, null, CLOSE_SECONDS + 0.2)
    .to(
      mark,
      { autoAlpha: 0, letterSpacing: '0.62em', duration: 0.38, ease: 'power1.in' },
      CLOSE_SECONDS + 0.2 + HOLD * 0.5
    )
    .to(
      [iris, ring],
      { scale: 1, duration: OPEN_SECONDS, ease: 'power3.out' },
      CLOSE_SECONDS + 0.2 + HOLD * 0.5
    );
}

button.addEventListener('click', play);
