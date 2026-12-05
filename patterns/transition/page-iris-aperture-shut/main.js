/**
 * Iris aperture page transition. The hole is a transparent circle; the ink that floods the
 * screen is one enormous box-shadow around it. A coverage value drives the whole move: 0 is
 * an open aperture sized to the viewport (no ink on screen), 1 is the shut aperture, so ink
 * pours in from the corners the moment the close begins. The view swaps while the aperture
 * is shut and a wordmark holds the covered beat.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLOSE_SECONDS = 0.42; // aperture shut
const OPEN_SECONDS = 0.4; // aperture reopens on the next page
const HOLD = 0.3; // covered beat while the wordmark shows
const MIN_SCALE = 0.02; // smallest hole, as a fraction of its full size
const HOLE_RADIUS = 1800; // px; half the 3600px circle
const REST_MARGIN = 30; // px of slack so the open aperture clears the viewport corners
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
const move = { coverage: 0 }; // 0 = open, 1 = shut

// The open aperture is only just larger than the viewport diagonal, so the very first
// frames of the move already show ink coming in from the corners.
const restScale = () => (Math.hypot(window.innerWidth / 2, window.innerHeight / 2) + REST_MARGIN) / HOLE_RADIUS;

function apply() {
  const scale = restScale() + (MIN_SCALE - restScale()) * move.coverage;
  gsap.set([iris, ring], { scale });
}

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
      move.coverage = 0;
      apply();
    },
  });
  tl.to(move, { coverage: 1, duration: CLOSE_SECONDS, ease: 'power2.in', onUpdate: apply }, 0)
    .fromTo(
      mark,
      { autoAlpha: 0, letterSpacing: '0.2em' },
      { autoAlpha: 1, letterSpacing: '0.52em', duration: 0.42, ease: 'power1.out' },
      Math.max(0, CLOSE_SECONDS - 0.45)
    )
    .call(swap, null, CLOSE_SECONDS + 0.2)
    .to(
      mark,
      { autoAlpha: 0, letterSpacing: '0.62em', duration: 0.38, ease: 'power1.in' },
      CLOSE_SECONDS + 0.2 + HOLD * 0.5
    )
    .to(
      move,
      { coverage: 0, duration: OPEN_SECONDS, ease: 'power2.out', onUpdate: apply },
      CLOSE_SECONDS + 0.2 + HOLD * 0.5
    );
}

window.addEventListener('resize', () => {
  if (!busy) apply();
});

apply();
button.addEventListener('click', play);
