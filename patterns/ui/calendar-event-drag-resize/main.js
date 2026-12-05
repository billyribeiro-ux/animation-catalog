/**
 * Calendar drag-to-move and grip-to-resize. Events are absolutely positioned blocks over a
 * slot grid. Pressing an event's body starts a move: the block follows the pointer live, the
 * column under it highlights and a dashed preview shows where the 15-minute snap will seat
 * it; on release it glides into the nearest free slot so it never lands on a neighbour.
 * Pressing the bottom grip resizes the booking live, with its time range updating as it
 * stretches.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GUTTER = 70; // px time gutter
const DAYS = 5; // columns in the week
const START_HOUR = 8; // first hour on the grid
const HOURS = 5; // hours shown; 8:00 – 13:00
const HOUR_H = 96; // px per hour
const SNAP = 24; // px per 15-minute snap step
const MIN_H = 48; // shortest a booking may become
// ---------------------------------------------------------------------------------------------

const BODY_H = HOURS * HOUR_H;

const EVENTS = [
  { day: 0, start: 8.5, dur: 1.5, title: 'Design review', tone: 'tone-indigo', cls: 'ev-target' },
  { day: 0, start: 11, dur: 1, title: 'Editorial sync', tone: 'tone-teal' },
  { day: 1, start: 8, dur: 0.5, title: 'Standup', tone: 'tone-amber' },
  { day: 1, start: 9.5, dur: 1.5, title: 'Print proofs', tone: 'tone-plum' },
  { day: 2, start: 9, dur: 1, title: '1:1 with Ana', tone: 'tone-teal' },
  { day: 2, start: 12, dur: 0.5, title: 'Studio reset', tone: 'tone-slate' },
  { day: 3, start: 8, dur: 1.5, title: 'Ship window', tone: 'tone-rose' },
  { day: 4, start: 10.5, dur: 1, title: 'Retro', tone: 'tone-amber' },
  { day: 4, start: 12, dur: 1, title: 'Gallery hang', tone: 'tone-plum' },
];

const body = document.querySelector('[data-body]');
const preview = document.querySelector('[data-preview]');
const cols = [];
let colW = 100;

const fmtT = (h) => `${Math.floor(h)}:${String(Math.round((h - Math.floor(h)) * 60)).padStart(2, '0')}`;

function build() {
  body.querySelectorAll('.col, .rule, .event, .ghost').forEach((el) => el.remove());
  body.style.height = `${BODY_H}px`;
  const width = body.clientWidth;
  colW = (width - GUTTER) / DAYS;
  for (let d = 0; d < DAYS; d++) {
    const col = document.createElement('div');
    col.className = `col${d === 2 ? ' is-today' : ''}`;
    col.style.left = `${(GUTTER + d * colW).toFixed(1)}px`;
    col.style.width = `${colW.toFixed(1)}px`;
    body.append(col);
    cols[d] = col;
  }
  for (let h = 0; h <= HOURS; h++) {
    const rule = document.createElement('div');
    rule.className = 'rule';
    rule.style.top = `${h * HOUR_H}px`;
    rule.innerHTML = `<em>${fmtT(START_HOUR + h)}</em>`;
    body.append(rule);
  }
  for (const ev of EVENTS) {
    const el = document.createElement('div');
    el.className = `event ${ev.tone}${ev.cls ? ` ${ev.cls}` : ''}`;
    el.innerHTML = `<span class="ev-time"></span><strong>${ev.title}</strong><span class="grip"></span>`;
    ev.el = el;
    el._ev = ev;
    body.append(el);
  }
  EVENTS.forEach(place);
  preview.style.display = 'none';
}

function place(ev) {
  const el = ev.el;
  el.dataset.day = ev.day;
  el.style.left = `${(GUTTER + ev.day * colW + 5).toFixed(1)}px`;
  el.style.top = `${((ev.start - START_HOUR) * HOUR_H).toFixed(1)}px`;
  el.style.width = `${(colW - 10).toFixed(1)}px`;
  el.style.height = `${(ev.dur * HOUR_H).toFixed(1)}px`;
  el.querySelector('.ev-time').textContent = `${fmtT(ev.start)} – ${fmtT(ev.start + ev.dur)}`;
}
build();
new ResizeObserver(build).observe(body);

function overlaps(ev, day, start, dur) {
  return EVENTS.some(
    (o) => o !== ev && o.day === day && start < o.start + o.dur && o.start < start + dur
  );
}

function freeTop(ev, day, topWanted, h) {
  const maxTop = BODY_H - h;
  for (let step = 0; step <= 40; step++) {
    const offsets = step === 0 ? [0] : [-step, step];
    for (const off of offsets) {
      const top = Math.max(0, Math.min(maxTop, topWanted + off * SNAP));
      const start = START_HOUR + top / HOUR_H;
      if (!overlaps(ev, day, start, h / HOUR_H)) return top;
    }
  }
  return Math.max(0, Math.min(maxTop, topWanted));
}

let drag = null;

body.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.event');
  if (!el) return;
  e.preventDefault();
  const grip = e.target.closest('.grip');
  const r = el.getBoundingClientRect();
  const b = body.getBoundingClientRect();
  drag = {
    el,
    ev: el._ev,
    mode: grip ? 'resize' : 'move',
    offX: e.clientX - r.left,
    offY: e.clientY - r.top,
    b,
    moved: false,
  };
  el.classList.add('is-drag');
  document.body.classList.add('is-busy');
  if (drag.mode === 'move') {
    const ghost = document.createElement('div');
    ghost.className = 'ghost';
    ghost.style.left = el.style.left;
    ghost.style.top = el.style.top;
    ghost.style.width = el.style.width;
    ghost.style.height = el.style.height;
    body.append(ghost);
    drag.ghost = ghost;
  }
});

window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  drag.moved = true;
  const { el, ev, mode, b } = drag;
  const px = e.clientX - b.left;
  const py = e.clientY - b.top;
  const h = parseFloat(el.style.height);

  if (mode === 'move') {
    const day = Math.max(0, Math.min(DAYS - 1, Math.floor((px - GUTTER) / colW)));
    const left = Math.max(GUTTER + 5, Math.min(b.width - parseFloat(el.style.width) - 5, px - drag.offX));
    const top = Math.max(0, Math.min(BODY_H - h, py - drag.offY));
    el.style.left = `${left.toFixed(1)}px`;
    el.style.top = `${top.toFixed(1)}px`;
    cols.forEach((c, i) => c.classList.toggle('is-over', i === day));
    drag.day = day;
    const snapTop = Math.max(0, Math.min(BODY_H - h, Math.round(top / SNAP) * SNAP));
    preview.style.display = 'block';
    preview.style.left = `${(GUTTER + day * colW + 5).toFixed(1)}px`;
    preview.style.top = `${snapTop.toFixed(1)}px`;
    preview.style.width = `${(colW - 10).toFixed(1)}px`;
    preview.style.height = `${h.toFixed(1)}px`;
    const start = START_HOUR + snapTop / HOUR_H;
    el.querySelector('.ev-time').textContent = `${fmtT(start)} – ${fmtT(start + h / HOUR_H)}`;
  } else {
    const top = parseFloat(el.style.top);
    const newH = Math.max(MIN_H, Math.min(BODY_H - top, Math.round((py - top) / SNAP) * SNAP));
    el.style.height = `${newH.toFixed(1)}px`;
    const start = START_HOUR + top / HOUR_H;
    el.querySelector('.ev-time').textContent = `${fmtT(start)} – ${fmtT(start + newH / HOUR_H)}`;
  }
});

window.addEventListener('pointerup', () => {
  if (!drag) return;
  const { el, ev, mode, day, ghost } = drag;
  drag = null;
  el.classList.remove('is-drag');
  document.body.classList.remove('is-busy');
  cols.forEach((c) => c.classList.remove('is-over'));
  preview.style.display = 'none';
  if (!ev) return;

  if (mode === 'move') {
    const h = parseFloat(el.style.height);
    const top = parseFloat(el.style.top);
    const seat = freeTop(ev, day, top, h);
    ev.day = day;
    ev.start = START_HOUR + seat / HOUR_H;
    ev.dur = h / HOUR_H;
    gsap.to(el, { left: GUTTER + day * colW + 5, top: seat, duration: 0.45, ease: 'back.out(1.5)' });
    if (ghost) {
      gsap.to(ghost, { autoAlpha: 0, duration: 0.35, delay: 0.25, onComplete: () => ghost.remove() });
    }
  } else {
    const top = parseFloat(el.style.top);
    const h = parseFloat(el.style.height);
    ev.start = START_HOUR + top / HOUR_H;
    ev.dur = h / HOUR_H;
    gsap.fromTo(el, { scale: 1.02 }, { scale: 1, duration: 0.35, ease: 'power2.out' });
  }
  el.querySelector('.ev-time').textContent = `${fmtT(ev.start)} – ${fmtT(ev.start + ev.dur)}`;
});
