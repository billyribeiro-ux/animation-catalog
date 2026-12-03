/**
 * Page cover with a held logo. Clicking a nav link raises a full-viewport cover from the
 * bottom edge, swaps the page beneath it while the centred wordmark rises letter by letter
 * behind a ring, lets it hold for a beat with a progress hairline sweeping underneath, then
 * lifts the cover away over the incoming page. Each hop is one GSAP timeline; the link on
 * the far page travels back the same way.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COVER_IN = 0.75; // seconds for the cover to rise
const LOGO_IN = 0.5; // seconds for the wordmark letters to arrive
const HOLD = 0.95; // seconds the finished logo holds between pages
const COVER_OUT = 0.8; // seconds for the cover to lift away
const EASE = 'power4.inOut'; // cover travel curve
// ---------------------------------------------------------------------------------------------

const cover = document.querySelector('.cover');
const word = document.querySelector('[data-word]');
const letters = [...word.querySelectorAll('span')];
const ring = document.querySelector('[data-ring]');
const progress = document.querySelector('[data-progress]');
const pages = {
  index: document.querySelector('.index'),
  'room-dark': document.querySelector('.room-dark'),
};
let current = 'index';
let busy = false;

gsap.set(cover, { yPercent: 100 });
gsap.set(letters, { yPercent: 115 });

function travel(toName) {
  if (busy) return;
  busy = true;
  gsap.set(cover, { visibility: 'visible' });
  const outPage = pages[current];
  const inPage = pages[toName];
  current = toName;

  const tl = gsap.timeline({ onComplete: () => (busy = false) });
  const swapAt = COVER_IN * 0.88;
  const logoAt = COVER_IN - 0.06;
  const holdAt = logoAt + LOGO_IN + 0.05;
  const exitAt = holdAt + HOLD;

  // cover rises over the outgoing page
  tl.to(cover, { yPercent: 0, duration: COVER_IN, ease: EASE }, 0);

  // swap pages beneath the cover just before it finishes closing
  tl.add(() => {
    outPage.classList.remove('active');
    inPage.classList.add('active');
  }, swapAt);

  // wordmark rises behind the ring; the hairline sweeps through the hold
  tl.fromTo(
    letters,
    { yPercent: 115 },
    { yPercent: 0, duration: LOGO_IN, stagger: 0.05, ease: 'power4.out' },
    logoAt
  );
  tl.fromTo(ring, { autoAlpha: 0, scale: 0.72 }, { autoAlpha: 1, scale: 1, duration: LOGO_IN + 0.2, ease: 'power3.out' }, logoAt);
  tl.fromTo(progress, { scaleX: 0 }, { scaleX: 1, duration: HOLD + LOGO_IN, ease: 'none' }, logoAt);

  // hold the beat, then take the wordmark up and lift the cover away
  tl.to(letters, { yPercent: -115, duration: 0.38, stagger: 0.03, ease: 'power3.in' }, exitAt);
  tl.to(ring, { autoAlpha: 0, scale: 1.12, duration: 0.34, ease: 'power2.in' }, exitAt);
  tl.to(cover, { yPercent: -100, duration: COVER_OUT, ease: EASE }, exitAt + 0.22);

  // incoming page settles in as the cover clears it
  const items = inPage.querySelectorAll('[data-lift]');
  tl.fromTo(
    items,
    { autoAlpha: 0, y: 26 },
    { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.08, ease: 'power3.out' },
    exitAt + 0.5
  );

  // reset the cover for the next hop
  tl.set(cover, { yPercent: 100 });
  tl.set(letters, { yPercent: 115 });
  tl.set(progress, { scaleX: 0 });
}

document.querySelectorAll('[data-go]').forEach((el) => {
  el.addEventListener('click', () => travel(el.dataset.go));
});
