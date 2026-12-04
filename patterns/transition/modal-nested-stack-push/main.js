/**
 * Nested stack push. Opening a secondary modal over an open one is a stack operation:
 * the primary recedes (scales to PRIMARY_SCALE, lifts a little) while its own scrim
 * darkens it, and the secondary rises from below into focus with its rows cascading in.
 * Going back reverses the whole stack in one gesture.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PRIMARY_SCALE = 0.94; // how far the primary recedes
const PRIMARY_LIFT = -92; // px the primary rises so it stays visible above the secondary
const PUSH = 2.0; // seconds for the stack push; in-out keeps both frames mid-flight
const EASE = 'power3.inOut';
const ENTER_Y = 72; // px the secondary rises from
const ROW_STAGGER = 0.1; // seconds between the secondary's rows
const SCRIM_B = 0.55; // how dark the scrim between the two modals gets
const BACK_TIME = 0.8; // seconds for the return pop
const CLOSE_TIME = 0.55; // seconds when closing everything
// ---------------------------------------------------------------------------------------------

const scrimA = document.querySelector('[data-scrim-a]');
const scrimB = document.querySelector('[data-scrim-b]');
const modalA = document.querySelector('[data-modal-a]');
const modalB = document.querySelector('[data-modal-b]');
const rows = [...document.querySelectorAll('[data-trow]')];

let current = null;

// The primary is open on load; the secondary starts hidden below.
gsap.set(modalB, { xPercent: -50, yPercent: -50, y: 0 });
gsap.set(modalB, { autoAlpha: 0, y: ENTER_Y, scale: 0.96 });
gsap.set(modalA, { autoAlpha: 1 });

function openSecondary() {
  if (current) current.kill();
  current = gsap
    .timeline()
    .set(scrimB, { pointerEvents: 'auto' }, 0)
    .to(scrimB, { opacity: SCRIM_B, duration: PUSH * 0.65, ease: 'power2.out' }, 0)
    .to(
      modalA,
      { scale: PRIMARY_SCALE, y: PRIMARY_LIFT, duration: PUSH, ease: EASE },
      0
    )
    .fromTo(
      modalB,
      { y: ENTER_Y, scale: 0.96, autoAlpha: 0 },
      { y: 0, scale: 1, autoAlpha: 1, duration: PUSH, ease: EASE },
      0
    )
    .fromTo(
      rows,
      { y: 14, autoAlpha: 0 },
      {
        y: 0,
        autoAlpha: 1,
        duration: 0.5,
        ease: 'power2.out',
        stagger: ROW_STAGGER,
      },
      PUSH * 0.35
    );
}

function backToPrimary() {
  if (current) current.kill();
  current = gsap
    .timeline()
    .to(rows, { autoAlpha: 0, y: 10, duration: BACK_TIME * 0.4, ease: 'power2.in', stagger: 0.03 }, 0)
    .to(
      modalB,
      { y: ENTER_Y * 0.6, scale: 0.96, autoAlpha: 0, duration: BACK_TIME, ease: 'power3.inOut' },
      0
    )
    .to(modalA, { scale: 1, y: 0, duration: BACK_TIME, ease: EASE }, 0)
    .to(scrimB, { opacity: 0, duration: BACK_TIME * 0.7, ease: 'power2.in' }, 0)
    .set(scrimB, { pointerEvents: 'none' });
}

function closeAll() {
  if (current) current.kill();
  current = gsap
    .timeline({
      onComplete() {
        gsap.set([modalA, modalB], { autoAlpha: 0 });
        gsap.set(modalA, { scale: 1, y: 0 });
      },
    })
    .to([modalA, modalB], { autoAlpha: 0, y: (i) => (i === 1 ? ENTER_Y * 0.5 : -18), duration: CLOSE_TIME, ease: 'power2.in' }, 0)
    .to([scrimA, scrimB], { opacity: 0, duration: CLOSE_TIME, ease: 'power1.in' }, 0)
    .set(rows, { clearProps: 'all' });
}

function reopen() {
  if (current) current.kill();
  current = gsap
    .timeline()
    .set(modalA, { scale: 1, y: 0 })
    .to(scrimA, { opacity: 0.5, duration: 0.5, ease: 'power1.out' }, 0)
    .fromTo(
      modalA,
      { autoAlpha: 0, y: -24, scale: 0.97 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.7, ease: 'power3.out' },
      0
    );
}

document.querySelectorAll('[data-open-secondary]').forEach((el) =>
  el.addEventListener('click', openSecondary)
);
document.querySelectorAll('[data-back]').forEach((el) => el.addEventListener('click', backToPrimary));
document.querySelectorAll('[data-close-all]').forEach((el) =>
  el.addEventListener('click', closeAll)
);
document.querySelectorAll('[data-reopen]').forEach((el) => el.addEventListener('click', reopen));
scrimB.addEventListener('click', backToPrimary);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') backToPrimary();
});
