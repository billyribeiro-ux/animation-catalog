/**
 * Pattern-lock tracing. Pressing on or near a node lights it; dragging through further nodes
 * draws glowing links plus a live segment that chases the pointer; releasing with enough
 * nodes validates with a green pulse, releasing short shakes the card and clears the trace.
 * The grid is offset so the card's centre sits on the middle-right node, which is where the
 * gate presses.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PITCH = 96; // px between node centres
const HIT_R = 46; // px capture radius around a node
const MIN_NODES = 3; // nodes a valid pattern must cross
const RESET_OK_MS = 1600; // ms the accepted pattern holds before clearing
const RESET_BAD_MS = 650; // ms before a rejected trace clears
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const grid = document.querySelector('[data-grid]');
const svg = document.querySelector('[data-trace]');
const statusEl = document.querySelector('[data-status]');
const SVG_NS = 'http://www.w3.org/2000/svg';
const IDLE_TEXT = 'Awaiting pattern';

const nodes = [];
for (let r = 0; r < 3; r++) {
  for (let c = 0; c < 3; c++) {
    const el = document.createElement('div');
    el.className = 'node';
    grid.appendChild(el);
    nodes.push({ el, dx: (c - 1) * PITCH, dy: (r - 1) * PITCH });
  }
}
nodes.forEach((n, i) => {
  n.el.style.setProperty('--d', `${(i * 0.22).toFixed(2)}s`);
});

const liveGlow = document.createElementNS(SVG_NS, 'line');
liveGlow.setAttribute('class', 'trace-glow');
const liveCore = document.createElementNS(SVG_NS, 'line');
liveCore.setAttribute('class', 'trace-core live');
liveCore.setAttribute('stroke-dasharray', '10 8');
svg.appendChild(liveGlow);
svg.appendChild(liveCore);
setLiveVisible(false);

let dragging = false;
let path = [];
const links = [];
let liveFrom = null;
let resetTimer = 0;

function nodePos(n) {
  return { x: card.clientWidth / 2 - PITCH + n.dx, y: card.clientHeight / 2 + n.dy };
}

function place() {
  grid.style.left = `${card.clientWidth / 2 - PITCH}px`;
  grid.style.top = `${card.clientHeight / 2}px`;
  for (const n of nodes) {
    n.el.style.left = `${n.dx - 8}px`;
    n.el.style.top = `${n.dy - 8}px`;
  }
  svg.setAttribute('viewBox', `0 0 ${card.clientWidth} ${card.clientHeight}`);
}

function setLiveVisible(on) {
  liveGlow.setAttribute('visibility', on ? 'visible' : 'hidden');
  liveCore.setAttribute('visibility', on ? 'visible' : 'hidden');
}

function setLive(x1, y1, x2, y2) {
  for (const line of [liveGlow, liveCore]) {
    line.setAttribute('x1', x1);
    line.setAttribute('y1', y1);
    line.setAttribute('x2', x2);
    line.setAttribute('y2', y2);
  }
}

function activate(n) {
  n.el.classList.remove('pulse');
  void n.el.offsetWidth;
  n.el.classList.add('lit', 'pulse');
}

function addLink(a, b) {
  const pa = nodePos(a);
  const pb = nodePos(b);
  const glow = document.createElementNS(SVG_NS, 'line');
  glow.setAttribute('class', 'trace-glow');
  const core = document.createElementNS(SVG_NS, 'line');
  core.setAttribute('class', 'trace-core');
  for (const line of [glow, core]) {
    line.setAttribute('x1', pa.x);
    line.setAttribute('y1', pa.y);
    line.setAttribute('x2', pb.x);
    line.setAttribute('y2', pb.y);
    svg.appendChild(line);
  }
  links.push(glow, core);
}

function clearTrace() {
  for (const line of links) line.remove();
  links.length = 0;
  for (const n of path) n.el.classList.remove('lit', 'pulse');
  path = [];
  setLiveVisible(false);
  statusEl.textContent = IDLE_TEXT;
}

function relPos(e) {
  const rect = card.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

card.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  clearTimeout(resetTimer);
  clearTrace();
  dragging = true;
  const p = relPos(e);
  for (const n of nodes) {
    const pos = nodePos(n);
    if (Math.hypot(p.x - pos.x, p.y - pos.y) < HIT_R) {
      path.push(n);
      activate(n);
      liveFrom = pos;
      break;
    }
  }
  if (!liveFrom) liveFrom = p;
  setLive(liveFrom.x, liveFrom.y, p.x, p.y);
  setLiveVisible(true);
  statusEl.textContent = `Tracing — ${path.length} of ${MIN_NODES} nodes`;
});

window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const p = relPos(e);
  for (const n of nodes) {
    if (path.includes(n)) continue;
    const pos = nodePos(n);
    if (Math.hypot(p.x - pos.x, p.y - pos.y) < HIT_R) {
      const prev = path[path.length - 1];
      if (prev) addLink(prev, n);
      path.push(n);
      activate(n);
      liveFrom = pos;
      statusEl.textContent = `Tracing — ${path.length} of ${MIN_NODES} nodes`;
      break;
    }
  }
  setLive(liveFrom.x, liveFrom.y, p.x, p.y);
});

window.addEventListener('pointerup', () => {
  if (!dragging) return;
  dragging = false;
  setLiveVisible(false);
  if (path.length >= MIN_NODES) {
    card.classList.add('valid');
    for (const n of path) n.el.classList.add('lit');
    for (const line of links) line.classList.add('ok');
    statusEl.textContent = 'Pattern accepted — transfer signed';
    resetTimer = setTimeout(clearTrace, RESET_OK_MS);
  } else if (liveFrom) {
    card.classList.add('shake');
    statusEl.textContent = 'Too few nodes — pattern rejected';
    resetTimer = setTimeout(clearTrace, RESET_BAD_MS);
    setTimeout(() => card.classList.remove('shake'), 450);
  }
});

window.addEventListener('resize', place);
place();
