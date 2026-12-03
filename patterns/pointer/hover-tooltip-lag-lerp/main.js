/**
 * Lagging tooltip. A small ring sits exactly under the pointer while the tooltip card
 * chases it with exponential smoothing — each frame closes a fraction of the remaining
 * distance, so the card glides in late and settles softly. Near the section edges the
 * card flips to the opposite side of the pointer so it never leaves the floor, and it
 * banks a few degrees into its own velocity. Content swaps to whichever plan the
 * pointer is over.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TAU = 0.17; // seconds; time constant of the exponential chase (bigger = laggier)
const GAP = 20; // px between the pointer and the anchored edge of the card
const EDGE = 28; // px of room kept between the card and the floor edge
const MAX_TILT = 7; // degrees the card banks into its own velocity
const BANK_RATE = 0.1; // 0-1 ease per frame for the banking
// ---------------------------------------------------------------------------------------------

const PLANS = {
  half: {
    name: 'Half night — £240',
    tone: '#ffb454',
    lines: ['Five wall-clock hours, 22:00 to 03:00', 'Staff engineer included at the desk', 'Tape machine or Pro Tools, your call'],
    note: 'Free cancellation until 48 h before the session.',
  },
  full: {
    name: 'Full night — £420',
    tone: '#8fb8ff',
    lines: ['The whole dark shift, 22:00 to 06:00', 'Engineer plus a second assistant', 'A mastering pass is part of the rate'],
    note: 'Booked Thursdays through Saturdays only.',
  },
  residency: {
    name: 'Residency — £1,900',
    tone: '#7fd8c0',
    lines: ['Twelve nights a month, taken as you like', 'Lockable storage for your backline', 'One live-room day with guests'],
    note: 'Rolling month to month; thirty days notice to end.',
  },
};

const floor = document.querySelector('[data-floor]');
const tip = document.querySelector('[data-tip]');
const ring = document.querySelector('[data-ring]');
const nameEl = tip.querySelector('[data-name]');
const linesEl = tip.querySelector('[data-lines]');
const noteEl = tip.querySelector('[data-note]');

const pointer = { x: 0, y: 0, seen: false };
const card = { x: 0, y: 0, tx: 0, ty: 0, bank: 0 };
let rect = null;

function measure() {
  rect = floor.getBoundingClientRect();
}

function retarget() {
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  // Horizontal: sit right of the pointer unless the card would leave the floor.
  if (pointer.x + GAP + w + EDGE > rect.right) card.tx = pointer.x - GAP - w;
  else card.tx = pointer.x + GAP;
  // Vertical: below the pointer, unless the card would leave the floor.
  card.ty = pointer.y + GAP + h + EDGE > rect.bottom ? pointer.y - GAP - h : pointer.y + GAP;
  card.ty = Math.max(rect.top + EDGE, card.ty);
}

function setPlan(key) {
  const plan = PLANS[key];
  if (!plan) return;
  nameEl.textContent = plan.name;
  noteEl.textContent = plan.note;
  const frag = document.createDocumentFragment();
  for (const line of plan.lines) {
    const li = document.createElement('li');
    li.textContent = line;
    frag.appendChild(li);
  }
  linesEl.replaceChildren(frag);
  tip.style.setProperty('--tone', plan.tone);
  retarget();
}

floor.addEventListener('pointerenter', (event) => {
  measure();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.seen = true;
  ring.style.opacity = 1;
  tip.style.opacity = 1;
});

floor.addEventListener('pointermove', (event) => {
  if (!rect) measure();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.seen = true;
  ring.style.opacity = 1;
  tip.style.opacity = 1;
  retarget();
});

floor.addEventListener('pointerleave', () => {
  ring.style.opacity = 0;
  tip.style.opacity = 0.9; // the card rests where it was; content stays for context
});

floor.addEventListener('pointerover', (event) => {
  const plan = event.target.closest('[data-plan]');
  if (plan) setPlan(plan.dataset.plan);
});

let last = performance.now();
let prevX = 0;

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000) || 0.016;
  last = now;

  if (pointer.seen) {
    ring.style.transform = `translate3d(${pointer.x.toFixed(1)}px, ${pointer.y.toFixed(1)}px, 0)`;
    // Exponential chase: close a fixed fraction of the remaining gap each frame.
    const alpha = 1 - Math.exp(-dt / TAU);
    const before = card.x;
    card.x += (card.tx - card.x) * alpha;
    card.y += (card.ty - card.y) * alpha;
    const vx = dt > 0 ? (card.x - before) / dt : 0;
    const targetBank = Math.max(-MAX_TILT, Math.min(MAX_TILT, vx * 0.028));
    card.bank += (targetBank - card.bank) * BANK_RATE;
    tip.style.transform = `translate3d(${card.x.toFixed(1)}px, ${card.y.toFixed(1)}px, 0) rotate(${card.bank.toFixed(2)}deg)`;
    prevX = card.x;
  }

  requestAnimationFrame(frame);
}

measure();
setPlan('full');
// Park the card at the centre of the floor until the pointer arrives.
rect = floor.getBoundingClientRect();
pointer.x = rect.width / 2;
pointer.y = rect.height / 2;
pointer.seen = true;
retarget();
card.x = card.tx;
card.y = card.ty;
tip.style.opacity = 0.9;
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  measure();
  retarget();
});
