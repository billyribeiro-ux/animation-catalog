/**
 * Corner-shape morph row. All shaping is CSS: a hovered frame transitions its corners into a
 * squircle, its neighbours scoop the corners on the side facing it, and a pointer resting in a
 * gap scoops both facing sides at once — corner-shape superellipse() transitions, no script
 * measures any geometry. This script only runs the idle parade: a time-driven rehearsal of the
 * pass (classes toggled on a timer), which hands over to the real pointer the moment it enters
 * the strip and restarts once the strip has been idle again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PARADE_STEPS = [
  // element id that takes the pointer state, then how long it holds, in ms
  ['frame-01', 3400],
  ['gap-a', 950],
  ['frame-02', 1300],
  ['gap-b', 950],
  ['frame-03', 1300],
  ['gap-c', 950],
  ['frame-04', 1800],
  ['', 1500], // everyone at rest before the pass repeats
];
const RESUME_DELAY_MS = 1400; // idle time after the pointer leaves before the parade restarts
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('.strip');
let timer = 0;
let resumeTimer = 0;
let step = 0;

function clearLive() {
  document.querySelectorAll('.is-live').forEach((el) => el.classList.remove('is-live'));
}

function playStep() {
  clearLive();
  const [id, hold] = PARADE_STEPS[step];
  if (id) document.getElementById(id).classList.add('is-live');
  step = (step + 1) % PARADE_STEPS.length;
  timer = window.setTimeout(playStep, hold);
}

function pauseParade() {
  window.clearTimeout(timer);
  clearLive();
}

strip.addEventListener('pointerenter', () => {
  window.clearTimeout(resumeTimer);
  pauseParade();
});
strip.addEventListener('pointerleave', () => {
  pauseParade();
  window.clearTimeout(resumeTimer);
  resumeTimer = window.setTimeout(() => {
    step = 0;
    playStep();
  }, RESUME_DELAY_MS);
});

playStep();
