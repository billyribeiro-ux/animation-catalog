import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.55;
const isCompact = () => window.innerWidth <= 720;
const getRowH = () => (isCompact() ? 18 : 29);

const CONTEXT_TOP = [
  { oldLn: 14, newLn: 14, html: `<span class="kw">export function</span> <span class="fn">createScrubEngine</span>(<span class="id">track</span>: <span class="kw">HTMLElement</span>) {` },
  { oldLn: 15, newLn: 15, html: `  <span class="kw">const</span> <span class="id">state</span> = { <span class="id">progress</span>: <span class="num">0</span>, <span class="id">velocity</span>: <span class="num">0</span> };` },
  { oldLn: 16, newLn: 16, html: `  <span class="kw">const</span> <span class="id">maxScroll</span> = () =&gt; <span class="id">track</span>.<span class="id">scrollHeight</span> - <span class="id">innerHeight</span>;` },
];

const DELETIONS = [
  { oldLn: 17, html: `  <span class="cmt">// legacy timer polls scrollTop and mutates layout</span>` },
  { oldLn: 18, html: `  <span class="kw">let</span> <span class="id">lastY</span> = <span class="id">window</span>.<span class="id">pageYOffset</span>;` },
  { oldLn: 19, html: `  <span class="kw">const</span> <span class="id">timer</span> = <span class="fn">setInterval</span>(() =&gt; {` },
  { oldLn: 20, html: `    <span class="kw">const</span> <span class="id">curY</span> = <span class="id">document</span>.<span class="id">documentElement</span>.<span class="id">scrollTop</span>;` },
  { oldLn: 21, html: `    <span class="id">state</span>.<span class="id">velocity</span> = (<span class="id">curY</span> - <span class="id">lastY</span>) * <span class="num">0.25</span>;` },
  { oldLn: 22, html: `    <span class="id">state</span>.<span class="id">progress</span> = <span class="id">curY</span> / <span class="fn">Math</span>.<span class="fn">max</span>(<span class="num">1</span>, <span class="fn">maxScroll</span>());` },
  { oldLn: 23, html: `    <span class="id">track</span>.<span class="id">style</span>.<span class="id">top</span> = <span class="str">\`\${-state.progress * 120}px\`</span>;` },
  { oldLn: 24, html: `    <span class="id">lastY</span> = <span class="id">curY</span>;` },
  { oldLn: 25, html: `  }, <span class="num">16</span>);` },
];

const ADDITIONS = [
  { newLn: 17, html: `  <span class="cmt">// scrubbed proxy tween driven by ScrollTrigger</span>` },
  { newLn: 18, html: `  <span class="kw">const</span> <span class="id">tween</span> = <span class="id">gsap</span>.<span class="fn">to</span>(<span class="id">state</span>, {` },
  { newLn: 19, html: `    <span class="id">progress</span>: <span class="num">1</span>, <span class="id">ease</span>: <span class="str">'none'</span>,` },
  { newLn: 20, html: `    <span class="id">scrollTrigger</span>: { <span class="id">trigger</span>: <span class="id">track</span>, <span class="id">scrub</span>: <span class="num">0.55</span> },` },
  { newLn: 21, html: `    <span class="id">onUpdate</span>: (<span class="id">self</span>) =&gt; <span class="fn">render</span>(<span class="id">state</span>.<span class="id">progress</span>, <span class="id">self</span>.<span class="fn">getVelocity</span>()),` },
  { newLn: 22, html: `  });` },
  { newLn: 23, html: `  <span class="kw">return</span> () =&gt; <span class="id">tween</span>.<span class="id">scrollTrigger</span>?.<span class="fn">kill</span>();` },
];

const CONTEXT_BOT = [
  { oldLn: 26, newLn: 24, html: `  <span class="cmt">// clean teardown bound to viewport lifecycle</span>` },
  { oldLn: 27, newLn: 25, html: `}` },
];

const diffBody = document.getElementById('diffBody');
const stage = document.getElementById('stage');
const diffWindow = document.getElementById('diffWindow');
const topMinus = document.getElementById('topMinus');
const topPlus = document.getElementById('topPlus');
const deltaText = document.getElementById('deltaText');
const fileBadge = document.getElementById('fileBadge');
const hunkCoords = document.getElementById('hunkCoords');
const hunkStatus = document.getElementById('hunkStatus');
const eyebrowDot = document.getElementById('eyebrowDot');
const eyebrowText = document.getElementById('eyebrowText');
const progressFill = document.getElementById('progressFill');
const deltaSquaresEl = document.getElementById('deltaSquares');

const TOTAL_SQ = 10;
const squares = [];
for (let i = 0; i < TOTAL_SQ; i += 1) {
  const s = document.createElement('span');
  s.className = 'sq';
  deltaSquaresEl.appendChild(s);
  squares.push(s);
}

function makeRow({ kind, oldLn, newLn, sigil, html }) {
  const row = document.createElement('div');
  row.className = `row ${kind}`;

  const gutter = document.createElement('div');
  gutter.className = 'gutter';
  gutter.innerHTML = `<span class="ln">${oldLn ?? ''}</span><span class="ln">${newLn ?? ''}</span><span class="sigil">${sigil}</span>`;

  const code = document.createElement('div');
  code.className = 'code-cell';

  let strike = null;
  let sweep = null;
  if (kind === 'del') {
    const wrap = document.createElement('span');
    wrap.className = 'code-text';
    wrap.innerHTML = html;
    strike = document.createElement('span');
    strike.className = 'strike-line';
    wrap.appendChild(strike);
    code.appendChild(wrap);
  } else {
    code.innerHTML = html;
  }
  if (kind === 'add') {
    sweep = document.createElement('span');
    sweep.className = 'add-sweep';
    code.appendChild(sweep);
  }

  row.appendChild(gutter);
  row.appendChild(code);
  diffBody.appendChild(row);
  return { row, code, strike, sweep };
}

// Build DOM rows
CONTEXT_TOP.forEach((l) => makeRow({ kind: 'ctx', oldLn: l.oldLn, newLn: l.newLn, sigil: ' ', html: l.html }));

const delRows = DELETIONS.map((l) => makeRow({ kind: 'del', oldLn: l.oldLn, newLn: '', sigil: '−', html: l.html }));

// Gutter fold summary bar that opens cleanly where deletions collapsed
const foldBar = document.createElement('div');
foldBar.className = 'fold-bar';
foldBar.innerHTML = `
  <div class="fold-gutter">▸ −${DELETIONS.length}</div>
  <div class="fold-note">
    <div class="fold-ticks">${'<span></span>'.repeat(DELETIONS.length)}</div>
    <span>${DELETIONS.length} legacy lines collapsed into gutter</span>
  </div>
`;
diffBody.appendChild(foldBar);

const addRows = ADDITIONS.map((l) => makeRow({ kind: 'add', oldLn: '', newLn: l.newLn, sigil: '+', html: l.html }));

CONTEXT_BOT.forEach((l) => makeRow({ kind: 'ctx', oldLn: l.oldLn, newLn: l.newLn, sigil: ' ', html: l.html }));

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOutCubic = (t) => {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

const proxy = { t: 0 };

function render(rawT) {
  const t = clamp01(rawT);
  const rowH = getRowH();

  // Animate crimson deletions:
  // Stagger top-to-bottom: strike bar draws across -> code pinches inward toward left gutter -> height collapses to 0
  let visibleDels = 0;
  let struckDels = 0;
  delRows.forEach((item, i) => {
    const start = 0.06 + i * 0.052;
    const local = clamp01((t - start) / 0.34);

    // Sub-phases inside each deletion row
    const strikeP = easeOutCubic(local / 0.38);
    const pinchP = easeInOutCubic((local - 0.28) / 0.42);
    const collapseP = easeInOutCubic((local - 0.42) / 0.58);

    const h = rowH * (1 - collapseP);
    item.row.style.height = `${h.toFixed(2)}px`;
    item.row.style.opacity = `${(1 - collapseP * 0.85).toFixed(3)}`;

    // Pinch code inward toward the gutter seam
    const sx = 1 - pinchP * 0.82;
    const tx = -pinchP * 18;
    item.code.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0) scaleX(${sx.toFixed(3)})`;
    item.code.style.opacity = `${(1 - pinchP * 0.65).toFixed(3)}`;
    item.strike.style.transform = `scaleX(${strikeP.toFixed(3)})`;

    if (collapseP < 0.6) visibleDels += 1;
    if (strikeP > 0.2) struckDels += 1;
  });

  // Animate folded gutter indicator bar opening gently as deletions collapse into the seam
  const foldAmt = easeOutCubic((t - 0.42) / 0.44);
  const foldH = (isCompact() ? 16 : 22) * foldAmt;
  foldBar.style.height = `${foldH.toFixed(2)}px`;
  foldBar.style.opacity = `${foldAmt.toFixed(3)}`;
  foldBar.style.borderTopColor = `rgba(240, 82, 82, ${(0.28 * foldAmt).toFixed(3)})`;
  foldBar.style.borderBottomColor = `rgba(240, 82, 82, ${(0.28 * foldAmt).toFixed(3)})`;

  // Animate emerald additions unfolding line-by-line
  let visibleAdds = 0;
  addRows.forEach((item, i) => {
    const start = 0.26 + i * 0.075;
    const local = clamp01((t - start) / 0.26);
    const openP = easeOutCubic(local);
    const sweepP = Math.sin(local * Math.PI);

    const h = rowH * openP;
    item.row.style.height = `${h.toFixed(2)}px`;
    item.row.style.opacity = `${openP.toFixed(3)}`;
    item.code.style.transform = `translate3d(${((1 - openP) * -14).toFixed(1)}px, 0, 0)`;
    item.sweep.style.transform = `scaleX(${Math.max(0, openP).toFixed(3)})`;
    item.sweep.style.opacity = `${(sweepP * 0.95).toFixed(3)}`;

    if (openP > 0.35) visibleAdds += 1;
  });

  // Header & aura tint shift continuously: crimson -> amber/mixed -> clean emerald
  const greenMix = easeInOutCubic((t - 0.28) / 0.56);
  const auraR = Math.round(224 + (22 - 224) * greenMix);
  const auraG = Math.round(52 + (175 - 52) * greenMix);
  const auraB = Math.round(62 + (88 - 62) * greenMix);
  stage.style.setProperty('--aura', `rgba(${auraR}, ${auraG}, ${auraB}, 0.20)`);
  diffWindow.style.setProperty('--frame-border', `rgba(${auraR}, ${auraG}, ${auraB}, 0.42)`);

  // Live hunk tally numbers
  const remDel = visibleDels;
  const shownAdd = visibleAdds;
  const settledDel = t > 0.85 ? DELETIONS.length : remDel;
  topMinus.textContent = `−${settledDel}`;
  topPlus.textContent = `+${shownAdd}`;
  deltaText.textContent = `−${settledDel} / +${shownAdd}`;
  deltaText.style.color = remDel === 0 ? '#4ade80' : shownAdd > 0 ? '#fbbf24' : '#ff7b7b';

  hunkCoords.textContent =
    t > 0.85
      ? `@@ -14,15 +14,${6 + shownAdd} @@`
      : `@@ -14,${6 + remDel} +14,${6 + shownAdd} @@`;

  // Update visual delta squares (red = open deletions, green = unfolded additions)
  const redSq = Math.round((remDel / DELETIONS.length) * 6);
  const greenSq = Math.round((shownAdd / ADDITIONS.length) * 6);
  squares.forEach((sq, idx) => {
    if (idx < greenSq) {
      sq.style.background = '#22c55e';
    } else if (idx >= TOTAL_SQ - redSq) {
      sq.style.background = '#f05252';
    } else if (t > 0.85) {
      sq.style.background = idx < 7 ? '#22c55e' : 'rgba(240, 82, 82, 0.35)';
    } else {
      sq.style.background = 'rgba(244, 241, 234, 0.12)';
    }
  });

  if (t < 0.12) {
    fileBadge.textContent = `${DELETIONS.length} DEL`;
    fileBadge.style.background = 'rgba(240, 82, 82, 0.2)';
    fileBadge.style.color = '#ff7b7b';
    hunkStatus.textContent = 'RED BLOCK';
    hunkStatus.style.color = '#ff7b7b';
    eyebrowDot.style.background = '#f05252';
    eyebrowText.textContent = 'COMMIT a84f2c9 · LEGACY DELETIONS';
  } else if (t < 0.85) {
    fileBadge.textContent = `STRUCK ${struckDels}/${DELETIONS.length}`;
    fileBadge.style.background = 'rgba(245, 158, 11, 0.2)';
    fileBadge.style.color = '#fbbf24';
    hunkStatus.textContent = 'COLLAPSING';
    hunkStatus.style.color = '#fbbf24';
    eyebrowDot.style.background = '#f59e0b';
    eyebrowText.textContent = 'COMMIT a84f2c9 · PINCHING TO GUTTER';
  } else {
    fileBadge.textContent = 'CLEAN DIFF';
    fileBadge.style.background = 'rgba(34, 197, 94, 0.2)';
    fileBadge.style.color = '#4ade80';
    hunkStatus.textContent = 'APPLIED';
    hunkStatus.style.color = '#4ade80';
    eyebrowDot.style.background = '#22c55e';
    eyebrowText.textContent = 'COMMIT a84f2c9 · ADDITIONS UNPACKED';
  }

  progressFill.style.width = `${Math.round(t * 100)}%`;
}

render(0);
window.addEventListener('resize', () => render(proxy.t));

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  proxy.t = 1;
  render(1);
} else {
  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.t),
  });
}
