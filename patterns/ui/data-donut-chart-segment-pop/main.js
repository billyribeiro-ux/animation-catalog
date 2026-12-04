/**
 * Interactive donut chart.
 *
 * Hovering the ring pops the slice under the pointer out along its own mid-angle with a
 * spring, dims the others back, and the centre KPI counts across to that segment's sessions.
 * The ring is hit-tested by angle and radius, so it behaves like a dial; the legend focuses
 * segments too. Everything settles when the pointer stops.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_ANGLE = -105; // degrees; where the first slice begins (screen space, clockwise)
const OUTER = 150; // outer radius of the ring
const INNER = 78; // inner radius — deliberately thick so the ring is easy to hit
const POP = 9; // px the focused slice travels along its mid-angle
const POP_TIME = 0.55; // seconds for the pop
const COUNT_TIME = 0.7; // seconds for the centre number to count across
const SEGMENTS = [
  { name: 'Direct', share: 34, sessions: 822, color: '#d95d2e' },
  { name: 'Organic', share: 26, sessions: 629, color: '#e5a23c' },
  { name: 'Referral', share: 19, sessions: 459, color: '#3e8f7c' },
  { name: 'Social', share: 12, sessions: 290, color: '#5b6ee1' },
  { name: 'Email', share: 9, sessions: 218, color: '#a26ea0' },
];
// ---------------------------------------------------------------------------------------------

const TOTAL = SEGMENTS.reduce((sum, seg) => sum + seg.sessions, 0);
const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = document.querySelector('[data-donut]');
const kpiValue = document.querySelector('[data-kpi-value]');
const kpiLabel = document.querySelector('[data-kpi-label]');
const legendItems = [...document.querySelectorAll('[data-legend] li')];

const rad = (deg) => (deg * Math.PI) / 180;
const point = (r, deg) => [160 + r * Math.cos(rad(deg)), 160 + r * Math.sin(rad(deg))];

function slicePath(a0, a1) {
  const large = a1 - a0 > 180 ? 1 : 0;
  const [x0, y0] = point(OUTER, a0);
  const [x1, y1] = point(OUTER, a1);
  const [x2, y2] = point(INNER, a1);
  const [x3, y3] = point(INNER, a0);
  return `M ${x0} ${y0} A ${OUTER} ${OUTER} 0 ${large} 1 ${x1} ${y1} L ${x2} ${y2} A ${INNER} ${INNER} 0 ${large} 0 ${x3} ${y3} Z`;
}

// Build the slices and fill in the legend.
const mids = [];
let cursor = START_ANGLE;
const slices = SEGMENTS.map((seg, i) => {
  const sweep = seg.share * 3.6;
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', slicePath(cursor, cursor + sweep));
  path.setAttribute('fill', seg.color);
  path.setAttribute('stroke', '#ffffff');
  path.setAttribute('stroke-width', '2.5');
  path.setAttribute('stroke-linejoin', 'round');
  path.setAttribute('class', 'slice');
  svg.appendChild(path);
  mids.push(cursor + sweep / 2);
  cursor += sweep;
  legendItems[i].querySelector('.dot').style.background = seg.color;
  legendItems[i].querySelector('.val').textContent = seg.sessions.toLocaleString('en-US');
  legendItems[i].querySelector('.share').textContent = `${seg.share}%`;
  return path;
});

const count = { v: TOTAL };
const writeValue = () => {
  kpiValue.textContent = Math.round(count.v).toLocaleString('en-US');
};
writeValue();
kpiLabel.textContent = 'sessions · all sources';

let current = -1;

function focusSlice(i) {
  if (i === current) return;
  current = i;
  slices.forEach((path, j) => {
    const on = j === i;
    const dir = rad(mids[j]);
    gsap.to(path, {
      x: on ? Math.cos(dir) * POP : 0,
      y: on ? Math.sin(dir) * POP : 0,
      scale: on ? 1.035 : 1,
      opacity: on ? 1 : 0.38,
      transformOrigin: '50% 50%',
      duration: POP_TIME,
      ease: on ? 'back.out(1.6)' : 'power2.out',
      overwrite: true,
    });
  });
  gsap.to(count, {
    v: SEGMENTS[i].sessions,
    duration: COUNT_TIME,
    ease: 'power2.out',
    overwrite: true,
    onUpdate: writeValue,
  });
  kpiLabel.textContent = `${SEGMENTS[i].name.toLowerCase()} · ${SEGMENTS[i].share}% of traffic`;
  gsap.fromTo(kpiLabel, { y: 7, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out', overwrite: true });
  legendItems.forEach((li, j) => {
    li.classList.toggle('active', j === i);
    li.classList.toggle('dim', j !== i);
  });
}

function clearFocus() {
  if (current === -1) return;
  current = -1;
  slices.forEach((path) => {
    gsap.to(path, { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.5, ease: 'power2.out', overwrite: true });
  });
  gsap.to(count, { v: TOTAL, duration: 0.6, ease: 'power2.out', overwrite: true, onUpdate: writeValue });
  kpiLabel.textContent = 'sessions · all sources';
  gsap.fromTo(kpiLabel, { y: 7, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out', overwrite: true });
  legendItems.forEach((li) => li.classList.remove('active', 'dim'));
}

// Positional hover on the ring: radius plus angle picks the slice, like a dial.
svg.addEventListener('pointermove', (event) => {
  const box = svg.getBoundingClientRect();
  const dx = event.clientX - (box.left + box.width / 2);
  const dy = event.clientY - (box.top + box.height / 2);
  const r = Math.hypot(dx, dy);
  if (r < INNER - 4 || r > OUTER + 6) return;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const rel = (((angle - START_ANGLE) % 360) + 360) % 360;
  let acc = 0;
  for (let i = 0; i < SEGMENTS.length; i++) {
    acc += SEGMENTS[i].share * 3.6;
    if (rel <= acc) {
      focusSlice(i);
      return;
    }
  }
});
svg.addEventListener('pointerleave', clearFocus);

legendItems.forEach((li, i) => {
  li.addEventListener('pointerenter', () => focusSlice(i));
});
document.querySelector('[data-legend]').addEventListener('pointerleave', clearFocus);
