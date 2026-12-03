/**
 * Number odometer: each numeral occupies a clipped vertical reel containing two copies of
 * digits 0–9 (20 slots total). Updating to a new quarter rolls every reel smoothly through
 * intermediate numbers with staggered timing so the wheels spin like a physical counter.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_DURATION = 1.38; // seconds for each digit column to complete its roll
const DIGIT_STAGGER = 0.045; // seconds between successive digit reels
const EXTRA_TURNS = 1; // full 10-digit drum rotations added for mechanical travel
// ---------------------------------------------------------------------------------------------

const QUARTERS = [
  {
    id: 'Q1',
    label: 'Q1 2026 · Cleared Treasury Volume (USD)',
    delta: '+14.2% QoQ',
    volume: '$1,482,950',
    batches: '14,280',
    precision: '99.42%',
    bars: [0.35, 0.52, 0.44, 0.72, 0.58, 0.68, 0.48, 0.62],
  },
  {
    id: 'Q2',
    label: 'Q2 2026 · Cleared Treasury Volume (USD)',
    delta: '+28.6% QoQ',
    volume: '$3,916,480',
    batches: '38,715',
    precision: '99.84%',
    bars: [0.58, 0.74, 0.66, 0.92, 0.78, 0.85, 0.7, 0.88],
  },
  {
    id: 'Q3',
    label: 'Q3 2026 · Cleared Treasury Volume (USD)',
    delta: '+41.9% QoQ',
    volume: '$6,274,830',
    batches: '52,940',
    precision: '99.91%',
    bars: [0.76, 0.84, 0.72, 0.96, 0.88, 0.94, 0.82, 0.9],
  },
  {
    id: 'Q4',
    label: 'Q4 2026 · Cleared Treasury Volume (USD)',
    delta: '+56.4% QoQ',
    volume: '$8,759,210',
    batches: '79,365',
    precision: '99.98%',
    bars: [0.88, 0.92, 0.85, 1.0, 0.94, 0.98, 0.9, 0.96],
  },
];

// Each reel holds 30 stacked digits (3 copies of 0–9) so rolling forward by 10+ never wraps awkwardly.
const REEL_COPIES = 3;
const TOTAL_SLOTS = REEL_COPIES * 10;

function createOdometer(container, templateStr) {
  const columns = [];
  for (const ch of templateStr) {
    if (ch >= '0' && ch <= '9') {
      const cell = document.createElement('span');
      cell.className = 'odo-cell';
      const reel = document.createElement('span');
      reel.className = 'odo-reel';
      for (let i = 0; i < TOTAL_SLOTS; i++) {
        const d = document.createElement('span');
        d.className = 'odo-digit';
        d.textContent = String(i % 10);
        reel.appendChild(d);
      }
      cell.appendChild(reel);
      container.appendChild(cell);
      const digit = Number(ch);
      gsap.set(reel, { yPercent: -(digit * (100 / TOTAL_SLOTS)) });
      columns.push({ reel, digit });
    } else {
      const sym = document.createElement('span');
      sym.className = 'odo-static';
      sym.textContent = ch;
      container.appendChild(sym);
    }
  }
  return columns;
}

const volumeCols = createOdometer(document.querySelector('[data-odo="volume"]'), QUARTERS[0].volume);
const batchCols = createOdometer(document.querySelector('[data-odo="batches"]'), QUARTERS[0].batches);
const precCols = createOdometer(document.querySelector('[data-odo="precision"]'), QUARTERS[0].precision);

const tabsHost = document.querySelector('[data-tabs]');
const periodLabel = document.querySelector('[data-period-label]');
const deltaEl = document.querySelector('[data-delta]');
const bars = [...document.querySelectorAll('[data-bars] .bar')];

let current = 0;
let activeTl = null;

bars.forEach((bar, i) => {
  gsap.set(bar, { scaleY: QUARTERS[0].bars[i] });
});

const tabButtons = QUARTERS.map((q, idx) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tab';
  btn.textContent = q.id;
  btn.setAttribute('aria-current', idx === 0 ? 'true' : 'false');
  btn.addEventListener('click', () => goToQuarter(idx));
  tabsHost.appendChild(btn);
  return btn;
});

function rollColumns(tl, cols, valueStr, startTime) {
  const digits = [...valueStr].filter((ch) => ch >= '0' && ch <= '9').map(Number);
  cols.forEach((col, idx) => {
    const startDigit = col.digit;
    const endDigit = digits[idx];
    // Reset to base copy [0..9] before rolling forward into copy [10..29].
    gsap.set(col.reel, { yPercent: -(startDigit * (100 / TOTAL_SLOTS)) });
    let targetSlot = EXTRA_TURNS * 10 + endDigit;
    if (targetSlot <= startDigit) targetSlot += 10;
    const finalSlot = endDigit;

    tl.to(
      col.reel,
      {
        yPercent: -(targetSlot * (100 / TOTAL_SLOTS)),
        duration: ROLL_DURATION,
        ease: 'power3.inOut',
        onComplete() {
          col.digit = endDigit;
          gsap.set(col.reel, { yPercent: -(finalSlot * (100 / TOTAL_SLOTS)) });
        },
      },
      startTime + idx * DIGIT_STAGGER
    );
  });
}

function goToQuarter(nextIndex) {
  const target = (nextIndex + QUARTERS.length) % QUARTERS.length;
  if (target === current) return;

  if (activeTl) activeTl.progress(1).kill();

  current = target;
  const data = QUARTERS[target];

  tabButtons.forEach((b, idx) => b.setAttribute('aria-current', idx === target ? 'true' : 'false'));
  periodLabel.textContent = data.label;
  deltaEl.textContent = data.delta;

  const tl = gsap.timeline();
  rollColumns(tl, volumeCols, data.volume, 0);
  rollColumns(tl, batchCols, data.batches, 0.08);
  rollColumns(tl, precCols, data.precision, 0.14);

  bars.forEach((bar, i) => {
    tl.to(bar, { scaleY: data.bars[i], duration: ROLL_DURATION * 0.85, ease: 'power3.inOut' }, i * 0.04);
  });

  activeTl = tl;
}

document.querySelector('[data-cycle]').addEventListener('click', () => goToQuarter(current + 1));
