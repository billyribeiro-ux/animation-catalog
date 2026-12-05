/**
 * Shrink-wrap vacuum transition. Transparent film vacuums over the active page, crinkles
 * tightening as the whole page shrinks to a sealed parcel; a shipping label stamps it, the
 * parcel slides off-screen, and the next page — already stacked underneath — is revealed.
 */
import gsap from 'gsap';

// On a loaded gate, rAF gaps must not freeze the pass mid-ship: run on the wall clock.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const FILM_AT = 0.15; // seconds in, when the film starts sweeping over the page
const FILM_TIME = 0.3; // seconds for the sweep; the film is fully on by FILM_AT + FILM_TIME
const SHRINK_AT = 0.5; // seconds in, when the vacuum pull starts
const SHRINK_TIME = 0.5; // seconds to shrink to a parcel
const LABEL_AT = 1.05; // seconds in, when the label stamps
const SHIP_AT = 1.3; // seconds in, when the parcel slides away
const SHIP_TIME = 0.24; // seconds off-screen
const PARCEL_SCALE = 0.4; // how small the wrapped page gets
// ---------------------------------------------------------------------------------------------

const carry = document.querySelector('[data-carry]');
const under = document.querySelector('[data-under]');
const film = carry.querySelector('.film');
const label = carry.querySelector('.label');

let running = false;
let showingB = false;

function run() {
  if (running) return;
  running = true;
  const from = carry.querySelector('.view');
  const to = under.querySelector('.view');
  showingB = !showingB;

  gsap.set(carry, { xPercent: 0, yPercent: 0, scale: 1, rotation: 0, transformOrigin: '50% 58%' });
  gsap.set(film, { autoAlpha: 0, scale: 1.07, borderRadius: 0 });
  gsap.set(label, { autoAlpha: 0, scale: 1.8, rotation: -10 });

  const tl = gsap.timeline({ onComplete: () => (running = false) });

  // The film sweeps over the page and catches its highlights.
  tl.fromTo(film, { autoAlpha: 0, scale: 1.07 }, { autoAlpha: 1, scale: 1, duration: FILM_TIME, ease: 'power2.out' }, FILM_AT);

  // Vacuum pull: creases tighten as the wrapped page shrinks to a sealed parcel.
  tl.to(carry, { scale: PARCEL_SCALE, rotation: -3, duration: SHRINK_TIME, ease: 'power2.inOut' }, SHRINK_AT);
  tl.to(film, { borderRadius: 26, duration: 0.24, ease: 'power2.out' }, SHRINK_AT + SHRINK_TIME - 0.24);

  // The label stamps on and the parcel thuds under it.
  tl.fromTo(
    label,
    { autoAlpha: 0, scale: 1.8, rotation: -10 },
    { autoAlpha: 1, scale: 1, rotation: -4, duration: 0.15, ease: 'power3.in', immediateRender: false },
    LABEL_AT
  );
  tl.to(carry, { keyframes: { scale: [PARCEL_SCALE, PARCEL_SCALE - 0.015, PARCEL_SCALE] }, duration: 0.14, ease: 'none' }, LABEL_AT + 0.02);

  // The parcel slides off-screen; the next page is already stacked underneath.
  tl.to(carry, { xPercent: 140, rotation: 10, duration: SHIP_TIME, ease: 'power3.in' }, SHIP_AT);
  tl.fromTo(
    to.querySelectorAll('.rise'),
    { y: 34, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: 0.26, ease: 'power2.out', stagger: 0.03, immediateRender: false },
    SHIP_AT
  );

  // Same-tick hand-off: the revealed page moves into the carry layer for the next pass.
  tl.add(() => {
    gsap.set(carry, { xPercent: 0, rotation: 0, scale: 1 });
    gsap.set(film, { autoAlpha: 0, scale: 1.07, borderRadius: 0 });
    gsap.set(label, { autoAlpha: 0, scale: 1.8, rotation: -10 });
    carry.prepend(to);
    under.appendChild(from);
  }, SHIP_AT + SHIP_TIME);
}

document.querySelectorAll('.cta').forEach((button) => button.addEventListener('click', run));
