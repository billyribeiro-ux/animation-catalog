/**
 * Keycap tilt + press. The whole board is one 3D plane that leans toward the pointer; caps
 * near the pointer sink into their wells on a short damped follow, and a click bottoms out
 * the nearest cap. Layout coordinates (offsetLeft/Top) drive the press field so a tilted
 * board never feeds back into its own hit test.
 */

// --- Tunables ---------------------------------------------------------------------------------
const UNIT = 58; // px per key pitch
const GAP = 7; // px between caps
const TILT_X = 11; // max lean toward the pointer, vertical, degrees
const TILT_Y = 13; // max lean toward the pointer, horizontal, degrees
const PRESS_RADIUS = 115; // px: caps within this distance of the pointer start to sink
const PRESS_DEPTH = 5; // px a cap sinks at the pointer
const KICK_DEPTH = 7.5; // px a clicked cap bottoms out
const FOLLOW = 0.14; // fraction of remaining tilt covered each frame
const KEY_FOLLOW = 0.3; // fraction of remaining press covered each frame
// ---------------------------------------------------------------------------------------------

const ROWS = [
  [['esc', 1, 'accent'], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['-', 1], ['=', 1], ['del', 2, 'mod']],
  [['tab', 1.5, 'mod'], ['q', 1], ['w', 1], ['e', 1], ['r', 1], ['t', 1], ['y', 1], ['u', 1], ['i', 1], ['o', 1], ['p', 1], ['[', 1], [']', 1], ['\\', 1.5]],
  [['caps', 1.75, 'mod'], ['a', 1], ['s', 1], ['d', 1], ['f', 1], ['g', 1], ['h', 1], ['j', 1], ['k', 1], ['l', 1], [';', 1], ["'", 1], ['return', 2.25, 'accent']],
  [['shift', 2.25, 'mod'], ['z', 1], ['x', 1], ['c', 1], ['v', 1], ['b', 1], ['n', 1], ['m', 1], [',', 1], ['.', 1], ['/', 1], ['shift', 2.75, 'mod']],
  [['ctrl', 1.25, 'mod'], ['opt', 1.25, 'mod'], ['cmd', 1.25, 'mod'], ['', 6.25], ['cmd', 1.25, 'mod'], ['opt', 1.25, 'mod'], ['fn', 1.25, 'mod'], ['ctrl', 1.25, 'mod']],
];

const kb = document.querySelector('[data-kb]');
const plate = document.querySelector('[data-plate]');
const rxOut = document.querySelector('[data-rx]');
const ryOut = document.querySelector('[data-ry]');
const dpOut = document.querySelector('[data-dp]');

const keys = [];
ROWS.forEach((row) => {
  const rowEl = document.createElement('div');
  rowEl.className = 'row';
  row.forEach(([label, units, cls]) => {
    const key = document.createElement('div');
    key.className = cls ? `key ${cls}` : 'key';
    key.style.width = `${units * UNIT - GAP}px`;
    const cap = document.createElement('span');
    cap.className = 'cap';
    cap.textContent = label;
    key.appendChild(cap);
    rowEl.appendChild(key);
    keys.push({ el: key, x: 0, y: 0, press: 0, kick: 0 });
  });
  plate.appendChild(rowEl);
});

// Key centres in plate coordinates. offsetLeft/Top are layout values, untouched by the 3D
// tilt, so the press field stays stable while the board leans.
function measure() {
  for (const key of keys) {
    key.x = key.el.offsetLeft + key.el.offsetWidth / 2;
    key.y = key.el.offsetTop + key.el.offsetHeight / 2;
  }
}
measure();

let px = window.innerWidth / 2;
let py = window.innerHeight / 2;
let rx = 0;
let ry = 0;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
});

// A click bottoms out the cap nearest the pointer (the gate's hover path never presses).
plate.addEventListener('pointerdown', (event) => {
  const rect = plate.getBoundingClientRect();
  const mx = event.clientX - rect.left;
  const my = event.clientY - rect.top;
  let best = null;
  let bestD = Infinity;
  for (const key of keys) {
    const d = Math.hypot(key.x - mx, key.y - my);
    if (d < bestD) {
      bestD = d;
      best = key;
    }
  }
  if (best && bestD < UNIT * 2.6) best.kick = 1;
});

function frame() {
  const rect = plate.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const trx = clamp(((cy - py) / window.innerHeight) * 36, -TILT_X, TILT_X);
  const trY = clamp(((px - cx) / window.innerWidth) * 38, -TILT_Y, TILT_Y);
  rx += (trx - rx) * FOLLOW;
  ry += (trY - ry) * FOLLOW;
  kb.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;

  const mx = px - rect.left;
  const my = py - rect.top;
  let deepest = 0;
  for (const key of keys) {
    const d = Math.hypot(key.x - mx, key.y - my);
    const field = PRESS_DEPTH * Math.exp(-((d / PRESS_RADIUS) ** 2));
    key.kick *= 0.85;
    const target = Math.max(field, key.kick * KICK_DEPTH);
    key.press += (target - key.press) * KEY_FOLLOW;
    if (key.press > deepest) deepest = key.press;
    key.el.style.setProperty('--p', key.press.toFixed(2));
  }

  rxOut.textContent = `${rx >= 0 ? '+' : '−'}${Math.abs(rx).toFixed(1)}°`;
  ryOut.textContent = `${ry >= 0 ? '+' : '−'}${Math.abs(ry).toFixed(1)}°`;
  dpOut.textContent = (deepest * 0.68).toFixed(1);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', measure);
