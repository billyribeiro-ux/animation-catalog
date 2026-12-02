/**
 * Textarea that grows. After every change the reply box is measured (its height is reset, the
 * content height read, the old height put back) and then tweened to the new height, so it
 * opens line by line as text arrives and closes again as text is deleted. It sits at the foot
 * of a column, so the conversation above makes room. Suggested replies stream in as a draft;
 * typing and pasting take the same path.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GROW = 0.28; // seconds the box takes to reach a new height
const GROW_EASE = 'power3.out';
const STREAM = 0.9; // seconds for a suggested reply to arrive
const MAX = 300; // px: tallest the box gets before it scrolls instead
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-reply]');
const thread = document.querySelector('[data-thread]');
const lines = document.querySelector('[data-lines]');
const send = document.querySelector('[data-send]');

const DRAFTS = {
  tracking: `Hi Maya,

Good news: order #58-2141 left our Lisbon warehouse yesterday with DHL Express, and tracking now says it will arrive on Thursday between 9am and 1pm. I've just resent the tracking link to this address so you can follow it door to door.

If Thursday is too late for the gift, reply here and we'll reroute the parcel to a pickup point near you instead.

— Daniel`,
  return: `Hi Maya,

I'm sorry the lamp isn't right for you. You can return it within 30 days: pack it in the original box, attach the prepaid label I've added to this thread, and drop it at any DHL point. The refund lands within three business days of arrival.

— Daniel`,
  refund: `Hi Maya,

I've applied a 15% goodwill discount to the order for the delay and emailed you an updated receipt. No code is needed; it's already on the invoice.

— Daniel`,
};

let draft = null; // the tween streaming a draft in
let streaming = false;
let note = null; // a delayed reset of the status line

const keepThread = () => {
  thread.scrollTop = thread.scrollHeight;
};

// Measure the content, then animate the box to it. The previous inline height is restored
// first so a new tween starts from wherever the last one was, not from its destination.
function fit(animate) {
  const before = field.style.height;
  field.style.height = 'auto';
  const full = field.scrollHeight;
  const next = Math.min(MAX, full);
  field.style.height = before;
  field.style.overflowY = full > MAX ? 'auto' : 'hidden';
  gsap.to(field, { height: next, duration: animate ? GROW : 0, ease: GROW_EASE, overwrite: true, onUpdate: keepThread });
  if (!streaming) lines.textContent = field.value ? `Draft · ${Math.max(3, Math.round((next - 24) / 22.5))} lines` : 'No draft yet';
}

function stopDraft() {
  draft?.kill();
  draft = null;
  streaming = false;
  note?.kill();
}

function stream(text) {
  stopDraft();
  field.value = '';
  streaming = true;
  lines.textContent = 'Drafting…';
  const progress = { n: 0 };
  draft = gsap.to(progress, {
    n: text.length,
    duration: STREAM,
    ease: 'none',
    onUpdate: () => {
      field.value = text.slice(0, Math.round(progress.n));
      fit(true);
    },
    onComplete: () => {
      streaming = false;
      draft = null;
      fit(true);
      field.focus();
      field.setSelectionRange(text.length, text.length);
    },
  });
}

gsap.utils.toArray('[data-suggest]').forEach((chip) => chip.addEventListener('click', () => stream(DRAFTS[chip.dataset.suggest])));

field.addEventListener('input', () => {
  stopDraft();
  fit(true);
});

send.addEventListener('click', () => {
  stopDraft();
  field.value = '';
  fit(true);
  lines.textContent = 'Reply sent';
  note = gsap.delayedCall(1.8, () => {
    lines.textContent = 'No draft yet';
  });
});

fit(false);
