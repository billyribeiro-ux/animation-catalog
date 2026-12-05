/**
 * Read-receipt draw. Outgoing messages arrive with a clock, the sent tick draws in as a
 * stroke, the second tick joins it, and once the recipient "views" the message both ticks
 * pop and turn blue. The whole transcript is one looping timeline, warm-started so the
 * conversation is already underway when the page opens.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLOCK_TO_SENT = 0.9; // seconds after arrival when the clock swaps to a drawing tick
const DRAW = 0.32; // seconds for one tick stroke to draw
const SENT_GAP = 0.65; // seconds between the first and second tick
const READ_AT = 2.3; // seconds after arrival when the receipt turns blue
const READ_POP = 1.35; // scale of the pop when the message is read
const GREY = '#8696a0';
const BLUE = '#53bdeb';
const CYCLE_HOLD = 1.1; // quiet seconds with everything read before the fade
const FADE = 0.5; // seconds the list takes to fade before the loop restarts
const WARM_START = 3.4; // seconds into the loop when the page opens
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const actors = [...document.querySelectorAll('[data-seq]')].map((bubble) => {
  const ticks = bubble.querySelector('.ticks');
  const paths = [...ticks.querySelectorAll('path')];
  const lengths = paths.map((path) => path.getTotalLength());
  paths.forEach((path, i) => {
    path.style.strokeDasharray = String(lengths[i]);
    path.style.strokeDashoffset = String(lengths[i]);
  });
  gsap.set(ticks, { transformOrigin: '50% 55%', autoAlpha: 0 });
  return { bubble, ticks, clock: bubble.querySelector('.clockIco'), paths, lengths };
});

const tl = gsap.timeline({ repeat: -1 });

actors.forEach((a) => {
  // States at the top of every loop: bubble parked, clock showing, both ticks undrawn.
  tl.set(a.bubble, { autoAlpha: 0, yPercent: 24, scale: 0.94 }, 0);
  tl.set(a.clock, { autoAlpha: 1, scale: 1 }, 0);
  tl.set(a.ticks, { autoAlpha: 0, color: GREY, scale: 1 }, 0);
  tl.set(a.paths, { strokeDashoffset: (i) => a.lengths[i] }, 0);
});

const schedule = (a, at) => {
  tl.to(a.bubble, { autoAlpha: 1, yPercent: 0, scale: 1, duration: 0.5, ease: 'back.out(1.6)' }, at);
  tl.to(a.clock, { autoAlpha: 0, scale: 0.4, duration: 0.25, ease: 'power2.in' }, at + CLOCK_TO_SENT);
  tl.set(a.ticks, { autoAlpha: 1 }, at + CLOCK_TO_SENT + 0.05);
  tl.to(a.paths[0], { strokeDashoffset: 0, duration: DRAW, ease: 'power2.out' }, at + CLOCK_TO_SENT + 0.08);
  tl.to(a.paths[1], { strokeDashoffset: 0, duration: DRAW, ease: 'power2.out' }, at + CLOCK_TO_SENT + 0.08 + SENT_GAP);
  tl.to(a.ticks, { color: BLUE, duration: 0.3 }, at + READ_AT);
  tl.fromTo(
    a.ticks,
    { scale: 1 },
    { scale: READ_POP, duration: 0.16, ease: 'power2.out', yoyo: true, repeat: 1 },
    at + READ_AT
  );
};

schedule(actors[0], 0.3);
schedule(actors[1], 3.4);
schedule(actors[2], 6.5);

tl.to(list, { autoAlpha: 0, duration: FADE, ease: 'power2.in' }, 9.9);
tl.set(list, { autoAlpha: 1 }, 9.9 + FADE + CYCLE_HOLD * 0.4);

tl.time(WARM_START);
