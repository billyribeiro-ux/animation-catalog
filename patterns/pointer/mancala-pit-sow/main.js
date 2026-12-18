/**
 * Mancala pit sow. Clicking a south house lifts its glass seeds and sows them one by one
 * counterclockwise around the board; when the last seed falls into an empty house, that
 * house and its opposite are captured and sweep into the player's store on the east end.
 * Every seed position is a pure function of the time since the click, so the move plays
 * identically on every run and seeks cleanly. While the capture sweep flies, the numerals
 * are read off the drawn board each frame, so a still and its counts always agree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PACE = 68; // ms between two seeds leaving the house
const FLIGHT = 150; // ms for one seed to hop to the next house
const LIFT0 = 30; // ms after the click before the first seed leaves
const CAP0 = 60; // ms the last house glows before the capture lifts
const CAP_FLIGHT = 620; // ms for a captured seed to sweep to the store
const CAP_STAGGER = 55; // ms between captured seeds leaving
const ARC = 0.3; // flight arc height as a share of the travel distance
const ARC_MAX = 130; // tallest arc, px
// ---------------------------------------------------------------------------------------------

const RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const T = (ms) => (RM ? Math.max(1, ms * 0.01) : ms);

const EAST = 6; // the player's store, east end of the ring
const WEST = 13; // the opponent's store, never sown into

const INIT = [0, 3, 11, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0];
const TONES = ['g1', 'g2', 'g3', 'g4'];

const board = document.querySelector('[data-board]');
const chipText = document.querySelector('[data-chip]');
const chipDot = document.querySelector('[data-dot]');

const pits = [];
document.querySelectorAll('[data-pit]').forEach((el) => {
  pits[Number(el.dataset.pit)] = el;
});
const countEls = [];
document.querySelectorAll('[data-count]').forEach((el) => {
  countEls[Number(el.dataset.count)] = el;
});
const flashEls = [];
document.querySelectorAll('.flash').forEach((el) => {
  flashEls[Number(el.parentElement.dataset.pit)] = el;
});

const counts = INIT.slice();
const seeds = [];
const occ = INIT.map((n, p) => {
  const list = [];
  for (let i = 0; i < n; i++) {
    const el = document.createElement('span');
    el.className = `seed ${TONES[seeds.length % TONES.length]}`;
    board.appendChild(el);
    const seed = { el, rest0: { ring: p, slot: i }, rest: { ring: p, slot: i }, flights: [], last: '' };
    list.push(seed);
    seeds.push(seed);
  }
  return list;
});

// --- Geometry ---------------------------------------------------------------------------------
const geo = [];

function layout() {
  const W = board.clientWidth;
  const H = board.clientHeight;
  if (W < 2 || H < 2) return;
  const margin = Math.max(14, Math.round(W * 0.016));
  const storeW = Math.max(80, Math.min(118, W * 0.088));
  const gap = Math.max(18, W * 0.02);
  const zoneL = margin + storeW + gap;
  const colW = (W - margin - storeW - gap - zoneL) / 6;
  const southY = H * 0.71;
  const northY = H * 0.31;
  const D = Math.min(colW * 0.68, (southY - northY) * 0.56, 106);
  const r = D / 2;
  const storeH = H - 2 * Math.max(18, H * 0.062);
  const storeTop = (H - storeH) / 2;
  const place = (p, x, y) => {
    const el = pits[p];
    el.style.left = `${x - r}px`;
    el.style.top = `${y - r}px`;
    el.style.width = `${D}px`;
    el.style.height = `${D}px`;
    geo[p] = { x, y, r };
  };
  for (let i = 0; i < 6; i++) place(i, zoneL + colW * (i + 0.5), southY);
  for (let i = 0; i < 6; i++) place(12 - i, zoneL + colW * (i + 0.5), northY);
  const placeStore = (p, x) => {
    const el = pits[p];
    el.style.left = `${x}px`;
    el.style.top = `${storeTop}px`;
    el.style.width = `${storeW}px`;
    el.style.height = `${storeH}px`;
    geo[p] = { x: x + storeW / 2, top: storeTop, w: storeW, h: storeH };
  };
  placeStore(WEST, margin);
  placeStore(EAST, W - margin - storeW);
}

// Seeds rest in rings inside a house; in a store they stack in two columns.
function slotPos(p, slot) {
  const g = geo[p];
  if (!g) return { x: 0, y: 0 };
  if (p === EAST || p === WEST) {
    const col = slot % 2 ? 1 : -1;
    const row = Math.floor(slot / 2);
    return { x: g.x + col * 15, y: g.top + 64 + row * 25 };
  }
  if (slot === 0) return { x: g.x, y: g.y - g.r * 0.05 };
  if (slot <= 6) {
    const a = ((slot - 1) * Math.PI) / 3 + 0.4;
    return { x: g.x + Math.cos(a) * g.r * 0.46, y: g.y + Math.sin(a) * g.r * 0.46 };
  }
  const a = (slot - 7) * ((Math.PI * 2) / 5) + 0.9;
  return { x: g.x + Math.cos(a) * g.r * 0.76, y: g.y + Math.sin(a) * g.r * 0.76 };
}

// --- Readouts ---------------------------------------------------------------------------------
function setCount(p) {
  const el = countEls[p];
  if (!el) return;
  el.textContent = String(counts[p]);
  if (p !== EAST && p !== WEST) el.dataset.zero = counts[p] === 0 ? '1' : '0';
}

function chip(text, dot) {
  chipText.textContent = text;
  chipDot.className = dot || '';
}

const flashes = [];
function flashAt(p, dur) {
  const el = flashEls[p];
  if (el) flashes.push({ el, t0: performance.now(), dur });
}

// --- The move ---------------------------------------------------------------------------------
let plan = null;

function sow(src) {
  const moving = occ[src];
  if (!moving.length) return;
  const now = performance.now();
  if (plan && now - plan.start < plan.end + 150) return;

  const events = [];
  let capFrom = null; // when the capture sweep lifts, if the move ends in one
  const start = now;
  occ[src] = [];
  const n = moving.length;
  let t = T(LIFT0);
  let last = null;
  chip(`SOWING · SEED 1 OF ${n}`, 'sow');

  for (let k = 0; k < n; k++) {
    const seed = moving[k];
    const dest = (src + 1 + k) % 13;
    const toSlot = occ[dest].length;
    const wasEmpty = toSlot === 0;
    occ[dest].push(seed);
    seed.flights.push({ from: { ...seed.rest }, to: { ring: dest, slot: toSlot }, t0: t, t1: t + T(FLIGHT) });
    seed.rest = { ring: dest, slot: toSlot };
    const depart = t;
    const land = t + T(FLIGHT);
    events.push({
      t: depart,
      run: () => {
        counts[src] -= 1;
        setCount(src);
        if (k > 0) chip(`SOWING · SEED ${k + 1} OF ${n}`, 'sow');
      },
    });
    events.push({
      t: land,
      run: () => {
        counts[dest] += 1;
        setCount(dest);
        flashAt(dest, 260);
      },
    });
    last = { dest, wasEmpty, land };
    t += T(PACE);
  }

  let end = last.land;
  if (last.dest < 6 && last.wasEmpty && occ[12 - last.dest].length) {
    // The last seed came to rest in an empty south house: capture it and its opposite.
    const opp = 12 - last.dest;
    const swept = occ[last.dest].concat(occ[opp]);
    occ[last.dest] = [];
    occ[opp] = [];
    let ct = last.land + T(CAP0);
    capFrom = ct;
    swept.forEach((seed, j) => {
      const from = { ...seed.rest };
      const toSlot = occ[EAST].length;
      occ[EAST].push(seed);
      // One long shared arc: the whole chain stays in the air between the emptied houses and
      // the store across the last still (about 1370 to 1600 ms), and while it flies every
      // numeral is read off the drawn board (see the frame loop), so the sweep and its
      // counts can never disagree.
      const flight = T(CAP_FLIGHT);
      seed.flights.push({ from, to: { ring: EAST, slot: toSlot }, t0: ct, t1: ct + flight });
      seed.rest = { ring: EAST, slot: toSlot };
      const pit = j === 0 ? last.dest : opp;
      const landT = ct + flight;
      events.push({
        t: ct,
        run: () => {
          counts[pit] -= 1;
          setCount(pit);
          chip(`CAPTURING · ${j + 1} OF ${swept.length}`, 'cap');
          if (j === 0) flashAt(last.dest, 320);
        },
      });
      events.push({
        t: landT,
        run: () => {
          counts[EAST] += 1;
          setCount(EAST);
          flashAt(EAST, 360);
          if (j === swept.length - 1) chip(`CAPTURED ${swept.length} · STORE NOW ${counts[EAST]}`, 'done');
        },
      });
      end = Math.max(end, landT);
      ct += T(CAP_STAGGER);
    });
  } else if (last.dest === EAST) {
    end = Math.max(end, last.land + 140);
    events.push({ t: last.land + 140, run: () => chip('STORE FILLS · GO AGAIN', 'done') });
  } else {
    end = Math.max(end, last.land + 140);
    events.push({ t: last.land + 140, run: () => chip(`SOWN ${n} · ROW SETTLED`, 'done') });
  }

  events.sort((a, b) => a.t - b.t);
  plan = { events, idx: 0, start, end, capFrom };
}

// --- Positions are a pure function of the clock -----------------------------------------------
function flightXY(f, t) {
  const u = Math.min(1, Math.max(0, (t - f.t0) / (f.t1 - f.t0)));
  const e = u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2;
  const A = slotPos(f.from.ring, f.from.slot);
  const B = slotPos(f.to.ring, f.to.slot);
  const dist = Math.hypot(B.x - A.x, B.y - A.y);
  const h = Math.min(ARC_MAX, Math.max(26, dist * ARC));
  const cx = (A.x + B.x) / 2;
  const cy = Math.min(A.y, B.y) - h;
  const ie = 1 - e;
  return {
    x: ie * ie * A.x + 2 * ie * e * cx + e * e * B.x,
    y: ie * ie * A.y + 2 * ie * e * cy + e * e * B.y,
    s: 1 + 0.34 * Math.sin(Math.PI * e),
  };
}

function seedXY(seed, t) {
  const fl = seed.flights;
  if (!fl.length || t < fl[0].t0) {
    return { ...slotPos(seed.rest0.ring, seed.rest0.slot), s: 1 };
  }
  for (let i = 0; i < fl.length; i++) {
    const f = fl[i];
    if (t < f.t1) {
      return t < f.t0 ? { ...slotPos(f.from.ring, f.from.slot), s: 1 } : flightXY(f, t);
    }
  }
  const lastF = fl[fl.length - 1];
  return { ...slotPos(lastF.to.ring, lastF.to.slot), s: 1 };
}

// --- Frame loop --------------------------------------------------------------------------------
function frame(now) {
  if (plan) {
    const t = now - plan.start;
    while (plan.idx < plan.events.length && plan.events[plan.idx].t <= t) {
      plan.events[plan.idx++].run();
    }
    if (plan.idx >= plan.events.length && t > plan.end + 160) plan = null;
  }
  const t = plan ? now - plan.start : Number.POSITIVE_INFINITY;
  for (const s of seeds) {
    const p = seedXY(s, t);
    const tf = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%) scale(${p.s.toFixed(3)})`;
    if (tf !== s.last) {
      s.last = tf;
      s.el.style.transform = tf;
    }
  }
  // While the capture sweep flies, every numeral is read off the drawn board rather than off
  // the timed events: a seed counts for the house, store or nothing at all that its centre is
  // drawn over, whatever phase of its flight it is in, so a still and its numerals agree.
  if (plan && plan.capFrom !== null && t >= plan.capFrom) {
    const drawn = new Array(WEST + 1).fill(0);
    for (const s of seeds) {
      const p = seedXY(s, t);
      for (let r = 0; r <= WEST; r++) {
        const g = geo[r];
        if (!g) continue;
        const inRing = r === EAST || r === WEST
          ? Math.abs(p.x - g.x) <= g.w / 2 && p.y >= g.top && p.y <= g.top + g.h
          : Math.hypot(p.x - g.x, p.y - g.y) <= g.r;
        if (inRing) {
          drawn[r] += 1;
          break;
        }
      }
    }
    for (let r = 0; r <= WEST; r++) {
      const el = countEls[r];
      if (!el) continue;
      const text = String(drawn[r]);
      if (el.textContent !== text) el.textContent = text;
      if (r !== EAST && r !== WEST) el.dataset.zero = drawn[r] === 0 ? '1' : '0';
    }
  }
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i];
    const a = (now - f.t0) / f.dur;
    if (a >= 1) {
      f.el.style.opacity = '0';
      flashes.splice(i, 1);
    } else {
      f.el.style.opacity = (0.95 * (1 - a)).toFixed(3);
    }
  }
  requestAnimationFrame(frame);
}

// --- Init --------------------------------------------------------------------------------------
layout();
for (let p = 0; p <= WEST; p++) setCount(p);
chip(`HOUSE 3 HOLDS ${counts[2]} · TAP TO SOW`, '');
window.addEventListener('resize', layout);
document.querySelectorAll('.pit').forEach((el) => {
  const p = Number(el.dataset.pit);
  el.addEventListener('click', () => sow(p));
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      sow(p);
    }
  });
});
requestAnimationFrame(frame);
