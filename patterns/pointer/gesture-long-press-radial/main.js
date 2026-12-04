/**
 * Long-press radial menu. Holding the pointer down for HOLD_MS blooms a six-slice pie menu
 * at the press point (the hold survives small pointer drift, so a drag into the menu is
 * still a hold). The slice at the pointer's angle is active; dragging outward charges it —
 * a coral arc sweeps around that slice — and releasing past COMMIT applies the action as a
 * toast. Releasing early or under the mark cancels.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOLD_MS = 380; // hold time before the menu blooms
const COMMIT = 0.55; // charge needed at release for the action to fire
const CHARGE_INNER = 40; // px from the centre where charging starts
const CHARGE_OUTER = 210; // px from the centre where a slice is fully charged
const R_IN = 46; // inner radius of the pie
const R_OUT = 132; // outer radius of the pie
const ACTIONS = ['Comment', 'Highlight', 'Link', 'Mention', 'Erase', 'Share'];
// ---------------------------------------------------------------------------------------------

const paper = document.querySelector('[data-paper]');
const menu = document.querySelector('[data-menu]');
const charger = document.querySelector('[data-charger]');
const chargerCircle = charger.querySelector('circle');
const NS = 'http://www.w3.org/2000/svg';
const CHARGE_C = 2 * Math.PI * 17;
chargerCircle.setAttribute('stroke-dasharray', String(CHARGE_C));
chargerCircle.setAttribute('stroke-dashoffset', String(CHARGE_C));

// Build the pie: one group per slice (wedge, outer charge arc, label), plus core and stem.
const polar = (r, deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [150 + Math.cos(rad) * r, 150 + Math.sin(rad) * r];
};
const svg = document.createElementNS(NS, 'svg');
svg.setAttribute('viewBox', '0 0 300 300');
const GAP = 3;
const slices = [];
ACTIONS.forEach((name, i) => {
  const a0 = i * 60 + GAP;
  const a1 = (i + 1) * 60 - GAP;
  const [x1, y1] = polar(R_IN, a0);
  const [x2, y2] = polar(R_OUT, a0);
  const [x3, y3] = polar(R_OUT, a1);
  const [x4, y4] = polar(R_IN, a1);
  const wedge = document.createElementNS(NS, 'path');
  wedge.setAttribute('class', 'wedge');
  wedge.setAttribute('d', `M ${x1} ${y1} L ${x2} ${y2} A ${R_OUT} ${R_OUT} 0 0 1 ${x3} ${y3} L ${x4} ${y4} A ${R_IN} ${R_IN} 0 0 0 ${x1} ${y1} Z`);
  const sweepR = R_OUT - 11;
  const [sx, sy] = polar(sweepR, a0 + 1);
  const [ex, ey] = polar(sweepR, a1 - 1);
  const sweep = document.createElementNS(NS, 'path');
  sweep.setAttribute('class', 'sweep');
  sweep.setAttribute('d', `M ${sx} ${sy} A ${sweepR} ${sweepR} 0 0 1 ${ex} ${ey}`);
  const arcLen = sweepR * (((a1 - a0) - 2) * (Math.PI / 180));
  sweep.setAttribute('stroke-dasharray', String(arcLen));
  sweep.setAttribute('stroke-dashoffset', String(arcLen));
  const label = document.createElementNS(NS, 'text');
  const [lx, ly] = polar(88, (a0 + a1) / 2);
  label.setAttribute('x', String(lx));
  label.setAttribute('y', String(ly));
  label.textContent = name;
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'slice');
  g.style.setProperty('--i', String(i));
  g.append(wedge, sweep, label);
  svg.appendChild(g);
  slices.push({ g, sweep, arcLen });
});
const core = document.createElementNS(NS, 'circle');
core.setAttribute('class', 'core');
core.setAttribute('cx', '150');
core.setAttribute('cy', '150');
core.setAttribute('r', '34');
const coreLabel = document.createElementNS(NS, 'text');
coreLabel.setAttribute('class', 'corelabel');
coreLabel.setAttribute('x', '150');
coreLabel.setAttribute('y', '151');
coreLabel.textContent = 'Hold';
const stem = document.createElementNS(NS, 'line');
stem.setAttribute('class', 'stem');
stem.setAttribute('x1', '150');
stem.setAttribute('y1', '150');
stem.setAttribute('x2', '150');
stem.setAttribute('y2', '150');
const dot = document.createElementNS(NS, 'circle');
dot.setAttribute('class', 'dot');
dot.setAttribute('cx', '150');
dot.setAttribute('cy', '150');
dot.setAttribute('r', '4');
svg.append(core, coreLabel, stem, dot);
menu.appendChild(svg);

let hold = null; // { x, y, px, py, t0, open, chargeDraw }

paper.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  paper.setPointerCapture(event.pointerId);
  hold = { x: event.clientX, y: event.clientY, px: event.clientX, py: event.clientY, t0: performance.now(), open: false, chargeDraw: 0 };
  charger.hidden = false;
  charger.style.left = `${hold.x}px`;
  charger.style.top = `${hold.y}px`;
});

window.addEventListener('pointermove', (event) => {
  if (!hold) return;
  hold.px = event.clientX;
  hold.py = event.clientY;
});

function endHold() {
  if (!hold) return;
  if (hold.open && hold.chargeDraw >= COMMIT) toast(ACTIONS[slices.findIndex((s) => s.g.classList.contains('active'))] || 'Applied', hold.x, hold.y);
  hold = null;
  charger.hidden = true;
  menu.classList.remove('open');
  setTimeout(() => {
    if (!hold) menu.hidden = true;
  }, 240);
}
window.addEventListener('pointerup', endHold);
window.addEventListener('pointercancel', endHold);
paper.addEventListener('contextmenu', (event) => event.preventDefault());

function openMenu() {
  hold.open = true;
  menu.hidden = false;
  menu.style.left = `${hold.x - 150}px`;
  menu.style.top = `${hold.y - 150}px`;
  menu.classList.remove('open');
  void menu.offsetWidth;
  menu.classList.add('open');
  charger.hidden = true;
}

function toast(name, x, y) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = `${name} applied`;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('out'), 1200);
  setTimeout(() => el.remove(), 1650);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!hold) {
    requestAnimationFrame(frame);
    return;
  }
  if (!hold.open && now - hold.t0 >= HOLD_MS) openMenu();
  if (hold.open) {
    const dx = hold.px - hold.x;
    const dy = hold.py - hold.y;
    const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360; // 0 at top, clockwise
    const idx = Math.floor(deg / 60) % ACTIONS.length;
    const dist = Math.hypot(dx, dy);
    const charge = Math.max(0, Math.min(1, (dist - CHARGE_INNER) / (CHARGE_OUTER - CHARGE_INNER)));
    hold.chargeDraw += (charge - hold.chargeDraw) * Math.min(1, dt * 16);
    slices.forEach((s, i) => {
      const on = i === idx;
      s.g.classList.toggle('active', on);
      s.sweep.setAttribute('stroke-dashoffset', String(s.arcLen * (on ? 1 - hold.chargeDraw : 1)));
    });
    coreLabel.textContent = ACTIONS[idx];
    const px = hold.px - hold.x + 150;
    const py = hold.py - hold.y + 150;
    stem.setAttribute('x2', String(px));
    stem.setAttribute('y2', String(py));
    dot.setAttribute('cx', String(px));
    dot.setAttribute('cy', String(py));
  } else {
    const p = Math.min(1, (now - hold.t0) / HOLD_MS);
    chargerCircle.setAttribute('stroke-dashoffset', String(CHARGE_C * (1 - p)));
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
