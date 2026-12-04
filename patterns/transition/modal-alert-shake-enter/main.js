/**
 * Alert shake enter. A destructive-confirmation alert arrives briskly (scale, lift and
 * fade in under half a second) and then runs a short decaying horizontal micro-shake —
 * just enough to read as attention, never as an error state. The warning tile keeps a
 * slow pulse afterwards so the alert still feels alive on the page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTER = 0.55; // seconds for the arrival
const SHAKE = 1.6; // seconds of decaying micro-shake after arrival
const SHAKE_X = 7; // px peak horizontal offset
const CLOSE_TIME = 0.4; // seconds for the close
// ---------------------------------------------------------------------------------------------

const layer = document.querySelector('[data-layer]');
const scrim = document.querySelector('[data-scrim]');
const alertBox = document.querySelector('[data-alert]');

let current = null;

function openAlert() {
  if (current) current.kill();
  gsap.set(layer, { visibility: 'visible' });
  current = gsap
    .timeline()
    .fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'power1.out' }, 0)
    .fromTo(
      alertBox,
      { scale: 0.88, y: 16, autoAlpha: 0 },
      { scale: 1, y: 0, autoAlpha: 1, duration: ENTER, ease: 'power3.out' },
      0
    )
    // Decaying side-to-side: keyframes spread evenly across SHAKE seconds.
    .to(
      alertBox,
      {
        keyframes: { x: [0, -SHAKE_X, SHAKE_X * 0.78, -SHAKE_X * 0.55, SHAKE_X * 0.36, -SHAKE_X * 0.2, SHAKE_X * 0.1, 0] },
        duration: SHAKE,
        ease: 'sine.inOut',
      },
      ENTER
    );
}

function closeAlert() {
  if (current) current.kill();
  current = gsap
    .timeline({
      onComplete() {
        gsap.set(layer, { visibility: 'hidden' });
        gsap.set(alertBox, { clearProps: 'x' });
      },
    })
    .to(scrim, { opacity: 0, duration: CLOSE_TIME, ease: 'power1.in' }, 0)
    .to(
      alertBox,
      { scale: 0.94, y: 8, autoAlpha: 0, duration: CLOSE_TIME, ease: 'power2.in' },
      0
    );
}

document.querySelectorAll('[data-open]').forEach((el) => el.addEventListener('click', openAlert));
document.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closeAlert));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeAlert();
});
