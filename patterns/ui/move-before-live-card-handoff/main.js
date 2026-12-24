/**
 * Element.moveBefore() card handoff.
 *
 * Pressing Finish moves the soak-test card from In progress to Done with
 * Element.moveBefore(), which relocates the node without detaching it, so the
 * running stopwatch, the soak progress bar and the pulsing chip keep their state
 * across the flight (a plain appendChild restarts them). The card is animated
 * FLIP-style across the move so the handoff reads as a move, not a jump.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_AT = 10.5;       // seconds already on the stopwatch when the page opens
const ESTIMATE = 30;         // seconds of soak test the progress bar spans
const SLIDE_DURATION = 2.0;  // seconds the card takes to fly between the columns
const CARD_GAP = 14;         // gap between cards the done column opens up
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const finishBtn = document.querySelector('[data-finish]');
const timerEl = document.querySelector('[data-timer]');
const fillEl = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');
const progressList = document.querySelector('[data-list-progress]');
const doneList = document.querySelector('[data-list-done]');
const progressCount = document.querySelector('[data-count-progress]');
const doneCount = document.querySelector('[data-count-done]');

// The stopwatch is one wall clock; the chip, the bar and the percentage all read from it,
// so they can never disagree.
const t0 = performance.now();
let shown = -1;

function tickClock() {
  const elapsed = START_AT + (performance.now() - t0) / 1000;
  const whole = Math.floor(elapsed);
  if (whole === shown) return;
  shown = whole;
  timerEl.textContent = `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
  const pct = Math.min(100, Math.round((elapsed / ESTIMATE) * 100));
  pctEl.textContent = `${pct}%`;
  fillEl.style.width = `${pct}%`;
}
setInterval(tickClock, 200);
tickClock();

let moved = false;
finishBtn.addEventListener('click', () => {
  if (moved) return;
  moved = true;

  const first = hero.getBoundingClientRect();
  const reference = doneList.firstElementChild;
  if (typeof hero.moveBefore === 'function' && reference) {
    doneList.moveBefore(hero, reference);
  } else {
    doneList.insertBefore(hero, reference);
  }
  progressCount.textContent = String(progressList.children.length);
  doneCount.textContent = String(doneList.children.length);

  const last = hero.getBoundingClientRect();
  finishBtn.disabled = true;
  finishBtn.textContent = 'Moving…';
  hero.classList.add('flying');

  // Open the top Done slot: the seated cards slide down as the card flies in.
  const shifted = [...doneList.children].filter((card) => card !== hero);
  gsap.from(shifted, { y: -(hero.offsetHeight + CARD_GAP), duration: SLIDE_DURATION, ease: 'power2.inOut' });
  gsap.from(hero, {
    x: first.left - last.left,
    y: first.top - last.top,
    duration: SLIDE_DURATION,
    ease: 'power2.inOut',
    onComplete() {
      hero.classList.remove('flying');
      finishBtn.textContent = 'Finished ✓';
    },
  });
});
