/**
 * Promptbook cue marks. A stage manager's calling script runs itself on a clock: the cue
 * line takes its marker highlight, the STANDBY stamp slams down beside it, the page turns
 * on the line to follow the script, and GO lands where the next page's cue waits. The whole
 * sequence is one GSAP timeline seeked by a wall clock, so every frame is a pure function
 * of time and the loop resets cleanly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STANDBY_AT = 2.2; // seconds: STANDBY stamp falls, cue line takes its marker
const MARK_DUR = 0.35; // seconds the marker takes to sweep the line
const TURN_AT = 3.28; // seconds: the page turns on the line
const TURN_DUR = 0.5; // seconds the turn takes
const GO_AT = 3.85; // seconds: GO lands on the next page's cue line
const NEXT_AT = 9.2; // seconds: the next cue's standby, late in the hold
const FADE_AT = 10.4; // seconds: the scene fades before the loop restarts
const LOOP = 11.0; // seconds, full cycle
// ---------------------------------------------------------------------------------------------

const page24 = document.querySelector('[data-page24]');
const mark = document.querySelector('[data-mark]');
const mark2 = document.querySelector('[data-mark2]');
const stampStandby = document.querySelector('[data-stamp-standby]');
const stampGo = document.querySelector('[data-stamp-go]');
const stampNext = document.querySelector('[data-stamp-next]');
const tick = document.querySelector('[data-tick]');
const lamp = document.querySelector('[data-lamp]');
const clockEl = document.querySelector('[data-clock]');

const tl = gsap.timeline({ paused: true });

// Standby: the cue line takes its marker, the stamp falls, the LX 12 lamp warms amber.
tl.fromTo(mark, { width: '0%' }, { width: '106%', duration: MARK_DUR, ease: 'none', immediateRender: false }, STANDBY_AT + 0.04);
tl.fromTo(stampStandby, { opacity: 0, scale: 1.55, rotation: 3 }, { opacity: 1, scale: 1, rotation: -7, duration: 0.26, ease: 'power4.in', immediateRender: false }, STANDBY_AT);
tl.to(lamp, { backgroundColor: '#e2a23c', boxShadow: '0 0 18px 6px rgba(226, 162, 60, 0.42)', duration: 0.22 }, STANDBY_AT + 0.05);

// The page turns on the line; GO lands where the next page's cue waits, the lamp goes red.
tl.to(page24, { rotationY: -180, duration: TURN_DUR, ease: 'power2.inOut' }, TURN_AT);
tl.fromTo(stampGo, { opacity: 0, scale: 1.7, rotation: 5 }, { opacity: 1, scale: 1, rotation: -6, duration: 0.2, ease: 'power4.in', immediateRender: false }, GO_AT);
tl.fromTo(tick, { opacity: 0 }, { opacity: 1, duration: 0.15, immediateRender: false }, GO_AT + 0.08);
tl.to(lamp, { backgroundColor: '#d0492e', boxShadow: '0 0 24px 9px rgba(208, 73, 46, 0.5)', duration: 0.22 }, GO_AT);

// Late in the hold the next cue stands by, then the scene fades and the loop restarts.
tl.fromTo(mark2, { width: '0%' }, { width: '106%', duration: 0.3, ease: 'none', immediateRender: false }, NEXT_AT + 0.04);
tl.fromTo(stampNext, { opacity: 0, scale: 1.5, rotation: 4 }, { opacity: 1, scale: 1, rotation: -8, duration: 0.24, ease: 'power4.in', immediateRender: false }, NEXT_AT);
tl.to('.room', { opacity: 0, duration: 0.45, ease: 'power1.in' }, FADE_AT);

let t0 = -1;
function frame(now) {
  if (t0 < 0) t0 = now;
  const t = ((now - t0) / 1000) % LOOP;
  tl.time(t);
  clockEl.textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  requestAnimationFrame(frame);
}

tl.time(0);
requestAnimationFrame(frame);
