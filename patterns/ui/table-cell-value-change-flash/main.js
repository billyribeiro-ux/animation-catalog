/**
 * Table cell value-change flash.
 *
 * Numeric cells flash with a directional highlight wash (emerald on uptick, rose on downtick),
 * sharp attack and smooth exponential decay whenever a quote updates. A deterministic feed
 * ticks across distinct row batches so live changes remain legible without visual noise.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TICK_INTERVAL = 0.62; // seconds between live market update batches
const FLASH_DURATION = 1.05; // seconds for the cell highlight wash to decay
const ATTACK_DURATION = 0.08; // seconds for the flash peak to arrive
const UP_BG = 'rgba(34, 211, 122, 0.34)'; // uptick highlight tint
const UP_BORDER = '#22d37a'; // uptick accent edge & text peak
const DOWN_BG = 'rgba(244, 63, 94, 0.34)'; // downtick highlight tint
const DOWN_BORDER = '#fb7185'; // downtick accent edge & text peak
// ---------------------------------------------------------------------------------------------

const INSTRUMENTS = [
  { sym: 'NVDA', name: 'Nvidia Corp.', sector: 'Semiconductors', price: 138.42, change: 2.18, vol: 48.2 },
  { sym: 'ASML', name: 'ASML Holding', sector: 'Lithography', price: 742.15, change: -0.64, vol: 14.6 },
  { sym: 'MSFT', name: 'Microsoft Corp.', sector: 'Cloud Systems', price: 428.90, change: 0.94, vol: 26.4 },
  { sym: 'TSM', name: 'Taiwan Semi', sector: 'Foundry', price: 194.60, change: 1.45, vol: 31.8 },
  { sym: 'AAPL', name: 'Apple Inc.', sector: 'Consumer Tech', price: 229.34, change: -0.32, vol: 41.5 },
  { sym: 'AMZN', name: 'Amazon.com', sector: 'Commerce & AWS', price: 206.75, change: 1.12, vol: 35.1 },
  { sym: 'META', name: 'Meta Platforms', sector: 'Interactive Media', price: 589.10, change: -0.88, vol: 19.3 },
  { sym: 'AVGO', name: 'Broadcom Inc.', sector: 'Networking Silicon', price: 176.48, change: 1.76, vol: 24.9 },
];

// Scripted waves ensure distinct rows and directions flash cleanly on every beat.
const WAVES = [
  [
    { row: 0, delta: 1.18, volDelta: 1.4 },
    { row: 2, delta: -0.85, volDelta: 0.9 },
    { row: 5, delta: 0.96, volDelta: 1.2 },
  ],
  [
    { row: 1, delta: -3.45, volDelta: 1.1 },
    { row: 3, delta: 1.62, volDelta: 1.7 },
    { row: 6, delta: 2.84, volDelta: 0.8 },
  ],
  [
    { row: 4, delta: -1.14, volDelta: 1.6 },
    { row: 7, delta: 1.38, volDelta: 1.3 },
    { row: 0, delta: -0.74, volDelta: 1.1 },
  ],
  [
    { row: 2, delta: 1.44, volDelta: 1.0 },
    { row: 5, delta: -1.12, volDelta: 1.5 },
    { row: 1, delta: 4.10, volDelta: 0.9 },
  ],
];

const tbody = document.querySelector('[data-tbody]');
const ticksEl = document.querySelector('[data-ticks]');
const clockEl = document.querySelector('[data-clock]');
const burstBtn = document.querySelector('[data-burst]');

const rowEls = INSTRUMENTS.map((item, idx) => {
  const tr = document.createElement('tr');
  const spread = +(item.price * 0.0006).toFixed(2);
  const bid = item.price - spread;
  const ask = item.price + spread;
  const pos = item.change >= 0;
  tr.innerHTML = `
    <td>
      <div class="sym-cell">
        <span class="ticker-badge">${item.sym}</span>
        <div>
          <span class="asset-name">${item.name}</span>
          <span class="asset-sector">${item.sector}</span>
        </div>
      </div>
    </td>
    <td class="flash-cell" data-field="price">
      <div class="flash-wash"></div>
      <span class="cell-val"><span class="dir-arrow">▲</span><span class="num-text">${item.price.toFixed(2)}</span></span>
    </td>
    <td class="flash-cell" data-field="bid">
      <div class="flash-wash"></div>
      <span class="cell-val"><span class="num-text">${bid.toFixed(2)}</span></span>
    </td>
    <td class="flash-cell" data-field="ask">
      <div class="flash-wash"></div>
      <span class="cell-val"><span class="num-text">${ask.toFixed(2)}</span></span>
    </td>
    <td class="flash-cell" data-field="change">
      <div class="flash-wash"></div>
      <span class="cell-val"><span class="delta-chip ${pos ? 'pos' : 'neg'}">${pos ? '+' : ''}${item.change.toFixed(2)}%</span></span>
    </td>
    <td class="flash-cell" data-field="vol">
      <div class="flash-wash"></div>
      <span class="cell-val vol-bar-wrap">
        <span class="vol-track"><span class="vol-fill" style="width:${Math.min(100, item.vol * 1.8)}%"></span></span>
        <span class="num-text">${item.vol.toFixed(1)}M</span>
      </span>
    </td>
  `;
  tr.style.cursor = 'pointer';
  tr.addEventListener('click', () => {
    const dir = Math.random() > 0.45 ? 1 : -1;
    applyUpdate(idx, dir * +(item.price * 0.006).toFixed(2), 0.9);
  });
  tbody.appendChild(tr);

  return {
    tr,
    price: tr.querySelector('[data-field="price"]'),
    bid: tr.querySelector('[data-field="bid"]'),
    ask: tr.querySelector('[data-field="ask"]'),
    change: tr.querySelector('[data-field="change"]'),
    vol: tr.querySelector('[data-field="vol"]'),
  };
});

function flashCell(cell, isUp, delay = 0) {
  const wash = cell.querySelector('.flash-wash');
  const text = cell.querySelector('.num-text');
  const arrow = cell.querySelector('.dir-arrow');
  const bg = isUp ? UP_BG : DOWN_BG;
  const accent = isUp ? UP_BORDER : DOWN_BORDER;

  gsap.killTweensOf([wash, text, arrow]);
  gsap.set(wash, { backgroundColor: bg, borderLeftColor: accent, opacity: 0 });

  gsap
    .timeline({ delay })
    .to(wash, { opacity: 1, duration: ATTACK_DURATION, ease: 'power2.out' }, 0)
    .to(wash, { opacity: 0, duration: FLASH_DURATION, ease: 'power2.out' }, ATTACK_DURATION);

  if (text) {
    gsap
      .timeline({ delay })
      .to(text, { color: accent, duration: ATTACK_DURATION, ease: 'power2.out' }, 0)
      .to(text, { color: '#dce4f0', duration: FLASH_DURATION, ease: 'power2.out' }, ATTACK_DURATION);
  }
  if (arrow) {
    arrow.textContent = isUp ? '▲' : '▼';
    arrow.style.color = accent;
    gsap
      .timeline({ delay })
      .to(arrow, { opacity: 1, duration: ATTACK_DURATION }, 0)
      .to(arrow, { opacity: 0, duration: FLASH_DURATION, ease: 'power2.out' }, ATTACK_DURATION);
  }
}

let tickCount = 1;
let baseSeconds = 14 * 3600 + 32 * 60 + 1;

function bumpClock() {
  tickCount++;
  baseSeconds++;
  ticksEl.textContent = String(tickCount).padStart(3, '0');
  const h = String(Math.floor(baseSeconds / 3600) % 24).padStart(2, '0');
  const m = String(Math.floor((baseSeconds % 3600) / 60)).padStart(2, '0');
  const s = String(baseSeconds % 60).padStart(2, '0');
  clockEl.textContent = `${h}:${m}:${s}`;
}

function applyUpdate(rowIndex, delta, volDelta) {
  const item = INSTRUMENTS[rowIndex];
  const cells = rowEls[rowIndex];
  const isUp = delta >= 0;

  item.price = Math.max(1, +(item.price + delta).toFixed(2));
  item.change = +(item.change + (delta / item.price) * 100).toFixed(2);
  item.vol = +(item.vol + volDelta).toFixed(1);

  const spread = +(item.price * 0.0006).toFixed(2);
  const bid = item.price - spread;
  const ask = item.price + spread;

  cells.price.querySelector('.num-text').textContent = item.price.toFixed(2);
  cells.bid.querySelector('.num-text').textContent = bid.toFixed(2);
  cells.ask.querySelector('.num-text').textContent = ask.toFixed(2);

  const chip = cells.change.querySelector('.delta-chip');
  const pos = item.change >= 0;
  chip.className = `delta-chip ${pos ? 'pos' : 'neg'}`;
  chip.textContent = `${pos ? '+' : ''}${item.change.toFixed(2)}%`;

  cells.vol.querySelector('.num-text').textContent = `${item.vol.toFixed(1)}M`;
  const bar = cells.vol.querySelector('.vol-fill');
  gsap.to(bar, { width: `${Math.min(100, item.vol * 1.65)}%`, duration: 0.45, ease: 'power2.out' });

  flashCell(cells.price, isUp, 0);
  flashCell(cells.bid, isUp, 0.04);
  flashCell(cells.ask, isUp, 0.07);
  flashCell(cells.change, isUp, 0.05);
  flashCell(cells.vol, isUp, 0.09);
}

let waveIndex = 0;
function runWave() {
  const wave = WAVES[waveIndex % WAVES.length];
  waveIndex++;
  bumpClock();
  wave.forEach((step, idx) => {
    applyUpdate(step.row, step.delta, step.volDelta);
    if (idx === 0) return;
  });
}

burstBtn.addEventListener('click', runWave);

// Fire an opening wave right away, then keep stepping on a steady interval.
gsap.delayedCall(0.12, () => {
  runWave();
  gsap.timeline({ repeat: -1 }).call(runWave, null, TICK_INTERVAL);
});
