/**
 * Live status badge. The red dot throws two concentric radar pings that expand and fade;
 * around it a match clock ticks in real time, a commentary line rotates, and a results
 * ticker scrolls along the bottom of the broadcast page. All motion is CSS; the script
 * only feeds text.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CLOCK_START = 67 * 60 + 12; // match seconds when the page opens
const EVENT_GAP = 6.5;            // seconds between commentary swaps
const PING_PERIOD = 2.1;          // seconds one radar ring takes to expand and fade (CSS)
const TICKER_SPEED = 28;          // seconds for one pass of the results ticker (CSS)
// ---------------------------------------------------------------------------------------------

const EVENTS = [
  "Saka curls one just wide of the far post",
  "Palmer's free kick clips the top of the wall",
  "Rice wins it back and drives through midfield",
  "Colwill booked for a late challenge on Martinelli",
  "Double change for Chelsea — Nkunku and Mudryk on",
  "Four minutes added on at the Emirates",
];

const clockEl = document.querySelector('[data-clock]');
const eventEl = document.querySelector('[data-event]');

let seconds = CLOCK_START;
let eventIndex = 0;

setInterval(() => {
  seconds += 1;
  clockEl.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}, 1000);

setInterval(() => {
  eventEl.classList.add('out');
  setTimeout(() => {
    eventIndex = (eventIndex + 1) % EVENTS.length;
    eventEl.textContent = EVENTS[eventIndex];
    eventEl.classList.remove('out');
  }, 320);
}, EVENT_GAP * 1000);
