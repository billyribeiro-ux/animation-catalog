/**
 * Hourglass loader: the top bulb drains through the neck while a pile builds below, the stream
 * stops, the glass turns over and the sand settles back into the new top bulb.
 *
 * One number (how far the sand has run) draws everything: the top surface is the bulb shape
 * clipped to a rectangle that slides down, and the pile is a path rebuilt from that number.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAIN = 3.4; // seconds for the top bulb to empty
const PAUSE = 0.35; // seconds the empty glass rests before turning over
const FLIP = 1; // seconds for the glass to turn over
const FLIP_EASE = 'power2.inOut'; // curve of the turn-over
const TOP = 46; // y of the sand surface in the top bulb when full (SVG units)
const NECK = 85; // y of the neck the sand runs through
const FLOOR = 154; // y of the floor the pile builds on
const PILE_HEIGHT = 40; // how high the pile peaks once all the sand is down
const PILE_EDGE = 14; // pile height at its outer edges once full
const PILE_NARROW = 8; // half-width of the pile's base when it starts
const PILE_WIDE = 28; // half-width of the pile's base once full
const DAYS = 5; // days of timers to summarise, counted off as the sand runs
// ---------------------------------------------------------------------------------------------

const glass = document.querySelector('[data-hourglass]');
const clip = document.querySelector('[data-clip]');
const pile = document.querySelector('[data-pile]');
const stream = document.querySelector('[data-stream]');
const days = document.querySelector('[data-days]');
const calendar = document.querySelector('[data-calendar]');
const ORIGIN = '60 85'; // the pivot the glass turns around, in SVG units

// November 2026 starts on a Sunday and has 30 days; the 28th is today.
const lead = new Date(2026, 10, 1).getDay();
const length = new Date(2026, 11, 0).getDate();
calendar.innerHTML =
  '<span></span>'.repeat(lead) +
  Array.from({ length }, (_, day) => `<span${day === 27 ? ' class="is-today"' : ''}>${day + 1}</span>`).join('');

const state = { run: 0 };
const render = () => {
  const run = state.run;
  const surface = TOP + (NECK - TOP) * run;
  const peak = FLOOR - PILE_HEIGHT * run;
  const edge = FLOOR - PILE_EDGE * run;
  const half = PILE_NARROW + (PILE_WIDE - PILE_NARROW) * run;
  clip.setAttribute('y', surface.toFixed(2));
  clip.setAttribute('height', (NECK - surface).toFixed(2));
  pile.setAttribute('d', `M${60 - half} ${FLOOR}L${60 - half} ${edge}L55 ${peak}L65 ${peak}L${60 + half} ${edge}L${60 + half} ${FLOOR}Z`);
  stream.setAttribute('y2', peak.toFixed(2));
  days.textContent = Math.min(DAYS, 1 + Math.floor(run * DAYS));
};
render();

// Grains keep falling down the stream while the glass is the right way up.
gsap.to(stream, { strokeDashoffset: -12, duration: 0.3, ease: 'none', repeat: -1 });

gsap
  .timeline({ repeat: -1 })
  .to(state, { run: 1, duration: DRAIN, ease: 'sine.inOut', onUpdate: render })
  .to(stream, { opacity: 0, duration: 0.15 })
  .addLabel('flip', `+=${PAUSE}`)
  .to(glass, { rotation: 180, duration: FLIP, ease: FLIP_EASE, svgOrigin: ORIGIN }, 'flip')
  // Once the glass is past upright, the sand settles into what is now the top bulb.
  .to(state, { run: 0, duration: FLIP / 2, ease: 'power1.inOut', onUpdate: render }, `flip+=${FLIP / 2}`)
  .set(stream, { opacity: 1 }, `flip+=${FLIP}`)
  // 180 degrees looks the same as 0, so the next turn can start from a clean rotation.
  .set(glass, { rotation: 0, svgOrigin: ORIGIN }, 0);
