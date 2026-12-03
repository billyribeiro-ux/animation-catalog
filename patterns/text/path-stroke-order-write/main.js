/**
 * Stroke-order writing. The character 永 (Yŏng — eternity) is a list of SVG brush strokes
 * drawn over a faint rice-paper guide. A master clock drives every frame: each path is
 * revealed with a dash offset in canonical stroke order, an ink tip rides the drawing edge,
 * a vermilion marker pulses where the next stroke lands, and a red seal stamps upon finish.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STROKES = [
  { name: 'side dot (cè)', d: 'M186 58 C199 72 210 88 214 106', w: 22, dur: 0.26 },
  { name: 'bridle bar (lè)', d: 'M132 138 C162 130 188 125 212 124', w: 20, dur: 0.28 },
  { name: 'vertical spine & hook (nŭ)', d: 'M208 124 C208 198 206 276 202 332 C200 348 188 352 158 326', w: 22, dur: 0.44 },
  { name: 'left bar (héng)', d: 'M84 200 C116 194 146 188 168 186', w: 19, dur: 0.28 },
  { name: 'sweeping throw (piě)', d: 'M166 188 C154 234 126 284 74 326', w: 21, dur: 0.38 },
  { name: 'short peck (zhuó)', d: 'M304 150 C278 176 250 196 222 212', w: 19, dur: 0.3 },
  { name: 'pressing sweep (zhé)', d: 'M216 206 C248 256 290 302 344 334', w: 23, dur: 0.42 },
];
const READY = 0.12; // seconds the vermilion start marker pulses before each stroke
const INTRO = 0.08; // brief beat before the first stroke begins
const WARMUP = 0.42; // seconds already elapsed on load so ink is already moving on frame 0
const HOLD = 1.4; // seconds the finished glyph holds with the seal showing
const FADE = 0.65; // seconds the ink fades back before the loop restarts
// ---------------------------------------------------------------------------------------------

const guidesG = document.querySelector('[data-guides]');
const strokesG = document.querySelector('[data-strokes]');
const tip = document.querySelector('[data-tip]');
const marker = document.querySelector('[data-marker]');
const seal = document.querySelector('[data-seal]');
const countEl = document.querySelector('[data-count]');
const nameEl = document.querySelector('[data-name]');
const ticks = [...document.querySelectorAll('[data-ticks] span')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const NS = 'http://www.w3.org/2000/svg';
const paths = STROKES.map((stroke) => {
  const guide = document.createElementNS(NS, 'path');
  guide.setAttribute('d', stroke.d);
  guide.setAttribute('stroke-width', String(stroke.w));
  guide.setAttribute('fill', 'none');
  guide.setAttribute('stroke', '#241b10');
  guide.setAttribute('stroke-linecap', 'round');
  guide.setAttribute('stroke-linejoin', 'round');
  guidesG.appendChild(guide);

  const el = document.createElementNS(NS, 'path');
  el.setAttribute('d', stroke.d);
  el.setAttribute('stroke-width', String(stroke.w));
  el.setAttribute('fill', 'none');
  el.setAttribute('stroke', '#1f170d');
  el.setAttribute('stroke-linecap', 'round');
  el.setAttribute('stroke-linejoin', 'round');
  strokesG.appendChild(el);
  return { el, len: el.getTotalLength() };
});

// One schedule entry per stroke: when the marker pulses, when the ink runs, when it ends.
let cursor = INTRO;
const schedule = STROKES.map((stroke) => {
  const entry = { readyAt: cursor, from: cursor + READY, to: cursor + READY + stroke.dur };
  cursor = entry.to;
  return entry;
});
const DRAWN = cursor; // moment the last stroke finishes
const LOOP = DRAWN + HOLD + FADE;

paths.forEach((p) => {
  p.el.style.strokeDasharray = `${p.len}`;
  p.el.style.strokeDashoffset = `${p.len}`;
});

const smooth = (x) => x * x * (3 - 2 * x);

function render(now) {
  const t = reduced ? DRAWN : (now + WARMUP) % LOOP;
  const fading = t > DRAWN + HOLD;
  const g = fading ? 1 - 0.88 * Math.min(1, (t - DRAWN - HOLD) / FADE) : 1;
  let active = -1;
  for (let i = 0; i < STROKES.length; i++) {
    const s = schedule[i];
    const raw = t <= s.from ? 0 : Math.min(1, (t - s.from) / STROKES[i].dur);
    paths[i].el.style.strokeDashoffset = `${paths[i].len * (1 - smooth(raw))}`;
    paths[i].el.style.opacity = String(g);
    if (t >= s.readyAt && t < s.to) active = i;
  }
  const done = STROKES.filter((_, i) => t >= schedule[i].to).length;
  ticks.forEach((tick, i) => tick.classList.toggle('done', !fading && i < done));

  tip.setAttribute('opacity', '0');
  marker.setAttribute('opacity', '0');
  if (active >= 0) {
    const s = schedule[active];
    seal.setAttribute('opacity', '0');
    if (t < s.from) {
      const pt = paths[active].el.getPointAtLength(0);
      marker.setAttribute('cx', String(pt.x));
      marker.setAttribute('cy', String(pt.y));
      marker.setAttribute('opacity', String(0.55 + 0.45 * Math.sin(now * 10)));
      countEl.textContent = `stroke ${active + 1} / ${STROKES.length}`;
      nameEl.textContent = `prepare — ${STROKES[active].name}`;
    } else {
      const p = smooth(Math.min(1, (t - s.from) / STROKES[active].dur));
      const pt = paths[active].el.getPointAtLength(paths[active].len * p);
      tip.setAttribute('cx', String(pt.x));
      tip.setAttribute('cy', String(pt.y));
      tip.setAttribute('opacity', String(g));
      countEl.textContent = `stroke ${active + 1} / ${STROKES.length}`;
      nameEl.textContent = STROKES[active].name;
    }
  } else if (t >= DRAWN) {
    countEl.textContent = fading ? 'clearing' : 'complete';
    nameEl.textContent = fading ? '—' : 'yŏng · seven strokes';
    seal.setAttribute('opacity', String(Math.min(1, (t - DRAWN) / 0.3) * g));
  } else {
    seal.setAttribute('opacity', '0');
  }
}

if (reduced) {
  render(0);
} else {
  render(0);
  const frame = (ms) => {
    render(ms / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
