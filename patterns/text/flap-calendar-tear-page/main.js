/**
 * Calendar tear page. Clicking the calendar sheet rips the top perforation from left to
 * right, curls the sheet forward and down in 3D perspective while casting a receding shadow
 * over the revealed next date underneath, then commits the new date as the resting sheet.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TEAR_DURATION = 2.15; // seconds for the full rip, peel and flutter-away motion
const CURL_X = -58; // peak forward tilt in degrees as the paper peels off the stack
const SWING_Z = 24; // lateral rotation in degrees as the sheet pulls free
const DROP_Y = 390; // vertical fall distance in px as the torn page leaves
const SHIFT_X = 210; // horizontal drift in px as the sheet clears the stack
const DAYS = [
  { day: '14', month: 'OCTOBER', wk: 'WEDNESDAY', note: 'First cold rain over the cedar eaves.', iso: 'W42 · 287' },
  { day: '15', month: 'OCTOBER', wk: 'THURSDAY', note: 'Clear wind from the north; ink dries fast.', iso: 'W42 · 288' },
  { day: '16', month: 'OCTOBER', wk: 'FRIDAY', note: 'Long afternoon shadow across the drafting table.', iso: 'W42 · 289' },
  { day: '17', month: 'OCTOBER', wk: 'SATURDAY', note: 'Market morning, warm chestnuts in paper.', iso: 'W42 · 290' },
  { day: '18', month: 'OCTOBER', wk: 'SUNDAY', note: 'Quiet studio, fresh linen on the press.', iso: 'W42 · 291', sunday: true },
  { day: '19', month: 'OCTOBER', wk: 'MONDAY', note: 'New proof sheets stacked beside the window.', iso: 'W43 · 292' },
  { day: '20', month: 'OCTOBER', wk: 'TUESDAY', note: 'Early dusk settles along the canal.', iso: 'W43 · 293' },
];
// ---------------------------------------------------------------------------------------------

const calendar = document.querySelector('[data-calendar]');
const trigger = document.querySelector('[data-trigger]');
const topEl = document.querySelector('[data-top]');
const underEl = document.querySelector('[data-under]');
const shadowEl = document.querySelector('[data-shadow]');
const counterEl = document.querySelector('[data-counter]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let index = 0;
let busy = false;

function fillSheet(el, entry, isTop) {
  el.innerHTML =
    '<div class="perf"></div>' +
    (isTop ? '<div class="tear-seam" data-seam></div><div class="curl-sheen" data-sheen></div>' : '') +
    `<div class="s-head"><span>${entry.month}</span><span class="wk">${entry.wk}</span></div>` +
    `<div class="s-num${entry.sunday ? ' sunday' : ''}">${entry.day}</div>` +
    `<div class="s-foot"><span class="s-note">${entry.note}</span><span class="s-iso">${entry.iso}</span></div>`;
}

function paintResting() {
  const curr = DAYS[index % DAYS.length];
  const next = DAYS[(index + 1) % DAYS.length];
  fillSheet(topEl, curr, true);
  fillSheet(underEl, next, false);
  gsap.set(topEl, { x: 0, y: 0, rotationX: 0, rotationY: 0, rotationZ: 0, skewX: 0, opacity: 1 });
  gsap.set(shadowEl, { opacity: 0 });
  counterEl.textContent = `Day ${(index % DAYS.length) + 1} of ${DAYS.length}`;
}

paintResting();

function tearPage() {
  if (busy) return;
  if (reduced) {
    index = (index + 1) % DAYS.length;
    paintResting();
    return;
  }
  busy = true;
  const seam = topEl.querySelector('[data-seam]');
  const sheen = topEl.querySelector('[data-sheen]');
  const state = { p: 0 };

  gsap.to(state, {
    p: 1,
    duration: TEAR_DURATION,
    ease: 'sine.inOut',
    onUpdate() {
      const p = state.p;
      // Phase 1 (0..0.38): perforation zips across while the top-left corner lifts.
      const rip = Math.min(1, p / 0.38);
      // Phase 2 (0.18..1): sheet swings free, curls in 3D, and drifts down-right.
      const peel = Math.max(0, (p - 0.14) / 0.86);
      const peelEase = peel * peel;

      seam.style.width = `${(rip * 100).toFixed(1)}%`;
      sheen.style.opacity = `${(Math.sin(Math.min(1, p * 1.15) * Math.PI) * 0.75).toFixed(3)}`;
      shadowEl.style.opacity = `${(Math.sin(Math.min(1, p * 1.1) * Math.PI) * 0.85).toFixed(3)}`;

      const rx = CURL_X * Math.sin(Math.min(1, peel * 1.25) * (Math.PI / 2));
      const ry = 22 * peel;
      const rz = SWING_Z * peel + 4 * rip;
      const x = SHIFT_X * peelEase;
      const y = DROP_Y * peelEase + 14 * rip;
      const sk = -8 * Math.sin(peel * Math.PI);
      const alpha = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;

      gsap.set(topEl, { x, y, rotationX: rx, rotationY: ry, rotationZ: rz, skewX: sk, opacity: alpha });
    },
    onComplete() {
      index = (index + 1) % DAYS.length;
      paintResting();
      busy = false;
    },
  });
}

calendar.addEventListener('click', tearPage);
trigger.addEventListener('click', (event) => {
  event.stopPropagation();
  tearPage();
});
calendar.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    tearPage();
  }
});
