/**
 * Glow-tape blackout walk. On click the old page drops to a full blackout, chevrons of green
 * glow tape ignite one by one across the dark tracing the crew's route, and the last arrow
 * lands where the new page ignites. One timeline, played forward by the walk button and
 * reversed by the rewalk button, so the pass never returns on its own.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROUTE = [
  { x: 75, y: 63, tilt: 7.5 },
  { x: 65.5, y: 59.5, tilt: 5.5 },
  { x: 56, y: 56, tilt: 3.5 },
  { x: 46.5, y: 52.5, tilt: 1.5 },
  { x: 37, y: 49.5, tilt: -0.5 },
  { x: 28.5, y: 47.5, tilt: -2.5 },
];
const FIRST_AT = 0.49; // seconds after the click before the first tape mark ignites
const STEP = 0.16; // seconds between tape marks
const HOLD_LIT = 1.5; // seconds the full path stays lit before the fade
const BLOOM_AT = 1.5; // seconds after the click when the new page ignites
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-arrows]');
const marks = ROUTE.map((spot) => {
  const mark = document.createElement('div');
  mark.className = 'arrow';
  mark.innerHTML = '<div class="glow"></div><div class="chev"><div class="chev-core"></div></div>';
  mark.style.left = spot.x + 'vw';
  mark.style.top = spot.y + 'vh';
  mark.style.transform = 'rotate(' + spot.tilt + 'deg)';
  field.appendChild(mark);
  return mark;
});

const viewA = document.querySelector('.view-a');
const viewB = document.querySelector('.view-b');
const ring = document.querySelector('[data-ring]');
const copyB = gsap.utils.toArray('.view-b .copy > *');

gsap.set(viewB, { autoAlpha: 0 });
gsap.set(marks, { opacity: 0 });
gsap.set(marks.map((mark) => mark.querySelector('.glow')), { scale: 0.6 });
gsap.set(ring, { autoAlpha: 0, scale: 0.5 });
gsap.set(copyB, { autoAlpha: 0, y: 26 });

const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });

// Full blackout over the old page.
tl.to(viewA, { autoAlpha: 0, duration: 0.42, ease: 'power1.out' }, 0);

// The tape route ignites one mark at a time and holds, lit, across the dark.
marks.forEach((mark, index) => {
  const at = FIRST_AT + index * STEP;
  tl.to(mark, { opacity: 1, duration: 0.09, ease: 'power1.in' }, at);
  tl.to(mark.querySelector('.glow'), { scale: 1, duration: 0.3, ease: 'back.out(2.2)' }, at);
});
tl.to(marks, { opacity: 0, duration: 0.34, ease: 'power1.in' }, HOLD_LIT);

// The last mark lands where the new page ignites: a ring of tape light, then the page.
tl.to(ring, { autoAlpha: 1, scale: 1.25, duration: 0.4, ease: 'power2.out' }, BLOOM_AT)
  .to(ring, { autoAlpha: 0, duration: 0.2, ease: 'power1.in' }, BLOOM_AT + 0.32);
tl.to(viewB, { autoAlpha: 1, duration: 0.3, ease: 'power1.out' }, BLOOM_AT + 0.05);
tl.to(copyB, { autoAlpha: 1, y: 0, duration: 0.28, stagger: 0.045, ease: 'power2.out' }, BLOOM_AT + 0.08);

document.querySelector('[data-walk]').addEventListener('click', () => {
  tl.timeScale(1);
  tl.play(0);
});
document.querySelector('[data-rewalk]').addEventListener('click', () => {
  tl.timeScale(1.9);
  tl.reverse();
});
