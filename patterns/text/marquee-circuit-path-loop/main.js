/**
 * Circuit marquee. A rounded-rectangle SVG path is the track; every word chip samples the
 * path with getPointAtLength at its own offset of a shared parade head and rotates to the
 * local tangent (the direction of travel a few pixels ahead), so chips stay square to the
 * track while it rounds the corners. The head advances at a fixed pace, which keeps the
 * spacing between chips constant — a parade, not a train.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 88; // px/s along the track
const STOPS = ['North Gate', 'Mill Row', 'Quay 4', 'Pigeon St', 'Arch 9', 'Foundry Yard'];
const MARGIN_X = 0.09; // fraction of the stage kept clear left and right
const MARGIN_Y = 0.17; // fraction of the stage kept clear top and bottom
const CORNER = 150; // corner radius of the track, px (clamped to the box)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const svg = document.querySelector('[data-svg]');
const line = document.querySelector('[data-trackline]');
const chipWrap = document.querySelector('[data-chips]');
const originEl = document.querySelector('[data-origin]');
const readout = document.querySelector('[data-head]');
let total = 1;

const chips = STOPS.map((label, i) => {
  const chip = document.createElement('span');
  chip.className = 'chip';
  chip.innerHTML = `<i>${String(i + 1).padStart(2, '0')}</i>${label}`;
  chipWrap.appendChild(chip);
  return chip;
});

function layout() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));
  const x0 = w * MARGIN_X;
  const y0 = h * MARGIN_Y;
  const x1 = w * (1 - MARGIN_X);
  const y1 = h * (1 - MARGIN_Y);
  const r = Math.min(CORNER, (x1 - x0) / 3, (y1 - y0) / 3);
  line.setAttribute(
    'd',
    `M ${x0 + r} ${y0} L ${x1 - r} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y0 + r} L ${x1} ${y1 - r} ` +
      `A ${r} ${r} 0 0 1 ${x1 - r} ${y1} L ${x0 + r} ${y1} A ${r} ${r} 0 0 1 ${x0} ${y1 - r} ` +
      `L ${x0} ${y0 + r} A ${r} ${r} 0 0 1 ${x0 + r} ${y0} Z`,
  );
  total = line.getTotalLength();
  originEl.style.left = `${x0 + r}px`;
  originEl.style.top = `${y0}px`;
}

function frame(now) {
  const head = ((now / 1000) * SPEED) % total;
  const spacing = total / chips.length;
  for (let i = 0; i < chips.length; i++) {
    const s = (((head - i * spacing) % total) + total) % total;
    const p = line.getPointAtLength(s);
    const q = line.getPointAtLength((s + 8) % total);
    const ang = Math.atan2(q.y - p.y, q.x - p.x);
    chips[i].style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%) rotate(${ang.toFixed(3)}rad)`;
  }
  readout.textContent = `head of parade at ${(head / 100).toFixed(1)} m of ${(total / 100).toFixed(1)} m`;
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
