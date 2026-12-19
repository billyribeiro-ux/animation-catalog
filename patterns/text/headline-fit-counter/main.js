/**
 * Headline fit counter. A sub-editor tries line breaks for one head against a character
 * count: words re-seat between solutions, the over-count drains down, per-line tallies keep
 * the arithmetic honest, and the loop lands on the tightest, most balanced fit with a SAFE
 * stamp. Every number on the page is derived from the same solver.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEADLINE = 'Council votes to drive the seawall repair ahead of the winter gales';
const COUNT = 28;      // characters allowed on one line
const MAX_LINE = 34;   // characters the widest tried line may run to, so type stays on the sheet
const BASE_FONT = 68;  // px headline size before it is fitted to the column
const HEAD_WEIGHT = 800; // the head runs heavy: a broadsheet display face
const MOVE = 0.5;      // seconds words take to re-seat between attempts
const DRAIN = 0.5;     // seconds the over-count takes to drain to its new value
const T1 = 1.3;        // seconds into the loop when the second solution is tried
const T2 = 2.25;       // seconds into the loop when the final fit is set
const STAMP_AT = 2.88; // seconds into the loop when the SAFE stamp comes down
const HOLD_END = 6.2;  // seconds into the loop when the page resets
const LOOP = 7.0;      // seconds around the whole fitting cycle
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const words = HEADLINE.split(' ');
const linesOf = (cuts) => {
  const lines = [];
  let a = 0;
  for (const c of cuts) {
    lines.push(words.slice(a, c).join(' '));
    a = c;
  }
  lines.push(words.slice(a).join(' '));
  return lines;
};
const cutsOf = (L) => {
  const out = [];
  const rec = (start, k, acc) => {
    if (k === 0) {
      out.push([...acc]); // L-1 interior cuts; the last line runs to the end
      return;
    }
    for (let c = start + 1; c <= words.length - k; c++) rec(c, k - 1, [...acc, c]);
  };
  rec(0, L - 1, []);
  return out;
};
const excessOf = (ls) => ls.reduce((s, l) => s + Math.max(0, l.length - COUNT), 0);
const fitsOf = (ls) => ls.every((l) => l.length <= COUNT);
const safeOf = (ls) => ls.every((l) => l.length <= MAX_LINE);
const varOf = (ls) => {
  const m = ls.reduce((s, l) => s + l.length, 0) / ls.length;
  return ls.reduce((s, l) => s + (l.length - m) ** 2, 0) / ls.length;
};

const pool = (L) => cutsOf(L).map(linesOf).filter(safeOf);
const candidates = [...pool(2), ...pool(3)];
// The desk walks its tries from worst to best: two still-over passes, then the tight fit.
const overs = candidates
  .filter((ls) => excessOf(ls) > 0)
  .sort((a, b) => excessOf(b) - excessOf(a) || a.length - b.length);
const fittings = candidates
  .filter(fitsOf)
  .sort((a, b) => a.length - b.length || varOf(a) - varOf(b));
const A0 = overs[0];
const A1 = overs[1] || fittings[fittings.length - 1];
const A2 = fittings[0] || A1;
const TRIES = 3;

const head = document.querySelector('[data-head]');
const fitting = document.querySelector('[data-fitting]');
const desk = document.querySelector('[data-desk]');
const tally = document.querySelector('[data-tally]');
const num = document.querySelector('[data-num]');
const lab = document.querySelector('[data-lab]');
const stamp = document.querySelector('[data-stamp]');
const tryEl = document.querySelector('[data-try]');

// The head is three fixed line slots; words move between them.
const lineEls = [0, 1, 2].map(() => {
  const ln = document.createElement('span');
  ln.className = 'ln';
  head.appendChild(ln);
  return ln;
});
const wordEls = words.map((w) => {
  const el = document.createElement('span');
  el.className = 'w';
  el.textContent = w;
  return el;
});

let charW = 20;
const colW = () => Math.max(120, fitting.clientWidth);
const measure = (text) => {
  const probe = document.createElement('span');
  probe.className = 'w';
  probe.textContent = text;
  head.appendChild(probe);
  const w = probe.getBoundingClientRect().width;
  probe.remove();
  return w;
};

const drain = { v: 0 };
function drainTo(target) {
  gsap.to(drain, {
    v: target,
    duration: DRAIN,
    ease: 'power1.inOut',
    overwrite: true,
    onUpdate() {
      const v = Math.round(drain.v);
      num.textContent = String(v);
      num.classList.toggle('clean', v === 0);
    },
  });
  lab.textContent = target === 0 ? 'sets clean' : 'chars over the count';
}

let currentAttempt = null;
function setAttempt(lines, animate) {
  currentAttempt = lines;
  const olds = wordEls.map((el) => el.getBoundingClientRect());
  let a = 0;
  lineEls.forEach((ln, li) => {
    while (ln.firstChild) ln.firstChild.remove();
    const text = lines[li];
    if (text === undefined) return;
    const parts = text.split(' ');
    parts.forEach((p, k) => {
      ln.appendChild(wordEls[a + k]);
      ln.appendChild(document.createTextNode(' '));
    });
    a += parts.length;
    const over = Math.max(0, text.length - COUNT);
    const tag = document.createElement('span');
    tag.className = 'ltag' + (over > 0 ? ' over' : '');
    tag.innerHTML = `<b>${text.length}</b>/${COUNT}${over > 0 ? ` +${over}` : ''}`;
    ln.appendChild(tag);
  });
  // Tally: one honest row per line.
  tally.innerHTML = '';
  lines.forEach((text, li) => {
    const over = Math.max(0, text.length - COUNT);
    const row = document.createElement('div');
    row.className = 'trow';
    row.innerHTML =
      `<span class="tlab">L${li + 1}</span>` +
      (over > 0 ? `<span class="tbar" style="width:${Math.max(6, Math.round(over * charW))}px"></span>` : '<span class="tdash"></span>') +
      `<span class="tlen">${text.length}</span>&nbsp;/&nbsp;${COUNT}` +
      (over > 0 ? `<span class="tover">+${over}</span>` : '<span>clean</span>');
    tally.appendChild(row);
  });
  drainTo(excessOf(lines));
  if (animate) {
    wordEls.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const dx = olds[i].left - r.left;
      const dy = olds[i].top - r.top;
      if (dx || dy) gsap.fromTo(el, { x: dx, y: dy }, { x: 0, y: 0, duration: MOVE, ease: 'power3.inOut' });
    });
    gsap.fromTo(tally.children, { opacity: 0 }, { opacity: 1, duration: 0.25, delay: MOVE * 0.6 });
  }
}

function setTry(n) {
  tryEl.textContent = String(n);
}

function showStamp() {
  gsap.fromTo(
    stamp,
    { scale: 1.55, opacity: 0, rotation: -3 },
    { scale: 1, opacity: 0.92, rotation: -8, duration: 0.13, ease: 'power3.in' }
  );
}

function beginReset() {
  gsap.killTweensOf(wordEls);
  gsap.to(desk, { opacity: 0, duration: 0.35, onComplete() {
    setAttempt(A0, false);
    setTry(1);
    gsap.set(stamp, { opacity: 0 });
    gsap.to(desk, { opacity: 1, duration: 0.35 });
  } });
}

function fitFont() {
  head.style.fontSize = BASE_FONT + 'px';
  charW = measure('the seawall repair ahead') / 24; // average char of a mixed line
  setAttempt(A0, false);
  const widest = Math.max(...lineEls.map((ln, i) => (A0[i] ? ln.scrollWidth : 0)));
  const extent = widest + 30; // the small count tag may run into the grid gutter
  if (extent > colW() + 40) head.style.fontSize = Math.max(18, BASE_FONT * ((colW() + 40) / extent)) + 'px';
  charW = measure('the seawall repair ahead') / 24;
  setAttempt(A0, false);
}

const KEYS = [
  { at: T1, fn: () => { setAttempt(A1, true); setTry(2); } },
  { at: T2, fn: () => { setAttempt(A2, true); setTry(3); } },
  { at: STAMP_AT, fn: showStamp },
  { at: HOLD_END, fn: beginReset },
];

let t0 = null;
let tPrev = 0;
function frame(now) {
  if (t0 !== null) {
    const t = ((now - t0) / 1000) % LOOP;
    for (const k of KEYS) if (k.at > tPrev && k.at <= t) k.fn();
    tPrev = t;
  }
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  fitFont();
  drain.v = excessOf(A0);
  num.textContent = String(drain.v);
  setTry(1);
  gsap.to(desk, { opacity: 1, duration: 0.3 });
  t0 = performance.now();
  tPrev = 0;
  requestAnimationFrame(frame);
});

window.addEventListener('resize', () => {
  if (t0 === null || !currentAttempt) return;
  fitFont();
  setAttempt(currentAttempt, false);
});
