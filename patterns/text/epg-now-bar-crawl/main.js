/**
 * Real-time electronic programme guide. One clock drives everything: the red NOW line's
 * crawl, the wall clock, which programmes count as ended (they dim and slide off the left
 * of their row) and the synopsis that opens on the selected channel's current cell. Every
 * value is a pure function of the loop time, so the evening resets cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 8.8; // seconds before the evening resets
const BAR_DURATION = 6.6; // seconds for the NOW line to cross the grid
const DAY_START = 20 * 60; // minutes: the guide opens at 20:00
const SPAN = 200; // virtual minutes the grid spans (20:00 -> 23:20)
const SLIDE_MIN = 10; // virtual minutes an ended programme takes to slide off left
const EXPAND_AT = 4.4; // seconds: the selected cell opens into a synopsis
const EXPAND_TIME = 0.8; // seconds the expansion takes
const FADE_IN = 0.25; // seconds of fade-in after the reset
const FADE_OUT = 7.9; // seconds when the fade-out begins
const SELECTED = 2; // index of the channel whose cell opens into a synopsis
const CHANNELS = [
  { num: '101', name: 'ATV NEWS', shows: [
    { t0: 1200, t1: 1245, title: 'Evening Report' },
    { t0: 1245, t1: 1290, title: 'Market Wrap' },
    { t0: 1290, t1: 1400, title: 'News Night' },
  ] },
  { num: '102', name: 'MERCURY', shows: [
    { t0: 1200, t1: 1260, title: 'Harbour Lights' },
    { t0: 1260, t1: 1305, title: 'The Long Meadow' },
    { t0: 1305, t1: 1400, title: 'Nightfall' },
  ] },
  { num: '147', name: 'CANAL 47', shows: [
    { t0: 1200, t1: 1215, title: 'Rerun' },
    { t0: 1215, t1: 1305, title: 'The Copper Kettle' },
    { t0: 1305, t1: 1380, title: 'Chansons du Soir',
      desc: 'A candle-lit hour of French chanson, recorded last spring at the Salle Corneille with the Delacroix Ensemble.' },
    { t0: 1380, t1: 1400, title: 'Test card' },
  ] },
  { num: '204', name: 'MERIDIAN SPORT', shows: [
    { t0: 1200, t1: 1245, title: 'Table Tennis: Semi-final' },
    { t0: 1245, t1: 1290, title: 'Football: Harbour v Ferro' },
    { t0: 1290, t1: 1400, title: 'Sports Desk Extra' },
  ] },
  { num: '305', name: 'FOUR SEASONS', shows: [
    { t0: 1200, t1: 1230, title: 'The Slow Cook' },
    { t0: 1230, t1: 1275, title: 'Great Estates' },
    { t0: 1275, t1: 1400, title: 'Wild Coast' },
  ] },
  { num: '418', name: 'RADIO VISUAL', shows: [
    { t0: 1200, t1: 1240, title: 'Top of the Evening' },
    { t0: 1240, t1: 1300, title: 'Session: Delacroix' },
    { t0: 1300, t1: 1400, title: 'The Archive Hour' },
  ] },
];
// ---------------------------------------------------------------------------------------------

const EXPAND_V = DAY_START + SPAN * (EXPAND_AT / BAR_DURATION);
const app = document.querySelector('[data-app]');
const rowsBox = document.querySelector('[data-rows]');
const bar = document.querySelector('[data-bar]');
const clock = document.querySelector('[data-clock]');
const fmt = (v) => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOut = (x) => 1 - (1 - x) * (1 - x);
const easeInOut = (x) => (x < 0.5 ? 2 * x * x : 1 - ((2 - 2 * x) ** 2) / 2);

// Build the rows.
const rows = CHANNELS.map((ch, i) => {
  const row = document.createElement('div');
  row.className = 'row' + (i === SELECTED ? ' sel' : '');
  const chan = document.createElement('div');
  chan.className = 'chan';
  const name = document.createElement('b');
  name.textContent = ch.name;
  const num = document.createElement('i');
  num.textContent = ch.num;
  chan.append(name, num);
  const strip = document.createElement('div');
  strip.className = 'strip';
  ch.shows.forEach((s) => {
    const b = document.createElement('div');
    b.className = 'block';
    const tl = document.createElement('div');
    tl.className = 'tl';
    tl.textContent = s.title;
    const tm = document.createElement('div');
    tm.className = 'tm';
    tm.textContent = `${fmt(s.t0)}–${fmt(s.t1)}`;
    b.append(tl, tm);
    if (s.desc && s.t0 <= EXPAND_V && EXPAND_V < s.t1) {
      const syn = document.createElement('div');
      syn.className = 'syn';
      const sm = document.createElement('div');
      sm.className = 'sm';
      const p = document.createElement('p');
      p.textContent = s.desc;
      syn.append(sm, p);
      b.appendChild(syn);
      b.classList.add('open');
      s.smEl = sm;
      s.synEl = syn;
    }
    s.el = b;
    strip.appendChild(b);
  });
  row.append(chan, strip);
  rowsBox.appendChild(row);
  return { row, strip };
});

let gx0 = 0;
let pxpm = 1;
function layout() {
  const rowsRect = rowsBox.getBoundingClientRect();
  const stripRect = rows[0].strip.getBoundingClientRect();
  gx0 = stripRect.left - rowsRect.left;
  pxpm = Math.max(0.5, stripRect.width / SPAN);
  CHANNELS.forEach((ch) => ch.shows.forEach((s) => {
    s.w = Math.max(8, (s.t1 - s.t0) * pxpm);
    s.el.style.left = `${((s.t0 - DAY_START) * pxpm).toFixed(1)}px`;
    s.el.style.width = `${s.w.toFixed(1)}px`;
  }));
}

function render(nowSec) {
  const p = nowSec % LOOP;
  const fade = p < FADE_IN
    ? p / FADE_IN
    : p > FADE_OUT ? Math.max(0, 1 - (p - FADE_OUT) / (LOOP - 0.15 - FADE_OUT)) : 1;
  app.style.opacity = fade.toFixed(3);
  const V = DAY_START + SPAN * clamp01(p / BAR_DURATION);
  const grow = easeInOut(clamp01((p - EXPAND_AT) / EXPAND_TIME));
  bar.style.left = `${Math.min(gx0 + (V - DAY_START) * pxpm, gx0 + SPAN * pxpm - 3).toFixed(1)}px`;
  clock.textContent = fmt(V);
  CHANNELS.forEach((ch, i) => {
    const { row, strip } = rows[i];
    row.style.flexGrow = i === SELECTED ? (1 + 1.7 * grow).toFixed(3) : '1';
    let shift = 0;
    ch.shows.forEach((s) => {
      const over = V - s.t1;
      const prog = over > 0 ? easeOut(Math.min(1, over / SLIDE_MIN)) : 0;
      shift += s.w * prog;
      s.el.style.opacity = (1 - 0.85 * prog).toFixed(3);
      s.el.classList.toggle('now', V >= s.t0 && V < s.t1);
      if (s.synEl) {
        s.synEl.style.opacity = grow.toFixed(3);
        s.smEl.textContent = `${fmt(s.t0)}–${fmt(s.t1)} · ${Math.max(0, Math.ceil(s.t1 - V))} MIN LEFT`;
      }
    });
    strip.style.transform = `translateX(${(-shift).toFixed(1)}px)`;
  });
}

let t0 = -1;
document.fonts.ready.then(() => {
  t0 = performance.now();
});
function frame(nowMs) {
  render(t0 < 0 ? 0 : Math.max(0, (nowMs - t0) / 1000));
  requestAnimationFrame(frame);
}
window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
