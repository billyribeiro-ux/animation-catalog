/**
 * Spelled as spoken — a headline of Roman letters morphs in place, letter by letter, into
 * single-stroke phonetic glyphs in the Shavian manner: tall marks for the breathless
 * consonants, deep marks for the voiced, short marks for the rest. The Roman line is set in
 * the page's own serif with canvas fillText, so it reads as true type; each letter then hands
 * over to its stroke glyph on the same baseline. A letter caught mid-morph swells to about
 * one and a half times its size, flushes rust with a soft glow and drags a short trail, and
 * as it settles it draws one lobe of a waveform ribbon along the band's lower edge — a tall
 * lobe for the breathless consonants, a deep lobe for the voiced, a short lobe for the rest —
 * until the finished line carries the sound the kicker promises. Every frame is a pure
 * function of the loop clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SENTENCE = 'Say it, spell it';
const HOLD_ROMAN = 1.3; // seconds the Roman line holds before the sweep begins
const SWEEP = 2.2; // seconds from the first letter leaving to the last letter settling
const MORPH = 0.55; // seconds one letter spends mid-morph
const HOLD_GLYPH = 3.8; // seconds the pure-glyph line holds before the return sweep
const HOLD_BACK = 2.0; // seconds the returned Roman line holds before the loop repeats
const STROKE = 15; // stroke weight of the drawn letters, in glyph units
const TRACK = -8; // tracking between letters, in glyph units (tight, so the letters own the band)
const CELLW = 92; // advance of a letter cell, in glyph units
const SPACEW = 52; // advance of a space, in glyph units
const COMMW = 42; // advance of the comma, in glyph units
const INK = '#f4efe3'; // the drawn letters: cream strokes on the ink band
const MOVING = '#e2603a'; // tint of a letter while it is mid-morph
const SWELL = 0.5; // how far a letter in flight swells: up to 1 + SWELL times its size
const LOOP = HOLD_ROMAN + SWEEP + HOLD_GLYPH + SWEEP + HOLD_BACK;
// ---------------------------------------------------------------------------------------------

// Shavian classes: tall for the breathless consonants, deep for the voiced, short for the
// rest. Each settled letter draws one lobe of the waveform ribbon, sized by its class.
const CLASS_OF = { s: 'tall', t: 'tall', p: 'tall', l: 'deep', a: 'short', y: 'short', i: 'short', e: 'short' };
const LOBE = { tall: 32, deep: -32, short: 13 }; // lobe height in px at unit scale: tall up, deep down

// Skeleton strokes in a 100 x 160 cell: baseline y = 104, x-height 58, ascender 8, descender 150.
const LATIN = {
  s: [[[76, 60], [58, 62], [52, 74], [66, 80], [80, 86], [74, 98], [52, 96]]],
  a: [[[84, 62], [60, 58], [56, 78], [82, 94]], [[84, 58], [84, 104]]],
  y: [[[60, 58], [60, 84], [74, 100]], [[88, 58], [64, 148]]],
  i: [[[62, 58], [62, 104]], [[61, 34], [64, 36]]],
  t: [[[64, 12], [64, 92], [70, 102]], [[48, 48], [80, 48]]],
  p: [[[62, 58], [62, 150]], [[62, 58], [86, 62], [88, 80], [62, 98]]],
  e: [[[84, 72], [60, 72], [56, 82], [74, 90], [80, 95], [60, 98]]],
  l: [[[62, 8], [62, 104]]],
};
// Each glyph keeps the stroke count of its Roman twin, so the morph can pair the strokes
// point for point: a tall spiral for s, a crowned stem for p, a looped stem for l, a deep
// double curl for y, a schwa circle for a, and so on.
const GLYPH = {
  s: [[[66, 8], [66, 60], [66, 72], [84, 86], [66, 100], [50, 88], [66, 76]]],
  a: [[[84, 60], [64, 56], [56, 72], [64, 88], [84, 92]], [[58, 74], [84, 74]]],
  y: [[[84, 58], [66, 64], [60, 82], [72, 96]], [[72, 96], [64, 118], [54, 140]]],
  i: [[[58, 64], [76, 60], [80, 78], [62, 84]], [[64, 90], [68, 94]]],
  t: [[[64, 8], [64, 94], [74, 102]], [[50, 44], [80, 44]]],
  p: [[[62, 104], [62, 10]], [[62, 10], [80, 14], [84, 30], [66, 34]]],
  e: [[[82, 64], [58, 64], [72, 79], [56, 94], [82, 94]]],
  l: [[[64, 104], [64, 26], [78, 12], [84, 26], [70, 38], [64, 52], [64, 104]]],
};
const COMMA = [[[64, 106], [58, 120]]];

// The Roman state is real type: the page's own serif, sized so its x-height meets the
// strokes' 58-unit x-height, sitting on the same baseline as the glyphs.
const ROMAN_FAMILY =
  getComputedStyle(document.documentElement).getPropertyValue('--serif').trim() ||
  'Georgia, serif';
const ROMAN_SIZE = 112; // font size of the Roman line, in glyph units

// --- Skeleton sampling ------------------------------------------------------------------------
function catmull(pts, seg = 24) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < seg; j++) {
      const u = j / seg;
      const u2 = u * u;
      const u3 = u2 * u;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * u + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3),
      ]);
    }
  }
  out.push([pts[pts.length - 1][0], pts[pts.length - 1][1]]);
  return out;
}

function resample(pts, n) {
  const d = [0];
  for (let i = 1; i < pts.length; i++) {
    d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const total = d[d.length - 1] || 1;
  const out = [];
  let k = 0;
  for (let i = 0; i < n; i++) {
    const target = (i / (n - 1)) * total;
    while (k < d.length - 2 && d[k + 1] < target) k++;
    const span = d[k + 1] - d[k] || 1;
    const f = (target - d[k]) / span;
    out.push([pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f]);
  }
  return out;
}

const SAMPLES = 48;
const prepare = (strokes) => strokes.map((pts) => resample(catmull(pts), SAMPLES));

// --- Build the line ---------------------------------------------------------------------------
const cells = [];
let letterCount = 0;
let spaceCount = 0;
for (const raw of SENTENCE) {
  const ch = raw.toLowerCase();
  if (ch === ' ') {
    cells.push({ space: true });
    spaceCount++;
  } else if (ch === ',') {
    cells.push({ comma: true, strokes: prepare(COMMA) });
  } else {
    const lat = prepare(LATIN[ch]);
    let minX = Infinity;
    let maxX = -Infinity;
    for (const stroke of lat) {
      for (const pt of stroke) {
        if (pt[0] < minX) minX = pt[0];
        if (pt[0] > maxX) maxX = pt[0];
      }
    }
    // Optical centre of the letter's own ink, so the serif letter sits exactly where its
    // stroke glyph will settle and the cross-fade hands over in place.
    cells.push({ ch, lat, gly: prepare(GLYPH[ch]), cx: (minX + maxX) / 2, idx: letterCount, cls: CLASS_OF[ch] || 'short' });
    letterCount++;
  }
}
const N = letterCount;
const CLASS_TOTALS = { tall: 0, deep: 0, short: 0 };
for (const cell of cells) if (cell.cls) CLASS_TOTALS[cell.cls]++;
const STAG = (SWEEP - MORPH) / Math.max(1, N - 1);
const UNITS = N * (CELLW + TRACK) + spaceCount * (SPACEW + TRACK) + (COMMW + TRACK);

const ease = (u) => u * u * (3 - 2 * u);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function letterProgress(t, idx) {
  const s1 = HOLD_ROMAN + idx * STAG;
  const s2 = HOLD_ROMAN + SWEEP + HOLD_GLYPH + (N - 1 - idx) * STAG;
  if (t < s1) return 0;
  if (t < s1 + MORPH) return ease((t - s1) / MORPH);
  if (t < s2) return 1;
  if (t < s2 + MORPH) return 1 - ease((t - s2) / MORPH);
  return 0;
}

function mixHex(a, b, u) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift) => {
    const va = (pa >> shift) & 255;
    const vb = (pb >> shift) & 255;
    return Math.round(va + (vb - va) * u);
  };
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

// --- Page -------------------------------------------------------------------------------------
const band = document.querySelector('.band');
const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-count]');
const legendEls = {};
for (const el of document.querySelectorAll('[data-tone]')) legendEls[el.dataset.tone] = el;
const legendState = { tall: -1, deep: -1, short: -1 };
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let BW = 320;
let BH = 200;
let chipText = '';

function layout() {
  BW = Math.max(320, band.clientWidth);
  BH = Math.max(160, band.clientHeight);
  canvas.width = Math.round(BW * DPR);
  canvas.height = Math.round(BH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(layout).observe(band);
layout();

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  ctx.clearRect(0, 0, BW, BH);
  // the line keeps the page side margins, clear of the frame edge
  const margin = Math.min(76, BW * 0.06);
  const s = Math.max(0.2, Math.min((BW - margin * 2) / UNITS, (BH * 0.94) / 160));
  const x0 = Math.max(margin, (BW - UNITS * s) / 2);
  const baseY = BH * 0.58;
  const ribbonY = BH - 40; // the waveform ribbon rides the band's lower edge
  let x = x0;
  let done = 0;
  const settled = { tall: 0, deep: 0, short: 0 };

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const cell of cells) {
    if (cell.space) {
      x += (SPACEW + TRACK) * s;
      continue;
    }
    if (cell.comma) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = STROKE * 0.8 * s;
      ctx.beginPath();
      const pts = cell.strokes[0];
      ctx.moveTo(x + pts[0][0] * s, baseY + (pts[0][1] - 104) * s);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(x + pts[i][0] * s, baseY + (pts[i][1] - 104) * s);
      ctx.stroke();
      x += (COMMW + TRACK) * s;
      continue;
    }
    const p = letterProgress(t, cell.idx);
    if (p >= 1) {
      done++;
      settled[cell.cls]++;
    }
    cell.px = x + cell.cx * s;
    const w = Math.sin(Math.PI * p); // 0 at rest, 1 at the peak of the flight
    const flying = p > 0.006 && p < 0.994 && w > 0.03;
    const k = 1 + SWELL * w;
    const tone = flying ? mixHex(INK, MOVING, Math.pow(w, 0.55)) : INK;
    // The handover stays solid through the first half of the flight and cross-fades through
    // the second, so a letter in flight never reads as a faint ghost.
    const alphaRoman = p < 0.5 ? 1 : 1 - ease((p - 0.5) / 0.5);
    const alphaGlyph = p < 0.5 ? 0 : ease((p - 0.5) / 0.5);

    const drawBody = (aR, aG, color) => {
      if (aR > 0.01) {
        ctx.globalAlpha = aR;
        ctx.fillStyle = color;
        ctx.font = `400 ${Math.round(ROMAN_SIZE * s)}px ${ROMAN_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(cell.ch, cell.px, baseY);
      }
      if (aG > 0.01) {
        ctx.globalAlpha = aG;
        ctx.strokeStyle = color;
        ctx.lineWidth = STROKE * s;
        for (const b of cell.gly) {
          ctx.beginPath();
          ctx.moveTo(x + b[0][0] * s, baseY + (b[0][1] - 104) * s);
          for (let i = 1; i < b.length; i++) ctx.lineTo(x + b[i][0] * s, baseY + (b[i][1] - 104) * s);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };

    if (flying) {
      const cy = baseY - 30 * s; // optical centre of the letter's ink
      const lift = -12 * s * w;
      ctx.save();
      // short motion trail: two ghosts lagging where the letter rose from
      for (let j = 2; j >= 1; j--) {
        ctx.save();
        ctx.translate(cell.px, cy + lift + 15 * j * s);
        const g = Math.max(0.2, k - 0.17 * j);
        ctx.scale(g, g);
        ctx.translate(-cell.px, -cy);
        drawBody(alphaRoman * (0.26 / j), alphaGlyph * (0.3 / j), MOVING);
        ctx.restore();
      }
      // the letter itself, swelled and glowing rust
      ctx.translate(cell.px, cy + lift);
      ctx.scale(k, k);
      ctx.translate(-cell.px, -cy);
      ctx.shadowColor = 'rgba(226, 96, 58, 0.85)';
      ctx.shadowBlur = Math.min(26, (7 + 19 * w) * k);
      drawBody(alphaRoman, alphaGlyph, tone);
      ctx.restore();
      ctx.shadowBlur = 0;
    } else {
      drawBody(1 - p, p, tone);
    }
    x += (CELLW + TRACK) * s;
  }

  // --- the waveform ribbon: one lobe per settled letter, sized by its class ---
  const lobes = [];
  for (const cell of cells) {
    if (!cell.cls) continue;
    const p = letterProgress(t, cell.idx);
    const lp = ease(clamp01((p - 0.75) / 0.25)); // the lobe draws in as the letter settles
    if (lp > 0.01) lobes.push({ cx: cell.px, amp: LOBE[cell.cls] * s * lp });
  }
  if (lobes.length > 0) {
    let minCx = Infinity;
    let maxCx = -Infinity;
    for (const l of lobes) {
      if (l.cx < minCx) minCx = l.cx;
      if (l.cx > maxCx) maxCx = l.cx;
    }
    const start = Math.max(x0, minCx - 48);
    const end = Math.min(x0 + UNITS * s, maxCx + 48);
    const sig = 24 * s;
    const lobeDy = (px) => {
      let dy = 0;
      for (const l of lobes) dy += l.amp * Math.exp(-0.5 * Math.pow((px - l.cx) / sig, 2));
      return dy;
    };
    ctx.beginPath();
    ctx.moveTo(start, ribbonY - lobeDy(start));
    for (let px = start + 3; px < end; px += 3) ctx.lineTo(px, ribbonY - lobeDy(px));
    ctx.lineTo(end, ribbonY - lobeDy(end));
    const glow = done / N; // the finished ribbon glows softly
    ctx.strokeStyle = INK;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(244, 239, 227, 0.8)';
    ctx.shadowBlur = 2 + 9 * glow;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  // the legend's three words light in step with their letters settling
  for (const c of ['tall', 'deep', 'short']) {
    const frac = CLASS_TOTALS[c] ? settled[c] / CLASS_TOTALS[c] : 0;
    if (frac !== legendState[c]) {
      legendState[c] = frac;
      const el = legendEls[c];
      if (el) {
        el.style.opacity = (0.3 + 0.7 * frac).toFixed(2);
        el.classList.toggle('lit', frac >= 0.999);
      }
    }
  }

  const text = `re-spelled ${String(done).padStart(2, '0')} / ${N}`;
  if (text !== chipText) {
    chipText = text;
    chip.textContent = text;
  }
}

let t0 = null;
function frame(now) {
  if (t0 === null) t0 = now;
  render(now - t0);
  requestAnimationFrame(frame);
}
// Hold the loop clock until the serif is loaded, so the Roman line never paints as a
// fallback face and the loop's stages land where the timing plans them.
document.fonts.ready.then(() => requestAnimationFrame(frame));
