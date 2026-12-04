/**
 * Notification counter roll. Two red counters share one odometer — the bell badge and a
 * larger "unread" pill in the alert-center header. Each digit lives in a clipped slot, and
 * when an alert arrives the changed slots get the new digit appended below the old one and
 * roll upward like a mechanical counter (9 → 10 grows a tens slot that rolls in from blank).
 * The bell swings, both counters bump, and the new alert slides into the feed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_COUNT = 9; // unread alerts when the page opens
const ROLL = 1.35; // seconds one digit roll takes
const ROLL_EASE = 'power3.inOut'; // a mechanical counter reads best with a strong in-out
const BUMP = 1.18; // how far a counter swells on arrival
// ----------------------------------------------------------------------------------------------

const bell = document.querySelector('[data-bell] svg');
const send = document.querySelector('[data-send]');
const feed = document.querySelector('[data-feed]');
const rowTpl = document.querySelector('[data-row-tpl]');
const feedCount = document.querySelector('[data-feed-count]');

const makeCell = (ch) => {
  const cell = document.createElement('span');
  cell.className = 'cell';
  cell.textContent = ch;
  return cell;
};

// Build one odometer: clipped slots holding a single digit cell each while idle.
const buildBadge = (el, initial, cell) => {
  const slots = String(initial)
    .split('')
    .map((ch) => {
      const slot = document.createElement('span');
      slot.className = 'slot';
      const strip = document.createElement('span');
      strip.className = 'strip';
      strip.appendChild(makeCell(ch));
      slot.appendChild(strip);
      el.appendChild(slot);
      return slot;
    });
  return { el, cell, slots };
};

const states = [
  buildBadge(document.querySelector('[data-badge]'), START_COUNT, 12), // bell badge
  buildBadge(document.querySelector('[data-badge-big]'), START_COUNT, 16), // header counter
];

let count = START_COUNT;
let events = 3;
let rolling = false;
let queued = 0;

// Queue the changed digit of each slot onto a shared timeline; new leading slots roll in from blank.
const rollBadgeTo = (state, next, tl) => {
  const oldStr = String(count);
  const newStr = String(next);
  const len = Math.max(oldStr.length, newStr.length);
  const a = oldStr.padStart(len, ' ');
  const b = newStr.padStart(len, ' ');
  const lead = len - oldStr.length;

  while (state.slots.length < len) {
    const slot = document.createElement('span');
    slot.className = 'slot';
    slot.appendChild(document.createElement('span')).className = 'strip';
    state.el.prepend(slot);
    state.slots.unshift(slot);
  }

  for (let i = 0; i < len; i++) {
    const strip = state.slots[i].firstChild;
    const oldCh = i < lead ? null : a[i];
    const newCh = b[i];
    if (oldCh === newCh) continue;
    if (i < lead) strip.appendChild(makeCell('')); // blank old digit for a brand-new slot
    strip.appendChild(makeCell(newCh));
    tl.to(strip, { y: -state.cell, duration: ROLL, ease: ROLL_EASE }, 0);
  }
};

const rollTo = (next) => {
  const tl = gsap.timeline({
    onComplete() {
      rolling = false;
      states.forEach((state) =>
        state.slots.forEach((slot) => {
          const strip = slot.firstChild;
          while (strip.children.length > 1) strip.firstChild.remove();
          gsap.set(strip, { y: 0 });
        })
      );
      if (queued) {
        const next = queued;
        queued = 0;
        arrive(next);
      }
    },
  });
  states.forEach((state) => rollBadgeTo(state, next, tl));
  count = next;
};

const flourish = () => {
  states.forEach((state) => {
    gsap.to(state.el, {
      keyframes: [
        { scale: BUMP, duration: 0.16, ease: 'power2.out' },
        { scale: 1, duration: 0.55, ease: 'elastic.out(1, 0.45)' },
      ],
      overwrite: true,
    });
  });
  gsap.to(bell, {
    keyframes: [
      { rotation: -15, duration: 0.16 },
      { rotation: 11, duration: 0.24 },
      { rotation: -6, duration: 0.2 },
      { rotation: 0, duration: 0.32 },
    ],
    ease: 'power2.inOut',
    transformOrigin: '50% 10%',
    overwrite: true,
  });
};

const arrive = (next) => {
  if (rolling) {
    queued = next;
    return;
  }
  rolling = true;
  flourish();
  rollTo(next);

  // The matching alert slides into the feed and gets a soft highlight that fades.
  const item = rowTpl.content.firstElementChild.cloneNode(true);
  feed.prepend(item);
  events += 1;
  feedCount.textContent = String(events);
  gsap.from(item, {
    height: 0,
    paddingTop: 0,
    paddingBottom: 0,
    autoAlpha: 0,
    duration: 0.55,
    ease: 'power3.out',
    onStart: () => gsap.set(item, { overflow: 'hidden' }),
    onComplete: () => gsap.set(item, { clearProps: 'height,paddingTop,paddingBottom,overflow,visibility,opacity' }),
  });
  gsap.fromTo(
    item,
    { backgroundColor: 'rgba(18, 128, 92, 0.1)' },
    { backgroundColor: 'rgba(18, 128, 92, 0)', duration: 1.5, ease: 'power2.out', clearProps: 'backgroundColor' }
  );
};

send.addEventListener('click', () => arrive(count + 1));
