/**
 * Timezone pin drag strip. A gold sun-pin rides a 24-hour axis shared by five city rows.
 * Dragging it (pointer captured on the knob, solved live on pointermove) advances the
 * meeting moment: each row's local clock rolls in odometer digit columns, the vertical
 * shared-daylight band shrinks from the pin to the last city's sunset and re-tints gold
 * once the pin sits inside the golden window, and the readouts follow the same value.
 */

// --- Tunables ---------------------------------------------------------------------------------
const H0 = 11; // first hour on the strip, New York time
const H1 = 19; // last hour on the strip
const START_HOUR = 12; // where the pin sits before anyone drags
const DAY_CLOSE = 18; // hour the shared daylight band closes (New York time)
const GOLD_FROM = 13.5; // golden window opens
const GOLD_TO = 15; // golden window closes
const ODO_MS = 300; // roll duration of one odometer digit
const SPAN = H1 - H0;
const CITIES = [
  { name: 'San Francisco', zone: 'PT · UTC−8', off: -3, day: [10, 22] },
  { name: 'Denver', zone: 'MT · UTC−7', off: -2, day: [9, 21] },
  { name: 'Chicago', zone: 'CT · UTC−6', off: -1, day: [8, 20] },
  { name: 'New York', zone: 'ET · UTC−5', off: 0, day: [7, 19] },
  { name: 'São Paulo', zone: 'BRT · UTC−3', off: 1, day: [6, 18] },
];
// ---------------------------------------------------------------------------------------------

const axis = document.querySelector('[data-axis]');
const rowsEl = document.querySelector('[data-rows]');
const lanes = document.querySelector('[data-lanes]');
const pin = document.querySelector('[data-pin]');
const band = document.querySelector('[data-band]');
const bandLbl = document.querySelector('[data-band-lbl]');
const syncEl = document.querySelector('[data-sync]');
const sharedEl = document.querySelector('[data-shared]');
const grip = document.querySelector('.grip');

const pad2 = (n) => String(n).padStart(2, '0');
// Minutes are floored so the header readout always matches the odometer digits exactly.
const fmtHour = (h) => pad2(Math.floor(h)) + ':' + pad2(Math.floor((h % 1) * 60));
const pct = (h) => ((h - H0) / SPAN) * 100 + '%';

// Hour ticks across the axis
for (let h = H0; h <= H1; h++) {
  const tick = document.createElement('div');
  tick.className = 'tick';
  tick.style.left = pct(h);
  tick.innerHTML = `<span>${pad2(h)}:00</span>`;
  axis.appendChild(tick);
}

// Golden window bracket
const golden = document.createElement('div');
golden.className = 'golden';
golden.style.left = pct(GOLD_FROM);
golden.style.width = ((GOLD_TO - GOLD_FROM) / SPAN) * 100 + '%';
golden.innerHTML = `<span>GOLDEN WINDOW ${fmtHour(GOLD_FROM)}–${fmtHour(GOLD_TO)} ET</span>`;
axis.appendChild(golden);

// City rows: name and odometer clock. The shared-daylight band is the only daylight
// drawing on the strip, so its edges are the ones the readout describes.
const clocks = CITIES.map((c, i) => {
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML =
    '<div class="name"><b>' + c.name + '</b><span>' + c.zone + '</span></div>' +
    '<div class="clock"></div>';
  rowsEl.appendChild(row);
  const clockEl = row.querySelector('.clock');
  const strips = [];
  for (let d = 0; d < 4; d++) {
    if (d === 2) {
      const colon = document.createElement('span');
      colon.className = 'colon';
      colon.textContent = ':';
      clockEl.appendChild(colon);
    }
    const col = document.createElement('span');
    col.className = 'dcol';
    const strip = document.createElement('span');
    strip.className = 'dstrip';
    strip.style.transitionDuration = ODO_MS + 'ms';
    strip.innerHTML = Array.from({ length: 10 }, (_, n) => `<i>${n}</i>`).join('');
    col.appendChild(strip);
    clockEl.appendChild(col);
    strips.push(strip);
  }
  // Row dot on the pin, at this row's centre
  const dot = document.createElement('span');
  dot.className = 'rowdot';
  dot.style.top = 56 + 42 + i * 84 + 'px';
  pin.appendChild(dot);
  return { strips, prev: [-1, -1, -1, -1], off: c.off };
});

// In-band drawing: faint hour grid, a dashed sun arc bowing upward from the pin's stem to
// the band's closing edge with a sun tick where it crosses each hour line, and per-row sun
// glyph + clock repeated at the band's opening edge so the shared window reads city by city.
const ARC_Y = 80; // arc baseline height inside the band, px
const ARC_RISE = 46; // how far the arc bows upward at mid-span, px
const SUN_GLYPH =
  '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">' +
  '<g stroke="currentColor" stroke-width="1.3" stroke-linecap="round">' +
  '<line x1="8" y1="0.6" x2="8" y2="2.8"/><line x1="8" y1="13.2" x2="8" y2="15.4"/>' +
  '<line x1="0.6" y1="8" x2="2.8" y2="8"/><line x1="13.2" y1="8" x2="15.4" y2="8"/>' +
  '<line x1="2.9" y1="2.9" x2="4.4" y2="4.4"/><line x1="11.6" y1="11.6" x2="13.1" y2="13.1"/>' +
  '<line x1="2.9" y1="13.1" x2="4.4" y2="11.6"/><line x1="11.6" y1="4.4" x2="13.1" y2="2.9"/>' +
  '</g><circle cx="8" cy="8" r="3.3" fill="currentColor"/></svg>';

band.insertAdjacentHTML(
  'afterbegin',
  '<svg class="band-svg" aria-hidden="true"><g class="grid"></g><path class="arc" d=""/><g class="sunticks"></g></svg>'
);
const gridG = band.querySelector('.band-svg .grid');
const arcPath = band.querySelector('.band-svg .arc');
const ticksG = band.querySelector('.band-svg .sunticks');

const bandClocks = CITIES.map((c, i) => {
  const el = document.createElement('div');
  el.className = 'band-clock';
  el.style.top = 42 + i * 84 + 'px';
  el.innerHTML = SUN_GLYPH + '<span></span>';
  band.appendChild(el);
  return el.lastElementChild;
});

// Two-line legend in the margin right of the band's closing edge
const legend = document.createElement('div');
legend.className = 'legend';
legend.innerHTML =
  '<span>BAND = ALL FIVE IN DAYLIGHT</span><span>CLOSES ' + fmtHour(DAY_CLOSE) + ' ET</span>';
lanes.appendChild(legend);
legend.style.left = 'calc(' + ((DAY_CLOSE - H0) / SPAN) * 100 + '% + 10px)';

function drawBandFill(p, laneW) {
  const bw = band.getBoundingClientRect().width;
  const bh = band.getBoundingClientRect().height;
  let grid = '';
  let ticks = '';
  for (let h = Math.ceil(p + 0.001); h <= DAY_CLOSE; h++) {
    const x = ((h - p) / SPAN) * laneW;
    grid += `<line x1="${x}" y1="0" x2="${x}" y2="${bh}"/>`;
    const u = bw > 0 ? x / bw : 0;
    ticks += `<circle class="suntick" cx="${x}" cy="${ARC_Y - 4 * u * (1 - u) * ARC_RISE}" r="5"/>`;
  }
  gridG.innerHTML = grid;
  ticksG.innerHTML = ticks;
  arcPath.setAttribute('d', `M 0 ${ARC_Y} Q ${bw / 2} ${ARC_Y - 2 * ARC_RISE} ${bw} ${ARC_Y}`);
}

let hours = START_HOUR;

function setClock(city, t) {
  const hh = Math.floor(t) % 24;
  const mm = Math.floor((t - Math.floor(t)) * 60);
  const digits = [Math.floor(hh / 10), hh % 10, Math.floor(mm / 10), mm % 10];
  digits.forEach((d, i) => {
    if (city.prev[i] !== d) {
      city.strips[i].style.transform = `translateY(-${d}em)`;
      city.prev[i] = d;
    }
  });
}

function setPin(p) {
  hours = p;
  const left = pct(p);
  const closePct = ((DAY_CLOSE - H0) / SPAN) * 100;
  const leftNum = ((p - H0) / SPAN) * 100;
  const laneW = lanes.getBoundingClientRect().width;
  pin.style.left = left;
  band.style.left = left;
  band.style.width = Math.max(0, closePct - leftNum) + '%';
  const gold = p >= GOLD_FROM;
  band.classList.toggle('gold', gold);
  sharedEl.classList.toggle('gold', gold);
  const shared = Math.max(0, DAY_CLOSE - p).toFixed(1);
  bandLbl.textContent = 'SHARED DAYLIGHT · ' + shared + 'H';
  bandLbl.classList.toggle('off', closePct - leftNum < (150 / laneW) * 100);
  drawBandFill(p, laneW);
  syncEl.innerHTML = `${fmtHour(p)} <small>NEW YORK</small>`;
  sharedEl.textContent = 'SHARED DAYLIGHT ' + shared + 'H LEFT';
  clocks.forEach((city, i) => {
    const t = (p + city.off + 24) % 24;
    setClock(city, t);
    bandClocks[i].textContent = fmtHour(t);
  });
}

setPin(START_HOUR);

// Drag: press the sun-pin, solve live while the pointer moves
let dragging = false;
grip.addEventListener('pointerdown', (e) => {
  dragging = true;
  grip.setPointerCapture(e.pointerId);
  e.preventDefault();
});
grip.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const rect = lanes.getBoundingClientRect();
  const t = H0 + ((e.clientX - rect.left) / rect.width) * SPAN;
  setPin(Math.min(DAY_CLOSE, Math.max(H0 + 0.02, t)));
});
const endDrag = () => {
  dragging = false;
};
grip.addEventListener('pointerup', endDrag);
grip.addEventListener('pointercancel', endDrag);
