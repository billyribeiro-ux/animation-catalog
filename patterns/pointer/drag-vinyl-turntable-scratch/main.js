/**
 * Vinyl turntable scratch. While the platter is held, each pointer move adds a
 * rotation proportional to the horizontal drag — the record is under your hand,
 * forward or backward — and the smoothed angular velocity survives the grip.
 * A still hand stops the record. On release the motor spools the platter back
 * to 33⅓ with a slow exponential, so a scratch always resolves into a steady
 * spin. The deck stays cued (tonearm up, platter still) until the first grab.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SCRATCH_GAIN = 0.012; // rad of platter rotation per px of drag
const MOTOR_RPM = 33.333;   // idle speed the motor returns to
const SPOOL = 0.8;          // time-constant of the motor spool-up, seconds
const GRIP_DECAY = 12;      // how fast a still hand stops the platter (1/s)
const FLUTTER = 0.008;      // belt flutter around the motor speed
// ---------------------------------------------------------------------------------------------

const platter = document.querySelector('[data-platter]');
const spin = document.querySelector('[data-spin]');
const arm = document.querySelector('[data-arm]');
const rpmOut = document.querySelector('[data-rpm]');
const modeOut = document.querySelector('[data-mode]');
const strobes = [...document.querySelectorAll('[data-strobe]')];

const MOTOR = (MOTOR_RPM * Math.PI * 2) / 60; // rad/s
let angle = 0;
let vel = 0;
let motorOn = false;
let held = false;
let lastMoveAt = 0;
let lastT = 0;
let lastRpmText = '';
let lastModeText = '';
let lastStrobe = '';

function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

platter.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  held = true;
  vel = 0;
  lastT = event.timeStamp;
  lastMoveAt = event.timeStamp;
  platter.classList.add('is-held');
  if (!motorOn) {
    motorOn = true;
    arm.classList.add('is-down');
  }
  setText(modeOut, 'scratch');
});

window.addEventListener('pointermove', (event) => {
  if (!held) return;
  const dt = Math.max(0.004, (event.timeStamp - lastT) / 1000);
  lastT = event.timeStamp;
  lastMoveAt = event.timeStamp;
  const delta = event.movementX !== undefined ? event.movementX : 0;
  const da = delta * SCRATCH_GAIN;
  angle += da;
  const inst = da / dt;
  vel += (inst - vel) * 0.5;
});

function endDrag() {
  if (!held) return;
  held = false;
  platter.classList.remove('is-held');
}
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);
window.addEventListener('blur', endDrag);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  let modeText = 'cued';

  if (motorOn) {
    if (held) {
      // A hand that has stopped moving holds the record still.
      if (now - lastMoveAt > 90) vel *= Math.exp(-GRIP_DECAY * dt);
      angle += vel * dt;
      modeText = 'scratch';
    } else {
      const target = MOTOR * (1 + FLUTTER * Math.sin(now * 0.009));
      vel += (target - vel) * (1 - Math.exp(-dt / SPOOL));
      angle += vel * dt;
      modeText = Math.abs(vel - MOTOR) < 0.25 ? 'lock · 33⅓' : 'spooling';
    }
  }

  spin.style.transform = `rotate(${((angle * 180) / Math.PI).toFixed(2)}deg)`;

  const rpm = (vel * 60) / (Math.PI * 2);
  const rpmText = `${rpm < -0.05 ? '−' : rpm > 0.05 ? '+' : ''}${Math.abs(rpm).toFixed(1)}`;
  if (rpmText !== lastRpmText) {
    setText(rpmOut, rpmText);
    lastRpmText = rpmText;
  }
  if (modeText !== lastModeText) {
    setText(modeOut, modeText);
    lastModeText = modeText;
  }

  // Strobe lamps pulse against the platter angle, like a real deck's dots.
  const level = (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(angle * 3))).toFixed(2);
  if (level !== lastStrobe) {
    for (const lamp of strobes) lamp.style.opacity = level;
    lastStrobe = level;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
