/**
 * State check pulse down list.
 *
 * Ticking an item fills its checkbox with ink and a lime checkmark, draws a strike-through
 * across its label, and launches a luminous lime pulse down the vertical spine to the next
 * item. When the pulse arrives, the next item wakes: its checkbox enlarges, its ring glows,
 * and its label darkens to active ink.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_DURATION = 1.25; // seconds for the lime pulse to travel down one spine segment
const STRIKE_DURATION = 1.15; // seconds for the strike-through line to draw across the ticked label
const WAKE_SCALE = 1.28; // scale factor of the next item's checkbox when woken
const ROW_STEP_PX = 104; // vertical distance between checkbox centers along the spine
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const rows = [...document.querySelectorAll('[data-row]')];
const counter = document.querySelector('[data-counter]');
const spineLit = document.querySelector('[data-spine-lit]');
const pulse = document.querySelector('[data-pulse]');

const ticked = new Array(rows.length).fill(false);

function updateCounter() {
  const count = ticked.filter(Boolean).length;
  counter.textContent = `${count} / ${rows.length} DONE`;
}

function partsOf(row) {
  return {
    bg: row.querySelector('[data-row-bg]'),
    ring: row.querySelector('[data-ring]'),
    box: row.querySelector('[data-box]'),
    mark: row.querySelector('[data-mark]'),
    label: row.querySelector('[data-label]'),
    strike: row.querySelector('[data-strike]'),
    badge: row.querySelector('[data-badge]'),
  };
}

function tickRow(index) {
  if (ticked[index]) return;
  ticked[index] = true;
  updateCounter();

  const current = rows[index];
  const next = rows[index + 1] || null;
  const cur = partsOf(current);

  current.dataset.state = 'done';
  cur.badge.textContent = 'Done';

  if (reduced) {
    gsap.set(cur.box, { backgroundColor: '#161613', borderColor: '#161613', scale: 1 });
    gsap.set(cur.mark, { strokeDashoffset: 0 });
    gsap.set(cur.strike, { scaleX: 1 });
    gsap.set(cur.label, { color: '#9b988e' });
    gsap.set(cur.bg, { opacity: 0 });
    if (next) {
      const nxt = partsOf(next);
      next.dataset.state = 'awake';
      nxt.badge.textContent = 'Awake';
      gsap.set(spineLit, { height: (index + 1) * ROW_STEP_PX });
      gsap.set(nxt.box, { scale: WAKE_SCALE, borderColor: '#161613', backgroundColor: '#f3fde5' });
      gsap.set(nxt.ring, { opacity: 1, scale: 1.15 });
      gsap.set(nxt.label, { color: '#161613' });
      gsap.set(nxt.bg, { opacity: 1 });
      gsap.set(nxt.badge, { backgroundColor: '#dff7b8', color: '#3b6b00' });
    }
    return;
  }

  const tl = gsap.timeline();

  // 1. Tick the current checkbox crisply (0.0s -> 0.32s)
  tl.to(
    cur.box,
    {
      backgroundColor: '#161613',
      borderColor: '#161613',
      scale: 0.94,
      duration: 0.24,
      ease: 'power2.out',
    },
    0
  );
  tl.to(
    cur.mark,
    {
      strokeDashoffset: 0,
      duration: 0.28,
      ease: 'power2.out',
    },
    0.06
  );
  tl.fromTo(
    cur.ring,
    { scale: 0.85, opacity: 0.95 },
    { scale: 1.75, opacity: 0, duration: 0.55, ease: 'power2.out' },
    0.04
  );
  tl.to(cur.bg, { opacity: 0, duration: 0.3 }, 0);
  tl.to(cur.badge, { backgroundColor: '#ece9df', color: '#8a877d', duration: 0.3 }, 0.1);

  // 2. Strike-through draws across the ticked label (0.28s -> 1.43s)
  tl.to(
    cur.strike,
    {
      scaleX: 1,
      duration: STRIKE_DURATION,
      ease: 'power2.inOut',
    },
    0.28
  );
  tl.to(
    cur.label,
    {
      color: '#9b988e',
      duration: 0.7,
      ease: 'power1.out',
    },
    0.65
  );

  // 3. Send the lime pulse down the spine to the next item (0.24s -> 1.49s)
  if (next) {
    const startY = 56 + index * ROW_STEP_PX;
    const endY = 56 + (index + 1) * ROW_STEP_PX;
    const nxt = partsOf(next);

    tl.set(pulse, { top: startY, opacity: 0, scaleY: 0.6 }, 0.2);
    tl.to(pulse, { opacity: 1, scaleY: 1.05, duration: 0.18, ease: 'power2.out' }, 0.24);
    tl.to(
      pulse,
      {
        top: endY,
        duration: PULSE_DURATION,
        ease: 'power1.inOut',
      },
      0.26
    );
    tl.to(
      spineLit,
      {
        height: (index + 1) * ROW_STEP_PX,
        duration: PULSE_DURATION,
        ease: 'power1.inOut',
      },
      0.26
    );
    tl.to(pulse, { opacity: 0, scaleY: 0.4, duration: 0.22, ease: 'power2.in' }, 0.26 + PULSE_DURATION - 0.12);

    // 4. Wake the next item as the pulse lands (1.42s -> 1.92s)
    const wakeAt = 0.26 + PULSE_DURATION - 0.1;

    tl.call(() => {
      next.dataset.state = 'awake';
      nxt.badge.textContent = 'Awake';
    }, null, wakeAt);

    tl.to(
      nxt.box,
      {
        scale: WAKE_SCALE,
        borderColor: '#161613',
        backgroundColor: '#f2fde1',
        duration: 0.46,
        ease: 'back.out(2.1)',
      },
      wakeAt
    );
    tl.fromTo(
      nxt.ring,
      { scale: 0.9, opacity: 0 },
      { scale: 1.28, opacity: 1, duration: 0.42, ease: 'power2.out' },
      wakeAt + 0.04
    );
    tl.to(
      nxt.label,
      {
        color: '#161613',
        duration: 0.42,
        ease: 'power2.out',
      },
      wakeAt + 0.04
    );
    tl.to(
      nxt.bg,
      {
        opacity: 1,
        duration: 0.44,
        ease: 'power2.out',
      },
      wakeAt + 0.04
    );
    tl.to(
      nxt.badge,
      {
        backgroundColor: '#ddf7b2',
        color: '#3a6b00',
        duration: 0.36,
        ease: 'power2.out',
      },
      wakeAt + 0.06
    );
  }
}

rows.forEach((row, index) => {
  const btn = row.querySelector('[data-check-btn]');
  btn.addEventListener('click', () => tickRow(index));
});
