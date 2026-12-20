/**
 * Translation alignment arcs. An English sentence sits above an empty German line; on a
 * clock, an arc springs between each aligned word pair and the German word drops onto the
 * arc's far end. Geometry is measured from the laid-out words, and every state is a pure
 * function of the loop time, so the figure rebuilds on resize and loops cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 8.5; // seconds of the whole pass, hold included
const T0 = 1.0; // seconds: the first arc springs
const STAGGER = 0.34; // seconds between successive word pairs
const ARC_TIME = 0.4; // seconds for one arc to draw
const DROP_TIME = 0.4; // seconds for the German word to drop after its arc lands
const HOLD_END = 7.4; // seconds when the aligned pair fades for the next pass
const FADE = 0.7; // seconds the fade takes
const DROP_FROM = 36; // px above its slot a German word starts
const EN = 'She said that she reads the book in the garden.'.split(' ');
const DE = ['Sie', 'sagte,', 'dass', 'sie', 'das', 'Buch', 'im', 'Garten', 'liest.'];
// [english index, german index] in the order the arcs spring; "reads" -> "liest." last.
const PAIRS = [[0, 0], [1, 1], [2, 2], [3, 3], [5, 4], [6, 5], [7, 6], [9, 7], [4, 8]];
const PALETTE = ['#ffb347', '#7fd1ff', '#b39aff', '#6fe0a8', '#ff8f7a'];
// ---------------------------------------------------------------------------------------------

const panel = document.querySelector('[data-panel]');
const svg = document.querySelector('[data-arcs]');
const enBox = document.querySelector('[data-en]');
const deBox = document.querySelector('[data-de]');
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOutCubic = (x) => 1 - (1 - x) ** 3;
const easeOutBack = (x) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
};

const enSpans = EN.map((w) => {
  const s = document.createElement('span');
  s.textContent = w;
  enBox.appendChild(s);
  return s;
});
const deSpans = DE.map((w) => {
  const s = document.createElement('span');
  s.textContent = w;
  deBox.appendChild(s);
  return s;
});
const dashes = deSpans.map(() => {
  const d = document.createElement('i');
  d.className = 'dash';
  panel.insertBefore(d, deBox);
  return d;
});
const paths = PAIRS.map((_, i) => {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', PALETTE[i % PALETTE.length]);
  path.setAttribute('stroke-width', '3.4');
  path.setAttribute('stroke-linecap', 'round');
  svg.appendChild(path);
  return path;
});
PAIRS.forEach(([ei, di], i) => {
  deSpans[di].style.color = PALETTE[i % PALETTE.length];
  enSpans[ei].dataset.color = PALETTE[i % PALETTE.length];
});

let geo = [];
function layout() {
  deSpans.forEach((s) => {
    s.style.transform = 'none';
  });
  const pb = panel.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${pb.width.toFixed(1)} ${pb.height.toFixed(1)}`);
  geo = PAIRS.map(([ei, di]) => {
    const e = enSpans[ei].getBoundingClientRect();
    const d = deSpans[di].getBoundingClientRect();
    const ex = e.left + e.width / 2 - pb.left;
    const ey = e.bottom - pb.top + 2;
    const dx = d.left + d.width / 2 - pb.left;
    const dy = d.top - pb.top - 2;
    const ym = (ey + dy) / 2;
    return {
      d: `M ${ex.toFixed(1)} ${ey.toFixed(1)} C ${ex.toFixed(1)} ${ym.toFixed(1)}, ${dx.toFixed(1)} ${ym.toFixed(1)}, ${dx.toFixed(1)} ${dy.toFixed(1)}`,
    };
  });
  paths.forEach((path, i) => {
    path.setAttribute('d', geo[i].d);
    geo[i].len = path.getTotalLength();
    path.setAttribute('stroke-dasharray', geo[i].len.toFixed(1));
    path.setAttribute('stroke-dashoffset', geo[i].len.toFixed(1));
  });
  deSpans.forEach((s, i) => {
    const r = s.getBoundingClientRect();
    dashes[i].style.left = `${(r.left - pb.left).toFixed(1)}px`;
    dashes[i].style.width = `${r.width.toFixed(1)}px`;
    dashes[i].style.top = `${(r.top - pb.top + r.height / 2 - 1).toFixed(1)}px`;
  });
}

function render(nowSec) {
  if (!geo.length) return;
  const p = nowSec % LOOP;
  const fade = p > HOLD_END ? Math.max(0, 1 - (p - HOLD_END) / FADE) : 1;
  PAIRS.forEach(([ei, di], i) => {
    const start = T0 + i * STAGGER;
    const arcP = clamp01((p - start) / ARC_TIME);
    const dropP = clamp01((p - start - ARC_TIME) / DROP_TIME);
    const path = paths[i];
    path.setAttribute('stroke-dashoffset', (geo[i].len * (1 - easeOutCubic(arcP))).toFixed(1));
    path.setAttribute('opacity', arcP > 0 ? fade.toFixed(3) : '0');
    const drop = easeOutBack(dropP);
    deSpans[di].style.transform = `translateY(${(-DROP_FROM * (1 - drop)).toFixed(1)}px)`;
    deSpans[di].style.opacity = (fade * Math.min(1, dropP * 1.5)).toFixed(3);
    dashes[di].style.opacity = (fade * (1 - dropP)).toFixed(3);
  });
}

let t0 = -1;
document.fonts.ready.then(() => {
  layout();
  t0 = performance.now();
});
function frame(nowMs) {
  render(t0 < 0 ? 0 : Math.max(0, (nowMs - t0) / 1000));
  requestAnimationFrame(frame);
}
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
