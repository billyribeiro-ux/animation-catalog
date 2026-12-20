/**
 * Andon station stop. One press on the stop paddle runs a fixed sequence: the paddle slams
 * down, the tower's green lens dies and the red lens wakes, the pace lamp drops to amber as
 * its readout falls, and the supervisor board flags the station's cell red until a foreman
 * clears it. State classes on <body> let CSS hold every lamp and pulse.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLAM_S = 0.26;  // seconds the paddle takes to slam down
const RED_AT = 0.14;  // seconds after the slam starts when the tower turns red
const PACE_AT = 0.6;  // seconds after the slam when the pace lamp drops to amber
const BOARD_AT = 1.7; // seconds after the slam when the supervisor board flags the cell
const HELD_PCT = 40;  // pace readout while the line is held
const PULSE_S = 1.6;  // seconds per warning pulse once the line is held
// ----------------------------------------------------------------------------------------------

const STATIONS = 8;
const HELD_NO = 7; // this machine is ST-07

document.documentElement.style.setProperty('--pulse', PULSE_S + 's');

const cellsEl = document.querySelector('[data-cells]');
for (let i = 1; i <= STATIONS; i++) {
  const cell = document.createElement('div');
  cell.className = 'cell' + (i === HELD_NO ? ' mine' : '');
  cell.innerHTML = `<b>ST-${String(i).padStart(2, '0')}</b>` +
    '<span class="crow"><i class="dot"></i><span class="st">RUN</span></span>';
  cellsEl.appendChild(cell);
}
const heldCell = cellsEl.querySelector('.mine');

const statusEl = document.querySelector('[data-status]');
const paceEl = document.querySelector('[data-pace]');
const heldEl = document.querySelector('[data-held]');
const lineEl = document.querySelector('[data-line]');

let stopped = false;
const tl = gsap.timeline({ paused: true });

// The paddle slams and the cabinet shudders.
tl.to('.paddle-arm', { rotation: 50, duration: SLAM_S, ease: 'power4.in' }, 0);
tl.to('.machine', { keyframes: [{ x: 4 }, { x: -3 }, { x: 2 }, { x: 0 }], duration: 0.3, ease: 'power1.out' }, SLAM_S * 0.7);

// Tower: green dies, red wakes; the station plate says who holds it.
tl.call(() => document.body.classList.add('stopped'), null, RED_AT);
tl.call(() => { statusEl.textContent = 'HELD BY OPERATOR'; statusEl.classList.add('alert'); }, null, RED_AT + 0.18);

// The pace lamp drops and its readout follows.
tl.call(() => document.body.classList.add('pace-slow'), null, PACE_AT);
tl.call(() => { paceEl.textContent = HELD_PCT + '%'; }, null, PACE_AT + 0.06);

// The supervisor board flags the cell.
tl.call(() => heldCell.classList.add('held'), null, BOARD_AT);
tl.call(() => { heldCell.querySelector('.st').textContent = 'HELD'; }, null, BOARD_AT + 0.08);
tl.call(() => { heldEl.textContent = 'HELD 1'; heldEl.classList.add('on'); }, null, BOARD_AT + 0.14);
tl.call(() => { lineEl.textContent = 'LINE 3 · HELD AT ST-07 — FOREMAN PAGED'; lineEl.classList.add('alert'); }, null, BOARD_AT + 0.2);

document.querySelector('.paddle-hit').addEventListener('click', () => {
  if (stopped) return;
  stopped = true;
  document.body.classList.add('latched');
  tl.play(0);
});
