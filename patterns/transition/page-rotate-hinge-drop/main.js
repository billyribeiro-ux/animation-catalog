/**
 * Page hinge drop. The outgoing view is hinged at its bottom-left corner and swings away
 * under an accelerating, gravity-like ease while the next view waits beneath it. A dimming
 * veil on the lower view sells the height of the drop; a ghost button on the incoming page
 * swings the sheet back up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWING = 1.7; // seconds for the page to swing away
const ANGLE = 104; // degrees past vertical so the sheet clears the viewport
const TILT = -14; // degrees of forward tip (rotationX) as it falls
const REST = 1.35; // seconds for the page to swing back up
const SHADE = 0.45; // darkness of the veil on the covered view
// ---------------------------------------------------------------------------------------------

const pageA = document.querySelector('[data-view-a]');
const shade = document.querySelector('[data-shade]');
const nextBtn = document.querySelector('[data-next]');
const backBtn = document.querySelector('[data-back]');

let busy = false;

function go(dir) {
  if (busy) return;
  busy = true;
  if (dir > 0) {
    gsap.set(pageA, { pointerEvents: 'none' });
    gsap
      .timeline({
        onComplete: () => {
          busy = false;
        },
      })
      .to(pageA, { rotation: ANGLE, rotationX: TILT, duration: SWING, ease: 'power2.in' }, 0)
      .to(shade, { opacity: 0, duration: SWING * 0.75, ease: 'power1.out' }, 0);
  } else {
    gsap
      .timeline({
        onComplete: () => {
          busy = false;
          gsap.set(pageA, { pointerEvents: 'auto' });
        },
      })
      .to(pageA, { rotation: 0, rotationX: 0, duration: REST, ease: 'power3.out' }, 0)
      .to(shade, { opacity: SHADE, duration: REST * 0.6, ease: 'power1.in' }, REST * 0.4);
  }
}

nextBtn.addEventListener('click', () => go(1));
backBtn.addEventListener('click', () => go(-1));
