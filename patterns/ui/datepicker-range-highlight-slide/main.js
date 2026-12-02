import gsap from 'gsap';

// --- Tunables ---
const SLIDE_DURATION = 1.6;
const ROW_STAGGER = 0.22;
const NIGHTLY_RATE = 220;

const weeksEl = document.getElementById('weeks');
const rangeDatesEl = document.getElementById('range-dates');
const rangeNightsEl = document.getElementById('range-nights');
const rangeTotalEl = document.getElementById('range-total');

// October 2026 starts on Thursday (index 4) and has 31 days
const FIRST_WEEKDAY = 4;
const DAYS_IN_MONTH = 31;

let startDay = 8;
let endDay = 10;
let activeTl = null;

const rows = [];
const dayButtons = new Map();

function buildCalendar() {
  let day = 1;
  for (let r = 0; r < 5; r++) {
    const rowEl = document.createElement('div');
    rowEl.className = 'week-row';

    const barEl = document.createElement('div');
    barEl.className = 'range-bar';
    rowEl.appendChild(barEl);

    const rowDays = [];
    for (let c = 0; c < 7; c++) {
      const cellIdx = r * 7 + c;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'day-btn';

      if (cellIdx < FIRST_WEEKDAY || day > DAYS_IN_MONTH) {
        btn.classList.add('is-empty');
      } else {
        const d = day;
        btn.textContent = String(d);
        btn.dataset.day = String(d);
        btn.addEventListener('click', () => onDayClick(d));
        dayButtons.set(d, { btn, row: r, col: c });
        rowDays.push(d);
        day++;
      }
      rowEl.appendChild(btn);
    }

    weeksEl.appendChild(rowEl);
    rows.push({ rowEl, barEl, days: rowDays });
  }
}

function updateSummary(s, e) {
  const nights = Math.max(1, e - s);
  rangeDatesEl.textContent = `Oct ${s} – Oct ${e}`;
  rangeNightsEl.textContent = `${nights} ${nights === 1 ? 'night' : 'nights'}`;
  rangeTotalEl.textContent = `$${(nights * NIGHTLY_RATE).toLocaleString()} total`;
}

function updateDayClasses(s, e) {
  dayButtons.forEach(({ btn }, d) => {
    btn.classList.toggle('is-edge', d === s || d === e);
    btn.classList.toggle('is-in-range', d > s && d < e);
  });
}

function getRowRangeMetrics(rowObj, s, e) {
  const covered = rowObj.days.filter((d) => d >= s && d <= e);
  if (covered.length === 0) return null;

  const firstBtn = dayButtons.get(covered[0]).btn;
  const lastBtn = dayButtons.get(covered[covered.length - 1]).btn;
  const left = firstBtn.offsetLeft;
  const right = lastBtn.offsetLeft + lastBtn.offsetWidth;
  return { left, width: right - left };
}

function renderRange(s, e, animate) {
  updateSummary(s, e);
  updateDayClasses(s, e);

  if (activeTl) activeTl.kill();

  if (!animate) {
    rows.forEach((rowObj) => {
      const m = getRowRangeMetrics(rowObj, s, e);
      if (m) {
        gsap.set(rowObj.barEl, { left: m.left, width: m.width, opacity: 1 });
      } else {
        gsap.set(rowObj.barEl, { left: 0, width: 0, opacity: 0 });
      }
    });
    return;
  }

  activeTl = gsap.timeline();
  let activeRowIndex = 0;

  rows.forEach((rowObj) => {
    const m = getRowRangeMetrics(rowObj, s, e);
    if (m) {
      const delay = activeRowIndex * ROW_STAGGER;
      activeRowIndex++;
      const currentOpacity = Number(gsap.getProperty(rowObj.barEl, 'opacity'));
      if (currentOpacity < 0.1) {
        gsap.set(rowObj.barEl, { left: m.left, width: 0, opacity: 1 });
      }
      activeTl.to(
        rowObj.barEl,
        {
          left: m.left,
          width: m.width,
          opacity: 1,
          duration: Math.max(0.5, SLIDE_DURATION - delay * 0.5),
          ease: 'power3.inOut',
        },
        delay,
      );
    } else {
      activeTl.to(
        rowObj.barEl,
        {
          width: 0,
          opacity: 0,
          duration: 0.35,
          ease: 'power2.in',
        },
        0,
      );
    }
  });
}

function onDayClick(day) {
  if (day < startDay) {
    startDay = day;
  } else {
    endDay = day;
  }
  renderRange(startDay, endDay, true);
}

buildCalendar();
renderRange(startDay, endDay, false);

window.addEventListener('resize', () => renderRange(startDay, endDay, false));
