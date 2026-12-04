/**
 * Search overlay focus. One fixed search bar plays two roles: at rest it sits exactly over the
 * header's search pill; on open it glides to a centred modal position, unrounds from a pill
 * into a panel, grows its type, and unfolds a results panel beneath while the page dims and
 * recedes behind a scrim. Closing rides the same path back into the pill.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MOVE = 1.4; // seconds for the bar to glide from pill to modal
const EASE = 'power3.inOut';
const MODAL_W = 680; // width of the centred search modal, clamped to the viewport
const MODAL_TOP = 0.22; // modal top as a fraction of viewport height
const RESULTS_DELAY = 0.55; // seconds after the click before results unfold
const ROW_STAGGER = 0.06;
// ---------------------------------------------------------------------------------------------

const shell = document.querySelector('[data-shell]');
const pill = document.querySelector('[data-search-open]');
const bar = document.querySelector('[data-bar]');
const input = document.querySelector('[data-input]');
const results = document.querySelector('[data-results]');
const rows = [...results.querySelectorAll('.r-tags span, .r-row')];
const closeBtn = document.querySelector('[data-search-close]');
const scrim = document.querySelector('[data-scrim]');

let open = false;

const pillRect = () => pill.getBoundingClientRect();

// Park the bar exactly on the pill, with the pill's own corner radius.
function parkOnPill() {
  const r = pillRect();
  gsap.set(bar, { top: r.top, left: r.left, width: r.width, borderRadius: 999, fontSize: 13.5 });
  gsap.set('.bar-row', { height: r.height });
}

function modalRect() {
  const w = Math.min(MODAL_W, window.innerWidth * 0.88);
  return { top: Math.max(24, window.innerHeight * MODAL_TOP), left: (window.innerWidth - w) / 2, width: w };
}

function setOpen(next) {
  if (next === open) return;
  open = next;
  if (next) {
    parkOnPill();
    gsap.set(pill, { autoAlpha: 0 });
    gsap.set(bar, { autoAlpha: 1 });
    const target = modalRect();
    gsap.to(bar, { ...target, borderRadius: 18, duration: MOVE, ease: EASE, overwrite: 'auto' });
    gsap.to('.bar-row', { height: 62, duration: MOVE, ease: EASE, overwrite: 'auto' });
    gsap.to(input, { fontSize: 20, duration: MOVE, ease: EASE, overwrite: 'auto' });
    gsap.to(scrim, { autoAlpha: 1, duration: 0.9, ease: 'power2.out', overwrite: 'auto' });
    gsap.to(shell, { scale: 0.985, duration: 1.2, ease: 'power3.out', transformOrigin: '50% 30%', overwrite: 'auto' });
    gsap.set(results, { height: 0, paddingTop: 0, paddingBottom: 0 });
    gsap.to(results, {
      height: 'auto',
      paddingTop: 4,
      paddingBottom: 12,
      duration: 0.9,
      delay: RESULTS_DELAY,
      ease: 'power3.inOut',
      overwrite: 'auto',
    });
    gsap.fromTo(
      rows,
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power2.out', stagger: ROW_STAGGER, delay: RESULTS_DELAY + 0.18, overwrite: 'auto' }
    );
    gsap.fromTo(closeBtn, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, delay: 0.7, overwrite: 'auto' });
    setTimeout(() => input.focus({ preventScroll: true }), MOVE * 600);
  } else {
    const r = pillRect();
    gsap.to(results, { height: 0, paddingTop: 0, paddingBottom: 0, duration: 0.45, ease: 'power3.in', overwrite: 'auto' });
    gsap.to(rows, { autoAlpha: 0, duration: 0.3, overwrite: 'auto' });
    gsap.to(closeBtn, { autoAlpha: 0, duration: 0.25, overwrite: 'auto' });
    gsap.to(bar, { top: r.top, left: r.left, width: r.width, borderRadius: 999, duration: MOVE * 0.8, ease: EASE, overwrite: 'auto' });
    gsap.to('.bar-row', { height: r.height, duration: MOVE * 0.8, ease: EASE, overwrite: 'auto' });
    gsap.to(input, { fontSize: 13.5, duration: MOVE * 0.8, ease: EASE, overwrite: 'auto' });
    gsap.to(scrim, { autoAlpha: 0, duration: 0.7, ease: 'power2.in', overwrite: 'auto' });
    gsap.to(shell, { scale: 1, duration: 0.9, ease: 'power2.inOut', overwrite: 'auto' });
    gsap.delayedCall(MOVE * 0.8, () => {
      if (!open) {
        gsap.set(bar, { autoAlpha: 0 });
        gsap.set(pill, { autoAlpha: 1 });
        gsap.set(rows, { clearProps: 'all' });
      }
    });
    input.blur();
  }
}

pill.addEventListener('click', () => setOpen(true));
closeBtn.addEventListener('click', () => setOpen(false));
scrim.addEventListener('click', () => setOpen(false));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setOpen(false);
});
window.addEventListener('resize', () => {
  if (open) gsap.set(bar, modalRect());
  else parkOnPill();
});

parkOnPill();
