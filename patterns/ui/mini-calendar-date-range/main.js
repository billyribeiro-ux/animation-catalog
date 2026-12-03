/**
 * Dark mini-calendar date-range picker that highlights a start date, sweeps a soft
 * range band across intervening days, and locks the end date with a spring ring pulse.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RANGES = [
  [5, 19],
  [11, 26],
]; // [startDay, endDay] pairs cycled in October 2026
const SWEEP_SECONDS = 2.4; // seconds to sweep the range band from start to end
const HOLD_SECONDS = 1.6; // seconds the locked range holds before advancing
const RING_DURATION = 0.55; // seconds for the start/end lock ring pulse
// ---------------------------------------------------------------------------------------------

const daysContainer = document.querySelector('[data-days]');
const sparksContainer = document.querySelector('[data-sparks]');
const startReadout = document.querySelector('[data-start-readout]');
const endReadout = document.querySelector('[data-end-readout]');
const spanReadout = document.querySelector('[data-span-readout]');
const phaseLabel = document.querySelector('[data-phase-label]');
const stateDot = document.querySelector('[data-state-dot]');
const startCard = document.querySelector('[data-start-card]');
const endCard = document.querySelector('[data-end-card]');

// October 2026 starts on Thursday (index 4), 31 days.
const START_OFFSET = 4;
const TOTAL_DAYS = 31;
const cells = [];

for (let i = 0; i < START_OFFSET; i++) {
  const pad = document.createElement('button');
  pad.type = 'button';
  pad.className = 'day-cell is-muted';
  pad.innerHTML = `<span class="day-pill">${27 + i}</span>`;
  daysContainer.appendChild(pad);
}

for (let day = 1; day <= TOTAL_DAYS; day++) {
  const col = (START_OFFSET + day - 1) % 7;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'day-cell';
  if (col === 0) btn.classList.add('is-row-start');
  if (col === 6) btn.classList.add('is-row-end');
  btn.dataset.day = String(day);
  btn.innerHTML = `<span class="day-band"></span><span class="day-ring"></span><span class="day-pill">${day}</span>`;
  daysContainer.appendChild(btn);
  cells[day] = btn;
}

const sparkBars = [];
const sparkHeights = [0.35, 0.55, 0.42, 0.72, 0.88, 0.64, 0.94, 0.78, 0.6, 0.84, 0.5, 0.4];
for (let i = 0; i < 12; i++) {
  const bar = document.createElement('div');
  bar.className = 'spark-bar';
  gsap.set(bar, { scaleY: sparkHeights[i] });
  sparksContainer.appendChild(bar);
  sparkBars.push(bar);
}

const fmt = (d) => `Oct ${String(d).padStart(2, '0')}`;

function pulseCell(day) {
  const cell = cells[day];
  if (!cell) return;
  const pill = cell.querySelector('.day-pill');
  const ring = cell.querySelector('.day-ring');
  gsap.fromTo(pill, { scale: 0.78 }, { scale: 1, duration: 0.36, ease: 'back.out(2.6)' });
  gsap.fromTo(
    ring,
    { scale: 0.85, opacity: 0.95 },
    { scale: 1.48, opacity: 0, duration: RING_DURATION, ease: 'power2.out' }
  );
}

let lastStart = -1;
let lastCursor = -1;
let lastLocked = false;

function renderRange(startDay, cursorDay, locked) {
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    const cell = cells[d];
    const band = cell.querySelector('.day-band');
    const isStart = d === startDay;
    const isEnd = d === cursorDay && cursorDay > startDay;
    const inRange = d >= startDay && d <= cursorDay && cursorDay > startDay;

    cell.classList.toggle('is-start', isStart);
    cell.classList.toggle('is-end', isEnd);
    cell.classList.toggle('is-in-range', inRange && !isStart && !isEnd);

    if (inRange) {
      gsap.set(band, { opacity: 1, scaleX: 1 });
    } else {
      gsap.set(band, { opacity: 0, scaleX: 0 });
    }
  }

  if (startDay !== lastStart) pulseCell(startDay);
  if (locked && !lastLocked) pulseCell(cursorDay);

  startReadout.textContent = fmt(startDay);
  endReadout.textContent = cursorDay > startDay ? fmt(cursorDay) : 'Sweeping…';
  const span = Math.max(1, cursorDay - startDay + 1);
  spanReadout.textContent = `${span} ${span === 1 ? 'day' : 'days'}`;

  startCard.classList.toggle('is-active', !locked);
  endCard.classList.toggle('is-active', cursorDay > startDay);
  stateDot.classList.toggle('is-locked', locked);
  phaseLabel.textContent = locked ? 'Range locked · Ready' : 'Sweeping date range';

  const activeBars = Math.round(((cursorDay - startDay) / 16) * sparkBars.length);
  sparkBars.forEach((bar, i) => {
    const hot = i <= activeBars;
    bar.classList.toggle('is-hot', hot);
    gsap.set(bar, { scaleY: hot ? Math.min(1, sparkHeights[i] * 1.12) : sparkHeights[i] * 0.55 });
  });

  lastStart = startDay;
  lastCursor = cursorDay;
  lastLocked = locked;
}

// Continuous clock-driven choreography so software rendering stays synced to wall time.
let manualMode = false;
let manualStart = null;
const CYCLE = SWEEP_SECONDS + HOLD_SECONDS;
const startTime = performance.now();

function tick(now) {
  if (!manualMode) {
    const elapsed = (now - startTime) / 1000;
    const rangeIndex = Math.floor(elapsed / CYCLE) % RANGES.length;
    const local = elapsed % CYCLE;
    const [startDay, endDay] = RANGES[rangeIndex];

    if (local < 0.35) {
      renderRange(startDay, startDay, false);
    } else if (local < SWEEP_SECONDS) {
      const t = (local - 0.35) / (SWEEP_SECONDS - 0.35);
      const eased = t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
      const cursor = Math.round(startDay + (endDay - startDay) * eased);
      renderRange(startDay, cursor, false);
    } else {
      renderRange(startDay, endDay, true);
    }
  }
  requestAnimationFrame(tick);
}

daysContainer.addEventListener('click', (event) => {
  const cell = event.target.closest('.day-cell[data-day]');
  if (!cell) return;
  const day = Number(cell.dataset.day);
  manualMode = true;
  if (manualStart === null || day < manualStart) {
    manualStart = day;
    renderRange(day, day, false);
  } else {
    renderRange(manualStart, day, true);
    manualStart = null;
  }
});

renderRange(RANGES[0][0], RANGES[0][0] + 1, false);
requestAnimationFrame(tick);
