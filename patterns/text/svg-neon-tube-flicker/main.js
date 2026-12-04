/**
 * Neon tube signage: every letter is its own SVG <text> tube — a hot pale core over a
 * saturated stroke, glowing through layered drop-shadows. Letters are measured and centred
 * after the fonts are ready, then a deterministic flicker clock drives each tube's opacity:
 * healthy tubes breathe with a fast mains shimmer and short stutter windows, one faulty
 * letter drops out for seconds at a time, and the whole cabinet occasionally browns out.
 */
// --- Tunables ---------------------------------------------------------------------------------
const LINES = [
  { text: 'LUNA', y: 300, size: 220, gap: 30, color: 'pink' },
  { text: 'MARKET', y: 510, size: 158, gap: 24, color: 'cyan' },
];
const SUB = { text: 'OPEN · TILL · LATE', y: 632, size: 42, gap: 0 };
const FAULTY_LINE = 1; // which line carries the faulty tube
const FAULTY_INDEX = 3; // which letter on that line (the K)
const BUZZ = 90; // rad/s of the filament's mains shimmer
const STUTTER_SPEED = 47; // rad/s of the on/off stutter inside a dropout window
const BASE_LOW = 0.82; // dimmest a healthy tube breathes
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = document.querySelector('[data-sign]');
const cabinet = svg.querySelector('[data-cabinet]') || svg;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const letters = []; // { el, phase, faulty }

function buildLine(line, lineIndex) {
  const chars = [...line.text];
  const els = chars.map((ch) => {
    const t = document.createElementNS(SVG_NS, 'text');
    t.textContent = ch;
    t.setAttribute('y', line.y);
    t.setAttribute('font-size', line.size);
    t.setAttribute('class', `tube tube-${line.color}`);
    svg.appendChild(t);
    return t;
  });
  let total = 0;
  const widths = els.map((el) => {
    const w = el.getComputedTextLength();
    total += w;
    return w;
  });
  total += line.gap * (chars.length - 1);
  let x = (1200 - total) / 2;
  els.forEach((el, i) => {
    el.setAttribute('x', x);
    letters.push({
      el,
      phase: (lineIndex * 1.7 + i * 2.399) % (Math.PI * 2),
      faulty: lineIndex === FAULTY_LINE && i === FAULTY_INDEX,
    });
    x += widths[i] + line.gap;
  });
}

function build() {
  LINES.forEach(buildLine);
  const sub = document.createElementNS(SVG_NS, 'text');
  sub.setAttribute('x', 600);
  sub.setAttribute('y', SUB.y);
  sub.setAttribute('text-anchor', 'middle');
  sub.setAttribute('font-size', SUB.size);
  sub.setAttribute('letter-spacing', 10);
  sub.setAttribute('class', 'tube tube-amber');
  sub.textContent = SUB.text;
  svg.appendChild(sub);
  letters.push({ el: sub, phase: 4.1, faulty: false });

  const frame = document.createElementNS(SVG_NS, 'rect');
  frame.setAttribute('data-cabinet', '');
  frame.setAttribute('x', 70);
  frame.setAttribute('y', 70);
  frame.setAttribute('width', 1060);
  frame.setAttribute('height', 560);
  frame.setAttribute('rx', 28);
  frame.setAttribute('fill', 'none');
  frame.setAttribute('stroke', '#39406b');
  frame.setAttribute('stroke-width', 3);
  frame.setAttribute('opacity', 0.9);
  frame.setAttribute('class', 'frame');
  svg.insertBefore(frame, svg.firstChild);

  if (reduced) {
    letters.forEach((L) => (L.el.style.opacity = 1));
  } else {
    requestAnimationFrame(tick);
  }
}

// Tube brightness as a pure function of the clock, so it loops and seeks without state.
function intensity(t, L, brown) {
  let v = 0.5 + 0.5 * Math.sin(t * 2.1 + L.phase); // slow breathing
  v = BASE_LOW + (1 - BASE_LOW) * v;
  v *= 1 + 0.03 * Math.sin(t * BUZZ + L.phase * 7); // mains shimmer
  const n = Math.sin(t * 0.7 + L.phase * 2.37) * Math.sin(t * 1.31 + L.phase * 0.61);
  if (n > 0.78) v *= Math.sin(t * STUTTER_SPEED + L.phase * 13) > -0.15 ? 0.82 : 0.1;
  if (L.faulty) {
    const gate = Math.sin(t * 0.5 + 1.7);
    if (gate > 0.45) v *= Math.sin(t * STUTTER_SPEED * 1.7) > 0.2 ? 0.5 : 0.04;
    else if (gate > 0.3) v *= 0.4 + 0.6 * Math.abs(Math.sin(t * 31)); // re-ignition flashes
  }
  return Math.max(0.02, Math.min(1, v * brown));
}

function tick(nowMs) {
  const t = nowMs / 1000;
  const brown = Math.sin(t * 0.9) > 0.965 ? 0.4 : 1; // occasional whole-cabinet brown-out
  for (const L of letters) L.el.style.opacity = intensity(t, L, brown).toFixed(3);
  const frame = svg.querySelector('[data-cabinet]');
  if (frame) frame.setAttribute('opacity', (0.9 * brown).toFixed(3));
  requestAnimationFrame(tick);
}

document.fonts.ready.then(build);
