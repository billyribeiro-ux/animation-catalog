/**
 * Floorplan service shift. The reseat runs through the View Transitions API with
 * view-transition-class groups: every waiter chip carries its own name and gets generated
 * arc keyframes on ::view-transition-group(<name>), the table lamps crossfade inside their
 * class group, and the pass chit prints through a stepped clip-path on
 * ::view-transition-new(chit). A rAF fallback runs the same choreography on the live
 * elements where startViewTransition is unavailable.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ARC_MS = 1450; // duration of one waiter's arc
const CHIT_DELAY_MS = 550; // delay before the chit starts printing
const ARC_KEYS = [0, 0.18, 0.36, 0.5, 0.64, 0.82, 1]; // arc sample points
const LIFT_BASE = 88; // px of arc lift above the straight line
const LIFT_PER_PX = 0.35; // extra lift per px of vertical travel
const LIFT_RISE_EXTRA = 80; // chips flying UP a row arc higher, clear of the row they cross
const SHIFT_TIME = '18:00';
const COLS = [12, 32, 52, 72]; // table columns, % of the plan panel
const ROWS = [32, 66]; // table rows, % of the plan panel
const SERVERS = [
  { id: 'ava', name: 'Ava', hue: '#cfa13e' },
  { id: 'noor', name: 'Noor', hue: '#c97a5a' },
  { id: 'theo', name: 'Theo', hue: '#9ab08a' },
  { id: 'mia', name: 'Mia', hue: '#8fb0b8' },
];
// ---------------------------------------------------------------------------------------------

const plan = document.querySelector('.plan');
const btn = document.querySelector('.shift-btn');
const status = document.querySelector('.status');
const pads = [];
const lamps = [];
const tables = [];
const chips = {};

const seatsFor = (rot) => {
  const out = [];
  for (let i = 0; i < SERVERS.length; i++) {
    const a = (i * 2 + rot * 2) % 8;
    out.push([a, a + 1]);
  }
  return out;
};

for (let i = 0; i < 8; i++) {
  const col = i % 4;
  const row = i < 4 ? 0 : 1;
  const table = document.createElement('div');
  table.className = 'table';
  table.style.left = COLS[col] + '%';
  table.style.top = ROWS[row] + '%';
  table.textContent = 'T' + (i + 1);
  plan.appendChild(table);
  tables.push(table);
  const lamp = document.createElement('div');
  lamp.className = 'lamp';
  lamp.style.left = `calc(${COLS[col]}% + 34px)`;
  lamp.style.top = `calc(${ROWS[row]}% - 62px)`;
  plan.appendChild(lamp);
  lamps.push(lamp);
  const pad = document.createElement('div');
  pad.className = 'pad';
  pad.style.left = COLS[col] + '%';
  pad.style.top = `calc(${ROWS[row]}% + 82px)`;
  plan.appendChild(pad);
  pads.push(pad);
}

const pass = document.createElement('div');
pass.className = 'pass';
pass.innerHTML = '<div class="pass-label">Pass · printer</div><div class="slotbar"></div><div class="tray"></div>';
plan.appendChild(pass);
const tray = pass.querySelector('.tray');

let rotation = 0;
let busy = false;
let seats = seatsFor(0);

function seatChip(chip, pair) {
  const pad = pads[pair[0]];
  chip.style.left = pad.style.left;
  chip.style.top = pad.style.top;
  chip.querySelector('em').textContent = 'T' + (pair[0] + 1) + '·T' + (pair[1] + 1);
}

SERVERS.forEach((s, i) => {
  const chip = document.createElement('div');
  chip.className = 'waiter wt-' + s.id;
  chip.style.setProperty('--hue', s.hue);
  chip.innerHTML = '<span class="dot"></span><b>' + s.name + '</b><em></em>';
  plan.appendChild(chip);
  chips[s.id] = chip;
  seatChip(chip, seats[i]);
});

function paintSections(currentSeats) {
  lamps.forEach((lamp, t) => {
    const i = currentSeats.findIndex((pair) => pair.includes(t));
    lamp.style.background = SERVERS[i].hue;
    tables[t].style.setProperty('--hue', SERVERS[i].hue);
  });
}
paintSections(seats);

function chitText(currentSeats) {
  const rows = currentSeats
    .map((pair, i) => `<div>${SERVERS[i].name.toUpperCase()} → T${pair[0] + 1} · T${pair[1] + 1}</div>`)
    .join('');
  return `<h3>PASS CHIT ${SHIFT_TIME}</h3>${rows}<div>RESEAT COMPLETE</div>`;
}

const arcStyle = document.createElement('style');
document.head.appendChild(arcStyle);

function injectArcs(flights) {
  let css = '';
  flights.forEach((f) => {
    let kf = '@keyframes arc-' + f.id + ' {';
    for (const t of ARC_KEYS) {
      // The group pseudo's base transform already carries the new seat's position, so the
      // keyframes must give ABSOLUTE page coordinates along the arc, not offsets.
      const x = f.x0 + f.dx * t;
      const y = f.y0 + f.dy * t - f.lift * Math.sin(Math.PI * t);
      kf += Math.round(t * 100) + '% { transform: translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px); }';
    }
    css += kf + '}' + `::view-transition-group(wt-${f.id}) { animation: arc-${f.id} ${ARC_MS}ms linear both; }`;
  });
  arcStyle.textContent = css;
}

function seated() {
  rotation += 1;
  btn.disabled = false;
  btn.textContent = 'Run shift change';
  status.textContent = 'New seating set — chit printed at the pass';
}

function runFallback(flights, apply) {
  document.documentElement.classList.add('no-vt');
  apply();
  tray.querySelector('.chit').classList.add('printing');
  flights.forEach((f) => {
    chips[f.id].style.zIndex = 5;
    chips[f.id].style.transform = `translate(${-f.dx}px, ${-f.dy}px)`;
  });
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - t0) / ARC_MS);
    const e = p < 0.5 ? 2 * p * p : 1 - (2 * p - 2) * (2 * p - 2) / 2;
    flights.forEach((f) => {
      const x = -f.dx * (1 - e);
      const y = -f.dy * (1 - e) - f.lift * Math.sin(Math.PI * e);
      chips[f.id].style.transform = `translate(${x}px, ${y}px)`;
    });
    if (p < 1) requestAnimationFrame(step);
    else {
      flights.forEach((f) => {
        chips[f.id].style.transform = '';
        chips[f.id].style.zIndex = '';
      });
      tray.querySelector('.chit').classList.remove('printing');
      seated();
    }
  };
  requestAnimationFrame(step);
}

btn.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  btn.disabled = true;
  btn.textContent = 'Reseating…';
  status.textContent = 'Shift change in motion — chips in flight';
  const next = seatsFor(rotation + 1);

  const flights = SERVERS.map((s, i) => {
    const rect = chips[s.id].getBoundingClientRect();
    const pad = pads[next[i][0]].getBoundingClientRect();
    const dx = pad.left + pad.width / 2 - (rect.left + rect.width / 2);
    const dy = pad.top + pad.height / 2 - (rect.top + rect.height / 2);
    return {
      id: s.id,
      x0: rect.left,
      y0: rect.top,
      dx,
      dy,
      lift: LIFT_BASE + Math.min(80, Math.abs(dy) * LIFT_PER_PX) + (dy < -60 ? LIFT_RISE_EXTRA : 0),
    };
  });

  const apply = () => {
    seats = next;
    SERVERS.forEach((s, i) => seatChip(chips[s.id], seats[i]));
    paintSections(seats);
    let chit = tray.querySelector('.chit');
    if (!chit) {
      chit = document.createElement('div');
      chit.className = 'chit';
      tray.appendChild(chit);
    }
    chit.innerHTML = chitText(seats);
  };

  if (document.startViewTransition) {
    injectArcs(flights);
    document.startViewTransition(apply).finished.finally(seated);
  } else {
    runFallback(flights, apply);
  }
});
