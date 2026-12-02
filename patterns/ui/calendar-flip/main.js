/**
 * Calendar that flips months. The grid is six hinged rows. Turning the month folds each row
 * back around its bottom edge while the new month's row rolls in from behind, a beat apart
 * from top to bottom, so the sheet turns like the page of a wall calendar. Going back, the
 * wave runs bottom to top and the hinge sits on the top edge. Tapping a date sets the check-in.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 0.5; // seconds for a row to fold away while the new one rolls in
const ROW_STAGGER = 0.075; // seconds between one row and the next
const FOLD_EASE = 'power2.in'; // curve of the outgoing row
const ROLL_EASE = 'power3.out'; // curve of the incoming row
const START = { year: 2027, month: 4 }; // month the calendar opens on (0 is January)
const INITIAL_DATE = { year: 2027, month: 4, day: 14 }; // check-in selected on load
const WEEKS = 6; // rows in the grid; six keeps every month the same height
// ---------------------------------------------------------------------------------------------

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const grid = document.querySelector('[data-grid]');
const label = document.querySelector('[data-month]');
const checkin = document.querySelector('[data-checkin]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);
const keyOf = (date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
const rateOf = (date) => 180 + ((date.getDate() * 7 + date.getMonth() * 3) % 5) * 30; // nightly rate, fixed per date
const format = (date) => `${WEEKDAYS[date.getDay()].slice(0, 3)} ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;

let view = { ...START };
let selected = new Date(INITIAL_DATE.year, INITIAL_DATE.month, INITIAL_DATE.day);
let sheet = null;
let busy = false;

// One month as a sheet of hinged rows: each .row gives its .fold perspective.
function build(month) {
  const element = document.createElement('div');
  const lead = (new Date(month.year, month.month, 1).getDay() + 6) % 7; // Monday-first offset
  const first = new Date(month.year, month.month, 1 - lead);
  element.className = 'sheet';
  for (let week = 0; week < WEEKS; week++) {
    const row = document.createElement('div');
    const fold = document.createElement('div');
    row.className = 'row';
    fold.className = 'fold';
    for (let weekday = 0; weekday < 7; weekday++) {
      const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + week * 7 + weekday);
      const rate = rateOf(date);
      const out = date.getMonth() !== month.month;
      const day = document.createElement('button');
      day.type = 'button';
      day.className = `day${out ? ' is-out' : ''}${rate === 180 ? ' is-deal' : ''}${keyOf(date) === keyOf(selected) ? ' is-selected' : ''}`;
      day.dataset.key = keyOf(date);
      day.setAttribute('aria-label', `${WEEKDAYS[weekday]} ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`);
      day.innerHTML = `${date.getDate()}<small>€${rate}</small>`;
      if (!out) day.addEventListener('click', () => selectDate(date));
      fold.appendChild(day);
    }
    row.appendChild(fold);
    element.appendChild(row);
  }
  return element;
}

function selectDate(date) {
  selected = date;
  sheet.querySelector('.day.is-selected')?.classList.remove('is-selected');
  sheet.querySelector(`.day[data-key="${keyOf(date)}"]`)?.classList.add('is-selected');
  gsap
    .timeline()
    .to(checkin, { yPercent: -100, autoAlpha: 0, duration: seconds(0.18), ease: 'power2.in' })
    .add(() => {
      checkin.textContent = format(date);
    })
    .fromTo(checkin, { yPercent: 100, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: seconds(0.34), ease: 'power3.out' });
}

function flip(direction) {
  if (busy) return;
  busy = true;
  view = { year: view.year + Math.floor((view.month + direction) / 12), month: (view.month + direction + 12) % 12 };
  const from = sheet;
  const to = build(view);
  grid.appendChild(to);
  sheet = to;

  const hinge = direction > 0 ? '50% 100%' : '50% 0%';
  const timeline = gsap.timeline({
    onComplete: () => {
      from.remove();
      busy = false;
    },
  });
  for (let row = 0; row < WEEKS; row++) {
    const at = (direction > 0 ? row : WEEKS - 1 - row) * seconds(ROW_STAGGER);
    timeline
      .set([from.children[row].firstChild, to.children[row].firstChild], { transformOrigin: hinge }, at)
      .to(from.children[row].firstChild, { rotationX: direction * 90, duration: seconds(FLIP_DURATION), ease: FOLD_EASE }, at)
      .fromTo(
        to.children[row].firstChild,
        { rotationX: -direction * 90 },
        { rotationX: 0, duration: seconds(FLIP_DURATION), ease: ROLL_EASE },
        at,
      );
  }
  timeline
    .to(label, { yPercent: -100 * direction, autoAlpha: 0, duration: seconds(0.22), ease: 'power2.in' }, 0)
    .add(() => {
      label.textContent = `${MONTHS[view.month]} ${view.year}`;
    })
    .fromTo(
      label,
      { yPercent: 100 * direction, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, duration: seconds(0.4), ease: 'power3.out' },
      seconds(0.24),
    );
}

document.querySelector('[data-prev]').addEventListener('click', () => flip(-1));
document.querySelector('[data-next]').addEventListener('click', () => flip(1));

sheet = build(view);
grid.appendChild(sheet);
checkin.textContent = format(selected);
