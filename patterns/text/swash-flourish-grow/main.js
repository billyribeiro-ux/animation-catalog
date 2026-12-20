/**
 * A display serif that grows calligraphic swashes. The word is set in the page's serif
 * face; once the fonts are ready each capital's ink box is measured and four broad-nib
 * ribbons are built to spring from its own terminals — three tails grow out of the F's
 * foot, the R's leg and the A's foot and sweep under the neighbouring letters, and the
 * last one springs from the first tail's hairline tip and runs back under the whole line
 * into the F's foot, tying the lockup with one continuous flourish. Every ribbon is a
 * filled variable-width outline — full stem width inside the letter's terminal,
 * thick-and-thin along the sweep, a hairline at the tip — and a clock grows and withdraws
 * each one by rebuilding its outline along its spine.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'FLORA'; // the lockup the swashes grow from
const BASELINE = 330; // baseline y in viewBox units
const FONT_SIZE = 270; // font-size in viewBox units
const LOOP = 8.1; // seconds per grow-hold-withdraw cycle
const GROW_AT = 1.2; // second the first tail starts to draw
const GROW_S = 1.05; // seconds one flourish takes to draw
const HOLD_UNTIL = 6.2; // second the flourished lockup starts to withdraw
const RETRACT_S = 0.62; // seconds one flourish takes to withdraw
const NOTES_AT = 2.85; // second the two captions fade in beside the finished flourishes
// ---------------------------------------------------------------------------------------------

// stagger of each flourish within the grow; the withdraw runs the same order in reverse
const STAGGER = [0, 0.25, 0.5, 0.75];

// spine sampling: ribbons are rebuilt every frame from these arc-even samples
const SAMPLES = 150; // spine samples per flourish
const CUBIC_STEPS = 48; // raw samples per cubic segment while measuring the spine

// broad-nib width profiles, [u along the spine, stroke width]: full stem width where the
// ribbon leaves the letter's terminal, a thick-and-thin rhythm along the sweep, hairline tip
const PROFILES = [
  [[0, 28], [0.08, 24], [0.2, 15], [0.34, 11], [0.46, 17], [0.6, 11], [0.75, 6], [0.88, 2.8], [1, 2]],
  [[0, 28], [0.1, 25], [0.24, 16], [0.38, 12], [0.5, 17], [0.64, 11], [0.78, 5.5], [0.9, 2.4], [1, 1.6]],
  [[0, 28], [0.12, 24], [0.28, 17], [0.42, 12], [0.56, 16], [0.7, 10], [0.84, 4], [0.94, 1.8], [1, 1.3]],
  [[0, 2.4], [0.1, 8], [0.22, 17], [0.34, 23], [0.5, 25], [0.62, 20], [0.74, 13], [0.86, 5.5], [1, 1.4]],
];

const paths = [...document.querySelectorAll('[data-swash]')];
const leaders = [...document.querySelectorAll('[data-leader]')];
const notes = [...document.querySelectorAll('[data-note]')];
const word = document.querySelector('[data-word]');
const capLine = document.querySelector('[data-capline]');
const baseLine = document.querySelector('[data-baseline]');
const capLabel = document.querySelector('[data-caplabel]');
const baseLabel = document.querySelector('[data-baselinelabel]');

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);
let ribbons = [];
const shown = [-1, -1, -1, -1];
let ready = false;
let t0 = 0;

function setLine(line, x1, y1, x2, y2) {
  line.setAttribute('x1', String(x1));
  line.setAttribute('y1', String(y1));
  line.setAttribute('x2', String(x2));
  line.setAttribute('y2', String(y2));
}

function place(el, x, y) {
  el.setAttribute('x', String(x));
  el.setAttribute('y', String(y));
}

// Catmull-Rom through the width knots, so the thick-and-thin rhythm stays smooth
function widthAt(knots, u) {
  const n = knots.length;
  if (u <= knots[0][0]) return knots[0][1];
  if (u >= knots[n - 1][0]) return knots[n - 1][1];
  let j = 0;
  while (j < n - 2 && knots[j + 1][0] < u) j += 1;
  const t = (u - knots[j][0]) / (knots[j + 1][0] - knots[j][0]);
  const p0 = knots[Math.max(0, j - 1)][1];
  const p1 = knots[j][1];
  const p2 = knots[j + 1][1];
  const p3 = knots[Math.min(n - 1, j + 2)][1];
  const t2 = t * t;
  const t3 = t2 * t;
  const w = 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  return Math.max(0.8, w);
}

// dense samples of the cubic chain, resampled arc-even so the ribbon grows at even speed
function sampleSpine(segments) {
  const raw = [];
  segments.forEach(([p0, c1, c2, p1], si) => {
    for (let j = si === 0 ? 0 : 1; j <= CUBIC_STEPS; j += 1) {
      const t = j / CUBIC_STEPS;
      const mt = 1 - t;
      const a = mt * mt * mt;
      const b = 3 * mt * mt * t;
      const c = 3 * mt * t * t;
      const d = t * t * t;
      raw.push([
        a * p0[0] + b * c1[0] + c * c2[0] + d * p1[0],
        a * p0[1] + b * c1[1] + c * c2[1] + d * p1[1],
      ]);
    }
  });
  const cum = [0];
  for (let i = 1; i < raw.length; i += 1) {
    cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  }
  const total = cum[cum.length - 1];
  const pts = [];
  let k = 0;
  for (let s = 0; s < SAMPLES; s += 1) {
    const target = (s / (SAMPLES - 1)) * total;
    while (k < cum.length - 2 && cum[k + 1] < target) k += 1;
    const span = cum[k + 1] - cum[k] || 1e-6;
    const f = (target - cum[k]) / span;
    pts.push([
      raw[k][0] + (raw[k + 1][0] - raw[k][0]) * f,
      raw[k][1] + (raw[k + 1][1] - raw[k][1]) * f,
    ]);
  }
  return pts;
}

// the ribbon: its spine plus both edges offset perpendicular by half the local nib width
function makeRibbon(segments, profile) {
  const spine = sampleSpine(segments);
  const m = spine.length;
  const left = [];
  const right = [];
  for (let i = 0; i < m; i += 1) {
    const p0 = spine[Math.max(0, i - 1)];
    const p2 = spine[Math.min(m - 1, i + 1)];
    let dx = p2[0] - p0[0];
    let dy = p2[1] - p0[1];
    const len = Math.hypot(dx, dy) || 1e-6;
    dx /= len;
    dy /= len;
    const w = widthAt(profile, i / (m - 1)) / 2;
    left.push([spine[i][0] - dy * w, spine[i][1] + dx * w]);
    right.push([spine[i][0] + dy * w, spine[i][1] - dx * w]);
  }
  return { spine, left, right };
}

// the grown part of the ribbon as a closed filled outline: up one edge, across the flat
// nib tip, back down the other edge
function outlinePath(ribbon, k) {
  const last = SAMPLES - 1;
  const mf = Math.min(1, Math.max(0.001, k)) * last;
  const i = Math.min(last - 1, Math.floor(mf));
  const t = mf - i;
  const num = (v) => v.toFixed(1);
  let d = `M${num(ribbon.left[0][0])} ${num(ribbon.left[0][1])}`;
  for (let s = 1; s <= i; s += 1) d += `L${num(ribbon.left[s][0])} ${num(ribbon.left[s][1])}`;
  const tipL = [
    ribbon.left[i][0] + (ribbon.left[i + 1][0] - ribbon.left[i][0]) * t,
    ribbon.left[i][1] + (ribbon.left[i + 1][1] - ribbon.left[i][1]) * t,
  ];
  const tipR = [
    ribbon.right[i][0] + (ribbon.right[i + 1][0] - ribbon.right[i][0]) * t,
    ribbon.right[i][1] + (ribbon.right[i + 1][1] - ribbon.right[i][1]) * t,
  ];
  d += `L${num(tipL[0])} ${num(tipL[1])}L${num(tipR[0])} ${num(tipR[1])}`;
  for (let s = i; s >= 0; s -= 1) d += `L${num(ribbon.right[s][0])} ${num(ribbon.right[s][1])}`;
  return `${d}Z`;
}

function build() {
  word.textContent = WORD;
  word.setAttribute('font-size', String(FONT_SIZE));
  word.setAttribute('y', String(BASELINE));
  const box = word.getBBox();
  const B = BASELINE;
  const n = word.getNumberOfChars();
  const ext = [];
  for (let i = 0; i < n; i++) ext.push(word.getExtentOfChar(i));

  // specimen furniture: cap line and baseline, labelled at the left
  const x1 = Math.max(10, box.x - 28);
  const x2 = box.x + box.width + 28;
  setLine(capLine, x1, box.y, x2, box.y);
  setLine(baseLine, x1, B, x2, B);
  place(capLabel, x1, box.y - 12);
  place(baseLabel, x1, B - 12);

  // per-letter ink boxes: canvas measureText gives the tight glyph bounds (SVG getBBox
  // only gives the font's em box, and boxes of freshly inserted elements measure empty)
  const measurer = document.createElement('canvas').getContext('2d');
  const cs = getComputedStyle(word);
  measurer.font = `${cs.fontWeight} ${FONT_SIZE}px ${cs.fontFamily}`;
  const ink = ext.map((e, i) => {
    const m = measurer.measureText(WORD[i]);
    const tight = Number.isFinite(m.actualBoundingBoxLeft) && Number.isFinite(m.actualBoundingBoxRight);
    const x0 = tight ? e.x - m.actualBoundingBoxLeft : e.x + e.width * 0.08;
    const x1 = tight ? e.x + m.actualBoundingBoxRight : e.x + e.width * 0.92;
    return { x0, x1 };
  });
  const F = ink[0];
  const L = ink[1];
  const O = ink[2];
  const R = ink[3];
  const A = ink[4];

  // where each tail leaves its letter: centred in the terminal's own serif, so the ribbon
  // starts inside the letter's ink at the stem's full width and reads as part of the glyph
  const sF = F.x0 + FONT_SIZE * 0.075;
  const sR = R.x1 - FONT_SIZE * 0.075;
  const sA = A.x1 - FONT_SIZE * 0.07;
  const Lc = (L.x0 + L.x1) / 2;
  const Oc = (O.x0 + O.x1) / 2;
  const Ac = (A.x0 + A.x1) / 2;
  const ae = Math.min(1186, A.x1 + 122);

  // the two junctions that tie the flourishes into one continuous underline: T1 is where
  // the R tail hands its hairline tip to the tie, M0 is where the F tail dives into the
  // tie's body beneath the O
  const T1 = [A.x1 - 50, B + 42];
  const M0 = [Oc + 4, B + 99.5];

  const spines = [
    // 1 · out of the F's foot: dives from under the serif, sags under L, then sweeps down
    // into the tie's body beneath the O, joining the underline
    [
      [[sF + 4, B - 12], [sF + 10, B + 10], [sF + 34, B + 30], [sF + 70, B + 44]],
      [[sF + 70, B + 44], [Lc - 60, B + 50], [Lc - 25, B + 56], [Lc, B + 52]],
      [[Lc, B + 52], [Lc + 60, B + 46], [Oc - 60, B + 64], M0],
    ],
    // 2 · out of the R's leg: keeps the leg's angle through its foot serif, sweeps under
    // the A and hands its hairline tip to the tie
    [
      [[sR - 6, B - 6], [sR + 7, B + 4], [sR + 16, B + 14], [sR + 32, B + 20]],
      [[sR + 32, B + 20], [sR + 70, B + 40], [Ac - 45, B + 54], [Ac - 15, B + 56]],
      [[Ac - 15, B + 56], [Ac + 15, B + 56], [A.x1 - 84, B + 52], T1],
    ],
    // 3 · out of the A's right foot: runs past the word, then curls up and back, ending
    // in a hairline under the terminal caption
    [
      [[sA - 4, B - 8], [sA + 3, B + 2], [sA + 12, B + 12], [sA + 30, B + 20]],
      [[sA + 30, B + 20], [sA + 62, B + 30], [sA + 76, B + 36], [A.x1 + 70, B + 38]],
      [[A.x1 + 70, B + 38], [ae - 64, B + 40], [ae - 22, B + 38], [ae - 8, B + 24]],
      [[ae - 8, B + 24], [ae + 6, B + 10], [ae + 4, B - 8], [ae - 12, B - 14]],
      [[ae - 12, B - 14], [ae - 22, B - 18], [ae - 30, B - 16], [ae - 34, B - 8]],
    ],
    // 4 · the tie: one continuous flourish under the whole line — takes the R tail's tip,
    // runs back beneath O and L swelling to its belly, and finishes in a hairline curl
    // rising towards the F's foot
    [
      [T1, [A.x1 - 51, B + 68], [760, B + 98], M0],
      [M0, [480, B + 106], [420, B + 104], [Lc - 6, B + 96]],
      [[Lc - 6, B + 96], [300, B + 82], [236, B + 66], [188, B + 46]],
      [[188, B + 46], [174, B + 40], [168, B + 30], [170, B + 20]],
    ],
  ];

  ribbons = spines.map((spine, i) => makeRibbon(spine, PROFILES[i]));

  // captions with short leaders onto the finished strokes
  const tieX = Math.max(24, F.x0 - 78);
  place(notes[0], tieX, B + 96);
  const hook = ribbons[3].spine[Math.round(0.85 * (SAMPLES - 1))];
  leaders[0].setAttribute(
    'd',
    `M ${tieX + 36} ${B + 90} C ${tieX + 62} ${B + 80}, ${tieX + 74} ${B + 68}, ${hook[0].toFixed(1)} ${hook[1].toFixed(1)}`
  );
  const termX = Math.min(1178, ae + 16);
  place(notes[1], termX, B - 12);
  const curl = ribbons[2].spine[Math.round(0.78 * (SAMPLES - 1))];
  leaders[1].setAttribute('d', `M ${termX - 6} ${B - 8} L ${curl[0].toFixed(1)} ${curl[1].toFixed(1)}`);
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!ready) return;
  const t = ((now - t0) / 1000) % LOOP;
  paths.forEach((p, i) => {
    const gs = GROW_AT + STAGGER[i];
    const ge = gs + GROW_S + (i === 3 ? 0.05 : 0);
    const rs = HOLD_UNTIL + (STAGGER[3] - STAGGER[i]);
    let k;
    if (t < gs) k = 0;
    else if (t < ge) k = easeInOut((t - gs) / (ge - gs));
    else if (t < rs) k = 1;
    else if (t < rs + RETRACT_S) k = 1 - easeInOut((t - rs) / RETRACT_S);
    else k = 0;
    if (k !== shown[i]) {
      shown[i] = k;
      p.setAttribute('d', k <= 0 ? '' : outlinePath(ribbons[i], k));
    }
  });
  let noteK = 0;
  if (t >= NOTES_AT && t < NOTES_AT + 0.22) noteK = (t - NOTES_AT) / 0.22;
  else if (t >= NOTES_AT + 0.22 && t < HOLD_UNTIL) noteK = 1;
  else if (t >= HOLD_UNTIL && t < HOLD_UNTIL + 0.22) noteK = 1 - (t - HOLD_UNTIL) / 0.22;
  notes.forEach((el) => {
    el.style.opacity = String(noteK);
  });
  leaders.forEach((el) => {
    el.style.opacity = String(noteK);
  });
}
requestAnimationFrame(frame);

document.fonts.ready.then(() => {
  build();
  t0 = performance.now();
  ready = true;
});
