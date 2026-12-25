import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const TEXT =
  'According to research on how experienced readers recognize printed words, it scarcely matters what order the interior letters sit inside a sentence. Provided the initial and terminal characters remain anchored securely in place, your mind effortlessly reconstructs the meaning without losing a single beat.';

const passageEl = document.getElementById('passage');
const shellEl = document.getElementById('shell');
const arcSvg = document.getElementById('arcSvg');
const statAnchors = document.getElementById('stat-anchors');
const statWords = document.getElementById('stat-words');
const statState = document.getElementById('stat-state');
const statPct = document.getElementById('stat-pct');
const progressFill = document.getElementById('progressFill');

// Deterministic readable permutation of interior indices [1 .. coreLen-2]
function makeReadablePerm(chars) {
  const n = chars.length;
  const order = Array.from({ length: n }, (_, i) => i);
  if (n < 4) return order;

  const inner = order.slice(1, n - 1);
  // Swap non-identical neighbors / inner pairs so the word visibly scrambles yet stays legible
  if (inner.length === 2) {
    if (chars[inner[0]].toLowerCase() !== chars[inner[1]].toLowerCase()) {
      [inner[0], inner[1]] = [inner[1], inner[0]];
    }
  } else {
    // Seeded shuffle favoring readable transpositions across the middle
    let seed = 0;
    for (let i = 0; i < n; i++) seed = (seed * 31 + chars[i].charCodeAt(0)) >>> 0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Perform gentle adjacent & short-range swaps first for real typoglycemic readability
    for (let i = 0; i < inner.length - 1; i += 2) {
      [inner[i], inner[i + 1]] = [inner[i + 1], inner[i]];
    }
    if (inner.length >= 5) {
      const a = 1 + Math.floor(rand() * (inner.length - 3));
      [inner[a], inner[a + 2]] = [inner[a + 2], inner[a]];
    }

    // Guarantee visible change (avoid accidental identical strings)
    const origStr = order.slice(1, n - 1).map((i) => chars[i]).join('');
    const newStr = inner.map((i) => chars[i]).join('');
    if (origStr === newStr) {
      inner.reverse();
    }
  }

  return [0, ...inner, n - 1];
}

// Parse words preserving trailing punctuation attached outside the pinned last letter
const rawTokens = TEXT.split(' ');
const words = [];
let totalAnchors = 0;
let scrambleCount = 0;

rawTokens.forEach((token, wIdx) => {
  const match = token.match(/^([A-Za-z]+)([^A-Za-z]*)$/);
  const core = match ? match[1] : token;
  const trail = match ? match[2] : '';

  const wordEl = document.createElement('span');
  wordEl.className = 'word';

  const coreChars = Array.from(core);
  const canScramble = coreChars.length >= 4 && makeReadablePerm(coreChars).some((v, i) => v !== i);
  const perm = canScramble ? makeReadablePerm(coreChars) : coreChars.map((_, i) => i);

  const charEls = [];
  const anchorDots = [];
  for (let i = 0; i < coreChars.length; i++) {
    const ch = document.createElement('span');
    ch.className = 'char';
    ch.textContent = coreChars[i];
    const isAnchor = canScramble && (i === 0 || i === coreChars.length - 1);
    if (isAnchor) {
      const dot = document.createElement('span');
      dot.className = 'anchor-dot';
      ch.appendChild(dot);
      anchorDots.push(dot);
    }
    wordEl.appendChild(ch);
    charEls.push(ch);
  }

  if (trail) {
    const pEl = document.createElement('span');
    pEl.className = 'char';
    pEl.textContent = trail;
    wordEl.appendChild(pEl);
  }

  passageEl.appendChild(wordEl);

  if (canScramble) {
    totalAnchors += 2;
    scrambleCount += 1;
  }

  // Diagonal wave sweep across the paragraph so mid-scroll displays settled, arcing, and clean words together
  const waveDelay = canScramble ? (wIdx / rawTokens.length) * 0.64 : 0;

  words.push({
    wordEl,
    charEls,
    anchorDots,
    coreChars,
    perm,
    canScramble,
    waveDelay,
    deltas: coreChars.map(() => 0),
    origCenters: coreChars.map(() => ({ x: 0, y: 0 })),
    arcPaths: [],
  });
});

let arcGroup = null;

function measure() {
  const shellRect = shellEl.getBoundingClientRect();
  arcSvg.setAttribute('viewBox', `0 0 ${Math.round(shellRect.width)} ${Math.round(shellRect.height)}`);
  arcSvg.innerHTML = '';

  const NS = 'http://www.w3.org/2000/svg';
  arcGroup = document.createElementNS(NS, 'g');
  arcSvg.appendChild(arcGroup);

  for (const w of words) {
    if (!w.canScramble) continue;
    const n = w.coreChars.length;
    const rects = w.charEls.map((el) => el.getBoundingClientRect());
    const widths = rects.map((r) => r.width);

    // Exact proportional layout offsets so permuted interior fits with zero collisions
    const origX = [];
    let cursor = 0;
    for (let i = 0; i < n; i++) {
      origX.push(cursor);
      cursor += widths[i];
    }

    // Build target X for every original character index using permuted sequence widths
    const targetX = new Array(n).fill(0);
    let permCursor = 0;
    for (let slot = 0; slot < n; slot++) {
      const origIdx = w.perm[slot];
      targetX[origIdx] = permCursor;
      permCursor += widths[origIdx];
    }

    w.deltas = origX.map((ox, i) => targetX[i] - ox);
    w.origCenters = rects.map((r) => ({
      x: r.left - shellRect.left + r.width / 2,
      y: r.top - shellRect.top + r.height * 0.52,
    }));

    // Build delicate SVG trajectory arcs for each moving character
    w.arcPaths = [];
    for (let i = 1; i < n - 1; i++) {
      const dx = w.deltas[i];
      if (Math.abs(dx) < 1) continue;
      const sx = w.origCenters[i].x;
      const sy = w.origCenters[i].y;
      const ex = sx + dx;
      const ey = sy;
      const dir = i % 2 === 1 ? -1 : 1;
      const lift = Math.min(18, 7 + Math.abs(dx) * 0.19) * dir;
      const mx = (sx + ex) / 2;
      const my = sy + lift * 1.45;
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', dir < 0 ? '#60a5fa' : '#93c5fd');
      path.setAttribute('stroke-width', '1.15');
      path.setAttribute('stroke-dasharray', '3 3');
      path.setAttribute('opacity', '0');
      arcGroup.appendChild(path);
      w.arcPaths.push({ path, lift, charIdx: i });
    }
  }
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  let anchorsLocked = 0;
  let wordsShuffled = 0;

  for (const w of words) {
    if (!w.canScramble) continue;

    // Diagonal wave: clean prose -> active arcing band -> settled jumbled words
    const windowSpan = 0.34;
    const rawT = (p - w.waveDelay) / windowSpan;
    const localT = Math.max(0, Math.min(1, rawT));
    const eased = easeInOutCubic(localT);
    const flight = Math.sin(localT * Math.PI); // 0 at rest, 1 at peak arc

    if (localT > 0.12) anchorsLocked += 2;
    if (localT > 0.55) wordsShuffled += 1;

    // Anchor glyphs: NEVER move; glow brass-gold as scramble activates
    const anchorBlend = Math.min(1, localT * 2.2);
    const ar = Math.round(lerp(244, 245, anchorBlend));
    const ag = Math.round(lerp(239, 185, anchorBlend));
    const ab = Math.round(lerp(227, 66, anchorBlend));
    const anchorColor = `rgb(${ar}, ${ag}, ${ab})`;

    const lastIdx = w.charEls.length - 1;
    w.charEls[0].style.color = anchorColor;
    w.charEls[lastIdx].style.color = anchorColor;

    for (const dot of w.anchorDots) {
      dot.style.opacity = anchorBlend.toFixed(2);
      dot.style.transform = `translateX(-50%) scale(${(0.35 + anchorBlend * 0.65).toFixed(2)})`;
    }

    // Interior glyphs: arc horizontally & vertically into their permuted slot
    for (let i = 1; i < lastIdx; i++) {
      const dx = w.deltas[i];
      if (Math.abs(dx) < 0.5) continue;
      const dir = i % 2 === 1 ? -1 : 1;
      const arcH = Math.min(12, 4.5 + Math.abs(dx) * 0.13) * dir;
      const x = dx * eased;
      const y = arcH * flight;
      w.charEls[i].style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;

      // Tint moving interiors softly sky-blue mid-flight, settling to crisp ice-ivory
      const ir = Math.round(lerp(lerp(244, 198, eased), 96, flight * 0.85));
      const ig = Math.round(lerp(lerp(239, 218, eased), 165, flight * 0.72));
      const ib = Math.round(lerp(lerp(227, 248, eased), 250, flight * 0.65));
      w.charEls[i].style.color = `rgb(${ir}, ${ig}, ${ib})`;
    }

    // Trajectory arcs bloom clearly during flight and leave a whisper trace when settled
    for (const ap of w.arcPaths) {
      const alpha = flight * 0.68 + (localT >= 0.99 ? 0.08 : 0);
      ap.path.setAttribute('opacity', alpha.toFixed(3));
    }
  }

  statAnchors.textContent = `${String(anchorsLocked).padStart(2, '0')} / ${String(totalAnchors).padStart(2, '0')}`;
  statWords.textContent = `${String(wordsShuffled).padStart(2, '0')} / ${String(scrambleCount).padStart(2, '0')}`;
  statPct.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  progressFill.style.width = `${(p * 100).toFixed(2)}%`;

  if (p < 0.08) {
    statState.textContent = 'Clean Prose';
    statState.style.color = '#f4efe3';
  } else if (p < 0.88) {
    statState.textContent = 'Interior Arcing';
    statState.style.color = '#60a5fa';
  } else {
    statState.textContent = 'Jumbled & Legible';
    statState.style.color = '#f5b942';
  }
}

async function init() {
  await document.fonts.ready;
  measure();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proxy = { p: 0 };

  if (reduced) {
    render(1);
    return;
  }

  render(0);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });

  window.addEventListener('resize', () => {
    measure();
    render(proxy.p);
  });
}

init();
