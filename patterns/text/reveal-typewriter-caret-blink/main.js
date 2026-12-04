/**
 * Terminal typewriter with a block caret. The headline types out character by
 * character under a solid caret; the caret then hands off to a command line and
 * becomes a crisp blinker at rest. A linking spinner and a tenth-of-a-second
 * clock keep the console alive after the transcript ends. Every character on
 * screen is a pure function of the elapsed time, so the page warms up, seeks
 * and replays without carrying state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const T0 = 0.45; // seconds before the headline starts typing
const HEAD = 'COMPILE. TEST. SHIP.'; // the headline the console types out
const HEAD_CPS = 11; // headline characters per second
const GAP = 0.5; // pause between the headline and the command line
const CMD = 'forge deploy --edge --yes'; // the command that follows
const CMD_CPS = 22; // command characters per second
const BLINK = 0.53; // seconds the resting caret stays on, then off
const SPIN = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'; // braille spinner frames
const SPIN_EVERY = 0.12; // seconds per spinner frame
// ---------------------------------------------------------------------------------------------

const typedHead = document.querySelector('[data-typed-head]');
const typedCmd = document.querySelector('[data-typed-cmd]');
const caretHead = document.querySelector('[data-caret-head]');
const caretCmd = document.querySelector('[data-caret-cmd]');
const status = document.querySelector('[data-status]');
const spin = document.querySelector('[data-spin]');
const clock = document.querySelector('[data-clock]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const headDur = HEAD.length / HEAD_CPS;
const cmdAt = T0 + headDur + GAP;
const DONE = cmdAt + CMD.length / CMD_CPS;

caretHead.style.animationDuration = `${BLINK * 2}s`;
caretCmd.style.animationDuration = `${BLINK * 2}s`;

const two = (value) => String(value).padStart(2, '0');

function render(t) {
  const headCount = Math.max(0, Math.min(HEAD.length, Math.floor((t - T0) * HEAD_CPS)));
  const cmdCount = Math.max(0, Math.min(CMD.length, Math.floor((t - cmdAt) * CMD_CPS)));
  typedHead.textContent = HEAD.slice(0, headCount);
  typedCmd.textContent = CMD.slice(0, cmdCount);

  const typingHead = t >= T0 && t < T0 + headDur;
  const typingCmd = t >= cmdAt && t < DONE;
  caretHead.classList.toggle('solid', typingHead);
  caretHead.classList.toggle('off', t >= cmdAt);
  caretCmd.classList.toggle('solid', typingCmd);
  caretCmd.classList.toggle('off', t < cmdAt);

  status.classList.toggle('on', t >= DONE + 0.15);
  spin.textContent = SPIN[Math.floor(t / SPIN_EVERY) % SPIN.length];

  const mm = Math.floor(t / 60);
  const ss = Math.floor(t % 60);
  const tenth = Math.floor((t * 10) % 10);
  clock.textContent = `${two(mm)}:${two(ss)}.${tenth}`;
}

if (reduced) {
  render(DONE + 30);
} else {
  const frame = (now) => {
    render(now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
