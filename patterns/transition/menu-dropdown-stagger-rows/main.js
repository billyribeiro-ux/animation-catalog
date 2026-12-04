/**
 * Dropdown with staggered rows. The container unfolds vertically — its height is tweened from
 * zero to auto while a slight drop fades it in — and each row fades up on a 25 ms stagger
 * behind the unfolding edge, so the list reads as being dealt out of the container. The caret
 * flips, the footer strip arrives last, and clicking away or pressing Escape folds it up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const UNFOLD = 1.6; // seconds for the container to reach full height
const UNFOLD_EASE = 'power3.inOut';
const ROW_STAGGER = 0.03; // seconds between rows
const ROW_DURATION = 0.75; // seconds for one row to arrive
const ROWS_DELAY = 0.22; // seconds after the click before rows start arriving
const FOOT_DELAY = 1.25; // seconds after the click before the footer strip arrives
const FOOT_DURATION = 0.7; // seconds for the footer strip to arrive
const CLOSE = 0.6; // seconds to fold everything back up
// ---------------------------------------------------------------------------------------------

const toggle = document.querySelector('[data-menu="product"]');
const dropdown = document.querySelector('[data-dropdown]');
const rows = [...dropdown.querySelectorAll('.d-row')];
const foot = dropdown.querySelector('.d-foot');

let open = false;

gsap.set(rows, { autoAlpha: 0, y: -14 });
gsap.set(foot, { autoAlpha: 0, y: 12 });

function setOpen(next) {
  if (next === open) return;
  open = next;
  toggle.classList.toggle('open', open);
  if (open) {
    gsap.set(dropdown, { visibility: 'visible' });
    gsap.to(dropdown, { height: 'auto', autoAlpha: 1, y: 0, duration: UNFOLD, ease: UNFOLD_EASE, overwrite: 'auto' });
    gsap.fromTo(
      rows,
      { autoAlpha: 0, y: -14 },
      { autoAlpha: 1, y: 0, duration: ROW_DURATION, ease: 'power2.out', stagger: ROW_STAGGER, delay: ROWS_DELAY, overwrite: 'auto' }
    );
    gsap.to(foot, { autoAlpha: 1, y: 0, duration: FOOT_DURATION, ease: 'power2.out', delay: FOOT_DELAY, overwrite: 'auto' });
  } else {
    gsap.to(rows, { autoAlpha: 0, y: -8, duration: 0.22, ease: 'power2.in', stagger: { each: 0.012, from: 'end' }, overwrite: 'auto' });
    gsap.to(foot, { autoAlpha: 0, duration: 0.2, overwrite: 'auto' });
    gsap.to(dropdown, {
      height: 0,
      autoAlpha: 0,
      duration: CLOSE,
      ease: 'power3.in',
      delay: 0.1,
      overwrite: 'auto',
      onComplete() {
        gsap.set(dropdown, { visibility: 'hidden', y: 0 });
        gsap.set(rows, { y: -14 });
        gsap.set(foot, { y: 12 });
      },
    });
  }
}

toggle.addEventListener('click', (event) => {
  event.stopPropagation();
  setOpen(!open);
});
foot.addEventListener('click', (event) => event.stopPropagation());
document.addEventListener('click', (event) => {
  if (open && !dropdown.contains(event.target)) setOpen(false);
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setOpen(false);
});
