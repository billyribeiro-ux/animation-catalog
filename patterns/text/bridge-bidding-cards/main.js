/**
 * A bridge auction dealt in bidding-box cards. Every card's position is a pure function of
 * the clock: calls slide face-up from their seat into a shared four-column ladder, the turn
 * lamp steps round the table, and after three passes a contract plate settles. The loop can
 * be seeked or restarted without keeping any state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const T_FIRST_CALL = 1.05; // seconds in when North makes the opening call
const CADENCE = 0.27; // seconds between successive calls
const TRAVEL = 0.3; // seconds one card spends in flight
const PLATE_AT = 3.88; // seconds in when the contract plate slides up
const PLATE_DUR = 0.3; // seconds the plate takes to settle
const HOLD = 3.22; // seconds the settled contract holds before the fade
const FADE = 0.75; // seconds the table fades out before the loop restarts
const LOOP = 8.6; // seconds of the full cycle
const COLS = [532, 628, 724, 820]; // ladder column centres, one per seat
const ROWS = [196, 348, 500]; // ladder row tops — three rows so all ten calls fit between the seat labels
const SEAT_SRC = [
  [640, 186], // north
  [1152, 428], // east
  [640, 640], // south
  [128, 428], // west
];
// ---------------------------------------------------------------------------------------------

// A legal auction: N 1NT, E 2H, S X, W 3H, N X, E P, S 3NT, W P, N P, E P — 3NT by South.
const CALLS = [
  { seat: 0, lv: '1', suit: 'NT' },
  { seat: 1, lv: '2', suit: 'H' },
  { seat: 2, dbl: true },
  { seat: 3, lv: '3', suit: 'H' },
  { seat: 0, dbl: true },
  { seat: 1, pass: true },
  { seat: 2, lv: '3', suit: 'NT' },
  { seat: 3, pass: true },
  { seat: 0, pass: true },
  { seat: 1, pass: true },
];

const SUIT_COLOR = { C: '#256d46', D: '#b4531f', H: '#b3342e', S: '#22314e', NT: '#2b2a26' };
const SUIT_SVG = {
  C: '<svg viewBox="0 0 34 40" width="34" height="40"><g fill="COL"><circle cx="17" cy="11" r="7.2"/><circle cx="9.5" cy="22" r="7.2"/><circle cx="24.5" cy="22" r="7.2"/><path d="M13.5 22 H20.5 L18.5 38 H15.5 Z"/></g></svg>',
  D: '<svg viewBox="0 0 34 40" width="34" height="40"><path fill="COL" d="M17 2 L30 20 L17 38 L4 20 Z"/></svg>',
  H: '<svg viewBox="0 0 34 40" width="34" height="40"><path fill="COL" d="M17 37 C7 28 2 21 2 14 C2 7 7 3 12 3 C14.5 3 16.5 4.5 17 6.5 C17.5 4.5 19.5 3 22 3 C27 3 32 7 32 14 C32 21 27 28 17 37 Z"/></svg>',
  S: '<svg viewBox="0 0 34 40" width="34" height="40"><path fill="COL" d="M17 2 C26 11 32 16 32 23 C32 29 28 32 23 32 C20.5 32 18.5 31 17.5 29 L21 38 H13 L16.5 29 C15.5 31 13.5 32 11 32 C6 32 2 29 2 23 C2 16 8 11 17 2 Z"/></svg>',
};

const fx = document.querySelector('.fx');
const plate = document.querySelector('[data-contract]');
const seatEls = [...document.querySelectorAll('.seat')];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOutBack = (u) => {
  const c = 0.6; // gentle overshoot; the flight stays visible for most of the travel
  const x = u - 1;
  return 1 + (c + 1) * (x * x * x) + c * (x * x);
};
const easeOutCubic = (u) => 1 - Math.pow(1 - u, 3);

// Build the ten call cards, each with its flight source and ladder target.
const cards = CALLS.map((call, i) => {
  const el = document.createElement('div');
  el.className = 'card' + (call.pass ? ' pass' : '') + (call.dbl ? ' dbl' : '');
  if (call.pass) {
    el.textContent = 'PASS';
  } else if (call.dbl) {
    el.innerHTML = '<span class="x">X</span><span class="xl">DOUBLE</span>';
  } else {
    const color = SUIT_COLOR[call.suit];
    const mark = call.suit === 'NT' ? '<span class="nt">NT</span>' : SUIT_SVG[call.suit].replaceAll('COL', color);
    el.innerHTML = `<span class="lv">${call.lv}</span>${mark}`;
    const lv = el.querySelector('.lv');
    lv.style.color = color;
    if (call.suit === 'NT') el.querySelector('.nt').style.color = color;
  }
  el.style.zIndex = String(3 + i);
  fx.appendChild(el);
  const col = COLS[call.seat] - 50;
  const rowTop = ROWS[Math.floor(i / 4)];
  return { el, sx: SEAT_SRC[call.seat][0], sy: SEAT_SRC[call.seat][1], tx: col, ty: rowTop, r0: [8, 10, -8, -10][call.seat], at: T_FIRST_CALL + i * CADENCE };
});

let activeSeat = -2;
let t0 = null;
let fontsReady = false;
document.fonts.ready.then(() => {
  fontsReady = true;
});

function render(nowMs) {
  if (t0 === null) {
    if (fontsReady) t0 = nowMs;
  }
  const tt = t0 === null ? 0 : ((nowMs - t0) / 1000) % LOOP;

  for (const card of cards) {
    const u = clamp((tt - card.at) / TRAVEL, 0, 1);
    const e = easeOutBack(u);
    const x = card.sx + (card.tx - card.sx) * e - 50;
    const y = card.sy + (card.ty - card.sy) * e;
    card.el.style.opacity = String(Math.min(1, u * 4));
    card.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(card.r0 * (1 - e)).toFixed(2)}deg) scale(${(0.86 + 0.14 * e).toFixed(3)})`;
  }

  const pu = clamp((tt - PLATE_AT) / PLATE_DUR, 0, 1);
  const pe = easeOutCubic(pu);
  plate.style.opacity = String(pe);
  plate.style.transform = `translateY(${((1 - pe) * 18).toFixed(1)}px)`;

  // The turn lamp steps round the table with the calls, and all lamps rest when it ends.
  const started = tt < T_FIRST_CALL ? 0 : clamp(Math.floor((tt - T_FIRST_CALL) / CADENCE) + 1, 0, CALLS.length);
  const seat = started < CALLS.length ? CALLS[started].seat : -1;
  if (seat !== activeSeat) {
    activeSeat = seat;
    seatEls.forEach((el, i) => el.classList.toggle('on', i === seat));
  }

  const fadeAt = PLATE_AT + PLATE_DUR + HOLD; // the settled contract holds, then the table fades
  fx.style.opacity = String(1 - clamp((tt - fadeAt) / FADE, 0, 1));
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
