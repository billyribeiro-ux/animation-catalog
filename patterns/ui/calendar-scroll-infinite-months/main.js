/**
 * Infinite month scroll. A pool of three month grids is recycled to cover the viewport:
 * scroll progress maps to a fractional month index, the grids glide with it, and when the
 * scroll rests the index eases to the nearest whole month so a grid snaps into place — the
 * fixed header then rolls its title to that month. Any month index can be rendered, so the
 * column is endless in both directions.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPAN_MONTHS = 18; // months the full scroll range travels (track = SPAN × 130vh)
const TRACK_VH = 130; // viewport heights of scroll travel per month
const GLIDE = 7; // how fast the displayed index chases the scroll (per second)
const SNAP_IDLE = 160; // ms of scroll rest before the index snaps to a whole month
const ANCHOR_Y = 2026; // month index 0
const ANCHOR_M = 0; // January
// ---------------------------------------------------------------------------------------------

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const TODAY = { y: 2026, m: 11, d: 4 };

const viewport = document.querySelector('[data-viewport]');
const pool = document.querySelector('[data-pool]');
const titleEl = document.querySelector('[data-title]');
const monthEl = document.querySelector('[data-month]');
const yearEl = document.querySelector('[data-year]');
const countEl = document.querySelector('[data-count]');
const railEl = document.querySelector('[data-rail]');

const grids = [0, 1, 2].map(() => {
  const g = document.createElement('section');
  g.className = 'month';
  pool.append(g);
  return g;
});

const rnd = (n) => {
  const x = Math.sin(n * 12.9898 + 4.1) * 43758.5453;
  return x - Math.floor(x);
};
const monthOf = (m) => {
  const total = ANCHOR_M + m;
  return { y: ANCHOR_Y + Math.floor(total / 12), mo: ((total % 12) + 12) % 12 };
};

function fill(grid, m) {
  const { y, mo } = monthOf(m);
  grid.dataset.m = m;
  const first = (new Date(y, mo, 1).getDay() + 6) % 7; // Monday-first
  const dim = new Date(y, mo + 1, 0).getDate();
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = i - first + 1;
    if (d < 1 || d > dim) {
      cells += '<span class="cell pad"></span>';
      continue;
    }
    const today = y === TODAY.y && mo === TODAY.m && d === TODAY.d;
    const dots = rnd(m * 131 + i * 17) < 0.16 ? (rnd(m * 57 + i) < 0.4 ? ' dot two' : ' dot') : '';
    cells += `<span class="cell${today ? ' today' : ''}${dots}">${d}</span>`;
  }
  grid.innerHTML = `<div class="m-head"><em>${MONTHS[mo]}</em><span>${y}</span></div><div class="cells">${cells}</div>`;
}

const state = { raw: 0, shown: 0, lastMove: 0, headerKey: null, rowH: 1 };

function readScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const p = max > 0 ? window.scrollY / max : 0;
  state.raw = p * SPAN_MONTHS;
  state.lastMove = performance.now();
  railEl.style.transform = `scaleY(${p.toFixed(4)})`;
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

function updateHeader(m) {
  const { y, mo } = monthOf(m);
  monthEl.textContent = MONTHS[mo];
  yearEl.textContent = y;
  countEl.textContent = `${String(Math.round(m) + 1).padStart(2, '0')} / ${SPAN_MONTHS}`;
  gsap.fromTo(
    titleEl,
    { yPercent: 55, autoAlpha: 0 },
    { yPercent: 0, autoAlpha: 1, duration: 0.5, ease: 'power3.out', overwrite: 'auto' }
  );
}

function measure() {
  state.rowH = Math.max(1, viewport.clientHeight);
}
new ResizeObserver(measure).observe(viewport);
measure();

function frame(now) {
  const last = state.last || now;
  const dt = Math.min(0.25, (now - last) / 1000);
  state.last = now;
  const idle = now - state.lastMove > SNAP_IDLE;
  const target = idle ? Math.round(state.raw) : state.raw;
  state.shown += (target - state.shown) * Math.min(1, dt * GLIDE);
  if (Math.abs(target - state.shown) < 0.0008) state.shown = target;

  const base = Math.round(state.shown);
  for (let k = 0; k < 3; k++) {
    const m = base + k - 1;
    const g = grids[k];
    if (Number(g.dataset.m) !== m) fill(g, m);
    const y = (m - state.shown) * state.rowH;
    if (Math.abs(y) < state.rowH * 2.2) {
      g.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
      g.style.visibility = 'visible';
    } else {
      g.style.visibility = 'hidden';
    }
  }
  if (base !== state.headerKey) {
    state.headerKey = base;
    updateHeader(base);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
