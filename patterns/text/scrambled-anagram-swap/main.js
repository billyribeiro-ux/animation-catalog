/**
 * Scrambled anagram swap: measures exact glyph slots for two exact-anagram phrases, then
 * animates every shared character along a staggered quadratic Bézier arc between its source
 * and destination slots while drawing subtle trajectory curves underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PHRASE_A = 'ASTRONOMER'; // starting phrase
const PHRASE_B = 'MOON STARER'; // exact anagram of PHRASE_A (spaces ignored)
const FLIGHT_DURATION = 1.9; // seconds for a full staggered anagram flight
const HOLD_DURATION = 0.75; // seconds each assembled phrase rests before detaching
const ARC_HEIGHT = 135; // peak vertical curve lift in px above/below baseline
const LETTER_STAGGER = 0.34; // fraction of flight duration spread across letter departures
const MAX_TILT = 24; // degrees of mid-flight character rotation
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const stage = document.querySelector('[data-stage]');
const trailsSvg = document.querySelector('[data-trails]');
const ghostA = document.querySelector('[data-ghost-a]');
const ghostB = document.querySelector('[data-ghost-b]');
const phraseEl = document.querySelector('[data-phrase]');
const transitEl = document.querySelector('[data-transit]');

// Build ghost spans for measuring exact glyph bounding boxes.
function populateGhost(container, text) {
  container.innerHTML = '';
  const slots = [];
  for (const ch of text) {
    const span = document.createElement('span');
    span.textContent = ch === ' ' ? '\u00A0' : ch;
    container.appendChild(span);
    if (ch !== ' ') slots.push({ ch, span });
  }
  return slots;
}

const slotsA = populateGhost(ghostA, PHRASE_A);
const slotsB = populateGhost(ghostB, PHRASE_B);

// Pair each character in PHRASE_A with an unused matching character in PHRASE_B.
const usedB = new Set();
const pairs = slotsA.map((slotA, index) => {
  const bIdx = slotsB.findIndex((s, i) => !usedB.has(i) && s.ch === slotA.ch);
  usedB.add(bIdx);
  const el = document.createElement('span');
  el.className = 'glyph';
  el.textContent = slotA.ch;
  stage.appendChild(el);

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('class', 'arc-path');
  trailsSvg.appendChild(path);

  const direction = index % 2 === 0 ? -1 : 1;
  const arcScale = 0.72 + ((index * 37) % 10) * 0.045;
  return {
    ch: slotA.ch,
    spanA: slotA.span,
    spanB: slotsB[bIdx].span,
    el,
    path,
    index,
    direction,
    arcScale,
    ax: 0,
    ay: 0,
    bx: 0,
    by: 0,
    cx: 0,
    cy: 0,
    w: 40,
    h: 80,
  };
});

function measure() {
  const rect = stage.getBoundingClientRect();
  trailsSvg.setAttribute('viewBox', `0 0 ${Math.max(1, rect.width)} ${Math.max(1, rect.height)}`);

  pairs.forEach((p) => {
    const ra = p.spanA.getBoundingClientRect();
    const rb = p.spanB.getBoundingClientRect();
    p.ax = ra.left - rect.left;
    p.ay = ra.top - rect.top;
    p.bx = rb.left - rect.left;
    p.by = rb.top - rect.top;
    p.w = ra.width;
    p.h = ra.height;

    const midX = (p.ax + p.bx) * 0.5;
    const midY = (p.ay + p.by) * 0.5;
    const dist = Math.hypot(p.bx - p.ax, p.by - p.ay);
    const lift = Math.max(58, Math.min(ARC_HEIGHT * 1.25, ARC_HEIGHT * p.arcScale + dist * 0.14));
    p.cx = midX;
    p.cy = midY + p.direction * lift;

    const sx = p.ax + p.w * 0.5;
    const sy = p.ay + p.h * 0.5;
    const ex = p.bx + p.w * 0.5;
    const ey = p.by + p.h * 0.5;
    const cpx = p.cx + p.w * 0.5;
    const cpy = p.cy + p.h * 0.5;
    p.path.setAttribute('d', `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cpx.toFixed(1)} ${cpy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`);
  });
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

const HALF_CYCLE = FLIGHT_DURATION + HOLD_DURATION;
const FULL_CYCLE = HALF_CYCLE * 2;
const startTime = performance.now();
let ready = false;

function render() {
  if (!ready) return;
  // Offset slightly so frame 0 shows crisp initial detachment and frames 1/2 catch mid-arc & landing.
  const elapsed = (performance.now() - startTime) / 1000 + 0.15;
  const cycle = elapsed % FULL_CYCLE;

  let forward = true;
  let flightProgress = 0;

  if (cycle < FLIGHT_DURATION) {
    forward = true;
    flightProgress = cycle / FLIGHT_DURATION;
  } else if (cycle < HALF_CYCLE) {
    forward = true;
    flightProgress = 1;
  } else if (cycle < HALF_CYCLE + FLIGHT_DURATION) {
    forward = false;
    flightProgress = 1 - (cycle - HALF_CYCLE) / FLIGHT_DURATION;
  } else {
    forward = false;
    flightProgress = 0;
  }

  const inFlight = flightProgress > 0 && flightProgress < 1;
  const activeSpan = 1 - LETTER_STAGGER;

  pairs.forEach((p, idx) => {
    const order = forward ? idx : pairs.length - 1 - idx;
    const offset = (order / Math.max(1, pairs.length - 1)) * LETTER_STAGGER;
    const raw = forward
      ? (flightProgress - offset) / activeSpan
      : (1 - flightProgress - offset) / activeSpan;
    const local = Math.max(0, Math.min(1, raw));
    const u = forward ? easeInOutCubic(local) : 1 - easeInOutCubic(local);

    const inv = 1 - u;
    const x = inv * inv * p.ax + 2 * inv * u * p.cx + u * u * p.bx;
    const y = inv * inv * p.ay + 2 * inv * u * p.cy + u * u * p.by;

    const air = Math.sin(u * Math.PI);
    const rot = p.direction * MAX_TILT * air;
    const scale = 1 + 0.08 * air;

    gsap.set(p.el, { x, y, rotation: rot, scale });

    // Blend charcoal ink toward terracotta vermilion while airborne.
    const r = Math.round(22 + (200 - 22) * air);
    const g = Math.round(21 + (71 - 21) * air);
    const b = Math.round(19 + (32 - 19) * air);
    p.el.style.color = `rgb(${r}, ${g}, ${b})`;
    p.path.style.opacity = (air * 0.55).toFixed(3);
  });

  if (inFlight) {
    phraseEl.textContent = forward ? `${PHRASE_A} → ${PHRASE_B}` : `${PHRASE_B} → ${PHRASE_A}`;
  } else {
    phraseEl.textContent = flightProgress >= 0.5 ? PHRASE_B : PHRASE_A;
  }
  transitEl.textContent = `${String(Math.round(flightProgress * 100)).padStart(2, '0')}%`;
}

document.fonts.ready.then(() => {
  ready = true;
  measure();
  render();
  gsap.ticker.add(render);
});

new ResizeObserver(() => {
  if (!ready) return;
  measure();
  render();
}).observe(stage);
