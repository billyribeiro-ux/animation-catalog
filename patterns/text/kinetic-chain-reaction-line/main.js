/**
 * Kinetic chain-reaction line. An SVG wire is routed word to word through the section; the
 * wire draws itself from its start, and the moment the drawing tip reaches a word, that word
 * fires its own move — a flip, a spin or a drop with a bounce. The cycle holds with every
 * word displaced, then rewinds and loops. Everything is a pure function of the clock.
 */
// --- Tunables ---------------------------------------------------------------------------------
const WORDS = [
  { text: 'PULL',   x: 0.18, y: 0.24, move: 'flip' },
  { text: 'THE',    x: 0.5,  y: 0.16, move: 'spin' },
  { text: 'LEVER',  x: 0.3,  y: 0.5,  move: 'drop' },
  { text: 'SPARKS', x: 0.62, y: 0.4,  move: 'spin' },
  { text: 'IDEAS',  x: 0.78, y: 0.66, move: 'flip', accent: true },
];
const DRAW = 2.6;  // seconds for the wire to draw end to end
const LEAD = 0.35; // seconds of quiet before the tip enters
const WIND = 0.62; // seconds one word's reaction takes
const HOLD = 1.2;  // seconds every displaced word holds before the rewind
const RESET_T = 0.5;  // seconds the rewind takes
const DROP_BY = 58;   // px a "drop" word falls
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const field = document.querySelector('[data-field]');
const svg = document.querySelector('[data-wire]');
const base = document.querySelector('[data-base]');
const live = document.querySelector('[data-live]');
const tip = document.querySelector('[data-tip]');

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBounce = (t) => {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) return n1 * t * t;
  if (t < 2 / d1) return n1 * (t - 1.5 / d1) * (t - 1.5 / d1) + 0.75;
  if (t < 2.5 / d1) return n1 * (t - 2.25 / d1) * (t - 2.25 / d1) + 0.9375;
  return n1 * (t - 2.625 / d1) * (t - 2.625 / d1) + 0.984375;
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

const pieces = WORDS.map((w) => {
  const outer = document.createElement('span');
  outer.className = 'piece';
  outer.style.setProperty('--x', w.x);
  outer.style.setProperty('--y', w.y);
  const inner = document.createElement('span');
  inner.className = 'pi' + (w.accent ? ' accent' : '');
  inner.textContent = w.text;
  outer.appendChild(inner);
  field.appendChild(outer);
  const ring = document.createElement('span');
  ring.className = 'ring';
  field.appendChild(ring);
  return { outer, inner, ring, move: w.move };
});

let W = 1;
let H = 1;
let anchors = [];
let pointFrac = [];
let Ltot = 1;
const BASE_DASH = '2 8';

function buildPath() {
  const box = hero.getBoundingClientRect();
  W = box.width;
  H = box.height;
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  anchors = pieces.map((p) => {
    const r = p.outer.getBoundingClientRect();
    return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
  });
  let d = 'M ' + anchors[0].x + ' ' + anchors[0].y;
  const segLens = [];
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i - 1];
    const b = anchors[i];
    const elbow = i % 2 === 1 ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
    segLens.push(Math.hypot(elbow.x - a.x, elbow.y - a.y));
    segLens.push(Math.hypot(b.x - elbow.x, b.y - elbow.y));
    d += ' L ' + elbow.x + ' ' + elbow.y + ' L ' + b.x + ' ' + b.y;
  }
  base.setAttribute('d', d);
  live.setAttribute('d', d);
  base.style.strokeDasharray = BASE_DASH;
  Ltot = live.getTotalLength();
  live.style.strokeDasharray = Ltot + ' ' + Ltot;
  live.style.strokeDashoffset = Ltot;
  let acc = 0;
  pointFrac = anchors.map((_, i) => {
    if (i > 0) acc += segLens[2 * i - 2] + segLens[2 * i - 1];
    return acc / Ltot;
  });
  pieces.forEach((p, i) => {
    p.ring.style.left = anchors[i].x + 'px';
    p.ring.style.top = anchors[i].y + 'px';
  });
}

const CALM = LEAD + DRAW + WIND + HOLD; // the rewind begins here
const LOOP = CALM + RESET_T;

function applyMove(p, progress) {
  let tf;
  if (p.move === 'flip') {
    const e = easeInOutCubic(progress);
    tf = 'rotateX(' + (-180 * e).toFixed(2) + 'deg) translateY(' + (-16 * Math.sin(Math.PI * progress)).toFixed(2) + 'px)';
  } else if (p.move === 'spin') {
    tf = 'rotate(' + (360 * easeInOutCubic(progress)).toFixed(2) + 'deg)';
  } else {
    const e = easeOutBounce(progress);
    tf = 'translateY(' + (DROP_BY * e).toFixed(2) + 'px) rotate(' + (-5 * e).toFixed(2) + 'deg)';
  }
  p.inner.style.transform = tf;
}

function render(t) {
  // Wire drawing and tip dot.
  const dp = clamp01((t - LEAD) / DRAW);
  live.style.strokeDashoffset = Ltot * (1 - dp);
  if (dp > 0 && dp < 1) {
    const pt = live.getPointAtLength(Ltot * dp);
    tip.style.opacity = '1';
    tip.style.transform = 'translate(' + (pt.x - 6) + 'px, ' + (pt.y - 6) + 'px)';
  } else {
    tip.style.opacity = '0';
  }
  // The whole apparatus fades out at the end of the rewind and back in at the loop start.
  const lineOpacity = t < 0.12 ? t / 0.12 : t > CALM + RESET_T - 0.3 ? Math.max(0, (CALM + RESET_T - t) / 0.3) : 1;
  svg.style.opacity = lineOpacity;

  const rewind = t >= CALM ? easeInOutCubic(clamp01((t - CALM) / RESET_T)) : 0;
  pieces.forEach((p, i) => {
    const trig = LEAD + pointFrac[i] * DRAW;
    const progress = rewind > 0 ? 1 - rewind : clamp01((t - trig) / WIND);
    applyMove(p, progress);
    const s = t - trig;
    let scale = 0;
    let ringOp = 0;
    if (s > 0 && s < 1.6 && rewind === 0) {
      scale = 1 + 0.9 * Math.exp(-3.5 * s);
      ringOp = 0.85 * Math.exp(-2.6 * s);
    }
    p.ring.style.opacity = ringOp.toFixed(3);
    p.ring.style.transform = 'translate(-50%, -50%) scale(' + scale.toFixed(3) + ')';
  });
}

document.fonts.ready.then(() => {
  buildPath();
  const frame = (now) => {
    render((now / 1000) % LOOP);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});

window.addEventListener('resize', buildPath);
