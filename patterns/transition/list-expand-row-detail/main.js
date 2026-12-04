/**
 * Conference agenda with inline detail drawers. Clicking a session grows a drawer beneath
 * the row from zero height to its measured height while the brief fades down into place;
 * opening one session folds the previous one away, and the chevron and row tint follow.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN = 1.6;       // seconds for a drawer to grow to full height
const EASE = 'power2.inOut';
const FADE = 0.85;      // seconds for the drawer's content to fade and settle
const FADE_DELAY = 0.3; // seconds the content waits while the drawer opens
// ---------------------------------------------------------------------------------------------

let open = null;

function setOpen(session, want) {
  const drawer = session.querySelector('.drawer');
  const inner = session.querySelector('.drawer-in');
  const head = session.querySelector('.session-head');
  head.setAttribute('aria-expanded', String(want));
  session.classList.toggle('is-open', want);
  gsap.to(session.querySelector('.chev'), { rotate: want ? 180 : 0, duration: 0.5, ease: 'power2.inOut' });
  if (want) {
    gsap.set(drawer, { height: 'auto' });
    const full = inner.offsetHeight;
    gsap.fromTo(drawer, { height: 0 }, { height: full, duration: OPEN, ease: EASE, clearProps: 'height' });
    gsap.fromTo(inner, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: FADE, ease: 'power2.out', delay: FADE_DELAY });
  } else {
    gsap.to(inner, { opacity: 0, y: 10, duration: 0.3, ease: 'power2.in' });
    gsap.to(drawer, { height: 0, duration: OPEN * 0.8, ease: EASE, delay: 0.12 });
  }
}

document.querySelectorAll('[data-session]').forEach((session) => {
  session.querySelector('.session-head').addEventListener('click', () => {
    const want = !session.classList.contains('is-open');
    if (open && open !== session) setOpen(open, false);
    open = want ? session : null;
    setOpen(session, want);
  });
});
