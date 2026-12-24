/**
 * Dialog exit choreography. The confirm dialog is a native <dialog> whose exit is CSS-only:
 * dismissing removes [open], the base styles become the sunk, desaturated end-state and the
 * panel transitions toward them while `display` and `overlay` flip discretely only at the
 * end (allow-discrete), keeping the dialog painted for the whole cascade. The draft's tag
 * chips fly back to their editor slots on their own transition delays, and the page dim —
 * a scrim element under the dialog, since a gradient background-image on ::backdrop cannot
 * transition to a flat colour and would snap off at once — holds its dim until every chip
 * has landed, then clears last. @starting-style plays the same choreography in reverse on
 * entry.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SINK_MS = 800; // panel sink duration
const SINK_EASE = 'cubic-bezier(0.5, 0, 0.2, 1)'; // sink curve, fast first then long settle
const SINK_PX = 26; // how far the panel sinks; chip flights are compensated by this
const BACKDROP_DELAY_MS = 1550; // dim holds until the last chip has landed (~1.55 s), then clears over 0.4 s
const CHIP_FLIGHT_MS = 550; // duration of one tag chip's flight back to its slot
const CHIP_STAGGER = [0.8, 0.9, 1.0]; // per-chip launch delays, seconds; landings at ~1.35/1.45/1.55
// ---------------------------------------------------------------------------------------------

const rootProps = document.documentElement.style;
rootProps.setProperty('--sink-ease', SINK_EASE);
rootProps.setProperty('--scrim-delay', BACKDROP_DELAY_MS + 'ms');
rootProps.setProperty('--chip-ms', CHIP_FLIGHT_MS + 'ms');
flyTagDelays(CHIP_STAGGER);

function flyTagDelays(delays) {
  document.querySelectorAll('[data-fly]').forEach((tag, i) => {
    if (delays[i] != null) tag.style.setProperty('--d', delays[i] + 's');
  });
}

const dialog = document.querySelector('[data-dialog]');
const sheet = document.querySelector('[data-sheet]');
const discardBtn = document.querySelector('[data-discard]');
const keepBtn = document.querySelector('[data-keep]');
const toast = document.querySelector('[data-toast]');
const undoBtn = document.querySelector('[data-undo]');
const flyTags = [...document.querySelectorAll('[data-fly]')];
const homeTags = [...document.querySelectorAll('[data-home]')];

// Open on load so the page's resting state is the confirm dialog over the dimmed editor,
// with the draft's tag chips lifted into the dialog and their slots standing empty.
dialog.showModal();
lift();

function lift() {
  sheet.dataset.lifted = '1';
  delete sheet.dataset.returning;
  document.body.classList.remove('closing');
  toast.classList.remove('on');
}

function dismiss(showToast) {
  document.body.classList.add('closing');
  flyTags.forEach((tag, i) => {
    const home = homeTags[i].getBoundingClientRect();
    const rect = tag.getBoundingClientRect();
    const fx = home.left + home.width / 2 - (rect.left + rect.width / 2);
    // Compensate for the panel's sink so the chip settles exactly on its slot, and let the
    // chip cool from its warning coral to the seated navy while it flies.
    const fy = home.top + home.height / 2 - (rect.top + rect.height / 2) - SINK_PX;
    tag.style.transform = `translate(${fx}px, ${fy}px)`;
    tag.style.backgroundColor = '#1d2233';
    tag.style.color = '#f3ecdd';
  });
  delete sheet.dataset.lifted;
  sheet.dataset.returning = '1';
  dialog.close();
  if (showToast) toast.classList.add('on');
}

discardBtn.addEventListener('click', () => dismiss(true));
keepBtn.addEventListener('click', () => dismiss(false));

undoBtn.addEventListener('click', () => {
  flyTags.forEach((tag) => {
    tag.style.transform = '';
    tag.style.backgroundColor = '';
    tag.style.color = '';
  });
  lift();
  dialog.showModal();
});
