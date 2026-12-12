/**
 * Foil block stamping. A brass die carries the title down onto a cloth-bound cover, presses
 * gold foil into the cloth under a flash of heat and sheen, lifts, and the silvered carrier
 * film peels away to leave crisp gilt blocking. Click the button to strike; every press
 * replays the whole pass.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP_AT = 0.1; // seconds after the click before the die starts descending
const DROP = 0.45; // seconds the descent takes
const HOLD = 0.5; // seconds the die stays pressed, hot and shining
const LIFT = 0.6; // seconds the die takes to rise clear
const PEEL_AT = 1.18; // seconds after the click when the carrier film peels
const PEEL = 0.42; // seconds the peel takes
// ---------------------------------------------------------------------------------------------

const die = document.querySelector('[data-die]');
const flash = document.querySelector('[data-flash]');
const heat = document.querySelector('[data-heat]');
const filmWrap = document.querySelector('[data-filmwrap]');
const film = document.querySelector('[data-film]');
const peelEdge = document.querySelector('[data-peeledge]');
const gilt = document.querySelector('[data-gilt]');
const cover = document.querySelector('.cover');
const titleBlock = document.querySelector('.titleBlock');
const button = document.querySelector('[data-stamp]');

let PARK = 600;

// Park the die fully above the viewport so the bare cover is the first picture.
function measure() {
  const box = titleBlock.getBoundingClientRect();
  PARK = box.top + box.height / 2 + die.offsetHeight / 2 + 60;
  gsap.set(die, { y: -PARK, opacity: 1 });
  gsap.set(film, { clipPath: 'inset(-12% -12% -12% 0%)' });
  gsap.set(peelEdge, { x: 0, opacity: 0 });
  gsap.set(gilt, { opacity: 0 });
  gsap.set(filmWrap, { opacity: 0 });
  gsap.set(heat, { opacity: 0 });
}

const impact = DROP_AT + DROP;

const tl = gsap.timeline({ paused: true });

// Clean starting states for every replay.
tl.set(film, { clipPath: 'inset(-12% -12% -12% 0%)' }, 0);
tl.set(peelEdge, { x: 0, opacity: 0 }, 0);
tl.set(gilt, { opacity: 0 }, 0);
tl.set(filmWrap, { opacity: 0 }, 0);

// The die falls.
tl.to(die, { y: 0, duration: DROP, ease: 'power3.in' }, DROP_AT);

// The strike: the cover takes the blow, the film feeds under the die, heat blooms.
tl.to(cover, { scale: 0.988, duration: 0.09, yoyo: true, repeat: 1, ease: 'power1.out' }, impact);
tl.fromTo(filmWrap, { opacity: 0 }, { opacity: 1, duration: 0.16, ease: 'none' }, impact - 0.14);
tl.fromTo(heat, { opacity: 0 }, { opacity: 0.8, duration: 0.12, ease: 'power1.out' }, impact);
tl.to(heat, { opacity: 0, duration: 0.9, ease: 'power1.in' }, impact + 0.2);

// One sheen sweeps the brass face while it holds.
tl.fromTo(flash, { opacity: 0, xPercent: -30 }, { opacity: 0.95, duration: 0.16, ease: 'power2.out' }, impact);
tl.to(flash, { xPercent: 30, duration: 0.6, ease: 'power1.inOut' }, impact + 0.12);
tl.to(flash, { opacity: 0, duration: 0.3, ease: 'power2.in' }, impact + 0.4);

// The die lifts clear.
tl.to(die, { y: () => -PARK, duration: LIFT, ease: 'power3.out' }, impact + HOLD);

// The carrier film peels away and leaves the gilt.
tl.set(gilt, { opacity: 1 }, PEEL_AT);
const wipe = { x: 0 };
tl.to(
  wipe,
  {
    x: 1,
    duration: PEEL,
    ease: 'power2.inOut',
    onUpdate() {
      const w = filmWrap.offsetWidth;
      gsap.set(film, { clipPath: `inset(-12% -12% -12% ${(wipe.x * (w + 24)).toFixed(1)}px)` });
      gsap.set(peelEdge, { x: wipe.x * (w + 8), opacity: wipe.x < 0.94 ? 1 : Math.max(0, (1 - wipe.x) / 0.06) });
    },
  },
  PEEL_AT
);

measure();
window.addEventListener('resize', measure);
window.addEventListener('load', measure);
button.addEventListener('click', () => tl.restart());
