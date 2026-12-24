/**
 * Justification rivers, found and flooded.
 *
 * The paragraph is set ragged in the stylesheet. After the fonts are ready every word is
 * measured, lines are grouped by their top offset, and each word is also given the left edge
 * it would have on a justified line: the line's slack is shared out between its gaps, with a
 * heavy extra share going to the gap nearest each of two channel positions, so two honest
 * rivers run down the measure. The difference between the ragged and the justified left edges
 * is held as a transform, so the block reads justified at rest. The rivers are then found line
 * by line — gaps far wider than the natural word space that keep aligning down consecutive
 * lines — and tinted thin in cobalt, one sliver per line following the channel. With the
 * scroll the slivers flood wide, turning the words they swallow to paper cream; in the last
 * third of the scroll every word slides to its ragged position while the rivers close.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1;            // seconds the plate lags behind the scroll
const TRACK_VH = 520;       // scroll range of the page, in viewport heights
const CHANNEL_AT = [0.3, 0.62]; // share of the measure where the two rivers are hunted
const CHANNEL_DRIFT = 70;   // px neighbouring gaps of one river may stray from a straight line
const GAP_FACTOR = 1.7;     // a river gap is at least this × the natural word space
const BONUS_SHARE = 0.55;   // share of a line's slack given to its channel gaps
const THIN_PAD = 5;         // px added each side of a found gap for the thin tint
const FLOOD_WIDTH = 126;    // px wide a river stands at full tide
const TIDE_PALE = 0.3;      // opacity of the thin tint
const TIDE_FULL = 0.94;     // opacity at full tide
const FLOOD_END = 0.4;      // timeline time the flood is complete
const RESET_START = 0.56;   // timeline time the re-set to ragged begins
const RESET_END = 0.88;     // timeline time the re-set has settled
// -----------------------------------------------------------------------------------------------

const TEXT = `A river is what a justified page hides in plain sight: word spaces fall into step, wide enough and aligned enough to run down the paragraph like a channel of white. Compositors read proofs upside down to catch the water early, respaced a stubborn line by hand, or broke the measure early rather than let a channel reach the foot of the block. Machine justification stretches every space by one rule and sees none of what it makes, so the accident came back. The honest cures are old ones: vary the measure, soften the stretch, or set the passage ragged, where every line ends where it ends.`;
const INK = '#241c0e';
const CREAM = '#f3ecd9';

const para = document.querySelector('[data-para]');
const layer = document.querySelector('[data-rivers]');
const foundOut = document.querySelector('[data-found]');
const tideOut = document.querySelector('[data-tide]');
const stateOut = document.querySelector('[data-state]');

para.innerHTML = TEXT.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' ');
const words = [...para.querySelectorAll('.w')];

let timeline = null;
let rivers = [];

function scan() {
  words.forEach((el) => gsap.set(el, { x: 0 }));
  const rag = words.map((el) => ({ left: el.offsetLeft, top: el.offsetTop, w: el.offsetWidth }));

  // Group words into lines by their top offset.
  const groups = new Map();
  rag.forEach((r, i) => {
    const key = Math.round(r.top / 4);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(i);
  });
  const lines = [...groups.values()].map((idx) => idx.sort((a, b) => rag[a].left - rag[b].left));
  lines.sort((a, b) => rag[a[0]].top - rag[b[0]].top);
  const lineH = lines.length > 1 ? rag[lines[1][0]].top - rag[lines[0][0]].top : 40;

  // Justified left edges: every gap takes a base share of the line's slack, and the gaps
  // nearest the channel positions take a heavy bonus, so real rivers run down the measure.
  const contentW = para.clientWidth;
  const just = rag.slice();
  for (let li = 0; li < lines.length - 1; li++) {
    const idx = lines[li];
    const gaps = idx.length - 1;
    if (gaps < 3) continue;
    const slack = contentW - idx.reduce((a, i) => a + rag[i].w, 0);
    if (slack <= gaps * 2) continue;
    const base = (slack * (1 - BONUS_SHARE)) / gaps;
    const bonus = (slack * BONUS_SHARE) / CHANNEL_AT.length;
    const lay = (extra) => {
      let x = 0;
      const centers = [];
      idx.forEach((i, k) => {
        just[i] = { ...rag[i], left: x };
        if (k < gaps) centers.push(x + rag[i].w + extra[k] / 2);
        x += rag[i].w + extra[k];
      });
      return centers;
    };
    const baseArr = new Array(gaps).fill(base);
    const centers = lay(baseArr);
    const picks = [];
    for (const share of CHANNEL_AT) {
      const target = share * contentW;
      let best = -1;
      for (let k = 0; k < gaps; k++) {
        if (picks.includes(k)) continue;
        if (best < 0 || Math.abs(centers[k] - target) < Math.abs(centers[best] - target)) best = k;
      }
      if (best >= 0) picks.push(best);
    }
    const extra = baseArr.slice();
    picks.forEach((k) => { extra[k] += bonus; });
    lay(extra);
  }
  words.forEach((el, i) => gsap.set(el, { x: just[i].left - rag[i].left }));

  // Natural space width = the median ragged gap. The rivers are the qualifying gaps: on each
  // justified line only the channel gaps are far wider than the natural space.
  const naturals = [];
  lines.forEach((idx) => {
    for (let k = 1; k < idx.length; k++) {
      const w = rag[idx[k]].left - (rag[idx[k - 1]].left + rag[idx[k - 1]].w);
      if (w > 1) naturals.push(w);
    }
  });
  naturals.sort((a, b) => a - b);
  const spaceW = naturals.length ? naturals[Math.floor(naturals.length / 2)] : 6;
  const minGap = Math.max(7, spaceW * GAP_FACTOR);
  const gapSets = lines.map((idx, li) => {
    const out = [];
    for (let k = 1; k < idx.length; k++) {
      const left = just[idx[k - 1]].left + just[idx[k - 1]].w;
      const right = just[idx[k]].left;
      if (right - left >= minGap) out.push({ left, right, li });
    }
    return out;
  });

  // Chain the gaps that keep aligning down consecutive lines; keep the two longest runs.
  const nodes = [];
  gapSets.forEach((set) => set.forEach((g) => nodes.push({ gap: g, prev: null, len: 1 })));
  const aligned = (a, b) =>
    Math.abs((a.left + a.right) / 2 - (b.left + b.right) / 2) <= CHANNEL_DRIFT;
  for (const n of nodes) {
    for (const p of nodes) {
      if (p.gap.li === n.gap.li - 1 && aligned(p.gap, n.gap) && p.len + 1 > n.len) {
        n.len = p.len + 1;
        n.prev = p;
      }
    }
  }
  const chosen = [];
  const used = new Set();
  for (const start of [...nodes].sort((a, b) => b.len - a.len)) {
    if (chosen.length >= CHANNEL_AT.length) break;
    const walk = [];
    for (let n = start; n; n = n.prev) walk.push(n);
    if (walk.length < 2 || walk.some((n) => used.has(n.gap))) continue;
    walk.forEach((n) => used.add(n.gap));
    chosen.push(walk.reverse().map((n) => n.gap));
  }

  // One river group per chain; one sliver per line, following the channel's meander.
  const pox = para.offsetLeft;
  const poy = para.offsetTop;
  layer.replaceChildren();
  rivers = chosen.map((gaps) => {
    const group = document.createElement('div');
    group.className = 'river';
    layer.appendChild(group);
    gsap.set(group, { opacity: TIDE_PALE });
    const rects = gaps.map((g) => {
      const el = document.createElement('i');
      group.appendChild(el);
      const c = (g.left + g.right) / 2;
      gsap.set(el, {
        left: pox + c,
        top: poy + rag[lines[g.li][0]].top - 2,
        height: lineH + 4,
        width: g.right - g.left + THIN_PAD * 2,
        xPercent: -50,
      });
      return { el, c };
    });
    // Words the full tide swallows whole: they flip to paper cream as the water passes them.
    const covered = [];
    gaps.forEach((g) => {
      const c = (g.left + g.right) / 2;
      const gw = g.right - g.left;
      for (const i of lines[g.li]) {
        const l = just[i].left;
        const r = l + just[i].w;
        if (l >= c - FLOOD_WIDTH / 2 - 3 && r <= c + FLOOD_WIDTH / 2 + 3) {
          const far = Math.max(Math.abs(l - c), Math.abs(r - c));
          const at = Math.min(0.97, Math.max(0.03, ((2 * far - gw) / (FLOOD_WIDTH - gw)) * FLOOD_END));
          covered.push({ el: words[i], at });
        }
      }
    });
    return { group, rects, covered };
  });
}

function readout(p) {
  foundOut.textContent = String(rivers.length).padStart(2, '0');
  const first = rivers[0]?.rects[0]?.el;
  let tide = first ? Math.round(first.getBoundingClientRect().width) : 0;
  if (p >= RESET_END - 0.02) tide = 0;
  tideOut.textContent = `${String(tide).padStart(3, '0')} px`;
  stateOut.textContent =
    p < FLOOD_END - 0.03 ? 'justified — rivers tinted'
    : p < RESET_START - 0.03 ? 'justified — flooded'
    : p < RESET_END - 0.03 ? 're-setting ragged'
    : 'ragged — rivers closed';
}

function build() {
  if (timeline) {
    timeline.scrollTrigger?.kill();
    timeline.kill();
    timeline = null;
  }
  scan();
  const groups = rivers.map((r) => r.group);
  const slivers = rivers.flatMap((r) => r.rects.map((rc) => rc.el));
  const covered = rivers.flatMap((r) => r.covered);
  timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
  rivers.forEach((r) => {
    timeline.to(r.group, { opacity: TIDE_FULL, duration: FLOOD_END, ease: 'power1.in' }, 0);
    r.rects.forEach(({ el }) => {
      timeline.to(el, { width: FLOOD_WIDTH, duration: FLOOD_END, ease: 'power1.in' }, 0);
    });
    r.covered.forEach(({ el, at }) => {
      timeline.to(el, { color: CREAM, duration: 0.1 }, Math.max(0.02, at - 0.05));
    });
  });
  timeline.to(words, { x: 0, duration: RESET_END - RESET_START, ease: 'power2.inOut' }, RESET_START);
  timeline.to(groups, { opacity: 0, duration: 0.12, ease: 'power1.in' }, RESET_START + 0.02);
  timeline.to(slivers, { width: 0, duration: 0.18, ease: 'power2.in' }, RESET_START + 0.1);
  timeline.to(covered.map((c) => c.el), { color: INK, duration: 0.12 }, RESET_START + 0.04);
  // The readout belongs on the timeline's own onUpdate: the ScrollTrigger stops firing while
  // the scrub is still settling, and the chip would freeze on a mid-tide number.
  timeline.eventCallback('onUpdate', () => readout(timeline.totalProgress()));
  readout(0);
  ScrollTrigger.refresh();
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 180);
});

document.fonts.ready.then(() => requestAnimationFrame(build));
