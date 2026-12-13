/**
 * Modem lamp-panel handshake. A restored 56k modem runs the full dial-up negotiation on a
 * loop, and every lamp is a pure function of the loop clock: MR holds from power-on, TR
 * bursts when the terminal is ready and again while the carrier retrains, AA and CD blink
 * through dialing, RD and SD storm through carrier training while the case shivers, then
 * CONNECT settles every lamp steady while the link streams data. The bench light drops and
 * the cycle begins again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const T_TR = 1.05; // seconds in: the terminal raises TR
const T_DIAL = 1.45; // seconds in: the modem starts dialing
const T_STORM = 1.9; // seconds in: carrier training, TR/RD/SD burst storm
const T_LOCK = 2.9; // seconds in: carrier locks, CONNECT, all lamps hold steady
const T_DIM = 6.9; // seconds in: the bench light drops before the restart
const LOOP = 7.4; // length of the whole cycle
const SHIVER_FROM = 2.0; // case shiver window, start
const SHIVER_TO = 2.8; // case shiver window, end
// -----------------------------------------------------------------------------------------------

const LAMPS = [
  ['MR', 'ok'],
  ['TR', 'ok'],
  ['AA', 'amb'],
  ['CD', 'car'],
  ['RD', 'ok'],
  ['SD', 'amb'],
  ['HS', 'car'],
];

const wrap = document.querySelector('[data-lamps]');
const els = {};
LAMPS.forEach(([name, kind]) => {
  const lamp = document.createElement('div');
  lamp.className = `lamp ${kind}`;
  lamp.innerHTML = `<span class="dot"><span class="glow"></span></span><span class="tag">${name}</span>`;
  wrap.appendChild(lamp);
  els[name] = lamp.querySelector('.glow');
});

const vfd = document.querySelector('[data-vfd]');
const cursor = document.querySelector('[data-cursor]');
const pip = document.querySelector('[data-pip]');
const status = document.querySelector('[data-link-status]');
const caseEl = document.querySelector('.case');

const frac = (x) => x - Math.floor(x);
const rnd = (i) => frac(Math.sin(i * 12.9898) * 43758.5453);
const burst = (t, hz, duty) => (rnd(Math.floor(t * hz)) < duty ? 1 : 0);

function lampLevel(name, t) {
  if (name === 'MR') return t > 0.08 ? 1 : 0;
  if (name === 'TR') {
    if (t >= T_LOCK) return 1; // raised for good once the session is up
    // Two short bursts when the terminal readies, then it re-raises through the retrain.
    return (t > T_TR + 0.04 && t < T_TR + 0.2) || (t > T_TR + 0.28 && t < T_TR + 0.42)
      || (t > T_STORM + 0.08 && t < T_STORM + 0.24) || (t > T_STORM + 0.32 && t < T_STORM + 0.8)
      ? 1 : 0;
  }
  if (name === 'AA') {
    if (t >= T_LOCK) return 1; // answered: the lamp settles with the rest
    return (t > T_DIAL && t < T_DIAL + 0.15) || (t > T_DIAL + 0.21 && t < T_DIAL + 0.37) ? 1 : 0;
  }
  if (name === 'CD') {
    if (t < T_DIAL + 0.1) return 0;
    if (t < T_STORM) return Math.floor((t - T_DIAL) * 3) % 2 === 0 ? 1 : 0;
    return 1; // carrier found: CD holds through training and the connect
  }
  if (name === 'RD') {
    if (t < T_STORM) return 0;
    if (t < T_LOCK) {
      // Three ordered bursts while the carriers train.
      return (t > T_STORM + 0.04 && t < T_STORM + 0.2) || (t > T_STORM + 0.28 && t < T_STORM + 0.76)
        || (t > T_STORM + 0.82 && t < T_STORM + 0.98)
        ? 1 : 0;
    }
    return 1; // connected: every lamp holds steady
  }
  if (name === 'SD') {
    if (t < T_STORM) return 0;
    if (t < T_LOCK) return burst(t, 12, 0.4);
    return 1;
  }
  if (name === 'HS') return t >= T_LOCK ? 1 : 0;
  return 0;
}

// The loop clock starts once the fonts are ready, matching the capture schedule, so a
// still planned at t seconds lands on the handshake's t-second state.
let boot = null;
document.fonts.ready.then(() => {
  boot = performance.now();
});

function frame(nowMs) {
  const t = boot === null ? 0 : ((((nowMs - boot) / 1000) % LOOP) + LOOP) % LOOP;
  const dim = t > T_DIM ? Math.max(0, 1 - (t - T_DIM) / (LOOP - T_DIM)) : 1;

  for (const [name] of LAMPS) {
    els[name].style.opacity = (lampLevel(name, t) * dim).toFixed(3);
  }

  if (t >= T_LOCK) {
    vfd.textContent = 'CONNECT 57600';
  } else if (t >= T_DIAL) {
    vfd.textContent = `DIALING ${'.'.repeat(1 + (Math.floor(t * 2.5) % 3))}`;
  } else {
    vfd.textContent = '56K READY';
  }
  vfd.style.opacity = dim.toFixed(3);
  cursor.style.opacity = Math.floor(t * 2) % 2 === 0 ? '1' : '0';

  if (t >= T_LOCK) {
    pip.className = 'pip connected';
    status.textContent = 'CONNECT 57600';
  } else if (t >= T_DIAL) {
    pip.className = 'pip negotiating';
    status.textContent = 'NEGOTIATING';
  } else {
    pip.className = 'pip';
    status.textContent = 'STANDBY';
  }

  if (t >= SHIVER_FROM && t <= SHIVER_TO) {
    // The shiver keeps a small offset from rest, so a still caught inside the window
    // always shows the case displaced mid-shiver.
    const k = Math.floor(t * 24);
    caseEl.style.transform = `translate(${(0.7 + rnd(k) * 2.5).toFixed(2)}px, ${((rnd(k + 7) - 0.5) * 2.4).toFixed(2)}px)`;
  } else if (caseEl.style.transform) {
    caseEl.style.transform = '';
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
