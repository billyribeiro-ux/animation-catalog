/**
 * Punctuation clause breath: a dense run-on paragraph gains punctuation one sort at a time.
 * Comma, semicolon, and full stop slugs descend from the top margin rack, open parting gaps at
 * their clause joints, expand the leading from a breathless slab to airy prose, promote sentence
 * initials, and carve proportional pause troughs along the bottom breath waveform.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6;
const SLAB_MEASURE_RATIO = 0.78; // denser narrower slab when breathless
const SLAB_LINE_STEP = 41; // tight leading when run-on
const CALM_LINE_STEP = 60; // open serene leading when punctuated
const BASE_SPACE = 8.2; // word spacing in calm prose
const TIGHT_SPACE = 5.4; // cramped word spacing in run-on slab
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const textBox = document.getElementById('textBox');
const wordsLayer = document.getElementById('wordsLayer');
const trailsSvg = document.getElementById('trailsSvg');
const slugLayer = document.getElementById('slugLayer');
const breathPath = document.getElementById('breathPath');
const breathDots = document.getElementById('breathDots');
const cadenceSummary = document.getElementById('cadenceSummary');
const statusDot = document.getElementById('statusDot');
const statusLabel = document.getElementById('statusLabel');
const progressFill = document.getElementById('progressFill');
const stepEls = [
  document.getElementById('step0'),
  document.getElementById('step1'),
  document.getElementById('step2'),
];
const slotEls = Array.from(document.querySelectorAll('[data-slot]'));

const CLAUSES = [
  { words: ['morning', 'arrives', 'across', 'the', 'wet', 'harbor'], mark: ',', pause: 0.3, depth: 12, gap: 15, capFirst: true },
  { words: ['the', 'ferry', 'answers', 'from', 'the', 'mist'], mark: ';', pause: 0.6, depth: 20, gap: 22, capFirst: false },
  { words: ['no', 'lantern', 'stays', 'lit', 'past', 'seven'], mark: '.', pause: 1.2, depth: 28, gap: 30, capFirst: false },
  { words: ['we', 'fold', 'the', 'salt', 'charts', 'into', 'our', 'coats'], mark: ',', pause: 0.3, depth: 12, gap: 15, capFirst: true },
  { words: ['cold', 'wind', 'crosses', 'the', 'outer', 'quay'], mark: ';', pause: 0.6, depth: 20, gap: 22, capFirst: false },
  { words: ['the', 'brass', 'bell', 'strikes', 'once'], mark: '.', pause: 1.2, depth: 28, gap: 30, capFirst: false },
];

// Each mark descends in a staggered window across scroll t in [0, 1]
// Tuned so at t = 0.50: mark 0 is seated, mark 1 almost seated, mark 2 mid-flight, mark 3 launching!
const WINDOWS = [
  [0.06, 0.30],
  [0.18, 0.44],
  [0.32, 0.60],
  [0.44, 0.72],
  [0.58, 0.84],
  [0.70, 0.94],
];

const SVG_NS = 'http://www.w3.org/2000/svg';

// Build word nodes with reference to which clause joint (if any) immediately follows them
const words = [];
const jointWordIndices = [];

CLAUSES.forEach((clause, cIdx) => {
  clause.words.forEach((raw, wIdx) => {
    const span = document.createElement('span');
    span.className = 'word';
    span.textContent = raw;
    wordsLayer.appendChild(span);

    const lower = raw;
    const capped = raw.charAt(0).toUpperCase() + raw.slice(1);
    const isCapTarget = wIdx === 0 && clause.capFirst;
    const isClauseEnd = wIdx === clause.words.length - 1;

    words.push({
      el: span,
      raw: lower,
      capped,
      isCapTarget,
      isCapShown: false,
      clauseIdx: cIdx,
      isClauseEnd,
      width: 0,
      x: 0,
      y: 0,
    });
    if (isClauseEnd) {
      jointWordIndices.push(words.length - 1);
    }
  });
});

// Build traveling punctuation slugs, target carets, SVG descent trails, and breath waveform dots
const slugNodes = CLAUSES.map((clause, i) => {
  const el = document.createElement('div');
  el.className = 'punct-slug';
  el.textContent = clause.mark;
  slugLayer.appendChild(el);

  const caret = document.createElement('div');
  caret.className = 'caret-mark';
  slugLayer.appendChild(caret);

  const trail = document.createElementNS(SVG_NS, 'path');
  trail.setAttribute('fill', 'none');
  trail.setAttribute('stroke', 'rgba(255, 104, 56, 0.55)');
  trail.setAttribute('stroke-width', '1.25');
  trail.setAttribute('stroke-dasharray', '4 4');
  trail.style.opacity = '0';
  trailsSvg.appendChild(trail);

  const dotGroup = document.createElementNS(SVG_NS, 'g');
  const dot = document.createElementNS(SVG_NS, 'circle');
  dot.setAttribute('r', '4');
  dot.setAttribute('fill', '#ff6838');
  const lbl = document.createElementNS(SVG_NS, 'text');
  lbl.setAttribute('font-family', 'Inter Var, system-ui, sans-serif');
  lbl.setAttribute('font-size', '9');
  lbl.setAttribute('font-weight', '600');
  lbl.setAttribute('fill', '#8b99ab');
  lbl.setAttribute('text-anchor', 'middle');
  lbl.textContent = `${clause.mark} ${clause.pause}s`;
  dotGroup.appendChild(dot);
  dotGroup.appendChild(lbl);
  dotGroup.style.opacity = '0';
  breathDots.appendChild(dotGroup);

  return { el, caret, trail, dotGroup, dot, lbl, mark: clause.mark, slotRect: null, idx: i };
});

let boxRect = { left: 170, top: 230, width: 940, height: 270 };
let spaceScale = 1;
let wordH = 32;

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t) {
  const c1 = 1.35;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function measure() {
  boxRect = textBox.getBoundingClientRect();
  const compact = window.innerWidth <= 900;
  spaceScale = compact ? 0.65 : 1;
  wordH = compact ? 22 : 34;

  // Measure every word at its natural lower width (plus slight headroom if cap target)
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    const prev = w.el.textContent;
    w.el.textContent = w.isCapTarget ? w.capped : w.raw;
    w.capWidth = w.el.getBoundingClientRect().width;
    w.el.textContent = w.raw;
    w.rawWidth = w.el.getBoundingClientRect().width;
    w.el.textContent = prev;
  }

  for (let i = 0; i < slugNodes.length; i += 1) {
    slugNodes[i].slotRect = slotEls[i].getBoundingClientRect();
  }
}

function markProgress(t, idx) {
  const [a, b] = WINDOWS[idx];
  return clamp((t - a) / (b - a), 0, 1);
}

function render(t) {
  const breathEase = easeInOutCubic(clamp(t, 0, 1));
  const markPs = CLAUSES.map((_, i) => markProgress(t, i));

  // Measure narrows when breathless (dense slab) and opens full width when calm
  const compact = window.innerWidth <= 900;
  const slabLineStep = compact ? 26 : SLAB_LINE_STEP;
  const calmLineStep = compact ? 38 : CALM_LINE_STEP;
  const maxMeasure = lerp(boxRect.width * SLAB_MEASURE_RATIO, boxRect.width, breathEase);
  const startXOffset = (boxRect.width - maxMeasure) * 0.5;
  const lineStep = lerp(slabLineStep, calmLineStep, breathEase);
  const baseSpace = lerp(TIGHT_SPACE, BASE_SPACE, breathEase) * spaceScale;

  // Greedy line-break so every word slides fluidly as gaps open after punctuation joints!
  const lines = [];
  let line = [];
  let cursor = 0;

  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    // Cap trigger: morning -> Morning (at t > 0.14), we -> We (after mark 2 period lands!)
    const shouldCap =
      w.isCapTarget && (w.clauseIdx === 0 ? t > 0.1 : markPs[2] > 0.68);
    if (shouldCap !== w.isCapShown) {
      w.isCapShown = shouldCap;
      w.el.textContent = shouldCap ? w.capped : w.raw;
      w.el.classList.toggle('cap-word', shouldCap);
    }
    w.width = shouldCap ? w.capWidth : w.rawWidth;

    const gapExtra =
      w.isClauseEnd ? CLAUSES[w.clauseIdx].gap * spaceScale * easeInOutCubic(clamp(markPs[w.clauseIdx] * 1.15, 0, 1)) : 0;
    const afterSpace = baseSpace + gapExtra;

    const needed = line.length === 0 ? w.width : cursor + w.width;
    if (line.length > 0 && needed > maxMeasure) {
      lines.push({ items: line, totalW: cursor - line[line.length - 1].afterSpace });
      line = [];
      cursor = 0;
    }

    line.push({ word: w, offset: cursor, afterSpace });
    cursor += w.width + afterSpace;
  }
  if (line.length > 0) {
    lines.push({ items: line, totalW: cursor - line[line.length - 1].afterSpace });
  }

  // Center the whole block vertically inside textBox for serene editorial balance
  const totalBlockH = (lines.length - 1) * lineStep + wordH;
  const blockTop = (boxRect.height - totalBlockH) * 0.5;

  // Place every word span
  const targetJoints = [];
  for (let r = 0; r < lines.length; r += 1) {
    const row = lines[r];
    const rowY = blockTop + r * lineStep;
    const rowStartX = startXOffset; // crisp flush-left editorial rag anchored inside animated measure

    for (let k = 0; k < row.items.length; k += 1) {
      const item = row.items[k];
      const wx = rowStartX + item.offset;
      item.word.x = wx;
      item.word.y = rowY;
      item.word.el.style.transform = `translate3d(${wx.toFixed(1)}px, ${rowY.toFixed(1)}px, 0)`;

      if (item.word.isClauseEnd) {
        // Seat punctuation right after the final character of the clause word
        const markW = compact ? 10 : 12;
        targetJoints[item.word.clauseIdx] = {
          vx: boxRect.left + wx + item.word.width + (compact ? 2 : 3),
          vy: boxRect.top + rowY + (compact ? 3 : 6),
          caretX: boxRect.left + wx + item.word.width + markW * 0.15,
          caretY: boxRect.top + rowY - (compact ? 2 : 2),
        };
      }
    }
  }

  // Animate each punctuation sort from its top margin rack well down to its baseline joint
  let seatedCount = 0;
  let flyingCount = 0;
  for (let i = 0; i < slugNodes.length; i += 1) {
    const node = slugNodes[i];
    const p = markPs[i];
    const sr = node.slotRect;
    const tgt = targetJoints[i];
    if (!sr || !tgt) continue;

    if (p >= 0.96) seatedCount += 1;
    else if (p > 0.04) flyingCount += 1;

    const startX = sr.left + sr.width * 0.5;
    const startY = sr.top + sr.height * 0.5;
    const endX = tgt.vx + (compact ? 4 : 6);
    const endY = tgt.vy + (compact ? 6 : 9);

    // Curved descent path with gentle lateral swing and settle bounce
    const arcE = p < 1 ? easeInOutCubic(p) : 1;
    const liftX = Math.sin(p * Math.PI) * (i % 2 === 0 ? -36 : 36);
    const curX = lerp(startX, endX, arcE) + liftX;
    const curY = lerp(startY, endY, p === 0 ? 0 : clamp(easeOutBack(clamp(p, 0, 1)), -0.05, 1.05));

    const rot = Math.sin(p * Math.PI) * (i % 2 === 0 ? -10 : 9);
    const slugW = compact ? 28 : 38;
    const scale = lerp(1.0, compact ? 0.96 : 0.98, arcE);

    // Fade the solid brass slug box cleanly into pure naked typography once seated!
    const boxAlpha = 1 - clamp((p - 0.82) / 0.16, 0, 1);
    node.el.style.transform = `translate3d(${(curX - slugW * 0.5).toFixed(1)}px, ${(curY - slugW * 0.5).toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    node.el.style.background = `rgba(255, 104, 56, ${(0.14 * boxAlpha).toFixed(3)})`;
    node.el.style.borderColor = `rgba(255, 104, 56, ${(0.58 * boxAlpha).toFixed(3)})`;
    node.el.style.boxShadow = `0 12px 26px rgba(0, 0, 0, ${(0.42 * boxAlpha).toFixed(3)})`;

    // Descent guide trail visible while mark is in flight
    const trailVis = Math.sin(p * Math.PI);
    if (trailVis > 0.05) {
      const ctrlX = (startX + endX) * 0.5 + (i % 2 === 0 ? -52 : 52);
      const ctrlY = (startY + endY) * 0.5;
      node.trail.setAttribute(
        'd',
        `M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`
      );
      node.trail.style.opacity = (trailVis * 0.85).toFixed(3);
    } else {
      node.trail.style.opacity = '0';
    }

    // Target insertion caret flashes open inside the gap while mark approaches
    const caretVis = p > 0.05 && p < 0.92 ? Math.sin(clamp((p - 0.05) / 0.87, 0, 1) * Math.PI) : 0;
    node.caret.style.opacity = caretVis.toFixed(3);
    node.caret.style.transform = `translate3d(${tgt.caretX.toFixed(1)}px, ${tgt.caretY.toFixed(1)}px, 0)`;
  }

  // Update bottom SVG breath waveform: flat line when run-on -> proportional rhythmic troughs
  const xs = [135, 300, 470, 650, 815, 955];
  const baseY = 12;
  let d = `M 0 ${baseY}`;
  let prevX = 0;

  for (let i = 0; i < CLAUSES.length; i += 1) {
    const cx = xs[i];
    const halfSpan = 36 + CLAUSES[i].pause * 18;
    const amp = CLAUSES[i].depth * easeOutBack(clamp((markPs[i] - 0.35) / 0.65, 0, 1));
    const safeAmp = Math.max(0, amp);
    const lX = Math.max(prevX + 4, cx - halfSpan);
    const rX = Math.min(1016, cx + halfSpan);

    d += ` L ${lX.toFixed(1)} ${baseY}`;
    d += ` C ${(lX + halfSpan * 0.45).toFixed(1)} ${baseY}, ${(cx - halfSpan * 0.35).toFixed(1)} ${(baseY + safeAmp).toFixed(1)}, ${cx.toFixed(1)} ${(baseY + safeAmp).toFixed(1)}`;
    d += ` C ${(cx + halfSpan * 0.35).toFixed(1)} ${(baseY + safeAmp).toFixed(1)}, ${(rX - halfSpan * 0.45).toFixed(1)} ${baseY}, ${rX.toFixed(1)} ${baseY}`;
    prevX = rX;

    const node = slugNodes[i];
    const dotVis = clamp((markPs[i] - 0.45) / 0.4, 0, 1);
    node.dot.setAttribute('cx', cx.toFixed(1));
    node.dot.setAttribute('cy', (baseY + safeAmp).toFixed(1));
    node.lbl.setAttribute('x', cx.toFixed(1));
    node.lbl.setAttribute('y', (baseY + safeAmp + 16).toFixed(1));
    node.dotGroup.style.opacity = dotVis.toFixed(3);
  }
  d += ` L 1020 ${baseY}`;
  breathPath.setAttribute('d', d);

  // Update header, cadence summary, and footer progress
  progressFill.style.transform = `scaleX(${t.toFixed(4)})`;

  if (seatedCount === 0 && flyingCount === 0) {
    statusLabel.textContent = '0 / 6 Marks · Run-On';
    cadenceSummary.textContent = 'Continuous run-on · No rests';
    statusDot.className = 'status-dot';
    stepEls.forEach((s, idx) => s.classList.toggle('is-on', idx === 0));
  } else if (seatedCount < 6) {
    statusLabel.textContent = `${seatedCount} / 6 Seated · ${flyingCount} In Flight`;
    cadenceSummary.textContent = 'Clause gaps parting · Rhythm emerging';
    statusDot.className = 'status-dot is-warm';
    stepEls.forEach((s, idx) => s.classList.toggle('is-on', idx === 1));
  } else {
    statusLabel.textContent = '6 / 6 Marks · Calm';
    cadenceSummary.textContent = 'Beat 0.3s · Hold 0.6s · Rest 1.2s';
    statusDot.className = 'status-dot is-calm';
    stepEls.forEach((s, idx) => s.classList.toggle('is-on', idx === 2));
  }
}

const proxy = { t: 0 };

document.fonts.ready.then(() => {
  measure();
  render(reduced ? 1 : 0);

  if (reduced) return;

  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.t),
  });

  window.addEventListener('resize', () => {
    measure();
    render(proxy.t);
  });
});
