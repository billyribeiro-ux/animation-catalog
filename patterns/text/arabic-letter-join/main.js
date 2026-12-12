/**
 * Arabic letter join. The four isolated letters of "maktab" hang spaced apart along a dotted
 * baseline, then travel together: each glyph morphs from its isolated form into its joined
 * form while the baseline strokes stretch into kashida connectors, until the word settles
 * into one calligraphic ribbon. Every frame is a pure function of the studio clock, so the
 * sequence seeks and loops without state.
 */

// --- Tunables ---
const HOLD_ISO = 1.35; // seconds the isolated letters hold the stage
const LINK = 1.8; // seconds of the slide-and-join pass
const HOLD_FLOW = 2.6; // seconds the joined ribbon flows before the fade
const FADE = 0.8; // seconds of the crossfade back to the isolated spread
const LOOP = HOLD_ISO + LINK + HOLD_FLOW + FADE;
const STROKE_W = 10; // design-unit width of the calligraphic belly
const DOT_R = 4.2; // design-unit radius of the letter dots
const ISOLATED_SPAN = 0.84; // viewport share the isolated spread may use
const JOINED_SPAN = 0.7; // viewport share the joined ribbon uses
// ---------------------------------------------------------------------------------------------

// Letterforms are hand-set strokes in design units; the baseline is y = 0 and x grows to the
// right. `ring` builds the closed head of the meem.
const ring = (cx, cy, rx, ry) => {
  const pts = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return { p: pts, loop: true };
};
const st = (...pts) => ({ p: pts });

const LETTERS = [
  { // meem, initial form
    iso: [ring(54, -98, 17, 14), st([52, -84], [46, -52], [40, -16], [30, 2], [10, 4], [-8, -6])],
    join: [ring(54, -98, 17, 14), st([52, -84], [44, -48], [36, -8], [14, 0], [-24, 2], [-56, -2])],
    dotsIso: [],
    dotsJoin: [],
  },
  { // kaf, medial form
    iso: [
      st([112, -12], [92, -42], [85, -84], [81, -118], [75, -130], [69, -122]),
      st([88, -24], [58, -14], [26, -4], [-2, 2], [-16, -2]),
      st([86, -88], [64, -104]),
    ],
    join: [
      st([124, -4], [98, -16], [85, -44], [80, -82], [76, -116], [70, -128]),
      st([96, -28], [64, -18], [30, 0], [0, 6], [-24, 2], [-44, -2]),
      st([82, -86], [60, -102]),
    ],
    dotsIso: [],
    dotsJoin: [],
  },
  { // te, medial form
    iso: [st([74, -56], [64, -16], [40, 0], [8, 3], [-14, -6])],
    join: [st([120, -2], [78, -14], [44, 2], [6, 8], [-22, 2], [-40, -2])],
    dotsIso: [
      [34, -36],
      [58, -44],
    ],
    dotsJoin: [
      [34, -36],
      [58, -44],
    ],
  },
  { // be, final form
    iso: [st([62, -50], [54, -16], [30, 0], [-2, 3], [-24, -5])],
    join: [st([118, -2], [74, -12], [38, 3], [-4, 9], [-26, -6])],
    dotsIso: [[28, 26]],
    dotsJoin: [[28, 26]],
  },
];
// Anchors position each letter cell; Arabic runs right to left, so index 0 (the meem) sits
// furthest right. The join anchors make every connector meet its neighbour on the baseline.
const ANCHORS_ISO = [0, -230, -430, -640];
const ANCHORS_JOIN = [0, -184, -352, -514];

const INK = '#241d12';
const N = 22; // points every stroke is resampled to, so iso and join can morph point by point

function resample(stroke) {
  const pts = stroke.p;
  const L = [0];
  for (let i = 1; i < pts.length; i++) {
    L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const total = L[L.length - 1] || 1;
  const out = [];
  for (let k = 0; k < N; k++) {
    const target = (k / (N - 1)) * total;
    let i = 1;
    while (i < pts.length - 1 && L[i] < target) i++;
    const span = L[i] - L[i - 1] || 1;
    const f = (target - L[i - 1]) / span;
    out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]);
  }
  return out;
}

const PREP = LETTERS.map((l) => {
  const strokes = l.iso.map((s, i) => ({ iso: resample(s), join: resample(l.join[i]), loop: !!s.loop }));
  const extent = (which) => {
    let min = 1e9;
    let max = -1e9;
    strokes.forEach((s) => s[which].forEach((pt) => {
      if (pt[0] < min) min = pt[0];
      if (pt[0] > max) max = pt[0];
    }));
    return { min, max };
  };
  return {
    strokes,
    isoMin: extent('iso').min,
    isoMax: extent('iso').max,
    joinMin: extent('join').min,
    joinMax: extent('join').max,
  };
});
const spanOf = (anchors, minKey, maxKey) =>
  Math.max(...PREP.map((p, i) => anchors[i] + p[maxKey])) - Math.min(...PREP.map((p, i) => anchors[i] + p[minKey]));
const ISO_MIN = Math.min(...PREP.map((p, i) => ANCHORS_ISO[i] + p.isoMin));
const ISO_MAX = Math.max(...PREP.map((p, i) => ANCHORS_ISO[i] + p.isoMax));
const JOIN_MIN = Math.min(...PREP.map((p, i) => ANCHORS_JOIN[i] + p.joinMin));
const JOIN_MAX = Math.max(...PREP.map((p, i) => ANCHORS_JOIN[i] + p.joinMax));
const SPAN_ISO = ISO_MAX - ISO_MIN;
const SPAN_JOIN = JOIN_MAX - JOIN_MIN;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-chip]');

let W = 1;
let H = 1;
let S = 1;
let Y0 = 0;
let OFF_ISO = 0;
let OFF_JOIN = 0;
let lastChip = '';

const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  S = Math.min((W * ISOLATED_SPAN) / SPAN_ISO, (W * JOINED_SPAN) / SPAN_JOIN);
  Y0 = H * 0.46;
  OFF_ISO = W / 2 - ((ISO_MIN + ISO_MAX) / 2) * S;
  OFF_JOIN = W / 2 - ((JOIN_MIN + JOIN_MAX) / 2) * S;
}

function drawStroke(pts, loop) {
  const segs = pts.length - 1;
  for (let j = 0; j < segs; j++) {
    const u = j / (segs - 1 || 1);
    const w = loop ? 6.4 * S : STROKE_W * S * (0.3 + 0.7 * Math.sin(Math.PI * u));
    ctx.lineWidth = Math.max(1.1, w);
    ctx.beginPath();
    ctx.moveTo(pts[j][0], pts[j][1]);
    ctx.lineTo(pts[j + 1][0], pts[j + 1][1]);
    ctx.stroke();
  }
}

function render(tms) {
  const t = (((tms / 1000) % LOOP) + LOOP) % LOOP;
  let p = 0;
  let label = '01 · isolated';
  let globalA = 1;
  if (t < HOLD_ISO) {
    p = 0;
  } else if (t < HOLD_ISO + LINK) {
    p = ease((t - HOLD_ISO) / LINK);
    label = '02 · linking';
  } else {
    p = 1;
    label = '03 · flowing';
    globalA = 1 - smooth(HOLD_ISO + LINK + HOLD_FLOW, LOOP, t);
  }
  ctx.fillStyle = '#f3eddf';
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = globalA;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const offset = OFF_ISO + (OFF_JOIN - OFF_ISO) * p;
  const anchorAt = (i) => ANCHORS_ISO[i] + (ANCHORS_JOIN[i] - ANCHORS_ISO[i]) * p;
  const waveK = p >= 0.999 ? smooth(HOLD_ISO + LINK, HOLD_ISO + LINK + 0.35, t) : 0;
  const floatAmp = 4 * (1 - Math.sin(Math.PI * p) * 0.92);

  // baseline hairline, stage band only
  ctx.strokeStyle = 'rgba(36, 29, 18, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W * 0.09, Y0);
  ctx.lineTo(W * 0.91, Y0);
  ctx.stroke();

  // dotted guides across the gaps, fading as the letters close them
  const ga = (1 - p) * 0.34;
  if (ga > 0.02) {
    ctx.strokeStyle = INK;
    ctx.globalAlpha = globalA * ga;
    ctx.setLineDash([2, 9]);
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const x1 = offset + (anchorAt(k) + PREP[k].isoMin) * S;
      const x2 = offset + (anchorAt(k + 1) + PREP[k + 1].isoMax) * S;
      ctx.beginPath();
      ctx.moveTo(x1, Y0);
      ctx.lineTo(x2, Y0);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = globalA;
  }

  // the four glyphs, morphing and travelling
  PREP.forEach((L, i) => {
    const anchor = anchorAt(i);
    const fl = Math.sin(tms * 0.00125 + i * 1.9) * floatAmp;
    ctx.strokeStyle = INK;
    L.strokes.forEach((s) => {
      const pts = [];
      for (let k = 0; k < N; k++) {
        const x = offset + (anchor + s.iso[k][0] + (s.join[k][0] - s.iso[k][0]) * p) * S;
        let y = Y0 + (s.iso[k][1] + (s.join[k][1] - s.iso[k][1]) * p + fl) * S;
        if (waveK > 0) y += Math.sin(x * 0.011 + tms * 0.0022) * 3.6 * waveK;
        pts.push([x, y]);
      }
      drawStroke(pts, s.loop);
    });
    ctx.fillStyle = INK;
    for (let d = 0; d < LETTERS[i].dotsIso.length; d++) {
      const dx = LETTERS[i].dotsIso[d][0] + (LETTERS[i].dotsJoin[d][0] - LETTERS[i].dotsIso[d][0]) * p;
      const dy = LETTERS[i].dotsIso[d][1] + (LETTERS[i].dotsJoin[d][1] - LETTERS[i].dotsIso[d][1]) * p;
      ctx.beginPath();
      ctx.arc(offset + (anchor + dx) * S, Y0 + (dy + fl) * S, DOT_R * S, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // the pen nib that walks the baseline while the word joins
  if (p > 0.001 && p < 0.999) {
    const pu = (t - HOLD_ISO) / LINK;
    const k = Math.min(2, Math.floor(pu * 3));
    const f = pu * 3 - k;
    const x1 = offset + (anchorAt(k) + PREP[k].isoMin + (PREP[k].joinMin - PREP[k].isoMin) * p) * S;
    const x2 = offset + (anchorAt(k + 1) + PREP[k + 1].isoMax + (PREP[k + 1].joinMax - PREP[k + 1].isoMax) * p) * S;
    const nx = x1 + (x2 - x1) * f;
    ctx.strokeStyle = 'rgba(184, 69, 26, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(nx - 30, Y0);
    ctx.lineTo(nx, Y0);
    ctx.stroke();
    ctx.fillStyle = '#b8451a';
    ctx.beginPath();
    ctx.arc(nx, Y0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd9b8';
    ctx.beginPath();
    ctx.arc(nx - 1.4, Y0 - 1.4, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  if (label !== lastChip) {
    lastChip = label;
    chip.textContent = label;
  }
}

window.addEventListener('resize', layout);
layout();
render(0);

let t0 = null;
function frame(now) {
  if (t0 === null) t0 = now;
  render(now - t0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
