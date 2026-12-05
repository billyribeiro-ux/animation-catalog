/**
 * Read-receipt draw. Outgoing messages arrive with a clock, the sent tick draws in as a
 * stroke, the second tick joins it, and once the recipient "views" the message both ticks
 * pop and turn blue while the whole bubble pulses. One looping timeline drives the cycle;
 * messages land about a second and a half apart so the thread is always mid-event.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTRANCE = 0.55; // seconds a bubble takes to pop in
const CLOCK_TO_SENT = 0.85; // seconds after arrival when the clock swaps to a drawing tick
const DRAW = 0.3; // seconds for one tick stroke to draw
const SENT_GAP = 0.6; // seconds between the first and second tick
const READ_AT = 2.2; // seconds after arrival when the receipt turns blue
const READ_POP = 1.07; // how far the whole bubble pulses when the message is read
const GREY = '#8696a0';
const BLUE = '#53bdeb';
const READ_FLASH = '#0f8f74'; // brighter teal the bubble flashes when read
const CYCLE_HOLD = 0.65; // quiet seconds with everything read before the fade
const FADE = 0.5; // seconds the list takes to fade before the loop restarts
const WARM_START = 0.25; // seconds into the loop when the page opens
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
  tl.set(a.bubble, { autoAlpha: 0, yPercent: 60, scale: 0.9, backgroundColor: '#005c4b' }, 0);
  tl.set(a.clock, { autoAlpha: 1, scale: 1 }, 0);
  tl.set(a.ticks, { autoAlpha: 0, color: GREY, scale: 1 }, 0);
  tl.set(a.paths, { strokeDashoffset: (i) => a.lengths[i] }, 0);
});

const schedule = (a, at) => {
  tl.to(a.bubble, { autoAlpha: 1, yPercent: 0, scale: 1, duration: ENTRANCE, ease: 'back.out(1.5)' }, at);
  tl.to(a.clock, { autoAlpha: 0, scale: 0.4, duration: 0.22, ease: 'power2.in' }, at + CLOCK_TO_SENT);
  tl.set(a.ticks, { autoAlpha: 1 }, at + CLOCK_TO_SENT + 0.04);
  tl.to(a.paths[0], { strokeDashoffset: 0, duration: DRAW, ease: 'power2.out' }, at + CLOCK_TO_SENT + 0.06);
  tl.to(a.paths[1], { strokeDashoffset: 0, duration: DRAW, ease: 'power2.out' }, at + CLOCK_TO_SENT + 0.06 + SENT_GAP);
  tl.to(a.ticks, { color: BLUE, duration: 0.28 }, at + READ_AT);
  tl.to(a.bubble, { backgroundColor: READ_FLASH, duration: 0.16, yoyo: true, repeat: 1 }, at + READ_AT);
  tl.fromTo(
    a.bubble,
    { scale: 1 },
    { scale: READ_POP, duration: 0.16, ease: 'power2.out', yoyo: true, repeat: 1 },
    at + READ_AT
  );
};

schedule(actors[0], 0.15);
schedule(actors[1], 1.8);
schedule(actors[2], 3.45);

tl.to(list, { autoAlpha: 0, duration: FADE, ease: 'power2.in' }, 6.6);
tl.set(list, { autoAlpha: 1 }, 6.6 + FADE + CYCLE_HOLD * 0.4);

tl.time(WARM_START);
