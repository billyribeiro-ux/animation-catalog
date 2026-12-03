/**
 * Letters follow an arrow arc. One SVG path is the rail: an exact integer number of phrases
 * is tiled along the arc by glyph width so the loop never breaks a word, the stream advances
 * with the clock, and each glyph rotates to the path tangent while fading cleanly before the
 * arrowhead.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHRASE = 'FOLLOW THE ARC · ';
const DURATION = 9.5; // seconds for one glyph to travel the whole arc
const EDGE = 0.06; // fraction of the arc spent fading a glyph in and out
const HEAD_PAD = 42; // px clearance kept clear in front of the arrowhead
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const arc = document.querySelector('[data-arc]');
const head = document.querySelector('[data-head]');
const layer = document.querySelector('[data-letters]');
const meas = document.querySelector('[data-meas]');

let seq = []; // { ch, m } — m is the glyph's slot as a fraction of the arc
let spans = [];
let L = 1;
let trackLen = 1;

function layoutPath() {
  const w = hero.clientWidth;
  const h = hero.clientHeight;
  arc.setAttribute(
    'd',
    `M ${-w * 0.05} ${h * 0.86} C ${w * 0.3} ${h * 1.02}, ${w * 0.62} ${h * 0.12}, ${w * 0.95} ${h * 0.3}`
  );
  L = arc.getTotalLength();
  trackLen = Math.max(100, L - HEAD_PAD);
  const a = arc.getPointAtLength(Math.max(0, L - 3));
  const b = arc.getPointAtLength(L);
  const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  head.setAttribute('transform', `translate(${b.x} ${b.y}) rotate(${ang})`);
}

const widths = new Map();
function widthOf(ch) {
  if (!widths.has(ch)) {
    meas.textContent = ch;
    widths.set(ch, meas.getBoundingClientRect().width || 12);
  }
  return widths.get(ch);
}

function buildSequence() {
  const unitChars = [...PHRASE];
  const unitWs = unitChars.map((ch) => widthOf(ch));
  const unitTotal = unitWs.reduce((sum, w) => sum + w, 0);
  // Tile an exact whole number of phrases so modulo wrap never splices mid-word.
  const copies = Math.max(2, Math.round(trackLen / Math.max(1, unitTotal)));
  const chars = [];
  const ws = [];
  for (let c = 0; c < copies; c++) {
    for (let i = 0; i < unitChars.length; i++) {
      chars.push(unitChars[i]);
      ws.push(unitWs[i]);
    }
  }
  const total = unitTotal * copies;
  let acc = 0;
  seq = chars.map((ch, k) => {
    const m = (acc + ws[k] / 2) / total;
    acc += ws[k];
    return { ch, m };
  });

  while (spans.length < seq.length) {
    const span = document.createElement('span');
    span.className = 'letter';
    layer.appendChild(span);
    spans.push(span);
  }
  while (spans.length > seq.length) {
    spans.pop().remove();
  }
  spans.forEach((span, k) => {
    span.textContent = seq[k].ch;
    span.classList.toggle('acc', seq[k].ch === '·');
  });
}

const smooth = (x) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

function render(now) {
  const off = (now / DURATION) % 1;
  for (let k = 0; k < seq.length; k++) {
    const u = (seq[k].m + off) % 1;
    const at = u * trackLen;
    const pt = arc.getPointAtLength(at);
    const ahead = arc.getPointAtLength(Math.min(L, at + 2));
    const ang = (Math.atan2(ahead.y - pt.y, ahead.x - pt.x) * 180) / Math.PI;
    const fade = smooth(u / EDGE) * smooth((1 - u) / EDGE);
    spans[k].style.transform = `translate(${pt.x}px, ${pt.y}px) rotate(${ang}deg) translate(-50%, -50%)`;
    spans[k].style.opacity = fade.toFixed(3);
  }
}

let started = false;
function start() {
  if (started) return;
  started = true;
  layoutPath();
  buildSequence();
  render(0);
  const frame = (ms) => {
    render(ms / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

document.fonts.ready.then(start);
new ResizeObserver(() => {
  if (started) {
    widths.clear();
    layoutPath();
    buildSequence();
  }
}).observe(hero);
