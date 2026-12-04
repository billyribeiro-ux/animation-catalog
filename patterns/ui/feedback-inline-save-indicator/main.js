/**
 * Inline save indicator. A header chip cycles cleanly through three states of a document's
 * life — Editing, Saving, Saved — swapping its icon and label with a short slide-through
 * transition while the pill retints. Each state keeps its own small living detail: a pulsing
 * amber dot and a blinking caret while editing, a spinner, staggered dots and a sheen sweep
 * while saving, a softly glowing check while saved. A delayed-call loop drives the cycle.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EDIT_HOLD = 1.5; // seconds spent in Editing
const SAVE_HOLD = 1.55; // seconds spent in Saving
const SAVED_HOLD = 1.95; // seconds spent in Saved
const OUT_TIME = 0.16; // seconds for the outgoing icon/label to leave
const IN_TIME = 0.22; // seconds for the incoming icon/label to arrive
// ---------------------------------------------------------------------------------------------

const chip = document.querySelector('[data-status]');
const icon = document.querySelector('[data-icon]');
const label = document.querySelector('[data-label]');
const iconMove = chip.querySelector('.icon-move') || icon;
const labelMove = chip.querySelector('.label-move');

const ICONS = {
  editing: '<span class="dot"></span>',
  saving:
    '<svg class="spin" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="6.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="27 14"/></svg>',
  saved:
    '<svg class="check" viewBox="0 0 18 18" fill="none"><path d="M4.5 9.5 8 13l5.5-6.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

const STATES = [
  { key: 'editing', label: 'Editing', hold: EDIT_HOLD },
  { key: 'saving', label: 'Saving', hold: SAVE_HOLD },
  { key: 'saved', label: 'Saved', hold: SAVED_HOLD },
];

let index = 0;
let swap = null;

function setState(state) {
  if (swap) swap.kill();
  chip.dataset.state = state.key;
  swap = gsap
    .timeline()
    .to([iconMove, labelMove], { y: -7, autoAlpha: 0, duration: OUT_TIME, ease: 'power2.in' }, 0)
    .add(() => {
      icon.innerHTML = ICONS[state.key];
      label.textContent = state.label;
    })
    .fromTo(
      [iconMove, labelMove],
      { y: 8, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: IN_TIME, ease: 'power2.out' }
    );
}

function loop() {
  const state = STATES[index];
  setState(state);
  index = (index + 1) % STATES.length;
  gsap.delayedCall(state.hold, loop);
}

loop();
