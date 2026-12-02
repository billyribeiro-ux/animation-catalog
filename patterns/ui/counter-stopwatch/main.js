/**
 * Precision centisecond stopwatch with dual concentric sweep arcs and live lap splits.
 * Elapsed time is computed from wall-clock timestamps so centiseconds stay accurate at any
 * frame rate, while GSAP handles crisp control feedback and lap entry motion.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUTER_CYCLE_SEC = 4; // seconds per full revolution of the outer dial ring
const INNER_CYCLE_SEC = 1; // seconds per full revolution of the centisecond inner ring
const LAP_TARGET_SEC = 3; // scale reference for the live lap progress bar
const TICK_COUNT = 60; // perimeter graduation marks around the chronograph dial
// ---------------------------------------------------------------------------------------------

const clockEl = document.querySelector('[data-clock]');
const centisEl = document.querySelector('[data-centis]');
const secArc = document.querySelector('[data-sec-arc]');
const centiArc = document.querySelector('[data-centi-arc]');
const marker = document.querySelector('[data-marker]');
const subFill = document.querySelector('[data-sub-fill]');
const liveBar = document.querySelector('[data-live-bar]');
const liveVal = document.querySelector('[data-live-val]');
const lapTag = document.querySelector('[data-lap-tag]');
const statusEl = document.querySelector('[data-status]');
const statusLabel = document.querySelector('[data-status-label]');
const startBtn = document.querySelector('[data-start]');
const lapBtn = document.querySelector('[data-lap]');
const resetBtn = document.querySelector('[data-reset]');
const splitsList = document.querySelector('[data-splits]');
const liveRow = document.querySelector('[data-live-row]');
const ticksGroup = document.querySelector('[data-ticks]');

const SVG_NS = 'http://www.w3.org/2000/svg';
const OUTER_CIRC = 2 * Math.PI * 152;
const INNER_CIRC = 2 * Math.PI * 134;

// Build crisp dial graduations once.
for (let i = 0; i < TICK_COUNT; i++) {
  const angle = (i / TICK_COUNT) * Math.PI * 2 - Math.PI / 2;
  const major = i % 5 === 0;
  const r1 = major ? 164 : 168;
  const r2 = 175;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', (180 + Math.cos(angle) * r1).toFixed(2));
  line.setAttribute('y1', (180 + Math.sin(angle) * r1).toFixed(2));
  line.setAttribute('x2', (180 + Math.cos(angle) * r2).toFixed(2));
  line.setAttribute('y2', (180 + Math.sin(angle) * r2).toFixed(2));
  line.setAttribute('stroke', major ? 'rgba(242,244,247,0.34)' : 'rgba(242,244,247,0.12)');
  line.setAttribute('stroke-width', major ? '2' : '1');
  ticksGroup.appendChild(line);
}

secArc.setAttribute('stroke-dasharray', String(OUTER_CIRC));
centiArc.setAttribute('stroke-dasharray', String(INNER_CIRC));

let running = false;
let elapsedMs = 0;
let startedAt = 0;
let lapIndex = 4;

const pad2 = (n) => String(Math.floor(n)).padStart(2, '0');

function formatParts(ms) {
  const totalCs = Math.floor(ms / 10);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return { main: `${pad2(min)}:${pad2(sec)}`, cs: `.${pad2(cs)}` };
}

function draw(ms) {
  const sec = ms / 1000;
  const parts = formatParts(ms);
  clockEl.textContent = parts.main;
  centisEl.textContent = parts.cs;
  liveVal.textContent = `${parts.main}${parts.cs}`;

  const outerFrac = (sec % OUTER_CYCLE_SEC) / OUTER_CYCLE_SEC;
  const innerFrac = (sec % INNER_CYCLE_SEC) / INNER_CYCLE_SEC;
  secArc.setAttribute('stroke-dashoffset', String(OUTER_CIRC * (1 - outerFrac)));
  centiArc.setAttribute('stroke-dashoffset', String(INNER_CIRC * (1 - innerFrac)));
  marker.setAttribute('transform', `rotate(${(outerFrac * 360).toFixed(2)} 180 180)`);

  const lapFrac = Math.min(1, sec / LAP_TARGET_SEC);
  subFill.style.transform = `scaleX(${innerFrac.toFixed(4)})`;
  liveBar.style.transform = `scaleX(${lapFrac.toFixed(4)})`;
}

function tick() {
  if (!running) return;
  draw(elapsedMs + (performance.now() - startedAt));
  requestAnimationFrame(tick);
}

function toggle() {
  if (!running) {
    running = true;
    startedAt = performance.now();
    startBtn.textContent = 'Pause';
    startBtn.classList.add('active');
    statusEl.classList.add('running');
    statusLabel.textContent = 'Running';
    gsap.fromTo(startBtn, { scale: 0.96 }, { scale: 1, duration: 0.3, ease: 'back.out(2)' });
    requestAnimationFrame(tick);
  } else {
    elapsedMs += performance.now() - startedAt;
    running = false;
    startBtn.textContent = 'Resume';
    startBtn.classList.remove('active');
    statusEl.classList.remove('running');
    statusLabel.textContent = 'Paused';
    draw(elapsedMs);
  }
}

function recordLap() {
  const current = running ? elapsedMs + (performance.now() - startedAt) : elapsedMs;
  if (current <= 0) return;
  const parts = formatParts(current);
  const li = document.createElement('li');
  li.className = 'split-row';
  const pct = Math.min(100, Math.max(18, (current / 1000 / LAP_TARGET_SEC) * 100));
  li.innerHTML = `<span class="split-num">LAP ${pad2(lapIndex)}</span><div class="split-bar"><div class="split-bar-fill" style="width:${pct.toFixed(0)}%"></div></div><span class="split-val">${parts.main}${parts.cs}</span>`;
  liveRow.after(li);
  gsap.from(li, { opacity: 0, y: -10, duration: 0.35, ease: 'power2.out' });
  lapIndex += 1;
  liveRow.querySelector('.split-num').textContent = `LAP ${pad2(lapIndex)}`;
  lapTag.textContent = `Session Lap ${pad2(lapIndex)}`;
  if (splitsList.children.length > 5) splitsList.lastElementChild.remove();
}

function reset() {
  running = false;
  elapsedMs = 0;
  startBtn.textContent = 'Start Timer';
  startBtn.classList.remove('active');
  statusEl.classList.remove('running');
  statusLabel.textContent = 'Ready';
  draw(0);
}

startBtn.addEventListener('click', toggle);
lapBtn.addEventListener('click', recordLap);
resetBtn.addEventListener('click', reset);

draw(0);
