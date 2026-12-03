/**
 * Ticker tape stock strip: renders dual opposing seamless financial and telemetry ribbons
 * driven by modular pixel offsets, while periodic quote updates nudge prices and flash
 * emerald or coral highlights across matching duplicate cells.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED_TOP = 155; // px per second for the upper market tape moving left
const SPEED_BOTTOM = 130; // px per second for the lower telemetry tape moving right
const FLASH_INTERVAL = 0.45; // seconds between live quote ticks and highlight flashes
const FLASH_DURATION = 0.75; // seconds for a cell highlight flash to fade out
// ---------------------------------------------------------------------------------------------

const MARKET_ITEMS = [
  { sym: 'NVDA', val: 942.8, decimals: 2, delta: 2.84, unit: '%', tone: 'up' },
  { sym: 'AAPL', val: 228.15, decimals: 2, delta: 0.62, unit: '%', tone: 'up' },
  { sym: 'TSLA', val: 264.4, decimals: 2, delta: -1.35, unit: '%', tone: 'down' },
  { sym: 'MSFT', val: 456.9, decimals: 2, delta: 1.18, unit: '%', tone: 'up' },
  { sym: 'SPX', val: 5892.4, decimals: 1, delta: 0.44, unit: '%', tone: 'up' },
  { sym: 'BTC', val: 96420, decimals: 0, delta: 3.91, unit: '%', tone: 'up' },
  { sym: 'EUR/USD', val: 1.0842, decimals: 4, delta: -0.14, unit: '%', tone: 'down' },
  { sym: 'XAU', val: 2748.5, decimals: 1, delta: 0.29, unit: '%', tone: 'up' },
];

const TELEMETRY_ITEMS = [
  { sym: 'NYC-LDN', val: 68.2, decimals: 1, delta: -0.8, unit: 'ms', tone: 'up', suffix: 'ms' },
  { sym: 'TOK-SGP', val: 61.4, decimals: 1, delta: 0.4, unit: 'ms', tone: 'neutral', suffix: 'ms' },
  { sym: 'VIX', val: 13.84, decimals: 2, delta: -4.12, unit: '%', tone: 'down' },
  { sym: 'US10Y', val: 4.18, decimals: 2, delta: 0.03, unit: 'bp', tone: 'neutral', suffix: '%' },
  { sym: 'DEPTH-A', val: 98.6, decimals: 1, delta: 1.2, unit: '%', tone: 'up', suffix: '' },
  { sym: 'VOL-24H', val: 4.82, decimals: 2, delta: 12.4, unit: '%', tone: 'up', suffix: 'B' },
  { sym: 'FRA-ZRH', val: 8.9, decimals: 1, delta: -0.2, unit: 'ms', tone: 'up', suffix: 'ms' },
  { sym: 'SHARPE', val: 2.41, decimals: 2, delta: 0.08, unit: '', tone: 'neutral' },
];

const topTrack = document.querySelector('[data-track-top]');
const bottomTrack = document.querySelector('[data-track-bottom]');
const clockEl = document.querySelector('[data-clock]');
const rateEl = document.querySelector('[data-rate]');
const latEl = document.querySelector('[data-lat]');

function formatDelta(item) {
  const arrow = item.delta > 0 ? '▲' : item.delta < 0 ? '▼' : '●';
  const sign = item.delta > 0 ? '+' : '';
  return `${arrow} ${sign}${item.delta.toFixed(2)}${item.unit}`;
}

function formatVal(item) {
  return `${item.val.toFixed(item.decimals)}${item.suffix || ''}`;
}

function buildRibbon(track, items) {
  const refs = items.map(() => []);
  for (let copy = 0; copy < 2; copy++) {
    const group = document.createElement('div');
    group.className = 'tape-group';
    if (copy === 1) group.setAttribute('aria-hidden', 'true');
    items.forEach((item, idx) => {
      const cell = document.createElement('div');
      cell.className = 'tick';
      cell.innerHTML = `
        <span class="sym">${item.sym}</span>
        <span class="val" data-v>${formatVal(item)}</span>
        <span class="badge ${item.tone}" data-d>${formatDelta(item)}</span>
      `;
      group.appendChild(cell);
      refs[idx].push({
        cell,
        valEl: cell.querySelector('[data-v]'),
        deltaEl: cell.querySelector('[data-d]'),
      });
    });
    track.appendChild(group);
  }
  return { track, items, refs, loopW: 1 };
}

const topRibbon = buildRibbon(topTrack, MARKET_ITEMS);
const bottomRibbon = buildRibbon(bottomTrack, TELEMETRY_ITEMS);

function measure() {
  topRibbon.loopW = Math.max(1, topTrack.firstElementChild.getBoundingClientRect().width);
  bottomRibbon.loopW = Math.max(1, bottomTrack.firstElementChild.getBoundingClientRect().width);
}

let pulseIndex = 0;
function triggerQuoteFlash() {
  const targetRibbon = pulseIndex % 2 === 0 ? topRibbon : bottomRibbon;
  const idx = (pulseIndex * 3) % targetRibbon.items.length;
  const item = targetRibbon.items[idx];
  const stepDir = pulseIndex % 3 === 0 ? -1 : 1;
  const bump = stepDir * (item.decimals >= 3 ? 0.0007 : item.decimals === 0 ? 45 : 0.35);

  item.val = Math.max(0.01, item.val + bump);
  item.delta = Number((item.delta + stepDir * 0.09).toFixed(2));
  item.tone = item.delta > 0.05 ? 'up' : item.delta < -0.05 ? 'down' : 'neutral';

  const flashBg =
    item.tone === 'up'
      ? 'rgba(44, 230, 139, 0.24)'
      : item.tone === 'down'
        ? 'rgba(255, 87, 120, 0.24)'
        : 'rgba(245, 194, 73, 0.22)';

  targetRibbon.refs[idx].forEach(({ cell, valEl, deltaEl }) => {
    valEl.textContent = formatVal(item);
    deltaEl.textContent = formatDelta(item);
    deltaEl.className = `badge ${item.tone}`;
    gsap.fromTo(
      cell,
      { backgroundColor: flashBg },
      { backgroundColor: 'rgba(0, 0, 0, 0)', duration: FLASH_DURATION, ease: 'power2.out', overwrite: true }
    );
  });

  rateEl.textContent = `${(93400 + ((pulseIndex * 719) % 2400)).toLocaleString('en-US')} /S`;
  latEl.textContent = `${(10.8 + ((pulseIndex * 3) % 14) * 0.1).toFixed(1)} MS`;
  pulseIndex += 1;
}

const startTime = performance.now();
let lastFlashAt = -1;

function update() {
  const elapsed = (performance.now() - startTime) / 1000;

  // Seamless opposing horizontal glides.
  const topOffset = (elapsed * SPEED_TOP) % topRibbon.loopW;
  const bottomOffset = (elapsed * SPEED_BOTTOM) % bottomRibbon.loopW;
  gsap.set(topTrack, { x: -topOffset });
  gsap.set(bottomTrack, { x: -bottomRibbon.loopW + bottomOffset });

  // Live session UTC readout.
  const totalSec = 14 * 3600 + 32 * 60 + 8 + elapsed;
  const h = String(Math.floor(totalSec / 3600) % 24).padStart(2, '0');
  const m = String(Math.floor(totalSec / 60) % 60).padStart(2, '0');
  const s = String(Math.floor(totalSec) % 60).padStart(2, '0');
  const d = Math.floor((totalSec * 10) % 10);
  clockEl.textContent = `${h}:${m}:${s}.${d}`;

  const flashBucket = Math.floor(elapsed / FLASH_INTERVAL);
  if (flashBucket > lastFlashAt) {
    lastFlashAt = flashBucket;
    triggerQuoteFlash();
  }
}

document.fonts.ready.then(() => {
  measure();
  update();
  gsap.ticker.add(update);
});

window.addEventListener('resize', measure);
