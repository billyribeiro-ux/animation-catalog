/**
 * Badge orbit merge count. A ring of dots circles the bell on tilted elliptical orbits. On a
 * steady cadence one dot breaks orbit, flies a quadratic-bezier arc into the badge, and
 * merges: the badge pops with a springy elastic scale, a pulse ring fires, the bell swings,
 * the count increments and a new alert row files into the list. The dot then respawns back
 * on its orbit and the loop continues forever.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DOTS = 9; // dots circling the bell
const MERGE_EVERY = 1.15; // seconds between arrivals
const MERGE_TIME = 0.62; // seconds a dot takes to fly into the badge
const RESPAWN_DELAY = 0.35; // seconds before the merged dot reappears on its orbit
const POP = 'elastic.out(1.1, 0.42)'; // badge pop ease
const COLORS = ['#e4572e', '#e8a04c', '#3f8f6f', '#5b79c9', '#a45bb9', '#c9b03f', '#d96a8f', '#4fa3a5', '#8a6fc9'];
const ROWS = [
  'PagerDuty fired: checkout latency p95',
  'Dev Patel assigned you Refund edge case',
  'New comment on Status page copy',
  'Nightly sync finished · 0 conflicts',
  'Tom Okafor mentioned you in #mobile',
  'Uptime slipped to 99.92% in EU-West',
  'Priya Nair approved the incident review',
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const badge = document.querySelector('[data-badge]');
const countEl = document.querySelector('[data-count]');
const unreadEl = document.querySelector('[data-unread]');
const bellBtn = document.querySelector('[data-bell]');
const pulse = document.querySelector('[data-pulse]');
const feed = document.querySelector('[data-alerts]');

let count = 3;
let turn = 0;
let rowTurn = 0;

const dots = [];
for (let i = 0; i < DOTS; i++) {
  const el = document.createElement('span');
  const size = 9 + (i % 3) * 3;
  el.className = 'orb';
  el.style.background = COLORS[i % COLORS.length];
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  stage.appendChild(el);
  dots.push({
    el,
    size,
    base: (i / DOTS) * Math.PI * 2,
    speed: (0.55 + (i % 4) * 0.18) * (i % 2 ? 1 : -1),
    rx: 92 + (i % 4) * 16,
    ry: 54 + (i % 3) * 12,
    mode: 'orbit',
    grow: 1,
    growO: 1,
    x: 0,
    y: 0,
    s: 1,
    o: 1,
    p: 0,
    sx: 0,
    sy: 0,
    cx: 0,
    cy: 0,
    tx: 0,
    ty: 0,
  });
}

const writeDot = (dot) => {
  dot.el.style.transform = `translate(${dot.x - dot.size / 2}px, ${dot.y - dot.size / 2}px) scale(${dot.s})`;
  dot.el.style.opacity = dot.o;
};

const badgeCenter = () => {
  const s = stage.getBoundingClientRect();
  const b = badge.getBoundingClientRect();
  return { x: b.left - s.left + b.width / 2, y: b.top - s.top + b.height / 2 };
};

const addRow = () => {
  const text = ROWS[rowTurn++ % ROWS.length];
  const li = document.createElement('li');
  const color = COLORS[(rowTurn + 2) % COLORS.length];
  li.innerHTML = `<i style="background:${color}">${text.charAt(0)}</i><div><b>${text}</b><span>just now</span></div>`;
  feed.prepend(li);
  gsap.from(li, { autoAlpha: 0, y: -14, duration: 0.5, ease: 'power2.out' });
  if (feed.children.length > 4) {
    const last = feed.children[feed.children.length - 1];
    last.style.height = `${last.offsetHeight}px`;
    gsap.to(last, { autoAlpha: 0, height: 0, paddingTop: 0, paddingBottom: 0, borderWidth: 0, duration: 0.35, ease: 'power1.in', onComplete: () => last.remove() });
  }
};

const arrive = (dot) => {
  count += 1;
  countEl.textContent = count;
  unreadEl.textContent = `${count} unread`;
  gsap.fromTo(badge, { scale: 1.45 }, { scale: 1, duration: 0.85, ease: POP, overwrite: true });
  gsap.fromTo(pulse, { scale: 0.55, opacity: 0.55 }, { scale: 1.8, opacity: 0, duration: 0.7, ease: 'power2.out', overwrite: true });
  gsap.fromTo(bellBtn, { rotation: -7 }, { rotation: 0, duration: 0.9, ease: 'elastic.out(1.1, 0.32)', overwrite: true });
  addRow();
  gsap.delayedCall(RESPAWN_DELAY, () => {
    dot.mode = 'orbit';
    dot.p = 0;
    dot.base = Math.random() * Math.PI * 2;
    dot.grow = 0.2;
    dot.growO = 0;
    gsap.to(dot, { grow: 1, growO: 1, duration: 0.5, ease: 'back.out(2)', overwrite: true });
  });
};

const startMerge = (dot) => {
  dot.mode = 'merge';
  dot.sx = dot.x;
  dot.sy = dot.y;
  const b = badgeCenter();
  dot.tx = b.x;
  dot.ty = b.y;
  dot.cx = (dot.sx + b.x) / 2 + (b.x > dot.sx ? 34 : -34);
  dot.cy = Math.min(dot.sy, b.y) - 64;
  gsap.to(dot, {
    p: 1,
    duration: MERGE_TIME,
    ease: 'power2.in',
    overwrite: true,
    onUpdate: () => {
      const t = dot.p;
      const u = 1 - t;
      dot.x = u * u * dot.sx + 2 * u * t * dot.cx + t * t * dot.tx;
      dot.y = u * u * dot.sy + 2 * u * t * dot.cy + t * t * dot.ty;
      dot.s = 1 - 0.75 * t;
      dot.o = 1 - 0.3 * t;
      writeDot(dot);
    },
    onComplete: () => {
      dot.o = 0;
      dot.el.style.opacity = 0;
      arrive(dot);
    },
  });
};

let nextMerge = 1.15;

const frame = (now) => {
  const t = now / 1000;
  const cx = stage.offsetWidth / 2;
  const cy = stage.offsetHeight * 0.52;
  for (const dot of dots) {
    if (dot.mode !== 'orbit') continue;
    const a = dot.base + dot.speed * t;
    dot.x = cx + Math.cos(a) * dot.rx;
    dot.y = cy + Math.sin(a) * dot.ry;
    const depth = (Math.sin(a) + 1) / 2;
    dot.s = (0.8 + 0.35 * depth) * dot.grow;
    dot.o = dot.growO;
    writeDot(dot);
  }
  if (t >= nextMerge) {
    nextMerge = t + MERGE_EVERY;
    startMerge(dots[turn++ % dots.length]);
  }
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
