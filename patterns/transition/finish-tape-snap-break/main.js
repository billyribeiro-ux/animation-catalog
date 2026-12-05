/**
 * Finish-tape transition. A sagging tape spans the screen; on click a runner dashes across,
 * the tape snaps taut and breaks at the contact point, and both whipped ends pull the next
 * view in from the right with the same elastic energy. A replay control resets the heat.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TAPE_Y = 0.46; // tape height as a fraction of the viewport
const BREAK_X = 0.56; // where the runner hits the tape
const SAG = 30; // px of sag in the tape before the run
const RUN_TIME = 0.62; // seconds of run-up before contact
const WHIP_TIME = 1.15; // seconds of elastic snap in the broken ends
// ---------------------------------------------------------------------------------------------

const svg = document.querySelector('[data-tape]');
const path = document.querySelector('[data-tape-path]');
const runner = document.querySelector('[data-runner]');
const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const rows = gsap.utils.toArray('.board li');
const breakBtn = document.querySelector('[data-break]');
const replayBtn = document.querySelector('[data-replay]');

const state = { sag: 1, vib: 0, whip: 0 };
let tl = null;

function drawTape() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const y = Math.round(h * TAPE_Y);
  const bx = Math.round(w * BREAK_X);
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  if (state.whip <= 0.002) {
    const mid = y + SAG * state.sag + Math.sin(state.vib * 32) * 9 * state.sag;
    path.setAttribute('d', `M 0 ${y} Q ${w / 2} ${mid} ${w} ${y}`);
    path.setAttribute('opacity', '0.95');
    return;
  }
  const k = state.whip;
  const lift = 340 * k;
  const curl = 110 * k;
  path.setAttribute(
    'd',
    `M 0 ${y} Q ${bx * 0.42} ${y - lift * 0.62} ${bx + curl} ${y - lift} ` +
      `M ${w} ${y} Q ${w - (w - bx) * 0.42} ${y - lift * 0.5} ${bx - curl} ${y - lift * 0.78}`
  );
  path.setAttribute('opacity', String(Math.max(0, 0.95 * (1 - Math.max(0, (k - 0.55) / 0.45)))));
}

function reset() {
  if (tl) tl.kill();
  state.sag = 1;
  state.vib = 0;
  state.whip = 0;
  gsap.set(runner, { x: -170, y: window.innerHeight * TAPE_Y - 96, opacity: 0 });
  gsap.set(viewA, { xPercent: 0, autoAlpha: 1 });
  gsap.set(viewB, { xPercent: 103, autoAlpha: 0 });
  gsap.set(rows, { y: 28, autoAlpha: 0 });
  gsap.set('.runner .leg', { rotation: 0 });
  drawTape();
}

function play() {
  reset();
  const w = window.innerWidth;
  const hitX = w * BREAK_X;
  tl = gsap.timeline();
  tl.set(runner, { opacity: 1 }, 0.02)
    .to(runner, { x: hitX, duration: RUN_TIME, ease: 'power2.in' }, 0.02)
    .to('.runner .leg-a', { rotation: 52, duration: 0.13, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0.02)
    .to('.runner .leg-b', { rotation: -52, duration: 0.13, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0.02)
    .to('.runner .streak', { opacity: 0.85, duration: 0.18 }, 0.06)
    .to(state, { sag: 0, duration: 0.28, ease: 'power2.out' }, RUN_TIME)
    .to(state, { vib: 1, duration: 0.28, ease: 'none' }, RUN_TIME)
    .to(runner, { x: w + 180, duration: 0.55, ease: 'power1.out' }, RUN_TIME + 0.04)
    .to('.runner .streak', { opacity: 0, duration: 0.25 }, RUN_TIME + 0.2)
    .to(runner, { opacity: 0, duration: 0.3 }, RUN_TIME + 0.3)
    .to(state, { whip: 1, duration: WHIP_TIME, ease: 'elastic.out(1, 0.5)' }, RUN_TIME + 0.14)
    .to(viewB, { autoAlpha: 1, duration: 0.2, ease: 'none' }, RUN_TIME + 0.12)
    .to(viewB, { xPercent: 0, duration: 1.1, ease: 'power3.out' }, RUN_TIME + 0.12)
    .to(viewA, { xPercent: -22, duration: 1.1, ease: 'power3.out' }, RUN_TIME + 0.12)
    .to(rows, { y: 0, autoAlpha: 1, duration: 0.55, stagger: 0.11, ease: 'power2.out' }, RUN_TIME + 0.8);
}

breakBtn.addEventListener('click', play);
replayBtn.addEventListener('click', play);
window.addEventListener('resize', drawTape);
reset();
gsap.ticker.add(drawTape);
