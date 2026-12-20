/**
 * Tote board. Every lamp on the board is a bulb in a 3x5 matrix and the render is a pure
 * function of the clock: the morning book holds, then the PLACE column steps in, the WIN
 * column follows, the favourite's price crashes last under a heavier bloom and the FAV lamp
 * jumps to its row. The board then powers down and relights on the morning book, and loops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHANGE_T0 = 1.7; // seconds when the board starts stepping
const PLACE_STAGGER = 0.12; // seconds between place-column cells
const WIN_STAGGER = 0.14; // seconds between win-column cells
const FLIP_TIME = 0.5; // seconds one cell takes to change
const FAV_SURGE_AT = 3.2; // seconds when the favourite's price crashes
const FLIP_FAV = 0.62; // seconds the favourite's cell takes
const RESET_AT = 6.9; // seconds when the board powers down
const POWER_UP_AT = 7.35; // seconds when the morning book relights
const ROW_SWEEP = 0.05; // seconds between rows in the power sweeps
const LOOP = 8.2; // seconds in the full loop
const SEED = 11; // seed of the per-bulb switch order — the same run every time
// ---------------------------------------------------------------------------------------------

// 3 wide x 5 tall bulb font. Plain rectilinear zero, unambiguous digits.
const FONT = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '001', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  '/': ['001', '001', '010', '100', '100'],
  ' ': ['000', '000', '000', '000', '000'],
};

// Runner name, morning win, morning place. FAV_A holds the morning favourite's row.
const RUNNERS = [
  ['NORTH SEA GALE', ' 8/1', ' 2/1'],
  ['BRASS MONKEY', ' 5/2', ' 4/5'],
  ['SEVEN BRIDGES', '12/1', ' 3/1'],
  ['IVORY HOPE', ' 6/1', ' 6/4'],
  ['MOLLY CODDLE', ' 3/1', ' 4/5'],
  ['PENNY WHISTLE', ' 7/2', ' 4/5'],
  ['HARBOUR LIGHTS', '20/1', ' 5/1'],
  ['TIN SOLDIER', '10/1', ' 5/2'],
];
const ODDS_B = {
  win: ['10/1', ' 3/1', '16/1', ' 4/5', ' 7/2', ' 9/2', '25/1', '12/1'],
  place: [' 5/2', ' 6/4', ' 4/1', ' 1/3', ' 6/4', ' 2/1', ' 6/1', ' 4/1'],
};
const FAV_A = 1; // BRASS MONKEY at 5/2
const FAV_B = 3; // IVORY HOPE crashes to 4/5
const FAV_LAMP_T = FAV_SURGE_AT + FLIP_FAV;

let seed = SEED;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const makeCell = (text) => {
  const el = document.createElement('div');
  el.className = 'cell';
  const bulbs = [];
  for (const ch of text) {
    const charEl = document.createElement('div');
    charEl.className = 'char';
    for (let j = 0; j < 15; j++) {
      const b = document.createElement('i');
      charEl.appendChild(b);
      bulbs.push(b);
    }
    el.appendChild(charEl);
  }
  return { el, bulbs };
};

const rowsEl = document.getElementById('rows');
const cells = [];
const favLamps = [];
RUNNERS.forEach((runner, idx) => {
  const row = document.createElement('div');
  row.className = 'row';

  const no = makeCell(String(idx + 1));
  row.appendChild(no.el);

  const name = document.createElement('div');
  name.className = 'name';
  name.textContent = runner[0];
  row.appendChild(name);

  const win = makeCell(runner[1]);
  const place = makeCell(runner[2]);
  row.appendChild(win.el);
  row.appendChild(place.el);

  const fav = document.createElement('div');
  fav.className = 'fav';
  const lamp = document.createElement('i');
  fav.appendChild(lamp);
  row.appendChild(fav);
  favLamps.push(lamp);

  rowsEl.appendChild(row);

  const isFav = idx === FAV_B;
  cells.push({ row: idx, bulbs: no.bulbs, from: String(idx + 1), to: String(idx + 1), start: 999, dur: 0, rank: no.bulbs.map(rand) });
  cells.push({
    row: idx,
    bulbs: place.bulbs,
    from: runner[2],
    to: ODDS_B.place[idx],
    start: CHANGE_T0 + idx * PLACE_STAGGER,
    dur: FLIP_TIME,
    rank: place.bulbs.map(rand),
  });
  cells.push({
    row: idx,
    bulbs: win.bulbs,
    from: runner[1],
    to: ODDS_B.win[idx],
    start: isFav ? FAV_SURGE_AT : 2.2 + idx * WIN_STAGGER,
    dur: isFav ? FLIP_FAV : FLIP_TIME,
    rank: win.bulbs.map(rand),
  });
});

const bitAt = (val, i) => {
  const ch = val[Math.floor(i / 15)];
  const row = Math.floor((i % 15) / 3);
  return FONT[ch][row][i % 3] === '1' ? 1 : 0;
};
const setBulb = (b, s) => {
  const cls = s === 2 ? 'bloom' : s === 1 ? 'on' : '';
  if (b._c !== cls) {
    b._c = cls;
    b.className = cls;
  }
};

const lampState = (r, t) => {
  if (t >= RESET_AT + r * ROW_SWEEP) return t >= POWER_UP_AT + r * ROW_SWEEP && r === FAV_A ? 1 : 0;
  if (r === FAV_A) return t < FAV_LAMP_T ? 1 : 0;
  if (r === FAV_B) return t >= FAV_LAMP_T ? (t < FAV_LAMP_T + 0.23 ? 2 : 1) : 0;
  return 0;
};

function render(nowMs) {
  const t = Math.max(0, nowMs / 1000) % LOOP;
  for (const cell of cells) {
    const offAt = RESET_AT + cell.row * ROW_SWEEP;
    const onAt = POWER_UP_AT + cell.row * ROW_SWEEP;
    const forced = t >= offAt; // powered down, or relighting on the morning book
    const n = cell.bulbs.length;
    for (let i = 0; i < n; i++) {
      let s;
      if (forced) {
        s = t >= onAt ? bitAt(cell.from, i) : 0;
      } else if (t >= cell.start + cell.dur) {
        s = bitAt(cell.to, i);
      } else if (t <= cell.start) {
        s = bitAt(cell.from, i);
      } else {
        const sT = cell.start + cell.rank[i] * cell.dur * 0.62;
        if (t < sT) s = bitAt(cell.from, i);
        else s = t < sT + 0.07 ? 2 : bitAt(cell.to, i);
      }
      setBulb(cell.bulbs[i], s);
    }
  }
  favLamps.forEach((lamp, r) => setBulb(lamp, lampState(r, t)));
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
